// Sanat modları: fotoğrafı okuyup eskiz, kara kalem, boya, eski fotoğraf ve grafik görünümlerine çevirir.
// Yapay zeka yok: klasik görüntü işleme (kenar bulma, Kuwahara boya filtresi, doku gürültüsü).
// Bütün ölçüler fotoğrafın boyutuna göre ayarlanır; önizleme ile tam boy aynı görünür.
// DOM gerektirmez; Web Worker'da ve testlerde çalışır.
import { gaussBlur } from './develop.js';

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const unit = img => Math.max(img.width, img.height) / 1000; // 1000 piksellik kopyaya göre ölçek

// ——— gürültü: konuma bağlı, her çözünürlükte aynı desen ———
function hash(x, y, seed) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, y, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), tx = x - xi, ty = y - yi;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const a = hash(xi, yi, seed), b = hash(xi + 1, yi, seed), c = hash(xi, yi + 1, seed), d = hash(xi + 1, yi + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
export function fbm(x, y, seed = 1, oct = 4) {
  let v = 0, amp = 0.5, f = 1, n = 0;
  for (let o = 0; o < oct; o++) { v += amp * vnoise(x * f, y * f, seed + o * 17); n += amp; amp *= 0.5; f *= 2; }
  return v / n;
}
export function rng(seed) { let s = (seed >>> 0) || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

// ——— kanallar ———
function split(img) {
  const n = img.width * img.height, d = img.data, R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n), Y = new Float32Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) { R[i] = d[p] / 255; G[i] = d[p + 1] / 255; B[i] = d[p + 2] / 255; Y[i] = 0.299 * R[i] + 0.587 * G[i] + 0.114 * B[i]; }
  return { R, G, B, Y };
}
function lumaOf(img) { const n = img.width * img.height, d = img.data, Y = new Float32Array(n); for (let i = 0, p = 0; i < n; i++, p += 4) Y[i] = (0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]) / 255; return Y; }
function out(img, fn) { // fn(i, x, y) → [r,g,b] 0..1
  const { width: w, height: h } = img, o = { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }, d = o.data, s = img.data;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const c = fn(i, x, y), p = i * 4; d[p] = c[0] * 255; d[p + 1] = c[1] * 255; d[p + 2] = c[2] * 255; d[p + 3] = s[p + 3]; }
  return o;
}
// Kağıt dokusu: 0.9..1 arası çarpan
function paper(x, y, k, seed = 3, depth = 0.1) { const u = x / k, v = y / k; return 1 - depth * (0.65 * fbm(u / 40, v / 40, seed, 3) + 0.35 * hash(Math.round(u), Math.round(v), seed + 9)); }

// Sol üst köşeli kutu ortalaması: [x, x+r] × [y, y+r] (kenarlarda kırpılır)
function boxTL(src, w, h, r) {
  const tmp = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w; let acc = 0, cnt = 0;
    for (let x = 0; x <= Math.min(w - 1, r); x++) { acc += src[row + x]; cnt++; }
    for (let x = 0; x < w; x++) { tmp[row + x] = acc / cnt; acc -= src[row + x]; cnt--; const nx = x + r + 1; if (nx < w) { acc += src[row + nx]; cnt++; } }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0, cnt = 0;
    for (let y = 0; y <= Math.min(h - 1, r); y++) { acc += tmp[y * w + x]; cnt++; }
    for (let y = 0; y < h; y++) { o[y * w + x] = acc / cnt; acc -= tmp[y * w + x]; cnt--; const ny = y + r + 1; if (ny < h) { acc += tmp[ny * w + x]; cnt++; } }
  }
  return o;
}
// Kuwahara boya filtresi: her pikselde dört çeyrekten en az değişkenli olanın ortalaması.
// Kenarları korurken düz alanları fırça darbesi gibi düzleştirir. Bellek için kanal kanal çalışır.
export function kuwahara(img, r) {
  const { width: w, height: h } = img, n = w * h;
  const Y = lumaOf(img), Y2 = new Float32Array(n); for (let i = 0; i < n; i++) Y2[i] = Y[i] * Y[i];
  const mY = boxTL(Y, w, h, r), mY2 = boxTL(Y2, w, h, r);
  const pick = new Int32Array(n); // seçilen çeyreğin sol üst köşesinin indeksi
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const xa = Math.max(0, x - r), ya = Math.max(0, y - r);
    const cand = [ya * w + xa, ya * w + x, y * w + xa, y * w + x];
    let best = cand[3], bv = Infinity;
    for (const c of cand) { const m = mY[c], v = mY2[c] - m * m; if (v < bv) { bv = v; best = c; } }
    pick[y * w + x] = best;
  }
  const o = { width: w, height: h, data: new Uint8ClampedArray(n * 4) }, s = img.data;
  for (let ch = 0; ch < 3; ch++) {
    const C = new Float32Array(n); for (let i = 0; i < n; i++) C[i] = s[i * 4 + ch];
    const m = boxTL(C, w, h, r);
    for (let i = 0; i < n; i++) o.data[i * 4 + ch] = m[pick[i]];
  }
  for (let i = 0; i < n; i++) o.data[i * 4 + 3] = s[i * 4 + 3];
  return o;
}

