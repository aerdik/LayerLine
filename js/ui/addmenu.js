// "+ Ekle" menüsü: düzenlerken her an görünür. Şablonun üstüne ya da yanına serbestçe
// yazı, fotoğraf, logo, şekil, çizgi/ok, ikon, hazır etiket ve müşteri bilgisi eklenir.
import { h, icon, toast, sheet, confirmBox } from './dom.js';
import { listParts, deletePart, partAssetIds } from '../core/userparts.js';
import { createImageLayer, addLayer, uniqueName } from '../core/doc.js';
import { textLayout, invalidateTextCache } from '../core/render.js';
import { STICKERS, addSticker, contactLayers } from '../core/stickers.js';
import { tradeStickers } from '../core/trades.js';
import { iconById } from '../core/vector.js';
import { getClient, igHandle, DEFAULT_COLORS, cutoutOf } from '../core/clients.js';
import { createTextLayer } from '../core/doc.js';
import { relink } from '../core/stickers.js';
import { ensureFont, nearestWeight } from './fonts.js';
import { clientFonts } from './tplhooks.js';
import { loadAssets } from './assets.js';
import { SOCIAL_ICONS } from '../core/socialicons.js';
import { socialIconLayers, nextIconSpot } from '../core/social.js';
import { kv } from '../core/store.js';
import { MAT_COUNT } from '../core/materials.js';
import { TS_COUNT } from '../core/textsets.js';

// Yazıyı kutusuna gerçekten sığdır (ölçerek küçült)
export function fitInto(T, maxW, maxH) {
  for (let i = 0; i < 40; i++) {
    const lay = textLayout(T);
    const wide = Math.max(0, ...lay.lines.map(l => l.width));
    if (wide <= maxW && lay.height <= maxH) break;
    T.size = Math.max(6, T.size * 0.93);
  }
  T.h = Math.max(textLayout(T).height, T.size * 0.5);
}

function stickerPreview(p, colors) {
  const bg = p.color || colors[p.role] || '#e8a33d';
  const lum = (() => { const n = parseInt(bg.slice(1), 16); return ((n >> 16) * 0.2126 + ((n >> 8) & 255) * 0.7152 + (n & 255) * 0.0722) / 255; })();
  const style = p.shape === 'outline' ? `border:2px solid ${bg};color:${bg};background:transparent` : `background:${bg};color:${lum > 0.55 ? '#16181d' : '#fff'}`;
  return h('span', { class: 'stk-prev stk-' + p.shape, style }, p.text.replace('\n', ' '));
}

