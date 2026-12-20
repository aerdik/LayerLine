// Kaydırmalı gönderi stüdyosu: sayfa şeridi (küçük resimler), sayfa ekle / sil / taşı / çoğalt, sayfa zemini,
// oran (4:5, 1:1, 3:4), seçili sayfaya yazı-fotoğraf, fotoğrafı iki sayfaya yayma, taşma uyarıları ve düzeltme,
// telefonda canlı kaydırma, parçaları kaydetme. Her işlem tek adımda geri alınır (editör geçmişi).
import { h, btn, toast, sheet, segmented, colorField, pickFiles, confirmBox } from './dom.js';
import {
  slideInfo, insertSlide, removeSlide, moveSlide, duplicateSlide, setSlideBg, slideBgLayer, setSlideRatio, edgeWarnings, flowingLayers,
  fitIntoSlide, ensureCarousel, canAddSlide, slideIndexAt, MAX_SLIDES,
} from '../core/carousel.js';
import { coverCrop, refit } from '../core/tplengine.js';
import { invalidateTextCache } from '../core/render.js';
import { TILE_RATIOS, splitSize, autoPartsFor } from '../core/split.js';
import { createDoc, createImageLayer, addLayer } from '../core/doc.js';
import { saveProject } from '../core/store.js';
import { importImage } from './assets.js';
import { renderSlide, openSwipePreview } from './swipepreview.js';
import { inkMeasure } from './slidemarks.js';
import { CAROUSEL_PACK } from '../core/tplcarousel.js';
import { EKIP_CAROUSEL } from '../core/tplcarousel2.js';

const SW = ['#ffffff', '#f4f2ee', '#16181d', '#1f3a5f', '#c8a25a', '#e8a33d', '#d9482b', '#2f7d5b'];
let open = null;

// Komut: editör açıksa stüdyo, değilse yeni kaydırmalı gönderi kurulumu
export function carouselStudioCommand(app) {
  if (app.editor && app.editor.api && !app.editor.destroyed) return openCarouselStudio(app, app.editor.api);
  return openCarouselSetup(app);
}

// Komut: açık çalışma kaydırmalıysa telefonda kaydırarak göster
export function carouselPreviewCommand(app) {
  const ed = app.editor && !app.editor.destroyed ? app.editor.api : null;
  if (ed && slideInfo(ed.doc).n > 1 && splitOf(ed.doc)?.mode !== 'grid') return openSwipePreview(ed.doc, { handle: handleOf(app), caption: ed.doc.caption || '' });
  return carouselStudioCommand(app);
}

