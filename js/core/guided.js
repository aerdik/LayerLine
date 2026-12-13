// Kenar inceltme: renkli yönlendirmeli süzgeç (He ve ark., "Guided Image Filtering" ve "Fast Guided Filter").
// Modelin kaba maskesini fotoğrafın kendi kenarlarına oturtur: saç teli, yaprak, ayna, çatı kenarı.
// Katsayılar küçük bir çalışma ızgarasında hesaplanır, tam çözünürlükte fotoğrafın renkleriyle uygulanır:
// iPhone'da 12 MP fotoğrafta bile bellek az kalır. Saf fonksiyonlar: hem sayfada hem işçide (worker) çalışır.

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// Kutu ortalaması (kenarda pencere kırpılır, sayıya bölünür). O(n), yarıçaptan bağımsız.
export function boxMean(src, w, h, r, out = new Float32Array(w * h), tmp = new Float32Array(w * h)) {
  r = Math.max(0, Math.round(r));
  if (r === 0) { out.set(src); return out; }
  for (let y = 0; y < h; y++) {
    const o = y * w; let s = 0;
    for (let x = 0; x < Math.min(w, r + 1); x++) s += src[o + x];
    for (let x = 0; x < w; x++) {
      const a = x - r, b = x + r; // pencere [a, b]
      tmp[o + x] = s / (Math.min(w - 1, b) - Math.max(0, a) + 1);
      if (b + 1 < w) s += src[o + b + 1];
      if (a >= 0) s -= src[o + a];
    }
  }
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let y = 0; y < Math.min(h, r + 1); y++) s += tmp[y * w + x];
    for (let y = 0; y < h; y++) {
      const a = y - r, b = y + r;
      out[y * w + x] = s / (Math.min(h - 1, b) - Math.max(0, a) + 1);
      if (b + 1 < h) s += tmp[(b + 1) * w + x];
      if (a >= 0) s -= tmp[a * w + x];
    }
  }
  return out;
}

// Fotoğrafın bir dikdörtgenini (tam çözünürlük) ww×wh ızgaraya alan ortalamasıyla küçült → R, G, B (0..1)
export function shrinkRGB(img, rect, ww, wh) {
  const { width: W, data: D } = img, n = ww * wh;
  const R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n);
  for (let y = 0; y < wh; y++) {
    const y0 = rect.y + Math.floor(y * rect.h / wh), y1 = Math.max(y0 + 1, rect.y + Math.floor((y + 1) * rect.h / wh));
    const sy = Math.max(1, (y1 - y0) >> 2);
    for (let x = 0; x < ww; x++) {
      const x0 = rect.x + Math.floor(x * rect.w / ww), x1 = Math.max(x0 + 1, rect.x + Math.floor((x + 1) * rect.w / ww));
      const sx = Math.max(1, (x1 - x0) >> 2);
      let r = 0, g = 0, b = 0, c = 0;
      for (let yy = y0; yy < y1; yy += sy) for (let xx = x0; xx < x1; xx += sx) { const p = (yy * W + xx) * 4; r += D[p]; g += D[p + 1]; b += D[p + 2]; c++; }
      const i = y * ww + x; R[i] = r / c / 255; G[i] = g / c / 255; B[i] = b / c / 255;
    }
  }
  return { R, G, B };
}

// Maske nesnesini ({ w, h, data 0..1, crop? }) fotoğraf koordinatlarında örnekleyen fonksiyon: (fx, fy) 0..1 → 0..1
export function maskSampler(m) {
  const cr = m.crop || { x: 0, y: 0, w: 1, h: 1 }, mw = m.w, mh = m.h, d = m.data;
  return (fx, fy) => {
    const u = (fx - cr.x) / cr.w, v = (fy - cr.y) / cr.h;
    if (u < 0 || v < 0 || u > 1 || v > 1) return 0;
    const gx = Math.min(mw - 1, Math.max(0, u * mw - 0.5)), gy = Math.min(mh - 1, Math.max(0, v * mh - 0.5));
    const x0 = gx | 0, y0 = gy | 0, x1 = Math.min(mw - 1, x0 + 1), y1 = Math.min(mh - 1, y0 + 1), tx = gx - x0, ty = gy - y0;
    return (d[y0 * mw + x0] * (1 - tx) + d[y0 * mw + x1] * tx) * (1 - ty) + (d[y1 * mw + x0] * (1 - tx) + d[y1 * mw + x1] * tx) * ty;
  };
}

