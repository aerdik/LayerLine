// Vektör çizim çekirdeği: yol (path) katmanı, ikon kütüphanesi ve eski logoyu vektöre çevirme.
// Yollar kendi küçük biçimimizde saklanır: SVG path dilinin mutlak M L C Q Z alt kümesi.
// Koordinatlar katmanın viewBox'ı (vb = [genişlik, yükseklik]) içindedir; katman kutusuna ölçeklenir,
// böylece logo her boyutta net çizilir.

import { ICONS2 } from './icons2.js';

const NUM = /-?\d*\.?\d+(?:e[-+]?\d+)?/gi;
const parseCache = new Map();

// d → [['M',x,y], ['L',x,y], ['C',x1,y1,x2,y2,x,y], ['Q',x1,y1,x,y], ['Z']]
export function parsePath(d) {
  if (!d) return [];
  let out = parseCache.get(d);
  if (out) return out;
  out = [];
  const re = /([MLCQZ])([^MLCQZ]*)/gi;
  let m;
  const need = { M: 2, L: 2, C: 6, Q: 4, Z: 0 };
  while ((m = re.exec(d))) {
    const c = m[1].toUpperCase(), nums = (m[2].match(NUM) || []).map(Number), n = need[c];
    if (!n) { out.push(['Z']); continue; }
    for (let i = 0; i + n <= nums.length; i += n) out.push([i && c === 'M' ? 'L' : c, ...nums.slice(i, i + n)]);
  }
  if (parseCache.size > 400) parseCache.clear();
  parseCache.set(d, out);
  return out;
}

// Yolu tuvale (merkezi 0,0 olan w×h kutusuna) çizer
export function emitPath(ctx, d, w, h, vb = [100, 100]) {
  const cmds = parsePath(d), sx = w / (vb[0] || 100), sy = h / (vb[1] || 100), ox = -w / 2, oy = -h / 2;
  const X = v => ox + v * sx, Y = v => oy + v * sy;
  for (const c of cmds) {
    switch (c[0]) {
      case 'M': ctx.moveTo(X(c[1]), Y(c[2])); break;
      case 'L': ctx.lineTo(X(c[1]), Y(c[2])); break;
      case 'C': ctx.bezierCurveTo(X(c[1]), Y(c[2]), X(c[3]), Y(c[4]), X(c[5]), Y(c[6])); break;
      case 'Q': ctx.quadraticCurveTo(X(c[1]), Y(c[2]), X(c[3]), Y(c[4])); break;
      case 'Z': ctx.closePath(); break;
    }
  }
}

// Yolun sınır kutusu (kontrol noktaları dahil; kaba ama güvenli)
export function pathBounds(d) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const c of parsePath(d)) for (let i = 1; i < c.length; i += 2) { x0 = Math.min(x0, c[i]); x1 = Math.max(x1, c[i]); y0 = Math.min(y0, c[i + 1]); y1 = Math.max(y1, c[i + 1]); }
  return isFinite(x0) ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, w: 0, h: 0 };
}

// ——— İkon yapım yardımcıları (0..100 alanı; ekran yönünde saat yönü = dolu, ters = delik) ———
const f = v => +v.toFixed(2);
const K = 0.5523;
export const shape = {
  poly(pts, hole = false) {
    const p = hole ? [...pts].reverse() : pts;
    return 'M' + p.map(([x, y]) => `${f(x)} ${f(y)}`).join(' L') + ' Z';
  },
  rect(x, y, w, h, hole = false) { return shape.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], hole); },
  rrect(x, y, w, h, r, hole = false) {
    r = Math.min(r, w / 2, h / 2); const k = r * (1 - K);
    if (!hole) return `M${f(x + r)} ${f(y)} L${f(x + w - r)} ${f(y)} C${f(x + w - k)} ${f(y)} ${f(x + w)} ${f(y + k)} ${f(x + w)} ${f(y + r)} L${f(x + w)} ${f(y + h - r)} C${f(x + w)} ${f(y + h - k)} ${f(x + w - k)} ${f(y + h)} ${f(x + w - r)} ${f(y + h)} L${f(x + r)} ${f(y + h)} C${f(x + k)} ${f(y + h)} ${f(x)} ${f(y + h - k)} ${f(x)} ${f(y + h - r)} L${f(x)} ${f(y + r)} C${f(x)} ${f(y + k)} ${f(x + k)} ${f(y)} ${f(x + r)} ${f(y)} Z`;
    return `M${f(x + r)} ${f(y)} C${f(x + k)} ${f(y)} ${f(x)} ${f(y + k)} ${f(x)} ${f(y + r)} L${f(x)} ${f(y + h - r)} C${f(x)} ${f(y + h - k)} ${f(x + k)} ${f(y + h)} ${f(x + r)} ${f(y + h)} L${f(x + w - r)} ${f(y + h)} C${f(x + w - k)} ${f(y + h)} ${f(x + w)} ${f(y + h - k)} ${f(x + w)} ${f(y + h - r)} L${f(x + w)} ${f(y + r)} C${f(x + w)} ${f(y + k)} ${f(x + w - k)} ${f(y)} ${f(x + w - r)} ${f(y)} Z`;
  },
  circle(cx, cy, r, hole = false) { return shape.ellipse(cx, cy, r, r, hole); },
  ellipse(cx, cy, rx, ry, hole = false) {
    const kx = rx * K, ky = ry * K;
    if (!hole) return `M${f(cx)} ${f(cy - ry)} C${f(cx + kx)} ${f(cy - ry)} ${f(cx + rx)} ${f(cy - ky)} ${f(cx + rx)} ${f(cy)} C${f(cx + rx)} ${f(cy + ky)} ${f(cx + kx)} ${f(cy + ry)} ${f(cx)} ${f(cy + ry)} C${f(cx - kx)} ${f(cy + ry)} ${f(cx - rx)} ${f(cy + ky)} ${f(cx - rx)} ${f(cy)} C${f(cx - rx)} ${f(cy - ky)} ${f(cx - kx)} ${f(cy - ry)} ${f(cx)} ${f(cy - ry)} Z`;
    return `M${f(cx)} ${f(cy - ry)} C${f(cx - kx)} ${f(cy - ry)} ${f(cx - rx)} ${f(cy - ky)} ${f(cx - rx)} ${f(cy)} C${f(cx - rx)} ${f(cy + ky)} ${f(cx - kx)} ${f(cy + ry)} ${f(cx)} ${f(cy + ry)} C${f(cx + kx)} ${f(cy + ry)} ${f(cx + rx)} ${f(cy + ky)} ${f(cx + rx)} ${f(cy)} C${f(cx + rx)} ${f(cy - ky)} ${f(cx + kx)} ${f(cy - ry)} ${f(cx)} ${f(cy - ry)} Z`;
  },
  ring(cx, cy, r, t) { return shape.circle(cx, cy, r) + ' ' + shape.circle(cx, cy, r - t, true); },
  // döndürülmüş dikdörtgen (merkez etrafında, derece)
  rotRect(cx, cy, w, h, deg, hole = false) {
    const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
    return shape.poly(pts, hole);
  },
  star(cx, cy, ro, ri, n = 5, rot = -90) {
    const pts = []; for (let i = 0; i < n * 2; i++) { const r = i % 2 ? ri : ro, a = (rot + i * 180 / n) * Math.PI / 180; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    return shape.poly(pts);
  },
  gear(cx, cy, ro, ri, teeth = 8, hole = 0) {
    const pts = [], step = Math.PI * 2 / teeth;
    for (let i = 0; i < teeth; i++) {
      const a = -Math.PI / 2 + i * step;
      for (const [t, r] of [[-0.3, ri], [-0.18, ro], [0.18, ro], [0.3, ri]]) pts.push([cx + Math.cos(a + t * step * 1.6) * r, cy + Math.sin(a + t * step * 1.6) * r]);
    }
    return shape.poly(pts) + (hole ? ' ' + shape.circle(cx, cy, hole, true) : '');
  },
};
const S = shape;

