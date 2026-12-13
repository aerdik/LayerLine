// Doldurma motoru: içerikten doldurarak nesne silme ve fotoğrafı genişletme. Yapay zeka yok, klasik görüntü işleme.
// Yöntem: çok ölçekli PatchMatch (Barnes ve ark.) + yama oylaması (Wexler ve ark.).
// • Kaba ölçekte delik soğan kabuğu gibi kenardan içeri, en benzer yamanın merkeziyle doldurulur (çizgiler devam eder).
// • Her ölçekte: yayılma + giderek daralan rastgele arama, sonra örtüşen yamaların ağırlıklı oylaması.
// • Yama uzaklığında renk (Y, Cb, Cr) yanında parlaklık eğimi de var: kenarlar ve düz çizgiler kopmadan sürer.
// • Arama sınırlı çözünürlükte (iPhone için hızlı), sonra eşleşme alanı büyütülüp yalnız deliğin çevresinde tam
//   çözünürlükte ince geçiş yapılır: doku bulanıklaşmaz, aslının keskinliğinde gelir.
// • Son adımda kenar uyumsuzluğu (ışık farkı) zar gibi yumuşak bir düzeltmeyle deliğe yayılır: dikiş izi kalmaz.
// Girdi/çıktı: { width, height, data: RGBA } (ImageData benzeri). DOM gerektirmez; Node testlerinde ve worker'da çalışır.
import { clamp } from './util.js';
import { extendLines } from './fillines.js';

export class FillCancelled extends Error { constructor() { super('Doldurma durduruldu'); this.cancelled = true; } }

// ——————————————————— maske yardımcıları ———————————————————
// Maske: herhangi bir dizi; 1 ya da 0..255. Eşik değerin yarısı.
export function binMask(m, n, th = null) {
  let mx = 0; for (let i = 0; i < n; i++) if (m[i] > mx) mx = m[i];
  const t = th ?? (mx > 1 ? 127 : 0.5), out = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (m[i] > t) out[i] = 1;
  return out;
}
export function maskBBox(m, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) { const o = y * w; for (let x = 0; x < w; x++) if (m[o + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}
export function maskCount(m) { let n = 0; for (let i = 0; i < m.length; i++) if (m[i]) n++; return n; }
// En yakın dolu piksele uzaklık (pah ölçüsü 3-4, piksel cinsinden yaklaşık Öklid)
export function distanceTo(m, w, h) {
  const BIG = 1e9, d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = m[i] ? 0 : BIG;
  const A = 1, B = Math.SQRT2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; let v = d[i]; if (!v) continue;
    if (x > 0) v = Math.min(v, d[i - 1] + A);
    if (y > 0) { v = Math.min(v, d[i - w] + A); if (x > 0) v = Math.min(v, d[i - w - 1] + B); if (x < w - 1) v = Math.min(v, d[i - w + 1] + B); }
    d[i] = v;
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x; let v = d[i]; if (!v) continue;
    if (x < w - 1) v = Math.min(v, d[i + 1] + A);
    if (y < h - 1) { v = Math.min(v, d[i + w] + A); if (x < w - 1) v = Math.min(v, d[i + w + 1] + B); if (x > 0) v = Math.min(v, d[i + w - 1] + B); }
    d[i] = v;
  }
  return d;
}
// Maskeyi r piksel büyüt (yuvarlak)
export function growBin(m, w, h, r) {
  if (r <= 0) return Uint8Array.from(m);
  const d = distanceTo(m, w, h), out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) if (d[i] <= r + 1e-6) out[i] = 1;
  return out;
}
// Yumuşak kenar: delikte 1, dışarı doğru f piksel boyunca yumuşakça 0'a iner
export function featherAlpha(hole, w, h, f) {
  const a = new Float32Array(w * h);
  if (f <= 0.5) { for (let i = 0; i < a.length; i++) a[i] = hole[i] ? 1 : 0; return a; }
  const d = distanceTo(hole, w, h);
  for (let i = 0; i < a.length; i++) { const t = clamp(1 - d[i] / (f + 1), 0, 1); a[i] = t * t * (3 - 2 * t); }
  return a;
}
// Kement: çokgenin içi (çift-tek kuralı), noktalar piksel cinsinden [[x,y],…]
export function lassoMask(pts, w, h) {
  const m = new Uint8Array(w * h); if (!pts || pts.length < 3) return m;
  let ymin = h, ymax = -1; for (const [, y] of pts) { ymin = Math.min(ymin, y); ymax = Math.max(ymax, y); }
  const ya = Math.max(0, Math.floor(ymin)), yb = Math.min(h - 1, Math.ceil(ymax)), xs = [];
  for (let y = ya; y <= yb; y++) {
    const cy = y + 0.5; xs.length = 0;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[j];
      if ((y1 > cy) !== (y2 > cy)) xs.push(x1 + (cy - y1) / (y2 - y1) * (x2 - x1));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const xa = Math.max(0, Math.ceil(xs[k] - 0.5)), xb = Math.min(w - 1, Math.floor(xs[k + 1] - 0.5));
      for (let x = xa; x <= xb; x++) m[y * w + x] = 1;
    }
  }
  return m;
}
// Yumuşak fırça darbesi: m 0..255 (Uint8), hard 0..1 (1 = sert kenar), erase: siler
export function brushDab(m, w, h, x, y, r, hard = 0.7, erase = false) {
  const x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(w - 1, Math.ceil(x + r)), y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(h - 1, Math.ceil(y + r));
  const core = clamp(hard, 0, 1) * r;
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const d = Math.hypot(xx + 0.5 - x, yy + 0.5 - y); if (d > r) continue;
    let v = d <= core ? 1 : 1 - (d - core) / Math.max(1e-3, r - core); v = v * v * (3 - 2 * v);
    const i = yy * w + xx, val = Math.round(v * 255);
    if (erase) m[i] = Math.min(m[i], 255 - val); else if (val > m[i]) m[i] = val;
  }
}

