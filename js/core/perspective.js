// Perspektif motoru: fotoğraftaki düz çizgileri bulur, kaybolma noktalarını hesaplar ve fotoğrafı
// gerçek bir kamera dönüşüyle (homografi) düzeltir. Dikey çizgiler dik, yataylar düz olur;
// bina basık ya da uzun görünmez. Kenarlar kırpılır ya da doldurulur.
//
// Koordinatlar: kaynak fotoğraf w×h piksel, merkez (w/2, h/2). Kamera odak uzaklığı f = F·max(w,h).
// Bir pikselin ışını p = ((x−cx)/f, (y−cy)/f, 1). Düzeltme bir dönüş R'dir: q = R·p.
// Çıktı: x' = f·q.x/q.z, y' = f·q.y/q.z, sonra kırpma/ölçek çerçevesi.

const DEG = Math.PI / 180;
export const DEFAULT_F = 0.75; // telefon ana kamerası (26 mm dengi) için max kenara oranla odak

// ——— küçük 3×3 matris yardımcıları ———
const mul3 = (A, B) => {
  const o = new Array(9);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c];
  return o;
};
const apply3 = (M, v) => [M[0] * v[0] + M[1] * v[1] + M[2] * v[2], M[3] * v[0] + M[4] * v[1] + M[5] * v[2], M[6] * v[0] + M[7] * v[1] + M[8] * v[2]];
const inv3 = M => {
  const [a, b, c, d, e, f, g, h, i] = M;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (!det) return null;
  const k = 1 / det;
  return [A * k, -(b * i - c * h) * k, (b * f - c * e) * k, B * k, (a * i - c * g) * k, -(a * f - c * d) * k, C * k, -(a * h - b * g) * k, (a * e - b * d) * k];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = v => { const n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; };
export const rotX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; };
export const rotY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
export const rotZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
const IDENT = [1, 0, 0, 0, 1, 0, 0, 0, 1];
// a birim vektörünü b birim vektörüne götüren en küçük dönüş (Rodrigues)
function rotBetween(a, b) {
  const v = cross(a, b), s = Math.hypot(v[0], v[1], v[2]), c = dot(a, b);
  if (s < 1e-12) return c > 0 ? IDENT.slice() : rotX(Math.PI);
  const k = [v[0] / s, v[1] / s, v[2] / s], t = 1 - c;
  return [
    c + k[0] * k[0] * t, k[0] * k[1] * t - k[2] * s, k[0] * k[2] * t + k[1] * s,
    k[1] * k[0] * t + k[2] * s, c + k[1] * k[1] * t, k[1] * k[2] * t - k[0] * s,
    k[2] * k[0] * t - k[1] * s, k[2] * k[1] * t + k[0] * s, c + k[2] * k[2] * t,
  ];
}
// simetrik 3×3 matrisin en küçük özdeğerli özvektörü (Jacobi)
function smallestEigvec(M) {
  const a = M.slice(), V = IDENT.slice();
  for (let sweep = 0; sweep < 30; sweep++) {
    let off = 0;
    for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) off += a[p * 3 + q] ** 2;
    if (off < 1e-22) break;
    for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
      const apq = a[p * 3 + q]; if (Math.abs(apq) < 1e-18) continue;
      const th = (a[q * 3 + q] - a[p * 3 + p]) / (2 * apq);
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 3; k++) { const akp = a[k * 3 + p], akq = a[k * 3 + q]; a[k * 3 + p] = c * akp - s * akq; a[k * 3 + q] = s * akp + c * akq; }
      for (let k = 0; k < 3; k++) { const apk = a[p * 3 + k], aqk = a[q * 3 + k]; a[p * 3 + k] = c * apk - s * aqk; a[q * 3 + k] = s * apk + c * aqk; }
      for (let k = 0; k < 3; k++) { const vkp = V[k * 3 + p], vkq = V[k * 3 + q]; V[k * 3 + p] = c * vkp - s * vkq; V[k * 3 + q] = s * vkp + c * vkq; }
    }
  }
  let m = 0; for (let i = 1; i < 3; i++) if (a[i * 4] < a[m * 4]) m = i;
  return norm([V[m], V[3 + m], V[6 + m]]);
}

