// Çizim stüdyosu: parmak, Apple Pencil (basınç + eğim) ya da fare ile çizim.
// Fırçalar: kalem, kurşun kalem, fırça, keçeli, fosforlu, hava fırçası, kaligrafi, tebeşir, sprey, suluboya, silgi.
// Yardımcılar: titreme önleyici (ip fırça), çizip basılı tut → temiz şekil, simetri, damlalık, katmanlar,
// çizgi başına saydamlık ve karışım, vektör çizgi (sonradan Kalem aracıyla düzenlenir).
// Çizim katmanları işe şeffaf görsel katman olarak eklenir; seçip "Çizimi düzenle" ile kaldığın yerden devam edilir.
import { fingerTapAction, maxDrift } from '../core/gestures.js';
import { h, btn, toast, sheet, slider, colorField, confirmBox, toggle } from './dom.js';
import { createImageLayer, addLayer, removeLayer, layerIndex, updateLayer, findLayer } from '../core/doc.js';
import { renderToCanvas } from '../core/render.js';
import { cache as assetCache, importCanvasAsset } from './assets.js';
import { BRUSHES, brushById, widthAt, strokeWidth, createStabilizer, tiltOf, dabsAlong, rng, symmetryMaps, SYMMETRY, recognizeShape, shapeToPolylines, densify, fitAnchors, SHAPE_NAMES } from '../core/brushengine.js';
import { vecsToLayers } from '../core/drawvec.js';
import { anchorsToCmds } from '../core/pathops.js';
import { uid } from '../core/util.js';

export { BRUSHES, widthAt };
const MAX_SIDE = 2048, UNDO = 40, MAX_LAYERS = 6, HOLD_MS = 550;
// Karışım seçenekleri (belgedeki karışım adlarıyla aynı)
const LBLENDS = [['normal', 'Normal'], ['multiply', 'Çarp (koyulaştırır)'], ['screen', 'Ekran (açar)'], ['overlay', 'Kaplama'], ['soft-light', 'Yumuşak ışık'], ['color', 'Renk']];
const OP = { normal: 'source-over', multiply: 'multiply', screen: 'screen', overlay: 'overlay', 'soft-light': 'soft-light', color: 'color' };
const mk = (W, H) => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };

