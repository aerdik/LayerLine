// İleri düzey fotoğraf araçları. Yapay zeka yok: kanıtlanmış görüntü işleme yöntemleri.
// Hepsi { width, height, data } (ImageData benzeri) alır ve aynı biçimde yeni sonuç döner.
// DOM gerektirmez; testlerde ve Web Worker'da da çalışır.
import { clamp } from './util.js';
import { gaussBlur, lowBlur, rgb2hsl, hsl2rgb } from './develop.js';
import { nightRender, nightGrade } from './night.js';
import { ART_TOOLS, runArt } from './art.js';
import { replaceSky, SKIES } from './sky.js';
import { applyWeather } from './weather.js';
import { smartSharpen, upscale } from './detail.js';
import { denoiseImage } from './denoise.js';
import { perspectiveImage } from './perspective.js';
import { skinRetouch, glareReduce, moireRemove, warpField, placeScreen } from './retouch.js';
import { focusStack } from './stack.js';
import { hdrFuse } from './hdr.js';
import { colorMatch, wallClean } from './colormatch.js';
import { fillImage } from './fill.js'; // yeni doldurma motoru (silme ve toz/leke)

const mk = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
const copy = img => ({ width: img.width, height: img.height, data: new Uint8ClampedArray(img.data) });
const lumaArr = img => { const { data } = img, n = img.width * img.height, Y = new Float32Array(n); for (let i = 0, p = 0; i < n; i++, p += 4) Y[i] = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) / 255; return Y; };

// ——— Kumlanma silme: motor js/core/denoise.js (dalgacık + yerel Wiener, gürültü fotoğraftan ölçülür) ———
export function denoise(img, o = {}) { return denoiseImage(img, o); }

// ——— Sis ve pus kaldırma: karanlık kanal yöntemi (He ve ark.) ———
export function dehaze(img, amount = 0.6) {
  const { width: w, height: h, data } = img, n = w * h, out = copy(img);
  const dark = new Float32Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) dark[i] = Math.min(data[p], data[p + 1], data[p + 2]) / 255;
  const r = Math.max(2, Math.round(Math.min(w, h) / 60));
  // yerel en küçük: iki geçişli kayan pencere (yaklaşık, hızlı)
  const tmp = new Float32Array(n), dm = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 1; for (let k = -r; k <= r; k++) { const v = dark[y * w + clamp(x + k, 0, w - 1)]; if (v < m) m = v; } tmp[y * w + x] = m; }
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) { let m = 1; for (let k = -r; k <= r; k++) { const v = tmp[clamp(y + k, 0, h - 1) * w + x]; if (v < m) m = v; } dm[y * w + x] = m; }
  // atmosfer ışığı: karanlık kanalın en parlak %0.1'i
  const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => dm[b] - dm[a]).slice(0, Math.max(1, Math.round(n * 0.001)));
  let A = [0, 0, 0]; for (const i of idx) { A[0] += data[i * 4]; A[1] += data[i * 4 + 1]; A[2] += data[i * 4 + 2]; }
  A = A.map(v => Math.max(60, v / idx.length));
  const t0 = gaussBlur(dm, w, h, r); // yumuşatılmış iletim
  const k = 0.95 * clamp(amount, 0, 1), o = out.data;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const t = Math.max(0.25, 1 - k * t0[i]);
    for (let c = 0; c < 3; c++) o[p + c] = (data[p + c] - A[c]) / t + A[c];
  }
  return out;
}

// ——— Çim yeşillendirme: sarımsı/kuru yeşili canlı yeşile çeker ———
export function grassGreen(img, amount = 0.7) {
  const out = copy(img), d = out.data, a = clamp(amount, 0, 1);
  for (let p = 0; p < d.length; p += 4) {
    let [hh, s, l] = rgb2hsl(d[p] / 255, d[p + 1] / 255, d[p + 2] / 255);
    const hd = hh;
    if (hd < 38 || hd > 150 || s < 0.12 || l < 0.08 || l > 0.85) continue;
    const wgt = Math.min(1, (hd - 38) / 18, (150 - hd) / 25) * Math.min(1, (s - 0.12) / 0.1) * a;
    const target = 108;
    hh = hd + (target - hd) * 0.75 * wgt; s = Math.min(1, s * (1 + 0.45 * wgt));
    const [r, g, b] = hsl2rgb(hh, s, l * (1 + 0.04 * wgt));
    d[p] = r * 255; d[p + 1] = g * 255; d[p + 2] = b * 255;
  }
  return out;
}

