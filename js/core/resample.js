// Yüksek kaliteli yeniden örnekleme (küçültme/büyütme): Lanczos-3, ayrılabilir iki geçiş.
// Tarayıcının varsayılan tuval küçültmesi (özellikle iPhone Safari) büyük oranlarda ince çizgi ve
// yazıda tırtık ve hare (moiré) bırakır; burada her çıkış pikseli, küçültme oranına göre genişletilmiş
// bir süzgeçle hesaplanır. İsteğe bağlı "doğrusal ışık" (gamma doğru) hesap: sRGB değerleri önce
// ışık şiddetine çevrilir, ortalama orada alınır, sonra geri çevrilir (ince beyaz yazı koyu zeminde
// kararmaz). Saydamlık önceden çarpılmış (premultiplied) hesaplanır; logo kenarında renk saçağı olmaz.
// Saf JS, DOM yok: Node'da test edilir, Web Worker'da çalışır.

// Süzgeçler: a = destek yarıçapı (kaynak pikseli, küçültmede oranla genişler)
const sinc = x => (x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x));
export const FILTERS = {
  lanczos3: { a: 3, f: x => (Math.abs(x) < 3 ? sinc(x) * sinc(x / 3) : 0) },
  lanczos2: { a: 2, f: x => (Math.abs(x) < 2 ? sinc(x) * sinc(x / 2) : 0) },
  // Mitchell-Netravali (B=C=1/3): daha yumuşak, halkalanma yok
  mitchell: { a: 2, f: x => { x = Math.abs(x); const B = 1 / 3, C = 1 / 3; if (x < 1) return ((12 - 9 * B - 6 * C) * x ** 3 + (-18 + 12 * B + 6 * C) * x ** 2 + (6 - 2 * B)) / 6; if (x < 2) return ((-B - 6 * C) * x ** 3 + (6 * B + 30 * C) * x ** 2 + (-12 * B - 48 * C) * x + (8 * B + 24 * C)) / 6; return 0; } },
  box: { a: 0.5, f: x => (Math.abs(x) <= 0.5 ? 1 : 0) },
};

// sRGB <-> doğrusal ışık tabloları
let toLinLUT = null, toSrgbLUT = null;
const LIN_N = 16384;
function luts() {
  if (toLinLUT) return;
  toLinLUT = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const v = i / 255; toLinLUT[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }
  toSrgbLUT = new Uint8Array(LIN_N + 1);
  for (let i = 0; i <= LIN_N; i++) { const v = i / LIN_N; const s = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055; toSrgbLUT[i] = Math.max(0, Math.min(255, Math.round(s * 255))); }
}
export function srgbToLinear(v8) { luts(); return toLinLUT[v8]; }
export function linearToSrgb(v) { luts(); return toSrgbLUT[Math.max(0, Math.min(LIN_N, Math.round(v * LIN_N)))]; }

// Bir eksen için katkı tablosu: her çıkış pikseli hangi kaynak piksellerinden hangi ağırlıkla oluşur.
// s0, len: kaynakta eşlenen aralık (ondalıklı olabilir); size: kaynak boyu (kenarda son piksel tekrarlanır)
export function contributions(size, s0, len, dst, filterName = 'lanczos3') {
  const F = FILTERS[filterName] || FILTERS.lanczos3;
  const scale = len / dst, fs = Math.max(1, scale), support = F.a * fs;
  const maxTaps = Math.ceil(support * 2) + 2;
  const start = new Int32Array(dst), count = new Int32Array(dst);
  const idx = new Int32Array(dst * maxTaps), wt = new Float32Array(dst * maxTaps);
  let maxSpan = 1;
  for (let i = 0; i < dst; i++) {
    const c = s0 + (i + 0.5) * scale;
    const left = Math.floor(c - support - 0.5), right = Math.ceil(c + support - 0.5);
    const base = i * maxTaps;
    let n = 0, sum = 0, lo = Infinity, hi = -Infinity;
    for (let j = left; j <= right; j++) {
      const w = F.f((j + 0.5 - c) / fs);
      if (w === 0) continue;
      const jj = j < 0 ? 0 : j >= size ? size - 1 : j;
      // aynı (kenarda tekrarlanan) piksele düşen ağırlıklar birleştirilir
      if (n && idx[base + n - 1] === jj) wt[base + n - 1] += w;
      else { idx[base + n] = jj; wt[base + n] = w; n++; }
      sum += w; if (jj < lo) lo = jj; if (jj > hi) hi = jj;
    }
    if (!n) { const jj = Math.max(0, Math.min(size - 1, Math.floor(c))); idx[base] = jj; wt[base] = 1; n = 1; sum = 1; lo = hi = jj; }
    const inv = sum ? 1 / sum : 1;
    for (let k = 0; k < n; k++) wt[base + k] *= inv;
    start[i] = base; count[i] = n;
    if (hi - lo + 1 > maxSpan) maxSpan = hi - lo + 1;
  }
  return { start, count, idx, wt, maxTaps, maxSpan, scale };
}

