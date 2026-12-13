// Eşitleme için saf yardımcılar: kayıtları baytlara çevirme, parçalama, Firestore alan biçimi.
// Tarayıcıda ve Node'da (testler) aynı çalışır.

// Hangi kayıtlar hesaba yedeklenip diğer cihazlara gider
export const SYNC_STORES = ['assets', 'clients', 'presets', 'posts', 'projects'];
// Cihaza özel olanlar (oturum, Drive izni, son açılanlar, kurtarma kaydı) eşitlenmez
export const SYNC_KV = ['settings', 'userTemplates', 'userParts', 'customFonts', 'customLuts', 'pinnedAssets', 'fontFav', 'fontRecent',
  'exportPresets', 'devFavs', 'captionWriter', 'socialPrefs', 'qrPrefs', 'autoStrength', 'tplUsed', 'hintsSeen', 'phraseBank', 'approvals', 'approvalPrefs'];
// Uygulama sırası: önce fotoğraflar, en son projeler (proje açıldığında fotoğrafı hazır olsun)
export const APPLY_ORDER = { assets: 0, kv: 1, clients: 2, presets: 3, posts: 4, projects: 5 };

export const PART_BYTES = 900_000;   // Firestore belge sınırı 1 MiB; pay bırakılır
export const INLINE_BYTES = 900_000;
export const FREE_QUOTA = 1024 ** 3; // ücretsiz katman: 1 GiB
export const QUOTA_SOFT = 0.92;      // bunun üstünde yeni fotoğraf yüklenmez

export const syncKey = (storeName, id) => `${storeName}~${id}`;
export function parseKey(key) {
  const i = String(key).indexOf('~');
  return i < 0 ? null : { store: key.slice(0, i), id: key.slice(i + 1) };
}
export function isSynced(storeName, id) {
  if (storeName === 'kv') return SYNC_KV.includes(id);
  return SYNC_STORES.includes(storeName);
}
// Firestore belge adı: '/' olamaz, '.' / '..' / __x__ yasak. Güvenli değilse base64url.
const SAFE = /^[A-Za-z0-9_\-~]{1,400}$/;
export function docIdFor(key) {
  if (SAFE.test(key) && !/^__.*__$/.test(key)) return key;
  return 'b64-' + b64u(new TextEncoder().encode(key));
}
export function keyFromDocId(docId) {
  if (!String(docId).startsWith('b64-')) return docId;
  return new TextDecoder().decode(unb64u(docId.slice(4)));
}

export function b64(bytes) {
  let s = ''; const CH = 0x8000;
  for (let i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
  return btoa(s);
}
export function unb64(s) { const b = atob(String(s || '')); const out = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i); return out; }
export const b64u = bytes => b64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = s => { const t = String(s).replace(/-/g, '+').replace(/_/g, '/'); return unb64(t + '==='.slice((t.length + 3) % 4)); };

// Yerel kaydın zaman damgası (daha önce hiç eşitlenmemişse)
export function recordStamp(value) {
  if (!value || typeof value !== 'object') return 1;
  return +value.updatedAt || +value.createdAt || 1;
}

// ——— Kayıt → bayt ———
// Biçim: [1 bayt sürüm: 1 düz, 2 gzip][4 bayt başlık boyu][başlık JSON][dosya baytları...]
// Başlıkta Blob'lar {"$blob": n} olarak durur.
const isBlob = v => typeof Blob !== 'undefined' && v instanceof Blob;
function strip(v, blobs) {
  if (isBlob(v)) { blobs.push(v); return { $blob: blobs.length - 1 }; }
  if (Array.isArray(v)) return v.map(x => strip(x, blobs));
  if (v && typeof v === 'object') {
    if (ArrayBuffer.isView(v)) { blobs.push(new Blob([v])); return { $blob: blobs.length - 1, $u8: 1 }; }
    const o = {}; for (const k of Object.keys(v)) { const x = v[k]; if (x !== undefined && typeof x !== 'function') o[k] = strip(x, blobs); } return o;
  }
  return v;
}
async function streamBytes(bytes, Stream, fmt) {
  const s = new Blob([bytes]).stream().pipeThrough(new Stream(fmt));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
const canGzip = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';

export async function packRecord(value, { gzip = true } = {}) {
  const blobs = [];
  const v = strip(value, blobs);
  const head = { v, blobs: blobs.map(b => ({ type: b.type || '', size: b.size, u8: false })) };
  let hb = new TextEncoder().encode(JSON.stringify(head));
  let ver = 1;
  if (gzip && canGzip() && hb.length > 512) { const z = await streamBytes(hb, CompressionStream, 'gzip'); if (z.length < hb.length) { hb = z; ver = 2; } }
  const total = 5 + hb.length + blobs.reduce((a, b) => a + b.size, 0);
  const out = new Uint8Array(total);
  out[0] = ver; new DataView(out.buffer).setUint32(1, hb.length); out.set(hb, 5);
  let o = 5 + hb.length;
  for (const b of blobs) { out.set(new Uint8Array(await b.arrayBuffer()), o); o += b.size; }
  return out;
}
export async function unpackRecord(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 5) throw new Error('Bozuk kayıt');
  const ver = bytes[0], hl = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(1);
  if (ver !== 1 && ver !== 2) throw new Error('Bilinmeyen kayıt sürümü');
  let hb = bytes.subarray(5, 5 + hl);
  if (ver === 2) hb = await streamBytes(hb, DecompressionStream, 'gzip');
  const head = JSON.parse(new TextDecoder().decode(hb));
  let o = 5 + hl;
  const raw = (head.blobs || []).map(b => { const part = bytes.slice(o, o + b.size); o += b.size; return { part, type: b.type }; });
  if (o !== bytes.length) throw new Error('Kayıt boyu tutmuyor');
  // u8 işaretli olanlar Uint8Array, diğerleri Blob olarak geri gelir
  const blobs = raw.map(r => new Blob([r.part], { type: r.type }));
  const u8s = raw.map(r => r.part);
  const fix = v => {
    if (Array.isArray(v)) return v.map(fix);
    if (v && typeof v === 'object') {
      if (typeof v.$blob === 'number' && Object.keys(v).every(k => k === '$blob' || k === '$u8')) return v.$u8 ? u8s[v.$blob] : blobs[v.$blob];
      const out = {}; for (const k of Object.keys(v)) out[k] = fix(v[k]); return out;
    }
    return v;
  };
  return fix(head.v);
}

