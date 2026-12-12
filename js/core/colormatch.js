// Renk araçları (yapay zekasız):
// - Renk eşleme: beğenilen bir fotoğrafın renk havasını (Lab ortalama/yayılım) diğerine aktarır.
// - Emlak renk temizliği: çimden, ağaçtan duvara vuran yeşil yansımayı ve beyaz duvarlardaki renk kaymasını
//   bölgesel olarak nötrler; bitki, gök, eşya gibi gerçek renkli yerlere dokunmaz.
// Görüntüler {width,height,data} (uygulamanın biçimi) ya da {w,h,data}.
const dims = img => [img.width ?? img.w, img.height ?? img.h];
const mk = (img, w, h, data) => (img.width != null ? { width: w, height: h, data } : { w, h, data });

const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
const LUT = new Float32Array(256); for (let i = 0; i < 256; i++) LUT[i] = lin(i);
const gam = v => { v = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055; return v < 0 ? 0 : v > 1 ? 255 : v * 255; };
const Xn = 0.95047, Zn = 1.08883;
const fl = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
const fi = t => (t > 0.206893 ? t * t * t : (t - 16 / 116) / 7.787);

export function toLab(r, g, b) {
  const R = LUT[r | 0], G = LUT[g | 0], B = LUT[b | 0];
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / Xn, y = R * 0.2126 + G * 0.7152 + B * 0.0722, z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / Zn;
  const fx = fl(x), fy = fl(y), fz = fl(z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
export function fromLab(L, a, b, out, o) {
  const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
  const x = fi(fx) * Xn, y = fi(fy), z = fi(fz) * Zn;
  out[o] = gam(x * 3.2406 + y * -1.5372 + z * -0.4986);
  out[o + 1] = gam(x * -0.9689 + y * 1.8758 + z * 0.0415);
  out[o + 2] = gam(x * 0.0557 + y * -0.2040 + z * 1.0570);
}

// Lab istatistikleri (aşırı karanlık ve patlamış pikseller dışarıda)
export function labStats(img, step = null) {
  const [w, h] = dims(img), { data } = img; const n = w * h; const st = step || Math.max(1, Math.floor(n / 60000));
  const s = [0, 0, 0], q = [0, 0, 0]; let c = 0;
  for (let i = 0; i < n; i += st) {
    const o = i * 4; if (data[o + 3] < 128) continue;
    const mx = Math.max(data[o], data[o + 1], data[o + 2]), mn = Math.min(data[o], data[o + 1], data[o + 2]);
    if (mx < 8 || mn > 250) continue;
    const lab = toLab(data[o], data[o + 1], data[o + 2]);
    for (let k = 0; k < 3; k++) { s[k] += lab[k]; q[k] += lab[k] * lab[k]; }
    c++;
  }
  if (!c) return { mean: [50, 0, 0], std: [20, 8, 8] };
  const mean = s.map(v => v / c), std = q.map((v, k) => Math.sqrt(Math.max(1e-6, v / c - mean[k] * mean[k])));
  return { mean, std };
}

// Renk eşleme. amount 0..1 genel güç; luma 0..1 ışığı (parlaklık/kontrast) ne kadar taşısın.
export function colorMatch(img, ref, { amount = 1, luma = 0.5, refStats = null } = {}) {
  const S = labStats(img), R = refStats || labStats(ref);
  const k = [0, 1, 2].map(i => Math.max(0.5, Math.min(2, R.std[i] / Math.max(0.5, S.std[i]))));
  const wt = [luma * amount, amount, amount];
  const [w, h] = dims(img), { data } = img; const out = new Uint8ClampedArray(data.length);
  const cache = new Map();
  for (let i = 0; i < w * h; i++) {
    const o = i * 4;
    const key = (data[o] << 16) | (data[o + 1] << 8) | data[o + 2];
    let v = cache.get(key);
    if (v === undefined) {
      const lab = toLab(data[o], data[o + 1], data[o + 2]);
      const nl = [0, 1, 2].map(c => { const t = (lab[c] - S.mean[c]) * k[c] + R.mean[c]; return lab[c] + (t - lab[c]) * wt[c]; });
      const tmp = [0, 0, 0]; fromLab(Math.max(0, Math.min(100, nl[0])), nl[1], nl[2], tmp, 0);
      v = (tmp[0] << 16) | (tmp[1] << 8) | tmp[2];
      if (cache.size < 400000) cache.set(key, v);
    }
    out[o] = v >> 16; out[o + 1] = (v >> 8) & 255; out[o + 2] = v & 255; out[o + 3] = data[o + 3];
  }
  return mk(img, w, h, out);
}

const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

// Ayrılabilir kutu bulanıklığı (Float32), r yarıçap
function boxBlur(src, w, h, r) {
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    let acc = 0; const row = y * w;
    for (let x = -r; x <= r; x++) acc += src[row + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) { tmp[row + x] = acc / (2 * r + 1); acc += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)]; }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) { out[y * w + x] = acc / (2 * r + 1); acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; }
  }
  return out;
}

