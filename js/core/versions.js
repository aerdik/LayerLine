// Sürüm geçmişi: bir işin eski hallerini cihazda saklar.
// Elle kaydedilen sürümler (v1, v2…) silinene kadar kalır; otomatik sürümler 10 dakikada bir alınır, en yeni 30'u tutulur.
import { store } from './store.js';
import { uid } from './util.js';

export const AUTO_EVERY = 10 * 60 * 1000;
export const AUTO_KEEP = 30;
let lastAt = 0; // aynı milisaniyede iki sürüm sıralamayı bozmasın
const stamp = () => (lastAt = Math.max(Date.now(), lastAt + 1));

// Belgenin içeriğini temsil eden kısa parmak izi (aynı halin iki kez kaydedilmemesi için)
export function fingerprint(doc) {
  const s = JSON.stringify({ ...doc, updatedAt: 0, name: 0 });
  let h1 = 0x811c9dc5, h2 = 0;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = (h2 * 31 + c) | 0; }
  return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36) + s.length.toString(36);
}

export async function listVersions(projectId) {
  const all = await store.all('versions');
  return all.filter(v => v.projectId === projectId).sort((a, b) => b.at - a.at);
}

// Sıradaki elle sürüm adı: v1, v2, …
export function nextLabel(list) {
  let n = 0; for (const v of list) { const m = /^v(\d+)$/.exec(v.label || ''); if (m) n = Math.max(n, +m[1]); }
  return 'v' + (n + 1);
}

export async function saveVersion(doc, { label = null, auto = false, thumb = null, note = '' } = {}) {
  const list = await listVersions(doc.id);
  const fp = fingerprint(doc);
  if (auto && list[0] && list[0].fp === fp) return null; // değişiklik yok
  const v = { id: uid('v'), projectId: doc.id, at: stamp(), auto: !!auto, label: auto ? null : (label || nextLabel(list)), note, fp, thumb, doc: structuredClone(doc) };
  await store.put('versions', v);
  if (auto) {
    const autos = [v, ...list.filter(x => x.auto)];
    for (const old of autos.slice(AUTO_KEEP)) await store.del('versions', old.id);
  }
  return v;
}

// Otomatik sürüm: en son sürümden bu yana yeterince zaman geçtiyse ve iş değiştiyse
export async function maybeAutoVersion(doc, thumb, now = Date.now()) {
  const list = await listVersions(doc.id);
  if (list[0] && now - list[0].at < AUTO_EVERY) return null;
  return saveVersion(doc, { auto: true, thumb });
}

// Geri dönüş: önce şimdiki hali "geri dönmeden önce" diye saklar, sonra eski hali aynı iş kimliğiyle döndürür
export async function restoreVersion(versionId, currentDoc) {
  const v = await store.get('versions', versionId);
  if (!v) throw new Error('Sürüm bulunamadı');
  if (currentDoc) await saveVersion(currentDoc, { label: 'Geri dönmeden önce', note: 'otomatik', thumb: null });
  const doc = structuredClone(v.doc);
  doc.id = v.projectId; doc.updatedAt = Date.now();
  return doc;
}
export async function deleteVersion(id) { await store.del('versions', id); }
export async function renameVersion(id, label) { const v = await store.get('versions', id); if (v) { v.label = label; v.auto = false; await store.put('versions', v); } }
