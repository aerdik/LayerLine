// Perspektif aracı çekirdeği: bir katmanı (fotoğraf, logo, yazı, şekil, grup) fotoğraftaki duvara,
// tabelaya, ekrana ya da vitrine perspektifle oturtur. Tarayıcısız çalışır, Node'da sınanır.
//
// Katman verisi (JSON'a uygun, eski çalışmalarda yoktur):
//   L.warp = { box: [x0, y0, w, h], quad: [[x, y] ×4], shade, texture, soft }
//   box  : katmanın düz (perspektifsiz) halinin başvuru dikdörtgeni, belge koordinatı
//   quad : bu dikdörtgenin köşelerinin fotoğrafta oturduğu yer (sol üst, sağ üst, sağ alt, sol alt)
//   shade: 0..1 fotoğrafın ışık ve gölgesi katmana geçsin, texture: 0..1 duvar dokusu (tuğla, sıva) görünsün,
//   soft : kenar yumuşaklığı (belge pikseli)
// Katman her zamanki x/y/w/h/rot değerleriyle düz çizilir, sonra kutu→dörtgen homografisiyle (düzlem) yatırılır.
// Böylece yazı, renk, boyut sonradan değişebilir; taşıyınca duvarın üstünde kayar. Grupta her parça aynı düzlemi taşır.
import { homography, invert3, mapPt } from './retouch.js';

const DEG = Math.PI / 180;
const fin = Number.isFinite;

// ——— 3×3 yardımcılar ———
export function mul3(A, B) {
  const o = new Array(9);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c];
  return o;
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ——— Dörtgen ———
export const rectQuad = ([x0, y0, w, h]) => [[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]];
export function quadArea(q) {
  let a = 0; for (let i = 0; i < 4; i++) { const p = q[i], n = q[(i + 1) % 4]; a += p[0] * n[1] - n[0] * p[1]; }
  return a / 2;
}
// Dışbükey ve düzgün sıralı mı (kenarlar kesişmiyor, köşe ezilmemiş)
export function isConvex(q) {
  if (!Array.isArray(q) || q.length !== 4) return false;
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4];
    const z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (!fin(z) || Math.abs(z) < 1e-6) return false;
    const s = Math.sign(z);
    if (sign && s !== sign) return false;
    sign = s;
  }
  return Math.abs(quadArea(q)) > 1;
}
export const quadCenter = q => [(q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4];
export const edgeMid = (q, e) => [(q[e][0] + q[(e + 1) % 4][0]) / 2, (q[e][1] + q[(e + 1) % 4][1]) / 2];
const cp = q => q.map(p => [p[0], p[1]]);
// Köşe taşı: dörtgen bozulursa (içbükey, ters) null döner, sürükleme yok sayılır
export function moveCorner(q, i, x, y) { const n = cp(q); n[i] = [x, y]; return isConvex(n) ? n : null; }
export function moveEdge(q, e, dx, dy) { const n = cp(q); for (const i of [e, (e + 1) % 4]) n[i] = [n[i][0] + dx, n[i][1] + dy]; return isConvex(n) ? n : null; }
export const moveQuad = (q, dx, dy) => q.map(p => [p[0] + dx, p[1] + dy]);
export function scaleQuad(q, k, c = quadCenter(q)) { return q.map(p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]); }
// Ortalama kenar uzunlukları (genişlik, yükseklik)
export function quadSize(q) {
  const d = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { w: (d(q[0], q[1]) + d(q[3], q[2])) / 2, h: (d(q[0], q[3]) + d(q[1], q[2])) / 2 };
}

// ——— Düzlem: kutu → dörtgen homografisi ———
export function validWarp(w) {
  if (!w || typeof w !== 'object' || !Array.isArray(w.box) || w.box.length !== 4 || !Array.isArray(w.quad) || w.quad.length !== 4) return false;
  if (!w.box.every(fin) || !(w.box[2] > 0.5) || !(w.box[3] > 0.5)) return false;
  if (!w.quad.every(p => Array.isArray(p) && p.length >= 2 && fin(p[0]) && fin(p[1]))) return false;
  return isConvex(w.quad);
}
export const hasWarp = L => !!(L && L.warp && validWarp(L.warp));

// Belge noktasını (düz kutu) fotoğraftaki yerine götüren 3×3 matris
export function planeMatrix(warp) {
  const [x0, y0, w, h] = warp.box;
  return mul3(homography(warp.quad), [1 / w, 0, -x0 / w, 0, 1 / h, -y0 / h, 0, 0, 1]);
}
export function planeInverse(warp) { return invert3(planeMatrix(warp)); }
// z > 0: nokta ufuk çizgisinin önünde (ekranda görünür taraf)
export function warpPoint(warp, x, y, M = planeMatrix(warp)) {
  const z = M[6] * x + M[7] * y + M[8];
  if (!(z > 1e-9)) return null;
  return { x: (M[0] * x + M[1] * y + M[2]) / z, y: (M[3] * x + M[4] * y + M[5]) / z };
}
export function unwarpPoint(warp, x, y, Mi = planeInverse(warp)) {
  if (!Mi) return null;
  const w = Mi[6] * x + Mi[7] * y + Mi[8];
  if (!(w > 1e-12)) return null;
  const [u, v] = mapPt(Mi, x, y);
  return fin(u) && fin(v) ? { x: u, y: v } : null;
}
// Perspektifli katmanı ekranda sürüklerken: parmağın gittiği yere düzlemde karşılık gelen yeni merkez
export function slideInPlane(warp, x0, y0, dx, dy) {
  const p = warpPoint(warp, x0, y0);
  const q = p && unwarpPoint(warp, p.x + dx, p.y + dy);
  return q || { x: x0 + dx, y: y0 + dy };
}

