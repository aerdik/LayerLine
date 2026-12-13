// Döndürülmüş katman geometrisi: köşe, isabet, tutamaçla boyutlama, döndürme.
import { deg2rad, rad2deg } from './util.js';
import { hasWarp, warpPoint, unwarpPoint } from './warp.js'; // perspektifli katman: köşeler ve isabet düzlemde

export function toLocal(L, px, py) {
  const a = -deg2rad(L.rot || 0), dx = px - L.x, dy = py - L.y;
  return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) };
}
export function toDoc(L, lx, ly) {
  const a = deg2rad(L.rot || 0);
  return { x: L.x + lx * Math.cos(a) - ly * Math.sin(a), y: L.y + lx * Math.sin(a) + ly * Math.cos(a) };
}
export function corners(L) {
  const w = L.w / 2, h = L.h / 2;
  const c = [toDoc(L, -w, -h), toDoc(L, w, -h), toDoc(L, w, h), toDoc(L, -w, h)];
  return hasWarp(L) ? c.map(p => warpPoint(L.warp, p.x, p.y) || p) : c;
}
export function aabb(L) {
  const c = corners(L);
  const xs = c.map(p => p.x), ys = c.map(p => p.y);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs), y1 = Math.max(...ys);
  return { x0, y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
}
export function pointInLayer(L, px, py, pad = 0) {
  if (hasWarp(L)) { const u = unwarpPoint(L.warp, px, py); if (!u) return false; px = u.x; py = u.y; }
  const q = toLocal(L, px, py);
  const hw = Math.abs(L.w) / 2 + pad, hh = Math.max(Math.abs(L.h) / 2, L.type === 'shape' && L.kind === 'line' ? 12 : 0) + pad;
  return Math.abs(q.x) <= hw && Math.abs(q.y) <= hh;
}
// En üstteki seçilebilir katman.
export function hitTest(doc, px, py, { includeLocked = false, pad = 0 } = {}) {
  for (let i = doc.layers.length - 1; i >= 0; i--) {
    const L = doc.layers[i];
    if (!L.visible || (L.locked && !includeLocked)) continue;
    if (pointInLayer(L, px, py, pad)) return L;
  }
  return null;
}

export const HANDLES = {
  nw: [-1, -1], n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0],
};
export function handlePositions(L, rotOffset = 0) {
  const out = {};
  for (const [k, [sx, sy]] of Object.entries(HANDLES)) out[k] = toDoc(L, (sx * L.w) / 2, (sy * L.h) / 2);
  out.rot = toDoc(L, 0, -L.h / 2 - rotOffset);
  return out;
}
export function hitHandle(L, px, py, radius, rotOffset) {
  const hp = handlePositions(L, rotOffset);
  let best = null, bd = radius * radius;
  for (const [k, p] of Object.entries(hp)) {
    const d = (p.x - px) ** 2 + (p.y - py) ** 2;
    if (d <= bd) { bd = d; best = k; }
  }
  return best;
}

// Tutamaçla boyutlama: karşı köşe/kenar sabit kalır. start = sürüklemenin başındaki katman.
export function resizeFromHandle(start, handle, px, py, { keepAspect = false, fromCenter = false, minSize = 4 } = {}) {
  const [sx, sy] = HANDLES[handle];
  const q = toLocal(start, px, py);
  const w0 = start.w, h0 = start.h;
  let w = w0, h = h0;
  if (fromCenter) {
    if (sx) w = Math.max(minSize, Math.abs(q.x) * 2);
    if (sy) h = Math.max(minSize, Math.abs(q.y) * 2);
  } else {
    if (sx) w = Math.max(minSize, sx * q.x + w0 / 2);
    if (sy) h = Math.max(minSize, sy * q.y + h0 / 2);
  }
  if (keepAspect) {
    const ratio = w0 / h0;
    if (sx && sy) {
      const s = Math.max(w / w0, h / h0);
      w = Math.max(minSize, w0 * s); h = w / ratio;
    } else if (sx) h = w / ratio;
    else if (sy) w = h * ratio;
  }
  let cx = 0, cy = 0;
  if (!fromCenter) {
    if (sx) cx = -sx * w0 / 2 + sx * w / 2;
    if (sy) cy = -sy * h0 / 2 + sy * h / 2;
  }
  const c = toDoc(start, cx, cy);
  return { x: c.x, y: c.y, w, h, scale: { x: w / w0, y: h / h0 } };
}

// Merkez etrafında döndürme; 0/45/90… derecelere mıknatıs.
export function angleFrom(L, px, py) { return rad2deg(Math.atan2(py - L.y, px - L.x)); }
export function normAngle(a) { a = a % 360; if (a > 180) a -= 360; if (a <= -180) a += 360; return a; }
export function snapAngle(a, step = 45, tol = 4) {
  const n = Math.round(a / step) * step;
  return Math.abs(a - n) <= tol ? normAngle(n) : normAngle(a);
}

// Görünüm dönüşümü: ekran ↔ belge
export function screenToDoc(view, sx, sy) { return { x: (sx - view.ox) / view.zoom, y: (sy - view.oy) / view.zoom }; }
export function docToScreen(view, x, y) { return { x: x * view.zoom + view.ox, y: y * view.zoom + view.oy }; }
export function fitView(docW, docH, boxW, boxH, margin = 24) {
  const zoom = Math.min((boxW - margin * 2) / docW, (boxH - margin * 2) / docH);
  return { zoom, ox: (boxW - docW * zoom) / 2, oy: (boxH - docH * zoom) / 2 };
}
// Bir ekran noktası etrafında yakınlaştırma (iki parmak, tekerlek).
export function zoomAt(view, sx, sy, factor, min = 0.02, max = 16) {
  const z = Math.min(max, Math.max(min, view.zoom * factor));
  const k = z / view.zoom;
  return { zoom: z, ox: sx - (sx - view.ox) * k, oy: sy - (sy - view.oy) * k };
}
