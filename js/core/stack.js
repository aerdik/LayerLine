// Birden çok fotoğrafı birleştirme: HDR (pozlama birleştirme, Mertens yöntemi) ve odak birleştirme.
// Önce fotoğraflar hizalanır (elde çekimdeki küçük kaymalar), sonra Laplace piramidinde karıştırılır.
// Bellek için kanallar tek tek işlenir; iPhone'da 2400 px'e kadar güvenli.
import { clamp } from './util.js';

// ——— piramit yardımcıları (tek kanal Float32) ———
function blur5(a, w, h) {
  const t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { const r = y * w; for (let x = 0; x < w; x++) { const xm2 = Math.max(0, x - 2), xm1 = Math.max(0, x - 1), xp1 = Math.min(w - 1, x + 1), xp2 = Math.min(w - 1, x + 2); t[r + x] = (a[r + xm2] + 4 * a[r + xm1] + 6 * a[r + x] + 4 * a[r + xp1] + a[r + xp2]) / 16; } }
  for (let y = 0; y < h; y++) { const ym2 = Math.max(0, y - 2) * w, ym1 = Math.max(0, y - 1) * w, r = y * w, yp1 = Math.min(h - 1, y + 1) * w, yp2 = Math.min(h - 1, y + 2) * w; for (let x = 0; x < w; x++) o[r + x] = (t[ym2 + x] + 4 * t[ym1 + x] + 6 * t[r + x] + 4 * t[yp1 + x] + t[yp2 + x]) / 16; }
  return o;
}
function reduce(a, w, h) {
  const b = blur5(a, w, h), W = Math.ceil(w / 2), H = Math.ceil(h / 2), o = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) o[y * W + x] = b[Math.min(h - 1, y * 2) * w + Math.min(w - 1, x * 2)];
  return { a: o, w: W, h: H };
}
function expand(a, w, h, W, H) {
  const o = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const fy = clamp(y / 2, 0, h - 1), y0 = fy | 0, y1 = Math.min(h - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < W; x++) { const fx = clamp(x / 2, 0, w - 1), x0 = fx | 0, x1 = Math.min(w - 1, x0 + 1), tx = fx - x0; o[y * W + x] = (a[y0 * w + x0] * (1 - tx) + a[y0 * w + x1] * tx) * (1 - ty) + (a[y1 * w + x0] * (1 - tx) + a[y1 * w + x1] * tx) * ty; }
  }
  return o;
}
function gaussPyr(a, w, h, L) { const p = [{ a, w, h }]; for (let l = 1; l < L; l++) { const q = p[l - 1]; p.push(reduce(q.a, q.w, q.h)); } return p; }
function lapPyr(a, w, h, L) {
  const g = gaussPyr(a, w, h, L), p = [];
  for (let l = 0; l < L - 1; l++) { const e = expand(g[l + 1].a, g[l + 1].w, g[l + 1].h, g[l].w, g[l].h), d = new Float32Array(g[l].a.length); for (let i = 0; i < d.length; i++) d[i] = g[l].a[i] - e[i]; p.push({ a: d, w: g[l].w, h: g[l].h }); }
  p.push(g[L - 1]);
  return p;
}
function collapse(p) {
  let cur = p[p.length - 1];
  for (let l = p.length - 2; l >= 0; l--) { const e = expand(cur.a, cur.w, cur.h, p[l].w, p[l].h); for (let i = 0; i < e.length; i++) e[i] += p[l].a[i]; cur = { a: e, w: p[l].w, h: p[l].h }; }
  return cur.a;
}
const levelsFor = (w, h) => clamp(Math.floor(Math.log2(Math.min(w, h))) - 3, 2, 8);
const chan = (img, c) => { const n = img.width * img.height, o = new Float32Array(n), d = img.data; for (let i = 0, p = c; i < n; i++, p += 4) o[i] = d[p] / 255; return o; };
const gray = img => { const n = img.width * img.height, o = new Float32Array(n), d = img.data; for (let i = 0, p = 0; i < n; i++, p += 4) o[i] = (0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]) / 255; return o; };

