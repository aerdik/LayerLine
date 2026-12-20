// Katmanlı editör: tuval, dokunmatik hareketler, seçim tutamaçları, geri al, otomatik kayıt.
import { topStatus } from './topstatus.js';
import { fingerTapAction, maxDrift } from '../core/gestures.js';
import { phraseSector } from '../core/trades.js';
import { h, $, icon, btn, iconBtn, toast, confirmBox, promptBox, pickFiles, segmented, setEyedropper } from './dom.js';
import { renderDoc, textLayout, invalidateTextCache, renderToCanvas } from '../core/render.js';
import { History } from '../core/history.js';
import {
  createTextLayer, createShapeLayer, createImageLayer, addLayer, removeLayer, updateLayer, moveLayer, duplicateLayer,
  findLayer, layerIndex, touch, assetIdsOf, uniqueName,
  syncFollowers,
} from '../core/doc.js';
import {
  hitTest, pointInLayer, handlePositions, hitHandle, resizeFromHandle, angleFrom, normAngle, snapAngle,
  screenToDoc, docToScreen, fitView, zoomAt, aabb, corners, HANDLES,
} from '../core/geometry.js';
import { slideInPlane } from '../core/warp.js'; // perspektifli katman düzlemde kayar
import { snapTargets, snapBox, alignToCanvas } from '../core/snap.js';
import { overlaysFor, zoneWarnings, ZONE_NOTE } from '../core/deadzones.js';
import { drawSlideMarks } from './slidemarks.js'; // kaydırmalı gönderi: sayfa no, taşma; yapboz: paylaşım sırası
import { saveProject, saveProjectDoc, saveProjectThumb, kv } from '../core/store.js';
import { createSaver, histSnapshot, histRestore } from '../core/autosave.js';
import { maybeAutoVersion } from '../core/versions.js';
import { clamp, clone, debounce, deg2rad } from '../core/util.js';
import { importImage, loadAssets, cache as assetCache } from './assets.js';
import { ensureDocFonts, ensureFont, fontState } from './fonts.js';
import { visibleTools, withLogoTool, shortcutMap, keyName, DEFAULT_HIDDEN, shortcutList, prettyKey } from './toolbar.js';
import { pinnedCommands, openAllTools, deskEmpty, deskSize, deskSizeId, autoOnOpen, imageFiles } from './desk.js';
import { buildPanels } from './panels.js';
import { registerCommands, unregisterCommands, runCommand } from './commands.js';
import { detachOnPatch, fillSlot, refit, emptySlots, flowBoxes } from '../core/tplengine.js';
import { panFit, zoomFit } from '../core/photoframe.js';
import { linkedOf, followTransform, relink, unlink } from '../core/stickers.js';
import { onMaterialPatch, afterMaterialEdit } from '../core/materials.js';
import { onTextSetPatch, afterTextSetEdit } from '../core/textsets.js';
import { expandIds, selectionBox, alignUnits, distributeUnits, matchSize, groupIds, ungroupIds, idsInRect } from '../core/arrange.js';

const ROT_OFFSET_PX = 34; // döndürme tutamacının kutudan uzaklığı (ekran pikseli)
const HANDLE_R_PX = 22;   // parmakla dokunma yarıçapı
// Sabitlenen komutun çubuktaki kısa adı: parantezi ve uzun açıklamayı at
const shortLabel = t => { const s = t.replace(/\s*\(.*?\)\s*/g, ' ').split(/[,/:]/)[0].trim(); return s.length > 14 ? s.slice(0, 13) + '…' : s; };