// ——— İkon kütüphanesi: hepsi bu uygulama için çizildi (lisans sorunu yok) ———
export const ICON_SECTORS = [
  { id: 'emlak', label: 'Emlak' }, { id: 'yemek', label: 'Yemek / kafe' }, { id: 'sanayi', label: 'Sanayi / servis' },
  { id: 'giyim', label: 'Giyim / butik' }, { id: 'galeri', label: 'Oto galeri' }, { id: 'genel', label: 'Genel' },
];
const heart = (cx, cy, s) => `M${f(cx)} ${f(cy + s * 0.9)} C${f(cx - s * 0.2)} ${f(cy + s * 0.72)} ${f(cx - s)} ${f(cy + s * 0.25)} ${f(cx - s)} ${f(cy - s * 0.25)} C${f(cx - s)} ${f(cy - s * 0.75)} ${f(cx - s * 0.5)} ${f(cy - s * 0.95)} ${f(cx - s * 0.25)} ${f(cy - s * 0.95)} C${f(cx - s * 0.05)} ${f(cy - s * 0.95)} ${f(cx)} ${f(cy - s * 0.75)} ${f(cx)} ${f(cy - s * 0.55)} C${f(cx)} ${f(cy - s * 0.75)} ${f(cx + s * 0.05)} ${f(cy - s * 0.95)} ${f(cx + s * 0.25)} ${f(cy - s * 0.95)} C${f(cx + s * 0.5)} ${f(cy - s * 0.95)} ${f(cx + s)} ${f(cy - s * 0.75)} ${f(cx + s)} ${f(cy - s * 0.25)} C${f(cx + s)} ${f(cy + s * 0.25)} ${f(cx + s * 0.2)} ${f(cy + s * 0.72)} ${f(cx)} ${f(cy + s * 0.9)} Z`;
const pin = (cx, top, r) => `M${f(cx)} ${f(top + r * 3)} C${f(cx - r * 0.35)} ${f(top + r * 2.45)} ${f(cx - r)} ${f(top + r * 1.7)} ${f(cx - r)} ${f(top + r)} C${f(cx - r)} ${f(top + r * 0.45)} ${f(cx - r * 0.55)} ${f(top)} ${f(cx)} ${f(top)} C${f(cx + r * 0.55)} ${f(top)} ${f(cx + r)} ${f(top + r * 0.45)} ${f(cx + r)} ${f(top + r)} C${f(cx + r)} ${f(top + r * 1.7)} ${f(cx + r * 0.35)} ${f(top + r * 2.45)} ${f(cx)} ${f(top + r * 3)} Z`;
const drop = (cx, top, r) => `M${f(cx)} ${f(top)} C${f(cx + r * 0.3)} ${f(top + r * 0.9)} ${f(cx + r)} ${f(top + r * 1.5)} ${f(cx + r)} ${f(top + r * 2.2)} C${f(cx + r)} ${f(top + r * 2.75)} ${f(cx + r * 0.55)} ${f(top + r * 3.2)} ${f(cx)} ${f(top + r * 3.2)} C${f(cx - r * 0.55)} ${f(top + r * 3.2)} ${f(cx - r)} ${f(top + r * 2.75)} ${f(cx - r)} ${f(top + r * 2.2)} C${f(cx - r)} ${f(top + r * 1.5)} ${f(cx - r * 0.3)} ${f(top + r * 0.9)} ${f(cx)} ${f(top)} Z`;
const leaf = (cx, cy, l, wd, deg = -45) => {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), T = (x, y) => `${f(cx + x * c - y * s)} ${f(cy + x * s + y * c)}`;
  return `M${T(-l / 2, 0)} C${T(-l / 4, -wd)} ${T(l / 4, -wd)} ${T(l / 2, 0)} C${T(l / 4, wd)} ${T(-l / 4, wd)} ${T(-l / 2, 0)} Z`;
};
const P = (...parts) => parts.join(' ');