// ——— hizalama: medyan eşik bit haritası (farklı pozlamalarda da çalışır), kaba-ince kaydırma araması ———
function mtb(g, w, h) {
  const hist = new Uint32Array(256); for (let i = 0; i < g.length; i++) hist[clamp(Math.round(g[i] * 255), 0, 255)]++;
  let acc = 0, med = 128; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= g.length / 2) { med = v; break; } }
  const t = med / 255, bits = new Uint8Array(g.length), excl = new Uint8Array(g.length);
  for (let i = 0; i < g.length; i++) { bits[i] = g[i] > t ? 1 : 0; excl[i] = Math.abs(g[i] - t) > 4 / 255 ? 1 : 0; }
  return { bits, excl, w, h };
}
function shiftCost(A, B, sx, sy) {
  const { w, h } = A; let err = 0, cnt = 0;
  for (let y = Math.max(0, sy); y < Math.min(h, h + sy); y++) { const yb = y - sy; for (let x = Math.max(0, sx); x < Math.min(w, w + sx); x++) { const i = y * w + x, j = yb * w + (x - sx); if (A.excl[i] && B.excl[j]) { err += A.bits[i] ^ B.bits[j]; cnt++; } } }
  return cnt ? err / cnt : 1;
}
// ref'e göre img'in kayması (img(x - dx, y - dy) ≈ ref(x, y)), en çok %6
export function alignShift(ref, img) {
  const w = ref.width, h = ref.height, L = Math.max(1, Math.floor(Math.log2(Math.min(w, h) / 48)));
  let ga = gray(ref), gb = gray(img), lw = w, lh = h; const pa = [{ a: ga, w, h }], pb = [{ a: gb, w, h }];
  for (let l = 1; l < L; l++) { const ra = reduce(pa[l - 1].a, pa[l - 1].w, pa[l - 1].h), rb = reduce(pb[l - 1].a, pb[l - 1].w, pb[l - 1].h); pa.push(ra); pb.push(rb); }
  let dx = 0, dy = 0; const lim = Math.ceil(Math.min(w, h) * 0.06);
  for (let l = L - 1; l >= 0; l--) {
    dx *= 2; dy *= 2; lw = pa[l].w; lh = pa[l].h;
    const A = mtb(pa[l].a, lw, lh), B = mtb(pb[l].a, lw, lh), R = l === L - 1 ? Math.max(2, Math.ceil(lim / 2 ** l)) : 1;
    let best = Infinity, bx = dx, by = dy;
    for (let sy = dy - R; sy <= dy + R; sy++) for (let sx = dx - R; sx <= dx + R; sx++) { const c = shiftCost(A, B, sx, sy); if (c < best - 1e-9) { best = c; bx = sx; by = sy; } }
    dx = bx; dy = by;
  }
  return { dx: clamp(dx, -lim, lim), dy: clamp(dy, -lim, lim) };
}
export function shiftImage(img, dx, dy) {
  if (!dx && !dy) return img;
  const { width: w, height: h, data } = img, o = new Uint8ClampedArray(data.length);
  for (let y = 0; y < h; y++) { const sy = clamp(y - dy, 0, h - 1); for (let x = 0; x < w; x++) { const sx = clamp(x - dx, 0, w - 1), s = (sy * w + sx) * 4, d = (y * w + x) * 4; o[d] = data[s]; o[d + 1] = data[s + 1]; o[d + 2] = data[s + 2]; o[d + 3] = data[s + 3]; } }
  return { width: w, height: h, data: o };
}
function sameSize(list) { const w = list[0].width, h = list[0].height; return list.every(i => i.width === w && i.height === h); }
function alignAll(list) {
  const shifts = [{ dx: 0, dy: 0 }];
  const out = [list[0]];
  for (let k = 1; k < list.length; k++) { const s = alignShift(list[0], list[k]); shifts.push(s); out.push(shiftImage(list[k], s.dx, s.dy)); }
  return { imgs: out, shifts };
}
// Kaydırma yüzünden kenarda kalan boş şerit: en büyük kaymalar kadar kırpılacak alan (bilgi için)
function cropFor(shifts, w, h) {
  let l = 0, r = 0, t = 0, b = 0; for (const s of shifts) { l = Math.max(l, s.dx); r = Math.max(r, -s.dx); t = Math.max(t, s.dy); b = Math.max(b, -s.dy); }
  return { x: l / w, y: t / h, w: (w - l - r) / w, h: (h - t - b) / h };
}

// Ağırlıklarla piramit karıştırma; ağırlıklar her pikselde toplamı 1 olacak şekilde normalize edilir
function blendWeighted(imgs, W, levels, mode = 'avg') {
  const w = imgs[0].width, h = imgs[0].height, n = w * h, N = imgs.length;
  const sum = new Float32Array(n); for (const Wk of W) for (let i = 0; i < n; i++) sum[i] += Wk[i];
  for (const Wk of W) for (let i = 0; i < n; i++) Wk[i] = sum[i] > 1e-12 ? Wk[i] / sum[i] : 1 / N;
  const gw = W.map(Wk => gaussPyr(Wk, w, h, levels));
  const out = { width: w, height: h, data: new Uint8ClampedArray(n * 4) };
  for (let c = 0; c < 3; c++) {
    let res = null;
    for (let k = 0; k < N; k++) {
      const lp = lapPyr(chan(imgs[k], c), w, h, levels);
      if (!res) res = lp.map(l => ({ a: new Float32Array(l.a.length), w: l.w, h: l.h }));
      for (let l = 0; l < levels; l++) { const A = res[l].a, B = lp[l].a, G = gw[k][l].a; for (let i = 0; i < A.length; i++) A[i] += B[i] * G[i]; }
    }
    const r = collapse(res);
    for (let i = 0, p = c; i < n; i++, p += 4) out.data[p] = clamp(r[i], 0, 1) * 255;
  }
  for (let i = 3; i < out.data.length; i += 4) out.data[i] = 255;
  return out;
}

