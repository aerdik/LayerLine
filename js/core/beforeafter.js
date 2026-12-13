// Önce / sonra düzenleri: yan yana, alt alta, kaydırma çizgili (dikey/yatay), çapraz, kart.
// Fotoğraflar normal fotoğraf alanıdır (slot): boş alana dokununca seçilir, Çerçeve ile kaydırılır.
// Kaydırma ve çapraz düzende iki fotoğraf da bütün tuvali kaplar, "önce" maske ile kesilir; böylece iki kare birebir hizalı durur.
import { uid } from './util.js';
import { addLayer, removeLayer, createImageLayer, createShapeLayer, createTextLayer } from './doc.js';
import { refit, fillSlot } from './tplengine.js';
import { inkOn } from './stickers.js';

export const BA_LAYOUTS = [
  { id: 'split-v', label: 'Kaydırma çizgisi' },
  { id: 'side', label: 'Yan yana' },
  { id: 'stack', label: 'Alt alta' },
  { id: 'split-h', label: 'Yatay çizgi' },
  { id: 'diag', label: 'Çapraz' },
  { id: 'cards', label: 'Kartlar' },
];
export const BA_LABEL_SETS = [
  { id: 'tr', before: 'ÖNCE', after: 'SONRA' },
  { id: 'tr2', before: 'ESKİ HÂLİ', after: 'YENİ HÂLİ' },
  { id: 'edit', before: 'HAM', after: 'DÜZENLENMİŞ' },
  { id: 'en', before: 'BEFORE', after: 'AFTER' },
];
export const BA_DEFAULTS = { layout: 'split-v', split: 0.5, labels: 'tr', labelPos: 'top', gap: 16, showLine: true };

export const baLayers = doc => doc.layers.filter(L => L.ba);
export const baPhoto = (doc, role) => doc.layers.find(L => L.ba === role) || null;

// Normalleştirilmiş ayar
export function normBA(s = {}) {
  const lay = BA_LAYOUTS.find(l => l.id === s.layout) ? s.layout : BA_DEFAULTS.layout;
  const split = Number.isFinite(+s.split) ? Math.max(0.1, Math.min(0.9, +s.split)) : BA_DEFAULTS.split;
  const labels = BA_LABEL_SETS.find(l => l.id === s.labels) ? s.labels : (s.labels === 'none' ? 'none' : BA_DEFAULTS.labels);
  return { layout: lay, split, labels, labelPos: s.labelPos === 'bottom' ? 'bottom' : 'top', gap: Number.isFinite(+s.gap) ? Math.max(0, Math.min(80, +s.gap)) : BA_DEFAULTS.gap, showLine: s.showLine !== false, before: s.before, after: s.after };
}

// Maske çokgeni (katman kutusuna göre 0..1). Diğer düzenlerde maske yok.
export function maskFor(set) {
  const s = set.split;
  if (set.layout === 'split-v') return [[0, 0], [s, 0], [s, 1], [0, 1]];
  if (set.layout === 'split-h') return [[0, 0], [1, 0], [1, s], [0, s]];
  if (set.layout === 'diag') { const d = 0.14; return [[0, 0], [Math.min(1, s + d), 0], [Math.max(0, s - d), 1], [0, 1]]; }
  return null;
}

// Fotoğraf kutuları (tuval pikseli)
export function photoRects(set, W, H) {
  const g = set.gap, s = set.split;
  switch (set.layout) {
    case 'side': return { before: { x: 0, y: 0, w: W * s - g / 2, h: H }, after: { x: W * s + g / 2, y: 0, w: W * (1 - s) - g / 2, h: H } };
    case 'stack': return { before: { x: 0, y: 0, w: W, h: H * s - g / 2 }, after: { x: 0, y: H * s + g / 2, w: W, h: H * (1 - s) - g / 2 } };
    case 'cards': {
      const m = Math.round(Math.min(W, H) * 0.06), gg = Math.max(g, m * 0.6);
      const portrait = H > W * 1.1;
      return portrait
        ? { before: { x: m, y: m, w: W - 2 * m, h: (H - 2 * m - gg) / 2 }, after: { x: m, y: m + (H - 2 * m - gg) / 2 + gg, w: W - 2 * m, h: (H - 2 * m - gg) / 2 } }
        : { before: { x: m, y: m, w: (W - 2 * m - gg) / 2, h: H - 2 * m }, after: { x: m + (W - 2 * m - gg) / 2 + gg, y: m, w: (W - 2 * m - gg) / 2, h: H - 2 * m } };
    }
    default: return { before: { x: 0, y: 0, w: W, h: H }, after: { x: 0, y: 0, w: W, h: H } };
  }
}

