// Netlik ve büyütme motoru. Yapay zeka yok: çok bantlı netleştirme, hâle sınırı,
// Richardson-Lucy bulanık düzeltme, Lanczos + kenar yönlü tırtık giderme + geri izdüşüm ile büyütme.
// Hepsi yalnızca parlaklık (luma) üzerinde çalışır ve farkı RGB'ye eşit ekler: renk kayması olmaz.
// DOM gerektirmez; Web Worker'da ve testlerde çalışır.
import { gaussBlur } from './develop.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function lumaOf(img) {
  const { data } = img, n = img.width * img.height, Y = new Float32Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) Y[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  return Y;
}

// Küçük yarıçaplarda gerçek Gauss çekirdeği (kutu bulanıklığı ince netlik için kaba kalır)
export function gblur(Y, w, h, sigma) {
  if (sigma <= 0.05) return Float32Array.from(Y);
  if (sigma > 2) return gaussBlur(Y, w, h, Math.max(1, (sigma - 0.5) / 0.6));
  const R = Math.max(1, Math.ceil(sigma * 3)), k = new Float32Array(2 * R + 1);
  let s = 0; for (let i = -R; i <= R; i++) { k[i + R] = Math.exp(-(i * i) / (2 * sigma * sigma)); s += k[i + R]; }
  for (let i = 0; i < k.length; i++) k[i] /= s;
  const t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let a = 0;
      for (let i = -R; i <= R; i++) { const xx = x + i < 0 ? 0 : x + i >= w ? w - 1 : x + i; a += Y[row + xx] * k[i + R]; }
      t[row + x] = a;
    }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = 0;
    for (let i = -R; i <= R; i++) { const yy = y + i < 0 ? 0 : y + i >= h ? h - 1 : y + i; a += t[yy * w + x] * k[i + R]; }
    o[y * w + x] = a;
  }
  return o;
}

// Fotoğraftaki kumlanma düzeyi (0-255 ölçeğinde): ince bandın ortanca mutlak değeri
export function noiseLevel(Y, w, h) {
  const b = gblur(Y, w, h, 0.8), step = Math.max(1, Math.floor((w * h) / 60000)), arr = [];
  for (let i = 0; i < w * h; i += step) arr.push(Math.abs(Y[i] - b[i]));
  arr.sort((a, c) => a - c);
  return (arr[arr.length >> 1] || 0) / 0.6745 * 1.4;
}

// Yarıçap ölçeği: aynı ayar önizlemede (küçük), yakın bakışta (1:1) ve tam boyda aynı görünsün
function radiusScale(w, h, o) {
  const full = o.fullSide || Math.max(w, h), px = o.pxScale || 1;
  return clamp(full / 2000, 0.6, 2) * px;
}

// Parlaklık farkını RGB'ye eşit ekle (çarpmak koyu yerlerde renk kırıntısı yapar)
function withLuma(img, Y0, Y1) {
  const { width: w, height: h, data } = img, out = { width: w, height: h, data: new Uint8ClampedArray(data) }, o = out.data;
  for (let i = 0, p = 0; i < w * h; i++, p += 4) { const d = Y1[i] - Y0[i]; if (d) { o[p] = data[p] + d; o[p + 1] = data[p + 1] + d; o[p + 2] = data[p + 2] + d; } }
  return out;
}

// Hâle sınırı: sonuç çevresindeki en koyu/en açık değerin dışına çok taşmasın (taşan kısım yumuşakça bastırılır)
function haloClamp(Y, Y1, w, h, r, over) {
  const out = new Float32Array(Y1.length);
  // ayrılabilir en küçük / en büyük süzgeç
  const mn = new Float32Array(w * h), mx = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let a = 255, b = 0;
      for (let k = -r; k <= r; k++) { const v = Y[row + clamp(x + k, 0, w - 1)]; if (v < a) a = v; if (v > b) b = v; }
      mn[row + x] = a; mx[row + x] = b;
    }
  }
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    let a = 255, b = 0;
    for (let k = -r; k <= r; k++) { const i = clamp(y + k, 0, h - 1) * w + x; if (mn[i] < a) a = mn[i]; if (mx[i] > b) b = mx[i]; }
    const i = y * w + x, v = Y1[i], lo = a - over, hi = b + over;
    out[i] = v > hi ? hi + (v - hi) * 0.12 : v < lo ? lo + (v - lo) * 0.12 : v;
  }
  return out;
}

