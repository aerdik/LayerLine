// Müşteri onay linki: tasarımlar küçük JPEG olarak tek Firestore belgesine konur (approvals/{32 harfli kimlik}).
// Müşteri hesap açmadan linki açar, her tasarım için "Onaylıyorum" ya da "Düzeltme istiyorum" der.
// Belgeyi yalnız sahibi oluşturur/siler; müşteri yalnız yanıt alanlarını ekleyebilir (kurallar handoff.js'te).
export const ID_LEN = 32;
export const MAX_IMGS = 6;
export const DOC_BUDGET = 880_000;      // belge sınırı 1 MiB; JPEG verileri bu toplamı geçmez
export const LIFETIME = 60 * 24 * 3600 * 1000;
export const MAX_ANSWERS = 40;
export const NOTE_MAX = 1000;
const ALPHA = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function newApprovalId(rand = n => crypto.getRandomValues(new Uint8Array(n))) {
  const b = rand(ID_LEN * 2); let s = '';
  for (let i = 0; i < b.length && s.length < ID_LEN; i++) if (b[i] < ALPHA.length * 4) s += ALPHA[b[i] % ALPHA.length];
  while (s.length < ID_LEN) s += ALPHA[rand(1)[0] % ALPHA.length];
  return s;
}
export const validId = id => typeof id === 'string' && id.length === ID_LEN && /^[A-Za-z0-9]+$/.test(id);

// ——— Firestore değer biçimi ———
export function toValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: v.length ? { values: v.map(toValue) } : {} };
  return { mapValue: { fields: toFields(v) } };
}
export function toFields(o) { const f = {}; for (const k in o) if (o[k] !== undefined) f[k] = toValue(o[k]); return f; }
export function fromValue(v) {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return !!v.booleanValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(fromValue);
  if ('mapValue' in v) return fromFields(v.mapValue.fields || {});
  return null;
}
export function fromFields(f) { const o = {}; for (const k in f || {}) o[k] = fromValue(f[k]); return o; }

// Gönderilecek belge
export function buildApproval({ owner, title, from, note, imgs, now = Date.now() }) {
  return {
    owner: String(owner), title: String(title || 'Tasarım onayı').slice(0, 120), from: String(from || '').slice(0, 80), note: String(note || '').slice(0, NOTE_MAX),
    imgs: imgs.slice(0, MAX_IMGS).map((m, i) => ({ name: String(m.name || `Tasarım ${i + 1}`).slice(0, 80), w: Math.round(m.w), h: Math.round(m.h), src: m.src })),
    created: now, exp: now + LIFETIME, answers: [], answeredAt: 0,
  };
}
export const approvalBytes = a => a.imgs.reduce((s, m) => s + m.src.length, 0) + JSON.stringify({ ...a, imgs: [] }).length;

// Müşterinin bir gönderimi: her tasarım için karar ve not
export function makeAnswer({ name = '', items, now = Date.now() }) {
  return {
    at: now, name: String(name || '').trim().slice(0, 60),
    items: items.map(it => ({ i: it.i | 0, s: it.s === 'ok' ? 'ok' : 'fix', note: String(it.note || '').trim().slice(0, NOTE_MAX) })),
  };
}
export function appendAnswer(a, answer) {
  const answers = [...(a.answers || []), answer].slice(-MAX_ANSWERS);
  return { answers, answeredAt: answer.at };
}
// Son kararlar (her tasarım için en yeni yanıt)
export function latestDecisions(a) {
  const out = (a.imgs || []).map(() => null);
  for (const ans of a.answers || []) for (const it of ans.items || []) if (it.i >= 0 && it.i < out.length) out[it.i] = { ...it, at: ans.at, name: ans.name };
  return out;
}
// Genel durum: 'bekliyor' | 'onaylandi' | 'duzeltme' | 'kismen' | 'suresi-doldu'
export function approvalStatus(a, now = Date.now()) {
  const d = latestDecisions(a);
  if (d.some(x => x && x.s === 'fix')) return 'duzeltme';
  if (d.length && d.every(x => x && x.s === 'ok')) return 'onaylandi';
  if (d.some(x => x)) return 'kismen';
  if (a.exp && now > a.exp) return 'suresi-doldu';
  return 'bekliyor';
}
export const STATUS_TEXT = { bekliyor: 'Yanıt bekleniyor', onaylandi: 'Onaylandı', duzeltme: 'Düzeltme istendi', kismen: 'Bir kısmı yanıtlandı', 'suresi-doldu': 'Süresi doldu' };

// JPEG boyutunu bütçeye sığdır: önce kalite, sonra çözünürlük düşer
export async function fitJpeg(render, budget, { sizes = [1080, 900, 720, 560], qualities = [0.86, 0.78, 0.7, 0.6, 0.5] } = {}) {
  let last = null;
  for (const s of sizes) for (const q of qualities) {
    last = await render(s, q);
    if (last.src.length <= budget) return last;
  }
  return last;
}

// ——— Sahip tarafı: yanıtların uygulamaya dönmesi ———
const KEEP_AFTER_EXP = 7 * 24 * 3600 * 1000;
// Sunucudan yenilenecek mi: silinmemiş ve süresi dolalı bir haftadan az olmuş her link (onaylanmış olsa da müşteri yanıtını değiştirebilir)
export const shouldRefresh = (it, now = Date.now()) => !!it && !it.gone && !(it.exp && now > it.exp + KEEP_AFTER_EXP);
// Eski kayıtlar: "unseen" bayrağından görülme zamanına geçiş
export function normalizeItem(it) {
  if (it.seenAt == null) it.seenAt = it.unseen ? 0 : (it.answeredAt || 0);
  if (!it.done || typeof it.done !== 'object') it.done = {};
  delete it.unseen;
  return it;
}
export const isUnseen = it => (it.answeredAt || 0) > (it.seenAt || 0);
export const unseenCount = list => list.filter(isUnseen).length;
// Sunucudan gelen veriyi kayda işle; yeni yanıt geldiyse true
export function mergeRemote(it, d, now = Date.now()) {
  normalizeItem(it);
  const beforeN = (it.answers || []).length, beforeAt = it.answeredAt || 0;
  it.answers = d.answers || []; it.answeredAt = d.answeredAt || 0;
  it.status = approvalStatus({ ...d, imgs: d.imgs || (it.names || []).map(() => ({})) }, now); it.checkedAt = now;
  return it.answers.length > beforeN || it.answeredAt > beforeAt;
}
// Her tasarımın (proje kimliği) en yeni müşteri kararı; birden çok linkte varsa en yenisi
export function projectDecisions(list) {
  const out = new Map();
  for (const it of list) {
    const dec = latestDecisions({ imgs: it.names || [], answers: it.answers || [] });
    (it.projectIds || []).forEach((pid, i) => {
      const d = dec[i]; if (!pid || !d) return;
      const cur = out.get(pid);
      if (cur && cur.at >= d.at) return;
      out.set(pid, { s: d.s, note: d.note || '', name: d.name || '', at: d.at, aid: it.id, title: it.title || '', client: it.client || '', clientId: it.clientId || null, design: (it.names || [])[i] || '', done: (it.done?.[pid] || 0) >= d.at });
    });
  }
  return out;
}
// Bir müşterinin linkleri ve tasarım kararları (müşteri kartında gösterilir)
export function clientApprovals(list, clientId) {
  return list.filter(it => it.clientId === clientId).map(it => ({ it, dec: latestDecisions({ imgs: it.names || [], answers: it.answers || [] }) }));
}
