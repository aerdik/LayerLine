// Fotoğraf geliştirme motoru (bozmadan düzenleme). Orijinal piksel hiç değişmez; ayarlar katmanda saklanır.
// Nokta işlemleri (beyaz dengesi, pozlama, ton eğrisi, canlılık, HSL, kalibrasyon, atmosfer paketi)
// tek bir 3B LUT'a pişirilir ve her piksele tetrahedral aradeğerleme ile uygulanır: büyük fotoğrafta da hızlı.
// Uzamsal işlemler (perspektif, netlik/clarity, pus giderme, vinyet, keskinlik, gürültü azaltma) ayrı geçişlerdir.
import { clamp } from './util.js';
import { localTone, lightRange } from './localtone.js';

export const ADJ_DEFAULTS = {
  exposure: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0, smartLight: 0,
  temp: 0, tint: 0, vibrance: 0, saturation: 0,
  clarity: 0, dehaze: 0, vignette: 0, sharpen: 0, noise: 0,
  vert: 0, horiz: 0, rotate: 0,
  hsl: null,      // { red:{h,s,l}, orange:…, … } -100..100
  calib: null,    // { r:{h,s}, g:{h,s}, b:{h,s} } -100..100
  lut: null,      // { id, strength 0..100 }
  protect: true,  // ten ve beyaz koruma (atmosfer paketlerinde)
};
export const HSL_BANDS = [
  { id: 'red', label: 'Kırmızı', hue: 0, color: '#e5484d' }, { id: 'orange', label: 'Turuncu', hue: 30, color: '#f5a524' },
  { id: 'yellow', label: 'Sarı', hue: 58, color: '#f5d90a' }, { id: 'green', label: 'Yeşil', hue: 115, color: '#46a758' },
  { id: 'aqua', label: 'Turkuaz', hue: 180, color: '#12a594' }, { id: 'blue', label: 'Mavi', hue: 225, color: '#3e63dd' },
  { id: 'purple', label: 'Mor', hue: 275, color: '#8e4ec6' }, { id: 'magenta', label: 'Eflatun', hue: 320, color: '#d6409f' },
];
const NUM_KEYS = ['exposure', 'smartLight', 'contrast', 'highlights', 'shadows', 'whites', 'blacks', 'temp', 'tint', 'vibrance', 'saturation', 'clarity', 'dehaze', 'vignette', 'sharpen', 'noise', 'vert', 'horiz', 'rotate'];
export const GEO_KEYS = ['vert', 'horiz', 'rotate'];

export function normAdjust(a) {
  const o = { ...ADJ_DEFAULTS, ...(a || {}) };
  for (const k of NUM_KEYS) o[k] = +o[k] || 0;
  return o;
}
export function isNeutral(a) {
  if (!a) return true;
  const o = normAdjust(a);
  if (NUM_KEYS.some(k => Math.abs(o[k]) > 1e-6)) return false;
  if (o.hsl && Object.values(o.hsl).some(v => v && (v.h || v.s || v.l))) return false;
  if (o.calib && Object.values(o.calib).some(v => v && (v.h || v.s))) return false;
  if (o.lut && o.lut.id && o.lut.strength > 0) return false;
  return true;
}
export function adjustKey(a) { return isNeutral(a) ? '' : JSON.stringify(normAdjust(a)); }

