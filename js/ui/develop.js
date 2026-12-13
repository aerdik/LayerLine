// "Fotoğrafı düzenle" ekranı: ışık, renk, ayrıntı, HSL, kalibrasyon, perspektif, atmosfer paketleri,
// otomatik düzeltme, önce/sonra, ayar kopyala/seçerek yapıştır, kayıtlı ön ayarlar, .cube içe alma.
// Orijinal fotoğraf hiç değişmez; ayarlar katmanın "adjust" alanında saklanır (bozmadan düzenleme).
import { h, btn, iconBtn, toast, sheet, slider, toggle, segmented, promptBox, confirmBox, pickFiles, icon } from './dom.js';
import { ADJ_DEFAULTS, HSL_BANDS, normAdjust, isNeutral, analyze, autoAdjustImg, scaleAdjust, AUTO_PARTS, AUTO_STRENGTH_DEFAULT, parseCube, autoGeo } from '../core/develop.js';
import { LUT_SETS, allPacks, registerCustomLut, customLuts } from '../core/luts.js';
import { developImage, setDraft } from '../core/devcache.js';
import { cache as assetCache } from './assets.js';
import { store, kv } from '../core/store.js';
import { uid } from '../core/util.js';

// ——— Ayar grupları (kopyala/yapıştırda seçmek için de kullanılır) ———
export const ADJ_GROUPS = [
  { id: 'light', label: 'Işık', keys: ['exposure', 'smartLight', 'contrast', 'highlights', 'shadows', 'whites', 'blacks'] },
  { id: 'color', label: 'Renk', keys: ['temp', 'tint', 'vibrance', 'saturation'] },
  { id: 'detail', label: 'Ayrıntı', keys: ['clarity', 'dehaze', 'sharpen', 'noise', 'vignette'] },
  { id: 'hsl', label: 'Renk kanalları', keys: ['hsl'] },
  { id: 'calib', label: 'Kalibrasyon', keys: ['calib'] },
  { id: 'geo', label: 'Perspektif', keys: ['vert', 'horiz', 'rotate'] },
  { id: 'lut', label: 'Atmosfer paketi', keys: ['lut', 'protect'] },
];
const S = {
  exposure: ['Pozlama', -4, 4, 0.05, 'EV'], smartLight: ['Akıllı ışık (karanlığı yerinde aç)', 0, 100], contrast: ['Kontrast', -100, 100], highlights: ['Parlak alanlar', -100, 100], shadows: ['Gölgeler', -100, 100],
  whites: ['Beyazlar', -100, 100], blacks: ['Siyahlar', -100, 100], temp: ['Sıcaklık (mavi ↔ sarı)', -100, 100], tint: ['Ton (yeşil ↔ eflatun)', -100, 100],
  vibrance: ['Canlılık', -100, 100], saturation: ['Doygunluk', -100, 100], clarity: ['Netlik', -100, 100], dehaze: ['Pus giderme', -100, 100],
  sharpen: ['Keskinlik', 0, 100], noise: ['Gürültü azaltma', 0, 100], vignette: ['Kenar karartma', -100, 100],
  vert: ['Dikey perspektif', -100, 100], horiz: ['Yatay perspektif', -100, 100], rotate: ['Düzle (derece)', -15, 15, 0.1, '°'],
};

// Sadece varsayılandan farklı değerleri sakla (dosya küçük kalsın)
export function compactAdjust(a) {
  const o = normAdjust(a), out = {};
  for (const k of Object.keys(ADJ_DEFAULTS)) {
    const v = o[k], d = ADJ_DEFAULTS[k];
    if (k === 'hsl' || k === 'calib') { if (v && Object.values(v).some(b => b && Object.values(b).some(Boolean))) out[k] = structuredClone(v); continue; }
    if (k === 'lut') { if (v && v.id) out.lut = { id: v.id, strength: v.strength ?? 100 }; continue; }
    if (v !== d) out[k] = v;
  }
  return out;
}
export function pickGroups(a, groups) {
  const src = normAdjust(a), out = {};
  for (const g of ADJ_GROUPS) if (groups[g.id]) for (const k of g.keys) out[k] = structuredClone(src[k]);
  return out;
}