// Parlaklık dizisinde netleştirme (büyütme de bunu kullanır)
export function sharpenLuma(Y, w, h, { gain = 1, sigma = 1, t = 2, over = 6, mode = 'detail', protect = true } = {}) {
  const B1 = gblur(Y, w, h, sigma), B2 = gblur(Y, w, h, sigma * 2.6);
  const n = w * h, Y1 = new Float32Array(n);
  let gmax = 1;
  if (mode === 'edges') for (let i = 0; i < n; i++) { const g = Math.abs(B1[i] - B2[i]); if (g > gmax) gmax = g; }
  const t2 = t * t;
  for (let i = 0; i < n; i++) {
    const fine = Y[i] - B1[i], mid = B1[i] - B2[i];
    let band = mode === 'edges' ? fine * 0.8 + mid * 0.9 : fine + mid * 0.55;
    const a2 = band * band; band *= a2 / (a2 + t2);                    // kumlanma eşiği: küçük salınımlar büyütülmez
    if (mode === 'edges') band *= smooth(0.04, 0.22, Math.abs(mid) / gmax); // yalnızca belirgin kenarlar
    let wgt = 1;
    if (protect) { const l = Y[i] / 255; wgt = 1 - 0.65 * Math.pow(Math.abs(l - 0.5) * 2, 6); } // çok karanlık / çok açıkta yumuşak
    Y1[i] = Y[i] + band * gain * wgt;
  }
  return haloClamp(Y, Y1, w, h, Math.max(1, Math.round(sigma)), over);
}

// Richardson-Lucy: hafif odak ve titreme bulanıklığını geri toplar (sönümlü, kumlanmayı patlatmaz)
export function deconvLuma(Y, w, h, { sigma = 1.2, iters = 10, t = 2, over = 6 } = {}) {
  const n = w * h, obs = new Float32Array(n);
  for (let i = 0; i < n; i++) obs[i] = Y[i] + 4;
  let est = Float32Array.from(obs);
  const t2 = (t * 1.5) ** 2;
  for (let k = 0; k < iters; k++) {
    const re = gblur(est, w, h, sigma), ratio = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const d = obs[i] - re[i], damp = (d * d) / (d * d + t2);           // fark kumlanma kadar küçükse düzeltme yok
      ratio[i] = 1 + clamp(obs[i] / Math.max(1, re[i]) - 1, -0.5, 0.8) * damp;
    }
    const c = gblur(ratio, w, h, sigma);
    for (let i = 0; i < n; i++) est[i] = clamp(est[i] * c[i] * Math.sqrt(c[i]), 0, 290); // hızlandırılmış adım
  }
  for (let i = 0; i < n; i++) est[i] -= 4;
  return haloClamp(Y, est, w, h, Math.max(1, Math.round(sigma * 1.5)), over);
}

