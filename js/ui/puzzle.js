// Profil yapbozu: 3, 6 ya da 9 gönderi profilde tek resim olur.
// Kurulum (adet, oran, boş / fotoğraf / firma·logo·danışman şablonu), paylaşım sırası şeması,
// editörde profil görünümü (3:4 kırpılmış kareler, ince boşluklar), kırpılan kenarlar, kırpılan yazı uyarıları.
import { h, btn, toast, sheet, segmented, pickFiles } from './dom.js';
import { renderDoc, invalidateTextCache } from '../core/render.js';
import { cache as assetCache, importImage } from './assets.js';
import { splitSpec, splitTiles, TILE_RATIOS } from '../core/split.js';
import { createDoc, createImageLayer, addLayer } from '../core/doc.js';
import { saveProject } from '../core/store.js';
import { PUZZLE_SIZES, puzzleGeom, puzzleSplit, postingSteps, gridCrop, gridCropWarnings, toProfileFit, fromProfileFit } from '../core/profilegrid.js';
import { refit } from '../core/tplengine.js';
import { inkMeasure } from './slidemarks.js';

// Belgenin bir dikdörtgenini ayrı tuvale çiz
export function renderRect(doc, r, outW = 300, assets = assetCache) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(outW)); c.height = Math.max(1, Math.round(outW * r.h / r.w));
  const x = c.getContext('2d');
  const k = c.width / r.w;
  x.setTransform(k, 0, 0, k, -r.x * k, -r.y * k);
  renderDoc(x, doc, assets);
  return c;
}

// Paylaşım sırası şeması: profildeki yerine göre numaralı kareler (1 = ilk paylaşılan)
export function orderDiagram(cols, rows, { cls = '' } = {}) {
  const steps = postingSteps(cols, rows), n = cols * rows;
  const byIndex = new Map(steps.map(s => [s.index, s]));
  const cells = [];
  for (let i = 0; i < n; i++) {
    const s = byIndex.get(i);
    cells.push(h('div', { class: 'pz-cell' + (s.first ? ' first' : s.last ? ' last' : '') }, h('b', {}, String(s.post)), h('small', {}, s.first ? 'ilk' : s.last ? 'son' : 'paylaş')));
  }
  return h('div', { class: 'pz-order ' + cls, style: { gridTemplateColumns: `repeat(${cols}, 1fr)` } }, cells);
}
const TIPS = [
  'Parçaları sırayla, arka arkaya paylaş: önce 1, sonra 2… Araya başka gönderi girerse resim kayar.',
  'Profilde sabitlenmiş (iğneli) gönderi varsa yapboz bir kare kayar; paylaşmadan önce iğneyi kaldır.',
  'Her parça ayrı gönderi olarak paylaşılır (kaydırmalı değil).',
];

