// Müşteri kartları: logo (renkli/beyaz/siyah otomatik), renkler logodan, fontlar, çalışanlar,
// ofis bilgileri, hazır yazılar, etiketler, yasal bilgi ve geçmiş işler. Her şey otomatik kaydedilir.
import { h, icon, btn, iconBtn, toast, confirmBox, sheet, toggle, colorField, field, pickFiles } from './dom.js';
import { placePicker } from './placepicker.js';
import { onHideFlush } from '../core/autosave.js';
import { sectorOf, createClient, listClients, getClient, saveClient, trashClient, restoreClient, purgeClient, listTrashedClients, clientDaysLeft, CLIENT_TRASH_DAYS, cutoutOf, clientAssetIds, searchClients, normalizeHashtags, igHandle } from '../core/clients.js';
import { removeFlatBackground, recolor, hasTransparency, averageOpaque, extractColors, paletteRoles, alphaBounds, logoSolid } from '../core/brand.js';
import { listProjects } from '../core/store.js';
import { importImage, importPortrait, importCanvasAsset, assetCanvas, loadAssets, cache as assetCache } from './assets.js';
import { fontState, CATEGORIES, ensureFont, nearestWeight } from './fonts.js';
import { uid, debounce, formatDateTR } from '../core/util.js';
import { registerCommands } from './commands.js';
import { tradeLabel, tradeOf, tradeProfile, applyTrade } from '../core/trades.js';
import { openTradePicker } from './tradepick.js';
import { ensureCutout } from './personcut.js';
import { removeLogoBackground } from '../core/logomatte.js';

const COLOR_LABELS = { primary: 'Ana renk', secondary: 'İkinci renk', accent: 'Vurgu', dark: 'Koyu', light: 'Açık', paper: 'Zemin' };
const LOGO_LABELS = { color: 'Renkli', white: 'Beyaz', black: 'Siyah' };

// ——— Logo işleme: düz zemini sil, boşluğu kırp, beyaz ve siyah çeşidini üret, renkleri çıkar ———
export async function processLogo(originalId, { removeBg = true } = {}) {
  const cv = await assetCanvas(originalId, 2400);
  if (!cv) throw new Error('Logo açılamadı');
  const x = cv.getContext('2d', { willReadFrequently: true });
  const img = x.getImageData(0, 0, cv.width, cv.height);
  let removed = 0;
  if (removeBg && !hasTransparency(img)) { const r = removeLogoBackground(img); removed = r.ok ? r.removed : removeFlatBackground(img).removed; }
  const b = alphaBounds(img, 10) || { x: 0, y: 0, w: cv.width, h: cv.height };
  const pad = Math.round(Math.max(b.w, b.h) * 0.02);
  const bx = Math.max(0, b.x - pad), by = Math.max(0, b.y - pad);
  const bw = Math.min(cv.width - bx, b.w + pad * 2), bh = Math.min(cv.height - by, b.h + pad * 2);
  const out = document.createElement('canvas'); out.width = bw; out.height = bh;
  const ox = out.getContext('2d', { willReadFrequently: true });
  const tmp = document.createElement('canvas'); tmp.width = cv.width; tmp.height = cv.height; tmp.getContext('2d').putImageData(img, 0, 0);
  ox.drawImage(tmp, bx, by, bw, bh, 0, 0, bw, bh);
  const data = ox.getImageData(0, 0, bw, bh);
  const avg = averageOpaque(data);
  const colors = paletteRoles(extractColors(data.data, { k: 6 }));
  const color = await importCanvasAsset(out, { name: 'logo-renkli.png' });
  const variant = async (hex, name) => {
    const c = document.createElement('canvas'); c.width = bw; c.height = bh;
    const id = recolor(new ImageData(new Uint8ClampedArray(data.data), bw, bh), hex);
    c.getContext('2d').putImageData(id, 0, 0);
    const a = await importCanvasAsset(c, { name });
    return { assetId: a.id, w: a.w, h: a.h, avg: hex };
  };
  return {
    removed: removed > 0,
    logos: {
      color: { assetId: color.id, w: color.w, h: color.h, avg, solid: logoSolid(data) },
      white: await variant('#ffffff', 'logo-beyaz.png'),
      black: await variant('#111111', 'logo-siyah.png'),
    },
    colors,
  };
}

function logoPreview(a, dark) {
  const box = h('div', { class: 'logo-slot' + (dark ? ' dark' : '') });
  if (a?.assetId) {
    const c = assetCache.get(a.assetId);
    if (c) { const cv = document.createElement('canvas'); const k = Math.min(160 / c.w, 72 / c.h, 1); cv.width = Math.max(1, Math.round(c.w * k)); cv.height = Math.max(1, Math.round(c.h * k)); cv.getContext('2d').drawImage(c.img, 0, 0, cv.width, cv.height); box.append(cv); }
  } else box.append(h('span', { class: 'tiny' }, 'Yok'));
  return box;
}