// ——— renk yardımcıları ———
const S2L = new Float32Array(256);
for (let i = 0; i < 256; i++) { const v = i / 255; S2L[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
export const toLin = v => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
export const toGam = v => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

export function rgb2hsl(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (d < 1e-6) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
export function hsl2rgb(h, s, l) {
  if (s <= 0) return [l, l, l];
  h = ((h % 360) + 360) % 360 / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = t < 0 ? t + 1 : t > 1 ? t - 1 : t; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
}
const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };

// Beyaz dengesi kazançları (doğrusal ışıkta)
export const WB_K = 1 / 100, WB_M = 0.6 / 100;
export function wbGains(temp, tint) {
  const k = WB_K, m = WB_M;
  return [Math.pow(2, k * temp), Math.pow(2, -m * tint), Math.pow(2, -k * temp)];
}

// Ton eğrisi (algısal 0..1 → 0..1): kontrast, parlak alanlar, gölgeler, beyazlar, siyahlar
export function toneCurve(o) {
  const N = 1024, T = new Float32Array(N + 1);
  const c = o.contrast / 100, hi = o.highlights / 100, sh = o.shadows / 100, wh = o.whites / 100, bl = o.blacks / 100;
  for (let i = 0; i <= N; i++) {
    let x = i / N;
    // siyah ve beyaz noktası
    const b0 = -bl * 0.08, w0 = 1 - wh * 0.08;
    x = clamp((x - b0) / (w0 - b0), 0, 1.2);
    // gölgeler: koyu bölgeyi aç/kapat, parlak alanlar: açık bölgeyi bastır/aç
    const shM = Math.pow(1 - smooth(0, 0.6, x), 1.5), hiM = Math.pow(smooth(0.4, 1, x), 1.5);
    x += sh * 0.35 * shM * x * (1 - x) * 2.2;
    x += hi * 0.35 * hiM * (1 - x * 0.5) * (x > 0 ? 1 : 0) * 0.9 * (hi < 0 ? x : (1 - x) + 0.15);
    // kontrast: orta griye göre S eğrisi
    if (c) { const p = 0.46; const k = c >= 0 ? 1 + c * 1.4 : 1 + c * 0.7; x = x < p ? p * Math.pow(Math.max(x, 0) / p, k) : 1 - (1 - p) * Math.pow(Math.max(1 - x, 0) / (1 - p), k); }
    T[i] = clamp(x, 0, 1);
  }
  return T;
}
const curveAt = (T, x) => { const N = T.length - 1; const f = clamp(x, 0, 1) * N; const i = Math.min(N - 1, f | 0); const t = f - i; return T[i] * (1 - t) + T[i + 1] * t; };

// Kalibrasyon: ana renklerin tonu ve doygunluğu → 3x3 matris (doğrusal ışıkta)
function calibMatrix(cal) {
  if (!cal) return null;
  const prim = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], keys = ['r', 'g', 'b'];
  let any = false;
  const cols = prim.map((p, i) => {
    const v = cal[keys[i]] || {}; if (!v.h && !v.s) return p;
    any = true;
    const [hh, ss, ll] = rgb2hsl(...p);
    const q = hsl2rgb(hh + (v.h || 0) * 0.3, clamp(ss, 0, 1), ll);
    const gray = (q[0] + q[1] + q[2]) / 3, sk = 1 + (v.s || 0) / 100;
    const out = q.map(x => gray + (x - gray) * sk);
    const sum = out[0] + out[1] + out[2] || 1; return out.map(x => x / sum); // parlaklığı koru
  });
  if (!any) return null;
  return cols; // M * rgb = r*cols[0] + g*cols[1] + b*cols[2]
}

// ——— Tek pikselin nokta işlemi (0..1 sRGB girer, 0..1 sRGB çıkar) ———
export function makePointOp(a, lutFn = null) {
  const o = normAdjust(a);
  const gains = wbGains(o.temp, o.tint), ev = Math.pow(2, o.exposure);
  const xmax = ev * Math.max(...gains);
  const tone = (o.contrast || o.highlights || o.shadows || o.whites || o.blacks) ? toneCurve(o) : null;
  const vib = o.vibrance / 100, sat = o.saturation / 100;
  const M = calibMatrix(o.calib);
  const hsl = o.hsl && Object.values(o.hsl).some(v => v && (v.h || v.s || v.l)) ? o.hsl : null;
  const lutK = o.lut && o.lut.id && lutFn ? clamp(o.lut.strength / 100, 0, 1) : 0;
  return (r, g, b) => {
    // doğrusal: beyaz dengesi, pozlama, kalibrasyon
    let R = toLin(r) * gains[0] * ev, G = toLin(g) * gains[1] * ev, B = toLin(b) * gains[2] * ev;
    if (M) { const r2 = R * M[0][0] + G * M[1][0] + B * M[2][0], g2 = R * M[0][1] + G * M[1][1] + B * M[2][1], b2 = R * M[0][2] + G * M[1][2] + B * M[2][2]; R = r2; G = g2; B = b2; }
    // yumuşak parlak alan sıkıştırma (pozlama artınca patlamasın)
    const mx = Math.max(R, G, B);
    if (xmax > 1.001 && mx > 0.9) { const k = (0.9 + 0.1 * (1 - Math.exp(-(mx - 0.9) / 0.25)) / (1 - Math.exp(-(xmax - 0.9) / 0.25))) / mx; R *= k; G *= k; B *= k; }
    R = toGam(Math.max(R, 0)); G = toGam(Math.max(G, 0)); B = toGam(Math.max(B, 0));
    // ton eğrisi: parlaklığa uygulanır, renk tonu korunur
    if (tone) {
      const Y = luma(R, G, B); const Y2 = curveAt(tone, Y);
      if (Y > 1e-4) { const k = Y2 / Y; const R2 = R * k, G2 = G * k, B2 = B * k; const t = smooth(0.7, 1, Math.max(R2, G2, B2)); R = R2 * (1 - t) + (R + Y2 - Y) * t; G = G2 * (1 - t) + (G + Y2 - Y) * t; B = B2 * (1 - t) + (B + Y2 - Y) * t; }
      else { R = G = B = Y2; }
    }
    // canlılık ve doygunluk
    if (vib || sat || hsl) {
      let [h, s, l] = rgb2hsl(clamp(R, 0, 1), clamp(G, 0, 1), clamp(B, 0, 1));
      if (hsl) {
        let dh = 0, ds = 0, dl = 0, wsum = 0;
        for (const band of HSL_BANDS) { const v = hsl[band.id]; const w = Math.max(0, 1 - hueDist(h, band.hue) / 45); if (!w) continue; wsum += w; if (v) { dh += (v.h || 0) * w; ds += (v.s || 0) * w; dl += (v.l || 0) * w; } }
        if (wsum > 0) { dh /= wsum; ds /= wsum; dl /= wsum; }
        const sw = smooth(0.02, 0.2, s);
        h += dh * 0.3 * sw; s = clamp(s * (1 + (ds / 100) * sw), 0, 1); l = clamp(l + (dl / 100) * 0.25 * sw * s * 2 * (1 - Math.abs(2 * l - 1) * 0.5), 0, 1);
      }
      if (vib) { const skin = h > 8 && h < 52 ? 1 - smooth(0.5, 0.75, s) * 0 : 0; const k = vib > 0 ? vib * (1 - s) * (1 - skin * 0.6) : vib; s = clamp(s * (1 + k), 0, 1); }
      if (sat) s = clamp(s * (1 + sat), 0, 1);
      [R, G, B] = hsl2rgb(h, s, l);
    }
    // atmosfer paketi (karıştırma gücüyle; ten ve beyaz koruma)
    if (lutK) {
      const [lr, lg, lb] = lutFn(clamp(R, 0, 1), clamp(G, 0, 1), clamp(B, 0, 1));
      let k = lutK;
      if (o.protect) {
        const [h, s, l] = rgb2hsl(clamp(R, 0, 1), clamp(G, 0, 1), clamp(B, 0, 1));
        const skin = (h > 8 && h < 50 ? 1 : 0) * smooth(0.12, 0.25, s) * (1 - smooth(0.6, 0.8, s)) * smooth(0.2, 0.35, l) * (1 - smooth(0.8, 0.92, l));
        const white = (1 - smooth(0.05, 0.14, s)) * smooth(0.78, 0.9, l);
        k *= 1 - 0.65 * Math.max(skin, white);
      }
      R += (lr - R) * k; G += (lg - G) * k; B += (lb - B) * k;
    }
    return [clamp(R, 0, 1), clamp(G, 0, 1), clamp(B, 0, 1)];
  };
}

// ——— 3B LUT ———
export function bakeLut(fn, N = 33) {
  const t = new Float32Array(N * N * N * 3);
  let i = 0;
  for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) { const o = fn(r / (N - 1), g / (N - 1), b / (N - 1)); t[i++] = o[0]; t[i++] = o[1]; t[i++] = o[2]; }
  return { N, t };
}
// Tetrahedral aradeğerleme: değer 0..1
export function sampleLut(L, r, g, b) {
  const N1 = L.N - 1, t = L.t, N = L.N;
  const fr = clamp(r, 0, 1) * N1, fg = clamp(g, 0, 1) * N1, fb = clamp(b, 0, 1) * N1;
  const r0 = Math.min(N1 - 1, fr | 0), g0 = Math.min(N1 - 1, fg | 0), b0 = Math.min(N1 - 1, fb | 0);
  const dr = fr - r0, dg = fg - g0, db = fb - b0;
  const idx = (R, G, B) => ((B * N + G) * N + R) * 3;
  const c000 = idx(r0, g0, b0), c111 = idx(r0 + 1, g0 + 1, b0 + 1);
  let a, bb, w0, w1, w2, w3, i1, i2;
  if (dr > dg) {
    if (dg > db) { i1 = idx(r0 + 1, g0, b0); i2 = idx(r0 + 1, g0 + 1, b0); w0 = 1 - dr; w1 = dr - dg; w2 = dg - db; w3 = db; }
    else if (dr > db) { i1 = idx(r0 + 1, g0, b0); i2 = idx(r0 + 1, g0, b0 + 1); w0 = 1 - dr; w1 = dr - db; w2 = db - dg; w3 = dg; }
    else { i1 = idx(r0, g0, b0 + 1); i2 = idx(r0 + 1, g0, b0 + 1); w0 = 1 - db; w1 = db - dr; w2 = dr - dg; w3 = dg; }
  } else {
    if (db > dg) { i1 = idx(r0, g0, b0 + 1); i2 = idx(r0, g0 + 1, b0 + 1); w0 = 1 - db; w1 = db - dg; w2 = dg - dr; w3 = dr; }
    else if (db > dr) { i1 = idx(r0, g0 + 1, b0); i2 = idx(r0, g0 + 1, b0 + 1); w0 = 1 - dg; w1 = dg - db; w2 = db - dr; w3 = dr; }
    else { i1 = idx(r0, g0 + 1, b0); i2 = idx(r0 + 1, g0 + 1, b0); w0 = 1 - dg; w1 = dg - dr; w2 = dr - db; w3 = db; }
  }
  void a; void bb;
  return [t[c000] * w0 + t[i1] * w1 + t[i2] * w2 + t[c111] * w3, t[c000 + 1] * w0 + t[i1 + 1] * w1 + t[i2 + 1] * w2 + t[c111 + 1] * w3, t[c000 + 2] * w0 + t[i1 + 2] * w1 + t[i2 + 2] * w2 + t[c111 + 2] * w3];
}
export function applyLutToData(data, L) {
  // 8 bit giriş için önbellekli hızlı yol
  const N1 = L.N - 1, t = L.t, N = L.N, inv = N1 / 255;
  for (let p = 0; p < data.length; p += 4) {
    if (data[p + 3] === 0) continue;
    const fr = data[p] * inv, fg = data[p + 1] * inv, fb = data[p + 2] * inv;
    const r0 = Math.min(N1 - 1, fr | 0), g0 = Math.min(N1 - 1, fg | 0), b0 = Math.min(N1 - 1, fb | 0);
    const dr = fr - r0, dg = fg - g0, db = fb - b0;
    const c000 = ((b0 * N + g0) * N + r0) * 3, sR = 3, sG = N * 3, sB = N * N * 3;
    const c111 = c000 + sR + sG + sB;
    let i1, i2, w0, w1, w2, w3;
    if (dr > dg) {
      if (dg > db) { i1 = c000 + sR; i2 = i1 + sG; w0 = 1 - dr; w1 = dr - dg; w2 = dg - db; w3 = db; }
      else if (dr > db) { i1 = c000 + sR; i2 = i1 + sB; w0 = 1 - dr; w1 = dr - db; w2 = db - dg; w3 = dg; }
      else { i1 = c000 + sB; i2 = i1 + sR; w0 = 1 - db; w1 = db - dr; w2 = dr - dg; w3 = dg; }
    } else {
      if (db > dg) { i1 = c000 + sB; i2 = i1 + sG; w0 = 1 - db; w1 = db - dg; w2 = dg - dr; w3 = dr; }
      else if (db > dr) { i1 = c000 + sG; i2 = i1 + sB; w0 = 1 - dg; w1 = dg - db; w2 = db - dr; w3 = dr; }
      else { i1 = c000 + sG; i2 = i1 + sR; w0 = 1 - dg; w1 = dg - dr; w2 = dr - db; w3 = db; }
    }
    data[p] = 255 * (t[c000] * w0 + t[i1] * w1 + t[i2] * w2 + t[c111] * w3) + 0.5;
    data[p + 1] = 255 * (t[c000 + 1] * w0 + t[i1 + 1] * w1 + t[i2 + 1] * w2 + t[c111 + 1] * w3) + 0.5;
    data[p + 2] = 255 * (t[c000 + 2] * w0 + t[i1 + 2] * w1 + t[i2 + 2] * w2 + t[c111 + 2] * w3) + 0.5;
  }
}