// ——— Pencere dengeleme: tek kareden pozlama karıştırma ———
// Büyük ölçekli parlaklık haritasıyla yanmaya yakın bölgeler (pencere dışı) bastırılır,
// karanlık iç mekan hafif açılır; yerel kontrast korunur.
export function windowBalance(img, amount = 0.7) {
  const { width: w, height: h, data } = img, n = w * h, out = copy(img);
  const Y = lumaArr(img), base = lowBlur(Y, w, h, Math.max(8, Math.min(w, h) / 25)), a = clamp(amount, 0, 1), o = out.data;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const b = base[i];
    const hi = clamp((b - 0.62) / 0.3, 0, 1), lo = clamp((0.35 - b) / 0.35, 0, 1);
    const gain = (1 - 0.55 * a * hi * hi) * (1 + 0.45 * a * lo);
    for (let c = 0; c < 3; c++) {
      const v = data[p + c] / 255;
      // parlakta renk geri gelsin diye hafif doygunluk koruması
      o[p + c] = 255 * clamp(v * gain + (hi * a * 0.04) * (v - Y[i]), 0, 1);
    }
  }
  return out;
}

// ——— Renk saçağı: yüksek kontrastlı kenarlardaki mor/yeşil çizgileri söndürür ———
export function fringeFix(img, amount = 0.8) {
  const { width: w, height: h } = img, out = copy(img), d = out.data, Y = lumaArr(img), a = clamp(amount, 0, 1);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, gx = Y[i + 1] - Y[i - 1], gy = Y[i + w] - Y[i - w], g = Math.hypot(gx, gy);
    if (g < 0.12) continue;
    const p = i * 4, r = d[p], gg = d[p + 1], b = d[p + 2];
    const purple = b > gg + 18 && r > gg + 8, green = gg > r + 20 && gg > b + 20 && Y[i] > 0.25;
    if (!purple && !green) continue;
    const yy = 0.299 * r + 0.587 * gg + 0.114 * b, k = a * Math.min(1, (g - 0.12) / 0.15);
    d[p] = r + (yy - r) * k; d[p + 1] = gg + (yy - gg) * k; d[p + 2] = b + (yy - b) * k;
  }
  return out;
}

// ——— Köşe kararması (vinyet) düzeltme ———
export function devignette(img, amount = 0.5) {
  const { width: w, height: h, data } = img, out = copy(img), o = out.data, a = clamp(amount, 0, 1);
  const cx = w / 2, cy = h / 2, R = Math.hypot(cx, cy);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const r = Math.hypot(x - cx, y - cy) / R, g = 1 + a * 0.6 * r ** 2.4, p = (y * w + x) * 4;
    o[p] = data[p] * g; o[p + 1] = data[p + 1] * g; o[p + 2] = data[p + 2] * g;
  }
  return out;
}

// ——— JPEG bozulması ve renk bandı temizleme (WhatsApp'tan gelenler) ———
// Düz alanlarda yumuşatma + titreşim (dither) ile bant izlerini kırar; kenarlar korunur.
export function deband(img, amount = 0.6, seed = 7) {
  const { width: w, height: h, data } = img, n = w * h, out = copy(img), o = out.data, a = clamp(amount, 0, 1);
  const Y = lumaArr(img), m = gaussBlur(Y, w, h, 2), YY = new Float32Array(n); for (let i = 0; i < n; i++) YY[i] = Y[i] * Y[i];
  const v = gaussBlur(YY, w, h, 2), r = 2 + Math.round(a * 4);
  const ch = [0, 1, 2].map(c => { const s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = data[i * 4 + c]; return gaussBlur(s, w, h, r); });
  let s = seed;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const sd = Math.sqrt(Math.max(0, v[i] - m[i] * m[i]));
    const flat = a * clamp(1 - sd / 0.035, 0, 1);
    s = (s * 16807) % 2147483647; const nz = ((s / 2147483647) - 0.5) * 1.6 * flat; // ±0.8 seviye
    for (let c = 0; c < 3; c++) o[p + c] = data[p + c] + (ch[c][i] - data[p + c]) * flat + nz;
  }
  return out;
}

// ——— Keskinleştirme (büyütme sonrası ve genel) ———
export function unsharp(img, amount = 0.6, radius = 1.2) {
  const { width: w, height: h, data } = img, n = w * h, out = copy(img), o = out.data;
  const Y = lumaArr(img), b = gaussBlur(Y, w, h, radius);
  for (let i = 0, p = 0; i < n; i++, p += 4) { const dlt = (Y[i] - b[i]) * 255 * amount * 1.5; o[p] = data[p] + dlt; o[p + 1] = data[p + 1] + dlt; o[p + 2] = data[p + 2] + dlt; }
  return out;
}

