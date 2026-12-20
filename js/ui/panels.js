// Editörün ayar ve katman panelleri. Dikeyde alttan açılan sayfa, yatayda sağ sütun.
import { phraseSector } from '../core/trades.js';
import { h, $, $$, icon, btn, iconBtn, toast, promptBox, confirmBox, sheet, slider, toggle, segmented, colorField, field, flash, pickFiles } from './dom.js';
import { BLEND_ORDER, BLEND_LABELS, BLEND_GROUPS } from '../core/blend.js';
import { SHAPES, SIZE_PRESETS, PRESET_GROUPS, presetGroup, findLayer, layerIndex, moveLayer, updateLayer, sanitizeSize, fitRect } from '../core/doc.js';
import { renderToCanvas, invalidateTextCache, textLayout } from '../core/render.js';
import { bgStats, legibility, fitSize } from '../core/legible.js';
import { createShapeLayer, addLayer } from '../core/doc.js';
import { debounce, clamp } from '../core/util.js';
import { splitSpec } from '../core/split.js';
import { BG_KINDS, BG_PATTERNS, BG_PRESETS, normBg, bgAverage } from '../core/bgfill.js';
import { openDevelop, adjustClip, pasteInto, compactAdjust, autoParts, autoFor } from './develop.js';
import { cache as assetCache } from './assets.js';
import { fxSection } from './fxpanel.js';
import { mergeSection } from './mergepanel.js';
import { materialSection } from './materials.js';
import { materialGroup } from '../core/materials.js';
import { textSetSection } from './textsets.js';
import { textSetGroup } from '../core/textsets.js';
import { FONT_PAIRS, pairPatches, pairFamilies } from '../core/fontpairs.js';
import { fontState, CATEGORIES, ensureFont, nearestWeight, getFavorites, toggleFavorite, getRecent, pushRecent, addCustomFont, turkishCheck } from './fonts.js';

const SW = ['#ffffff', '#000000', '#1d1d1f', '#c8102e', '#012169', '#beaf87', '#e8a33d', '#2e7d5b', '#4f8cff', '#ff5d8f'];
const WEIGHT_NAMES = { 100: 'İnce', 200: 'Çok hafif', 300: 'Hafif', 400: 'Normal', 500: 'Orta', 600: 'Yarı kalın', 700: 'Kalın', 800: 'Çok kalın', 900: 'Siyah' };
const TYPE_LABEL = { image: 'Fotoğraf', logo: 'Logo', text: 'Yazı', shape: 'Şekil', obj3d: '3D nesne' };
const landscapeMQ = window.matchMedia('(orientation: landscape) and (min-width: 700px)');