// .cube dosyası okuma (Adobe/Resolve 3B LUT)
export function parseCube(text) {
  let N = 0, dmin = [0, 0, 0], dmax = [1, 1, 1], title = '';
  const vals = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.trim(); if (!line || line[0] === '#') continue;
    const up = line.toUpperCase();
    if (up.startsWith('TITLE')) { title = line.replace(/^TITLE\s*/i, '').replace(/^"|"$/g, ''); continue; }
    if (up.startsWith('LUT_3D_SIZE')) { N = parseInt(line.split(/\s+/)[1], 10); continue; }
    if (up.startsWith('LUT_1D_SIZE')) throw new Error('1B LUT desteklenmiyor; 3B .cube gerekli');
    if (up.startsWith('DOMAIN_MIN')) { dmin = line.split(/\s+/).slice(1).map(Number); continue; }
    if (up.startsWith('DOMAIN_MAX')) { dmax = line.split(/\s+/).slice(1).map(Number); continue; }
    if (/^[A-Z_]/.test(up)) continue;
    const p = line.split(/\s+/).map(Number); if (p.length >= 3 && p.every(Number.isFinite)) vals.push(p[0], p[1], p[2]);
  }
  if (!N || N < 2 || N > 129) throw new Error('LUT boyutu okunamadı');
  if (vals.length !== N * N * N * 3) throw new Error(`LUT verisi eksik (${vals.length / 3} / ${N * N * N})`);
  const t = new Float32Array(vals.length);
  for (let i = 0; i < vals.length; i++) { const c = i % 3; t[i] = clamp((vals[i] - dmin[c]) / ((dmax[c] - dmin[c]) || 1), 0, 1); }
  return { N, t, title };
}

// ——— Uzamsal yardımcılar ———
function boxBlur(src, w, h, r, out) {
  // ayrılabilir kutu bulanıklığı (Float32, tek kanal)
  const tmp = new Float32Array(w * h); out = out || new Float32Array(w * h);
  const iarr = 1 / (r + r + 1);
  for (let y = 0; y < h; y++) {
    const o = y * w; let acc = 0;
    for (let x = -r; x <= r; x++) acc += src[o + clamp(x, 0, w - 1)];
    for (let x = 0; x < w; x++) { tmp[o + x] = acc * iarr; acc += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)]; }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0;
    for (let y = -r; y <= r; y++) acc += tmp[clamp(y, 0, h - 1) * w + x];
    for (let y = 0; y < h; y++) { out[y * w + x] = acc * iarr; acc += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; }
  }
  return out;
}
export function gaussBlur(src, w, h, r) { if (r < 1) return Float32Array.from(src); let a = boxBlur(src, w, h, Math.max(1, Math.round(r * 0.6))); a = boxBlur(a, w, h, Math.max(1, Math.round(r * 0.6))); return boxBlur(a, w, h, Math.max(1, Math.round(r * 0.6))); }