// ——— Panoya kopyalanan ayar (oturum boyunca) ———
let clip = null;
export const adjustClip = { get: () => clip, set: a => { clip = a ? compactAdjust(a) : null; } };

// ——— Kayıtlı ön ayarlar ve içe alınan .cube paketleri ———
export async function listPresets() { return (await store.all('presets').catch(() => [])).filter(p => p.kind === 'develop').sort((a, b) => b.createdAt - a.createdAt); }
export async function savePreset(name, adjust) { const p = { id: uid('pr'), kind: 'develop', name, adjust: compactAdjust(adjust), createdAt: Date.now() }; await store.put('presets', p); return p; }
let lutsLoaded = null;
export function reloadCustomLuts() { lutsLoaded = null; return loadCustomLuts(); }
export function loadCustomLuts() {
  if (!lutsLoaded) lutsLoaded = kv.get('customLuts').then(list => { for (const l of list || []) registerCustomLut(l.id, l.label, { N: l.N, t: Float32Array.from(l.t) }); }).catch(() => {});
  return lutsLoaded;
}
export async function importCube() {
  const files = await pickFiles({ accept: '.cube,text/plain', multiple: true });
  let n = 0;
  for (const f of files || []) {
    try {
      const lut = parseCube(await f.text());
      const id = uid('cube'), label = f.name.replace(/\.cube$/i, '').slice(0, 40);
      registerCustomLut(id, label, lut);
      const list = (await kv.get('customLuts')) || [];
      list.push({ id, label, N: lut.N, t: Array.from(lut.t) });
      await kv.set('customLuts', list); n++;
    } catch (e) { toast(`${f.name}: ${e.message || 'okunamadı'}`, { kind: 'err', ms: 3200 }); }
  }
  if (n) toast(`${n} paket eklendi (Benim paketlerim)`);
  return n;
}

// Otomatik düzeltmede hangi kısımların düzeltileceği (kullanıcı seçer, hatırlanır)
export async function autoParts() { return { light: true, wb: true, contrast: true, color: true, detail: true, straight: false, ...((await kv.get('autoParts')) || {}), strength: await autoStrength() }; }
export function smallData(img, w, h) {
  const c = developImage(img, w, h, {}, 480); // ayarsız küçük kopya
  return c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
}
export function statsOf(img, w, h) { return analyze(smallData(img, w, h)); }
export async function autoStrength() { const v = await kv.get('autoStrength').catch(() => null); return v == null ? AUTO_STRENGTH_DEFAULT : v; }
// Otomatik: küçük kopyada dener, patlama / ezilme / aşırı doygunluk çıkarsa geri çeker. strength: 0..150 (%)
export function autoFor(img, w, h, parts, keep = {}, { strength = parts && parts.strength != null ? parts.strength : AUTO_STRENGTH_DEFAULT } = {}) {
  const a = autoAdjustImg(smallData(img, w, h), parts, { strength });
  if (parts.straight) a.noise = Math.max(a.noise || 0, Math.round(15 * Math.min(1, strength / 100)));
  return { ...a, lut: keep.lut || null, hsl: keep.hsl || null, calib: keep.calib || null, vert: keep.vert || 0, horiz: keep.horiz || 0, rotate: keep.rotate || 0 };
}

function partsEditor(parts, onChange) {
  return h('div', { class: 'col' }, AUTO_PARTS.map(p => toggle(p.label, parts[p.id], v => { parts[p.id] = v; const { strength, ...keep } = parts; void strength; kv.set('autoParts', keep); onChange && onChange(); })));
}

