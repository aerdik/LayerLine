// Kat planı: odaları adı ve ölçüsüyle ekle, önizlemede sürükleyip yan yana diz (kenarlar yapışır),
// kapı / pencere tarafını seç; plan düzenlenebilir katmanlar olarak işe eklenir, sonra yeniden düzenlenir.
import { h, btn, toast, sheet, toggle, colorField, field } from './dom.js';
import { addLayer, removeLayer, layerIndex, findLayer } from '../core/doc.js';
import { renderToCanvas } from '../core/render.js';
import { cache as assetCache } from './assets.js';
import { ensureFont } from './fonts.js';
import { kv } from '../core/store.js';
import { ROOM_PRESETS, SIDES, makeRoom, newPlan, autoPlace, placeNew, planFrame, snapRoom, buildPlanLayers, roomArea, totalArea, fmtM2 } from '../core/floorplan.js';

const MAX_SIDE = 1000;

export async function openFloorPlan(ed, layerId = null) {
  const doc = ed.doc;
  const sel0 = layerId ? findLayer(doc, layerId) : ed.selected?.();
  const group = sel0?.fpGroup || null;
  const groupLayers = group ? doc.layers.filter(l => l.fpGroup === group) : [];
  const old = groupLayers.find(l => l.floorplan) || null;
  const lastStyle = (await kv.get('fpLast').catch(() => null)) || {};
  const plan = old ? JSON.parse(JSON.stringify(old.floorplan)) : { ...newPlan(), ...lastStyle };
  if (!old) { for (const [n, w, l] of [ROOM_PRESETS[0], ROOM_PRESETS[1], ROOM_PRESETS[2], ROOM_PRESETS[4]]) plan.rooms.push(makeRoom(n, w, l)); autoPlace(plan.rooms); }
  let sel = plan.rooms[0]?.id || null;
  await ensureFont('Montserrat', 600).catch(() => {}); await ensureFont('Montserrat', 800).catch(() => {});

  const k = Math.min(1, MAX_SIDE / Math.max(doc.w, doc.h));
  const W = Math.round(doc.w * k), H = Math.round(doc.h * k);
  const cv = h('canvas', { class: 'draw-canvas fp-canvas', id: 'fp-canvas', width: W, height: H, style: { background: '#fff' } });
  const ctx = cv.getContext('2d');
  const posOf = e => { const r = cv.getBoundingClientRect(); return { x: ((e.clientX ?? 0) - r.left) * (W / (r.width || W)) / k, y: ((e.clientY ?? 0) - r.top) * (H / (r.height || H)) / k }; };
  let frame = planFrame(doc, plan);

  function paint() {
    frame = planFrame(doc, plan);
    const tmp = { ...doc, bg: { ...doc.bg, transparent: false }, layers: [...doc.layers.filter(l => !group || l.fpGroup !== group), ...buildPlanLayers(doc, plan)] };
    const c = renderToCanvas(tmp, assetCache, W, H);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.drawImage(c, 0, 0);
    const r = plan.rooms.find(x => x.id === sel);
    if (r) { ctx.setTransform(k, 0, 0, k, 0, 0); ctx.strokeStyle = '#2f9bff'; ctx.lineWidth = 3 / k; ctx.setLineDash([10 / k, 6 / k]); ctx.strokeRect(frame.ox + r.x * frame.s, frame.oy + r.y * frame.s, r.w * frame.s, r.l * frame.s); ctx.setLineDash([]); }
    total.textContent = `${plan.rooms.length} oda · Toplam ${fmtM2(totalArea(plan))}`;
  }
  let drag = null;
  cv.addEventListener('pointerdown', e => {
    e.preventDefault?.(); const p = posOf(e);
    const mx = (p.x - frame.ox) / frame.s, my = (p.y - frame.oy) / frame.s;
    const hit = [...plan.rooms].reverse().find(r => mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.l);
    if (!hit) return;
    cv.setPointerCapture?.(e.pointerId);
    sel = hit.id; drag = { id: hit.id, dx: mx - hit.x, dy: my - hit.y, s: frame.s, ox: frame.ox, oy: frame.oy };
    drawRows(); paint();
  });
  cv.addEventListener('pointermove', e => {
    if (!drag) return; const p = posOf(e), r = plan.rooms.find(x => x.id === drag.id); if (!r) return;
    // sürüklerken ölçek sabit kalsın (plan büyüdükçe kaymasın)
    const mx = (p.x - drag.ox) / drag.s, my = (p.y - drag.oy) / drag.s;
    const q = snapRoom(plan, r.id, mx - drag.dx, my - drag.dy);
    r.x = q.x; r.y = q.y; paint();
  });
  const end = () => { drag = null; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

  const total = h('div', { class: 'fp-total', id: 'fp-total' });
  const rows = h('div', { class: 'col fp-rows', id: 'fp-rows' });
  const num = (v, on, id) => { const i = h('input', { class: 'inp', type: 'number', step: '0.1', min: '0.5', max: '50', inputmode: 'decimal', value: v, id, onchange: () => { const n = Math.min(50, Math.max(0.5, parseFloat(String(i.value).replace(',', '.')) || 0.5)); i.value = n; on(Math.round(n * 10) / 10); paint(); } }); return i; };
  const sideSel = (v, on, id, lbl) => { const s = h('select', { class: 'inp', id, 'aria-label': lbl, onchange: () => { on(s.value); paint(); } }, SIDES.map(o => h('option', { value: o.id, selected: o.id === (v || '') }, `${lbl}: ${o.label}`))); return s; };
  function drawRows() {
    rows.replaceChildren(...plan.rooms.flatMap((r, i) => {
      const name = h('input', { class: 'inp', value: r.name, id: 'fp-name-' + i, 'aria-label': 'Oda adı', onfocus: () => { sel = r.id; paint(); }, oninput: () => { r.name = name.value; paint(); } });
      const del = btn('', () => { plan.rooms.splice(i, 1); if (sel === r.id) sel = plan.rooms[0]?.id || null; drawRows(); paint(); }, { icon: 'trash', cls: 'sm ghost', title: 'Odayı sil', id: 'fp-del-' + i });
      return [
        h('div', { class: 'fp-row' + (r.id === sel ? ' sel' : '') }, name, num(r.w, v => { r.w = v; }, 'fp-w-' + i), num(r.l, v => { r.l = v; }, 'fp-l-' + i), del),
        h('div', { class: 'fp-row2' }, sideSel(r.door, v => { r.door = v; }, 'fp-door-' + i, 'Kapı'), sideSel(r.window, v => { r.window = v; }, 'fp-win-' + i, 'Pencere')),
      ];
    }));
  }
  const presetSel = h('select', { class: 'inp', id: 'fp-preset', onchange: () => {
    const p = ROOM_PRESETS.find(x => x[0] === presetSel.value); presetSel.value = ''; if (!p) return;
    const r = placeNew(plan, makeRoom(p[0], p[1], p[2])); plan.rooms.push(r); sel = r.id; drawRows(); paint();
  } }, h('option', { value: '' }, '+ Oda ekle…'), ROOM_PRESETS.map(([n, w, l]) => h('option', { value: n }, `${n} (${w} × ${l} m)`)));
  const reflow = btn('Odaları yeniden diz', () => { autoPlace(plan.rooms); paint(); }, { icon: 'grid', cls: 'sm', id: 'fp-reflow' });
  const titleIn = h('input', { class: 'inp', id: 'fp-title', value: plan.title || '', placeholder: 'Ör. 3+1 Daire · 125 m² brüt', oninput: () => { plan.title = titleIn.value; paint(); } });

  function apply() {
    if (!plan.rooms.length) return toast('En az bir oda ekle');
    const layers = buildPlanLayers(doc, plan);
    let at = doc.layers.length;
    if (groupLayers.length) { at = Math.min(...groupLayers.map(l => layerIndex(doc, l.id)).filter(i => i >= 0)); for (const l of groupLayers) removeLayer(doc, l.id); }
    layers.forEach((L, i) => addLayer(doc, L, at + i));
    ed.select?.(layers[0].id); ed.commit?.();
    kv.set('fpLast', { wall: plan.wall, floor: plan.floor, text: plan.text, showDims: plan.showDims, showTotal: plan.showTotal, note: plan.note }).catch(() => {});
    toast(old ? 'Plan güncellendi' : 'Kat planı eklendi. Bir odayı seçip “Planı düzenle” ile değiştirebilirsin.', { ms: 2400 });
    s.close();
  }
  const applyB = btn(old ? 'Planı güncelle' : 'İşe ekle', () => apply(), { icon: 'check', cls: 'primary', id: 'fp-apply' });
  const stage = h('div', { class: 'adv-stage draw-stage', style: { aspectRatio: `${W} / ${H}` } }, cv);
  const s = sheet({ title: old ? 'Planı düzenle' : 'Kat planı', cls: 'adv-sheet', full: true,
    body: h('div', { class: 'adv draw fp' }, stage,
      h('div', { class: 'hint' }, 'Odayı sürükleyip yanındakine dayaya; kenarlar yapışır. Ölçüleri metre olarak yaz.'),
      h('div', { class: 'btnrow adv-actions' }, total, applyB),
      h('div', { class: 'col adv-controls' },
        h('div', { class: 'row' }, presetSel, reflow), rows,
        field('Başlık (isteğe bağlı)', titleIn),
        toggle('Oda ölçülerini yaz', plan.showDims, v => { plan.showDims = v; paint(); }),
        toggle('Toplam alanı yaz', plan.showTotal, v => { plan.showTotal = v; paint(); }),
        toggle('“Ölçüler yaklaşıktır” notu', plan.note, v => { plan.note = v; paint(); }),
        colorField('Duvar ve yazı rengi', plan.wall, v => { plan.wall = v; plan.text = v; paint(); }, v => { plan.wall = v; plan.text = v; paint(); }, { swatches: ['#2b2b2b', '#1f3a5f', '#5a4632', '#000000'] }),
        colorField('Zemin rengi', plan.floor, v => { plan.floor = v; paint(); }, v => { plan.floor = v; paint(); }, { swatches: ['#f6f3ee', '#ffffff', '#eef2f6', '#f3ece2'] }),
        h('div', { class: 'tiny' }, 'Toplam, oda ölçülerinden hesaplanır (net). Tapudaki brüt alanı başlığa yazabilirsin.'))) });
  drawRows(); paint();
  return { close: () => s.close(), plan, apply, paint };
}