// Küçük ızgarada bulanıklaştırıp büyüt (büyük yarıçaplar için hızlı)
export function lowBlur(Y, w, h, radius) {
  const f = Math.max(1, Math.floor(radius / 8));
  const sw = Math.max(1, Math.ceil(w / f)), sh = Math.max(1, Math.ceil(h / f));
  const s = new Float32Array(sw * sh), cnt = new Float32Array(sw * sh);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = ((y / f) | 0) * sw + ((x / f) | 0); s[i] += Y[y * w + x]; cnt[i]++; }
  for (let i = 0; i < s.length; i++) s[i] /= cnt[i] || 1;
  const b = gaussBlur(s, sw, sh, radius / f);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const fy = clamp((y + 0.5) / f - 0.5, 0, sh - 1), y0 = Math.min(sh - 2, fy | 0), ty = sh > 1 ? fy - y0 : 0;
    for (let x = 0; x < w; x++) {
      const fx = clamp((x + 0.5) / f - 0.5, 0, sw - 1), x0 = Math.min(sw - 2, fx | 0), tx = sw > 1 ? fx - x0 : 0;
      if (sw < 2 || sh < 2) { out[y * w + x] = b[0]; continue; }
      const a = b[y0 * sw + x0], c = b[y0 * sw + x0 + 1], d = b[(y0 + 1) * sw + x0], e = b[(y0 + 1) * sw + x0 + 1];
      out[y * w + x] = (a * (1 - tx) + c * tx) * (1 - ty) + (d * (1 - tx) + e * tx) * ty;
    }
  }
  return out;
}

// Perspektif + döndürme: hedeften kaynağa ters eşleme, kenarlar boş kalmasın diye büyütülür
export function geoWarp(img, o) {
  const { width: w, height: h, data } = img;
  const v = o.vert / 100, hz = o.horiz / 100, rot = (o.rotate * Math.PI) / 180;
  const out = new Uint8ClampedArray(data.length);
  const cx = w / 2, cy = h / 2;
  // dikey düzeltme: üst kenar genişler/daralır (anahtar taşı), yatay: sol/sağ kenar
  const kv = v * 0.35, kh = hz * 0.35;
  // kenarlar boşa düşmesin: büyütme katsayısı
  const cosr = Math.abs(Math.cos(rot)), sinr = Math.abs(Math.sin(rot));
  const rotScale = Math.max((w * cosr + h * sinr) / w, (w * sinr + h * cosr) / h);
  const scale = rotScale * (1 + Math.abs(kv) * 0.5 + Math.abs(kh) * 0.5);
  const cs = Math.cos(rot), sn = Math.sin(rot);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let u = (x - cx) / scale, q = (y - cy) / scale;
    const ur = u * cs + q * sn, qr = -u * sn + q * cs; u = ur; q = qr;
    const ny = q / h + 0.5, nx = u / w + 0.5; // 0..1
    const sx = 1 + kv * (0.5 - ny) * 2; // üstte genişlik katsayısı
    const sy = 1 + kh * (0.5 - nx) * 2;
    u /= sx; q /= sy;
    const fx = u + cx, fy = q + cy;
    const di = (y * w + x) * 4;
    if (fx < 0 || fy < 0 || fx > w - 1 || fy > h - 1) { const ex = clamp(Math.round(fx), 0, w - 1), ey = clamp(Math.round(fy), 0, h - 1), si = (ey * w + ex) * 4; out[di] = data[si]; out[di + 1] = data[si + 1]; out[di + 2] = data[si + 2]; out[di + 3] = data[si + 3]; continue; }
    const x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0, x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
    const i00 = (y0 * w + x0) * 4, i10 = (y0 * w + x1) * 4, i01 = (y1 * w + x0) * 4, i11 = (y1 * w + x1) * 4;
    for (let c = 0; c < 4; c++) out[di + c] = (data[i00 + c] * (1 - tx) + data[i10 + c] * tx) * (1 - ty) + (data[i01 + c] * (1 - tx) + data[i11 + c] * tx) * ty;
  }
  img.data.set(out);
}

