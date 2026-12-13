// Logo maketleri: logoyu tabela, duvar, tişört, kupa, Instagram profili ve zemin testinde gösterir.
// Sahneler kod ile çizilir (internet ve fotoğraf gerekmez); logo perspektifle yerleşir, ışığı ve kıvrımı alır.
import { h, btn, toast, sheet } from './dom.js';
import { placeLogo, isDarkLogo, lum, adaptLogo } from '../core/mockup.js';
import { pngAt } from './vexportui.js';
import { shareOrDownload } from './share.js';

export const S = 1500;
const FONT = 'Inter, "Helvetica Neue", Arial, sans-serif';

// sahne çiziminde kullanılan küçük yardımcılar
const rr = (c, x, y, w, hh, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + hh, r); c.arcTo(x + w, y + hh, x, y + hh, r); c.arcTo(x, y + hh, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
const poly = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
function grain(c, x, y, w, hh, amt = 10, seed = 7) {
  const im = c.getImageData(x, y, w, hh), d = im.data; let s = seed;
  for (let i = 0; i < d.length; i += 4) { s = (s * 1103515245 + 12345) & 0x7fffffff; const n = ((s >> 8) % (2 * amt + 1)) - amt; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  c.putImageData(im, x, y);
}
const shadeHex = (hex, k) => { const v = parseInt(hex.slice(1, 7), 16); const f = x => Math.max(0, Math.min(255, Math.round(x * k))); return '#' + [v >> 16 & 255, v >> 8 & 255, v & 255].map(x => f(x).toString(16).padStart(2, '0')).join(''); };

// Her sahne: bg (arka plan çizimi), places (logo yerleşimleri), fg (logonun üstüne ışık vb.)
export const SCENES = [
  { id: 'sign', label: 'Dükkan tabelası',
    bg(c, o) {
      const g = c.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#d9d2c5'); g.addColorStop(1, '#b9b0a2'); c.fillStyle = g; c.fillRect(0, 0, S, S); grain(c, 0, 0, S, S, 6);
      // vitrin ve kapı
      c.fillStyle = '#2b2f36'; c.fillRect(170, 720, 1160, 780);
      const gl = c.createLinearGradient(170, 720, 1330, 1500); gl.addColorStop(0, '#5b6b7a'); gl.addColorStop(0.45, '#2c3640'); gl.addColorStop(0.55, '#46525e'); gl.addColorStop(1, '#1e252c'); c.fillStyle = gl;
      c.fillRect(200, 750, 700, 750); c.fillRect(930, 750, 370, 750);
      c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 3; c.beginPath(); c.moveTo(260, 760); c.lineTo(520, 1490); c.moveTo(980, 760); c.lineTo(1120, 1490); c.stroke();
      c.fillStyle = '#9aa3ab'; c.fillRect(1250, 1100, 18, 90);
      // tabela kutusu
      const B = this.board; c.save(); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 40; c.shadowOffsetY = 24; poly(c, B); c.fillStyle = o.board; c.fill(); c.restore();
      const sg = c.createLinearGradient(0, B[0][1], 0, B[3][1]); sg.addColorStop(0, 'rgba(255,255,255,.10)'); sg.addColorStop(0.5, 'rgba(255,255,255,0)'); sg.addColorStop(1, 'rgba(0,0,0,.18)'); poly(c, B); c.fillStyle = sg; c.fill();
      c.strokeStyle = shadeHex(o.board, 0.6); c.lineWidth = 10; poly(c, B); c.stroke();
      // lambalar
      for (const x of [420, 750, 1080]) { c.fillStyle = '#1b1d21'; c.fillRect(x - 6, 160, 12, 70); rr(c, x - 34, 214, 68, 34, 10); c.fill(); }
    },
    board: [[150, 290], [1350, 290], [1340, 650], [160, 650]],
    places(o) { return [{ quad: this.board, variant: lum(o.board) < 0.45 ? 'light' : 'dark', pad: 0.12, shade: 0.35 }]; },
    fg(c) { for (const x of [420, 750, 1080]) { const g = c.createRadialGradient(x, 250, 5, x, 360, 330); g.addColorStop(0, 'rgba(255,240,210,.38)'); g.addColorStop(1, 'rgba(255,240,210,0)'); c.fillStyle = g; c.fillRect(x - 340, 240, 680, 420); } } },

  { id: 'wall', label: 'Ofis duvarı',
    bg(c, o) {
      const g = c.createLinearGradient(0, 0, S, S); g.addColorStop(0, o.wall); g.addColorStop(1, shadeHex(o.wall, 0.82)); c.fillStyle = g; c.fillRect(0, 0, S, S); grain(c, 0, 0, S, S, 9, 3);
      c.fillStyle = shadeHex(o.wall, 0.55); c.fillRect(0, 1240, S, 260);
      const fl = c.createLinearGradient(0, 1240, 0, S); fl.addColorStop(0, 'rgba(0,0,0,.25)'); fl.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = fl; c.fillRect(0, 1240, S, 260);
      const v = c.createRadialGradient(S / 2, 520, 100, S / 2, 620, 1100); v.addColorStop(0, 'rgba(255,255,255,.18)'); v.addColorStop(1, 'rgba(0,0,0,.28)'); c.fillStyle = v; c.fillRect(0, 0, S, S);
    },
    quad: [[260, 300], [1240, 330], [1240, 950], [260, 980]],
    places(o) { return [{ quad: this.quad, variant: lum(o.wall) < 0.45 ? 'light' : 'dark', pad: 0.06, shade: 0.25, shadow: true }]; } },

  { id: 'shirt', label: 'Tişört',
    bg(c, o) {
      const g = c.createRadialGradient(S / 2, S / 2, 100, S / 2, S / 2, 1000); g.addColorStop(0, '#e9e9ec'); g.addColorStop(1, '#bfc1c7'); c.fillStyle = g; c.fillRect(0, 0, S, S);
      const T = [[540, 170], [640, 230], [750, 250], [860, 230], [960, 170], [1250, 300], [1360, 620], [1170, 690], [1110, 560], [1110, 1380], [390, 1380], [390, 560], [330, 690], [140, 620], [250, 300]];
      c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 50; c.shadowOffsetY = 25; poly(c, T); c.fillStyle = o.shirt; c.fill(); c.restore();
      poly(c, T); c.save(); c.clip();
      const sh = c.createLinearGradient(390, 0, 1110, 0); sh.addColorStop(0, 'rgba(0,0,0,.20)'); sh.addColorStop(0.18, 'rgba(0,0,0,0)'); sh.addColorStop(0.82, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.22)'); c.fillStyle = sh; c.fillRect(0, 0, S, S);
      c.filter = 'blur(18px)'; c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = 26;
      c.beginPath(); c.moveTo(470, 900); c.quadraticCurveTo(620, 1050, 580, 1360); c.moveTo(1010, 820); c.quadraticCurveTo(900, 1000, 960, 1360); c.moveTo(560, 640); c.quadraticCurveTo(700, 700, 690, 820); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.moveTo(520, 980); c.quadraticCurveTo(650, 1120, 640, 1360); c.moveTo(830, 700); c.quadraticCurveTo(880, 900, 840, 1100); c.stroke(); c.filter = 'none';
      c.restore();
      c.strokeStyle = shadeHex(o.shirt, 0.75); c.lineWidth = 14; c.beginPath(); c.moveTo(640, 230); c.quadraticCurveTo(750, 330, 860, 230); c.stroke();
    },
    quad: [[560, 430], [940, 430], [940, 810], [560, 810]],
    places(o) { return [{ quad: this.quad, variant: lum(o.shirt) < 0.45 ? 'light' : 'dark', pad: 0.02, shade: 0.85, opacity: 0.94 }]; } },

  { id: 'mug', label: 'Kupa',
    bg(c, o) {
      const g = c.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#3b3530'); g.addColorStop(0.62, '#5a5047'); g.addColorStop(0.62, '#8a6f55'); g.addColorStop(1, '#5f4a37'); c.fillStyle = g; c.fillRect(0, 0, S, S); grain(c, 0, 930, S, 570, 8, 11);
      const x0 = 430, x1 = 1070, top = 430, bot = 1180;
      c.save(); c.filter = 'blur(30px)'; c.fillStyle = 'rgba(0,0,0,.55)'; c.beginPath(); c.ellipse(760, bot + 10, 380, 60, 0, 0, Math.PI * 2); c.fill(); c.restore();
      c.lineWidth = 64; c.strokeStyle = shadeHex(o.mug, 0.86); c.beginPath(); c.ellipse(1080, 790, 170, 200, 0, -Math.PI / 2.2, Math.PI / 2.2); c.stroke();
      c.lineWidth = 18; c.strokeStyle = 'rgba(255,255,255,.18)'; c.beginPath(); c.ellipse(1090, 780, 175, 200, 0, -Math.PI / 3, Math.PI / 6); c.stroke();
      const body = c.createLinearGradient(x0, 0, x1, 0); body.addColorStop(0, shadeHex(o.mug, 0.55)); body.addColorStop(0.3, shadeHex(o.mug, 1.0)); body.addColorStop(0.42, shadeHex(o.mug, 1.08)); body.addColorStop(0.75, shadeHex(o.mug, 0.85)); body.addColorStop(1, shadeHex(o.mug, 0.5));
      c.fillStyle = body; c.beginPath(); c.moveTo(x0, top); c.lineTo(x0, bot); c.ellipse((x0 + x1) / 2, bot, (x1 - x0) / 2, 50, 0, Math.PI, 0, true); c.lineTo(x1, top); c.closePath(); c.fill();
      c.fillStyle = shadeHex(o.mug, 0.95); c.beginPath(); c.ellipse((x0 + x1) / 2, top, (x1 - x0) / 2, 52, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#2a1a10'; c.beginPath(); c.ellipse((x0 + x1) / 2, top + 4, (x1 - x0) / 2 - 22, 38, 0, 0, Math.PI * 2); c.fill();
    },
    quad: [[450, 540], [1050, 540], [1050, 1090], [450, 1090]],
    places(o) { return [{ quad: this.quad, variant: lum(o.mug) < 0.45 ? 'light' : 'dark', pad: 0.12, shade: 0.75, curve: 0.8, opacity: 0.96 }]; },
    fg(c) { const g = c.createLinearGradient(430, 0, 1070, 0); g.addColorStop(0.3, 'rgba(255,255,255,0)'); g.addColorStop(0.36, 'rgba(255,255,255,.22)'); g.addColorStop(0.42, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(430, 480, 640, 680); } },

  { id: 'profile', label: 'Instagram profili',
    bg(c, o) {
      c.fillStyle = '#0c0d10'; c.fillRect(0, 0, S, S);
      c.fillStyle = '#f2f2f2'; c.font = `600 52px ${FONT}`; c.textBaseline = 'middle'; c.fillText(o.handle, 70, 95);
      c.beginPath(); c.arc(220, 330, 150, 0, Math.PI * 2); c.fillStyle = o.avatarBg; c.fill();
      c.lineWidth = 8; c.strokeStyle = '#2a2d33'; c.stroke();
      const stats = [['128', 'gönderi'], ['4.215', 'takipçi'], ['312', 'takip']];
      stats.forEach(([n, l], i) => { const x = 560 + i * 300; c.textAlign = 'center'; c.font = `700 56px ${FONT}`; c.fillText(n, x, 300); c.font = `400 40px ${FONT}`; c.fillStyle = '#b8bcc4'; c.fillText(l, x, 365); c.fillStyle = '#f2f2f2'; });
      c.textAlign = 'left'; c.font = `600 44px ${FONT}`; c.fillText(o.name, 70, 560); c.font = `400 38px ${FONT}`; c.fillStyle = '#c9ccd3'; c.fillText(o.bio, 70, 615);
      c.fillStyle = '#26292f'; rr(c, 70, 680, 660, 84, 18); c.fill(); rr(c, 770, 680, 660, 84, 18); c.fill();
      c.fillStyle = '#f2f2f2'; c.font = `600 38px ${FONT}`; c.textAlign = 'center'; c.fillText('Takip et', 400, 722); c.fillText('Mesaj', 1100, 722); c.textAlign = 'left';
      const tw = (S - 6) / 3;
      for (let i = 0; i < 6; i++) { const x = (i % 3) * (tw + 3), y = 820 + Math.floor(i / 3) * (tw + 3); const k = [1, 0.8, 0.6, 0.7, 1.1, 0.5][i]; c.fillStyle = shadeHex(o.brand, k); c.fillRect(x, y, tw, tw); }
    },
    circle: { x: 220, y: 330, r: 150 },
    places(o) { const { x, y, r } = this.circle, k = r * 0.72; return [{ quad: [[x - k, y - k], [x + k, y - k], [x + k, y + k], [x - k, y + k]], variant: lum(o.avatarBg) < 0.45 ? 'light' : 'dark', pad: 0, shade: 0 }]; } },

  { id: 'contrast', label: 'Açık ve koyu zemin',
    bg(c, o) { c.fillStyle = '#ffffff'; c.fillRect(0, 0, S, S / 2); c.fillStyle = '#121316'; c.fillRect(0, S / 2, S, S / 2); c.fillStyle = o.brand; c.fillRect(0, S / 2 - 6, S, 12); },
    places() { return [{ quad: [[250, 120], [1250, 120], [1250, 630], [250, 630]], variant: 'dark', pad: 0.04, shade: 0 }, { quad: [[250, 870], [1250, 870], [1250, 1380], [250, 1380]], variant: 'light', pad: 0.04, shade: 0 }]; } },
];

// Belgeden maket ayarları
export function mockupOptions(doc, client = null) {
  const shapes = doc.layers.filter(L => L.visible && L.type === 'shape' && L.fill?.on).map(L => L.fill.color);
  const texts = doc.layers.filter(L => L.visible && L.type === 'text').map(L => L.fill?.color);
  const sat = hex => { const v = parseInt(String(hex).slice(1, 7), 16), r = v >> 16 & 255, g = v >> 8 & 255, b = v & 255; return Math.max(r, g, b) - Math.min(r, g, b); };
  const brand = [...shapes, ...texts].filter(Boolean).sort((a, b) => sat(b) - sat(a))[0] || '#2f6fde';
  const name = doc.name && !/^Adsız|^Yeni/.test(doc.name) ? doc.name : 'Firma Adı';
  const handle = name.toLocaleLowerCase('tr-TR').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u').replace(/[^a-z0-9]+/g, '').slice(0, 22) || 'firma';
  const deep = lum(brand) < 0.5 ? brand : shadeHex(brand, 0.35);
  return { brand, name, handle, bio: [client?.office?.ilce && client.office.ilce !== 'Merkez' ? client.office.ilce : client?.office?.il, 'Bize ulaşın'].filter(Boolean).join(' · '), board: deep, wall: '#cfcac2', shirt: '#f4f4f2', mug: '#f3f1ec', avatarBg: '#ffffff' };
}

// Bir sahneyi çiz. logos: { color, light, dark } (saydam tuvaller)
export function renderScene(scene, logos, o, size = S) {
  const c = document.createElement('canvas'); c.width = S; c.height = S;
  const x = c.getContext('2d', { willReadFrequently: true });
  scene.bg.call(scene, x, o);
  for (const p of scene.places(o)) {
    const src = p.variant === 'light' ? (logos.darkLogo ? (logos.smartLight || logos.light) : logos.color) : p.variant === 'dark' ? (logos.darkLogo ? logos.color : (logos.smartDark || logos.dark)) : logos.color;
    if (!src) continue;
    if (p.shadow) { // duvardan biraz önde duran harfler: yumuşak gölge
      const q = p.quad, w = q[1][0] - q[0][0], hh = q[3][1] - q[0][1], k = Math.min(w / src.width, hh / src.height) * (1 - 2 * (p.pad || 0));
      x.save(); x.filter = 'blur(14px)'; x.globalAlpha = 0.45; x.drawImage(logos.shadow, q[0][0] + (w - src.width * k) / 2 + 22, q[0][1] + (hh - src.height * k) / 2 + 30, src.width * k, src.height * k); x.restore();
    }
    const im = x.getImageData(0, 0, S, S), sd = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, src.width, src.height);
    placeLogo(im, sd, p.quad, p);
    x.putImageData(im, 0, 0);
  }
  if (scene.fg) scene.fg.call(scene, x, o);
  if (size === S) return c;
  const o2 = document.createElement('canvas'); o2.width = o2.height = size; const x2 = o2.getContext('2d'); x2.imageSmoothingQuality = 'high'; x2.drawImage(c, 0, 0, size, size); return o2;
}

export async function logoVariants(doc, width = 1200) {
  const color = await pngAt(doc, width);
  if (!color) return null;
  const darkLogo = isDarkLogo(color.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, color.width, color.height));
  const [light, dark, shadow] = await Promise.all([pngAt(doc, width, { recolor: '#ffffff' }), pngAt(doc, width, { recolor: '#111111' }), pngAt(doc, width, { recolor: '#000000' })]);
  const smart = toDark => { const r = adaptLogo(color.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, color.width, color.height), toDark); if (!r) return null; const c = document.createElement('canvas'); c.width = r.width; c.height = r.height; c.getContext('2d').putImageData(new ImageData(r.data, r.width, r.height), 0, 0); return c; };
  return { color, light, dark, shadow, darkLogo, smartDark: darkLogo ? null : smart(true), smartLight: darkLogo ? smart(false) : null };
}

const toBlob = c => new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Görüntü oluşturulamadı'))), 'image/jpeg', 0.92));

export async function openMockups(ed) {
  const doc = ed.doc;
  toast('Maketler hazırlanıyor…', { ms: 1200 });
  const logos = await logoVariants(doc);
  if (!logos) return toast('Önce bir logo tasarla: belge boş görünüyor');
  const { getClient } = await import('../core/clients.js');
  const o = mockupOptions(doc, doc.clientId ? await getClient(doc.clientId).catch(() => null) : null);
  const picked = new Set(SCENES.map(s => s.id));
  const cards = new Map();
  const grid = h('div', { class: 'tpl-grid mock-grid', id: 'mock-grid' });
  for (const sc of SCENES) {
    const cv = renderScene(sc, logos, o);
    const card = h('button', { type: 'button', class: 'tpl-card on', id: 'mock-' + sc.id, onclick: () => { picked.has(sc.id) ? picked.delete(sc.id) : picked.add(sc.id); card.classList.toggle('on', picked.has(sc.id)); } }, cv, h('span', {}, sc.label));
    cards.set(sc.id, cv); grid.append(card);
    await new Promise(r => setTimeout(r, 0)); // arayüz donmasın
  }
  const save = async () => {
    const ids = SCENES.filter(s => picked.has(s.id)); if (!ids.length) return toast('En az bir maket seç');
    const nm = (doc.name || 'logo').toLocaleLowerCase('tr-TR').replace(/[^a-z0-9ğüşıöç]+/g, '-').replace(/^-|-$/g, '') || 'logo';
    const files = [];
    for (const s of ids) files.push(new File([await toBlob(cards.get(s.id))], `${nm}-maket-${s.id}.jpg`, { type: 'image/jpeg' }));
    await shareOrDownload(files, { title: 'Logo maketleri', text: 'Müşteriye göstermek için logo maketleri' });
  };
  return sheet({ title: 'Logo maketleri', cls: 'ed-sheet', full: true, body: h('div', {}, grid,
    h('p', { class: 'tiny' }, 'Kaydetmek istemediklerine dokunup seçimi kaldır. Koyu zeminlerde logonun renksiz kısımları beyaza, açık zeminlerde koyuya çevrilir. Maketler 1500×1500 JPG olarak kaydedilir.'),
    h('div', { class: 'row wrap' }, btn('Seçilenleri kaydet / paylaş', save, { icon: 'share', cls: 'primary', id: 'mock-save' }))) });
}