// Büyük oranlarda hız için tam sayı katlı kutu ön-küçültme (yalnız oran > 6 olduğunda, en az 4 kat pay bırakır)
export function boxReduce(src, sw, sh, m) {
  const dw = Math.floor(sw / m), dh = Math.floor(sh / m), out = new Uint8ClampedArray(dw * dh * 4), n = m * m;
  const acc = new Float64Array(dw * 4);
  for (let y = 0; y < dh; y++) {
    acc.fill(0);
    for (let yy = 0; yy < m; yy++) {
      let p = ((y * m + yy) * sw) * 4;
      for (let x = 0; x < dw; x++) {
        let r = 0, g = 0, b = 0, a = 0;
        for (let xx = 0; xx < m; xx++, p += 4) { const al = src[p + 3]; r += src[p] * al; g += src[p + 1] * al; b += src[p + 2] * al; a += al; }
        const o = x * 4; acc[o] += r; acc[o + 1] += g; acc[o + 2] += b; acc[o + 3] += a;
      }
    }
    for (let x = 0; x < dw; x++) {
      const o = x * 4, a = acc[o + 3], q = (y * dw + x) * 4;
      if (a > 0) { out[q] = acc[o] / a; out[q + 1] = acc[o + 1] / a; out[q + 2] = acc[o + 2] / a; }
      out[q + 3] = a / n;
    }
  }
  return { data: out, w: dw, h: dh };
}

function hasAlpha(src) { for (let i = 3; i < src.length; i += 4) if (src[i] !== 255) return true; return false; }

/**
 * RGBA (Uint8ClampedArray, sw×sh) → RGBA (dw×dh).
 * rect: kaynakta çıkışa eşlenecek bölge {x,y,w,h} (ondalıklı olabilir, görüntü dışına taşabilir: kenar tekrarlanır)
 * linear: doğrusal ışıkta hesapla; filter: 'lanczos3' | 'lanczos2' | 'mitchell' | 'box'
 * onProgress(0..1): satır ilerlemesi
 */