// "ahmet-yilmaz_vesikalik.jpg" → "Ahmet Yilmaz"
export function nameFromFile(fn) {
  const base = String(fn || '').replace(/\.[^.]+$/, '').replace(/[_\-.]+/g, ' ').replace(/\b(vesikalik|vesikalık|foto|fotograf|img|dsc|photo|kisi)\b/gi, ' ').replace(/\d+/g, ' ').replace(/\s+/g, ' ').trim();
  return base.split(' ').filter(Boolean).map(w => w.charAt(0).toLocaleUpperCase('tr') + w.slice(1).toLocaleLowerCase('tr')).join(' ');
}
function personAvatar(p, size = 44) {
  const el = h('span', { class: 'avatar', style: { width: size + 'px', height: size + 'px' } });
  const c = p?.photo?.assetId && assetCache.get(p.photo.assetId);
  if (c) { const cv = document.createElement('canvas'); cv.width = cv.height = size * 2; const k = Math.max(cv.width / c.w, cv.height / c.h); cv.getContext('2d').drawImage(c.img, (cv.width - c.w * k) / 2, (cv.height - c.h * k) / 4, c.w * k, c.h * k); el.append(cv); }
  else el.append(icon('user'));
  return el;
}

// ——— Liste ekranı ———
// Müşteriyi sil: onay sorulur, kart "Silinen müşteriler"e gider; bildirimdeki Geri al ya da Silinenler'den geri gelir.
export async function askDeleteClient(app, c, flush = async () => {}) {
  const ok = await confirmBox(`${c.name} silinsin mi?`, `Müşteri kartı (logo, renkler, kişiler, ofis bilgileri) bütün cihazlarından kalkar. ${CLIENT_TRASH_DAYS} gün boyunca Müşteriler › Silinenler'den geri getirebilirsin, sonra kalıcı silinir. Bu müşteriyle yaptığın çalışmalar silinmez.`, { ok: 'Sil', danger: true });
  if (!ok) return false;
  // Kart açıkken kapanışta kendi kopyasını kaydeder: silme işareti o kopyaya da konur ki geri yazılmasın
  c.deletedAt = Date.now();
  await flush();
  await trashClient(c.id, c.deletedAt);
  openClients(app);
  toast(`${c.name} silindi`, { action: { label: 'Geri al', id: 'cl-undo', fn: async () => { await restoreClient(c.id); toast('Müşteri geri geldi', { kind: 'ok' }); openClients(app); } } });
  return true;
}

export async function openTrashedClients(app) {
  const list = h('div', { class: 'cl-list', id: 'cl-trash-list' });
  const draw = async () => {
    const all = await listTrashedClients();
    for (const c of all) await loadAssets(clientAssetIds(c).filter(id => id !== c.logos?.original?.assetId)).catch(() => {});
    if (!all.length) { list.replaceChildren(h('div', { class: 'empty' }, 'Silinen müşteri yok.')); return; }
    list.replaceChildren(...all.map(c => h('div', { class: 'cl-card', id: 'cl-tr-' + c.id },
      logoPreview(c.logos.color || c.logos.black, false),
      h('div', { class: 'grow' }, h('b', {}, c.name), h('small', {}, `${clientDaysLeft(c)} gün sonra kalıcı silinecek`)),
      btn('Geri getir', async () => { await restoreClient(c.id); toast('Müşteri geri geldi', { kind: 'ok' }); draw(); }, { icon: 'restore', cls: 'ghost', id: 'cl-tr-back-' + c.id }),
      btn('Kalıcı sil', async () => {
        if (!(await confirmBox('Kalıcı silinsin mi?', `${c.name} bu cihazdan ve buluttaki yedekten tamamen silinir, onay linkleri kapanır. Bu geri alınamaz. Çalışmalar kalır.`, { ok: 'Kalıcı sil', danger: true }))) return;
        await purgeClient(c.id);
        await import('./approval.js').then(m => m.dropClientApprovals(c.id)).catch(() => {});
        toast('Kalıcı silindi'); draw();
      }, { icon: 'trash', cls: 'ghost danger-t', id: 'cl-tr-del-' + c.id }))));
  };
  await draw();
  const top = h('header', { class: 'top' },
    iconBtn('back', 'Müşterilere dön', () => openClients(app)),
    h('h1', { class: 'title' }, 'Silinen müşteriler'),
    iconBtn('gear', 'Ayarlar', () => app.openSettings()));
  const body = h('main', { class: 'start-b' },
    h('p', { class: 'muted' }, `Silinen müşteriler ${CLIENT_TRASH_DAYS} gün burada kalır, sonra kendiliğinden kalıcı silinir.`), list);
  app.mount(h('div', { class: 'view' }, top, body));
}