export const ICONS = [
  // Emlak
  { id: 'ev', label: 'Ev', s: ['emlak'], d: P(S.poly([[50, 12], [90, 46], [82, 46], [82, 88], [18, 88], [18, 46], [10, 46]]), S.rrect(42, 60, 16, 28, 2, true)) },
  { id: 'ev-cati', label: 'Çatı', s: ['emlak'], d: P(S.poly([[50, 16], [94, 56], [84, 56], [50, 30], [16, 56], [6, 56]]), S.rect(26, 52, 12, 34), S.rect(62, 52, 12, 34), S.rect(26, 78, 48, 8)) },
  { id: 'ev-anahtar', label: 'Anahtarlı ev', s: ['emlak'], d: P(S.poly([[50, 12], [90, 46], [82, 46], [82, 88], [18, 88], [18, 46], [10, 46]]), S.circle(50, 58, 8, true), S.poly([[46, 62], [54, 62], [56, 78], [44, 78]], true)) },
  { id: 'bina', label: 'Bina', s: ['emlak'], d: P(S.rect(24, 10, 52, 80), ...[0, 1, 2, 3].flatMap(r => [0, 1, 2].map(c => S.rect(31 + c * 14, 18 + r * 14, 9, 9, true))), S.rect(43, 74, 14, 16, true)) },
  { id: 'villa', label: 'Villa', s: ['emlak'], d: P(S.poly([[34, 22], [62, 46], [56, 46], [56, 86], [12, 86], [12, 46], [6, 46]]), S.poly([[70, 38], [94, 58], [88, 58], [88, 86], [60, 86], [60, 58], [54, 58]]), S.rect(28, 64, 12, 22, true), S.rect(68, 64, 12, 10, true)) },
  { id: 'anahtar', label: 'Anahtar', s: ['emlak', 'galeri'], d: P(S.ring(30, 50, 18, 7), S.rect(46, 46, 46, 8), S.rect(78, 54, 7, 12), S.rect(66, 54, 7, 9)) },
  { id: 'konum', label: 'Konum', s: ['emlak', 'genel'], d: P(pin(50, 8, 28), S.circle(50, 36, 11, true)) },
  { id: 'kapi', label: 'Kapı', s: ['emlak'], d: P(S.rrect(28, 10, 44, 80, 4), S.rrect(35, 18, 30, 66, 2, true), S.circle(58, 52, 3.5)) },
  { id: 'arsa', label: 'Arsa', s: ['emlak'], d: P(S.poly([[8, 80], [36, 30], [52, 56], [64, 42], [92, 80]]), S.circle(74, 24, 8)) },
  { id: 'agac', label: 'Ağaç', s: ['emlak', 'genel'], d: P(S.circle(50, 38, 26), S.circle(32, 50, 16), S.circle(68, 50, 16), S.rect(45, 56, 10, 34)) },
  { id: 'olcu', label: 'Ölçü', s: ['emlak'], d: P(S.rect(10, 10, 80, 80), S.rect(20, 20, 60, 60, true), S.rotRect(50, 50, 62, 9, -45), S.poly([[24, 24], [46, 28], [28, 46]]), S.poly([[76, 76], [54, 72], [72, 54]])) },
  { id: 'yatak', label: 'Yatak', s: ['emlak'], d: P(S.rrect(6, 22, 10, 66, 3), S.rrect(16, 50, 78, 20, 4), S.rect(84, 70, 9, 16), S.rrect(20, 36, 26, 13, 6), S.rrect(48, 40, 44, 10, 4)) },
  { id: 'merdiven', label: 'Merdiven', s: ['emlak'], d: S.poly([[8, 92], [8, 74], [28, 74], [28, 56], [48, 56], [48, 38], [68, 38], [68, 20], [92, 20], [92, 92]]) },
  { id: 'banyo', label: 'Banyo', s: ['emlak'], d: P(`M8 48 L92 48 L92 58 C92 72 82 80 68 80 L32 80 C18 80 8 72 8 58 Z`, S.rect(20, 80, 8, 10), S.rect(72, 80, 8, 10), S.rect(14, 18, 8, 30), S.rrect(14, 14, 26, 8, 4), S.rect(32, 22, 6, 8)) },
  { id: 'balkon', label: 'Balkon', s: ['emlak'], d: P(S.rrect(30, 6, 40, 34, 4), S.rrect(36, 12, 28, 28, 2, true), S.rect(6, 46, 88, 9), S.rect(6, 82, 88, 9), ...[0, 1, 2, 3, 4, 5].map(i => S.rect(10 + i * 15.2, 55, 6, 27))) },
  { id: 'havuz', label: 'Havuz', s: ['emlak', 'genel'], d: P(`M6 30 C18 20 30 20 42 30 C54 40 66 40 78 30 C84 25 90 23 94 23 L94 39 C90 39 84 41 78 46 C66 56 54 56 42 46 C30 36 18 36 6 46 Z`, `M6 62 C18 52 30 52 42 62 C54 72 66 72 78 62 C84 57 90 55 94 55 L94 71 C90 71 84 73 78 78 C66 88 54 88 42 78 C30 68 18 68 6 78 Z`) },
  { id: 'otopark', label: 'Otopark', s: ['emlak', 'galeri'], d: P(S.rrect(8, 8, 84, 84, 16), `M34 78 L48 78 L48 60 L58 60 C72 60 78 51 78 41 C78 31 72 22 58 22 L34 22 Z`, S.rect(48, 34, 9, 14)) },
  { id: 'ahize', label: 'Telefon ahizesi', s: ['genel', 'emlak'], d: `M22 8 C14 8 8 14 8 22 C8 60 40 92 78 92 C86 92 92 86 92 78 L92 68 C92 64 89 61 85 60 L70 56 C66 55 62 57 60 60 L56 66 C44 60 40 56 34 44 L40 40 C43 38 45 34 44 30 L40 15 C39 11 36 8 32 8 Z` },
  { id: 'kure', label: 'Web', s: ['genel'], d: P(S.ring(50, 50, 42, 7), S.ellipse(50, 50, 21, 42), S.ellipse(50, 50, 14, 35, true), S.rect(10, 46, 80, 7), S.rect(16, 26, 68, 6), S.rect(16, 68, 68, 6)) },
  // Yemek
  { id: 'catal-bicak', label: 'Çatal bıçak', s: ['yemek'], d: P(S.rect(24, 10, 4, 26), S.rect(31, 10, 4, 26), S.rect(38, 10, 4, 26), S.rrect(24, 32, 18, 10, 4), S.rrect(29, 40, 8, 50, 3), `M66 10 C78 14 80 34 76 52 L74 52 L74 90 L66 90 Z`) },
  { id: 'kahve', label: 'Kahve', s: ['yemek'], d: P(S.rrect(16, 38, 52, 44, 10), S.ring(72, 56, 14, 6), S.rrect(10, 84, 64, 6, 3), S.rrect(28, 14, 5, 18, 2.5), S.rrect(40, 10, 5, 22, 2.5), S.rrect(52, 14, 5, 18, 2.5)) },
  { id: 'sef', label: 'Şef şapkası', s: ['yemek'], d: P(S.circle(32, 40, 16), S.circle(50, 30, 20), S.circle(68, 40, 16), S.rect(28, 44, 44, 28), S.rrect(28, 74, 44, 14, 3)) },
  { id: 'pizza', label: 'Pizza', s: ['yemek'], d: P(`M12 22 C36 10 64 10 88 22 L50 92 Z`, S.circle(40, 34, 6, true), S.circle(60, 40, 5, true), S.circle(48, 58, 5, true)) },
  { id: 'burger', label: 'Burger', s: ['yemek'], d: P(`M14 44 C14 22 86 22 86 44 Z`, S.rrect(10, 48, 80, 8, 4), S.rrect(14, 60, 72, 10, 4), `M14 74 L86 74 C86 86 78 88 70 88 L30 88 C22 88 14 86 14 74 Z`) },
  { id: 'kasik', label: 'Kaşık', s: ['yemek'], d: P(S.ellipse(50, 26, 14, 18), S.rrect(46, 40, 8, 52, 4)) },
  { id: 'dondurma', label: 'Dondurma', s: ['yemek'], d: P(S.circle(50, 32, 22), S.poly([[30, 46], [70, 46], [50, 94]])) },
  { id: 'tabak', label: 'Tabak', s: ['yemek'], d: P(S.ring(50, 52, 34, 6), S.circle(50, 52, 20), S.rrect(6, 20, 4, 64, 2), S.rrect(90, 20, 4, 64, 2)) },
  // Sanayi / servis
  { id: 'disli', label: 'Dişli', s: ['sanayi', 'galeri'], d: S.gear(50, 50, 42, 32, 9, 13) },
  { id: 'simsek', label: 'Şimşek', s: ['sanayi'], d: S.poly([[58, 6], [20, 56], [46, 56], [38, 94], [80, 40], [54, 40]]) },
  { id: 'cekic', label: 'Çekiç', s: ['sanayi'], d: P(S.rotRect(42, 30, 46, 18, -45), S.rotRect(60, 64, 10, 52, -45)) },
  { id: 'anahtar-alet', label: 'İngiliz anahtarı', s: ['sanayi', 'galeri'], d: P(S.circle(30, 30, 20), S.rotRect(30, 30, 14, 24, -45, true), S.rotRect(60, 60, 14, 50, -45), S.circle(82, 82, 9)) },
  { id: 'kalkan', label: 'Kalkan', s: ['sanayi', 'genel'], d: P(`M50 8 L86 20 L86 46 C86 70 70 86 50 94 C30 86 14 70 14 46 L14 20 Z`, S.poly([[34, 50], [44, 60], [66, 38], [71, 43], [44, 70], [29, 55]], true)) },
  { id: 'fabrika', label: 'Fabrika', s: ['sanayi'], d: P(S.poly([[8, 90], [8, 48], [30, 36], [30, 48], [52, 36], [52, 48], [74, 36], [74, 14], [88, 14], [88, 90]]), S.rect(20, 62, 10, 10, true), S.rect(40, 62, 10, 10, true), S.rect(60, 62, 10, 10, true)) },
  { id: 'damla', label: 'Damla', s: ['sanayi', 'genel'], d: drop(50, 10, 28) },
  // Giyim / butik
  { id: 'tisort', label: 'Tişört', s: ['giyim'], d: S.poly([[36, 12], [42, 18], [58, 18], [64, 12], [90, 26], [80, 44], [70, 38], [70, 90], [30, 90], [30, 38], [20, 44], [10, 26]]) },
  { id: 'aski', label: 'Askı', s: ['giyim'], d: P(S.poly([[50, 34], [92, 70], [92, 78], [8, 78], [8, 70]]), S.poly([[50, 44], [18, 70], [82, 70]], true), S.rect(48, 22, 4, 14), S.ring(50, 18, 8, 4)) },
  { id: 'makas', label: 'Makas', s: ['giyim'], d: P(S.ring(26, 74, 14, 5), S.ring(74, 74, 14, 5), S.poly([[34, 62], [60, 8], [66, 10], [42, 66]]), S.poly([[66, 62], [40, 8], [34, 10], [58, 66]])) },
  { id: 'elmas', label: 'Elmas', s: ['giyim', 'genel'], d: P(S.poly([[24, 18], [76, 18], [94, 40], [50, 90], [6, 40]]), S.poly([[30, 40], [70, 40], [50, 76]], true)) },
  { id: 'tac', label: 'Taç', s: ['giyim', 'genel'], d: P(S.poly([[10, 30], [32, 54], [50, 22], [68, 54], [90, 30], [82, 78], [18, 78]]), S.rrect(18, 82, 64, 8, 2)) },
  { id: 'canta', label: 'Çanta', s: ['giyim'], d: P(S.rrect(14, 36, 72, 54, 8), `M34 36 L34 28 C34 12 66 12 66 28 L66 36 L58 36 L58 28 C58 20 42 20 42 28 L42 36 Z`) },
  { id: 'gozluk', label: 'Gözlük', s: ['giyim'], d: P(S.ring(28, 54, 18, 6), S.ring(72, 54, 18, 6), S.rect(44, 48, 12, 5)) },
  // Oto galeri
  { id: 'araba', label: 'Araba', s: ['galeri'], d: P(`M8 66 L8 54 C8 48 12 46 18 45 L30 30 C33 26 36 25 40 25 L62 25 C66 25 69 27 72 30 L84 44 C90 45 92 48 92 54 L92 66 Z`, S.poly([[34, 44], [40, 33], [50, 33], [50, 44]], true), S.poly([[55, 44], [55, 33], [64, 33], [72, 44]], true), S.circle(28, 68, 11), S.circle(72, 68, 11), S.circle(28, 68, 5, true), S.circle(72, 68, 5, true)) },
  { id: 'direksiyon', label: 'Direksiyon', s: ['galeri'], d: P(S.ring(50, 50, 40, 9), S.circle(50, 50, 10), S.rect(12, 46, 30, 8), S.rect(58, 46, 30, 8), S.rect(46, 58, 8, 30)) },
  { id: 'lastik', label: 'Lastik', s: ['galeri'], d: P(S.ring(50, 50, 42, 14), S.ring(50, 50, 22, 5), S.circle(50, 50, 6)) },
  { id: 'gosterge', label: 'Hız göstergesi', s: ['galeri'], d: P(`M8 70 C8 34 30 14 50 14 C70 14 92 34 92 70 L80 70 C80 42 66 26 50 26 C34 26 20 42 20 70 Z`, S.rotRect(60, 54, 6, 34, 40), S.circle(50, 66, 7)) },
  { id: 'bayrak', label: 'Yarış bayrağı', s: ['galeri'], d: P(S.rect(14, 10, 6, 82), ...[0, 1, 2, 3].flatMap(r => [0, 1, 2, 3].filter(c => (r + c) % 2 === 0).map(c => S.rect(20 + c * 17, 12 + r * 12, 17, 12)))) },
  { id: 'pompa', label: 'Yakıt', s: ['galeri', 'sanayi'], d: P(S.rrect(14, 10, 46, 82, 6), S.rrect(22, 20, 30, 24, 2, true), S.rect(60, 26, 12, 8), S.rrect(70, 26, 9, 50, 4.5), S.rrect(60, 70, 19, 7, 3.5), S.rect(8, 86, 58, 6)) },
  { id: 'vites', label: 'Vites', s: ['galeri'], d: P(S.circle(50, 22, 15), S.rect(45, 34, 10, 40), S.rrect(24, 74, 52, 16, 5)) },
  { id: 'takvim', label: 'Takvim', s: ['genel', 'galeri'], d: P(S.rrect(10, 16, 80, 76, 8), S.rect(18, 38, 64, 46, true), S.rect(24, 46, 12, 10), S.rect(44, 46, 12, 10), S.rect(64, 46, 12, 10), S.rect(24, 64, 12, 10), S.rect(44, 64, 12, 10), S.rrect(26, 6, 9, 20, 4), S.rrect(65, 6, 9, 20, 4)) },
  { id: 'saat', label: 'Saat', s: ['genel', 'yemek'], d: P(S.ring(50, 50, 42, 8), S.rrect(46, 20, 8, 34, 4), S.rrect(46, 46, 28, 8, 4)) },
  { id: 'kurye', label: 'Kurye', s: ['yemek', 'genel'], d: P(S.ring(22, 74, 14, 6), S.ring(78, 74, 14, 6), `M22 60 L40 60 L48 44 L70 44 L76 60 L84 62 L80 66 L30 66 Z`, S.rect(56, 24, 30, 22), S.rrect(36, 30, 14, 8, 4)) },
  { id: 'etiket', label: 'Fiyat etiketi', s: ['genel', 'giyim'], d: P(S.poly([[6, 50], [36, 14], [94, 14], [94, 86], [36, 86]]), S.circle(34, 50, 8, true)) },
  // Genel
  { id: 'yildiz', label: 'Yıldız', s: ['genel'], d: S.star(50, 52, 44, 18) },
  { id: 'kalp', label: 'Kalp', s: ['genel'], d: heart(50, 50, 42) },
  { id: 'yaprak', label: 'Yaprak', s: ['genel', 'yemek'], d: P(leaf(50, 50, 84, 30), S.rotRect(50, 50, 70, 3, -45, true)) },
  { id: 'gunes', label: 'Güneş', s: ['genel'], d: P(S.circle(50, 50, 20), ...Array.from({ length: 8 }, (_, i) => S.rotRect(50 + Math.cos(i * Math.PI / 4) * 34, 50 + Math.sin(i * Math.PI / 4) * 34, 12, 5, i * 45))) },
  { id: 'dag', label: 'Dağ', s: ['genel', 'emlak'], d: P(S.poly([[4, 86], [36, 26], [52, 54], [64, 40], [96, 86]]), S.poly([[36, 26], [44, 41], [36, 38], [29, 40]], true)) },
  { id: 'dalga', label: 'Dalga', s: ['genel'], d: `M6 52 C18 38 30 38 42 52 C54 66 66 66 78 52 C84 45 90 42 94 42 L94 56 C90 56 86 58 80 64 C66 78 52 78 38 64 C28 54 18 54 6 66 Z` },
  { id: 'telefon', label: 'Telefon', s: ['genel'], d: P(S.rrect(28, 6, 44, 88, 8), S.rrect(33, 16, 34, 62, 2, true), S.circle(50, 86, 3.5, true)) },
  { id: 'altigen', label: 'Altıgen', s: ['genel'], d: S.poly(Array.from({ length: 6 }, (_, i) => [50 + Math.cos((i * 60 - 90) * Math.PI / 180) * 44, 50 + Math.sin((i * 60 - 90) * Math.PI / 180) * 44])) },
  { id: 'kamera', label: 'Sosyal medya', s: ['genel'], d: P(S.rrect(10, 10, 80, 80, 24), S.rrect(18, 18, 64, 64, 17, true), S.circle(50, 50, 19), S.circle(50, 50, 12, true), S.circle(70, 30, 5)) },
  { id: 'zarf', label: 'E-posta', s: ['genel'], d: P(S.rrect(8, 20, 84, 60, 8), S.poly([[16, 28], [84, 28], [50, 56]], true)) },
  { id: 'onay', label: 'Onay', s: ['genel'], d: P(S.circle(50, 50, 44), S.poly([[28, 50], [42, 64], [72, 34], [78, 40], [42, 76], [22, 56]], true)) },
  // 0.20: mahalle, kampanya ve bilgi ikonları
  { id: 'okul', label: 'Okul', s: ['emlak', 'genel'], d: P(S.poly([[50, 8], [92, 30], [92, 38], [8, 38], [8, 30]]), S.rect(14, 42, 72, 46), S.rect(22, 50, 12, 12, true), S.rect(66, 50, 12, 12, true), S.rect(42, 62, 16, 26, true), S.rect(48, 16, 4, 10, true)) },
  { id: 'market', label: 'Market', s: ['emlak', 'genel', 'yemek'], d: P(S.poly([[6, 18], [20, 18], [30, 62], [80, 62], [90, 30], [26, 30], [24, 24], [96, 24], [84, 70], [24, 70], [14, 26], [6, 26]]), S.circle(32, 82, 7), S.circle(76, 82, 7)) },
  { id: 'otobus', label: 'Ulaşım', s: ['emlak', 'genel'], d: P(S.rrect(16, 8, 68, 74, 12), S.rect(24, 20, 52, 28, true), S.circle(30, 64, 6, true), S.circle(70, 64, 6, true), S.rrect(22, 80, 12, 12, 3), S.rrect(66, 80, 12, 12, 3)) },
  { id: 'hastane', label: 'Hastane', s: ['emlak', 'genel'], d: P(S.rrect(8, 8, 84, 84, 18), S.poly([[40, 22], [60, 22], [60, 40], [78, 40], [78, 60], [60, 60], [60, 78], [40, 78], [40, 60], [22, 60], [22, 40], [40, 40]], true)) },
  { id: 'kart', label: 'Kart / taksit', s: ['genel', 'giyim', 'galeri'], d: P(S.rrect(6, 20, 88, 60, 9), S.rect(6, 32, 88, 12, true), S.rrect(16, 58, 28, 8, 3, true)) },
  { id: 'soru', label: 'Soru', s: ['genel'], d: P(S.circle(50, 50, 44), `M44 38 C44 31 46 27 51 27 C55 27 58 30 58 34 C58 37 56 39 52 42 C47 46 46 50 46 58 L54 58 C54 52 54 50 56 48 C60 45 66 42 66 34 C66 26 60 20 51 20 C44 20 36 26 36 38 Z`, S.circle(50, 70, 5.5, true)) },
  { id: 'bilgi', label: 'Bilgi', s: ['genel'], d: P(S.circle(50, 50, 44), S.circle(50, 28, 6, true), S.rrect(44, 40, 12, 36, 4, true)) },
  { id: 'megafon', label: 'Duyuru', s: ['genel'], d: P(S.poly([[10, 40], [30, 40], [74, 14], [74, 86], [30, 60], [10, 60]]), S.rrect(80, 42, 12, 16, 4), S.poly([[30, 62], [42, 62], [48, 88], [36, 88]])) },
  { id: 'ampul', label: 'Fikir / ipucu', s: ['genel'], d: P(`M50 6 C70 6 84 21 84 40 C84 53 76 61 70 68 C66 72 64 75 64 80 L36 80 C36 75 34 72 30 68 C24 61 16 53 16 40 C16 21 30 6 50 6 Z`, S.rrect(36, 84, 28, 6, 3), S.rrect(40, 92, 20, 5, 2.5)) },
  { id: 'kupa', label: 'Kupa / başarı', s: ['genel'], d: P(`M26 10 L74 10 L74 34 C74 50 64 60 50 60 C36 60 26 50 26 34 Z`, S.ring(20, 28, 12, 5), S.ring(80, 28, 12, 5), S.rect(45, 58, 10, 18), S.rrect(30, 76, 40, 14, 4)) },
  { id: 'hediye', label: 'Hediye', s: ['genel', 'giyim'], d: P(S.rect(10, 34, 80, 16), S.rect(16, 50, 68, 42), S.rect(44, 34, 12, 58, true), `M50 34 C40 34 26 30 26 22 C26 12 40 14 50 32 C60 14 74 12 74 22 C74 30 60 34 50 34 Z`) },
  { id: 'yuzde', label: 'Yüzde / indirim', s: ['genel', 'giyim', 'yemek'], d: P(S.ring(28, 28, 16, 7), S.ring(72, 72, 16, 7), S.rotRect(50, 50, 96, 9, -45)) },
  { id: 'pusula', label: 'Yön / cephe', s: ['emlak', 'genel'], d: P(S.ring(50, 50, 44, 7), S.poly([[50, 14], [60, 50], [40, 50]]), S.poly([[40, 50], [60, 50], [50, 86]]), S.circle(50, 50, 5, true)) },
  { id: 'park', label: 'Park / yeşil alan', s: ['emlak', 'genel'], d: P(S.circle(30, 40, 18), S.circle(66, 34, 22), S.rect(27, 52, 6, 30), S.rect(63, 52, 6, 30), S.rrect(6, 82, 88, 8, 4)) },
  { id: 'cami', label: 'Cami', s: ['emlak'], d: P(`M24 56 C24 36 36 26 50 22 C64 26 76 36 76 56 Z`, S.rect(20, 56, 60, 34), S.rect(44, 70, 12, 20, true), S.rect(84, 26, 8, 64), S.poly([[84, 26], [88, 10], [92, 26]]), S.rect(48, 10, 4, 12)) },
  { id: 'deniz', label: 'Deniz', s: ['emlak', 'genel'], d: P(S.circle(70, 26, 12), `M4 56 C16 46 28 46 40 56 C52 66 64 66 76 56 C84 50 90 48 96 50 L96 60 C90 58 84 60 76 66 C64 76 52 76 40 66 C28 56 16 56 4 66 Z`, `M4 76 C16 66 28 66 40 76 C52 86 64 86 76 76 C84 70 90 68 96 70 L96 80 C90 78 84 80 76 86 C64 96 52 96 40 86 C28 76 16 76 4 86 Z`) },
];
// Ek ikonlar (icons2.js): aynı kimlik iki kez olmasın
for (const ic of ICONS2) if (!ICONS.some(o => o.id === ic.id)) ICONS.push(ic);
export const iconById = id => ICONS.find(i => i.id === id) || null;
export const iconsFor = sector => {
  const own = ICONS.filter(i => i.s.includes(sector)), rest = ICONS.filter(i => !i.s.includes(sector));
  return [...own, ...rest];
};

