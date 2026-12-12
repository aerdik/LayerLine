// QR kod ekleme: web, WhatsApp, telefon, Instagram, konum, Wi‑Fi, kartvizit ya da serbest yazı.
// Vektör olarak eklenir (her boyutta net); kare, yuvarlak ya da nokta; ortasına logo konabilir.
import { h, toast, sheet, segmented, btn, field, toggle } from './dom.js';
import { encodeQR, qrPath, qrPayload } from '../core/qr.js';
import { emitPath } from '../core/vector.js';
import { createShapeLayer, createImageLayer, addLayer, uniqueName } from '../core/doc.js';
import { uid } from '../core/util.js';
import { getClient, DEFAULT_COLORS, igHandle } from '../core/clients.js';
import { loadAssets } from './assets.js';
import { kv } from '../core/store.js';

const KINDS = [
  { value: 'web', label: 'Web' }, { value: 'whatsapp', label: 'WhatsApp' }, { value: 'phone', label: 'Telefon' }, { value: 'instagram', label: 'Instagram' },
  { value: 'maps', label: 'Konum' }, { value: 'wifi', label: 'Wi‑Fi' }, { value: 'vcard', label: 'Kartvizit' }, { value: 'text', label: 'Yazı' },
];

export async function openQR(ed) {
  const doc = ed.doc;
  const client = doc.clientId ? await getClient(doc.clientId).catch(() => null) : null;
  const o = client?.office || {};
  const logo = client?.logos?.color || client?.logos?.original || client?.logos?.white || null;
  const prefs = { kind: 'web', style: 'rounded', color: client ? 'client' : 'black', logo: !!logo, card: true, ...((await kv.get('qrPrefs').catch(() => null)) || {}) };
  const save = () => kv.set('qrPrefs', { kind: prefs.kind, style: prefs.style, color: prefs.color, logo: prefs.logo, card: prefs.card }).catch(() => {});
  const vals = {
    url: o.web || '', phone: o.whatsapp || o.phone || client?.people?.[0]?.phone || '', text: '', user: igHandle(o.instagram) || '',
    maps: o.maps || o.address || '', email: o.email || '', ssid: '', pass: '', name: client?.people?.[0]?.name || client?.name || '', org: client?.name || '', address: o.address || '',
  };
  const fieldsBox = h('div', { class: 'col', id: 'qr-fields' });
  const prev = h('canvas', { class: 'qr-preview', id: 'qr-preview', width: 300, height: 300 });
  const info = h('div', { class: 'tiny', id: 'qr-info' });
  const inp = (k, label, ph = '', type = 'text') => { const i = h('input', { class: 'inp', id: 'qr-' + k, value: vals[k] || '', placeholder: ph, type, oninput: () => { vals[k] = i.value; draw(); } }); return field(label, i); };
  const drawFields = () => {
    const F = {
      web: [inp('url', 'Adres', 'www.ornek.com')],
      whatsapp: [inp('phone', 'Numara', '0555 111 22 33', 'tel'), inp('text', 'Hazır mesaj (isteğe bağlı)', 'Merhaba, ilan hakkında bilgi almak istiyorum')],
      phone: [inp('phone', 'Numara', '0555 111 22 33', 'tel')],
      instagram: [inp('user', 'Kullanıcı adı', '@kullaniciadi')],
      maps: [inp('maps', 'Harita bağlantısı ya da adres', 'Google Haritalar linki')],
      wifi: [inp('ssid', 'Ağ adı', 'Kafe_WiFi'), inp('pass', 'Şifre (boşsa şifresiz)', '')],
      vcard: [inp('name', 'Ad soyad'), inp('org', 'Firma'), inp('phone', 'Telefon', '', 'tel'), inp('email', 'E-posta', '', 'email'), inp('url', 'Web')],
      text: [inp('text', 'Yazı')],
    }[prefs.kind];
    fieldsBox.replaceChildren(...F);
  };
  const colorOf = () => prefs.color === 'client' ? (client?.colors?.primary || DEFAULT_COLORS.primary) : prefs.color === 'white' ? '#ffffff' : '#111111';
  const payload = () => qrPayload(prefs.kind, { ...vals, url: prefs.kind === 'maps' ? vals.maps : vals.url, user: vals.user });
  let last = null;
  const draw = () => {
    const x = prev.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, 300, 300);
    const p = payload();
    if (!p) { info.textContent = 'Bilgiyi yaz, QR kod burada oluşsun.'; last = null; return; }
    try {
      const useLogo = prefs.logo && logo;
      const q = encodeQR(p, { ecc: useLogo ? 'H' : 'M' });
      const path = qrPath(q, { style: prefs.style, quiet: 2, clear: useLogo ? 0.22 : 0 });
      last = { q, path, p, useLogo };
      const col = colorOf(), bgc = prefs.color === 'white' ? '#16181d' : '#ffffff';
      if (prefs.card || prefs.color === 'white') { x.fillStyle = bgc; x.beginPath(); x.roundRect ? x.roundRect(0, 0, 300, 300, 24) : x.rect(0, 0, 300, 300); x.fill(); }
      x.translate(150, 150); x.beginPath(); emitPath(x, path.d, 300, 300, path.vb); x.fillStyle = col; x.fill();
      if (useLogo) { x.fillStyle = '#ffffff'; x.fillRect(-33, -33, 66, 66); x.fillStyle = col; x.font = '600 13px Inter, sans-serif'; x.textAlign = 'center'; x.fillText('LOGO', 0, 5); }
      info.textContent = `Sürüm ${q.version}, ${q.size}×${q.size} kare, hata düzeltme ${q.ecc}${useLogo ? ' (logo için en yüksek)' : ''}. Telefon kamerasıyla okutup dene.`;
    } catch (e) { info.textContent = e.message; last = null; }
  };
  const add = async () => {
    if (!last) return toast('Önce bilgiyi yaz', { kind: 'bad' });
    const m = Math.min(doc.w, doc.h), S = Math.round(m * 0.34), link = uid('ln');
    const col = colorOf(), bgc = prefs.color === 'white' ? '#16181d' : '#ffffff';
    const out = [];
    const cx = doc.w / 2, cy = doc.h / 2;
    if (prefs.card || prefs.color === 'white') {
      const B = createShapeLayer(doc, 'rect', { x: cx, y: cy, w: S, h: S, radius: Math.round(S * 0.08), link, fill: { on: true, type: 'solid', color: bgc, color2: bgc, angle: 90 }, stroke: { on: false, color: bgc, width: 2 } });
      B.name = uniqueName(doc, 'QR zemini'); out.push(B);
    }
    const Q = createShapeLayer(doc, 'path', { d: last.path.d, vb: last.path.vb, x: cx, y: cy, w: S, h: S, link, fill: { on: true, type: 'solid', color: col, color2: col, angle: 90 }, stroke: { on: false, color: col, width: 2 } });
    Q.name = uniqueName(doc, 'QR kod'); Q.qr = { kind: prefs.kind, payload: last.p }; out.push(Q);
    if (last.useLogo) {
      await loadAssets([logo.assetId]).catch(() => {});
      const box = S * 0.2;
      const pad = createShapeLayer(doc, 'rect', { x: cx, y: cy, w: box * 1.12, h: box * 1.12, radius: Math.round(box * 0.16), link, fill: { on: true, type: 'solid', color: '#ffffff', color2: '#ffffff', angle: 90 }, stroke: { on: false, color: '#ffffff', width: 2 } });
      pad.name = uniqueName(doc, 'QR logo zemini'); out.push(pad);
      const k = Math.min(box / logo.w, box / logo.h) * 0.88;
      const L = createImageLayer(doc, { assetId: logo.assetId, natW: logo.w, natH: logo.h, name: 'QR logo', type: 'logo' });
      L.w = logo.w * k; L.h = logo.h * k; L.x = cx; L.y = cy; L.link = link; L.name = uniqueName(doc, 'QR logo');
      out.push(L);
    }
    for (const L of out) addLayer(doc, L);
    ed.select(Q.id); ed.commit();
    s.close();
    toast('QR kod eklendi. Küçültürken telefonla okutup dene', { ms: 2200 });
  };
  const body = h('div', { class: 'col', id: 'qr-sheet' },
    segmented(KINDS, prefs.kind, v => { prefs.kind = v; save(); drawFields(); draw(); }, { cls: 'full wrap' }),
    fieldsBox,
    h('div', { class: 'qr-prev-wrap' }, prev), info,
    segmented([{ value: 'square', label: 'Kare' }, { value: 'rounded', label: 'Yuvarlak' }, { value: 'dots', label: 'Nokta' }], prefs.style, v => { prefs.style = v; save(); draw(); }, { cls: 'full' }),
    segmented([{ value: 'client', label: client ? 'Müşteri rengi' : 'Mavi' }, { value: 'black', label: 'Siyah' }, { value: 'white', label: 'Beyaz' }], prefs.color, v => { prefs.color = v; save(); draw(); }, { cls: 'full' }),
    toggle('Beyaz kart zemini', prefs.card, v => { prefs.card = v; save(); draw(); }),
    logo ? toggle('Ortaya müşteri logosu', prefs.logo, v => { prefs.logo = v; save(); draw(); }) : null,
    btn('QR kodu ekle', add, { icon: 'plus', cls: 'primary block', id: 'qr-add' }));
  const s = sheet({ title: 'QR kod', cls: 'ed-sheet', body });
  drawFields(); draw();
  return s;
}