// ——— Akıllı netlik ———
// mode: detail (doku ve ayrıntı), edges (yalnızca kenarlar), deblur (hafif bulanığı düzelt)
export function smartSharpen(img, o = {}) {
  const { width: w, height: h } = img;
  if (w < 3 || h < 3) return { width: w, height: h, data: new Uint8ClampedArray(img.data) };
  const amount = clamp(o.amount ?? 0.6, 0, 1), radius = clamp(o.radius ?? 0.3, 0, 1);
  const noise = clamp(o.noise ?? 0.5, 0, 1), halo = clamp(o.halo ?? 0.7, 0, 1), mode = o.mode || 'detail';
  if (amount <= 0) return { width: w, height: h, data: new Uint8ClampedArray(img.data) };
  const S = radiusScale(w, h, o), Y = lumaOf(img), nl = noiseLevel(Y, w, h);
  const t = 0.6 + nl * (0.4 + noise * 1.8), over = 2 + (1 - halo) * 26;
  let Y1;
  if (mode === 'deblur') {
    const sigma = clamp((0.7 + radius * 2.3) * S, 0.5, 4);
    const D = deconvLuma(Y, w, h, { sigma, iters: Math.round(4 + amount * 12), t, over });
    Y1 = new Float32Array(Y.length); const k = Math.min(1, amount * 1.4);
    for (let i = 0; i < Y.length; i++) Y1[i] = Y[i] + (D[i] - Y[i]) * k;
  } else {
    const sigma = clamp((0.5 + radius * 2.2) * S, 0.35, 5);
    Y1 = sharpenLuma(Y, w, h, { gain: amount * (mode === 'edges' ? 2.6 : 2.2), sigma, t, over, mode });
  }
  return withLuma(img, Y, Y1);
}

// ——— Büyütme ———
// Lanczos3 çekirdeği
const sinc = x => { if (x === 0) return 1; const p = Math.PI * x; return Math.sin(p) / p; };
const lz = x => (x <= -3 || x >= 3) ? 0 : sinc(x) * sinc(x / 3);
function weightsFor(src, dst) {
  const k = dst / src, idx = new Int32Array(dst * 6), wt = new Float32Array(dst * 6);
  for (let X = 0; X < dst; X++) {
    const sx = (X + 0.5) / k - 0.5, x0 = Math.floor(sx) - 2;
    let s = 0;
    for (let j = 0; j < 6; j++) { const xx = x0 + j, v = lz(sx - xx); idx[X * 6 + j] = clamp(xx, 0, src - 1); wt[X * 6 + j] = v; s += v; }
    for (let j = 0; j < 6; j++) wt[X * 6 + j] /= s;
  }
  return { idx, wt };
}
// Tek kanal Lanczos büyütme; ar: halka (ringing) bastırma 0..1
function lanczosPlane(get, w, h, W, H, ar, put) {
  const hx = weightsFor(w, W), vy = weightsFor(h, H), tmp = new Float32Array(W * h);
  for (let y = 0; y < h; y++) for (let X = 0; X < W; X++) {
    let a = 0, mn = 1e9, mx = -1e9;
    for (let j = 0; j < 6; j++) { const v = get(hx.idx[X * 6 + j], y); a += v * hx.wt[X * 6 + j]; if (j === 2 || j === 3) { if (v < mn) mn = v; if (v > mx) mx = v; } }
    if (ar) a = a < mn ? a + (mn - a) * ar : a > mx ? a + (mx - a) * ar : a;
    tmp[y * W + X] = a;
  }
  for (let Yy = 0; Yy < H; Yy++) for (let X = 0; X < W; X++) {
    let a = 0, mn = 1e9, mx = -1e9;
    for (let j = 0; j < 6; j++) { const v = tmp[vy.idx[Yy * 6 + j] * W + X]; a += v * vy.wt[Yy * 6 + j]; if (j === 2 || j === 3) { if (v < mn) mn = v; if (v > mx) mx = v; } }
    if (ar) a = a < mn ? a + (mn - a) * ar : a > mx ? a + (mx - a) * ar : a;
    put(Yy * W + X, a);
  }
}
// Büyük → küçük alan ortalaması (geri izdüşümde "kamera" modeli)
function areaDown(Y, W, H, w, h) {
  const s = new Float32Array(w * h), c = new Float32Array(w * h);
  for (let y = 0; y < H; y++) { const yy = Math.min(h - 1, Math.floor((y + 0.5) * h / H)); for (let x = 0; x < W; x++) { const i = yy * w + Math.min(w - 1, Math.floor((x + 0.5) * w / W)); s[i] += Y[y * W + x]; c[i]++; } }
  for (let i = 0; i < s.length; i++) s[i] /= c[i] || 1;
  return s;
}
function bilinear(A, w, h, fx, fy) {
  fx = clamp(fx, 0, w - 1); fy = clamp(fy, 0, h - 1);
  const x0 = Math.min(w - 2, fx | 0), y0 = Math.min(h - 2, fy | 0);
  if (w < 2 || h < 2) return A[(fy | 0) * w + (fx | 0)];
  const tx = fx - x0, ty = fy - y0, i = y0 * w + x0;
  return (A[i] * (1 - tx) + A[i + 1] * tx) * (1 - ty) + (A[i + w] * (1 - tx) + A[i + w + 1] * tx) * ty;
}

