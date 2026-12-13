// Kolaj: 2–9 fotoğrafı hazır düzenlere yerleştirir. Düzenler 0–1 arası oranlarla tanımlıdır;
// boşluk (aralık), kenar payı ve köşe yuvarlaklığı pikselde uygulanır. Fotoğraflar alanı taşmadan doldurur
// (kırpılarak), istenirse alan içinde kaydırılıp yakınlaştırılır.

import { addLayer, removeLayer, createImageLayer } from './doc.js';
import { refit } from './tplengine.js';

const G = (cols, rows) => { const out = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) out.push([c / cols, r / rows, 1 / cols, 1 / rows]); return out; };
const rowsOf = counts => { const out = [], R = counts.length; counts.forEach((n, r) => { for (let c = 0; c < n; c++) out.push([c / n, r / R, 1 / n, 1 / R]); }); return out; };
const colsOf = counts => rowsOf(counts).map(([x, y, w, h]) => [y, x, h, w]);
const t = 2 / 3, q = 1 / 3;

export const COLLAGE_LAYOUTS = [
  // 2
  { id: 'v2', n: 2, label: 'Yan yana', rects: G(2, 1) },
  { id: 'h2', n: 2, label: 'Üst üste', rects: G(1, 2) },
  { id: 'v2b', n: 2, label: 'Büyük solda', rects: [[0, 0, t, 1], [t, 0, q, 1]] },
  { id: 'h2b', n: 2, label: 'Büyük üstte', rects: [[0, 0, 1, t], [0, t, 1, q]] },
  // 3
  { id: 't3', n: 3, label: 'Büyük üstte', rects: [[0, 0, 1, 0.6], [0, 0.6, 0.5, 0.4], [0.5, 0.6, 0.5, 0.4]] },
  { id: 'l3', n: 3, label: 'Büyük solda', rects: [[0, 0, t, 1], [t, 0, q, 0.5], [t, 0.5, q, 0.5]] },
  { id: 'r3', n: 3, label: 'Büyük sağda', rects: [[0, 0, q, 0.5], [0, 0.5, q, 0.5], [q, 0, t, 1]] },
  { id: 'c3', n: 3, label: 'Üç sütun', rects: G(3, 1) },
  { id: 'w3', n: 3, label: 'Üç satır', rects: G(1, 3) },
  // 4
  { id: 'g4', n: 4, label: 'Dörtlü', rects: G(2, 2) },
  { id: 't4', n: 4, label: 'Büyük üstte', rects: [[0, 0, 1, 0.62], ...[0, 1, 2].map(i => [i / 3, 0.62, 1 / 3, 0.38])] },
  { id: 'l4', n: 4, label: 'Büyük solda', rects: [[0, 0, t, 1], ...[0, 1, 2].map(i => [t, i / 3, q, 1 / 3])] },
  { id: 'c4', n: 4, label: 'Dört sütun', rects: G(4, 1) },
  // 5
  { id: 'r5', n: 5, label: '2 + 3', rects: rowsOf([2, 3]) },
  { id: 'r5b', n: 5, label: '3 + 2', rects: rowsOf([3, 2]) },
  { id: 'l5', n: 5, label: 'Büyük solda', rects: [[0, 0, 0.5, 1], [0.5, 0, 0.25, 0.5], [0.75, 0, 0.25, 0.5], [0.5, 0.5, 0.25, 0.5], [0.75, 0.5, 0.25, 0.5]] },
  { id: 'k5', n: 5, label: 'Sütunlar', rects: colsOf([2, 1, 2]) },
  // 6
  { id: 'g6', n: 6, label: '3 × 2', rects: G(3, 2) },
  { id: 'g6b', n: 6, label: '2 × 3', rects: G(2, 3) },
  { id: 'b6', n: 6, label: 'Büyük köşede', rects: [[0, 0, t, t], [t, 0, q, q], [t, q, q, q], [0, t, q, q], [q, t, q, q], [t, t, q, q]] },
  // 7–9
  { id: 'r7', n: 7, label: '3 + 4', rects: rowsOf([3, 4]) },
  { id: 'b7', n: 7, label: 'Büyük üstte', rects: [[0, 0, 1, 0.5], ...rowsOf([3, 3]).map(([x, y, w, h]) => [x, 0.5 + y / 2, w, h / 2])] },
  { id: 'g8', n: 8, label: '4 × 2', rects: G(4, 2) },
  { id: 'r8', n: 8, label: '3 + 2 + 3', rects: rowsOf([3, 2, 3]) },
  { id: 'g9', n: 9, label: '3 × 3', rects: G(3, 3) },
];
export const MAX_COLLAGE = 9;
export const MIN_COLLAGE = 2;
export const layoutsFor = n => COLLAGE_LAYOUTS.filter(l => l.n === n);
export const defaultLayout = n => layoutsFor(Math.max(MIN_COLLAGE, Math.min(MAX_COLLAGE, n)))[0];
export const layoutById = id => COLLAGE_LAYOUTS.find(l => l.id === id) || null;