function placeRect(L, r) { Object.assign(L, { x: r.x + r.w / 2, y: r.y + r.h / 2, w: Math.max(1, r.w), h: Math.max(1, r.h), rot: 0 }); refit(L); }

// Etiket kutusunun yeri (merkez) — fotoğraf kutusunun köşesine yakın
function labelSpot(set, role, rect, W, H, size) {
  const pad = size * 1.1, top = set.labelPos === 'top';
  if (set.layout === 'split-v' || set.layout === 'diag') {
    const s = set.split, y = top ? pad + size * 0.6 : H - pad - size * 0.6;
    return role === 'before' ? { x: Math.max(pad * 2.4, W * s * 0.5), y, anchor: 'c' } : { x: Math.min(W - pad * 2.4, W * s + W * (1 - s) * 0.5), y, anchor: 'c' };
  }
  if (set.layout === 'split-h') {
    const s = set.split;
    return role === 'before' ? { x: W / 2, y: Math.max(pad, H * s - pad - size * 0.6), anchor: 'c' } : { x: W / 2, y: Math.min(H - pad, H * s + pad + size * 0.6), anchor: 'c' };
  }
  return { x: rect.x + rect.w / 2, y: top ? rect.y + pad + size * 0.6 : rect.y + rect.h - pad - size * 0.6, anchor: 'c' };
}

