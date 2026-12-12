// Vektör araçları: yazıyı şekle çevir, şekil birleştirme ve kalem aracı.
import { h, btn, toast, sheet, slider, colorField, toggle } from './dom.js';
import { createShapeLayer, addLayer, removeLayer, layerIndex, findLayer } from '../core/doc.js';
import { renderDoc, renderToCanvas, textLayout } from '../core/render.js';
import { aabb } from '../core/geometry.js';
import { parsePath } from '../core/vector.js';
import { textItems } from '../core/vexport.js';
import { pickFace } from '../core/glyphs.js';
import { makeFx } from '../core/effects.js';
import { tightBounds, cmdsToLayerPath, anchorsToCmds, dragHandles, anchorsToLocal, anchorsFromLocal, OPS, combineMasks, alphaMask, maskToPath } from '../core/pathops.js';
import { fontsFor } from './vexportui.js';
import { cache as assetCache } from './assets.js';

const clone = o => JSON.parse(JSON.stringify(o));
const colorOf = L => (L.type === 'shape' ? (L.fill?.on ? L.fill.color : L.stroke?.color) : L.type === 'text' ? L.fill?.color : null) || '#111111';

// ——— Yazıyı şekle çevir ———
export async function textToShape(ed, L = ed.selected()) {
  if (!L || L.type !== 'text') return toast('Önce bir yazı seç');
  const F = await fontsFor({ layers: [L] });
  if (!F) return toast('Yazı tipi verisi inmedi. İnternete bağlanınca bir kere iner, sonra internetsiz çalışır.', { kind: 'bad', ms: 3400 });
  const local = { ...L, x: 0, y: 0, rot: 0, flipX: false, flipY: false, stroke: { on: false }, shadow: { on: false }, opacity: 1 };
  const fb = pickFace(F.index, 'Inter', L.weight || 400);
  const items = textItems(local, { fonts: F.fonts, index: F.index, layout: textLayout, fallback: fb ? F.fonts.get(fb.f) : null });
  if (!items || !items.length) return toast('Yazıda çevrilecek harf yok');
  const main = items[items.length - 1];
  const lp = cmdsToLayerPath(main.cmds, tightBounds(main.cmds));
  if (!lp) return toast('Yazıda çevrilecek harf yok');
  const r = (L.rot || 0) * Math.PI / 180, fx = L.flipX ? -1 : 1, fy = L.flipY ? -1 : 1;
  const ox = lp.x * fx, oy = lp.y * fy;
  const pos = { x: L.x + ox * Math.cos(r) - oy * Math.sin(r), y: L.y + ox * Math.sin(r) + oy * Math.cos(r) };
  const name = (L.text || 'Yazı').replace(/\s+/g, ' ').trim().slice(0, 24);
  const common = { d: lp.d, vb: lp.vb, w: lp.w, h: lp.h, ...pos, rot: L.rot || 0, flipX: !!L.flipX, flipY: !!L.flipY, opacity: L.opacity ?? 1, blend: L.blend || 'normal', locked: false };
  const fill = { on: true, type: L.fill?.type || 'solid', color: L.fill?.color || '#ffffff', color2: L.fill?.color2 || L.fill?.color || '#ffffff', angle: L.fill?.angle ?? 90 };
  const out = [];
  const shadowFx = L.shadow?.on ? [makeFx('drop', { dx: L.shadow.dx || 0, dy: L.shadow.dy || 0, blur: L.shadow.blur || 0, opacity: Math.round((L.shadow.opacity ?? 0.5) * 100), color: L.shadow.color || '#000000' })] : [];
  if (L.stroke?.on && L.stroke.width > 0) out.push(createShapeLayer(ed.doc, 'path', { ...common, name: 'Kontur: ' + name, fill: { ...fill, on: false }, stroke: { on: true, color: L.stroke.color, width: L.stroke.width * 2 }, effects: shadowFx }));
  const face = pickFace(F.index, L.font, L.weight || 400);
  out.push(createShapeLayer(ed.doc, 'path', { ...common, name: 'Şekil: ' + name, fill, stroke: face?.fakeBold ? { on: true, color: fill.color, width: +(L.size * 0.035).toFixed(2) } : { on: false, color: fill.color, width: Math.max(2, Math.round(L.size * 0.03)) }, effects: [...(out.length ? [] : shadowFx), ...clone(L.effects || [])] }));
  const i = layerIndex(ed.doc, L.id);
  removeLayer(ed.doc, L.id);
  out.forEach((S, k) => addLayer(ed.doc, S, i + k));
  ed.select?.(out[out.length - 1].id); ed.commit?.();
  toast('Yazı şekle çevrildi. Harfleri artık tek tek düzenleyebilir, birleştirebilirsin. Geri almak için ⟲', { ms: 3000 });
  return out;
}

