// İkon kütüphanesine ek: ev eşyası ve tesisat, arsa, araç, yemek, mağaza, güzellik, genel ve mevsim ikonları.
// Hepsi 0..100 kutusunda, dolu tek renk (saat yönü dolu, ters yön delik). Kendi çizimlerimiz.

const f = v => +(+v).toFixed(2);
const K = 0.5523;
const poly = (pts, hole = false) => { const p = hole ? [...pts].reverse() : pts; return 'M' + p.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L') + ' Z'; };
const rect = (x, y, w, h, hole) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], hole);
function rrect(x, y, w, h, r, hole = false) {
  r = Math.min(r, w / 2, h / 2); const k = r * (1 - K);
  if (!hole) return `M${f(x + r)} ${f(y)} L${f(x + w - r)} ${f(y)} C${f(x + w - k)} ${f(y)} ${f(x + w)} ${f(y + k)} ${f(x + w)} ${f(y + r)} L${f(x + w)} ${f(y + h - r)} C${f(x + w)} ${f(y + h - k)} ${f(x + w - k)} ${f(y + h)} ${f(x + w - r)} ${f(y + h)} L${f(x + r)} ${f(y + h)} C${f(x + k)} ${f(y + h)} ${f(x)} ${f(y + h - k)} ${f(x)} ${f(y + h - r)} L${f(x)} ${f(y + r)} C${f(x)} ${f(y + k)} ${f(x + k)} ${f(y)} ${f(x + r)} ${f(y)} Z`;
  return `M${f(x + r)} ${f(y)} C${f(x + k)} ${f(y)} ${f(x)} ${f(y + k)} ${f(x)} ${f(y + r)} L${f(x)} ${f(y + h - r)} C${f(x)} ${f(y + h - k)} ${f(x + k)} ${f(y + h)} ${f(x + r)} ${f(y + h)} L${f(x + w - r)} ${f(y + h)} C${f(x + w - k)} ${f(y + h)} ${f(x + w)} ${f(y + h - k)} ${f(x + w)} ${f(y + h - r)} L${f(x + w)} ${f(y + r)} C${f(x + w)} ${f(y + k)} ${f(x + w - k)} ${f(y)} ${f(x + w - r)} ${f(y)} Z`;
}
function ell(cx, cy, rx, ry, hole = false) {
  const kx = rx * K, ky = ry * K;
  if (!hole) return `M${f(cx)} ${f(cy - ry)} C${f(cx + kx)} ${f(cy - ry)} ${f(cx + rx)} ${f(cy - ky)} ${f(cx + rx)} ${f(cy)} C${f(cx + rx)} ${f(cy + ky)} ${f(cx + kx)} ${f(cy + ry)} ${f(cx)} ${f(cy + ry)} C${f(cx - kx)} ${f(cy + ry)} ${f(cx - rx)} ${f(cy + ky)} ${f(cx - rx)} ${f(cy)} C${f(cx - rx)} ${f(cy - ky)} ${f(cx - kx)} ${f(cy - ry)} ${f(cx)} ${f(cy - ry)} Z`;
  return `M${f(cx)} ${f(cy - ry)} C${f(cx - kx)} ${f(cy - ry)} ${f(cx - rx)} ${f(cy - ky)} ${f(cx - rx)} ${f(cy)} C${f(cx - rx)} ${f(cy + ky)} ${f(cx - kx)} ${f(cy + ry)} ${f(cx)} ${f(cy + ry)} C${f(cx + kx)} ${f(cy + ry)} ${f(cx + rx)} ${f(cy + ky)} ${f(cx + rx)} ${f(cy)} C${f(cx + rx)} ${f(cy - ky)} ${f(cx + kx)} ${f(cy - ry)} ${f(cx)} ${f(cy - ry)} Z`;
}
const circ = (cx, cy, r, hole) => ell(cx, cy, r, r, hole);
const ring = (cx, cy, r, t) => circ(cx, cy, r) + ' ' + circ(cx, cy, r - t, true);
function rot(cx, cy, w, h, deg, hole = false) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return poly([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]), hole);
}
const arc = (cx, cy, rx, ry, a0, a1, n = 20) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
// eğri boyunca kalın şerit (buhar, ip, sap)
function band(pts, t) {
  const n = pts.length, L = [], R = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    L.push([pts[i][0] - dy / d * t / 2, pts[i][1] + dx / d * t / 2]); R.push([pts[i][0] + dy / d * t / 2, pts[i][1] - dx / d * t / 2]);
  }
  const ring = [...R, ...L.reverse()];
  // saat yönüne çevir
  let s = 0; for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; s += p[0] * q[1] - q[0] * p[1]; }
  return poly(s >= 0 ? ring : ring.reverse());
}
const wave = (x0, x1, y, amp, waves, n = 24) => Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, y + Math.sin(i / n * Math.PI * 2 * waves) * amp]);
const vwave = (x, y0, y1, amp, waves, n = 24) => Array.from({ length: n + 1 }, (_, i) => [x + Math.sin(i / n * Math.PI * 2 * waves) * amp, y0 + (y1 - y0) * i / n]);
const leaf = (cx, cy, l, wd, deg = -45) => {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), T = (x, y) => `${f(cx + x * c - y * s)} ${f(cy + x * s + y * c)}`;
  return `M${T(-l / 2, 0)} C${T(-l / 4, -wd)} ${T(l / 4, -wd)} ${T(l / 2, 0)} C${T(l / 4, wd)} ${T(-l / 4, wd)} ${T(-l / 2, 0)} Z`;
};
const flame = (cx, top, w, h) => `M${f(cx)} ${f(top)} C${f(cx + w * 0.2)} ${f(top + h * 0.22)} ${f(cx + w * 0.5)} ${f(top + h * 0.4)} ${f(cx + w * 0.5)} ${f(top + h * 0.66)} C${f(cx + w * 0.5)} ${f(top + h * 0.88)} ${f(cx + w * 0.26)} ${f(top + h)} ${f(cx)} ${f(top + h)} C${f(cx - w * 0.26)} ${f(top + h)} ${f(cx - w * 0.5)} ${f(top + h * 0.88)} ${f(cx - w * 0.5)} ${f(top + h * 0.66)} C${f(cx - w * 0.5)} ${f(top + h * 0.5)} ${f(cx - w * 0.36)} ${f(top + h * 0.4)} ${f(cx - w * 0.24)} ${f(top + h * 0.3)} C${f(cx - w * 0.2)} ${f(top + h * 0.44)} ${f(cx - w * 0.08)} ${f(top + h * 0.5)} ${f(cx)} ${f(top + h * 0.5)} C${f(cx - w * 0.04)} ${f(top + h * 0.34)} ${f(cx - w * 0.06)} ${f(top + h * 0.16)} ${f(cx)} ${f(top)} Z`;
const star = (cx, cy, ro, ri, n = 5) => poly(Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? ri : ro, a = (-90 + i * 180 / n) * Math.PI / 180; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }));
const J = (...p) => p.join(' ');

