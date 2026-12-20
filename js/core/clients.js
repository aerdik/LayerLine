// Müşteri kartları: bir müşterinin bilgileri bir kere girilir, her şablon kendiliğinden dolar.
import { uid, clone, normTR } from './util.js';
import { store, gcAssets } from './store.js';
import { tradeLabel } from './trades.js';

export const SECTORS = [
  { id: 'emlak', label: 'Emlak', fonts: { heading: 'Montserrat', headingW: 800, body: 'Montserrat', bodyW: 500, script: 'Great Vibes' } },
  { id: 'yemek', label: 'Yemek / kafe', fonts: { heading: 'Bebas Neue', headingW: 400, body: 'Poppins', bodyW: 400, script: 'Dancing Script' } },
  { id: 'sanayi', label: 'Sanayi / servis', fonts: { heading: 'Oswald', headingW: 700, body: 'Inter', bodyW: 500, script: 'Kaushan Script' } },
  { id: 'giyim', label: 'Giyim / butik', fonts: { heading: 'Playfair Display', headingW: 700, body: 'Outfit', bodyW: 400, script: 'Allura' } },
  { id: 'galeri', label: 'Oto galeri', fonts: { heading: 'Saira Condensed', headingW: 700, body: 'Exo 2', bodyW: 500, script: 'Kaushan Script' } },
  { id: 'genel', label: 'Diğer', fonts: { heading: 'Montserrat', headingW: 800, body: 'Inter', bodyW: 500, script: 'Great Vibes' } },
];
export const sectorOf = id => SECTORS.find(s => s.id === id) || SECTORS[SECTORS.length - 1];

export const DEFAULT_COLORS = { primary: '#1f3a5f', secondary: '#c8a25a', accent: '#c8a25a', dark: '#16181d', light: '#ffffff', paper: '#f4f2ee' };

export function createClient({ name = 'Yeni müşteri', sector = 'genel' } = {}) {
  const s = sectorOf(sector);
  const now = Date.now();
  return {
    v: 1, id: uid('cl'), name, sector: s.id,
    logos: { original: null, color: null, white: null, black: null }, // her biri { assetId, w, h, avg }; original = yüklenen dosya
    logoBgRemove: true, // düz zemini otomatik sil
    colors: { ...DEFAULT_COLORS },
    colorsAuto: true, // logodan otomatik; elle değişince false
    fonts: { ...s.fonts },
    people: [], // { id, name, title, phone, photo: {assetId,w,h} }
    office: { phone: '', il: '', ilce: '', address: '', instagram: '', web: '', email: '', hours: '', whatsapp: '', tiktok: '', youtube: '', facebook: '', x: '', linkedin: '', maps: '' },
    snippets: [ // hazır yazılar
      { id: uid('sn'), label: 'Slogan', text: '' },
    ],
    hashtags: '',
    trade: null, // { main, sub } meslek dalı (core/trades.js)
    captionEnd: '',
    legal: '',
    archivedAt: null,
    createdAt: now, updatedAt: now,
  };
}

export function migrateClient(c) {
  const base = createClient({ name: c?.name, sector: c?.sector });
  const out = { ...base, ...clone(c || {}) };
  out.logos = { ...base.logos, ...(out.logos || {}) };
  out.colors = { ...DEFAULT_COLORS, ...(out.colors || {}) };
  out.fonts = { ...sectorOf(out.sector).fonts, ...(out.fonts || {}) };
  out.office = { ...base.office, ...(out.office || {}) };
  out.people = Array.isArray(out.people) ? out.people : [];
  out.snippets = Array.isArray(out.snippets) ? out.snippets : [];
  out.trade = out.trade && typeof out.trade === 'object' && out.trade.main ? { main: String(out.trade.main), sub: out.trade.sub ? String(out.trade.sub) : null } : null;
  return out;
}

export async function listClients({ archived = false } = {}) {
  const all = (await store.all('clients').catch(() => [])).map(migrateClient).filter(c => !c.deletedAt && !!c.archivedAt === archived);
  return all.sort((a, b) => a.name.localeCompare(b.name, 'tr'));
}
export async function getClient(id) { if (!id) return null; const c = await store.get('clients', id).catch(() => null); return c ? migrateClient(c) : null; }
export async function saveClient(c) { c.updatedAt = Date.now(); await store.put('clients', clone(c)); return c; }
// Silme yerine arşiv: veri kaybolmaz, Arşivden geri getirilir.
export async function archiveClient(id, on = true) { const c = await getClient(id); if (!c) return; c.archivedAt = on ? Date.now() : null; await saveClient(c); }