// Maskenin dolu olduğu yerin kutusu (0..1), payıyla. Boşsa null.
export function maskRect(m, th = 0.02, pad = 0.04) {
  const cr = m.crop || { x: 0, y: 0, w: 1, h: 1 };
  let x0 = m.w, y0 = m.h, x1 = -1, y1 = -1;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.data[y * m.w + x] > th) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const bx0 = cr.x + x0 / m.w * cr.w, by0 = cr.y + y0 / m.h * cr.h, bx1 = cr.x + (x1 + 1) / m.w * cr.w, by1 = cr.y + (y1 + 1) / m.h * cr.h;
  const px = (bx1 - bx0) * pad + 0.004, py = (by1 - by0) * pad + 0.004;
  return { x0: Math.max(0, bx0 - px), y0: Math.max(0, by0 - py), x1: Math.min(1, bx1 + px), y1: Math.min(1, by1 + py) };
}

// Çalışma ızgarasında renkli yönlendirmeli süzgecin ortalama katsayıları: q = ar·R + ag·G + ab·B + b
export function guidedCoeffs(R, G, B, P, w, h, r, eps) {
  const n = w * h, tmp = new Float32Array(n), bm = (a, o) => boxMean(a, w, h, r, o, tmp);
  const mR = bm(R), mG = bm(G), mB = bm(B), mP = bm(P);
  const prod = new Float32Array(n), f = (A, Bq) => { for (let i = 0; i < n; i++) prod[i] = A[i] * Bq[i]; return bm(prod); };
  const cRP = f(R, P), cGP = f(G, P), cBP = f(B, P);
  const vRR = f(R, R), vRG = f(R, G), vRB = f(R, B), vGG = f(G, G), vGB = f(G, B), vBB = f(B, B);
  // katsayılar (yerinde): cXP → a, vRR… kovaryans
  const AR = cRP, AG = cGP, AB = cBP, Bc = prod; // prod artık b için
  for (let i = 0; i < n; i++) {
    const mr = mR[i], mg = mG[i], mb = mB[i], mp = mP[i];
    const crp = cRP[i] - mr * mp, cgp = cGP[i] - mg * mp, cbp = cBP[i] - mb * mp;
    const rr = vRR[i] - mr * mr + eps, rg = vRG[i] - mr * mg, rb = vRB[i] - mr * mb, gg = vGG[i] - mg * mg + eps, gb = vGB[i] - mg * mb, bb = vBB[i] - mb * mb + eps;
    // 3×3 simetrik matrisin tersi
    const i00 = gg * bb - gb * gb, i01 = gb * rb - rg * bb, i02 = rg * gb - gg * rb, i11 = rr * bb - rb * rb, i12 = rb * rg - rr * gb, i22 = rr * gg - rg * rg;
    const det = rr * i00 + rg * i01 + rb * i02, k = Math.abs(det) > 1e-14 ? 1 / det : 0;
    const ar = (i00 * crp + i01 * cgp + i02 * cbp) * k, ag = (i01 * crp + i11 * cgp + i12 * cbp) * k, ab = (i02 * crp + i12 * cgp + i22 * cbp) * k;
    AR[i] = ar; AG[i] = ag; AB[i] = ab; Bc[i] = mp - ar * mr - ag * mg - ab * mb;
  }
  return { ar: bm(AR, vRR), ag: bm(AG, vRG), ab: bm(AB, vRB), b: bm(Bc, vGG), mp: mP };
}

// iki doğrusal örnek (ızgara, 0..w-1 koordinat)
function bil(A, w, h, gx, gy) {
  if (gx < 0) gx = 0; else if (gx > w - 1) gx = w - 1;
  if (gy < 0) gy = 0; else if (gy > h - 1) gy = h - 1;
  const x0 = gx | 0, y0 = gy | 0, x1 = x0 + 1 < w ? x0 + 1 : x0, y1 = y0 + 1 < h ? y0 + 1 : y0, tx = gx - x0, ty = gy - y0;
  return (A[y0 * w + x0] * (1 - tx) + A[y0 * w + x1] * tx) * (1 - ty) + (A[y1 * w + x0] * (1 - tx) + A[y1 * w + x1] * tx) * ty;
}