// ——— Kurulum ———
export function openPuzzleSetup(app) {
  const st = { count: 3, ratio: '34' };
  const body = h('div', { class: 'col' });
  const draw = () => {
    const g = puzzleGeom({ count: st.count, ratio: st.ratio, fit: 'visible' });
    const rows = g.rows;
    body.replaceChildren(
      h('div', { class: 'col', id: 'pz-count' }, h('b', {}, 'Kaç gönderi'), segmented(PUZZLE_SIZES.map(n => ({ value: n, label: `${n} gönderi (${n / 3} satır)` })), st.count, v => { st.count = v; draw(); }, { cls: 'scroll' })),
      h('div', { class: 'col', id: 'pz-ratio' }, h('b', {}, 'Gönderi oranı'), segmented([
        { value: '34', label: '3:4 (profilde tam görünür)' }, { value: '45', label: '4:5 (akışta büyük)' }], st.ratio, v => { st.ratio = v; draw(); }, { cls: 'block' })),
      h('div', { class: 'hint', id: 'pz-info' }, st.ratio === '34'
        ? `${g.count} gönderi, her biri ${Math.round(g.tw)}×${Math.round(g.th)}. Instagram profili gönderileri 3:4 gösterir; bu oranda hiçbir yer kırpılmaz.`
        : `${g.count} gönderi, her biri ${Math.round(g.tw)}×${Math.round(g.th)}. Profil 4:5 gönderinin iki yanından ~${Math.round(g.side)} piksel gizler; tuval buna göre kurulur, profilde resim kesintisiz birleşir. Gönderi açılınca yanlarda biraz fazlası görünür.`),
      h('div', { class: 'col' }, h('b', {}, 'Paylaşım sırası'), orderDiagram(3, rows), h('div', { class: 'tiny' }, 'Instagram en yeni gönderiyi sol üstte gösterir. Bu yüzden önce sağ alttaki parça (1) paylaşılır, en son sol üstteki.')),
      btn('Boş tuvalle başla', () => create(null), { icon: 'plus', cls: 'primary block', id: 'pz-blank' }),
      btn('Tek fotoğrafla başla (parçalara bölünür)', async () => { const [f] = await pickFiles({ accept: 'image/*' }); if (f) create(f); }, { icon: 'photos', cls: 'block', id: 'pz-photo' }),
      st.count === 3 ? btn('Firma bilgisi · logo · danışman (hazır)', () => { s.close(); app.openTemplates({ group: 'profil', size: st.ratio === '45' ? 'post45' : 'post34', open: 'profil-firma-logo-danisman' }); }, { icon: 'user', cls: 'block', id: 'pz-tpl' }) : null,
      h('ul', { class: 'pz-tips' }, TIPS.map(t => h('li', {}, t))));
  };
  const create = async file => {
    try {
      let a = null;
      if (file) { toast('Fotoğraf açılıyor…', { ms: 1200 }); a = await importImage(file); }
      const g = puzzleGeom({ count: st.count, ratio: st.ratio, fit: 'visible' });
      const doc = createDoc({ w: g.w, h: g.h, name: `Profil yapbozu ${g.count} · ${new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}`, workspace: 'grid' });
      doc.split = puzzleSplit(g);
      if (a) { const L = createImageLayer(doc, { assetId: a.id, natW: a.w, natH: a.h, name: 'Yapboz fotoğrafı' }); addLayer(doc, L); }
      await saveProject(doc);
      s.close();
      await app.openEditor(doc);
      setTimeout(() => { if (app.editor?.api) openPuzzlePanel(app, app.editor.api); }, 350);
    } catch (e) { toast(e.message || 'Açılamadı', { kind: 'bad' }); }
  };
  const s = sheet({ title: 'Profil yapbozu', body, cls: 'split-sheet pz-sheet' });
  draw();
  return s;
}

