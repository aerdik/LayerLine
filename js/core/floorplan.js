// Basit ölçülü kat planı: oda adı + en × boy (metre) → ölçekli odalar, m² etiketleri,
// kapı ve pencere simgeleri, toplam alan. Hepsi düzenlenebilir katman olarak işe eklenir.
import { createShapeLayer, createTextLayer } from './doc.js';
import { uid } from './util.js';

export const ROOM_PRESETS = [
  ['Salon', 5, 4.5], ['Mutfak', 3.5, 3], ['Yatak odası', 4, 3.5], ['Çocuk odası', 3.2, 3], ['Banyo', 2.4, 2], ['WC', 1.4, 1.2],
  ['Antre', 2.5, 1.6], ['Koridor', 4, 1.2], ['Balkon', 3.5, 1.4], ['Ebeveyn banyosu', 2, 1.8], ['Kiler', 1.5, 1.2], ['Teras', 5, 3],
];
export const SIDES = [
  { id: '', label: 'Yok' }, { id: 'top', label: 'Üst' }, { id: 'right', label: 'Sağ' }, { id: 'bottom', label: 'Alt' }, { id: 'left', label: 'Sol' },
];

const r1 = v => Math.round(v * 10) / 10;
export const roomArea = r => Math.max(0, (+r.w || 0) * (+r.l || 0));
export const totalArea = plan => plan.rooms.reduce((s, r) => s + roomArea(r), 0);
export const fmtNum = (n, d = 1) => Number(n || 0).toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmtM2 = n => `${fmtNum(n)} m²`;

export function makeRoom(name = 'Oda', w = 4, l = 3.5) {
  return { id: uid('rm'), name, w: r1(w), l: r1(l), x: 0, y: 0, door: 'bottom', window: 'top' };
}
export function newPlan() { return { rooms: [], title: '', showDims: true, showTotal: true, note: true, wall: '#2b2b2b', floor: '#f6f3ee', text: '#2b2b2b', placed: false }; }

// Raf yerleşimi: sırayla yan yana dizer, satır genişliği alanın kareköküne göre
export function autoPlace(rooms) {
  const area = rooms.reduce((s, r) => s + roomArea(r), 0);
  const maxRow = Math.max(...rooms.map(r => +r.w || 0), Math.sqrt(area) * 1.5);
  let x = 0, y = 0, rowH = 0;
  for (const r of rooms) {
    if (x > 0 && x + r.w > maxRow + 1e-6) { x = 0; y += rowH; rowH = 0; }
    r.x = r1(x); r.y = r1(y); x += r.w; rowH = Math.max(rowH, r.l);
  }
  return rooms;
}

// Yeni odayı mevcut planın sağ kenarına, üstten hizalı koyar
export function placeNew(plan, room) {
  if (!plan.rooms.length) { room.x = 0; room.y = 0; return room; }
  const b = planBounds(plan);
  if (b.w > b.h * 1.6) { room.x = r1(b.x); room.y = r1(b.y + b.h); } else { room.x = r1(b.x + b.w); room.y = r1(b.y); }
  return room;
}

export function planBounds(plan) {
  if (!plan.rooms.length) return { x: 0, y: 0, w: 1, h: 1 };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of plan.rooms) { x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.l); }
  return { x: x0, y: y0, w: Math.max(0.1, x1 - x0), h: Math.max(0.1, y1 - y0) };
}

// Sürüklenen odayı diğer odaların kenarlarına yapıştırır (metre); 0,1 m ızgara
export function snapRoom(plan, id, x, y, tol = 0.35) {
  const me = plan.rooms.find(r => r.id === id); if (!me) return { x, y };
  let bx = r1(x), by = r1(y), dx = tol, dy = tol;
  for (const o of plan.rooms) {
    if (o.id === id) continue;
    for (const [a, b] of [[x, o.x], [x, o.x + o.w], [x + me.w, o.x], [x + me.w, o.x + o.w]]) { const d = Math.abs(a - b); if (d < dx) { dx = d; bx = r1(x + (b - a)); } }
    for (const [a, b] of [[y, o.y], [y, o.y + o.l], [y + me.l, o.y], [y + me.l, o.y + o.l]]) { const d = Math.abs(a - b); if (d < dy) { dy = d; by = r1(y + (b - a)); } }
  }
  return { x: bx, y: by };
}

// Planın belgeye yerleşimi: ölçek (px/m) ve başlangıç
export function planFrame(doc, plan) {
  const b = planBounds(plan), top = plan.title ? 0.13 : 0.07, bottom = (plan.showTotal || plan.note) ? 0.15 : 0.07;
  const aw = doc.w * 0.88, ah = doc.h * (1 - top - bottom);
  const s = Math.min(aw / b.w, ah / b.h);
  const ox = (doc.w - b.w * s) / 2 - b.x * s, oy = doc.h * top + (ah - b.h * s) / 2 - b.y * s;
  return { s, ox, oy, b };
}

const SIDE_T = { top: [1, 0, 0, 1, 0], right: [0, 1, -1, 0, 90], bottom: [-1, 0, 0, -1, 180], left: [0, -1, 1, 0, 270] };
// Duvar üstünde nokta: oda yerel köşelerinden (px)
function wallPoint(R, side, t) { // t: 0..1 duvar boyunca (saat yönü)
  switch (side) {
    case 'top': return { x: R.x + R.w * t, y: R.y };
    case 'right': return { x: R.x + R.w, y: R.y + R.h * t };
    case 'bottom': return { x: R.x + R.w * (1 - t), y: R.y + R.h };
    default: return { x: R.x, y: R.y + R.h * (1 - t) };
  }
}