// ——— Logo taslakları (kurala dayalı, yapay zekasız) ———
export const initialsOf = name => {
  const w = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!w.length) return 'L';
  const up = s => s.toLocaleUpperCase('tr-TR');
  return w.length === 1 ? up(w[0].slice(0, 2)) : up(w[0][0] + w[1][0]);
};
const SECTOR_FONTS = {
  emlak: [['Montserrat', 800], ['Playfair Display', 700], ['Cormorant Garamond', 700], ['Manrope', 800], ['DM Serif Display', 400], ['Outfit', 700]],
  yemek: [['Bebas Neue', 400], ['Pacifico', 400], ['Poppins', 800], ['Righteous', 400], ['Lobster', 400], ['Fraunces', 800]],
  sanayi: [['Oswald', 700], ['Russo One', 400], ['Archivo Black', 400], ['Barlow Condensed', 800], ['Chakra Petch', 700], ['Teko', 600]],
  giyim: [['Playfair Display', 700], ['Bodoni Moda', 700], ['Syne', 700], ['Cormorant Garamond', 600], ['Outfit', 300], ['Great Vibes', 400]],
  galeri: [['Saira Condensed', 800], ['Michroma', 400], ['Audiowide', 400], ['Exo 2', 800], ['Oxanium', 700], ['Russo One', 400]],
  genel: [['Montserrat', 800], ['Inter', 800], ['Playfair Display', 700], ['Space Grotesk', 700], ['Poppins', 700], ['Fraunces', 700]],
};
const SUB_FONT = { emlak: ['Montserrat', 500], yemek: ['Poppins', 500], sanayi: ['Inter', 600], giyim: ['Outfit', 400], galeri: ['Exo 2', 500], genel: ['Inter', 500] };
export const LOGO_LAYOUTS = ['side', 'stack', 'badge', 'frame', 'word', 'mono', 'emblem', 'band'];