export function buildPanels(E, ed) {
  let tab = 'props';
  let openSheet = null;
  const props = h('div', { class: 'pane-props' });
  const layers = h('div', { class: 'pane-layers' });
  const quick = h('div', { class: 'quick' });
  const body = h('div', { class: 'dock-body' });
  const dock = h('section', { class: 'dock', 'aria-label': 'Paneller' }, quick, body);

  function isLand() { return landscapeMQ.matches; }
  function place() {
    if (isLand()) {
      if (openSheet) { const s = openSheet; openSheet = null; s.close(); }
      body.replaceChildren(props, layers); props.classList.remove('hidden'); layers.classList.remove('hidden');
      quick.classList.add('hidden');
    } else {
      body.replaceChildren();
      quick.classList.remove('hidden');
    }
  }
  landscapeMQ.addEventListener?.('change', () => { place(); refresh(); });

  function showTab(t, open = false) {
    tab = t;
    if (isLand()) { const el = t === 'layers' ? layers : props; flash(el); return; }
    if (!open) return;
    if (openSheet) { openSheet.close(); openSheet = null; }
    const tabs = segmented([{ value: 'props', label: 'Ayarlar', icon: 'gear' }, { value: 'layers', label: 'Katmanlar', icon: 'layers' }], t, v => { tab = v; holder.replaceChildren(v === 'layers' ? layers : props); });
    tabs.classList.add('full');
    const holder = h('div', {}, t === 'layers' ? layers : props);
    const s = sheet({ title: '', body: h('div', {}, h('div', { class: 'ed-tabs' }, tabs), holder), cls: 'ed-sheet', onClose: () => { if (openSheet === s) openSheet = null; } });
    openSheet = s;
  }

  // ---------- Hızlı çubuk (dikey düzende tuvalin altında, sabit yükseklik) ----------
  function renderQuick() {
    const L = ed.selected();
    const q = (ic, label, fn, id) => h('button', { class: 'qbtn', type: 'button', id, onclick: fn }, icon(ic), h('span', {}, label));
    const items = [];
    const M = ed.multi;
    if (M) {
      items.push(h('div', { class: 'qcount', id: 'q-mcount' }, `${M.length} seçili`));
      items.push(q('al-hc', 'Hizala', () => openMultiSheet(), 'q-malign'));
      const anyLinked = M.some(id => findLayer(ed.doc, id)?.link);
      items.push(q('group', 'Grupla', () => ed.groupSel(), 'q-group'));
      if (anyLinked) items.push(q('unlink', 'Grubu çöz', () => ed.ungroupSel(), 'q-ungroup'));
      items.push(q('part', 'Parçalarıma kaydet', () => ed.savePartSel(), 'q-savepart'));
      items.push(q('copy', 'Kopyala', () => ed.duplicate(), 'q-mcopy'));
      items.push(q('trash', 'Sil', () => ed.del(), 'q-mdel'));
      items.push(q('multi', 'Hepsini seç', () => ed.selectAll(), 'q-mall'));
      items.push(q('check', 'Bitti', () => ed.endMulti(), 'q-mdone'));
      quick.replaceChildren(...items); return;
    }
    if (!L) {
      const empty = ed.doc.layers.filter(x => x.type === 'image' && x.slot && !x.assetId && x.visible).length;
      if (empty) items.push(q('image', `Fotoğrafları koy (${empty})`, () => ed.fillEmptySlots(), 'q-fill'));
      items.unshift(q('plus', 'Ekle', () => ed.openAdd(), 'q-add'));
      if (!empty) items.push(h('div', { class: 'qhint' }, 'Bir öğeye dokun ya da Ekle ile istediğini koy'));
      if (ed.doc.templateId || ed.doc.clientId) items.push(q('palette', 'Marka', () => ed.openBrand(), 'q-brand'));
      items.push(q('multi', 'Seç', () => ed.startMulti([]), 'q-multi0'));
      items.push(q('layers', 'Katmanlar', () => showTab('layers', true)));
      items.push(q('frame', 'Tuval', () => showTab('props', true)));
    } else {
      items.push(q('gear', 'Ayarlar', () => showTab('props', true), 'q-props'));
      if (L.type === 'text') { items.push(q('pen', 'Düzenle', () => editText(L))); items.push(q('text', 'Font', () => openFontSheet(L))); if (ed.doc.workspace === 'logo') items.push(q('shape', 'Şekle çevir', () => import('./vectortools.js').then(m => m.textToShape(ed, L)), 'q-outline')); }
      if (L.type === 'obj3d') items.push(q('sparkle', '3D ayarları', () => import('./obj3d.js').then(m => m.open3D(ed, L.id)), 'q-3d'));
      else if ((L.type === 'text' && String(L.text || '').trim()) || (L.type === 'logo' && L.assetId)) items.push(q('sparkle', '3D yap', () => import('./obj3d.js').then(m => m.add3D(ed, L.type === 'text' ? 'text' : 'logo')), 'q-make3d')); // step66
      if (L.type === 'shape' && L.kind === 'path' && L.pen) items.push(q('pen', 'Kalemle düzenle', () => import('./vectortools.js').then(m => m.openPen(ed, L.id)), 'q-pen'));
      if (L.fpGroup) items.push(q('grid', 'Planı düzenle', () => import('./floorplan.js').then(m => m.openFloorPlan(ed, L.id)), 'q-fp-edit'));
      if (L.parcel) items.push(q('shape', 'Parseli düzenle', () => import('./parcel.js').then(m => m.openParcel(ed, L.id)), 'q-parcel-edit'));
      if (L.type === 'image' && L.assetId) items.push(q('sun', 'Düzenle', () => openDevelop(ed, L.id), 'q-develop'));
      if (L.type === 'image' && L.assetId) if (L.drawing) items.push(q('pen', 'Çizimi düzenle', () => import('./draw.js').then(m => m.openDraw(ed, L.id)), 'q-draw'));
      if (L.type === 'image' && L.assetId && !L.drawing) items.push(q('brush', 'İleri', () => import('./advanced.js').then(m => m.openAdvanced(ed, L.id)), 'q-advanced'), q('moon', 'Gece', () => import('./night.js').then(m => m.openNight(ed, L.id)), 'q-night'), q('cloud', 'Hava', () => import('./weather.js').then(m => m.openWeather(ed, L.id)), 'q-weather'), q('behind', 'Arkaya yazı', () => import('./behind.js').then(m => m.openBehind(ed, L.id)), 'q-behind'), q('palette', 'Sanat', () => import('./advanced.js').then(m => m.openAdvanced(ed, L.id, 'art-sketch')), 'q-art'), q('shape', 'Parsel', () => import('./parcel.js').then(m => m.openParcel(ed, null)), 'q-parcel'), q('blur', 'Plaka', () => import('./plate.js').then(m => m.openPlate(ed)), 'q-plate'));
      if (L.type === 'image' && L.assetId && !L.drawing) items.push(q('wand', 'Nesne sil', () => import('./fill.js').then(m => m.openSmartFill(ed, L.id)), 'q-smartfill'), q('frame', 'Genişlet', () => import('./fill.js').then(m => m.openExpand(ed, L.id)), 'q-expand'));
      if (L.type === 'image' || L.type === 'logo') items.push(q('image', L.assetId ? 'Değiştir' : L.type === 'logo' ? 'Logo koy' : 'Fotoğraf koy', () => ed.replaceImage(), 'q-replace'));
      if (L.type === 'logo' && L.assetId) items.push(q('wand', 'Zemini sil', () => import('./logo.js').then(m => m.removeLayerBg(ed)), 'q-logobg'));
      if (L.type === 'image' && L.assetId && !L.drawing && ed.doc.layers.some(S => S.type === 'shape' && !S.hide && S.kind !== 'line')) items.push(q('star', L.merge?.mode ? 'Şekil: açık' : 'Şekille birleştir', () => { showTab('props', true); setTimeout(() => document.getElementById('set-merge-h')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 260); }, 'q-merge'));
      if (L.type === 'image' && L.assetId && !L.drawing) items.push(q('eyedrop', 'Beyaz damlalık', () => import('./layerphoto.js').then(m => m.colorKeyLayer(ed)), 'q-colorkey'));
      if (L.type === 'image' && !L.drawing && (/^kisi\d*$/.test(L.slot || '') || ed.doc.clientId)) items.push(q('user', /^kisi\d*$/.test(L.slot || '') ? 'Kişiyi değiştir' : 'Kişiden seç', () => import('./layerphoto.js').then(m => m.pickPersonForLayer(ed, window.layerline)), 'q-person'));
      if (L.warp || !(L.type === 'image' && ed.doc.layers[0]?.id === L.id)) items.push(q('frame', L.warp ? 'Perspektifi düzenle' : 'Perspektif', () => import('./warp.js').then(m => m.openWarp(ed)), 'q-warp')); // perspektif aracı
      items.push(q('blend', 'Karışım', () => { showTab('props', true); setTimeout(() => focusLayerSetting('blend'), 260); }));
      items.push(q('fx', 'Efekt', () => { showTab('props', true); setTimeout(() => focusLayerSetting('effects'), 260); }, 'q-fx'));
      if (materialGroup(ed.doc, L)) items.push(q('star', 'Materyal', () => { showTab('props', true); setTimeout(() => focusLayerSetting('material'), 260); }, 'q-mat'));
      if (L.link && (L.tset || L.ts) && textSetGroup(ed.doc, L)) items.push(q('text', 'Hazır yazı', () => { showTab('props', true); setTimeout(() => focusLayerSetting('textset'), 260); }, 'q-tset'));
      if (L.link) items.push(q('unlink', 'Ayır', () => ed.unlinkSel(), 'q-unlink'));
      if (L.type === 'text' && (L.tf || L.tk || L.row || L.iconBind)) items.push(q('unlink', 'Şablondan ayır', () => { ed.patch(L.id, { tf: null, tk: null, row: null, stack: null, iconBind: null, hideEmpty: false }); toast('Bu yazı artık kendiliğinden küçülüp büyümez'); refresh(); }, 'q-detach'));
      items.push(q('multi', 'Çoklu seç', () => ed.startMulti(), 'q-multi'));
      items.push(q('copy', 'Kopyala', () => ed.duplicate()));
      items.push(q(L.locked ? 'unlock' : 'lock', L.locked ? 'Kilidi aç' : 'Kilitle', () => ed.patch(L.id, { locked: !L.locked }) || refresh()));
      items.push(q('trash', 'Sil', () => ed.del()));
      items.push(q('layers', 'Katmanlar', () => showTab('layers', true)));
    }
    quick.replaceChildren(...items);
  }

  // ---------- Çoklu seçim ----------
  function multiProps(pane) {
    const M = ed.multi || [];
    pane.append(h('div', { class: 'hint' }, M.length < 2 ? 'Tuvalde öğelere dokunarak seçime ekle. Boş yerde parmağını sürüklersen çerçevenin içindekiler seçilir.' : 'Hizalama seçilenlerin kendi kutusuna göre yapılır. Tek öğe seçiliyse tuvale hizalanır.'));
    const al = (ic, w, t, id) => { const b = iconBtn(ic, t, () => ed.alignSel(w)); b.id = id; return b; };
    pane.append(h('h4', {}, 'Hizala'));
    pane.append(h('div', { class: 'btnrow' }, al('al-left', 'left', 'Sola', 'm-al-left'), al('al-hc', 'hcenter', 'Yatay ortala', 'm-al-hc'), al('al-right', 'right', 'Sağa', 'm-al-right'), al('al-top', 'top', 'Üste', 'm-al-top'), al('al-vc', 'vcenter', 'Dikey ortala', 'm-al-vc'), al('al-bottom', 'bottom', 'Alta', 'm-al-bottom')));
    pane.append(h('h4', {}, 'Eşit aralık ve boyut'));
    pane.append(h('div', { class: 'btnrow wrap' },
      btn('Yatay eşit aralık', () => ed.distributeSel('x'), { icon: 'dist-h', cls: 'sm', id: 'm-dist-x' }),
      btn('Dikey eşit aralık', () => ed.distributeSel('y'), { icon: 'dist-v', cls: 'sm', id: 'm-dist-y' }),
      btn('Aynı genişlik', () => ed.matchSel('w'), { icon: 'match', cls: 'sm', id: 'm-match-w' }),
      btn('Aynı yükseklik', () => ed.matchSel('h'), { icon: 'match', cls: 'sm', id: 'm-match-h' })));
    pane.append(h('h4', {}, 'Grup'));
    pane.append(h('div', { class: 'btnrow wrap' },
      btn('Grupla', () => ed.groupSel(), { icon: 'group', cls: 'sm', id: 'm-group' }),
      btn('Grubu çöz', () => ed.ungroupSel(), { icon: 'unlink', cls: 'sm', id: 'm-ungroup' }),
      btn('Parçalarıma kaydet', () => ed.savePartSel(), { icon: 'part', cls: 'sm', id: 'm-savepart' })));
    pane.append(h('div', { class: 'btnrow wrap' },
      btn('Kopyala', () => ed.duplicate(), { icon: 'copy', cls: 'sm' }),
      btn('Sil', () => ed.del(), { icon: 'trash', cls: 'sm' }),
      btn('Hepsini seç', () => ed.selectAll(), { icon: 'multi', cls: 'sm' }),
      btn('Bitti', () => ed.endMulti(), { icon: 'check', cls: 'sm primary', id: 'm-done' })));
  }
  function openMultiSheet() {
    if (openSheet) { openSheet.close(); openSheet = null; }
    const pane = h('div', { class: 'pane' }); multiProps(pane);
    const s = sheet({ title: 'Seçilenleri düzenle', body: pane, cls: 'ed-sheet', onClose: () => { if (openSheet === s) openSheet = null; } });
    s.multi = true; openSheet = s;
  }

  // ---------- Ayarlar paneli ----------
  function renderProps() {
    const sc = props.scrollTop;
    const L = ed.selected();
    const pane = h('div', { class: 'pane' });
    if (ed.multi) { props.replaceChildren(h('div', { class: 'pane-title' }, icon('multi'), `${ed.multi.length} öğe seçili`), pane); multiProps(pane); props.scrollTop = sc; return; }
    props.replaceChildren(h('div', { class: 'pane-title' }, icon('gear'), L ? (TYPE_LABEL[L.type] || 'Katman') + ' ayarları' : 'Tuval'), pane);
    if (!L) canvasProps(pane); else layerProps(pane, L);
    props.scrollTop = sc;
  }

  function canvasProps(pane) {
    const d = ed.doc;
    pane.append(h('div', { class: 'hint' }, 'Bir öğeye dokunduğunda onun ayarları burada açılır.'));
    pane.append(h('h4', {}, 'Tuval boyutu'));
    const cur = SIZE_PRESETS.find(p => p.id === d.preset && p.w === d.w && p.h === d.h) || SIZE_PRESETS.find(p => p.w === d.w && p.h === d.h);
    const W = h('input', { class: 'inp', type: 'number', value: d.w, min: 16, max: 10800, inputmode: 'numeric' });
    const H = h('input', { class: 'inp', type: 'number', value: d.h, min: 16, max: 10800, inputmode: 'numeric' });
    let scale = true;
    const sel = h('select', { class: 'inp', id: 'set-canvas-size', onchange: () => { const p = SIZE_PRESETS.find(x => x.id === sel.value); if (p) { W.value = p.w; H.value = p.h; } } },
      h('option', { value: '' }, 'Özel boyut'), PRESET_GROUPS.map(g => h('optgroup', { label: g.label }, SIZE_PRESETS.filter(p => presetGroup(p) === g.id).map(p => h('option', { value: p.id, selected: cur && cur.id === p.id }, `${p.label} — ${p.w}×${p.h}`)))));
    pane.append(sel, h('div', { class: 'grid2' }, field('Genişlik (px)', W), field('Yükseklik (px)', H)),
      toggle('İçeriği yeni boyuta göre ölçekle', scale, v => { scale = v; }),
      btn('Boyutu uygula', () => { const s = sanitizeSize(W.value, H.value); if (s.w === d.w && s.h === d.h) return; const ps = SIZE_PRESETS.find(x => x.id === sel.value), p = ps && ps.w === s.w && ps.h === s.h ? ps : SIZE_PRESETS.find(x => x.w === s.w && x.h === s.h); d.preset = p ? p.id : null; ed.resizeDoc(s.w, s.h, scale); toast(`Tuval ${s.w}×${s.h} oldu`); }, { cls: 'block' }));
    const sp = splitSpec(d);
    if (sp.cols * sp.rows > 1 && sp.rows === 1 && !sp.fit) {
      pane.append(h('h4', { id: 'set-parts' }, sp.mode === 'grid' ? 'Izgara parçaları' : 'Carousel parçaları'));
      const tw = d.w / sp.cols;
      pane.append(h('div', { class: 'hint' }, `${sp.cols} parça, her biri ${Math.round(tw)}×${d.h}. Parça eklersen tuval sağa doğru uzar; içerik yerinde kalır.`));
      const setCols = n => { n = clamp(n, 2, 10); if (n === sp.cols) return; const s = sanitizeSize(Math.round(tw * n), d.h); if (s.w !== Math.round(tw * n)) return toast('Bu kadar parça cihaz sınırını aşıyor'); d.split = { ...(d.split || { mode: 'swipe', ratio: Math.abs(tw / d.h - 0.8) < 0.02 ? '45' : Math.abs(tw / d.h - 1) < 0.02 ? '11' : '34' }), cols: n, rows: 1 }; ed.resizeDoc(s.w, s.h, false, 'left'); toast(`${n} parça`); refresh(); };
      pane.append(h('div', { class: 'btnrow' }, btn('Parça çıkar', () => setCols(sp.cols - 1), { icon: 'minus', cls: 'sm', id: 'set-parts-minus' }), h('b', { class: 'grow', style: { textAlign: 'center' } }, `${sp.cols} parça`), btn('Parça ekle', () => setCols(sp.cols + 1), { icon: 'plus', cls: 'sm', id: 'set-parts-plus' })));
    }
    if (sp.cols * sp.rows > 1) pane.append(btn(sp.mode === 'grid' ? 'Profil yapbozu: görünüm ve paylaşım sırası' : 'Kaydırmalı gönderi stüdyosu', () => import('./commands.js').then(m => m.runCommand(sp.mode === 'grid' ? 'profile-puzzle' : 'carousel-studio')), { icon: sp.mode === 'grid' ? 'grid' : 'carousel', cls: 'block', id: 'set-studio' })); // kaydırmalı stüdyo / yapboz
    pane.append(h('h4', { id: 'set-bg' }, 'Arka plan'));
    const bgBox = h('div', { class: 'bgbox', id: 'bg-box' });
    const drawBg = () => {
      const b = normBg(d.bg), kind = d.bg.kind || 'solid';
      const set = (p, draw = true) => { Object.assign(d.bg, p); if (p.kind || p.color || p.color2) d.bg.transparent = false; if (draw) ed.draw(); };
      const commit = () => ed.commit('bg');
      bgBox.replaceChildren(h('div', { id: 'bg-kind' }, segmented(BG_KINDS, kind, v => { set({ kind: v, color2: d.bg.color2 || (v === 'pattern' ? '#000000' : '#1b1f27') }); commit(); drawBg(); }, { cls: 'full' })));
      bgBox.append(colorField(kind === 'solid' ? 'Renk' : kind === 'pattern' ? 'Zemin rengi' : 'Başlangıç rengi', d.bg.color, v => set({ color: v }), commit, { swatches: SW }));
      if (kind !== 'solid') bgBox.append(colorField(kind === 'pattern' ? 'Desen rengi' : 'Bitiş rengi', b.color2, v => set({ color2: v }), commit, { swatches: SW }));
      if (kind === 'linear') bgBox.append(slider({ label: 'Açı', value: b.angle, min: 0, max: 359, unit: '°', onInput: v => set({ angle: v }), onChange: commit }));
      if (kind === 'radial') bgBox.append(h('div', { class: 'grid2' }, slider({ label: 'Merkez yatay', value: Math.round(b.cx * 100), min: 0, max: 100, unit: '%', onInput: v => set({ cx: v / 100 }), onChange: commit }), slider({ label: 'Merkez dikey', value: Math.round(b.cy * 100), min: 0, max: 100, unit: '%', onInput: v => set({ cy: v / 100 }), onChange: commit })));
      if (kind === 'pattern') {
        bgBox.append(h('div', { class: 'chips bg-patterns', id: 'bg-patterns' }, BG_PATTERNS.map(pt => btn(pt.label, () => { set({ pattern: pt.id }); commit(); drawBg(); }, { cls: 'sm chip' + (b.pattern === pt.id ? ' on' : ''), id: 'bg-pat-' + pt.id }))),
          slider({ label: 'Desen boyu', value: Math.round(b.scale * 100), min: 30, max: 400, unit: '%', onInput: v => set({ scale: v / 100 }), onChange: commit }),
          slider({ label: 'Desen gücü', value: Math.round(b.strength * 100), min: 5, max: 100, unit: '%', onInput: v => set({ strength: v / 100 }), onChange: commit }));
      }
      if (kind === 'linear' || kind === 'radial') bgBox.append(h('div', { class: 'lbl' }, 'Hazır geçişler'), h('div', { class: 'bg-presets', id: 'bg-presets' }, BG_PRESETS.filter(x => x.kind === kind || kind === 'linear').map((pr, i) => h('button', { type: 'button', class: 'bg-preset', id: 'bg-preset-' + i, 'aria-label': 'Hazır geçiş ' + (i + 1), style: { background: pr.kind === 'radial' ? `radial-gradient(circle, ${pr.color}, ${pr.color2})` : `linear-gradient(${(pr.angle + 90) % 360}deg, ${pr.color}, ${pr.color2})` }, onclick: () => { set({ ...pr }); commit(); drawBg(); } }))));
    };
    drawBg();
    pane.append(bgBox);
    pane.append(toggle('Saydam arka plan (PNG için)', d.bg.transparent, v => { d.bg.transparent = v; ed.commit(); }));
  }

  function layerProps(pane, L) {
    const P = (p, key) => ed.patch(L.id, p, key);
    const live = p => ed.livePatch(L.id, p);
    // Başlık
    const nameB = h('button', { class: 'btn ghost', style: { justifyContent: 'flex-start', padding: '0 4px', flex: '1', minWidth: 0 }, onclick: async () => { const n = await promptBox('Katman adı', L.name); if (n) P({ name: n.slice(0, 60) }); } }, h('b', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, L.name), icon('pen', 'small'));
    pane.append(h('div', { class: 'row' }, nameB, h('span', { class: 'badge' }, TYPE_LABEL[L.type])));
    if (L.locked) pane.append(h('div', { class: 'banner warn', style: { margin: 0 } }, icon('lock'), h('span', { class: 'grow' }, 'Bu katman kilitli, tuvalde kaymaz.'), btn('Kilidi aç', () => P({ locked: false }), { cls: 'sm' })));

    // Materyal: renk, stil, biçim
    if (materialGroup(ed.doc, L)) { const ms = materialSection(ed, L, refresh); if (ms) pane.append(ms); }
    if (L.link && (L.tset || L.ts) && textSetGroup(ed.doc, L)) { const ts = textSetSection(ed, L, refresh); if (ts) pane.append(ts); }
    // Türe özel
    if (L.type === 'text') textProps(pane, L, P, live);
    if (L.type === 'shape') shapeProps(pane, L, P, live);
    if (L.type === 'image' || L.type === 'logo') imageProps(pane, L, P);

    // Ortak
    pane.append(h('h4', { id: 'set-opacity' }, 'Saydamlık'));
    pane.append(slider({ label: 'Opaklık', value: Math.round(L.opacity * 100), min: 0, max: 100, unit: '%', onInput: v => live({ opacity: v / 100 }), onChange: v => P({ opacity: v / 100 }, 'op' + L.id) }));
    if (!L.hide) { pane.append(blendControl(L, P, live)); pane.append(fxSection(ed, L, refresh)); }
    pane.append(h('h4', { id: 'set-align' }, 'Hizala'));
    if (isLand()) pane.append(btn('Çoklu seç (birden çok öğeyi birlikte hizala, grupla)', () => ed.startMulti(), { icon: 'multi', cls: 'sm block', id: 'set-multi' }));
    const al = (ic, w, t) => iconBtn(ic, t, () => ed.align(w));
    pane.append(h('div', { class: 'btnrow' }, al('al-left', 'left', 'Sola'), al('al-hc', 'hcenter', 'Yatay ortala'), al('al-right', 'right', 'Sağa'), al('al-top', 'top', 'Üste'), al('al-vc', 'vcenter', 'Dikey ortala'), al('al-bottom', 'bottom', 'Alta')));
    pane.append(h('div', { class: 'btnrow', id: 'set-flip' },
      btn('Yatay aynala', () => P({ flipX: !L.flipX }), { icon: 'fliph', cls: 'sm' + (L.flipX ? ' on' : '') }),
      btn('Dikey aynala', () => P({ flipY: !L.flipY }), { icon: 'flipv', cls: 'sm' + (L.flipY ? ' on' : '') })));
    pane.append(h('h4', { id: 'set-size' }, 'Konum ve boyut'));
    const num = (lbl, val, fn, step = 1) => { const i = h('input', { class: 'inp', type: 'number', value: Math.round(val * 10) / 10, step, inputmode: 'decimal', onchange: () => fn(+i.value) }); return h('label', { class: 'numfield' }, h('span', { class: 'lbl' }, lbl), i); };
    pane.append(h('div', { class: 'grid2' },
      num('X', L.x, v => P({ x: v })), num('Y', L.y, v => P({ y: v })),
      num('G', L.w, v => P(L.type === 'text' ? { w: Math.max(10, v) } : { w: Math.max(1, v) })), L.type === 'text' ? num('Pt', L.size, v => P({ size: clamp(v, 4, 2000) })) : num('Y', L.h, v => P({ h: Math.max(1, v) })),
      num('∠', L.rot, v => P({ rot: v })), h('div')));
    pane.append(h('h4', {}, 'Sıra ve diğer'));
    pane.append(h('div', { class: 'btnrow', id: 'set-lock' },
      btn('Öne', () => ed.arrange('front'), { icon: 'front', cls: 'sm' }), btn('Arkaya', () => ed.arrange('back'), { icon: 'down', cls: 'sm' }),
      btn(L.locked ? 'Kilidi aç' : 'Kilitle', () => P({ locked: !L.locked }), { icon: L.locked ? 'unlock' : 'lock', cls: 'sm' }),
      btn(L.visible ? 'Gizle' : 'Göster', () => P({ visible: !L.visible }), { icon: L.visible ? 'eyeoff' : 'eye', cls: 'sm' })));
    pane.append(h('div', { class: 'btnrow' }, btn('Kopyala', () => ed.duplicate(), { icon: 'copy' }), btn('Sil', () => ed.del(), { icon: 'trash', cls: 'danger' })));
  }

  function blendControl(L, P, live) {
    const wrap = h('div', { class: 'col', id: 'set-blend' });
    const idx = () => Math.max(0, BLEND_ORDER.indexOf(L.blend || 'normal'));
    const nameEl = h('b', {});
    const groupOf = m => BLEND_GROUPS.find(g => g.modes.includes(m));
    const setName = m => { const g = groupOf(m); nameEl.replaceChildren(BLEND_LABELS[m].tr, h('small', { class: 'tiny', style: { display: 'block', fontWeight: 400 } }, `${BLEND_LABELS[m].en} · ${g ? g.label : ''}`)); };
    setName(L.blend || 'normal');
    const range = h('input', { type: 'range', min: 0, max: BLEND_ORDER.length - 1, step: 1, value: idx(), 'aria-label': 'Karışım modu kaydırıcısı' });
    range.addEventListener('input', () => { const m = BLEND_ORDER[+range.value]; setName(m); live({ blend: m }); markChips(m); });
    range.addEventListener('change', () => P({ blend: BLEND_ORDER[+range.value] }, 'blend' + L.id));
    const go = d => { const m = BLEND_ORDER[(idx() + d + BLEND_ORDER.length) % BLEND_ORDER.length]; range.value = BLEND_ORDER.indexOf(m); setName(m); markChips(m); P({ blend: m }, 'blend' + L.id); };
    const chips = h('div', { class: 'blendstrip', style: { flexWrap: 'wrap' } });
    for (const g of BLEND_GROUPS) {
      chips.append(h('span', { class: 'gl' }, g.label));
      for (const m of g.modes) chips.append(h('button', { type: 'button', dataset: { m }, class: m === (L.blend || 'normal') ? 'on' : '', onclick: () => { range.value = BLEND_ORDER.indexOf(m); setName(m); markChips(m); P({ blend: m }, 'blend' + L.id); } }, BLEND_LABELS[m].tr));
    }
    function markChips(m) { $$('button', chips).forEach(b => b.classList.toggle('on', b.dataset.m === m)); }
    let open = false;
    const more = btn('Tüm modları göster', () => { open = !open; chips.classList.toggle('hidden', !open); more.querySelector('span').textContent = open ? 'Listeyi gizle' : 'Tüm modları göster'; }, { cls: 'sm ghost' });
    chips.classList.add('hidden');
    wrap.append(h('h4', {}, 'Karışım modu'), h('div', { class: 'blendnav' }, iconBtn('back', 'Önceki mod', () => go(-1)), nameEl, iconBtn('right', 'Sonraki mod', () => go(1))), range,
      h('div', { class: 'tiny' }, 'Kaydırıcıyı sürükle, sonucu tuvalde canlı gör.'), more, chips);
    return wrap;
  }

  function textProps(pane, L, P, live) {
    pane.append(btn('Yazıyı düzenle', () => editText(L), { icon: 'pen', cls: 'block primary' }));
    pane.append(btn('Renkli kelime, yola yazı, şerit…', () => import('./textpro.js').then(m => m.openTextPro(ed, L)), { icon: 'sparkle', cls: 'block', id: 'set-textpro' })); // yazı/çizim motoru
    pane.append(h('h4', { id: 'set-font' }, 'Yazı tipi'));
    const fb = h('button', { class: 'frow on', type: 'button', onclick: () => openFontSheet(L) }, h('span', { class: 'fp', style: { fontFamily: `"${L.font}"`, fontWeight: L.weight } }, L.font, h('small', {}, 'Değiştirmek için dokun')), icon('right'));
    pane.append(fb);
    const f = fontState.byFamily.get(L.font);
    const ws = f && f.weights.length ? f.weights : [400, 700];
    if (ws.length > 1) pane.append(segmented(ws.map(w => ({ value: w, label: WEIGHT_NAMES[w] || String(w) })), nearestWeight(L.font, L.weight), v => { ensureFont(L.font, v).then(() => { invalidateTextCache(); P({ weight: v }); }); }, { cls: 'full' }));
    pane.append(slider({ label: 'Boyut', value: Math.round(L.size), min: 6, max: 600, unit: 'px', onInput: v => live({ size: v }), onChange: v => P({ size: v }, 'size' + L.id) }));
    pane.append(h('div', { class: 'grid2' },
      slider({ label: 'Satır aralığı', value: L.lineHeight, min: 0.6, max: 3, step: 0.05, onInput: v => live({ lineHeight: v }), onChange: v => P({ lineHeight: v }, 'lh' + L.id) }),
      slider({ label: 'Harf aralığı', value: L.tracking, min: -100, max: 800, step: 5, onInput: v => live({ tracking: v }), onChange: v => P({ tracking: v }, 'tr' + L.id) }),
      slider({ label: 'Kavis (yay)', value: L.curve || 0, min: -100, max: 100, step: 1, onInput: v => live({ curve: v }), onChange: v => P({ curve: v }, 'cv' + L.id) })));
    pane.append(h('div', { class: 'row wrap' },
      segmented([{ value: 'left', icon: 'tx-left', label: 'Sola', iconOnly: true }, { value: 'center', icon: 'tx-center', label: 'Ortala', iconOnly: true }, { value: 'right', icon: 'tx-right', label: 'Sağa', iconOnly: true }], L.align, v => P({ align: v })),
      btn('AA', () => P({ upper: !L.upper }), { cls: 'sm' + (L.upper ? ' on' : ''), title: 'Hepsi büyük harf' }),
      btn('İtalik', () => P({ italic: !L.italic }), { cls: 'sm' + (L.italic ? ' on' : '') })));
    pane.append(toggle('Kutu yazıya göre genişlesin', L.autoW !== false, v => P({ autoW: v })),
      h('div', { class: 'tiny' }, L.autoW !== false ? 'Uzun yazıyı satırlara bölmek için kutunun yan tutamacını çek.' : 'Yazı kutu genişliğinde satırlara bölünüyor.'));
    fillControls(pane, L, P, live, 'Yazı rengi');
    pane.append(legibleBox(L, P));
    pane.append(h('h4', { id: 'set-stroke' }, 'Kontur (dış çizgi)'));
    pane.append(toggle('Kontur', L.stroke.on, v => P({ stroke: { on: v } })));
    if (L.stroke.on) pane.append(colorField('Kontur rengi', L.stroke.color, v => live({ stroke: { color: v } }), v => P({ stroke: { color: v } }, 'sc' + L.id), { swatches: SW }),
      slider({ label: 'Kalınlık', value: L.stroke.width, min: 0.5, max: 60, step: 0.5, unit: 'px', onInput: v => live({ stroke: { width: v } }), onChange: v => P({ stroke: { width: v } }, 'sw' + L.id) }));
    pane.append(h('h4', { id: 'set-shadow' }, 'Gölge'));
    pane.append(toggle('Gölge', L.shadow.on, v => P({ shadow: { on: v } })));
    if (L.shadow.on) pane.append(colorField('Gölge rengi', L.shadow.color, v => live({ shadow: { color: v } }), v => P({ shadow: { color: v } }, 'shc' + L.id)),
      h('div', { class: 'grid2' },
        slider({ label: 'Yumuşaklık', value: L.shadow.blur, min: 0, max: 120, onInput: v => live({ shadow: { blur: v } }), onChange: v => P({ shadow: { blur: v } }, 'shb' + L.id) }),
        slider({ label: 'Koyuluk', value: Math.round(L.shadow.opacity * 100), min: 0, max: 100, unit: '%', onInput: v => live({ shadow: { opacity: v / 100 } }), onChange: v => P({ shadow: { opacity: v / 100 } }, 'sho' + L.id) }),
        slider({ label: 'Yatay kayma', value: L.shadow.dx, min: -100, max: 100, onInput: v => live({ shadow: { dx: v } }), onChange: v => P({ shadow: { dx: v } }, 'shx' + L.id) }),
        slider({ label: 'Dikey kayma', value: L.shadow.dy, min: -100, max: 100, onInput: v => live({ shadow: { dy: v } }), onChange: v => P({ shadow: { dy: v } }, 'shy' + L.id) })));
  }

  function fillControls(pane, L, P, live, title) {
    pane.append(h('h4', { id: 'set-fill' }, title));
    if (L.type === 'shape' && L.kind !== 'line') pane.append(toggle('Dolgu', L.fill.on, v => P({ fill: { on: v } })));
    if (L.type === 'shape' && (!L.fill.on || L.kind === 'line')) return;
    pane.append(segmented([{ value: 'solid', label: 'Düz renk' }, { value: 'linear', label: 'Renk geçişi' }], L.fill.type, v => P({ fill: { type: v } }), { cls: 'full' }));
    pane.append(colorField(L.fill.type === 'linear' ? 'Başlangıç rengi' : 'Renk', L.fill.color, v => live({ fill: { color: v } }), v => P({ fill: { color: v } }, 'fc' + L.id), { swatches: SW }));
    if (L.fill.type === 'linear') pane.append(colorField('Bitiş rengi', L.fill.color2, v => live({ fill: { color2: v } }), v => P({ fill: { color2: v } }, 'fc2' + L.id), { swatches: SW }),
      slider({ label: 'Geçiş açısı', value: L.fill.angle, min: 0, max: 360, unit: '°', onInput: v => live({ fill: { angle: v } }), onChange: v => P({ fill: { angle: v } }, 'fa' + L.id) }));
  }

  // Sığdır ve okunurluk: zemini ölç, gerekirse tek dokunuşla düzelt
  function legibleBox(L, P) {
    const box = h('div', { class: 'col', id: 'set-legible' }, h('h4', {}, 'Sığdır ve okunurluk'));
    const d = ed.doc;
    const lay = textLayout(L);
    const lw = Math.max(1, ...lay.lines.map(l => l.width));
    const target = L.autoW !== false ? d.w * 0.84 : L.w * 0.98;
    box.append(h('div', { class: 'btnrow' },
      btn(L.autoW !== false ? 'Tuval genişliğine sığdır' : 'Kutuya sığdır', () => { invalidateTextCache(); P({ size: fitSize(L.size, lw, target) }); }, { icon: 'zoomfit', cls: 'sm', id: 'set-fit-text' })));
    let res = null;
    try {
      const k = Math.min(1, 600 / Math.max(d.w, d.h));
      const docNoText = { ...d, layers: d.layers.filter(x => x.id !== L.id) };
      const c = renderToCanvas(docNoText, assetCache, Math.max(1, Math.round(d.w * k)), Math.max(1, Math.round(d.h * k)));
      const bw = Math.max(lw, 1), bh = Math.max(lay.height || L.size, 1);
      const x0 = clamp(Math.round((L.x - bw / 2) * k), 0, c.width - 1), y0 = clamp(Math.round((L.y - bh / 2) * k), 0, c.height - 1);
      const w = clamp(Math.round(bw * k), 1, c.width - x0), hh = clamp(Math.round(bh * k), 1, c.height - y0);
      const col = L.fill && L.fill.type === 'solid' ? L.fill.color : (L.fill && L.fill.color) || '#ffffff';
      res = legibility(col, bgStats(c.getContext('2d').getImageData(x0, y0, w, hh)));
    } catch { res = null; }
    if (!res) return box;
    const msg = { iyi: `Okunurluk iyi (kontrast ${res.ratio}:1).`, idare: `Okunurluk idare eder (kontrast ${res.ratio}:1). Telefonda küçük görünürse zorlanabilir.`, zayif: `Zor okunuyor (kontrast ${res.ratio}:1)${res.busy ? ', zemin karışık' : ''}.` }[res.level];
    box.append(h('div', { class: 'hint' + (res.ok ? '' : ' warn'), id: 'legible-msg' }, msg));
    if (!res.ok) box.append(h('div', { class: 'btnrow' },
      res.advice.includes('color') ? btn(res.better === '#ffffff' ? 'Beyaz yap' : 'Koyu yap', () => P({ fill: { type: 'solid', color: res.better } }), { cls: 'sm', id: 'legible-color' }) : null,
      btn('Gölge ekle', () => P({ shadow: { on: true, color: '#000000', blur: Math.round(L.size * 0.35), opacity: 0.6, dx: 0, dy: Math.round(L.size * 0.05) } }), { cls: 'sm', id: 'legible-shadow' }),
      btn('Cam panel ekle', () => addGlassBehind(L, res), { cls: 'sm primary', id: 'legible-panel' })));
    return box;
  }
  function addGlassBehind(L, res) {
    const d = ed.doc, lay = textLayout(L);
    const lw = Math.max(1, ...lay.lines.map(l => l.width)), lh = Math.max(lay.height || L.size, L.size);
    const pad = L.size * 0.45;
    const dark = res.better === '#ffffff';
    const S = createShapeLayer(d, 'rect', { x: L.x, y: L.y, w: Math.round(lw + pad * 2), h: Math.round(lh + pad * 1.4), rot: L.rot || 0, radius: Math.round(L.size * 0.35),
      fill: { on: true, type: 'solid', color: dark ? '#0b0d12' : '#ffffff' }, stroke: { on: false, color: '#ffffff', width: 0 }, opacity: dark ? 0.55 : 0.7 });
    S.name = 'Cam panel';
    addLayer(d, S);
    // panel yazının hemen arkasına
    const iT = layerIndex(d, L.id); moveLayer(d, S.id, iT);
    ed.commit(); toast('Yazının arkasına yarı saydam panel eklendi', { ms: 1600 });
  }

  function shapeProps(pane, L, P, live) {
    if (L.hide) return hideProps(pane, L, P, live);
    fillControls(pane, L, P, live, 'Dolgu');
    pane.append(h('h4', {}, L.kind === 'line' ? 'Çizgi' : 'Kenar çizgisi'));
    if (L.kind !== 'line') pane.append(toggle('Kenar çizgisi', L.stroke.on, v => P({ stroke: { on: v } })));
    if (L.stroke.on || L.kind === 'line') pane.append(colorField('Çizgi rengi', L.stroke.color, v => live({ stroke: { color: v } }), v => P({ stroke: { color: v } }, 'sc' + L.id), { swatches: SW }),
      slider({ label: 'Kalınlık', value: L.stroke.width, min: 1, max: 120, unit: 'px', onInput: v => live({ stroke: { width: v }, ...(L.kind === 'line' ? { h: Math.max(8, v) } : {}) }), onChange: v => P({ stroke: { width: v }, ...(L.kind === 'line' ? { h: Math.max(8, v) } : {}) }, 'sw' + L.id) }));
    if (L.kind === 'rect') pane.append(slider({ label: 'Köşe yuvarlaklığı', value: L.radius, min: 0, max: Math.round(Math.min(L.w, L.h) / 2), unit: 'px', onInput: v => live({ radius: v }), onChange: v => P({ radius: v }, 'rad' + L.id) }));
    if (L.kind === 'star') pane.append(slider({ label: 'Köşe sayısı', value: L.points, min: 3, max: 16, onInput: v => live({ points: v }), onChange: v => P({ points: v }, 'pts' + L.id) }));
  }

  // Gizleme alanı: plaka, yüz, kapı numarası
  function hideProps(pane, L, P, live) {
    pane.append(h('h4', { id: 'set-hide' }, 'Gizleme'),
      h('div', { class: 'hint' }, 'Altındaki her şeyi bulanıklaştırır. Taşıyıp büyüterek plakanın, yüzün ya da numaranın üstüne getir.'),
      segmented([{ value: 'blur', label: 'Bulanık' }, { value: 'pixel', label: 'Piksel' }], L.hide.mode, v => P({ hide: { ...L.hide, mode: v } })),
      segmented([{ value: 'rect', label: 'Dikdörtgen' }, { value: 'ellipse', label: 'Oval' }], L.kind === 'ellipse' ? 'ellipse' : 'rect', v => P({ kind: v })),
      slider({ label: 'Güç', value: L.hide.amount, min: 2, max: 200, unit: 'px', onInput: v => live({ hide: { ...L.hide, amount: v } }), onChange: v => P({ hide: { ...L.hide, amount: v } }, 'hide' + L.id) }));
  }

  function imageProps(pane, L, P) {
    const d = ed.doc;
    if (!L.assetId) {
      pane.append(h('div', { class: 'hint' }, L.type === 'logo' ? 'Müşteri logosu yok; firma adı yazıyla gösteriliyor. Logo yükleyebilir ya da müşteri kartına logo ekleyebilirsin.' : 'Bu şablonun fotoğraf alanı. Fotoğraf koyunca alanı doldurur; kaydırıp yakınlaştırabilirsin.'));
      pane.append(h('div', { class: 'btnrow' }, btn(L.type === 'logo' ? 'Logo koy' : 'Fotoğraf koy', () => ed.replaceImage(), { icon: 'image', cls: 'primary' }),
        L.type === 'image' && (/^kisi\d*$/.test(L.slot || '') || d.clientId) ? btn('Kişiden seç', () => import('./layerphoto.js').then(m => m.pickPersonForLayer(ed, window.layerline)), { icon: 'user', cls: 'sm', id: 'set-person' }) : null));
      return;
    }
    pane.append(h('div', { class: 'btnrow' }, btn(L.type === 'logo' ? 'Logoyu değiştir' : 'Fotoğrafı değiştir', () => ed.replaceImage(), { icon: 'image', id: 'set-replace' }),
      L.type === 'image' && !L.drawing ? btn('Beyaz damlalık (zemini sil)', () => import('./layerphoto.js').then(m => m.colorKeyLayer(ed)), { icon: 'eyedrop', cls: 'sm', id: 'set-colorkey' }) : null,
      L.type === 'image' && !L.drawing && (/^kisi\d*$/.test(L.slot || '') || d.clientId) ? btn(/^kisi\d*$/.test(L.slot || '') ? 'Kişiyi değiştir' : 'Kişiden seç', () => import('./layerphoto.js').then(m => m.pickPersonForLayer(ed, window.layerline)), { icon: 'user', cls: 'sm', id: 'set-person' }) : null));
    if (L.type === 'image') {
      pane.append(h('h4', { id: 'set-develop' }, 'Fotoğraf düzenleme'));
      const a = assetCache.get(L.assetId);
      pane.append(h('div', { class: 'btnrow' },
        btn('Düzenle', () => openDevelop(ed, L.id), { icon: 'sun', cls: 'primary', id: 'set-develop-open' }),
        btn('Otomatik', async () => { if (!a) return; P({ adjust: compactAdjust(autoFor(a.img, a.w, a.h, await autoParts(), L.adjust || {})) }, 'auto' + L.id); toast('Otomatik düzeltildi', { ms: 1200 }); }, { icon: 'wand', cls: 'sm', id: 'set-auto' }),
        btn('Ayarı kopyala', () => { adjustClip.set(L.adjust || {}); toast('Kopyalandı', { ms: 900 }); }, { icon: 'copy', cls: 'sm' }),
        btn('Yapıştır', () => pasteInto(adjustClip.get(), p => P({ adjust: compactAdjust({ ...(L.adjust || {}), ...p }) })), { icon: 'clipboard', cls: 'sm' })));
      pane.append(h('h4', { id: 'set-advanced' }, 'İleri araçlar'), h('div', { class: 'tiny' }, 'Silme, kumlanma, sis, pencere dengeleme, çim, renk değiştirme, arka plan kaldırma, büyütme.'),
        h('div', { class: 'btnrow' }, btn('İleri araçlar', () => import('./advanced.js').then(m => m.openAdvanced(ed, L.id)), { icon: 'brush', id: 'set-advanced-open' }),
          btn('Sil', () => import('./advanced.js').then(m => m.openAdvanced(ed, L.id, 'erase')), { icon: 'wand', cls: 'sm' }),
          btn('Gece stüdyosu', () => import('./night.js').then(m => m.openNight(ed, L.id)), { icon: 'moon', cls: 'sm', id: 'set-night-open' }),
          btn('Hava stüdyosu', () => import('./weather.js').then(m => m.openWeather(ed, L.id)), { icon: 'cloud', cls: 'sm', id: 'set-weather-open' }),
          btn('Yazıyı arkaya al', () => import('./behind.js').then(m => m.openBehind(ed, L.id)), { icon: 'behind', cls: 'sm', id: 'set-behind-open' })),
        L.edits && L.edits.length ? h('div', { class: 'tiny' + (L.altered ? ' warn' : '') }, `Bu fotoğrafa ${L.edits.length} ileri düzenleme yapıldı${L.altered ? '; gerçeği değiştiren düzenleme var, dışa aktarmada "Temsili görseldir" yazısı önerilir' : ''}. Orijinal saklı.`) : null);
    }
    if (L.type === 'image' && !L.drawing) {
      pane.append(h('h4', { id: 'set-merge-h' }, 'Şekille birleştir'), mergeSection(ed, L));
    }
    if (L.fit) {
      // Şablon çerçevesi: kutu sabit, fotoğraf içinde kayar ve yakınlaşır (asla uzamaz)
      const f = L.fit;
      const set = (k, v, live) => (live ? ed.livePatch : ed.patch)(L.id, { fit: { ...L.fit, [k]: v } }, 'fit' + L.id);
      pane.append(h('h4', { id: 'set-frame' }, 'Çerçeve'), h('div', { class: 'slot-frame' },
        slider({ label: 'Yakınlaştır', value: Math.round((f.zoom || 1) * 100), min: 100, max: 400, unit: '%', onInput: v => set('zoom', v / 100, true), onChange: v => set('zoom', v / 100) }),
        slider({ label: 'Yatay konum', value: Math.round((f.px ?? 0.5) * 100), min: 0, max: 100, unit: '%', onInput: v => set('px', v / 100, true), onChange: v => set('px', v / 100) }),
        slider({ label: 'Dikey konum', value: Math.round((f.py ?? 0.5) * 100), min: 0, max: 100, unit: '%', onInput: v => set('py', v / 100, true), onChange: v => set('py', v / 100) }),
        h('div', { class: 'btnrow' },
          btn('Çerçevede kaydır', () => ed.frameEdit?.(L.id), { icon: 'move', cls: 'sm primary', id: 'set-frame-edit' }),
          btn('Doldur (ortala)', () => ed.patch(L.id, { fit: { zoom: 1, px: 0.5, py: 0.5 } }), { cls: 'sm', id: 'set-frame-fill' }),
          /^kisi\d*$/.test(L.slot || '') && L.fitOwn ? btn('Kişinin ayarına dön', () => import('./layerphoto.js').then(m => m.resetPersonFrame(ed, L.id)), { icon: 'user', cls: 'sm', id: 'set-frame-person' }) : null),
        h('div', { class: 'tiny' }, 'Tuvalde fotoğrafa iki kez dokununca da kadraj açılır: sürükle, iki parmakla yakınlaştır. Dışa aktarmada fotoğraf kırpılmaz, bilgisayarda da kaydırabilirsin.')));
    } else {
      const c = L.crop || { x: 0, y: 0, w: 1, h: 1 };
      const natA = (L.natW * c.w) / (L.natH * c.h);
      const fitTo = mode => { const r = fitRect(natA * 1000, 1000, d.w, d.h, mode); P({ w: r.w, h: r.h, x: d.w / 2, y: d.h / 2, rot: 0 }); };
      pane.append(h('div', { class: 'btnrow' },
        btn('Tuvali doldur', () => fitTo('cover'), { cls: 'sm' }), btn('Tuvale sığdır', () => fitTo('contain'), { cls: 'sm' }),
        btn('Oranı düzelt', () => P({ h: L.w / natA }), { cls: 'sm', title: 'Uzayan fotoğrafı orijinal oranına döndür' })));
    }
    const c = L.crop || { x: 0, y: 0, w: 1, h: 1 };
    const pxw = Math.round(L.natW * c.w), scaleK = Math.abs(L.w) / pxw;
    if (scaleK > 1.05) pane.append(h('div', { class: 'tiny', style: { color: 'var(--warn)' } }, `Bu ${TYPE_LABEL[L.type].toLowerCase()} orijinalinden %${Math.round((scaleK - 1) * 100)} büyütülmüş; dışa aktarmada yumuşak görünebilir.`));
    else pane.append(h('div', { class: 'tiny' }, `Orijinal: ${L.natW}×${L.natH} px. Dışa aktarmada tam kalite kullanılır.`));
  }

  const thumbCache = new Map();
  function layerThumb(L) {
    const key = JSON.stringify([L.type, L.assetId, L.text, L.font, L.weight, L.fill, L.stroke, L.kind, L.d && L.d.length, L.d && L.d.slice(0, 40), L.w, L.h, L.rot, L.flipX, L.flipY, L.crop, L.radius, L.points, L.size, L.lineHeight, L.upper, L.adjust]);
    const hit = thumbCache.get(L.id);
    if (hit && hit.key === key) return hit.url;
    const m = Math.max(Math.abs(L.w), Math.abs(L.h)) * 1.05 || 1;
    const mini = { w: m, h: m, bg: { transparent: true }, layers: [{ ...L, x: m / 2, y: m / 2, opacity: 1, blend: 'normal', visible: true }] };
    const c = renderToCanvas(mini, E.assets, 80, 80);
    const url = c.toDataURL('image/png');
    thumbCache.set(L.id, { key, url });
    return url;
  }
  // Katman listesinden fotoğrafı doğrudan değiştir: dokun → yeni fotoğraf, kişi alanında → müşteri kartındaki kişiler
  function swapOf(L) {
    if (!(L.type === 'image' || L.type === 'logo') || L.drawing || L.locked) return null;
    const person = L.type === 'image' && /^kisi\d*$/.test(L.slot || '');
    const b = iconBtn(person ? 'user' : 'image', person ? 'Kişiyi değiştir' : L.type === 'logo' ? 'Logoyu değiştir' : 'Fotoğrafı değiştir', e => {
      e.stopPropagation(); ed.select(L.id);
      if (person) import('./layerphoto.js').then(m => m.pickPersonForLayer(ed, window.layerline, L.id)); else ed.replaceImage();
    }, 'lswap');
    b.dataset.lid = L.id;
    return b;
  }
  function renderLayers() {
    const d = ed.doc; const sel = ed.selected();
    const list = h('ul', { class: 'layers', role: 'listbox', 'aria-label': 'Katmanlar' });
    const rows = [...d.layers].reverse();
    for (const L of rows) {
      const eye = iconBtn(L.visible ? 'eye' : 'eyeoff', L.visible ? 'Gizle' : 'Göster', e => { e.stopPropagation(); ed.patch(L.id, { visible: !L.visible }); refresh(); });
      const lock = iconBtn(L.locked ? 'lock' : 'unlock', L.locked ? 'Kilidi aç' : 'Kilitle', e => { e.stopPropagation(); ed.patch(L.id, { locked: !L.locked }); refresh(); });
      if (!L.locked) lock.style.opacity = '.45';
      const grip = h('span', { class: 'grip', title: 'Sürükleyerek sırala' }, icon('move'));
      const sub = [TYPE_LABEL[L.type], L.blend && L.blend !== 'normal' ? BLEND_LABELS[L.blend].tr : null, L.opacity < 1 ? `%${Math.round(L.opacity * 100)}` : null].filter(Boolean).join(' · ');
      const row = h('li', { class: 'lrow' + (sel && sel.id === L.id ? ' sel' : '') + (L.visible ? '' : ' hiddenL'), role: 'option', 'aria-selected': String(!!(sel && sel.id === L.id)), dataset: { id: L.id },
        onclick: () => { ed.select(L.id); }, ondblclick: async () => { const n = await promptBox('Katman adı', L.name); if (n) ed.patch(L.id, { name: n.slice(0, 60) }); } },
        grip, h('img', { class: 'lth', src: layerThumb(L), alt: '' }), h('div', { class: 'lname' }, h('b', {}, L.name), h('small', {}, sub)), swapOf(L), eye, lock);
      dragSort(row, grip, L.id, list);
      list.append(row);
    }
    const bg = h('li', { class: 'lrow bgrow' + (!sel ? ' sel' : ''), onclick: () => { ed.select(null); showTab('props', !isLand() && !!openSheet); } },
      h('span', { class: 'grip', style: { visibility: 'hidden' } }, icon('move')), h('div', { class: 'lth', style: { background: d.bg.transparent ? 'repeating-conic-gradient(#ddd 0 25%, #fff 0 50%) 0 0/12px 12px' : bgCss(d.bg) } }),
      h('div', { class: 'lname' }, h('b', {}, 'Arka plan'), h('small', {}, `${d.w}×${d.h}`)));
    list.append(bg);
    const head = h('div', { class: 'pane-title' }, icon('layers'), `Katmanlar (${d.layers.length})`);
    if (!d.layers.length) list.prepend(h('li', { class: 'hint', style: { padding: '14px' } }, 'Henüz katman yok. Aşağıdan fotoğraf, yazı ya da şekil ekle.'));
    layers.replaceChildren(head, list);
  }
  // Tutamaktan sürükleyerek sıralama (dokunmatik ve fare)
  function dragSort(row, grip, id, list) {
    grip.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      grip.setPointerCapture(e.pointerId);
      const rows = $$('.lrow:not(.bgrow)', list);
      const rects = rows.map(r => r.getBoundingClientRect());
      const startY = e.clientY; const from = rows.indexOf(row); let to = from;
      row.classList.add('dragging');
      const move = ev => {
        const dy = ev.clientY - startY; row.style.transform = `translateY(${dy}px)`;
        const cy = rects[from].top + rects[from].height / 2 + dy;
        to = rects.findIndex(r => cy < r.bottom); if (to < 0) to = rects.length - 1;
        rows.forEach((r, i) => { if (r === row) return; const off = rects[from].height + 3; r.style.transform = (from < to && i > from && i <= to) ? `translateY(${-off}px)` : (from > to && i < from && i >= to) ? `translateY(${off}px)` : ''; r.style.transition = 'transform .12s'; });
      };
      const up = () => {
        grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', up);
        rows.forEach(r => { r.style.transform = ''; r.style.transition = ''; }); row.classList.remove('dragging');
        if (to !== from) { const n = ed.doc.layers.length; moveLayer(ed.doc, id, n - 1 - to); ed.commit(); }
      };
      grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', up);
    });
  }

  // ---------- Yazı düzenleme ----------
  function editText(L, isNew = false) {
    const ta = h('textarea', { class: 'inp', rows: 4, spellcheck: 'true', autocapitalize: 'sentences', style: { fontSize: '17px', minHeight: '120px' } });
    ta.value = L.text;
    ta.addEventListener('input', () => { ed.livePatch(L.id, { text: ta.value }); });
    const done = () => { s.close(); };
    const s = sheet({ title: 'Yazıyı düzenle', cls: 'ed-sheet', body: h('div', { class: 'col' }, ta,
      h('div', { class: 'row wrap', id: 'txt-tools' },
        btn('Cümle bankası', () => openPhrases(ta), { icon: 'text', cls: 'sm', id: 'txt-phrases' }),
        btn('Fiyat ve m² biçimle', () => formatPrices(ta), { icon: 'hash', cls: 'sm', id: 'txt-format' })),
      h('div', { class: 'tiny' }, 'Türkçe karakterler (ğ, ş, ı, İ, ç, ö, ü) bütün hazır fontlarda vardır. Yeni satır için Enter. “Fiyat ve m² biçimle” 4500000 TL’yi 4.500.000 TL, 120 m2’yi 120 m² yapar.'),
      h('div', { class: 'row end' }, btn('Bitti', done, { cls: 'primary' }))),
      onClose: () => { const v = ta.value.replace(/\s+$/, ''); if (!v.trim()) { if (isNew) { ed.del(); return; } } ed.patch(L.id, { text: v || L.text }, 'txt' + L.id); refresh(); } });
    setTimeout(() => { ta.focus(); if (isNew) ta.select(); }, 250);
  }

  async function openPhrases(ta) {
    const client = ed.doc.clientId ? await import('../core/clients.js').then(m => m.getClient(ed.doc.clientId)).catch(() => null) : null;
    const m = await import('./phrasebank.js');
    m.openPhraseBank({ sector: phraseSector(client), target: ta });
  }
  async function formatPrices(ta) {
    const { formatText } = await import('../core/numfmt.js');
    const r = formatText(ta.value);
    if (!r.changes) { toast('Biçimlenecek fiyat ya da ölçü bulunamadı'); return; }
    ta.value = r.text; ta.dispatchEvent(new Event('input', { bubbles: true }));
    toast(`${r.changes} yer düzeltildi`, { kind: 'ok' });
  }

  // ---------- Font seçici ----------
  async function openFontSheet(L) {
    let cat = 'all'; let q = '';
    const fav = await getFavorites(); const rec = await getRecent();
    const list = h('div', { class: 'fontlist' });
    const search = h('input', { class: 'inp', type: 'search', placeholder: 'Font ara…', oninput: () => { q = search.value.trim().toLocaleLowerCase('tr'); draw(); } });
    const cats = [{ value: 'all', label: 'Hepsi' }, { value: 'pairs', label: 'Eşleşmeler' }, { value: 'fav', label: '★ Favoriler' }, { value: 'recent', label: 'Son' }, ...CATEGORIES.map(c => ({ value: c.id, label: c.label }))];
    const catOf = f => fontState.byFamily.get(f)?.cat || '';
    async function applyPair(pr) {
      const patches = pairPatches(ed.doc.layers, pr, catOf, nearestWeight);
      const ids = Object.keys(patches);
      if (!ids.length) { toast('Bu çalışmada değiştirilecek yazı yok'); return; }
      await Promise.all(ids.map(id => ensureFont(patches[id].font, patches[id].weight).catch(() => {})));
      invalidateTextCache();
      for (const id of ids) ed.livePatch(id, patches[id]);
      ed.commit('pair'); refresh();
      toast(`${pr.name}: ${ids.length} yazıya uygulandı. Beğenmezsen Geri al.`, { ms: 2200 });
      draw();
    }
    function drawPairs() {
      const rows = FONT_PAIRS.filter(pr => !q || (pr.name + ' ' + pairFamilies(pr).join(' ')).toLocaleLowerCase('tr').includes(q)).map(pr => {
        const hd = pr.head, ac = pr.accent, bd = pr.body;
        return h('div', { class: 'frow pair', role: 'button', tabindex: 0, 'data-pair': pr.id, onclick: () => applyPair(pr) },
          h('span', { class: 'fp' },
            h('b', { style: { fontFamily: `"${hd.family}", "UI"`, fontWeight: nearestWeight(hd.family, hd.weight), textTransform: hd.upper ? 'uppercase' : 'none', letterSpacing: ((hd.tracking || 0) / 1000) + 'em', fontSize: '22px', display: 'block', lineHeight: '1.1' } }, sample.value || 'Satılık Villa'),
            h('i', { style: { fontFamily: `"${ac.family}", "UI"`, fontStyle: 'normal', fontSize: '22px', display: 'block', lineHeight: '1.2' } }, 'hayalinizdeki ev'),
            h('span', { style: { fontFamily: `"${bd.family}", "UI"`, fontWeight: nearestWeight(bd.family, bd.weight), fontSize: '14px', display: 'block' } }, '3+1 · 145 m² · Bahçeli'),
            h('small', {}, `${pr.name} · ${pairFamilies(pr).join(' + ')}`)));
      });
      list.replaceChildren(h('div', { class: 'tiny' }, 'Dokununca çalışmadaki bütün yazılara uygulanır: en büyük yazılar başlık, el yazısıyla olanlar vurgu, diğerleri metin olur.'), ...rows);
      for (const pr of FONT_PAIRS) for (const f of pairFamilies(pr)) ensureFont(f, 400).catch(() => {});
    }
    const seg = segmented(cats, cat, v => { cat = v; draw(); });
    const sample = h('input', { class: 'inp', type: 'text', placeholder: 'Önizleme yazısı', value: L.text.split('\n')[0].slice(0, 30) || 'Işıklı Şehir Ğüzel', oninput: () => draw() });
    function draw() {
      if (cat === 'pairs') { drawPairs(); return; }
      let fs = fontState.list;
      if (cat === 'fav') fs = fav.map(f => fontState.byFamily.get(f)).filter(Boolean);
      else if (cat === 'recent') fs = rec.map(f => fontState.byFamily.get(f)).filter(Boolean);
      else if (cat !== 'all') fs = fs.filter(f => f.cat === cat);
      if (q) fs = fs.filter(f => f.family.toLocaleLowerCase('tr').includes(q));
      const txt = sample.value || L.font;
      list.replaceChildren(...fs.map(f => {
        const star = iconBtn('star', fav.includes(f.family) ? 'Favoriden çıkar' : 'Favorilere ekle', async e => { e.stopPropagation(); const nf = await toggleFavorite(f.family); fav.splice(0, fav.length, ...nf); draw(); }, 'sm');
        if (fav.includes(f.family)) star.style.color = 'var(--warn)';
        return h('div', { class: 'frow' + (f.family === L.font ? ' on' : ''), role: 'button', tabindex: 0, onclick: () => pick(f) },
          h('span', { class: 'fp', style: { fontFamily: `"${f.family}", "UI"`, fontWeight: nearestWeight(f.family, L.weight) } }, txt, h('small', {}, f.family + (f.custom ? ' · senin fontun' : ''))), star);
      }));
      if (!fs.length) list.append(h('div', { class: 'empty' }, cat === 'fav' ? 'Henüz favori yok. Yıldıza dokunarak ekle.' : 'Bu aramayla font bulunamadı.'));
    }
    async function pick(f) {
      const w = nearestWeight(f.family, L.weight);
      await ensureFont(f.family, w); invalidateTextCache();
      ed.patch(L.id, { font: f.family, weight: w }, 'font' + L.id);
      pushRecent(f.family); refresh();
      $$('.frow', list).forEach(r => r.classList.remove('on'));
    }
    const upload = btn('Kendi fontunu yükle (.ttf, .otf)', async () => {
      const [file] = await pickFiles({ accept: '.ttf,.otf,.woff,.woff2,font/ttf,font/otf' });
      if (!file) return;
      try { const f = await addCustomFont(file); toast(`“${f.family}” eklendi`); if (!turkishCheck(f.family)) toast('Uyarı: bu fontta Türkçe harflerin bazıları eksik olabilir', { kind: 'bad', ms: 4000 }); cat = 'benim'; draw(); } catch { toast('Bu font dosyası açılamadı', { kind: 'bad' }); }
    }, { icon: 'plus', cls: 'block' });
    sheet({ title: 'Yazı tipi', cls: 'ed-sheet fontsheet', full: true, body: h('div', { class: 'col' }, h('div', { class: 'cats col' }, search, seg, sample), list, upload, h('div', { class: 'tiny' }, 'Hazır fontların hepsi ücretsiz lisanslıdır; lisans listesi Ayarlar › Hakkında’da.')) });
    draw();
  }

  // ---------- Şekil seçici ----------
  function openShapePicker() {
    const s = sheet({ title: 'Şekil ekle', cls: 'ed-sheet', body: h('div', { class: 'grid' }, [...SHAPES.map(sh => h('button', { class: 'tile', type: 'button', onclick: () => { s.close(); ed.addShape(sh.id); } }, icon(sh.icon || sh.id), h('b', {}, sh.label))),
      h('button', { class: 'tile', type: 'button', id: 'shape-icon', onclick: () => { s.close(); import('./logo.js').then(m => m.openIconPicker(ed)); } }, icon('sparkle'), h('b', {}, 'İkon'), h('small', {}, 'Ev, anahtar, çatal, dişli…')),
      h('button', { class: 'tile', type: 'button', id: 'shape-pen', onclick: () => { s.close(); import('./vectortools.js').then(m => m.openPen(ed)); } }, icon('pen'), h('b', {}, 'Kalem'), h('small', {}, 'Noktalarla kendi şeklini çiz')),
      h('button', { class: 'tile', type: 'button', id: 'shape-hide', onclick: () => { s.close(); ed.addHide('blur'); } }, icon('blur'), h('b', {}, 'Gizle'), h('small', {}, 'Plaka, yüz, numara'))]) });
  }

  function focusLayerSetting(name) {
    const L = ed.selected();
    if (!L) { toast('Önce tuvalden bir öğe seç'); showTab('layers', true); return; }
    showTab('props', true);
    setTimeout(() => { const el = props.querySelector('#set-' + name); if (el) flash(el); else toast('Bu ayar seçili öğede yok'); }, isLand() ? 0 : 280);
  }
  function focus(name) { setTimeout(() => flash(props.querySelector('#set-' + name)), isLand() ? 0 : 280); }

  const refreshLayers = debounce(() => renderLayers(), 120);
  function refresh() { if (!ed.multi && openSheet?.multi) { openSheet.close(); openSheet = null; } renderQuick(); renderProps(); renderLayers(); }
  place();
  return { dock, refresh, refreshLayers, showTab, editText, openFontSheet, openShapePicker, focusLayerSetting, focus };
}

// Katman listesindeki arka plan küçük resmi
function bgCss(bg) {
  const b = normBg(bg);
  if (b.kind === 'linear') return `linear-gradient(${(b.angle + 90) % 360}deg, ${b.color}, ${b.color2})`;
  if (b.kind === 'radial') return `radial-gradient(circle at ${b.cx * 100}% ${b.cy * 100}%, ${b.color}, ${b.color2})`;
  return b.kind === 'pattern' ? bgAverage(b) : b.color;
}
