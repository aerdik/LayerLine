// Çizim stüdyosu: parmak ya da Apple Pencil ile serbest çizim (kalem, fırça, keçeli kalem, silgi).
// Çizim şeffaf bir katman olarak işe eklenir; sonradan seçip "Çizimi düzenle" ile devam edilebilir.
import { fingerTapAction, maxDrift } from '../core/gestures.js';
import { h, btn, toast, sheet, slider, colorField, confirmBox, toggle } from './dom.js';
import { createImageLayer, addLayer } from '../core/doc.js';
import { renderToCanvas } from '../core/render.js';
import { cache as assetCache, importCanvasAsset } from './assets.js';

export const BRUSHES = [
  { id: 'pen', label: 'Kalem', hard: true, alpha: 1, pressure: 0.7 },
  { id: 'brush', label: 'Fırça', hard: false, alpha: 0.85, pressure: 0.9 },
  { id: 'marker', label: 'Keçeli', hard: true, alpha: 0.35, pressure: 0 },
  { id: 'pencil', label: 'Kurşun kalem', hard: true, alpha: 0.75, pressure: 0.5, grain: true },
  { id: 'eraser', label: 'Silgi', hard: true, alpha: 1, pressure: 0.3, erase: true },
];
const MAX_SIDE = 2048, UNDO = 25;

// Basınçla kalınlık: Apple Pencil basıncı yoksa (parmak) 0.5 sayılır
export const widthAt = (size, pressure, k) => Math.max(0.5, size * (1 - k + k * 2 * (pressure || 0.5)));

