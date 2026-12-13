// Çizim stüdyosundaki vektör çizgiler ve tanınan şekiller → düzenlenebilir şekil katmanları.
// Serbest çizgi kalem yoluna (Kalem aracıyla sonradan düzenlenir), daire/dikdörtgen/çizgi gerçek şekle döner.
import { createShapeLayer } from './doc.js';
import { anchorsToCmds, cmdsToLayerPath, tightBounds, anchorsToLocal } from './pathops.js';
import { shapeToPolylines } from './brushengine.js';

const R = v => +(+v).toFixed(2);
// k: stüdyo pikseli / belge birimi
export function vecToLayer(doc, v, k = 1) {
  const s = p => ({ x: R(p.x / k), y: R(p.y / k) });
  const width = Math.max(0.5, (v.width || 4) / k);
  const stroke = { on: true, color: v.color || '#111111', width: R(width) };
  const fill = { on: false, type: 'solid', color: v.color || '#111111', color2: v.color || '#111111', angle: 90 };
  const common = { fill, stroke, opacity: v.opacity ?? 1, blend: v.blend && v.blend !== 'normal' && v.blend !== 'source-over' ? v.blend : 'normal' };
  if (v.type === 'stroke') {
    const A = v.anchors.map(a => ({ ...s(a), in: a.in ? s(a.in) : null, out: a.out ? s(a.out) : null }));
    if (A.length < 2) return null;
    const cmds = anchorsToCmds(A, false), lp = cmdsToLayerPath(cmds, tightBounds(cmds));
    if (!lp) return null;
    return createShapeLayer(doc, 'path', { ...common, name: 'Vektör çizgi', d: lp.d, vb: lp.vb, x: lp.x, y: lp.y, w: lp.w, h: lp.h, pen: { anchors: anchorsToLocal(A, lp), closed: false } });
  }
  const S = v.shape; if (!S) return null;
  if (S.kind === 'circle' || S.kind === 'ellipse') return createShapeLayer(doc, 'ellipse', { ...common, name: S.kind === 'circle' ? 'Daire' : 'Elips', x: R(S.cx / k), y: R(S.cy / k), w: R(2 * S.rx / k), h: R(2 * S.ry / k), rot: S.rot || 0 });
  if (S.kind === 'rect') return createShapeLayer(doc, 'rect', { ...common, name: 'Dikdörtgen', x: R(S.cx / k), y: R(S.cy / k), w: R(S.w / k), h: R(S.h / k), rot: S.rot || 0 });
  if (S.kind === 'line') {
    const x1 = S.x1 / k, y1 = S.y1 / k, x2 = S.x2 / k, y2 = S.y2 / k;
    return createShapeLayer(doc, 'line', { ...common, name: 'Çizgi', x: R((x1 + x2) / 2), y: R((y1 + y2) / 2), w: R(Math.hypot(x2 - x1, y2 - y1)), h: R(Math.max(8, width)), rot: R(Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI) });
  }
  if (S.kind === 'triangle') {
    const A = S.pts.map(([x, y]) => ({ x: R(x / k), y: R(y / k), in: null, out: null }));
    const cmds = anchorsToCmds(A, true), lp = cmdsToLayerPath(cmds, tightBounds(cmds));
    return createShapeLayer(doc, 'path', { ...common, name: 'Üçgen', d: lp.d, vb: lp.vb, x: lp.x, y: lp.y, w: lp.w, h: lp.h, pen: { anchors: anchorsToLocal(A, lp), closed: true } });
  }
  if (S.kind === 'arrow') {
    const cmds = [];
    for (const poly of shapeToPolylines(S)) poly.forEach((p, i) => cmds.push([i ? 'L' : 'M', p.x / k, p.y / k]));
    const lp = cmdsToLayerPath(cmds, tightBounds(cmds));
    return createShapeLayer(doc, 'path', { ...common, name: 'Ok', d: lp.d, vb: lp.vb, x: lp.x, y: lp.y, w: lp.w, h: lp.h });
  }
  return null;
}
export function vecsToLayers(doc, vecs, k = 1) { return (vecs || []).map(v => vecToLayer(doc, v, k)).filter(Boolean); }