// ——— 1. Düz çizgi bulucu (LSD benzeri: aynı yöne bakan kenar piksellerini bölge olarak büyütür) ———
// Dönen bölütler kaynak fotoğrafın piksel koordinatlarındadır.
export function detectSegments(img, { maxSide = 800, minLenFrac = 0.025 } = {}) {
  const { width: W, height: H, data } = img;
  // LSD gibi en az %80e küçült: basamaklı (keskin, yumuşatılmamış) kenarlar kısa parçalara bölünmesin
  const k = Math.max(1.25, Math.max(W, H) / maxSide), w = Math.max(8, Math.round(W / k)), h = Math.max(8, Math.round(H / k));
  const sx = W / w, sy = H / h;
  // alan ortalamalı küçültme (gri), kesirli kapsama ile: düz çizgiler eğilmesin
  const gray = new Float32Array(W * H);
  for (let i = 0, p = 0; i < W * H; i++, p += 4) gray[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  const G = areaResize(gray, W, H, w, h);
  // hafif bulanıklaştırma (gürültü kısa çizgi üretmesin)
  const T = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const l = G[y * w + Math.max(0, x - 1)], r = G[y * w + Math.min(w - 1, x + 1)]; T[y * w + x] = 0.25 * l + 0.5 * G[y * w + x] + 0.25 * r; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = T[Math.max(0, y - 1) * w + x], d = T[Math.min(h - 1, y + 1) * w + x]; G[y * w + x] = 0.25 * u + 0.5 * T[y * w + x] + 0.25 * d; }
  // 2×2 türev, seviye çizgisi açısı
  const mag = new Float32Array(w * h), ang = new Float32Array(w * h);
  const rho = 5.2; // 22.5°'lik açı payında anlamsız gradyan eşiği (LSD: q / sin τ)
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const i = y * w + x, a = G[i], b = G[i + 1], c = G[i + w], d = G[i + w + 1];
    const gx = (b + d - a - c) / 2, gy = (c + d - a - b) / 2, m = Math.hypot(gx, gy);
    mag[i] = m; ang[i] = Math.atan2(gx, -gy);
  }
  // büyükten küçüğe sırala (kova sıralaması)
  const NB = 1024; let maxM = 0; for (let i = 0; i < mag.length; i++) if (mag[i] > maxM) maxM = mag[i];
  if (maxM <= rho) return [];
  const bins = new Int32Array(NB + 1);
  const bin = m => Math.min(NB - 1, ((m / maxM) * NB) | 0);
  let n = 0; for (let i = 0; i < mag.length; i++) if (mag[i] > rho) { bins[bin(mag[i]) + 1]++; n++; }
  const start = new Int32Array(NB + 1); for (let b = NB - 1; b >= 0; b--) start[b] = start[b + 1] + bins[b + 1];
  const order = new Int32Array(n), fill = start.slice();
  for (let i = 0; i < mag.length; i++) if (mag[i] > rho) order[fill[bin(mag[i])]++] = i;
  const used = new Uint8Array(w * h); for (let i = 0; i < mag.length; i++) if (mag[i] <= rho) used[i] = 1;
  const tau = 22.5 * DEG, minPts = 8, minLen = Math.max(8, Math.max(w, h) * minLenFrac);
  const segs = [], reg = new Int32Array(w * h);
  const angDiff = (a, b) => { let d = Math.abs(a - b) % (2 * Math.PI); if (d > Math.PI) d = 2 * Math.PI - d; return d; };
  for (let oi = 0; oi < n; oi++) {
    const s0 = order[oi]; if (used[s0]) continue;
    let rn = 0, sc = Math.cos(ang[s0]), ss = Math.sin(ang[s0]), ra = ang[s0];
    reg[rn++] = s0; used[s0] = 1;
    for (let r = 0; r < rn; r++) {
      const i = reg[r], x = i % w, y = (i / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w - 1 || yy >= h - 1) continue;
        const j = yy * w + xx; if (used[j] || angDiff(ang[j], ra) > tau) continue;
        used[j] = 1; reg[rn++] = j; sc += Math.cos(ang[j]); ss += Math.sin(ang[j]); ra = Math.atan2(ss, sc);
      }
    }
    if (rn < minPts) continue;
    // dikdörtgen: ağırlık merkezi, ana eksen
    let sw = 0, mx = 0, my = 0;
    for (let r = 0; r < rn; r++) { const i = reg[r], m = mag[i]; sw += m; mx += m * (i % w); my += m * ((i / w) | 0); }
    mx /= sw; my /= sw;
    let ixx = 0, iyy = 0, ixy = 0;
    for (let r = 0; r < rn; r++) { const i = reg[r], m = mag[i], dx = (i % w) - mx, dy = ((i / w) | 0) - my; ixx += m * dy * dy; iyy += m * dx * dx; ixy -= m * dx * dy; }
    let th;
    { // en küçük atalet ekseni = çizgi yönü
      const lam = 0.5 * (ixx + iyy - Math.sqrt((ixx - iyy) ** 2 + 4 * ixy * ixy));
      th = Math.abs(ixx) > Math.abs(iyy) ? Math.atan2(lam - ixx, ixy) : Math.atan2(ixy, lam - iyy);
    }
    const dx = Math.cos(th), dy = Math.sin(th);
    let l0 = Infinity, l1 = -Infinity, w0 = Infinity, w1 = -Infinity;
    for (let r = 0; r < rn; r++) {
      const i = reg[r], px = (i % w) - mx, py = ((i / w) | 0) - my;
      const l = px * dx + py * dy, q = -px * dy + py * dx;
      if (l < l0) l0 = l; if (l > l1) l1 = l; if (q < w0) w0 = q; if (q > w1) w1 = q;
    }
    const len = l1 - l0 + 1, wid = w1 - w0 + 1;
    if (len < minLen) continue;
    if (wid > Math.max(5.5, len * 0.15)) continue; // bulanık kenar 4–5 piksel genişliğinde olabilir
    if (rn / (len * wid) < 0.55) continue;
    // +0.5: 2×2 türev pikseller arasına düşer
    const ax = (mx + 0.5 + l0 * dx) * sx, ay = (my + 0.5 + l0 * dy) * sy, bx = (mx + 0.5 + l1 * dx) * sx, by = (my + 0.5 + l1 * dy) * sy;
    segs.push({ x1: ax, y1: ay, x2: bx, y2: by, len: Math.hypot(bx - ax, by - ay), strength: sw / rn });
  }
  return segs;
}