export async function openDraw(ed, layerId = null) {
  const doc = ed.doc;
  const k = Math.min(1, MAX_SIDE / Math.max(doc.w, doc.h));
  const W = Math.round(doc.w * k), H = Math.round(doc.h * k);
  const editL = layerId ? doc.layers.find(l => l.id === layerId && l.drawing) : null;
  // alttaki iş (çizilen katman hariç) bağlam için gösterilir
  const under = renderToCanvas({ ...doc, layers: doc.layers.filter(l => l.id !== editL?.id) }, assetCache, Math.max(1, Math.round(W / 2)), Math.max(1, Math.round(H / 2)));
  under.className = 'draw-under';
  const cv = h('canvas', { class: 'draw-canvas', id: 'draw-canvas', width: W, height: H });
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  if (editL) { const a = assetCache.get(editL.assetId); if (a?.img) ctx.drawImage(a.img, 0, 0, W, H); }
  const st = { brush: 'pen', size: Math.round(Math.max(W, H) / 150), color: '#111111', opacity: 100, dirty: false, penOnly: false };
  let penT = null;
  const undo = [], redo = [];
  const snap = () => { undo.push(ctx.getImageData(0, 0, W, H)); if (undo.length > UNDO) undo.shift(); redo.length = 0; };

  // ——— çizim ———
  const layer = document.createElement('canvas'); layer.width = W; layer.height = H; const lx = layer.getContext('2d');
  let pts = null, base = null;
  const posOf = e => { const r = cv.getBoundingClientRect(); return { x: ((e.clientX ?? 0) - r.left) * (W / (r.width || W)), y: ((e.clientY ?? 0) - r.top) * (H / (r.height || H)), p: e.pointerType === 'pen' ? (e.pressure || 0.5) : 0.5 }; };
  function strokeTo() {
    const B = BRUSHES.find(b => b.id === st.brush);
    lx.clearRect(0, 0, W, H);
    lx.lineCap = 'round'; lx.lineJoin = 'round';
    lx.strokeStyle = B.erase ? '#000' : st.color; lx.fillStyle = lx.strokeStyle;
    lx.filter = B.hard ? 'none' : `blur(${Math.max(1, st.size * 0.18)}px)`;
    // yumuşatılmış eğri: ara noktalardan geçen ikinci derece eğriler, her parça kendi basınç kalınlığıyla
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], m0 = i > 1 ? { x: (pts[i - 2].x + a.x) / 2, y: (pts[i - 2].y + a.y) / 2 } : a, m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      lx.lineWidth = widthAt(st.size, (a.p + b.p) / 2, B.pressure);
      lx.beginPath(); lx.moveTo(m0.x, m0.y); lx.quadraticCurveTo(a.x, a.y, m1.x, m1.y); lx.stroke();
    }
    if (pts.length === 1) { lx.beginPath(); lx.arc(pts[0].x, pts[0].y, widthAt(st.size, pts[0].p, B.pressure) / 2, 0, Math.PI * 2); lx.fill(); }
    lx.filter = 'none';
    if (B.grain) { lx.globalCompositeOperation = 'destination-out'; for (let i = 0; i < pts.length * 6; i++) { const q = pts[(Math.random() * pts.length) | 0]; lx.fillRect(q.x + (Math.random() - 0.5) * st.size, q.y + (Math.random() - 0.5) * st.size, 1, 1); } lx.globalCompositeOperation = 'source-over'; }
    ctx.putImageData(base, 0, 0);
    ctx.globalAlpha = B.alpha * st.opacity / 100;
    ctx.globalCompositeOperation = B.erase ? 'destination-out' : 'source-over';
    ctx.drawImage(layer, 0, 0);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  // Apple Pencil: kalem görülünce avuç/parmak çizmez (avuç reddi); parmakla iki dokunuş geri al, üç dokunuş yinele
  const touches = new Map(); let ftap = null, drawId = null, keepRedo = [];
  const cancelStroke = () => { if (!pts) return; ctx.putImageData(base, 0, 0); undo.pop(); redo.push(...keepRedo); keepRedo = []; pts = null; base = null; drawId = null; };
  cv.addEventListener('pointerdown', e => {
    e.preventDefault?.();
    if (e.pointerType === 'pen' && !st.penOnly) { st.penOnly = true; penT?.querySelector('input') && (penT.querySelector('input').checked = true); }
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, { sx: e.clientX, sy: e.clientY });
      if (touches.size >= 2) {
        if (!ftap) ftap = { t: performance.now(), n: 2, starts: new Map([...touches].map(([k, v]) => [k, { ...v }])), drift: 0 };
        else { ftap.n = Math.max(ftap.n, touches.size); ftap.starts.set(e.pointerId, { sx: e.clientX, sy: e.clientY }); }
        cancelStroke(); return;
      }
      if (st.penOnly) return;
    }
    if (pts) return;
    keepRedo = redo.slice(); snap(); base = ctx.getImageData(0, 0, W, H); pts = [posOf(e)]; drawId = e.pointerId; cv.setPointerCapture?.(e.pointerId); strokeTo();
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' && touches.has(e.pointerId)) { touches.set(e.pointerId, { sx: e.clientX, sy: e.clientY }); if (ftap) ftap.drift = Math.max(ftap.drift, maxDrift(ftap.starts, touches)); }
    if (!pts || e.pointerId !== drawId) return;
    const evs = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
    let added = false;
    for (const ce of (evs.length ? evs : [e])) { const q = posOf(ce), l = pts[pts.length - 1]; if (Math.hypot(q.x - l.x, q.y - l.y) < 0.8) continue; pts.push(q); added = true; }
    if (added) strokeTo();
  });
  const end = e => {
    if (e && e.pointerType === 'touch') {
      touches.delete(e.pointerId);
      if (ftap && touches.size === 0) {
        const act = fingerTapAction({ n: ftap.n, ms: performance.now() - ftap.t, move: ftap.drift }); ftap = null;
        if (act === 'undo') undoB.click(); else if (act === 'redo') redoB.click();
        if (act) toast(act === 'undo' ? 'Geri alındı' : 'Yinelendi', { ms: 700 });
      }
    }
    if (!pts || (e && e.pointerId !== drawId)) return; pts = null; base = null; drawId = null; st.dirty = true;
  };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

  // ——— kontroller ———
  const chips = h('div', { class: 'chips', id: 'draw-brushes' });
  const drawChips = () => chips.replaceChildren(...BRUSHES.map(b => h('button', { type: 'button', class: 'chip' + (b.id === st.brush ? ' on' : ''), id: 'draw-b-' + b.id, onclick: () => { st.brush = b.id; drawChips(); } }, b.label)));
  drawChips();
  const swatches = ['#ffffff', '#111111', '#e8a33d', '#d9482b', '#2f6fde', '#2bb673', '#f5d547', '#9b59b6'];
  const controls = h('div', { class: 'col adv-controls' },
    h('div', { class: 'hint' }, 'Parmağınla ya da Apple Pencil ile çiz. Kalemde bastırdıkça çizgi kalınlaşır. İki parmakla dokun: geri al, üç parmakla dokun: yinele.'),
    chips,
    (penT = toggle('Sadece kalemle çiz (avuç dokunsa çizmez)', st.penOnly, v => { st.penOnly = v; }, { id: 'draw-penonly' })),
    slider({ label: 'Kalınlık', value: st.size, min: 1, max: 200, unit: 'px', onInput: v => { st.size = v; } }),
    slider({ label: 'Saydamlık', value: st.opacity, min: 5, max: 100, unit: '%', onInput: v => { st.opacity = v; } }),
    colorField('Renk', st.color, v => { st.color = v; }, v => { st.color = v; }, { swatches }));
  const undoB = btn('Geri al', () => { if (!undo.length) return; redo.push(ctx.getImageData(0, 0, W, H)); ctx.putImageData(undo.pop(), 0, 0); }, { icon: 'undo', cls: 'sm', id: 'draw-undo' });
  const redoB = btn('Yinele', () => { if (!redo.length) return; undo.push(ctx.getImageData(0, 0, W, H)); ctx.putImageData(redo.pop(), 0, 0); }, { icon: 'redo', cls: 'sm', id: 'draw-redo' });
  const clearB = btn('Temizle', async () => { if (await confirmBox('Çizim temizlensin mi?', 'Geri al ile geri getirebilirsin.', { ok: 'Temizle' })) { snap(); ctx.clearRect(0, 0, W, H); st.dirty = true; } }, { cls: 'sm ghost', id: 'draw-clear' });
  const applyB = btn(editL ? 'Çizimi güncelle' : 'İşe ekle', () => apply(), { icon: 'check', cls: 'primary', id: 'draw-apply' });

  async function apply() {
    const d = ctx.getImageData(0, 0, W, H).data; let any = false; for (let i = 3; i < d.length; i += 16) if (d[i]) { any = true; break; }
    if (!any && !editL) return toast('Önce bir şey çiz');
    applyB.disabled = true;
    try {
      const na = await importCanvasAsset(cv, { name: 'cizim.png', kind: 'photo', type: 'image/png', meta: { tool: 'draw' } });
      if (editL) ed.patch(editL.id, { assetId: na.id, natW: na.w, natH: na.h });
      else {
        const L = createImageLayer(ed.doc, { assetId: na.id, natW: na.w, natH: na.h, name: 'Çizim', fit: 'contain' });
        L.drawing = true; addLayer(ed.doc, L); ed.select?.(L.id); ed.commit?.();
      }
      toast(editL ? 'Çizim güncellendi' : 'Çizim işe eklendi. Taşıyabilir, büyütebilir, karışım modu verebilirsin.', { ms: 2200 });
      st.dirty = false; s.close();
    } catch (e) { toast('Eklenemedi: ' + (e.message || e), { kind: 'bad' }); }
    finally { applyB.disabled = false; }
  }
  const stage = h('div', { class: 'adv-stage draw-stage', style: { aspectRatio: `${W} / ${H}` } }, under, cv);
  const s = sheet({ title: editL ? 'Çizimi düzenle' : 'Çizim', cls: 'adv-sheet', full: true,
    body: h('div', { class: 'adv draw' }, stage, h('div', { class: 'btnrow adv-actions' }, undoB, redoB, clearB, applyB), controls) });
  return { close: () => s.close(), canvas: cv, state: st };
}
