// Canlı kaydırma önizlemesi: Instagram benzeri telefon çerçevesinde sayfalar parmakla, ataletle kaydırılır;
// noktalar ve "2/5" sayacı; "Akışta ilk kare" (kapak) ve "Profilde" (3:4 kırpılmış kare) görünümleri.
import { h, sheet, segmented } from './dom.js';
import { renderDoc } from '../core/render.js';
import { cache as assetCache } from './assets.js';
import { slideInfo, swipeTarget, rubberBand, settleMs } from '../core/carousel.js';
import { gridCrop } from '../core/profilegrid.js';

// i. sayfayı ayrı bir tuvale çiz (bütün tuvali çizmeden)
export function renderSlide(doc, i, outW = 720, assets = assetCache) {
  const { tw, th } = slideInfo(doc);
  const c = document.createElement('canvas');
  c.width = Math.round(outW); c.height = Math.round(outW * th / tw);
  const x = c.getContext('2d');
  const k = c.width / tw;
  x.setTransform(k, 0, 0, k, -i * tw * k, 0);
  renderDoc(x, doc, assets);
  return c;
}

export function openSwipePreview(doc, { handle = 'hesabiniz', caption = '', start = 0 } = {}) {
  const { n, tw, th } = slideInfo(doc);
  const slides = Array.from({ length: n }, (_, i) => renderSlide(doc, i, Math.min(900, 1080)));
  const initials = (handle || 'H').replace(/^@/, '').slice(0, 1).toUpperCase();
  let mode = 'swipe', index = Math.min(start, n - 1);
  const stage = h('div', { class: 'sw-stage', id: 'sw-stage' });
  const tabs = segmented([{ value: 'swipe', label: 'Kaydır' }, { value: 'feed', label: 'Akışta ilk kare' }, { value: 'grid', label: 'Profilde' }], mode, v => { mode = v; draw(); }, { cls: 'block' });
  const top = () => h('div', { class: 'sw-ig-h' }, h('i', { class: 'sw-av' }, initials), h('b', {}, handle.replace(/^@/, '')), h('span', { class: 'grow' }), h('span', { class: 'sw-dots3' }, '•••'));
  const actions = () => h('div', { class: 'sw-ig-a' }, h('span', {}, '♡'), h('span', {}, '💬'), h('span', {}, '↗'), h('span', { class: 'grow' }), h('span', {}, '⌑'));

  function swipeView() {
    const track = h('div', { class: 'sw-track', id: 'sw-track', 'data-index': index, style: { width: `${n * 100}%` } },
      slides.map(c => h('div', { class: 'sw-slide', style: { width: `${100 / n}%` } }, (c.style.width = '100%', c.style.height = '100%', c.draggable = false, c))));
    const counter = h('div', { class: 'sw-count', id: 'sw-count' }, `${index + 1}/${n}`);
    const dots = h('div', { class: 'sw-pdots', id: 'sw-dots' }, slides.map((_, i) => h('i', { class: i === index ? 'on' : '' })));
    const view = h('div', { class: 'sw-view', id: 'sw-view', style: { aspectRatio: `${tw} / ${th}` } }, track, counter);
    let width = 0, sx = 0, sy = 0, last = [], drag = null;
    const setX = (px, ms = 0) => {
      track.style.transition = ms ? `transform ${ms}ms cubic-bezier(.22,.8,.25,1)` : 'none';
      track.style.transform = `translate3d(${(-index * width + px) / (n * width) * 100}%,0,0)`;
    };
    const go = (to, v = 0) => {
      const from = index; index = Math.max(0, Math.min(n - 1, to));
      track.dataset.index = index; counter.textContent = `${index + 1}/${n}`;
      [...dots.children].forEach((d, j) => d.classList.toggle('on', j === index));
      setX(0, settleMs(Math.abs(index - from) * width || width * 0.3, v));
      counter.classList.add('show'); clearTimeout(go.t); go.t = setTimeout(() => counter.classList.remove('show'), 1600);
    };
    view.addEventListener('pointerdown', e => {
      width = view.clientWidth || 1; sx = e.clientX; sy = e.clientY; last = [{ x: e.clientX, t: performance.now() }]; drag = { lock: null };
      view.setPointerCapture?.(e.pointerId);
    });
    view.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (drag.lock == null && Math.hypot(dx, dy) > 6) drag.lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (drag.lock !== 'x') return;
      e.preventDefault();
      last.push({ x: e.clientX, t: performance.now() }); if (last.length > 6) last.shift();
      const atEdge = (index === 0 && dx > 0) || (index === n - 1 && dx < 0);
      setX(atEdge ? rubberBand(dx, width) : dx);
    });
    const end = e => {
      if (!drag) return;
      const dx = e.clientX - sx, locked = drag.lock; drag = null;
      if (locked !== 'x') { if (Math.abs(dx) < 6 && Math.abs(e.clientY - sy) < 6) { const r = view.getBoundingClientRect(); go(index + (e.clientX - r.left > r.width / 2 ? 1 : -1)); } else setX(0, 200); return; }
      const a = last[0], b = last[last.length - 1];
      const v = b && a && b.t > a.t ? (b.x - a.x) / (b.t - a.t) : 0;
      go(swipeTarget({ index, offset: dx, velocity: v, n, width }), v);
    };
    view.addEventListener('pointerup', end); view.addEventListener('pointercancel', end);
    view.addEventListener('keydown', e => { if (e.key === 'ArrowRight') go(index + 1); if (e.key === 'ArrowLeft') go(index - 1); });
    view.tabIndex = 0;
    requestAnimationFrame(() => { width = view.clientWidth || 1; setX(0); });
    return h('div', { class: 'sw-phone', id: 'sw-phone' }, h('div', { class: 'sw-status' }, h('b', {}, '9:41'), h('span', {}, '▮▮▮ ◔')), top(), view, h('div', { class: 'sw-under' }, actions(), dots),
      h('div', { class: 'sw-cap' }, h('b', {}, handle.replace(/^@/, '') + ' '), caption ? caption.slice(0, 110) + (caption.length > 110 ? '… devamı' : '') : 'Açıklama burada görünür'));
  }
  function feedView() {
    // akışta kapak: ilk sayfa, altta "1/5" ve noktalar; kullanıcı kaydırmazsa yalnız bunu görür
    const c0 = slides[0].cloneNode(); c0.getContext('2d').drawImage(slides[0], 0, 0); c0.style.width = '100%'; c0.style.height = '100%';
    const view = h('div', { class: 'sw-view', style: { aspectRatio: `${tw} / ${th}` } }, h('div', { class: 'sw-track', style: { width: '100%' } }, h('div', { class: 'sw-slide', style: { width: '100%' } }, c0)), h('div', { class: 'sw-count show' }, `1/${n}`));
    return h('div', { class: 'col', style: { alignItems: 'center' } },
      h('div', { class: 'sw-phone', id: 'sw-feed' }, h('div', { class: 'sw-status' }, h('b', {}, '9:41'), h('span', {}, '▮▮▮ ◔')), top(), view, h('div', { class: 'sw-under' }, actions(), h('div', { class: 'sw-pdots' }, slides.map((_, i) => h('i', { class: i === 0 ? 'on' : '' })))), h('div', { class: 'sw-cap' }, h('b', {}, handle.replace(/^@/, '') + ' '), 'İnsanların çoğu yalnız ilk kareyi görür.')),
      h('div', { class: 'tiny', style: { maxWidth: '340px', textAlign: 'center' } }, 'İlk sayfa kapaktır: merak uyandıran başlık ve “kaydır” işareti burada olmalı. Kaydırmayan kişiye Instagram bazen 2. sayfayı da gösterir.'));
  }
  function gridView() {
    // profil ızgarası: kapak 3:4 kırpılır; görünmeyen kenarlar taralı
    const g = gridCrop(tw, th);
    const cell = h('div', { class: 'sw-gcell sw-gcover' });
    const cv = document.createElement('canvas'); cv.width = 300; cv.height = 400;
    const x = cv.getContext('2d'); const s0 = slides[0], sc = 400 / (s0.height * (g.vh / th));
    x.drawImage(s0, (300 - s0.width * sc) / 2, (400 - s0.height * sc) / 2, s0.width * sc, s0.height * sc);
    cell.append(cv, h('span', { class: 'sw-gbadge' }, '❐'));
    const cells = [cell]; for (let j = 0; j < 8; j++) cells.push(h('div', { class: 'sw-gcell', style: { background: `hsl(${210 + j * 13} 7% ${17 + (j % 3) * 4}%)` } }));
    const full = slides[0].cloneNode(); full.getContext('2d').drawImage(slides[0], 0, 0); full.style.width = '100%';
    const sidePct = g.side / tw * 100;
    return h('div', { class: 'col', style: { alignItems: 'center' } },
      h('div', { class: 'sw-grid', id: 'sw-grid' }, cells),
      h('div', { class: 'sw-cropdemo' }, full, sidePct > 0.2 ? [h('i', { class: 'l', style: { width: sidePct + '%' } }), h('i', { class: 'r', style: { width: sidePct + '%' } })] : null),
      h('div', { class: 'tiny', style: { maxWidth: '340px', textAlign: 'center' } }, sidePct > 0.2
        ? `Profilde kapak 3:4 görünür: taralı kenarlar (her yandan ${Math.round(g.side)} px) ızgarada kesilir. Yazıyı ortada tut.`
        : 'Bu oran (3:4) profil ızgarasında kırpılmadan tam görünür.'));
  }
  function draw() {
    stage.replaceChildren(mode === 'swipe' ? swipeView() : mode === 'feed' ? feedView() : gridView());
  }
  const s = sheet({ title: `Telefonda önizleme · ${n} sayfa`, body: h('div', { class: 'col sw-body' }, tabs, stage), cls: 'sw-sheet' });
  draw();
  return { close: s.close, go: i => { if (mode === 'swipe') { const v = document.getElementById('sw-view'); v && v.dispatchEvent(new KeyboardEvent('keydown', { key: i > index ? 'ArrowRight' : 'ArrowLeft' })); } } };
}