// kesirli alan örneklemeli küçültme (ayrılabilir)
function areaResize(src, W, H, w, h) {
  const axis = (N, n) => { const s = N / n, idx = [], wt = []; for (let o = 0; o < n; o++) { const a = o * s, b = a + s, I = [], Wt = []; for (let i = Math.floor(a); i < Math.min(N, Math.ceil(b)); i++) { const c = Math.min(b, i + 1) - Math.max(a, i); if (c > 1e-9) { I.push(i); Wt.push(c / s); } } idx.push(I); wt.push(Wt); } return { idx, wt }; };
  const X = axis(W, w), Y = axis(H, h), T = new Float32Array(w * H), out = new Float32Array(w * h);
  for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { let v = 0; const I = X.idx[x], Wt = X.wt[x]; for (let k = 0; k < I.length; k++) v += src[y * W + I[k]] * Wt[k]; T[y * w + x] = v; }
  for (let y = 0; y < h; y++) { const I = Y.idx[y], Wt = Y.wt[y]; for (let x = 0; x < w; x++) { let v = 0; for (let k = 0; k < I.length; k++) v += T[I[k] * w + x] * Wt[k]; out[y * w + x] = v; } }
  return out;
}

// ——— 2. Kaybolma noktaları ———
// Bölütü kamera koordinatlarında homojen doğruya çevirir (f ile normalize)
function segLine(s, cx, cy, f) {
  const p = [(s.x1 - cx) / f, (s.y1 - cy) / f, 1], q = [(s.x2 - cx) / f, (s.y2 - cy) / f, 1];
  const l = cross(p, q), n = Math.hypot(l[0], l[1]) || 1;
  return { l: [l[0] / n, l[1] / n, l[2] / n], m: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], d: norm([q[0] - p[0], q[1] - p[1], 0]), w: s.len };
}
// bölüt ile (bölüt ortasından) kaybolma noktasına giden doğrultu arasındaki açı
function vpErr(L, v) {
  let ux, uy;
  if (Math.abs(v[2]) < 1e-9) { ux = v[0]; uy = v[1]; } else { ux = v[0] / v[2] - L.m[0]; uy = v[1] / v[2] - L.m[1]; }
  const n = Math.hypot(ux, uy); if (n < 1e-12) return 0;
  const c = Math.abs((ux * L.d[0] + uy * L.d[1]) / n);
  return Math.acos(Math.min(1, c));
}
// RANSAC + en küçük kareler: en çok (uzunlukça) çizgiyi toplayan kaybolma noktası
function findVP(lines, { tol = 1.6 * DEG, iters = 500, seed = 7, prefer = null } = {}) {
  if (lines.length < 2) return null;
  let s = seed >>> 0; const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const sorted = lines.slice().sort((a, b) => b.w - a.w), top = sorted.slice(0, Math.min(60, sorted.length));
  const score = v => { let sc = 0; for (const L of lines) if (vpErr(L, v) < tol) sc += L.w; return sc; };
  let best = null, bs = -1;
  const cands = prefer ? [prefer] : [];
  for (let it = 0; it < iters; it++) {
    const a = top[(rnd() * top.length) | 0], b = top[(rnd() * top.length) | 0]; if (a === b) continue;
    const v = cross(a.l, b.l); if (Math.hypot(v[0], v[1], v[2]) < 1e-12) continue; cands.push(norm(v));
  }
  for (const v of cands) { const sc = score(v); if (sc > bs) { bs = sc; best = v; } }
  if (!best) return null;
  // ince ayar: içerdekilere göre en küçük kareler
  for (let r = 0; r < 3; r++) {
    const M = [0, 0, 0, 0, 0, 0, 0, 0, 0]; let k = 0;
    for (const L of lines) if (vpErr(L, best) < tol * 1.5) { k++; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[i * 3 + j] += L.w * L.w * L.l[i] * L.l[j]; }
    if (k < 2) break;
    const v = smallestEigvec(M); if (dot(v, best) < 0) for (let i = 0; i < 3; i++) v[i] = -v[i];
    best = v;
  }
  const inl = lines.filter(L => vpErr(L, best) < tol);
  return { v: best, support: inl.reduce((a, L) => a + L.w, 0), count: inl.length, inliers: inl };
}

