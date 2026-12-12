// Sosyal medya ikonlarını katman olarak kurar: sade ikon, daire/yuvarlak kare içinde ikon,
// "bizi takip edin" satırı (ikon + kullanıcı adı) ve birden çok platformun yan yana sırası.
import { uid } from './util.js';
import { createShapeLayer, createTextLayer, uniqueName } from './doc.js';
import { SOCIAL_ICONS, socialById } from './socialicons.js';
import { inkOn } from './stickers.js';

export const SOCIAL_STYLES = [
  { id: 'plain', label: 'Sade' },
  { id: 'circle', label: 'Daire içinde' },
  { id: 'rounded', label: 'Yuvarlak kare' },
  { id: 'outline', label: 'Çerçeveli' },
];
export const SOCIAL_COLORS = [
  { id: 'brand', label: 'Marka rengi' },
  { id: 'white', label: 'Beyaz' },
  { id: 'black', label: 'Siyah' },
  { id: 'client', label: 'Müşteri rengi' },
];

// Instagram'ın kendi renk geçişi (resmi logo gradyanı, iki uç)
const IG_GRAD = ['#feda75', '#d62976'];

export function socialColor(ic, mode, clientColor = '#4f8cff') {
  if (mode === 'white') return '#ffffff';
  if (mode === 'black') return '#111111';
  if (mode === 'client') return clientColor;
  // Bazı markaların resmi rengi siyah/çok koyu; koyu zeminde görünmez kalmasın diye yine de kendi rengi
  return ic.hex;
}

const solid = color => ({ on: true, type: 'solid', color, color2: color, angle: 90 });

// Tek ikon: { style, color: 'brand'|..., size, x, y, clientColor } → katmanlar (birbirine bağlı)
export function socialIconLayers(doc, id, { style = 'plain', color = 'brand', size = null, x = doc.w / 2, y = doc.h / 2, clientColor, gradient = false } = {}) {
  const ic = typeof id === 'string' ? socialById(id) : id;
  if (!ic) throw new Error('İkon bulunamadı');
  const m = Math.min(doc.w, doc.h);
  const S = Math.round(size || m * 0.12);
  const col = socialColor(ic, color, clientColor);
  const link = uid('ln');
  const out = [];
  if (style === 'plain') {
    const L = createShapeLayer(doc, 'path', { d: ic.d, vb: [24, 24], x, y, w: S, h: S, fill: solid(col), stroke: { on: false, color: col, width: 2 } });
    if (gradient && ic.id === 'instagram' && color === 'brand') L.fill = { on: true, type: 'linear', color: IG_GRAD[0], color2: IG_GRAD[1], angle: 45 };
    L.name = uniqueName(doc, ic.label + ' ikonu'); L.social = ic.id;
    out.push(L);
    return out;
  }
  // Zeminli: zemin markanın rengi (ya da seçilen renk), ikon üstünde zıt renkte
  const bg = col, ink = color === 'white' ? '#111111' : inkOn(bg);
  const base = { x, y, w: S, h: S, link, social: ic.id };
  let B;
  if (style === 'circle') B = createShapeLayer(doc, 'ellipse', { ...base, fill: solid(bg), stroke: { on: false, color: bg, width: 2 } });
  else if (style === 'rounded') B = createShapeLayer(doc, 'rect', { ...base, radius: Math.round(S * 0.24), fill: solid(bg), stroke: { on: false, color: bg, width: 2 } });
  else B = createShapeLayer(doc, 'ellipse', { ...base, fill: { ...solid(bg), on: false }, stroke: { on: true, color: bg, width: Math.max(2, Math.round(S * 0.06)) } });
  if (gradient && ic.id === 'instagram' && color === 'brand' && style !== 'outline') B.fill = { on: true, type: 'linear', color: IG_GRAD[0], color2: IG_GRAD[1], angle: 45 };
  B.name = uniqueName(doc, ic.label + ' zemini');
  const isz = Math.round(S * (style === 'outline' ? 0.5 : 0.56));
  const I = createShapeLayer(doc, 'path', { d: ic.d, vb: [24, 24], x, y, w: isz, h: isz, link, social: ic.id, fill: solid(style === 'outline' ? bg : ink), stroke: { on: false, color: ink, width: 2 } });
  I.name = uniqueName(doc, ic.label + ' ikonu');
  out.push(B, I);
  return out;
}

