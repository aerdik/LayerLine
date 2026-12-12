// Parsel sınırı: drone / arsa fotoğrafında köşelere dokunarak çizilen yarı saydam alan, sınır çizgisi,
// "Ada · Parsel · m²" etiketi ve "Sınırlar yaklaşıktır" notu. Hepsi düzenlenebilir katman olarak işe eklenir.
// DOM gerektirmez (birim testleri için).
import { createShapeLayer, createTextLayer } from './doc.js';
import { cmdsToLayerPath, tightBounds } from './pathops.js';
import { makeFx } from './effects.js';

export const PARCEL_COLORS = ['#ffd23f', '#ffffff', '#2bd96b', '#ff5a3c', '#3fa9ff', '#ff3fa4'];
export const PARCEL_NOTE = 'Sınırlar yaklaşıktır, temsilidir.';

export function polygonArea(pts) {
  let a = 0;
  for (let i = 0, n = pts.length; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; a += p.x * q.y - q.x * p.y; }
  return a / 2;
}
// Alan ağırlıklı merkez (içbükey parsellerde de doğru); alan sıfırsa noktaların ortalaması
export function polygonCentroid(pts) {
  const A = polygonArea(pts);
  if (Math.abs(A) < 1e-6) { const n = pts.length || 1; return { x: pts.reduce((s, p) => s + p.x, 0) / n, y: pts.reduce((s, p) => s + p.y, 0) / n }; }
  let cx = 0, cy = 0;
  for (let i = 0, n = pts.length; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n], f = p.x * q.y - q.x * p.y; cx += (p.x + q.x) * f; cy += (p.y + q.y) * f; }
  return { x: cx / (6 * A), y: cy / (6 * A) };
}
export function pointInPolygon(pt, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.y > pt.y) !== (b.y > pt.y) && pt.x < (b.x - a.x) * (pt.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
// Kenarların kendini kesip kesmediği (kelebek şekli): kullanıcıyı uyarmak için
export function selfIntersects(pts) {
  const n = pts.length; if (n < 4) return false;
  const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const inter = (p1, p2, p3, p4) => { const d1 = cross(p3, p4, p1), d2 = cross(p3, p4, p2), d3 = cross(p1, p2, p3), d4 = cross(p1, p2, p4); return d1 * d2 < 0 && d3 * d4 < 0; };
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    if (inter(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n])) return true;
  }
  return false;
}