// Emlak renk temizliği. amount 0..1; warm 0..1 sarı/turuncu (ampul) kaymasını da nötrle;
// whites 0..1 beyaz duvarları biraz aç ve temizle.
export function wallClean(img, { amount = 0.7, warm = 0.3, whites = 0.3 } = {}) {
  const [w, h] = dims(img), { data } = img;
  // küçük haritada nötr yüzeylerin renk kayması (a,b) ortalaması
  const sc = Math.max(1, Math.round(Math.max(w, h) / 320));
  const sw = Math.ceil(w / sc), sh = Math.ceil(h / sc);
  const A = new Float32Array(sw * sh), B = new Float32Array(sw * sh), N = new Float32Array(sw * sh);
  const labs = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = i * 4;
    const lab = toLab(data[o], data[o + 1], data[o + 2]);
    labs[i * 3] = lab[0]; labs[i * 3 + 1] = lab[1]; labs[i * 3 + 2] = lab[2];
    const C = Math.hypot(lab[1], lab[2]);
    // duvar adayı: aydınlık ve az renkli
    const wN = smooth(34, 14, C) * smooth(35, 60, lab[0]) * (lab[0] < 98 ? 1 : 0.3);
    if (wN <= 0) continue;
    const si = Math.floor(y / sc) * sw + Math.floor(x / sc);
    A[si] += lab[1] * wN; B[si] += lab[2] * wN; N[si] += wN;
  }
  const R = Math.max(2, Math.round(Math.min(sw, sh) / 10));
  const bA = boxBlur(A, sw, sh, R), bB = boxBlur(B, sw, sh, R), bN = boxBlur(N, sw, sh, R);
  // genel kayma (bölgesel veri az olan yerler için)
  let gA = 0, gB = 0, gN = 0; for (let i = 0; i < sw * sh; i++) { gA += A[i]; gB += B[i]; gN += N[i]; }
  gA = gN ? gA / gN : 0; gB = gN ? gB / gN : 0;
  const out = new Uint8ClampedArray(data.length);
  const sample = (arr, fx, fy) => {
    const x0 = Math.max(0, Math.min(sw - 1, Math.floor(fx))), y0 = Math.max(0, Math.min(sh - 1, Math.floor(fy)));
    const x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1), tx = Math.max(0, Math.min(1, fx - x0)), ty = Math.max(0, Math.min(1, fy - y0));
    return (arr[y0 * sw + x0] * (1 - tx) + arr[y0 * sw + x1] * tx) * (1 - ty) + (arr[y1 * sw + x0] * (1 - tx) + arr[y1 * sw + x1] * tx) * ty;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = i * 4;
    const L = labs[i * 3], a = labs[i * 3 + 1], b = labs[i * 3 + 2];
    const fx = x / sc - 0.5, fy = y / sc - 0.5;
    const n = sample(bN, fx, fy);
    const conf = smooth(0.02, 0.25, n);
    let ca = n > 1e-6 ? sample(bA, fx, fy) / n : gA, cb = n > 1e-6 ? sample(bB, fx, fy) / n : gB;
    ca = ca * conf + gA * (1 - conf); cb = cb * conf + gB * (1 - conf);
    // yeşil (a<0) yansıma her zaman, macenta (a>0) yarısı; sarı (b>0) sadece warm ile, mavi (b<0) hafif
    const remA = ca < 0 ? ca : ca * 0.5;
    const remB = cb > 0 ? cb * warm : cb * 0.4;
    const C = Math.hypot(a, b);
    // pikselin kendisi de az renkliyse temizle; canlı yeşil bitki, mavi gök, kırmızı eşya korunur
    const wP = amount * smooth(36, 12, C) * smooth(15, 45, L);
    let nL = L;
    if (whites > 0) nL = L + whites * 6 * smooth(55, 85, L) * smooth(25, 6, C) * (1 - smooth(92, 99, L));
    if (wP <= 0 && nL === L) { out[o] = data[o]; out[o + 1] = data[o + 1]; out[o + 2] = data[o + 2]; out[o + 3] = data[o + 3]; continue; }
    fromLab(Math.min(100, nL), a - remA * wP, b - remB * wP, out, o);
    out[o + 3] = data[o + 3];
  }
  return mk(img, w, h, out);
}

// Yeşil yansıma miktarı (test ve öneri için): nötr yüzeylerin ortalama a değeri (negatif = yeşil)
export function neutralCast(img) {
  const [w, h] = dims(img), { data } = img; let sa = 0, sb = 0, n = 0; const st = Math.max(1, Math.floor(w * h / 50000));
  for (let i = 0; i < w * h; i += st) { const o = i * 4; const lab = toLab(data[o], data[o + 1], data[o + 2]); const C = Math.hypot(lab[1], lab[2]); if (C < 25 && lab[0] > 40) { sa += lab[1]; sb += lab[2]; n++; } }
  return n ? { a: sa / n, b: sb / n, n } : { a: 0, b: 0, n: 0 };
}
