// Perspektif aracı ekranı: seçili öğeyi (logo, yazı, şekil, materyal grubu) fotoğraftaki duvara, tabelaya,
// ekrana ya da vitrine dört köşeden oturtur. Köşe ve kenar tutamaçları, parmağın altını gösteren büyüteç,
// perspektif ızgarası (1 ve 2 noktalı), çizgilere ve ızgaraya yapıştırma, "Otomatik oturt" (yüzeye dokun),
// ışık/doku aktarımı ve karışım. Öğe düzenlenebilir kalır; Uygula tek adımda geri alınabilir.
import { h, btn, toast, sheet, slider, segmented, toggle } from './dom.js';
import { renderToCanvas, renderDoc } from '../core/render.js';
import { findLayer, layerIndex } from '../core/doc.js';
import { expandIds } from '../core/arrange.js';
import { cache as assetCache } from './assets.js';
import { setWarpQuality } from '../core/warprender.js';
import { detectSegments, analyzeGeometry } from '../core/perspective.js';
import * as WP from '../core/warp.js';

const MAX_SIDE = 1400;
const HANDLE_PX = 24; // parmakla tutma yarıçapı (ekran pikseli)
const SNAP_PX = 12;

export async function openWarp(ed, opts = {}) {
  const doc = ed.doc;
  let sel = ed.selected?.();
  if (!sel || (sel.type === 'image' && doc.layers[0]?.id === sel.id && !sel.warp)) {
    // seçim yoksa en üstteki, alttaki fotoğraf olmayan öğe
    sel = doc.layers.slice().reverse().find(L => L.visible !== false && !(L.type === 'image' && doc.layers[0]?.id === L.id) && !L.hide) || null;
  }
  if (!sel) { toast('Önce duvara koymak istediğin logoyu, yazıyı ya da şekli ekle ve seç'); return null; }
  const ids = expandIds(doc, [sel.id]);
  const members = ids.map(id => findLayer(doc, id)).filter(Boolean);
  const memberSet = new Set(ids);
  const lowest = Math.min(...ids.map(id => layerIndex(doc, id)));

  // ——— durum ———
  const has = WP.hasWarp(sel);
  const box = has ? sel.warp.box.slice() : WP.flatBox(members);
  if (!box) { toast('Bu öğe yerleştirilemiyor'); return null; }
  const st = {
    box, quad: has ? sel.warp.quad.map(p => p.slice()) : WP.rectQuad(box),
    shade: has ? sel.warp.shade || 0 : 0, texture: has ? sel.warp.texture || 0 : 0, soft: has ? sel.warp.soft || 0 : 0,
    opacity: sel.opacity ?? 1, blend: sel.blend || 'normal', touched: new Set(),
    grid: opts.grid ? '2' : 'off', snap: true, mode: null, det: null, gvp: null, surface: null, snapHint: null,
  };
  const start = JSON.stringify({ quad: st.quad, shade: st.shade, texture: st.texture, soft: st.soft, opacity: st.opacity, blend: st.blend });
  const hist = [];
  const save = () => { hist.push(JSON.stringify({ quad: st.quad, shade: st.shade, texture: st.texture, soft: st.soft, opacity: st.opacity, blend: st.blend })); if (hist.length > 80) hist.shift(); };

  // ——— sahne: alttakiler + canlı öğe + üsttekiler ———
  const k = Math.min(1, MAX_SIDE / Math.max(doc.w, doc.h));
  const W = Math.max(1, Math.round(doc.w * k)), H = Math.max(1, Math.round(doc.h * k));
  const underDoc = { ...doc, layers: doc.layers.filter((L, i) => i < lowest && !memberSet.has(L.id)) };
  const overDoc = { ...doc, bg: { color: '#000000', transparent: true }, layers: doc.layers.filter((L, i) => i > lowest && !memberSet.has(L.id)) };
  const under = renderToCanvas(underDoc, assetCache, W, H);
  const over = overDoc.layers.length ? renderToCanvas(overDoc, assetCache, W, H) : null;
  const live = h('canvas', { class: 'warp-live', width: W, height: H });
  const ui = h('canvas', { class: 'draw-canvas warp-ui', id: 'warp-canvas', width: W, height: H });
  const loupe = h('canvas', { class: 'warp-loupe hidden', id: 'warp-loupe', width: 240, height: 240 });
  const lctx = live.getContext('2d'), uctx = ui.getContext('2d'), loctx = loupe.getContext('2d');
  const stage = h('div', { class: 'adv-stage draw-stage warp-stage', style: { aspectRatio: `${W} / ${H}` } }, live, ui, loupe);
  const info = h('div', { class: 'hint', id: 'warp-info' });
  stage.style.setProperty('--ar', String(W / H));

  const warpOf = () => WP.makeWarp(st.box, st.quad, { shade: st.shade, texture: st.texture, soft: st.soft });
  const previewLayers = () => members.map(L => ({ ...L, warp: warpOf(), opacity: st.touched.has('opacity') ? st.opacity : L.opacity, blend: st.touched.has('blend') ? st.blend : L.blend }));

  function renderLive() {
    lctx.setTransform(1, 0, 0, 1, 0, 0); lctx.clearRect(0, 0, W, H);
    lctx.drawImage(under, 0, 0);
    lctx.setTransform(k, 0, 0, k, 0, 0);
    renderDoc(lctx, { ...doc, bg: { color: '#000000', transparent: true }, layers: previewLayers() }, assetCache);
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    if (over) lctx.drawImage(over, 0, 0);
  }
  let raf = 0, liveDirty = true;
  const schedule = (liveToo = true) => { if (liveToo) liveDirty = true; if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (liveDirty) { liveDirty = false; renderLive(); } drawUI(); }); };
  // ekran pikselini belge birimine çevir
  const scr = () => { const r = ui.getBoundingClientRect(); return doc.w / (r.width || W / k); };
  const posOf = e => { const r = ui.getBoundingClientRect(); return { x: ((e.clientX ?? 0) - r.left) * doc.w / (r.width || W), y: ((e.clientY ?? 0) - r.top) * doc.h / (r.height || H), cx: (e.clientX ?? 0) - r.left, cy: (e.clientY ?? 0) - r.top }; };

  // ——— ızgara ———
  let gridCache = null;
  function grid() {
    if (st.grid === 'off') return null;
    const key = st.grid + JSON.stringify(st.gvp);
    if (gridCache && gridCache.key === key) return gridCache.g;
    const g = WP.perspectiveGrid(st.grid, st.gvp || {}, doc.w, doc.h, { n: 10 });
    gridCache = { key, g };
    return g;
  }
  function initGridVPs() {
    const v = st.det?.vps;
    const D = Math.max(doc.w, doc.h);
    const hIn = (v?.h || []).filter(p => p && Math.abs(p[2]) > 1e-9 && Math.abs(p[0] - doc.w / 2) < 4 * D);
    st.gvp = { v: v?.v || null, h: hIn.length >= 2 ? hIn.slice(0, 2).sort((a, b) => a[0] - b[0]) : null, c: hIn.length ? hIn.find(p => p[0] > 0 && p[0] < doc.w && p[1] > 0 && p[1] < doc.h) || null : null };
    if (opts.grid && st.grid !== 'off' && !st.gvp.h && st.gvp.c) st.grid = '1';
    gridCache = null;
  }

  // ——— çizgi bulma (alttaki fotoğraf) ———
  const detecting = (async () => {
    await new Promise(r => setTimeout(r, 50));
    try {
      const s = Math.min(1, 900 / Math.max(doc.w, doc.h));
      const c = renderToCanvas(underDoc, assetCache, Math.max(8, Math.round(doc.w * s)), Math.max(8, Math.round(doc.h * s)));
      const id = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
      const img = { width: c.width, height: c.height, data: id.data };
      const segs0 = detectSegments(img);
      const geo = analyzeGeometry(img, { segments: segs0 });
      const vp = WP.vpsFromGeometry(geo, c.width, c.height), f = doc.w / c.width;
      const sc = p => (p ? (Math.abs(p[2]) > 1e-9 ? [p[0] * f, p[1] * f, 1] : p) : null);
      const segs = segs0.map(g => ({ x1: g.x1 * f, y1: g.y1 * f, x2: g.x2 * f, y2: g.y2 * f, len: g.len * f }));
      st.det = { segs, vps: { v: sc(vp.v), h: vp.h.map(sc) }, targets: WP.lineTargets(segs, { near: 0.03 * Math.max(doc.w, doc.h) }) };
    } catch (e) { console.warn('çizgi bulma', e); st.det = { segs: [], vps: { v: null, h: [] }, targets: { lines: [], points: [] } }; }
    initGridVPs(); updateInfo(); schedule(false);
    return st.det;
  })();
  initGridVPs();

  // ——— üst katman: ızgara, dörtgen, tutamaçlar ———
  function drawUI() {
    const u = scr();
    uctx.setTransform(1, 0, 0, 1, 0, 0); uctx.clearRect(0, 0, W, H);
    uctx.setTransform(k, 0, 0, k, 0, 0);
    const g = grid();
    if (g) {
      uctx.lineWidth = 1 * u;
      for (const l of g.lines) {
        uctx.strokeStyle = l.fam === 'a' ? 'rgba(90,200,255,.42)' : l.fam === 'b' ? 'rgba(255,170,70,.42)' : 'rgba(255,255,255,.28)';
        uctx.beginPath(); uctx.moveTo(l.x1, l.y1); uctx.lineTo(l.x2, l.y2); uctx.stroke();
      }
      // kaybolma noktaları (görünürse sürüklenebilir)
      for (const p of vpHandles()) { uctx.fillStyle = '#ffd23f'; uctx.strokeStyle = '#111'; uctx.lineWidth = 1.5 * u; const s = 8 * u; uctx.beginPath(); uctx.moveTo(p.x, p.y - s); uctx.lineTo(p.x + s, p.y); uctx.lineTo(p.x, p.y + s); uctx.lineTo(p.x - s, p.y); uctx.closePath(); uctx.fill(); uctx.stroke(); }
    }
    if (st.surface) { uctx.setLineDash([8 * u, 6 * u]); uctx.strokeStyle = '#ffd23f'; uctx.lineWidth = 2 * u; poly(st.surface); uctx.stroke(); uctx.setLineDash([]); }
    const q = st.quad;
    // dörtgen içi perspektif çizgileri: yüzeye oturduğu görülsün
    const Hq = WP.planeMatrix({ box: [0, 0, 1, 1], quad: q });
    uctx.strokeStyle = 'rgba(79,140,255,.45)'; uctx.lineWidth = 1 * u;
    for (let t = 1; t < 4; t++) {
      const a = WP.warpPoint(null, t / 4, 0, Hq), b = WP.warpPoint(null, t / 4, 1, Hq), c = WP.warpPoint(null, 0, t / 4, Hq), d = WP.warpPoint(null, 1, t / 4, Hq);
      if (a && b) { uctx.beginPath(); uctx.moveTo(a.x, a.y); uctx.lineTo(b.x, b.y); uctx.stroke(); }
      if (c && d) { uctx.beginPath(); uctx.moveTo(c.x, c.y); uctx.lineTo(d.x, d.y); uctx.stroke(); }
    }
    uctx.strokeStyle = '#4f8cff'; uctx.lineWidth = 2 * u; poly(q); uctx.stroke();
    if (st.snapHint) {
      uctx.strokeStyle = '#ff3fa4'; uctx.lineWidth = 1.6 * u;
      for (const l of st.snapHint.lines || []) { uctx.beginPath(); uctx.moveTo(l.x1, l.y1); uctx.lineTo(l.x2, l.y2); uctx.stroke(); }
      uctx.fillStyle = '#ff3fa4'; uctx.beginPath(); uctx.arc(st.snapHint.x, st.snapHint.y, 4 * u, 0, Math.PI * 2); uctx.fill();
    }
    for (let e = 0; e < 4; e++) { const m = WP.edgeMid(q, e); uctx.fillStyle = '#ffffff'; uctx.strokeStyle = '#4f8cff'; uctx.lineWidth = 1.5 * u; uctx.beginPath(); uctx.arc(m[0], m[1], 5.5 * u, 0, Math.PI * 2); uctx.fill(); uctx.stroke(); }
    q.forEach((p, i) => {
      const on = act && act.type === 'corner' && act.i === i;
      uctx.fillStyle = on ? '#4f8cff' : '#ffffff'; uctx.strokeStyle = on ? '#ffffff' : '#4f8cff'; uctx.lineWidth = 2 * u;
      uctx.beginPath(); uctx.arc(p[0], p[1], 9 * u, 0, Math.PI * 2); uctx.fill(); uctx.stroke();
    });
    if (st.mode === 'tap') { uctx.setTransform(1, 0, 0, 1, 0, 0); uctx.fillStyle = 'rgba(0,0,0,.25)'; uctx.fillRect(0, 0, W, H); }
  }
  function poly(q) { uctx.beginPath(); q.forEach((p, i) => (i ? uctx.lineTo(p[0], p[1]) : uctx.moveTo(p[0], p[1]))); uctx.closePath(); }
  function vpHandles() {
    if (st.grid === 'off' || !st.gvp) return [];
    const out = [];
    const inStage = p => p && Math.abs(p[2]) > 1e-9 && p[0] > -0.02 * doc.w && p[0] < doc.w * 1.02 && p[1] > -0.02 * doc.h && p[1] < doc.h * 1.02;
    if (st.grid === '1') { const c = st.gvp.c || [doc.w / 2, doc.h * 0.45, 1]; if (inStage(c)) out.push({ x: c[0], y: c[1], key: 'c' }); }
    else (st.gvp.h || []).forEach((p, i) => { if (inStage(p)) out.push({ x: p[0], y: p[1], key: 'h' + i }); });
    return out;
  }

  // ——— büyüteç: parmağın kapattığı yeri (alttaki fotoğrafı) 3 kat büyütür ———
  function showLoupe(p) {
    const r = ui.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    const css = 120, z = 3, cssPerDoc = (r.width || W) / doc.w, span = css / (z * cssPerDoc); // belge birimi
    const L = loupe.width, s = L / span; // loupe pikseli / belge birimi
    loctx.setTransform(1, 0, 0, 1, 0, 0); loctx.fillStyle = '#111'; loctx.fillRect(0, 0, L, L);
    loctx.imageSmoothingEnabled = true;
    loctx.drawImage(under, (p.x - span / 2) * k, (p.y - span / 2) * k, span * k, span * k, 0, 0, L, L);
    loctx.setTransform(s, 0, 0, s, L / 2 - p.x * s, L / 2 - p.y * s);
    loctx.strokeStyle = '#4f8cff'; loctx.lineWidth = 2 / s; loctx.beginPath(); st.quad.forEach((q, i) => (i ? loctx.lineTo(q[0], q[1]) : loctx.moveTo(q[0], q[1]))); loctx.closePath(); loctx.stroke();
    if (st.snapHint) { loctx.strokeStyle = '#ff3fa4'; for (const l of st.snapHint.lines || []) { loctx.beginPath(); loctx.moveTo(l.x1, l.y1); loctx.lineTo(l.x2, l.y2); loctx.stroke(); } }
    loctx.setTransform(1, 0, 0, 1, 0, 0);
    loctx.strokeStyle = 'rgba(255,255,255,.9)'; loctx.lineWidth = 2;
    loctx.beginPath(); loctx.moveTo(L / 2, L / 2 - 26); loctx.lineTo(L / 2, L / 2 - 8); loctx.moveTo(L / 2, L / 2 + 8); loctx.lineTo(L / 2, L / 2 + 26); loctx.moveTo(L / 2 - 26, L / 2); loctx.lineTo(L / 2 - 8, L / 2); loctx.moveTo(L / 2 + 8, L / 2); loctx.lineTo(L / 2 + 26, L / 2); loctx.stroke();
    loctx.fillStyle = st.snapHint ? '#ff3fa4' : '#4f8cff'; loctx.beginPath(); loctx.arc(L / 2, L / 2, 4, 0, Math.PI * 2); loctx.fill();
    // parmağın üstünde (yer yoksa altında) dursun
    const fx = p.cx + (r.left - sr.left), fy = p.cy + (r.top - sr.top);
    let lx = fx - css / 2, ly = fy - css - 46;
    if (ly < 4) ly = fy + 46;
    lx = Math.max(4, Math.min(sr.width - css - 4, lx)); ly = Math.max(4, Math.min(sr.height - css - 4, ly));
    loupe.style.left = lx + 'px'; loupe.style.top = ly + 'px';
    loupe.classList.remove('hidden');
  }
  const hideLoupe = () => loupe.classList.add('hidden');

  // ——— yapıştırma hedefleri ———
  function snapTargets(i) {
    const T = { points: [], lines: [] };
    if (st.det) { T.points.push(...st.det.targets.points); T.lines.push(...st.det.targets.lines); }
    const g = grid(); if (g) { T.points.push(...g.points); T.lines.push(...g.lines); }
    const vps = [st.det?.vps.v, ...(st.det?.vps.h || [])];
    if (st.gvp && st.grid !== 'off') vps.push(st.gvp.v, ...(st.gvp.h || []), st.gvp.c);
    T.lines.push(...WP.vpGuides(st.quad, i, vps.filter(Boolean)));
    // diğer köşeler de yapışma noktası (karşı köşeyle hizalama)
    return T;
  }

  // ——— dokunma ———
  let act = null;
  const ptrs = new Map();
  ui.addEventListener('pointerdown', e => {
    e.preventDefault?.(); ui.setPointerCapture?.(e.pointerId);
    const p = posOf(e); ptrs.set(e.pointerId, p);
    if (ptrs.size === 2) { // iki parmak: bütün dörtgeni taşı ve büyüt/küçült
      const [a, b] = [...ptrs.values()];
      if (act && act.saved !== true) save();
      act = { type: 'two', q0: st.quad.map(x => x.slice()), mid: [(a.x + b.x) / 2, (a.y + b.y) / 2], dist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), saved: true };
      hideLoupe(); setWarpQuality('fast'); return;
    }
    if (ptrs.size > 2) return;
    if (st.mode === 'tap') { st.mode = null; autoAt(p); return; }
    const R = HANDLE_PX * scr(), q = st.quad;
    const whole = e.shiftKey;
    let best = -1, bd = R;
    q.forEach((c, i) => { const d = Math.hypot(c[0] - p.x, c[1] - p.y); if (d < bd) { bd = d; best = i; } });
    // küçük dörtgende kenar ortası köşeye yakın düşer: parmak hangisine daha yakınsa o
    let me = -1, md = R * 0.85;
    for (let k2 = 0; k2 < 4; k2++) { const m = WP.edgeMid(q, k2), d = Math.hypot(m[0] - p.x, m[1] - p.y); if (d < md) { md = d; me = k2; } }
    if (best >= 0 && me >= 0 && md < bd * 0.6) best = -1;
    if (best >= 0) { save(); act = whole ? { type: 'quad', p0: p, q0: q.map(x => x.slice()) } : { type: 'corner', i: best, off: [q[best][0] - p.x, q[best][1] - p.y] }; beginDrag(); return; }
    for (const v of vpHandles()) if (Math.hypot(v.x - p.x, v.y - p.y) < R) { act = { type: 'vp', key: v.key }; return; }
    for (let e2 = 0; e2 < 4; e2++) { const m = WP.edgeMid(q, e2); if (Math.hypot(m[0] - p.x, m[1] - p.y) < R * 0.85) { save(); act = whole ? { type: 'quad', p0: p, q0: q.map(x => x.slice()) } : { type: 'edge', e: e2, p0: p, q0: q.map(x => x.slice()) }; beginDrag(); return; } }
    if (pointInQuad(p, q)) { save(); act = { type: 'quad', p0: p, q0: q.map(x => x.slice()) }; beginDrag(); return; }
    act = null;
  });
  function beginDrag() { setWarpQuality('fast'); }
  ui.addEventListener('pointermove', e => {
    if (!ptrs.has(e.pointerId)) return;
    const p = posOf(e); ptrs.set(e.pointerId, p);
    if (!act) return;
    st.snapHint = null;
    if (act.type === 'two') {
      if (ptrs.size < 2) return;
      const [a, b] = [...ptrs.values()];
      const mid = [(a.x + b.x) / 2, (a.y + b.y) / 2], dist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      const nq = WP.moveQuad(WP.scaleQuad(act.q0, dist / act.dist, act.mid), mid[0] - act.mid[0], mid[1] - act.mid[1]);
      if (WP.isConvex(nq)) st.quad = nq;
      schedule(); return;
    }
    if (act.type === 'corner') {
      let x = p.x + act.off[0], y = p.y + act.off[1];
      if (st.snap && !e.altKey) {
        const s = WP.snapPoint([x, y], snapTargets(act.i), SNAP_PX * scr());
        if (s.kind) { x = s.x; y = s.y; st.snapHint = s; }
      }
      const nq = WP.moveCorner(st.quad, act.i, x, y);
      if (nq) st.quad = nq;
      showLoupe({ ...p, x, y });
    } else if (act.type === 'edge') {
      const nq = WP.moveEdge(act.q0, act.e, p.x - act.p0.x, p.y - act.p0.y);
      if (nq) st.quad = nq;
      showLoupe({ ...p, x: WP.edgeMid(st.quad, act.e)[0], y: WP.edgeMid(st.quad, act.e)[1] });
    } else if (act.type === 'quad') {
      st.quad = WP.moveQuad(act.q0, p.x - act.p0.x, p.y - act.p0.y);
    } else if (act.type === 'vp') {
      const g = { ...st.gvp };
      if (act.key === 'c') g.c = [p.x, p.y, 1];
      else { const hh = (g.h || []).map(x => x.slice()); const i = +act.key.slice(1); hh[i] = [p.x, p.y, 1]; if (hh[1 - i]) hh[1 - i] = [hh[1 - i][0], p.y, 1]; g.h = hh; } // ufuk yatay kalsın
      st.gvp = g; gridCache = null; schedule(false); return;
    }
    schedule();
  });
  const end = e => {
    ptrs.delete(e.pointerId);
    if (ptrs.size) { if (act && act.type === 'two') act = null; return; }
    const was = act; act = null; st.snapHint = null; hideLoupe();
    setWarpQuality('auto');
    if (was) { updateInfo(); schedule(); }
  };
  ui.addEventListener('pointerup', end); ui.addEventListener('pointercancel', end);

  function pointInQuad(p, q) {
    let s = 0;
    for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], z = (b[0] - a[0]) * (p.y - a[1]) - (b[1] - a[1]) * (p.x - a[0]); if (z === 0) continue; if (s && Math.sign(z) !== s) return false; s = Math.sign(z); }
    return true;
  }

  // ——— Otomatik oturt: dokunulan yüzeyin çizgilerinden dörtgen ———
  async function autoAt(p) {
    info.textContent = 'Yüzey aranıyor…';
    const det = st.det || await detecting;
    const surf = WP.proposeSurface([p.x, p.y], det.segs, det.vps, doc.w, doc.h);
    const aspect = st.box[2] / st.box[3];
    save();
    if (!surf) {
      const s = Math.min(doc.w, doc.h) * 0.3;
      st.quad = WP.fitInQuad([[p.x - s, p.y - s * 0.6], [p.x + s, p.y - s * 0.6], [p.x + s, p.y + s * 0.6], [p.x - s, p.y + s * 0.6]], aspect, { fill: 0.9 });
      toast('Bu yüzeyde belirgin çizgi bulunamadı: köşeleri sürükleyerek oturt', { ms: 2600 });
      st.surface = null;
    } else {
      const sa = Math.abs(WP.quadArea(surf)), ba = st.box[2] * st.box[3];
      st.quad = WP.fitInQuad(surf, aspect, { fill: 0.86, at: WP.quadUV(surf, p.x, p.y), maxArea: Math.max(ba * 1.2, sa * 0.3) });
      st.surface = surf;
      setTimeout(() => { st.surface = null; schedule(false); }, 2600);
      toast('Yüzey bulundu. Köşeleri sürükleyerek ince ayar yapabilirsin.', { ms: 2200 });
    }
    updateInfo(); schedule();
  }
  const autoB = btn('Otomatik oturt', () => { st.mode = st.mode === 'tap' ? null : 'tap'; updateInfo(); schedule(false); }, { icon: 'wand', cls: 'sm', id: 'warp-auto' });

  function updateInfo() {
    if (st.mode === 'tap') { info.textContent = 'Öğeyi koymak istediğin yüzeye (duvar, tabela, ekran) dokun.'; return; }
    const d = st.det;
    const lines = d ? `${d.segs.length} çizgi bulundu` + (d.vps.v || d.vps.h.length ? `, ${(d.vps.v ? 1 : 0) + d.vps.h.length} kaybolma noktası` : '') : 'Fotoğraftaki çizgiler bulunuyor…';
    info.textContent = `Köşeleri duvarın, tabelanın köşelerine sürükle (büyüteç parmağının altını gösterir). Kenarın ortasından tutunca kenar, içinden tutunca hepsi taşınır. ${lines}.`;
  }

  // ——— denetimler ———
  const BLENDS = [{ value: 'normal', label: 'Normal' }, { value: 'multiply', label: 'Boya', title: 'Çarp (Multiply): duvara boyanmış gibi' }, { value: 'overlay', label: 'Kaplama', title: 'Kaplama (Overlay)' }, { value: 'soft-light', label: 'Yumuşak', title: 'Yumuşak ışık (Soft Light)' }, { value: 'screen', label: 'Işık', title: 'Ekran (Screen): parlayan, ışıklı' }];
  const ctrl = h('div', { class: 'col adv-controls warp-controls' });
  function buildControls() {
    const set = (key, v, live = true) => { st[key] = v; st.touched.add(key); if (live) schedule(); };
    const looks = h('div', { class: 'chips warp-looks' }, WP.WARP_LOOKS.map(l => btn(l.label, () => { save(); for (const k2 of ['blend', 'opacity', 'shade', 'texture', 'soft']) { st[k2] = l[k2]; st.touched.add(k2); } buildControls(); schedule(); }, { cls: 'chip sm', id: 'warp-look-' + l.id })));
    const gridSeg = segmented([{ value: 'off', label: 'Kapalı' }, { value: '1', label: '1 nokta' }, { value: '2', label: '2 nokta' }], st.grid, v => { st.grid = v; gridCache = null; schedule(false); }, { cls: 'full warp-grid-seg' });
    gridSeg.id = 'warp-grid';
    const blendSeg = segmented(BLENDS, BLENDS.some(b => b.value === st.blend) ? st.blend : 'normal', v => { save(); set('blend', v); }, { cls: 'full' });
    blendSeg.id = 'warp-blend';
    ctrl.replaceChildren(
      h('div', { class: 'lbl warp-h' }, 'Görünüm'), looks,
      h('div', { class: 'lbl warp-h' }, 'Perspektif ızgarası'), gridSeg,
      toggle('Çizgilere ve ızgaraya yapıştır (mıknatıs)', st.snap, v => { st.snap = v; }, { id: 'warp-snap' }),
      h('div', { class: 'lbl warp-h' }, 'Karışım'), blendSeg,
      slider({ label: 'Saydamlık', value: Math.round(st.opacity * 100), min: 5, max: 100, unit: '%', onInput: v => set('opacity', v / 100), onChange: () => save() }),
      slider({ label: 'Işık ve gölge (fotoğraftan)', value: Math.round(st.shade * 100), min: 0, max: 100, unit: '%', onInput: v => set('shade', v / 100) }),
      slider({ label: 'Duvar dokusu (tuğla, sıva görünsün)', value: Math.round(st.texture * 100), min: 0, max: 100, unit: '%', onInput: v => set('texture', v / 100) }),
      slider({ label: 'Kenar yumuşaklığı', value: st.soft, min: 0, max: 12, step: 0.5, unit: 'px', onInput: v => set('soft', v) }),
      h('div', { class: 'tiny' }, members.length > 1 ? `${members.length} parçalı grup birlikte yerleşir. Yazıyı ve renkleri sonra yine değiştirebilirsin.` : 'Öğe düzenlenebilir kalır: yazıyı, rengi sonra değiştirebilirsin, perspektif korunur.'));
  }
  buildControls();

  function restore(o) { Object.assign(st, o); for (const k2 of ['opacity', 'blend']) st.touched.add(k2); buildControls(); schedule(); }
  const undoB = btn('Geri al', () => { const o = hist.pop(); if (o) restore(JSON.parse(o)); }, { icon: 'undo', cls: 'sm', id: 'warp-undo' });
  const resetB = btn('Sıfırla', () => { save(); restore(JSON.parse(start)); }, { icon: 'restore', cls: 'sm ghost', id: 'warp-reset' });
  const flatB = btn('Düz yap', () => { // perspektifi kaldır ama yer ve boyut kalsın
    save();
    const c = WP.quadCenter(st.quad), sz = WP.quadSize(st.quad), a = st.box[2] / st.box[3];
    let w = sz.w, hh = w / a; if (hh > sz.h * 1.6) { hh = sz.h; w = hh * a; }
    st.quad = [[c[0] - w / 2, c[1] - hh / 2], [c[0] + w / 2, c[1] - hh / 2], [c[0] + w / 2, c[1] + hh / 2], [c[0] - w / 2, c[1] + hh / 2]];
    schedule();
  }, { icon: 'frame', cls: 'sm ghost', id: 'warp-flat' });
  const removeB = has ? btn('Perspektifi kaldır', () => { for (const L of members) delete L.warp; ed.commit?.(); ed.draw?.(); toast('Perspektif kaldırıldı'); s.close(); }, { icon: 'trash', cls: 'sm ghost', id: 'warp-remove' }) : null;
  const applyB = btn(has ? 'Güncelle' : 'Uygula', () => apply(), { icon: 'check', cls: 'primary', id: 'warp-apply' });

  function apply() {
    if (!WP.isConvex(st.quad)) return toast('Köşeler çaprazlanmış: dörtgeni düzelt');
    const w = warpOf();
    const identity = st.quad.every((p, i) => Math.hypot(p[0] - WP.rectQuad(st.box)[i][0], p[1] - WP.rectQuad(st.box)[i][1]) < 0.5) && !st.shade && !st.texture && !st.soft;
    for (const L of members) {
      if (identity) delete L.warp; else L.warp = { ...w, box: w.box.slice(), quad: w.quad.map(p => p.slice()) };
      if (st.touched.has('opacity')) L.opacity = st.opacity;
      if (st.touched.has('blend')) L.blend = st.blend;
    }
    ed.select?.(sel.id); ed.commit?.(); ed.draw?.();
    toast(identity ? 'Öğe düz kaldı' : 'Perspektife yerleşti. Yazıyı ve rengi yine değiştirebilirsin; köşeler için Perspektifi düzenle.', { ms: 2600 });
    s.close();
  }

  const s = sheet({
    title: 'Perspektife yerleştir', cls: 'adv-sheet warp-sheet', full: true,
    onClose: () => { setWarpQuality('auto'); if (raf) cancelAnimationFrame(raf); },
    body: h('div', { class: 'adv draw warp' }, stage, info, h('div', { class: 'btnrow adv-actions' }, undoB, resetB, flatB, autoB, removeB, applyB), ctrl),
  });
  updateInfo();
  requestAnimationFrame(() => schedule());
  renderLive(); drawUI();
  const handle = {
    close: () => s.close(), state: st, apply, canvas: ui, live, detecting, members: ids,
    autoAt: (x, y) => autoAt({ x, y, cx: 0, cy: 0 }),
    setQuad: q => { save(); st.quad = q.map(p => p.slice()); schedule(); },
    snapTargets,
  };
  ui.__warp = handle; // denemeler (e2e) durumu buradan okur
  return handle;
}