// Katmanın düz köşeleri (döndürme dahil, perspektifsiz)
export function flatCorners(L) {
  const a = (L.rot || 0) * DEG, c = Math.cos(a), s = Math.sin(a), w = L.w / 2, h = L.h / 2;
  return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => [L.x + x * c - y * s, L.y + x * s + y * c]);
}
export function flatBox(layers) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const L of layers) for (const [x, y] of flatCorners(L)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return fin(x0) ? [x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)] : null;
}
export const WARP_DEFAULTS = { shade: 0, texture: 0, soft: 0 };
export function makeWarp(box, quad = rectQuad(box), opts = {}) {
  const r = v => Math.round(v * 100) / 100;
  return { ...WARP_DEFAULTS, ...pickOpts(opts), box: box.map(r), quad: quad.map(p => [r(p[0]), r(p[1])]) };
}
function pickOpts(o) {
  const out = {};
  for (const k of ['shade', 'texture', 'soft']) if (fin(o[k])) out[k] = Math.max(0, k === 'soft' ? Math.min(60, o[k]) : Math.min(1, o[k]));
  return out;
}
// Tuval büyütme, parça kaydetme gibi işlerde düzlemi katmanla birlikte taşı/ölçekle (fn: (x,y) → [x,y], kayma ya da eşit ölçek)
export function transformWarp(warp, fn) {
  if (!validWarp(warp)) return warp;
  const [x0, y0, w, h] = warp.box;
  const [a, b] = fn(x0, y0), [c, d] = fn(x0 + w, y0 + h);
  return { ...warp, box: [Math.min(a, c), Math.min(b, d), Math.abs(c - a), Math.abs(d - b)], quad: warp.quad.map(p => fn(p[0], p[1])) };
}
// Kayıttan gelen bozuk veriyi temizle (açılışta çökme olmasın)
export function sanitizeWarp(w) { return validWarp(w) ? { ...WARP_DEFAULTS, ...pickOpts(w), box: w.box.slice(), quad: w.quad.map(p => [p[0], p[1]]) } : null; }