// ——— Renk değiştirme: seçilen rengi hedef renge çevirir, gölge ve doku korunur ———
export function hexRgb(hex) { let s = String(hex || '#000').replace('#', ''); if (s.length === 3) s = s.split('').map(c => c + c).join(''); const v = parseInt(s, 16) || 0; return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; }
export function colorReplace(img, fromHex, toHex, tolerance = 0.5, mask = null) {
  const out = copy(img), d = out.data;
  const [fh, fs, fl] = rgb2hsl(...hexRgb(fromHex).map(v => v / 255)), [th, ts, tl] = rgb2hsl(...hexRgb(toHex).map(v => v / 255));
  const tolH = 10 + tolerance * 45, tolS = 0.15 + tolerance * 0.5;
  for (let i = 0, p = 0; p < d.length; i++, p += 4) {
    if (mask && !mask[i]) continue;
    const [hh, s, l] = rgb2hsl(d[p] / 255, d[p + 1] / 255, d[p + 2] / 255);
    let dh = Math.abs(hh - fh); dh = Math.min(dh, 360 - dh);
    const lowSat = fs < 0.12; // gri/beyaz duvar gibi: tona değil parlaklık ve doygunluğa bak
    const near = lowSat ? clamp(1 - Math.abs(s - fs) / tolS, 0, 1) * clamp(1 - Math.abs(l - fl) / (0.2 + tolerance * 0.4), 0, 1)
      : clamp(1 - dh / tolH, 0, 1) * clamp(1 - Math.abs(s - fs) / tolS, 0, 1);
    if (near <= 0) continue;
    const nl = clamp(l + (tl - fl) * 0.85, 0, 1); // aynı gölgelenme, yeni ton
    const [r, g, b] = hsl2rgb(th, clamp(ts * (lowSat ? 1 : s / Math.max(0.05, fs)), 0, 1), nl);
    d[p] += (r * 255 - d[p]) * near; d[p + 1] += (g * 255 - d[p + 1]) * near; d[p + 2] += (b * 255 - d[p + 2]) * near;
  }
  return out;
}

// ——— Toz ve leke bulma: düz zeminde küçük koyu/açık noktalar → silme maskesi ———
export function findSpots(img, sens = 0.5) {
  const { width: w, height: h } = img, n = w * h, Y = lumaArr(img);
  const big = gaussBlur(Y, w, h, Math.max(4, Math.round(Math.min(w, h) / 60)));
  const sm = gaussBlur(Y, w, h, 1);
  const thr = 0.07 - sens * 0.04, maxSide = Math.max(4, Math.round(Math.min(w, h) / 40));
  const cand = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (Math.abs(sm[i] - big[i]) > thr) cand[i] = 1;
  // bağlı bileşenler: küçük, toplu ve düz bir zeminin ortasındaysa lekedir
  const mask = new Uint8Array(n), seen = new Uint8Array(n), stack = [];
  let count = 0;
  for (let s0 = 0; s0 < n; s0++) {
    if (!cand[s0] || seen[s0]) continue;
    const comp = []; stack.push(s0); seen[s0] = 1;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    while (stack.length) {
      const i = stack.pop(); comp.push(i); const x = i % w, y = (i / w) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const j of [i - 1, i + 1, i - w, i + w]) if (j >= 0 && j < n && cand[j] && !seen[j] && Math.abs((j % w) - x) <= 1) { seen[j] = 1; stack.push(j); }
      if (comp.length > maxSide * maxSide * 2) break;
    }
    if (x1 - x0 > maxSide || y1 - y0 > maxSide) continue;
    // çevre halkasının düzlüğü
    const m = 3; let s = 0, s2 = 0, c = 0;
    for (let y = Math.max(0, y0 - m - 2); y <= Math.min(h - 1, y1 + m + 2); y++) for (let x = Math.max(0, x0 - m - 2); x <= Math.min(w - 1, x1 + m + 2); x++) {
      if (x >= x0 - m && x <= x1 + m && y >= y0 - m && y <= y1 + m) continue;
      const v = Y[y * w + x]; s += v; s2 += v * v; c++;
    }
    if (!c) continue;
    const mean = s / c, sdv = Math.sqrt(Math.max(0, s2 / c - mean * mean));
    if (sdv > 0.045) continue;
    for (const i of comp) mask[i] = 1; count++;
  }
  return { mask: dilate(mask, w, h, 2), count };
}

export function dilate(mask, w, h, r) {
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mask[y * w + x]) continue;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const yy = y + dy, xx = x + dx; if (yy >= 0 && yy < h && xx >= 0 && xx < w) out[yy * w + xx] = 1; }
  }
  return out;
}