export function splitParts(bytes, size = PART_BYTES) {
  const out = []; for (let i = 0; i < bytes.length; i += size) out.push(bytes.subarray(i, i + size));
  return out.length ? out : [new Uint8Array(0)];
}
export function joinParts(parts) {
  const n = parts.reduce((a, p) => a + p.length, 0), out = new Uint8Array(n); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

// Bir fotoğraf kaydının buluta gidecek hali: özgün dosya büyükse yalnız 2048'lik kopya gider (yer kazanmak için)
export const ASSET_ORIG_MAX = 1_500_000;
export function slimAsset(rec) {
  if (!rec || !isBlob(rec.blob)) return rec;
  if (rec.blob.size <= ASSET_ORIG_MAX) return rec;
  if (!isBlob(rec.proxy)) return rec;
  return { ...rec, blob: rec.proxy, lite: true, origSize: rec.blob.size };
}

// ——— Firestore alan biçimi ———
export function recFields({ store, id, u, del = false, n = 0, z = 0, dev = '', bytes = null }) {
  const f = { s: { stringValue: store }, k: { stringValue: String(id) }, u: { integerValue: String(Math.round(u)) }, d: { booleanValue: !!del },
    n: { integerValue: String(n) }, z: { integerValue: String(z) }, dv: { stringValue: dev } };
  if (bytes) f.b = { bytesValue: b64(bytes) };
  return f;
}
export function readRec(doc) {
  const f = doc?.fields || {};
  const ts = f.t?.timestampValue ? Date.parse(f.t.timestampValue) : 0;
  return {
    name: doc?.name || '', store: f.s?.stringValue || '', id: f.k?.stringValue ?? '', u: +(f.u?.integerValue || 0),
    del: !!f.d?.booleanValue, n: +(f.n?.integerValue || 0), z: +(f.z?.integerValue || 0), dev: f.dv?.stringValue || '',
    bytes: f.b?.bytesValue != null ? unb64(f.b.bytesValue) : null, t: ts,
  };
}
// Yerel ve uzak damgaya göre ne yapılacak: 'pull' | 'push' | 'same'
export function decide(localU, remoteU) {
  if (remoteU > localU) return 'pull';
  if (remoteU < localU) return 'push';
  return 'same';
}

// Projelerin, müşteri kartlarının ve şablonların kullandığı fotoğraflar (bulutta temizlik için)
export function referencedAssets({ projects = [], versions = [], clients = [], userTemplates = [], userParts = [], pinned = [], customFonts = [] }) {
  const used = new Set(pinned);
  const useDoc = d => { for (const l of d?.layers || []) { if (l.assetId) used.add(l.assetId); if (l.origAssetId) used.add(l.origAssetId); if (l.night?.srcAssetId) used.add(l.night.srcAssetId); } };
  for (const p of projects) useDoc(p.doc);
  for (const v of versions) useDoc(v.doc);
  for (const c of clients) {
    for (const k of ['original', 'color', 'white', 'black']) if (c.logos?.[k]?.assetId) used.add(c.logos[k].assetId);
    for (const pp of c.people || []) { if (pp.photo?.assetId) used.add(pp.photo.assetId); if (pp.cutout?.assetId) used.add(pp.cutout.assetId); }
  }
  for (const t of userTemplates) useDoc(t);
  for (const t of userParts) useDoc(t);
  for (const f of customFonts) if (f?.assetId) used.add(f.assetId);
  return used;
}

// Kullanılan alan (yaklaşık): silinmemiş kayıtların boyları
export function usageBytes(meta) {
  let n = 0; for (const k in meta) { const m = meta[k]; if (m && !m.d) n += m.z || 0; } return n;
}