// ——— Editörde: profil görünümü + paylaşım sırası + kırpma ———
export function openPuzzlePanel(app, ed) {
  const body = h('div', { class: 'col pz-body' });
  const draw = () => {
    const doc = ed.doc, spec = splitSpec(doc);
    if (spec.mode !== 'grid' || spec.cols * spec.rows < 2) {
      body.replaceChildren(h('div', { class: 'hint' }, 'Bu çalışma profil yapbozu değil.'), btn('Yeni profil yapbozu', () => { s.close(); openPuzzleSetup(app); }, { icon: 'grid', cls: 'primary block', id: 'pz-new' }));
      return;
    }
    const tiles = splitTiles(doc.w, doc.h, spec);
    const t0 = tiles[0], cr = gridCrop(t0.w, t0.h);
    const steps = postingSteps(spec.cols, spec.rows);
    const ratio = doc.split?.ratio;
    // profil ızgarası: her parçanın 3:4 görünen kısmı
    const cells = tiles.map(t => {
      const c = renderRect(doc, { x: t.x + cr.side, y: t.y + cr.top, w: cr.vw, h: cr.vh }, 220);
      c.style.width = '100%'; c.style.height = '100%';
      return h('div', { class: 'pz-gcell' }, c, h('span', { class: 'pz-gno' }, String(t.post)));
    });
    const grid = h('div', { class: 'pz-grid', id: 'pz-grid', style: { gridTemplateColumns: `repeat(${spec.cols}, 1fr)` } }, cells);
    // gönderi açılınca: bir parçanın tamamı ve gizlenen kenarlar
    const full = renderRect(doc, tiles[tiles.length - 1], 240);
    full.style.width = '100%';
    const demo = cr.side > 0.5 || cr.top > 0.5 ? h('div', { class: 'pz-cropdemo', id: 'pz-cropdemo' }, full,
      h('i', { class: 'l', style: { width: `${cr.side / t0.w * 100}%` } }), h('i', { class: 'r', style: { width: `${cr.side / t0.w * 100}%` } })) : null;
    const warns = gridCropWarnings(doc, { measure: inkMeasure });
    const canFit = ratio && ratio !== '34' && TILE_RATIOS[ratio];
    body.replaceChildren(
      h('div', { class: 'pz-prof' }, h('div', { class: 'pz-ph' }, h('i', { class: 'sw-av' }, 'P'), h('div', { class: 'col' }, h('b', {}, 'Profilde böyle görünür'), h('small', {}, `${spec.cols * spec.rows} gönderi · en yeni sol üstte`))), grid),
      canFit ? h('div', { class: 'col', id: 'pz-fit' }, h('b', {}, 'Kırpma payı'), segmented([
        { value: 'visible', label: 'Profilde kesintisiz' }, { value: 'tiles', label: 'Gönderide kesintisiz' }], spec.fit ? 'visible' : 'tiles', v => {
        try { (v === 'visible' ? toProfileFit : fromProfileFit)(ed.doc); for (const L of ed.doc.layers) if (L.fit && L.assetId) refit(L); invalidateTextCache(); ed.commit('puzzle-fit'); ed.fit(); draw(); toast(v === 'visible' ? 'Profilde parçalar tam birleşir' : 'Parçalar yan yana; profilde kenarlar kırpılır', { ms: 2200 }); } catch (e) { toast(e.message, { kind: 'bad' }); }
      }, { cls: 'block' }), h('div', { class: 'tiny' }, `${TILE_RATIOS[ratio].label} gönderinin iki yanından ~${Math.round(cr.side)} piksel profilde görünmez. "Profilde kesintisiz" tuvali buna göre kurar.`)) : null,
      demo ? h('div', { class: 'col' }, h('b', {}, 'Gönderi açılınca'), demo, h('div', { class: 'tiny' }, 'Taralı kenarlar profilde görünmez; yazı ve logoyu bu çizgilerin içinde tut.')) : null,
      h('div', { class: 'col', id: 'pz-warn' }, h('b', {}, 'Kırpılan yazı'), warns.length
        ? warns.map(w => h('div', { class: 'cs-wrow cut' }, h('span', { class: 'cs-wi' }, '✂'), h('span', { class: 'grow' }, h('b', {}, (w.name || 'Öğe') + ': '), w.msg), btn('Göster', () => { s.close(); ed.select(w.id); }, { cls: 'sm' })))
        : [h('div', { class: 'cs-ok' }, '✓ Bütün yazı ve logolar profilde tam görünüyor.')]),
      h('div', { class: 'col', id: 'pz-steps' }, h('b', {}, 'Paylaşım sırası'), orderDiagram(spec.cols, spec.rows),
        h('ol', { class: 'pz-list' }, steps.map(st => h('li', { class: st.first ? 'first' : '' }, st.text)))),
      h('ul', { class: 'pz-tips' }, TIPS.map(t => h('li', {}, t))),
      h('div', { class: 'btnrow' },
        btn('Parçaları kaydet', () => { s.close(); ed.openExport(); }, { icon: 'download', cls: 'primary grow', id: 'pz-export' }),
        btn('Izgara planlayıcı', () => { s.close(); import('./gridplanner.js').then(m => m.openGridPlanner(app, { doc: ed.doc })); }, { icon: 'grid', cls: 'grow', id: 'pz-planner' })),
      h('div', { class: 'tiny' }, 'Dosyalar paylaşım sırasıyla adlandırılır: 01-ilk-paylas…, 02-paylas…; galeriden sırayla seçmen yeter.'));
  };
  const s = sheet({ title: 'Profil yapbozu', body, cls: 'ed-sheet pz-sheet' });
  draw();
  return s;
}

// Komut: yapboz açıksa panel, değilse kurulum
export function puzzleCommand(app) {
  const ed = app.editor && !app.editor.destroyed ? app.editor.api : null;
  if (ed && splitSpec(ed.doc).mode === 'grid' && splitSpec(ed.doc).cols * splitSpec(ed.doc).rows > 1) return openPuzzlePanel(app, ed);
  return openPuzzleSetup(app);
}