// ——— Yapıştırma (snap) ———
// lines: { x1, y1, x2, y2, seg } — seg: true ise bulunan çizgi parçası (yalnızca boyunca, biraz uzatılmış), değilse sonsuz doğru
export function projectOnLine(p, ln) {
  const dx = ln.x2 - ln.x1, dy = ln.y2 - ln.y1, L2 = dx * dx + dy * dy; if (L2 < 1e-9) return null;
  let t = ((p[0] - ln.x1) * dx + (p[1] - ln.y1) * dy) / L2;
  if (ln.seg) { if (t < -0.3 || t > 1.3) return null; }
  const x = ln.x1 + t * dx, y = ln.y1 + t * dy;
  return { x, y, t, d: Math.hypot(p[0] - x, p[1] - y) };
}
export function intersectLines(a, b) {
  const l1 = cross([a.x1, a.y1, 1], [a.x2, a.y2, 1]), l2 = cross([b.x1, b.y1, 1], [b.x2, b.y2, 1]);
  const X = cross(l1, l2);
  if (Math.abs(X[2]) < 1e-9) return null;
  // neredeyse paralel çizgiler: kesişim güvenilmez
  const a1 = Math.atan2(a.y2 - a.y1, a.x2 - a.x1), b1 = Math.atan2(b.y2 - b.y1, b.x2 - b.x1);
  let da = Math.abs(a1 - b1) % Math.PI; da = Math.min(da, Math.PI - da);
  if (da < 4 * DEG) return null;
  return [X[0] / X[2], X[1] / X[2]];
}
// Önce noktalar (köşe, kesişim), sonra iki çizginin kesiştiği yer, sonra tek çizgi
export function snapPoint(p, { points = [], lines = [] } = {}, tol = 10) {
  let best = null, bd = tol;
  // q[2]: noktanın gücü (1: iki kenarın bittiği gerçek köşe, küçükse zayıf); güçlü köşe biraz uzakta olsa da yeğlenir
  let be = Infinity;
  for (const q of points) {
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (!(d < tol)) continue;
    const e = d / (q[2] || 1);
    if (e < be) { be = e; best = { x: q[0], y: q[1], kind: 'point', d }; }
  }
  if (best) return best;
  const near = [];
  for (const ln of lines) { const pr = projectOnLine(p, ln); if (pr && pr.d < tol) near.push({ ln, ...pr }); }
  near.sort((a, b) => a.d - b.d);
  const m = Math.min(near.length, 6);
  let cross2 = null, cd = tol;
  for (let i = 0; i < m; i++) for (let j = i + 1; j < m; j++) {
    const X = intersectLines(near[i].ln, near[j].ln); if (!X) continue;
    const d = Math.hypot(X[0] - p[0], X[1] - p[1]); if (d < cd) { cd = d; cross2 = { x: X[0], y: X[1], kind: 'cross', d, lines: [near[i].ln, near[j].ln] }; }
  }
  if (cross2) return cross2;
  if (near.length) return { x: near[0].x, y: near[0].y, kind: 'line', d: near[0].d, lines: [near[0].ln] };
  return { x: p[0], y: p[1], kind: null, d: 0 };
}
// Homojen kaybolma noktası [x, y, w] (w=0: sonsuzdaki yön) ile p noktasından geçen sonsuz doğru
export function lineThrough(vp, p, far = 1e4) {
  let dx, dy;
  if (Math.abs(vp[2]) < 1e-9) { dx = vp[0]; dy = vp[1]; } else { dx = vp[0] / vp[2] - p[0]; dy = vp[1] / vp[2] - p[1]; }
  const n = Math.hypot(dx, dy); if (n < 1e-9) return null;
  dx /= n; dy /= n;
  return { x1: p[0] - dx * far, y1: p[1] - dy * far, x2: p[0] + dx * far, y2: p[1] + dy * far, seg: false };
}
// Sürüklenen köşenin komşularından kaybolma noktalarına giden doğrular (kenar o yöne yakınsa)
export function vpGuides(q, i, vps, maxDeg = 20) {
  const out = [];
  for (const j of [(i + 3) % 4, (i + 1) % 4]) {
    const e = [q[i][0] - q[j][0], q[i][1] - q[j][1]], en = Math.hypot(e[0], e[1]); if (en < 1e-6) continue;
    for (const vp of vps) {
      if (!vp) continue;
      const ln = lineThrough(vp, q[j]); if (!ln) continue;
      const dx = ln.x2 - ln.x1, dy = ln.y2 - ln.y1, c = Math.abs(dx * e[0] + dy * e[1]) / (Math.hypot(dx, dy) * en);
      if (c > Math.cos(maxDeg * DEG)) out.push({ ...ln, vp: true });
    }
  }
  return out;
}
// Bulunan çizgi parçalarından yapıştırma hedefleri: uçlar ve yakın uzun çizgilerin kesişimleri
export function lineTargets(segs, { maxSegs = 160, near = 40 } = {}) {
  const list = segs.slice().sort((a, b) => (b.len || 0) - (a.len || 0)).slice(0, maxSegs);
  const lines = list.map(s => ({ x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2, seg: true }));
  const points = [];
  for (const s of list) { points.push([s.x1, s.y1, 0.45]); points.push([s.x2, s.y2, 0.45]); } // uçlar: zayıf
  const top = lines; // kısa çizgiler de (pencere, kapı kenarı) köşe verir
  const endD = (X, s) => Math.min(Math.hypot(X[0] - s.x1, X[1] - s.y1), Math.hypot(X[0] - s.x2, X[1] - s.y2));
  for (let i = 0; i < top.length; i++) for (let j = i + 1; j < top.length; j++) {
    const X = intersectLines(top[i], top[j]); if (!X) continue;
    const da = segDist(X, top[i]), db = segDist(X, top[j]);
    if (!(da < near && db < near)) continue;
    // iki kenar da burada bitiyorsa gerçek köşe (L), biri bitiyorsa T birleşimi, ikisi de geçiyorsa çapraz
    const r = Math.max(4, near * 0.12), ea = endD(X, top[i]) < r, eb = endD(X, top[j]) < r;
    points.push([X[0], X[1], ea && eb ? 1 : ea || eb ? 0.62 : 0.8]);
  }
  return { lines, points };
}
function segDist(p, s) {
  const dx = s.x2 - s.x1, dy = s.y2 - s.y1, L2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p[0] - s.x1) * dx + (p[1] - s.y1) * dy) / L2));
  return Math.hypot(p[0] - (s.x1 + t * dx), p[1] - (s.y1 + t * dy));
}

