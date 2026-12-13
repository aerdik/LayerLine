// Cam ve ışık efektleri paneli: canlı küçük resimli efekt ızgarası, hazır ön ayarlar,
// kaydırıcılar, renkler, "Ön ayarı kaydet", başka katmana / bütün gruba tek dokunuşla uygula.
// Efektler katmanın normal efekt listesine (L.effects) girer: geri alınır, kaydedilir, eşitlenir.
import { h, btn, toast, promptBox, sheet, slider, toggle, colorField, icon, confirmBox } from './dom.js';
import { makeFx } from '../core/effects.js';
import { GLASS_FX, GLASS_TYPES, GLASS_CATS, GLASS_PRESETS, presetFromFx, sanitizeGlass } from '../core/glassfx.js';
import { listGlassPresets, saveGlassPreset, deleteGlassPreset, withPreset, builtinPreset } from '../core/glasspresets.js';
import { renderDoc } from '../core/render.js';
import { aabb } from '../core/geometry.js';

const SW = ['#ffffff', '#000000', '#ff2bd6', '#22d3ff', '#39ff14', '#ffcc33', '#7a5cff', '#ff5f6d'];
const TYPE_LABEL = { image: 'Fotoğraf', logo: 'Logo', text: 'Yazı', shape: 'Şekil' };
const unitOf = u => (u === '%' || u === '°' ? u : u === 'px' ? ' px' : '');
const assetsOf = ed => ed.assets || (typeof window !== 'undefined' && window.layerline?.editor?.assets) || null;
const findL = (ed, id) => ed.doc.layers.find(x => x.id === id);