// ——— Ana ekran ———
export async function openDevelop(ed, layerId) {
  const L0 = ed.doc.layers.find(l => l.id === layerId);
  const a = L0 && assetCache.get(L0.assetId);
  if (!a || !a.img) { toast('Önce bir fotoğraf koy'); return; }
  await loadCustomLuts();
  let adj = normAdjust(L0.adjust);
  const parts = await autoParts();
  let favs = ((await kv.get('devFavs').catch(() => null)) || []).filter(k => S[k]);
  let before = false, pending = 0, lastKey = '';
  setDraft(true);

  const pv = h('canvas', { class: 'dv-canvas', id: 'dv-canvas' });
  const crop = () => (ed.doc.layers.find(l => l.id === layerId) || L0).crop || { x: 0, y: 0, w: 1, h: 1 };
  function paint() {
    pending = 0;
    const src = before ? developImage(a.img, a.w, a.h, {}, 900) : developImage(a.img, a.w, a.h, adj, 900);
    const c = crop();
    const sw = Math.max(1, Math.round(c.w * src.width)), sh = Math.max(1, Math.round(c.h * src.height));
    pv.width = sw; pv.height = sh;
    pv.getContext('2d').drawImage(src, c.x * src.width, c.y * src.height, sw, sh, 0, 0, sw, sh);
    beforeTag.classList.toggle('hidden', !before);
  }
  const schedule = () => { if (!pending) pending = requestAnimationFrame(paint); };
  const commit = key => { const ca = compactAdjust(adj); const k = JSON.stringify(ca); if (k === lastKey && key !== 'force') return; lastKey = k; ed.patch(layerId, { adjust: ca }, 'adj' + layerId + (key || '')); };
  const setK = (k, v, done) => { adj[k] = v; schedule(); if (done) commit(k); };

  const beforeTag = h('div', { class: 'dv-tag hidden' }, 'Önce');
  const holdBtn = h('button', { class: 'btn sm', type: 'button', id: 'dv-before', title: 'Basılı tut: düzenleme öncesi' }, icon('eye'), h('span', {}, 'Önce / sonra'));
  const on = v => () => { before = v; schedule(); };
  holdBtn.addEventListener('pointerdown', on(true)); ['pointerup', 'pointerleave', 'pointercancel'].forEach(e => holdBtn.addEventListener(e, on(false)));
  holdBtn.addEventListener('click', e => e.preventDefault());

  const controls = h('div', { class: 'dv-controls' });
  const presetRow = h('div', { class: 'chips', id: 'dv-presets' });

  function sl(k) {
    const [label, min, max, step = 1, unit = ''] = S[k];
    const el = slider({ label, value: adj[k], min, max, step, unit, onInput: v => setK(k, v), onChange: v => setK(k, v, true) });
    const on = favs.includes(k);
    const star = h('button', { type: 'button', class: 'fav-star' + (on ? ' on' : ''), title: on ? 'Sık kullandıklarımdan çıkar' : 'Sık kullandıklarıma ekle', 'aria-pressed': String(on), 'data-fav': k,
      onclick: e => { e.preventDefault(); e.stopPropagation(); favs = on ? favs.filter(x => x !== k) : [...favs, k]; kv.set('devFavs', favs).catch(() => {}); rebuild(); toast(on ? 'Çıkarıldı' : 'Sık kullandıklarıma eklendi; en üstte duracak', { ms: 1200 }); } }, on ? '★' : '☆');
    el.querySelector('.numw').append(star);
    return el;
  }
  function section(title, kids, open = false, id) {
    const d = h('details', { class: 'dv-sec', open, id }, h('summary', {}, title), h('div', { class: 'col' }, kids));
    return d;
  }

  // HSL
  function hslBlock() {
    let band = 'orange';
    const wrap = h('div', { class: 'col' });
    const draw = () => {
      const b = (adj.hsl && adj.hsl[band]) || { h: 0, s: 0, l: 0 };
      const upd = (key, v, done) => { adj.hsl = { ...(adj.hsl || {}), [band]: { ...b, ...((adj.hsl && adj.hsl[band]) || {}), [key]: v } }; schedule(); if (done) commit('hsl'); };
      wrap.replaceChildren(
        h('div', { class: 'dv-bands' }, HSL_BANDS.map(x => h('button', { type: 'button', class: 'dv-band' + (x.id === band ? ' on' : ''), title: x.label, style: { background: x.color }, onclick: () => { band = x.id; draw(); } }))),
        h('div', { class: 'hint' }, HSL_BANDS.find(x => x.id === band).label + ' tonları'),
        slider({ label: 'Renk tonu', value: b.h || 0, min: -100, max: 100, onInput: v => upd('h', v), onChange: v => upd('h', v, true) }),
        slider({ label: 'Doygunluk', value: b.s || 0, min: -100, max: 100, onInput: v => upd('s', v), onChange: v => upd('s', v, true) }),
        slider({ label: 'Parlaklık', value: b.l || 0, min: -100, max: 100, onInput: v => upd('l', v), onChange: v => upd('l', v, true) }));
    };
    draw();
    return wrap;
  }
  function calibBlock() {
    const rows = [['r', 'Kırmızı ana renk'], ['g', 'Yeşil ana renk'], ['b', 'Mavi ana renk']];
    return h('div', { class: 'col' }, rows.map(([c, lbl]) => {
      const cur = () => (adj.calib && adj.calib[c]) || { h: 0, s: 0 };
      const upd = (key, v, done) => { adj.calib = { ...(adj.calib || {}), [c]: { ...cur(), [key]: v } }; schedule(); if (done) commit('cal'); };
      return h('div', { class: 'col' }, h('div', { class: 'hint' }, lbl),
        slider({ label: 'Ton', value: cur().h, min: -100, max: 100, onInput: v => upd('h', v), onChange: v => upd('h', v, true) }),
        slider({ label: 'Doygunluk', value: cur().s, min: -100, max: 100, onInput: v => upd('s', v), onChange: v => upd('s', v, true) }));
    }));
  }

  // Atmosfer paketleri: küçük önizlemeli ızgara
  let lutSet = (adj.lut && allPacks().find(p => p.id === adj.lut.id)?.set) || 'atmosfer';
  const tinySrc = developImage(a.img, a.w, a.h, {}, 150);
  const thumbCache = new Map();
  function lutThumb(id) {
    if (!thumbCache.has(id)) { const c = developImage(tinySrc, tinySrc.width, tinySrc.height, { lut: { id, strength: 100 } }); thumbCache.set(id, c.toDataURL('image/jpeg', 0.8)); }
    return thumbCache.get(id);
  }
  const lutWrap = h('div', { class: 'col', id: 'dv-luts' });
  function drawLuts() {
    const packs = allPacks().filter(p => p.set === lutSet);
    const cur = adj.lut && adj.lut.id;
    const tile = (id, label, src) => h('button', { type: 'button', class: 'dv-lut' + ((id || null) === (cur || null) ? ' on' : ''), onclick: () => { adj.lut = id ? { id, strength: (adj.lut && adj.lut.strength) || 80 } : null; schedule(); commit('lut'); drawLuts(); } },
      src ? h('img', { src, alt: '' }) : h('div', { class: 'dv-none' }, icon('x')), h('span', {}, label));
    lutWrap.replaceChildren(
      segmented(LUT_SETS.map(s => ({ value: s.id, label: s.label })), lutSet, v => { lutSet = v; drawLuts(); }, { cls: 'scroll' }),
      h('div', { class: 'dv-lutgrid' }, tile(null, 'Yok', null), packs.map(p => tile(p.id, p.label, lutThumb(p.id)))),
      lutSet === 'benim' ? btn('.cube dosyası ekle', async () => { if (await importCube()) drawLuts(); }, { icon: 'plus', cls: 'sm' }) : null,
      packs.length || lutSet !== 'benim' ? null : h('div', { class: 'hint' }, 'Bilgisayarındaki ya da satın aldığın .cube renk paketlerini buraya ekleyebilirsin.'),
      cur ? slider({ label: 'Paket gücü', value: adj.lut.strength ?? 100, min: 0, max: 100, unit: '%', onInput: v => { adj.lut = { ...adj.lut, strength: v }; schedule(); }, onChange: v => { adj.lut = { ...adj.lut, strength: v }; commit('lutS'); } }) : null,
      cur ? toggle('Ten rengini ve beyazları koru', adj.protect !== false, v => { adj.protect = v; schedule(); commit('prot'); }) : null);
  }
  drawLuts();

  async function drawPresets() {
    const list = await listPresets();
    presetRow.replaceChildren(
      ...list.map(p => h('span', { class: 'chip' }, h('button', { type: 'button', class: 'chip-b', onclick: () => { adj = normAdjust({ ...compactAdjust(adj), ...p.adjust }); rebuild(); commit('force'); toast(`"${p.name}" uygulandı`, { ms: 1200 }); } }, p.name),
        h('button', { type: 'button', class: 'chip-x', title: 'Sil', onclick: async () => { if (await confirmBox('Ön ayarı sil', `"${p.name}" silinsin mi?`, { ok: 'Sil', danger: true })) { await store.del('presets', p.id); drawPresets(); } } }, icon('x', 'small')))),
      h('button', { type: 'button', class: 'chip add', id: 'dv-save-preset', onclick: async () => { const n = await promptBox('Ön ayarın adı', 'Benim ayarım'); if (!n) return; await savePreset(n.slice(0, 40), adj); drawPresets(); toast('Kaydedildi. Toplu düzenlemede de kullanabilirsin.'); } }, icon('plus', 'small'), 'Kaydet'));
  }

  // Duvar ve kolon kenarlarını bulup dik yapar (küçük kopyada arar, ayar olarak kaydeder)
  function autoVertical() {
    const c = developImage(a.img, a.w, a.h, {}, 240);
    const id = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
    const r = autoGeo(id);
    if (r.reason === 'flat') return toast('Bu fotoğrafta düzeltilecek dik çizgi bulamadım', { ms: 1800 });
    if (r.reason === 'straight') { if (adj.vert || adj.rotate) { adj.vert = 0; adj.rotate = 0; rebuild(); commit('force'); } return toast('Dik çizgiler zaten düz görünüyor', { ms: 1600 }); }
    adj.vert = r.vert; adj.rotate = r.rotate; rebuild(); commit('force');
    toast(`Dikey çizgiler düzeltildi (perspektif ${r.vert}, düzleme ${r.rotate}°). Kaydırıcılarla ince ayar yapabilirsin.`, { ms: 2400 });
  }

  function rebuild() {
    const g = id => ADJ_GROUPS.find(x => x.id === id).keys;
    controls.replaceChildren(
      favs.length ? section('Sık kullandıklarım', favs.map(sl), true, 'dv-favs') : h('div', { class: 'tiny' }, 'İpucu: bir kaydırıcının yanındaki ☆ işaretine dokunursan en üstte "Sık kullandıklarım" grubunda toplanır.'),
      section('Işık', g('light').map(sl), !favs.length, 'dv-light'),
      section('Renk', g('color').map(sl), false, 'dv-color'),
      section('Ayrıntı', g('detail').map(sl), false, 'dv-detail'),
      section('Atmosfer paketleri', [lutWrap], false, 'dv-lut'),
      section('Renk kanalları (HSL)', [hslBlock()], false, 'dv-hsl'),
      section('Perspektif ve düzleme', [h('div', { class: 'hint' }, 'Eğik duvar ve kolonları düzelt. Boşalan kenarlar kırpılır. Kılavuz çizme ve kenar doldurma için: İleri › Perspektif düzeltme.'), h('div', { class: 'btnrow' }, btn('Otomatik dikey', () => autoVertical(), { icon: 'wand', cls: 'sm', id: 'dv-autogeo' })), ...g('geo').map(sl)], false, 'dv-geo'),
      section('Kalibrasyon', [calibBlock()], false, 'dv-calib'),
      section('Otomatik neleri düzeltsin', [partsEditor(parts)], false, 'dv-parts'));
    drawLuts();
    schedule();
  }

  // Otomatik gücü: otomatik değerler %100'de bir kez hesaplanır, kaydırıcı onları ölçekler (elle yaptığın diğer ayarlar kalır)
  let autoBase = null;
  const autoKeys = () => Object.keys(autoBase || {}).filter(k => typeof autoBase[k] === 'number' && !['vert', 'horiz', 'rotate'].includes(k));
  function applyStrength(v) {
    if (!autoBase) return;
    const scaled = scaleAdjust(Object.fromEntries(autoKeys().map(k => [k, autoBase[k]])), v / 100);
    adj = normAdjust({ ...compactAdjust(adj), ...scaled });
  }
  const autoRow = h('div', { class: 'dv-autorow', id: 'dv-autorow', style: 'display:none' });
  function runAuto() {
    autoBase = autoFor(a.img, a.w, a.h, parts, adj, { strength: 100 });
    applyStrength(parts.strength);
    autoRow.replaceChildren(slider({ label: 'Otomatik gücü', value: parts.strength, min: 0, max: 150, step: 5, unit: '%', onInput: v => { parts.strength = v; applyStrength(v); schedule(); }, onChange: v => { parts.strength = v; kv.set('autoStrength', v); applyStrength(v); rebuild(); commit('autoS'); } }));
    autoRow.style.display = '';
    rebuild(); commit('force');
  }
  const top = h('div', { class: 'dv-top' },
    btn('Otomatik', () => { runAuto(); toast('Otomatik düzeltildi. Gücünü aşağıdan ayarlayabilirsin.', { ms: 2200 }); }, { icon: 'wand', cls: 'primary sm', id: 'dv-auto' }),
    holdBtn,
    btn('Kopyala', () => { adjustClip.set(adj); toast('Ayarlar kopyalandı. Başka fotoğrafa yapıştırabilirsin.', { ms: 1800 }); }, { icon: 'copy', cls: 'sm', id: 'dv-copy' }),
    btn('Yapıştır', () => pasteInto(adjustClip.get(), p => { adj = normAdjust({ ...compactAdjust(adj), ...p }); rebuild(); commit('force'); }), { icon: 'clipboard', cls: 'sm', id: 'dv-paste' }),
    btn('Sıfırla', async () => { if (isNeutral(adj)) return; if (await confirmBox('Düzenlemeyi sıfırla', 'Bu fotoğraftaki bütün düzenlemeler kaldırılsın mı? Geri al ile dönebilirsin.', { ok: 'Sıfırla' })) { adj = normAdjust({}); rebuild(); commit('force'); } }, { icon: 'undo', cls: 'sm', id: 'dv-reset' }));

  const body = h('div', { class: 'dv' }, h('div', { class: 'dv-view' }, h('div', { class: 'dv-pv' }, pv, beforeTag)),
    h('div', { class: 'dv-side' }, top, autoRow, h('div', { class: 'dv-lbl' }, 'Ön ayarlarım'), presetRow, controls));
  sheet({ title: 'Fotoğrafı düzenle', body, cls: 'dv-sheet', full: true, onClose: () => { if (pending) cancelAnimationFrame(pending); setDraft(false); commit(); ed.draw(); } });
  rebuild(); drawPresets(); paint();
}

// Yapıştırırken hangi grupların alınacağını seç
export function pasteInto(src, apply) {
  if (!src) { toast('Önce bir fotoğrafın ayarlarını kopyala'); return; }
  const groups = Object.fromEntries(ADJ_GROUPS.map(g => [g.id, g.id !== 'geo']));
  const have = ADJ_GROUPS.filter(g => g.keys.some(k => k in src));
  if (!have.length) { toast('Kopyalanan ayarlarda değişiklik yok'); return; }
  let s;
  const body = h('div', { class: 'col' },
    h('div', { class: 'hint' }, 'Hangi ayarlar yapıştırılsın? Perspektif her fotoğrafa göre farklı olduğu için kapalı başlar.'),
    have.map(g => toggle(g.label, groups[g.id], v => { groups[g.id] = v; })),
    btn('Yapıştır', () => { apply(pickGroups(src, groups)); s.close(); toast('Yapıştırıldı', { ms: 1000 }); }, { cls: 'primary block', id: 'dv-paste-ok' }));
  s = sheet({ title: 'Seçerek yapıştır', body });
}