// ——— Kaybolma noktaları ve perspektif ızgarası ———
// perspective.js analyzeGeometry sonucunu fotoğraf pikseline çevirir: { v: dik, h: [yatay1, yatay2] } homojen [x, y, w]
export function vpsFromGeometry(geo, W, H) {
  if (!geo) return { v: null, h: [] };
  const f = (geo.F || 0.75) * Math.max(W, H), cx = W / 2, cy = H / 2;
  const hom = d => {
    if (!d) return null;
    const v = [cx * d[2] + f * d[0], cy * d[2] + f * d[1], d[2]];
    if (Math.abs(d[2]) > 1e-6) return [v[0] / v[2], v[1] / v[2], 1];
    const n = Math.hypot(v[0], v[1]) || 1; return [v[0] / n, v[1] / n, 0];
  };
  return { v: geo.vertical ? hom(geo.vertical.d) : null, h: (geo.horizontals || []).map(x => hom(x.d)).filter(Boolean) };
}
const vpXY = vp => (vp && Math.abs(vp[2]) > 1e-9 ? [vp[0] / vp[2], vp[1] / vp[2]] : null);
// mode: '1' tek noktalı (karşıdan bakış), '2' iki noktalı (köşeden bakış)
// vps: { c: merkez noktası (1 nokta), h: [sol, sağ] (2 nokta), v: dik } — yoksa makul varsayılanlar
export function perspectiveGrid(mode, vps = {}, W, H, { n = 10 } = {}) {
  const D = Math.max(W, H), lines = [], points = [];
  const add = (ln, fam) => { if (ln) lines.push({ ...ln, fam }); return ln; };
  const V = vps.v || [0, 1, 0];
  if (mode === '1') {
    const c = vps.c || [W / 2, H * 0.45, 1];
    const [vx, vy] = vpXY(c) || [W / 2, H * 0.45];
    const yb = Math.max(H * 1.15, vy + H * 0.3);
    const rad = [];
    for (let k = -2 * n; k <= 3 * n; k++) rad.push(add(lineThrough([vx, vy, 1], [W / 2 + (k - n / 2) * (W / n), yb]), 'a'));
    const depth = [];
    for (let j = 0; j <= n; j++) {
      const z = 1 + j * 0.45;
      for (const y of [vy + (yb - vy) / z, vy - (vy + H * 0.15) / z]) depth.push(add({ x1: -D, y1: y, x2: W + D, y2: y, seg: false }, 'b'));
    }
    const vert = [];
    for (let k = 0; k <= n; k++) vert.push(add(lineThrough(V, [(k * W) / n, vy]), 'c'));
    for (const a of rad) for (const b of depth) pushIn(points, a && b && intersectLines(a, b), W, H);
    for (const a of vert) for (const b of depth) pushIn(points, a && b && intersectLines(a, b), W, H);
  } else {
    const h = vps.h && vps.h.length >= 2 ? vps.h : [[-0.7 * W, H * 0.42, 1], [1.7 * W, H * 0.42, 1]];
    const p1 = vpXY(h[0]), p2 = vpXY(h[1]);
    const xc = p1 && p2 ? Math.min(W * 0.85, Math.max(W * 0.15, (Math.max(p1[0], 0) + Math.min(p2[0], W)) / 2)) : W / 2;
    const yh = p1 && p2 ? (p1[1] + p2[1]) / 2 : H * 0.42;
    const famA = [], famB = [];
    for (let j = -n; j <= 2 * n; j++) {
      const y = -0.5 * H + (j + n) * (2 * H) / (3 * n);
      famA.push(add(lineThrough(h[0], [xc, y]), 'a'));
      famB.push(add(lineThrough(h[1], [xc, y]), 'b'));
    }
    const vert = [];
    for (let k = -1; k <= n + 1; k++) vert.push(add(lineThrough(V, [(k * W) / n, yh]), 'c'));
    for (const v of vert) {
      if (!v) continue;
      for (const a of famA) pushIn(points, a && intersectLines(a, v), W, H);
      for (const b of famB) pushIn(points, b && intersectLines(b, v), W, H);
    }
  }
  return { lines: lines.filter(Boolean), points };
}
function pushIn(points, X, W, H) { if (X && X[0] > -0.1 * W && X[0] < 1.1 * W && X[1] > -0.1 * H && X[1] < 1.1 * H) points.push(X); }