// ——— İçerikten doldurarak silme (PatchMatch, çok ölçekli) ———
// mask: Uint8Array (1 = silinecek). Kablo, priz, çöp, küçük nesneler için.
export function inpaint(img, mask, { patch = 3, iters = 5, seed = 11 } = {}) {
  const W = img.width, H = img.height;
  let any = false; for (let i = 0; i < mask.length; i++) if (mask[i]) { any = true; break; }
  if (!any) return copy(img);
  // piramit
  const levels = [{ w: W, h: H, rgb: toF(img), m: Uint8Array.from(mask) }];
  while (true) {
    const L = levels[levels.length - 1];
    if (Math.min(L.w, L.h) < 24 || !holeWide(L.m, L.w, L.h, 3) || levels.length > 7) break;
    levels.push(half(L));
  }
  let rnd = seed; const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
  let nnf = null, prev = null;
  for (let li = levels.length - 1; li >= 0; li--) {
    const L = levels[li], { w, h, m } = L, rgb = L.rgb;
    // geçerli kaynak merkezleri: yamanın tamamı delik dışında
    const valid = new Uint8Array(w * h), cand = [];
    for (let y = patch; y < h - patch; y++) for (let x = patch; x < w - patch; x++) {
      let ok = 1; for (let dy = -patch; dy <= patch && ok; dy++) for (let dx = -patch; dx <= patch; dx++) if (m[(y + dy) * w + x + dx]) { ok = 0; break; }
      if (ok) { valid[y * w + x] = 1; cand.push(y * w + x); }
    }
    if (!cand.length) { diffuse(rgb, m, w, h, 200); continue; }
    // deliği başlat: en kabada yayılma, sonrakilerde üst seviyeden büyütme
    if (!prev) diffuse(rgb, m, w, h, 120);
    else for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!m[i]) continue;
      const j = Math.min(prev.h - 1, y >> 1) * prev.w + Math.min(prev.w - 1, x >> 1);
      for (let c = 0; c < 3; c++) rgb[i * 3 + c] = prev.rgb[j * 3 + c];
    }
    const hole = []; for (let i = 0; i < w * h; i++) if (m[i]) hole.push(i);
    const nn = new Int32Array(w * h).fill(-1), nd = new Float32Array(w * h);
    const dist = (a, b, best) => {
      const ax = a % w, ay = (a / w) | 0, bx = b % w, by = (b / w) | 0; let s = 0, cnt = 0;
      for (let dy = -patch; dy <= patch; dy++) {
        const yy = ay + dy; if (yy < 0 || yy >= h) continue;
        for (let dx = -patch; dx <= patch; dx++) {
          const xx = ax + dx; if (xx < 0 || xx >= w) continue;
          const p = (yy * w + xx) * 3, q = ((by + dy) * w + bx + dx) * 3;
          const e0 = rgb[p] - rgb[q], e1 = rgb[p + 1] - rgb[q + 1], e2 = rgb[p + 2] - rgb[q + 2];
          s += e0 * e0 + e1 * e1 + e2 * e2; cnt++;
        }
        if (s > best * cnt + 1e9) break;
      }
      return s / Math.max(1, cnt);
    };
    const pick = () => cand[(rand() * cand.length) | 0];
    for (const i of hole) {
      let b = -1;
      if (nnf) { const x = i % w, y = (i / w) | 0; const j = Math.min(nnf.h - 1, y >> 1) * nnf.w + Math.min(nnf.w - 1, x >> 1); const pj = nnf.nn[j]; if (pj >= 0) { const tx = clamp((pj % nnf.w) * 2 + (x & 1), 0, w - 1), ty = clamp(((pj / nnf.w) | 0) * 2 + (y & 1), 0, h - 1); if (valid[ty * w + tx]) b = ty * w + tx; } }
      if (b < 0) b = pick();
      nn[i] = b; nd[i] = dist(i, b, Infinity);
    }
    const R = Math.max(w, h);
    for (let it = 0; it < iters; it++) {
      const fwd = it % 2 === 0, order = fwd ? hole : hole.slice().reverse(), s = fwd ? 1 : -1;
      for (const i of order) {
        const x = i % w, y = (i / w) | 0;
        // yayılma: komşunun eşinin yanı
        for (const [nx, ny] of [[x - s, y], [x, y - s]]) {
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const k = ny * w + nx; if (nn[k] < 0) continue;
          const c = nn[k] + s * (nx === x ? w : 1); if (c < 0 || c >= w * h || !valid[c]) continue;
          const dd = dist(i, c, nd[i]); if (dd < nd[i]) { nd[i] = dd; nn[i] = c; }
        }
        // rastgele arama: giderek daralan pencere
        const bx = nn[i] % w, by = (nn[i] / w) | 0;
        for (let rad = R; rad >= 1; rad >>= 1) {
          const cx = clamp(Math.round(bx + (rand() * 2 - 1) * rad), 0, w - 1), cy = clamp(Math.round(by + (rand() * 2 - 1) * rad), 0, h - 1), c = cy * w + cx;
          if (!valid[c]) continue;
          const dd = dist(i, c, nd[i]); if (dd < nd[i]) { nd[i] = dd; nn[i] = c; }
        }
      }
      // oylama: delikteki her piksel, onu kapsayan yamaların önerdiği renklerin ortalaması
      const acc = new Float32Array(w * h * 3), wsum = new Float32Array(w * h);
      for (const i of hole) {
        const x = i % w, y = (i / w) | 0, b = nn[i], bx2 = b % w, by2 = (b / w) | 0, wt = 1 / (1 + nd[i] / 900);
        for (let dy = -patch; dy <= patch; dy++) for (let dx = -patch; dx <= patch; dx++) {
          const yy = y + dy, xx = x + dx; if (yy < 0 || yy >= h || xx < 0 || xx >= w) continue;
          const q = yy * w + xx; if (!m[q]) continue;
          const sp = ((by2 + dy) * w + bx2 + dx) * 3;
          acc[q * 3] += rgb[sp] * wt; acc[q * 3 + 1] += rgb[sp + 1] * wt; acc[q * 3 + 2] += rgb[sp + 2] * wt; wsum[q] += wt;
        }
      }
      for (const q of hole) if (wsum[q] > 0) for (let c = 0; c < 3; c++) rgb[q * 3 + c] = acc[q * 3 + c] / wsum[q];
    }
    nnf = { w, h, nn }; prev = { w, h, rgb };
  }
  const out = copy(img), o = out.data, top = levels[0].rgb;
  for (let i = 0; i < W * H; i++) if (mask[i]) { o[i * 4] = top[i * 3]; o[i * 4 + 1] = top[i * 3 + 1]; o[i * 4 + 2] = top[i * 3 + 2]; }
  return out;
}
function toF(img) { const n = img.width * img.height, f = new Float32Array(n * 3); for (let i = 0; i < n; i++) { f[i * 3] = img.data[i * 4]; f[i * 3 + 1] = img.data[i * 4 + 1]; f[i * 3 + 2] = img.data[i * 4 + 2]; } return f; }
function half(L) {
  const w = Math.ceil(L.w / 2), h = Math.ceil(L.h / 2), rgb = new Float32Array(w * h * 3), m = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s0 = 0, s1 = 0, s2 = 0, n = 0, hole = 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) {
      const yy = Math.min(L.h - 1, y * 2 + dy), xx = Math.min(L.w - 1, x * 2 + dx), i = yy * L.w + xx;
      if (L.m[i]) { hole = 1; continue; }
      s0 += L.rgb[i * 3]; s1 += L.rgb[i * 3 + 1]; s2 += L.rgb[i * 3 + 2]; n++;
    }
    const i = y * w + x; m[i] = hole;
    if (n) { rgb[i * 3] = s0 / n; rgb[i * 3 + 1] = s1 / n; rgb[i * 3 + 2] = s2 / n; }
  }
  return { w, h, rgb, m };
}
function holeWide(m, w, h, r) { // delikte r yarıçaplı tam blok var mı (daha kaba seviye gerekli mi)
  for (let y = r; y < h - r; y += 2) for (let x = r; x < w - r; x += 2) { if (!m[y * w + x]) continue; let all = 1; for (let k = -r; k <= r && all; k++) if (!m[y * w + x + k] || !m[(y + k) * w + x]) all = 0; if (all) return true; }
  return false;
}
function diffuse(rgb, m, w, h, iters) { // deliği kenarlardan içeri yayarak doldur
  const known = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) known[i] = m[i] ? 0 : 1;
  for (let it = 0; it < iters; it++) {
    let changed = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!m[i]) continue;
      let s0 = 0, s1 = 0, s2 = 0, n = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const j = yy * w + xx; if (!known[j]) continue; s0 += rgb[j * 3]; s1 += rgb[j * 3 + 1]; s2 += rgb[j * 3 + 2]; n++; }
      if (n) { rgb[i * 3] = s0 / n; rgb[i * 3 + 1] = s1 / n; rgb[i * 3 + 2] = s2 / n; if (!known[i]) { known[i] = 2; changed++; } }
    }
    for (let i = 0; i < w * h; i++) if (known[i] === 2) known[i] = 1;
    if (!changed && it > 8) break;
  }
}

