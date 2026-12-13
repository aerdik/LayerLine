// Materyal şekilleri: her biri en-boy oranına göre yeniden üretilen vektör yollar.
// Üreteç (W, H) kutusunda çizer, yol katmanı vb = [W, H] ile saklanır; boyut değişince yeniden
// üretildiği için yuvarlak köşe, patlama dişi, kurdele kuyruğu hiç ezilmez, her boyutta net kalır.
// Ekran yönünde saat yönü dolu, ters yön deliktir (nonzero kural).

const f = v => +(+v).toFixed(2);
const K = 0.5523;
const TAU = Math.PI * 2;

// ——— küçük yol yazıcı ———
class P {
  constructor() { this.s = []; }
  M(x, y) { this.s.push(`M${f(x)} ${f(y)}`); return this; }
  L(x, y) { this.s.push(`L${f(x)} ${f(y)}`); return this; }
  C(a, b, c, d, x, y) { this.s.push(`C${f(a)} ${f(b)} ${f(c)} ${f(d)} ${f(x)} ${f(y)}`); return this; }
  Q(a, b, x, y) { this.s.push(`Q${f(a)} ${f(b)} ${f(x)} ${f(y)}`); return this; }
  Z() { this.s.push('Z'); return this; }
  poly(pts, hole = false) { const p = hole ? [...pts].reverse() : pts; p.forEach(([x, y], i) => (i ? this.L(x, y) : this.M(x, y))); return this.Z(); }
  toString() { return this.s.join(' '); }
}
// Bir noktalar dizisinden (saat yönü) Catmull-Rom ile yumuşak kapalı eğri
function smoothClosed(p, pts, tension = 1) {
  const n = pts.length;
  p.M(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const t = tension / 6;
    p.C(p1[0] + (p2[0] - p0[0]) * t, p1[1] + (p2[1] - p0[1]) * t, p2[0] - (p3[0] - p1[0]) * t, p2[1] - (p3[1] - p1[1]) * t, p2[0], p2[1]);
  }
  return p.Z();
}
// Açık yumuşak eğri (çizgi şekilleri ve balon gövdesi için); move=false ise mevcut noktadan devam eder
function smoothOpen(p, pts, move = true) {
  const n = pts.length;
  if (move) p.M(pts[0][0], pts[0][1]); else p.L(pts[0][0], pts[0][1]);
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    p.C(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  return p;
}
function ellipse(p, cx, cy, rx, ry, hole = false) {
  const kx = rx * K, ky = ry * K;
  if (!hole) return p.M(cx, cy - ry).C(cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy).C(cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry).C(cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy).C(cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry).Z();
  return p.M(cx, cy - ry).C(cx - kx, cy - ry, cx - rx, cy - ky, cx - rx, cy).C(cx - rx, cy + ky, cx - kx, cy + ry, cx, cy + ry).C(cx + kx, cy + ry, cx + rx, cy + ky, cx + rx, cy).C(cx + rx, cy - ky, cx + kx, cy - ry, cx, cy - ry).Z();
}
function rrect(p, x, y, w, h, r, hole = false) {
  r = Math.max(0, Math.min(r, w / 2, h / 2)); const k = r * (1 - K);
  if (r < 0.01) return p.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], hole);
  if (!hole) return p.M(x + r, y).L(x + w - r, y).C(x + w - k, y, x + w, y + k, x + w, y + r).L(x + w, y + h - r).C(x + w, y + h - k, x + w - k, y + h, x + w - r, y + h).L(x + r, y + h).C(x + k, y + h, x, y + h - k, x, y + h - r).L(x, y + r).C(x, y + k, x + k, y, x + r, y).Z();
  return p.M(x + r, y).C(x + k, y, x, y + k, x, y + r).L(x, y + h - r).C(x, y + h - k, x + k, y + h, x + r, y + h).L(x + w - r, y + h).C(x + w - k, y + h, x + w, y + h - k, x + w, y + h - r).L(x + w, y + r).C(x + w, y + k, x + w - k, y, x + w - r, y).Z();
}
// Elips üzerinde açıyla nokta (0 = sağ, saat yönü)
const onE = (cx, cy, rx, ry, a) => [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
// Deterministik sözde rastgele (aynı şekil her seferinde aynı çıksın)
function rnd(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
// 100'lük kutudaki noktaları W×H'ye
const fit = (pts, W, H) => pts.map(([x, y]) => [x * W / 100, y * H / 100]);
function starPts(cx, cy, rx, ry, n, inner, rot = -Math.PI / 2, jitter = 0, seed = 7) {
  const r = rnd(seed), out = [];
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n, k = i % 2 ? inner : 1;
    const j = jitter ? 1 + (r() - 0.5) * jitter : 1;
    out.push(onE(cx, cy, rx * k * j, ry * k * j, a));
  }
  return out;
}
// Kısa yol: kalın bir eğri boyunca şerit (içi dolu), uçta ok başı istenebilir
function ribbonAlong(p, pts, t, { head = 0, headW = 0 } = {}) {
  // pts: merkez çizgisi; t: kalınlık; head: son noktada ok başı boyu
  const n = pts.length, L = [], R = [];
  const norm = i => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)]; const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1; return [-dy / d, dx / d, dx / d, dy / d]; };
  let last = n - 1;
  if (head) { // ok başına yer aç
    let acc = 0; for (let i = n - 1; i > 0; i--) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc >= head) { last = i - 1; break; } }
  }
  for (let i = 0; i <= last; i++) { const [nx, ny] = norm(i); L.push([pts[i][0] + nx * t / 2, pts[i][1] + ny * t / 2]); R.push([pts[i][0] - nx * t / 2, pts[i][1] - ny * t / 2]); }
  const out = [...L];
  if (head) {
    const [nx, ny] = norm(last), tip = pts[n - 1], b = pts[last];
    out.push([b[0] + nx * headW / 2, b[1] + ny * headW / 2], tip, [b[0] - nx * headW / 2, b[1] - ny * headW / 2]);
  }
  out.push(...R.reverse());
  return p.poly(out);
}
const arcPts = (cx, cy, rx, ry, a0, a1, n = 24) => Array.from({ length: n + 1 }, (_, i) => onE(cx, cy, rx, ry, a0 + (a1 - a0) * (i / n)));