// ——————————————————— iç yardımcılar ———————————————————
function rng(seed) { let s = (seed >>> 0) || 0x9e3779b9; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const toRGB = img => { const n = img.width * img.height, f = new Float32Array(n * 3), d = img.data; for (let i = 0; i < n; i++) { f[i * 3] = d[i * 4]; f[i * 3 + 1] = d[i * 4 + 1]; f[i * 3 + 2] = d[i * 4 + 2]; } return f; };
// RGB → yama özellikleri: Y, Cb, Cr (renk biraz ağır) ve isteğe bağlı Y eğimi (yapı)
const CH_W = [1, 1.3, 1.3];
function features(rgb, w, h, grad, tex = null, texW = 0) {
  const n = w * h, C = (grad ? 5 : 3) + (tex ? 2 : 0), F = new Float32Array(n * C);
  for (let i = 0; i < n; i++) {
    const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2], y = 0.299 * r + 0.587 * g + 0.114 * b;
    F[i * C] = y; F[i * C + 1] = (b - y) * 0.564 * CH_W[1]; F[i * C + 2] = (r - y) * 0.713 * CH_W[2];
  }
  if (grad) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, xl = x > 0 ? i - 1 : i, xr = x < w - 1 ? i + 1 : i, yu = y > 0 ? i - w : i, yd = y < h - 1 ? i + w : i;
    F[i * C + 3] = (F[xr * C] - F[xl * C]) * grad; F[i * C + 4] = (F[yd * C] - F[yu * C]) * grad;
  }
  if (tex) { const o = C - 2; for (let i = 0; i < n; i++) { F[i * C + o] = tex[i * 2] * texW; F[i * C + o + 1] = tex[i * 2 + 1] * texW; } }
  return { F, C };
}
// Doku özelliği (Newson ve ark.): yatay ve dikey parlaklık değişiminin pencere ortalaması. Kaba ölçekte ince
// desenler (çizgili kaplama, jaluzi, çim) griye döner; bu iki sayı onların yönünü ve sertliğini taşır, böylece
// delik yanlış dokuyla (yatay yerine dikey çizgi) başlamaz.
function textureOf(L, r) {
  const { w, h, rgb, hole } = L, n = w * h, Y = new Float32Array(n), g = new Float32Array(n * 2), k = new Float32Array(n);
  for (let i = 0; i < n; i++) Y[i] = 0.299 * rgb[i * 3] + 0.587 * rgb[i * 3 + 1] + 0.114 * rgb[i * 3 + 2];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (hole[i] || hole[i - 1] || hole[i + 1] || hole[i - w] || hole[i + w]) continue; g[i * 2] = Math.abs(Y[i + 1] - Y[i - 1]) / 2; g[i * 2 + 1] = Math.abs(Y[i + w] - Y[i - w]) / 2; k[i] = 1; }
  // kutu ortalaması (yalnız geçerli pikseller), toplamlı tablo ile
  const S = new Float64Array((w + 1) * (h + 1) * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, a = ((y + 1) * (w + 1) + x + 1) * 3, b = (y * (w + 1) + x + 1) * 3, c = ((y + 1) * (w + 1) + x) * 3, d = (y * (w + 1) + x) * 3; for (let ch = 0; ch < 3; ch++) S[a + ch] = (ch < 2 ? g[i * 2 + ch] : k[i]) + S[b + ch] + S[c + ch] - S[d + ch]; }
  const tex = new Float32Array(n * 2), R = r + 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1), y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1);
    const A = (y0 * (w + 1) + x0) * 3, B = (y0 * (w + 1) + x1) * 3, Cc = (y1 * (w + 1) + x0) * 3, D = (y1 * (w + 1) + x1) * 3;
    const cnt = S[D + 2] - S[B + 2] - S[Cc + 2] + S[A + 2]; if (cnt < 1) continue;
    const i = y * w + x; tex[i * 2] = (S[D] - S[B] - S[Cc] + S[A]) / cnt; tex[i * 2 + 1] = (S[D + 1] - S[B + 1] - S[Cc + 1] + S[A + 1]) / cnt;
  }
  return tex;
}
function halfTex(Lf, Lc) { // bilinen çocukların ortalaması
  const tex = new Float32Array(Lc.w * Lc.h * 2);
  for (let y = 0; y < Lc.h; y++) for (let x = 0; x < Lc.w; x++) { let a = 0, b = 0, k = 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const yy = Math.min(Lf.h - 1, y * 2 + dy), xx = Math.min(Lf.w - 1, x * 2 + dx), i = yy * Lf.w + xx; if (Lf.hole[i]) continue; a += Lf.tex[i * 2]; b += Lf.tex[i * 2 + 1]; k++; }
    if (k) { const i = y * Lc.w + x; tex[i * 2] = a / k; tex[i * 2 + 1] = b / k; } }
  return tex;
}
// Yarıya küçült: delik = dört çocuktan biri delikse; renk = bilinen çocukların ortalaması
function halfLevel(L) {
  const w = Math.max(1, Math.ceil(L.w / 2)), h = Math.max(1, Math.ceil(L.h / 2)), n = w * h;
  const rgb = new Float32Array(n * 3), hole = new Uint8Array(n), bad = new Uint8Array(n), area = L.area ? new Uint8Array(n) : null;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s0 = 0, s1 = 0, s2 = 0, k = 0, t0 = 0, t1 = 0, t2 = 0, kk = 0, ho = 0, bd = 0, ar = 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const yy = Math.min(L.h - 1, y * 2 + dy), xx = Math.min(L.w - 1, x * 2 + dx), i = yy * L.w + xx;
      t0 += L.rgb[i * 3]; t1 += L.rgb[i * 3 + 1]; t2 += L.rgb[i * 3 + 2]; kk++;
      if (L.hole[i]) { ho = 1; continue; }
      if (L.bad[i]) bd = 1;
      if (area && L.area[i]) ar = 1;
      s0 += L.rgb[i * 3]; s1 += L.rgb[i * 3 + 1]; s2 += L.rgb[i * 3 + 2]; k++;
    }
    const i = y * w + x; hole[i] = ho; bad[i] = bd; if (area) area[i] = ar;
    if (k) { rgb[i * 3] = s0 / k; rgb[i * 3 + 1] = s1 / k; rgb[i * 3 + 2] = s2 / k; } else { rgb[i * 3] = t0 / kk; rgb[i * 3 + 1] = t1 / kk; rgb[i * 3 + 2] = t2 / kk; }
  }
  return { w, h, rgb, hole, bad, area };
}
// Geçerli kaynak merkezleri: yamanın tamamı fotoğrafın içinde, delik ve yasak bölge içermiyor, merkez (varsa) kaynak bölgesinde
function validSources(L, r) {
  const { w, h, hole, bad, area } = L, n = w * h;
  const S = new Int32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { const i = y * w + x; row += (hole[i] || bad[i]) ? 1 : 0; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + row; } }
  const valid = new Uint8Array(n), list = [];
  for (let y = r; y < h - r; y++) for (let x = r; x < w - r; x++) {
    const i = y * w + x; if (area && !area[i]) continue;
    const a = (y - r) * (w + 1) + (x - r), b = (y - r) * (w + 1) + (x + r + 1), c = (y + r + 1) * (w + 1) + (x - r), d = (y + r + 1) * (w + 1) + (x + r + 1);
    if (S[d] - S[b] - S[c] + S[a] === 0) { valid[i] = 1; list.push(i); }
  }
  return { valid, list: Int32Array.from(list) };
}
// Yama uzaklığı (piksel başına ortalama kare fark); hedef yamanın dışarı taşan kısmı atlanır; erken kesme
function pdist(F, C, w, h, t, s, r, best) {
  const tx = t % w, ty = (t - tx) / w, sx = s % w;
  const xa = tx - r < 0 ? -tx : -r, xb = tx + r > w - 1 ? w - 1 - tx : r, ya = ty - r < 0 ? -ty : -r, yb = ty + r > h - 1 ? h - 1 - ty : r;
  const cols = xb - xa + 1, npx = cols * (yb - ya + 1), lim = best * npx, len = cols * C;
  let sum = 0;
  for (let dy = ya; dy <= yb; dy++) {
    let ti = (t + dy * w + xa) * C, si = (s + dy * w + xa) * C;
    for (let k = 0; k < len; k++) { const e = F[ti + k] - F[si + k]; sum += e * e; }
    if (sum > lim) return sum / npx;
  }
  void sx;
  return sum / npx;
}