// ——— Şekil birleştirme ———
const canCombine = L => L.visible && !L.hide && (L.type === 'shape' || L.type === 'text' || ((L.type === 'logo' || L.type === 'image') && L.assetId));
const overlaps = (a, b) => { const A = aabb(a), B = aabb(b); return A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1; };

export function combineLayers(doc, layers, op, { maxSide = 2400, assets = assetCache } = {}) {
  const pad = L => (L.type === 'shape' && L.stroke?.on ? L.stroke.width : 0) + (L.type === 'text' ? L.size * 0.4 + (L.stroke?.on ? L.stroke.width * 2 : 0) : 0) + 2;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const L of layers) { const b = aabb(L), p = pad(L); x0 = Math.min(x0, b.x0 - p); y0 = Math.min(y0, b.y0 - p); x1 = Math.max(x1, b.x1 + p); y1 = Math.max(y1, b.y1 + p); }
  const bw = x1 - x0, bh = y1 - y0, s = Math.min(6, maxSide / Math.max(bw, bh));
  const mw = Math.max(2, Math.ceil(bw * s)), mh = Math.max(2, Math.ceil(bh * s));
  const cv = document.createElement('canvas'); cv.width = mw; cv.height = mh;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const masks = layers.map(L => {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, mw, mh);
    ctx.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
    renderDoc(ctx, { ...doc, bg: { transparent: true }, layers: [{ ...L, effects: [], shadow: { on: false }, opacity: 1, blend: 'normal', visible: true }] }, assets);
    return alphaMask(ctx.getImageData(0, 0, mw, mh).data);
  });
  const m = combineMasks(masks, op);
  const d = m && maskToPath(m, mw, mh);
  if (!d) return null;
  const cmds = parsePath(d).map(c => (c[0] === 'Z' ? ['Z'] : [c[0], ...c.slice(1).map((v, i) => (i % 2 ? y0 + v / s : x0 + v / s))]));
  return cmdsToLayerPath(cmds, tightBounds(cmds));
}