// Yatay bantlarda yazı payı yüksekliğe göre (bant uzadıkça pay büyümesin)
const hin = (W, H, l, r, t = 0.12, b = 0.88) => [Math.min(0.45, (l * H) / W), t, Math.max(0.55, 1 - (r * H) / W), b];

// ——— Üreteçler ———
// Her biri { d, inner?: [x0,y0,x1,y1] (yazı için güvenli alan, oran), line?: true (yalnız çizgi) }
export const GENS = {
  // —— kutular ——
  pill: (W, H) => ({ d: rrect(new P(), 0, 0, W, H, H / 2) + '', inner: hin(W, H, 0.42, 0.42) }),
  kutu: (W, H, p = {}) => ({ d: rrect(new P(), 0, 0, W, H, Math.min(W, H) * (p.r ?? 0.16)) + '', inner: hin(W, H, 0.26, 0.26, 0.1, 0.9) }),
  keskin: (W, H) => ({ d: new P().poly([[0, 0], [W, 0], [W, H], [0, H]]) + '', inner: hin(W, H, 0.2, 0.2, 0.1, 0.9) }),
  pahli: (W, H) => { const c = Math.min(W, H) * 0.26; return { d: new P().poly([[c, 0], [W - c, 0], [W, c], [W, H - c], [W - c, H], [c, H], [0, H - c], [0, c]]) + '', inner: hin(W, H, 0.34, 0.34, 0.1, 0.9) }; },
  egik: (W, H) => { const s = H * 0.32; return { d: new P().poly([[s, 0], [W, 0], [W - s, H], [0, H]]) + '', inner: hin(W, H, 0.46, 0.46, 0.1, 0.9) }; },
  daire: (W, H) => ({ d: ellipse(new P(), W / 2, H / 2, W / 2, H / 2) + '', inner: [0.17, 0.2, 0.83, 0.8] }),
  'ok-bant': (W, H) => ({ d: new P().poly([[0, 0], [W - H * 0.5, 0], [W, H / 2], [W - H * 0.5, H], [0, H]]) + '', inner: hin(W, H, 0.22, 0.6, 0.1, 0.9) }),
  'iki-uclu': (W, H) => ({ d: new P().poly([[H * 0.4, 0], [W - H * 0.4, 0], [W, H / 2], [W - H * 0.4, H], [H * 0.4, H], [0, H / 2]]) + '', inner: hin(W, H, 0.5, 0.5, 0.1, 0.9) }),
  'bayrak-kuyruk': (W, H) => ({ d: new P().poly([[0, 0], [W, 0], [W - H * 0.38, H / 2], [W, H], [0, H]]) + '', inner: hin(W, H, 0.22, 0.56, 0.1, 0.9) }),
  kemer: (W, H) => { const r = W / 2, p = new P(); p.M(0, H).L(0, Math.min(r, H)); const a = arcPts(W / 2, Math.min(r, H), W / 2, Math.min(r, H), Math.PI, TAU, 24); a.forEach(q => p.L(q[0], q[1])); p.L(W, H).Z(); return { d: p + '', inner: [0.14, 0.3, 0.86, 0.92] }; },
  bilet: (W, H) => {
    const r = Math.min(H * 0.16, W * 0.08), p = new P(), c = H / 2;
    p.M(0, 0).L(W, 0).L(W, c - r);
    arcPts(W, c, r, r, -Math.PI / 2, -Math.PI * 1.5, 10).slice(1).forEach(q => p.L(q[0], q[1]));
    p.L(W, H).L(0, H).L(0, c + r);
    arcPts(0, c, r, r, Math.PI / 2, -Math.PI / 2, 10).slice(1).forEach(q => p.L(q[0], q[1]));
    return { d: p.Z() + '', inner: hin(W, H, 0.34, 0.34, 0.1, 0.9) };
  },
  'fiyat-etiketi': (W, H) => {
    const n = H * 0.42, p = new P().poly([[n, 0], [W, 0], [W, H], [n, H], [0, H / 2]]);
    ellipse(p, n * 0.82, H / 2, H * 0.085, H * 0.085, true);
    return { d: p + '', inner: hin(W, H, 0.5, 0.18) };
  },
  'fiyat-etiketi-yuvarlak': (W, H) => {
    const n = H * 0.36, r = H * 0.16, p = new P();
    p.M(n, 0).L(W - r, 0).Q(W, 0, W, r).L(W, H - r).Q(W, H, W - r, H).L(n, H).L(0, H / 2).Z();
    ellipse(p, n * 0.9, H / 2, H * 0.08, H * 0.08, true);
    return { d: p + '', inner: hin(W, H, 0.48, 0.2) };
  },
  // —— patlamalar, mühürler ——
  patlama: (W, H, p = {}) => ({ d: new P().poly(starPts(W / 2, H / 2, W / 2, H / 2, p.n ?? 16, p.i ?? 0.82)) + '', inner: [0.2, 0.24, 0.8, 0.76] }),
  'patlama-sivri': (W, H) => ({ d: new P().poly(starPts(W / 2, H / 2, W / 2, H / 2, 12, 0.66)) + '', inner: [0.25, 0.28, 0.75, 0.72] }),
  'patlama-bagir': (W, H) => ({ d: new P().poly(starPts(W / 2, H / 2, W / 2, H / 2, 11, 0.7, -Math.PI / 2, 0.28, 11)) + '', inner: [0.24, 0.28, 0.76, 0.72] }),
  muhur: (W, H, q = {}) => {
    const n = q.n ?? 22, p = new P(), cx = W / 2, cy = H / 2;
    const v = a => onE(cx, cy, W / 2 * 0.9, H / 2 * 0.9, a);
    const pk = a => onE(cx, cy, W / 2 * 1.1, H / 2 * 1.1, a);
    const step = TAU / n, a0 = -Math.PI / 2;
    p.M(...v(a0));
    for (let i = 0; i < n; i++) { const a = a0 + i * step; p.Q(...pk(a + step / 2), ...v(a + step)); }
    return { d: p.Z() + '', inner: [0.2, 0.24, 0.8, 0.76] };
  },
  cark: (W, H) => ({ d: new P().poly(starPts(W / 2, H / 2, W / 2, H / 2, 30, 0.9)) + '', inner: [0.18, 0.22, 0.82, 0.78] }),
  damga: (W, H) => { const p = new P(); ellipse(p, W / 2, H / 2, W / 2, H / 2); ellipse(p, W / 2, H / 2, W * 0.44, H * 0.44, true); ellipse(p, W / 2, H / 2, W * 0.39, H * 0.39); return { d: p + '', inner: [0.22, 0.26, 0.78, 0.74] }; },
  halka: (W, H) => { const p = new P(); ellipse(p, W / 2, H / 2, W / 2, H / 2); ellipse(p, W / 2, H / 2, W * 0.4, H * 0.4, true); return { d: p + '', inner: [0.22, 0.26, 0.78, 0.74] }; },
  // —— kurdeleler ——
  'kurdele-bant': (W, H) => { const t = H * 0.22; return { d: new P().poly([[W * 0.1, 0], [W * 0.9, 0], [W * 0.9, H - t], [W * 0.1, H - t]]) + '', inner: [Math.min(0.4, 0.1 + 0.3 * H / W), 0.06, Math.max(0.6, 0.9 - 0.3 * H / W), 0.72] }; },
  'kurdele-kuyruk': (W, H) => {
    const t = H * 0.22, p = new P();
    p.poly([[0, t], [W * 0.17, t], [W * 0.17, H], [0, H], [W * 0.06, (t + H) / 2]]);
    p.poly([[W * 0.83, t], [W, t], [W * 0.94, (t + H) / 2], [W, H], [W * 0.83, H]]);
    return { d: p + '' };
  },
  'kurdele-kivrim': (W, H) => { const t = H * 0.22, p = new P(); p.poly([[W * 0.1, H - t], [W * 0.17, H], [W * 0.17, H - t]]); p.poly([[W * 0.83, H - t], [W * 0.9, H - t], [W * 0.83, H]]); return { d: p + '' }; },
  'kose-bant': (W, H) => { const t = Math.min(W, H) * 0.3; return { d: new P().poly([[W - t * 1.6, 0], [W - t * 0.55, 0], [W, t * 0.55], [W, t * 1.6]]) + '' }; },
  'dalgali-bant': (W, H) => {
    const a = H * 0.08, n = Math.max(2, Math.round(W / H * 1.2)), p = new P(), top = [], bot = [];
    for (let i = 0; i <= n * 8; i++) { const x = (i / (n * 8)) * W, s = Math.sin((i / 8) * TAU / 2) * a; top.push([x, a + s]); bot.push([x, H - a + s]); }
    p.M(...top[0]); top.slice(1).forEach(q => p.L(...q)); bot.reverse().forEach(q => p.L(...q));
    return { d: p.Z() + '', inner: hin(W, H, 0.24, 0.24, 0.16, 0.84) };
  },
  'zikzak-bant': (W, H) => {
    const z = H * 0.18, n = 4, p = new P(), pts = [[z, 0], [W - z, 0]];
    for (let i = 1; i <= n * 2; i++) pts.push([i % 2 ? W : W - z, (i / (n * 2)) * H]);
    pts.push([z, H]);
    for (let i = n * 2 - 1; i >= 1; i--) pts.push([i % 2 ? 0 : z, (i / (n * 2)) * H]);
    return { d: p.poly(pts) + '', inner: hin(W, H, 0.36, 0.36, 0.1, 0.9) };
  },
  yirtik: (W, H) => {
    const r = rnd(29), p = new P(), pts = [], n = Math.max(10, Math.round(W / H * 9)), j = H * 0.07;
    for (let i = 0; i <= n; i++) pts.push([(i / n) * W, (i % 2 ? j : 0) + r() * j]);
    for (let i = n; i >= 0; i--) pts.push([(i / n) * W, H - (i % 2 ? j : 0) - r() * j]);
    return { d: p.poly(pts) + '', inner: hin(W, H, 0.24, 0.24, 0.16, 0.84) };
  },
  // —— konuşma balonları ——
  balon: (W, H) => {
    const th = H * 0.22, B = H - th, r = Math.min(W, B) * 0.22, k = r * (1 - K), p = new P();
    const tx0 = W * 0.18, tx1 = W * 0.34, tip = [W * 0.12, H];
    p.M(r, 0).L(W - r, 0).C(W - k, 0, W, k, W, r).L(W, B - r).C(W, B - k, W - k, B, W - r, B).L(tx1, B).L(...tip).L(tx0, B).L(r, B).C(k, B, 0, B - k, 0, B - r).L(0, r).C(0, k, k, 0, r, 0).Z();
    return { d: p + '', inner: [0.08, 0.08, 0.92, 0.72] };
  },
  'balon-sag': (W, H) => {
    const th = H * 0.22, B = H - th, r = Math.min(W, B) * 0.22, k = r * (1 - K), p = new P();
    const tx0 = W * 0.66, tx1 = W * 0.82, tip = [W * 0.88, H];
    p.M(r, 0).L(W - r, 0).C(W - k, 0, W, k, W, r).L(W, B - r).C(W, B - k, W - k, B, W - r, B).L(tx1, B).L(...tip).L(tx0, B).L(r, B).C(k, B, 0, B - k, 0, B - r).L(0, r).C(0, k, k, 0, r, 0).Z();
    return { d: p + '', inner: [0.08, 0.08, 0.92, 0.72] };
  },
  'balon-oval': (W, H) => {
    const B = H * 0.82, cx = W / 2, cy = B / 2, p = new P();
    const a0 = Math.PI * 0.62, a1 = Math.PI * 0.62 + TAU - 0.42;
    smoothOpen(p, arcPts(cx, cy, W / 2, B / 2, a0 + 0.42, a1 + 0.42 - 0.0, 40));
    p.L(W * 0.16, H).Z();
    return { d: p + '', inner: [0.16, 0.16, 0.84, 0.66] };
  },
  'balon-dusunce': (W, H) => {
    const B = H * 0.78, p = new P(), pts = [], n = 11;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i / n) * TAU, am = a + Math.PI / n;
      pts.push(onE(W / 2, B / 2, W / 2 * 0.86, B / 2 * 0.84, a));
      pts.push(onE(W / 2, B / 2, W / 2, B / 2, am));
    }
    // tepe noktalarından geçen kabarık bulut
    p.M(...pts[0]);
    for (let i = 0; i < pts.length; i += 2) p.Q(...pts[i + 1], ...pts[(i + 2) % pts.length]);
    p.Z();
    ellipse(p, W * 0.2, H * 0.86, H * 0.06, H * 0.06);
    ellipse(p, W * 0.1, H * 0.96, H * 0.035, H * 0.035);
    return { d: p + '', inner: [0.18, 0.18, 0.82, 0.62] };
  },
  'balon-bagir': (W, H) => {
    const B = H * 0.86, pts = starPts(W / 2, B / 2, W / 2, B / 2, 13, 0.78, -Math.PI / 2, 0.22, 5);
    const i = 18; pts.splice(i, 1, [W * 0.08, H]);
    return { d: new P().poly(pts) + '', inner: [0.22, 0.24, 0.78, 0.68] };
  },
  // —— diğer kalıplar ——
  kalkan: (W, H) => ({ d: new P().M(0, 0).L(W, 0).L(W, H * 0.5).C(W, H * 0.78, W * 0.68, H * 0.9, W / 2, H).C(W * 0.32, H * 0.9, 0, H * 0.78, 0, H * 0.5).Z() + '', inner: [0.14, 0.1, 0.86, 0.62] }),
  altigen: (W, H) => ({ d: new P().poly([[W * 0.25, 0], [W * 0.75, 0], [W, H / 2], [W * 0.75, H], [W * 0.25, H], [0, H / 2]]) + '', inner: [0.2, 0.14, 0.8, 0.86] }),
  sekizgen: (W, H) => { const a = 0.2929; return { d: new P().poly([[W * a, 0], [W * (1 - a), 0], [W, H * a], [W, H * (1 - a)], [W * (1 - a), H], [W * a, H], [0, H * (1 - a)], [0, H * a]]) + '', inner: [0.14, 0.16, 0.86, 0.84] }; },
  elmas: (W, H) => ({ d: new P().poly([[W / 2, 0], [W, H / 2], [W / 2, H], [0, H / 2]]) + '', inner: [0.26, 0.3, 0.74, 0.7] }),
  kalp: (W, H) => ({ d: new P().M(W / 2, H * 0.28).C(W * 0.5, H * 0.1, W * 0.32, 0, W * 0.22, 0).C(W * 0.08, 0, 0, H * 0.12, 0, H * 0.3).C(0, H * 0.58, W * 0.36, H * 0.78, W / 2, H).C(W * 0.64, H * 0.78, W, H * 0.58, W, H * 0.3).C(W, H * 0.12, W * 0.92, 0, W * 0.78, 0).C(W * 0.68, 0, W * 0.5, H * 0.1, W / 2, H * 0.28).Z() + '', inner: [0.2, 0.18, 0.8, 0.6] }),
  bulut: (W, H) => {
    const p = new P(), b = H * 0.86;
    p.M(W * 0.14, b).C(W * 0.02, b, 0, H * 0.62, W * 0.12, H * 0.54).C(W * 0.08, H * 0.3, W * 0.3, H * 0.22, W * 0.38, H * 0.32)
      .C(W * 0.42, H * 0.06, W * 0.7, H * 0.02, W * 0.74, H * 0.3).C(W * 0.92, H * 0.24, W, H * 0.46, W * 0.92, H * 0.58).C(W * 1.02, H * 0.66, W, b, W * 0.86, b).Z();
    return { d: p + '', inner: [0.18, 0.4, 0.82, 0.8] };
  },
  pin: (W, H) => {
    const r = Math.min(W / 2, H * 0.4), cx = W / 2, cy = r, p = new P();
    const a = Math.asin(Math.min(0.95, r / (H - cy))), pts = arcPts(cx, cy, r, r, Math.PI / 2 + a, Math.PI / 2 - a + TAU, 32);
    p.M(cx, H); pts.forEach(q => p.L(...q)); p.Z();
    ellipse(p, cx, cy, r * 0.42, r * 0.42, true);
    return { d: p + '', inner: [0.3, 0.14, 0.7, 0.66] };
  },
  'pin-dolu': (W, H) => {
    const r = Math.min(W / 2, H * 0.4), cx = W / 2, cy = r, p = new P();
    const a = Math.asin(Math.min(0.95, r / (H - cy))), pts = arcPts(cx, cy, r, r, Math.PI / 2 + a, Math.PI / 2 - a + TAU, 32);
    p.M(cx, H); pts.forEach(q => p.L(...q)); p.Z();
    return { d: p + '', inner: [0.16, 0.1, 0.84, 0.72] };
  },
  blob: (W, H, q = {}) => {
    const R = [[1, 0.86, 0.96, 0.8, 0.98, 0.9, 0.84, 0.95], [0.9, 1, 0.78, 0.94, 0.86, 1, 0.82, 0.9], [1, 0.8, 0.92, 1, 0.76, 0.9, 0.98, 0.84], [0.86, 0.98, 0.9, 0.82, 1, 0.84, 0.96, 0.88]][(q.v ?? 0) % 4];
    const pts = R.map((r, i) => onE(W / 2, H / 2, W / 2 * r, H / 2 * r, -Math.PI / 2 + (i / R.length) * TAU));
    return { d: smoothClosed(new P(), pts) + '', inner: [0.2, 0.22, 0.8, 0.78] };
  },
  // —— çerçeveler ——
  cerceve: (W, H, q = {}) => { const t = Math.min(W, H) * (q.t ?? 0.05), p = new P(); rrect(p, 0, 0, W, H, t * 1.2); rrect(p, t, t, W - 2 * t, H - 2 * t, t * 0.4, true); return { d: p + '', inner: [0.1, 0.1, 0.9, 0.9] }; },
  'cift-cerceve': (W, H) => { const t = Math.min(W, H) * 0.025, p = new P(); rrect(p, 0, 0, W, H, 0); rrect(p, t, t, W - 2 * t, H - 2 * t, 0, true); rrect(p, t * 2.6, t * 2.6, W - t * 5.2, H - t * 5.2, 0); rrect(p, t * 3.3, t * 3.3, W - t * 6.6, H - t * 6.6, 0, true); return { d: p + '', inner: [0.12, 0.12, 0.88, 0.88] }; },
  'kose-parantez': (W, H) => {
    const t = Math.min(W, H) * 0.045, l = Math.min(W, H) * 0.24, p = new P();
    p.poly([[0, 0], [l, 0], [l, t], [t, t], [t, l], [0, l]]);
    p.poly([[W - l, 0], [W, 0], [W, l], [W - t, l], [W - t, t], [W - l, t]]);
    p.poly([[W - t, H - l], [W, H - l], [W, H], [W - l, H], [W - l, H - t], [W - t, H - t]]);
    p.poly([[0, H - l], [t, H - l], [t, H - t], [l, H - t], [l, H], [0, H]]);
    return { d: p + '', inner: [0.1, 0.1, 0.9, 0.9] };
  },
  'daire-cerceve': (W, H) => { const p = new P(); ellipse(p, W / 2, H / 2, W / 2, H / 2); ellipse(p, W / 2, H / 2, W / 2 - Math.min(W, H) * 0.04, H / 2 - Math.min(W, H) * 0.04, true); return { d: p + '', inner: [0.17, 0.2, 0.83, 0.8] }; },
  // —— oklar (dolu) ——
  ok: (W, H) => { const hw = Math.min(W * 0.42, H * 1.1), t = H * 0.38; return { d: new P().poly([[0, H / 2 - t / 2], [W - hw, H / 2 - t / 2], [W - hw, 0], [W, H / 2], [W - hw, H], [W - hw, H / 2 + t / 2], [0, H / 2 + t / 2]]) + '' }; },
  'ok-kavisli': (W, H) => {
    const pts = Array.from({ length: 33 }, (_, i) => { const t = i / 32; return [W * (0.05 + 0.82 * t), H * (0.9 - 1.25 * t + 0.75 * t * t)]; });
    const th = Math.min(W, H) * 0.14;
    return { d: ribbonAlong(new P(), pts, th, { head: th * 1.9, headW: th * 2.6 }) + '' };
  },
  'ok-donen': (W, H) => {
    const pts = arcPts(W / 2, H / 2, W * 0.38, H * 0.38, -Math.PI * 0.35, Math.PI * 1.25, 40), th = Math.min(W, H) * 0.12;
    return { d: ribbonAlong(new P(), pts, th, { head: th * 1.7, headW: th * 2.5 }) + '' };
  },
  chevron: (W, H) => { const t = Math.min(W, H) * 0.34; return { d: new P().poly([[0, 0], [t, 0], [W, H / 2], [t, H], [0, H], [W - t, H / 2]]) + '' }; },
  'cift-chevron': (W, H) => {
    const w = W * 0.56, t = Math.min(w, H) * 0.34, p = new P();
    for (const o of [0, W - w]) p.poly([[o, 0], [o + t, 0], [o + w, H / 2], [o + t, H], [o, H], [o + w - t, H / 2]]);
    return { d: p + '' };
  },
  kaydir: (W, H) => {
    const w = W * 0.4, t = Math.min(w, H) * 0.3, p = new P();
    for (const o of [0, W * 0.3, W * 0.6]) p.poly([[o, 0], [o + t, 0], [o + w, H / 2], [o + t, H], [o, H], [o + w - t, H / 2]]);
    return { d: p + '' };
  },
  'ok-yukari': (W, H) => { const hh = Math.min(H * 0.45, W * 1.1), t = W * 0.38; return { d: new P().poly([[W / 2, 0], [W, hh], [W / 2 + t / 2, hh], [W / 2 + t / 2, H], [W / 2 - t / 2, H], [W / 2 - t / 2, hh], [0, hh]]) + '' }; },
  'ok-asagi': (W, H) => { const hh = Math.min(H * 0.45, W * 1.1), t = W * 0.38; return { d: new P().poly([[W / 2 - t / 2, 0], [W / 2 + t / 2, 0], [W / 2 + t / 2, H - hh], [W, H - hh], [W / 2, H], [0, H - hh], [W / 2 - t / 2, H - hh]]) + '' }; },
  'alt-cizgi': (W, H) => ({ d: new P().M(0, H * 0.78).C(W * 0.3, H * 0.18, W * 0.72, H * 0.02, W, H * 0.12).C(W * 0.74, H * 0.3, W * 0.36, H * 0.55, W * 0.04, H).Z() + '' }),
  // —— çizgi şekilleri (yalnız kontur) ——
  'el-daire': (W, H) => {
    const pts = [], n = 40;
    for (let i = 0; i <= n; i++) { const t = i / n, a = -Math.PI * 0.62 + t * TAU * 1.08, k = 0.94 + 0.06 * Math.sin(t * 7) - 0.05 * t; pts.push(onE(W / 2, H / 2, W / 2 * k, H / 2 * k, a)); }
    return { d: smoothOpen(new P(), pts) + '', line: true, inner: [0.17, 0.2, 0.83, 0.8] };
  },
  'el-oku': (W, H) => {
    const p = new P(), body = Array.from({ length: 17 }, (_, i) => { const t = i / 16; return [W * (0.04 + 0.9 * t), H * (0.86 - 0.95 * t + 0.42 * t * t)]; });
    smoothOpen(p, body);
    const [tx, ty] = body[body.length - 1], [bx, by] = body[body.length - 3], a = Math.atan2(ty - by, tx - bx), hl = Math.min(W, H) * 0.32;
    p.M(tx + Math.cos(a + Math.PI * 0.82) * hl, ty + Math.sin(a + Math.PI * 0.82) * hl).L(tx, ty).L(tx + Math.cos(a - Math.PI * 0.82) * hl, ty + Math.sin(a - Math.PI * 0.82) * hl);
    return { d: p + '', line: true };
  },
  'kivrik-ok': (W, H) => {
    const p = new P(), pts = [];
    for (let i = 0; i <= 40; i++) { const t = i / 40; const x = W * (0.04 + 0.86 * t) + Math.sin(t * TAU) * W * -0.12; const y = H * (0.7 - 0.45 * t) - Math.sin(t * TAU) * H * 0.38 + Math.cos(t * TAU) * H * 0.04; pts.push([x, y]); }
    smoothOpen(p, pts);
    const [tx, ty] = pts[40], [bx, by] = pts[37], a = Math.atan2(ty - by, tx - bx), hl = Math.min(W, H) * 0.24;
    p.M(tx + Math.cos(a + Math.PI * 0.8) * hl, ty + Math.sin(a + Math.PI * 0.8) * hl).L(tx, ty).L(tx + Math.cos(a - Math.PI * 0.8) * hl, ty + Math.sin(a - Math.PI * 0.8) * hl);
    return { d: p + '', line: true };
  },
  'cagri-dirsek': (W, H) => { const r = Math.min(W, H) * 0.06, p = new P(); ellipse(p, r, H - r, r, r); p.M(r, H - r).L(W * 0.38, 0).L(W, 0); return { d: p + '', line: true, dot: true }; },
  'cagri-duz': (W, H) => { const r = Math.min(W * 0.06, H * 0.4), p = new P(); ellipse(p, r, H / 2, r, r); p.M(r * 2, H / 2).L(W, H / 2); return { d: p + '', line: true, dot: true }; },
  'olcu-oku': (W, H) => {
    const a = Math.min(W * 0.06, H * 0.45), p = new P(), c = H / 2;
    p.M(0, 0).L(0, H).M(W, 0).L(W, H).M(0, c).L(W, c);
    p.M(a, c - a * 0.6).L(0, c).L(a, c + a * 0.6).M(W - a, c - a * 0.6).L(W, c).L(W - a, c + a * 0.6);
    return { d: p + '', line: true };
  },
  kivrim: (W, H) => { const pts = Array.from({ length: 49 }, (_, i) => [W * (i / 48), H / 2 + Math.sin((i / 48) * TAU * 3) * H * 0.38]); return { d: smoothOpen(new P(), pts) + '', line: true }; },
  'cizgi-yol': (W, H) => { const pts = Array.from({ length: 25 }, (_, i) => { const t = i / 24; return [W * t, H * (0.85 - 0.7 * t) + Math.sin(t * TAU) * H * 0.2]; }); return { d: smoothOpen(new P(), pts) + '', line: true }; },
  // —— süsler (dolu) ——
  isilti: (W, H) => {
    const cx = W / 2, cy = H / 2, p = new P();
    p.M(cx, 0).Q(cx + W * 0.06, cy - H * 0.06, W, cy).Q(cx + W * 0.06, cy + H * 0.06, cx, H).Q(cx - W * 0.06, cy + H * 0.06, 0, cy).Q(cx - W * 0.06, cy - H * 0.06, cx, 0).Z();
    return { d: p + '' };
  },
  isiltilar: (W, H) => {
    const p = new P(), one = (cx, cy, s) => p.M(cx, cy - s).Q(cx + s * 0.12, cy - s * 0.12, cx + s, cy).Q(cx + s * 0.12, cy + s * 0.12, cx, cy + s).Q(cx - s * 0.12, cy + s * 0.12, cx - s, cy).Q(cx - s * 0.12, cy - s * 0.12, cx, cy - s).Z();
    const m = Math.min(W, H);
    one(W * 0.38, H * 0.56, m * 0.38); one(W * 0.8, H * 0.22, m * 0.2); one(W * 0.84, H * 0.8, m * 0.13);
    return { d: p + '' };
  },
  konfeti: (W, H, q = {}) => {
    const r = rnd(q.seed ?? 3), p = new P(), m = Math.min(W, H);
    for (let i = 0; i < 26; i++) {
      const x = r() * W, y = r() * H, s = m * (0.05 + r() * 0.05), a = r() * Math.PI;
      if (i % 3 === 0) ellipse(p, x, y, s * 0.55, s * 0.55);
      else { const c = Math.cos(a), si = Math.sin(a), w = s * 1.3, h = s * 0.5; p.poly([[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => [x + u * c - v * si, y + u * si + v * c])); }
    }
    return { d: p + '' };
  },
  yildizlar: (W, H) => {
    const p = new P(), m = Math.min(W, H);
    for (const [x, y, s] of [[0.2, 0.62, 0.3], [0.52, 0.36, 0.4], [0.84, 0.64, 0.28]]) p.poly(starPts(W * x, H * y, m * s / 2, m * s / 2, 5, 0.45));
    return { d: p + '' };
  },
  isinlar: (W, H, q = {}) => {
    const n = q.n ?? 18, p = new P(), cx = W / 2, cy = H / 2;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, w = Math.PI / n * 0.55; p.poly([onE(cx, cy, W * 0.16, H * 0.16, a), onE(cx, cy, W / 2, H / 2, a - w), onE(cx, cy, W / 2, H / 2, a + w)]); }
    return { d: p + '' };
  },
  'nokta-izgara': (W, H) => {
    const p = new P(), nx = Math.max(3, Math.round(W / H * 5)), ny = 5, r = Math.min(W / nx, H / ny) * 0.18;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) ellipse(p, (i + 0.5) * W / nx, (j + 0.5) * H / ny, r, r);
    return { d: p + '' };
  },
  ayrac: (W, H) => {
    const t = Math.max(1, H * 0.12), d = H * 0.5, p = new P(), c = H / 2;
    p.poly([[0, c - t / 2], [W / 2 - d * 1.4, c - t / 2], [W / 2 - d * 1.4, c + t / 2], [0, c + t / 2]]);
    p.poly([[W / 2 - d, c], [W / 2, c - d], [W / 2 + d, c], [W / 2, c + d]]);
    p.poly([[W / 2 + d * 1.4, c - t / 2], [W, c - t / 2], [W, c + t / 2], [W / 2 + d * 1.4, c + t / 2]]);
    return { d: p + '' };
  },
  'noktali-yol': (W, H) => {
    const p = new P(), n = 12, r = Math.min(W, H) * 0.035;
    for (let i = 0; i <= n; i++) { const t = i / n; ellipse(p, W * (0.04 + 0.92 * t), H * (0.85 - 0.7 * t) + Math.sin(t * TAU) * H * 0.18, r, r); }
    return { d: p + '' };
  },
  'yuvarlak-kose': (W, H) => { const p = new P(); p.M(0, 0).L(W, 0).C(W * 0.45, H * 0.05, W * 0.05, H * 0.45, 0, H).Z(); return { d: p + '' }; },
  dalga: (W, H) => {
    const p = new P(), pts = Array.from({ length: 33 }, (_, i) => [W * (i / 32), H * 0.35 + Math.sin((i / 32) * TAU * 1.5) * H * 0.22]);
    smoothOpen(p, pts); p.L(W, H).L(0, H).Z();
    return { d: p + '' };
  },
};