// ——— "Otomatik oturt": dokunulan yüzey için çizgilerden dörtgen önerisi ———
// Bölütleri kaybolma noktası ailelerine ayırır (bölüt yönü ile ortasından VP'ye giden yön arasındaki açı)
export function classifySegments(segs, vps, tolDeg = 2.5) {
  const fams = vps.map(() => []);
  for (const s of segs) {
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1, n = Math.hypot(dx, dy); if (n < 1e-6) continue;
    const mx = (s.x1 + s.x2) / 2, my = (s.y1 + s.y2) / 2;
    let best = -1, ba = tolDeg * DEG;
    vps.forEach((vp, k) => {
      if (!vp) return;
      let ux, uy; if (Math.abs(vp[2]) < 1e-9) { ux = vp[0]; uy = vp[1]; } else { ux = vp[0] / vp[2] - mx; uy = vp[1] / vp[2] - my; }
      const un = Math.hypot(ux, uy); if (un < 1e-6) return;
      const a = Math.acos(Math.min(1, Math.abs((ux * dx + uy * dy) / (un * n))));
      if (a < ba) { ba = a; best = k; }
    });
    if (best >= 0) fams[best].push(s);
  }
  return fams;
}
const homLine = ln => cross([ln.x1, ln.y1, 1], [ln.x2, ln.y2, 1]);
const meet = (a, b) => { const X = cross(homLine(a), homLine(b)); return Math.abs(X[2]) < 1e-12 ? null : [X[0] / X[2], X[1] / X[2]]; };
// tap: [x, y]; segs: fotoğraf pikselinde bölütler; vps: vpsFromGeometry sonucu
export function proposeSurface(tap, segs, vps, W, H, { minFrac = 0.04 } = {}) {
  const D = Math.max(W, H);
  const V = (vps && vps.v) || [0, 1, 0];
  const hs = vps && vps.h && vps.h.length ? vps.h : [[1, 0, 0]];
  const fams = classifySegments(segs, [V, ...hs]);
  // dokunulan yere en çok destek veren yatay aile (duvarın yönü)
  let hk = 0, hb = -1;
  hs.forEach((_, k) => {
    let sc = 0;
    for (const s of fams[k + 1]) sc += s.len * Math.exp(-Math.hypot((s.x1 + s.x2) / 2 - tap[0], (s.y1 + s.y2) / 2 - tap[1]) / (0.2 * D));
    if (sc > hb) { hb = sc; hk = k; }
  });
  const HV = hs[hk];
  const vLine = lineThrough(V, tap), hLine = lineThrough(HV, tap);
  if (!vLine || !hLine) return null;
  // yönler: dik aşağı, yatay sağa
  let dv = [vLine.x2 - vLine.x1, vLine.y2 - vLine.y1]; if (dv[1] < 0) dv = [-dv[0], -dv[1]];
  let dh = [hLine.x2 - hLine.x1, hLine.y2 - hLine.y1]; if (dh[0] < 0) dh = [-dh[0], -dh[1]];
  const nrm = v => { const n = Math.hypot(v[0], v[1]) || 1; return [v[0] / n, v[1] / n]; };
  dv = nrm(dv); dh = nrm(dh);
  const minD = minFrac * D;
  // bir aileden, kılavuz doğru (cross) üzerinde dokunulan noktanın iki yanındaki en iyi sınır çizgisi
  const bound = (fam, vp, crossLine, along, across) => {
    let neg = null, pos = null;
    for (const s of fam) {
      const sa = [(s.x1 - tap[0]) * across[0] + (s.y1 - tap[1]) * across[1], (s.x2 - tap[0]) * across[0] + (s.y2 - tap[1]) * across[1]];
      if (Math.max(...sa) < -0.55 * D || Math.min(...sa) > 0.55 * D) continue; // dokunulan yerin hizasında değil
      const ln = lineThrough(vp, [(s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2]); if (!ln) continue;
      const X = meet(ln, crossLine); if (!X) continue;
      const t = (X[0] - tap[0]) * along[0] + (X[1] - tap[1]) * along[1];
      if (Math.abs(t) < minD) continue;
      const sc = s.len / (1 + Math.abs(t) / (0.3 * D));
      if (t < 0) { if (!neg || sc > neg.sc) neg = { ln, sc, t }; } else if (!pos || sc > pos.sc) pos = { ln, sc, t };
    }
    return [neg, pos];
  };
  let [top, bot] = bound(fams[hk + 1], HV, vLine, dv, dh);
  let [left, right] = bound(fams[0], V, hLine, dh, dv);
  const at = (dir, t) => [tap[0] + dir[0] * t, tap[1] + dir[1] * t];
  // duvarın yatay çizgileri (tuğla, pencere, saçak) nerede bitiyorsa duvar da orada biter:
  // köşe çizgisi bulunamadığında ya da daha uzaktaysa yan sınırı oraya çek
  const ext = [];
  for (const s of fams[hk + 1]) {
    const ac = ((s.x1 + s.x2) / 2 - tap[0]) * dv[0] + ((s.y1 + s.y2) / 2 - tap[1]) * dv[1];
    if (Math.abs(ac) > 0.3 * D) continue;
    for (const [x, y] of [[s.x1, s.y1], [s.x2, s.y2]]) ext.push((x - tap[0]) * dh[0] + (y - tap[1]) * dh[1]);
  }
  if (ext.length >= 16) {
    ext.sort((a, b) => a - b);
    const lo = ext[Math.floor(ext.length * 0.03)], hi = ext[Math.ceil(ext.length * 0.97) - 1];
    if (lo < -minD && (!left || left.t < lo - 0.02 * D)) left = { ln: lineThrough(V, at(dh, lo)), t: lo };
    if (hi > minD && (!right || right.t > hi + 0.02 * D)) right = { ln: lineThrough(V, at(dh, hi)), t: hi };
  }
  if (!top) top = { ln: lineThrough(HV, at(dv, -0.15 * D)) };
  if (!bot) bot = { ln: lineThrough(HV, at(dv, 0.15 * D)) };
  if (!left) left = { ln: lineThrough(V, at(dh, -0.2 * D)) };
  if (!right) right = { ln: lineThrough(V, at(dh, 0.2 * D)) };
  const q = [meet(top.ln, left.ln), meet(top.ln, right.ln), meet(bot.ln, right.ln), meet(bot.ln, left.ln)];
  if (q.some(p => !p || Math.abs(p[0] - W / 2) > 2 * D || Math.abs(p[1] - H / 2) > 2 * D)) return null;
  return isConvex(q) ? q : null;
}
// Yüzey dörtgeninin içine, içeriğin en-boy oranını koruyarak yerleşen dörtgen (uv: dokunulan yer, 0..1)
export function fitInQuad(surf, aspect, { fill = 0.85, at = null, maxArea = Infinity } = {}) {
  const Hs = homography(surf), { w: qw, h: qh } = quadSize(surf);
  const r = qw / Math.max(1e-6, qh), k = aspect / r;
  let uw, vh;
  if (k >= 1) { uw = fill; vh = fill / k; } else { vh = fill; uw = fill * k; }
  const area = Math.abs(quadArea(surf)) * uw * vh;
  if (area > maxArea) { const s = Math.sqrt(maxArea / area); uw *= s; vh *= s; }
  let cu = 0.5, cv = 0.5;
  if (at) { cu = Math.min(1 - uw / 2, Math.max(uw / 2, at[0])); cv = Math.min(1 - vh / 2, Math.max(vh / 2, at[1])); }
  return [[cu - uw / 2, cv - vh / 2], [cu + uw / 2, cv - vh / 2], [cu + uw / 2, cv + vh / 2], [cu - uw / 2, cv + vh / 2]].map(([u, v]) => mapPt(Hs, u, v));
}
// Dörtgen içindeki noktanın uv'si (0..1)
export function quadUV(q, x, y) { const Hi = invert3(homography(q)); return Hi ? mapPt(Hi, x, y) : [0.5, 0.5]; }

// Kaynak alanını ufuk çizgisinin önünde kalacak kadar kutuya doğru daralt (taşan kısım çizilmez)
export function frontRect(M, rect, box) {
  const z = (x, y) => M[6] * x + M[7] * y + M[8];
  const [bx, by, bw, bh] = box, bc = [[bx, by], [bx + bw, by], [bx + bw, by + bh], [bx, by + bh]];
  const zmin = Math.min(...bc.map(([x, y]) => z(x, y)));
  if (!(zmin > 0)) return null;
  const lim = zmin * 0.12;
  let r = rect.slice();
  for (let it = 0; it < 30; it++) {
    if ([[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]].every(([x, y]) => z(x, y) > lim)) return r;
    r = [r[0] + (bx - r[0]) * 0.15, r[1] + (by - r[1]) * 0.15, r[2] + (bx + bw - r[2]) * 0.15, r[3] + (by + bh - r[3]) * 0.15];
  }
  return null;
}
// Düzlemin kaynak alanındaki en büyük büyütmesi (kenar uzunlukları oranı)
export function planeMag(M, rect) {
  const P = [[rect[0], rect[1]], [rect[2], rect[1]], [rect[2], rect[3]], [rect[0], rect[3]]];
  const D = P.map(([x, y]) => { const z = M[6] * x + M[7] * y + M[8]; return [(M[0] * x + M[1] * y + M[2]) / z, (M[3] * x + M[4] * y + M[5]) / z]; });
  let m = 0;
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, a = Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]), b = Math.hypot(D[j][0] - D[i][0], D[j][1] - D[i][1]);
    if (a > 1e-9 && fin(b)) m = Math.max(m, b / a);
  }
  return m || 1;
}