// ——— Arka planı kaldırma (düz ya da sade zeminli ürün, logo, portre) ———
// Kenarlardan başlayan renk yayılımı: kenara değen ve zemine benzeyen her şey arka plan sayılır.
// Yumuşak kenar için alfa bulanıklaştırılır. Karmaşık zeminlerde sınırlıdır (ileride cihaz içi model).
export function cutout(img, tolerance = 0.5, feather = 0.5) {
  const { width: w, height: h, data } = img, n = w * h;
  const lab = new Float32Array(n * 3);
  for (let i = 0, p = 0; i < n; i++, p += 4) { lab[i * 3] = data[p]; lab[i * 3 + 1] = data[p + 1]; lab[i * 3 + 2] = data[p + 2]; }
  const tol = 18 + tolerance * 70, bg = new Uint8Array(n), q = new Int32Array(n); let qh = 0, qt = 0;
  const seed = i => { if (!bg[i]) { bg[i] = 1; q[qt++] = i; } };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  // kenar renk ortalaması (genel zemin tonu): yayılım hem komşuya hem zemine yakınlıkla ilerler
  let br = 0, bgc = 0, bb = 0; for (let k = 0; k < qt; k++) { const i = q[k]; br += lab[i * 3]; bgc += lab[i * 3 + 1]; bb += lab[i * 3 + 2]; }
  br /= qt; bgc /= qt; bb /= qt;
  // kenarda zemin olmayan pikseller (ürün kenara taşıyorsa) tohumdan çıkarılır
  for (let k = 0; k < qt; k++) { const i = q[k]; const d = Math.hypot(lab[i * 3] - br, lab[i * 3 + 1] - bgc, lab[i * 3 + 2] - bb); if (d > tol * 1.6) bg[i] = 0; }
  const seeds = []; for (let k = 0; k < qt; k++) if (bg[q[k]]) seeds.push(q[k]);
  qh = 0; qt = 0; for (const i of seeds) q[qt++] = i;
  while (qh < qt) {
    const i = q[qh++], x = i % w;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (j < 0 || j >= n || bg[j]) continue;
      const dn = Math.hypot(lab[j * 3] - lab[i * 3], lab[j * 3 + 1] - lab[i * 3 + 1], lab[j * 3 + 2] - lab[i * 3 + 2]);
      const dg = Math.hypot(lab[j * 3] - br, lab[j * 3 + 1] - bgc, lab[j * 3 + 2] - bb);
      if (dn < tol * 0.35 && dg < tol * 1.8 || dg < tol) { bg[j] = 1; q[qt++] = j; }
    }
  }
  // özne içindeki küçük delikleri kapatma: arka plana bağlı olmayan bölgeler zaten öznede kalır
  const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = bg[i] ? 0 : 1;
  const fr = 0.6 + feather * Math.max(1, Math.min(w, h) / 500);
  const soft = gaussBlur(a, w, h, fr);
  const out = { width: w, height: h, data: new Uint8ClampedArray(data) };
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const al = clamp((soft[i] - 0.5) * 2.2 + 0.5, 0, 1);
    out.data[p + 3] = Math.round(al * 255);
    if (al > 0 && al < 1) for (let c = 0; c < 3; c++) { // kenardaki zemin renk bulaşmasını azalt
      const bgv = c === 0 ? br : c === 1 ? bgc : bb;
      out.data[p + c] = clamp((data[p + c] - bgv * (1 - al)) / Math.max(0.25, al), 0, 255);
    }
  }
  return out;
}

