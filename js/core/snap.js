// Akıllı hizalama: taşınan katmanın kenar ve merkezlerini tuval ve diğer katmanlara mıknatısla.
import { aabb } from './geometry.js';

export function snapTargets(doc, excludeIds = [], extra = { x: [], y: [] }) {
  const xs = [0, doc.w / 2, doc.w, ...(extra.x || [])];
  const ys = [0, doc.h / 2, doc.h, ...(extra.y || [])];
  for (const L of doc.layers) {
    if (!L.visible || excludeIds.includes(L.id)) continue;
    const b = aabb(L);
    xs.push(b.x0, b.cx, b.x1); ys.push(b.y0, b.cy, b.y1);
  }
  return { x: xs, y: ys };
}

// box: {x0,cx,x1,y0,cy,y1}; döndürür: düzeltme dx,dy ve gösterilecek kılavuz çizgileri.
export function snapBox(box, targets, threshold) {
  const best = (vals, tgts) => {
    let r = null;
    for (const v of vals) for (const t of tgts) {
      const d = t - v;
      if (Math.abs(d) <= threshold && (!r || Math.abs(d) < Math.abs(r.d) - 1e-9)) r = { d, at: t };
    }
    return r;
  };
  const bx = best([box.x0, box.cx, box.x1], targets.x);
  const by = best([box.y0, box.cy, box.y1], targets.y);
  const dx = bx ? bx.d : 0, dy = by ? by.d : 0;
  const guides = [];
  if (bx) for (const t of targets.x) if ([box.x0 + dx, box.cx + dx, box.x1 + dx].some(v => Math.abs(v - t) < 0.5)) guides.push({ axis: 'x', pos: t });
  if (by) for (const t of targets.y) if ([box.y0 + dy, box.cy + dy, box.y1 + dy].some(v => Math.abs(v - t) < 0.5)) guides.push({ axis: 'y', pos: t });
  return { dx, dy, guides: dedupe(guides) };
}
function dedupe(g) {
  const s = new Set(); return g.filter(x => { const k = x.axis + Math.round(x.pos); if (s.has(k)) return false; s.add(k); return true; });
}

// Seçili katmanı tuvale hizalama düğmeleri.
export function alignToCanvas(L, doc, where) {
  const b = aabb(L);
  switch (where) {
    case 'left': return { x: L.x - b.x0 };
    case 'hcenter': return { x: doc.w / 2 - (b.cx - L.x) };
    case 'right': return { x: L.x + (doc.w - b.x1) };
    case 'top': return { y: L.y - b.y0 };
    case 'vcenter': return { y: doc.h / 2 - (b.cy - L.y) };
    case 'bottom': return { y: L.y + (doc.h - b.y1) };
    default: return {};
  }
}