// ——— Ağ (mesh): düzenlerken hızlı çizim, her üçgen afin dönüşümle ———
// rect: [x0, y0, x1, y1] düz kaynak alanı (belge birimi); verts[(n+1)²]: { s: [x, y] kaynak, d: [x, y] | null hedef }
export function meshPoints(M, rect, n) {
  const [x0, y0, x1, y1] = rect, verts = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * j) / n;
    const z = M[6] * x + M[7] * y + M[8];
    verts.push({ s: [x, y], d: z > 1e-9 ? [(M[0] * x + M[1] * y + M[2]) / z, (M[3] * x + M[4] * y + M[5]) / z] : null });
  }
  return verts;
}
// Üç nokta çiftinden afin dönüşüm (canvas setTransform sırası: a, b, c, d, e, f)
export function affine3(s0, s1, s2, d0, d1, d2) {
  const ax = s1[0] - s0[0], ay = s1[1] - s0[1], bx = s2[0] - s0[0], by = s2[1] - s0[1];
  const det = ax * by - ay * bx; if (Math.abs(det) < 1e-12) return null;
  const px = d1[0] - d0[0], py = d1[1] - d0[1], qx = d2[0] - d0[0], qy = d2[1] - d0[1];
  const a = (px * by - qx * ay) / det, c = (qx * ax - px * bx) / det;
  const b = (py * by - qy * ay) / det, d = (qy * ax - py * bx) / det;
  return [a, b, c, d, d0[0] - a * s0[0] - c * s0[1], d0[1] - b * s0[0] - d * s0[1]];
}
export const applyAffine = (A, x, y) => [A[0] * x + A[2] * y + A[4], A[1] * x + A[3] * y + A[5]];
// Hücre üçgenleri: [[v0, v1, v2], ...] köşe indeksleri
export function meshTris(n) {
  const t = [], id = (i, j) => j * (n + 1) + i;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { t.push([id(i, j), id(i + 1, j), id(i + 1, j + 1)]); t.push([id(i, j), id(i + 1, j + 1), id(i, j + 1)]); }
  return t;
}
// Afin yaklaşımın gerçek homografiden en büyük sapması (hedef birimi); üçgen ağırlık merkezi ve kenar ortaları
export function meshError(M, rect, n) {
  const V = meshPoints(M, rect, n); let e = 0;
  for (const [a, b, c] of meshTris(n)) {
    const A = V[a], B = V[b], C = V[c]; if (!A.d || !B.d || !C.d) continue;
    const T = affine3(A.s, B.s, C.s, A.d, B.d, C.d); if (!T) continue;
    for (const [u, v, w] of [[1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]]) {
      const x = A.s[0] * u + B.s[0] * v + C.s[0] * w, y = A.s[1] * u + B.s[1] * v + C.s[1] * w;
      const z = M[6] * x + M[7] * y + M[8]; if (!(z > 1e-9)) continue;
      const [ax, ay] = applyAffine(T, x, y);
      e = Math.max(e, Math.hypot(ax - (M[0] * x + M[1] * y + M[2]) / z, ay - (M[3] * x + M[4] * y + M[5]) / z));
    }
  }
  return e;
}
// Hata tolPx'in (çıktı pikseli) altına inene kadar sık ağ; scale: belge → çıktı pikseli
export function pickSubdiv(M, rect, scale = 1, tolPx = 0.35, max = 40) {
  for (const n of [2, 4, 6, 8, 12, 16, 24, 32, max]) if (n >= max || meshError(M, rect, n) * scale <= tolPx) return Math.min(n, max);
  return max;
}