export function resample(src, sw, sh, dw, dh, { rect = null, linear = false, filter = 'lanczos3', fast = true, onProgress = null } = {}) {
  dw = Math.max(1, Math.round(dw)); dh = Math.max(1, Math.round(dh));
  let R = rect ? { ...rect } : { x: 0, y: 0, w: sw, h: sh };
  // çok büyük küçültmede (6 kattan fazla) önce kutu ortalamayla ara boya in: en az 4 kat örnek payı kalır, hare oluşmaz
  if (fast) {
    const m = Math.floor(Math.min(R.w / dw, R.h / dh) / 4);
    if (m >= 2 && Math.min(R.w / dw, R.h / dh) > 6) {
      const r = boxReduce(src, sw, sh, m);
      src = r.data; sw = r.w; sh = r.h; R = { x: R.x / m, y: R.y / m, w: R.w / m, h: R.h / m };
    }
  }
  luts();
  const H = contributions(sw, R.x, R.w, dw, filter);
  const V = contributions(sh, R.y, R.h, dh, filter);
  const alpha = hasAlpha(src);
  // kaynak satırını kayan noktalı (doğrusal / önceden çarpılmış) hale getir
  const rowF = new Float32Array(sw * 4);
  const cap = V.maxSpan + 2;
  const ring = new Float32Array(cap * dw * 4), ringRow = new Int32Array(cap).fill(-1);
  const lin = toLinLUT;
  // sadece yatay katkının kullandığı sütunlar dönüştürülür
  let colLo = sw, colHi = -1;
  for (let i = 0; i < dw; i++) { const b = H.start[i], n = H.count[i]; for (let k = 0; k < n; k++) { const j = H.idx[b + k]; if (j < colLo) colLo = j; if (j > colHi) colHi = j; } }
  function hrow(j) {
    const slot = j % cap;
    if (ringRow[slot] === j) return slot * dw * 4;
    let p = j * sw * 4;
    for (let x = colLo; x <= colHi; x++) {
      const q = p + x * 4, o = x * 4;
      if (linear) { rowF[o] = lin[src[q]]; rowF[o + 1] = lin[src[q + 1]]; rowF[o + 2] = lin[src[q + 2]]; }
      else { rowF[o] = src[q] / 255; rowF[o + 1] = src[q + 1] / 255; rowF[o + 2] = src[q + 2] / 255; }
      const a = src[q + 3] / 255; rowF[o + 3] = a;
      if (alpha) { rowF[o] *= a; rowF[o + 1] *= a; rowF[o + 2] *= a; }
    }
    const base = slot * dw * 4;
    const { start, count, idx, wt } = H;
    for (let i = 0; i < dw; i++) {
      const b = start[i], n = count[i];
      let r = 0, g = 0, bb = 0, a = 0;
      for (let k = 0; k < n; k++) { const w = wt[b + k], o = idx[b + k] * 4; r += rowF[o] * w; g += rowF[o + 1] * w; bb += rowF[o + 2] * w; a += rowF[o + 3] * w; }
      const o = base + i * 4; ring[o] = r; ring[o + 1] = g; ring[o + 2] = bb; ring[o + 3] = a;
    }
    ringRow[slot] = j;
    return base;
  }
  const out = new Uint8ClampedArray(dw * dh * 4);
  const acc = new Float32Array(dw * 4);
  const offs = new Int32Array(V.maxTaps);
  const step = Math.max(1, Math.floor(dh / 20));
  for (let y = 0; y < dh; y++) {
    const b = V.start[y], n = V.count[y];
    for (let k = 0; k < n; k++) offs[k] = hrow(V.idx[b + k]);
    acc.fill(0);
    for (let k = 0; k < n; k++) {
      const w = V.wt[b + k], o0 = offs[k];
      for (let i = 0; i < dw * 4; i++) acc[i] += ring[o0 + i] * w;
    }
    let q = y * dw * 4;
    for (let i = 0; i < dw; i++, q += 4) {
      const o = i * 4;
      let a = acc[o + 3]; a = a < 0 ? 0 : a > 1 ? 1 : a;
      let r = acc[o], g = acc[o + 1], bl = acc[o + 2];
      if (alpha) { if (a > 1e-6) { const ia = 1 / a; r *= ia; g *= ia; bl *= ia; } else r = g = bl = 0; }
      r = r < 0 ? 0 : r > 1 ? 1 : r; g = g < 0 ? 0 : g > 1 ? 1 : g; bl = bl < 0 ? 0 : bl > 1 ? 1 : bl;
      if (linear) { out[q] = toSrgbLUT[(r * LIN_N + 0.5) | 0]; out[q + 1] = toSrgbLUT[(g * LIN_N + 0.5) | 0]; out[q + 2] = toSrgbLUT[(bl * LIN_N + 0.5) | 0]; }
      else { out[q] = r * 255; out[q + 1] = g * 255; out[q + 2] = bl * 255; } // Uint8ClampedArray kendisi yuvarlar
      out[q + 3] = a * 255;
    }
    if (onProgress && y % step === 0) onProgress(y / dh);
  }
  if (onProgress) onProgress(1);
  return out;
}