export async function openAddMenu(ed) {
  const doc = ed.doc;
  const client = doc.clientId ? await getClient(doc.clientId).catch(() => null) : null;
  const colors = { ...DEFAULT_COLORS, ...(client?.colors || {}) };
  const fonts = client ? await clientFonts(client).catch(() => null) : null;
  const heading = fonts?.heading || 'Montserrat', body = fonts?.body || 'Inter';
  const m = Math.min(doc.w, doc.h);
  let s;
  const done = fn => async () => { s.close(); try { await fn(); } catch (e) { toast(e?.message || 'Eklenemedi', { kind: 'bad' }); } };
  const tile = (id, ic, label, sub, fn) => h('button', { class: 'tile add-tile', type: 'button', id: 'add-' + id, onclick: done(fn) }, icon(ic), h('b', {}, label), sub ? h('small', {}, sub) : null);

  const temel = [
    tile('text', 'text', 'Yazı', 'Düz yazı', () => ed.addText({ font: body, weight: nearestWeight(body, 600) })),
    tile('title', 'text', 'Başlık', 'Büyük, kalın', () => ed.addText({ text: 'BAŞLIK', font: heading, weight: nearestWeight(heading, 800), size: Math.round(m * 0.1) })),
    tile('photo', 'image', 'Fotoğraf', 'Üstüne ya da yanına', () => ed.addPhoto()),
    tile('behind', 'behind', 'Yazıyı arkaya al', 'Arabanın, binanın arkasına', () => import('./commands.js').then(x => x.runCommand('behind'))),
    client?.logos?.color || client?.logos?.white || client?.logos?.original
      ? tile('client-logo', 'logo', 'Müşteri logosu', client.name, () => addClientLogo(ed, client))
      : tile('logo', 'logo', 'Logo', 'Dosyadan', () => ed.addPhoto('logo')),
  ];
  const sekil = [
    tile('rect', 'rect', 'Kutu', '', () => ed.addShape('rect')),
    tile('ellipse', 'ellipse', 'Daire', '', () => ed.addShape('ellipse')),
    tile('line', 'line', 'Çizgi', '', () => ed.addShape('line')),
    tile('arrow', 'arrow', 'Ok', '', () => ed.addShape('arrow')),
    tile('star', 'star', 'Yıldız', '', () => ed.addShape('star')),
    tile('3d-text', 'text', '3D yazı', 'Altın, krom, neon', () => import('./obj3d.js').then(x => x.add3D(ed, 'text'))), // step66
    tile('3d-logo', 'logo', 'Logoyu 3D yap', 'Kalınlık + parlaklık', () => import('./obj3d.js').then(x => x.add3D(ed, 'logo'))),
    tile('3d-shape', 'sparkle', '3D şekil', 'Yıldız, kalp, rozet', () => import('./obj3d.js').then(x => x.add3D(ed, 'shape'))),
    tile('icon', 'sparkle', 'İkon', 'Ev, araba, çatal…', () => import('./logo.js').then(x => x.openIconPicker(ed))),
    tile('pen', 'pen', 'Kalem', 'Kendi şeklin', () => import('./vectortools.js').then(x => x.openPen(ed))),
    tile('draw', 'brush', 'Serbest çizim', 'Parmakla çiz', () => import('./draw.js').then(x => x.openDraw(ed, null))),
    tile('collage', 'collage', 'Kolaj', 'Çok fotoğraf, hazır düzen', () => import('./collage.js').then(x => x.openCollage(ed))),
    tile('beforeafter', 'compare', 'Önce / sonra', 'Kaydırma çizgili, yan yana', () => import('./beforeafter.js').then(x => x.openBeforeAfter(ed))),
    tile('infocard', 'clipboard', 'İlan bilgi kartı', 'Oda, m², kat, fiyat ikonlu', () => import('./infocard.js').then(x => x.openInfoCard(ed))),
    tile('floorplan', 'grid', 'Kat planı', 'Oda ölçüleriyle', () => import('./floorplan.js').then(x => x.openFloorPlan(ed))),
    tile('plate', 'blur', 'Plaka kapat', 'Dokun, bulsun', () => import('./plate.js').then(x => x.openPlate(ed))),
    tile('hide', 'blur', 'Gizle', 'Yüz, yazı', () => ed.addHide('blur')),
  ];
  const sp = { style: 'plain', color: 'brand', gradient: true, ...((await kv.get('socialPrefs').catch(() => null)) || {}) };
  const quickSoc = ['instagram', 'tiktok', 'youtube', 'facebook', 'whatsapp', 'x', 'threads', 'googlemaps'].map(id => SOCIAL_ICONS.find(i => i.id === id)).filter(Boolean);
  const socThumb = ic => { const sp2 = h('span', { class: 'soc-thumb', 'aria-hidden': 'true' }); sp2.innerHTML = `<svg viewBox="0 0 24 24" width="26" height="26"><path d="${ic.d}" fill="${ic.hex}"/></svg>`; return sp2; };
  const sosyal = [
    ...quickSoc.map(ic => h('button', { class: 'tile add-tile soc-quick', type: 'button', id: 'add-soc-' + ic.id, title: ic.label, onclick: done(() => {
      const ls = socialIconLayers(doc, ic, { style: sp.style, color: sp.color, gradient: sp.gradient, clientColor: colors.primary, size: m * 0.12, ...nextIconSpot(doc, m * 0.12) });
      for (const L of ls) addLayer(doc, L); ed.select(ls[ls.length - 1].id); ed.commit();
    }) }, socThumb(ic), h('b', {}, ic.label))),
    tile('social', 'sparkle', 'Tüm ikonlar', `${SOCIAL_ICONS.length} marka, takip satırı`, () => import('./social.js').then(x => x.openSocial(ed))),
    tile('qr', 'grid', 'QR kod', 'Web, WhatsApp, konum', () => import('./qr.js').then(x => x.openQR(ed))),
  ];
  const stickers = tradeStickers(client, STICKERS).map(p => h('button', { class: 'stk-cell', type: 'button', id: 'add-stk-' + p.id, title: p.label, onclick: done(() => placeSticker(ed, p, { colors, font: heading })) }, stickerPreview(p, colors)));

  const info = [];
  if (client) {
    const o = client.office || {}, phone = o.phone || client.people?.[0]?.phone || '';
    const add = (id, ic, label, text) => { if (String(text || '').trim()) info.push(h('button', { class: 'chip add-info', type: 'button', id: 'add-info-' + id, onclick: done(() => placeContact(ed, { ic, label, text: String(text).trim(), font: body })) }, label)); };
    add('phone', 'ahize', 'Telefon', phone);
    add('address', 'konum', 'Adres', o.address);
    add('web', 'kure', 'Web sitesi', o.web);
    add('ig', 'kamera', 'Instagram', igHandle(o.instagram));
    add('mail', 'zarf', 'E-posta', o.email);
    add('hours', 'saat', 'Çalışma saatleri', o.hours);
    const plain = (id, label, text) => { if (String(text || '').trim()) info.push(h('button', { class: 'chip add-info', type: 'button', id: 'add-info-' + id, onclick: done(() => ed.addText({ text: String(text).trim(), font: body, weight: nearestWeight(body, 500), size: Math.round(m * 0.035) })) }, label)); };
    plain('tags', 'Hashtagler', client.hashtags);
    plain('legal', 'Yasal bilgi', client.legal);
    for (const sn of client.snippets || []) plain('sn-' + sn.id, sn.label || 'Hazır yazı', sn.text);
  }

  // Emlakçılar / çalışanlar: vesikalık + ad, ünvan, telefon tek parça
  const people = (client?.people || []).filter(p => p.photo?.assetId || p.name);
  const peopleRow = people.map(p => h('div', { class: 'add-person', id: 'add-person-' + p.id },
    h('b', {}, p.name || 'Adsız'), h('small', {}, p.title || ''),
    h('div', { class: 'btnrow' },
      p.photo?.assetId ? h('button', { type: 'button', class: 'chip', id: 'add-person-cut-' + p.id, onclick: done(() => placePerson(ed, client, p, { mode: 'cut', colors, heading, body })) }, cutoutOf(p) ? 'Arka plansız' : 'Kesik (hazırlanır)') : null,
      p.photo?.assetId ? h('button', { type: 'button', class: 'chip', id: 'add-person-round-' + p.id, onclick: done(() => placePerson(ed, client, p, { mode: 'round', colors, heading, body })) }, 'Yuvarlak') : null,
      h('button', { type: 'button', class: 'chip', id: 'add-person-text-' + p.id, onclick: done(() => placePerson(ed, client, p, { mode: 'text', colors, heading, body })) }, 'Sadece bilgi'))));
  const parts = await listParts().catch(() => []);
  const partGrid = h('div', { class: 'part-grid', id: 'add-parts' });
  const drawParts = list => partGrid.replaceChildren(...list.map(pt => h('div', { class: 'part-cell', id: 'add-part-' + pt.id },
    h('button', { type: 'button', class: 'part-use', style: 'all:unset;display:flex;flex-direction:column;align-items:center;gap:4px;width:100%;cursor:pointer', onclick: done(async () => { await loadAssets(partAssetIds(pt)); await ed.placePart(pt); }) },
      pt.thumb ? h('img', { src: pt.thumb, alt: '' }) : icon('part'), h('span', {}, pt.label)),
    h('button', { type: 'button', class: 'btn ghost part-del', title: 'Sil', onclick: async e => { e.stopPropagation(); if (!(await confirmBox(`“${pt.label}” silinsin mi?`, "Parçalarım listesinden kalkar. Bunu kullanan işler etkilenmez.", { ok: "Sil", danger: true }))) return; await deletePart(pt.id); const rest = (await listParts()); drawParts(rest); } }, icon('x')))));
  drawParts(parts);
  const body2 = h('div', { class: 'col add-menu', id: 'add-menu' },
    h('h4', {}, 'Temel'), h('div', { class: 'grid add-grid' }, temel),
    h('h4', {}, 'Müşteri bilgisi'),
    info.length ? h('div', { class: 'chips wrap' }, info) : h('p', { class: 'tiny' }, client ? 'Müşteri kartında telefon, adres gibi bilgiler boş.' : 'Çalışmaya müşteri seçilirse telefon, adres, web, Instagram tek dokunuşla eklenir.'),
    client ? h('h4', {}, client.sector === 'emlak' ? 'Emlakçılar (vesikalık)' : 'Çalışanlar (vesikalık)') : null,
    client ? (people.length ? h('div', { class: 'col add-people' }, peopleRow) : h('p', { class: 'tiny' }, 'Müşteri kartının Emlakçılar bölümüne vesikalık eklersen burada tek dokunuşla gönderiye gelir.')) : null,
    h('h4', {}, 'Sosyal medya ve QR'), h('div', { class: 'grid add-grid' }, sosyal),
    h('h4', {}, 'Materyaller'),
    h('button', { class: 'btn block mat-open', type: 'button', id: 'add-materials', onclick: done(() => import('./materials.js').then(m => m.openMaterials(ed))) }, icon('star'), h('span', {}, `${MAT_COUNT} rozet, fiyat etiketi, kurdele, balon, ok ve ikon`)),
    h('h4', {}, 'Hazır yazılar'),
    h('button', { class: 'btn block mat-open', type: 'button', id: 'add-textsets', onclick: done(() => import('./textsets.js').then(m => m.openTextSets(ed))) }, icon('text'), h('span', {}, `${TS_COUNT} başlık, fiyat, kampanya, menü ve tebrik yazısı`)),
    h('h4', {}, 'Hazır etiketler'), h('div', { class: 'stk-grid' }, stickers),
    h('p', { class: 'tiny' }, 'Etiketin yazısına iki kez dokunup değiştirebilirsin. Etiket tek parça taşınır; ayırmak için alttaki Ayır.'),
    h('h4', {}, 'Şekil, çizgi, ikon'), h('div', { class: 'grid add-grid' }, sekil),
    h('h4', {}, 'Parçalarım'),
    parts.length ? partGrid : h('p', { class: 'tiny', id: 'add-parts-empty' }, 'Sık kullandığın bir etiketi, iletişim satırını ya da logo + yazı ikilisini seç, alttan “Parçalarıma kaydet”e dokun. Burada her işte tek dokunuşla hazır olur.'));
  s = sheet({ title: 'Ekle', cls: 'ed-sheet', body: body2 });
  return s;
}