// Kaynak çözünürlükte kenar yönü: yapı tensörü → teğet yönü ve tutarlılık
function orientation(Y, w, h) {
  const n = w * h, Jxx = new Float32Array(n), Jxy = new Float32Array(n), Jyy = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const gx = (Y[y * w + Math.min(w - 1, x + 1)] - Y[y * w + Math.max(0, x - 1)]) / 2;
    const gy = (Y[Math.min(h - 1, y + 1) * w + x] - Y[Math.max(0, y - 1) * w + x]) / 2;
    Jxx[i] = gx * gx; Jxy[i] = gx * gy; Jyy[i] = gy * gy;
  }
  const a = gblur(Jxx, w, h, 1), b = gblur(Jxy, w, h, 1), c = gblur(Jyy, w, h, 1);
  const tx = new Float32Array(n), ty = new Float32Array(n), coh = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const d = Math.sqrt((a[i] - c[i]) ** 2 + 4 * b[i] * b[i]), l1 = (a[i] + c[i] + d) / 2, l2 = (a[i] + c[i] - d) / 2;
    // baskın gradyan yönü: l1'in öz vektörü [b, l1 - a]; teğet ona dik
    const vx = b[i], vy = l1 - a[i], vl = Math.hypot(vx, vy);
    const ex = vl > 1e-6 ? vx / vl : (a[i] >= c[i] ? 1 : 0), ey = vl > 1e-6 ? vy / vl : (a[i] >= c[i] ? 0 : 1);
    tx[i] = -ey; ty[i] = ex;
    const s = l1 + l2;
    coh[i] = s > 4 ? ((l1 - l2) / s) * smooth(4, 60, l1) : 0;
  }
  return { tx, ty, coh };
}

// Hedef boyut: kat ve güvenli piksel sınırı
export function upscaleSize(w, h, factor = 2, maxPx = 12000000, maxSide = 8192) {
  let W = Math.round(w * factor), H = Math.round(h * factor);
  const k = Math.min(1, maxSide / Math.max(W, H), Math.sqrt(maxPx / (W * H)));
  W = Math.max(1, Math.floor(W * k)); H = Math.max(1, Math.floor(H * k));
  return { W, H, factor: W / w, limited: k < 1 };
}

