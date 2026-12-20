// 3D nesne paneli: yazıyı, logoyu ya da hazır bir şekli gerçek 3D'ye çevirir (derinlik, kenar yuvarlatma,
// malzeme, ışık, gölge, döndürme). Sekmeler: Şekil / Malzeme / Işık / Döndür. Panel açıkken nesnenin üstünde
// tek parmakla sürükleyince nesne döner (bırakınca biraz daha döner, yavaşlayarak durur).
// Sürüklerken düşük çözünürlükte, durunca tam çözünürlükte çizilir. Her değişiklik geri alınabilir.
import { h, btn, toast, sheet, slider, toggle, segmented, colorField, pickFiles } from './dom.js';
import { addLayer, findLayer } from '../core/doc.js';
import { clone } from '../core/util.js';
import { screenToDoc, pointInLayer, hitHandle } from '../core/geometry.js';
import {
  DEFAULT_O3, MATERIALS, LIGHTS, SHAPES3D, SHADOW_MODES, PRESETS3D, normalizeO3, applyMaterial, applyPreset,
  createObj3DLayer, fitBoxToAspect, nameFor, materialById, presetById, srcKey,
} from '../core/obj3d.js';
import { prepareSrc } from '../core/obj3dsrc.js';
import { loadEngine, state3d, setObj3DInteractive, obj3dSrcError, retryObj3D } from '../core/obj3dhook.js';
import { importImage, loadAssets, cache as assetCache } from './assets.js';

const ROT_OFFSET_PX = 34, HANDLE_R_PX = 22; // editördeki tutamaç ölçüleriyle aynı
const NOGL_MSG = 'Bu cihazda 3D çizim (WebGL) açılamadı. Nesne düz bir önizlemeyle gösteriliyor; ayarların saklanıyor ve 3D destekleyen bir cihazda ya da tarayıcıda tam haliyle görünür.';
let current = null; // açık panel { id, close }

// ——— Ekle ———
// kind: 'text' | 'logo' | 'shape'. Seçili yazı/logo varsa onu 3D'ye çevirir (asıl katman gizlenir, silinmez).
export async function add3D(ed, kind = 'text', { shape = null, preset = null } = {}) {
  const doc = ed.doc, sel = ed.selected && ed.selected();
  let o3 = clone(DEFAULT_O3), place = null, hide = null;
  loadEngine().catch(() => {});
  if (kind === 'text') {
    o3 = applyPreset(o3, preset || 'altin-logo');
    o3.src = { ...o3.src, kind: 'text' };
    if (sel && sel.type === 'text' && String(sel.text || '').trim()) {
      o3.src = { ...o3.src, text: sel.text, font: sel.font || 'Montserrat', weight: sel.weight || 700, tracking: 0 };
      const lines = String(sel.text).split('\n').length;
      place = { x: sel.x, y: sel.y, h: Math.max(20, (sel.size || 80) * 1.05 * lines), maxW: Math.abs(sel.w) * 1.2 };
      hide = sel.id;
    }
  } else if (kind === 'logo') {
    const id = await findLogoAsset(ed, sel);
    if (!id) return null;
    await loadAssets([id]).catch(() => {});
    o3 = applyPreset(o3, preset || 'altin-logo', { logoAssetId: id });
    if (sel && (sel.type === 'logo' || sel.type === 'image') && sel.assetId === id) { place = { x: sel.x, y: sel.y, h: Math.abs(sel.h), maxW: Math.abs(sel.w) * 1.2 }; hide = sel.id; }
  } else {
    o3 = applyPreset(o3, preset || (shape === 'heart' ? 'krom-kalp' : shape === 'badge' ? 'cam-rozet' : 'altin-yildiz'));
    o3.src = { ...o3.src, kind: 'shape', shape: shape || o3.src.shape || 'star' };
  }
  const m = Math.min(doc.w, doc.h);
  const L = createObj3DLayer(doc, { o3, x: place?.x, y: place?.y, w: Math.round(m * 0.6), h: Math.round(place?.h || m * 0.22) });
  const busy = toast('3D hazırlanıyor…', { ms: 1400 });
  void busy;
  try {
    const src = await prepareSrc(L.o3, assetCache);
    if (src && src.h > 0) {
      const a = src.w / src.h;
      if (place) { L.h = Math.round(place.h); L.w = Math.round(L.h * a); if (L.w > doc.w * 0.95) { L.w = Math.round(doc.w * 0.95); L.h = Math.round(L.w / a); } }
      else {
        L.w = Math.round(m * (kind === 'shape' ? 0.42 : 0.62)); L.h = Math.round(L.w / a);
        fitBoxToAspect(L, a, { maxW: doc.w * 0.9, maxH: doc.h * 0.6 });
      }
    }
    if (src && src.missing && src.missing.length) toast('Bu yazı tipinde olmayan harfler: ' + src.missing.join(' '), { ms: 3200 });
  } catch (e) { toast((e && e.message) || '3D hazırlanamadı', { kind: 'bad' }); }
  if (hide) { const H = findLayer(doc, hide); if (H) H.visible = false; }
  addLayer(doc, L);
  ed.select(L.id); ed.commit();
  if (hide) toast('Asıl katman gizlendi; Katmanlar listesinden geri açabilirsin', { ms: 2600 });
  open3D(ed, L.id);
  return L;
}