// Biçim adları (Türkçe) ve önerilen en-boy
export const SHAPE_INFO = {
  pill: ['Hap', 3.2], kutu: ['Yuvarlak kutu', 2.6], keskin: ['Keskin kutu', 2.6], pahli: ['Pahlı kutu', 2.6], egik: ['Eğik kutu', 3],
  daire: ['Daire', 1], 'ok-bant': ['Oklu bant', 3.4], 'iki-uclu': ['İki uçlu bant', 3.4], 'bayrak-kuyruk': ['Kuyruklu bayrak', 3.4], kemer: ['Kemer', 0.8],
  bilet: ['Bilet', 2.2], 'fiyat-etiketi': ['Fiyat etiketi', 2.8], 'fiyat-etiketi-yuvarlak': ['Yumuşak fiyat etiketi', 2.8],
  patlama: ['Patlama', 1], 'patlama-sivri': ['Sivri patlama', 1], 'patlama-bagir': ['Çılgın patlama', 1], muhur: ['Mühür', 1], cark: ['Rozet', 1], damga: ['Damga', 1], halka: ['Halka', 1],
  'dalgali-bant': ['Dalgalı bant', 3.4], 'zikzak-bant': ['Zikzak uçlu bant', 3.4], yirtik: ['Yırtık kâğıt', 3.2],
  balon: ['Konuşma balonu', 1.6], 'balon-sag': ['Konuşma balonu (sağ)', 1.6], 'balon-oval': ['Oval balon', 1.5], 'balon-dusunce': ['Düşünce balonu', 1.5], 'balon-bagir': ['Bağırma balonu', 1.3],
  kalkan: ['Kalkan', 0.85], altigen: ['Altıgen', 1.15], sekizgen: ['Sekizgen', 1], elmas: ['Elmas', 1], kalp: ['Kalp', 1.1], bulut: ['Bulut', 1.6], pin: ['Konum pini', 0.75], 'pin-dolu': ['Dolu pin', 0.75],
  blob: ['Yumuşak leke', 1.2], cerceve: ['Çerçeve', 1.3], 'cift-cerceve': ['Çift çerçeve', 1.3], 'kose-parantez': ['Köşe parantez', 1.3], 'daire-cerceve': ['Daire çerçeve', 1],
  ok: ['Kalın ok', 2.2], 'ok-kavisli': ['Kavisli ok', 1.3], 'ok-donen': ['Dönen ok', 1], chevron: ['Köşeli ok', 0.7], 'cift-chevron': ['Çift köşeli ok', 1.2], kaydir: ['Kaydır', 1.8], 'ok-yukari': ['Yukarı ok', 0.55], 'ok-asagi': ['Aşağı ok', 0.55],
  'alt-cizgi': ['Fırça alt çizgi', 4.5], 'el-daire': ['Elle daire', 1.5], 'el-oku': ['Elle ok', 1.5], 'kivrik-ok': ['Kıvrık ok', 1.6], 'cagri-dirsek': ['Çağrı çizgisi (dirsek)', 2.2], 'cagri-duz': ['Çağrı çizgisi (düz)', 4], 'olcu-oku': ['Ölçü oku', 6],
  kivrim: ['Kıvrım', 4], 'cizgi-yol': ['Yol çizgisi', 2], isilti: ['Işıltı', 1], isiltilar: ['Işıltılar', 1.2], konfeti: ['Konfeti', 1.6], yildizlar: ['Yıldızlar', 2.2], isinlar: ['Işınlar', 1],
  'nokta-izgara': ['Nokta ızgara', 1.6], ayrac: ['Ayraç', 8], 'noktali-yol': ['Noktalı yol', 2], 'yuvarlak-kose': ['Kavisli köşe', 1], dalga: ['Dalga', 4],
  'kurdele-bant': ['Kurdele', 3.4], 'kurdele-kuyruk': ['Kurdele kuyruğu', 3.4], 'kurdele-kivrim': ['Kurdele kıvrımı', 3.4], 'kose-bant': ['Köşe bandı', 1],
};
// "Biçimi değiştir" listesinde yazılı rozetlerin birbirine dönüşebildiği gövdeler
export const BODY_SHAPES = ['pill', 'kutu', 'keskin', 'pahli', 'egik', 'ok-bant', 'iki-uclu', 'bayrak-kuyruk', 'fiyat-etiketi', 'fiyat-etiketi-yuvarlak', 'bilet', 'dalgali-bant', 'zikzak-bant', 'yirtik', 'daire', 'patlama', 'patlama-sivri', 'patlama-bagir', 'muhur', 'cark', 'damga', 'kalkan', 'altigen', 'sekizgen', 'elmas', 'kalp', 'bulut', 'blob', 'balon', 'balon-sag', 'balon-oval', 'balon-dusunce', 'balon-bagir', 'kemer'];