// Yazının tek satırda kutuya sığacağı boyut (measure: (font, weight, size, text) → genişlik)
function fitSize(measure, font, weight, text, maxW, maxSize, tracking = 0) {
  const s0 = 100, w0 = measure(font, weight, s0, text) + (tracking / 1000) * s0 * Math.max(0, [...text].length - 1);
  return Math.max(10, Math.min(maxSize, w0 > 0 ? (s0 * maxW) / w0 : maxSize));
}

// Her taslak: { id, layout, font, icon, w, h, layers: [katman özellikleri] } (id'siz; UI oluşturur)
export function logoDrafts({ name = 'Firma', slogan = '', sector = 'genel', colors = {}, measure, count = 24, W = 2000, H = 2000 } = {}) {
  const C = { primary: colors.primary || '#1f3a5f', secondary: colors.secondary || colors.accent || '#c8a25a', dark: colors.dark || '#16181d' };
  const fonts = SECTOR_FONTS[sector] || SECTOR_FONTS.genel, sub = SUB_FONT[sector] || SUB_FONT.genel;
  const icons = iconsFor(sector).filter(i => i.s.includes(sector)).slice(0, 8);
  const pool = icons.length ? icons : ICONS.slice(-8);
  const ms = measure || ((font, weight, size, t) => [...t].length * size * 0.6);
  const upper = s => s.toLocaleUpperCase('tr-TR');
  const out = [];
  const text = (t, font, weight, size, x, y, color, extra = {}) => ({ type: 'text', name: extra.name || 'Yazı', text: t, font, weight, size: Math.round(size), x, y, w: Math.round(extra.w || W * 0.92), h: Math.round(size * 1.2), lineHeight: 1.15, align: 'center', fill: { type: 'solid', color, color2: color, angle: 90 }, tracking: extra.tracking || 0, upper: false, italic: false, ...extra.props });
  const icon = (ic, x, y, s, color) => ({ type: 'shape', kind: 'path', name: 'İkon: ' + ic.label, d: ic.d, vb: [100, 100], x, y, w: Math.round(s), h: Math.round(s), fill: { on: true, type: 'solid', color, color2: color, angle: 90 }, stroke: { on: false, color, width: 0 } });
  const shp = (kind, x, y, w, h, fill, stroke, extra = {}) => ({ type: 'shape', kind, name: extra.name || 'Şekil', x, y, w: Math.round(w), h: Math.round(h), radius: extra.radius || 0, fill: fill ? { on: true, type: 'solid', color: fill, color2: fill, angle: 90 } : { on: false, type: 'solid', color: '#000000', color2: '#000000', angle: 90 }, stroke: stroke ? { on: true, color: stroke.color, width: Math.round(stroke.width) } : { on: false, color: '#000000', width: 0 } });
  const cx = W / 2, cy = H / 2;
  for (let i = 0; i < count; i++) {
    const layout = LOGO_LAYOUTS[i % LOGO_LAYOUTS.length], [font, weight] = fonts[(i + Math.floor(i / LOGO_LAYOUTS.length)) % fonts.length];
    const ic = pool[(i * 3 + Math.floor(i / LOGO_LAYOUTS.length)) % pool.length];
    const swap = Math.floor(i / LOGO_LAYOUTS.length) % 2 === 1; // ikinci turda renkler yer değiştirir
    const c1 = swap ? C.dark : C.primary, c2 = C.secondary;
    const L = [];
    const nm = layout === 'band' || layout === 'emblem' ? upper(name) : name;
    const subT = slogan ? upper(slogan) : '';
    switch (layout) {
      case 'side': {
        const is = W * 0.2, gap = W * 0.04, maxW = W * 0.84 - is - gap;
        const s = fitSize(ms, font, weight, nm, maxW, H * 0.16), tw = ms(font, weight, s, nm), total = is + gap + Math.min(tw, maxW);
        const x0 = cx - total / 2, tx = x0 + is + gap + Math.min(tw, maxW) / 2;
        L.push(icon(ic, x0 + is / 2, cy, is, c2));
        L.push({ ...text(nm, font, weight, s, tx, subT ? cy - s * 0.28 : cy, c1, { name: 'Firma adı' }), w: Math.round(Math.min(tw, maxW) * 1.08) });
        if (subT) { const ss = Math.min(s * 0.3, fitSize(ms, sub[0], sub[1], subT, Math.min(tw, maxW), s * 0.3, 200)); L.push({ ...text(subT, sub[0], sub[1], ss, tx, cy + s * 0.55, c1, { name: 'Slogan', tracking: 200 }), w: Math.round(Math.min(tw, maxW) * 1.1) }); }
        break;
      }
      case 'stack': {
        const is = W * 0.3, s = fitSize(ms, font, weight, nm, W * 0.82, H * 0.15);
        L.push(icon(ic, cx, cy - is * 0.55, is, c2));
        L.push(text(nm, font, weight, s, cx, cy + is * 0.12 + s * 0.4, c1, { name: 'Firma adı' }));
        if (subT) L.push(text(subT, sub[0], sub[1], Math.min(s * 0.3, fitSize(ms, sub[0], sub[1], subT, W * 0.7, s * 0.3, 250)), cx, cy + is * 0.12 + s * 1.15, c1, { name: 'Slogan', tracking: 250 }));
        break;
      }
      case 'badge': {
        const r = W * 0.36, s = fitSize(ms, font, weight, nm, W * 0.84, H * 0.12);
        L.push(shp('ellipse', cx, cy - H * 0.08, r, r, c1, null, { name: 'Rozet' }));
        L.push(icon(ic, cx, cy - H * 0.08, r * 0.56, '#ffffff'));
        L.push(text(nm, font, weight, s, cx, cy - H * 0.08 + r / 2 + s * 0.85, c1, { name: 'Firma adı' }));
        if (subT) L.push(text(subT, sub[0], sub[1], Math.min(s * 0.32, fitSize(ms, sub[0], sub[1], subT, W * 0.7, s * 0.32, 250)), cx, cy - H * 0.08 + r / 2 + s * 1.6, c2, { name: 'Slogan', tracking: 250 }));
        break;
      }
      case 'frame': {
        const bs = W * 0.24, ini = initialsOf(name), gap = W * 0.04, maxW = W * 0.84 - bs - gap;
        const s = fitSize(ms, font, weight, nm, maxW, H * 0.13), tw = Math.min(ms(font, weight, s, nm), maxW), x0 = cx - (bs + gap + tw) / 2;
        L.push(shp('rect', x0 + bs / 2, cy, bs, bs, c1, null, { name: 'Çerçeve', radius: bs * 0.18 }));
        L.push(text(ini, font, weight, fitSize(ms, font, weight, ini, bs * 0.7, bs * 0.62), x0 + bs / 2, cy, '#ffffff', { name: 'Baş harfler', w: bs * 0.92 }));
        L.push({ ...text(nm, font, weight, s, x0 + bs + gap + tw / 2, subT ? cy - s * 0.28 : cy, c1, { name: 'Firma adı' }), w: Math.round(tw * 1.08) });
        if (subT) L.push({ ...text(subT, sub[0], sub[1], Math.min(s * 0.3, fitSize(ms, sub[0], sub[1], subT, tw, s * 0.3, 200)), x0 + bs + gap + tw / 2, cy + s * 0.55, c2, { name: 'Slogan', tracking: 200 }), w: Math.round(tw * 1.1) });
        break;
      }
      case 'word': {
        const s = fitSize(ms, font, weight, nm, W * 0.86, H * 0.2), tw = Math.min(ms(font, weight, s, nm), W * 0.86);
        L.push(text(nm, font, weight, s, cx, cy - s * 0.15, c1, { name: 'Firma adı' }));
        L.push(shp('rect', cx, cy + s * 0.55, tw * 0.35, Math.max(10, s * 0.07), c2, null, { name: 'Vurgu çizgisi', radius: s * 0.04 }));
        if (subT) L.push(text(subT, sub[0], sub[1], Math.min(s * 0.24, fitSize(ms, sub[0], sub[1], subT, tw, s * 0.24, 300)), cx, cy + s * 0.95, c1, { name: 'Slogan', tracking: 300 }));
        break;
      }
      case 'mono': {
        const r = W * 0.5, ini = initialsOf(name);
        L.push(shp('ellipse', cx, cy - H * 0.06, r, r, null, { color: c1, width: W * 0.018 }, { name: 'Halka' }));
        L.push(text(ini, font, weight, fitSize(ms, font, weight, ini, r * 0.6, r * 0.5), cx, cy - H * 0.06, c1, { name: 'Baş harfler' }));
        const s = fitSize(ms, sub[0], 700, upper(name), W * 0.8, H * 0.07, 300);
        L.push(text(upper(name), sub[0], 700, s, cx, cy - H * 0.06 + r / 2 + s * 1.2, c1, { name: 'Firma adı', tracking: 300 }));
        if (subT) L.push(text(subT, sub[0], sub[1], s * 0.6, cx, cy - H * 0.06 + r / 2 + s * 2.3, c2, { name: 'Slogan', tracking: 300 }));
        break;
      }
      case 'emblem': {
        const r = W * 0.46, s = fitSize(ms, font, weight, nm, W * 0.84, H * 0.11, 120);
        L.push(shp('ellipse', cx, cy - H * 0.08, r, r, null, { color: c2, width: W * 0.012 }, { name: 'Dış halka' }));
        L.push(shp('ellipse', cx, cy - H * 0.08, r * 0.86, r * 0.86, c1, null, { name: 'Amblem' }));
        L.push(icon(ic, cx, cy - H * 0.08, r * 0.46, '#ffffff'));
        L.push(text(nm, font, weight, s, cx, cy - H * 0.08 + r / 2 + s * 0.95, c1, { name: 'Firma adı', tracking: 120 }));
        if (subT) L.push(text(subT, sub[0], sub[1], Math.min(s * 0.3, fitSize(ms, sub[0], sub[1], subT, W * 0.7, s * 0.3, 250)), cx, cy - H * 0.08 + r / 2 + s * 1.7, c2, { name: 'Slogan', tracking: 250 }));
        break;
      }
      case 'band': {
        const s = fitSize(ms, font, weight, nm, W * 0.8, H * 0.14, 60), bh = s * (subT ? 2.1 : 1.6);
        L.push(icon(ic, cx, cy - bh / 2 - W * 0.13, W * 0.18, c1));
        L.push(shp('rect', cx, cy, W * 0.9, bh, c1, null, { name: 'Şerit', radius: bh * 0.12 }));
        L.push(text(nm, font, weight, s, cx, subT ? cy - s * 0.3 : cy, '#ffffff', { name: 'Firma adı', tracking: 60 }));
        if (subT) L.push(text(subT, sub[0], sub[1], Math.min(s * 0.3, fitSize(ms, sub[0], sub[1], subT, W * 0.75, s * 0.3, 250)), cx, cy + s * 0.55, c2, { name: 'Slogan', tracking: 250 }));
        break;
      }
    }
    out.push({ id: `${layout}-${i}`, layout, font, icon: ic.id, w: W, h: H, layers: L });
  }
  return out;
}

