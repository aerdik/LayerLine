// Otomatik yedek ve cihazlar arası eşitleme (Firestore, ücretsiz katman).
// Her kayıt users/{uid}/rec/{anahtar} belgesinde durur; büyük olanlar users/{uid}/part/ altında parçalanır.
// Çakışmada son değiştiren kazanır (kayıt başına damga). Fotoğraf silmeleri doğrudan gönderilmez:
// tam eşitlenmiş cihaz, hiçbir yerde kullanılmayan fotoğrafları buluttan sonradan temizler.
import {
  SYNC_STORES, SYNC_KV, APPLY_ORDER, INLINE_BYTES, FREE_QUOTA, QUOTA_SOFT, syncKey, parseKey, isSynced, docIdFor,
  recordStamp, packRecord, unpackRecord, splitParts, joinParts, slimAsset, recFields, readRec, b64, unb64,
  referencedAssets, usageBytes,
} from '../core/syncpack.js';

export const OVERLAP_MS = 60_000;      // sunucu saatine göre geriye dönük tekrar okuma payı
export const PAGE = 200;
export const COMMIT_BYTES = 4_500_000;  // tek istekte en çok (base64 ile ~6 MB; sınır 10 MiB)
export const COMMIT_WRITES = 300;
export const CLEANUP_EVERY = 24 * 3600 * 1000;

export class SyncError extends Error { constructor(msg, state, status = 0) { super(msg); this.syncState = state; this.status = status; } }

// Firestore yanıtından durum: 'no-db' (veritabanı açılmamış) | 'no-rules' (kurallar eksik) | 'quota' | 'offline'
export function stateFromResponse(status, msg = '') {
  msg = String(msg || '');
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(msg)) return 'quota';
  if (status === 403 && /has not been used|is disabled|SERVICE_DISABLED/i.test(msg)) return 'no-db';
  if (status === 403) return 'no-rules';
  if (status === 404 || status === 400 && /database/i.test(msg)) return 'no-db';
  return 'offline';
}