// Kenar çizgileri (fark-Gauss): 0 çizgi yok, 1 koyu çizgi.
// Eşik her fotoğrafa göre ayarlanır: en güçlü kenarların "frac" kadarı çizgi olur.
function edgeLines(Y, w, h, k, { sigma = 1.1, frac = 0.08 } = {}) {
  const r1 = Math.max(1, sigma * k), r2 = Math.max(r1 * 1.6, r1 + 1.7); // küçük kopyada da iki yarıçap farklı kalsın
  const g1 = gaussBlur(Y, w, h, r1), g2 = gaussBlur(Y, w, h, r2);
  const n = w * h, E = new Float32Array(n), BINS = 2048; let mx = 1e-6;
  for (let i = 0; i < n; i++) { const e = g2[i] - g1[i]; E[i] = e > 0 ? e : 0; if (E[i] > mx) mx = E[i]; }
  const hist = new Uint32Array(BINS); for (let i = 0; i < n; i++) hist[Math.min(BINS - 1, (E[i] / mx * BINS) | 0)]++;
  const want = n * frac, wantHi = n * frac * 0.25; let acc = 0, lo = 0, hi = 0;
  for (let b = BINS - 1; b >= 0; b--) { acc += hist[b]; if (!hi && acc >= wantHi) hi = b; if (acc >= want) { lo = b; break; } }
  const t0 = lo / BINS * mx, t1 = Math.max(t0 + 1e-5, hi / BINS * mx);
  for (let i = 0; i < n; i++) E[i] = smooth(t0, t1, E[i]);
  return E;
}

// Renk soldurma (dodge) çizgisi: 1 beyaz kağıt, 0 koyu kalem. Kurşun kalem eskizinin temeli.
function dodge(Y, w, h, k, r = 6) {
  const n = w * h, inv = new Float32Array(n); for (let i = 0; i < n; i++) inv[i] = 1 - Y[i];
  const b = gaussBlur(inv, w, h, Math.max(1, r * k)), o = new Float32Array(n);
  for (let i = 0; i < n; i++) o[i] = clamp01(Y[i] / Math.max(0.02, 1 - b[i]));
  return o;
}