// Araç listesi (arayüz ve "Nerede bulurum?" için)
export const ADVANCED_TOOLS = [
  { id: 'erase', label: 'Silme (içerikten doldur)', hint: 'Kablo, priz, çöp, araba, insan', group: 'Silme ve değiştirme', brush: true },
  { id: 'spots', label: 'Toz ve leke temizleme', hint: 'Sensör tozu ve küçük lekeleri kendisi bulur', group: 'Temizlik ve kalite' },
  { id: 'denoise', label: 'Kumlanma silme', hint: 'Gece ve iç mekan çekimlerindeki kumlanmayı ayrıntıyı kaybetmeden siler', group: 'Temizlik ve kalite', zoom: true, zoomDefault: true,
    sliders: [['luma', 'Işık kumlanması', 50], ['chroma', 'Renk kumlanması', 60], ['detail', 'Ayrıntıyı koru', 50], ['grain', 'Doğal doku', 10]] },
  { id: 'dehaze', label: 'Sis ve pus kaldırma', hint: 'Soluk gökyüzü, uzak manzara', group: 'Temizlik ve kalite', sliders: [['amount', 'Güç', 60]] },
  { id: 'deband', label: 'JPEG bozulması ve renk bandı', hint: 'WhatsApp\'tan gelen sıkışmış fotoğraflar', group: 'Temizlik ve kalite', sliders: [['amount', 'Güç', 60]] },
  { id: 'fringe', label: 'Renk saçağı düzeltme', hint: 'Kenarlardaki mor ve yeşil çizgi', group: 'Temizlik ve kalite', sliders: [['amount', 'Güç', 80]] },
  { id: 'devignette', label: 'Köşe kararmasını düzelt', hint: 'Lensin köşeleri karartması', group: 'Temizlik ve kalite', sliders: [['amount', 'Güç', 50]] },
  { id: 'moire', label: 'Moire giderme', hint: 'Ekran, kumaş ve çatı desenlerindeki dalgalanma', group: 'Temizlik ve kalite', sliders: [['chroma', 'Renk dalgası', 80], ['luma', 'Işık deseni', 30]] },
  { id: 'sharpen', label: 'Akıllı netlik', hint: 'Hâle yapmadan netleştirir; hafif bulanık fotoğrafı toparlar', group: 'Temizlik ve kalite', zoom: true,
    choices: ['mode', [['detail', 'Ayrıntı'], ['edges', 'Sadece kenarlar'], ['deblur', 'Bulanığı düzelt']], 'detail'],
    sliders: [['amount', 'Güç', 60], ['radius', 'Yarıçap', 30], ['noise', 'Kumlanmayı koru', 50], ['halo', 'Hâle koruması', 70]] },
  { id: 'upscale', label: 'Büyütme (2-4 kat)', hint: 'Küçük fotoğrafı kenarları tırtıksız, net büyütür', group: 'Temizlik ve kalite', zoom: true,
    choices: ['factor', [['2', '2 kat'], ['3', '3 kat'], ['4', '4 kat']], '2'],
    sliders: [['sharpen', 'Netlik', 35], ['smooth', 'Tırtık giderme', 60], ['texture', 'Doku', 10]] },
  { id: 'cutout', label: 'Arka planı kaldır', hint: 'Sade zeminli ürün, logo, portre; sonuç saydam PNG', group: 'Silme ve değiştirme', sliders: [['tolerance', 'Zemin toleransı', 50], ['feather', 'Kenar yumuşaklığı', 40]] },
  { id: 'recolor', label: 'Renk değiştirme', hint: 'Duvar, araba boyası, kıyafet', group: 'Silme ve değiştirme', colors: true, sliders: [['tolerance', 'Yakın renkleri de al', 50]] },
  { id: 'perspective', label: 'Perspektif düzeltme', hint: 'Eğik çekilmiş bina ve odalarda duvar, kolon ve pencereleri dik, yatayları düz yapar', group: 'Emlak için özel', persp: true,
    choices: ['mode', [['auto', 'Otomatik'], ['vertical', 'Dikeyler'], ['level', 'Sadece düzle'], ['full', 'Dikey ve yatay'], ['guided', 'Kılavuzla']], 'auto'],
    sliders: [['pitch', 'Dikey eğim', 0, -15, 15, '°', 0.5], ['yaw', 'Yatay eğim', 0, -15, 15, '°', 0.5], ['roll', 'Döndür', 0, -10, 10, '°', 0.1], ['aspect', 'En/boy oranı', 0, -50, 50, '', 1]] },
  { id: 'window', label: 'Pencere dengeleme', hint: 'İçerisi aydınlık, pencere dışı yanmamış', group: 'Emlak için özel', sliders: [['amount', 'Güç', 70]] },
  { id: 'grass', label: 'Çim yeşillendirme', hint: 'Kuru çimi canlı yeşile çevirir', group: 'Emlak için özel', sliders: [['amount', 'Güç', 70]] },
  { id: 'wallclean', label: 'Duvar renk temizliği', hint: 'Çimden duvara vuran yeşili ve beyaz duvardaki renk kaymasını temizler', group: 'Emlak için özel',
    sliders: [['amount', 'Güç', 70], ['warm', 'Sarı ampul ışığını da temizle', 30], ['whites', 'Beyazları aç', 30]] },
  { id: 'colormatch', label: 'Renk eşleme', hint: 'Beğendiğin bir fotoğrafın renk havasını bu fotoğrafa taşır', group: 'Renk', refPhoto: true,
    sliders: [['amount', 'Güç', 80], ['luma', 'Işığı da taşı', 50]] },
  { id: 'sky', label: 'Gökyüzü değiştirme', hint: 'Soluk ya da bulutsuz göğü canlı bir gökle değiştirir', group: 'Emlak için özel',
    choices: ['style', [...Object.entries(SKIES).map(([k, v]) => [k, v.label]), ['photo', 'Kendi fotoğrafım']], 'clouds'],
    sliders: [['amount', 'Güç', 100], ['match', 'Ön planı göğe uydur', 50]] },
  { id: 'screen', label: 'Ekran değiştirme', hint: 'TV, telefon, bilgisayar ekranına görsel yerleştirir', group: 'Silme ve değiştirme', screen: true,
    choices: ['fit', [['cover', 'Ekranı doldur'], ['contain', 'Tamamı görünsün']], 'cover'], sliders: [['glass', 'Cam yansıması', 30], ['dim', 'Ekran ışığını kıs', 10]] },
  { id: 'skin', label: 'Cilt rötuşu', hint: 'Dokuyu bozmadan leke ve ton düzeltme', group: 'Ürün, yemek ve kişi', maskable: true,
    sliders: [['smooth', 'Ton yumuşatma', 50], ['blemish', 'Leke temizleme', 60], ['texture', 'Doku (gözenek) koruma', 70], ['tone', 'Ton eşitleme', 30], ['amount', 'Genel güç', 100]] },
  { id: 'glare', label: 'Parlama azaltma', hint: 'Yemekte, cam ve metalde beyaz yansımalar', group: 'Ürün, yemek ve kişi', maskable: true, sliders: [['amount', 'Güç', 70], ['sens', 'Hassasiyet', 50]] },
  { id: 'liquify', label: 'Sıvılaştırma', hint: 'Parmakla it, şişir, büz: şekil düzeltme', group: 'Ürün, yemek ve kişi', liquify: true,
    choices: ['mode', [['push', 'İt'], ['bloat', 'Şişir'], ['pinch', 'Büz'], ['twirl', 'Döndür'], ['restore', 'Geri al']], 'push'], sliders: [['size', 'Fırça boyu', 30], ['strength', 'Güç', 50]] },
  { id: 'hdr', label: 'HDR', hint: 'Tek fotoğrafa HDR görünüm verir; farklı pozlamalı çekimleri de birleştirir', group: 'Birden çok fotoğraf', multi: true, multiOptional: true, cap: 2400,
    sliders: [['windows', 'Pencere ve parlak yerler', 60], ['shadows', 'Gölgeleri aç', 40], ['contrast', 'Ayrıntı', 100, 0, 200], ['saturation', 'Renk canlılığı', 100, 0, 200], ['ghost', 'Hareket giderme', 60]] },
  { id: 'focus', label: 'Odak birleştirme', hint: 'Farklı netlikteki çekimleri tamamen net tek fotoğrafa çevirir', group: 'Birden çok fotoğraf', multi: true, cap: 2400, sliders: [['smooth', 'Geçiş yumuşaklığı', 50]] },
  ...ART_TOOLS,
];

