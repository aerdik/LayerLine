// Parsel sınırı aracı: fotoğrafın üstünde köşelere dokun, köşeleri sürükleyerek düzelt,
// ada / parsel / m² yaz; yarı saydam alan, sınır çizgisi, etiket ve not düzenlenebilir katman olarak eklenir.
import { h, btn, toast, sheet, slider, colorField, toggle, segmented, field } from './dom.js';
import { addLayer, removeLayer, layerIndex, findLayer } from '../core/doc.js';
import { renderToCanvas } from '../core/render.js';
import { buildParcelLayers, PARCEL_COLORS, PARCEL_NOTE, selfIntersects, parcelLabel } from '../core/parcel.js';
import { cache as assetCache } from './assets.js';
import { kv } from '../core/store.js';

const MAX_SIDE = 1400;

// Mesafe: nokta - doğru parçası
function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, L = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

export async function openParcel(ed, layerId = null) {
  const doc = ed.doc;
  const sel = layerId ? findLayer(doc, layerId) : ed.selected?.();
  const group = sel?.parcel || null;
  const groupLayers = group ? doc.layers.filter(l => l.parcel === group) : [];
  const old = groupLayers.find(l => l.parcelPts) || null;
  const last = (await kv.get('parcelLast').catch(() => null)) || {};
  const st = old
    ? { pts: old.parcelPts.map(p => ({ ...p })), ...old.parcelOpt }
    : { pts: [], color: last.color || '#ffd23f', fillOpacity: last.fillOpacity ?? 0.28, label: true, note: last.note ?? true, noteText: last.noteText || PARCEL_NOTE, ada: '', parsel: '', m2: '', unit: last.unit || 'm2', extra: '' };
  const k = Math.min(1, MAX_SIDE / Math.max(doc.w, doc.h));
  const W = Math.round(doc.w * k), H = Math.round(doc.h * k);
  const under = renderToCanvas({ ...doc, layers: doc.layers.filter(l => !group || l.parcel !== group) }, assetCache, Math.max(1, Math.round(W / 2)), Math.max(1, Math.round(H / 2)));
  under.className = 'draw-under full';
  const cv = h('canvas', { class: 'draw-canvas parcel-canvas', id: 'parcel-canvas', width: W, height: H });
  const ctx = cv.getContext('2d');
  const hist = [];
  const save = () => { hist.push(JSON.stringify(st.pts)); if (hist.length > 80) hist.shift(); };
  const scr = () => { const r = cv.getBoundingClientRect(); return (W / (r.width || W)) / k; };
  const posOf = e => { const r = cv.getBoundingClientRect(); return { x: ((e.clientX ?? 0) - r.left) * (W / (r.width || W)) / k, y: ((e.clientY ?? 0) - r.top) * (H / (r.height || H)) / k }; };

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.setTransform(k, 0, 0, k, 0, 0);
    const P = st.pts, u = scr();
    if (P.length) {
      ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      if (P.length > 2) { ctx.closePath(); ctx.globalAlpha = st.fillOpacity; ctx.fillStyle = st.color; ctx.fill(); ctx.globalAlpha = 1; }
      ctx.strokeStyle = st.color; ctx.lineWidth = Math.max(2 * u, Math.min(doc.w, doc.h) * 0.006); ctx.lineJoin = 'round'; ctx.stroke();
    }
    P.forEach((p, i) => {
      const s = 7 * u; ctx.fillStyle = i === 0 ? '#2f9bff' : '#ffffff'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5 * u;
      ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    const bad = P.length > 3 && selfIntersects(P);
    info.textContent = !P.length ? 'Parselin köşelerine sırayla dokun. En az 3 köşe.' : P.length < 3 ? `${P.length} köşe. Devam et.` : bad ? 'Kenarlar birbirini kesiyor: köşeleri sırayla (saat yönünde ya da tersine) koy ya da sürükleyip düzelt.' : `${P.length} köşe. Köşeleri sürükleyerek düzelt; kenara dokununca araya köşe eklenir.`;
    info.classList.toggle('warn-tx', bad);
    preview.textContent = st.label ? parcelLabel(st).replace(/\n/g, '  ·  ') || 'Etikete yazı girmedin' : 'Etiket kapalı';
  }
  let drag = null;
  cv.addEventListener('pointerdown', e => {
    e.preventDefault?.(); const p = posOf(e), R = 18 * scr(), P = st.pts;
    cv.setPointerCapture?.(e.pointerId);
    for (let i = P.length - 1; i >= 0; i--) if (Math.hypot(P[i].x - p.x, P[i].y - p.y) < R) { save(); drag = { i }; return; }
    if (P.length >= 3) for (let i = 0; i < P.length; i++) if (segDist(p, P[i], P[(i + 1) % P.length]) < R * 0.7) { save(); P.splice(i + 1, 0, p); drag = { i: i + 1 }; draw(); return; }
    save(); P.push(p); drag = { i: P.length - 1 }; draw();
  });
  cv.addEventListener('pointermove', e => { if (!drag) return; const p = posOf(e); st.pts[drag.i] = { x: Math.max(0, Math.min(doc.w, p.x)), y: Math.max(0, Math.min(doc.h, p.y)) }; draw(); });
  const end = () => { drag = null; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

  const info = h('div', { class: 'hint', id: 'parcel-info' });
  const preview = h('div', { class: 'tiny', id: 'parcel-label-prev' });
  const inp = (key, ph, mode) => { const i = h('input', { class: 'inp', value: st[key] || '', placeholder: ph, inputmode: mode, id: 'parcel-' + key, oninput: () => { st[key] = i.value; draw(); } }); return i; };
  const unitSeg = segmented([{ value: 'm2', label: 'm²' }, { value: 'donum', label: 'Dönüm' }, { value: 'both', label: 'İkisi' }], st.unit, v => { st.unit = v; draw(); }, { cls: 'full' });
  const noteInp = h('input', { class: 'inp', value: st.noteText, id: 'parcel-note-text', oninput: () => { st.noteText = noteInp.value; } });
  const controls = h('div', { class: 'col adv-controls' },
    h('div', { class: 'row' }, field('Ada', inp('ada', 'Ör. 123', 'numeric')), field('Parsel', inp('parsel', 'Ör. 4', 'numeric'))),
    field('Alan (tapudaki)', inp('m2', 'Ör. 2450', 'decimal')), unitSeg,
    field('Ek satır (isteğe bağlı)', inp('extra', 'Ör. İmarlı · Yola cepheli')),
    preview,
    toggle('Etiket göster', st.label, v => { st.label = v; draw(); }),
    colorField('Renk', st.color, v => { st.color = v; draw(); }, v => { st.color = v; draw(); }, { swatches: PARCEL_COLORS }),
    slider({ label: 'Alan saydamlığı', value: Math.round(st.fillOpacity * 100), min: 0, max: 80, unit: '%', onInput: v => { st.fillOpacity = v / 100; draw(); } }),
    toggle('“Sınırlar yaklaşıktır” notu', st.note, v => { st.note = v; noteInp.classList.toggle('hidden', !v); }), noteInp,
    h('div', { class: 'tiny' }, 'Alan fotoğraftan ölçülmez (drone açısı yanıltır); tapudaki değeri yaz. Hepsi ayrı katman olur, sonra tek tek taşıyıp düzenleyebilirsin.'));
  noteInp.classList.toggle('hidden', !st.note);

  function apply() {
    if (st.pts.length < 3) return toast('En az üç köşe koy');
    if (selfIntersects(st.pts)) return toast('Kenarlar birbirini kesiyor; köşeleri düzelt');
    const opt = { color: st.color, fillOpacity: st.fillOpacity, label: st.label, note: st.note, noteText: st.noteText.trim(), ada: st.ada, parsel: st.parsel, m2: st.m2, unit: st.unit, extra: st.extra };
    const layers = buildParcelLayers(doc, st.pts, opt);
    const border = layers.find(l => l.name === 'Parsel sınırı');
    border.parcelPts = st.pts.map(p => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 }));
    border.parcelOpt = opt;
    let at = doc.layers.length;
    if (groupLayers.length) { at = Math.min(...groupLayers.map(l => layerIndex(doc, l.id)).filter(i => i >= 0)); for (const l of groupLayers) removeLayer(doc, l.id); }
    layers.forEach((L, i) => addLayer(doc, L, at + i));
    ed.select?.(border.id); ed.commit?.();
    kv.set('parcelLast', { color: st.color, fillOpacity: st.fillOpacity, note: st.note, noteText: st.noteText, unit: st.unit }).catch(() => {});
    toast(old ? 'Parsel güncellendi' : 'Parsel eklendi. Sınırı seçip “Parseli düzenle” ile köşeleri değiştirebilirsin.', { ms: 2600 });
    s.close();
  }
  const undoB = btn('Geri al', () => { const o = hist.pop(); if (!o) return; st.pts = JSON.parse(o); draw(); }, { icon: 'undo', cls: 'sm', id: 'parcel-undo' });
  const clearB = btn('Temizle', () => { if (!st.pts.length) return; save(); st.pts = []; draw(); }, { icon: 'trash', cls: 'sm ghost', id: 'parcel-clear' });
  const applyB = btn(old ? 'Parseli güncelle' : 'İşe ekle', () => apply(), { icon: 'check', cls: 'primary', id: 'parcel-apply' });
  const stage = h('div', { class: 'adv-stage draw-stage', style: { aspectRatio: `${W} / ${H}` } }, under, cv);
  const s = sheet({ title: old ? 'Parseli düzenle' : 'Parsel sınırı', cls: 'adv-sheet', full: true,
    body: h('div', { class: 'adv draw parcel' }, stage, info, h('div', { class: 'btnrow adv-actions' }, undoB, clearB, applyB), controls) });
  requestAnimationFrame(draw); draw();
  return { close: () => s.close(), canvas: cv, state: st, apply };
}