export function openCombine(ed) {
  const doc = ed.doc, sel = ed.selected();
  const cands = doc.layers.filter(canCombine);
  if (cands.length < 2) return toast('Birleştirmek için en az iki şekil ya da yazı gerekir');
  const chosen = new Set();
  if (sel && canCombine(sel)) { chosen.add(sel.id); cands.forEach(L => { if (L !== sel && overlaps(L, sel) && L.type !== 'image') chosen.add(L.id); }); }
  else cands.filter(L => L.type === 'shape').slice(-2).forEach(L => chosen.add(L.id));
  const st = { op: 'union', removeOld: true };
  const thumb = L => { const c = renderToCanvas({ ...doc, bg: { transparent: true }, layers: [L] }, assetCache, 64, Math.max(1, Math.round(64 * doc.h / doc.w))); c.className = 'cmb-thumb'; return c; };
  const list = h('div', { class: 'cmb-list', id: 'cmb-list' }, cands.slice().reverse().map(L => h('label', { class: 'cmb-row' },
    h('input', { type: 'checkbox', checked: chosen.has(L.id), 'data-id': L.id, onchange: e => { e.target.checked ? chosen.add(L.id) : chosen.delete(L.id); } }), thumb(L), h('span', {}, L.name || 'Katman'))));
  const ops = h('div', { class: 'grid', id: 'cmb-ops' });
  const drawOps = () => ops.replaceChildren(...OPS.map(o => h('button', { type: 'button', class: 'tile' + (o.id === st.op ? ' on' : ''), id: 'cmb-' + o.id, onclick: () => { st.op = o.id; drawOps(); } }, h('b', {}, o.label), h('small', {}, o.small))));
  drawOps();
  const go = btn('Uygula', () => {
    const layers = doc.layers.filter(L => chosen.has(L.id));
    if (layers.length < 2) return toast('En az iki katman seç');
    go.disabled = true;
    try {
      const r = combineLayers(doc, layers, st.op);
      if (!r) return toast(st.op === 'intersect' ? 'Seçtiğin şekillerin ortak alanı yok' : 'Sonuç boş çıktı');
      const bottom = layers[0], c = colorOf(bottom);
      const S = createShapeLayer(doc, 'path', { name: OPS.find(o => o.id === st.op).label + ': ' + (bottom.name || 'şekil'), d: r.d, vb: r.vb, x: r.x, y: r.y, w: r.w, h: r.h,
        fill: bottom.type === 'shape' && bottom.fill?.on ? clone(bottom.fill) : bottom.type === 'text' ? { on: true, type: bottom.fill?.type || 'solid', color: c, color2: bottom.fill?.color2 || c, angle: bottom.fill?.angle ?? 90 } : { on: true, type: 'solid', color: c, color2: c, angle: 90 },
        stroke: { on: false, color: c, width: 4 }, opacity: bottom.opacity ?? 1, effects: clone(bottom.effects || []) });
      const at = layerIndex(doc, bottom.id);
      if (st.removeOld) layers.forEach(L => removeLayer(doc, L.id)); else layers.forEach(L => { L.visible = false; });
      addLayer(doc, S, st.removeOld ? at : layerIndex(doc, layers[layers.length - 1].id) + 1);
      ed.select?.(S.id); ed.commit?.();
      toast(st.removeOld ? 'Şekiller birleşti. Geri almak için ⟲' : 'Şekiller birleşti; eskiler gizlendi (Katmanlar’da duruyor).', { ms: 2400 });
      s.close();
    } finally { go.disabled = false; }
  }, { icon: 'check', cls: 'primary', id: 'cmb-go' });
  const s = sheet({ title: 'Şekilleri birleştir', cls: 'ed-sheet', body: h('div', { id: 'cmb' },
    h('h4', {}, 'İşlem'), ops,
    h('h4', {}, 'Hangi katmanlar'), list,
    toggle('Eski katmanları kaldır', st.removeOld, v => { st.removeOld = v; }),
    h('div', { class: 'tiny' }, 'Yazılar ve logolar da birleşir. Sonuç tek bir vektör şekil olur; renk en alttaki katmandan gelir.'),
    h('div', { class: 'actions' }, go)) });
  return s;
}