// Kaba maskeyi tam çözünürlükte fotoğrafın kenarlarına oturt.
// img: { width, height, data RGBA }. m: { w, h, data 0..1, crop? } (modelin çıktısı).
// opts.feather 0..1: kenar yumuşaklığı (0 sert, 1 yumuşak). opts.work: çalışma ızgarasının uzun kenarı.
// Dönen: Uint8ClampedArray(W*H) saydamlık (255 = konu).
export function refineMatte(img, m, opts = {}) {
  const { width: W, height: H, data: D } = img;
  const out = new Uint8ClampedArray(W * H);
  const box = maskRect(m, 0.02, 0.04); if (!box) return out;
  const rect = { x: Math.floor(box.x0 * W), y: Math.floor(box.y0 * H) };
  rect.w = Math.max(1, Math.min(W - rect.x, Math.ceil(box.x1 * W) - rect.x)); rect.h = Math.max(1, Math.min(H - rect.y, Math.ceil(box.y1 * H) - rect.y));
  const work = opts.work || 1024, k = Math.min(1, work / Math.max(rect.w, rect.h));
  const ww = Math.max(4, Math.round(rect.w * k)), wh = Math.max(4, Math.round(rect.h * k));
  const samp = maskSampler(m);
  const { R, G, B } = shrinkRGB(img, rect, ww, wh);
  const P = new Float32Array(ww * wh);
  for (let y = 0; y < wh; y++) for (let x = 0; x < ww; x++) P[y * ww + x] = samp((rect.x + (x + 0.5) / ww * rect.w) / W, (rect.y + (y + 0.5) / wh * rect.h) / H);
  const r = opts.r ?? Math.max(2, Math.round(Math.max(ww, wh) * 0.008)), eps = opts.eps ?? 2e-4;
  const C = guidedCoeffs(R, G, B, P, ww, wh, r, eps);
  const feather = clamp01(opts.feather ?? 0.4), span = 0.55 + 0.45 * feather, lo = 0.5 - span / 2, hi = 0.5 + span / 2;
  const sx = ww / rect.w, sy = wh / rect.h;
  for (let y = rect.y; y < rect.y + rect.h; y++) {
    const gy = (y - rect.y + 0.5) * sy - 0.5, fy = (y + 0.5) / H;
    for (let x = rect.x; x < rect.x + rect.w; x++) {
      const gx = (x - rect.x + 0.5) * sx - 0.5, i = y * W + x, p = i * 4;
      const c = samp((x + 0.5) / W, fy);
      const mp = bil(C.mp, ww, wh, gx, gy), band = sstep(0, 0.035, Math.min(mp, 1 - mp));
      let v = c;
      if (band > 0) {
        const q = bil(C.ar, ww, wh, gx, gy) * D[p] / 255 + bil(C.ag, ww, wh, gx, gy) * D[p + 1] / 255 + bil(C.ab, ww, wh, gx, gy) * D[p + 2] / 255 + bil(C.b, ww, wh, gx, gy);
        v = c + (clamp01(q) - c) * band;
      }
      out[i] = Math.round(255 * sstep(lo, hi, v));
    }
  }
  return out;
}

// Tam çözünürlükte bir olasılık alanını (ör. gökyüzü maskesi, Float32 W*H) yerinde inceltir.
export function refineField(img, field, opts = {}) {
  const { width: W, height: H, data: D } = img;
  const work = opts.work || 1200, k = Math.min(1, work / Math.max(W, H));
  const ww = Math.max(4, Math.round(W * k)), wh = Math.max(4, Math.round(H * k));
  const rect = { x: 0, y: 0, w: W, h: H };
  const { R, G, B } = shrinkRGB(img, rect, ww, wh);
  const P = new Float32Array(ww * wh);
  for (let y = 0; y < wh; y++) { const y0 = Math.floor(y * H / wh), y1 = Math.max(y0 + 1, Math.floor((y + 1) * H / wh)), syy = Math.max(1, (y1 - y0) >> 1);
    for (let x = 0; x < ww; x++) { const x0 = Math.floor(x * W / ww), x1 = Math.max(x0 + 1, Math.floor((x + 1) * W / ww)), sxx = Math.max(1, (x1 - x0) >> 1);
      let s = 0, c = 0; for (let yy = y0; yy < y1; yy += syy) for (let xx = x0; xx < x1; xx += sxx) { s += field[yy * W + xx]; c++; } P[y * ww + x] = s / c; } }
  const r = opts.r ?? Math.max(2, Math.round(Math.max(ww, wh) * 0.006)), eps = opts.eps ?? 4e-4;
  const C = guidedCoeffs(R, G, B, P, ww, wh, r, eps);
  const sx = ww / W, sy = wh / H, amt = opts.amount ?? 1;
  for (let y = 0, i = 0; y < H; y++) {
    const gy = (y + 0.5) * sy - 0.5;
    for (let x = 0; x < W; x++, i++) {
      const gx = (x + 0.5) * sx - 0.5, mp = bil(C.mp, ww, wh, gx, gy);
      const band = sstep(0, 0.035, Math.min(mp, 1 - mp)) * amt; if (band <= 0) continue;
      const p = i * 4;
      const q = bil(C.ar, ww, wh, gx, gy) * D[p] / 255 + bil(C.ag, ww, wh, gx, gy) * D[p + 1] / 255 + bil(C.ab, ww, wh, gx, gy) * D[p + 2] / 255 + bil(C.b, ww, wh, gx, gy);
      field[i] += (clamp01(q) - field[i]) * band;
    }
  }
  return field;
}

