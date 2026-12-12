// Serbest ekleme: hazır etiketler (rozet + yazı) ve birbirine bağlı katmanlar.
// Bağlı katmanlar (aynı `link` kimliği) birlikte taşınır, döner, büyür, silinir ve kopyalanır.
import { uid, clone, luminance, deg2rad } from './util.js';
import { createShapeLayer, createTextLayer, addLayer, uniqueName } from './doc.js';

// Şekil türleri: pill (hap), circle, burst (patlama), ribbon (eğik bant), outline (çerçeve), tag (köşeli etiket)
export const STICKERS = [
  { id: 'yeni', label: 'Yeni', text: 'YENİ', shape: 'pill', role: 'accent' },
  { id: 'indirim', label: 'İndirim', text: '%20\nİNDİRİM', shape: 'circle', color: '#d9482b' },
  { id: 'firsat', label: 'Fırsat', text: 'FIRSAT', shape: 'burst', color: '#f5c518' },
  { id: 'satildi', label: 'Satıldı', text: 'SATILDI', shape: 'ribbon', color: '#d9482b' },
  { id: 'son-gun', label: 'Son günler', text: 'SON 3 GÜN', shape: 'outline', color: '#ffffff' },
  { id: 'kargo', label: 'Kargo', text: 'ÜCRETSİZ KARGO', shape: 'pill', role: 'primary' },
  { id: 'acildik', label: 'Açıldık', text: 'AÇILDIK', shape: 'burst', role: 'accent' },
  { id: 'kampanya', label: 'Kampanya', text: 'KAMPANYA', shape: 'ribbon', role: 'primary' },
  { id: 'acil', label: 'Acil', text: 'ACİL SATILIK', shape: 'tag', color: '#d9482b' },
  { id: 'sifir', label: 'Sıfır km', text: 'SIFIR\nKM', shape: 'circle', role: 'primary' },
  { id: 'menu', label: 'Günün menüsü', text: 'GÜNÜN MENÜSÜ', shape: 'tag', role: 'accent' },
  { id: 'ara', label: 'Hemen ara', text: 'HEMEN ARA', shape: 'pill', color: '#16181d' },
];

// Açık zemin üstüne koyu, koyu zemin üstüne beyaz yazı
export const inkOn = bg => (luminance(bg) > 0.55 ? '#16181d' : '#ffffff');

// Tek satırda kabaca sığan yazı boyu (ölçüm yoksa; tarayıcıda gerçek ölçümle ince ayar yapılır)
export function roughFit(text, boxW, boxH, lineHeight = 1.1) {
  const lines = String(text).split('\n');
  const longest = Math.max(1, ...lines.map(l => [...l].length));
  return Math.max(8, Math.floor(Math.min(boxW / (longest * 0.64), boxH / (lines.length * lineHeight))));
}

export function stickerLayers(doc, preset, { colors = {}, font = 'Montserrat', weight = 800, x = doc.w / 2, y = doc.h / 2, text = null } = {}) {
  const m = Math.min(doc.w, doc.h), link = uid('ln');
  const bg = preset.color || colors[preset.role] || '#e8a33d';
  const t = text ?? preset.text;
  const dims = {
    pill: [0.46, 0.11], circle: [0.28, 0.28], burst: [0.32, 0.32], ribbon: [0.5, 0.12], outline: [0.46, 0.11], tag: [0.48, 0.11],
  }[preset.shape] || [0.4, 0.12];
  const w = Math.round(m * dims[0]), hh = Math.round(m * dims[1]);
  const base = { x, y, w, h: hh, fill: { on: true, type: 'solid', color: bg, color2: bg, angle: 90 }, stroke: { on: false, color: bg, width: Math.max(3, Math.round(m * 0.006)) }, link, sticker: preset.id };
  let S;
  if (preset.shape === 'pill') S = createShapeLayer(doc, 'rect', { ...base, radius: Math.round(hh / 2) });
  else if (preset.shape === 'circle') S = createShapeLayer(doc, 'ellipse', base);
  else if (preset.shape === 'burst') S = createShapeLayer(doc, 'star', { ...base, points: 14, inner: 0.8 });
  else if (preset.shape === 'ribbon') S = createShapeLayer(doc, 'rect', { ...base, rot: -6 });
  else if (preset.shape === 'outline') S = createShapeLayer(doc, 'rect', { ...base, fill: { ...base.fill, on: false }, stroke: { on: true, color: bg, width: Math.max(4, Math.round(m * 0.007)) }, radius: Math.round(hh * 0.18) });
  else S = createShapeLayer(doc, 'rect', { ...base, radius: Math.round(hh * 0.12) });
  S.name = uniqueName(doc, 'Etiket: ' + preset.label);
  const ink = preset.shape === 'outline' ? bg : inkOn(bg);
  const inner = preset.shape === 'circle' || preset.shape === 'burst' ? [0.62, 0.5] : [0.84, 0.6];
  const T = createTextLayer(doc, { text: t, font, weight, color: ink, align: 'center', lineHeight: 1.05, x, y, w: Math.round(w * inner[0]), autoW: false, rot: S.rot, link, sticker: preset.id });
  T.size = roughFit(t, w * inner[0], hh * inner[1], 1.05);
  T.name = uniqueName(doc, 'Etiket yazısı');
  return [S, T];
}

