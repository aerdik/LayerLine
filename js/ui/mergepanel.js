// Şekille birleştir (0.42): fotoğrafı bir şeklin (yıldız, daire, kemer, kare) içine kırp, başı şeklin dışına taşır,
// şeklin bir kısmını kişinin önüne al. Ahmet 2026-12-20: "adamın o yıldızın içinde durmasını ama kafa kısmının yıldızın
// dışında durmasını istiyorum". Şeffaf (arka planı kaldırılmış) PNG vesikalıkla en iyi sonucu verir.
import { h, btn, toast, sheet, slider, segmented, toggle } from './dom.js';
import { renderToCanvas } from '../core/render.js';
import { cache as assetCache } from './assets.js';
import { aabb } from '../core/geometry.js';
import { deg2rad } from '../core/util.js';

const usable = S => S && S.type === 'shape' && !S.hide && S.kind !== 'line';
// fotoğrafla en çok örtüşen şekil (yoksa en büyük şekil)
export function bestShape(doc, L) {
  const a = aabb(L); let best = null, bestA = 0;
  for (const S of doc.layers) {
    if (!usable(S)) continue;
    const b = aabb(S), ix = Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)), iy = Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
    const ov = ix * iy; if (ov > bestA) { bestA = ov; best = S; }
  }
  return best;
}
const shapeName = S => S.name || (S.kind === 'star' ? 'Yıldız' : S.kind === 'ellipse' ? 'Daire' : 'Şekil');

export function mergeSection(ed, L) {
  const d = ed.doc;
  const shapes = d.layers.filter(usable);
  const wrap = h('div', { class: 'col', id: 'set-merge' });
  if (!shapes.length) { wrap.append(h('div', { class: 'tiny' }, 'Tuvalde şekil yok. Ekle › Şekil ile yıldız, daire ya da kemer ekleyince fotoğraf onun içine girip başı dışarı taşabilir.')); return wrap; }
  const m = L.merge || { mode: '', shape: null, line: 0.3, soft: 10, paint: [] };
  const fr = L.front || { on: false, shape: null, line: 0.62, soft: 6, paint: [] };
  const shapeId = (m.shape && shapes.some(s => s.id === m.shape) ? m.shape : null) || bestShape(d, L)?.id || shapes[0].id;
  const set = (patch, live) => (live ? ed.livePatch : ed.patch)(L.id, patch, 'merge' + L.id);
  const setM = (p, live) => set({ merge: { ...m, shape: shapeId, paint: m.paint || [], ...p } }, live);
  const setF = (p, live) => set({ front: { ...fr, shape: fr.shape && shapes.some(s => s.id === fr.shape) ? fr.shape : shapeId, paint: fr.paint || [], ...p } }, live);
  const sel = h('select', { class: 'inp', id: 'merge-shape', onchange: () => { setM({ shape: sel.value }); } },
    shapes.map(S => h('option', { value: S.id, selected: S.id === shapeId }, shapeName(S))));
  wrap.append(
    h('div', { class: 'tiny' }, 'Fotoğrafı seçtiğin şeklin içine al. "Baş dışarı" seçince çizginin üstü (baş) şeklin dışına taşar. En iyi sonuç arka planı kaldırılmış PNG ile.'),
    segmented([{ value: '', label: 'Kapalı' }, { value: 'clip', label: 'İçine kırp' }, { value: 'pop', label: 'Baş dışarı' }], m.mode || '', v => setM({ mode: v }), { cls: 'full' }),
    h('label', { class: 'field' }, h('span', {}, 'Şekil'), sel));
  if (m.mode === 'pop') wrap.append(
    slider({ label: 'Taşma çizgisi (üstten)', value: Math.round((m.line ?? 0.3) * 100), min: 0, max: 100, unit: '%', onInput: v => setM({ line: v / 100 }, true), onChange: v => setM({ line: v / 100 }) }),
    slider({ label: 'Çizgi yumuşaklığı', value: m.soft ?? 10, min: 0, max: 100, unit: '', onInput: v => setM({ soft: v }, true), onChange: v => setM({ soft: v }) }));
  if (m.mode) wrap.append(h('div', { class: 'btnrow' },
    btn('Fırçayla düzelt', () => openMergeBrush(ed, L.id, 'merge'), { icon: 'brush', cls: 'sm', id: 'merge-brush' }),
    (m.paint || []).length ? btn('Fırçayı temizle', () => setM({ paint: [] }), { cls: 'sm ghost', id: 'merge-brush-clear' }) : null));
  // şeklin bir kısmı önde
  const fsel = h('select', { class: 'inp', id: 'front-shape', onchange: () => setF({ shape: fsel.value }) },
    shapes.map(S => h('option', { value: S.id, selected: S.id === (fr.shape || shapeId) }, shapeName(S))));
  wrap.append(h('h4', {}, 'Şeklin önünde kalan kısmı'),
    toggle('Şeklin alt kısmı kişinin önünde', !!fr.on, v => setF({ on: v }), { id: 'front-on' }));
  if (fr.on) wrap.append(
    h('label', { class: 'field' }, h('span', {}, 'Önde kalan şekil'), fsel),
    slider({ label: 'Önde kalan kısım (çizginin altı)', value: Math.round((fr.line ?? 0.62) * 100), min: 0, max: 100, unit: '%', onInput: v => setF({ line: v / 100 }, true), onChange: v => setF({ line: v / 100 }) }),
    h('div', { class: 'btnrow' }, btn('Önde kalanı fırçayla seç', () => openMergeBrush(ed, L.id, 'front'), { icon: 'brush', cls: 'sm', id: 'front-brush' }),
      (fr.paint || []).length ? btn('Fırçayı temizle', () => setF({ paint: [] }), { cls: 'sm ghost' }) : null));
  return wrap;
}