// ——— Piksel piksel (dışa aktarma kalitesi): her çıktı pikselinden geriye, alt örneklemeli, çift doğrusal ———
// src: {width, height, data} kaynak (ön çarpımsız RGBA); map: { x0, y0, s } belge → kaynak pikseli
// out: { width, height, gx0, gy0, k } çıktı ızgarası: (i, j) pikselinin merkezi belge ((gx0 + i + .5)/k, (gy0 + j + .5)/k)
// Mi: belge(perspektifli) → belge(düz) ters düzlem matrisi. Dönen: ön çarpımsız RGBA (putImageData için)
export function warpExact(src, map, Mi, out, { samples = 4 } = {}) {
  const { width: sw, height: sh, data: s } = src, { width: W, height: H, gx0, gy0, k } = out;
  const o = new Uint8ClampedArray(W * H * 4), acc = new Float64Array(W * 4);
  const SS = samples >= 4 ? [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]] : samples === 2 ? [[0.3, 0.3], [0.7, 0.7]] : [[0.5, 0.5]];
  const ns = SS.length, S = map.s, mx0 = map.x0, my0 = map.y0;
  const [m0, m1, m2, m3, m4, m5, m6, m7, m8] = Mi;
  // çıktıda bir piksel sağa gidince pay ve paydanın artışı (doğrusal)
  const dU = m0 / k, dV = m3 / k, dW = m6 / k;
  for (let j = 0; j < H; j++) {
    acc.fill(0);
    for (let si = 0; si < ns; si++) {
      const Y = (gy0 + j + SS[si][1]) / k, X0 = (gx0 + SS[si][0]) / k;
      let nu = m0 * X0 + m1 * Y + m2, nv = m3 * X0 + m4 * Y + m5, w = m6 * X0 + m7 * Y + m8;
      for (let i = 0, p = 0; i < W; i++, p += 4, nu += dU, nv += dV, w += dW) {
        if (!(w > 1e-12)) continue;
        const sx = (nu / w - mx0) * S - 0.5, sy = (nv / w - my0) * S - 0.5;
        if (sx <= -1 || sy <= -1 || sx >= sw || sy >= sh) continue;
        const x0 = Math.floor(sx), y0 = Math.floor(sy), tx = sx - x0, ty = sy - y0;
        for (let q = 0; q < 4; q++) {
          const xx = x0 + (q & 1), yy = y0 + (q >> 1);
          if (xx < 0 || yy < 0 || xx >= sw || yy >= sh) continue;
          const wt = ((q & 1) ? tx : 1 - tx) * ((q >> 1) ? ty : 1 - ty); if (wt <= 0) continue;
          const id = (yy * sw + xx) * 4, al = s[id + 3] * wt; if (!al) continue;
          // ön çarpımlı birikim: saydam kenardaki siyah sızmasın
          acc[p] += s[id] * al; acc[p + 1] += s[id + 1] * al; acc[p + 2] += s[id + 2] * al; acc[p + 3] += al;
        }
      }
    }
    const base = j * W * 4;
    for (let p = 0; p < W * 4; p += 4) {
      const a = acc[p + 3]; if (!(a > 0)) continue;
      o[base + p] = acc[p] / a; o[base + p + 1] = acc[p + 1] / a; o[base + p + 2] = acc[p + 2] / a; o[base + p + 3] = a / ns;
    }
  }
  return o;
}