// Kenar rengini temizle: yarı saydam kenar piksellerinden arka planın rengini çıkarır
// (yeşil çimden kesilen arabada yeşil hâle, mavi gökten kesilen saçta mavi kalmasın).
// Dönen: yeni RGBA dizisi (saydamlık kanalı değişmez).
export function decontaminate(img, alpha, opts = {}) {
  const { width: W, height: H, data: D } = img, out = new Uint8ClampedArray(D);
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = alpha[y * W + x]; if (a > 6 && a < 249) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 < 0) return out;
  const work = opts.work || 512, padE = Math.round(Math.max(x1 - x0, y1 - y0) * 0.05) + 8;
  const rect = { x: Math.max(0, x0 - padE), y: Math.max(0, y0 - padE) }; rect.w = Math.min(W, x1 + padE + 1) - rect.x; rect.h = Math.min(H, y1 + padE + 1) - rect.y;
  const k = Math.min(1, work / Math.max(rect.w, rect.h)), ww = Math.max(4, Math.round(rect.w * k)), wh = Math.max(4, Math.round(rect.h * k)), n = ww * wh;
  const { R, G, B } = shrinkRGB(img, rect, ww, wh);
  const A = new Float32Array(n);
  for (let y = 0; y < wh; y++) for (let x = 0; x < ww; x++) { const fx = rect.x + Math.min(rect.w - 1, Math.floor((x + 0.5) / ww * rect.w)), fy = rect.y + Math.min(rect.h - 1, Math.floor((y + 0.5) / wh * rect.h)); A[y * ww + x] = alpha[fy * W + fx] / 255; }
  // yalnız kesin arka plan / kesin konu pikselleriyle ağırlıklı yerel ortalama
  const wb = new Float32Array(n), wf = new Float32Array(n), br = new Float32Array(n), bg = new Float32Array(n), bb = new Float32Array(n), fr = new Float32Array(n), fg = new Float32Array(n), fb = new Float32Array(n);
  for (let i = 0; i < n; i++) { const b = A[i] < 0.1 ? 1 : 0, f = A[i] > 0.9 ? 1 : 0; wb[i] = b; wf[i] = f; br[i] = R[i] * b; bg[i] = G[i] * b; bb[i] = B[i] * b; fr[i] = R[i] * f; fg[i] = G[i] * f; fb[i] = B[i] * f; }
  const r = Math.max(6, Math.round(Math.max(ww, wh) * 0.04)), tmp = new Float32Array(n), bm = a => boxMean(a, ww, wh, r, new Float32Array(n), tmp);
  const WB = bm(wb), WF = bm(wf), BR = bm(br), BG = bm(bg), BB = bm(bb), FR = bm(fr), FG = bm(fg), FB = bm(fb);
  const sx = ww / rect.w, sy = wh / rect.h;
  for (let y = rect.y; y < rect.y + rect.h; y++) {
    const gy = (y - rect.y + 0.5) * sy - 0.5;
    for (let x = rect.x; x < rect.x + rect.w; x++) {
      const i = y * W + x, a8 = alpha[i]; if (a8 <= 6 || a8 >= 249) continue;
      const gx = (x - rect.x + 0.5) * sx - 0.5, p = i * 4, a = a8 / 255;
      const wB = bil(WB, ww, wh, gx, gy), wF = bil(WF, ww, wh, gx, gy);
      if (wB < 1e-3) continue; // çevrede arka plan yok: dokunma
      const bR = bil(BR, ww, wh, gx, gy) / wB, bG = bil(BG, ww, wh, gx, gy) / wB, bB = bil(BB, ww, wh, gx, gy) / wB;
      const r0 = D[p] / 255, g0 = D[p + 1] / 255, b0 = D[p + 2] / 255;
      let sr = clamp01((r0 - (1 - a) * bR) / a), sg = clamp01((g0 - (1 - a) * bG) / a), sb = clamp01((b0 - (1 - a) * bB) / a);
      if (wF > 1e-3) { // çok saydam piksellerde çözüm gürültülü: konunun yerel rengine yaklaştır
        const t = sstep(0.12, 0.6, a), fR = bil(FR, ww, wh, gx, gy) / wF, fG = bil(FG, ww, wh, gx, gy) / wF, fB = bil(FB, ww, wh, gx, gy) / wF;
        sr = fR + (sr - fR) * t; sg = fG + (sg - fG) * t; sb = fB + (sb - fB) * t;
      }
      out[p] = sr * 255; out[p + 1] = sg * 255; out[p + 2] = sb * 255;
    }
  }
  return out;
}