// Soğan kabuğu başlangıcı (en kaba ölçek): delik kenardan içeri, bilinen/dolmuş piksellere en çok benzeyen yamanın merkeziyle dolar
function onionInit(L, r, src, nn, rand, near = 20) {
  const { w, h, rgb, hole } = L, n = w * h, lam = near / Math.hypot(w, h);
  const done = new Uint8Array(n); for (let i = 0; i < n; i++) done[i] = hole[i] ? 0 : 1;
  // sıra: kenardan içeri katman katman
  let front = [];
  for (let i = 0; i < n; i++) if (hole[i]) { const x = i % w, y = (i - x) / w; if ((x > 0 && !hole[i - 1]) || (x < w - 1 && !hole[i + 1]) || (y > 0 && !hole[i - w]) || (y < h - 1 && !hole[i + w])) front.push(i); }
  const queued = new Uint8Array(n); for (const i of front) queued[i] = 1;
  const holeN = maskCount(hole), exhaustive = src.list.length * holeN < 6e5;
  const Y = new Float32Array(n); for (let i = 0; i < n; i++) Y[i] = 0.299 * rgb[i * 3] + 0.587 * rgb[i * 3 + 1] + 0.114 * rgb[i * 3 + 2];
  const md = (t, s, best) => { // yalnız bilinen/dolmuş pikseller üzerinden uzaklık
    const tx = t % w, ty = (t - tx) / w; let sum = 0, cnt = 0;
    for (let dy = -r; dy <= r; dy++) { const yy = ty + dy; if (yy < 0 || yy >= h) continue;
      for (let dx = -r; dx <= r; dx++) { const xx = tx + dx; if (xx < 0 || xx >= w) continue; const q = yy * w + xx; if (!done[q]) continue;
        const p = s + dy * w + dx, a = q * 3, b = p * 3; const e0 = rgb[a] - rgb[b], e1 = rgb[a + 1] - rgb[b + 1], e2 = rgb[a + 2] - rgb[b + 2], ey = Y[q] - Y[p];
        sum += e0 * e0 + e1 * e1 + e2 * e2 + ey * ey; cnt++; }
      if (cnt && sum > best * cnt * 1.5) break; }
    return cnt ? sum / cnt : 1e12;
  };
  while (front.length) {
    // önce çevresi en dolu (güvenilir) pikseller: çizgiler ve kenarlar içeri doğru düzgün uzar
    const sc = front.map(i => { const x = i % w, y = (i - x) / w; let c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && done[yy * w + xx]) c++; } return c; });
    const order = front.map((v, k) => k).sort((a, b) => sc[b] - sc[a]);
    const next = [];
    for (const k of order) {
      const t = front[k], tx = t % w, ty = (t - tx) / w;
      let best = -1, bd = Infinity;
      const tryC = c => { if (c < 0 || c >= n || !src.valid[c]) return; const cx = c % w, pen = lam * Math.hypot(cx - tx, (c - cx) / w - ty); if (pen >= bd) return; const d = md(t, c, bd - pen) + pen; if (d < bd) { bd = d; best = c; } };
      if (exhaustive) for (let j = 0; j < src.list.length; j++) tryC(src.list[j]);
      else {
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = tx + dx, yy = ty + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const q = yy * w + xx; if (hole[q] && done[q] && nn[q] >= 0) { const c = nn[q] - dx - dy * w, cx = (nn[q] % w) - dx; if (cx >= 0 && cx < w) tryC(c); } }
        for (let j = 0; j < 80; j++) tryC(src.list[(rand() * src.list.length) | 0]);
        if (best >= 0) for (let rad = 4; rad >= 1; rad >>= 1) { const bx = best % w, by = (best - bx) / w; for (let j = 0; j < 4; j++) { const cx = bx + Math.round((rand() * 2 - 1) * rad), cy = by + Math.round((rand() * 2 - 1) * rad); if (cx >= 0 && cy >= 0 && cx < w && cy < h) tryC(cy * w + cx); } }
      }
      if (best < 0) best = src.list[(rand() * src.list.length) | 0];
      nn[t] = best; done[t] = 1;
      rgb[t * 3] = rgb[best * 3]; rgb[t * 3 + 1] = rgb[best * 3 + 1]; rgb[t * 3 + 2] = rgb[best * 3 + 2]; Y[t] = Y[best];
      if (L.tex) { L.tex[t * 2] = L.tex[best * 2]; L.tex[t * 2 + 1] = L.tex[best * 2 + 1]; }
      for (const q of [t - 1, t + 1, t - w, t + w]) { if (q < 0 || q >= n || queued[q] || !hole[q]) continue; const qx = q % w; if (Math.abs(qx - tx) > 1) continue; queued[q] = 1; next.push(q); }
    }
    front = next;
  }
}
// Delik ve r piksellik çevresi (oylamaya katılan yamaların merkezleri)
function targetList(hole, w, h, r) {
  const g = growSquare(hole, w, h, r), list = []; for (let i = 0; i < g.length; i++) if (g[i]) list.push(i);
  return Int32Array.from(list);
}
function growSquare(m, w, h, r) {
  const a = new Uint8Array(w * h), b = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { let last = -1e9; for (let x = 0; x < w; x++) { if (m[y * w + x]) last = x; if (x - last <= r) a[y * w + x] = 1; } last = 1e9; for (let x = w - 1; x >= 0; x--) { if (m[y * w + x]) last = x; if (last - x <= r) a[y * w + x] = 1; } }
  for (let x = 0; x < w; x++) { let last = -1e9; for (let y = 0; y < h; y++) { if (a[y * w + x]) last = y; if (y - last <= r) b[y * w + x] = 1; } last = 1e9; for (let y = h - 1; y >= 0; y--) { if (a[y * w + x]) last = y; if (last - y <= r) b[y * w + x] = 1; } }
  return b;
}