// Fotoğrafın geometrisini çözer: dikey kaybolma noktası, yatay kaybolma noktaları, ufuk eğikliği, odak.
// Sonuç çözünürlükten bağımsızdır (değerler max kenara oranlı).
export function analyzeGeometry(img, { segments = null, F = null } = {}) {
  const { width: w, height: h } = img, Lmax = Math.max(w, h), cx = w / 2, cy = h / 2;
  const segs = segments || detectSegments(img);
  let Fv = F || DEFAULT_F, f = Fv * Lmax;
  const total = segs.reduce((a, s) => a + s.len, 0);
  const res = { F: Fv, fEstimated: false, segments: segs.length, vertical: null, horizontals: [], roll: null, lines: { v: [], h: [] } };
  if (!segs.length) return res;
  const build = f => {
    const all = segs.map(s => ({ ...segLine(s, cx, cy, f), s }));
    // dikeye yakın (±35°) ve yataya yakın çizgiler
    const vert = all.filter(L => Math.abs(L.d[1]) > Math.cos(35 * DEG));
    return { all, vert };
  };
  let { all, vert } = build(f);
  let V = findVP(vert, { prefer: [0, 1, 0] });
  if (V && (V.count < 3 || V.support < Lmax * 0.35)) V = null;
  const horizOf = (all, V) => all.filter(L => !(V && V.inliers.includes(L)) && Math.abs(L.d[1]) < Math.cos(25 * DEG));
  let hz = horizOf(all, V);
  let H1 = findVP(hz, { seed: 11 });
  if (H1 && (H1.count < 3 || H1.support < Lmax * 0.25)) H1 = null;
  // odak tahmini: dik iki kaybolma noktası (biri dikey) ⟂ olmalı → f² = −(V·H) piksel cinsinden
  if (!F && V && H1 && Math.abs(V.v[2]) > 1e-6 && Math.abs(H1.v[2]) > 1e-6) {
    const vx = V.v[0] / V.v[2] * f, vy = V.v[1] / V.v[2] * f, hx = H1.v[0] / H1.v[2] * f, hy = H1.v[1] / H1.v[2] * f;
    if (Math.hypot(vx, vy) < 8 * Lmax && Math.hypot(hx, hy) < 6 * Lmax) {
      const f2 = -(vx * hx + vy * hy);
      if (f2 > 0) { const fe = Math.sqrt(f2) / Lmax; if (fe > 0.38 && fe < 2.2) { Fv = fe; f = fe * Lmax; res.fEstimated = true; ({ all, vert } = build(f)); V = findVP(vert, { prefer: [0, 1, 0] }); if (V && (V.count < 3 || V.support < Lmax * 0.35)) V = null; hz = horizOf(all, V); H1 = findVP(hz, { seed: 11 }); if (H1 && (H1.count < 3 || H1.support < Lmax * 0.25)) H1 = null; } }
    }
  }
  res.F = Fv;
  if (V) {
    let d = norm(V.v); if (d[1] < 0) d = d.map(x => -x); // dünyada aşağı = fotoğrafta aşağı
    res.vertical = { d, support: V.support / total, count: V.count };
    res.lines.v = V.inliers.map(L => L.s);
  }
  const hs = [];
  if (H1) { hs.push(H1); const rest = hz.filter(L => !H1.inliers.includes(L)); const H2 = findVP(rest, { seed: 23 }); if (H2 && H2.count >= 3 && H2.support >= Lmax * 0.25) hs.push(H2); }
  for (const Hh of hs) { let d = norm(Hh.v); if (d[0] < 0) d = d.map(x => -x); res.horizontals.push({ d, support: Hh.support / total, count: Hh.count }); res.lines.h.push(...Hh.inliers.map(L => L.s)); }
  // ufuk eğikliği (dik çizgi yoksa): yataya yakın uzun çizgilerin ağırlıklı ortancası
  const nearH = all.filter(L => Math.abs(L.d[1]) < Math.sin(12 * DEG));
  if (nearH.length >= 2) {
    const a = nearH.map(L => ({ a: Math.atan2(L.d[0] < 0 ? -L.d[1] : L.d[1], Math.abs(L.d[0])), w: L.w })).sort((p, q) => p.a - q.a);
    const tw = a.reduce((s, x) => s + x.w, 0); let acc = 0, med = 0; for (const x of a) { acc += x.w; if (acc >= tw / 2) { med = x.a; break; } }
    if (tw > Lmax * 0.3) res.roll = med; // radyan, pozitif: sağ taraf aşağıda
  }
  return res;
}