export async function placeSticker(ed, preset, { colors = {}, font = 'Montserrat' } = {}) {
  const doc = ed.doc, w = nearestWeight(font, 800);
  await ensureFont(font, w).catch(() => {}); invalidateTextCache();
  const [S, T] = addSticker(doc, preset, { colors, font, weight: w });
  const inner = preset.shape === 'circle' || preset.shape === 'burst' ? [0.62, 0.5] : [0.84, 0.62];
  T.size = Math.round(S.h * 0.6);
  fitInto(T, S.w * inner[0], S.h * inner[1]);
  ed.select(T.id); ed.commit();
  toast('Etiket eklendi. Yazısına iki kez dokun, değiştir', { ms: 1800 });
  return [S, T];
}

export async function placeContact(ed, { ic, label, text, font = 'Inter' }) {
  const doc = ed.doc, w = nearestWeight(font, 600);
  await ensureFont(font, w).catch(() => {}); invalidateTextCache();
  const light = doc.layers.some(l => l.type === 'image' && l.assetId) ? '#ffffff' : '#16181d';
  const [I, T] = contactLayers(doc, { d: iconById(ic)?.d || iconById('onay').d, text, color: light, font, weight: w, label });
  ed.syncTextBox(T);
  // ikonu yazının gerçek genişliğine göre yeniden hizala
  const gap = Math.round(T.size * 0.45), total = I.w + gap + T.w, left = doc.w / 2 - total / 2;
  I.x = left + I.w / 2; T.x = left + I.w + gap + T.w / 2;
  addLayer(doc, I); addLayer(doc, T);
  ed.select(T.id); ed.commit();
  return [I, T];
}