// Oranlı düzeni piksele çevirir. Dış kenarlarda kenar payı, hücreler arasında tam "gap" kadar aralık bırakılır;
// aynı orandaki hücreler aynı boyda kalır (aralık her hücreye eşit dağıtılır).
export function collageRects(layout, W, H, { gap = 12, margin = 0 } = {}) {
  const iw = W - 2 * margin, ih = H - 2 * margin, sx = iw + gap, sy = ih + gap;
  return layout.rects.map(([x, y, w, h]) => ({ x: margin + x * sx, y: margin + y * sy, w: Math.max(1, w * sx - gap), h: Math.max(1, h * sy - gap) }));
}

// Kolaj ayarları belgede saklanır: { layout, gap, margin, radius }
export const COLLAGE_DEFAULTS = { gap: 12, margin: 0, radius: 0 };
export function normCollage(c, n) {
  const lay = layoutById(c?.layout);
  return {
    layout: lay && lay.n === n ? lay.id : defaultLayout(n).id,
    gap: clampN(c?.gap, 0, 120, COLLAGE_DEFAULTS.gap),
    margin: clampN(c?.margin, 0, 200, COLLAGE_DEFAULTS.margin),
    radius: clampN(c?.radius, 0, 300, COLLAGE_DEFAULTS.radius),
  };
}
function clampN(v, a, b, d) { const x = Number(v); return Number.isFinite(x) ? Math.max(a, Math.min(b, x)) : d; }

// Küçük önizleme (SVG metni): düzen seçicide kullanılır
export function layoutThumbSVG(layout, { w = 60, h = 60, fill = 'currentColor' } = {}) {
  const rs = collageRects(layout, w, h, { gap: 3, margin: 2 });
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${rs.map(r => `<rect x="${r.x.toFixed(1)}" y="${r.y.toFixed(1)}" width="${r.w.toFixed(1)}" height="${r.h.toFixed(1)}" rx="1.5" fill="${fill}"/>`).join('')}</svg>`;
}

// ——— Belgedeki kolaj hücreleri ———
export const collageCells = doc => doc.layers.filter(L => L.collage).sort((a, b) => (a.cellIndex ?? 0) - (b.cellIndex ?? 0));

// Hücreleri seçilen düzene göre yerleştirir; eksik hücre varsa boş alan ekler, fazlasını kaldırır.
export function layoutCollage(doc, set) {
  let cells = collageCells(doc);
  const n = layoutById(set.layout)?.n || cells.length;
  const lay = layoutById(set.layout) || defaultLayout(n);
  while (cells.length > lay.n) { const L = cells.pop(); removeLayer(doc, L.id); }
  let at = cells.length ? Math.min(...cells.map(L => doc.layers.indexOf(L))) : 0;
  while (cells.length < lay.n) {
    const L = createImageLayer(doc, { assetId: null, natW: 0, natH: 0, name: 'Kolaj ' + (cells.length + 1) });
    Object.assign(L, { slot: 'kolaj' + (cells.length + 1), collage: true, fit: { zoom: 1, px: 0.5, py: 0.5 } });
    addLayer(doc, L, Math.min(doc.layers.length, at + cells.length)); cells.push(L);
  }
  const rs = collageRects(lay, doc.w, doc.h, set);
  cells.forEach((L, i) => {
    const r = rs[i];
    Object.assign(L, { cellIndex: i, slot: 'kolaj' + (i + 1), name: 'Kolaj ' + (i + 1), x: r.x + r.w / 2, y: r.y + r.h / 2, w: r.w, h: r.h, rot: 0, radius: set.radius, locked: false, flipX: false, flipY: false });
    if (!L.fit) L.fit = { zoom: 1, px: 0.5, py: 0.5 };
    refit(L);
  });
  doc.collage = { layout: lay.id, gap: set.gap, margin: set.margin, radius: set.radius };
  return cells;
}