// ——— Eski logoyu vektöre çevirme (Image Trace benzeri) ———
const lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
const hex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');

// Basit k-ortalamalar (deterministik başlangıç: en uzak nokta seçimi)
export function kmeans(samples, k, iters = 10) {
  const n = samples.length / 3;
  if (!n) return [];
  const cents = [[samples[0], samples[1], samples[2]]];
  const d2 = new Float64Array(n).fill(Infinity);
  while (cents.length < k) {
    const c = cents[cents.length - 1]; let best = -1, bd = -1;
    for (let i = 0; i < n; i++) {
      const dr = samples[i * 3] - c[0], dg = samples[i * 3 + 1] - c[1], db = samples[i * 3 + 2] - c[2];
      d2[i] = Math.min(d2[i], dr * dr + dg * dg + db * db);
      if (d2[i] > bd) { bd = d2[i]; best = i; }
    }
    if (bd <= 1) break;
    cents.push([samples[best * 3], samples[best * 3 + 1], samples[best * 3 + 2]]);
  }
  const acc = cents.map(() => [0, 0, 0, 0]);
  for (let it = 0; it < iters; it++) {
    for (const a of acc) a.fill(0);
    for (let i = 0; i < n; i++) {
      const r = samples[i * 3], g = samples[i * 3 + 1], b = samples[i * 3 + 2];
      let bi = 0, bd = Infinity;
      for (let c = 0; c < cents.length; c++) { const q = cents[c], d = (r - q[0]) ** 2 + (g - q[1]) ** 2 + (b - q[2]) ** 2; if (d < bd) { bd = d; bi = c; } }
      const a = acc[bi]; a[0] += r; a[1] += g; a[2] += b; a[3]++;
    }
    for (let c = 0; c < cents.length; c++) if (acc[c][3]) cents[c] = [acc[c][0] / acc[c][3], acc[c][1] / acc[c][3], acc[c][2] / acc[c][3]];
  }
  return cents;
}