// ——— 3. Düzeltme dönüşü ———
// mode: 'auto' | 'vertical' | 'level' | 'full' | 'guided' | 'off'
// Dönen R kamerayı döndürür; maxDeg sınırı aşırı düzeltmeyi engeller.
export function solveRotation(geo, mode = 'auto', { maxDeg = 35 } = {}) {
  const yAxis = [0, 1, 0], xAxis = [1, 0, 0];
  const info = { mode, applied: 'none', pitch: 0, yaw: 0, roll: 0 };
  let R = IDENT.slice();
  const levelFrom = () => {
    if (geo.vertical) { const d = geo.vertical.d; return Math.atan2(d[0], d[1]); } // dikeyi döndürerek dik yap
    if (geo.roll != null) return -geo.roll;
    return null;
  };
  if (mode === 'off') return { R, info };
  if (mode === 'level') {
    const r = levelFrom(); if (r == null) return { R, info };
    R = rotZ(r); info.applied = 'level'; info.roll = r;
  } else if (mode === 'vertical' || mode === 'auto' || mode === 'full' || mode === 'guided') {
    if (!geo.vertical) {
      const r = levelFrom(); if (r == null) return { R, info };
      R = rotZ(r); info.applied = 'level'; info.roll = r;
    } else {
      const d = geo.vertical.d;
      // önce yuvarlanma (dikey kaybolma noktası ekranın ortasına), sonra eğim (onu sonsuza)
      const roll = Math.atan2(d[0], d[1]);
      const d1 = apply3(rotZ(roll), d); // x ≈ 0
      let pitch = Math.atan2(-d1[2], d1[1]); // Rx(pitch)·d1 → y ekseni
      const lim = maxDeg * DEG;
      if (Math.abs(pitch) > lim) pitch = Math.sign(pitch) * lim;
      R = mul3(rotX(pitch), rotZ(roll)); info.applied = 'vertical'; info.roll = roll; info.pitch = pitch;
      // yatay: tam modda (ya da otomatikte cepheye neredeyse dik bakılıyorsa) cephenin yatayları düz
      if ((mode === 'full' || mode === 'auto' || mode === 'guided') && geo.horizontals.length) {
        let best = null, bestYaw = Infinity;
        for (const H of geo.horizontals) {
          const q = apply3(R, H.d); // düzeltilmiş kamerada yatay doğrultu
          const qh = norm([q[0], 0, q[2]]); // dikeye dik düzlemde
          const yaw = Math.atan2(qh[2], qh[0]);
          const a = Math.abs(yaw) > Math.PI / 2 ? yaw - Math.sign(yaw) * Math.PI : yaw;
          if (Math.abs(a) < Math.abs(bestYaw)) { bestYaw = a; best = H; }
        }
        const yawLim = mode === 'auto' ? 10 * DEG : mode === 'guided' ? 45 * DEG : 30 * DEG;
        if (best && Math.abs(bestYaw) <= yawLim && (mode !== 'auto' || best.support > 0.12)) {
          R = mul3(rotY(bestYaw), R); info.yaw = bestYaw; info.applied = 'full';
        }
      }
      void yAxis; void xAxis;
    }
  }
  return { R, info };
}