export async function openCarouselStudio(app, ed) {
  if (open) { try { open.close(); } catch {} open = null; }
  let d = ed.doc;
  if (slideInfo(d).n < 2) {
    if (splitOf(d)?.mode === 'grid') return import('./puzzle.js').then(m => m.openPuzzlePanel(app, ed));
    const ok = await confirmBox('Kaydırmalı gönderiye çevir', 'Bu tasarım tek sayfa. Sağına boş sayfalar eklenip kaydırmalı gönderi (carousel) yapılsın mı? Mevcut tasarım 1. sayfa olur.', { ok: 'Çevir (3 sayfa)' });
    if (!ok) return;
    try { ensureCarousel(d, 3); } catch (e) { return toast(e.message, { kind: 'bad', ms: 4000 }); }
    after('Kaydırmalı gönderi yapıldı'); ed.fit();
  }
  let sel = 0;
  const strip = h('div', { class: 'cs-strip', id: 'cs-strip' });
  const head = h('div', { class: 'cs-head', id: 'cs-head' });
  const acts = h('div', { class: 'cs-acts', id: 'cs-acts' });
  const warnBox = h('div', { class: 'cs-warn', id: 'cs-warn' });
  const body = h('div', { class: 'col cs-body' }, head, strip, acts, warnBox,
    h('div', { class: 'btnrow cs-main' },
      btn('Telefonda kaydır', () => openSwipePreview(ed.doc, { handle: handleOf(app), caption: ed.doc.caption || '', start: sel }), { icon: 'phone', cls: 'primary grow', id: 'cs-preview' }),
      btn('Parçaları kaydet', () => { s.close(); ed.openExport(); }, { icon: 'download', cls: 'grow', id: 'cs-export' })),
    h('div', { class: 'tiny' }, 'Dışa aktarınca her sayfa ayrı dosya olur (1080 genişlik, sırayla 01, 02…). Instagram’da hepsini sırayla seçip tek gönderi olarak paylaş.'));

  function after(msg, { fit = false } = {}) {
    for (const L of ed.doc.layers) if (L.fit && L.assetId) refit(L);
    invalidateTextCache();
    ed.commit('slides');
    if (fit) ed.fit();
    if (msg) toast(msg, { ms: 1600 });
  }
  const run = (fn, msg, opts) => { try { const r = fn(); after(typeof msg === 'function' ? msg(r) : msg, opts); draw(); return r; } catch (e) { toast(e.message || 'Olmadı', { kind: 'bad', ms: 3500 }); return null; } };

  function drawHead() {
    const info = slideInfo(ed.doc);
    head.replaceChildren(
      h('div', { class: 'cs-info' }, h('b', {}, `${info.n} sayfa`), h('span', {}, ` · her biri ${Math.round(info.tw)}×${Math.round(info.th)} (${TILE_RATIOS[info.ratio]?.label || 'özel'})`)),
      h('div', { id: 'cs-ratio' }, segmented(Object.entries(TILE_RATIOS).map(([k, r]) => ({ value: k, label: r.label + (k === '45' ? ' akış' : k === '34' ? ' profil' : '') })), info.ratio, v => {
        if (v === info.ratio) return;
        run(() => setSlideRatio(ed.doc, v), `Oran ${TILE_RATIOS[v].label} oldu`, { fit: true });
      })));
  }
  function drawStrip() {
    const info = slideInfo(ed.doc);
    const warns = edgeWarnings(ed.doc, { measure: inkMeasure });
    const per = i => warns.filter(w => w.slide === i || (w.kind === 'cut' && w.from <= i && w.to >= i)).length;
    const cards = [];
    for (let i = 0; i < info.n; i++) {
      let th = null;
      try { th = renderSlide(ed.doc, i, 150); } catch { th = h('div'); }
      const bg = slideBgLayer(ed.doc, i);
      cards.push(h('button', { type: 'button', class: 'cs-card' + (i === sel ? ' on' : ''), id: 'cs-card-' + i, 'aria-label': `${i + 1}. sayfa`, onclick: () => { sel = i; draw(); } },
        th, h('span', { class: 'cs-no' }, String(i + 1)), per(i) ? h('span', { class: 'cs-wb', title: 'Uyarı var' }, '!') : null, bg ? h('span', { class: 'cs-bgdot', style: { background: bg.fill.color } }) : null));
      if (i < info.n - 1) cards.push(h('div', { class: 'cs-cut', title: `${i + 1}. ve ${i + 2}. sayfa arası` }));
    }
    cards.push(h('button', { type: 'button', class: 'cs-card cs-add', id: 'cs-add', disabled: !canAddSlide(ed.doc), onclick: () => { const at = run(() => insertSlide(ed.doc, slideInfo(ed.doc).n), r => `${r + 1}. sayfa eklendi`, { fit: true }); if (at != null) { sel = at; draw(); } } }, '+', h('small', {}, 'Sayfa')));
    strip.replaceChildren(...cards);
    strip.querySelector('.cs-card.on')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }
  function drawActs() {
    const info = slideInfo(ed.doc);
    sel = Math.min(sel, info.n - 1);
    const bg = slideBgLayer(ed.doc, sel);
    acts.replaceChildren(
      h('div', { class: 'cs-selh' }, h('b', {}, `${sel + 1}. sayfa`), sel === 0 ? h('span', { class: 'badge' }, 'Kapak') : null),
      h('div', { class: 'btnrow cs-row' },
        btn('Sola', () => { const to = sel - 1; if (run(() => moveSlide(ed.doc, sel, to, inkMeasure), `${sel + 1}. sayfa ${to + 1}. sıraya geçti`) != null) { sel = to; draw(); } }, { icon: 'back', cls: 'sm', id: 'cs-left', disabled: sel === 0 }),
        btn('Sağa', () => { const to = sel + 1; if (run(() => moveSlide(ed.doc, sel, to, inkMeasure), `${sel + 1}. sayfa ${to + 1}. sıraya geçti`) != null) { sel = to; draw(); } }, { icon: 'right', cls: 'sm', id: 'cs-right', disabled: sel >= info.n - 1 }),
        btn('Çoğalt', () => { if (run(() => duplicateSlide(ed.doc, sel), 'Sayfa kopyalandı', { fit: true }) != null) { sel++; draw(); } }, { icon: 'copy', cls: 'sm', id: 'cs-dup', disabled: !canAddSlide(ed.doc) }),
        btn('Araya ekle', () => { if (run(() => insertSlide(ed.doc, sel + 1), r => `${r + 1}. sayfa eklendi`, { fit: true }) != null) { sel++; draw(); } }, { icon: 'plus', cls: 'sm', id: 'cs-insert', disabled: !canAddSlide(ed.doc) }),
        btn('Sil', async () => {
          const cnt = ed.doc.layers.filter(L => !L.slideBg && slideIndexAt(ed.doc, L.x) === sel).length;
          if (cnt && !(await confirmBox(`${sel + 1}. sayfa silinsin mi?`, `Bu sayfadaki ${cnt} öğe de silinir. Geri al ile dönebilirsin.`, { ok: 'Sil', danger: true }))) return;
          if (run(() => removeSlide(ed.doc, sel), 'Sayfa silindi', { fit: true }) != null) { sel = Math.max(0, sel - 1); draw(); }
        }, { icon: 'trash', cls: 'sm danger', id: 'cs-del', disabled: info.n <= 2 })),
      h('div', { class: 'btnrow cs-row' },
        btn('Yazı', () => addTextTo(sel), { icon: 'text', cls: 'sm', id: 'cs-add-text' }),
        btn('Fotoğraf', () => addPhotoTo(sel), { icon: 'image', cls: 'sm', id: 'cs-add-photo' }),
        btn('İki sayfaya yay', () => spanSelected(sel), { icon: 'carousel', cls: 'sm', id: 'cs-span', title: 'Seçili fotoğrafı bu sayfa ile sağındakine yay (kesimden devam etsin)' })),
      h('div', { id: 'cs-bg' }, colorField(`${sel + 1}. sayfa zemini`, bg ? bg.fill.color : (ed.doc.bg.color || '#ffffff'), v => { const L = slideBgLayer(ed.doc, sel); if (L) { L.fill = { ...L.fill, color: v, color2: v, type: 'solid' }; ed.draw(); } else { setSlideBg(ed.doc, sel, v); ed.draw(); } }, () => { after(null); drawStrip(); drawActs(); }, { swatches: SW })),
      bg ? btn('Sayfa zeminini kaldır', () => run(() => setSlideBg(ed.doc, sel, null), 'Zemin kaldırıldı'), { cls: 'sm ghost', id: 'cs-bg-off' }) : null);
  }
  function drawWarn() {
    const warns = edgeWarnings(ed.doc, { measure: inkMeasure });
    const flows = flowingLayers(ed.doc);
    const rows = warns.map(w => h('div', { class: 'cs-wrow ' + w.kind },
      h('span', { class: 'cs-wi' }, w.kind === 'cut' ? '✂' : '!'), h('span', { class: 'grow' }, h('b', {}, (w.name || 'Öğe') + ': '), w.msg),
      btn('Düzelt', () => fixOne(w), { cls: 'sm', id: 'cs-fix-' + w.id })));
    warnBox.replaceChildren(
      h('h4', {}, 'Taşma uyarısı'),
      ...(rows.length ? [...rows, rows.length > 1 ? btn('Hepsini düzelt', () => { for (const w of warns) fixOne(w, true); after('Yazılar sayfalarının içine alındı'); draw(); }, { cls: 'sm block', id: 'cs-fix-all' }) : null] : [h('div', { class: 'cs-ok', id: 'cs-ok' }, '✓ Kesime denk gelen yazı ya da logo yok.')]),
      flows.length ? h('div', { class: 'tiny cs-flow', id: 'cs-flow' }, 'Kesimden geçerek devam eden: ', flows.map(f => `${f.name} (${f.from + 1}→${f.to + 1}. sayfa)`).join(', '), '. Kaydırınca kesintisiz akar.') : null);
  }
  function fixOne(w, batch = false) {
    const L = ed.doc.layers.find(l => l.id === w.id); if (!L) return;
    const p = fitIntoSlide(ed.doc, L, { measure: inkMeasure });
    if (!p) { if (!batch) toast('Bu öğe bir sayfadan geniş; küçült ya da iki sayfaya böl', { kind: 'bad' }); return; }
    if (batch) { Object.assign(L, p); if (L.tf) L.tf = null; ed.syncTextBox?.(L); return; }
    ed.patch(L.id, p); draw();
  }
  async function addTextTo(i) {
    const { tw, th } = slideInfo(ed.doc);
    s.close();
    ed.addText({ x: i * tw + tw / 2, y: th / 2, w: Math.round(tw * 0.8), size: Math.round(tw * 0.07) });
  }
  async function addPhotoTo(i) {
    const files = await pickFiles({ accept: 'image/*' }); if (!files.length) return;
    let a; try { toast('Açılıyor…', { ms: 900 }); a = await importImage(files[0]); } catch (e) { return toast(e.message || 'Açılamadı', { kind: 'bad' }); }
    const { tw, th } = slideInfo(ed.doc);
    const L = createImageLayer(ed.doc, { assetId: a.id, natW: a.w, natH: a.h, name: `${i + 1}. sayfa fotoğrafı` });
    Object.assign(L, { x: i * tw + tw / 2, y: th / 2, w: tw, h: th, crop: coverCrop(a.w, a.h, tw, th, { zoom: 1, px: 0.5, py: 0.5 }) });
    let at = 0; while (at < ed.doc.layers.length && (ed.doc.layers[at].type === 'image' || ed.doc.layers[at].slideBg)) at++;
    addLayer(ed.doc, L, at);
    after(`${i + 1}. sayfaya fotoğraf kondu`); draw();
  }
  function spanSelected(i) {
    const L = ed.selected?.();
    const { n, tw, th } = slideInfo(ed.doc);
    if (!L || L.type !== 'image' || !L.natW) return toast('Önce tuvalde bir fotoğraf seç, sonra İki sayfaya yay’a bas', { ms: 3200 });
    const a = Math.min(i, n - 2);
    run(() => { Object.assign(L, { x: (a + 1) * tw, y: th / 2, w: tw * 2, h: th, rot: 0, crop: coverCrop(L.natW, L.natH, tw * 2, th, { zoom: 1, px: 0.5, py: 0.5 }) }); if (L.fit) { L.fit = { zoom: 1, px: 0.5, py: 0.5 }; L.cbox = null; } }, `Fotoğraf ${a + 1}. ve ${a + 2}. sayfaya yayıldı`);
  }
  function draw() { drawHead(); drawStrip(); drawActs(); drawWarn(); }

  const s = sheet({ title: 'Kaydırmalı gönderi stüdyosu', body, cls: 'ed-sheet cs-sheet', onClose: () => { open = null; } });
  open = s;
  draw();
  return s;
}
function splitOf(d) { return d && d.split; }
function handleOf(app) { const d = app?.editor?.doc; return (d?.handle || 'hesabiniz').replace(/^@/, ''); }

