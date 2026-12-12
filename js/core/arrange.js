// Çoklu seçim: birden çok öğeyi birlikte hizalama, aralarını eşit dağıtma, gruplama.
// Bağlı (gruplanmış) katmanlar tek parça sayılır: hizalarken birlikte kayar.
import { aabb } from './geometry.js';
import { uid } from './util.js';

const byId = (doc, id) => doc.layers.find(L => L.id === id) || null;

// Seçimi bağlı gruplarıyla genişlet (sıra korunur)
export function expandIds(doc, ids) {
  const out = []; const seen = new Set();
  const add = id => { if (!seen.has(id) && byId(doc, id)) { seen.add(id); out.push(id); } };
  for (const id of ids) {
    const L = byId(doc, id); if (!L) continue;
    add(id);
    if (L.link) for (const o of doc.layers) if (o.link === L.link) add(o.id);
  }
  return out;
}

export function unionBox(boxes) {
  if (!boxes.length) return null;
  const x0 = Math.min(...boxes.map(b => b.x0)), y0 = Math.min(...boxes.map(b => b.y0));
  const x1 = Math.max(...boxes.map(b => b.x1)), y1 = Math.max(...boxes.map(b => b.y1));
  return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
}

// Parçalar: bağlı grup tek parça, diğerleri tek tek
export function unitsOf(doc, ids) {
  const units = []; const byLink = new Map();
  for (const id of expandIds(doc, ids)) {
    const L = byId(doc, id); if (!L || L.locked) continue;
    if (L.link) {
      let u = byLink.get(L.link);
      if (!u) { u = { ids: [], layers: [] }; byLink.set(L.link, u); units.push(u); }
      u.ids.push(id); u.layers.push(L);
    } else units.push({ ids: [id], layers: [L] });
  }
  for (const u of units) u.box = unionBox(u.layers.map(aabb));
  return units;
}

export function selectionBox(doc, ids) {
  return unionBox(expandIds(doc, ids).map(id => byId(doc, id)).filter(Boolean).map(aabb));
}

// Hizala. where: left|hcenter|right|top|vcenter|bottom.
// Tek parça seçiliyse tuvale, birden çoksa seçimin kutusuna hizalar (to: 'canvas' ile her zaman tuvale).
// Döndürür: [{id, x, y}] yeni konumlar.
export function alignUnits(doc, ids, where, { to = 'auto' } = {}) {
  const units = unitsOf(doc, ids);
  if (!units.length) return [];
  const ref = (to === 'canvas' || (to === 'auto' && units.length < 2))
    ? { x0: 0, y0: 0, x1: doc.w, y1: doc.h, cx: doc.w / 2, cy: doc.h / 2 }
    : unionBox(units.map(u => u.box));
  const out = [];
  for (const u of units) {
    const b = u.box; let dx = 0, dy = 0;
    if (where === 'left') dx = ref.x0 - b.x0;
    else if (where === 'hcenter') dx = ref.cx - b.cx;
    else if (where === 'right') dx = ref.x1 - b.x1;
    else if (where === 'top') dy = ref.y0 - b.y0;
    else if (where === 'vcenter') dy = ref.cy - b.cy;
    else if (where === 'bottom') dy = ref.y1 - b.y1;
    for (const L of u.layers) out.push({ id: L.id, x: L.x + dx, y: L.y + dy });
  }
  return out;
}

// Aralarını eşit dağıt. axis: 'x' (yatay) | 'y' (dikey). En az 3 parça gerekir.
// İlk ve son parça yerinde kalır, aradakiler eşit boşlukla dizilir.
export function distributeUnits(doc, ids, axis = 'x') {
  const units = unitsOf(doc, ids);
  if (units.length < 3) return [];
  const a0 = axis === 'x' ? 'x0' : 'y0', a1 = axis === 'x' ? 'x1' : 'y1', sz = axis === 'x' ? 'w' : 'h';
  const sorted = units.slice().sort((p, q) => (p.box[a0] + p.box[a1]) - (q.box[a0] + q.box[a1]));
  const first = sorted[0].box, last = sorted[sorted.length - 1].box;
  const total = sorted.reduce((s, u) => s + u.box[sz], 0);
  const gap = (last[a1] - first[a0] - total) / (sorted.length - 1);
  const out = [];
  let pos = first[a0];
  for (const u of sorted) {
    const d = pos - u.box[a0];
    for (const L of u.layers) out.push(axis === 'x' ? { id: L.id, x: L.x + d, y: L.y } : { id: L.id, x: L.x, y: L.y + d });
    pos += u.box[sz] + gap;
  }
  return out;
}

// Aynı genişlik / yükseklik: hepsini ilk seçilen parçanın boyutuna getirir (oranı koruyarak)
export function matchSize(doc, ids, dim = 'w') {
  const units = unitsOf(doc, ids);
  if (units.length < 2) return [];
  const ref = units[0].box[dim];
  const out = [];
  for (const u of units.slice(1)) {
    const k = ref / Math.max(1, u.box[dim]);
    const c = { x: u.box.cx, y: u.box.cy };
    for (const L of u.layers) {
      const p = { id: L.id, x: c.x + (L.x - c.x) * k, y: c.y + (L.y - c.y) * k, w: L.w * k, h: L.h * k };
      if (L.type === 'text') { p.size = L.size * k; p.autoW = L.autoW; }
      out.push(p);
    }
  }
  return out;
}

// Grupla: hepsine ortak bağ kimliği (önceki bağlar birleşir)
export function groupIds(doc, ids) {
  const all = expandIds(doc, ids);
  if (all.length < 2) return null;
  const link = uid('ln');
  for (const id of all) byId(doc, id).link = link;
  return link;
}
export function ungroupIds(doc, ids) {
  let n = 0;
  for (const id of expandIds(doc, ids)) { const L = byId(doc, id); if (L?.link) { delete L.link; n++; } }
  return n;
}

// Dikdörtgen çerçeveyle seçim: kutunun içine tamamen giren görünür katmanlar
export function idsInRect(doc, r, { includeLocked = false } = {}) {
  const x0 = Math.min(r.x0, r.x1), x1 = Math.max(r.x0, r.x1), y0 = Math.min(r.y0, r.y1), y1 = Math.max(r.y0, r.y1);
  return doc.layers.filter(L => L.visible !== false && (includeLocked || !L.locked)).filter(L => {
    const b = aabb(L); return b.x0 >= x0 && b.x1 <= x1 && b.y0 >= y0 && b.y1 <= y1;
  }).map(L => L.id);
}