// Otomatik dikey düzeltme: duvar, kolon ve pencere kenarlarını dik yapan perspektif ve düzleme değeri.
// Dik kenarlar sütunlarda toplanır; en derli toplu olduğu ayar aranır. img küçük bir kopya olmalı (~240 px).
export function verticalScore(img) {
  const { width: w, height: h, data } = img, col = new Float64Array(w);
  const Y = new Float32Array(w * h); for (let i = 0, p = 0; i < w * h; i++, p += 4) Y[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  const m = Math.max(2, Math.round(Math.min(w, h) * 0.04)); // kenardaki doldurma payı sayılmaz
  for (let y = m; y < h - m; y++) for (let x = m; x < w - m; x++) {
    const i = y * w + x;
    const gx = (Y[i + 1 - w] + 2 * Y[i + 1] + Y[i + 1 + w]) - (Y[i - 1 - w] + 2 * Y[i - 1] + Y[i - 1 + w]);
    const gy = (Y[i - 1 + w] + 2 * Y[i + w] + Y[i + 1 + w]) - (Y[i - 1 - w] + 2 * Y[i - w] + Y[i + 1 - w]);
    const ax = Math.abs(gx); if (ax > 40 && ax > 2 * Math.abs(gy)) col[x] += ax;
  }
  let s1 = 0, s2 = 0; for (let x = 0; x < w; x++) { s1 += col[x]; s2 += col[x] * col[x]; }
  return { score: s1 > 0 ? (s2 / (s1 * s1)) * w : 0, energy: s1 / (w * h) };
}
export function autoGeo(img, { rotate = true, maxVert = 50 } = {}) {
  const evalAt = (vert, rot) => { const c = { width: img.width, height: img.height, data: new Uint8ClampedArray(img.data) }; if (vert || rot) geoWarp(c, { vert, horiz: 0, rotate: rot }); return verticalScore(c).score; };
  const base = verticalScore(img);
  if (base.energy < 0.6) return { vert: 0, rotate: 0, gain: 0, reason: 'flat' }; // dik çizgi yok
  let bv = 0, br = 0, best = evalAt(0, 0); const s0 = best;
  const tryV = list => { for (const v of list) { const sc = evalAt(v, br); if (sc > best * 1.002) { best = sc; bv = v; } } };
  const tryR = list => { for (const r of list) { const sc = evalAt(bv, r); if (sc > best * 1.002) { best = sc; br = r; } } };
  const range = (a, b, st) => { const o = []; for (let v = a; v <= b + 1e-9; v += st) o.push(Math.round(v * 10) / 10); return o; };
  tryV(range(-maxVert, maxVert, 5));
  if (rotate) tryR(range(-5, 5, 0.5));
  tryV(range(Math.max(-maxVert, bv - 4), Math.min(maxVert, bv + 4), 1));
  if (rotate) tryR(range(br - 0.4, br + 0.4, 0.1));
  const gain = s0 > 0 ? best / s0 - 1 : 0;
  if (gain < 0.03) return { vert: 0, rotate: 0, gain, reason: 'straight' }; // zaten düz
  return { vert: bv, rotate: Math.round(br * 10) / 10, gain };
}

// Uzamsal ton işlemleri: netlik (clarity), pus giderme, vinyet, keskinlik, gürültü azaltma
export function spatialPass(img, o, scaleRef = 1) {
  const { width: w, height: h, data } = img; const n = w * h;
  if (o.smartLight > 0) localTone(img, o.smartLight);
  const need = o.clarity || o.dehaze || o.sharpen || o.noise;
  if (need) {
    const Y = new Float32Array(n);
    for (let i = 0, p = 0; i < n; i++, p += 4) Y[i] = (0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2]) / 255;
    let dY = new Float32Array(n);
    const S = Math.max(w, h) / 1000 * scaleRef; // yarıçapları görüntü boyuna göre ölçekle
    if (o.clarity) {
      const B = lowBlur(Y, w, h, Math.max(4, 28 * S)); const k = o.clarity / 100;
      for (let i = 0; i < n; i++) { const m = 1 - Math.pow(Math.abs(Y[i] - 0.5) * 2, 2); dY[i] += (Y[i] - B[i]) * k * 0.9 * (0.35 + 0.65 * m); }
    }
    if (o.dehaze) {
      // koyu kanal: piksel başına en küçük kanal, bulanıklaştırılmış
      const D = new Float32Array(n);
      for (let i = 0, p = 0; i < n; i++, p += 4) D[i] = Math.min(data[p], data[p + 1], data[p + 2]) / 255;
      const H = lowBlur(D, w, h, Math.max(6, 40 * S)); const k = o.dehaze / 100;
      for (let i = 0, p = 0; i < n; i++, p += 4) {
        const t = clamp(H[i] * 0.85 * k, -0.4, 0.6);
        for (let c = 0; c < 3; c++) { const v = data[p + c] / 255; data[p + c] = clamp((v - t) / (1 - t) , 0, 1) * 255; }
      }
      if (k > 0) for (let i = 0, p = 0; i < n; i++, p += 4) { // pus gidince renk biraz canlansın
        const r = data[p], g = data[p + 1], b = data[p + 2], m = (r + g + b) / 3, s = 1 + k * 0.15;
        data[p] = m + (r - m) * s; data[p + 1] = m + (g - m) * s; data[p + 2] = m + (b - m) * s;
      }
      for (let i = 0, p = 0; i < n; i++, p += 4) Y[i] = (0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2]) / 255;
    }
    if (o.noise > 0) {
      // gürültü azaltma: ayrıntıyı koruyan yumuşatma (kenar ağırlıklı karışım) + renk gürültüsü bulanıklığı
      const r = Math.max(1, Math.round(1.6 * S + 1)); const B = gaussBlur(Y, w, h, r); const k = o.noise / 100;
      for (let i = 0; i < n; i++) { const e = Math.abs(Y[i] - B[i]); const wgt = k * (1 - smooth(0.02, 0.09 + 0.06 * k, e)); dY[i] += (B[i] - Y[i]) * wgt; }
      const cr = Math.max(2, Math.round(4 * S + 2));
      const Cb = new Float32Array(n), Cr = new Float32Array(n);
      for (let i = 0, p = 0; i < n; i++, p += 4) { Cb[i] = (data[p + 2] - Y[i] * 255); Cr[i] = (data[p] - Y[i] * 255); }
      const bCb = gaussBlur(Cb, w, h, cr), bCr = gaussBlur(Cr, w, h, cr);
      for (let i = 0, p = 0; i < n; i++, p += 4) {
        const cb = Cb[i] + (bCb[i] - Cb[i]) * k, crr = Cr[i] + (bCr[i] - Cr[i]) * k, yy = Y[i] * 255;
        const R = yy + crr, Bb = yy + cb, G = (yy - 0.2126 * R - 0.0722 * Bb) / 0.7152;
        data[p] = R; data[p + 1] = G; data[p + 2] = Bb;
      }
    }
    if (o.sharpen > 0) {
      const B = gaussBlur(Y, w, h, Math.max(1, 1.0 * S)); const k = (o.sharpen / 100) * 1.6;
      for (let i = 0; i < n; i++) { const d = Y[i] - B[i]; const m = smooth(0.004, 0.02, Math.abs(d)); dY[i] += d * k * m; }
    }
    for (let i = 0, p = 0; i < n; i++, p += 4) {
      const d = dY[i] * 255; if (!d) continue;
      data[p] += d; data[p + 1] += d; data[p + 2] += d;
    }
  }
  if (o.vignette) {
    const k = o.vignette / 100, cx = w / 2, cy = h / 2, R = Math.hypot(cx, cy);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const d = Math.hypot((x - cx) / cx * 0.8, (y - cy) / cy * 0.8 * (h / w > 1 ? 1 : 1)) ; void R;
      const f = smooth(0.35, 1.15, d);
      const p = (y * w + x) * 4;
      if (k < 0) { const m = 1 + k * 0.85 * f; data[p] *= m; data[p + 1] *= m; data[p + 2] *= m; }
      else { const m = k * 0.85 * f; data[p] += (255 - data[p]) * m; data[p + 1] += (255 - data[p + 1]) * m; data[p + 2] += (255 - data[p + 2]) * m; }
    }
  }
}

// Tam işlem: ImageData üzerinde yerinde
export function developData(img, adjust, { lutFor = null, scaleRef = 1 } = {}) {
  const o = normAdjust(adjust);
  if (o.vert || o.horiz || o.rotate) geoWarp(img, o);
  const lutFn = o.lut && o.lut.id && lutFor ? lutFor(o.lut.id) : null;
  const pointNeeded = ['exposure', 'contrast', 'highlights', 'shadows', 'whites', 'blacks', 'temp', 'tint', 'vibrance', 'saturation'].some(k => o[k]) || (o.hsl) || (o.calib) || lutFn;
  if (pointNeeded) applyLutToData(img.data, bakeLut(makePointOp(o, lutFn), 33));
  spatialPass(img, o, scaleRef);
  return img;
}