async function addClientLogo(ed, client) {
  const doc = ed.doc, lg = client.logos.color || client.logos.white || client.logos.original;
  await loadAssets([lg.assetId]).catch(() => {});
  const L = createImageLayer(doc, { assetId: lg.assetId, natW: lg.w, natH: lg.h, name: 'Logo', type: 'logo' });
  L.name = uniqueName(doc, 'Logo');
  addLayer(doc, L); ed.select(L.id); ed.commit();
}

// Vesikalık + ad, ünvan, telefon: kesik (arka plansız), yuvarlak ya da yalnız yazı. Hepsi tek parça (bağlı) eklenir.
export async function placePerson(ed, client, p, { mode = 'cut', colors = DEFAULT_COLORS, heading = 'Montserrat', body = 'Inter' } = {}) {
  const doc = ed.doc, m = Math.min(doc.w, doc.h), out = [];
  let cut = cutoutOf(p);
  if (mode === 'cut' && !cut && p.photo?.assetId) {
    toast('Arka plan ayrılıyor…', { ms: 2500 });
    const { ensureCutout } = await import('./personcut.js');
    cut = await ensureCutout(p).catch(() => null);
    if (cut) { const { saveClient } = await import('../core/clients.js'); const real = client.people.find(x => x.id === p.id); if (real) { real.cutout = cut; await saveClient(client).catch(() => {}); } }
    else toast('Arka plan ayrılamadı; fotoğraf yuvarlak çerçeveyle eklendi', { ms: 2600 });
  }
  const cx = doc.w * 0.5; let y = doc.h * 0.62;
  if (mode !== 'text' && p.photo?.assetId) {
    if (mode === 'cut' && cut) {
      await loadAssets([cut.assetId]).catch(() => {});
      const L = createImageLayer(doc, { assetId: cut.assetId, natW: cut.w, natH: cut.h, name: 'Vesikalık: ' + (p.name || 'kişi') });
      const hh = m * 0.42, ww = hh * cut.w / cut.h; L.w = ww; L.h = hh; L.x = cx; L.y = y - hh / 2 + m * 0.02; L.cutout = true;
      out.push(L); y = L.y + hh / 2 + m * 0.02;
    } else {
      await loadAssets([p.photo.assetId]).catch(() => {});
      const ph = p.photo; const L = createImageLayer(doc, { assetId: ph.assetId, natW: ph.w, natH: ph.h, name: 'Vesikalık: ' + (p.name || 'kişi') });
      const sz = m * 0.26; L.w = L.h = sz; L.mask = 'ellipse';
      // kare kırpma: yüz genelde üst kısımdadır
      if (ph.h >= ph.w) { const ch = ph.w / ph.h; L.crop = { x: 0, w: 1, h: ch, y: Math.min(1 - ch, 0.08) }; }
      else { const cw = ph.h / ph.w; L.crop = { y: 0, h: 1, w: cw, x: (1 - cw) / 2 }; }
      L.x = cx; L.y = y - sz / 2; out.push(L); y = L.y + sz / 2 + m * 0.03;
    }
  }
  const lines = [[p.name, heading, 800, 0.05, colors.dark], [p.title, body, 500, 0.032, colors.primary], [p.phone, body, 600, 0.034, colors.dark]].filter(x => String(x[0] || '').trim());
  for (const [text, font, weight, k, color] of lines) {
    const T = createTextLayer(doc, { text: String(text).trim(), font, weight: nearestWeight(font, weight), size: Math.round(m * k), color, align: 'center' });
    T.name = text === p.name ? 'Ad' : text === p.title ? 'Ünvan' : 'Telefon';
    T.x = cx; ensureFont(font, T.weight).catch(() => {});
    fitInto(T, doc.w * 0.8, m * k * 2.4);
    T.y = y + T.h / 2; y += T.h + m * 0.006;
    out.push(T);
  }
  if (!out.length) return toast('Bu kişide fotoğraf ya da bilgi yok');
  // tuvalden taşıyorsa grubu yukarı al
  const bottom = Math.max(...out.map(L => L.y + L.h / 2)), shift = Math.max(0, bottom - doc.h * 0.97);
  for (const L of out) { L.y -= shift; L.name = uniqueName(doc, L.name); }
  if (out.length > 1) relink(out);
  for (const L of out) addLayer(doc, L);
  invalidateTextCache();
  ed.select(out[0].id); ed.commit();
  return out;
}
