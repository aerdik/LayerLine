// Cihaz içi depolama (IndexedDB). Sunucu yok; her şey bu cihazda kalır.
const DB_NAME = 'layerline';
const DB_VER = 2;
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    if (!('indexedDB' in globalThis)) { reject(new Error('Bu tarayıcıda cihaz depolaması yok')); return; }
    const timer = setTimeout(() => reject(new Error('Depolama yanıt vermedi')), 5000);
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('projects')) { const s = db.createObjectStore('projects', { keyPath: 'id' }); s.createIndex('updatedAt', 'updatedAt'); }
      if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      // ileriki adımlar için şimdiden: müşteri kartları, ön ayarlar
      if (!db.objectStoreNames.contains('clients')) db.createObjectStore('clients', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('presets')) db.createObjectStore('presets', { keyPath: 'id' });
      // 8. adım: sürüm geçmişi ve içerik takvimi
      if (!db.objectStoreNames.contains('versions')) { const v = db.createObjectStore('versions', { keyPath: 'id' }); v.createIndex('projectId', 'projectId'); }
      if (!db.objectStoreNames.contains('posts')) db.createObjectStore('posts', { keyPath: 'id' });
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      clearTimeout(timer); resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('Depolama başka bir sekmede açık'));
  });
  return dbp;
}

function tx(store, mode, fn) {
  return open().then(db => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let out;
    Promise.resolve(fn(s)).then(r => { out = r; });
    t.oncomplete = () => resolve(out && out.result !== undefined && out instanceof IDBRequest ? out.result : out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('İşlem iptal edildi'));
  }));
}
const reqP = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

// IndexedDB yoksa (ör. bazı önizleme ortamları) bellekte çalış; uygulama yine açılır.
const mem = { projects: new Map(), assets: new Map(), kv: new Map(), clients: new Map(), presets: new Map(), versions: new Map(), posts: new Map() };
export let storeMode = 'unknown';
async function useIdb() {
  if (storeMode === 'idb') return true;
  if (storeMode === 'memory') return false;
  try { await open(); storeMode = 'idb'; return true; } catch (e) { console.warn('Bellek modunda', e); storeMode = 'memory'; return false; }
}
const keyOf = (storeName, value, key) => key !== undefined ? key : value.id;
const cp = v => (v && typeof v === 'object' && !(v instanceof Blob) ? structuredClone(v) : v);

// Değişiklik dinleyicisi (otomatik yedek/eşitleme için): yazma bittikten sonra çağrılır
let changeHook = null;
export function onStoreChange(fn) { changeHook = fn; }
const changed = (storeName, key, removed) => { try { changeHook?.(storeName, key, removed); } catch (e) { console.warn(e); } };

export const store = {
  async get(storeName, key) { if (!(await useIdb())) return cp(mem[storeName].get(key)); const db = await open(); return reqP(db.transaction(storeName).objectStore(storeName).get(key)); },
  async all(storeName) { if (!(await useIdb())) return [...mem[storeName].values()].map(cp); const db = await open(); return reqP(db.transaction(storeName).objectStore(storeName).getAll()); },
  async put(storeName, value, key) {
    if (!(await useIdb())) mem[storeName].set(keyOf(storeName, value, key), cp(value));
    else await tx(storeName, 'readwrite', s => (key === undefined ? s.put(value) : s.put(value, key)));
    changed(storeName, keyOf(storeName, value, key), false);
  },
  async del(storeName, key) {
    if (!(await useIdb())) mem[storeName].delete(key);
    else await tx(storeName, 'readwrite', s => s.delete(key));
    changed(storeName, key, true);
  },
  async clear(storeName) { if (!(await useIdb())) { mem[storeName].clear(); return; } return tx(storeName, 'readwrite', s => s.clear()); },
  async keys(storeName) { if (!(await useIdb())) return [...mem[storeName].keys()]; const db = await open(); return reqP(db.transaction(storeName).objectStore(storeName).getAllKeys()); },
};

export const kv = {
  get: k => store.get('kv', k),
  set: (k, v) => store.put('kv', v, k),
  del: k => store.del('kv', k),
};