// o: factor (2/3/4) ya da W, H; sharpen, smooth (tırtık giderme), texture (doku) 0..100
export function upscale(img, o = {}) {
  const { width: w, height: h, data } = img;
  const want = Number(o.factor) || 2;
  const { W, H } = o.W && o.H ? { W: o.W, H: o.H } : upscaleSize(w, h, want, o.maxPx, o.maxSide);
  const f = W / w;
  const p = k => clamp((o[k] ?? { sharpen: 50, smooth: 60, texture: 15 }[k]) / 100, 0, 1);
  const out = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) }, od = out.data;
  // 1) Lanczos3, halka bastırma ile
  let hasAlpha = false; for (let p4 = 3; p4 < data.length; p4 += 4) if (data[p4] < 255) { hasAlpha = true; break; }
  for (let c = 0; c < 4; c++) {
    if (c === 3 && !hasAlpha) { for (let i = 3; i < od.length; i += 4) od[i] = 255; break; }
    lanczosPlane((x, y) => data[(y * w + x) * 4 + c], w, h, W, H, 0.6, (i, v) => { od[i * 4 + c] = v; });
  }
  const Y0 = lumaOf(out), Ys = lumaOf(img);
  let Y1 = Float32Array.from(Y0);
  // 2) geri izdüşüm: büyütülmüş fotoğraf küçültülünce aslına eşit olsun (ayrıntı kaybolmaz)
  for (let it = 0; it < 3; it++) {
    const dn = areaDown(Y1, W, H, w, h), err = new Float32Array(w * h);
    for (let i = 0; i < err.length; i++) err[i] = Ys[i] - dn[i];
    for (let y = 0; y < H; y++) { const fy = (y + 0.5) / f - 0.5; for (let x = 0; x < W; x++) Y1[y * W + x] += bilinear(err, w, h, (x + 0.5) / f - 0.5, fy) * 0.9; }
  }
  // 3) tırtık giderme: kenar boyunca (teğet yönde) ortalama, kenara dik yönde hiç dokunmaz
  const sm = p('smooth');
  if (sm > 0 && f > 1.2) {
    const { tx, ty, coh } = orientation(Ys, w, h), Y2 = new Float32Array(Y1.length);
    const d1 = 0.6 * f, d2 = 1.25 * f;
    for (let y = 0; y < H; y++) {
      const sy = (y + 0.5) / f - 0.5;
      for (let x = 0; x < W; x++) {
        const i = y * W + x, sx = (x + 0.5) / f - 0.5;
        const c = bilinear(coh, w, h, sx, sy);
        if (c < 0.05) { Y2[i] = Y1[i]; continue; }
        let ux = bilinear(tx, w, h, sx, sy), uy = bilinear(ty, w, h, sx, sy); const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
        const a1 = bilinear(Y1, W, H, x + ux * d1, y + uy * d1) + bilinear(Y1, W, H, x - ux * d1, y - uy * d1);
        const a2 = bilinear(Y1, W, H, x + ux * d2, y + uy * d2) + bilinear(Y1, W, H, x - ux * d2, y - uy * d2);
        const avg = (Y1[i] + a1 * 0.8 + a2 * 0.45) / 3.5;
        Y2[i] = Y1[i] + (avg - Y1[i]) * Math.min(1, c * 1.3) * sm;
      }
    }
    Y1 = Y2;
  }
  // 4) hâlesiz netlik (büyütmenin yumuşaklığını toplar)
  const shp = p('sharpen');
  if (shp > 0) {
    const nl = noiseLevel(Ys, w, h);
    Y1 = sharpenLuma(Y1, W, H, { gain: shp * 1.6, sigma: clamp(0.45 * f, 0.6, 2.2), t: 0.8 + nl * 1.2, over: 3, mode: 'detail' });
  }
  // 5) doku: düz yerlerin plastik görünmemesi için çok ince, sabit tohumlu tane
  const tex = p('texture');
  if (tex > 0) {
    for (let i = 0; i < Y1.length; i++) {
      let s = (i * 2654435761) >>> 0; s ^= s >>> 15; s = Math.imul(s, 2246822519) >>> 0; s ^= s >>> 13;
      const r = (s & 1023) / 1023 - 0.5, l = Y1[i] / 255;
      Y1[i] += r * tex * 7 * (1 - Math.pow(Math.abs(l - 0.5) * 2, 3));
    }
  }
  for (let i = 0, q = 0; i < Y1.length; i++, q += 4) { const d = Y1[i] - Y0[i]; od[q] += d; od[q + 1] += d; od[q + 2] += d; }
  return out;
}
