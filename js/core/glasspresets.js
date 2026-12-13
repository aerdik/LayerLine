// Cam ve ışık efektleri için kullanıcının kendi ön ayarları (cihazdaki "presets" deposunda, kind: 'glassfx').
// Yedekleme/eşitleme diğer ön ayarlarla aynı depodan geçtiği için ayrıca bir şey gerekmez.
import { store } from './store.js';
import { uid } from './util.js';
import { presetFromFx, fxFromPreset, presetParams, GLASS_FX } from './glassfx.js';

export async function listGlassPresets(type = null) {
  const all = await store.all('presets').catch(() => []);
  return all.filter(p => p && p.kind === 'glassfx' && GLASS_FX[p.type] && (!type || p.type === type)).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}
export async function saveGlassPreset(e, name) {
  const p = presetFromFx(e, name); if (!p) return null;
  p.id = uid('gfx'); p.createdAt = Date.now();
  await store.put('presets', p);
  return p;
}
export async function deleteGlassPreset(id) { await store.del('presets', id); }

// Ön ayarı katmanın efekt listesine uygula: aynı türde efekt varsa onun ayarları değişir (kimliği kalır),
// yoksa sona eklenir. Yeni dizi döner (geri alınabilir patch için).
export function withPreset(effects, preset) {
  const list = Array.isArray(effects) ? effects : [];
  const i = list.findIndex(e => e && e.type === preset.type);
  const fx = fxFromPreset(preset, i >= 0 ? list[i].id : uid('fx'));
  if (!fx) return list;
  if (i >= 0) return list.map((e, j) => j === i ? fx : e);
  return [...list, fx];
}
// Hazır (yerleşik) ön ayar → kayıt biçimi
export function builtinPreset(type, presetId) {
  const v = presetParams(type, presetId); if (!v) return null;
  const { id: _i, type: _t, on: _o, ...params } = v;
  return { kind: 'glassfx', type, name: presetId, params };
}