// Bir ölçekte EM: PatchMatch taramaları + oylama
function solveLevel(L, o) {
  const { w, h, rgb, hole } = L, n = w * h, r = o.r, rand = o.rand;
  const src = validSources(L, r);
  const T = targetList(hole, w, h, r);
  const nn = L.nn || new Int32Array(n).fill(-1), nd = new Float32Array(n);
  L.nn = nn;
  if (!src.list.length) { membraneFill(rgb, hole, w, h); return; }
  const pick = () => src.list[(rand() * src.list.length) | 0];
  if (o.onion) onionInit(L, r, src, nn, rand, o.near ?? 20);
  for (const t of T) if (nn[t] < 0 || !src.valid[nn[t]]) nn[t] = pick();
  const maxR = o.searchR || Math.max(w, h);
  // yakınlık tercihi: eşit iyi iki kaynaktan deliğe yakın olanı seçilir (uzaktaki benzer doku yerine hemen yandaki
  // çim/duvar; kaba ölçekte ince desenler griye dönünce yanlış bölgeye kaymayı da önler)
  const lam = (o.near ?? 20) / Math.hypot(w, h);
  for (let em = 0; em < o.em; em++) {
    const { F, C } = features(rgb, w, h, o.grad, o.tex ? L.tex : null, o.texW ?? 1.5);
    for (const t of T) { const tx = t % w, ty = (t - tx) / w, c = nn[t], cx = c % w; nd[t] = pdist(F, C, w, h, t, c, r, Infinity) + lam * Math.hypot(cx - tx, (c - cx) / w - ty); }
    for (let sw = 0; sw < o.sweeps; sw++) {
      const fwd = (em * o.sweeps + sw) % 2 === 0, s = fwd ? 1 : -1;
      for (let k = fwd ? 0 : T.length - 1; fwd ? k < T.length : k >= 0; k += s) {
        const t = T[k], tx = t % w, ty = (t - tx) / w;
        let b = nn[t], bd = nd[t];
        const cost = c => { const cx = c % w, p = lam * Math.hypot(cx - tx, (c - cx) / w - ty); return p >= bd ? Infinity : pdist(F, C, w, h, t, c, r, bd - p) + p; };
        // yayılma: sol/üst (geri taramada sağ/alt) komşunun eşinin yanı
        const qx = tx - s;
        if (qx >= 0 && qx < w) { const q = t - s, c0 = nn[q]; if (c0 >= 0) { const cx = (c0 % w) + s; if (cx >= 0 && cx < w) { const c = c0 + s; if (src.valid[c] && c !== b) { const d = cost(c); if (d < bd) { bd = d; b = c; } } } } }
        const q2 = t - s * w;
        if (q2 >= 0 && q2 < n) { const c0 = nn[q2]; if (c0 >= 0) { const c = c0 + s * w; if (c >= 0 && c < n && src.valid[c] && c !== b) { const d = cost(c); if (d < bd) { bd = d; b = c; } } } }
        // rastgele arama: giderek daralan pencere
        const bx = b % w, by = (b - bx) / w;
        for (let rad = maxR; rad >= 1; rad >>= 1) {
          const cx = bx + Math.round((rand() * 2 - 1) * rad), cy = by + Math.round((rand() * 2 - 1) * rad);
          if (cx < 0 || cy < 0 || cx >= w || cy >= h) continue;
          const c = cy * w + cx; if (!src.valid[c] || c === b) continue;
          const d = cost(c); if (d < bd) { bd = d; b = c; }
        }
        if (o.global) { const c = pick(); if (c !== b) { const d = cost(c); if (d < bd) { bd = d; b = c; } } }
        nn[t] = b; nd[t] = bd;
      }
      o.tick?.(T.length);
    }
    vote(L, T, nn, nd, r, em === o.em - 1 ? o.sharpLast : 1);
  }
}
// Oylama: delikteki her piksel, onu kapsayan yamaların önerdiği renklerin benzerlik ağırlıklı ortalaması
function vote(L, T, nn, nd, r, sharp = 1) {
  const { w, h, rgb, hole } = L, n = w * h;
  // σ²: yama uzaklıklarının %75'lik dilimi (Wexler)
  const sample = []; const step = Math.max(1, (T.length / 3000) | 0);
  for (let k = 0; k < T.length; k += step) sample.push(nd[T[k]]);
  sample.sort((a, b) => a - b);
  const s2 = Math.max(1, sample[Math.floor(sample.length * 0.75)] || 1) / sharp;
  const acc = new Float32Array(n * 3), ws = new Float32Array(n), tx2 = L.tex ? new Float32Array(n * 2) : null, tex = L.tex;
  for (const t of T) {
    const b = nn[t]; if (b < 0) continue;
    const wt = Math.exp(-nd[t] / (2 * s2)) + 1e-6, tx = t % w, ty = (t - tx) / w;
    for (let dy = -r; dy <= r; dy++) {
      const yy = ty + dy; if (yy < 0 || yy >= h) continue;
      for (let dx = -r; dx <= r; dx++) {
        const xx = tx + dx; if (xx < 0 || xx >= w) continue;
        const p = yy * w + xx; if (!hole[p]) continue;
        const sp = (b + dy * w + dx) * 3;
        acc[p * 3] += rgb[sp] * wt; acc[p * 3 + 1] += rgb[sp + 1] * wt; acc[p * 3 + 2] += rgb[sp + 2] * wt; ws[p] += wt;
        if (tx2) { const sq = (b + dy * w + dx) * 2; tx2[p * 2] += tex[sq] * wt; tx2[p * 2 + 1] += tex[sq + 1] * wt; }
      }
    }
  }
  for (let p = 0; p < n; p++) if (hole[p] && ws[p] > 0) { const k = 1 / ws[p]; rgb[p * 3] = acc[p * 3] * k; rgb[p * 3 + 1] = acc[p * 3 + 1] * k; rgb[p * 3 + 2] = acc[p * 3 + 2] * k; if (tx2) { tex[p * 2] = tx2[p * 2] * k; tex[p * 2 + 1] = tx2[p * 2 + 1] * k; } }
}
// Kaynak bulunamayan küçük ölçek: delik kenarlardan içeri yumuşakça dolar
function membraneFill(rgb, hole, w, h) {
  const d = new Float32Array(w * h * 3); // sıfır sınırla düzeltme değil, doğrudan değer: önce kenar ortalaması
  void d;
  laplaceInto(rgb, hole, w, h, 3, true);
}
// Laplace (zar) çözümü: hole içindeki değerler, sınır (bilinen) değerlere göre yumuşakça; basamaklı çok ölçek
function laplaceInto(V, hole, w, h, C, initFromEdges) {
  const n = w * h;
  if (w * h > 64 && Math.min(w, h) > 4) {
    // kaba ölçekte çöz, başlangıç değeri olarak büyüt
    const w2 = Math.ceil(w / 2), h2 = Math.ceil(h / 2), V2 = new Float32Array(w2 * h2 * C), H2 = new Uint8Array(w2 * h2);
    for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) {
      const i2 = y * w2 + x; let k = 0, all = 1; const s = new Float32Array(C);
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const yy = Math.min(h - 1, y * 2 + dy), xx = Math.min(w - 1, x * 2 + dx), i = yy * w + xx; if (hole[i]) continue; all = 0; for (let c = 0; c < C; c++) s[c] += V[i * C + c]; k++; }
      H2[i2] = all; if (k) for (let c = 0; c < C; c++) V2[i2 * C + c] = s[c] / k;
    }
    if (maskCount(H2) && maskCount(H2) < H2.length) {
      laplaceInto(V2, H2, w2, h2, C, initFromEdges);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!hole[i]) continue; const fx = clamp((x - 0.5) / 2, 0, w2 - 1), fy = clamp((y - 0.5) / 2, 0, h2 - 1), x0 = fx | 0, y0 = fy | 0, x1 = Math.min(w2 - 1, x0 + 1), y1 = Math.min(h2 - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
        for (let c = 0; c < C; c++) V[i * C + c] = (V2[(y0 * w2 + x0) * C + c] * (1 - tx) + V2[(y0 * w2 + x1) * C + c] * tx) * (1 - ty) + (V2[(y1 * w2 + x0) * C + c] * (1 - tx) + V2[(y1 * w2 + x1) * C + c] * tx) * ty; }
    }
  }
  const list = []; for (let i = 0; i < n; i++) if (hole[i]) list.push(i);
  for (let it = 0; it < 30; it++) for (const i of list) {
    const x = i % w; let k = 0; const base = i * C;
    for (let c = 0; c < C; c++) { let s = 0; k = 0; if (x > 0) { s += V[base - C + c]; k++; } if (x < w - 1) { s += V[base + C + c]; k++; } if (i >= w) { s += V[base - w * C + c]; k++; } if (i + w < n) { s += V[base + w * C + c]; k++; } if (k) V[base + c] = s / k; }
  }
}
// Eğim alanında birleştirme (Poisson): delikteki renkler, kaynak yamalarının kendi eğimlerine (doku ve ışık geçişi)
// ve deliğin kenarındaki gerçek piksellere en iyi uyacak şekilde yeniden kurulur. Parça sınırları ve ışık farkları
// kaybolur, doku keskin kalır. f = f0 + c; c çok ölçekli Gauss-Seidel ile çözülür.
function poissonBlend(L) {
  const { w, h, rgb, hole, nn } = L, n = w * h; if (!nn) return;
  const B = maskBBox(hole, w, h); if (!B) return;
  const x0 = Math.max(0, B.x0 - 1), y0 = Math.max(0, B.y0 - 1), x1 = Math.min(w - 1, B.x1 + 1), y1 = Math.min(h - 1, B.y1 + 1), bw = x1 - x0 + 1, bh = y1 - y0 + 1, m = bw * bh;
  const U = new Uint8Array(m), b = new Float32Array(m * 3), c = new Float32Array(m * 3);
  const NB = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const gx = x + x0, gy = y + y0, p = gy * w + gx, j = y * bw + x;
    if (!hole[p]) continue; U[j] = 1;
    const sp = nn[p], spx = sp >= 0 ? sp % w : -1;
    for (const [dx, dy] of NB) {
      const qx = gx + dx, qy = gy + dy; if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue;
      const q = qy * w + qx, dlt = dy * w + dx;
      for (let ch = 0; ch < 3; ch++) {
        const f0 = rgb[p * 3 + ch] - rgb[q * 3 + ch];
        let v = f0, k = 0, s = 0;
        if (sp >= 0 && spx + dx >= 0 && spx + dx < w && sp + dlt >= 0 && sp + dlt < n && !hole[sp + dlt]) { s += rgb[sp * 3 + ch] - rgb[(sp + dlt) * 3 + ch]; k++; }
        if (hole[q]) { const sq = nn[q], sqx = sq >= 0 ? sq % w : -1; if (sq >= 0 && sqx - dx >= 0 && sqx - dx < w && sq - dlt >= 0 && sq - dlt < n && !hole[sq - dlt]) { s += rgb[(sq - dlt) * 3 + ch] - rgb[sq * 3 + ch]; k++; } }
        if (k) v = s / k;
        b[j * 3 + ch] += v - f0;
      }
    }
  }
  let nu = 0; for (let j = 0; j < m; j++) nu += U[j]; // büyük delikte (genişletme) kaba ölçekteki çözüm zaten yakın: az döngü yeter
  mgSolve(c, b, U, bw, bh, 3, L.mgCycles || (nu > 4e5 ? 3 : nu > 1e5 ? 5 : 8));
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const j = y * bw + x; if (U[j] !== 1) continue; const p = (y + y0) * w + x + x0; for (let ch = 0; ch < 3; ch++) rgb[p * 3 + ch] = clamp(rgb[p * 3 + ch] + c[j * 3 + ch], 0, 255); }
}
// A c = b, A = komşu sayısı − komşu bilinmeyenler (U=1 bilinmeyen, U=0 sabit 0, U=2 alan dışı).
// Bilinmeyenlerin listesi ve komşuları bir kez çıkarılır (döngülerde dizi kurmamak için).
function gridOf(U, w, h) {
  const n = w * h; let len = 0; for (let i = 0; i < n; i++) if (U[i] === 1) len++;
  const list = new Int32Array(len), nb = new Int32Array(len * 4).fill(-1), deg = new Uint8Array(len);
  let k = 0;
  for (let i = 0; i < n; i++) {
    if (U[i] !== 1) continue; const x = i % w; list[k] = i; let d = 0;
    const q = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i >= w ? i - w : -1, i + w < n ? i + w : -1];
    for (let e = 0; e < 4; e++) { const j = q[e]; if (j < 0 || U[j] === 2) continue; d++; if (U[j] === 1) nb[k * 4 + e] = j; }
    deg[k++] = d;
  }
  return { list, nb, deg };
}
function gsSweeps(c, b, G, its) {
  const { list, nb, deg } = G, len = list.length;
  for (let it = 0; it < its; it++) for (let t = 0; t < len; t++) {
    const k = it & 1 ? len - 1 - t : t, d = deg[k]; if (!d) continue;
    const i = list[k] * 3; let s0 = b[i], s1 = b[i + 1], s2 = b[i + 2];
    for (let e = k * 4; e < k * 4 + 4; e++) { const j = nb[e]; if (j < 0) continue; const jj = j * 3; s0 += c[jj]; s1 += c[jj + 1]; s2 += c[jj + 2]; }
    c[i] = s0 / d; c[i + 1] = s1 / d; c[i + 2] = s2 / d;
  }
}
function residual(c, b, G, n) {
  const { list, nb, deg } = G, r = new Float32Array(n * 3);
  for (let k = 0; k < list.length; k++) {
    const i = list[k] * 3, d = deg[k]; let s0 = 0, s1 = 0, s2 = 0;
    for (let e = k * 4; e < k * 4 + 4; e++) { const j = nb[e]; if (j < 0) continue; const jj = j * 3; s0 += c[jj]; s1 += c[jj + 1]; s2 += c[jj + 2]; }
    r[i] = b[i] - (d * c[i] - s0); r[i + 1] = b[i + 1] - (d * c[i + 1] - s1); r[i + 2] = b[i + 2] - (d * c[i + 2] - s2);
  }
  return r;
}
function mgSolve(c, b, U, w, h, C, cycles = 3) {
  const n = w * h, G = gridOf(U, w, h);
  if (n <= 400 || Math.min(w, h) < 6) { gsSweeps(c, b, G, 120); return; }
  const w2 = Math.ceil(w / 2), h2 = Math.ceil(h / 2), U2 = new Uint8Array(w2 * h2).fill(2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, j = (y >> 1) * w2 + (x >> 1); if (U[i] === 0) U2[j] = 0; else if (U[i] === 1 && U2[j] === 2) U2[j] = 1; }
  const { list } = G, par = new Int32Array(list.length);
  for (let k = 0; k < list.length; k++) { const i = list[k], x = i % w, y = (i - x) / w; par[k] = (y >> 1) * w2 + (x >> 1); }
  for (let cy = 0; cy < cycles; cy++) {
    gsSweeps(c, b, G, 3);
    const r = residual(c, b, G, n), r2 = new Float32Array(w2 * h2 * 3), e2 = new Float32Array(w2 * h2 * 3);
    for (let k = 0; k < list.length; k++) { const i = list[k] * 3, j = par[k] * 3; r2[j] += r[i] * 0.5; r2[j + 1] += r[i + 1] * 0.5; r2[j + 2] += r[i + 2] * 0.5; }
    mgSolve(e2, r2, U2, w2, h2, C, 1);
    for (let k = 0; k < list.length; k++) { const i = list[k] * 3, j = par[k] * 3; c[i] += e2[j]; c[i + 1] += e2[j + 1]; c[i + 2] += e2[j + 2]; }
    gsSweeps(c, b, G, 3);
  }
}