// ——— Yeni kaydırmalı gönderi: sayfa sayısı, oran, boş / fotoğraf / hazır başlangıç ———
export function openCarouselSetup(app) {
  const st = { n: 4, ratio: '45' };
  const body = h('div', { class: 'col' });
  const draw = () => {
    const z = splitSize({ cols: st.n, rows: 1, ratio: st.ratio });
    body.replaceChildren(
      h('div', { class: 'col', id: 'cs-new-n' }, h('b', {}, 'Sayfa sayısı'), segmented([2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => ({ value: n, label: String(n) })), st.n, v => { st.n = v; draw(); }, { cls: 'scroll' })),
      h('div', { class: 'col' }, h('b', {}, 'Sayfa oranı'), segmented(Object.entries(TILE_RATIOS).map(([k, r]) => ({ value: k, label: r.label + (k === '45' ? ' (önerilen)' : k === '34' ? ' (profilde tam)' : '') })), st.ratio, v => { st.ratio = v; draw(); })),
      h('div', { class: 'hint', id: 'cs-new-info' }, `${st.n} sayfa, her biri ${z.tw}×${z.th}. Tek uzun tuvalde tasarlarsın; fotoğraf ve şekiller sayfa kesiminden geçip devam edebilir. Kaydederken sayfalar ayrı dosyalara bölünür.`),
      btn('Boş tuvalle başla', () => create(null), { icon: 'plus', cls: 'primary block', id: 'cs-new-blank' }),
      btn('Geniş fotoğrafla başla (sayfalara yay)', async () => { const [f] = await pickFiles({ accept: 'image/*' }); if (f) create(f); }, { icon: 'photos', cls: 'block', id: 'cs-new-photo' }),
      h('h4', {}, 'Hazır kaydırmalı başlangıçlar'),
      h('div', { class: 'cs-starters', id: 'cs-starters' }, [...EKIP_CAROUSEL, ...CAROUSEL_PACK].filter(t => t.group === 'carousel').map(t => h('button', { type: 'button', class: 'cs-starter', id: 'cs-st-' + t.id, onclick: () => { s.close(); app.openTemplates({ group: 'carousel', open: t.id }); } },
        h('b', {}, t.label), h('small', {}, t.desc), h('span', { class: 'cs-pages' }, `${typeof t.series.pages === 'number' ? t.series.pages : t.id.startsWith('kay-calis') || t.id.startsWith('kay-ekip') || t.id.startsWith('kay-aramiza') ? 'kişi sayısı kadar' : '3-5'} sayfa`)))),
      btn('Bütün kaydırmalı şablonlar', () => { s.close(); app.openTemplates({ group: 'carousel' }); }, { icon: 'stack', cls: 'block ghost', id: 'cs-new-all' }));
  };
  const create = async file => {
    try {
      let a = null;
      if (file) { toast('Fotoğraf açılıyor…', { ms: 1200 }); a = await importImage(file); st.n = autoPartsFor(a.w, a.h, st.ratio); }
      const z = splitSize({ cols: st.n, rows: 1, ratio: st.ratio });
      const doc = createDoc({ w: z.w, h: z.h, name: `Kaydırmalı ${z.cols} sayfa · ${new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })}`, workspace: 'carousel' });
      doc.split = { cols: z.cols, rows: 1, mode: 'swipe', ratio: st.ratio };
      if (a) { const L = createImageLayer(doc, { assetId: a.id, natW: a.w, natH: a.h, name: 'Geniş fotoğraf' }); addLayer(doc, L); }
      await saveProject(doc);
      s.close();
      await app.openEditor(doc);
      setTimeout(() => { if (app.editor?.api) openCarouselStudio(app, app.editor.api); }, 350);
    } catch (e) { toast(e.message || 'Açılamadı', { kind: 'bad' }); }
  };
  const s = sheet({ title: 'Yeni kaydırmalı gönderi', body, cls: 'split-sheet' });
  draw();
  return s;
}
export { MAX_SLIDES };