// ——— Kalem aracı ———
const MAX_SIDE = 2048;
export async function openPen(ed, layerId = null) {
  const doc = ed.doc;
  const sel = layerId ? findLayer(doc, layerId) : ed.selected();
  const editL = sel && sel.type === 'shape' && sel.kind === 'path' && sel.pen ? sel : null;
  const k = Math.min(1, MAX_SIDE / Math.max(doc.w, doc.h));
  const W = Math.round(doc.w * k), H = Math.round(doc.h * k);
  const under = renderToCanvas({ ...doc, layers: doc.layers.filter(l => l.id !== editL?.id) }, assetCache, Math.max(1, Math.round(W / 2)), Math.max(1, Math.round(H / 2)));
  under.className = 'draw-under';
  const cv = h('canvas', { class: 'draw-canvas pen-canvas', id: 'pen-canvas', width: W, height: H });
  const ctx = cv.getContext('2d');
  const m = Math.min(doc.w, doc.h);
  const st = editL
    ? { anchors: anchorsFromLocal(editL.pen.anchors, editL), closed: !!editL.pen.closed, fillOn: !!editL.fill?.on, fill: editL.fill?.color || '#e8a33d', strokeOn: !!editL.stroke?.on, stroke: editL.stroke?.color || '#111111', width: editL.stroke?.width || 6 }
    : { anchors: [], closed: false, fillOn: true, fill: '#e8a33d', strokeOn: false, stroke: '#111111', width: Math.max(2, Math.round(m * 0.006)) };
  const hist = [];
  const save = () => { hist.push(JSON.stringify({ a: st.anchors, c: st.closed })); if (hist.length > 60) hist.shift(); };

  const scr = () => { const r = cv.getBoundingClientRect(); return (W / (r.width || W)) / k; }; // ekran pikseli → belge birimi
  const posOf = e => { const r = cv.getBoundingClientRect(); return { x: ((e.clientX ?? 0) - r.left) * (W / (r.width || W)) / k, y: ((e.clientY ?? 0) - r.top) * (H / (r.height || H)) / k }; };
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.setTransform(k, 0, 0, k, 0, 0);
    const u = scr(), A = st.anchors;
    if (A.length) {
      const cmds = anchorsToCmds(A, st.closed);
      ctx.beginPath();
      for (const c of cmds) { if (c[0] === 'M') ctx.moveTo(c[1], c[2]); else if (c[0] === 'L') ctx.lineTo(c[1], c[2]); else if (c[0] === 'C') ctx.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]); else ctx.closePath(); }
      if (st.fillOn) { ctx.fillStyle = st.fill; ctx.globalAlpha = 0.85; ctx.fill(); ctx.globalAlpha = 1; }
      if (st.strokeOn) { ctx.strokeStyle = st.stroke; ctx.lineWidth = st.width; ctx.lineJoin = ctx.lineCap = 'round'; ctx.stroke(); }
      ctx.strokeStyle = '#2f9bff'; ctx.lineWidth = 1.5 * u; ctx.stroke();
    }
    A.forEach((a, i) => {
      for (const hd of [a.in, a.out]) if (hd) { ctx.strokeStyle = '#2f9bff'; ctx.lineWidth = u; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(hd.x, hd.y); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hd.x, hd.y, 4 * u, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      const s = (i === 0 && !st.closed && A.length > 2 ? 7 : 5) * u;
      ctx.fillStyle = i === 0 ? '#2f9bff' : '#ffffff'; ctx.strokeStyle = '#2f9bff'; ctx.lineWidth = 1.5 * u;
      ctx.fillRect(a.x - s, a.y - s, 2 * s, 2 * s); ctx.strokeRect(a.x - s, a.y - s, 2 * s, 2 * s);
    });
    info.textContent = !A.length ? 'Nokta koymak için dokun. Eğri için dokunup sürükle.' : st.closed ? 'Şekil kapandı. Noktaları ve tutamakları sürükleyerek düzelt.' : A.length > 2 ? 'Kapatmak için ilk noktaya (mavi kare) dokun ya da “İşe ekle” ile açık çizgi olarak bırak.' : 'Devam et: yeni noktalar ekle.';
  }
  let drag = null;
  cv.addEventListener('pointerdown', e => {
    e.preventDefault?.(); const p = posOf(e), R = 16 * scr(), A = st.anchors;
    cv.setPointerCapture?.(e.pointerId);
    // önce tutamaklar, sonra noktalar
    for (let i = A.length - 1; i >= 0; i--) for (const kind of ['out', 'in']) { const hd = A[i][kind]; if (hd && Math.hypot(hd.x - p.x, hd.y - p.y) < R) { save(); drag = { i, kind }; return; } }
    for (let i = A.length - 1; i >= 0; i--) if (Math.hypot(A[i].x - p.x, A[i].y - p.y) < R) {
      if (i === 0 && !st.closed && A.length > 2) { save(); st.closed = true; drag = { i: 0, kind: 'close', x: p.x, y: p.y }; draw(); return; }
      save(); drag = { i, kind: 'anchor', x: p.x, y: p.y }; return;
    }
    if (st.closed) return;
    save(); A.push({ x: p.x, y: p.y, in: null, out: null }); drag = { i: A.length - 1, kind: 'new' }; draw();
  });
  cv.addEventListener('pointermove', e => {
    if (!drag) return; const p = posOf(e), A = st.anchors, a = A[drag.i]; if (!a) return;
    if (drag.kind === 'new' || drag.kind === 'close') { if (Math.hypot(p.x - a.x, p.y - a.y) > 6 * scr()) A[drag.i] = dragHandles(a, p.x, p.y); }
    else if (drag.kind === 'anchor') { const dx = p.x - drag.x, dy = p.y - drag.y; drag.x = p.x; drag.y = p.y; const mv = q => (q ? { x: q.x + dx, y: q.y + dy } : null); A[drag.i] = { x: a.x + dx, y: a.y + dy, in: mv(a.in), out: mv(a.out) }; }
    else { const o = drag.kind === 'out' ? 'in' : 'out', other = a[o]; const len = other ? Math.hypot(other.x - a.x, other.y - a.y) : 0, dl = Math.hypot(p.x - a.x, p.y - a.y) || 1;
      A[drag.i] = { ...a, [drag.kind]: { x: p.x, y: p.y }, [o]: other ? { x: a.x - (p.x - a.x) * len / dl, y: a.y - (p.y - a.y) * len / dl } : null }; }
    draw();
  });
  const end = () => { drag = null; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

  const info = h('div', { class: 'hint', id: 'pen-info' });
  const undoB = btn('Geri al', () => { const s0 = hist.pop(); if (!s0) return; const o = JSON.parse(s0); st.anchors = o.a; st.closed = o.c; draw(); }, { icon: 'undo', cls: 'sm', id: 'pen-undo' });
  const openB = btn('Kapat / aç', () => { if (st.anchors.length < 3) return toast('Kapatmak için en az 3 nokta gerekir'); save(); st.closed = !st.closed; draw(); }, { cls: 'sm', id: 'pen-close' });
  const cornerB = btn('Son noktayı köşe yap', () => { const a = st.anchors[st.anchors.length - 1]; if (!a) return; save(); st.anchors[st.anchors.length - 1] = { ...a, in: null, out: null }; draw(); }, { cls: 'sm ghost', id: 'pen-corner' });
  const applyB = btn(editL ? 'Şekli güncelle' : 'İşe ekle', () => apply(), { icon: 'check', cls: 'primary', id: 'pen-apply' });
  const swatches = ['#ffffff', '#111111', '#e8a33d', '#d9482b', '#2f6fde', '#2bb673', '#f5d547', '#9b59b6'];
  const controls = h('div', { class: 'col adv-controls' },
    toggle('Dolgu', st.fillOn, v => { st.fillOn = v; draw(); }),
    colorField('Dolgu rengi', st.fill, v => { st.fill = v; draw(); }, v => { st.fill = v; draw(); }, { swatches }),
    toggle('Çizgi', st.strokeOn, v => { st.strokeOn = v; draw(); }),
    colorField('Çizgi rengi', st.stroke, v => { st.stroke = v; draw(); }, v => { st.stroke = v; draw(); }, { swatches }),
    slider({ label: 'Çizgi kalınlığı', value: st.width, min: 1, max: Math.max(60, Math.round(m * 0.05)), unit: 'px', onInput: v => { st.width = v; draw(); } }));

  function apply() {
    const A = st.anchors;
    if (A.length < 2) return toast('En az iki nokta koy');
    if (!st.fillOn && !st.strokeOn) return toast('Dolgu ya da çizgiden birini aç');
    const cmds = anchorsToCmds(A, st.closed), lp = cmdsToLayerPath(cmds, tightBounds(cmds));
    const fill = { on: st.fillOn && (st.closed || A.length > 2), type: 'solid', color: st.fill, color2: st.fill, angle: 90 };
    const stroke = { on: st.strokeOn || !fill.on, color: st.stroke, width: st.width };
    const props = { d: lp.d, vb: lp.vb, x: lp.x, y: lp.y, w: lp.w, h: lp.h, rot: 0, flipX: false, flipY: false, fill, stroke, pen: { anchors: anchorsToLocal(A, lp), closed: st.closed } };
    if (editL) ed.patch(editL.id, props);
    else { const L = createShapeLayer(doc, 'path', { name: st.closed ? 'Kalem şekli' : 'Kalem çizgisi', ...props }); addLayer(doc, L); ed.select?.(L.id); ed.commit?.(); }
    toast(editL ? 'Şekil güncellendi' : 'Şekil eklendi. Sonra düzeltmek için seçip Logo stüdyosu › Kalem.', { ms: 2400 });
    s.close();
  }
  const stage = h('div', { class: 'adv-stage draw-stage', style: { aspectRatio: `${W} / ${H}` } }, under, cv);
  const s = sheet({ title: editL ? 'Kalem: şekli düzenle' : 'Kalem aracı', cls: 'adv-sheet', full: true,
    body: h('div', { class: 'adv draw pen' }, stage, info, h('div', { class: 'btnrow adv-actions' }, undoB, openB, cornerB, applyB), controls) });
  requestAnimationFrame(draw); draw();
  return { close: () => s.close(), canvas: cv, state: st };
}