export async function openEditor(app, doc) {
  const E = {
    app, doc, sel: null, msel: null, view: { zoom: 1, ox: 0, oy: 0 }, hist: new History(150), assets: assetCache,
    guides: [], showZones: app.settings.showZones !== false, showGrid: false, snap: app.settings.snap !== false,
    act: null, pointers: new Map(), lastTap: null, dirty: false, destroyed: false, dpr: 1, w: 0, h: 0, raf: 0,
  };
  await loadAssets(assetIdsOf(doc));
  await ensureDocFonts(doc); invalidateTextCache();
  const missing = [...new Set(doc.layers.filter(L => L.type === 'text' && !fontState.byFamily.has(L.font)).map(L => L.font))];
  if (missing.length && fontState.list.length) setTimeout(() => toast(`Bu cihazda olmayan font: ${missing.slice(0, 3).join(', ')}. Benzer bir fontla gösteriliyor; yazı tipi listesinden kendi font dosyanı yükleyebilirsin.`, { kind: 'bad', ms: 6000 }), 600);
  for (const L of doc.layers) if (L.type === 'text') syncTextBox(L);
  E.hist.reset(doc);
  if (!doc.desk) { try { if (histRestore(E.hist, await kv.get('histLast'), doc)) E.histRestored = true; } catch {} }

  // ---------- DOM ----------
  const undoB = iconBtn('undo', 'Geri al (⌘Z)', () => undo());
  const redoB = iconBtn('redo', 'Yinele (⇧⌘Z)', () => redo());
  const nameEl = h('div', { class: 'name', role: 'button', tabindex: 0, title: 'Adını değiştir', onclick: () => rename() });
  const top = h('header', { class: 'top' },
    iconBtn('home', 'Başlangıç ekranı', () => close()),
    undoB, redoB, nameEl,
    topStatus(app, { compact: true }),
    iconBtn('sparkle', 'Layer AI: yaz, yapsın', () => app.openFinder(), 'finder-btn'),
    iconBtn('gear', 'Ayarlar', () => app.openSettings()),
    btn('Dışa aktar', () => openExport(), { icon: 'share', cls: 'primary', id: 'cmd-export' }));
  const cv = h('canvas', { 'aria-label': 'Tasarım tuvali' });
  const ctx = cv.getContext('2d');
  const zoomTag = h('div', { class: 'zoomtag' });
  const warnTag = h('div', { class: 'warn-tag hidden' });
  const frameBar = h('div', { class: 'frame-bar hidden', id: 'frame-bar' }, h('span', {}, 'Kadraj: fotoğrafı sürükle, iki parmakla yakınlaştır'), btn('Doldur', () => frameFill(), { cls: 'sm', id: 'frame-fill' }), btn('Bitti', () => frameEdit(null), { icon: 'check', cls: 'sm primary', id: 'frame-done' }));
  const zonesB = iconBtn('frame', 'Instagram ölü alanlarını göster/gizle', () => { E.showZones = !E.showZones; app.setSetting('showZones', E.showZones); zonesB.setAttribute('aria-pressed', E.showZones); draw(); });
  zonesB.id = 'cmd-zones'; zonesB.setAttribute('aria-pressed', E.showZones);
  const gridB = iconBtn('grid', 'Üçte bir ızgarası', () => { E.showGrid = !E.showGrid; gridB.setAttribute('aria-pressed', E.showGrid); draw(); });
  gridB.id = 'cmd-grid';
  const fitB = iconBtn('zoomfit', 'Ekrana sığdır', () => fit()); fitB.id = 'cmd-fit';
  const zenB = iconBtn('eye', 'Panelleri gizle, tuvali büyüt', () => { root.classList.toggle('zen'); zenB.setAttribute('aria-pressed', root.classList.contains('zen')); setTimeout(resize, 30); });
  zenB.id = 'cmd-zen';
  const stage = h('div', { class: 'stage' }, cv, zoomTag, warnTag, frameBar, h('div', { class: 'floatbar' }, fitB, zonesB, gridB, zenB));
  const toolFns = {
    add: () => openAdd(), photo: () => addPhoto(), text: () => addText(), shape: () => panels.openShapePicker(), logo: () => addPhoto('logo'),
    brand: () => openBrand(), layers: () => panels.showTab('layers', true), canvas: () => { select(null); panels.showTab('props', true); },
    develop: () => { const L = selected(); const img = L && L.type === 'image' && L.assetId ? L : E.doc.layers.slice().reverse().find(l => l.type === 'image' && l.assetId); if (!img) return toast('Önce bir fotoğraf koy'); import('./develop.js').then(m => m.openDevelop(api(), img.id)); },
    advanced: (tool) => { const L = selected(); const img = L && L.type === 'image' && L.assetId ? L : E.doc.layers.slice().reverse().find(l => l.type === 'image' && l.assetId); if (!img) return toast('Önce bir fotoğraf koy'); import('./advanced.js').then(m => m.openAdvanced(api(), img.id, typeof tool === 'string' ? tool : null)); },
    face: () => { const L = selected(); const img = L && L.type === 'image' && L.assetId ? L : E.doc.layers.slice().reverse().find(l => l.type === 'image' && l.assetId); if (!img) return toast('Önce bir fotoğraf koy'); import('./face.js').then(m => m.openFace(api(), img.id)); },
    behind: () => { const L = selected(); const img = L && L.type === 'image' && L.assetId && !L.follow ? L : E.doc.layers.slice().reverse().find(l => l.type === 'image' && l.assetId && !l.follow); if (!img) return addPhoto().then(L => { if (L && L.type === 'image') return import('./behind.js').then(m => m.openBehind(api(), L.id)); }); import('./behind.js').then(m => m.openBehind(api(), img.id)); },
    weather: () => { const L = selected(); const img = L && L.type === 'image' && L.assetId ? L : E.doc.layers.slice().reverse().find(l => l.type === 'image' && l.assetId); if (!img) return toast('Önce bir fotoğraf koy'); import('./weather.js').then(m => m.openWeather(api(), img.id)); },
    night: () => { const L = selected(); const img = L && L.type === 'image' && L.assetId ? L : E.doc.layers.slice().reverse().find(l => l.type === 'image' && l.assetId); if (!img) return toast('Önce bir fotoğraf koy'); import('./night.js').then(m => m.openNight(api(), img.id)); },
    logostudio: () => import('./logo.js').then(m => m.openLogoStudio(app, api())),
    draw: () => { const L = selected(); import('./draw.js').then(m => m.openDraw(api(), L && L.drawing ? L.id : null)); },
    versions: () => { flush(); import('./versions.js').then(m => m.openVersions(app, api(), makeThumb)); },
    calendar: () => { flush().then(() => app.openCalendar({ add: true, projectId: E.doc.id, clientId: E.doc.clientId || null, title: E.doc.name })); },
    fx: () => panels.focusLayerSetting('effects'), hide: () => addHide('blur'), undo: () => undo(), redo: () => redo(),
    export: () => openExport(), finder: () => app.openFinder(),
  };
  const tools = h('nav', { class: 'tools', 'aria-label': 'Araçlar' });
  // Sol araç çubuğu: görünen araçlar, sabitlenen komutlar, en sonda "Tüm araçlar"
  function drawTools() {
    const list = E.doc.workspace === 'logo' ? withLogoTool(visibleTools(app.settings)) : visibleTools(app.settings);
    const pins = pinnedCommands(app.settings);
    tools.replaceChildren(...[
      ...list.map(t => h('button', { class: 'tool', id: 'tool-' + t.id, type: 'button', title: t.label, onclick: toolFns[t.id] }, icon(t.icon), h('span', {}, t.label))),
      E.doc.split && E.doc.split.cols * (E.doc.split.rows || 1) > 1 ? h('button', { class: 'tool', id: 'tool-slides', type: 'button', title: E.doc.split.mode === 'grid' ? 'Profil yapbozu' : 'Kaydırmalı gönderi stüdyosu', onclick: () => runCommand(E.doc.split?.mode === 'grid' ? 'profile-puzzle' : 'carousel-studio') }, icon(E.doc.split.mode === 'grid' ? 'grid' : 'carousel'), h('span', {}, E.doc.split.mode === 'grid' ? 'Yapboz' : 'Sayfalar')) : null, // kaydırmalı stüdyo / yapboz
      pins.length ? h('i', { class: 'tool-sep', 'aria-hidden': 'true' }) : null,
      ...pins.map(c => h('button', { class: 'tool pinned', id: 'pin-' + c.id, type: 'button', title: c.title, onclick: () => { if (!runCommand(c.id)) toast(c.where); } }, icon(c.icon || 'dot'), h('span', {}, shortLabel(c.title)))),
      h('button', { class: 'tool all', id: 'tool-all', type: 'button', title: 'Tüm araçlar', onclick: () => openAllTools(app, { hiddenDefault: DEFAULT_HIDDEN, onChange: drawTools, runTool: id => toolFns[id] && toolFns[id]() }) }, icon('tools'), h('span', {}, 'Tümü'))].filter(Boolean));
    // Tuval aracı gizlenmiş olsa da komutlar ve testler çalışsın diye görünmez bir yedek düğme
    if (!tools.querySelector('#tool-canvas')) tools.append(h('button', { class: 'tool hidden', id: 'tool-canvas', type: 'button', tabindex: -1, 'aria-hidden': 'true', onclick: toolFns.canvas }));
  }
  drawTools();
  const panels = buildPanels(E, api());
  E.panels = panels;
  const root = h('div', { class: 'view ed' + (app.settings.railSide === 'bottom' ? ' rail-bottom' : '') }, top, stage, panels.dock, tools);
  app.mount(root);
  app._cleanup = () => destroy(); // başka bir çalışma doğrudan açılırsa bu editör düzgün kapansın

  // ---------- Çizim ----------
  function resize() {
    const r = stage.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const first = !E.w;
    E.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    E.w = r.width; E.h = r.height;
    cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
    cv.width = Math.round(r.width * E.dpr); cv.height = Math.round(r.height * E.dpr);
    if (first || E.fitted) fit(); else draw();
  }
  // panelin kapattığı kısım (alttan ya da sağdan): tasarım kalan görünür alana sığdırılır
  E.cover = { b: 0, r: 0 };
  function fit() {
    const bw = Math.max(60, E.w - E.cover.r), bh = Math.max(60, E.h - E.cover.b);
    E.view = fitView(E.doc.w, E.doc.h, bw, bh, Math.min(28, bw * 0.05, bh * 0.06)); E.fitted = true; draw();
  }
  function onSheet() {
    if (E.destroyed) return;
    const wrap = [...document.querySelectorAll('.sheet-wrap.ed-sheet.open')].pop(), st = stage.getBoundingClientRect();
    let b = 0, r = 0;
    if (wrap && st.width && st.height) {
      const s = wrap.querySelector('.sheet').getBoundingClientRect();
      if (s.left > st.left + st.width * 0.3 && s.top <= st.top + 24) r = Math.max(0, Math.min(st.width - 60, st.right - s.left)); // yandaki panel
      else b = Math.max(0, Math.min(st.height - 60, st.bottom - s.top)); // alttan açılan panel
    }
    b = Math.round(b); r = Math.round(r);
    if (b === E.cover.b && r === E.cover.r) return;
    const had = E.cover.b || E.cover.r;
    if (!had && (b || r)) E.preSheet = E.fitted ? null : { ...E.view }; // kullanıcı yakınlaştırmışsa panel kapanınca geri dönülür
    E.cover = { b, r };
    if (b || r) fit();
    else if (E.preSheet) { E.view = E.preSheet; E.preSheet = null; E.fitted = false; draw(); }
    else fit();
  }
  window.addEventListener('layerline:sheet', onSheet);
  const onRedraw3d = () => draw(); window.addEventListener('layerline:redraw', onRedraw3d); // 3D nesne hazır olunca yeniden çiz
  function draw() { if (!E.raf) E.raf = requestAnimationFrame(paint); }
  function paint() {
    E.raf = 0; if (E.destroyed) return;
    syncFollowers(E.doc);
    const { doc, view } = E;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--stage') || '#0d0e10';
    ctx.fillRect(0, 0, cv.width, cv.height);
    const k = E.dpr * view.zoom;
    ctx.setTransform(k, 0, 0, k, E.dpr * view.ox, E.dpr * view.oy);
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 24 * E.dpr; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, doc.w, doc.h); ctx.restore();
    renderDoc(ctx, doc, E.assets, { checker: true });
    drawOverlay(k);
    syncEmpty();
    zoomTag.textContent = Math.round(view.zoom * 100) + '%';
  }
  // Boş tuval: ortada "Fotoğraf seç veya sürükle" ve hızlı devam kısayolları
  let emptyEl = null, emptyBusy = false;
  async function syncEmpty() {
    if (E.doc.layers.length) { if (emptyEl) { emptyEl.remove(); emptyEl = null; } return; }
    if (emptyEl || emptyBusy) return;
    emptyBusy = true;
    try {
      const el = await deskEmpty(app, api(), { onPick: () => addPhoto(), onSize: v => { if (!E.doc.desk) return; const z = deskSize(v); E.doc.w = z.w; E.doc.h = z.h; E.doc.preset = v === 'photo' ? null : v; fit(); updateUndo(); } });
      if (!E.destroyed && !E.doc.layers.length) { emptyEl = el; stage.append(el); }
    } catch (e) { console.warn('masa', e); } finally { emptyBusy = false; }
  }
  // Sürükle bırak: Fotoğraflar uygulamasından ya da dosyalardan tuvale
  // Damlalık: renk alanındaki damla düğmesine basınca tuvale dokunulan yerin rengi alınır
  function pickColor() {
    return new Promise(resolve => {
      const s = Math.min(1, 2048 / Math.max(E.doc.w, E.doc.h));
      let snap; try { snap = renderToCanvas(E.doc, E.assets, Math.max(1, Math.round(E.doc.w * s)), Math.max(1, Math.round(E.doc.h * s))); } catch { return resolve(null); }
      const sx = snap.getContext('2d', { willReadFrequently: true });
      const at = (cx, cy) => {
        const r = cv.getBoundingClientRect(), d = screenToDoc(E.view, cx - r.left, cy - r.top);
        if (d.x < 0 || d.y < 0 || d.x >= E.doc.w || d.y >= E.doc.h) return null;
        const px = sx.getImageData(Math.min(snap.width - 1, Math.floor(d.x * s)), Math.min(snap.height - 1, Math.floor(d.y * s)), 1, 1).data;
        return '#' + [px[0], px[1], px[2]].map(v => v.toString(16).padStart(2, '0')).join('');
      };
      const dot = h('div', { class: 'eyedrop-dot' }), tip = h('div', { class: 'eyedrop-tip' }, 'Rengini almak istediğin yere dokun', btn('Vazgeç', () => done(null), { cls: 'sm', id: 'eyedrop-cancel' }));
      const ov = h('div', { class: 'eyedrop-ov', id: 'eyedrop-ov' }, dot, tip);
      const show = e => { const v = at(e.clientX, e.clientY), r = stage.getBoundingClientRect(); dot.style.left = (e.clientX - r.left) + 'px'; dot.style.top = (e.clientY - r.top) + 'px'; dot.style.background = v || 'transparent'; dot.classList.toggle('on', !!v); return v; };
      ov.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; ov.setPointerCapture?.(e.pointerId); show(e); });
      ov.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') show(e); });
      ov.addEventListener('pointerup', e => { if (e.target.closest('button')) return; const v = show(e); if (v) done(v); });
      function done(v) { ov.remove(); document.body.classList.remove('eyedropping'); setEyedropper(pickColor); resolve(v); if (v) toast('Renk alındı: ' + v, { kind: 'ok' }); }
      document.body.classList.add('eyedropping'); stage.append(ov);
    });
  }
  setEyedropper(pickColor);
  stage.addEventListener('dragover', e => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; stage.classList.add('dropping'); } });
  stage.addEventListener('dragleave', e => { if (e.target === stage || !stage.contains(e.relatedTarget)) stage.classList.remove('dropping'); });
  stage.addEventListener('drop', e => { stage.classList.remove('dropping'); const fs = e.dataTransfer?.files; if (fs && fs.length) { e.preventDefault(); addPhotoFiles(fs); } });
  function px(n) { return n / E.view.zoom; } // ekran pikselini belge birimine çevir
  function drawOverlay() {
    const { doc } = E;
    ctx.save();
    if (E.showZones) {
      const ov = overlaysFor(doc);
      for (const z of ov.rects) {
        ctx.fillStyle = z.kind === 'crop' ? 'rgba(255,170,40,.16)' : 'rgba(255,60,60,.16)';
        ctx.fillRect(z.x, z.y, z.w, z.h);
        ctx.setLineDash([px(6), px(5)]); ctx.lineWidth = px(1.2);
        ctx.strokeStyle = z.kind === 'crop' ? 'rgba(255,170,40,.8)' : 'rgba(255,90,90,.8)'; ctx.strokeRect(z.x, z.y, z.w, z.h);
      }
      ctx.setLineDash([px(8), px(6)]);
      for (const l of ov.lines) { ctx.strokeStyle = 'rgba(80,160,255,.9)'; ctx.lineWidth = px(1.5); ctx.beginPath(); if (l.axis === 'y') { ctx.moveTo(0, l.pos); ctx.lineTo(doc.w, l.pos); } else { ctx.moveTo(l.pos, 0); ctx.lineTo(l.pos, doc.h); } ctx.stroke(); }
      for (const c of ov.circles) {
        ctx.save(); ctx.setLineDash([]); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.rect(0, 0, doc.w, doc.h); ctx.arc(c.cx, c.cy, c.r, 0, Math.PI * 2, true); ctx.fill('evenodd');
        ctx.strokeStyle = 'rgba(80,160,255,.9)'; ctx.lineWidth = px(1.5); ctx.beginPath(); ctx.arc(c.cx, c.cy, c.r, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
      }
      ctx.setLineDash([]);
      drawSlideMarks(ctx, doc, E.view.zoom);
    }
    if (E.showGrid) {
      ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = px(1);
      ctx.beginPath();
      for (let i = 1; i < 3; i++) { ctx.moveTo((doc.w * i) / 3, 0); ctx.lineTo((doc.w * i) / 3, doc.h); ctx.moveTo(0, (doc.h * i) / 3); ctx.lineTo(doc.w, (doc.h * i) / 3); }
      ctx.stroke();
    }
    // Hizalama kılavuzları
    ctx.strokeStyle = '#ff3fa4'; ctx.lineWidth = px(1.2);
    for (const g of E.guides) { ctx.beginPath(); if (g.axis === 'x') { ctx.moveTo(g.pos, -px(4000)); ctx.lineTo(g.pos, doc.h + px(4000)); } else { ctx.moveTo(-px(4000), g.pos); ctx.lineTo(doc.w + px(4000), g.pos); } ctx.stroke(); }
    // Çoklu seçim
    if (E.msel) {
      const ids = [...E.msel].filter(id => findLayer(doc, id));
      ctx.setLineDash([px(5), px(4)]); ctx.lineWidth = px(1.4); ctx.strokeStyle = '#4f8cff';
      for (const id of ids) { const c = corners(findLayer(doc, id)); ctx.beginPath(); c.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.stroke(); }
      ctx.setLineDash([]);
      const b = ids.length > 1 ? selectionBox(doc, ids) : null;
      if (b) { ctx.lineWidth = px(1.8); ctx.strokeRect(b.x0 - px(4), b.y0 - px(4), b.w + px(8), b.h + px(8)); }
    }
    if (E.act?.type === 'marquee') {
      const a = E.act; const x = Math.min(a.d0.x, a.d1.x), y = Math.min(a.d0.y, a.d1.y);
      ctx.fillStyle = 'rgba(79,140,255,.12)'; ctx.fillRect(x, y, Math.abs(a.d1.x - a.d0.x), Math.abs(a.d1.y - a.d0.y));
      ctx.setLineDash([px(4), px(3)]); ctx.strokeStyle = '#4f8cff'; ctx.lineWidth = px(1.2); ctx.strokeRect(x, y, Math.abs(a.d1.x - a.d0.x), Math.abs(a.d1.y - a.d0.y)); ctx.setLineDash([]);
    }
    // Seçim
    const L = E.msel ? null : selected();
    if (L && E.frameEdit === L.id) drawFrameGhost(L);
    else if (L) {
      const c = corners(L);
      ctx.strokeStyle = L.locked ? '#f5b74e' : '#4f8cff'; ctx.lineWidth = px(1.6);
      ctx.beginPath(); c.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.stroke();
      if (!L.locked && !E.act?.hideHandles && !L.warp) {
        const hp = handlePositions(L, px(ROT_OFFSET_PX));
        const top = hp.n;
        ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(hp.rot.x, hp.rot.y); ctx.stroke();
        for (const k of visibleHandles(L)) {
          const p = hp[k]; const r = px(k === 'rot' ? 7 : 6);
          ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fillStyle = k === 'rot' ? '#4f8cff' : '#fff'; ctx.fill();
          ctx.lineWidth = px(1.5); ctx.strokeStyle = '#4f8cff'; ctx.stroke();
        }
      }
      if (E.act && (E.act.type === 'rotate' || E.act.type === 'ltransform')) {
        const p = docToScreenLabel(L);
        ctx.font = `600 ${px(12)}px UI, system-ui`; ctx.textAlign = 'center';
        const t = Math.round(normAngle(L.rot)) + '°';
        ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(p.x - px(22), p.y - px(11), px(44), px(20)); ctx.fillStyle = '#fff'; ctx.fillText(t, p.x, p.y + px(4));
      }
    }
    ctx.restore();
    // Ölü alan uyarısı
    const L2 = selected();
    if (E.showZones && L2 && L2.type === 'text') {
      const w = zoneWarnings(E.doc, [{ id: L2.id, ...aabb(L2) }]);
      warnTag.textContent = w.length ? `Yazı “${w[0].zone}” alanına taşıyor` : '';
      warnTag.classList.toggle('hidden', !w.length);
    } else warnTag.classList.add('hidden');
  }
  function docToScreenLabel(L) { const b = aabb(L); return { x: b.cx, y: b.y1 + px(22) }; }
  function visibleHandles(L) {
    if (L.warp) return []; // perspektifli katman: köşeler Perspektif aracında düzenlenir
    if (L.type === 'text') return ['nw', 'ne', 'sw', 'se', 'e', 'w', 'rot'];
    if (L.type === 'shape' && L.kind === 'line') return ['e', 'w', 'rot'];
    return [...Object.keys(HANDLES), 'rot'];
  }

  // ---------- Seçim ve değişiklik ----------
  function selected() { return E.sel ? findLayer(E.doc, E.sel) : null; }
  // ---------- Kadraj: çerçevedeki fotoğrafı içeride kaydır / yakınlaştır ----------
  const framable = L => L && L.type === 'image' && L.fit && L.assetId && !L.locked && !L.cutShown;
  function frameEdit(id) {
    const L = id ? findLayer(E.doc, id) : null;
    if (id && !framable(L)) { toast('Bu katmanda çerçeve yok. Kadraj, şablonun fotoğraf alanlarında çalışır.'); return; }
    E.frameEdit = L ? L.id : null;
    if (L && E.sel !== L.id) { E.sel = L.id; panels.refresh(); }
    frameBar.classList.toggle('hidden', !L);
    draw();
  }
  function frameFill() {
    const L = E.frameEdit && findLayer(E.doc, E.frameEdit); if (!L) return;
    patch(L.id, { fit: { zoom: 1, px: 0.5, py: 0.5 } }, 'fit' + L.id); draw();
  }
  // belge farkı → katmanın kendi eksenine (döndürme ve aynalama dahil)
  function toLocal(L, dx, dy) {
    const a = (-(L.rot || 0) * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
    let lx = dx * c - dy * sn, ly = dx * sn + dy * c;
    if (L.flipX) lx = -lx; if (L.flipY) ly = -ly;
    return { x: lx, y: ly };
  }
  function framePt(L, d) { const q = toLocal(L, d.x - L.x, d.y - L.y); return { ax: q.x / Math.abs(L.w) + 0.5, ay: q.y / Math.abs(L.h) + 0.5 }; }
  function drawFrameGhost(L) {
    const a = E.assets.get ? E.assets.get(L.assetId) : null; const im = a?.img || a?.canvas || a;
    const c = L.crop || { x: 0, y: 0, w: 1, h: 1 }; const w = Math.abs(L.w), hh = Math.abs(L.h);
    const fw = w / c.w, fh = hh / c.h, ox = (0.5 - (c.x + c.w / 2)) * fw, oy = (0.5 - (c.y + c.h / 2)) * fh;
    ctx.save(); ctx.translate(L.x, L.y); ctx.rotate(((L.rot || 0) * Math.PI) / 180); ctx.scale(L.flipX ? -1 : 1, L.flipY ? -1 : 1);
    if (im && (im.width || im.naturalWidth)) { ctx.globalAlpha = 0.38; try { ctx.drawImage(im, ox - fw / 2, oy - fh / 2, fw, fh); } catch {} ctx.globalAlpha = 1; }
    ctx.setLineDash([px(5), px(4)]); ctx.lineWidth = px(1.2); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.strokeRect(ox - fw / 2, oy - fh / 2, fw, fh); ctx.setLineDash([]);
    ctx.lineWidth = px(2); ctx.strokeStyle = '#ffb02e'; ctx.strokeRect(-w / 2, -hh / 2, w, hh);
    ctx.restore();
  }
  function select(id) {
    if (E.frameEdit && id !== E.frameEdit) frameEdit(null);
    if (E.msel) { E.msel = null; E.sel = id; panels.refresh(); draw(); return; }
    if (E.sel === id) return;
    E.sel = id; panels.refresh(); draw();
  }
  // Otomatik kayıt: her işlemden hemen sonra cihaza yazılır; küçük resim ve geri al geçmişi biraz sonra
  const emptyDesk = () => E.doc.desk && !E.doc.layers.length; // boş masa kaydedilmez, Son çalışmalar dolmasın
  let saveErrShown = false;
  const saver = createSaver({
    save: async () => { if (emptyDesk()) return; await saveProjectDoc(E.doc); E.dirty = false; },
    thumb: async () => {
      if (emptyDesk()) return;
      const t = await makeThumb(); await saveProjectThumb(E.doc.id, t);
      maybeAutoVersion(E.doc, t).catch(() => {}); // 10 dakikada bir eski hali sakla
    },
    onState: st => {
      showSaveState(st);
      if (st === 'error' && !saveErrShown) { saveErrShown = true; toast('Kaydedilemedi. Cihazda yer azalmış olabilir; Ayarlar › Depolama’dan yer açabilirsin.', { kind: 'bad', ms: 5000 }); }
      if (st === 'saved') saveErrShown = false;
    },
  });
  const saveHist = debounce(() => { if (!emptyDesk()) kv.set('histLast', histSnapshot(E.hist, E.doc.id, E.doc.updatedAt)).catch(() => {}); }, 1500);
  const persist = () => { if (E.destroyed && !E.dirty) return; saver.bump(); saveHist(); };
  persist.flush = () => { saveHist.flush(); return saver.flush(); };
  const saveEl = h('span', { class: 'save-st', id: 'save-state', 'aria-live': 'polite' });
  function showSaveState(st) {
    saveEl.className = 'save-st ' + st;
    const label = st === 'error' ? 'Kaydedilemedi' : st === 'saving' ? 'Kaydediliyor' : emptyDesk() ? '' : 'Kaydedildi';
    saveEl.title = label; saveEl.setAttribute('aria-label', label);
    saveEl.replaceChildren(...(label ? [icon(st === 'error' ? 'info' : 'check'), h('span', { class: 'save-tx' }, label)] : []));
  }
  async function makeThumb() {
    const s = 220 / Math.max(E.doc.w, E.doc.h);
    const c = renderToCanvas(E.doc, E.assets, Math.max(1, Math.round(E.doc.w * s)), Math.max(1, Math.round(E.doc.h * s)));
    return c.toDataURL('image/jpeg', 0.75);
  }
  function commit(key = null, { refresh = true } = {}) {
    if (E.doc.desk && E.doc.layers.length) { delete E.doc.desk; kv.set('session', { projectId: E.doc.id, clean: false }).catch(() => {}); }
    syncFollowers(E.doc); touch(E.doc);
    E.hist.push(E.doc, key);
    E.dirty = true; persist();
    updateUndo();
    if (refresh) panels.refresh(); else panels.refreshLayers();
    draw();
  }
  function updateUndo() { undoB.disabled = !E.hist.canUndo; redoB.disabled = !E.hist.canRedo; nameEl.replaceChildren(E.doc.name, h('small', {}, `${E.doc.w} × ${E.doc.h}`, saveEl)); }
  function applyState(d) {
    if (!d) return;
    E.doc = d; for (const L of d.layers) if (L.type === 'text') syncTextBox(L);
    if (E.sel && !findLayer(d, E.sel)) E.sel = null;
    if (E.msel) { for (const id of [...E.msel]) if (!findLayer(d, id)) E.msel.delete(id); if (!E.msel.size) E.msel = null; }
    E.dirty = true; persist(); updateUndo(); panels.refresh(); draw();
  }
  function undo() { if (!E.hist.canUndo) return; applyState(E.hist.undo()); toast('Geri alındı', { ms: 900 }); }
  function redo() { if (!E.hist.canRedo) return; applyState(E.hist.redo()); toast('Yinelendi', { ms: 900 }); }
  function patch(id, p, key) { const old = { size: findLayer(E.doc, id)?.size }; detachOnPatch(findLayer(E.doc, id), p); updateLayer(E.doc, id, p); const L = findLayer(E.doc, id); if (L && L.type === 'text') { syncTextBox(L); reflow(); } if (L && L.fit && ('w' in p || 'h' in p || 'fit' in p)) refit(L); matPatch(L, p, old); tsPatch(L, p); commit(key, { refresh: false }); }
  function livePatch(id, p) { const old = { size: findLayer(E.doc, id)?.size }; detachOnPatch(findLayer(E.doc, id), p); updateLayer(E.doc, id, p); const L = findLayer(E.doc, id); if (L && L.type === 'text') { syncTextBox(L); reflow(); } if (L && L.fit && ('w' in p || 'h' in p || 'fit' in p)) refit(L); matPatch(L, p, old); tsPatch(L, p); draw(); }
  // Materyal (rozet, etiket, balon…): yazı değişince gövde büyür, renk markaya bağlı kalır
  function matPatch(L, p, old) { if (L && (L.mat || L.mt) && onMaterialPatch(E.doc, L, p, old, textLayout)) for (const o of E.doc.layers) if (o.link && o.link === L.link && o.type === 'text') syncMatText(o); }
  function tsPatch(L, p) { if (L && L.link && (L.tset || L.ts) && onTextSetPatch(E.doc, L, p, textLayout)) invalidateTextCache(); }
  function syncMatText(o) { const lay = textLayout(o); o.h = Math.max(lay.height, o.size * 0.5); }
  // Şablondaki saran kutular ve alt alta dizilen yazılar: yazı değişince düzen kendini toplar
  function reflow() { if (E.doc.layers.some(L => L.hug || L.stack)) flowBoxes(E.doc, textLayout); }
  // Tuvalde elle taşıma/boyutlandırma sonrası: şablon bağlantısını kullanıcının yaptığına uydur
  function afterManual(L, kind, a) {
    if (!L) return;
    if (L.type === 'text' && L.tf) {
      if (kind === 'move' && a) { L.tf = { ...L.tf, left: L.tf.left + (L.x - a.x0), top: L.tf.top + (L.y - a.y0) }; }
      else if (kind !== 'move' && kind !== 'rotate') L.tf = null;
    }
    if (L.brandLogo) detachOnPatch(L, { x: L.x, y: L.y, w: L.w, h: L.h });
    if (L.stack && kind !== 'rotate') L.stack = null;
    if (L.hug && kind !== 'rotate') L.hug = null;
    if (L.cbox) {
      if (!L.cutShown && kind !== 'rotate') { L.userBox = true; L.cbox = [L.x - L.w / 2, L.y - L.h / 2, L.w, L.h]; }
      else if (kind === 'move' && a) L.cbox = [L.cbox[0] + L.x - a.x0, L.cbox[1] + L.y - a.y0, L.cbox[2], L.cbox[3]];
      else if (kind !== 'rotate') L.cbox = [L.x - L.w / 2, L.y - L.h / 2, L.w, L.h];
    }
    if (L.fit && L.assetId) refit(L);
    if ((L.mat || L.mt) && L.link && afterMaterialEdit(E.doc, L, kind, textLayout)) invalidateTextCache();
    if ((L.tset || L.ts) && L.link && afterTextSetEdit(E.doc, L, kind, textLayout)) invalidateTextCache();
  }
  function syncTextBox(L) {
    if (L.autoW !== false) { // kutu yazıya sarılsın (tek tıkla eklenen başlıklar için)
      const nat = textLayout({ ...L, w: 1e7 });
      L.w = Math.max(Math.ceil(Math.max(0, ...nat.lines.map(l => l.width)) + L.size * 0.12), L.size * 0.6);
    }
    const lay = textLayout(L); L.h = Math.max(lay.height, L.size * 0.5);
    if (lay.curve) L.w = Math.ceil(lay.curve.width + L.size * 0.1);
  }

  // ---------- Ekleme ----------
  function centerOfView() { const c = screenToDoc(E.view, (E.w - (E.cover?.r || 0)) / 2, (E.h - (E.cover?.b || 0)) / 2); return { x: clamp(c.x, 0, E.doc.w), y: clamp(c.y, 0, E.doc.h) }; }
  async function addPhoto(kind = 'photo') {
    const files = await pickFiles({ accept: kind === 'logo' ? 'image/png,image/svg+xml,image/webp,image/*' : 'image/*', multiple: kind !== 'logo' });
    return addPhotoFiles(files, kind);
  }
  // Fotoğrafları katman olarak koyar. Boş tuvale ilk fotoğraf gelince: masa boyutu, kilit, otomatik düzeltme.
  async function addPhotoFiles(files, kind = 'photo') {
    files = imageFiles(files);
    if (!files.length) return null;
    const wasEmpty = !E.doc.layers.length && kind !== 'logo';
    let last = null, first = null;
    for (const f of files.slice(0, 20)) {
      try {
        toast('Açılıyor: ' + f.name, { ms: 1200 });
        const a = await importImage(f, { kind });
        if (wasEmpty && !first && E.doc.desk && deskSizeId(app.settings) === 'photo') {
          const z = deskSize('photo', a); E.doc.w = z.w; E.doc.h = z.h; E.fitted = true;
        }
        const L = createImageLayer(E.doc, { assetId: a.id, natW: a.w, natH: a.h, name: kind === 'logo' ? 'Logo' : (f.name.replace(/\.[^.]+$/, '') || 'Fotoğraf').slice(0, 40), type: kind === 'logo' ? 'logo' : 'image' });
        L.name = uniqueName(E.doc, L.name);
        // Fotoğraflar yazıların altına girsin: en üstteki fotoğrafın üstüne, yazıların altına koy
        const idx = kind === 'logo' ? E.doc.layers.length : firstNonPhotoIndex();
        addLayer(E.doc, L, idx); last = L;
        if (wasEmpty && !first) {
          first = L;
          if (E.doc.desk) { const nm = f.name.replace(/\.[^.]+$/, '').slice(0, 60); if (nm) E.doc.name = nm; if (deskSizeId(app.settings) === 'photo') L.locked = true; }
          if (autoOnOpen(app.settings)) await autoFix(L);
        }
      } catch (e) { toast((e && e.message) || 'Dosya açılamadı', { kind: 'bad' }); }
    }
    if (files.length > 20) toast('İlk 20 fotoğraf alındı');
    if (last) { E.sel = first && files.length === 1 ? null : last.id; commit(); if (first) fit(); }
    return last;
  }
  // Otomatik düzeltme (Otomatik gücü ayarıyla; Düzenle ekranında değiştirilebilir ya da sıfırlanabilir)
  async function autoFix(L) {
    try {
      const a = assetCache.get(L.assetId); if (!a || !a.img) return;
      const dv = await import('./develop.js');
      const parts = await dv.autoParts();
      L.adjust = dv.compactAdjust(dv.autoFor(a.img, a.w, a.h, parts, {}, { strength: parts.strength }));
      L.autoOpened = true;
      toast(`Otomatik düzeltildi (%${parts.strength}). İstemezsen Düzenle › Sıfırla.`, { ms: 2600 });
    } catch (e) { console.warn('otomatik', e); }
  }
  function firstNonPhotoIndex() {
    let i = 0; while (i < E.doc.layers.length && E.doc.layers[i].type === 'image') i++; return i;
  }
  function addText(props = {}) {
    const c = centerOfView();
    const L = createTextLayer(E.doc, { x: c.x, y: c.y, ...props });
    L.name = uniqueName(E.doc, 'Yazı');
    ensureFont(L.font, L.weight).then(n => { if (n) { invalidateTextCache(); syncTextBox(L); draw(); } });
    syncTextBox(L);
    addLayer(E.doc, L); E.sel = L.id; commit();
    panels.editText(L, true);
  }
  function addShape(kind) {
    const c = centerOfView();
    const L = createShapeLayer(E.doc, kind, { x: c.x, y: c.y });
    L.name = uniqueName(E.doc, L.name);
    addLayer(E.doc, L); E.sel = L.id; commit();
  }
  function addHide(mode = 'blur') {
    const c = centerOfView(), m = Math.min(E.doc.w, E.doc.h);
    const L = createShapeLayer(E.doc, 'rect', { x: c.x, y: c.y, w: Math.round(m * 0.3), h: Math.round(m * 0.12), fill: { on: false, type: 'solid', color: '#000000' }, stroke: { on: false, color: '#ffffff', width: 0 }, hide: { mode, amount: Math.max(6, Math.round(m * 0.02)) } });
    L.name = uniqueName(E.doc, 'Gizleme');
    addLayer(E.doc, L); E.sel = L.id; commit();
    toast('Gizleme alanını plakanın ya da yüzün üstüne taşı', { ms: 2200 });
  }
  function openAdd() { return import('./addmenu.js').then(m => m.openAddMenu(api())); }
  function duplicate() {
    if (E.msel) return duplicateMulti();
    const L = selected(); if (!L) return;
    const mates = linkedOf(E.doc, L);
    const d = duplicateLayer(E.doc, L.id); if (!d) return;
    d.x += 24; d.y += 24;
    if (mates.length) { const ds = mates.map(o => { const c = duplicateLayer(E.doc, o.id); if (c) { c.x += 24; c.y += 24; } return c; }).filter(Boolean); relink([d, ...ds]); }
    E.sel = d.id; commit(); toast('Kopyalandı', { ms: 900 });
  }
  function unlinkSel() { const L = selected(); if (!L) return; if (unlink(E.doc, L)) { commit(); toast('Ayrıldı: artık her parça tek başına taşınır', { ms: 1800 }); panels.refresh(); } }
  async function del() { if (E.msel) { const ids = multiIds(); if (!ids.length) return; for (const id of ids) removeLayer(E.doc, id); E.msel = null; E.sel = null; commit(); toast(`${ids.length} öğe silindi. Geri almak için ⟲`, { ms: 1800 }); return; } const L = selected(); if (!L) return; for (const o of linkedOf(E.doc, L)) removeLayer(E.doc, o.id); removeLayer(E.doc, L.id); E.sel = null; commit(); toast('Silindi. Geri almak için ⟲', { ms: 1800 }); }
  function arrange(where) {
    const L = selected(); if (!L) return; const i = layerIndex(E.doc, L.id), n = E.doc.layers.length;
    const to = where === 'front' ? n - 1 : where === 'back' ? 0 : where === 'up' ? Math.min(n - 1, i + 1) : Math.max(0, i - 1);
    moveLayer(E.doc, L.id, to); commit();
  }
  function align(where) {
    if (E.msel) return alignSel(where);
    const L = selected(); if (!L) return;
    if (!L.link) return patch(L.id, alignToCanvas(L, E.doc, where));
    applyList(alignUnits(E.doc, [L.id], where, { to: 'canvas' }), 'move');
  }
  // ---------- Çoklu seçim ----------
  function startMulti(ids = E.sel ? [E.sel] : [], { quiet = false } = {}) {
    E.msel = new Set(expandIds(E.doc, ids));
    if (!E.sel || !E.msel.has(E.sel)) E.sel = [...E.msel][0] || null;
    panels.refresh(); draw();
    if (!quiet) toast('Çoklu seçim: dokunduğun öğeler seçime eklenir, tekrar dokunursan çıkar. Boş yerde parmağını sürükleyerek çerçeveyle seç.', { ms: 3200 });
  }
  function endMulti() { if (!E.msel) return; E.msel = null; panels.refresh(); draw(); }
  function multiIds() { return E.msel ? [...E.msel].filter(id => findLayer(E.doc, id)) : (E.sel ? expandIds(E.doc, [E.sel]) : []); }
  function selectAll() { startMulti(E.doc.layers.filter(L => L.visible !== false && !L.locked).map(L => L.id), { quiet: true }); }
  function applyList(list, kind) {
    if (!list.length) return false;
    for (const u of list) {
      const L = findLayer(E.doc, u.id); if (!L) continue;
      const a = { x0: L.x, y0: L.y }; const { id, ...rest } = u;
      Object.assign(L, rest);
      if (L.type === 'text') { if ('w' in rest && kind !== 'move') L.autoW = rest.autoW ?? L.autoW; syncTextBox(L); }
      if (L.fit && L.assetId && kind !== 'move') refit(L);
      afterManual(L, kind, a);
    }
    commit(); return true;
  }
  function alignSel(where) { const ids = multiIds(); if (ids.length) applyList(alignUnits(E.doc, ids, where), 'move'); }
  function distributeSel(axis) { const l = distributeUnits(E.doc, multiIds(), axis); if (!l.length) return toast('Eşit aralık için en az 3 öğe seç'); applyList(l, 'move'); }
  function matchSel(dim) { const l = matchSize(E.doc, multiIds(), dim); if (!l.length) return toast('Boyut eşitlemek için en az 2 öğe seç (ilk seçtiğin ölçü olur)'); applyList(l, 'transform'); }
  function groupSel() { if (!groupIds(E.doc, multiIds())) return toast('Gruplamak için en az 2 öğe seç'); commit(); toast('Gruplandı: artık birlikte taşınır, büyür ve döner. Ayırmak için Grubu çöz.', { ms: 2400 }); }
  function ungroupSel() { const n = ungroupIds(E.doc, multiIds()); if (!n) return toast('Seçimde grup yok'); commit(); toast('Grup çözüldü: her parça tek başına taşınır', { ms: 1800 }); }
  function duplicateMulti() {
    const ids = multiIds(); if (!ids.length) return;
    const groups = new Map(); const fresh = [];
    for (const id of ids) {
      const o = findLayer(E.doc, id); const c = duplicateLayer(E.doc, id); if (!c) continue;
      c.x = o.x + 24; c.y = o.y + 24; delete c.link; fresh.push(c.id);
      if (o.link) { if (!groups.has(o.link)) groups.set(o.link, []); groups.get(o.link).push(c); }
    }
    for (const g of groups.values()) if (g.length > 1) relink(g);
    E.msel = new Set(fresh); E.sel = fresh[0] || null; commit(); toast(`${fresh.length} öğe kopyalandı`, { ms: 1200 });
  }
  function partThumb(ids) {
    const b = selectionBox(E.doc, ids); if (!b || !b.w || !b.h) return null;
    const set = new Set(ids);
    const sub = { ...E.doc, w: Math.ceil(b.w), h: Math.ceil(b.h), bg: { color: '#000000', transparent: true }, layers: E.doc.layers.filter(L => set.has(L.id)).map(L => ({ ...L, x: L.x - b.x0, y: L.y - b.y0 })) };
    const s = 160 / Math.max(sub.w, sub.h);
    try { return renderToCanvas(sub, E.assets, Math.max(1, Math.round(sub.w * s)), Math.max(1, Math.round(sub.h * s))).toDataURL('image/png'); } catch { return null; }
  }
  async function savePartSel() {
    const ids = multiIds(); if (!ids.length) return toast('Önce kaydedilecek öğeyi seç');
    const { makePart, savePart } = await import('../core/userparts.js');
    const first = ids.map(id => findLayer(E.doc, id)).find(L => L && L.type === 'text');
    const name = await promptBox('Parçanın adı (Ekle › Parçalarım’da görünür)', (first?.text || 'Parçam').replace(/\s+/g, ' ').slice(0, 30));
    if (name === null) return;
    const rec = makePart(E.doc, ids, { label: name, thumb: partThumb(ids) });
    if (!rec) return;
    try { await savePart(rec); toast('Parçalarım’a kaydedildi. Ekle menüsünden her işte tek dokunuşla koyabilirsin.', { ms: 2600 }); } catch (e) { toast(e.message || 'Kaydedilemedi', { kind: 'bad' }); }
  }
  async function placePartById(part) {
    const { placePart } = await import('../core/userparts.js');
    const c = centerOfView();
    const ls = placePart(E.doc, part, { x: c.x, y: c.y });
    for (const L of ls) { L.name = uniqueName(E.doc, L.name || 'Parça'); addLayer(E.doc, L); if (L.type === 'text') { ensureFont(L.font, L.weight).then(n => { if (n) { invalidateTextCache(); syncTextBox(L); draw(); } }); syncTextBox(L); } }
    E.msel = null; E.sel = ls[ls.length - 1]?.id || null; commit();
  }
  function nudge(dx, dy) {
    if (E.msel) { const ids = multiIds().filter(id => !findLayer(E.doc, id).locked); for (const id of ids) { const o = findLayer(E.doc, id); o.x += dx; o.y += dy; } if (ids.length) commit('nudge'); return; }
    const L = selected(); if (!L || L.locked) return; for (const o of linkedOf(E.doc, L)) updateLayer(E.doc, o.id, { x: o.x + dx, y: o.y + dy }); patch(L.id, { x: L.x + dx, y: L.y + dy }, 'nudge'); }
  // Bağlı katmanlar (etiket arka planı + yazısı, ikon + bilgi) birlikte büyüsün/dönsün
  function followMates(a, L) {
    if (!a?.pstart?.length) return;
    for (const u of followTransform(a.before, L, a.pstart)) {
      const o = findLayer(E.doc, u.id); if (!o) continue;
      Object.assign(o, u);
      if (o.type === 'text') { if ('w' in u) o.autoW = false; syncTextBox(o); }
      if (o.fit && o.assetId) refit(o);
    }
  }
  async function rename() { const n = await promptBox('Çalışmanın adı', E.doc.name); if (n) { E.doc.name = n.slice(0, 80); commit(); } }
  async function openExport() {
    await flush();
    const go = (id, then) => { select(id); then && then(findLayer(E.doc, id)); };
    app.openExport(E.doc, {
      patch: (id, p) => { patch(id, p, 'precheck'); },
      select: id => go(id),
      edit: id => go(id, L => L && L.type === 'text' && panels.editText(L, false)),
      del: id => { E.sel = id; del(); },
      fill: () => E.api.fillEmptySlots(),
      addLogo: () => addPhoto('logo'),
    });
  }
  async function openBrand() { const { openBrandSheet } = await import('./brandsheet.js'); return openBrandSheet(app, E.api); }
  async function flush() { if (emptyDesk()) return; try { await persist.flush(); await saveProject(E.doc, await makeThumb()); E.dirty = false; showSaveState('saved'); } catch {} }
  async function close() { await flush(); destroy(); app.openStart(); }

  // ---------- Dokunma ve fare ----------
  const pt = e => { const r = cv.getBoundingClientRect(); return { sx: e.clientX - r.left, sy: e.clientY - r.top }; };
  cv.addEventListener('pointerdown', onDown);
  cv.addEventListener('pointermove', onMove);
  cv.addEventListener('pointerup', onUp);
  cv.addEventListener('pointercancel', onUp);
  cv.addEventListener('lostpointercapture', e => { if (E.pointers.has(e.pointerId)) onUp(e); });
  cv.addEventListener('wheel', onWheel, { passive: false });
  // iOS Safari'nin kendi yakınlaştırma hareketini engelle
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) stage.addEventListener(t, e => e.preventDefault());

  function onDown(e) {
    cv.setPointerCapture(e.pointerId);
    const p = pt(e); E.pointers.set(e.pointerId, p);
    if (e.pointerType === 'touch') {
      if (E.pointers.size === 2) E.ftap = { t: performance.now(), n: 2, starts: new Map([...E.pointers].map(([k, v]) => [k, { ...v }])), drift: 0 };
      else if (E.pointers.size > 2 && E.ftap) { E.ftap.n = Math.max(E.ftap.n, E.pointers.size); E.ftap.starts.set(e.pointerId, { ...p }); }
    }
    if (E.pointers.size === 2) return startTwo();
    if (E.pointers.size > 2) return;
    const d = screenToDoc(E.view, p.sx, p.sy);
    const L = selected();
    E.down = { ...p, t: performance.now(), d };
    if (E.frameEdit) {
      const F = findLayer(E.doc, E.frameEdit);
      if (F && pointInLayer(F, d.x, d.y, px(14))) { E.act = { type: 'fpan', id: F.id, d0: d, fit0: { ...F.fit }, moved: false }; return; }
      frameEdit(null);
    }
    if ((E.msel || e.shiftKey) && multiDown(e, p, d)) return;
    if (L && !L.locked) {
      const hk = hitHandle(L, d.x, d.y, px(HANDLE_R_PX), px(ROT_OFFSET_PX));
      if (hk && (visibleHandles(L).includes(hk))) {
        if (hk === 'rot') E.act = { type: 'rotate', id: L.id, a0: angleFrom(L, d.x, d.y), r0: L.rot, before: clone(L), pstart: clone(linkedOf(E.doc, L)) };
        else E.act = { type: 'resize', id: L.id, handle: hk, start: clone(L), before: clone(L), pstart: clone(linkedOf(E.doc, L)) };
        return;
      }
    }
    // Seçili katmanın içine basıldıysa (üstünde başka katman olsa bile) onu taşı
    let target = L && pointInLayer(L, d.x, d.y, px(4)) ? L : hitTest(E.doc, d.x, d.y, { pad: px(4) });
    if (target) {
      if (target.id !== E.sel) select(target.id);
      const mates = linkedOf(E.doc, target);
      E.act = target.locked ? { type: 'pan', ...p, ox: E.view.ox, oy: E.view.oy } : { type: 'move', id: target.id, d0: d, x0: target.x, y0: target.y, moved: false, mates: mates.map(o => ({ id: o.id, x0: o.x, y0: o.y })), targets: snapTargets(E.doc, [target.id, ...mates.map(o => o.id)]) };
    } else {
      E.act = { type: 'pan', ...p, ox: E.view.ox, oy: E.view.oy, deselect: true };
    }
  }
  function multiDown(e, p, d) {
    if (!E.msel) startMulti(E.sel ? [E.sel] : [], { quiet: true });
    const target = hitTest(E.doc, d.x, d.y, { pad: px(4) });
    if (!target) { E.act = { type: 'marquee', d0: d, d1: d }; draw(); return true; }
    const was = E.msel.has(target.id);
    if (!was) { for (const id of expandIds(E.doc, [target.id])) E.msel.add(id); E.sel = target.id; panels.refresh(); }
    const ids = [...E.msel];
    if (target.locked) { E.act = { type: 'pan', ...p, ox: E.view.ox, oy: E.view.oy, multi: true, toggle: target.id, toggleOff: was }; draw(); return true; }
    const others = ids.filter(id => id !== target.id).map(id => findLayer(E.doc, id)).filter(o => o && !o.locked);
    E.act = { type: 'move', id: target.id, d0: d, x0: target.x, y0: target.y, moved: false, multi: true, toggleOff: was, box0: selectionBox(E.doc, ids), mates: others.map(o => ({ id: o.id, x0: o.x, y0: o.y })), targets: snapTargets(E.doc, ids) };
    draw(); return true;
  }
  function multiToggleOff(id) {
    for (const x of expandIds(E.doc, [id])) E.msel.delete(x);
    if (!E.msel.has(E.sel)) E.sel = [...E.msel][0] || null;
    panels.refresh();
  }
  function onMove(e) {
    if (!E.pointers.has(e.pointerId)) return;
    const p = pt(e); E.pointers.set(e.pointerId, p);
    if (E.ftap) E.ftap.drift = Math.max(E.ftap.drift, maxDrift(E.ftap.starts, E.pointers));
    if (E.pointers.size >= 2) return moveTwo();
    const a = E.act; if (!a) return;
    const d = screenToDoc(E.view, p.sx, p.sy);
    const far = E.down && Math.hypot(p.sx - E.down.sx, p.sy - E.down.sy) > 5;
    if (a.type === 'fpan') {
      if (!far && !a.moved) return;
      a.moved = true;
      const L = findLayer(E.doc, a.id); if (!L) return;
      const q = toLocal(L, d.x - a.d0.x, d.y - a.d0.y);
      L.fit = panFit(a.fit0, L.natW, L.natH, Math.abs(L.w), Math.abs(L.h), q.x / Math.abs(L.w), q.y / Math.abs(L.h)); refit(L);
      draw(); return;
    }
    if (a.type === 'move') {
      if (!far && !a.moved) return;
      a.moved = true;
      const L = findLayer(E.doc, a.id); if (!L) return;
      let nx = a.x0 + (d.x - a.d0.x), ny = a.y0 + (d.y - a.d0.y);
      if (L.warp) ({ x: nx, y: ny } = slideInPlane(L.warp, a.x0, a.y0, d.x - a.d0.x, d.y - a.d0.y));
      E.guides = [];
      if (E.snap && !e.altKey && !L.warp) {
        const b = a.multi && a.box0 ? (q => ({ x0: q.x0 + nx - a.x0, x1: q.x1 + nx - a.x0, cx: q.cx + nx - a.x0, y0: q.y0 + ny - a.y0, y1: q.y1 + ny - a.y0, cy: q.cy + ny - a.y0 }))(a.box0) : aabb({ ...L, x: nx, y: ny });
        const s = snapBox(b, a.targets, px(7));
        nx += s.dx; ny += s.dy; E.guides = s.guides;
      }
      L.x = nx; L.y = ny;
      for (const m of a.mates || []) { const o = findLayer(E.doc, m.id); if (o) { o.x = m.x0 + (nx - a.x0); o.y = m.y0 + (ny - a.y0); } }
      draw();
    } else if (a.type === 'resize') {
      const L = findLayer(E.doc, a.id); if (!L) return;
      const st = a.start; const corner = a.handle.length === 2;
      const keep = L.type === 'text' ? corner : (L.type === 'image' || L.type === 'logo') && !L.fit ? (corner !== !!e.shiftKey) : !!e.shiftKey;
      const r = resizeFromHandle(st, a.handle, d.x, d.y, { keepAspect: keep, fromCenter: e.altKey, minSize: px(12) });
      if (L.type === 'text') {
        if (corner) { const k = r.w / st.w; L.size = Math.max(4, st.size * k); L.w = r.w; }
        else { L.w = r.w; L.autoW = false; }
        syncTextBox(L);
        // yüksekliği yeni düzene göre hesapla, tutulan kenar sabit kalsın
        L.x = r.x; L.y = r.y;
      } else { L.x = r.x; L.y = r.y; L.w = r.w; L.h = r.h; if (L.fit && L.assetId) refit(L); }
      followMates(a, L);
      draw();
    } else if (a.type === 'rotate') {
      const L = findLayer(E.doc, a.id); if (!L) return;
      let r = normAngle(a.r0 + angleFrom(L, d.x, d.y) - a.a0);
      if (!e.shiftKey) r = snapAngle(r, 45, 4); else r = Math.round(r / 15) * 15;
      L.rot = r; followMates(a, L); draw();
    } else if (a.type === 'marquee') {
      a.d1 = d; draw();
    } else if (a.type === 'pan') {
      if (!far && !a.panning) return;
      a.panning = true;
      E.view = { ...E.view, ox: a.ox + (p.sx - a.sx), oy: a.oy + (p.sy - a.sy) }; E.fitted = false; draw();
    }
  }
  function onUp(e) {
    const p = E.pointers.get(e.pointerId);
    E.pointers.delete(e.pointerId);
    try { cv.releasePointerCapture(e.pointerId); } catch {}
    if (E.act && E.act.two) { if (E.pointers.size === 0) endTwo(); return; }
    const a = E.act; E.act = null; E.guides = [];
    if (!a) return draw();
    const tap = E.down && p && Math.hypot(p.sx - E.down.sx, p.sy - E.down.sy) < 8 && performance.now() - E.down.t < 400;
    if (a.type === 'fpan') {
      const L = findLayer(E.doc, a.id);
      if (a.moved && L) { L.fitOwn = true; commit('fit' + a.id); panels.refresh(); }
      else if (tap && L) { const now = performance.now(); if (E.lastTap && now - E.lastTap.t < 380 && E.lastTap.id === L.id) { E.lastTap = null; frameEdit(null); } else E.lastTap = { t: now, sx: p.sx, sy: p.sy, id: L.id }; }
      return draw();
    }
    if (a.type === 'move' && a.moved) { afterManual(findLayer(E.doc, a.id), 'move', a); for (const m of a.mates || []) { const o = findLayer(E.doc, m.id); afterManual(o, 'move', { x0: m.x0, y0: m.y0 }); } commit('move-' + a.id); }
    else if (a.type === 'resize' || a.type === 'rotate') { afterManual(findLayer(E.doc, a.id), a.type); commit(a.type + a.id); }
    else if (a.type === 'pan' && a.deselect && tap) select(null);
    if (a.multi && tap && a.toggleOff) multiToggleOff(a.toggle || a.id);
    if (a.type === 'marquee' && !tap) { for (const id of expandIds(E.doc, idsInRect(E.doc, { x0: a.d0.x, y0: a.d0.y, x1: a.d1.x, y1: a.d1.y }))) E.msel.add(id); if (!E.sel || !E.msel.has(E.sel)) E.sel = [...E.msel][0] || null; panels.refresh(); }
    if (tap && !a.multi && (a.type === 'move' || a.type === 'pan')) {
      const now = performance.now();
      const L = selected();
      if (L && E.lastTap && now - E.lastTap.t < 380 && Math.hypot(p.sx - E.lastTap.sx, p.sy - E.lastTap.sy) < 30 && E.lastTap.id === L.id) {
        E.lastTap = null;
        if (L.type === 'text') panels.editText(L);
        else if ((L.slot && !L.assetId) || (L.brandLogo && !L.assetId)) api().replaceImage();
        else if (framable(L)) frameEdit(L.id);
        else panels.showTab('props', true);
      } else E.lastTap = { t: now, sx: p.sx, sy: p.sy, id: L?.id };
    }
    draw();
  }
  // İki parmak: seçili katmanın üstünde başladıysa katmanı büyüt/döndür, değilse görünümü yakınlaştır
  function startTwo() {
    const [a, b] = [...E.pointers.values()];
    const mid = { sx: (a.sx + b.sx) / 2, sy: (a.sy + b.sy) / 2 };
    const dist = Math.hypot(a.sx - b.sx, a.sy - b.sy), ang = Math.atan2(b.sy - a.sy, b.sx - a.sx);
    const L = selected(); const prev = E.act;
    if (E.frameEdit && L && L.id === E.frameEdit) {
      if (prev && prev.type === 'fpan') { L.fit = { ...prev.fit0 }; refit(L); }
      E.act = { type: 'fzoom', two: true, id: L.id, dist, mid, fit0: { ...L.fit }, hideHandles: true };
      return;
    }
    const onLayer = !E.msel && L && !L.locked && prev && prev.type === 'move' && prev.id === L.id;
    if (onLayer) {
      const st = findLayer(E.doc, prev.id);
      // ilk parmağın yaptığı küçük kaymayı geri al
      st.x = prev.x0; st.y = prev.y0;
      E.act = { type: 'ltransform', two: true, id: L.id, dist, ang, mid, start: clone(st), hideHandles: true, before: clone(st), pstart: clone(linkedOf(E.doc, st)) };
    } else E.act = { type: 'pinch', two: true, dist, mid, view: { ...E.view } };
  }
  function moveTwo() {
    const a = E.act; if (!a || !a.two) return;
    const [p, q] = [...E.pointers.values()];
    const mid = { sx: (p.sx + q.sx) / 2, sy: (p.sy + q.sy) / 2 };
    const dist = Math.max(10, Math.hypot(p.sx - q.sx, p.sy - q.sy)), ang = Math.atan2(q.sy - p.sy, q.sx - p.sx);
    if (a.type === 'fzoom') {
      const L = findLayer(E.doc, a.id); if (!L) return;
      const W = Math.abs(L.w), H = Math.abs(L.h);
      const f0 = framePt(L, screenToDoc(E.view, a.mid.sx, a.mid.sy));
      let f = zoomFit(a.fit0, L.natW, L.natH, W, H, dist / a.dist, f0.ax, f0.ay);
      const q = toLocal(L, (mid.sx - a.mid.sx) / E.view.zoom, (mid.sy - a.mid.sy) / E.view.zoom);
      f = panFit(f, L.natW, L.natH, W, H, q.x / W, q.y / H);
      L.fit = f; refit(L); draw(); return;
    }
    if (a.type === 'pinch') {
      let v = zoomAt(a.view, a.mid.sx, a.mid.sy, dist / a.dist, 0.03, 24);
      v = { ...v, ox: v.ox + (mid.sx - a.mid.sx), oy: v.oy + (mid.sy - a.mid.sy) };
      E.view = v; E.fitted = false; draw();
    } else if (a.type === 'ltransform') {
      const L = findLayer(E.doc, a.id); if (!L) return;
      const k = dist / a.dist; const st = a.start;
      L.w = Math.max(4, st.w * k); L.h = Math.max(4, st.h * k);
      if (L.type === 'text') { L.size = Math.max(4, st.size * k); syncTextBox(L); }
      let r = st.rot + ((ang - a.ang) * 180) / Math.PI;
      L.rot = snapAngle(normAngle(r), 45, 3);
      L.x = st.x + (mid.sx - a.mid.sx) / E.view.zoom; L.y = st.y + (mid.sy - a.mid.sy) / E.view.zoom;
      if (L.fit && L.assetId) refit(L);
      followMates(a, L);
      draw();
    }
  }
  function endTwo() {
    const a = E.act; E.act = null;
    const ft = E.ftap; E.ftap = null;
    const tapAct = ft ? fingerTapAction({ n: ft.n, ms: performance.now() - ft.t, move: ft.drift }) : null;
    if (tapAct) {
      // dokunuş: iki parmağın yaptığı minik değişikliği bırak, geri al / yinele
      if (a && a.type === 'ltransform') { const L = findLayer(E.doc, a.id); if (L) Object.assign(L, clone(a.before)); }
      else if (a && a.type === 'fzoom') { const L = findLayer(E.doc, a.id); if (L) { L.fit = { ...a.fit0 }; refit(L); } }
      else if (a && a.type === 'pinch') E.view = { ...a.view };
      if (tapAct === 'undo') undo(); else redo();
      toast(tapAct === 'undo' ? 'Geri alındı (iki parmak dokunuşu)' : 'Yinelendi (üç parmak dokunuşu)', { ms: 900 });
      return draw();
    }
    if (a && a.type === 'ltransform') { afterManual(findLayer(E.doc, a.id), 'transform'); commit('lt' + a.id); }
    if (a && a.type === 'fzoom') { const L = findLayer(E.doc, a.id); if (L) { L.fitOwn = true; commit('fit' + a.id); panels.refresh(); } }
    draw();
  }
  function onWheel(e) {
    e.preventDefault();
    const p = pt(e);
    if (E.frameEdit) {
      const L = findLayer(E.doc, E.frameEdit), d = screenToDoc(E.view, p.sx, p.sy);
      if (L && pointInLayer(L, d.x, d.y, 0)) {
        const f0 = framePt(L, d);
        L.fit = zoomFit(L.fit, L.natW, L.natH, Math.abs(L.w), Math.abs(L.h), Math.exp(-(e.deltaY || 0) * 0.004), f0.ax, f0.ay); refit(L); L.fitOwn = true;
        draw(); clearTimeout(E.wheelT); E.wheelT = setTimeout(() => commit('fit' + L.id), 300); return;
      }
    }
    if (e.ctrlKey || e.metaKey) E.view = zoomAt(E.view, p.sx, p.sy, Math.exp(-e.deltaY * 0.01), 0.03, 24);
    else E.view = { ...E.view, ox: E.view.ox - e.deltaX, oy: E.view.oy - e.deltaY };
    E.fitted = false; draw();
  }

  // ---------- Klavye (iPad klavyesi / bilgisayar) ----------
  const KEY_ACTIONS = {
    undo: () => undo(), redo: () => redo(), duplicate: () => duplicate(), fit: () => fit(), export: () => openExport(),
    save: () => { flush(); toast('Kaydedildi. Zaten her değişiklik kendiliğinden kaydediliyor.'); },
    add: () => openAdd(), text: () => addText(), shape: () => panels.openShapePicker(), photo: () => addPhoto(), hide: () => addHide('blur'),
    develop: () => toolFns.develop(), advanced: () => toolFns.advanced(), night: () => toolFns.night(), weather: () => toolFns.weather(), layers: () => panels.showTab('layers', true), finder: () => app.openFinder(),
    zoomIn: () => { E.view = zoomAt(E.view, E.w / 2, E.h / 2, 1.25); E.fitted = false; draw(); },
    zoomOut: () => { E.view = zoomAt(E.view, E.w / 2, E.h / 2, 0.8); E.fitted = false; draw(); },
    zones: () => zonesB.click(),
  };
  // ⌘ (ya da Ctrl) basılı tutunca kısayol listesi
  let keysT = 0;
  const hideKeys = () => { clearTimeout(keysT); keysT = 0; document.getElementById('keys-ov')?.remove(); };
  function showKeys() {
    hideKeys();
    const list = shortcutList(app.settings);
    const ov = h('div', { class: 'keys-ov', id: 'keys-ov', onclick: hideKeys },
      h('div', { class: 'keys-card' }, h('h3', {}, 'Klavye kısayolları'),
        h('div', { class: 'keys-grid' }, list.map(s => h('div', { class: 'keys-row' }, h('span', {}, s.label), h('kbd', {}, prettyKey(s.key))))),
        h('div', { class: 'tiny' }, 'Tuşları Ayarlar › Klavye kısayolları’ndan değiştirebilirsin. ⌘ yerine Ctrl da olur.')));
    document.body.append(ov);
  }
  const onKeyUp = e => { if (e.key === 'Meta' || e.key === 'Control') { if (keysT) { clearTimeout(keysT); keysT = 0; } else document.getElementById('keys-ov') && setTimeout(hideKeys, 0); } };
  function onKey(e) {
    if (E.destroyed) return;
    if ((e.key === 'Meta' || e.key === 'Control') && !e.repeat) { clearTimeout(keysT); keysT = setTimeout(() => { keysT = 0; showKeys(); }, 650); return; }
    if (keysT) { clearTimeout(keysT); keysT = 0; }
    if (document.getElementById('keys-ov')) { hideKeys(); if (e.key === 'Escape') return; }
    const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (document.querySelector('.sheet-wrap:not(.ed-sheet), .modal-wrap, .savebox, .ex, .consent')) return;
    const mod = e.metaKey || e.ctrlKey; const k = e.key.toLowerCase();
    if (k === 'escape' && document.querySelector('.sheet-wrap.ed-sheet')) return; // önce açık paneli kapatsın
    if (e.key === '?' && !mod) { e.preventDefault(); showKeys(); return; }
    const act = shortcutMap(app.settings).get(keyName(e)) || (mod && k === 'y' ? 'redo' : null);
    if (act && KEY_ACTIONS[act]) { e.preventDefault(); KEY_ACTIONS[act](); return; }
    if (k === 'backspace' || k === 'delete') { e.preventDefault(); del(); }
    else if (k === 'escape') { if (E.frameEdit) frameEdit(null); else if (E.msel) endMulti(); else select(null); }
    else if (mod && k === 'a') { e.preventDefault(); selectAll(); }
    else if (mod && k === 'g') { e.preventDefault(); if (e.shiftKey) ungroupSel(); else groupSel(); }
    else if (k.startsWith('arrow')) {
      e.preventDefault(); const s = e.shiftKey ? 10 : 1;
      nudge(k === 'arrowleft' ? -s : k === 'arrowright' ? s : 0, k === 'arrowup' ? -s : k === 'arrowdown' ? s : 0);
    }
  }
  document.addEventListener('keydown', onKey); document.addEventListener('keyup', onKeyUp);

  // Uygulama arka plana atılırsa veya kapanırsa hemen kaydet
  const onHide = e => { if (e?.type === 'pagehide' || document.visibilityState === 'hidden') persist.flush(); };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', onHide);
  const ro = new ResizeObserver(() => resize()); ro.observe(stage);
  const onFonts = () => { invalidateTextCache(); for (const L of E.doc.layers) if (L.type === 'text') syncTextBox(L); draw(); };
  document.fonts?.addEventListener?.('loadingdone', onFonts);

  function destroy() {
    if (E.destroyed) return;
    if (app._cleanup) app._cleanup = null;
    persist.flush(); saver.close();
    E.destroyed = true; ro.disconnect(); setEyedropper(null); window.removeEventListener('layerline:sheet', onSheet); window.removeEventListener('layerline:redraw', onRedraw3d);
    document.querySelectorAll('.sheet-wrap.ed-sheet, #eyedrop-ov').forEach(w => w.remove()); document.body.classList.remove('eyedropping'); // açık panel eski çalışmaya bağlı kalmasın
    document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKeyUp); hideKeys(); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', onHide);
    document.fonts?.removeEventListener?.('loadingdone', onFonts);
    unregisterCommands('editor');
    if (!E.doc.desk) kv.set('session', { projectId: E.doc.id, clean: true }).catch(() => {});
  }

  function api() {
    return {
      get doc() { return E.doc; }, get view() { return { ...E.view, w: E.w, h: E.h, cover: { ...E.cover } }; }, selected, select, commit, patch, livePatch, draw, undo, redo, addText, addShape, addHide, addPhoto, duplicate, del, unlinkSel, openAdd: () => openAdd(), arrange, align, center: () => centerOfView(), openMaterials: o => import('./materials.js').then(m => m.openMaterials(api(), o)), openTextSets: o => import('./textsets.js').then(m => m.openTextSets(api(), o)),
      get multi() { return E.msel ? multiIds() : null; }, startMulti, endMulti, selectAll, alignSel, distributeSel, matchSel, groupSel, ungroupSel, savePartSel, placePart: p => placePartById(p),
      syncTextBox, fit, openExport, rename, flush, refreshFonts: () => onFonts(), addPhotoFiles, frameEdit, get framing() { return E.frameEdit || null; },
      replaceImage: async () => {
        const L = selected(); if (!L || !(L.type === 'image' || L.type === 'logo')) return;
        const [f] = await pickFiles({ accept: 'image/*' }); if (!f) return;
        let a;
        try { toast('Açılıyor: ' + f.name, { ms: 1000 }); a = await importImage(f, { kind: L.type === 'logo' ? 'logo' : 'photo' }); } catch (e) { return toast(e.message || 'Dosya açılamadı', { kind: 'bad' }); }
        if (L.type === 'logo') {
          const bw = L.brandLogo && L.logoBox ? L.logoBox.b[2] : L.w, bh = L.brandLogo && L.logoBox ? L.logoBox.b[3] : L.h;
          const k = Math.min(bw / a.w, bh / a.h);
          patch(L.id, { assetId: a.id, natW: a.w, natH: a.h, crop: { x: 0, y: 0, w: 1, h: 1 }, w: a.w * k, h: a.h * k, wm: null, visible: true });
          return;
        }
        if (L.fit) { detachOnPatch(L, { assetId: a.id }); fillSlot(L, { id: a.id, w: a.w, h: a.h }); commit(); toast('Fotoğraf yerleşti. Kaydırmak ve yakınlaştırmak için Ayarlar › Çerçeve.', { ms: 2600 }); return; }
        // fotoğraf: kutu aynı kalsın, yeni fotoğraf kutuyu doldursun (kırpma bozmadan)
        const boxA = L.w / L.h, imgA = a.w / a.h;
        const crop = imgA > boxA ? { w: boxA / imgA, h: 1 } : { w: 1, h: imgA / boxA };
        crop.x = (1 - crop.w) / 2; crop.y = (1 - crop.h) / 2;
        patch(L.id, { assetId: a.id, natW: a.w, natH: a.h, crop });
      },
      fillEmptySlots: async () => {
        const slots = emptySlots(E.doc); if (!slots.length) return toast('Boş fotoğraf alanı yok');
        const files = await pickFiles({ accept: 'image/*', multiple: true }); if (!files.length) return;
        let i = 0;
        for (const f of files) { if (i >= slots.length) break; try { const a = await importImage(f); fillSlot(slots[i], { id: a.id, w: a.w, h: a.h }); i++; } catch (e) { toast(e.message || 'Dosya açılamadı', { kind: 'bad' }); } }
        commit(); toast(`${i} fotoğraf yerleşti`);
      },
      openBrand: () => openBrand(),
      resizeDoc: (w, hh, scale, anchor = 'center') => { import('../core/doc.js').then(m => { m.resizeCanvas(E.doc, w, hh, { scaleContent: scale, anchor }); commit(); fit(); panels.refresh(); }); },
    };
  }

  // Nerede bulurum? komutları: editör açıkken çalışanlar
  registerCommands('editor', {
    'all-tools': () => tools.querySelector('#tool-all')?.click(),
    'add-text': () => addText(), 'add-photo': () => addPhoto(), 'add-logo': () => addPhoto('logo'),
    'phrases': async () => {
      const L = selected(); if (L && L.type === 'text') { panels.editText(L, false); setTimeout(() => document.getElementById('txt-phrases')?.click(), 250); return; }
      const [{ openPhraseBank }, { getClient }] = await Promise.all([import('./phrasebank.js'), import('../core/clients.js')]);
      const cl = E.doc.clientId ? await getClient(E.doc.clientId) : null;
      openPhraseBank({ sector: phraseSector(cl), title: 'Cümle bankası', onPick: t => addText({ text: t }) });
    },
    'numfmt': async () => {
      const { formatText } = await import('../core/numfmt.js');
      let n = 0;
      for (const L of E.doc.layers) if (L.type === 'text' && L.text) { const r = formatText(L.text); if (r.changes) { L.text = r.text; syncTextBox(L); n += r.changes; } }
      if (n) { invalidateTextCache(); commit('numfmt'); toast(`${n} yer düzeltildi`); } else toast('Biçimlenecek fiyat ya da ölçü bulunamadı');
    },
    'add-menu': () => openAdd(), 'add-sticker': () => openAdd(), 'add-materials': () => import('./materials.js').then(m => m.openMaterials(api())), 'add-textsets': () => import('./textsets.js').then(m => m.openTextSets(api())), 'add-contact': () => openAdd(), 'unlink': () => unlinkSel(), 'add-rect': () => addShape('rect'), 'add-ellipse': () => addShape('ellipse'), 'add-line': () => addShape('line'), 'add-star': () => addShape('star'), 'add-arrow': () => addShape('arrow'), 'add-triangle': () => addShape('triangle'),
    'undo': () => undo(), 'redo': () => redo(), 'duplicate': () => duplicate(), 'delete': () => del(),
    'layers': () => panels.showTab('layers', true), 'canvas-size': () => { select(null); panels.showTab('props', true); panels.focus('canvas-size'); },
    'bg-color': () => { select(null); panels.showTab('props', true); panels.focus('bg'); },
    'zones': () => { zonesB.click(); }, 'grid': () => gridB.click(), 'fit': () => fit(), 'zen': () => zenB.click(),
    'export': () => openExport(), 'watermark': () => openExport(), 'rename': () => rename(),
    'export-sizes': () => { openExport(); import('./exportpro.js').then(m => m.afterOpen('ex-allsizes')); }, 'export-zoom': () => { openExport(); import('./exportpro.js').then(m => m.afterOpen('ex-zoom')); }, 'export-sharpen': () => { openExport(); import('./exportpro.js').then(m => m.afterOpen('ex-sharp-h')); },
    'blend': () => panels.focusLayerSetting('blend'), 'opacity': () => panels.focusLayerSetting('opacity'),
    'font': () => panels.focusLayerSetting('font'), 'text-shadow': () => panels.focusLayerSetting('shadow'), 'text-stroke': () => panels.focusLayerSetting('stroke'), 'text-curve': () => panels.focusLayerSetting('font'),
    'align': () => panels.focusLayerSetting('align'), 'resize': () => panels.focusLayerSetting('size'), 'rotate': () => panels.focusLayerSetting('size'), 'flip': () => panels.focusLayerSetting('flip'), 'lock': () => panels.focusLayerSetting('lock'),
    'brand': () => openBrand(), 'other-sizes': () => openBrand().then(() => setTimeout(() => document.getElementById('brand-sizes')?.scrollIntoView({ behavior: 'smooth' }), 300)), 'fill-photo': () => E.api.fillEmptySlots(), 'save-template': async () => { const [{ saveAsTemplate }, { getClient }] = await Promise.all([import('./brandsheet.js'), import('../core/clients.js')]); saveAsTemplate(E.api, await getClient(E.doc.clientId)); },
    ...Object.fromEntries([['rich-text', 'rich'], ['text-on-path', 'path'], ['text-pill', 'look'], ['text-mask', 'look'], ['text-multistroke', 'look'], ['text-fit', 'layout']].map(([c, t]) => [c, () => import('./textpro.js').then(m => m.runTextPro(api(), t))])), 'draw-shapes': () => toolFns.draw(), 'draw-symmetry': () => toolFns.draw(), 'draw-vector': () => toolFns.draw(), 'draw-brushes': () => toolFns.draw(), // yazı/çizim motoru
    'draw': () => toolFns.draw(), 'night': () => toolFns.night(), 'weather': () => toolFns.weather(), 'behind': () => toolFns.behind(), 'versions': () => toolFns.versions(), 'calendar': () => toolFns.calendar(),
    'heal': () => toolFns.advanced('erase'), 'smart-fill': () => import('./fill.js').then(m => m.openSmartFill(api())), 'expand-canvas': () => import('./fill.js').then(m => m.openExpand(api())), 'remove-bg': () => toolFns.advanced('cutout'), 'color-key': () => import('./layerphoto.js').then(m => m.colorKeyLayer(api())), 'person-pick': () => import('./layerphoto.js').then(m => m.pickPersonForLayer(api(), app)), 'denoise': () => toolFns.advanced('denoise'), 'dehaze': () => toolFns.advanced('dehaze'),
    'window-balance': () => toolFns.advanced('window'), 'grass': () => toolFns.advanced('grass'), 'recolor': () => toolFns.advanced('recolor'), 'upscale': () => toolFns.advanced('upscale'), 'sharpen': () => toolFns.advanced('sharpen'), 'spots': () => toolFns.advanced('spots'), 'art': () => toolFns.advanced('art-sketch'), 'sky': () => toolFns.advanced('sky'), 'skin': () => toolFns.advanced('skin'), 'face-retouch': () => toolFns.face(),'glare': () => toolFns.advanced('glare'), 'moire': () => toolFns.advanced('moire'), 'hdr': () => toolFns.advanced('hdr'), 'focus': () => toolFns.advanced('focus'), 'screen': () => toolFns.advanced('screen'), 'liquify': () => toolFns.advanced('liquify'), 'colormatch': () => toolFns.advanced('colormatch'), 'wallclean': () => toolFns.advanced('wallclean'), 'perspective': () => toolFns.advanced('perspective'),
    'project-export': () => import('./projectexport.js').then(m => m.openProjectExport(api())),
    'send-pc': () => import('./handoff.js').then(m => m.openHandoff(api(), 'all')),
    'send-ps': () => import('./handoff.js').then(m => m.openHandoff(api(), 'ps')),
    'send-ai': () => import('./handoff.js').then(m => m.openHandoff(api(), 'ai')),
    'logo-bg': () => import('./logo.js').then(m => m.removeLayerBg(api())),
    'add-icon': () => import('./logo.js').then(m => m.openIconPicker(api())), 'add-social': () => import('./social.js').then(m => m.openSocial(api())), 'add-qr': () => import('./qr.js').then(m => m.openQR(api())), 'vectorize': () => import('./logo.js').then(m => m.openVectorize(api())), 'logo-kit': () => import('./logo.js').then(m => m.openLogoKit(api())), 'logo-studio': () => toolFns.logostudio(), 'logo-starter': () => import('./logo.js').then(m => m.openLogoStarter(app, { clientId: E.doc.clientId })),
    'export-vector': () => import('./vexportui.js').then(m => m.openVectorExport(api())), 'logo-package': () => import('./logo.js').then(m => m.openLogoKit(api())),
    'text-to-shape': () => import('./vectortools.js').then(m => m.textToShape(api())), 'shape-combine': () => import('./vectortools.js').then(m => m.openCombine(api())),
    'pen': () => import('./vectortools.js').then(m => m.openPen(api())), 'parcel': () => import('./parcel.js').then(m => m.openParcel(api(), null)), 'plate': () => import('./plate.js').then(m => m.openPlate(api())), 'floorplan': () => import('./floorplan.js').then(m => m.openFloorPlan(api())), 'collage': () => import('./collage.js').then(m => m.openCollage(api())), 'info-card': () => import('./infocard.js').then(m => m.openInfoCard(api())), 'before-after': () => import('./beforeafter.js').then(m => m.openBeforeAfter(api())), 'mockups': () => import('./mockups.js').then(m => m.openMockups(api())), 'warp': () => import('./warp.js').then(m => m.openWarp(api())), 'persp-grid': () => import('./warp.js').then(m => m.openWarp(api(), { grid: true })),
    'hide-area': () => addHide('blur'), 'effects': () => panels.focusLayerSetting('effects'),
    'glass': () => { if (!selected()) { panels.focusLayerSetting('effects'); return; } import('./glasspanel.js').then(m => m.openGlass(api())); },
    'multi-select': () => startMulti(), 'group': () => { if (!E.msel) startMulti(); else groupSel(); }, 'distribute': () => { if (!E.msel) startMulti(); else distributeSel('x'); }, 'save-part': () => savePartSel(), 'my-parts': () => openAdd(),
    'front': () => arrange('front'), 'back': () => arrange('back'), 'gradient-text': () => panels.focusLayerSetting('fill'),
    '3d-text': () => import('./obj3d.js').then(m => m.add3D(api(), 'text')), '3d-logo': () => import('./obj3d.js').then(m => m.add3D(api(), 'logo')), '3d-shape': () => import('./obj3d.js').then(m => m.add3D(api(), 'shape')), // 3D nesne (step66)
  });

  if (!doc.desk) kv.set('session', { projectId: doc.id, clean: false }).catch(() => {});
  await kv.set('lastOpen', doc.id).catch(() => {});
  updateUndo();
  panels.refresh();
  requestAnimationFrame(resize);
  E.api = api();
  if (!doc.desk) import('./hints.js').then(m => m.showHint(app, 'editor', { parent: root, float: true, title: 'Düzenleme', text: 'Yazıya dokun, değiştir. Fotoğrafa dokun, alttan Değiştir ile yenisini koy. İki parmakla yakınlaştır. Bitince sağ üstte Dışa aktar.' })).catch(() => {});
  return E;
}