// ——— Kenar yumuşaklığı: ön çarpımlı kutu bulanıklığı (3 geçiş ≈ Gauss) ———
export function softenRGBA(img, r) {
  const { width: w, height: h, data } = img; r = Math.round(r);
  if (r < 1) return img;
  const n = w * h, P = [new Float32Array(n), new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  for (let i = 0, p = 0; i < n; i++, p += 4) { const a = data[p + 3] / 255; P[0][i] = data[p] * a; P[1][i] = data[p + 1] * a; P[2][i] = data[p + 2] * a; P[3][i] = data[p + 3]; }
  const rr = Math.max(1, Math.round(r / 1.7));
  for (const ch of P) for (let k = 0; k < 3; k++) boxBlur(ch, w, h, rr);
  const out = new Uint8ClampedArray(n * 4);
  for (let i = 0, p = 0; i < n; i++, p += 4) { const a = P[3][i], k = a > 0.01 ? 255 / a : 0; out[p] = P[0][i] * k; out[p + 1] = P[1][i] * k; out[p + 2] = P[2][i] * k; out[p + 3] = a; }
  return { width: w, height: h, data: out };
}
export function boxBlur(a, w, h, r) {
  const tmp = new Float32Array(Math.max(w, h));
  for (let y = 0; y < h; y++) { // yatay
    const o = y * w; let s = 0;
    for (let x = -r; x <= r; x++) s += a[o + Math.min(w - 1, Math.max(0, x))];
    for (let x = 0; x < w; x++) { tmp[x] = s / (2 * r + 1); s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; }
    for (let x = 0; x < w; x++) a[o + x] = tmp[x];
  }
  for (let x = 0; x < w; x++) { // dikey
    let s = 0;
    for (let y = -r; y <= r; y++) s += a[Math.min(h - 1, Math.max(0, y)) * w + x];
    for (let y = 0; y < h; y++) { tmp[y] = s / (2 * r + 1); s += a[Math.min(h - 1, y + r + 1) * w + x] - a[Math.max(0, y - r) * w + x]; }
    for (let y = 0; y < h; y++) a[y * w + x] = tmp[y];
  }
  return a;
}

// ——— Sahne ışığı: fotoğrafın aydınlığı ve dokusu katmana geçer (placeLogo gölgesinin genel hali) ———
// fg: katmanın çizilmiş hali (ön çarpımsız RGBA, yerinde değişir), bg: altındaki fotoğraf, aynı boyut
export function shadeTransfer(fg, bg, w, h, { shade = 0, texture = 0 } = {}) {
  if (!(shade > 0) && !(texture > 0)) return fg;
  const n = w * h, Y = new Float32Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) Y[i] = (0.299 * bg[p] + 0.587 * bg[p + 1] + 0.114 * bg[p + 2]) / 255;
  const Yb = Float32Array.from(Y), r = Math.max(2, Math.round(Math.min(w, h) * 0.025));
  for (let k = 0; k < 2; k++) boxBlur(Yb, w, h, r);
  let ref = 0, rn = 0;
  for (let i = 0, p = 3; i < n; i++, p += 4) if (fg[p] > 127) { ref += Yb[i]; rn++; }
  ref = rn ? ref / rn : 0.5;
  ref = Math.max(0.04, ref);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    if (!fg[p + 3]) continue;
    let f = 1;
    if (shade > 0) f *= Math.pow(Math.max(0.02, Yb[i]) / ref, shade);
    if (texture > 0) f *= Math.pow(Math.max(0.02, Y[i]) / Math.max(0.02, Yb[i]), texture * 1.4);
    f = Math.max(0.12, Math.min(1.7, f));
    fg[p] = fg[p] * f; fg[p + 1] = fg[p + 1] * f; fg[p + 2] = fg[p + 2] * f;
  }
  return fg;
}

// Önayarlar (Görünüm çipleri): duvara boyanmış, tabela, ekran, vitrin camı
export const WARP_LOOKS = [
  { id: 'flat', label: 'Düz', blend: 'normal', opacity: 1, shade: 0, texture: 0, soft: 0 },
  { id: 'paint', label: 'Duvara boya', blend: 'multiply', opacity: 0.92, shade: 0.55, texture: 0.6, soft: 0.8 },
  { id: 'sign', label: 'Tabela', blend: 'normal', opacity: 1, shade: 0.45, texture: 0, soft: 0.3 },
  { id: 'screen', label: 'Ekran', blend: 'normal', opacity: 1, shade: 0, texture: 0, soft: 0 },
  { id: 'glass', label: 'Vitrin camı', blend: 'normal', opacity: 0.82, shade: 0.25, texture: 0, soft: 0.4 },
];