// Projeler: liste için ağır belgeyi yüklemeden özet döndür
export async function listProjects({ trashed = false } = {}) {
  const all = (await store.all('projects')).filter(p => !!p.trashedAt === trashed);
  return all.map(p => ({ trashedAt: p.trashedAt || null, id: p.id, name: p.name, updatedAt: p.updatedAt, createdAt: p.createdAt, w: p.doc?.w, h: p.doc?.h, workspace: p.doc?.workspace, clientId: p.doc?.clientId || null, templateId: p.doc?.templateId || null, thumb: p.thumb || null }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}
export async function saveProject(doc, thumb) {
  const prev = await store.get('projects', doc.id);
  await store.put('projects', { id: doc.id, name: doc.name, doc, thumb: thumb || prev?.thumb || null, createdAt: doc.createdAt, updatedAt: Date.now(), trashedAt: prev?.trashedAt || null });
}
// Otomatik kayıt: yalnız çalışmayı yaz (küçük resim eskisi kalır) / yalnız küçük resmi güncelle
export async function saveProjectDoc(doc) { await saveProject(doc, null); }
export async function saveProjectThumb(id, thumb) { const p = await store.get('projects', id); if (p && thumb) { p.thumb = thumb; await store.put('projects', p); } }
export async function loadProject(id) { const p = await store.get('projects', id); return p ? p.doc : null; }
// Silme önce "Silinenler"e taşır; kalıcı silme ayrı ve onaylı.
export async function trashProject(id) { const p = await store.get('projects', id); if (p) { p.trashedAt = Date.now(); await store.put('projects', p); } }
export async function restoreProject(id) { const p = await store.get('projects', id); if (p) { p.trashedAt = null; await store.put('projects', p); } }
export async function deleteProject(id) {
  await store.del('projects', id);
  await gcAssets();
}

// Varlıklar: orijinal dosya (asla değişmez) + hızlı önizleme kopyası
export async function putAsset(rec) { await store.put('assets', rec); return rec.id; }
export async function getAsset(id) { return store.get('assets', id); }

// Hiçbir projenin kullanmadığı varlıkları sil (yer açmak için)
export async function gcAssets() {
  const projects = await store.all('projects');
  const used = new Set();
  const useDoc = d => { for (const l of d?.layers || []) { if (l.assetId) used.add(l.assetId); if (l.origAssetId) used.add(l.origAssetId); if (l.night?.srcAssetId) used.add(l.night.srcAssetId); } };
  for (const p of projects) useDoc(p.doc);
  // sürüm geçmişindeki eski haller de kendi fotoğraflarını korur
  for (const v of await store.all('versions').catch(() => [])) useDoc(v.doc);
  // Müşteri kartlarının logoları ve kişi fotoğrafları da korunur (arşivdekiler dahil)
  for (const c of await store.all('clients').catch(() => [])) {
    for (const k of ['original', 'color', 'white', 'black']) if (c.logos?.[k]?.assetId) used.add(c.logos[k].assetId);
    for (const pp of c.people || []) { if (pp.photo?.assetId) used.add(pp.photo.assetId); if (pp.cutout?.assetId) used.add(pp.cutout.assetId); }
  }
  // Şablonlarım'daki fotoğraf ve logolar da korunur
  for (const t of (await kv.get('userTemplates').catch(() => null)) || []) useDoc(t);
  // Parçalarım'daki logolar da korunur
  for (const t of (await kv.get('userParts').catch(() => null)) || []) useDoc(t);
  const keep = new Set((await kv.get('pinnedAssets')) || []);
  const ids = await store.keys('assets');
  let removed = 0;
  for (const id of ids) if (!used.has(id) && !keep.has(id)) { await store.del('assets', id); removed++; }
  return removed;
}

export async function storageInfo() {
  const out = { persisted: null, usage: null, quota: null };
  try { if (navigator.storage?.persisted) out.persisted = await navigator.storage.persisted(); } catch {}
  try { if (navigator.storage?.estimate) { const e = await navigator.storage.estimate(); out.usage = e.usage; out.quota = e.quota; } } catch {}
  return out;
}
export async function requestPersist() {
  try { if (navigator.storage?.persist) return await navigator.storage.persist(); } catch {}
  return false;
}