export async function openDraw(ed, layerId = null) {
  const doc = ed.doc;
  const k = Math.min(1, MAX_SIDE / Math.max(doc.w, doc.h));
  const W = Math.round(doc.w * k), H = Math.round(doc.h * k);
  // düzenlenen çizim: aynı çizim grubundaki bütün katmanlar stüdyoya gelir
  const pick = layerId ? doc.layers.find(l => l.id === layerId && l.drawing) : null;
  const group = pick ? (pick.drawGroup ? doc.layers.filter(l => l.drawGroup === pick.drawGroup && l.drawing) : [pick]) : [];
  const groupIds = new Set(group.map(l => l.id));
  const under = renderToCanvas({ ...doc, layers: doc.layers.filter(l => !groupIds.has(l.id)) }, assetCache, Math.max(1, Math.round(W / 2)), Math.max(1, Math.round(H / 2)));
  under.className = 'draw-under';
  const disp = h('canvas', { class: 'draw-canvas', id: 'draw-canvas', width: W, height: H });
  const dx = disp.getContext('2d', { willReadFrequently: true });
  const guides = h('canvas', { class: 'draw-guides', id: 'draw-guides', width: W, height: H });
  const gx = guides.getContext('2d');
  const sc = mk(W, H), sx = sc.getContext('2d');          // canlı çizgi
  const tmp = mk(W, H), tx = tmp.getContext('2d');        // etkin katman + canlı çizgi
  const eb = mk(W, H), ebx = eb.getContext('2d', { willReadFrequently: true }); // silgi: çizgi öncesi katman

  const st = { brush: 'pen', size: Math.round(Math.max(W, H) / 150), color: '#111111', opacity: 100, blend: 'normal', stab: 25, shapes: true, sym: 'none', symN: 6, vector: false, dirty: false, penOnly: false, eyedrop: false, lastShape: null };
  const newLayer = (name, src = null, o = {}) => {
    const cv = mk(W, H), cx = cv.getContext('2d', { willReadFrequently: true });
    if (src) cx.drawImage(src, 0, 0, W, H);
    return { id: uid('dl'), name, cv, cx, opacity: o.opacity ?? 1, blend: o.blend && OP[o.blend] ? o.blend : 'normal', visible: o.visible !== false, docId: o.docId || null };
  };
  const layers = group.length
    ? group.map((L, i) => newLayer(group.length > 1 ? String(L.name || 'Katman ' + (i + 1)).replace(/^Çizim · /, '') : 'Katman 1', assetCache.get(L.assetId)?.img || null, { opacity: L.opacity, blend: L.blend, visible: L.visible, docId: L.id }))
    : [newLayer('Katman 1')];
  let active = layers.length - 1;
  const vecs = [];          // vektör çizgiler ve şekiller (işe düzenlenebilir şekil katmanı olarak eklenir)
  const undo = [], redo = [];
  let lastStroke = null;    // son pikselli çizgi (vektöre çevirmek için)
  const pushUndo = e => { undo.push(e); if (undo.length > UNDO) undo.shift(); redo.length = 0; };

  // ——— ekrana birleştir ———
  let raf = 0, S = null;
  const schedule = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; composite(); }); };
  function drawVecs(c) {
    for (const v of vecs) {
      c.save(); c.globalAlpha = v.opacity ?? 1; c.globalCompositeOperation = OP[v.blend] || 'source-over';
      c.strokeStyle = v.color; c.lineWidth = v.width; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath();
      if (v.type === 'stroke') { for (const q of anchorsToCmds(v.anchors, false)) { if (q[0] === 'M') c.moveTo(q[1], q[2]); else if (q[0] === 'L') c.lineTo(q[1], q[2]); else if (q[0] === 'C') c.bezierCurveTo(q[1], q[2], q[3], q[4], q[5], q[6]); } }
      else for (const poly of shapeToPolylines(v.shape)) poly.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
      c.stroke(); c.restore();
    }
  }
  function applyErase() { // silgi: çizgi öncesi kopya − canlı çizgi
    const L = layers[active], c = L.cx;
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, W, H); c.drawImage(eb, 0, 0);
    c.globalCompositeOperation = 'destination-out'; c.globalAlpha = S.alpha; c.drawImage(sc, 0, 0);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  }
  function composite() {
    if (S && S.erase) applyErase();
    dx.globalCompositeOperation = 'source-over'; dx.globalAlpha = 1; dx.clearRect(0, 0, W, H);
    layers.forEach((L, i) => {
      if (!L.visible) return;
      let src = L.cv;
      if (S && !S.vec && !S.erase && i === active) {
        tx.globalCompositeOperation = 'source-over'; tx.globalAlpha = 1; tx.clearRect(0, 0, W, H); tx.drawImage(L.cv, 0, 0);
        tx.globalAlpha = S.alpha; tx.globalCompositeOperation = S.op; tx.drawImage(sc, 0, 0);
        tx.globalAlpha = 1; tx.globalCompositeOperation = 'source-over'; src = tmp;
      }
      dx.globalAlpha = L.opacity; dx.globalCompositeOperation = OP[L.blend] || 'source-over'; dx.drawImage(src, 0, 0);
    });
    dx.globalAlpha = 1; dx.globalCompositeOperation = 'source-over';
    drawVecs(dx);
    if (S && S.vec) { dx.globalAlpha = S.alpha; dx.drawImage(sc, 0, 0); dx.globalAlpha = 1; }
  }
  function drawGuides() {
    gx.clearRect(0, 0, W, H);
    if (st.sym === 'none') return;
    gx.save(); gx.strokeStyle = 'rgba(47,155,255,.75)'; gx.lineWidth = Math.max(1, W / 600); gx.setLineDash([W / 80, W / 120]);
    const cx = W / 2, cy = H / 2, R = Math.hypot(W, H);
    const line = a => { gx.beginPath(); gx.moveTo(cx - Math.cos(a) * R, cy - Math.sin(a) * R); gx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); gx.stroke(); };
    if (st.sym === 'v' || st.sym === 'quad') line(Math.PI / 2);
    if (st.sym === 'h' || st.sym === 'quad') line(0);
    if (st.sym === 'radial' || st.sym === 'kaleido') for (let i = 0; i < st.symN; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / st.symN; gx.beginPath(); gx.moveTo(cx, cy); gx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); gx.stroke(); }
    gx.restore();
  }

  // ——— fırça çizimi (her yeni noktada yalnız yeni parça çizilir) ———
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  function dab(q) {
    const B = S.B, w = q.w, r = w / 2;
    if (B.id === 'airbrush') {
      const g = sx.createRadialGradient(q.x, q.y, 0, q.x, q.y, Math.max(0.5, r));
      g.addColorStop(0, S.color); g.addColorStop(1, S.color.slice(0, 7) + '00');
      sx.globalAlpha = B.alpha * (0.4 + 0.6 * (q.p ?? 0.5)); sx.fillStyle = g; sx.beginPath(); sx.arc(q.x, q.y, Math.max(0.5, r), 0, Math.PI * 2); sx.fill(); sx.globalAlpha = 1; return;
    }
    sx.fillStyle = S.color;
    const n = Math.max(3, Math.round(w * (B.square ? 1.6 : 1.3)));
    for (let i = 0; i < n; i++) {
      const a = S.rand() * Math.PI * 2, d = Math.sqrt(S.rand()) * r;
      if (S.rand() > (B.grain ?? 0.5) + 0.3) continue;
      const px = q.x + Math.cos(a) * d, py = q.y + Math.sin(a) * d, s = B.square ? 1 + S.rand() * Math.max(1, w / 6) : Math.max(0.8, w / 7);
      sx.globalAlpha = 0.35 + S.rand() * 0.65;
      if (B.square) sx.fillRect(px - s / 2, py - s / 2, s, s); else { sx.beginPath(); sx.arc(px, py, s / 2, 0, Math.PI * 2); sx.fill(); }
    }
    sx.globalAlpha = 1;
  }
  function spray(a, b) {
    const B = S.B, w = strokeWidth(B, S.size, b), r = w / 2, d = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
    const n = Math.min(400, Math.round(d * w * 0.06 * (B.density || 1)) + 2);
    sx.fillStyle = S.color;
    for (let i = 0; i < n; i++) {
      const t = S.rand(), ang = S.rand() * Math.PI * 2, rr = Math.sqrt(S.rand()) * r;
      const s = Math.max(0.7, (S.rand() * 0.6 + 0.4) * Math.max(1, w / 40));
      sx.globalAlpha = 0.5 + S.rand() * 0.5;
      sx.fillRect(a.x + (b.x - a.x) * t + Math.cos(ang) * rr, a.y + (b.y - a.y) * t + Math.sin(ang) * rr, s, s);
    }
    sx.globalAlpha = 1;
  }
  function seg(c) {
    const B = S.B, P = c.pts, n = P.length, b = P[n - 1];
    if (B.mode === 'ribbon') {
      sx.strokeStyle = sx.fillStyle = S.color; sx.lineCap = B.cap === 'butt' ? 'square' : 'round'; sx.lineJoin = 'round';
      if (B.soft) sx.filter = `blur(${Math.max(0.6, S.size * B.soft)}px)`;
      if (n === 1) { const w = strokeWidth(B, S.size, b); sx.beginPath(); if (B.cap === 'butt') sx.rect(b.x - w / 2, b.y - w / 2, w, w); else sx.arc(b.x, b.y, w / 2, 0, Math.PI * 2); sx.fill(); }
      else {
        const a = P[n - 2], m0 = n > 2 ? mid(P[n - 3], a) : a, m1 = mid(a, b);
        sx.lineWidth = strokeWidth(B, S.size, { ...a, p: ((a.p ?? 0.5) + (b.p ?? 0.5)) / 2 });
        sx.beginPath(); sx.moveTo(m0.x, m0.y); sx.quadraticCurveTo(a.x, a.y, m1.x, m1.y); sx.stroke();
      }
      sx.filter = 'none';
    } else if (B.mode === 'dabs') {
      if (n === 1) { dab({ ...b, w: strokeWidth(B, S.size, b) }); c.carry = 0; return; }
      const r = dabsAlong([P[n - 2], b], q => strokeWidth(B, S.size, q), B.spacing || 0.2, c.carry);
      c.carry = r.carry; for (const q of r.dabs) dab(q);
    } else if (B.mode === 'spray') spray(n > 1 ? P[n - 2] : b, b);
  }
  function finishCopy(c) { // şeridin son yarım parçası
    const B = S.B, P = c.pts, n = P.length;
    if (B.mode !== 'ribbon' || n < 2) return;
    const a = P[n - 2], b = P[n - 1], m = mid(a, b);
    sx.strokeStyle = S.color; sx.lineCap = B.cap === 'butt' ? 'square' : 'round';
    if (B.soft) sx.filter = `blur(${Math.max(0.6, S.size * B.soft)}px)`;
    sx.lineWidth = strokeWidth(B, S.size, b); sx.beginPath(); sx.moveTo(m.x, m.y); sx.lineTo(b.x, b.y); sx.stroke(); sx.filter = 'none';
  }
  function addTo(c, q) {
    const m = c.f(q), P = c.pts, prev = P[P.length - 1];
    if (prev) {
      const dt = Math.max(1, (m.t ?? 0) - (prev.t ?? 0)), v = Math.hypot(m.x - prev.x, m.y - prev.y) / dt;
      m.v = (prev.v ?? v) * 0.6 + v * 0.4; m.dir = Math.atan2(m.y - prev.y, m.x - prev.x);
    } else { m.v = 0; m.dir = 0; }
    P.push(m); seg(c);
    const b = S.box; b[0] = Math.min(b[0], m.x); b[1] = Math.min(b[1], m.y); b[2] = Math.max(b[2], m.x); b[3] = Math.max(b[3], m.y);
  }
  const addPoint = q => { for (const c of S.copies) addTo(c, q); };
  function startStroke(q) {
    const B = brushById(st.brush), maps = symmetryMaps(st.sym, W / 2, H / 2, st.symN), erase = !!B.erase;
    S = {
      B, color: erase ? '#000000' : String(st.color).slice(0, 7), size: st.size, erase, vec: st.vector && !erase, seed: (Math.random() * 1e9) | 0,
      alpha: (B.buildup ? 1 : B.alpha) * st.opacity / 100,
      op: st.blend !== 'normal' ? OP[st.blend] : B.blend ? OP[B.blend] || 'source-over' : 'source-over',
      blend: st.blend !== 'normal' ? st.blend : B.blend || 'normal',
      stab: createStabilizer({ radius: (st.stab / 100) * Math.max(6, W / 40), smooth: (st.stab / 100) * 0.55 }),
      maps, copies: maps.map(f => ({ f, pts: [], carry: 0 })), raw: [q], box: [Infinity, Infinity, -Infinity, -Infinity], shape: null, snapped: false,
    };
    S.rand = rng(S.seed);
    sx.clearRect(0, 0, W, H);
    if (S.erase) { ebx.clearRect(0, 0, W, H); ebx.drawImage(layers[active].cv, 0, 0); }
    for (const p of S.stab.push(q)) addPoint(p);
    schedule();
  }
  // çizip basılı tutunca: kaba çizim temiz şekle döner
  function snapShape() {
    if (!S || S.snapped || !st.shapes) return false;
    const shape = recognizeShape(S.raw);
    if (!shape) return false;
    S.shape = shape; S.snapped = true; st.lastShape = shape.kind;
    sx.clearRect(0, 0, W, H); S.box = [Infinity, Infinity, -Infinity, -Infinity]; S.rand = rng(S.seed);
    S.copies = [];
    for (const f of S.maps) for (const poly of shapeToPolylines(shape)) {
      const c = { f, pts: [], carry: 0 }; S.copies.push(c);
      for (const p of densify(poly, Math.max(2, S.size / 3))) addTo(c, { ...p, t: 0 });
      finishCopy(c);
    }
    schedule();
    navigator.vibrate?.(12);
    toast(SHAPE_NAMES[shape.kind] + ' oldu', { ms: 900 });
    return true;
  }
  function wetEdge() { // suluboya: kenarlar koyu, içi açık
    const s = Math.max(2, Math.round(S.size * 0.5));
    const small = mk(Math.max(1, Math.round(W / s)), Math.max(1, Math.round(H / s)));
    const smx = small.getContext('2d'); smx.drawImage(sc, 0, 0, small.width, small.height);
    sx.save(); sx.globalCompositeOperation = 'destination-out'; sx.globalAlpha = 0.5; sx.drawImage(small, 0, 0, W, H); sx.restore();
  }
  const avgWidth = s => { const ws = (s.copies[0]?.pts || []).map(p => strokeWidth(s.B, s.size, p)); return ws.length ? ws.reduce((a, b) => a + b, 0) / ws.length : s.size; };
  function toVecs(rec) {
    const base = { color: rec.color, width: rec.width, opacity: rec.opacity, blend: rec.blend };
    if (rec.shape) {
      // ilk kopya gerçek şekil (daire, kare…), simetri kopyaları düzenlenebilir yol
      const per = shapeToPolylines(rec.shape).length, out = [{ ...base, type: 'shape', shape: rec.shape }];
      rec.copies.slice(per).forEach(pts => { if (pts.length > 1) out.push({ ...base, type: 'stroke', anchors: fitAnchors(pts, 0.5) }); });
      return out;
    }
    return rec.copies.filter(p => p.length > 1).map(pts => ({ ...base, type: 'stroke', anchors: fitAnchors(pts, Math.max(0.8, rec.width * 0.12)) }));
  }
  function endStroke() {
    if (!S) return;
    clearTimeout(holdT);
    if (!S.snapped) { for (const p of S.stab.finish()) addPoint(p); for (const c of S.copies) finishCopy(c); }
    if (S.B.wet) wetEdge();
    if (S.erase) applyErase();
    const pad = S.size * (S.B.sizeK || 1) * 3 + 4;
    const x0 = Math.max(0, Math.floor(S.box[0] - pad)), y0 = Math.max(0, Math.floor(S.box[1] - pad));
    const x1 = Math.min(W, Math.ceil(S.box[2] + pad)), y1 = Math.min(H, Math.ceil(S.box[3] + pad));
    const rec = { shape: S.shape, copies: S.copies.map(c => c.pts), color: S.color, width: avgWidth(S), opacity: S.alpha, blend: S.blend, B: S.B };
    if (S.vec) { const items = toVecs(rec); vecs.push(...items); pushUndo({ kind: 'vec', n: items.length }); lastStroke = null; }
    else if (x1 > x0 && y1 > y0) {
      const L = layers[active];
      const before = (S.erase ? ebx : L.cx).getImageData(x0, y0, x1 - x0, y1 - y0);
      if (!S.erase) { L.cx.globalAlpha = S.alpha; L.cx.globalCompositeOperation = S.op; L.cx.drawImage(sc, 0, 0); L.cx.globalAlpha = 1; L.cx.globalCompositeOperation = 'source-over'; }
      const e = { kind: 'ras', L, x: x0, y: y0, data: before }; pushUndo(e);
      lastStroke = S.erase ? null : { e, rec };
    }
    S = null; sx.clearRect(0, 0, W, H); st.dirty = true; composite();
  }
  function cancelStroke() {
    if (!S) return;
    clearTimeout(holdT);
    if (S.erase) { const c = layers[active].cx; c.clearRect(0, 0, W, H); c.drawImage(eb, 0, 0); }
    S = null; sx.clearRect(0, 0, W, H); composite();
  }

  // ——— işaretçi olayları ———
  const posOf = e => {
    const r = disp.getBoundingClientRect(), t = tiltOf(e);
    return { x: ((e.clientX ?? 0) - r.left) * (W / (r.width || W)), y: ((e.clientY ?? 0) - r.top) * (H / (r.height || H)), p: e.pointerType === 'pen' ? (e.pressure || 0.5) : 0.5, t: e.timeStamp || performance.now(), alt: t.alt, az: t.az, hasTilt: t.has };
  };
  // Apple Pencil: kalem görülünce avuç/parmak çizmez (avuç reddi); iki parmakla dokunuş geri al, üç parmakla yinele
  const touches = new Map(); let ftap = null, drawId = null, penT = null, holdT = 0, hold = null;
  const armHold = e => { clearTimeout(holdT); hold = { x: e.clientX, y: e.clientY }; holdT = setTimeout(snapShape, HOLD_MS); };
  disp.addEventListener('pointerdown', e => {
    e.preventDefault?.();
    if (e.pointerType === 'pen' && !st.penOnly) { st.penOnly = true; const i = penT?.querySelector('input'); if (i) i.checked = true; }
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, { sx: e.clientX, sy: e.clientY });
      if (touches.size >= 2) {
        if (!ftap) ftap = { t: performance.now(), n: 2, starts: new Map([...touches].map(([kk, v]) => [kk, { ...v }])), drift: 0 };
        else { ftap.n = Math.max(ftap.n, touches.size); ftap.starts.set(e.pointerId, { sx: e.clientX, sy: e.clientY }); }
        cancelStroke(); drawId = null; return;
      }
      if (st.penOnly) return;
    }
    if (st.eyedrop) { pickColor(posOf(e)); return; }
    if (S) return;
    drawId = e.pointerId; disp.setPointerCapture?.(e.pointerId);
    startStroke(posOf(e)); if (st.shapes) armHold(e);
  });
  disp.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' && touches.has(e.pointerId)) { touches.set(e.pointerId, { sx: e.clientX, sy: e.clientY }); if (ftap) ftap.drift = Math.max(ftap.drift, maxDrift(ftap.starts, touches)); }
    if (!S || e.pointerId !== drawId || S.snapped) return;
    const evs = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [];
    for (const ce of (evs.length ? evs : [e])) {
      const q = posOf(ce), l = S.raw[S.raw.length - 1];
      if (Math.hypot(q.x - l.x, q.y - l.y) < 0.6) continue;
      S.raw.push(q);
      for (const p of S.stab.push(q)) addPoint(p);
    }
    if (st.shapes && hold && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 6) armHold(e);
    schedule();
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
    if (!S || (e && e.pointerId !== drawId)) return;
    drawId = null; endStroke();
  };
  disp.addEventListener('pointerup', end);
  disp.addEventListener('pointercancel', e => { if (S && e.pointerId === drawId) { drawId = null; cancelStroke(); } end(e); });

  // ——— damlalık: alttaki işten ya da çizimden renk al ———
  function pickColor(q) {
    const c = mk(1, 1), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(under, q.x / 2, q.y / 2, 1, 1, 0, 0, 1, 1); x.drawImage(disp, q.x, q.y, 1, 1, 0, 0, 1, 1);
    const [r, g, b] = x.getImageData(0, 0, 1, 1).data;
    st.color = '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
    st.eyedrop = false; eyeB.classList.remove('on'); drawColor();
    toast('Renk alındı: ' + st.color, { ms: 1000 });
  }

  // ——— geri al / yinele (yalnız değişen bölge saklanır) ———
  function swapRas(e) { const cur = e.L.cx.getImageData(e.x, e.y, e.data.width, e.data.height); e.L.cx.putImageData(e.data, e.x, e.y); return { ...e, data: cur }; }
  function doUndo() {
    const e = undo.pop(); if (!e) return;
    if (e.kind === 'ras') redo.push(swapRas(e));
    else if (e.kind === 'vec') redo.push({ kind: 'vec-re', items: vecs.splice(vecs.length - e.n, e.n) });
    else if (e.kind === 'tovec') { vecs.splice(vecs.length - e.n, e.n); redo.push({ kind: 'tovec-re', ras: swapRas(e.ras), items: e.items }); }
    lastStroke = null; composite();
  }
  function doRedo() {
    const e = redo.pop(); if (!e) return;
    if (e.kind === 'ras') undo.push(swapRas(e));
    else if (e.kind === 'vec-re') { vecs.push(...e.items); undo.push({ kind: 'vec', n: e.items.length }); }
    else if (e.kind === 'tovec-re') { const ras = swapRas(e.ras); vecs.push(...e.items); undo.push({ kind: 'tovec', n: e.items.length, ras, items: e.items }); }
    composite();
  }
  // son pikselli çizgiyi vektöre çevir (işe eklenince Kalem aracıyla noktaları düzenlenir)
  function lastToVector() {
    if (!lastStroke || undo[undo.length - 1] !== lastStroke.e) return toast('Önce bir çizgi çiz (silgi hariç). "Vektör çizgi" açıkken her çizgi zaten vektördür.', { ms: 2600 });
    const e = undo.pop(), ras = swapRas(e), items = toVecs(lastStroke.rec);
    vecs.push(...items); pushUndo({ kind: 'tovec', n: items.length, ras, items });
    lastStroke = null; composite();
    toast('Çizgi vektöre çevrildi. İşe ekleyince seçip Kalem ile noktalarını düzenleyebilirsin.', { ms: 2600 });
  }

  // ——— kontroller ———
  const chips = h('div', { class: 'chips draw-brushes', id: 'draw-brushes' });
  const drawChips = () => chips.replaceChildren(...BRUSHES.map(b => h('button', { type: 'button', class: 'chip' + (b.id === st.brush ? ' on' : ''), id: 'draw-b-' + b.id, onclick: () => { st.brush = b.id; drawChips(); } }, b.label)));
  drawChips();
  const swatches = ['#ffffff', '#111111', '#e8a33d', '#d9482b', '#2f6fde', '#2bb673', '#f5d547', '#9b59b6'];
  const colorBox = h('div', { id: 'draw-color', class: 'draw-color' });
  const drawColor = () => colorBox.replaceChildren(colorField('Renk', st.color, v => { st.color = v; }, v => { st.color = v; }, { swatches }));
  drawColor();
  const eyeB = btn('Damlalık', () => { st.eyedrop = !st.eyedrop; eyeB.classList.toggle('on', st.eyedrop); if (st.eyedrop) toast('Rengini almak istediğin yere dokun', { ms: 1400 }); }, { icon: 'eyedrop', cls: 'sm', id: 'draw-eyedrop' });
  const symChips = h('div', { class: 'chips', id: 'draw-sym' });
  const drawSym = () => symChips.replaceChildren(...SYMMETRY.map(s => h('button', { type: 'button', class: 'chip' + (s.id === st.sym ? ' on' : ''), id: 'draw-sym-' + s.id, onclick: () => { st.sym = s.id; drawSym(); drawGuides(); } }, s.label)));
  drawSym();
  const blendSel = h('select', { class: 'inp', id: 'draw-blend', 'aria-label': 'Çizgi karışımı', onchange: e => { st.blend = e.target.value; } }, LBLENDS.map(([v, l]) => h('option', { value: v, selected: v === st.blend }, l)));

  // stüdyo katmanları
  const layerBox = h('div', { class: 'col draw-layers', id: 'draw-layers' });
  function drawLayers() {
    const L = layers[active];
    const rows = layers.map((Ly, i) => h('div', { class: 'draw-lrow' + (i === active ? ' on' : '') },
      h('button', { type: 'button', class: 'draw-lname', id: 'draw-layer-' + i, onclick: () => { active = i; drawLayers(); } }, Ly.name),
      h('button', { type: 'button', class: 'chip sm' + (Ly.visible ? ' on' : ''), title: 'Göster / gizle', onclick: () => { Ly.visible = !Ly.visible; drawLayers(); composite(); } }, Ly.visible ? 'Görünür' : 'Gizli'))).reverse();
    layerBox.replaceChildren(
      h('div', { class: 'btnrow' },
        btn('Katman ekle', () => { if (layers.length >= MAX_LAYERS) return toast(`En çok ${MAX_LAYERS} katman olabilir`); layers.splice(active + 1, 0, newLayer('Katman ' + (layers.length + 1))); active++; drawLayers(); composite(); }, { icon: 'plus', cls: 'sm', id: 'draw-layer-add' }),
        btn('Yukarı', () => { if (active >= layers.length - 1) return; [layers[active], layers[active + 1]] = [layers[active + 1], layers[active]]; active++; drawLayers(); composite(); }, { icon: 'up', cls: 'sm ghost' }),
        btn('Aşağı', () => { if (active <= 0) return; [layers[active], layers[active - 1]] = [layers[active - 1], layers[active]]; active--; drawLayers(); composite(); }, { icon: 'down', cls: 'sm ghost' }),
        btn('Sil', async () => {
          if (layers.length < 2) return toast('Son katman silinemez; Temizle ile boşaltabilirsin');
          if (!(await confirmBox('Katman silinsin mi?', 'Bu katmandaki çizim gider (geri alınamaz).', { ok: 'Sil', danger: true }))) return;
          const gone = layers.splice(active, 1)[0];
          for (let i = undo.length - 1; i >= 0; i--) if (undo[i].L === gone || undo[i].ras?.L === gone) undo.splice(i, 1);
          redo.length = 0; lastStroke = null; active = Math.max(0, active - 1); drawLayers(); composite();
        }, { icon: 'trash', cls: 'sm ghost', id: 'draw-layer-del' })),
      ...rows,
      slider({ label: 'Katman saydamlığı', value: Math.round(L.opacity * 100), min: 0, max: 100, unit: '%', onInput: v => { L.opacity = v / 100; composite(); } }),
      h('label', { class: 'field' }, h('span', { class: 'lbl' }, 'Katman karışımı'), h('select', { class: 'inp', id: 'draw-lblend', onchange: e => { L.blend = e.target.value; composite(); } }, LBLENDS.map(([v, l]) => h('option', { value: v, selected: v === L.blend }, l)))));
  }
  drawLayers();

  const controls = h('div', { class: 'col adv-controls' },
    h('div', { class: 'hint' }, 'Parmağınla, Apple Pencil’la ya da fareyle çiz. Kalemde bastırdıkça ve kalemi yatırdıkça çizgi değişir. Çizip parmağını kaldırmadan bekle: daire, kare, üçgen, ok, çizgi temizlenir. İki parmakla dokun: geri al, üç parmakla: yinele.'),
    chips,
    slider({ label: 'Kalınlık', value: st.size, min: 1, max: 200, unit: 'px', onInput: v => { st.size = v; } }),
    slider({ label: 'Saydamlık', value: st.opacity, min: 5, max: 100, unit: '%', onInput: v => { st.opacity = v; } }),
    h('div', { class: 'row wrap draw-colorrow' }, colorBox, eyeB),
    h('h4', {}, 'Yardımcılar'),
    slider({ label: 'Titreme önleyici (çizgiyi düzeltir)', value: st.stab, min: 0, max: 100, unit: '%', onInput: v => { st.stab = v; } }),
    toggle('Basılı tutunca şekle çevir', st.shapes, v => { st.shapes = v; }, { id: 'draw-shapes' }),
    toggle('Vektör çizgi (sonra noktalarıyla düzenlenir)', st.vector, v => { st.vector = v; }, { id: 'draw-vector' }),
    (penT = toggle('Sadece kalemle çiz (avuç dokunsa çizmez)', st.penOnly, v => { st.penOnly = v; }, { id: 'draw-penonly' })),
    h('label', { class: 'field' }, h('span', { class: 'lbl' }, 'Çizgi karışımı'), blendSel),
    h('h4', {}, 'Simetri (ayna)'), symChips,
    slider({ label: 'Simetri kol sayısı', value: st.symN, min: 2, max: 16, onInput: v => { st.symN = v; drawGuides(); } }),
    h('h4', {}, 'Katmanlar'), layerBox);
  const undoB = btn('Geri al', () => doUndo(), { icon: 'undo', cls: 'sm', id: 'draw-undo' });
  const redoB = btn('Yinele', () => doRedo(), { icon: 'redo', cls: 'sm', id: 'draw-redo' });
  const clearB = btn('Temizle', async () => {
    if (!(await confirmBox('Bu katman temizlensin mi?', 'Geri al ile geri getirebilirsin.', { ok: 'Temizle' }))) return;
    const L = layers[active]; pushUndo({ kind: 'ras', L, x: 0, y: 0, data: L.cx.getImageData(0, 0, W, H) }); L.cx.clearRect(0, 0, W, H); st.dirty = true; lastStroke = null; composite();
  }, { cls: 'sm ghost', id: 'draw-clear' });
  const vecB = btn('Son çizgiyi vektöre çevir', () => lastToVector(), { icon: 'pen', cls: 'sm ghost', id: 'draw-tovec' });
  const applyB = btn(group.length ? 'Çizimi güncelle' : 'İşe ekle', () => apply(), { icon: 'check', cls: 'primary', id: 'draw-apply' });

  const hasInk = L => { const d = L.cx.getImageData(0, 0, W, H).data; for (let i = 3; i < d.length; i += 16) if (d[i]) return true; return false; };
  async function apply() {
    const inked = layers.map(hasInk);
    if (!inked.some(Boolean) && !vecs.length && !group.length) return toast('Önce bir şey çiz');
    applyB.disabled = true;
    try {
      const d = ed.doc, multi = inked.filter(Boolean).length > 1;
      const oldGid = group[0]?.drawGroup || null, gid = multi ? (oldGid || uid('dg')) : null;
      let at = group.length ? Math.max(...group.map(L => layerIndex(d, L.id))) + 1 : d.layers.length;
      const kept = new Set(); let sel = null, n = 0;
      for (let i = 0; i < layers.length; i++) {
        const Ly = layers[i]; if (!inked[i]) continue; n++;
        const copy = mk(W, H); copy.getContext('2d').drawImage(Ly.cv, 0, 0);
        const na = await importCanvasAsset(copy, { name: 'cizim.png', kind: 'photo', type: 'image/png', meta: { tool: 'draw' } });
        const props = { assetId: na.id, natW: na.w, natH: na.h, opacity: Ly.opacity, blend: Ly.blend, visible: Ly.visible, name: multi ? 'Çizim · ' + Ly.name : 'Çizim' };
        let L = Ly.docId ? findLayer(d, Ly.docId) : null;
        if (L) updateLayer(d, L.id, props);
        else { L = createImageLayer(d, { assetId: na.id, natW: na.w, natH: na.h, name: props.name, fit: 'contain' }); Object.assign(L, props); L.drawing = true; addLayer(d, L, Math.min(at, d.layers.length)); }
        kept.add(L.id); sel = L.id; at = layerIndex(d, L.id) + 1;
      }
      for (const L of group) if (!kept.has(L.id)) removeLayer(d, L.id);
      for (const id of kept) {
        const L = findLayer(d, id);
        if (gid) { L.drawGroup = gid; L.link = gid; }
        else { delete L.drawGroup; if (oldGid && L.link === oldGid) delete L.link; }
      }
      const vl = vecsToLayers(d, vecs, k);
      for (const L of vl) addLayer(d, L);
      if (vl.length) sel = vl[vl.length - 1].id;
      if (sel) ed.select?.(sel);
      ed.commit?.();
      toast(group.length ? 'Çizim güncellendi' : `Çizim işe eklendi${n > 1 ? ` (${n} katman, birlikte taşınır)` : ''}${vl.length ? `, ${vl.length} vektör şekil` : ''}. Taşıyabilir, büyütebilir, karışım modu verebilirsin.`, { ms: 2600 });
      st.dirty = false; s.close();
    } catch (e) { toast('Eklenemedi: ' + (e.message || e), { kind: 'bad' }); }
    finally { applyB.disabled = false; }
  }
  const stage = h('div', { class: 'adv-stage draw-stage', style: { aspectRatio: `${W} / ${H}` } }, under, disp, guides);
  const s = sheet({ title: group.length ? 'Çizimi düzenle' : 'Çizim', cls: 'adv-sheet', full: true,
    body: h('div', { class: 'adv draw' }, stage, h('div', { class: 'btnrow adv-actions' }, undoB, redoB, clearB, vecB, applyB), controls) });
  composite(); drawGuides();
  return {
    close: () => s.close(), canvas: disp, state: st, layers, vecs, undo, apply,
    // otomasyon / test: stüdyo pikseliyle çizgi (hold: sonunda basılı tut → şekil tanı)
    strokeAt(pts, o = {}) {
      const { hold: wantHold, ...rest } = o; Object.assign(st, rest);
      startStroke({ ...pts[0], p: pts[0].p ?? 0.5, t: 0 });
      pts.slice(1).forEach((q, i) => { const p = { ...q, p: q.p ?? 0.5, t: (i + 1) * 8 }; S.raw.push(p); for (const r of S.stab.push(p)) addPoint(r); });
      const snapped = wantHold ? snapShape() : false;
      endStroke(); return snapped;
    },
  };
}