// Etiket haritasından ikili maske kenarları boyunca kapalı döngüler (dolu taraf sağda → dış saat yönü, delik ters)
export function traceLoops(mask, w, h) {
  const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x];
  const W1 = w + 1, out = new Map(); // köşe → giden kenarlar
  const add = (x0, y0, x1, y1) => { const k = y0 * W1 + x0; let a = out.get(k); if (!a) out.set(k, a = []); a.push([x1, y1]); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mask[y * w + x]) continue;
    if (!at(x, y - 1)) add(x, y, x + 1, y);
    if (!at(x + 1, y)) add(x + 1, y, x + 1, y + 1);
    if (!at(x, y + 1)) add(x + 1, y + 1, x, y + 1);
    if (!at(x - 1, y)) add(x, y + 1, x, y);
  }
  const loops = [];
  for (const [k0, list0] of out) {
    while (list0.length) {
      const pts = [];
      let cx = k0 % W1, cy = (k0 / W1) | 0, px = 0, py = 0, first = true, guard = 0;
      for (;;) {
        const k = cy * W1 + cx, list = out.get(k);
        if (!list || !list.length) break;
        let pick = 0;
        if (list.length > 1 && !first) { // eyer noktası: sağa dönüşü seç (tutarlı ayrım)
          const dx = cx - px, dy = cy - py;
          let best = -Infinity;
          list.forEach(([nx, ny], i) => { const ex = nx - cx, ey = ny - cy, cross = dx * ey - dy * ex; if (cross > best) { best = cross; pick = i; } });
        }
        const [nx, ny] = list.splice(pick, 1)[0];
        pts.push([cx, cy]); px = cx; py = cy; cx = nx; cy = ny; first = false;
        if (cx === k0 % W1 && cy === ((k0 / W1) | 0)) break;
        if (++guard > 4 * w * h + 8) break;
      }
      if (pts.length >= 4) loops.push(pts);
    }
  }
  return loops;
}