// ——— Otomatik ışık ve renk ———
// Yinelemeli gri piksel: güçlü renk kaymasında beyaz duvar da renkli görünür ve ilk seçimde kaçar. Her turda o ana kadarki
// tahminle düzeltip en az renkli pikselleri yeniden seçeriz; tahmin gerçek ışığa yakınsar. Dönen: ışığın rengi (doğrusal).
export function grayIlluminant(img, { iters = 3 } = {}) {
  const { width: w, height: h, data } = img, n = w * h, step = Math.max(1, Math.floor(n / 40000));
  const px = [];
  for (let i = 0; i < n; i += step) {
    const p = i * 4; if (data[p + 3] < 128) continue;
    const r = data[p], g = data[p + 1], b = data[p + 2], mx = Math.max(r, g, b), y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (y > 45 && mx < 250) px.push(S2L[r], S2L[g], S2L[b]);
  }
  const m = px.length / 3; if (m < 50) return null;
  let gain = [1, 1, 1], ill = null, share = 0;
  const sats = new Float32Array(m);
  for (let it = 0; it < iters; it++) {
    for (let j = 0; j < m; j++) {
      const r = px[3 * j] * gain[0], g = px[3 * j + 1] * gain[1], b = px[3 * j + 2] * gain[2], mx = Math.max(r, g, b);
      sats[j] = mx > 0 ? (mx - Math.min(r, g, b)) / mx : 1;
    }
    const srt = Float32Array.from(sats).sort(), thr = Math.min(0.5, srt[Math.floor(m * 0.25)] * 1.25 + 0.03);
    let R = 0, G = 0, B = 0, c = 0;
    for (let j = 0; j < m; j++) if (sats[j] <= thr) { R += px[3 * j]; G += px[3 * j + 1]; B += px[3 * j + 2]; c++; }
    if (!c) break;
    ill = [R / c, G / c, B / c]; share = c / m;
    const mean = (ill[0] + ill[1] + ill[2]) / 3; gain = ill.map(v => mean / Math.max(v, 1e-5));
  }
  return ill ? { ill, share } : null;
}
export function analyze(img) {
  const { width: w, height: h, data } = img; const n = w * h;
  const step = Math.max(1, Math.floor(n / 60000));
  const hist = new Uint32Array(256);
  // nötr eşiği: fotoğrafın en az doygun %30'luk dilimi (renk kayması güçlüyse de duvarı bulur)
  const sats = [];
  for (let i = 0; i < n; i += step * 3) { const p = i * 4; if (data[p + 3] < 128) continue; const r = data[p], g = data[p + 1], b = data[p + 2], y = 0.2126 * r + 0.7152 * g + 0.0722 * b; if (y > 50 && y < 245) { const mx = Math.max(r, g, b); sats.push(mx ? (mx - Math.min(r, g, b)) / mx : 0); } }
  sats.sort((a, b) => a - b);
  const sThr = clamp(sats.length ? sats[Math.floor(sats.length * 0.3)] + 0.04 : 0.28, 0.12, 0.45);
  let cnt = 0, nr = 0, ng = 0, nb = 0, nn = 0, satSum = 0, gr = 0, gg = 0, gb = 0, greenish = 0;
  for (let i = 0; i < n; i += step) {
    const p = i * 4; if (data[p + 3] < 128) continue;
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const y = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b); hist[y]++; cnt++;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), s = mx ? (mx - mn) / mx : 0; satSum += s;
    const lr = S2L[r], lg = S2L[g], lb = S2L[b];
    gr += lr; gg += lg; gb += lb;
    // nötr adayları: orta parlaklıkta düşük doygun pikseller (duvar, tavan, gri yüzey)
    if (y > 50 && y < 245 && s <= sThr) { nr += lr; ng += lg; nb += lb; nn++; if (g > r && g > b) greenish++; }
  }
  // gri kenar tahmini (Weijer ve ark.): kenarlardaki renk farklarının ortalaması ışığın rengini verir; renkli yüzey
  // (sarı duvar, sonbahar yaprağı) tek renk olduğundan kenar farkında daha az ağırlık taşır
  let er = 0, eg = 0, eb = 0;
  const es = Math.max(1, Math.round(Math.sqrt(n / 40000)));
  for (let y = 0; y < h - es; y += es) for (let x = 0; x < w - es; x += es) {
    const p = (y * w + x) * 4, q = p + es * 4, u = p + es * w * 4;
    if (data[p + 3] < 128 || data[q + 3] < 128 || data[u + 3] < 128) continue;
    const mx = Math.max(data[p], data[p + 1], data[p + 2], data[q], data[q + 1], data[q + 2]);
    if (mx >= 250 || mx < 12) continue; // patlak ve kapkara kenar ışığın rengini taşımaz
    const dr = Math.hypot(S2L[data[q]] - S2L[data[p]], S2L[data[u]] - S2L[data[p]]), dg = Math.hypot(S2L[data[q + 1]] - S2L[data[p + 1]], S2L[data[u + 1]] - S2L[data[p + 1]]), db = Math.hypot(S2L[data[q + 2]] - S2L[data[p + 2]], S2L[data[u + 2]] - S2L[data[p + 2]]);
    er += dr; eg += dg; eb += db;
  }
  const pct = q => { let acc = 0; const target = q * cnt; for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= target) return i / 255; } return 1; };
  let mean = 0; for (let i = 0; i < 256; i++) mean += (i / 255) * hist[i]; mean /= cnt || 1;
  let vr = 0; for (let i = 0; i < 256; i++) vr += hist[i] * Math.pow(i / 255 - mean, 2); const std = Math.sqrt(vr / (cnt || 1));
  return {
    p01: pct(0.005), p05: pct(0.05), p50: pct(0.5), p92: pct(0.92), p95: pct(0.95), p99: pct(0.995), mean, std,
    clipHi: (hist[254] + hist[255]) / (cnt || 1), nearHi: hist.slice(232, 252).reduce((x, y) => x + y, 0) / (cnt || 1), clipLo: (hist[0] + hist[1]) / (cnt || 1),
    sat: satSum / (cnt || 1),
    neutral: nn > cnt * 0.04 ? [nr / nn, ng / nn, nb / nn] : null, neutralShare: nn / (cnt || 1), world: [gr / (cnt || 1), gg / (cnt || 1), gb / (cnt || 1)],
    greenCast: nn ? greenish / nn : 0, count: cnt, range: lightRange(img).range, edge: er + eg + eb > 1e-3 ? [er, eg, eb] : null, gray: grayIlluminant(img),
  };
}

