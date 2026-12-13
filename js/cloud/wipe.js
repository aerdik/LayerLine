// Hesap silinirken buluttaki her şeyi siler: users/{uid} altındaki bütün yedek belgeleri ve bu cihazdan açılmış onay linkleri.
// Saf bağımlılıklarla yazıldı (fetch, belirteç, proje) ki birim testinde sahte sunucuyla denensin.
const BATCH = 300;

export async function wipeCloud({ fetch: f, projectId, uid, token, approvalIds = [], extraCollections = [], onProgress = () => {} }) {
  if (!projectId || !uid) return { deleted: 0, approvals: 0 };
  const db = `projects/${projectId}/databases/(default)/documents`;
  const api = path => `https://firestore.googleapis.com/v1/${db}${path}`;
  const call = async (url, init = {}) => {
    const r = await f(url, { ...init, headers: { Authorization: 'Bearer ' + (await token()), 'Content-Type': 'application/json', ...(init.headers || {}) } });
    if (r.status === 404) return null;
    let j = null; try { j = await r.json(); } catch {}
    if (!r.ok) throw Object.assign(new Error(j?.error?.message || j?.[0]?.error?.message || `HTTP ${r.status}`), { status: r.status });
    return j;
  };
  // Yedeğin koleksiyonları (sync.js: rec ve büyük kayıtların parçaları part). İstemci kurallarıyla koleksiyon listesi alınamadığı için adlar sabit.
  const cols = ['rec', 'part', ...extraCollections];

  let deleted = 0;
  for (const col of cols) {
    for (let guard = 0; guard < 10000; guard++) {
      const res = await call(api(`/users/${uid}:runQuery`), { method: 'POST', body: JSON.stringify({ structuredQuery: { from: [{ collectionId: col }], select: { fields: [{ fieldPath: '__name__' }] }, limit: BATCH } }) });
      const names = (res || []).filter(x => x.document).map(x => x.document.name);
      if (!names.length) break;
      await call(api(':commit'), { method: 'POST', body: JSON.stringify({ writes: names.map(n => ({ delete: n })) }) });
      deleted += names.length; onProgress(deleted);
      if (names.length < BATCH) break;
    }
  }
  let approvals = 0;
  for (const id of approvalIds) {
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(String(id))) continue;
    try { const r = await call(api(`/approvals/${id}`), { method: 'DELETE' }); approvals++; void r; } catch (e) { if (e.status !== 403) throw e; }
  }
  return { deleted, approvals };
}

// Tek tek onay linklerini kapatır (müşteri kalıcı silinince onun linkleri de kapanır).
export async function deleteApprovalDocs({ fetch: f, projectId, token, ids = [] }) {
  if (!projectId) return 0;
  const base = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/approvals/`;
  let n = 0;
  for (const id of ids) {
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(String(id))) continue;
    const r = await f(base + id, { method: 'DELETE', headers: { Authorization: 'Bearer ' + (await token()) } });
    if (r.ok || r.status === 404) n++;
  }
  return n;
}