// Müşteri silme: önce "Silinen müşteriler"e taşınır (30 gün geri getirilebilir, eşitlemeyle diğer cihazlara da gider),
// kalıcı silme kaydı bu cihazdan ve buluttaki yedekten siler.
export const CLIENT_TRASH_DAYS = 30;
export async function trashClient(id, now = Date.now()) { const c = await getClient(id); if (!c) return null; c.deletedAt = now; await saveClient(c); return c; }
export async function restoreClient(id) { const c = await getClient(id); if (!c) return null; c.deletedAt = null; await saveClient(c); return c; }
export async function listTrashedClients() {
  const all = (await store.all('clients').catch(() => [])).map(migrateClient).filter(c => !!c.deletedAt);
  return all.sort((a, b) => b.deletedAt - a.deletedAt);
}
export const clientDaysLeft = (c, now = Date.now()) => Math.max(0, Math.ceil((c.deletedAt + CLIENT_TRASH_DAYS * 864e5 - now) / 864e5));
// Kalıcı silme: kart gider (eşitleme silme kaydı buluttaki kopyayı da siler); çalışmalardaki müşteri bağı çözülür, çalışmalar kalır.
export async function purgeClient(id) {
  await store.del('clients', id);
  for (const p of await store.all('projects').catch(() => [])) {
    if (p?.doc?.clientId === id) { p.doc.clientId = null; p.updatedAt = Date.now(); await store.put('projects', p); }
  }
  await gcAssets().catch(() => 0);
  return true;
}
// Süresi dolan silinmiş müşterileri kalıcı siler (açılışta)
export async function purgeOldClients(now = Date.now()) {
  let n = 0;
  for (const c of await listTrashedClients()) if (now - c.deletedAt > CLIENT_TRASH_DAYS * 864e5) { await purgeClient(c.id); n++; }
  return n;
}

export function clientAssetIds(c) {
  const ids = [];
  for (const k of ['original', 'color', 'white', 'black']) if (c.logos?.[k]?.assetId) ids.push(c.logos[k].assetId);
  for (const p of c.people || []) { if (p.photo?.assetId) ids.push(p.photo.assetId); if (p.cutout?.assetId) ids.push(p.cutout.assetId); }
  return ids;
}

// Kişinin arka planı ayrılmış fotoğrafı (yalnız şu anki fotoğraftan yapılmışsa geçerli)
// Kişinin arka plansız hâli: yalnız kullanıcının kendi yüklediği şeffaf PNG vesikalık. Uygulama vesikalığın arka planını
// kendisi ayırmaz (Ahmet 2026-12-20: "vesikalık eklerken biz kaldırırız"); eski otomatik kesikler de kullanılmaz.
export const cutoutOf = p => (p?.photo?.assetId && p.photo.alpha ? { assetId: p.photo.assetId, w: p.photo.w, h: p.photo.h, of: p.photo.assetId } : null);

export function personOf(c, id) { if (id === '-') return null; return (c?.people || []).find(p => p.id === id) || (c?.people || [])[0] || null; }

// Instagram adını @ ile, web adresini sade yaz
export const igHandle = s => { s = String(s || '').trim().replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, '').replace(/^@/, ''); return s ? '@' + s : ''; };
export const webShort = s => String(s || '').trim().replace(/^https?:\/\//i, '').replace(/^www\./i, 'www.').replace(/\/$/, '');

export function searchClients(list, q) {
  const n = normTR(q); if (!n) return list;
  return list.filter(c => normTR(`${c.name} ${tradeLabel(c)} ${c.office.instagram} ${c.office.il || ''} ${c.office.ilce || ''}`).includes(n));
}

// Hashtag metnini temizle: # ekle, tekrarları at
export function normalizeHashtags(s) {
  const seen = new Set(); const out = [];
  for (let t of String(s || '').split(/[\s,]+/)) {
    t = t.trim().replace(/^#+/, ''); if (!t) continue;
    const k = t.toLocaleLowerCase('tr'); if (seen.has(k)) continue; seen.add(k); out.push('#' + t);
  }
  return out.join(' ');
}