export const AUTO_PARTS = [
  { id: 'light', label: 'Işık (pozlama, parlak alan, gölge)' },
  { id: 'wb', label: 'Beyaz dengesi ve renk kayması' },
  { id: 'contrast', label: 'Kontrast ve netlik' },
  { id: 'color', label: 'Renk canlılığı' },
  { id: 'detail', label: 'Keskinlik' },
  { id: 'straight', label: 'Hafif gürültü azaltma' },
];

// Otomatik düzeltme, 0.13: "önce zarar verme". Fotoğrafın kendi havasını (aydınlık iç mekan, sonbahar sıcaklığı)
// korur, sadece belirgin sorunu düzeltir. Değerler %100 güçte bile ölçülü; güç kaydırıcısı bunları ölçekler.
export const AUTO_STRENGTH_DEFAULT = 70;
export function autoAdjust(st, parts = { light: true, wb: true, contrast: true, color: true, detail: true }, { strength = 100 } = {}) {
  parts = parts || { light: true, wb: true, contrast: true, color: true, detail: true };
  const a = {};
  if (parts.light) {
    const lo = clamp(st.p01, 0, 0.25), hi = clamp(st.p99, 0.6, 1);
    const med = clamp(st.p50, 0.02, 0.98);
    // hedef orta ton: fotoğrafın kendi aydınlığına yakın (beyaz iç mekan aydınlık kalır, akşam fotoğrafı gündüz olmaz)
    const target = clamp(0.49 + (med - 0.49) * (med < 0.49 ? 0.25 : 0.55), 0.36, 0.64);
    let ev = Math.log2(toLin(target) / toLin(med)) * 0.85;
    if (ev < 0) ev = med > 0.7 && (st.clipHi > 0.25 || st.p05 > 0.5) ? Math.max(ev, -0.8) : 0; // beyaz duvar aydınlık kalmalı; sadece gerçekten patlamış fotoğrafı karart // ancak gerçekten fazla pozlanmışsa karart; parlak alanı "Parlak alan" kurtarır
    else {
      // aydınlatırken parlak alanların patlamaması: üstteki %8'lik dilim ~0.95'i geçmesin (pencere hariç küçük alanlar)
      const room = Math.log2(0.95 / Math.max(toLin(clamp(st.p92 ?? st.p95, 0.05, 1)), 0.01));
      ev = Math.min(ev, Math.max(room, ev * 0.45), med < 0.25 ? 2.2 : 1.6);
    }
    a.exposure = +clamp(ev, -0.8, 2.2).toFixed(2);
    a.highlights = Math.round(clamp(-(Math.min(st.clipHi, 0.1) * 150 + (st.nearHi ?? 0) * 70 + Math.max(0, a.exposure) * 18), a.exposure < 0 ? -55 : -32, 0)); // tamamen patlamış pencere geri gelmez; duvarı grileştirme
    a.shadows = Math.round(clamp((0.14 - st.p05) * 200 + Math.max(0, a.exposure) * 6, 0, 40));
    a.whites = Math.round(clamp((0.92 - hi) * 90, -12, 20));
    // akıllı ışık: yerel ışık aralığı çok genişse (pencereli iç mekân, ters ışık) gölgeleri yerel aç, genel gölgeyi azalt
    const sl = Math.round(clamp(((st.range ?? 0) - 6) * 26, 0, 60));
    if (sl >= 8) { a.smartLight = sl; a.shadows = Math.round(a.shadows * (1 - sl / 90)); if (a.exposure > 0) a.exposure = +(a.exposure * (1 - sl / 200)).toFixed(2); }
    a.blacks = Math.round(st.p01 > 0.07 ? clamp(-(st.p01 - 0.04) * 120, -18, 0) : clamp((0.012 - st.p01) * 400, 0, 6)); // basık siyahı biraz derinleştir, ezik siyahı aç
  }
  if (parts.wb) {
    const k = WB_K, m = WB_M;
    const est = ref => { const [r, g, b] = ref.map(v => Math.max(v, 1e-4)); return [Math.log2(b / r) / (2 * k), -Math.log2(Math.sqrt(r * b) / g) / m]; };
    // 0.24: ışık tahmini yinelemeli gri pikselden (güçlü kaymada beyaz duvarı da bulur); yoksa eski nötr ortalama
    const ref = st.gray?.ill || st.neutral;
    const [nT, nG] = est(ref || st.world), [wT, wG] = est(st.world);
    const sm = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
    // sıcaklık (mavi↔sarı) havanın yaşadığı eksen: gri yüzeyler ve fotoğrafın geneli aynı yöne benzer ölçüde kaymışsa
    // gerçek kayma (tungsten, gölge mavisi). Genel çok daha renkliyse (sonbahar, gün batımı) havayı koru, çok büyük kaymayı
    // yine de kısmen düzelt. Genel daha az renkliyse gri sanılan renkli yüzeydir (bej duvar): dokunma.
    let cT = 0.15;
    if (ref) {
      if (Math.sign(nT) !== Math.sign(wT)) cT = 0.2;
      else { const r = Math.abs(wT) / Math.max(Math.abs(nT), 1e-3); cT = r < 0.6 ? 0.2 : r <= 1.6 ? 0.85 : 0.35 + 0.3 * sm(30, 50, Math.abs(nT)); }
    }
    // ton (yeşil↔eflatun): bu eksende hava pek olmaz (floresan, çimden yansıma); gri tahmini güvenilir
    const cG = !ref ? 0.15 : (Math.sign(nG) === Math.sign(wG) || Math.abs(wG) < 10 ? 0.75 : 0.45);
    let temp = nT * cT, tint = nG * cG;
    // küçük kaymaları olduğu gibi bırak (fotoğrafın havası), büyükleri yumuşakça çek
    const dz = (v, d) => Math.sign(v) * Math.max(0, Math.abs(v) - d);
    temp = dz(temp, 3); tint = dz(tint, 3);
    if (!st.gray && st.neutral && st.greenCast > 0.6) tint = Math.max(tint, 0) + 4; // çimden duvara vuran yeşil
    const sure = cT >= 0.85 && (st.gray?.share ?? st.neutralShare ?? 0) > 0.2;
    a.temp = Math.round(clamp(temp, sure ? -60 : -45, sure ? 60 : 45));
    a.tint = Math.round(clamp(tint, -40, 40));
  }
  if (parts.contrast) {
    a.contrast = Math.round(clamp((0.22 - st.std) * 90, -6, 14));
    a.clarity = Math.round(clamp((0.2 - st.std) * 60, 0, 10)); // büyük netlik kenarda hale yapar
    if (st.p01 > 0.14 && st.p01 < 0.5 && st.p50 < 0.85 && st.std < 0.17) { a.dehaze = Math.round(clamp((st.p01 - 0.1) * 120, 0, 25)); if (a.blacks) a.blacks = Math.round(a.blacks * 0.6); } // puslu, soluk fotoğraf
  }
  if (parts.color) a.vibrance = Math.round(clamp((0.26 - st.sat) * 70, 0, 18));
  if (parts.detail) a.sharpen = 15;
  if (parts.straight) a.noise = 15;
  return scaleAdjust(a, strength / 100);
}