// Tek giriş noktası: araç kimliği + seçenekler → sonuç
export function runTool(id, img, o = {}) {
  const p = k => (o[k] ?? 50) / 100;
  switch (id) {
    case 'perspective': return perspectiveImage(img, { mode: o.mode || 'auto', guides: o.guides || [], solved: o.solved || null, pitch: o.pitch || 0, yaw: o.yaw || 0, roll: o.roll || 0, aspect: o.aspect || 0, edges: o.edges || 'crop' });
    case 'denoise': return denoiseImage(img, { luma: p('luma'), chroma: p('chroma'), detail: (o.detail ?? 50) / 100, grain: (o.grain ?? 10) / 100 });
    case 'dehaze': return dehaze(img, p('amount'));
    case 'deband': return deband(img, p('amount'));
    case 'fringe': return fringeFix(img, p('amount'));
    case 'devignette': return devignette(img, p('amount'));
    case 'window': return windowBalance(img, p('amount'));
    case 'grass': return grassGreen(img, p('amount'));
    case 'recolor': return colorReplace(img, o.from || '#808080', o.to || '#ffffff', p('tolerance'), o.mask || null);
    case 'sharpen': return smartSharpen(img, { mode: o.mode || 'detail', amount: p('amount'), radius: (o.radius ?? 30) / 100, noise: p('noise'), halo: (o.halo ?? 70) / 100, fullSide: o.fullSide, pxScale: o.pxScale });
    case 'upscale': return upscale(img, { factor: o.factor, W: o.W, H: o.H, sharpen: o.sharpen, smooth: o.smooth, texture: o.texture });
    case 'spots': { const { mask, count } = findSpots(img, p('amount')); return count ? fillImage(img, mask, { feather: 1, lines: false }) : copy(img); }
    case 'erase': return fillImage(img, o.mask, { feather: o.feather ?? 1.5 });
    case 'cutout': return cutout(img, p('tolerance'), p('feather'));
    case 'night': return nightRender(img, o);
    case 'weather': return applyWeather(img, o);
    case 'nightgrade': return nightGrade(img, o);
    case 'moire': return moireRemove(img, o);
    case 'skin': return skinRetouch(img, { ...o, mask: o.mask || null });
    case 'glare': return glareReduce(img, { ...o, mask: o.mask || null });
    case 'liquify': return o.field ? warpField(img, o.field) : copy(img);
    case 'screen': return placeScreen(img, o.screenImg || null, o.quad || null, o);
    case 'hdr': return hdrFuse(img, o.others || [], o);
    case 'focus': return focusStack(img, o.others || [], o);
    case 'wallclean': return wallClean(img, { amount: p('amount'), warm: (o.warm ?? 30) / 100, whites: (o.whites ?? 30) / 100 });
    case 'colormatch': return o.refImg ? colorMatch(img, o.refImg, { amount: p('amount'), luma: p('luma') }) : copy(img);
    case 'sky': return replaceSky(img, { style: o.style === 'photo' ? 'clouds' : o.style, amount: o.amount ?? 100, match: o.match ?? 50, skyImg: o.style === 'photo' ? o.skyImg || null : null });
    default: return id.startsWith('art-') ? runArt(id, img, o) : copy(img);
  }
}
// Gerçeği değiştiren araçlar: dışa aktarmada "Temsili görseldir" hatırlatması için
export const ALTERS_REALITY = new Set(['erase', 'recolor', 'grass', 'night', 'sky', 'weather', 'screen', 'liquify']);