// "Bizi takip edin" satırı: ikon(lar) + yazı, hepsi bağlı. handle '@' ile başlamazsa eklenir (web/telefon hariç).
export function followRowLayers(doc, ids, { text = '', style = 'circle', color = 'brand', textColor = '#ffffff', font = 'Inter', weight = 600, size = null, x = doc.w / 2, y = doc.h * 0.9, clientColor } = {}) {
  const list = (Array.isArray(ids) ? ids : [ids]).map(i => (typeof i === 'string' ? socialById(i) : i)).filter(Boolean);
  if (!list.length) throw new Error('Platform seç');
  const m = Math.min(doc.w, doc.h);
  const S = Math.round(size || m * 0.07), gap = Math.round(S * 0.28);
  const t = String(text || '').trim();
  const fs = Math.round(S * 0.52);
  const tw = t ? Math.round([...t].length * fs * 0.56) : 0;
  const total = list.length * S + (list.length - 1) * gap + (t ? gap * 1.4 + tw : 0);
  let cx = x - total / 2 + S / 2;
  const link = uid('ln');
  const out = [];
  for (const ic of list) {
    const ls = socialIconLayers(doc, ic, { style, color, size: S, x: cx, y, clientColor });
    for (const L of ls) { L.link = link; L.socialRow = true; out.push(L); }
    cx += S + gap;
  }
  if (t) {
    const T = createTextLayer(doc, { text: t, font, weight, fill: { type: 'solid', color: textColor, color2: '#ffcc00', angle: 90 }, align: 'left', x: x + total / 2 - tw / 2, y, w: tw + fs, autoW: false, link });
    T.size = fs; T.name = uniqueName(doc, 'Takip yazısı');
    out.push(T);
  }
  return out;
}

// Müşteri kartından hangi platform için hangi yazı: instagram → @kullanici
export function handleFor(id, client) {
  const o = client?.office || {};
  const clean = v => String(v || '').trim();
  const at = v => { v = clean(v).replace(/^https?:\/\/(www\.)?[^/]+\//i, '').replace(/\/$/, ''); return v ? (v.startsWith('@') ? v : '@' + v) : ''; };
  if (id === 'instagram' || id === 'threads') return at(o.instagram);
  if (id === 'tiktok') return at(o.tiktok || o.instagram);
  if (id === 'youtube' || id === 'youtubeshorts') return at(o.youtube || o.instagram);
  if (id === 'facebook') return clean(o.facebook) || at(o.instagram);
  if (id === 'x') return at(o.x || o.twitter);
  if (id === 'whatsapp' || id === 'telegram' || id === 'viber' || id === 'signal') return clean(o.whatsapp || o.phone);
  if (id === 'gmail') return clean(o.email);
  if (id === 'googlemaps' || id === 'waze') return clean(o.address);
  if (id === 'googlechrome' || id === 'google') return clean(o.web);
  return '';
}

export const socialCount = () => SOCIAL_ICONS.length;

// Yeni eklenen tek ikonun yeri: ortadan başlar, öncekilerin üstüne binmesin diye yana ve alta kayar.
export function nextIconSpot(doc, size) {
  const n = doc.layers.filter(l => l.social && l.kind === 'path' && !l.socialRow).length;
  const cols = [0, 1, -1, 2, -2], step = size * 1.3;
  return { x: doc.w / 2 + cols[n % 5] * step, y: doc.h / 2 + Math.floor(n / 5) * step };
}