// "2450" / "2.450" / "2450,5" → "2.450 m²"; birim 'donum' ise dönüm, 'both' ise ikisi
export function formatArea(v, unit = 'm2') {
  const s = String(v ?? '').trim(); if (!s) return '';
  const n = Number(s.replace(/\s/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
  if (!isFinite(n) || n <= 0) return s;
  const m2 = Math.round(n).toLocaleString('tr-TR') + ' m²';
  const don = (n / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' dönüm';
  return unit === 'donum' ? don : unit === 'both' ? `${m2} (${don})` : m2;
}
export function parcelLabel({ ada = '', parsel = '', m2 = '', unit = 'm2', extra = '' } = {}) {
  const a = String(ada).trim(), p = String(parsel).trim();
  const l1 = [a && `Ada ${a}`, p && `Parsel ${p}`].filter(Boolean).join(' · ');
  const l2 = formatArea(m2, unit);
  return [l1, l2, String(extra || '').trim()].filter(Boolean).join('\n');
}

// Noktalardan katmanları kur. pts belge koordinatında. Dönen dizi alttan üste sıralıdır.
export function buildParcelLayers(doc, pts, o = {}) {
  if (!pts || pts.length < 3) throw new Error('En az üç köşe gerekir');
  const opt = { color: '#ffd23f', fillOpacity: 0.28, width: null, label: true, note: true, noteText: PARCEL_NOTE, ada: '', parsel: '', m2: '', unit: 'm2', extra: '', labelPos: null, ...o };
  const m = Math.min(doc.w, doc.h);
  const width = opt.width || Math.max(3, Math.round(m * 0.006));
  const cmds = [['M', pts[0].x, pts[0].y], ...pts.slice(1).map(p => ['L', p.x, p.y]), ['Z']];
  const lp = cmdsToLayerPath(cmds, tightBounds(cmds));
  const geo = { d: lp.d, vb: lp.vb, x: lp.x, y: lp.y, w: lp.w, h: lp.h };
  const group = 'parsel-' + Math.random().toString(36).slice(2, 8);
  const out = [];
  if (opt.fillOpacity > 0) out.push(createShapeLayer(doc, 'path', { ...geo, name: 'Parsel alanı', parcel: group, opacity: opt.fillOpacity,
    fill: { on: true, type: 'solid', color: opt.color, color2: opt.color, angle: 90 }, stroke: { on: false, color: opt.color, width: 0 } }));
  out.push(createShapeLayer(doc, 'path', { ...geo, name: 'Parsel sınırı', parcel: group,
    fill: { on: false, type: 'solid', color: opt.color, color2: opt.color, angle: 90 }, stroke: { on: true, color: opt.color, width },
    effects: [makeFx('drop', { dx: 0, dy: 0, blur: Math.round(width * 2.5), opacity: 55 })] }));
  const text = opt.label ? parcelLabel(opt) : '';
  if (text) {
    const lines = text.split('\n');
    const size = Math.max(18, Math.round(m * 0.034));
    const c = opt.labelPos || polygonCentroid(pts);
    const longest = Math.max(...lines.map(l => l.length));
    const tw = Math.min(doc.w * 0.9, Math.round(longest * size * 0.6 + size * 1.6));
    const th = Math.round(lines.length * size * 1.2 + size * 0.9);
    const x = Math.min(Math.max(c.x, tw / 2 + 8), doc.w - tw / 2 - 8), y = Math.min(Math.max(c.y, th / 2 + 8), doc.h - th / 2 - 8);
    const dark = isLight(opt.color);
    out.push(createShapeLayer(doc, 'rect', { name: 'Parsel etiketi zemini', parcel: group, x, y, w: tw, h: th, radius: Math.round(size * 0.45),
      fill: { on: true, type: 'solid', color: opt.color, color2: opt.color, angle: 90 }, stroke: { on: false, color: '#000000', width: 0 },
      effects: [makeFx('drop', { dx: 0, dy: Math.round(size * 0.15), blur: Math.round(size * 0.6), opacity: 40 })] }));
    const T = createTextLayer(doc, { text, name: 'Parsel etiketi', parcel: group, font: 'Montserrat', weight: 700, size, lineHeight: 1.2, align: 'center', x, y, w: tw - size,
      fill: { type: 'solid', color: dark ? '#111111' : '#ffffff', color2: '#ffffff', angle: 90 } });
    T.h = Math.round(lines.length * size * 1.2);
    out.push(T);
  }
  if (opt.note && opt.noteText) {
    const size = Math.max(12, Math.round(m * 0.02));
    const N = createTextLayer(doc, { text: opt.noteText, name: 'Parsel notu', parcel: group, font: 'Inter', weight: 500, size, align: 'left', w: Math.round(doc.w * 0.7),
      fill: { type: 'solid', color: '#ffffff', color2: '#ffffff', angle: 90 }, shadow: { on: true, color: '#000000', blur: Math.round(size * 0.6), dx: 0, dy: 1, opacity: 0.7 } });
    N.x = Math.round(size * 1.2 + N.w / 2); N.y = Math.round(doc.h - size * 1.6);
    out.push(N);
  }
  return out;
}
function isLight(hex) {
  const h = String(hex).replace('#', ''); const v = h.length === 3 ? h.split('').map(c => c + c).join('') : h.padEnd(6, '0');
  const [r, g, b] = [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.55;
}
