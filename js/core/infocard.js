// İlan bilgi kartı: oda, m², banyo, kat, ısıtma, aidat, fiyat (araçta yıl, km, yakıt, vites) ikonlu satırlar.
// Her parça ayrı katman ama hepsi tek grupta (aynı link): birlikte taşınır, büyür.
import { uid } from './util.js';
import { addLayer, createShapeLayer, createTextLayer } from './doc.js';
import { ICONS } from './vector.js';
import { inkOn, roughFit } from './stickers.js';
import { formatPrice } from './numfmt.js';

export const INFO_FIELDS = [
  { id: 'oda', label: 'Oda', icon: 'yatak', ph: '3+1', set: 'emlak' },
  { id: 'm2', label: 'Alan', icon: 'olcu', ph: '145 m²', set: 'emlak' },
  { id: 'banyo', label: 'Banyo', icon: 'banyo', ph: '2 banyo', set: 'emlak' },
  { id: 'kat', label: 'Kat', icon: 'merdiven', ph: '3. kat', set: 'emlak' },
  { id: 'isitma', label: 'Isıtma', icon: 'gunes', ph: 'Doğalgaz kombi', set: 'emlak' },
  { id: 'yas', label: 'Bina yaşı', icon: 'bina', ph: '5 yaşında', set: 'emlak' },
  { id: 'otopark', label: 'Otopark', icon: 'otopark', ph: 'Kapalı otopark', set: 'emlak' },
  { id: 'aidat', label: 'Aidat', icon: 'takvim', ph: '750 TL', set: 'emlak' },
  { id: 'yil', label: 'Model yılı', icon: 'takvim', ph: '2021', set: 'arac' },
  { id: 'km', label: 'Kilometre', icon: 'gosterge', ph: '48.000 km', set: 'arac' },
  { id: 'yakit', label: 'Yakıt', icon: 'pompa', ph: 'Dizel', set: 'arac' },
  { id: 'vites', label: 'Vites', icon: 'vites', ph: 'Otomatik', set: 'arac' },
  { id: 'renk', label: 'Renk', icon: 'damla', ph: 'Beyaz', set: 'arac' },
  { id: 'fiyat', label: 'Fiyat', icon: 'etiket', ph: '4.250.000 TL', set: '*' },
];
export const INFO_STYLES = [
  { id: 'row', label: 'Yan yana' },
  { id: 'grid', label: 'İki sütun' },
  { id: 'list', label: 'Liste' },
];
export const INFO_DEFAULT_ON = { emlak: ['oda', 'm2', 'banyo', 'kat', 'isitma', 'fiyat'], arac: ['yil', 'km', 'yakit', 'vites', 'fiyat'] };

export const infoFieldsFor = set => INFO_FIELDS.filter(f => f.set === set || f.set === '*');
const iconD = id => (ICONS.find(i => i.id === id) || ICONS.find(i => i.id === 'onay')).d;

// İlan metninden çıkarılmış bilgilerden (listings.parseListing) kart değerleri
export function infoFromListing(l = {}) {
  const f = l.fields || l, v = {};
  if (f.oda) v.oda = f.oda;
  if (f.m2) v.m2 = `${f.m2} m²`;
  if (f.kat) v.kat = f.kat;
  if (f.yil) v.yil = String(f.yil);
  if (f.km) v.km = `${f.km} km`;
  if (f.yakit) v.yakit = f.yakit;
  if (f.vites) v.vites = f.vites;
  const raw = String(l.raw || '');
  const heat = [['Yerden ısıtma', /yerden\s*ıs[ıi]tma/i], ['Merkezi sistem', /merkezi/i], ['Doğalgaz kombi', /kombi/i], ['Doğalgaz', /do[ğg]algaz/i], ['Klima', /klima/i], ['Soba', /soba/i], ['Isı pompası', /ıs[ıi]\s*pompas/i]].find(([, re]) => re.test(raw));
  if (heat) v.isitma = heat[0];
  const bm = raw.match(/(\d)\s*banyo/i); if (bm) v.banyo = bm[1] + ' banyo';
  const ym = raw.match(/(\d{1,2})\s*ya[şs][ıi]nda|bina\s*ya[şs][ıi]\s*:?\s*(\d{1,2})/i); if (ym) v.yas = (ym[1] || ym[2]) + ' yaşında';
  if (/kapal[ıi]\s*otopark/i.test(raw)) v.otopark = 'Kapalı otopark'; else if (/otopark/i.test(raw)) v.otopark = 'Otopark var';
  const am = raw.match(/aidat\s*:?\s*([\d.]+)\s*(tl|₺)?/i); if (am) v.aidat = am[1] + ' TL';
  if (f.fiyat) { try { v.fiyat = formatPrice(f.fiyat) || String(f.fiyat); } catch { v.fiyat = String(f.fiyat); } }
  return v;
}