export const loopArea = pts => { let a = 0; for (let i = 0; i < pts.length; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]; a += x0 * y1 - x1 * y0; } return a / 2; };

function simplifyDP(pts, eps) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1;
    let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((pts[i][0] - ax) * dy - (pts[i][1] - ay) * dx) / L; if (d > md) { md = d; mi = i; } }
    if (md > eps && mi > 0) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

// Merdiven döngüyü yumuşak eğriye çevirir; keskin köşeler korunur
export function smoothLoop(pts, { smooth = 0.5, eps = 0.7 } = {}) {
  const n = pts.length;
  // 1) kenar ortaları (merdiven dişlerini yok eder)
  let p = pts.map((q, i) => { const r = pts[(i + 1) % n]; return [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2]; });
  // 2) döngüsel yumuşatma
  const passes = Math.round(smooth * 4);
  for (let s = 0; s < passes; s++) {
    p = p.map((q, i) => { const a = p[(i - 1 + p.length) % p.length], b = p[(i + 1) % p.length]; return [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4]; });
  }
  // 3) sadeleştirme (kapalı döngü: ilk noktayı sona da ekle)
  // kapalı döngü: ilk noktaya en uzak noktadan ikiye bölüp her yarıyı ayrı sadeleştir
  let k = 0, kd = -1;
  for (let i = 1; i < p.length; i++) { const d = (p[i][0] - p[0][0]) ** 2 + (p[i][1] - p[0][1]) ** 2; if (d > kd) { kd = d; k = i; } }
  if (k < 2 || p.length < 6) return p;
  const a = simplifyDP(p.slice(0, k + 1), eps), b = simplifyDP([...p.slice(k), p[0]], eps);
  const s = [...a.slice(0, -1), ...b.slice(0, -1)];
  return s.length >= 3 ? s : p;
}

const corner = (a, b, c) => { const ux = a[0] - b[0], uy = a[1] - b[1], vx = c[0] - b[0], vy = c[1] - b[1]; const d = (Math.hypot(ux, uy) * Math.hypot(vx, vy)) || 1; return (ux * vx + uy * vy) / d > -0.35; }; // ~110°'den keskin

export function loopToPath(p, curve = true) {
  const n = p.length, F = v => +v.toFixed(1);
  if (!curve || n < 4) return 'M' + p.map(q => `${F(q[0])} ${F(q[1])}`).join(' L') + ' Z';
  const mid = i => { const a = p[(i + n) % n], b = p[(i + 1 + n) % n]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  const m0 = mid(-1); let d = `M${F(m0[0])} ${F(m0[1])}`;
  for (let i = 0; i < n; i++) {
    const q = p[i], m = mid(i);
    if (corner(p[(i - 1 + n) % n], q, p[(i + 1) % n])) d += ` L${F(q[0])} ${F(q[1])} L${F(m[0])} ${F(m[1])}`;
    else d += ` Q${F(q[0])} ${F(q[1])} ${F(m[0])} ${F(m[1])}`;
  }
  return d + ' Z';
}

// img: ImageData benzeri. colors: 1..8 (zemin hariç). removeBg: kenar rengini zemin say.
export function traceImage(img, { colors = 2, smooth = 0.5, removeBg = true, minArea = null, detail = 50 } = {}) {
  const { width: w, height: h, data } = img, n = w * h;
  const alpha = new Uint8Array(n); let anyClear = false;
  for (let i = 0; i < n; i++) { alpha[i] = data[i * 4 + 3] >= 128 ? 1 : 0; if (!alpha[i]) anyClear = true; }
  // örnek topla
  const stride = Math.max(1, Math.floor(n / 40000)), samp = [];
  for (let i = 0; i < n; i += stride) if (alpha[i]) samp.push(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
  const bgByEdge = removeBg && !anyClear;
  const k = Math.max(1, Math.min(8, colors)) + (bgByEdge ? 1 : 0);
  const cents = kmeans(samp, k);
  if (!cents.length) return { w, h, layers: [] };
  const label = new Uint8Array(n).fill(255);
  for (let i = 0; i < n; i++) {
    if (!alpha[i]) continue;
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2]; let bi = 0, bd = Infinity;
    for (let c = 0; c < cents.length; c++) { const q = cents[c], d = (r - q[0]) ** 2 + (g - q[1]) ** 2 + (b - q[2]) ** 2; if (d < bd) { bd = d; bi = c; } }
    label[i] = bi;
  }
  // kenar çoğunluk rengi = zemin
  let bg = -1;
  if (bgByEdge) {
    const cnt = new Array(cents.length).fill(0);
    for (let x = 0; x < w; x++) { cnt[label[x]]++; cnt[label[(h - 1) * w + x]]++; }
    for (let y = 0; y < h; y++) { cnt[label[y * w]]++; cnt[label[y * w + w - 1]]++; }
    bg = cnt.indexOf(Math.max(...cnt));
  }
  // kırıntı temizliği: 3×3 çoğunluk (bir geçiş)
  const lab2 = new Uint8Array(label), votes = new Uint16Array(256);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, own = label[i]; let same = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (label[i + dy * w + dx] === own) same++;
    if (same >= 3) continue;
    votes.fill(0); let best = own, bv = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const l = label[i + dy * w + dx]; if (++votes[l] > bv) { bv = votes[l]; best = l; } }
    lab2[i] = best;
  }
  const minA = minArea ?? Math.max(4, (w * h) * 0.00004 * (110 - detail) / 60);
  const eps = 0.35 + (100 - detail) / 100 * 0.9;
  const layers = [];
  const mask = new Uint8Array(n);
  cents.forEach((c, ci) => {
    if (ci === bg) return;
    let count = 0;
    for (let i = 0; i < n; i++) { mask[i] = lab2[i] === ci ? 1 : 0; count += mask[i]; }
    if (!count) return;
    const loops = traceLoops(mask, w, h).filter(l => Math.abs(loopArea(l)) >= minA);
    if (!loops.length) return;
    const d = loops.map(l => loopToPath(smoothLoop(l, { smooth, eps }))).join(' ');
    layers.push({ color: hex(c[0], c[1], c[2]), d, area: count, lum: lum(c[0], c[1], c[2]) });
  });
  layers.sort((a, b) => b.area - a.area); // büyük alan altta
  return { w, h, layers };
}

// Logo kiti için: saydamlığı koruyarak her pikseli tek renge boyar (beyaz, siyah logo)
export function solidify(img, color, alphaMul = 1) {
  const r = parseInt(color.slice(1, 3), 16), g = parseInt(color.slice(3, 5), 16), b = parseInt(color.slice(5, 7), 16);
  const d = new Uint8ClampedArray(img.data);
  for (let i = 0; i < d.length; i += 4) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = d[i + 3] * alphaMul; }
  return { width: img.width, height: img.height, data: d };
}
// Saydam olmayan piksellerin kutusu (logoyu sıkı kırpmak için)
export function alphaBox(img, thr = 8) {
  const { width: w, height: h, data } = img; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > thr) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
