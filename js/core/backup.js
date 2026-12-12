// Layerline yedek dosyası (.layerline): tüm çalışmalar ya da seçilen çalışmalar, dosyaları ve müşteri kartlarıyla.
// Biçim: "LAYERLINE1\n" + 10 haneli başlık uzunluğu + JSON başlık + art arda dosyalar (blob).
// Hem cihaza kaydetmede hem Google Drive'a göndermede aynı dosya kullanılır.
import { store, kv } from './store.js';
import { assetIdsOf } from './doc.js';
import { clientAssetIds } from './clients.js';
import { VERSION } from '../version.js';

export const BACKUP_MAGIC = 'LAYERLINE1\n';
const KV_KEYS = ['settings', 'customFonts', 'pinnedAssets', 'fontFav'];

// Saf paketleyici: kayıtlar → Blob (test edilebilir)
export function packBackup({ projects = [], assets = [], clients = [], presets = [], kv: kvs = {}, scope = 'all', name = '' }) {
  const parts = []; let off = 0;
  const amap = assets.map(a => {
    const ent = { ...a, blob: null, proxy: null };
    if (a.blob) { ent.blob = { off, size: a.blob.size, type: a.blob.type }; parts.push(a.blob); off += a.blob.size; }
    if (a.proxy) { ent.proxy = { off, size: a.proxy.size, type: a.proxy.type }; parts.push(a.proxy); off += a.proxy.size; }
    return ent;
  });
  const head = JSON.stringify({ app: 'layerline', v: VERSION, at: Date.now(), scope, name, projects, assets: amap, clients, presets, kv: kvs });
  const hb = new TextEncoder().encode(head);
  return new Blob([BACKUP_MAGIC + String(hb.length).padStart(10, '0'), hb, ...parts], { type: 'application/octet-stream' });
}

// Saf okuyucu: Blob → { head, assets: [{...rec, blob, proxy}] }
export async function unpackBackup(f) {
  const magic = await f.slice(0, 11).text();
  if (magic !== BACKUP_MAGIC) throw new Error('Bu bir Layerline yedek dosyası değil');
  const len = parseInt(await f.slice(11, 21).text(), 10);
  if (!(len > 0)) throw new Error('Yedek dosyası bozuk');
  const head = JSON.parse(await f.slice(21, 21 + len).text());
  const base = 21 + len;
  const assets = [];
  for (const a of head.assets || []) {
    const rec = { ...a };
    rec.blob = a.blob ? new Blob([await f.slice(base + a.blob.off, base + a.blob.off + a.blob.size).arrayBuffer()], { type: a.blob.type }) : null;
    rec.proxy = a.proxy ? new Blob([await f.slice(base + a.proxy.off, base + a.proxy.off + a.proxy.size).arrayBuffer()], { type: a.proxy.type }) : null;
    assets.push(rec);
  }
  return { head, assets };
}

// Cihazdaki verilerden yedek: projectIds verilirse yalnız o çalışmalar (+ dosyaları ve müşteri kartları)
export async function buildBackup({ projectIds = null } = {}) {
  let projects = await store.all('projects');
  let clients = await store.all('clients').catch(() => []);
  let assets, presets = [], kvs = {};
  if (projectIds) {
    const want = new Set(projectIds);
    projects = projects.filter(p => want.has(p.id));
    const cids = new Set(projects.map(p => p.doc?.clientId).filter(Boolean));
    clients = clients.filter(c => cids.has(c.id));
    const ids = new Set();
    for (const p of projects) for (const id of assetIdsOf(p.doc || { layers: [] })) ids.add(id);
    for (const c of clients) for (const id of clientAssetIds(c)) ids.add(id);
    assets = [];
    for (const id of ids) { const a = await store.get('assets', id).catch(() => null); if (a) assets.push(a); }
  } else {
    assets = await store.all('assets');
    presets = await store.all('presets').catch(() => []);
    for (const k of KV_KEYS) kvs[k] = await kv.get(k).catch(() => null);
  }
  const name = projectIds && projects.length === 1 ? projects[0].doc?.name || 'Çalışma' : '';
  return packBackup({ projects, assets, clients, presets, kv: kvs, scope: projectIds ? 'projects' : 'all', name });
}

export function backupName(scope = 'all', name = '') {
  const d = new Date().toISOString().slice(0, 10);
  if (scope === 'all') return `Layerline-yedek-${d}.layerline`;
  const safe = String(name || 'calisma').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60) || 'calisma';
  return `${safe} · ${d}.layerline`;
}

// Yedeği cihaza yaz. Var olan çalışmalar yedekteki haliyle değişir; diğerleri silinmez.
export async function restoreBackup(unpacked) {
  const { head, assets } = unpacked;
  for (const a of assets) await store.put('assets', a);
  for (const p of head.projects || []) await store.put('projects', p);
  for (const c of head.clients || []) await store.put('clients', c);
  for (const p of head.presets || []) await store.put('presets', p);
  for (const [k, v] of Object.entries(head.kv || {})) if (v != null && (k === 'customFonts' || k === 'pinnedAssets' || k === 'fontFav')) {
    const cur = (await kv.get(k).catch(() => null)) || []; const merged = [...cur];
    for (const x of v) if (!merged.some(y => JSON.stringify(y) === JSON.stringify(x))) merged.push(x);
    await kv.set(k, merged);
  }
  return { projects: (head.projects || []).length, assets: assets.length, clients: (head.clients || []).length };
}

export async function summarizeBackup(head) {
  const existing = new Set(await store.keys('projects').catch(() => []));
  return { projects: (head.projects || []).length, assets: (head.assets || []).length, clash: (head.projects || []).filter(p => existing.has(p.id)).length };
}