// Kılavuz çizgilerinden geometri: dikeye yakın olanlar dikey, diğerleri yatay sayılır.
export function guidedGeometry(guides, w, h, F = DEFAULT_F) {
  const Lmax = Math.max(w, h), f = F * Lmax, cx = w / 2, cy = h / 2;
  const geo = { F, fEstimated: false, segments: guides.length, vertical: null, horizontals: [], roll: null, lines: { v: [], h: [] }, guided: true };
  const Ls = guides.filter(g => Math.hypot(g.x2 - g.x1, g.y2 - g.y1) > 4).map(g => ({ ...segLine({ ...g, len: Math.hypot(g.x2 - g.x1, g.y2 - g.y1) }, cx, cy, f), s: g }));
  const V = Ls.filter(L => Math.abs(L.d[1]) >= Math.SQRT1_2), Hs = Ls.filter(L => Math.abs(L.d[1]) < Math.SQRT1_2);
  if (V.length >= 2) {
    const M = [0, 0, 0, 0, 0, 0, 0, 0, 0]; for (const L of V) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[i * 3 + j] += L.l[i] * L.l[j];
    let d = V.length === 2 ? norm(cross(V[0].l, V[1].l)) : smallestEigvec(M); if (d[1] < 0) d = d.map(x => -x);
    geo.vertical = { d, support: 1, count: V.length };
  } else if (V.length === 1) {
    // tek dikey kılavuz: yalnız döndürerek dik yap
    const d = V[0].d[1] < 0 ? [-V[0].d[0], -V[0].d[1]] : [V[0].d[0], V[0].d[1]];
    geo.roll = -Math.atan2(d[0], d[1]); // levelFrom −roll alır → atan2(d0,d1)
  }
  if (Hs.length >= 2) {
    let d = norm(cross(Hs[0].l, Hs[1].l)); if (d[0] < 0) d = d.map(x => -x);
    geo.horizontals.push({ d, support: 1, count: Hs.length });
  } else if (Hs.length === 1) {
    if (geo.vertical) {
      // tek yatay kılavuz + dikeyler: kılavuzun ufuktaki kaybolma noktası
      let d = norm(cross(Hs[0].l, geo.vertical.d)); if (d[0] < 0) d = d.map(x => -x);
      geo.horizontals.push({ d, support: 1, count: 1 });
    } else if (geo.roll == null) {
      const L = Hs[0], a = Math.atan2(L.d[0] < 0 ? -L.d[1] : L.d[1], Math.abs(L.d[0]));
      geo.roll = a;
    }
  }
  return geo;
}

// ——— 4. Homografi ve çerçeve ———
// Kaynak piksel → çıktı piksel. R: dönüş, F: odak oranı. extra: { pitch, yaw, roll } derece cinsinden elle ince ayar,
// aspect: −100..100 (dikey uzatma), edges: 'crop' | 'fill', scale: 1 = otomatik çerçeve.
export function buildWarp(w, h, R, { F = DEFAULT_F, pitch = 0, yaw = 0, roll = 0, aspect = 0, edges = 'crop', scale = 1, outW = w, outH = h } = {}) {
  const Lmax = Math.max(w, h), f = F * Lmax, cx = w / 2, cy = h / 2;
  let Rt = R || IDENT.slice();
  if (pitch || yaw || roll) Rt = mul3(rotZ(roll * DEG), mul3(rotY(yaw * DEG), mul3(rotX(pitch * DEG), Rt)));
  const K = [f, 0, cx, 0, f, cy, 0, 0, 1], Ki = [1 / f, 0, -cx / f, 0, 1 / f, -cy / f, 0, 0, 1];
  const ay = Math.pow(2, (aspect || 0) / 100 * 0.5); // 100 → %41 uzun
  const Hc = mul3([f, 0, 0, 0, f * ay, 0, 0, 0, 1], mul3(Rt, Ki)); // kaynak → merkezli çıktı düzlemi
  // kaynak çevresi (kenar boyunca örnek) → çıktı düzleminde çokgen
  const poly = [], N = 24, behind = { v: false };
  const pushPt = (x, y) => { const q = apply3(Hc, [x, y, 1]); if (q[2] <= 1e-6) { behind.v = true; return; } poly.push([q[0] / q[2], q[1] / q[2]]); };
  for (let i = 0; i < N; i++) pushPt(w * i / N, 0);
  for (let i = 0; i < N; i++) pushPt(w, h * i / N);
  for (let i = 0; i < N; i++) pushPt(w - w * i / N, h);
  for (let i = 0; i < N; i++) pushPt(0, h - h * i / N);
  if (behind.v || poly.length < 8) return null;
  const r = outW / outH;
  let rect;
  if (edges === 'fill') {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const [x, y] of poly) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    const inner = largestRect(poly, r);
    // kutuyu orana uydur: dar kenarı tam kapla, fazlasını kırp; ama iç dikdörtgenden de küçük olmasın
    let bw = x1 - x0, bh = y1 - y0, ccx = (x0 + x1) / 2, ccy = (y0 + y1) / 2;
    if (bw / bh > r) bw = bh * r; else bh = bw / r;
    // doldurulacak alan çok büyümesin: iç dikdörtgen ile kutunun ortası
    const ia = inner ? inner.a : 0, ba = bh / 2;
    const a = ia ? ia + (ba - ia) * 0.6 : ba;
    rect = { cx: ccx, cy: ccy, a };
  } else {
    rect = largestRect(poly, r);
    if (!rect) return null;
  }
  rect.a /= scale || 1;
  // merkezli düzlem → çıktı pikseli
  const s = outH / (2 * rect.a);
  const A = [s, 0, outW / 2 - s * rect.cx, 0, s, outH / 2 - s * rect.cy, 0, 0, 1];
  const Hf = mul3(A, Hc), Hb = inv3(Hf);
  if (!Hb) return null;
  void K;
  return { Hf, Hb, outW, outH, rect, poly: poly.map(([x, y]) => [x * s + A[2], y * s + A[5]]), F, R: Rt };
}
// Dışbükey çokgen içine sığan, oranı r olan en büyük eksen hizalı dikdörtgen (yarı yükseklik a, merkez c)
export function largestRect(poly, r) {
  // kenar kısıtları: n·p ≤ b (içeri bakan)
  const n = poly.length; let area = 0; for (let i = 0; i < n; i++) { const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % n]; area += x0 * y1 - x1 * y0; }
  const sgn = area > 0 ? 1 : -1, cons = [];
  for (let i = 0; i < n; i++) {
    const [x0, y0] = poly[i], [x1, y1] = poly[(i + 1) % n]; let nx = (y1 - y0) * sgn, ny = -(x1 - x0) * sgn; const L = Math.hypot(nx, ny); if (L < 1e-12) continue; nx /= L; ny /= L;
    cons.push([nx, ny, nx * x0 + ny * y0, Math.abs(nx) * r + Math.abs(ny)]);
  }
  const aAt = (cx, cy) => { let a = Infinity; for (const [nx, ny, b, k] of cons) { const v = (b - nx * cx - ny * cy) / k; if (v < a) a = v; } return a; };
  let cx = 0, cy = 0; for (const [x, y] of poly) { cx += x; cy += y; } cx /= n; cy /= n;
  let best = aAt(cx, cy), step = Math.sqrt(Math.abs(area) / 2) * 0.25;
  for (let it = 0; it < 200 && step > 1e-6; it++) {
    let moved = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
      const a = aAt(cx + dx * step, cy + dy * step); if (a > best + 1e-12) { best = a; cx += dx * step; cy += dy * step; moved = true; break; }
    }
    if (!moved) step *= 0.5;
  }
  return best > 0 ? { cx, cy, a: best } : null;
}
export const mapPoint = (H, x, y) => { const q = apply3(H, [x, y, 1]); return [q[0] / q[2], q[1] / q[2]]; };