// Belgeyi kurar ya da günceller. colors: müşteri renkleri, font: başlık fontu.
// Var olan önce/sonra fotoğrafları korunur (düzen değişince yerleri değişir).
export function layoutBA(doc, setIn, { colors = {}, font = 'Montserrat', weight = 800 } = {}) {
  const set = normBA(setIn), W = doc.w, H = doc.h, m = Math.min(W, H);
  // fotoğraflar dışındaki eski parçaları kaldır
  for (const L of baLayers(doc).filter(L => L.ba !== 'before' && L.ba !== 'after')) removeLayer(doc, L.id);
  const ensure = (role, name, idx) => {
    let L = baPhoto(doc, role);
    if (!L) {
      L = createImageLayer(doc, { assetId: null, natW: 0, natH: 0, name });
      Object.assign(L, { slot: role === 'before' ? 'once' : 'sonra', ba: role, fit: { zoom: 1, px: 0.5, py: 0.5 } });
      addLayer(doc, L, Math.min(doc.layers.length, idx));
    }
    return L;
  };
  const after = ensure('after', 'Sonra', 0);
  const before = ensure('before', 'Önce', doc.layers.indexOf(after) + 1);
  if (set.before && !before.assetId) fillSlot(before, set.before);
  if (set.after && !after.assetId) fillSlot(after, set.after);
  // "önce" her zaman "sonra"nın üstünde (maske ile kesildiği için)
  if (doc.layers.indexOf(before) < doc.layers.indexOf(after)) { doc.layers.splice(doc.layers.indexOf(before), 1); doc.layers.splice(doc.layers.indexOf(after) + 1, 0, before); }
  const rs = photoRects(set, W, H);
  placeRect(before, rs.before); placeRect(after, rs.after);
  const mask = maskFor(set);
  for (const L of [before, after]) { delete L.maskPoly; if (L.mask === 'poly') delete L.mask; L.radius = set.layout === 'cards' ? Math.round(m * 0.035) : 0; }
  if (mask) { before.mask = 'poly'; before.maskPoly = mask; }
  let top = doc.layers.indexOf(before) + 1;
  const put = L => { addLayer(doc, L, top++); return L; };
  const lineCol = '#ffffff', lw = Math.max(4, Math.round(m * 0.006));
  // ayırıcı çizgi + tutamaç
  if (set.showLine && (set.layout === 'split-v' || set.layout === 'split-h' || set.layout === 'diag')) {
    const s = set.split;
    let a, b;
    if (set.layout === 'split-v') { a = [W * s, 0]; b = [W * s, H]; }
    else if (set.layout === 'split-h') { a = [0, H * s]; b = [W, H * s]; }
    else { a = [W * Math.min(1, s + 0.14), 0]; b = [W * Math.max(0, s - 0.14), H]; }
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
    const ln = createShapeLayer(doc, 'line', { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, w: Math.round(len), h: lw, rot: ang, stroke: { on: true, color: lineCol, width: lw }, name: 'Ayırıcı çizgi' });
    ln.ba = 'line'; ln.locked = true; put(ln);
    if (set.layout !== 'diag') {
      const r = Math.round(m * 0.075), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, link = uid('ln');
      const hd = createShapeLayer(doc, 'ellipse', { x: cx, y: cy, w: r, h: r, fill: { on: true, type: 'solid', color: lineCol, color2: lineCol, angle: 90 }, stroke: { on: false, color: lineCol, width: 2 }, name: 'Tutamaç', link,
        effects: [{ type: 'drop', on: true, color: '#000000', blur: Math.round(r * 0.25), dx: 0, dy: Math.round(r * 0.06), opacity: 35 }] });
      hd.ba = 'handle'; put(hd);
      const ar = createTextLayer(doc, { text: '‹ ›', font: 'Inter', weight: 700, color: '#16181d', align: 'center', lineHeight: 0.9, x: cx, y: cy, w: r, size: Math.round(r * 0.42), rot: set.layout === 'split-v' ? 0 : 90, autoW: false, link });
      ar.name = 'Tutamaç oku'; ar.ba = 'handle-ico'; put(ar);
    }
  }
  // etiketler
  const lab = BA_LABEL_SETS.find(l => l.id === set.labels);
  if (lab) {
    const size = Math.round(m * 0.036), bg = colors.primary || '#16181d', ink = inkOn(bg);
    for (const role of ['before', 'after']) {
      const text = lab[role], sp = labelSpot(set, role, rs[role], W, H, size);
      const tw = Math.round([...text].length * size * 0.72 + size * 1.6), th = Math.round(size * 2);
      const link = uid('ln');
      const pill = createShapeLayer(doc, 'rect', { x: sp.x, y: sp.y, w: tw, h: th, radius: Math.round(th / 2), fill: { on: true, type: 'solid', color: role === 'after' ? (colors.accent || bg) : bg, color2: bg, angle: 90 }, stroke: { on: false, color: bg, width: 2 }, name: role === 'before' ? 'Önce etiketi' : 'Sonra etiketi', link });
      pill.ba = 'pill-' + role; put(pill);
      const T = createTextLayer(doc, { text, font, weight, color: role === 'after' ? inkOn(colors.accent || bg) : ink, align: 'center', x: sp.x, y: sp.y, w: tw, size, link });
      T.tracking = 60; T.name = role === 'before' ? 'Önce yazısı' : 'Sonra yazısı'; T.ba = 'label-' + role; put(T);
    }
  }
  doc.beforeAfter = { layout: set.layout, split: set.split, labels: set.labels, labelPos: set.labelPos, gap: set.gap, showLine: set.showLine };
  return { before, after };
}

// İki fotoğraflı carousel için: önce ve sonra ayrı sayfalar (her biri tek fotoğraf + etiket)
export function slidesFor(set) {
  const lab = BA_LABEL_SETS.find(l => l.id === normBA(set).labels);
  return [{ role: 'before', label: lab?.before || '' }, { role: 'after', label: lab?.after || '' }];
}