// ——— modlar ———
function sketch(img, o) {
  const { width: w, height: h } = img, k = unit(img), Y = lumaOf(img), n = w * h;
  const inv = new Float32Array(n); for (let i = 0; i < n; i++) inv[i] = 1 - Y[i];
  const b = gaussBlur(inv, w, h, Math.max(1, 6 * k));
  const detail = (o.detail ?? 60) / 100;
  return out(img, (i, x, y) => {
    let v = Y[i] / Math.max(0.02, 1 - b[i]); // renk soldurma (dodge): kalem çizgisi
    v = Math.pow(clamp01(v), 1 + detail * 2.5);
    v *= paper(x, y, k, 5, 0.08);
    return [v, v, v * 0.98];
  });
}
function charcoal(img, o) {
  const { width: w, height: h } = img, k = unit(img), Y = lumaOf(img);
  const soft = gaussBlur(Y, w, h, Math.max(1, 2 * k));
  const dark = (o.detail ?? 55) / 100;
  const lines = edgeLines(Y, w, h, k, { sigma: 1.5, frac: 0.07 + 0.08 * dark });
  const smudge = gaussBlur(lines, w, h, Math.max(1, 2.5 * k));
  return out(img, (i, x, y) => {
    const u = x / k, v = y / k;
    const grain = hash(Math.round(u * 1.5), Math.round(v * 0.45), 21); // yatay sürtünme izi
    let t = smooth(0.05, 0.95, soft[i]);
    t = 1 - (1 - t) * (0.55 + 0.35 * dark) * (0.7 + 0.3 * grain); // gölgeler kömürle doldurulur, kağıt görünür
    t *= 1 - 0.9 * Math.max(lines[i], smudge[i] * 0.55);
    t = clamp01(0.05 + 0.93 * t) * paper(x, y, k, 8, 0.14);
    return [t, t, t * 0.99];
  });
}
function ink(img, o) {
  const { width: w, height: h } = img, k = unit(img), Y = lumaOf(img), d = (o.detail ?? 55) / 100;
  const v0 = dodge(Y, w, h, k, 4), cut = 0.7 + 0.25 * d; // eşiğin altı mürekkep
  return out(img, (i, x, y) => { const v = smooth(cut - 0.12, cut, v0[i]) * paper(x, y, k, 2, 0.04); return [v, v, v]; });
}
function blueprint(img, o) {
  const { width: w, height: h } = img, k = unit(img), Y = lumaOf(img), d = (o.detail ?? 55) / 100;
  const v0 = dodge(Y, w, h, k, 4), cut = 0.68 + 0.25 * d;
  const bg = [0.08, 0.27, 0.52], grid = 25 * k, gw = Math.max(1, k * 0.8);
  return out(img, (i, x, y) => {
    const gx = (x % grid) < gw || (y % grid) < gw ? 0.12 : 0;
    const t = clamp01(1 - smooth(cut - 0.12, cut, v0[i]) + gx) * (0.9 + 0.1 * fbm(x / k / 60, y / k / 60, 4, 2));
    return [bg[0] + (0.93 - bg[0]) * t, bg[1] + (0.96 - bg[1]) * t, bg[2] + (1 - bg[2]) * t];
  });
}
function watercolor(img, o) {
  const { width: w, height: h } = img, k = unit(img), wet = (o.detail ?? 60) / 100;
  const base = kuwahara(kuwahara(img, Math.max(2, Math.round(4 * k))), Math.max(2, Math.round(3 * k)));
  const { R, G, B, Y } = split(base);
  const br = Math.max(1, (0.8 + 1.2 * wet) * k);
  const bR = gaussBlur(R, w, h, br), bG = gaussBlur(G, w, h, br), bB = gaussBlur(B, w, h, br), bY = gaussBlur(Y, w, h, 6 * k);
  const lines = dodge(lumaOf(img), w, h, k, 3);
  return out(img, (i, x, y) => {
    const u = x / k, v = y / k;
    const bloom = fbm(u / 50, v / 50, 12, 3) - 0.5; // boyanın kağıda yayılması (sadece koyuluk)
    const edge = Math.min(0.5, Math.abs(Y[i] - bY[i]) * 3); // leke kenarları koyulaşır
    const pap = paper(x, y, k, 13, 0.2);
    const pencil = 0.75 + 0.25 * smooth(0.55, 0.85, lines[i]); // altta hafif kalem izi
    const tone = 1 + bloom * 0.5 * wet - edge * 0.5;
    const lift = 0.24 + 0.12 * wet; // sulu boya açık ve havadardır
    // düz pigment katmanları: sadece aydınlık basamaklanır, renk kayması olmaz
    const r0 = clamp01(bR[i] * tone), g0 = clamp01(bG[i] * tone), b0 = clamp01(bB[i] * tone);
    const y0 = 0.299 * r0 + 0.587 * g0 + 0.114 * b0, q = Math.round(y0 * 6) / 6, ky = (y0 * 0.3 + q * 0.7) / Math.max(0.02, y0);
    const f = c => clamp01(clamp01(c * ky) * (1 - lift) + lift) * pap * pencil;
    return [f(r0), f(g0), f(b0)];
  });
}
function oil(img, o) {
  const k = unit(img), r = Math.max(2, Math.round((4 + 6 * ((o.detail ?? 50) / 100)) * k));
  const p = kuwahara(kuwahara(img, r), Math.max(2, Math.round(r * 0.6))), { width: w, height: h } = p;
  const Y = lumaOf(p), off = Math.max(1, Math.round(k));
  return out(p, (i, x, y) => { // kabartma: fırça izi ve tuval dokusu
    const xr = Math.min(w - 1, x + off), yd = Math.min(h - 1, y + off);
    const emb = (Y[y * w + xr] - Y[i]) + (Y[yd * w + x] - Y[i]);
    const strokes = 0.94 + 0.06 * fbm(x / k / 3, y / k / 9, 33, 2);
    const canvas = 0.95 + 0.05 * hash(Math.round(x / k / 1.5), Math.round(y / k / 1.5), 31);
    const s = clamp01(1 + emb * 2.4) * canvas * strokes, d = p.data, q = i * 4;
    const sat = c => Y[i] + (c - Y[i]) * 1.15;
    return [clamp01(sat(d[q] / 255) * s), clamp01(sat(d[q + 1] / 255) * s), clamp01(sat(d[q + 2] / 255) * s)];
  });
}
function pastel(img, o) {
  const k = unit(img), soft = (o.detail ?? 60) / 100;
  const p = kuwahara(img, Math.max(2, Math.round((4 + 3 * soft) * k))), { R, G, B, Y } = split(p);
  return out(img, (i, x, y) => {
    const u = x / k, v = y / k;
    const tooth = hash(Math.round(u * 0.8 + v * 0.35), Math.round(v * 1.6), 41) * (0.5 + 0.5 * fbm(u / 8, v / 8, 42, 2)); // kağıdın pürüzü
    const cover = clamp01(0.6 + 0.4 * tooth + (1 - Y[i]) * 0.2); // tebeşir pürüzlü yerde kağıt görünür
    const lift = 0.22 + 0.13 * soft, desat = 0.3;
    const f = (c, pc) => clamp01(((c * (1 - desat) + Y[i] * desat) * (1 - lift) + lift) * cover + pc * (1 - cover));
    return [f(R[i], 0.95), f(G[i], 0.94), f(B[i], 0.9)];
  });
}
function vignetteAt(x, y, w, h, amt) { const dx = x / w - 0.5, dy = y / h - 0.5; return 1 - amt * smooth(0.18, 0.75, dx * dx + dy * dy); }
function vintage(img, o) {
  const { width: w, height: h } = img, { R, G, B, Y } = split(img), fade = (o.detail ?? 60) / 100;
  return out(img, (i, x, y) => {
    const s = 0.45; let r = R[i] * (1 - s) + Y[i] * s, g = G[i] * (1 - s) + Y[i] * s, b = B[i] * (1 - s) + Y[i] * s;
    r = r * 0.92 + 0.1; g = g * 0.86 + 0.08; b = b * 0.7 + 0.06; // sepya ve solmuş siyahlar
    const lo = 0.04 + 0.08 * fade, hi = 0.94 - 0.06 * fade, vg = vignetteAt(x, y, w, h, 0.55);
    return [r, g, b].map(c => clamp01((lo + c * (hi - lo)) * vg));
  });
}
const FILM = {
  '70': { sat: 0.8, lift: [0.07, 0.06, 0.02], mul: [1.04, 0.98, 0.84], shadowTint: [-0.01, 0.02, -0.02], contrast: 0.9, grain: 0.07 },
  '90': { sat: 1.18, lift: [0.02, 0.02, 0.04], mul: [1.02, 1, 0.97], shadowTint: [-0.01, 0, 0.03], contrast: 1.12, grain: 0.05 },
  'analog': { sat: 0.92, lift: [0.05, 0.045, 0.04], mul: [1.03, 1, 0.95], shadowTint: [0.01, 0.005, -0.01], contrast: 0.95, grain: 0.06 },
};
function film(img, o) {
  const { width: w, height: h } = img, k = unit(img), { R, G, B, Y } = split(img), F = FILM[o.style] || FILM['70'];
  const gAmt = F.grain * (0.5 + (o.detail ?? 60) / 100);
  return out(img, (i, x, y) => {
    const g = (hash(Math.round(x / k), Math.round(y / k), 51) - 0.5) * gAmt * (1 - Math.abs(Y[i] - 0.5));
    const sh = 1 - smooth(0, 0.5, Y[i]);
    return [R[i], G[i], B[i]].map((c, j) => {
      let v = Y[i] + (c - Y[i]) * F.sat;
      v = 0.5 + (v - 0.5) * F.contrast;
      v = F.lift[j] + v * F.mul[j] * (1 - F.lift[j]) + F.shadowTint[j] * sh;
      return clamp01((v + g) * vignetteAt(x, y, w, h, 0.25));
    });
  });
}
function worn(img, o) {
  const { width: w, height: h } = img, k = unit(img), { R, G, B, Y } = split(img), age = (o.detail ?? 60) / 100;
  const rnd = rng(77);
  const scratches = []; for (let s = 0; s < 6 + age * 14; s++) scratches.push({ x: rnd() * w, wob: rnd() * 6, len0: rnd() * h * 0.5, len1: (0.4 + rnd() * 0.6) * h, dark: rnd() < 0.3 });
  const creases = []; for (let c = 0; c < 2 + Math.round(age * 2); c++) { const a = rnd() * Math.PI; creases.push({ nx: Math.cos(a), ny: Math.sin(a), d: (rnd() - 0.5) * 0.7 * Math.max(w, h) }); }
  return out(img, (i, x, y) => {
    const s = 0.6; let r = R[i] * (1 - s) + Y[i] * s, g = G[i] * (1 - s) + Y[i] * s, b = B[i] * (1 - s) + Y[i] * s;
    r = r * 0.9 + 0.09; g = g * 0.85 + 0.08; b = b * 0.72 + 0.07;
    let m = 1, add = 0;
    for (const sc of scratches) if (y > sc.len0 && y < sc.len1) { const xx = sc.x + Math.sin(y / (40 * k) + sc.wob) * 3 * k; if (Math.abs(x - xx) < Math.max(0.6, 0.6 * k)) { if (sc.dark) m *= 0.75; else add += 0.25; } }
    for (const c of creases) { const dd = Math.abs((x - w / 2) * c.nx + (y - h / 2) * c.ny - c.d); if (dd < 2.5 * k) add += 0.12 * (1 - dd / (2.5 * k)); }
    const u = x / k, v = y / k;
    if (hash(Math.round(u / 2), Math.round(v / 2), 61) > 1 - 0.004 * age) m *= 0.3; // toz
    if (hash(Math.round(u / 3), Math.round(v / 3), 62) > 1 - 0.003 * age) add += 0.35;
    const ex = Math.min(x, w - 1 - x) / k, ey = Math.min(y, h - 1 - y) / k; // yıpranmış kenar
    const edge = smooth(4 + 10 * fbm(u / 15, v / 15, 63, 2), 14 + 10 * age, Math.min(ex, ey));
    const pap = paper(x, y, k, 64, 0.1 + 0.08 * age);
    return [r, g, b].map(c => { const v2 = clamp01((c * m + add) * pap); return v2 * edge + 0.95 * (1 - edge); });
  });
}
function polaroid(img, o) {
  const { width: w, height: h } = img, src = img.data;
  const side = Math.round(Math.min(w, h) * 0.05), bottom = o.style === 'frame' ? side : Math.round(Math.min(w, h) * 0.18);
  const iw = w - side * 2, ih = h - side - bottom, sc = Math.max(w / iw, h / ih); // fotoğraf çerçeveye sığar, ortadan kırpılır
  const fade = (o.detail ?? 60) / 100;
  return out(img, (i, x, y) => {
    if (x < side || x >= w - side || y < side || y >= h - bottom) { const n = 0.985 - 0.02 * hash(x >> 2, y >> 2, 71); return [n, n * 0.995, n * 0.97]; }
    const fx = (x - side - iw / 2) / iw, fy = (y - side - ih / 2) / ih;
    const px = Math.min(w - 1, Math.max(0, Math.round(w / 2 + fx * iw * sc))), py = Math.min(h - 1, Math.max(0, Math.round(h / 2 + fy * ih * sc)));
    const p = (py * w + px) * 4, lift = 0.05 + 0.08 * fade;
    return [src[p] / 255, src[p + 1] / 255, src[p + 2] / 255].map((c, j) => clamp01(lift + c * (0.93 - lift) * [1.02, 1, 0.92][j]));
  });
}
function leak(img, o) {
  const { width: w, height: h } = img, { R, G, B } = split(img), amt = (o.detail ?? 60) / 100;
  const pos = { left: [0, 0.3], right: [1, 0.6], top: [0.7, 0] }[o.style || 'left'] || [0, 0.3];
  const k = unit(img);
  return out(img, (i, x, y) => {
    const dx = x / w - pos[0], dy = (y / h - pos[1]) * 0.6, d = Math.sqrt(dx * dx + dy * dy);
    const wob = fbm(x / k / 120, y / k / 120, 81, 2);
    const t = clamp01(1 - d / (0.55 + 0.25 * wob)) ** 1.6 * (0.6 + 0.6 * amt);
    const lc = [1, 0.42 + 0.3 * (1 - t), 0.12]; // turuncu → kırmızı
    return [R[i], G[i], B[i]].map((c, j) => clamp01(1 - (1 - c) * (1 - lc[j] * t))); // ekran karışımı
  });
}
function bw(img, o) {
  const { R, G, B } = split(img), st = o.style || 'classic';
  return out(img, i => {
    let v = 0.25 * R[i] + 0.65 * G[i] + 0.1 * B[i];
    if (st === 'hard') v = smooth(0.08, 0.92, v);
    else if (st === 'soft') v = 0.1 + 0.78 * (0.5 + (v - 0.5) * 0.8);
    else v = 0.5 + (v - 0.5) * 1.12;
    v = clamp01(v); return [v, v, v];
  });
}
function halftone(img, o) {
  const { width: w, height: h } = img, k = unit(img), src = img.data, cell = Math.max(3, (4 + 10 * ((o.detail ?? 50) / 100)) * k);
  const color = o.style === 'color', ang = Math.PI / 4, cs = Math.cos(ang), sn = Math.sin(ang);
  const sample = (u, v) => { // ızgara hücresinin merkezindeki renk
    const cx = (Math.floor(u / cell) + 0.5) * cell, cy = (Math.floor(v / cell) + 0.5) * cell;
    const x = Math.round(cx * cs + cy * sn), y = Math.round(-cx * sn + cy * cs);
    const px = Math.min(w - 1, Math.max(0, x)), py = Math.min(h - 1, Math.max(0, y)), p = (py * w + px) * 4;
    return { r: src[p] / 255, g: src[p + 1] / 255, b: src[p + 2] / 255, cx, cy };
  };
  return out(img, (i, x, y) => {
    const u = x * cs - y * sn, v = x * sn + y * cs, s = sample(u, v);
    const Y = 0.299 * s.r + 0.587 * s.g + 0.114 * s.b;
    const rad = Math.sqrt(1 - Y) * cell * 0.62, d = Math.hypot(u - s.cx, v - s.cy);
    const ink = 1 - smooth(rad - 0.7, rad + 0.7, d);
    const pap = [0.97, 0.96, 0.92];
    if (!color) return pap.map(c => c * (1 - ink * 0.92));
    return pap.map((c, j) => c * (1 - ink) + [s.r, s.g, s.b][j] * ink * 0.95);
  });
}
export function hexToRgb01(hex) { let s = String(hex || '#000').replace('#', ''); if (s.length === 3) s = s.split('').map(c => c + c).join(''); const n = parseInt(s, 16) || 0; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
function duotone(img, o) {
  const Y = lumaOf(img), a = hexToRgb01(o.c1 || '#1b2a49'), b = hexToRgb01(o.c2 || '#f2c14e'), con = 0.8 + 0.6 * ((o.detail ?? 50) / 100);
  return out(img, i => { const t = smooth(0, 1, clamp01(0.5 + (Y[i] - 0.5) * con)); return [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * t); });
}
function mosaic(img, o) {
  const { width: w, height: h } = img, k = unit(img), src = img.data, st = o.style || 'pixel';
  const cell = Math.max(2, Math.round((6 + 30 * ((o.detail ?? 40) / 100)) * k));
  // hücre ortalamaları
  const cw = Math.ceil(w / cell), ch = Math.ceil(h / cell), avg = new Float32Array(cw * ch * 3), cnt = new Float32Array(cw * ch);
  if (st !== 'lowpoly') {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = ((y / cell) | 0) * cw + ((x / cell) | 0), p = (y * w + x) * 4; avg[c * 3] += src[p]; avg[c * 3 + 1] += src[p + 1]; avg[c * 3 + 2] += src[p + 2]; cnt[c]++; }
    for (let c = 0; c < cnt.length; c++) for (let j = 0; j < 3; j++) avg[c * 3 + j] /= Math.max(1, cnt[c]) * 255;
    const grout = st === 'tiles' ? Math.max(1, Math.round(cell * 0.08)) : 0;
    return out(img, (i, x, y) => {
      const cx = (x / cell) | 0, cy = (y / cell) | 0, c = cy * cw + cx;
      if (grout && ((x % cell) < grout || (y % cell) < grout)) return [0.93, 0.92, 0.9];
      const j = st === 'tiles' ? 0.94 + 0.06 * hash(cx, cy, 91) : 1;
      return [avg[c * 3] * j, avg[c * 3 + 1] * j, avg[c * 3 + 2] * j];
    });
  }
  // low poly: titreşimli ızgara üçgenleri, her üçgen ağırlık merkezindeki rengi alır
  const gx = cw + 1, gy = ch + 1, P = new Float32Array(gx * gy * 2), rnd = rng(97);
  for (let j = 0; j < gy; j++) for (let i2 = 0; i2 < gx; i2++) {
    const edgeX = i2 === 0 || i2 === gx - 1, edgeY = j === 0 || j === gy - 1;
    const jx = edgeX ? 0 : (rnd() - 0.5) * cell * 0.8, jy = edgeY ? 0 : (rnd() - 0.5) * cell * 0.8;
    P[(j * gx + i2) * 2] = Math.min(w, i2 * cell) + jx; P[(j * gx + i2) * 2 + 1] = Math.min(h, j * cell) + jy;
  }
  const at = (px, py) => { const x = Math.min(w - 1, Math.max(0, Math.round(px))), y = Math.min(h - 1, Math.max(0, Math.round(py))), p = (y * w + x) * 4; return [src[p] / 255, src[p + 1] / 255, src[p + 2] / 255]; };
  const o2 = { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
  const fillTri = (ax, ay, bx, by, cx, cy) => {
    const mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3, col = [0, 0, 0];
    for (const [px, py] of [[mx, my], [(mx + ax) / 2, (my + ay) / 2], [(mx + bx) / 2, (my + by) / 2], [(mx + cx) / 2, (my + cy) / 2]]) { const c = at(px, py); col[0] += c[0] / 4; col[1] += c[1] / 4; col[2] += c[2] / 4; }
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy)));
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(den) < 1e-6) return;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5;
      const l1 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den, l2 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den, l3 = 1 - l1 - l2;
      if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) continue;
      const p = (y * w + x) * 4; o2.data[p] = col[0] * 255; o2.data[p + 1] = col[1] * 255; o2.data[p + 2] = col[2] * 255; o2.data[p + 3] = src[p + 3];
    }
  };
  for (let j = 0; j < gy - 1; j++) for (let i2 = 0; i2 < gx - 1; i2++) {
    const q = (a, b) => [P[(b * gx + a) * 2], P[(b * gx + a) * 2 + 1]];
    const [ax, ay] = q(i2, j), [bx, by] = q(i2 + 1, j), [cx, cy] = q(i2, j + 1), [dx, dy] = q(i2 + 1, j + 1);
    if ((i2 + j) % 2) { fillTri(ax, ay, bx, by, dx, dy); fillTri(ax, ay, dx, dy, cx, cy); } else { fillTri(ax, ay, bx, by, cx, cy); fillTri(bx, by, dx, dy, cx, cy); }
  }
  return o2;
}

