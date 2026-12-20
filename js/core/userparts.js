// Parçalarım: seçilen öğeleri (etiket, iletişim satırı, logo + yazı…) kaydet, sonra Ekle menüsünden tek dokunuşla koy.
// Katmanlar parçanın ortasına göre saklanır; konulurken yeni kimlik alır, birden çok katmansa birlikte gruplanır.
import { uid, clone } from './util.js';
import { aabb } from './geometry.js';
import { kv } from './store.js';
import { expandIds, unionBox } from './arrange.js';
import { transformWarp } from './warp.js'; // perspektifli parça: düzlem parçayla birlikte taşınır

const KEY = 'userParts';
export const USER_PART_LIMIT = 80;

export function makePart(doc, ids, { label, thumb = null } = {}) {
  const all = expandIds(doc, ids);
  const layers = doc.layers.filter(L => all.includes(L.id)); // belge sırası korunur
  if (!layers.length) return null;
  const box = unionBox(layers.map(aabb));
  const rel = clone(layers).map(L => { const n = { ...L, x: L.x - box.cx, y: L.y - box.cy }; if (n.warp) n.warp = transformWarp(n.warp, (x, y) => [x - box.cx, y - box.cy]); delete n.slot; delete n.tf; delete n.tk; delete n.row; delete n.iconBind; delete n.brandLogo; delete n.parcel; delete n.stack; delete n.hug; delete n.cbox; delete n.cutout; delete n.needCut; return n; });
  return {
    id: uid('part'),
    label: String(label || layers.find(L => L.type === 'text')?.text || layers[0].name || 'Parçam').replace(/\s+/g, ' ').trim().slice(0, 40) || 'Parçam',
    createdAt: Date.now(),
    w: Math.round(box.w), h: Math.round(box.h), docW: doc.w,
    layers: rel, thumb,
  };
}

// Belgeye koy: center {x,y}; scale: tuval genişliği farkı varsa ona göre ölçekle
export function placePart(doc, part, { x = doc.w / 2, y = doc.h / 2, scale = null } = {}) {
  const k = scale ?? (part.docW ? doc.w / part.docW : 1);
  const map = new Map();
  const out = clone(part.layers).map(L => {
    const n = { ...L, id: uid('ly'), x: x + L.x * k, y: y + L.y * k, w: L.w * k, h: L.h * k };
    if (L.warp) n.warp = transformWarp(L.warp, (px, py) => [x + px * k, y + py * k]);
    if (L.type === 'text' && L.size) n.size = L.size * k;
    if (L.stroke?.width) n.stroke = { ...L.stroke, width: L.stroke.width * k };
    map.set(L.id, n.id);
    delete n.link;
    return n;
  });
  for (const L of out) { for (const key of ['clipTo', 'maskOf']) if (L[key] && map.has(L[key])) L[key] = map.get(L[key]); for (const mk of ['merge', 'front']) if (L[mk]?.shape && map.has(L[mk].shape)) L[mk] = { ...L[mk], shape: map.get(L[mk].shape) }; }
  if (out.length > 1) { const link = uid('ln'); for (const L of out) L.link = link; }
  return out;
}

export function partAssetIds(part) {
  const s = new Set(); for (const L of part.layers || []) { if (L.assetId) s.add(L.assetId); if (L.origAssetId) s.add(L.origAssetId); } return [...s];
}

export async function listParts() {
  const all = (await kv.get(KEY).catch(() => null)) || [];
  return all.slice().sort((a, b) => b.createdAt - a.createdAt);
}
export async function savePart(rec) {
  const all = (await kv.get(KEY).catch(() => null)) || [];
  if (all.length >= USER_PART_LIMIT && !all.some(p => p.id === rec.id)) throw new Error(`En fazla ${USER_PART_LIMIT} parça saklanabilir. Kullanmadığını sil.`);
  const i = all.findIndex(p => p.id === rec.id);
  if (i >= 0) all[i] = rec; else all.push(rec);
  await kv.set(KEY, all); return rec;
}
export async function deletePart(id) {
  const all = (await kv.get(KEY).catch(() => null)) || [];
  await kv.set(KEY, all.filter(p => p.id !== id));
}