// ——— 5. Yeniden örnekleme (bikübik) ve boşluk doldurma ———
export function warpImage(img, warp) {
  const { width: w, height: h, data } = img, { outW: W, outH: H, Hb } = warp;
  const out = new Uint8ClampedArray(W * H * 4), hole = new Uint8Array(W * H);
  const cub = t => { const t2 = t * t, t3 = t2 * t; return [(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2]; };
  const [a, b, c, d, e, f, g, hh, i] = Hb;
  let holes = 0;
  for (let y = 0; y < H; y++) {
    const Y = y + 0.5;
    for (let x = 0; x < W; x++) {
      const X = x + 0.5, z = g * X + hh * Y + i;
      const sx = (a * X + b * Y + c) / z - 0.5, sy = (d * X + e * Y + f) / z - 0.5, o = (y * W + x) * 4;
      if (!(z > 0) || sx < -0.5 || sy < -0.5 || sx > w - 0.5 || sy > h - 0.5) { hole[y * W + x] = 1; holes++; continue; }
      const x0 = Math.floor(sx), y0 = Math.floor(sy), wx = cub(sx - x0), wy = cub(sy - y0);
      let r = 0, gg = 0, bb = 0, al = 0;
      for (let j = 0; j < 4; j++) {
        const yy = Math.min(h - 1, Math.max(0, y0 - 1 + j)), row = yy * w, wyj = wy[j];
        for (let k = 0; k < 4; k++) {
          const xx = Math.min(w - 1, Math.max(0, x0 - 1 + k)), p = (row + xx) * 4, ww = wx[k] * wyj;
          r += data[p] * ww; gg += data[p + 1] * ww; bb += data[p + 2] * ww; al += data[p + 3] * ww;
        }
      }
      out[o] = r; out[o + 1] = gg; out[o + 2] = bb; out[o + 3] = al;
    }
  }
  return { img: { width: W, height: H, data: out }, hole, holes };
}
// itme-çekme (push-pull) doldurma: boş pikselleri çevredeki renklerin yumuşak devamıyla doldurur
export function fillHoles(img, hole) {
  const { width: W, height: H, data } = img;
  const levels = [];
  let w = W, h = H, R = new Float32Array(W * H * 3), Wt = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) if (!hole[i]) { Wt[i] = 1; R[i * 3] = data[i * 4]; R[i * 3 + 1] = data[i * 4 + 1]; R[i * 3 + 2] = data[i * 4 + 2]; }
  levels.push({ w, h, R, Wt });
  while (w > 1 || h > 1) {
    const nw = Math.max(1, Math.ceil(w / 2)), nh = Math.max(1, Math.ceil(h / 2)), nR = new Float32Array(nw * nh * 3), nW = new Float32Array(nw * nh);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, j = (y >> 1) * nw + (x >> 1), wt = Wt[i]; if (!wt) continue;
      nW[j] += wt; nR[j * 3] += R[i * 3] * wt; nR[j * 3 + 1] += R[i * 3 + 1] * wt; nR[j * 3 + 2] += R[i * 3 + 2] * wt;
    }
    for (let j = 0; j < nw * nh; j++) if (nW[j]) { nR[j * 3] /= nW[j]; nR[j * 3 + 1] /= nW[j]; nR[j * 3 + 2] /= nW[j]; nW[j] = Math.min(1, nW[j]); }
    w = nw; h = nh; R = nR; Wt = nW; levels.push({ w, h, R, Wt });
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const L = levels[l], U = levels[l + 1];
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
      const i = y * L.w + x, wt = L.Wt[i]; if (wt >= 1) continue;
      // üst seviyeden iki doğrusal örnek
      const fx = Math.min(U.w - 1, Math.max(0, (x + 0.5) / 2 - 0.5)), fy = Math.min(U.h - 1, Math.max(0, (y + 0.5) / 2 - 0.5));
      const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(U.w - 1, x0 + 1), y1 = Math.min(U.h - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
      for (let c = 0; c < 3; c++) {
        const u = (U.R[(y0 * U.w + x0) * 3 + c] * (1 - tx) + U.R[(y0 * U.w + x1) * 3 + c] * tx) * (1 - ty) + (U.R[(y1 * U.w + x0) * 3 + c] * (1 - tx) + U.R[(y1 * U.w + x1) * 3 + c] * tx) * ty;
        L.R[i * 3 + c] = L.R[i * 3 + c] * wt + u * (1 - wt);
      }
      L.Wt[i] = 1;
    }
  }
  const F = levels[0].R;
  for (let i = 0; i < W * H; i++) if (hole[i]) { data[i * 4] = F[i * 3]; data[i * 4 + 1] = F[i * 3 + 1]; data[i * 4 + 2] = F[i * 3 + 2]; data[i * 4 + 3] = 255; }
  return img;
}