// Bir ölçekten diğerine: eşleşme alanını (NNF) ve görüntüyü iki kat büyüt
function upLevel(Lc, Lf, r) {
  const { w, h } = Lf, n = w * h, nn = new Int32Array(n).fill(-1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const cx = Math.min(Lc.w - 1, x >> 1), cy = Math.min(Lc.h - 1, y >> 1), c = Lc.nn ? Lc.nn[cy * Lc.w + cx] : -1;
    if (c >= 0) { const sx = (c % Lc.w) * 2 + (x & 1), sy = ((c / Lc.w) | 0) * 2 + (y & 1); if (sx >= r && sy >= r && sx < w - r && sy < h - r) nn[i] = sy * w + sx; }
    if (Lf.hole[i] && Lf.tex && Lc.tex) { const ci = Math.min(Lc.h - 1, y >> 1) * Lc.w + Math.min(Lc.w - 1, x >> 1); Lf.tex[i * 2] = Lc.tex[ci * 2]; Lf.tex[i * 2 + 1] = Lc.tex[ci * 2 + 1]; }
    if (Lf.hole[i]) { // görüntü: kaba sonucun yumuşak büyütmesi
      const fx = clamp((x - 0.5) / 2, 0, Lc.w - 1), fy = clamp((y - 0.5) / 2, 0, Lc.h - 1), x0 = fx | 0, y0 = fy | 0, x1 = Math.min(Lc.w - 1, x0 + 1), y1 = Math.min(Lc.h - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
      for (let ch = 0; ch < 3; ch++) Lf.rgb[i * 3 + ch] = (Lc.rgb[(y0 * Lc.w + x0) * 3 + ch] * (1 - tx) + Lc.rgb[(y0 * Lc.w + x1) * 3 + ch] * tx) * (1 - ty) + (Lc.rgb[(y1 * Lc.w + x0) * 3 + ch] * (1 - tx) + Lc.rgb[(y1 * Lc.w + x1) * 3 + ch] * tx) * ty;
    }
  }
  Lf.nn = nn;
}
// Yeni ölçekte ilk tahmin: büyütülmüş eşleşmelerin oylaması (bulanık büyütmeden keskin)
function voteInit(L, r) {
  const { w, h, hole } = L, T = targetList(hole, w, h, r), src = validSources(L, r), nd = new Float32Array(w * h);
  for (const t of T) if (L.nn[t] >= 0 && !src.valid[L.nn[t]]) L.nn[t] = -1;
  vote(L, T, L.nn, nd, r, 1);
}

// ——————————————————— çok ölçekli çözücü ———————————————————
// rgb: Float32 (w*h*3, 0..255) yerinde doldurulur. hole: Uint8. bad: kaynak olarak kullanılmayacak pikseller.
// area: kaynak merkezleri yalnız burada olsun ("buradan al"). o.workMax: arama çözünürlüğü sınırı.
export function solveFill(rgb, w, h, hole, o = {}) {
  const r = o.patch ?? 3, workMax = o.workMax ?? 560, rand = rng(o.seed ?? 7);
  const levels = [{ w, h, rgb, hole, bad: o.bad || new Uint8Array(w * h), area: o.area || null }];
  // en kaba ölçek: delik kalınlığı birkaç yama boyuna inene ve fotoğraf çok küçülmeyene dek
  const dt = distanceTo(levels[0].hole.map(v => v ? 0 : 1), w, h);
  let thick = 0; for (let i = 0; i < dt.length; i++) if (hole[i] && dt[i] > thick) thick = dt[i];
  while (true) {
    const L = levels[levels.length - 1], div = 2 ** (levels.length - 1);
    const workOK = Math.max(L.w, L.h) <= workMax;
    if (workOK && (thick / div <= r * (o.coarse ?? 2.5) || Math.min(L.w, L.h) < 4 * r + 8)) break;
    if (Math.min(L.w, L.h) < 2 * r + 6) break;
    levels.push(halfLevel(L));
  }
  const workIdx = levels.findIndex(L => Math.max(L.w, L.h) <= workMax);
  if (o.tex !== false && workIdx >= 0) { levels[workIdx].tex = textureOf(levels[workIdx], r); for (let li = workIdx + 1; li < levels.length; li++) levels[li].tex = halfTex(levels[li - 1], levels[li]); }
  // ilerleme: her ölçeğin işi ≈ hedef piksel × tarama
  const plan = levels.map((L, li) => {
    const full = li >= workIdx, coarsest = li === levels.length - 1;
    const tn = maskCount(L.hole) * 1.6 + 10;
    const em = Math.max(1, Math.round((full ? (coarsest ? 5 : li === workIdx ? 3 : 4) : (tn > 6e5 ? 1 : 2)) * (o.emK ?? 1))); // emK < 1: hızlı önizleme
    const sweeps = full ? 2 : 1;
    return { full, coarsest, em, sweeps, cost: tn * em * sweeps * (full ? 1 : 0.6) };
  });
  const total = plan.reduce((a, p) => a + p.cost, 0); let done = 0;
  for (let li = levels.length - 1; li >= 0; li--) {
    const L = levels[li], P = plan[li], rr = P.full ? r : Math.min(r, 2);
    if (!P.coarsest) { upLevel(levels[li + 1], L, rr); voteInit(L, rr); }
    const unit = P.cost / Math.max(1, P.em * P.sweeps), fac = unit / Math.max(1, maskCount(L.hole) * 1.6 + 10);
    solveLevel(L, {
      r: rr, rand, em: P.em, sweeps: P.sweeps, onion: P.coarsest && o.init !== 'keep', grad: P.full ? (o.grad ?? 1.2) : 0,
      searchR: P.full ? 0 : 2, global: P.full, sharpLast: li === 0 ? 3 : 1, near: o.near, tex: P.full && !!L.tex, texW: o.texW,
      tick: n => { done += n * fac; if (o.onProgress) o.onProgress(Math.min(0.99, done / total)); if (o.shouldCancel && o.shouldCancel()) throw new FillCancelled(); },
    });
    if (li === 0 || li === workIdx) poissonBlend(L);
    levels[li + 1] && (levels[li + 1].rgb = null);
  }
  return { nn: levels[0].nn, levels: levels.length, workIdx };
}

// ——————————————————— üst düzey: nesne silme ———————————————————
// Kutu filtresiyle küçült (kırpılmış bölge)
function cropRGB(rgb, W, x0, y0, cw, ch) { const f = new Float32Array(cw * ch * 3); for (let y = 0; y < ch; y++) f.set(rgb.subarray(((y + y0) * W + x0) * 3, ((y + y0) * W + x0 + cw) * 3), y * cw * 3); return f; }
function cropMask(m, W, x0, y0, cw, ch) { const f = new Uint8Array(cw * ch); for (let y = 0; y < ch; y++) f.set(m.subarray((y + y0) * W + x0, (y + y0) * W + x0 + cw), y * cw); return f; }
function resizeRGB(src, w, h, W, H) { // alan ortalamalı küçültme
  const out = new Float32Array(W * H * 3), sx = w / W, sy = h / H;
  for (let y = 0; y < H; y++) { const ya = y * sy, yb = Math.min(h, (y + 1) * sy);
    for (let x = 0; x < W; x++) { const xa = x * sx, xb = Math.min(w, (x + 1) * sx); let s0 = 0, s1 = 0, s2 = 0, a = 0;
      for (let yy = ya | 0; yy < yb; yy++) { const wy = Math.min(yb, yy + 1) - Math.max(ya, yy); for (let xx = xa | 0; xx < xb; xx++) { const wgt = (Math.min(xb, xx + 1) - Math.max(xa, xx)) * wy, i = (yy * w + xx) * 3; s0 += src[i] * wgt; s1 += src[i + 1] * wgt; s2 += src[i + 2] * wgt; a += wgt; } }
      const o = (y * W + x) * 3; out[o] = s0 / a; out[o + 1] = s1 / a; out[o + 2] = s2 / a; } }
  return out;
}
function resizeMaskAny(m, w, h, W, H) { const out = new Uint8Array(W * H), sx = w / W, sy = h / H; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let yy = (y * sy) | 0; yy < Math.min(h, Math.ceil((y + 1) * sy)) && !v; yy++) for (let xx = (x * sx) | 0; xx < Math.min(w, Math.ceil((x + 1) * sx)); xx++) if (m[yy * w + xx]) { v = 1; break; } out[y * W + x] = v; } return out; }
function upsampleRGB(src, w, h, W, H) { const out = new Float32Array(W * H * 3), sx = w / W, sy = h / H; for (let y = 0; y < H; y++) { const fy = clamp((y + 0.5) * sy - 0.5, 0, h - 1), y0 = fy | 0, y1 = Math.min(h - 1, y0 + 1), ty = fy - y0; for (let x = 0; x < W; x++) { const fx = clamp((x + 0.5) * sx - 0.5, 0, w - 1), x0 = fx | 0, x1 = Math.min(w - 1, x0 + 1), tx = fx - x0, o = (y * W + x) * 3; for (let c = 0; c < 3; c++) out[o + c] = (src[(y0 * w + x0) * 3 + c] * (1 - tx) + src[(y0 * w + x1) * 3 + c] * tx) * (1 - ty) + (src[(y1 * w + x0) * 3 + c] * (1 - tx) + src[(y1 * w + x1) * 3 + c] * tx) * ty; } } return out; }