export function addSticker(doc, preset, opts) {
  const ls = stickerLayers(doc, preset, opts);
  for (const L of ls) addLayer(doc, L);
  return ls;
}

// İkon + yazı (telefon, adres, web…) yan yana, bağlı
export function contactLayers(doc, { d, text, color = '#ffffff', font = 'Inter', weight = 600, x = doc.w / 2, y = doc.h / 2, label = 'Bilgi' }) {
  const m = Math.min(doc.w, doc.h), link = uid('ln'), size = Math.round(m * 0.038);
  const T = createTextLayer(doc, { text, font, weight, color, size, align: 'left', lineHeight: 1.15, autoW: true, link });
  const estW = Math.max(size * 2, [...String(text)].length * size * 0.56);
  const ic = Math.round(size * 1.15), gap = Math.round(size * 0.45);
  const total = ic + gap + estW, left = x - total / 2;
  const I = createShapeLayer(doc, 'path', { d, vb: [100, 100], w: ic, h: ic, x: left + ic / 2, y, fill: { on: true, type: 'solid', color, color2: color, angle: 90 }, stroke: { on: false, color, width: 2 }, link });
  T.w = Math.round(estW); T.x = left + ic + gap + estW / 2; T.y = y;
  I.name = uniqueName(doc, 'İkon: ' + label); T.name = uniqueName(doc, label);
  return [I, T];
}

// ——— Bağlı katmanlar ———
export const linkedOf = (doc, L) => (L && L.link ? doc.layers.filter(o => o.link === L.link && o.id !== L.id) : []);

// L'nin önceki hâli (before: x,y,w,h,rot) ile yeni hâli arasındaki farkı ortaklarına uygular.
// Döner: her ortak için yeni { x, y, rot, w, h, size? }
export function followTransform(before, L, partners) {
  const dr = (L.rot || 0) - (before.rot || 0);
  const kx = before.w ? L.w / before.w : 1, ky = before.h ? L.h / before.h : 1;
  const k = Math.sqrt(Math.abs(kx * ky)) || 1;
  const b0 = deg2rad(-(before.rot || 0)), b1 = deg2rad(L.rot || 0);
  return partners.map(P => {
    // ortağın merkezi, eski katmanın kendi eksenlerinde
    const dx = P.x - before.x, dy = P.y - before.y;
    const lx = (dx * Math.cos(b0) - dy * Math.sin(b0)) * kx, ly = (dx * Math.sin(b0) + dy * Math.cos(b0)) * ky;
    const nx = L.x + lx * Math.cos(b1) - ly * Math.sin(b1), ny = L.y + lx * Math.sin(b1) + ly * Math.cos(b1);
    const out = { id: P.id, x: nx, y: ny, rot: ((P.rot || 0) + dr + 540) % 360 - 180 };
    if (kx !== 1 || ky !== 1) {
      if (P.type === 'text') { out.size = Math.max(4, P.size * k); out.w = Math.max(8, P.w * k); }
      else { out.w = Math.max(4, P.w * kx); out.h = Math.max(4, P.h * ky); }
    }
    return out;
  });
}

export function unlink(doc, L) {
  if (!L?.link) return 0;
  const id = L.link; let n = 0;
  for (const o of doc.layers) if (o.link === id) { delete o.link; n++; }
  return n;
}
// Kopyalanan bir bağlı grubun yeni kimliği olsun
export function relink(layers) { const id = uid('ln'); for (const L of layers) L.link = id; return layers; }
export { clone };