const FNS = { sketch, charcoal, ink, blueprint, watercolor, oil, pastel, vintage, film, worn, polaroid, leak, bw, halftone, duotone, mosaic };

// Araç tanımları (İleri araçlar ekranı ve "Nerede bulurum?" bunları kullanır)
const D = (label = 'Detay', v = 60) => ['detail', label, v];
const S = (key, list, def) => ({ choices: [key, list, def] });
export const ART_TOOLS = [
  { id: 'art-sketch', label: 'Eskiz (kurşun kalem)', hint: 'İnce kurşun kalem çizgileri, beyaz kağıt', group: 'Sanat: Çizim', sliders: [D('Çizgi koyuluğu', 55)] },
  { id: 'art-charcoal', label: 'Kara kalem', hint: 'Koyu, yumuşak, dağınık kömür etkisi', group: 'Sanat: Çizim', sliders: [D('Koyuluk', 55)] },
  { id: 'art-ink', label: 'Mürekkep çizgi', hint: 'Sadece net çizgiler, beyaz zemin', group: 'Sanat: Çizim', sliders: [D('Çizgi miktarı', 55)] },
  { id: 'art-blueprint', label: 'Mavi plan', hint: 'Mavi zemin üstüne beyaz teknik çizgi', group: 'Sanat: Çizim', sliders: [D('Çizgi miktarı', 55)] },
  { id: 'art-watercolor', label: 'Sulu boya', hint: 'Yumuşak lekeler, kağıda yayılan renk', group: 'Sanat: Boya', sliders: [D('Islaklık', 60)], cap: 2400 },
  { id: 'art-oil', label: 'Yağlı boya', hint: 'Fırça darbeli tablo görünümü', group: 'Sanat: Boya', sliders: [D('Fırça büyüklüğü', 50)], cap: 2400 },
  { id: 'art-pastel', label: 'Pastel', hint: 'Açık, tebeşirli yumuşak renkler', group: 'Sanat: Boya', sliders: [D('Yumuşaklık', 60)], cap: 2400 },
  { id: 'art-vintage', label: 'Vintage', hint: 'Solmuş renk, sepya, kenar kararması', group: 'Sanat: Eski fotoğraf', sliders: [D('Solma', 60)] },
  { id: 'art-film', label: 'Film', hint: 'Grenli film renkleri', group: 'Sanat: Eski fotoğraf', sliders: [D('Gren', 50)], ...S('style', [['70', "70'ler"], ['90', "90'lar"], ['analog', 'Analog makine']], '70') },
  { id: 'art-worn', label: 'Eskimiş baskı', hint: 'Çizik, toz, kırışık, yıpranmış kenar', group: 'Sanat: Eski fotoğraf', sliders: [D('Yaş', 60)] },
  { id: 'art-polaroid', label: 'Polaroid çerçeve', hint: 'Altı geniş beyaz çerçeve; fotoğraf içine sığar', group: 'Sanat: Eski fotoğraf', sliders: [D('Solma', 40)], ...S('style', [['polaroid', 'Polaroid'], ['frame', 'Fotoblok']], 'polaroid') },
  { id: 'art-leak', label: 'Işık sızıntısı', hint: 'Filmdeki turuncu-kırmızı ışık izi', group: 'Sanat: Eski fotoğraf', sliders: [D('Güç', 60)], ...S('style', [['left', 'Soldan'], ['right', 'Sağdan'], ['top', 'Üstten']], 'left') },
  { id: 'art-bw', label: 'Siyah beyaz', hint: 'Klasik, sert ya da yumuşak gri tonlar', group: 'Sanat: Eski fotoğraf', sliders: [], ...S('style', [['classic', 'Klasik'], ['hard', 'Sert'], ['soft', 'Yumuşak']], 'classic') },
  { id: 'art-halftone', label: 'Halftone', hint: 'Gazete baskısı noktaları', group: 'Sanat: Grafik', sliders: [D('Nokta büyüklüğü', 45)], ...S('style', [['mono', 'Siyah'], ['color', 'Renkli']], 'mono') },
  { id: 'art-duotone', label: 'İki renk (duotone)', hint: 'Fotoğrafı iki renge çevirir; marka renkleriyle', group: 'Sanat: Grafik', sliders: [D('Kontrast', 50)], colors2: [['c1', 'Gölge rengi', '#1b2a49'], ['c2', 'Işık rengi', '#f2c14e']] },
  { id: 'art-mosaic', label: 'Mozaik ve piksel', hint: 'Piksel, mozaik taşı ya da üçgenlerle (low poly)', group: 'Sanat: Grafik', sliders: [D('Parça büyüklüğü', 35)], ...S('style', [['pixel', 'Piksel'], ['tiles', 'Mozaik'], ['lowpoly', 'Low poly']], 'lowpoly') },
].map(t => ({ ...t, art: true, sliders: [...t.sliders, ['amount', 'Etki gücü', 100]] }));

// Sanat modunu çalıştır; "Etki gücü" sonucu orijinalle karıştırır
export function runArt(id, img, o = {}) {
  const fn = FNS[String(id).replace(/^art-/, '')];
  if (!fn) throw new Error('Bilinmeyen sanat modu: ' + id);
  const res = fn(img, o);
  const a = clamp01((o.amount ?? 100) / 100);
  if (a < 1 && res.width === img.width && res.height === img.height) {
    const d = res.data, s = img.data;
    for (let p = 0; p < d.length; p += 4) for (let c = 0; c < 3; c++) d[p + c] = s[p + c] + (d[p + c] - s[p + c]) * a;
  }
  return res;
}