// Ayarları güce göre ölçekle (0 = hiç, 1 = tam)
export function scaleAdjust(a, k) {
  const o = {}; k = clamp(k, 0, 1.5);
  for (const [key, v] of Object.entries(a)) {
    if (typeof v !== 'number') { o[key] = v; continue; }
    o[key] = key === 'exposure' ? +(v * k).toFixed(2) : Math.round(v * k);
  }
  return o;
}

// Sonucu ölç: patlayan, ezilen, aşırı doygun piksel oranı ve orta ton
export function measure(img) {
  const { width: w, height: h, data } = img; const n = w * h; const step = Math.max(1, Math.floor(n / 80000));
  let c = 0, hiC = 0, loC = 0, ov = 0; const hist = new Uint32Array(256);
  for (let i = 0; i < n; i += step) {
    const p = i * 4; if (data[p + 3] < 128) continue;
    const r = data[p], g = data[p + 1], b = data[p + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    c++; if (mx >= 250) hiC++; if (mx <= 4) loC++; if (mx > 40 && (mx - mn) / mx > 0.85) ov++;
    hist[Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b)]++;
  }
  let acc = 0, med = 0; for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= c / 2) { med = i / 255; break; } }
  c = c || 1; return { clipHi: hiC / c, clipLo: loC / c, oversat: ov / c, med };
}

// Küçük kopya üzerinde dene, ölç, sorun çıkaran ayarı geri çek. img: en fazla ~500 px'lik ImageData.
export function autoAdjustImg(img, parts, { strength = AUTO_STRENGTH_DEFAULT, lutFor = null } = {}) {
  const st = analyze(img), m0 = measure(img);
  let a = autoAdjust(st, parts, { strength: 100 });
  const tryIt = adj => measure(developData({ width: img.width, height: img.height, data: new Uint8ClampedArray(img.data) }, adj, { lutFor }));
  for (let it = 0; it < 4; it++) {
    const m = tryIt(a); let ok = true;
    // yeni patlayan alan: en fazla +1 puan (zaten patlak pencere sayılmaz)
    if (m.clipHi > m0.clipHi + 0.01) {
      ok = false;
      if (a.exposure > 0) a.exposure = +(a.exposure * 0.6).toFixed(2);
      a.highlights = Math.max(-70, (a.highlights || 0) - 12); a.whites = Math.min(a.whites || 0, 0) - 4;
    }
    if (m.clipLo > m0.clipLo + 0.006) { ok = false; a.blacks = Math.round(Math.max(0, (a.blacks || 0) * 0.4) + 4); a.contrast = Math.round((a.contrast || 0) * 0.5); }
    if (m.oversat > m0.oversat + 0.012) { ok = false; a.vibrance = Math.round((a.vibrance || 0) * 0.4); a.temp = Math.round((a.temp || 0) * 0.7); }
    if ((a.exposure || 0) >= 0 && m.med < m0.med - 0.04 && (a.highlights || 0) < 0) { ok = false; a.highlights = Math.round(a.highlights * 0.5); a.whites = Math.max(a.whites || 0, 0); } // aydınlık fotoğraf grileşmesin
    if ((m.med > 0.72 && m.med > m0.med + 0.1) || m.med < m0.med - 0.2) { ok = false; a.exposure = +((a.exposure || 0) * 0.7).toFixed(2); a.shadows = Math.round((a.shadows || 0) * 0.7); }
    if (ok) break;
  }
  return scaleAdjust(a, strength / 100);
}

// Seri eşitleme: her fotoğrafın sonucu grubun ortasına yaklaştırılır (sıcaklık, renk kayması, parlaklık)
export function seriesMatch(items, strength = 0.7) {
  // items: [{ stats (geliştirilmiş halin analizi), adjust }]
  if (items.length < 2) return items.map(i => i.adjust);
  const med = arr => { const s = [...arr].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  const feat = items.map(({ stats: s }) => { const [r, g, b] = s.world.map(v => Math.max(v, 1e-4)); return { tb: Math.log2(b / r), tg: Math.log2(g / Math.sqrt(r * b)), y: Math.log2(Math.max(toLin(s.p50), 1e-3)) }; });
  const m = { tb: med(feat.map(f => f.tb)), tg: med(feat.map(f => f.tg)), y: med(feat.map(f => f.y)) };
  const k = WB_K, mm = WB_M;
  return items.map(({ adjust }, i) => {
    const f = feat[i], a = { ...adjust };
    a.temp = Math.round(clamp((a.temp || 0) + ((f.tb - m.tb) / (2 * k)) * strength, -100, 100));
    a.tint = Math.round(clamp((a.tint || 0) + ((f.tg - m.tg) / mm) * strength * 0.8, -100, 100));
    a.exposure = +clamp((a.exposure || 0) + (m.y - f.y) * strength * 0.8, -3, 3).toFixed(2);
    return a;
  });
}

// Referans fotoğraftan renk havası (ortalama ve sapma eşleme, Lab benzeri uzayda) → ayar değerleri
export function matchToReference(srcStats, refStats) {
  const [r1, g1, b1] = srcStats.world.map(v => Math.max(v, 1e-4)), [r2, g2, b2] = refStats.world.map(v => Math.max(v, 1e-4));
  const k = WB_K, m = WB_M;
  return {
    temp: Math.round(clamp((Math.log2(b1 / r1) - Math.log2(b2 / r2)) / (2 * k), -80, 80)),
    tint: Math.round(clamp((Math.log2(g1 / Math.sqrt(r1 * b1)) - Math.log2(g2 / Math.sqrt(r2 * b2))) / m * 0.8, -60, 60)),
    exposure: +clamp(Math.log2(toLin(Math.max(refStats.p50, 0.02)) / toLin(Math.max(srcStats.p50, 0.02))) * 0.8, -2, 2).toFixed(2),
    contrast: Math.round(clamp((refStats.std - srcStats.std) * 220, -40, 40)),
    saturation: Math.round(clamp((refStats.sat / Math.max(srcStats.sat, 0.02) - 1) * 60, -50, 50)),
  };
}