const cache = new Map();
// gen = { g, p } → { d, inner, line } (W, H katman boyutu)
export function genShape(gen, W, H) {
  const fn = GENS[gen?.g];
  if (!fn) return null;
  W = Math.max(1, Math.abs(W)); H = Math.max(1, Math.abs(H));
  const key = gen.g + '|' + Math.round(W) + 'x' + Math.round(H) + '|' + JSON.stringify(gen.p || {});
  let r = cache.get(key);
  if (!r) { r = fn(Math.round(W), Math.round(H), gen.p || {}); r.W = Math.round(W); r.H = Math.round(H); if (cache.size > 300) cache.clear(); cache.set(key, r); }
  return r;
}
// Katmanın yolunu güncel boyuta göre yeniden üret (yalnız gen taşıyan yol katmanları)
export function regen(L) {
  if (!L || L.type !== 'shape' || !L.gen) return false;
  const r = genShape(L.gen, L.w, L.h);
  if (!r) return false;
  const vb = [r.W, r.H];
  if (L.d === r.d && L.vb && L.vb[0] === vb[0] && L.vb[1] === vb[1]) return false;
  L.kind = 'path'; L.d = r.d; L.vb = vb;
  return true;
}
export const innerOf = (gen, W, H) => genShape(gen, W, H)?.inner || [0.1, 0.1, 0.9, 0.9];
export const isLineGen = g => !!(GENS[g] && GENS[g](100, 100, {}).line);
