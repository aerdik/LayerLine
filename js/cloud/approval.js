// Onay linki için Firestore istekleri. Sahip: oturum belirteciyle oluşturur/siler. Müşteri: yalnız API anahtarıyla okur ve yanıt ekler.
import { toFields, fromFields, validId } from '../core/approval.js';

export class ApprovalError extends Error { constructor(msg, code = '') { super(msg); this.code = code; } }

const base = projectId => `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/approvals`;

function explain(status, text) {
  if (status === 403 || /PERMISSION_DENIED/.test(text)) return new ApprovalError('Onay linki için Firestore kurallarını bir kez, son kez güncellemen gerekiyor (Ayarlar › Hesap › Kurulum, Firestore kuralları adımı). Yeni kurallar kalıcı.', 'rules');
  if (status === 404 || /NOT_FOUND/.test(text)) return new ApprovalError('Bu onay linki bulunamadı. Silinmiş ya da yanlış kopyalanmış olabilir.', 'missing');
  if (status === 400 && /too big|exceeds|maximum/i.test(text)) return new ApprovalError('Tasarımlar tek linke sığmadı. Daha az tasarım seç.', 'size');
  if (status === 429) return new ApprovalError('Şu an çok istek var. Biraz sonra tekrar dene.', 'quota');
  return new ApprovalError('İnternet bağlantısı yok ya da sunucuya ulaşılamadı. Tekrar dene.', 'net');
}
async function req(fetchFn, url, init) {
  let r;
  try { r = await fetchFn(url, init); } catch { throw explain(0, ''); }
  if (!r.ok) { const t = await r.text().catch(() => ''); throw explain(r.status, t); }
  return r.status === 204 ? null : r.json().catch(() => null);
}

export function approvalApi({ fetch: f = (...a) => fetch(...a), projectId, apiKey, token = async () => null }) {
  const B = base(projectId);
  const auth = async () => { const t = await token(); if (!t) throw new ApprovalError('Onay linki için hesabına giriş yapman gerekiyor.', 'auth'); return { Authorization: 'Bearer ' + t }; };
  return {
    async create(id, data) {
      if (!validId(id)) throw new ApprovalError('Geçersiz kimlik', 'id');
      await req(f, `${B}?documentId=${id}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await auth()) }, body: JSON.stringify({ fields: toFields(data) }) });
      return id;
    },
    async get(id) {
      if (!validId(id)) throw new ApprovalError('Bu onay linki geçersiz.', 'missing');
      const j = await req(f, `${B}/${id}?key=${encodeURIComponent(apiKey)}`, { method: 'GET' });
      return fromFields(j?.fields || {});
    },
    // Sahip tarafı yenileme: yalnız yanıtlar ve süre (tasarım görselleri her seferinde indirilmez)
    async answers(id) {
      if (!validId(id)) throw new ApprovalError('Bu onay linki geçersiz.', 'missing');
      const m = ['answers', 'answeredAt', 'exp'].map(k => 'mask.fieldPaths=' + k).join('&');
      const j = await req(f, `${B}/${id}?${m}&key=${encodeURIComponent(apiKey)}`, { method: 'GET' });
      return fromFields(j?.fields || {});
    },
    // Müşteri yanıtı: yalnız answers ve answeredAt değişir
    async answer(id, patch) {
      if (!validId(id)) throw new ApprovalError('Bu onay linki geçersiz.', 'missing');
      const mask = 'updateMask.fieldPaths=answers&updateMask.fieldPaths=answeredAt&currentDocument.exists=true';
      await req(f, `${B}/${id}?${mask}&key=${encodeURIComponent(apiKey)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: toFields(patch) }) });
    },
    async remove(id) {
      if (!validId(id)) return;
      try { await req(f, `${B}/${id}`, { method: 'DELETE', headers: await auth() }); }
      catch (e) { if (e.code !== 'missing') throw e; }
    },
  };
}