export async function openClients(app, { archived = false } = {}) {
  const all = await listClients({ archived });
  for (const c of all) await loadAssets(clientAssetIds(c).filter(id => id !== c.logos?.original?.assetId));
  const q = h('input', { class: 'inp', type: 'search', placeholder: 'Müşteri ara', 'aria-label': 'Müşteri ara', oninput: () => draw() });
  const list = h('div', { class: 'cl-list' });
  const draw = () => {
    const items = searchClients(all, q.value);
    if (!items.length) { list.replaceChildren(h('div', { class: 'empty' }, archived ? 'Arşivde müşteri yok.' : all.length ? 'Aramaya uyan müşteri yok.' : 'Henüz müşteri yok. Logosunu bir kere ekle, bütün şablonlar kendiliğinden dolsun.')); return; }
    list.replaceChildren(...items.map(c => h('button', { class: 'cl-card', type: 'button', onclick: () => openClientEditor(app, c.id) },
      logoPreview(c.logos.color || c.logos.black, false),
      h('div', { class: 'grow' }, h('b', {}, c.name), h('small', {}, [tradeLabel(c), igHandle(c.office.instagram)].filter(Boolean).join(' · ')),
        h('div', { class: 'dots' }, ['primary', 'secondary', 'dark'].map(k => h('i', { style: { background: c.colors[k] } })))),
      icon('right'))));
  };
  draw();
  const top = h('header', { class: 'top' },
    iconBtn('home', 'Başlangıç ekranı', () => app.openStart()),
    h('h1', { class: 'title' }, archived ? 'Arşivdeki müşteriler' : 'Müşteriler'),
    iconBtn('sparkle', 'Layer AI: yaz, yapsın', () => app.openFinder(), 'finder-btn'),
    iconBtn('gear', 'Ayarlar', () => app.openSettings()));
  const body = h('main', { class: 'start-b' },
    h('div', { class: 'row' }, q, archived ? null : btn('Yeni müşteri', () => newClient(app), { icon: 'plus', cls: 'primary', id: 'cl-new' })),
    list,
    h('div', { class: 'btnrow', style: { justifyContent: 'center' } },
      archived ? btn('Müşterilere dön', () => openClients(app), { icon: 'back', cls: 'ghost' }) : btn('Arşivdekiler', () => openClients(app, { archived: true }), { icon: 'folder', cls: 'ghost' }),
      archived ? null : btn('Silinenler', () => openTrashedClients(app), { icon: 'trash', cls: 'ghost', id: 'cl-trash' }),
      btn('Şablondan başla', () => app.openTemplates({}), { icon: 'stack', cls: 'ghost' })));
  registerCommands('clients', { 'client-new': () => newClient(app) });
  app.mount(h('div', { class: 'view' }, top, body));
}

async function newClient(app) {
  const c = createClient({ name: 'Yeni müşteri' });
  await saveClient(c);
  openClientEditor(app, c.id, { fresh: true });
}

