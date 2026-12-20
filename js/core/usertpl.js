// Şablonlarım: kullanıcının kendi tasarımını şablon olarak saklaması ve başka müşteriye uygulaması.
// Kayıt: katmanlar (bağlantılarıyla), alan değerleri, boyut, küçük resim. Kurarken katmanlara yeni kimlik verilir,
// müşteri bağlantıları yeniden uygulanır; seçilen fotoğraflar sırayla fotoğraf alanlarına yerleşir.
import { uid, clone } from './util.js';
import { applyBinding, defaultFields, fillSlot } from './tplengine.js';
import { tplById } from './templates.js';
import { kv } from './store.js';

const KEY = 'userTemplates';
export const USER_TPL_LIMIT = 60;

export function makeUserTemplate(doc, { label, thumb = null, sector = null } = {}) {
  const base = doc.templateId ? tplById(doc.templateId) : null;
  return {
    id: uid('utpl'),
    label: String(label || doc.name || 'Şablonum').trim().slice(0, 60) || 'Şablonum',
    createdAt: Date.now(),
    w: doc.w, h: doc.h, preset: doc.preset || null, workspace: doc.workspace || 'post',
    bg: clone(doc.bg), bgRole: doc.bgRole || null,
    baseId: base ? base.id : null,
    sector: sector || base?.sectors?.[0] || null,
    fields: clone(doc.fields || {}),
    layers: clone(doc.layers || []),
    photos: photoSlots(doc.layers || []).length,
    thumb,
    // fotoğraftan şablon: hazır şablonu olmayan kayıtların kendi alan tanımları (tplimport)
    ...(Array.isArray(doc.tplDefs) && doc.tplDefs.length ? { defs: clone(doc.tplDefs) } : {}),
  };
}

export function photoSlots(layers) {
  return layers.filter(L => L.type === 'image' && L.slot && L.slot !== 'kisi');
}

function reid(layers) {
  const map = new Map();
  const walk = arr => arr.map(L => {
    const n = { ...L, id: uid('ly') };
    map.set(L.id, n.id);
    if (Array.isArray(L.children)) n.children = walk(L.children);
    return n;
  });
  const out = walk(layers);
  // katmanlar arası başvurular (kırpma maskesi vb.) yeni kimliklere taşınır
  const fix = arr => { for (const L of arr) { for (const k of ['clipTo', 'maskOf', 'parentId']) if (L[k] && map.has(L[k])) L[k] = map.get(L[k]); for (const mk of ['merge', 'front']) if (L[mk]?.shape && map.has(L[mk].shape)) L[mk] = { ...L[mk], shape: map.get(L[mk].shape) }; if (L.children) fix(L.children); } };
  fix(out);
  return out;
}

// Kayıtlı şablondan yeni çalışma kur
export function instantiateUser(rec, { client = null, photos = [], createDoc, hooks = {}, name } = {}) {
  const doc = createDoc({ w: rec.w, h: rec.h, name: name || rec.label, workspace: rec.workspace, preset: rec.preset });
  doc.layers = reid(clone(rec.layers));
  doc.bg = clone(rec.bg) || doc.bg; if (rec.bgRole) doc.bgRole = rec.bgRole;
  const base = rec.baseId ? tplById(rec.baseId) : null;
  if (base) doc.templateId = base.id;
  else if (Array.isArray(rec.defs) && rec.defs.length) doc.tplDefs = clone(rec.defs);
  const defs = base?.fields || doc.tplDefs || [];
  doc.userTemplateId = rec.id;
  doc.clientId = client?.id || null;
  doc.fields = { ...(base ? defaultFields(base, client) : {}), ...clone(rec.fields || {}) };
  // kişi alanı başka müşteride yoksa o müşterinin ilk kişisi
  const pf = (base?.fields || []).find(d => d.type === 'person');
  if (pf && doc.fields[pf.key] !== '-' && !client?.people?.some(p => p.id === doc.fields[pf.key])) doc.fields[pf.key] = client?.people?.[0]?.id || '';
  const slots = photoSlots(doc.layers);
  photos.forEach((a, i) => {
    const L = slots[i]; if (!L) return;
    delete L.origAssetId; delete L.night;
    L.fit = { ...(L.fit || {}), zoom: 1, px: 0.5, py: 0.5 };
    fillSlot(L, a);
  });
  applyBinding(doc, { client, defs, hooks });
  return doc;
}

export function assetIdsOf(rec) {
  const out = new Set();
  const walk = arr => { for (const L of arr || []) { if (L.assetId) out.add(L.assetId); if (L.origAssetId) out.add(L.origAssetId); if (L.night?.srcAssetId) out.add(L.night.srcAssetId); if (L.children) walk(L.children); } };
  walk(rec.layers);
  return [...out];
}

// ——— Saklama ———
export async function listUserTemplates() {
  const all = (await kv.get(KEY).catch(() => null)) || [];
  return all.slice().sort((a, b) => b.createdAt - a.createdAt);
}
export async function saveUserTemplate(rec) {
  const all = (await kv.get(KEY).catch(() => null)) || [];
  if (all.length >= USER_TPL_LIMIT && !all.some(x => x.id === rec.id)) throw new Error(`En fazla ${USER_TPL_LIMIT} şablon saklanabilir. Kullanmadığın bir şablonu sil.`);
  const i = all.findIndex(x => x.id === rec.id);
  if (i >= 0) all[i] = rec; else all.push(rec);
  await kv.set(KEY, all);
  return rec;
}
export async function renameUserTemplate(id, label) {
  const all = (await kv.get(KEY).catch(() => null)) || [];
  const r = all.find(x => x.id === id); if (!r) return null;
  r.label = String(label || '').trim().slice(0, 60) || r.label;
  await kv.set(KEY, all); return r;
}
export async function deleteUserTemplate(id) {
  const all = (await kv.get(KEY).catch(() => null)) || [];
  await kv.set(KEY, all.filter(x => x.id !== id));
}
export async function getUserTemplate(id) {
  return ((await kv.get(KEY).catch(() => null)) || []).find(x => x.id === id) || null;
}