// ——— HDR: pozlama birleştirme (ton eşleme gerektirmez, doğal görünür) ———
export function hdrMerge(base, others = [], o = {}) {
  const list = [base, ...others.filter(Boolean)];
  if (list.length < 2) { const r = { width: base.width, height: base.height, data: new Uint8ClampedArray(base.data) }; r.note = 'need'; return r; }
  if (!sameSize(list)) throw new Error('Fotoğrafların boyutu aynı değil');
  const { imgs, shifts } = o.align === false ? { imgs: list, shifts: list.map(() => ({ dx: 0, dy: 0 })) } : alignAll(list);
  const w = base.width, h = base.height, n = w * h, sigma = 0.2;
  const wc = (o.contrast ?? 100) / 100, ws = (o.saturation ?? 100) / 100, we = 1;
  const W = imgs.map(img => {
    const g = gray(img), d = img.data, Wk = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, p = i * 4;
      const lap = Math.abs(4 * g[i] - g[y * w + Math.max(0, x - 1)] - g[y * w + Math.min(w - 1, x + 1)] - g[Math.max(0, y - 1) * w + x] - g[Math.min(h - 1, y + 1) * w + x]);
      const r = d[p] / 255, gg = d[p + 1] / 255, b = d[p + 2] / 255, mu = (r + gg + b) / 3;
      const sat = Math.sqrt(((r - mu) ** 2 + (gg - mu) ** 2 + (b - mu) ** 2) / 3);
      const ex = Math.exp(-((r - 0.5) ** 2) / (2 * sigma * sigma)) * Math.exp(-((gg - 0.5) ** 2) / (2 * sigma * sigma)) * Math.exp(-((b - 0.5) ** 2) / (2 * sigma * sigma));
      Wk[i] = Math.pow(lap + 1e-3, wc) * Math.pow(sat + 1e-3, ws) * Math.pow(ex + 1e-6, we) + 1e-12;
    }
    return Wk;
  });
  const out = blendWeighted(imgs, W, levelsFor(w, h));
  out.note = 'ok'; out.shifts = shifts; out.crop = cropFor(shifts, w, h);
  return out;
}

// ——— Odak birleştirme: her pikselde en net fotoğraf; geçişler piramitte yumuşar ———
export function focusStack(base, others = [], o = {}) {
  const list = [base, ...others.filter(Boolean)];
  if (list.length < 2) { const r = { width: base.width, height: base.height, data: new Uint8ClampedArray(base.data) }; r.note = 'need'; return r; }
  if (!sameSize(list)) throw new Error('Fotoğrafların boyutu aynı değil');
  const { imgs, shifts } = o.align === false ? { imgs: list, shifts: list.map(() => ({ dx: 0, dy: 0 })) } : alignAll(list);
  const w = base.width, h = base.height, n = w * h;
  const soft = (o.smooth ?? 50) / 100, power = 2 + (1 - soft) * 10;
  const W = imgs.map(img => {
    const g = gray(img), s = new Float32Array(n);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; s[i] = Math.abs(4 * g[i] - g[y * w + Math.max(0, x - 1)] - g[y * w + Math.min(w - 1, x + 1)] - g[Math.max(0, y - 1) * w + x] - g[Math.min(h - 1, y + 1) * w + x]); }
    // yerel netlik: Laplace enerjisinin bulanığı (gürültüye karşı)
    let b = s; const k = Math.max(1, Math.round(Math.max(w, h) / 600)); for (let r = 0; r < 2 + k; r++) b = blur5(b, w, h);
    for (let i = 0; i < n; i++) b[i] = Math.pow(b[i] + 1e-4, power);
    return b;
  });
  // ağırlıkları kendi aralarında karşılaştırılabilir yap (büyük üsler taşmasın)
  for (let i = 0; i < n; i++) { let m = 0; for (const Wk of W) if (Wk[i] > m) m = Wk[i]; if (m > 0) for (const Wk of W) Wk[i] /= m; }
  const out = blendWeighted(imgs, W, levelsFor(w, h));
  out.note = 'ok'; out.shifts = shifts; out.crop = cropFor(shifts, w, h);
  return out;
}