// ——— Müşteri kartı düzenleme ———
let offHide = null;
export async function openClientEditor(app, id, { fresh = false } = {}) {
  const c = await getClient(id);
  if (!c) { toast('Müşteri bulunamadı', { kind: 'bad' }); return openClients(app); }
  await loadAssets(clientAssetIds(c));
  let saving = Promise.resolve();
  const persist = debounce(() => { saving = saveClient(c).catch(e => toast('Kaydedilemedi: ' + (e.message || e), { kind: 'bad' })); }, 400);
  const save = () => { persist(); };
  const flush = async () => { persist.flush?.(); await saving; await saveClient(c); };
  offHide?.(); offHide = onHideFlush(() => persist.flush?.()); // arka plana geçerken yazmayı bekletme

  const body = h('main', { class: 'start-b cl-edit' });
  const titleEl = h('h1', { class: 'title' }, c.name);
  const top = h('header', { class: 'top' },
    iconBtn('back', 'Müşterilere dön', async () => { await flush(); openClients(app); }),
    titleEl,
    iconBtn('sparkle', 'Layer AI: yaz, yapsın', () => app.openFinder(), 'finder-btn'));
  const goTpl = h('div', { class: 'col' }, btn('Bu müşteri için şablon seç', async () => { await flush(); app.openTemplates({ clientId: c.id }); }, { icon: 'stack', cls: 'primary block', id: 'cl-templates' }),
    btn('Aylık rapor (PDF)', async () => { await flush(); (await import('./report.js')).openReport(app, { clientId: c.id }); }, { icon: 'report', cls: 'block', id: 'cl-report' }),
    btn('Çekim listesi', async () => { await flush(); (await import('./shotlist.js')).openShotList(app, { clientId: c.id }); }, { icon: 'camera', cls: 'block', id: 'cl-shots' }),
    btn('Özel günler', async () => { await flush(); (await import('./specialdays.js')).openSpecialDays(app, { clientId: c.id }); }, { icon: 'gift', cls: 'block', id: 'cl-special' }),
    btn('Onay linki', async () => { await flush(); (await import('./approval.js')).openApproval(app, { clientId: c.id }); }, { icon: 'share', cls: 'block', id: 'cl-approval' }));

  const sec = (title, idAttr, ...kids) => h('section', { class: 'cl-sec', id: idAttr }, h('h2', {}, title), ...kids);
  const apBlock = await import('./approval.js').then(m => m.clientApprovalBlock(app, c.id, flush)).catch(() => null);

  // Genel
  const nameI = h('input', { class: 'inp', value: c.name, id: 'cl-name', oninput: () => { c.name = nameI.value.trim() || 'Adsız müşteri'; titleEl.textContent = c.name; save(); } });
  const tradeBtn = h('button', { type: 'button', class: 'inp trade-btn', id: 'cl-trade', onclick: () => pickTrade() });
  const tradeNote = h('div', { class: 'tiny', id: 'cl-trade-note' });
  const drawTrade = () => {
    tradeBtn.replaceChildren(icon(tradeOf(c).main.icon || 'tag'), h('span', { class: 'grow' }, c.trade?.main ? tradeLabel(c) : 'Seç (emlak, yemek, berber, oto yıkama…)'), icon('down'));
    const p = tradeProfile(c);
    tradeNote.textContent = p.note || 'Seçtiğin dal; şablonları, cümle bankasını, hazır etiketleri, öne çıkan kapaklarını, hashtag, font ve renk önerilerini ayarlar.';
  };
  async function pickTrade() {
    const v = await openTradePicker({ current: c.trade });
    if (!v) return;
    const r = applyTrade(c, v.main, v.sub);
    Object.assign(c, r.client);
    save(); drawTrade(); drawFonts(); drawColors();
    try { tags.value = c.hashtags || ''; tagInfo.textContent = tagCount(); } catch { /* bölüm henüz çizilmedi */ }
    const did = [r.changes.some(x => x.startsWith('Fontlar')) && 'font', r.changes.some(x => x.startsWith('Etiket')) && 'hashtag', r.changes.some(x => x.startsWith('Renk')) && 'renk önerisi'].filter(Boolean);
    toast(`${r.profile.label} seçildi.${did.length ? ' ' + did.join(', ').replace(/^./, ch => ch.toLocaleUpperCase('tr-TR')) + ' ayarlandı;' : ''} şablon, cümle ve etiketler bu dala göre sıralanacak.`, { kind: 'ok', ms: 4500 });
  }
  drawTrade();
  const general = sec('Genel', 'cl-general', h('div', { class: 'grid2' }, field('Firma adı', nameI), field('Meslek dalı', tradeBtn)), tradeNote);
  if (fresh) setTimeout(() => { nameI.focus(); nameI.select(); if (!c.trade?.main) pickTrade(); }, 60);

  // Logo
  const logoBox = h('div', {});
  const drawLogos = () => {
    const has = !!c.logos.color;
    logoBox.replaceChildren(
      has ? h('div', { class: 'logo-row' }, ['color', 'white', 'black'].map(k => h('div', { class: 'col center' }, logoPreview(c.logos[k], k === 'white'), h('small', {}, LOGO_LABELS[k]),
        btn('Değiştir', () => replaceVariant(k), { cls: 'sm ghost' })))) : h('div', { class: 'empty' }, 'Logo yok. Yüklediğinde beyaz ve siyah çeşidi kendiliğinden hazırlanır, renkler logodan alınır.'),
      h('div', { class: 'btnrow' }, btn(has ? 'Yeni logo yükle' : 'Logo yükle', () => uploadLogo(), { icon: 'logo', cls: has ? '' : 'primary', id: 'cl-logo' }),
        has ? btn('Logoyu kaldır', async () => { if (!(await confirmBox('Logo kaldırılsın mı?', 'Şablonlarda logonun yerine firma adı yazıyla görünür.', { ok: 'Kaldır', danger: true }))) return; c.logos = { original: null, color: null, white: null, black: null }; save(); drawLogos(); }, { icon: 'trash', cls: 'ghost' }) : null),
      c.logos.original ? toggle('Logonun düz arka planını otomatik sil', c.logoBgRemove !== false, async v => { c.logoBgRemove = v; await reprocess(); }) : '');
  };
  async function uploadLogo() {
    const [f] = await pickFiles({ accept: 'image/png,image/svg+xml,image/webp,image/jpeg,image/*' }); if (!f) return;
    try {
      toast('Logo hazırlanıyor…', { ms: 1500 });
      const a = await importImage(f, { kind: 'logo' });
      c.logos.original = { assetId: a.id, w: a.w, h: a.h };
      await reprocess(true);
    } catch (e) { toast(e.message || 'Logo açılamadı', { kind: 'bad' }); }
  }
  async function reprocess(announce = false) {
    const r = await processLogo(c.logos.original.assetId, { removeBg: c.logoBgRemove !== false });
    c.logos = { ...c.logos, ...r.logos };
    if (c.colorsAuto !== false) { c.colors = { ...c.colors, ...r.colors }; drawColors(); }
    save(); drawLogos();
    if (announce) toast(r.removed ? 'Logo hazır: düz arka planı silindi, beyaz ve siyah çeşidi yapıldı, renkler logodan alındı.' : 'Logo hazır: beyaz ve siyah çeşidi yapıldı, renkler logodan alındı.', { kind: 'ok', ms: 4000 });
  }
  async function replaceVariant(k) {
    const [f] = await pickFiles({ accept: 'image/*' }); if (!f) return;
    const a = await importImage(f, { kind: 'logo' });
    const cv = await assetCanvas(a.id, 1600);
    const avg = averageOpaque(cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, cv.width, cv.height));
    c.logos[k] = { assetId: a.id, w: a.w, h: a.h, avg };
    await loadAssets([a.id]); save(); drawLogos(); toast(`${LOGO_LABELS[k]} logo değişti`);
  }
  drawLogos();
  const logoSec = sec('Logo', 'cl-logos', logoBox);

  // Renkler
  const colorBox = h('div', {});
  const drawColors = () => {
    colorBox.replaceChildren(
      h('div', { class: 'grid2' }, Object.keys(COLOR_LABELS).map(k => colorField(COLOR_LABELS[k], c.colors[k], v => { c.colors[k] = v; c.colorsAuto = false; save(); }, null))),
      h('div', { class: 'btnrow' }, c.logos.color ? btn('Renkleri logodan yeniden al', async () => {
        const cv = await assetCanvas(c.logos.color.assetId, 800); const d = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, cv.width, cv.height);
        c.colors = { ...c.colors, ...paletteRoles(extractColors(d.data, { k: 6 })) }; c.colorsAuto = true; save(); drawColors(); toast('Renkler logodan alındı');
      }, { icon: 'palette', cls: 'sm' }) : null),
      h('div', { class: 'tiny' }, c.colorsAuto !== false ? 'Renkler logodan otomatik alındı. Elle değiştirirsen senin seçimin korunur.' : 'Renkleri elle seçtin; logoyu değiştirsen de korunur.'));
  };
  drawColors();
  const colorSec = sec('Marka renkleri', 'cl-colors', colorBox);

  // Fontlar
  const fontBox = h('div', {});
  const fontSelect = (role, label) => {
    const sel = h('select', { class: 'inp', onchange: async () => {
      c.fonts[role] = sel.value;
      if (role === 'heading') c.fonts.headingW = nearestWeight(sel.value, c.fonts.headingW || 700);
      if (role === 'body') c.fonts.bodyW = nearestWeight(sel.value, c.fonts.bodyW || 400);
      save(); drawFonts();
    } }, CATEGORIES.filter(cat => fontState.list.some(f => f.cat === cat.id)).map(cat => h('optgroup', { label: cat.label },
      fontState.list.filter(f => f.cat === cat.id).map(f => h('option', { value: f.family, selected: f.family === c.fonts[role] }, f.family)))));
    if (!fontState.list.some(f => f.family === c.fonts[role])) sel.prepend(h('option', { value: c.fonts[role], selected: true }, c.fonts[role]));
    const w = role === 'heading' ? c.fonts.headingW : role === 'body' ? c.fonts.bodyW : 400;
    const sample = h('div', { class: 'font-sample', style: { fontFamily: `"${c.fonts[role]}"`, fontWeight: w } }, role === 'script' ? 'Hoş geldiniz' : role === 'heading' ? 'SATILIK DAİRE' : 'Şehir merkezinde, güneş alan çağdaş ev');
    ensureFont(c.fonts[role], w);
    return field(label, h('div', { class: 'col' }, sel, sample));
  };
  const drawFonts = () => fontBox.replaceChildren(fontSelect('heading', 'Başlık fontu'), fontSelect('body', 'Metin fontu'), fontSelect('script', 'El yazısı fontu'),
    h('div', { class: 'btnrow' }, btn('Meslek dalının önerdiğine dön', () => { c.fonts = { ...tradeProfile(c).fonts }; save(); drawFonts(); }, { cls: 'sm ghost' })));
  drawFonts();
  const fontSec = sec('Fontlar', 'cl-fonts', fontBox);

  // Çalışanlar
  const peopleBox = h('div', { class: 'col' });
  const drawPeople = () => {
    peopleBox.replaceChildren(
      c.people.length ? h('div', { class: 'tiny' }, `${c.people.length} kişi. Kişiye dokun: düzenle. Gönderi: o kişinin adı, unvanı, telefonu ve vesikalığıyla şablonlar.`) : null,
      ...(c.people.length ? c.people.map(p => h('div', { class: 'cl-person-row', dataset: { pid: p.id } },
        h('button', { class: 'cl-person', type: 'button', onclick: () => editPerson(p) }, personAvatar(p), h('div', { class: 'grow' }, h('b', {}, p.name || 'Adsız'), h('small', {}, [p.title, p.phone, p.photo?.assetId ? (cutoutOf(p) ? 'arka plansız hazır' : 'vesikalık var') : 'vesikalık yok'].filter(Boolean).join(' · '))), icon('pen')),
        btn('Gönderi', () => postFor(p), { icon: 'sparkle', cls: 'sm cl-pact', id: 'cl-post-' + p.id }))) : [h('div', { class: 'tiny' }, 'Emlakçı, usta, şef gibi şablonlarda adı, fotoğrafı ve telefonu görünecek kişiler. İstediğin kadar kişi ekleyebilirsin.')]),
      h('div', { class: 'btnrow' }, btn('Kişi ekle', () => editPerson(null), { icon: 'plus', cls: 'sm', id: 'cl-person-add' }),
        btn('Toplu vesikalık ekle', () => bulkPeople(), { icon: 'image', cls: 'sm', id: 'cl-people-bulk' })));
  };
  // Kişiyle gönderi: şablon kütüphanesi bu müşteri ve kişiyle açılır (yalnız kişili şablonlar, hepsi o kişiyle dolu)
  async function postFor(p) {
    await save();
    if (p.photo?.assetId && !cutoutOf(p)) ensureCutout(p).then(r => { if (r) save(); }).catch(() => {});
    const { openTemplates } = await import('./tplpick.js');
    openTemplates(app, { clientId: c.id, person: p.id });
  }
  // Kişinin vesikalığını beyaz damlalıkla temizle: kaydedilen saydam kopya şablonlarda kişinin arka plansız hâli olur
  async function cleanPhoto(cur, after) {
    if (!cur.photo?.assetId) return toast('Önce vesikalık ekle');
    const have = cutoutOf(cur);
    const src = await assetCanvas(have ? have.assetId : cur.photo.assetId, 2000);
    const { openColorKey } = await import('./colorkey.js');
    openColorKey({ title: (cur.name || 'Kişi') + ': zemini sil', src, trim: true, onSave: async cv => {
      const a = await importCanvasAsset(cv, { name: 'kisi-arkaplansiz.png', kind: 'photo', type: 'image/png' });
      cur.cutout = { assetId: a.id, w: a.w, h: a.h, of: cur.photo.assetId, manual: true };
      const real = c.people.find(x => x.id === cur.id); if (real) { real.cutout = cur.cutout; await save(); drawPeople(); }
      toast('Arka plansız vesikalık kaydedildi. Şablonlarda bu kullanılır.', { kind: 'ok' });
      after?.();
    } });
  }
  // Birden çok vesikalık: her fotoğraf bir kişi olur; ad dosya adından gelir, sonra düzeltilebilir. Arka planlar sırayla ayrılır.
  async function bulkPeople() {
    const files = await pickFiles({ accept: 'image/*', multiple: true }); if (!files.length) return;
    const added = [];
    for (const f of files) {
      try { const a = await importPortrait(f); const p = { id: uid('pp'), name: nameFromFile(f.name), title: c.sector === 'emlak' ? 'Gayrimenkul Danışmanı' : '', phone: '', photo: { assetId: a.id, w: a.w, h: a.h } }; c.people.push(p); added.push(p); }
      catch (e) { toast(`${f.name} açılamadı`, { kind: 'bad' }); }
    }
    if (!added.length) return;
    await save(); drawPeople();
    toast(`${added.length} kişi eklendi. Arka planlar ayrılıyor; adları kontrol et.`, { ms: 3200 });
    for (const p of added) { const r = await ensureCutout(p).catch(() => null); if (r) { p.cutout = r; await save(); drawPeople(); } }
  }
  function editPerson(p) {
    const isNew = !p;
    const cur = p ? { ...p } : { id: uid('pp'), name: '', title: '', phone: '', photo: null };
    const nm = h('input', { class: 'inp', value: cur.name, placeholder: 'Ad soyad' });
    const tt = h('input', { class: 'inp', value: cur.title, placeholder: 'Ünvan (ör. Gayrimenkul Danışmanı)' });
    const ph = h('input', { class: 'inp', value: cur.phone, type: 'tel', inputmode: 'tel', placeholder: '0 5xx xxx xx xx' });
    const av = h('div', { class: 'row' }, personAvatar(cur, 64));
    const photoB = btn(cur.photo ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle', async () => {
      const [f] = await pickFiles({ accept: 'image/*' }); if (!f) return;
      const a = await importPortrait(f); cur.photo = { assetId: a.id, w: a.w, h: a.h }; cur.cutout = null;
      av.replaceChildren(personAvatar(cur, 64)); photoB.lastChild.textContent = 'Fotoğrafı değiştir';
      // emlak şablonlarında danışman zeminin önünde durur: arka planı şimdiden ayrılır (arkada çalışır)
      ensureCutout(cur).then(r => { // vesikalık her meslekte arka plansız da hazırlanır (şablonlarda kesik kullanılır)
        const real = c.people.find(x => x.id === cur.id);
        if (r && real && real.photo?.assetId === r.of) { real.cutout = r; save(); }
      });
    }, { icon: 'image', cls: 'sm' });
    const commitP = () => { cur.name = nm.value.trim(); cur.title = tt.value.trim(); cur.phone = ph.value.trim(); const real = c.people.find(x => x.id === cur.id); if (real) Object.assign(real, cur); else c.people.push(cur); };
    const cleanB = btn('Zemini sil (beyaz damlalık)', () => { commitP(); save(); cleanPhoto(cur, () => av.replaceChildren(personAvatar(cur, 64))); }, { icon: 'eyedrop', cls: 'sm', id: 'cl-person-clean' });
    const s = sheet({ title: isNew ? 'Yeni kişi' : cur.name || 'Kişi', body: h('div', { class: 'col' }, h('div', { class: 'row wrap' }, av, photoB, cleanB), field('Ad soyad', nm), field('Ünvan', tt), field('Telefon', ph),
      h('div', { class: 'tiny' }, 'Vesikalığın arka planı kendiliğinden ayrılır. Fonda kalan parça olursa Zemini sil ile beyaz fona dokun; şablonlarda kişi önde durur.'),
      h('div', { class: 'btnrow' },
        btn('Kaydet', () => { commitP(); save(); drawPeople(); s.close(); }, { icon: 'check', cls: 'primary', id: 'cl-person-save' }),
        btn('Bu kişiyle gönderi', () => { commitP(); s.close(); drawPeople(); postFor(c.people.find(x => x.id === cur.id) || cur); }, { icon: 'sparkle', cls: 'sm', id: 'cl-person-post' }),
        isNew ? null : btn('Kaldır', async () => { if (!(await confirmBox('Kişi kaldırılsın mı?', `${cur.name || 'Bu kişi'} müşteri kartından çıkar. Önceki çalışmalar etkilenmez.`, { ok: 'Kaldır', danger: true }))) return; c.people = c.people.filter(x => x.id !== p.id); save(); drawPeople(); s.close(); }, { icon: 'trash', cls: 'danger', id: 'cl-person-del' }))) });
  }
  drawPeople();
  const peopleSec = sec(c.sector === 'emlak' ? 'Emlakçılar ve vesikalıklar' : 'Çalışanlar ve vesikalıklar', 'cl-people', peopleBox);

  // Ofis
  const off = (k, label, attrs = {}) => { const i = h(attrs.area ? 'textarea' : 'input', { class: 'inp', value: c.office[k] || '', rows: attrs.area ? 2 : undefined, type: attrs.type || 'text', inputmode: attrs.mode, placeholder: attrs.ph || '', oninput: () => { c.office[k] = i.value; save(); } }); if (attrs.area) i.value = c.office[k] || ''; return field(label, i); };
  const officeSec = sec('İletişim bilgileri', 'cl-office', h('div', { class: 'grid2' },
    off('phone', 'Telefon', { type: 'tel', mode: 'tel' }), off('instagram', 'Instagram', { ph: '@kullaniciadi' }),
    off('web', 'Web sitesi', { ph: 'www.ornek.com' }), off('email', 'E-posta', { type: 'email', mode: 'email' }),
    off('hours', 'Çalışma saatleri', { ph: 'Pzt–Cmt 09.00–19.00' }), off('whatsapp', 'WhatsApp', { type: 'tel', mode: 'tel', ph: 'Boşsa telefon' }),
    off('tiktok', 'TikTok', { ph: '@kullaniciadi' }), off('youtube', 'YouTube', { ph: '@kanal' }),
    off('facebook', 'Facebook', { ph: 'Sayfa adı' }), off('x', 'X', { ph: '@kullaniciadi' }),
    off('linkedin', 'LinkedIn', { ph: 'Şirket sayfası' }), off('maps', 'Harita bağlantısı', { ph: 'Google Haritalar linki' })),
    field('İl / ilçe', placePicker({ il: c.office.il, ilce: c.office.ilce, idPrefix: 'cl-place', onChange: v => { c.office.il = v.il; c.office.ilce = v.ilce; save(); } }).el),
    off('address', 'Adres', { area: true }));

  // Hazır yazılar
  const snipBox = h('div', { class: 'col' });
  const drawSnips = () => snipBox.replaceChildren(...c.snippets.map(sn => {
    const lb = h('input', { class: 'inp sm', value: sn.label, placeholder: 'Ad (ör. Slogan)', oninput: () => { sn.label = lb.value; save(); } });
    const tx = h('textarea', { class: 'inp', rows: 2, placeholder: 'Yazı', oninput: () => { sn.text = tx.value; save(); } }); tx.value = sn.text || '';
    return h('div', { class: 'snip' }, h('div', { class: 'row' }, lb, iconBtn('trash', 'Kaldır', () => { c.snippets = c.snippets.filter(x => x !== sn); save(); drawSnips(); }, 'sm')), tx);
  }), btn('Hazır yazı ekle', () => { c.snippets.push({ id: uid('sn'), label: '', text: '' }); save(); drawSnips(); }, { icon: 'plus', cls: 'sm' }));
  drawSnips();
  const snipSec = sec('Hazır yazılar', 'cl-snippets', h('div', { class: 'tiny' }, 'Slogan, kampanya cümlesi gibi sık kullandıkların. Editörde Marka panelinden tek dokunuşla eklenir.'), snipBox);

  // Açıklama, etiketler, yasal
  const tags = h('textarea', { class: 'inp', rows: 3, placeholder: '#emlak #turgutlu #satilikdaire', onchange: () => { c.hashtags = normalizeHashtags(tags.value); tags.value = c.hashtags; tagInfo.textContent = tagCount(); save(); }, oninput: () => { c.hashtags = tags.value; save(); } }); tags.value = c.hashtags || '';
  const tagCount = () => { const n = normalizeHashtags(c.hashtags).split(' ').filter(Boolean).length; return n > 30 ? `${n} etiket: Instagram en çok 30 etiket kabul eder.` : `${n} etiket`; };
  const tagInfo = h('div', { class: 'tiny' }, tagCount());
  const capEnd = h('textarea', { class: 'inp', rows: 3, placeholder: 'Ör. Detaylı bilgi için DM veya 0 5xx…', oninput: () => { c.captionEnd = capEnd.value; save(); } }); capEnd.value = c.captionEnd || '';
  const legal = h('input', { class: 'inp', value: c.legal || '', placeholder: 'Ör. Yetki Belgesi No: 4500000', oninput: () => { c.legal = legal.value; save(); } });
  const textSec = sec('Açıklama ve etiketler', 'cl-caption', field('Açıklama sonu (her gönderiye eklenir)', capEnd), field('Hashtag listesi', h('div', { class: 'col' }, tags, tagInfo)), field('Yasal bilgi (şablonların altında küçük yazı)', legal));

  // Geçmiş işler
  const pastBox = h('div', { class: 'recent' });
  listProjects().then(ps => {
    const mine = ps.filter(p => p.clientId === c.id);
    pastBox.replaceChildren(...(mine.length ? mine.map(p => h('div', { class: 'rcard', role: 'button', tabindex: 0, onclick: async () => { await flush(); app.openEditor(p.id); } },
      h('div', { class: 'th', style: { backgroundImage: p.thumb ? `url("${p.thumb}")` : 'none' } }), h('b', {}, p.name), h('small', {}, formatDateTR(p.updatedAt)))) : [h('div', { class: 'empty', style: { gridColumn: '1 / -1' } }, 'Bu müşteriyle henüz çalışma yok.')]));
  }).catch(() => {});
  const pastSec = sec('Geçmiş işler', 'cl-past', pastBox);

  const foot = h('div', { class: 'btnrow', style: { justifyContent: 'center' } },
    c.archivedAt ? btn('Arşivden çıkar', async () => { c.archivedAt = null; await flush(); toast('Müşteri geri geldi'); openClients(app); }, { icon: 'restore' })
      : btn('Arşive kaldır', async () => { if (!(await confirmBox('Arşive kaldırılsın mı?', 'Müşteri listeden kalkar, bilgileri ve çalışmaları silinmez. Arşivden geri getirebilirsin.', { ok: 'Arşive kaldır' }))) return; c.archivedAt = Date.now(); await flush(); toast('Arşive kaldırıldı'); openClients(app); }, { icon: 'folder', cls: 'ghost' }),
    btn('Müşteriyi sil', () => askDeleteClient(app, c, flush), { icon: 'trash', cls: 'ghost danger-t', id: 'cl-delete' }));

  body.append(...[goTpl, apBlock ? sec('Onay yanıtları', 'cl-ap-sec', apBlock) : null, general, logoSec, peopleSec, colorSec, fontSec, officeSec, snipSec, textSec, pastSec, foot].filter(Boolean));
  registerCommands('client', { 'client-trade': () => { general.scrollIntoView({ behavior: 'smooth' }); pickTrade(); }, 'client-logo': () => { logoSec.scrollIntoView({ behavior: 'smooth' }); }, 'client-colors': () => colorSec.scrollIntoView({ behavior: 'smooth' }) });
  const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
  document.addEventListener('visibilitychange', onHide);
  app.mount(h('div', { class: 'view' }, top, body));
  app._cleanup = () => { document.removeEventListener('visibilitychange', onHide); flush().catch(() => {}); };
}