// items: [{id, value}] sırayla. opts: {style, x, y, w, colors, font, weight, bodyFont, panel, labels}
export function buildInfoCard(doc, items, { style = 'row', x, y, w, colors = {}, font = 'Montserrat', weight = 700, bodyFont = font, panel = true, labels = true } = {}) {
  items = items.filter(it => String(it.value || '').trim());
  if (!items.length) return [];
  const W = doc.w, H = doc.h, m = Math.min(W, H);
  w = Math.round(w || W * 0.88); x = x ?? W / 2;
  const bg = colors.primary || '#16181d', acc = colors.accent || '#c8a25a', ink = inkOn(bg), sub = ink === '#ffffff' ? '#d7dbe2' : '#4a5160';
  const iconCol = panel ? acc : (colors.primary || '#16181d'), valCol = panel ? ink : (colors.text || '#16181d');
  const link = uid('ln'), out = [];
  const pad = Math.round(m * 0.03);
  const n = items.length, cols = style === 'row' ? (n <= 4 ? n : n <= 6 ? 3 : 4) : style === 'grid' ? 2 : 1;
  const rows = Math.ceil(items.length / cols);
  const cw = (w - pad * 2) / cols;
  const isRow = style === 'row';
  const ic = Math.round(isRow ? Math.min(cw * 0.32, m * 0.06) : m * 0.045);
  const vs = Math.round(isRow ? Math.min(cw * 0.16, m * 0.034) : m * 0.032), ls = Math.round(vs * 0.62);
  const rh = isRow ? Math.round(ic + vs * 1.5 + (labels ? ls * 1.6 : 0) + pad * 0.6) : Math.round(Math.max(ic, vs * 1.2 + (labels ? ls * 1.4 : 0)) + pad * 0.7);
  const hTot = rows * rh + pad * 2;
  y = y ?? Math.round(H - hTot / 2 - m * 0.05);
  const top = y - hTot / 2;
  if (panel) {
    const P = createShapeLayer(doc, 'rect', { x, y, w, h: hTot, radius: Math.round(m * 0.025), fill: { on: true, type: 'solid', color: bg, color2: bg, angle: 90 }, stroke: { on: false, color: bg, width: 2 }, opacity: 0.92, name: 'Bilgi kartı zemini', link });
    P.info = 'panel'; out.push(P);
  }
  items.forEach((it, i) => {
    const f = INFO_FIELDS.find(f => f.id === it.id) || { label: '', icon: 'onay' };
    const c = i % cols, r = Math.floor(i / cols);
    const inRow = Math.min(cols, n - r * cols), shift = isRow ? (cols - inRow) * cw / 2 : 0;
    const cx = x - w / 2 + pad + cw * c + cw / 2 + shift, ry = top + pad + r * rh;
    const I = createShapeLayer(doc, 'path', { d: iconD(f.icon), vb: [100, 100], w: ic, h: ic, fill: { on: true, type: 'solid', color: iconCol, color2: iconCol, angle: 90 }, stroke: { on: false, color: iconCol, width: 2 }, name: 'İkon: ' + f.label, link });
    I.info = 'icon-' + it.id;
    const big = it.id === 'fiyat';
    if (isRow) {
      Object.assign(I, { x: cx, y: ry + ic / 2 + pad * 0.3 });
      const T = createTextLayer(doc, { text: String(it.value), font, weight: big ? Math.max(weight, 800) : weight, color: big && panel ? acc : valCol, size: Math.min(vs, roughFit(String(it.value), cw * 0.9, vs * 2)), align: 'center', x: cx, y: ry + ic + pad * 0.3 + vs * 0.75, w: Math.round(cw * 0.96), autoW: false, link });
      T.info = 'value-' + it.id; T.name = f.label; out.push(I, T);
      if (labels) { const Lb = createTextLayer(doc, { text: f.label.toLocaleUpperCase('tr-TR'), font: bodyFont, weight: 500, color: panel ? sub : '#6b7280', size: ls, tracking: 80, align: 'center', x: cx, y: ry + ic + pad * 0.3 + vs * 1.5 + ls * 0.6, w: Math.round(cw * 0.96), autoW: false, link }); Lb.info = 'label-' + it.id; Lb.name = f.label + ' başlığı'; out.push(Lb); }
    } else {
      const x0 = cx - cw / 2 + pad * 0.2, mid = ry + rh / 2;
      Object.assign(I, { x: x0 + ic / 2, y: mid });
      const tx = x0 + ic + pad * 0.6, tw = Math.round(cw - ic - pad * 1.2);
      const vy = labels ? mid + ls * 0.55 : mid;
      const T = createTextLayer(doc, { text: String(it.value), font, weight: big ? Math.max(weight, 800) : weight, color: big && panel ? acc : valCol, size: Math.min(vs, roughFit(String(it.value), tw * 0.98, vs * 2)), align: 'left', x: tx + tw / 2, y: vy, w: tw, autoW: false, link });
      T.info = 'value-' + it.id; T.name = f.label; out.push(I, T);
      if (labels) { const Lb = createTextLayer(doc, { text: f.label.toLocaleUpperCase('tr-TR'), font: bodyFont, weight: 500, color: panel ? sub : '#6b7280', size: ls, tracking: 80, align: 'left', x: tx + tw / 2, y: vy - vs * 0.55 - ls * 0.5, w: tw, autoW: false, link }); Lb.info = 'label-' + it.id; Lb.name = f.label + ' başlığı'; out.push(Lb); }
    }
  });
  for (const L of out) addLayer(doc, L);
  return out;
}