// Ayrı delik öbekleri (birbirine yakın lekeler bir arada): her öbek kendi çevresiyle çözülür
function clusters(m, w, h, gap) {
  const g = gap > 0 ? growSquare(m, w, h, gap) : m, lab = new Int32Array(w * h), out = [], st = [];
  let id = 0;
  for (let s = 0; s < g.length; s++) {
    if (!g[s] || lab[s]) continue; id++; let x0 = w, y0 = h, x1 = -1, y1 = -1, cnt = 0; st.push(s); lab[s] = id;
    while (st.length) { const i = st.pop(), x = i % w, y = (i - x) / w; if (m[i]) { cnt++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x > 0 && g[i - 1] && !lab[i - 1]) { lab[i - 1] = id; st.push(i - 1); } if (x < w - 1 && g[i + 1] && !lab[i + 1]) { lab[i + 1] = id; st.push(i + 1); }
      if (y > 0 && g[i - w] && !lab[i - w]) { lab[i - w] = id; st.push(i - w); } if (y < h - 1 && g[i + w] && !lab[i + w]) { lab[i + w] = id; st.push(i + w); } }
    if (cnt) out.push({ id, x0, y0, x1, y1, cnt });
  }
  return { list: out, lab };
}

// img: {width,height,data}, mask: delik (1 / 0..255). Seçenekler:
//  grow (px): maskeyi büyüt · feather (px): yumuşak kenar · source: "buradan al" maskesi · exclude: kaynak olmasın
//  workMax: arama çözünürlüğü · finalMax: son geçişin en çok piksel sayısı · onProgress(0..1) · shouldCancel()
export function fillImage(img, mask, o = {}) {
  const t0 = Date.now(), W = img.width, H = img.height, N = W * H;
  let hole = binMask(mask, N);
  if (o.grow) hole = growBin(hole, W, H, o.grow);
  const out = { width: W, height: H, data: new Uint8ClampedArray(img.data), info: { clusters: 0, ms: 0 } };
  if (!maskCount(hole)) return out;
  const fe = Math.max(0, o.feather || 0), synth = fe > 0.5 ? growBin(hole, W, H, Math.ceil(fe)) : hole;
  const alpha = featherAlpha(hole, W, H, fe);
  const excl = o.exclude ? binMask(o.exclude, N) : null, area = o.source ? binMask(o.source, N) : null;
  const areaBox = area ? maskBBox(area, W, H) : null;
  const rgb = toRGB(img);
  const C = clusters(synth, W, H, Math.max(8, Math.round(Math.min(W, H) / 40)));
  C.list.sort((a, b) => a.cnt - b.cnt);
  const totalPx = C.list.reduce((a, c) => a + c.cnt, 0); let donePx = 0;
  const pending = Uint8Array.from(synth); // henüz doldurulmamış delikler kaynak olamaz
  for (const cl of C.list) {
    const bw = cl.x1 - cl.x0 + 1, bh = cl.y1 - cl.y0 + 1;
    const m = clamp(Math.round(Math.max(bw, bh) * (o.context ?? 1.6)), 24, Math.max(W, H));
    let x0 = Math.max(0, cl.x0 - m), y0 = Math.max(0, cl.y0 - m), x1 = Math.min(W - 1, cl.x1 + m), y1 = Math.min(H - 1, cl.y1 + m);
    if (areaBox) { x0 = Math.min(x0, areaBox.x0); y0 = Math.min(y0, areaBox.y0); x1 = Math.max(x1, areaBox.x1); y1 = Math.max(y1, areaBox.y1); }
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
    // son geçişin çözünürlüğü (bellek sınırı), arama çözünürlüğü ayrıca solveFill'de
    const finalMax = o.finalMax ?? 2.2e6, kf = Math.min(1, Math.sqrt(finalMax / (cw * ch)));
    const fw = Math.max(8, Math.round(cw * kf)), fh = Math.max(8, Math.round(ch * kf));
    const cm = new Uint8Array(cw * ch), cbad = new Uint8Array(cw * ch), carea = area ? new Uint8Array(cw * ch) : null;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const i = (y + y0) * W + x + x0, j = y * cw + x;
      if (synth[i] && C.lab[i] === cl.id) cm[j] = 1; else if (pending[i] || (excl && excl[i])) cbad[j] = 1;
      if (carea && area[i]) carea[j] = 1;
    }
    let crgb = cropRGB(rgb, W, x0, y0, cw, ch);
    let hm = cm, bm = cbad, am = carea;
    if (kf < 1) { crgb = resizeRGB(crgb, cw, ch, fw, fh); hm = resizeMaskAny(cm, cw, ch, fw, fh); bm = resizeMaskAny(cbad, cw, ch, fw, fh); am = carea ? resizeMaskAny(carea, cw, ch, fw, fh) : null; }
    // yapı ön adımı: deliğe giren düz çizgiler içeriden devam ettirilir, boyanan şerit bilinen sayılır
    let lineInfo = null;
    if (o.lines !== false) { const L = extendLines(crgb, fw, fh, hm); if (L.lines.length) { hm = Uint8Array.from(hm); for (let i = 0; i < hm.length; i++) if (L.painted[i]) hm[i] = 0; lineInfo = L.lines; } }
    out.info.lines = (out.info.lines || 0) + (lineInfo ? lineInfo.length : 0);
    const share = cl.cnt / totalPx, base = donePx / totalPx;
    if (maskCount(hm)) solveFill(crgb, fw, fh, hm, {
      ...o, bad: bm, area: am, workMax: o.workMax ?? 560, init: o.init,
      onProgress: o.onProgress ? f => o.onProgress(base + f * share) : null,
    });
    const res = kf < 1 ? upsampleRGB(crgb, fw, fh, cw, ch) : crgb;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const i = (y + y0) * W + x + x0, j = y * cw + x; if (!cm[j]) continue;
      const a = alpha[i]; pending[i] = 0;
      for (let c = 0; c < 3; c++) { const v = rgb[i * 3 + c] * (1 - a) + res[j * 3 + c] * a; rgb[i * 3 + c] = v; out.data[i * 4 + c] = v; }
    }
    donePx += cl.cnt; out.info.clusters++;
  }
  out.info.ms = Date.now() - t0;
  return out;
}