async function findLogoAsset(ed, sel) {
  const doc = ed.doc;
  if (sel && (sel.type === 'logo' || sel.type === 'image') && sel.assetId) return sel.assetId;
  const lg = doc.layers.find(l => l.type === 'logo' && l.assetId);
  if (lg) return lg.assetId;
  if (doc.clientId) {
    try {
      const { getClient } = await import('../core/clients.js');
      const c = await getClient(doc.clientId);
      const pick = c && (c.logos?.color || c.logos?.original || c.logos?.black);
      if (pick && pick.assetId) return pick.assetId;
    } catch { /* müşteri yoksa dosyadan seçilir */ }
  }
  toast('Logo dosyasını seç (arka planı şeffaf PNG en iyi sonucu verir)', { ms: 2400 });
  const files = await pickFiles({ accept: 'image/*' });
  const f = files && files[0]; if (!f) return null;
  try { const a = await importImage(f, { kind: 'logo' }); return a && a.id; }
  catch (e) { toast('Logo açılamadı: ' + ((e && e.message) || e), { kind: 'bad' }); return null; }
}

// ——— Panel ———
export function open3D(ed, id, tab = 'shape') {
  if (current) current.close();
  const get = () => findLayer(ed.doc, id);
  if (!get() || get().type !== 'obj3d') { toast('Önce bir 3D nesne seç'); return null; }
  loadEngine().catch(() => {});
  let mode = 'rotate', brand = [];
  const o3 = () => normalizeO3(get()?.o3);
  // canlı (geçmişe yazmadan) ve kalıcı (geri alınabilir) güncelleme
  const live = o => { if (!get()) return; setObj3DInteractive(true); ed.livePatch(id, { o3: o }); };
  const save = (o, extra = {}) => { if (!get()) return; ed.patch(id, { o3: o, ...extra }); };
  const set = (fn, { commit = true } = {}) => { const o = clone(o3()); fn(o); (commit ? save : live)(o); return o; };

  const msg = h('div', { id: 'o3-msg' });
  const showMsg = () => {
    const L = get(); const out = [];
    if (state3d.nogl) out.push(h('div', { class: 'banner warn', id: 'o3-nogl' }, NOGL_MSG));
    const err = L && obj3dSrcError(L);
    if (err) out.push(h('div', { class: 'banner warn', id: 'o3-srcerr' }, err + '. ', btn('Tekrar dene', () => { retryObj3D(get()); ed.draw(); setTimeout(showMsg, 600); }, { cls: 'ghost' })));
    msg.replaceChildren(...out);
  };

  const presetRow = h('div', { class: 'chips o3-presets', id: 'o3-presets' }, PRESETS3D.map(p => {
    const m = materialById(p.o.mat.preset), col = p.o.mat.color || m.color || '#ccc';
    return h('button', { type: 'button', class: 'chip', id: 'o3-preset-' + p.id, title: p.label, onclick: () => usePreset(p.id) }, h('i', { class: 'o3-dot o3-m-' + m.id, style: { background: col } }), p.label);
  }));
  async function usePreset(pid) {
    const p = presetById(pid); if (!p) return;
    let logoId = null;
    if (p.src === 'logo') {
      const cur = o3();
      logoId = cur.src.kind === 'logo' ? cur.src.assetId : await findLogoAsset(ed, null);
      if (!logoId) return;
      await loadAssets([logoId]).catch(() => {});
    }
    const o = applyPreset(o3(), pid, { logoAssetId: logoId });
    if (o3().src.kind === 'text' && p.src !== 'shape') o.src = { ...o.src, kind: 'text' };
    await changeSource(o, { name: true });
    drawTab();
  }

  // Kaynak (yazı/logo/şekil) değişince kutunun oranı yeni şekle uyar
  let srcSeq = 0;
  async function changeSource(o, { name = false } = {}) {
    const L = get(); if (!L) return;
    const seq = ++srcSeq, before = srcKey(o3());
    const extra = name ? { name: nameFor(o) } : {};
    if (o.src.kind === 'logo' && o.src.assetId) { extra.assetId = o.src.assetId; await loadAssets([o.src.assetId]).catch(() => {}); }
    if (srcKey(o) !== before) {
      try {
        const src = await prepareSrc(o, assetCache);
        if (seq !== srcSeq) return;
        if (src && src.h > 0) {
          const a = src.w / src.h, hh = Math.abs(L.h);
          let w = hh * a, hgt = hh;
          const maxW = ed.doc.w * 0.95; if (w > maxW) { w = maxW; hgt = w / a; }
          extra.w = Math.round(w) * Math.sign(L.w || 1); extra.h = Math.round(hgt) * Math.sign(L.h || 1);
        }
        if (src && src.missing && src.missing.length) toast('Bu yazı tipinde olmayan harfler: ' + src.missing.join(' '), { ms: 3000 });
      } catch (e) { if (seq === srcSeq) toast((e && e.message) || 'Şekil hazırlanamadı', { kind: 'bad' }); }
    }
    save(o, { name: nameFor(o), ...extra });
    showMsg();
  }

  const body = h('div', { class: 'col o3-panel', id: 'o3-panel' });
  const tabBox = h('div', { class: 'col o3-tab', id: 'o3-tab' });
  let curTab = tab;
  const tabs = segmented([
    { value: 'shape', label: 'Şekil' }, { value: 'mat', label: 'Malzeme' }, { value: 'light', label: 'Işık' }, { value: 'rot', label: 'Döndür' },
  ], curTab, v => { curTab = v; drawTab(); }, { cls: 'o3-tabs' });
  tabs.id = 'o3-tabs';

  const S = (label, val, min, max, step, unit, apply, sid) => {
    const s = slider({ label, value: val, min, max, step, unit, onInput: v => set(o => apply(o, v), { commit: false }), onChange: v => set(o => apply(o, v)) });
    if (sid) s.id = sid; return s;
  };

  function drawTab() {
    const o = o3();
    tabBox.replaceChildren(...(curTab === 'shape' ? shapeTab(o) : curTab === 'mat' ? matTab(o) : curTab === 'light' ? lightTab(o) : rotTab(o)));
  }

  // ——— Şekil ———
  let fonts = null;
  const fontsP = fetch(new URL('../../outlines/index.json', import.meta.url)).then(r => r.json()).then(j => { fonts = j; if (curTab === 'shape') drawTab(); }).catch(() => {});
  void fontsP;
  function shapeTab(o) {
    const s = o.src, out = [];
    out.push(h('b', {}, 'Ne 3D olsun?'));
    const kindSeg = segmented([{ value: 'text', label: 'Yazı' }, { value: 'logo', label: 'Logo' }, { value: 'shape', label: 'Hazır şekil' }], s.kind, async v => {
      const n = clone(o3());
      if (v === 'logo') { const lid = n.src.assetId || await findLogoAsset(ed, null); if (!lid) { drawTab(); return; } n.src = { ...n.src, kind: 'logo', assetId: lid }; }
      else n.src = { ...n.src, kind: v };
      await changeSource(n, { name: true }); drawTab();
    }, { cls: 'o3-kind' });
    kindSeg.id = 'o3-kind';
    out.push(kindSeg);
    if (s.kind === 'text') {
      const ta = h('textarea', { id: 'o3-text', rows: 2, class: 'o3-text', spellcheck: 'false', 'aria-label': '3D yazı' });
      ta.value = s.text;
      let t = 0;
      ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { const n = clone(o3()); n.src.text = ta.value || ' '; changeSource(n, { name: true }); }, 450); });
      out.push(h('label', { class: 'field' }, h('span', { class: 'lbl' }, 'Yazı (Enter ile alt satır)'), ta));
      const fam = fonts ? Object.keys(fonts) : [s.font];
      const fsel = h('select', { id: 'o3-font', 'aria-label': 'Yazı tipi' }, fam.map(f => h('option', { value: f, selected: f === s.font }, f)));
      fsel.addEventListener('change', () => { const n = clone(o3()); n.src.font = fsel.value; const ws = (fonts?.[fsel.value] || []).map(x => x.w); if (ws.length && !ws.includes(n.src.weight)) n.src.weight = ws.reduce((a, b) => Math.abs(b - n.src.weight) < Math.abs(a - n.src.weight) ? b : a); changeSource(n); drawTab(); });
      const ws = fonts?.[s.font]?.map(x => x.w) || [s.weight];
      const wsel = h('select', { id: 'o3-weight', 'aria-label': 'Kalınlık' }, ws.map(w => h('option', { value: w, selected: w === s.weight }, weightName(w))));
      wsel.addEventListener('change', () => { const n = clone(o3()); n.src.weight = +wsel.value; changeSource(n); });
      out.push(h('div', { class: 'row o3-row' }, h('label', { class: 'field' }, h('span', { class: 'lbl' }, 'Yazı tipi'), fsel), h('label', { class: 'field' }, h('span', { class: 'lbl' }, 'Kalınlık'), wsel)));
      out.push(slider({ label: 'Harf arası', value: s.tracking || 0, min: -10, max: 40, step: 1, unit: '%', onChange: v => { const n = clone(o3()); n.src.tracking = v; changeSource(n); } }));
    } else if (s.kind === 'logo') {
      out.push(h('p', { class: 'tiny' }, 'Logonun dolu kısımları çizgiye çevrilip kalınlık verilir. Arka planı şeffaf logo en temiz sonucu verir.'));
      out.push(h('div', { class: 'btnrow' }, btn('Başka logo seç', async () => {
        toast('Logo dosyasını seç', { ms: 1400 });
        const files = await pickFiles({ accept: 'image/*' }); const f = files && files[0]; if (!f) return;
        try { const a = await importImage(f, { kind: 'logo' }); const n = clone(o3()); n.src = { ...n.src, kind: 'logo', assetId: a.id }; await changeSource(n, { name: true }); }
        catch (e) { toast('Logo açılamadı: ' + ((e && e.message) || e), { kind: 'bad' }); }
      }, { icon: 'image', id: 'o3-logo-pick' })));
      out.push(slider({ label: 'Ayrıntı', value: s.detail ?? 60, min: 0, max: 100, step: 5, unit: '%', onChange: v => { const n = clone(o3()); n.src.detail = v; changeSource(n); } }));
    } else {
      out.push(h('div', { class: 'grid o3-shapes', id: 'o3-shapes' }, SHAPES3D.map(sh => h('button', { type: 'button', class: 'chip' + (sh.id === s.shape ? ' on' : ''), id: 'o3-shape-' + sh.id, onclick: async () => { const n = clone(o3()); n.src = { ...n.src, kind: 'shape', shape: sh.id }; await changeSource(n, { name: true }); drawTab(); } }, sh.label))));
    }
    out.push(h('b', {}, 'Kalınlık'));
    out.push(S('Derinlik', Math.round(o.depth * 100), 2, 150, 1, '%', (n, v) => { n.depth = v / 100; }, 'o3-depth'));
    out.push(toggle('Kenarları yuvarlat (pah)', o.bevel.on, v => { set(n => { n.bevel.on = v; }); drawTab(); }, { id: 'o3-bevel' }));
    if (o.bevel.on) {
      out.push(S('Pah boyu', Math.round(o.bevel.size * 100), 0, 100, 1, '%', (n, v) => { n.bevel.size = v / 100; }, 'o3-bevel-size'));
      out.push(S('Pah yumuşaklığı', o.bevel.seg, 1, 10, 1, '', (n, v) => { n.bevel.seg = v; }, 'o3-bevel-seg'));
    }
    return out;
  }

  // ——— Malzeme ———
  function matTab(o) {
    const out = [h('b', {}, 'Malzeme')];
    out.push(h('div', { class: 'chips o3-mats', id: 'o3-mats' }, MATERIALS.map(m => h('button', { type: 'button', class: 'chip' + (m.id === o.mat.preset ? ' on' : ''), id: 'o3-mat-' + m.id, title: m.note, onclick: () => { const n = applyMaterial(o3(), m.id, m.color ? null : o3().mat.color); save(n); drawTab(); } }, h('i', { class: 'o3-dot o3-m-' + m.id, style: { background: m.color || o.mat.color } }), m.label))));
    const mm = materialById(o.mat.preset);
    out.push(h('p', { class: 'tiny' }, mm.note + (mm.glow ? '. Karanlık fotoğrafta en iyi görünür.' : '')));
    const sw = [...new Set([...brand, '#f2c25b', '#e9edf2', '#eaa58c', '#ffffff', '#16181d', '#ff3fb4', '#33d6ff', '#2f7bff', '#e53935'])].slice(0, 12);
    out.push(colorField('Renk', o.mat.color, v => set(n => { n.mat.color = v; }, { commit: false }), v => set(n => { n.mat.color = v; }), { swatches: sw }));
    const side = colorField('Yan yüz rengi', o.mat.side || o.mat.color, v => set(n => { n.mat.side = v; }, { commit: false }), v => set(n => { n.mat.side = v; }), { swatches: sw });
    out.push(side, h('div', { class: 'btnrow' }, btn('Yan yüz: otomatik', () => { set(n => { n.mat.side = ''; }); drawTab(); }, { cls: 'ghost', id: 'o3-side-auto' })));
    out.push(S('Pürüzlülük (matlık)', Math.round(o.mat.rough * 100), 0, 100, 1, '%', (n, v) => { n.mat.rough = v / 100; }, 'o3-rough'));
    out.push(S('Metallik', Math.round(o.mat.metal * 100), 0, 100, 1, '%', (n, v) => { n.mat.metal = v / 100; }, 'o3-metal'));
    out.push(S('Cila (parlak kaplama)', Math.round(o.mat.clear * 100), 0, 100, 1, '%', (n, v) => { n.mat.clear = v / 100; }, 'o3-clear'));
    return out;
  }

  // ——— Işık ———
  function lightTab(o) {
    const out = [h('b', {}, 'Işık düzeni')];
    out.push(h('div', { class: 'chips o3-lights', id: 'o3-lights' }, LIGHTS.map(l => h('button', { type: 'button', class: 'chip' + (l.id === o.light.preset ? ' on' : ''), id: 'o3-light-' + l.id, title: l.note, onclick: () => { set(n => { n.light.preset = l.id; }); drawTab(); } }, l.label))));
    out.push(S('Işık yönü', Math.round(o.light.angle), -180, 180, 1, '°', (n, v) => { n.light.angle = v; }, 'o3-angle'));
    out.push(S('Işık yüksekliği', Math.round(o.light.elev), 5, 85, 1, '°', (n, v) => { n.light.elev = v; }, 'o3-elev'));
    out.push(S('Işık gücü', Math.round(o.light.power * 100), 20, 200, 5, '%', (n, v) => { n.light.power = v / 100; }, 'o3-power'));
    out.push(S('Ortam yansıması', Math.round(o.light.env * 100), 0, 200, 5, '%', (n, v) => { n.light.env = v / 100; }, 'o3-env'));
    out.push(h('b', {}, 'Gölge'));
    out.push(toggle('Gölge düşsün', o.shadow.on, v => { set(n => { n.shadow.on = v; }); drawTab(); }, { id: 'o3-shadow' }));
    if (o.shadow.on) {
      const ms = segmented(SHADOW_MODES.map(m => ({ value: m.id, label: m.label })), o.shadow.mode, v => set(n => { n.shadow.mode = v; }), { cls: 'o3-shmode' });
      ms.id = 'o3-shmode'; out.push(ms);
      out.push(S('Gölge yumuşaklığı', Math.round(o.shadow.soft * 100), 0, 100, 1, '%', (n, v) => { n.shadow.soft = v / 100; }, 'o3-soft'));
      out.push(S('Gölge koyuluğu', Math.round(o.shadow.opacity * 100), 0, 100, 1, '%', (n, v) => { n.shadow.opacity = v / 100; }, 'o3-shop'));
    }
    out.push(h('p', { class: 'tiny' }, 'Arka plan şeffaftır: nesne fotoğrafın üstüne oturur, gölgesi fotoğrafa düşer.'));
    return out;
  }

  // ——— Döndür ———
  function rotTab(o) {
    const out = [];
    const ms = segmented([{ value: 'rotate', label: 'Parmakla döndür' }, { value: 'move', label: 'Parmakla taşı' }], mode, v => { mode = v; }, { cls: 'o3-mode' });
    ms.id = 'o3-mode';
    out.push(ms, h('p', { class: 'tiny' }, 'Döndürürken nesnenin üstünde tek parmakla sürükle. Köşe tutamaçları her zaman boyutlandırır.'));
    const quick = [['Önden', 0, 0, 0], ['Hafif açı', -14, 24, 0], ['Sağdan', -6, 42, 0], ['Soldan', -6, -42, 0], ['Üstten', -45, 0, 0], ['Alttan', 30, 0, 0]];
    out.push(h('div', { class: 'chips', id: 'o3-angles' }, quick.map(([lb, x, y, z], i) => h('button', { type: 'button', class: 'chip', id: 'o3-angle-' + i, onclick: () => { set(n => { n.rot = { x, y, z }; }); drawTab(); } }, lb))));
    out.push(S('Öne / arkaya eğ', Math.round(o.rot.x), -180, 180, 1, '°', (n, v) => { n.rot.x = v; }, 'o3-rx'));
    out.push(S('Sağa / sola çevir', Math.round(o.rot.y), -180, 180, 1, '°', (n, v) => { n.rot.y = v; }, 'o3-ry'));
    out.push(S('Düz döndür', Math.round(o.rot.z), -180, 180, 1, '°', (n, v) => { n.rot.z = v; }, 'o3-rz'));
    out.push(S('Perspektif (derinlik hissi)', Math.round(o.fov), 5, 70, 1, '°', (n, v) => { n.fov = v; }, 'o3-fov'));
    return out;
  }

  body.append(msg, h('b', {}, 'Hazır görünümler'), presetRow, tabs, tabBox);
  drawTab(); showMsg();
  // marka renkleri (renk örnekleri)
  if (ed.doc.clientId) import('../core/clients.js').then(m => m.getClient(ed.doc.clientId)).then(c => { if (c && c.colors) { brand = Object.values(c.colors).filter(v => /^#[0-9a-f]{6}$/i.test(v)); if (curTab === 'mat') drawTab(); } }).catch(() => {});
  const engineCheck = setInterval(showMsg, 1500);

  const detach = attachRotate(ed, id, () => mode === 'rotate', () => { if (curTab === 'rot') drawTab(); });
  const s = sheet({ title: '3D nesne', cls: 'ed-sheet o3-sheet', body, onClose: () => { detach(); clearInterval(engineCheck); if (current && current.id === id) current = null; } });
  current = { id, close: s.close };
  // Panel kayarak açılırken ana iş parçacığı 3D çizimle meşgul olursa ölçüm erken yapılabilir:
  // kayma bitince tuvalin panelin üstüne sığması için bir kez daha haber ver
  const reSheet = () => { if (s.el.isConnected && s.el.classList.contains('open')) window.dispatchEvent(new CustomEvent('layerline:sheet')); };
  s.el.querySelector('.sheet')?.addEventListener('transitionend', reSheet);
  setTimeout(reSheet, 700); setTimeout(reSheet, 1600);
  return s;
}

const weightName = w => ({ 100: 'İnce (100)', 200: 'Çok hafif (200)', 300: 'Hafif (300)', 400: 'Normal (400)', 500: 'Orta (500)', 600: 'Yarı kalın (600)', 700: 'Kalın (700)', 800: 'Ekstra kalın (800)', 900: 'Siyah (900)' }[w] || String(w));

// ——— Parmakla döndürme (eylemsizlikli) ———
// Tuvalin üstündeki sahneye yakalama aşamasında dinleyici: seçili 3D nesnenin içinde başlayan tek parmak
// hareketi editöre gitmez, nesneyi döndürür. Tutamaçlar ve nesne dışı her şey editörde kalır.
function attachRotate(ed, id, enabled, onEnd) {
  const cv = document.querySelector('canvas[aria-label="Tasarım tuvali"]');
  const stage = cv && cv.parentElement;
  if (!stage) return () => {};
  let drag = null, raf = 0;
  const SENS = 0.45; // derece / ekran pikseli
  const stopInertia = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
  const rotNow = () => normalizeO3(findLayer(ed.doc, id)?.o3).rot;
  const apply = (dx, dy) => {
    const L = findLayer(ed.doc, id); if (!L) return;
    const o = normalizeO3(L.o3);
    // ekranda sağa çekince ön yüz sağa döner; aşağı çekince üst kısım öne gelir
    o.rot = { ...o.rot, y: wrap180(o.rot.y + dx * SENS), x: clampX(o.rot.x + dy * SENS) };
    setObj3DInteractive(true);
    ed.livePatch(id, { o3: o });
  };
  const down = e => {
    if (!enabled() || e.button > 0) return;
    if (drag) { e.stopPropagation(); e.preventDefault(); return; } // ikinci parmak: döndürme sürerken yok say
    const L = ed.selected && ed.selected();
    if (!L || L.id !== id || L.locked || L.visible === false) return;
    const r = cv.getBoundingClientRect(), v = ed.view, z = v.zoom || 1;
    const d = screenToDoc(v, e.clientX - r.left, e.clientY - r.top);
    const hk = hitHandle(L, d.x, d.y, HANDLE_R_PX / z, ROT_OFFSET_PX / z);
    // Ekranda küçük duran nesnede kenar tutamaçları içini kaplar: içine basınca döndürme kazansın (köşeler ve döndürme tutamacı kalır)
    const small = Math.min(L.w * z, L.h * z) < HANDLE_R_PX * 3;
    if (hk && !(small && 'nsew'.includes(hk) && hk.length === 1 && pointInLayer(L, d.x, d.y, 0))) return; // tutamaç: editör boyutlandırsın
    if (!pointInLayer(L, d.x, d.y, 0)) return;
    e.stopPropagation(); e.preventDefault();
    stopInertia();
    try { stage.setPointerCapture(e.pointerId); } catch { /* bazı tarayıcılar */ }
    drag = { pid: e.pointerId, x: e.clientX, y: e.clientY, moved: false, hist: [{ t: performance.now(), x: e.clientX, y: e.clientY }], start: rotNow() };
  };
  const move = e => {
    if (!drag || e.pointerId !== drag.pid) return;
    e.stopPropagation(); e.preventDefault();
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(e.clientX - drag.hist[0].x, e.clientY - drag.hist[0].y) < 3) return;
    drag.moved = true; drag.x = e.clientX; drag.y = e.clientY;
    const t = performance.now(); drag.hist.push({ t, x: e.clientX, y: e.clientY }); while (drag.hist.length > 2 && t - drag.hist[0].t > 90) drag.hist.shift();
    apply(dx, dy);
  };
  const up = e => {
    if (!drag || e.pointerId !== drag.pid) return;
    e.stopPropagation(); e.preventDefault();
    try { stage.releasePointerCapture(e.pointerId); } catch { /* yok say */ }
    const hs = drag.hist, a = hs[0], b = hs[hs.length - 1], moved = drag.moved;
    drag = null;
    if (!moved) return;
    const dt = Math.max(16, b.t - a.t);
    let vx = (b.x - a.x) / dt, vy = (b.y - a.y) / dt; // piksel / ms
    if (performance.now() - b.t > 80 || e.type === 'pointercancel') { vx = 0; vy = 0; }
    let last = performance.now();
    const finish = () => { raf = 0; setObj3DInteractive(false); const L = findLayer(ed.doc, id); if (L) ed.patch(id, { o3: normalizeO3(L.o3) }, null); onEnd && onEnd(); };
    if (Math.hypot(vx, vy) < 0.05) return finish();
    const step = now => {
      const dtt = Math.min(48, now - last); last = now;
      apply(vx * dtt, vy * dtt);
      const f = Math.pow(0.93, dtt / 16); vx *= f; vy *= f;
      if (Math.hypot(vx, vy) < 0.02 || !findLayer(ed.doc, id)) return finish();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  stage.addEventListener('pointerdown', down, true);
  stage.addEventListener('pointermove', move, true);
  stage.addEventListener('pointerup', up, true);
  stage.addEventListener('pointercancel', up, true);
  return () => {
    if (raf) { stopInertia(); setObj3DInteractive(false); const L = findLayer(ed.doc, id); if (L) ed.patch(id, { o3: normalizeO3(L.o3) }, null); }
    drag = null;
    stage.removeEventListener('pointerdown', down, true);
    stage.removeEventListener('pointermove', move, true);
    stage.removeEventListener('pointerup', up, true);
    stage.removeEventListener('pointercancel', up, true);
  };
}
const wrap180 = a => { a = ((a + 180) % 360 + 360) % 360 - 180; return Math.round(a * 10) / 10; };
const clampX = a => Math.round(Math.max(-89, Math.min(89, a)) * 10) / 10;