// ——— 6. Hepsi bir arada ———
// o.mode, o.guides (kaynak piksel), o.solved (önizlemede çözülmüş: { R, F }), o.pitch/yaw/roll (derece), o.aspect, o.edges
export function solvePerspective(img, o = {}) {
  const mode = o.mode || 'auto', w = img.width, h = img.height;
  let geo;
  if (mode === 'guided') geo = guidedGeometry(o.guides || [], w, h, o.F || DEFAULT_F);
  else if (mode === 'off') geo = { F: o.F || DEFAULT_F, vertical: null, horizontals: [], roll: null, lines: { v: [], h: [] }, segments: 0 };
  else geo = analyzeGeometry(img);
  const { R, info } = solveRotation(geo, mode);
  return { R, F: geo.F, info, geo };
}
export function perspectiveImage(img, o = {}) {
  const w = img.width, h = img.height;
  const sol = o.solved || solvePerspective(img, o);
  const warp = buildWarp(w, h, sol.R, { F: sol.F, pitch: o.pitch || 0, yaw: o.yaw || 0, roll: o.roll || 0, aspect: o.aspect || 0, edges: o.edges || 'crop', scale: o.scale || 1 });
  if (!warp) { const c = { width: w, height: h, data: new Uint8ClampedArray(img.data) }; c.stats = { failed: true, info: sol.info }; return c; }
  const { img: out, hole, holes } = warpImage(img, warp);
  if (holes) fillHoles(out, hole);
  out.stats = { info: sol.info, F: sol.F, holes, fEstimated: !!sol.geo?.fEstimated };
  return out;
}

// Geliştirme panelinin kaydırıcıları için (Dikey, Yatay, Döndür): fotoğraf boyutu değişmeden, kenarlar kırpılarak.
// vert ±100 → ±30° eğim, horiz ±100 → ±30° yatay dönüş, rotate derece.
export function sliderWarp(img, { vert = 0, horiz = 0, rotate = 0 } = {}) {
  const R = mul3(rotY(-horiz / 100 * 30 * DEG), mul3(rotX(-vert / 100 * 30 * DEG), rotZ(-rotate * DEG)));
  const warp = buildWarp(img.width, img.height, R, { edges: 'crop' });
  if (!warp) return img;
  const { img: out, hole, holes } = warpImage(img, warp);
  if (holes) fillHoles(out, hole);
  img.data.set(out.data);
  return img;
}
// Otomatik dikey için: çözülen dönüşü kaydırıcı değerlerine çevirir
export function autoSliders(img, mode = 'vertical') {
  const geo = analyzeGeometry(img, { F: DEFAULT_F });
  const { info } = solveRotation(geo, mode);
  return { geo, info, vert: Math.round(-info.pitch / DEG / 30 * 100), horiz: Math.round(-info.yaw / DEG / 30 * 100), rotate: Math.round(-info.roll / DEG * 10) / 10 };
}