// Fırça: sınırı elle düzelt. target 'merge' → fotoğrafın görünen kısmı (ekle/sil), 'front' → şeklin önde kalan kısmı.
export function openMergeBrush(ed, id, target = 'merge') {
  const L0 = ed.doc.layers.find(x => x.id === id); if (!L0) return;
  const key = target === 'front' ? 'front' : 'merge';
  const refId = target === 'front' ? L0.front?.shape : null;
  const frame = () => { const L = ed.doc.layers.find(x => x.id === id); return target === 'front' ? ed.doc.layers.find(x => x.id === L?.front?.shape) : L; };
  if (!frame()) return toast('Önce şekli seç');
  const W = 720, H = Math.round(W * ed.doc.h / ed.doc.w);
  const cv = h('canvas', { class: 'mb-view', id: 'mb-view', width: W, height: H });
  const st = { add: target !== 'front' ? true : true, r: 0.06 };
  let cur = null;
  const draw = () => { renderToCanvas(ed.doc, assetCache, W, H, cv); if (cur) { const x = cv.getContext('2d'); x.strokeStyle = st.add ? 'rgba(60,200,120,.7)' : 'rgba(230,60,60,.7)'; x.lineWidth = 2; x.beginPath(); const p = cur.screen; p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke(); } };
  // ekran → katman kutusuna göre 0..1
  const toNorm = (sx, sy) => {
    const F = frame(), k = ed.doc.w / W, dx = sx * k - F.x, dy = sy * k - F.y, a = -deg2rad(F.rot || 0);
    let lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
    if (F.flipX) lx = -lx; if (F.flipY) ly = -ly;
    return [lx / F.w + 0.5, ly / F.h + 0.5];
  };
  const pos = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H]; };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.setPointerCapture(e.pointerId); const p = pos(e); cur = { add: st.add, r: st.r, pts: [toNorm(...p)], screen: [p] }; draw(); });
  cv.addEventListener('pointermove', e => { if (!cur) return; const p = pos(e); cur.pts.push(toNorm(...p)); cur.screen.push(p); draw(); });
  const end = () => {
    if (!cur) return;
    const L = ed.doc.layers.find(x => x.id === id), obj = L[key] || {};
    const stroke = { add: cur.add, r: cur.r, pts: cur.pts.filter((p, i) => i % 2 === 0 || i === cur.pts.length - 1).map(([a, b]) => [+a.toFixed(4), +b.toFixed(4)]) };
    cur = null;
    ed.patch(id, { [key]: { ...obj, ...(refId && !obj.shape ? { shape: refId } : {}), paint: [...(obj.paint || []), stroke] } }, 'mb' + id + Date.now());
    draw();
  };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  const s = sheet({ title: target === 'front' ? 'Önde kalacak kısmı fırçala' : 'Sınırı fırçayla düzelt', cls: 'ed-sheet', body: h('div', { class: 'col' },
    h('div', { class: 'mb-stage' }, cv),
    h('div', { class: 'tiny' }, target === 'front' ? 'Göster ile fırçaladığın yerde şekil kişinin önüne geçer; Gizle ile geri arkaya alır.' : 'Göster ile fırçaladığın yerde fotoğraf şeklin dışında da görünür; Gizle ile o kısım saklanır.'),
    segmented([{ value: 'add', label: target === 'front' ? 'Önde göster' : 'Göster' }, { value: 'del', label: target === 'front' ? 'Arkaya al' : 'Gizle' }], 'add', v => { st.add = v === 'add'; }, { cls: 'full' }),
    slider({ label: 'Fırça boyutu', value: Math.round(st.r * 100), min: 1, max: 30, unit: '%', onInput: v => { st.r = v / 100; }, onChange: v => { st.r = v / 100; } }),
    h('div', { class: 'row end' },
      btn('Geri al', () => { const L = ed.doc.layers.find(x => x.id === id), obj = L[key] || {}; if (!(obj.paint || []).length) return; ed.patch(id, { [key]: { ...obj, paint: obj.paint.slice(0, -1) } }); draw(); }, { icon: 'undo', cls: 'sm', id: 'mb-undo' }),
      btn('Bitti', () => s.close(), { cls: 'primary', id: 'mb-done' }))) });
  draw();
  return { close: () => s.close() };
}