// Katmana göre akıllı başlangıç: yazıda kenar eğimi harf kalınlığına göre, neon rengi yazı renginden
export function smartDefaults(type, L) {
  const o = {};
  const d = GLASS_FX[type]; if (!d || !L) return o;
  if (L.type === 'text') {
    const s = L.size || 72;
    if (d.backdrop) { o.edge = Math.max(3, Math.round(s * 0.09)); o.shadow = Math.min(d.def.shadow, 18); o.border = 0; o.radius = 0; }
    if (type === 'neon' || type === 'outlineGlow') {
      const c = L.fill && L.fill.color;
      if (c && /^#[0-9a-f]{6}$/i.test(c) && !/^#(f{6}|0{6})$/i.test(c)) o.color = c;
      o.size = Math.round(Math.max(12, s * 0.35));
    }
    if (type === 'chrome' || type === 'goldFoil' || type === 'emboss') o.edge = Math.max(2, Math.round(s * 0.06));
  }
  if (L.type === 'shape' && d.backdrop && (L.radius || L.kind !== 'rect')) o.radius = 0;
  return o;
}

// Bir efektin bu katmandaki küçük resmi (belgenin katman çevresindeki kesiti, gerçek motorla)
function thumbDoc(doc, id, fx) {
  return { ...doc, layers: doc.layers.map(x => x.id === id ? { ...x, effects: [...(x.effects || []).filter(e => !GLASS_FX[e.type]), fx] } : x) };
}
function drawThumb(cv, ed, id, fx) {
  const L = findL(ed, id); if (!L) return;
  const b = aabb(L), bw = b.x1 - b.x0, bh = b.y1 - b.y0, doc = ed.doc;
  const ar = cv.width / cv.height;
  let w = Math.max(bw, bh * ar) * 1.35, hh = w / ar;
  if (hh < bh * 1.35) { hh = bh * 1.35; w = hh * ar; }
  let x0 = (b.x0 + b.x1) / 2 - w / 2, y0 = (b.y0 + b.y1) / 2 - hh / 2;
  if (w < doc.w) x0 = Math.min(Math.max(0, x0), doc.w - w);
  if (hh < doc.h) y0 = Math.min(Math.max(0, y0), doc.h - hh);
  const s = cv.width / w, x = cv.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#1a1b1f'; x.fillRect(0, 0, cv.width, cv.height);
  x.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
  try { renderDoc(x, thumbDoc(doc, id, fx), assetsOf(ed), { checker: true }); } catch (e) { console.warn('cam küçük resmi', e); }
}

let open = null;
export function openGlass(ed, { type = null } = {}) {
  const L0 = ed.selected && ed.selected();
  if (!L0) { toast('Önce tuvalde bir katman seç (yazı, şekil, fotoğraf ya da logo)'); return null; }
  if (L0.hide) { toast('Gizleme katmanına efekt verilemez'); return null; }
  open?.close();
  const id = L0.id;
  let cat = 'all', alive = true, thumbJob = 0;
  const grid = h('div', { class: 'gl-grid', id: 'gl-grid' });
  const detail = h('div', { class: 'col gl-detail', id: 'gl-detail' });
  const cats = h('div', { class: 'chips scroll', id: 'gl-cats' });
  const drawCats = () => cats.replaceChildren(...[{ id: 'all', label: 'Hepsi' }, ...GLASS_CATS].map(c =>
    h('button', { type: 'button', class: 'chip' + (c.id === cat ? ' on' : ''), id: 'gl-cat-' + c.id, onclick: () => { cat = c.id; drawCats(); drawGrid(); } }, c.label)));

  function drawGrid() {
    const L = findL(ed, id); if (!L) return;
    const have = new Set((L.effects || []).map(e => e.type));
    const types = GLASS_TYPES.filter(t => cat === 'all' || GLASS_FX[t].cat === cat);
    const cells = types.map(t => {
      const cv = h('canvas', { width: 168, height: 126, 'aria-hidden': 'true' });
      const cell = h('button', { type: 'button', class: 'mat-cell gl-cell' + (have.has(t) ? ' on' : ''), id: 'gl-' + t, 'data-type': t, title: GLASS_FX[t].label, onclick: () => addType(t) }, cv, h('span', { class: 'gl-name' }, GLASS_FX[t].short));
      return { cell, cv, t };
    });
    grid.replaceChildren(...cells.map(c => c.cell));
    // küçük resimler sırayla çizilir: arayüz donmaz
    const job = ++thumbJob;
    (async () => {
      for (const c of cells) {
        await new Promise(r => setTimeout(r, 0));
        if (!alive || job !== thumbJob) return;
        const L2 = findL(ed, id); if (!L2) return;
        drawThumb(c.cv, ed, id, makeFx(c.t, smartDefaults(c.t, L2)));
        c.cell.classList.add('drawn');
      }
    })();
  }

  function addType(t) {
    const L = findL(ed, id); if (!L) return;
    const list = L.effects || [];
    const ex = list.find(e => e.type === t);
    if (ex) { showDetail(ex.id); return; }
    const fx = makeFx(t, smartDefaults(t, L));
    ed.patch(id, { effects: [...list, fx] }, 'gl-add');
    grid.querySelector('#gl-' + t)?.classList.add('on');
    toast(GLASS_FX[t].short + ' eklendi. Ayarları aşağıda.');
    showDetail(fx.id);
  }

  function showDetail(fxId) {
    detail.replaceChildren(glassEditor(ed, id, fxId, { onChange: () => drawGrid(), onRemove: () => { detail.replaceChildren(); drawGrid(); } }));
    setTimeout(() => detail.scrollIntoView?.({ block: 'start', behavior: 'smooth' }), 60);
  }

  const L = findL(ed, id);
  const body = h('div', { class: 'col gl-body' },
    h('div', { class: 'hint' }, `${TYPE_LABEL[L.type] || 'Katman'}: “${L.name || 'adsız'}”. Bir efekte dokun, katmana eklensin. Küçük resimler senin katmanınla çizilir. Cam efektleri katmanın altındakini kırar ve bulanıklaştırır.`),
    cats, grid, detail);
  drawCats(); drawGrid();
  const s = sheet({ title: 'Cam ve ışık efektleri', cls: 'ed-sheet gl-sheet', body, onClose: () => { alive = false; if (open === s) open = null; } });
  open = s;
  // açılırken bu katmanda zaten cam efekti varsa ayarlarını göster
  const first = type ? (L.effects || []).find(e => e.type === type) : (L.effects || []).find(e => GLASS_FX[e.type]);
  if (type && !first) addType(type); else if (first) showDetail(first.id);
  return s;
}

// Tek efektin ayar kutusu (cam panelinde ve efekt listesinde ortak)
export function glassEditor(ed, layerId, fxId, { onChange, onRemove, compact = false } = {}) {
  const cur = () => (findL(ed, layerId)?.effects || []).find(e => e.id === fxId);
  const e0 = cur(); if (!e0) return h('div');
  const d = GLASS_FX[e0.type];
  const upd = (p, liveOnly) => {
    const L = findL(ed, layerId); if (!L) return;
    const arr = (L.effects || []).map(x => x.id === fxId ? sanitizeGlass({ ...x, ...p }) : x);
    if (liveOnly) ed.livePatch(layerId, { effects: arr }); else { ed.patch(layerId, { effects: arr }, 'gl' + fxId); onChange && onChange(); }
  };
  const wrap = h('div', { class: 'col gl-ed', 'data-type': e0.type, id: 'gl-ed-' + e0.type });
  const presets = presetRow(ed, layerId, fxId, () => rebuild());
  const sliders = h('div', { class: 'col' });
  const rebuild = () => {
    const e = cur(); if (!e) { onRemove && onRemove(); return; }
    sliders.replaceChildren(
      ...d.params.map(([k, lbl, mn, mx, u]) => slider({ label: lbl, value: e[k], min: mn, max: mx, unit: unitOf(u), onInput: v => upd({ [k]: v }, true), onChange: v => upd({ [k]: v }) })),
      ...d.colors.map(ck => colorField(d.colorLabels?.[ck] || 'Renk', e[ck], v => upd({ [ck]: v }, true), v => upd({ [ck]: v }), { swatches: SW })));
  };
  rebuild();
  const L = findL(ed, layerId);
  wrap.append(
    compact ? null : h('div', { class: 'row gl-ed-h' }, h('b', { class: 'grow' }, d.label), toggle('Açık', e0.on !== false, v => upd({ on: v }))),
    presets.el, sliders,
    h('div', { class: 'btnrow wrap' },
      btn('Ön ayarı kaydet', async () => {
        const e = cur(); if (!e) return;
        const n = await promptBox('Ön ayarın adı', 'Benim ' + d.short.toLocaleLowerCase('tr')); if (!n) return;
        await saveGlassPreset(e, n.slice(0, 40)); toast('Kaydedildi. Bütün katmanlarda ön ayarların arasında görünür.'); presets.reload();
      }, { icon: 'star', cls: 'sm', id: 'gl-save' }),
      btn('Başka katmana uygula', () => pickTargets(ed, layerId, cur()), { icon: 'copy', cls: 'sm ghost', id: 'gl-apply-other' }),
      L && L.link ? btn('Bütün gruba uygula', () => applyToGroup(ed, layerId, cur()), { cls: 'sm ghost', id: 'gl-apply-group' }) : null,
      compact ? null : btn('Kaldır', () => { const L2 = findL(ed, layerId); ed.patch(layerId, { effects: (L2.effects || []).filter(x => x.id !== fxId) }); onRemove && onRemove(); }, { icon: 'trash', cls: 'sm ghost', id: 'gl-remove' })));
  wrap.rebuild = rebuild;
  return wrap;
}

// Hazır ön ayarlar + kullanıcının kendi ön ayarları (dokununca bu katmana uygulanır)
function presetRow(ed, layerId, fxId, after) {
  const el = h('div', { class: 'chips scroll gl-presets' });
  const type = (findL(ed, layerId)?.effects || []).find(e => e.id === fxId)?.type;
  const apply = p => { const L = findL(ed, layerId); if (!L) return; ed.patch(layerId, { effects: withPreset(L.effects, p) }, 'gl-preset'); after && after(); };
  const reload = async () => {
    const own = await listGlassPresets(type).catch(() => []);
    el.replaceChildren(
      ...(GLASS_PRESETS[type] || []).map(p => h('button', { type: 'button', class: 'chip', 'data-preset': p.id, onclick: () => apply(builtinPreset(type, p.id)) }, p.label)),
      ...own.map(p => h('span', { class: 'chip own', 'data-own': p.id },
        h('button', { type: 'button', class: 'chip-b', onclick: () => { apply(p); toast(`“${p.name}” uygulandı`); } }, icon('star', 'small'), p.name),
        h('button', { type: 'button', class: 'chip-x', 'aria-label': p.name + ' ön ayarını sil', onclick: async () => { if (await confirmBox('Ön ayar silinsin mi?', `“${p.name}” silinecek. Katmanlardaki efektler değişmez.`, { ok: 'Sil', danger: true })) { await deleteGlassPreset(p.id); reload(); } } }, '×'))));
  };
  reload();
  return { el, reload };
}

// Seçilen ayarı başka katmanlara uygula: her satır tek dokunuş
function pickTargets(ed, fromId, e) {
  if (!e) return;
  const p = presetFromFx(e);
  const rows = ed.doc.layers.slice().reverse().filter(L => L.id !== fromId && !L.hide).map(L => {
    const done = h('span', { class: 'tiny gl-done' });
    return h('button', { type: 'button', class: 'btn block gl-target', 'data-id': L.id, onclick: () => {
      const T = findL(ed, L.id); if (!T) return;
      ed.patch(L.id, { effects: withPreset(T.effects, p) }, 'gl-copy' + L.id);
      done.textContent = '✓ uygulandı';
    } }, h('span', { class: 'grow', style: { textAlign: 'left' } }, (L.name || 'Katman') + ' · ' + (TYPE_LABEL[L.type] || '')), done);
  });
  sheet({ title: GLASS_FX[e.type].short + ': başka katmana uygula', body: h('div', { class: 'col', id: 'gl-targets' },
    h('div', { class: 'hint' }, 'Dokunduğun her katmana bu ayarlarla eklenir (katmanda aynı efekt varsa ayarları değişir). Geri alınabilir.'),
    rows.length ? rows : h('div', { class: 'tiny' }, 'Başka katman yok.')) });
}
function applyToGroup(ed, fromId, e) {
  const L = findL(ed, fromId); if (!L || !L.link || !e) return;
  const p = presetFromFx(e);
  const ls = ed.doc.layers.filter(o => o.link === L.link && o.id !== fromId && !o.hide);
  for (const o of ls) Object.assign(o, { effects: withPreset(o.effects, p) });
  ed.commit ? ed.commit('gl-group') : ed.patch(fromId, {});
  ed.draw && ed.draw();
  toast(`${ls.length} parçaya uygulandı`);
}

// Efekt listesindeki (fxpanel) cam/ışık öğesine eklenen kısım: ön ayarlar + kaydet + başka katmana uygula
export function glassExtras(ed, L, e, refresh = null) {
  const box = h('div', { class: 'col gl-extras' });
  const p = presetRow(ed, L.id, e.id, refresh);
  box.append(p.el, h('div', { class: 'btnrow wrap' },
    btn('Ön ayarı kaydet', async () => {
      const cur = (findL(ed, L.id)?.effects || []).find(x => x.id === e.id); if (!cur) return;
      const n = await promptBox('Ön ayarın adı', 'Benim ' + GLASS_FX[e.type].short.toLocaleLowerCase('tr')); if (!n) return;
      await saveGlassPreset(cur, n.slice(0, 40)); toast('Kaydedildi'); p.reload();
    }, { icon: 'star', cls: 'sm ghost' }),
    btn('Başka katmana uygula', () => pickTargets(ed, L.id, (findL(ed, L.id)?.effects || []).find(x => x.id === e.id)), { icon: 'copy', cls: 'sm ghost' })));
  return box;
}