export function buildPlanLayers(doc, plan) {
  const out = [];
  if (!plan.rooms.length) return out;
  const { s, ox, oy, b } = planFrame(doc, plan);
  const wall = Math.max(3, Math.round(s * 0.12)), m = Math.min(doc.w, doc.h);
  const mk = (kind, props, name) => { const L = createShapeLayer(doc, kind, props); L.name = name; out.push(L); return L; };
  const solid = c => ({ on: true, type: 'solid', color: c, color2: c, angle: 90 });
  const rects = plan.rooms.map(r => ({ r, x: ox + r.x * s, y: oy + r.y * s, w: r.w * s, h: r.l * s }));
  for (const R of rects) mk('rect', { x: R.x + R.w / 2, y: R.y + R.h / 2, w: Math.round(R.w), h: Math.round(R.h), fill: solid(plan.floor), stroke: { on: true, color: plan.wall, width: wall } }, 'Oda: ' + R.r.name);
  for (const R of rects) {
    const shortSide = Math.min(R.w, R.h);
    if (R.r.window && SIDE_T[R.r.window]) {
      const side = R.r.window, len = Math.min((side === 'top' || side === 'bottom' ? R.w : R.h) * 0.5, s * 1.6), p = wallPoint(R, side, 0.5);
      const horiz = side === 'top' || side === 'bottom';
      mk('rect', { x: p.x, y: p.y, w: Math.round(horiz ? len : wall * 1.2), h: Math.round(horiz ? wall * 1.2 : len), fill: solid('#ffffff'), stroke: { on: true, color: plan.wall, width: Math.max(1, Math.round(wall * 0.22)) } }, 'Pencere');
      mk('rect', { x: p.x, y: p.y, w: Math.round(horiz ? len : Math.max(1, wall * 0.18)), h: Math.round(horiz ? Math.max(1, wall * 0.18) : len), fill: solid(plan.wall), stroke: { on: false, color: plan.wall, width: 0 } }, 'Pencere çizgisi');
    }
    if (R.r.door && SIDE_T[R.r.door]) {
      const side = R.r.door, [tx, ty, nx, ny, rot] = SIDE_T[side];
      const along = side === 'top' || side === 'bottom' ? R.w : R.h, dw = Math.min(s * 0.9, along * 0.6, shortSide * 0.7);
      const t0 = Math.min(0.12, 0.5 - dw / along / 2) * along; // menteşe köşeye yakın
      const start = wallPoint(R, side, t0 / along), gap = { x: start.x + tx * dw / 2, y: start.y + ty * dw / 2 };
      const horiz = side === 'top' || side === 'bottom';
      mk('rect', { x: gap.x, y: gap.y, w: Math.round(horiz ? dw : wall + 2), h: Math.round(horiz ? wall + 2 : dw), fill: solid(plan.floor), stroke: { on: false, color: plan.floor, width: 0 } }, 'Kapı boşluğu');
      const c = { x: gap.x + nx * dw / 2, y: gap.y + ny * dw / 2 };
      mk('path', { x: c.x, y: c.y, w: Math.round(dw), h: Math.round(dw), rot, d: 'M0 0 L0 100 C55.2 100 100 55.2 100 0', vb: [100, 100], fill: { on: false, type: 'solid', color: plan.wall }, stroke: { on: true, color: plan.wall, width: Math.max(1, Math.round(wall * 0.3)) } }, 'Kapı');
    }
  }
  for (const R of rects) {
    const shortSide = Math.min(R.w, R.h);
    const size = Math.max(8, Math.round(Math.min(shortSide * 0.16, R.w / Math.max(4, R.r.name.length * 0.62), m * 0.034)));
    const lines = [R.r.name, fmtM2(roomArea(R.r))];
    if (plan.showDims) lines.push(`${fmtNum(R.r.w)} × ${fmtNum(R.r.l)} m`);
    const T = createTextLayer(doc, { text: lines.join('\n'), size, weight: 600, x: R.x + R.w / 2, y: R.y + R.h / 2, w: Math.round(R.w * 0.92), lineHeight: 1.2, fill: { type: 'solid', color: plan.text, color2: plan.text, angle: 90 } });
    T.h = Math.round(size * 1.2 * lines.length); T.name = 'Etiket: ' + R.r.name; out.push(T);
  }
  const big = Math.round(m * 0.045);
  if (plan.title) { const T = createTextLayer(doc, { text: plan.title, size: big, weight: 800, x: doc.w / 2, y: Math.round(doc.h * 0.065), fill: { type: 'solid', color: plan.text, color2: plan.text, angle: 90 } }); T.name = 'Plan başlığı'; out.push(T); }
  const foot = [];
  if (plan.showTotal) foot.push(`Toplam ${fmtM2(totalArea(plan))}`);
  if (foot.length) { const T = createTextLayer(doc, { text: foot.join(''), size: Math.round(big * 0.8), weight: 700, x: doc.w / 2, y: Math.round(oy + (b.y + b.h) * s + big * 1.3), fill: { type: 'solid', color: plan.text, color2: plan.text, angle: 90 } }); T.name = 'Toplam alan'; out.push(T); }
  if (plan.note) { const T = createTextLayer(doc, { text: 'Ölçüler yaklaşıktır, temsilidir.', size: Math.round(big * 0.45), weight: 500, x: doc.w / 2, y: Math.round(doc.h * 0.955), fill: { type: 'solid', color: plan.text, color2: plan.text, angle: 90 } }); T.name = 'Plan notu'; out.push(T); }
  const link = uid('ln');
  for (const L of out) L.link = link;
  out[0].floorplan = JSON.parse(JSON.stringify(plan));
  for (const L of out) L.fpGroup = link;
  return out;
}