// ——————————————————— fotoğrafı genişletme ———————————————————
// Yeni boyut ve konum: oran (ör. 4/5) ve hizalama (0 = sol/üst, 0.5 = orta, 1 = sağ/alt)
export function expandGeometry(w, h, aspect, ax = 0.5, ay = 0.5, extra = 0, maxPx = 12e6) {
  let W = w, H = h;
  if (aspect) { if (w / h > aspect) H = Math.round(w / aspect); else W = Math.round(h * aspect); }
  if (extra > 0) { W = Math.round(W * (1 + extra)); H = Math.round(H * (1 + extra)); }
  let k = 1; if (W * H > maxPx) k = Math.sqrt(maxPx / (W * H));
  const sw = Math.round(w * k), sh = Math.round(h * k); W = Math.max(sw, Math.round(W * k)); H = Math.max(sh, Math.round(H * k));
  return { W, H, ox: Math.round((W - sw) * ax), oy: Math.round((H - sh) * ay), sw, sh, scale: k };
}
// Kenarları aynalayarak ilk tahmin (ufuk, duvar ve zemin çizgileri kesintisiz başlar)
function mirrorPad(rgb, W, H, ox, oy, sw, sh) {
  const ref = (v, n) => { if (n === 1) return 0; const p = 2 * (n - 1); v = ((v % p) + p) % p; return v < n ? v : p - v; };
  for (let y = 0; y < H; y++) { const sy = oy + ref(y - oy, sh); for (let x = 0; x < W; x++) {
    if (x >= ox && x < ox + sw && y >= oy && y < oy + sh) continue;
    const sx = ox + ref(x - ox, sw), i = (y * W + x) * 3, j = (sy * W + sx) * 3; rgb[i] = rgb[j]; rgb[i + 1] = rgb[j + 1]; rgb[i + 2] = rgb[j + 2]; } }
}
// img'i W×H tuvale (ox, oy) konumuna koyar, kalan kenarları fotoğrafın kendisinden üretir.
// o.blend (px): eski kenarın içine doğru yumuşak geçiş bandı. Diğer seçenekler fillImage ile aynı.
export function expandImage(img, g, o = {}) {
  const { W, H, ox, oy } = g, sw = g.sw ?? img.width, sh = g.sh ?? img.height;
  const t0 = Date.now();
  let src = img;
  if (sw !== img.width || sh !== img.height) { const f = resizeRGB(toRGB(img), img.width, img.height, sw, sh), d = new Uint8ClampedArray(sw * sh * 4); for (let i = 0; i < sw * sh; i++) { d[i * 4] = f[i * 3]; d[i * 4 + 1] = f[i * 3 + 1]; d[i * 4 + 2] = f[i * 3 + 2]; d[i * 4 + 3] = 255; } src = { width: sw, height: sh, data: d }; }
  const rgb = new Float32Array(W * H * 3), hole = new Uint8Array(W * H).fill(1);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { const i = (y + oy) * W + x + ox, j = (y * sw + x) * 4; rgb[i * 3] = src.data[j]; rgb[i * 3 + 1] = src.data[j + 1]; rgb[i * 3 + 2] = src.data[j + 2]; hole[i] = 0; }
  // fotoğrafın en dış 1-2 pikseli çoğu zaman kararmış/bozuk: onları da yeniden üret
  const edge = Math.max(1, Math.round(Math.min(sw, sh) / 600));
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const inner = x >= edge && y >= edge && x < sw - edge && y < sh - edge;
    const touches = (x < edge && ox > 0) || (y < edge && oy > 0) || (x >= sw - edge && ox + sw < W) || (y >= sh - edge && oy + sh < H);
    if (!inner && touches) hole[(y + oy) * W + x + ox] = 1;
  }
  if (!maskCount(hole)) return { width: W, height: H, data: Uint8ClampedArray.from(src.data), info: { ms: 0 } };
  mirrorPad(rgb, W, H, ox, oy, sw, sh);
  // Her kenar ayrı doldurulur ve yalnız o kenara yakın şeritten yama alır: üstteki boşluk gökyüzünden,
  // alttaki çimden/zeminden beslenir (tüm fotoğraftan alınca gökyüzüne tarla gelebiliyor).
  const F = { x0: ox, y0: oy, x1: ox + sw, y1: oy + sh };
  const sides = [];
  if (oy > 0) sides.push('top'); if (oy + sh < H) sides.push('bottom'); if (ox > 0) sides.push('left'); if (ox + sw < W) sides.push('right');
  const cost = { top: oy * sw, bottom: (H - oy - sh) * sw, left: ox * H, right: (W - ox - sw) * H };
  const total = sides.reduce((a, k) => a + cost[k], 0) || 1; let done = 0;
  for (const side of sides) {
    const vert = side === 'top' || side === 'bottom', dim = vert ? F.y1 - F.y0 : F.x1 - F.x0;
    const ext = side === 'top' ? F.y0 : side === 'bottom' ? H - F.y1 : side === 'left' ? F.x0 : W - F.x1;
    const B = Math.round(clamp(Math.max(dim * 0.15, ext * 0.25), Math.min(dim, 12), dim * 0.35));
    // çalışma bölgesi: boşluk + kaynak şerit (+ deliğe değen kenar pikselleri)
    let rx0, ry0, rx1, ry1;
    if (side === 'top') { rx0 = F.x0; rx1 = F.x1; ry0 = 0; ry1 = F.y0 + B; }
    else if (side === 'bottom') { rx0 = F.x0; rx1 = F.x1; ry0 = F.y1 - B; ry1 = H; }
    else if (side === 'left') { rx0 = 0; rx1 = F.x0 + B; ry0 = 0; ry1 = H; }
    else { rx0 = F.x1 - B; rx1 = W; ry0 = 0; ry1 = H; }
    const cw = rx1 - rx0, ch = ry1 - ry0, ch0 = new Uint8Array(cw * ch), car = new Uint8Array(cw * ch);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const X = x + rx0, Y = y + ry0, i = Y * W + X, j = y * cw + x;
      const inF = X >= F.x0 && X < F.x1 && Y >= F.y0 && Y < F.y1;
      if (!inF || hole[i]) ch0[j] = 1; else car[j] = 1;
    }
    const kf = Math.min(1, Math.sqrt((o.finalMax ?? 2.4e6) / (cw * ch)));
    let fw = cw, fh = ch, frgb = cropRGB(rgb, W, rx0, ry0, cw, ch), fhole = ch0, farea = car;
    if (kf < 1) { fw = Math.max(8, Math.round(cw * kf)); fh = Math.max(8, Math.round(ch * kf)); frgb = resizeRGB(frgb, cw, ch, fw, fh); fhole = resizeMaskAny(ch0, cw, ch, fw, fh); farea = resizeMaskAny(car, cw, ch, fw, fh); for (let i = 0; i < farea.length; i++) if (fhole[i]) farea[i] = 0; }
    const share = cost[side] / total, base = done / total;
    solveFill(frgb, fw, fh, fhole, { ...o, area: farea, workMax: o.workMax ?? 400, onProgress: o.onProgress ? f => o.onProgress(base + f * share) : null });
    const res = kf < 1 ? upsampleRGB(frgb, fw, fh, cw, ch) : frgb;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const j = y * cw + x; if (!ch0[j]) continue; const i = (y + ry0) * W + x + rx0; rgb[i * 3] = res[j * 3]; rgb[i * 3 + 1] = res[j * 3 + 1]; rgb[i * 3 + 2] = res[j * 3 + 2]; hole[i] = 0; }
    if (side === 'top') F.y0 = 0; else if (side === 'bottom') F.y1 = H; else if (side === 'left') F.x0 = 0; else F.x1 = W;
    done += cost[side];
  }
  const out = new Uint8ClampedArray(W * H * 4);
  for (let i = 0; i < W * H; i++) { out[i * 4] = rgb[i * 3]; out[i * 4 + 1] = rgb[i * 3 + 1]; out[i * 4 + 2] = rgb[i * 3 + 2]; out[i * 4 + 3] = 255; }
  return { width: W, height: H, data: out, info: { ms: Date.now() - t0, ox, oy, sw, sh } };
}