export function createSync(d) {
  // d: { fetch, store, kv, session({force}) → {uid, idToken}|null, projectId, enabled() → bool, now(), device, onState(s), onApplied(keys) }
  const now = d.now || (() => Date.now());
  let meta = {}, cursor = 0, uidLoaded = null, lastCleanup = 0;
  let outbox = {};
  const applying = new Set();
  let state = { status: 'idle', pending: 0, usage: 0, lastOk: 0, progress: null, error: '' };
  let running = null, again = false, timer = 0, firstAt = 0, quotaHit = false;

  const setState = patch => { state = { ...state, ...patch, pending: Object.keys(outbox).length, usage: usageBytes(meta) }; d.onState?.(state); };

  // Kalıcı bekleyenler listesi (pil biterse bile kaybolmasın)
  let outChain = Promise.resolve();
  const persistOutbox = () => { outChain = outChain.then(() => d.kv.set('syncOutbox', { ...outbox })).catch(() => {}); return outChain; };
  const ready = (async () => {
    const saved = (await d.kv.get('syncOutbox').catch(() => null)) || {};
    for (const k in saved) if (!outbox[k] || outbox[k].u < saved[k].u) outbox[k] = saved[k];
    const st = (await d.kv.get('syncState').catch(() => null)) || {};
    if (st.uid) { uidLoaded = st.uid; meta = st.meta || {}; cursor = st.cursor || 0; lastCleanup = st.lastCleanup || 0; }
  })();

  async function loadFor(uid) {
    await ready;
    if (uidLoaded === uid) return;
    // başka hesap: buluttaki durum bilgisini sıfırla, cihazdaki çalışmalar yerinde kalır
    uidLoaded = uid; meta = {}; cursor = 0; lastCleanup = 0;
    await saveState();
  }
  const saveState = () => d.kv.set('syncState', { uid: uidLoaded, meta, cursor, lastCleanup }).catch(() => {});

  function hook(storeName, key, removed) {
    if (!isSynced(storeName, key)) return;
    const k = syncKey(storeName, key);
    if (applying.has(k)) return;
    if (removed && storeName === 'assets') return;
    outbox[k] = removed ? { u: now(), del: true } : { u: now() };
    persistOutbox();
    schedule();
    setState({});
  }
  function schedule(delay = 6000, maxWait = 25000) {
    if (!firstAt) firstAt = now();
    clearTimeout(timer);
    const wait = Math.max(0, Math.min(delay, firstAt + maxWait - now()));
    timer = setTimeout(() => { firstAt = 0; syncNow().catch(() => {}); }, wait);
  }

  // ——— Firestore ———
  const dbPath = () => `projects/${d.projectId}/databases/(default)/documents`;
  const api = path => `https://firestore.googleapis.com/v1/${dbPath()}${path}`;
  let sess = null;
  async function call(path, body) {
    for (let attempt = 0; attempt < 2; attempt++) {
      let r;
      try { r = await d.fetch(api(path), { method: 'POST', headers: { Authorization: 'Bearer ' + sess.idToken, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
      catch { throw new SyncError('İnternet yok', 'offline'); }
      let j = null; try { j = await r.json(); } catch {}
      if (r.ok) return j;
      if (r.status === 401 && attempt === 0) { sess = await d.session({ force: true }); if (sess) continue; }
      const msg = j?.error?.message || j?.[0]?.error?.message || `HTTP ${r.status}`;
      throw new SyncError(msg, stateFromResponse(r.status, msg), r.status);
    }
  }
  const recName = (uid, docId) => `${dbPath()}/users/${uid}/rec/${docId}`;
  const partName = (uid, docId, i) => `${dbPath()}/users/${uid}/part/${docId}~${i}`;

  async function fetchParts(uid, docId, n) {
    const names = Array.from({ length: n }, (_, i) => partName(uid, docId, i));
    const got = new Map();
    for (let i = 0; i < names.length; i += 5) {
      const res = await call(':batchGet', { documents: names.slice(i, i + 5) });
      for (const x of res || []) if (x.found) got.set(x.found.name, unb64(x.found.fields?.b?.bytesValue || ''));
    }
    const parts = names.map(nm => got.get(nm));
    if (parts.some(p => !p)) throw new SyncError('Bulutta parça eksik', 'offline');
    return joinParts(parts);
  }

  async function localValue(storeName, id) {
    return storeName === 'kv' ? d.kv.get(id) : d.store.get(storeName, id);
  }

  // ——— Bulut → cihaz ———
  async function pull(uid, full) {
    const since = full ? 0 : Math.max(0, cursor - OVERLAP_MS);
    const recs = [];
    let after = null, maxT = full ? 0 : cursor;
    for (;;) {
      const q = { from: [{ collectionId: 'rec' }], orderBy: [{ field: { fieldPath: 't' }, direction: 'ASCENDING' }, { field: { fieldPath: '__name__' }, direction: 'ASCENDING' }], limit: PAGE };
      if (since) q.where = { fieldFilter: { field: { fieldPath: 't' }, op: 'GREATER_THAN_OR_EQUAL', value: { timestampValue: new Date(since).toISOString() } } };
      if (after) q.startAt = { values: [{ timestampValue: after.ts }, { referenceValue: after.name }], before: false };
      const res = await call(`/users/${uid}:runQuery`, { structuredQuery: q });
      const docs = (res || []).filter(x => x.document).map(x => x.document);
      for (const doc of docs) { const r = readRec(doc); if (r.store && isSynced(r.store, r.id)) recs.push(r); if (r.t > maxT) maxT = r.t; }
      if (docs.length < PAGE) break;
      const last = docs[docs.length - 1];
      after = { ts: last.fields?.t?.timestampValue, name: last.name };
      if (!after.ts) break;
    }
    recs.sort((a, b) => (APPLY_ORDER[a.store] ?? 9) - (APPLY_ORDER[b.store] ?? 9));
    const applied = [];
    let done = 0;
    const big = recs.length > 20;
    for (const r of recs) {
      const key = syncKey(r.store, r.id);
      const remote = { u: r.u, z: r.z, n: r.n, d: r.del };
      const pend = outbox[key], known = meta[key];
      let take;
      if (pend) take = r.u > pend.u;
      else if (known) {
        take = r.u > known.u;
        // başka cihaz (saati geri) daha eski damgayla yazdıysa: buradaki yeni hal tekrar gönderilir, herkes aynı yere varır
        if (r.u < known.u && !known.d) { const lv = await localValue(r.store, r.id); if (lv !== undefined && lv !== null) outbox[key] = { u: known.u }; }
      } else {
        const lv = await localValue(r.store, r.id);
        if (lv === undefined || lv === null) take = !r.del;
        else {
          const lu = recordStamp(lv);
          take = r.u > lu;
          if (r.u < lu) outbox[key] = { u: lu };
        }
      }
      if (take) {
        try { await applyRec(uid, r, key); applied.push(key); }
        catch (e) { if (e instanceof SyncError) throw e; console.warn('eşitleme kaydı açılamadı', key, e); }
        if (outbox[key] && outbox[key].u <= r.u) delete outbox[key];
      }
      meta[key] = remote; // bulutun şimdiki hali (eski parçaları silebilmek için de gerekli)
      done++;
      if (big && done % 5 === 0) setState({ progress: { done, total: recs.length } });
    }
    cursor = maxT;
    if (big) setState({ progress: null });
    if (applied.length) d.onApplied?.(applied);
    await persistOutbox();
  }

  async function applyRec(uid, r, key) {
    applying.add(key);
    try {
      if (r.del) {
        if (r.store === 'assets' && await assetInUse(r.id)) return;
        if (r.store === 'kv') await d.kv.del(r.id); else await d.store.del(r.store, r.id);
        return;
      }
      const bytes = r.n > 0 ? await fetchParts(uid, docIdFor(key), r.n) : r.bytes;
      if (!bytes) return;
      const value = await unpackRecord(bytes);
      if (r.store === 'kv') await d.kv.set(r.id, value);
      else await d.store.put(r.store, value);
    } finally { applying.delete(key); }
  }

  async function localRefs() {
    const all = s => d.store.all(s).catch(() => []);
    return referencedAssets({
      projects: await all('projects'), versions: await all('versions'), clients: await all('clients'),
      userTemplates: (await d.kv.get('userTemplates').catch(() => null)) || [], userParts: (await d.kv.get('userParts').catch(() => null)) || [],
      pinned: (await d.kv.get('pinnedAssets').catch(() => null)) || [], customFonts: (await d.kv.get('customFonts').catch(() => null)) || [],
    });
  }
  async function assetInUse(id) { return (await localRefs()).has(id); }

  // İlk eşitlemede: cihazda olup bulutta olmayan her şey sıraya girer
  async function enqueueLocal() {
    for (const s of SYNC_STORES) {
      for (const id of await d.store.keys(s).catch(() => [])) {
        const key = syncKey(s, id);
        if (outbox[key]) continue;
        // bulutta silinmiş ama burada kullanılan fotoğraf: geri yüklenir
        if (meta[key]) { if (meta[key].d && s === 'assets') outbox[key] = { u: now() }; continue; }
        const v = await d.store.get(s, id);
        outbox[key] = { u: recordStamp(v) };
      }
    }
    for (const k of SYNC_KV) {
      const key = syncKey('kv', k);
      if (meta[key] || outbox[key]) continue;
      const v = await d.kv.get(k).catch(() => undefined);
      if (v !== undefined && v !== null) outbox[key] = { u: recordStamp(v) };
    }
    await persistOutbox();
  }

  // ——— Cihaz → bulut ———
  async function push(uid) {
    quotaHit = false;
    const entries = Object.entries(outbox).sort((a, b) => (APPLY_ORDER[parseKey(a[0])?.store] ?? 9) - (APPLY_ORDER[parseKey(b[0])?.store] ?? 9));
    if (!entries.length) return;
    let writes = [], bytes = 0, after = [];
    const commit = async () => {
      if (!writes.length) return;
      await call(':commit', { writes });
      for (const fn of after) fn();
      writes = []; bytes = 0; after = [];
      await persistOutbox(); await saveState();
      setState({});
    };
    const add = async (w, size) => {
      if (writes.length && (bytes + size > COMMIT_BYTES || writes.length >= COMMIT_WRITES)) await commit();
      writes.push(w); bytes += size;
    };
    let done = 0;
    const big = entries.length > 10;
    for (const [key, ent] of entries) {
      const pk = parseKey(key); if (!pk) { delete outbox[key]; continue; }
      const { store: s, id } = pk;
      const docId = docIdFor(key), old = meta[key];
      const t = [{ fieldPath: 't', setToServerValue: 'REQUEST_TIME' }];
      let del = !!ent.del, payload = null;
      if (!del) {
        let v = await localValue(s, id);
        if (v === undefined || v === null) { if (s === 'assets') { delete outbox[key]; continue; } del = true; }
        else {
          if (s === 'assets') v = slimAsset(v);
          payload = await packRecord(v);
          if (s === 'assets' && usageBytes(meta) + payload.length > FREE_QUOTA * QUOTA_SOFT) { quotaHit = true; continue; }
        }
      }
      const n = payload && payload.length > INLINE_BYTES ? Math.ceil(payload.length / INLINE_BYTES) : 0;
      if (n) { const parts = splitParts(payload, INLINE_BYTES); for (let i = 0; i < parts.length; i++) await add({ update: { name: partName(uid, docId, i), fields: { b: { bytesValue: b64(parts[i]) } } } }, parts[i].length + 200); }
      for (let i = n; i < (old?.n || 0); i++) await add({ delete: partName(uid, docId, i) }, 100);
      const fields = recFields({ store: s, id, u: ent.u, del, n, z: payload?.length || 0, dev: d.device || '', bytes: n || del ? null : payload });
      await add({ update: { name: recName(uid, docId), fields }, updateTransforms: t }, (n || del ? 0 : payload.length) + 400);
      after.push(() => {
        meta[key] = { u: ent.u, z: payload?.length || 0, n, d: del };
        if (outbox[key] && outbox[key].u === ent.u) delete outbox[key];
      });
      done++;
      if (big && done % 3 === 0) setState({ progress: { done, total: entries.length, up: true } });
    }
    await commit();
    if (big) setState({ progress: null });
  }

  // Hiçbir yerde kullanılmayan fotoğrafları buluttan sil (yalnız her şey eşitlenmişken, günde bir)
  async function cleanup(uid) {
    if (now() - lastCleanup < CLEANUP_EVERY || Object.keys(outbox).length) return;
    const refs = await localRefs();
    const repair = [];
    let marked = 0;
    for (const key in meta) {
      const pk = parseKey(key); if (pk?.store !== 'assets' || meta[key].d) continue;
      if (!refs.has(pk.id)) { outbox[key] = { u: now(), del: true }; marked++; }
      else if (!(await d.store.get('assets', pk.id))) repair.push({ ...meta[key], key, id: pk.id });
    }
    // kullanılıp cihazda eksik kalan fotoğrafları yeniden indir
    for (const m of repair) {
      try {
        const res = await call(':batchGet', { documents: [recName(uid, docIdFor(m.key))] });
        const doc = res?.find(x => x.found)?.found;
        if (doc) { const r = readRec(doc); if (!r.del) await applyRec(uid, r, m.key); }
      } catch (e) { if (e instanceof SyncError) throw e; }
    }
    lastCleanup = now();
    if (marked) { await persistOutbox(); await push(uid); }
  }

  async function runOnce({ full = false } = {}) {
    await ready;
    if (!(await d.enabled())) { setState({ status: 'off' }); return state; }
    try {
      sess = await d.session({});
      if (!sess?.uid) { setState({ status: 'signedout' }); return state; }
      await loadFor(sess.uid);
      full = full || !cursor;
      setState({ status: 'syncing', error: '', first: !cursor });
      await pull(sess.uid, full);
      if (full) await enqueueLocal();
      await push(sess.uid);
      await cleanup(sess.uid);
      setState({ status: quotaHit ? 'quota' : 'ok', lastOk: now(), progress: null, first: false });
    } catch (e) {
      setState({ status: e.syncState || 'offline', error: e.message || String(e), progress: null });
    } finally { if (uidLoaded) await saveState(); }
    return state;
  }
  function syncNow(opts) {
    if (running) { again = true; return running; }
    running = (async () => {
      try { let s = await runOnce(opts); while (again) { again = false; s = await runOnce(); } return s; }
      finally { running = null; }
    })();
    return running;
  }
  async function reset() {
    await ready;
    clearTimeout(timer);
    uidLoaded = null; meta = {}; cursor = 0; lastCleanup = 0; outbox = {};
    await d.kv.del('syncState').catch(() => {}); await persistOutbox();
    setState({ status: 'signedout' });
  }

  return {
    hook, syncNow, schedule, reset, ready,
    get state() { return state; },
    get pending() { return Object.keys(outbox).length; },
    _debug: () => ({ meta, outbox, cursor, uidLoaded }),
  };
}