export const ICONS2 = [
  // —— Ev içi, tesisat ——
  { id: 'kanepe', label: 'Kanepe / eşyalı', s: ['emlak'], d: J(rrect(18, 28, 64, 28, 8), rrect(6, 44, 18, 32, 7), rrect(76, 44, 18, 32, 7), rect(22, 54, 56, 20), rect(14, 74, 7, 12), rect(79, 74, 7, 12)) },
  { id: 'mutfak', label: 'Mutfak / ocak', s: ['emlak', 'yemek'], d: J(rrect(16, 8, 68, 84, 6), circ(34, 24, 7, true), circ(66, 24, 7, true), rrect(24, 42, 52, 40, 4, true), rect(30, 50, 40, 6), rect(30, 62, 40, 14)) },
  { id: 'camasir', label: 'Çamaşır makinesi', s: ['emlak'], d: J(rrect(16, 6, 68, 88, 8), circ(50, 58, 24, true), circ(50, 58, 17), circ(28, 19, 4, true), rect(48, 16, 26, 6, true)) },
  { id: 'klima', label: 'Klima', s: ['emlak', 'sanayi'], d: J(rrect(6, 18, 88, 36, 8), rect(16, 42, 68, 5, true), rot(30, 72, 5, 22, 18), rot(50, 74, 5, 22, 0), rot(70, 72, 5, 22, -18)) },
  { id: 'kombi', label: 'Kombi', s: ['emlak', 'sanayi'], d: J(rrect(24, 6, 52, 72, 7), circ(50, 30, 11, true), rect(36, 54, 28, 8, true), rect(33, 78, 6, 16), rect(47, 78, 6, 16), rect(61, 78, 6, 16)) },
  { id: 'somine', label: 'Şömine', s: ['emlak'], d: J(rect(6, 16, 88, 12), rect(12, 28, 76, 64), rect(26, 42, 48, 50, true), flame(50, 52, 26, 36)) },
  { id: 'yerden-isitma', label: 'Yerden ısıtma', s: ['emlak'], d: J(rect(8, 80, 84, 10), band(vwave(30, 10, 72, 5, 1.5), 6), band(vwave(50, 10, 72, 5, 1.5), 6), band(vwave(70, 10, 72, 5, 1.5), 6)) },
  { id: 'gunes-paneli', label: 'Güneş paneli', s: ['emlak', 'sanayi'], d: J(poly([[22, 22], [92, 22], [80, 70], [8, 70]]), ...[0, 1, 2].flatMap(c => [0, 1].map(r => { const x0 = 26 + c * 22 - r * 5.5, y0 = 27 + r * 21; return poly([[x0, y0], [x0 + 17, y0], [x0 + 13, y0 + 17], [x0 - 4, y0 + 17]], true); })), rect(42, 70, 8, 14), rect(30, 84, 32, 6)) },
  { id: 'asansor', label: 'Asansör', s: ['emlak'], d: J(rrect(20, 6, 60, 88, 8), poly([[50, 18], [62, 38], [38, 38]], true), poly([[38, 62], [62, 62], [50, 82]], true)) },
  { id: 'priz', label: 'Elektrik', s: ['emlak', 'sanayi'], d: J(rrect(28, 38, 44, 34, 8), rect(36, 18, 8, 22), rect(56, 18, 8, 22), rect(45, 72, 10, 20)) },
  { id: 'musluk', label: 'Su / musluk', s: ['emlak', 'sanayi'], d: J(rect(10, 30, 50, 14), rrect(40, 16, 10, 14, 2), rect(30, 12, 30, 6), poly([[60, 30], [80, 30], [86, 40], [86, 52], [74, 52], [74, 44], [60, 44]]), `M80 62 C82 66 86 70 86 74 C86 78 83 81 80 81 C77 81 74 78 74 74 C74 70 78 66 80 62 Z`) },
  { id: 'cocuk-parki', label: 'Çocuk parkı', s: ['emlak'], d: J(rect(6, 12, 88, 7), rot(17, 52, 6, 70, 10), rot(83, 52, 6, 70, -10), rect(40, 19, 3, 44), rect(57, 19, 3, 44), rrect(34, 62, 32, 7, 3)) },
  { id: 'spor', label: 'Spor salonu', s: ['emlak', 'genel'], d: J(rect(26, 45, 48, 10), rrect(16, 28, 12, 44, 3), rrect(72, 28, 12, 44, 3), rrect(6, 36, 9, 28, 2), rrect(85, 36, 9, 28, 2)) },
  { id: 'deprem', label: 'Depreme dayanıklı', s: ['emlak'], d: J('M50 6 L88 18 L88 46 C88 70 70 86 50 94 C30 86 12 70 12 46 L12 18 Z', poly([[30, 50], [38, 42], [46, 50], [64, 32], [72, 40], [46, 66]], true)) },
  { id: 'tapu', label: 'Tapu / belge', s: ['emlak'], d: J(rrect(18, 6, 58, 80, 4), rect(28, 18, 38, 5, true), rect(28, 30, 38, 5, true), rect(28, 42, 26, 5, true), circ(70, 74, 16), star(70, 74, 9, 4.5), poly([[60, 86], [64, 98], [70, 92], [76, 98], [80, 86]])) },
  { id: 'dogalgaz', label: 'Doğalgaz / alev', s: ['emlak', 'yemek', 'genel'], d: flame(50, 6, 64, 88) },
  { id: 'yol', label: 'Yola cepheli', s: ['emlak'], d: J(poly([[38, 8], [62, 8], [94, 92], [6, 92]]), poly([[48, 16], [52, 16], [52.6, 30], [47.4, 30]], true), poly([[47, 40], [53, 40], [53.8, 56], [46.2, 56]], true), poly([[45.6, 66], [54.4, 66], [55.4, 84], [44.6, 84]], true)) },
  { id: 'pati', label: 'Evcil hayvan', s: ['emlak', 'genel'], d: J(ell(50, 66, 20, 17), ell(24, 46, 8, 10), ell(40, 30, 8, 11), ell(60, 30, 8, 11), ell(76, 46, 8, 10)) },
  { id: 'otopark-kapali', label: 'Kapalı otopark', s: ['emlak'], d: J(poly([[50, 8], [94, 32], [94, 92], [6, 92], [6, 32]]), rect(16, 40, 68, 46, true), rrect(26, 56, 48, 16, 5), circ(36, 74, 6), circ(64, 74, 6), poly([[32, 56], [38, 46], [62, 46], [68, 56]])) },
  { id: 'guvenlik', label: 'Güvenlik / kamera', s: ['emlak', 'genel'], d: J(rot(46, 34, 62, 26, 18), circ(66, 42, 6, true), rect(10, 20, 8, 56), rect(18, 44, 16, 8)) },
  // —— Arsa, tarım ——
  { id: 'zeytin', label: 'Zeytinlik', s: ['emlak', 'yemek'], d: J(band(wave(8, 92, 52, 6, 0.5), 4), leaf(22, 38, 26, 8, -40), leaf(40, 64, 26, 8, 40), leaf(56, 38, 26, 8, -40), leaf(74, 62, 26, 8, 40), ell(32, 70, 7, 9), ell(66, 30, 7, 9), ell(86, 40, 6, 8)) },
  { id: 'bag', label: 'Bağ / üzüm', s: ['emlak', 'yemek'], d: J(...[[40, 36], [56, 36], [32, 50], [48, 50], [64, 50], [40, 64], [56, 64], [48, 78]].map(([x, y]) => circ(x, y, 8)), rect(46, 8, 4, 20), leaf(66, 20, 26, 10, -20)) },
  { id: 'tarla', label: 'Tarla / buğday', s: ['emlak', 'yemek'], d: J(rect(48, 30, 4, 64), ...[0, 1, 2, 3].flatMap(i => [leaf(42, 20 + i * 12, 16, 5, -55), leaf(58, 20 + i * 12, 16, 5, 55)]), ell(50, 12, 5, 9)) },
  { id: 'kuyu', label: 'Kuyu', s: ['emlak'], d: J(poly([[50, 6], [92, 28], [8, 28]]), rect(18, 28, 6, 32), rect(76, 28, 6, 32), rect(18, 38, 64, 4), rect(48, 42, 4, 14), rrect(42, 56, 16, 10, 2), rrect(10, 66, 80, 26, 4), rect(10, 76, 80, 3, true)) },
  { id: 'direk', label: 'Elektrik direği', s: ['emlak', 'sanayi'], d: J(rect(46, 6, 8, 88), rect(18, 16, 64, 6), rect(26, 34, 48, 5), circ(20, 14, 3.5), circ(80, 14, 3.5), circ(28, 32, 3), circ(72, 32, 3), rect(36, 88, 28, 6)) },
  { id: 'imar', label: 'İmar planı', s: ['emlak'], d: J(rect(10, 14, 80, 72), rect(16, 20, 30, 26, true), rect(50, 20, 34, 12, true), rect(50, 36, 34, 10, true), rect(16, 50, 44, 30, true), rect(64, 50, 20, 30, true)) },
  // —— Araç ——
  { id: 'jant', label: 'Jant', s: ['galeri', 'sanayi'], d: J(ring(50, 50, 44, 10), circ(50, 50, 10), ...[0, 72, 144, 216, 288].map(a => rot(50 + Math.cos((a - 90) * Math.PI / 180) * 21, 50 + Math.sin((a - 90) * Math.PI / 180) * 21, 7, 24, a))) },
  { id: 'motor', label: 'Motor', s: ['galeri', 'sanayi'], d: J(poly([[20, 30], [64, 30], [64, 22], [76, 22], [76, 36], [88, 36], [88, 70], [76, 70], [70, 80], [28, 80], [20, 70], [8, 70], [8, 44], [20, 44]]), rect(30, 14, 28, 8), rect(40, 22, 8, 8), rect(28, 44, 40, 6, true), rect(28, 58, 40, 6, true)) },
  { id: 'aku', label: 'Akü', s: ['galeri', 'sanayi'], d: J(rrect(8, 26, 84, 62, 6), rect(20, 16, 14, 10), rect(66, 16, 14, 10), poly([[25, 45], [31, 45], [31, 50], [36, 50], [36, 56], [31, 56], [31, 61], [25, 61], [25, 56], [20, 56], [20, 50], [25, 50]], true), rect(64, 50, 16, 6, true)) },
  { id: 'yag', label: 'Motor yağı', s: ['galeri', 'sanayi'], d: J(poly([[10, 40], [56, 40], [70, 52], [88, 40], [88, 46], [70, 78], [10, 78]]), rect(24, 30, 12, 10), rect(18, 24, 24, 6), `M84 56 C86 60 88 63 88 66 C88 69 86 71 84 71 C82 71 80 69 80 66 C80 63 82 60 84 56 Z`) },
  { id: 'takas', label: 'Takas', s: ['galeri', 'genel'], d: J(poly([[10, 30], [70, 30], [70, 18], [92, 36], [70, 54], [70, 42], [10, 42]]), poly([[90, 70], [30, 70], [30, 82], [8, 64], [30, 46], [30, 58], [90, 58]])) },
  { id: 'ekspertiz', label: 'Ekspertiz', s: ['galeri', 'sanayi'], d: J(rrect(16, 12, 68, 82, 6), rrect(34, 6, 32, 14, 4), poly([[30, 54], [38, 46], [46, 54], [66, 34], [74, 42], [46, 70]], true)) },
  { id: 'motosiklet', label: 'Motosiklet', s: ['galeri'], d: J(ring(22, 66, 16, 6), ring(78, 66, 16, 6), poly([[22, 66], [40, 44], [62, 44], [78, 66], [70, 66], [58, 52], [44, 52], [30, 66]]), poly([[56, 44], [64, 28], [74, 28], [74, 34], [68, 34], [62, 46]]), rrect(34, 36, 24, 9, 4)) },
  // —— Yemek, kafe ——
  { id: 'kebap', label: 'Şiş / kebap', s: ['yemek'], d: J(rot(50, 50, 96, 4, -45), ...[[30, 70], [44, 56], [58, 42], [72, 28]].map(([x, y]) => rot(x, y, 16, 16, -45)), circ(12, 88, 5)) },
  { id: 'corba', label: 'Çorba', s: ['yemek'], d: J('M8 50 L92 50 C92 74 74 88 50 88 C26 88 8 74 8 50 Z', rect(30, 88, 40, 5), band(vwave(36, 10, 42, 3, 1), 4), band(vwave(50, 6, 42, 3, 1), 4), band(vwave(64, 10, 42, 3, 1), 4)) },
  { id: 'cay', label: 'Çay', s: ['yemek'], d: J('M32 18 L68 18 C68 30 60 38 60 50 C60 62 68 70 66 80 L34 80 C32 70 40 62 40 50 C40 38 32 30 32 18 Z', rect(36, 24, 28, 6, true), ell(50, 86, 34, 6)) },
  { id: 'turk-kahvesi', label: 'Türk kahvesi', s: ['yemek'], d: J('M24 36 L72 36 L66 76 L30 76 Z', ring(76, 52, 11, 5), ell(48, 84, 40, 7), band(vwave(42, 8, 30, 3, 1), 4), band(vwave(56, 10, 30, 3, 1), 4)) },
  { id: 'pasta', label: 'Pasta / tatlı', s: ['yemek'], d: J(rrect(14, 52, 72, 36, 4), rect(14, 66, 72, 5, true), rrect(24, 34, 52, 18, 3), rect(48, 16, 4, 18), ell(50, 11, 4, 6)) },
  { id: 'biber', label: 'Acı', s: ['yemek'], d: J('M30 30 C14 46 14 76 30 92 C40 80 46 66 70 48 C78 42 76 30 66 28 C56 26 44 34 30 30 Z', poly([[64, 30], [74, 10], [80, 12], [72, 32]])) },
  { id: 'paket', label: 'Paket servis', s: ['yemek'], d: J(poly([[14, 36], [86, 36], [78, 92], [22, 92]]), poly([[18, 36], [28, 22], [72, 22], [82, 36]]), `M36 22 L36 16 C36 6 64 6 64 16 L64 22 L58 22 L58 16 C58 12 42 12 42 16 L42 22 Z`) },
  { id: 'kamyon', label: 'Kargo / teslimat', s: ['yemek', 'genel', 'giyim'], d: J(rect(4, 24, 56, 48), poly([[60, 36], [80, 36], [94, 54], [94, 72], [60, 72]]), poly([[66, 42], [78, 42], [86, 54], [66, 54]], true), circ(22, 76, 10), circ(22, 76, 4, true), circ(76, 76, 10), circ(76, 76, 4, true)) },
  { id: 'kruvasan', label: 'Fırın / unlu mamul', s: ['yemek'], d: J('M8 62 C10 40 30 26 50 26 C70 26 90 40 92 62 C84 70 74 68 68 60 C62 70 38 70 32 60 C26 68 16 70 8 62 Z', rot(36, 40, 3, 22, -25, true), rot(64, 40, 3, 22, 25, true), rect(48.5, 30, 3, 26, true)) },
  // —— Mağaza, giyim ——
  { id: 'sepet', label: 'Alışveriş sepeti', s: ['giyim', 'genel'], d: J(poly([[4, 14], [18, 14], [22, 26], [94, 26], [84, 62], [30, 62], [32, 70], [86, 70], [86, 78], [26, 78], [14, 22], [4, 22]]), circ(34, 88, 6), circ(78, 88, 6)) },
  { id: 'poset', label: 'Alışveriş çantası', s: ['giyim', 'genel'], d: J(poly([[16, 32], [84, 32], [90, 94], [10, 94]]), `M34 32 L34 24 C34 6 66 6 66 24 L66 32 L60 32 L60 24 C60 14 40 14 40 24 L40 32 Z`, circ(36, 44, 3.5, true), circ(64, 44, 3.5, true)) },
  { id: 'koli', label: 'Koli / paket', s: ['giyim', 'genel', 'sanayi'], d: J(poly([[50, 6], [92, 26], [50, 46], [8, 26]]), poly([[8, 32], [47, 52], [47, 94], [8, 74]]), poly([[53, 52], [92, 32], [92, 74], [53, 94]]), poly([[26, 14], [68, 34], [68, 46], [74, 43], [74, 32], [32, 12]], true)) },
  { id: 'ayakkabi', label: 'Ayakkabı', s: ['giyim'], d: J('M6 74 L6 40 L30 40 C36 52 48 56 62 58 C80 60 94 64 94 74 Z', rect(6, 78, 88, 8), rect(20, 46, 4, 10, true), rect(30, 52, 4, 10, true)) },
  { id: 'elbise', label: 'Elbise', s: ['giyim'], d: J(poly([[36, 6], [42, 6], [46, 16], [54, 16], [58, 6], [64, 6], [66, 30], [60, 40], [86, 92], [14, 92], [40, 40], [34, 30]])) },
  { id: 'saat-kol', label: 'Kol saati / aksesuar', s: ['giyim'], d: J(rrect(36, 4, 28, 22, 4), rrect(36, 74, 28, 22, 4), ring(50, 50, 28, 7), rect(48, 34, 4, 18), rect(48, 48, 14, 4)) },
  { id: 'yuzuk', label: 'Yüzük / mücevher', s: ['giyim'], d: J(ring(50, 62, 30, 8), poly([[38, 30], [62, 30], [70, 20], [60, 8], [40, 8], [30, 20]])) },
  // —— Güzellik, bakım ——
  { id: 'ruj', label: 'Ruj', s: ['giyim', 'genel'], d: J(rrect(32, 52, 36, 42, 3), rect(36, 40, 28, 12), poly([[40, 40], [40, 18], [60, 8], [60, 40]])) },
  { id: 'oje', label: 'Oje', s: ['giyim', 'genel'], d: J(rrect(22, 44, 56, 50, 10), rect(40, 34, 20, 10), rrect(42, 6, 16, 28, 3), rect(30, 56, 40, 4, true)) },
  { id: 'fon', label: 'Kuaför / fön', s: ['giyim', 'genel'], d: J(rrect(8, 18, 62, 34, 17), rect(70, 24, 18, 22), rect(88, 20, 6, 30), rot(40, 70, 16, 40, 12), circ(26, 35, 7, true)) },
  { id: 'tarak', label: 'Tarak / berber', s: ['giyim', 'genel'], d: J(rrect(6, 20, 88, 20, 5), ...Array.from({ length: 11 }, (_, i) => rect(10 + i * 7.6, 40, 4, i % 2 ? 26 : 40))) },
  { id: 'parfum', label: 'Parfüm', s: ['giyim', 'genel'], d: J(rrect(18, 36, 64, 58, 12), rect(40, 24, 20, 12), rrect(36, 8, 28, 16, 3), rrect(30, 52, 40, 24, 4, true)) },
  { id: 'mum', label: 'Mum / spa', s: ['genel'], d: J(rrect(28, 44, 44, 50, 3), rect(48, 34, 4, 10), flame(50, 6, 18, 28), rect(28, 54, 44, 4, true)) },
  { id: 'ayna', label: 'Ayna / güzellik', s: ['giyim', 'genel'], d: J(ell(50, 36, 30, 32), ell(50, 36, 23, 25, true), rect(45, 68, 10, 28), rot(46, 26, 4, 18, 35)) },
  // —— Genel ——
  { id: 'mesaj', label: 'Mesaj', s: ['genel'], d: J('M10 14 L90 14 C94 14 96 16 96 20 L96 62 C96 66 94 68 90 68 L40 68 L20 86 L22 68 L10 68 C6 68 4 66 4 62 L4 20 C4 16 6 14 10 14 Z', circ(30, 41, 6, true), circ(50, 41, 6, true), circ(70, 41, 6, true)) },
  { id: 'kum-saati', label: 'Kum saati', s: ['genel'], d: J(rect(16, 6, 68, 8), rect(16, 86, 68, 8), 'M24 14 L76 14 C76 34 58 42 58 50 C58 58 76 66 76 86 L24 86 C24 66 42 58 42 50 C42 42 24 34 24 14 Z', poly([[34, 24], [66, 24], [50, 40]], true), poly([[50, 62], [68, 80], [32, 80]], true), poly([[44, 74], [56, 74], [50, 66]])) },
  { id: 'uyari', label: 'Uyarı', s: ['genel'], d: J(poly([[50, 6], [96, 90], [4, 90]]), rect(45, 34, 10, 30, true), circ(50, 76, 5.5, true)) },
  { id: 'kilit', label: 'Güvenli / kilit', s: ['genel'], d: J(rrect(16, 44, 68, 50, 7), 'M26 44 L26 32 C26 4 74 4 74 32 L74 44 L64 44 L64 32 C64 16 36 16 36 32 L36 44 Z', circ(50, 64, 7, true), rect(47, 64, 6, 16, true)) },
  { id: 'wifi', label: 'Wi-Fi', s: ['genel', 'yemek'], d: J(band(arc(50, 84, 44, 44, 218, 322, 24), 9), band(arc(50, 84, 28, 28, 218, 322, 18), 9), circ(50, 82, 7)) },
  { id: 'zil', label: 'Bildirim', s: ['genel'], d: J('M50 8 C54 8 56 11 56 14 C70 18 76 30 76 44 L76 62 L86 74 L14 74 L24 62 L24 44 C24 30 30 18 44 14 C44 11 46 8 50 8 Z', ell(50, 84, 10, 8)) },
  { id: 'kalem', label: 'İmza / kalem', s: ['genel'], d: J(rot(54, 46, 16, 70, 45), poly([[24.5, 64.5], [35.5, 75.5], [14, 86]]), band(wave(40, 92, 90, 3, 1.5), 3)) },
  { id: 'kisi', label: 'Danışman / kişi', s: ['genel', 'emlak'], d: J(circ(50, 30, 18), 'M14 92 C14 66 30 54 50 54 C70 54 86 66 86 92 Z') },
  { id: 'grup', label: 'Ekip / müşteriler', s: ['genel'], d: J(circ(50, 32, 14), 'M24 88 C24 66 36 54 50 54 C64 54 76 66 76 88 Z', circ(20, 42, 10), 'M2 84 C2 68 10 60 20 60 C24 60 26 61 28 62 C22 68 19 76 19 84 Z', circ(80, 42, 10), 'M98 84 C98 68 90 60 80 60 C76 60 74 61 72 62 C78 68 81 76 81 84 Z') },
  { id: 'goz', label: 'Görüntülenme', s: ['genel'], d: J('M4 50 C18 26 34 18 50 18 C66 18 82 26 96 50 C82 74 66 82 50 82 C34 82 18 74 4 50 Z', circ(50, 50, 22, true), circ(50, 50, 13)) },
  { id: 'harita', label: 'Harita', s: ['genel', 'emlak'], d: J(poly([[6, 18], [34, 8], [66, 20], [94, 10], [94, 82], [66, 92], [34, 80], [6, 90]]), poly([[34, 16], [34, 72], [37, 73], [37, 17]], true), poly([[63, 28], [63, 84], [66, 85], [66, 28]], true)) },
  { id: 'tik-rozet', label: 'Onaylı rozet', s: ['genel'], d: J(poly(Array.from({ length: 24 }, (_, i) => { const r = i % 2 ? 40 : 46, a = (i * 15 - 90) * Math.PI / 180; return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r]; })), poly([[30, 50], [38, 42], [46, 50], [64, 32], [72, 40], [46, 66]], true)) },
  { id: 'kredi', label: 'Krediye uygun', s: ['genel', 'emlak', 'galeri'], d: J(poly([[50, 6], [94, 28], [94, 36], [6, 36], [6, 28]]), rect(14, 42, 10, 36), rect(34, 42, 10, 36), rect(56, 42, 10, 36), rect(76, 42, 10, 36), rect(6, 82, 88, 10)) },
  // —— Mevsim, özel gün ——
  { id: 'kar', label: 'Kar tanesi', s: ['genel'], d: J(...[0, 60, 120].map(a => rot(50, 50, 7, 88, a)), ...[0, 60, 120, 180, 240, 300].flatMap(a => { const r = a * Math.PI / 180, x = 50 + Math.sin(r) * 30, y = 50 - Math.cos(r) * 30; return [rot(x + Math.cos(r) * 5, y + Math.sin(r) * 5, 5, 18, a + 45), rot(x - Math.cos(r) * 5, y - Math.sin(r) * 5, 5, 18, a - 45)]; })) },
  { id: 'cam-agaci', label: 'Yılbaşı ağacı', s: ['genel'], d: J(poly([[50, 6], [70, 34], [60, 34], [80, 60], [66, 60], [90, 86], [10, 86], [34, 60], [20, 60], [40, 34], [30, 34]]), rect(44, 86, 12, 10)) },
  { id: 'hilal-yildiz', label: 'Hilal ve yıldız', s: ['genel'], d: J(poly([...Array.from({ length: 25 }, (_, i) => { const a = (60 + i * 240 / 24) * Math.PI / 180; return [44 + Math.cos(a) * 36, 50 + Math.sin(a) * 36]; }), ...Array.from({ length: 25 }, (_, i) => { const a = (300 - 10 - i * 220 / 24) * Math.PI / 180; return [56 + Math.cos(a) * 28, 50 + Math.sin(a) * 28]; }).filter(([x]) => x < 82)]), star(78, 50, 13, 5.2)) },
  { id: 'lale', label: 'Lale', s: ['genel'], d: J('M28 18 L40 30 L50 12 L60 30 L72 18 C76 40 70 56 50 58 C30 56 24 40 28 18 Z', rect(48, 58, 4, 36), leaf(36, 78, 28, 9, -55), leaf(64, 80, 28, 9, 55)) },
  { id: 'havai-fisek', label: 'Havai fişek', s: ['genel'], d: J(...Array.from({ length: 12 }, (_, i) => rot(50 + Math.cos(i * 30 * Math.PI / 180) * 30, 46 + Math.sin(i * 30 * Math.PI / 180) * 30, 18, 4.5, i * 30)), circ(50, 46, 6), circ(14, 86, 3), circ(86, 86, 3), circ(86, 10, 3)) },
  { id: 'semsiye', label: 'Yaz / şemsiye', s: ['genel'], d: J(`M6 48 C6 22 26 6 50 6 C74 6 94 22 94 48 C88 42 80 42 72 48 C66 42 56 42 50 48 C44 42 34 42 28 48 C20 42 12 42 6 48 Z`, 'M48 46 L52 46 L52 84 C52 92 40 92 40 84 L44 84 C44 87 48 87 48 84 Z') },
  { id: 'balon-uc', label: 'Balon / kutlama', s: ['genel'], d: J(ell(50, 36, 26, 32), poly([[44, 70], [56, 70], [50, 64]]), band(vwave(50, 70, 96, 4, 1), 3), ell(40, 24, 5, 8, true)) },
  { id: 'seker', label: 'Bayram şekeri', s: ['genel', 'yemek'], d: J(ell(50, 50, 24, 18), poly([[28, 50], [8, 34], [12, 50], [8, 66]]), poly([[72, 50], [92, 66], [88, 50], [92, 34]])) },
  { id: 'yumurta', label: 'Bahar / yumurta', s: ['genel'], d: J('M50 6 C72 6 84 40 84 60 C84 82 68 94 50 94 C32 94 16 82 16 60 C16 40 28 6 50 6 Z', poly([[18, 52], [30, 44], [40, 52], [50, 44], [60, 52], [70, 44], [82, 52], [82, 58], [70, 50], [60, 58], [50, 50], [40, 58], [30, 50], [18, 58]], true)) },
];