// Bir katmanın çıkıştaki kapladığı cihaz pikseli kutusu (döndürülmemiş katman için): tam piksele hizalı
// kutu ve kaynak (kırpma) bölgesinin bu kutuya göre genişletilmiş hâli. Böylece yeniden örneklenen
// görüntü tuvale 1:1 ve piksel ızgarasına oturur, tarayıcı ikinci kez ölçeklemez (yarım piksel bulanıklığı olmaz).
export function alignedFootprint({ dx0, dy0, dx1, dy1 }, { sx, sy, sw, sh }) {
  const X0 = Math.floor(dx0 + 1e-6), Y0 = Math.floor(dy0 + 1e-6), X1 = Math.ceil(dx1 - 1e-6), Y1 = Math.ceil(dy1 - 1e-6);
  const kx = sw / (dx1 - dx0), ky = sh / (dy1 - dy0);
  return {
    box: { x: X0, y: Y0, w: Math.max(1, X1 - X0), h: Math.max(1, Y1 - Y0) },
    rect: { x: sx + (X0 - dx0) * kx, y: sy + (Y0 - dy0) * ky, w: Math.max(1, X1 - X0) * kx, h: Math.max(1, Y1 - Y0) * ky },
    // yeni bitmap içinde asıl katmanın kapladığı bölge (0..1 kırpma)
    crop: { x: (dx0 - X0) / Math.max(1, X1 - X0), y: (dy0 - Y0) / Math.max(1, Y1 - Y0), w: (dx1 - dx0) / Math.max(1, X1 - X0), h: (dy1 - dy0) / Math.max(1, Y1 - Y0) },
  };
}

const MAX_BITMAP = 16e6;
const rotated = L => (L.rot && Math.abs(L.rot % 360) > 0.01) || L.flipX || L.flipY || L.w < 0 || L.h < 0;

/**
 * Bir katmanın yeniden örnekleme işi: kaynakta hangi bölge, kaç piksele. Saf hesap (testlerde de kullanılır).
 * kx, ky: belge → çıkış pikseli. sw, sh: çözülen kaynak ölçüsü.
 */
export function layerJob(L, kx, ky, sw, sh, { fullImage = true } = {}) {
  const c = L.crop || { x: 0, y: 0, w: 1, h: 1 };
  const aw = Math.abs(L.w), ah = Math.abs(L.h);
  const fw = aw * kx, fh = ah * ky; // görünen bölgenin çıkıştaki ölçüsü
  const sX = fw / Math.max(1e-6, c.w * sw), sY = fh / Math.max(1e-6, c.h * sh); // çıkış pikseli / kaynak pikseli
  const factor = 1 / Math.max(1e-6, Math.min(sX, sY));
  if (!rotated(L)) {
    const dx0 = (L.x - aw / 2) * kx, dy0 = (L.y - ah / 2) * ky;
    if (fullImage) {
      const ix0 = dx0 - c.x * sw * sX, iy0 = dy0 - c.y * sh * sY;
      const af = alignedFootprint({ dx0: ix0, dy0: iy0, dx1: ix0 + sw * sX, dy1: iy0 + sh * sY }, { sx: 0, sy: 0, sw, sh });
      if (af.box.w * af.box.h <= MAX_BITMAP) return { dw: af.box.w, dh: af.box.h, rect: af.rect, crop: { x: af.crop.x + c.x * af.crop.w, y: af.crop.y + c.y * af.crop.h, w: c.w * af.crop.w, h: c.h * af.crop.h }, factor, aligned: true };
    }
    // yalnız görünen bölge
    const af = alignedFootprint({ dx0, dy0, dx1: dx0 + fw, dy1: dy0 + fh }, { sx: c.x * sw, sy: c.y * sh, sw: c.w * sw, sh: c.h * sh });
    return { dw: af.box.w, dh: af.box.h, rect: af.rect, crop: af.crop, factor, aligned: true, partial: true };
  }
  // döndürülmüş / aynalanmış katman: tüm görüntü aynı ölçeğe, son yerleşimi tuval yapar (1:1'e yakın)
  let dw = Math.max(1, Math.round(sw * sX)), dh = Math.max(1, Math.round(sh * sY));
  if (dw * dh > MAX_BITMAP) { const k = Math.sqrt(MAX_BITMAP / (dw * dh)); dw = Math.floor(dw * k); dh = Math.floor(dh * k); }
  return { dw, dh, rect: { x: 0, y: 0, w: sw, h: sh }, crop: c, factor, aligned: false };
}

