// İleri araçlar ekranı: silme fırçası, kumlanma, sis, pencere dengeleme, çim, renk değiştirme, büyütme…
// Önizleme küçük kopyada anında, "Uygula" orijinal çözünürlükte çalışır ve yeni bir fotoğraf sürümü yazar.
// Orijinal dosya hiç silinmez: "Orijinale dön" her zaman mümkün.
import { h, btn, toast, sheet, slider, colorField, segmented } from './dom.js';
import { ADVANCED_TOOLS, ALTERS_REALITY, runTool, dilate } from '../core/advanced.js';
import { upscaleSize } from '../core/detail.js';
import { measureNoise } from '../core/denoise.js';
import { solvePerspective, buildWarp, mapPoint } from '../core/perspective.js';
import { cache as assetCache, assetCanvas, importCanvasAsset, downscale, decode as decodeImage } from './assets.js';
import { getAsset } from '../core/store.js';
import { clamp } from '../core/util.js';
import { getClient } from '../core/clients.js';
import { newField, liquifyDab, fieldIsEmpty, guessScreen, warpField } from '../core/retouch.js';
import { aiReady, checkAI, objectMask, selectAt, personMask, detect, alphaFromMask, growMask, resampleMask } from '../core/ai.js';
import { segReady, saliency, salientOK, tapSelect, keepPart } from '../core/seg.js';
import { refineMatte, decontaminate } from '../core/guided.js';

const PREVIEW = 900, FULL_CAP = 3200, ERASE_WORK = 720;

// ——— arka plan iş parçacığı (yoksa ana iş parçacığında çalışır) ———
let worker = null, jobN = 0; const waiting = new Map();
function getWorker() {
  if (worker !== null) return worker;
  try {
    worker = new Worker(new URL('../core/advanced.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = e => { const w = waiting.get(e.data.job); if (!w) return; waiting.delete(e.data.job); e.data.error ? w.reject(new Error(e.data.error)) : w.resolve(e.data.out); };
    worker.onerror = () => { worker = false; for (const w of waiting.values()) w.fallback(); waiting.clear(); };
  } catch { worker = false; }
  return worker;
}
export function runAsync(id, img, opts = {}) {
  const wk = typeof Worker !== 'undefined' ? getWorker() : false;
  const local = () => new Promise((res, rej) => setTimeout(() => { try { res(runTool(id, img, opts)); } catch (e) { rej(e); } }, 0));
  if (!wk) return local();
  return new Promise((resolve, reject) => {
    const job = ++jobN;
    waiting.set(job, { resolve, reject, fallback: () => local().then(resolve, reject) });
    wk.postMessage({ job, id, img: { width: img.width, height: img.height, data: img.data }, opts });
  });
}

const getData = c => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
function toCanvas(img) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); const id = x.createImageData(img.width, img.height); id.data.set(img.data); x.putImageData(id, 0, 0);
  return c;
}

export async function openAdvanced(ed, layerId, startTool = null) {
  const L0 = ed.doc.layers.find(l => l.id === layerId);
  const a = L0 && assetCache.get(L0.assetId);
  if (!a || !a.img) { toast('Önce bir fotoğraf koy'); return; }
  const baseC = downscale(a.img, a.w, a.h, PREVIEW);
  const base = getData(baseC);
  const PW = base.width, PH = base.height;
  let tool = startTool || 'denoise', opts = {}, mask = new Uint8Array(PW * PH), result = null, before = false, busy = false, picking = false, timer = 0;
  // tanıma modeli: silmede dokun-seç ve nesne bulma, arka plan kaldırmada konu seçimi
  let ai = aiReady() || segReady(), objs = null, subj = null, subjMask = null, skyPhoto = null, refPhoto = null;
  // sıvılaştırma alanı, ekran değiştirme (görsel + köşeler), birden çok fotoğraf
  let field = null, quad = null, screenImg = null, others = [];
  // yakından bakış (1:1): netlik ve büyütmede fotoğrafın aslından bir parça işlenir, sürükleyerek gezilir
  let zoomOn = !!ADVANCED_TOOLS.find(x => x.id === (startTool || 'denoise'))?.zoomDefault, noiseInfo = null, zsrc = null, zc = null, zimg = null, zcx = 0.5, zcy = 0.5, zinfo = null, zloading = null;
  // perspektif: çözüm önbelleği, kılavuz çizgileri (önizleme piksellerinde), bulunan çizgileri göster
  let psol = null, pkey = '', guides = [], pshow = true, pdrag = null;
  let dims = { w: a.w, h: a.h }; getAsset(L0.assetId).then(r => { if (r?.w && r?.h) dims = { w: r.w, h: r.h }; }).catch(() => {});
  const capOf = t => t === 'upscale' ? 3000 : (ADVANCED_TOOLS.find(x => x.id === t)?.cap || FULL_CAP);
  const fullSideOf = t => Math.min(capOf(t), Math.max(dims.w, dims.h));
  const zoomActive = () => !!Tool().zoom && (zoomOn || tool === 'upscale');
  const artOnly = !!(startTool && startTool.startsWith('art-'));
  const visible = ADVANCED_TOOLS.filter(t => !!t.art === artOnly);
  if (!ai) checkAI().then(st => { if (st.base || st.seg) { ai = true; opts = { ...opts, ...modelDefaults(tool) }; drawControls(); if (tool === 'cutout') soon(0); } }).catch(() => {});
  const modelDefaults = t => t === 'erase' ? { pick: ai ? 'tap' : 'brush' } : t === 'cutout' ? { engine: ai ? 'model' : 'color' } : {};
  const optsFor = t => { const T = ADVANCED_TOOLS.find(x => x.id === t) || {}, o = {}; for (const [k, , v] of (T.sliders || [])) o[k] = v; if (T.choices) o[T.choices[0]] = T.choices[2]; for (const [k, , v] of (T.colors2 || [])) o[k] = v; if (t === 'art-duotone') { const cl = brand(); if (cl?.primary) o.c1 = cl.primary; if (cl?.secondary || cl?.accent) o.c2 = cl.secondary || cl.accent; } if (t === 'sky' && skyPhoto) o.skyImg = skyPhoto; if (T.refPhoto && refPhoto) o.refImg = refPhoto; if (t === 'recolor') { o.from = o.from || null; o.to = '#2f5fd0'; } if (t === 'erase') o.brush = 28; if (T.maskable) { o.region = 'auto'; o.brush = 40; } return { ...o, ...modelDefaults(t) }; };
  const brand = () => { try { return getClient(ed.doc.clientId)?.colors || null; } catch { return null; } };
  const Tool = () => ADVANCED_TOOLS.find(x => x.id === tool) || {};
  const painting = () => tool === 'erase' || (Tool().maskable && opts.region === 'paint');
  const useModelCut = () => tool === 'cutout' && opts.engine === 'model' && ai;
  opts = optsFor(tool);

  const pv = h('canvas', { class: 'adv-canvas', id: 'adv-canvas', width: PW, height: PH });
  const ov = h('canvas', { class: 'adv-overlay', id: 'adv-overlay', width: PW, height: PH });
  const tag = h('span', { class: 'dv-tag hidden' }, 'Önce');
  const busyTag = h('span', { class: 'adv-busy hidden' }, 'Hesaplanıyor…');
  const zoomTag = h('span', { class: 'adv-zoomtag hidden', id: 'adv-zoomtag' }, 'Yakından (sürükleyerek gez)');
  const stage = h('div', { class: 'adv-stage' }, pv, ov, tag, busyTag, zoomTag);
  const paint = () => {
    const x = pv.getContext('2d'); x.clearRect(0, 0, PW, PH);
    const za = zoomActive() && zc;
    if (before || !result) x.drawImage(za ? zc : baseC, 0, 0, PW, PH); else x.drawImage(toCanvas(result), 0, 0, PW, PH);
    tag.textContent = zoomActive() && tool === 'upscale' ? 'Sıradan büyütme' : 'Önce';
    tag.classList.toggle('hidden', !before);
    zoomTag.classList.toggle('hidden', !zoomActive() || before);
    const o = ov.getContext('2d'); o.clearRect(0, 0, PW, PH);
    if (painting() && !before) {
      const id = o.createImageData(PW, PH);
      for (let i = 0; i < mask.length; i++) if (mask[i]) { id.data[i * 4] = 255; id.data[i * 4 + 1] = 60; id.data[i * 4 + 2] = 90; id.data[i * 4 + 3] = 140; }
      o.putImageData(id, 0, 0);
    }
    if (tool === 'screen' && quad && !before) drawQuad(o);
    if (tool === 'perspective' && !before) drawPersp(o);
  };
  function drawQuad(o) {
    const pts = quad.map(([x, y]) => [x * PW, y * PH]), r = ov.getBoundingClientRect(), k = PW / (r.width || PW);
    o.save(); o.lineWidth = 2 * k; o.strokeStyle = '#4da3ff'; o.setLineDash([6 * k, 4 * k]);
    o.beginPath(); pts.forEach(([x, y], i) => i ? o.lineTo(x, y) : o.moveTo(x, y)); o.closePath(); o.stroke(); o.setLineDash([]);
    for (const [x, y] of pts) { o.beginPath(); o.arc(x, y, 9 * k, 0, Math.PI * 2); o.fillStyle = 'rgba(77,163,255,.35)'; o.fill(); o.lineWidth = 2 * k; o.stroke(); }
    o.restore();
  }
  // ——— perspektif: çözüm, çerçeve, çizgiler ———
  function perspSolve() {
    const key = opts.mode + '|' + (opts.mode === 'guided' ? JSON.stringify(guides) : '');
    if (key !== pkey || !psol) { psol = solvePerspective(base, { mode: opts.mode, guides }); pkey = key; }
    return psol;
  }
  const perspWarp = () => { const sol = perspSolve(); return buildWarp(PW, PH, sol.R, { F: sol.F, pitch: opts.pitch || 0, yaw: opts.yaw || 0, roll: opts.roll || 0, aspect: opts.aspect || 0, edges: opts.edges || 'crop' }); };
  function drawPersp(o) {
    if (!psol) return;
    const warp = result ? perspWarp() : null, mp = (x, y) => warp ? mapPoint(warp.Hf, x, y) : [x, y];
    const r = ov.getBoundingClientRect(), k = PW / (r.width || PW);
    o.save(); o.lineCap = 'round';
    const line = (s, col, wd) => { const [x1, y1] = mp(s.x1, s.y1), [x2, y2] = mp(s.x2, s.y2); o.strokeStyle = col; o.lineWidth = wd * k; o.beginPath(); o.moveTo(x1, y1); o.lineTo(x2, y2); o.stroke(); };
    if (pshow && opts.mode !== 'guided') { for (const s of psol.geo.lines.v || []) line(s, 'rgba(80,230,120,.85)', 2); for (const s of psol.geo.lines.h || []) line(s, 'rgba(255,120,220,.7)', 1.5); }
    if (opts.mode === 'guided') for (const g of guides) {
      line(g, '#ffd23f', 2.5);
      for (const [x, y] of [mp(g.x1, g.y1), mp(g.x2, g.y2)]) { o.beginPath(); o.arc(x, y, 8 * k, 0, Math.PI * 2); o.fillStyle = 'rgba(255,210,63,.35)'; o.fill(); o.lineWidth = 2 * k; o.strokeStyle = '#ffd23f'; o.stroke(); }
    }
    o.restore();
  }
  function perspText() {
    if (!psol) return 'Çizgileri arıyorum…';
    const i = psol.info, d = v => Math.abs(v * 180 / Math.PI).toFixed(1).replace('.', ',');
    const nv = psol.geo.lines.v?.length || 0;
    if (opts.mode === 'guided' && !guides.length) return 'Fotoğrafta dik olması gereken bir çizginin (duvar köşesi, kolon, pencere kenarı) üstünden parmağını sürükle. İki dikey kılavuz eğimi, bir yatay kılavuz düzlemeyi düzeltir. En çok 4 kılavuz.';
    if (i.applied === 'none') return opts.mode === 'guided' ? 'Bu kılavuzlarla düzeltme yapamadım. Dik çizgilere iki kılavuz çiz.' : 'Bu fotoğrafta düzeltilecek belirgin dik ya da yatay çizgi bulamadım. "Kılavuzla" ile çizgileri sen gösterebilirsin.';
    const parts = [];
    if (i.pitch) parts.push(`dikey eğim ${d(i.pitch)}°`);
    if (i.yaw) parts.push(`yatay eğim ${d(i.yaw)}°`);
    if (i.roll && Math.abs(i.roll) > 0.0017) parts.push(`yamukluk ${d(i.roll)}°`);
    const head = opts.mode === 'guided' ? `${guides.length} kılavuza göre` : `${nv} dik çizgi buldum,`;
    let t = `${head} ${parts.length ? parts.join(', ') + ' düzeltildi.' : 'çizgiler zaten düz.'}`;
    if (opts.mode === 'full' && !i.yaw) t += ' Karşıdan bakılan bir cephe bulamadığım için yataylara dokunmadım.';
    return t;
  }
  function hdrText(i) {
    if (i.single) return 'Tek fotoğraftan HDR: gölgeleri açtım, parlak yerleri yumuşattım. Tamamen beyaz yanmış yerler tek fotoğrafta geri gelmez.';
    const parts = [`${i.frames} çekimi birleştirdim.`];
    if (i.windows > 0.002) parts.push('Pencere ve parlak yerleri karanlık çekimden aldım.');
    if (i.ghost > 0.002) parts.push('Hareket eden şeyleri tek çekimden aldım, iz kalmadı.');
    return parts.join(' ');
  }
  async function preview() {
    clearTimeout(timer);
    if (tool === 'erase' && !mask.some(v => v)) { result = null; paint(); return; }
    if (tool === 'recolor' && !opts.from) { result = null; paint(); return; }
    if (tool === 'sky' && opts.style === 'photo' && !opts.skyImg) { result = null; paint(); return; }
    if (Tool().refPhoto && !opts.refImg) { result = null; paint(); return; }
    if (tool === 'liquify') { result = field && !fieldIsEmpty(field) ? warpField(base, field) : null; paint(); return; }
    if (tool === 'screen' && (!screenImg || !quad)) { result = null; paint(); return; }
    if (Tool().multi && !Tool().multiOptional && !others.length) { result = null; paint(); return; }
    if (Tool().maskable && opts.region === 'paint' && !mask.some(v => v)) { result = null; paint(); return; }
    busy = true; busyTag.classList.remove('hidden');
    if (useModelCut()) {
      try {
        if (!subjMask) { busyTag.textContent = 'Konu ayrılıyor…'; ({ subj, m: subjMask } = await findSubject(baseC, subj)); }
        result = withAlpha(base, matte(base, subjMask, (opts.feather ?? 40) / 100, 900));
      } catch (e) { toast('Konu seçilemedi: ' + (e.message || e), { kind: 'bad' }); result = null; }
      busy = false; busyTag.classList.add('hidden'); busyTag.textContent = 'Hesaplanıyor…'; paint(); return;
    }
    if (zoomActive()) {
      try {
        if (!(await zoomCrop())) throw new Error('Fotoğrafın aslı açılamadı');
        const zo = tool === 'upscale' ? { ...opts, W: Math.round(zimg.width * zinfo.f), H: Math.round(zimg.height * zinfo.f) } : { ...opts, ...extraOpts() };
        if (tool === 'denoise' && noiseInfo?.key !== zinfo.key) { noiseInfo = { ...measureNoise(zimg), key: zinfo.key }; const el = controls.querySelector('#adv-noise-level'); if (el) el.textContent = noiseText(); }
        result = await runAsync(tool, zimg, zo);
      } catch (e) { toast('Önizleme yapılamadı: ' + (e.message || e), { kind: 'bad' }); result = null; }
      busy = false; busyTag.classList.add('hidden'); paint(); return;
    }
    try { result = await runAsync(tool, base, { ...opts, ...extraOpts(), mask: tool === 'erase' ? dilate(mask, PW, PH, 1) : painting() ? mask : null }); }
    catch (e) { toast('Önizleme yapılamadı: ' + (e.message || e), { kind: 'bad' }); result = null; }
    busy = false; busyTag.classList.add('hidden'); paint();
    if (['sky', 'skin', 'glare', 'hdr', 'focus'].includes(tool)) drawControls();
    if (tool === 'perspective') { const el = controls.querySelector('#adv-persp-info'); if (el) el.textContent = perspText(); }
  }
  const extraOpts = () => tool === 'perspective' ? (() => { const sol = perspSolve(); return { solved: { R: sol.R, F: sol.F, info: sol.info } }; })() : tool === 'screen' ? { screenImg, quad } : Tool().multi ? { others: others.map(o => o.img) }
    : Tool().zoom ? { fullSide: fullSideOf(tool), pxScale: zoomActive() ? 1 : Math.max(PW, PH) / fullSideOf(tool) } : {};
  // fotoğrafın aslından ekrandaki boya uygun bir parça kes (büyütmede parça kat kadar küçük alınır)
  async function zoomCrop() {
    if (zsrc && zsrc.cap !== capOf(tool)) { zsrc = null; zinfo = null; }
    if (!zsrc) { const cap = capOf(tool); zloading = zloading || assetCanvas(L0.assetId, cap); zsrc = await zloading; zloading = null; if (!zsrc) return false; zsrc.cap = cap; }
    const f = tool === 'upscale' ? Number(opts.factor) || 2 : 1, SW = zsrc.width, SH = zsrc.height;
    let cw = Math.min(SW, Math.round(PW / f)), ch = Math.round(cw * PH / PW);
    if (ch > SH) { ch = SH; cw = Math.round(ch * PW / PH); }
    const x0 = Math.round(clamp(zcx * SW - cw / 2, 0, SW - cw)), y0 = Math.round(clamp(zcy * SH - ch / 2, 0, SH - ch));
    const key = [tool === 'upscale', f, x0, y0, cw, ch].join(',');
    if (zinfo?.key !== key) {
      zc = document.createElement('canvas'); zc.width = cw; zc.height = ch;
      const zx = zc.getContext('2d', { willReadFrequently: true }); zx.drawImage(zsrc, x0, y0, cw, ch, 0, 0, cw, ch);
      zimg = zx.getImageData(0, 0, cw, ch); zinfo = { key, f, cw, ch, SW, SH };
    }
    return true;
  }
  function noiseText() {
    if (!noiseInfo) return 'Kumlanmayı ölçüyorum…';
    return `Bu bölgede kumlanma: ${noiseInfo.level}${noiseInfo.level === 'çok az' ? ' (silmeye pek gerek yok)' : ''}.`;
  }
  const soon = (ms = 220) => { clearTimeout(timer); timer = setTimeout(preview, ms); };

  // ——— fırça ve renk seçme ———
  const posOf = e => { const r = ov.getBoundingClientRect(); const sx = PW / (r.width || PW), sy = PH / (r.height || PH); return [((e.clientX ?? 0) - r.left) * sx, ((e.clientY ?? 0) - r.top) * sy]; };
  let drawing = false, last = null, pan = null;
  const dab = (x, y) => { const rr = Math.max(2, (opts.brush || 28) / 2); for (let yy = Math.max(0, Math.floor(y - rr)); yy <= Math.min(PH - 1, Math.ceil(y + rr)); yy++) for (let xx = Math.max(0, Math.floor(x - rr)); xx <= Math.min(PW - 1, Math.ceil(x + rr)); xx++) if ((xx - x) ** 2 + (yy - y) ** 2 <= rr * rr) mask[yy * PW + xx] = 1; };
  const stroke = (p) => { if (last) { const n = Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1]) / 3); for (let i = 1; i <= n; i++) dab(last[0] + (p[0] - last[0]) * i / n, last[1] + (p[1] - last[1]) * i / n); } else dab(p[0], p[1]); last = p; };
  ov.addEventListener('pointerdown', e => {
    if (tool === 'recolor' || picking) { const [x, y] = posOf(e).map(Math.floor); const p = (clamp(y, 0, PH - 1) * PW + clamp(x, 0, PW - 1)) * 4; opts.from = '#' + [base.data[p], base.data[p + 1], base.data[p + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); picking = false; drawControls(); soon(0); return; }
    if (useModelCut()) { const [x, y] = posOf(e); subj = { type: 'tap', nx: x / PW, ny: y / PH }; subjMask = null; soon(0); return; }
    if (zoomActive()) { pan = { p: posOf(e), cx: zcx, cy: zcy }; ov.setPointerCapture?.(e.pointerId); return; }
    if (tool === 'liquify') { liq = posOf(e); ov.setPointerCapture?.(e.pointerId); liqDab(liq, [0, 0]); return; }
    if (tool === 'screen') { cornerAt(e); if (dragCorner >= 0) ov.setPointerCapture?.(e.pointerId); return; }
    if (tool === 'perspective' && opts.mode === 'guided') { guideDown(e); return; }
    if (!painting()) return;
    if (opts.pick === 'tap' && ai) { const [x, y] = posOf(e); tapErase(x / PW, y / PH); return; }
    drawing = true; last = null; ov.setPointerCapture?.(e.pointerId); stroke(posOf(e)); paint();
  });
  ov.addEventListener('pointermove', e => {
    if (tool === 'liquify' && liq) { const p = posOf(e), v = [p[0] - liq[0], p[1] - liq[1]], d = Math.hypot(v[0], v[1]); if (d < 1) return; const st = Math.max(1, Math.ceil(d / 4)); for (let i = 1; i <= st; i++) liqDab([liq[0] + v[0] * i / st, liq[1] + v[1] * i / st], [v[0] / st, v[1] / st]); liq = p; return; }
    if (tool === 'perspective' && pdrag) { guideMove(e); return; }
    if (tool === 'screen' && dragCorner >= 0) { const [x, y] = posOf(e); quad[dragCorner] = [clamp(x / PW, 0, 1), clamp(y / PH, 0, 1)]; paint(); return; }
    if (pan && zinfo) { const [x, y] = posOf(e); zcx = clamp(pan.cx - (x - pan.p[0]) / PW * zinfo.cw / zinfo.SW, 0, 1); zcy = clamp(pan.cy - (y - pan.p[1]) / PH * zinfo.ch / zinfo.SH, 0, 1); zoomCrop().then(() => { result = null; paint(); }); return; }
    if (!drawing) return; stroke(posOf(e)); paint();
  });
  const endStroke = () => {
    if (tool === 'liquify' && liq) { liq = null; return; }
    if (tool === 'perspective' && pdrag) { const g = pdrag.g; pdrag = null; if (Math.hypot(g.x2 - g.x1, g.y2 - g.y1) < 12) guides = guides.filter(x => x !== g); drawControls(); soon(0); return; }
    if (tool === 'screen' && dragCorner >= 0) { dragCorner = -1; soon(0); return; }
    if (pan) { pan = null; soon(0); return; }
    if (!drawing) return; drawing = false; last = null; paint(); if (Tool().maskable) soon(0);
  };
  ov.addEventListener('pointerup', endStroke); ov.addEventListener('pointercancel', endStroke);

  // ——— sıvılaştırma: alan önizleme çözünürlüğünde, oransal tutulur ———
  let liq = null, liqFrame = 0;
  const liqRadius = () => Math.max(6, Math.min(PW, PH) * (0.03 + (opts.size ?? 30) / 100 * 0.3));
  function liqDab(p, v) {
    if (!field) field = newField(PW, PH);
    liquifyDab(field, p[0], p[1], v[0], v[1], liqRadius(), opts.mode || 'push', opts.mode === 'push' ? 0.6 + (opts.strength ?? 50) / 100 * 0.4 : (opts.strength ?? 50) / 100);
    if (!liqFrame) liqFrame = requestAnimationFrame(() => { liqFrame = 0; result = warpField(base, field); paint(); });
  }
  // ——— perspektif kılavuzları: ekrandaki (düzeltilmiş) noktayı fotoğrafın aslına geri çevirir ———
  const toSrc = p => { const w = result && psol ? perspWarp() : null; return w ? mapPoint(w.Hb, p[0], p[1]) : p; };
  function guideDown(e) {
    const p = posOf(e), r = ov.getBoundingClientRect(), k = PW / (r.width || PW), w = result && psol ? perspWarp() : null, mp = (x, y) => w ? mapPoint(w.Hf, x, y) : [x, y];
    let hit = null, bd = 30 * k;
    for (const g of guides) for (const end of [1, 2]) { const [x, y] = mp(g['x' + end], g['y' + end]), d = Math.hypot(x - p[0], y - p[1]); if (d < bd) { bd = d; hit = { g, end }; } }
    if (!hit) {
      const s = toSrc(p), g = { x1: s[0], y1: s[1], x2: s[0], y2: s[1] };
      if (guides.length >= 4) guides.shift();
      guides.push(g); hit = { g, end: 2 };
    }
    pdrag = hit; ov.setPointerCapture?.(e.pointerId); paint();
  }
  function guideMove(e) { const s = toSrc(posOf(e)); pdrag.g['x' + pdrag.end] = clamp(s[0], 0, PW); pdrag.g['y' + pdrag.end] = clamp(s[1], 0, PH); paint(); }
  // ——— ekran değiştirme: köşe tutup sürükleme ———
  let dragCorner = -1;
  function cornerAt(e) {
    if (!quad) return;
    const [x, y] = posOf(e), r = ov.getBoundingClientRect(), k = PW / (r.width || PW), lim = 34 * k;
    let best = -1, bd = Infinity; quad.forEach(([qx, qy], i) => { const d = Math.hypot(qx * PW - x, qy * PH - y); if (d < bd) { bd = d; best = i; } });
    dragCorner = bd <= lim ? best : -1;
  }
  const defaultQuad = () => guessScreen(base) || [[0.3, 0.3], [0.7, 0.3], [0.7, 0.62], [0.3, 0.62]];

  // ——— araç seçimi ———
  const groups = [...new Set(visible.map(t => t.group))];
  const chips = h('div', { class: 'adv-tools', id: 'adv-tools' });
  const drawChips = () => {
    chips.replaceChildren(...groups.map(g => h('div', { class: 'adv-group' }, h('div', { class: 'tiny' }, g),
      h('div', { class: 'chips' }, visible.filter(t => t.group === g).map(t => h('button', { type: 'button', class: 'chip' + (t.id === tool ? ' on' : ''), 'data-tool': t.id, id: 'adv-t-' + t.id, title: t.hint,
        onclick: () => { tool = t.id; opts = optsFor(t.id); result = null; zoomOn = !!t.zoomDefault; subj = null; subjMask = null; mask.fill(0); if (tool === 'screen' && !quad) quad = defaultQuad(); drawChips(); drawControls(); soon(0); } }, t.label))))));
  };
  const controls = h('div', { class: 'col adv-controls', id: 'adv-controls' });
  function drawControls() {
    const t = ADVANCED_TOOLS.find(x => x.id === tool);
    controls.replaceChildren(h('div', { class: 'hint' }, t.hint));
    // yüz rötuşu: yüzü bulup leke, cilt, göz ve dişi ayrı ayrı düzelten ayrıntılı ekran
    if (tool === 'skin') controls.append(btn('Yüz rötuşu (leke, cilt, göz, diş)', () => { s.close(); import('./face.js').then(m => m.openFace(ed, layerId)); }, { icon: 'wand', cls: 'sm', id: 'adv-open-face' }));
    if (tool === 'erase') {
      controls.append(...[
        ai && opts.pick === 'tap' ? null : h('div', { class: 'tiny' }, 'Silmek istediğin şeyin üstünü parmağınla boya, sonra "Sil"e dokun. Küçük ve orta boy nesnelerde en iyi sonucu verir.'),
        ai ? h('div', { class: 'chips', id: 'adv-erase-pick' },
          h('button', { type: 'button', class: 'chip' + (opts.pick === 'tap' ? ' on' : ''), id: 'adv-pick-tap', onclick: () => { opts.pick = 'tap'; drawControls(); } }, 'Dokunarak seç'),
          h('button', { type: 'button', class: 'chip' + (opts.pick !== 'tap' ? ' on' : ''), id: 'adv-pick-brush', onclick: () => { opts.pick = 'brush'; drawControls(); } }, 'Fırça')) : null,
        ai && opts.pick === 'tap' ? h('div', { class: 'tiny' }, 'Silmek istediğin şeye dokun: tanıma modeli onu kenarlarıyla seçer. Birden fazla şeye dokunabilirsin.') : null,
        opts.pick !== 'tap' || !ai ? slider({ label: 'Fırça', value: opts.brush, min: 6, max: 120, unit: 'px', onInput: v => { opts.brush = v; } }) : null,
        ai ? h('div', { class: 'btnrow' }, btn('Nesneleri bul', () => findObjects(), { icon: 'search', cls: 'sm', id: 'adv-find-objs' })) : null,
        objs ? h('div', { class: 'chips', id: 'adv-objs' }, objs.length ? objs.map((o, i) => h('button', { type: 'button', class: 'chip' + (o.done ? ' on' : ''), id: 'adv-obj-' + i, onclick: () => pickObject(o) }, `${o.label} %${Math.round(o.score * 100)}`)) : [h('span', { class: 'tiny' }, 'Tanıdık bir nesne bulunamadı; dokunarak seçebilirsin.')]) : null,
        h('div', { class: 'btnrow' },
          btn('Sil', () => preview(), { icon: 'wand', cls: 'primary sm', id: 'adv-erase-run' }),
          btn('Seçimi temizle', () => { mask.fill(0); result = null; if (objs) objs.forEach(o => o.done = false); drawControls(); paint(); }, { cls: 'sm', id: 'adv-erase-clear' }))].filter(Boolean));
    }
    if (tool === 'cutout' && ai) {
      controls.append(h('div', { class: 'chips', id: 'adv-cut-engine' },
        h('button', { type: 'button', class: 'chip' + (opts.engine === 'model' ? ' on' : ''), id: 'adv-cut-model', onclick: () => { opts.engine = 'model'; drawControls(); soon(0); } }, 'Tanıma modeli'),
        h('button', { type: 'button', class: 'chip' + (opts.engine !== 'model' ? ' on' : ''), id: 'adv-cut-color', onclick: () => { opts.engine = 'color'; drawControls(); soon(0); } }, 'Renk farkı')),
        h('div', { class: 'tiny' }, opts.engine === 'model' ? 'Konuyu kendim seçtim; başka bir şey istiyorsan fotoğrafta ona dokun. İnsan, araba, ürün, eşya hepsi olur.' : 'Sade, tek renk zeminli fotoğraflarda zemin rengini siler.'));
    }
    if (tool === 'recolor') {
      controls.append(
        h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Değişecek renk'), opts.from ? h('span', { class: 'sw', style: `background:${opts.from}`, id: 'adv-from' }) : h('span', { class: 'tiny', id: 'adv-from' }, 'Fotoğrafta değiştirmek istediğin renge dokun'),
          btn('Yeniden seç', () => { picking = true; toast('Fotoğrafta bir renge dokun', { ms: 1400 }); }, { cls: 'sm ghost' })),
        colorField('Yeni renk', opts.to, v => { opts.to = v; soon(); }, v => { opts.to = v; soon(0); }));
    }
    if (t.choices) {
      const [ck, list] = t.choices;
      controls.append(h('div', { class: 'chips', id: 'adv-choice' }, list.map(([v, lbl]) => h('button', { type: 'button', class: 'chip' + (opts[ck] === v ? ' on' : ''), id: 'adv-ch-' + v,
        onclick: () => { opts[ck] = v; drawControls(); if (tool === 'sky' && v === 'photo' && !opts.skyImg) pickSkyPhoto(); else soon(0); } }, lbl))));
    }
    if (tool === 'perspective') {
      controls.append(h('div', { class: 'tiny', id: 'adv-persp-info' }, perspText()),
        h('div', { class: 'chips', id: 'adv-persp-edges' },
          h('button', { type: 'button', class: 'chip' + (opts.edges !== 'fill' ? ' on' : ''), id: 'adv-edges-crop', onclick: () => { opts.edges = 'crop'; drawControls(); soon(0); } }, 'Kenarları kırp'),
          h('button', { type: 'button', class: 'chip' + (opts.edges === 'fill' ? ' on' : ''), id: 'adv-edges-fill', onclick: () => { opts.edges = 'fill'; drawControls(); soon(0); } }, 'Kenarları doldur')),
        h('div', { class: 'tiny' }, opts.edges === 'fill' ? 'Fotoğrafın daha çoğu kalır; düzeltmeden boşalan köşeleri çevredeki renklerle doldururum.' : 'Düzeltmeden boşalan köşeler kırpılır, fotoğrafın oranı aynı kalır.'),
        opts.mode === 'guided' ? h('div', { class: 'btnrow' }, btn('Kılavuzları sil', () => { guides = []; result = null; drawControls(); soon(0); }, { icon: 'restore', cls: 'sm', id: 'adv-guides-clear' }))
          : h('div', { class: 'chips' }, h('button', { type: 'button', class: 'chip' + (pshow ? ' on' : ''), id: 'adv-persp-lines', onclick: () => { pshow = !pshow; drawControls(); paint(); } }, 'Bulduğum çizgileri göster')),
        h('div', { class: 'tiny' }, 'Kaydırıcılarla elle ince ayar yapabilirsin. Bina basık ya da uzun görünürse En/boy oranını değiştir.'));
    }
    if (tool === 'sky') {
      if (opts.style === 'photo') controls.append(h('div', { class: 'btnrow' }, btn(opts.skyImg ? 'Başka gökyüzü fotoğrafı' : 'Gökyüzü fotoğrafı seç', () => pickSkyPhoto(), { icon: 'image', cls: 'sm', id: 'adv-sky-photo' })));
      controls.append(h('div', { class: 'tiny' }, 'Göğü kendim buluyorum. Ağaç dalları ve çatı kenarları yumuşak geçer; ön plan yeni göğün ışığına hafifçe uyar.'));
      if (result?.note === 'nosky') controls.append(h('div', { class: 'tiny warn', id: 'adv-sky-none' }, 'Bu fotoğrafta değiştirilecek bir gökyüzü bulamadım.'));
    }
    if (t.refPhoto) {
      controls.append(h('div', { class: 'tiny' }, opts.refImg ? 'Örnek fotoğrafın renk havası bu fotoğrafa taşınıyor. Seri çekimlerde hepsine aynı örneği seçersen renkler birbirini tutar.' : 'Rengini beğendiğin bir fotoğraf seç: kendi eski işin, bir dergi sayfası ya da aynı serinin en güzel karesi.'),
        h('div', { class: 'btnrow' }, btn(opts.refImg ? 'Başka örnek fotoğraf' : 'Örnek fotoğraf seç', () => pickRefPhoto(), { icon: 'image', cls: 'sm', id: 'adv-ref-photo' })));
    }
    if (tool === 'wallclean') controls.append(h('div', { class: 'tiny' }, 'Beyaz ve açık renkli duvarlardaki yeşil, sarı ya da mor kaymayı bölge bölge temizlerim. Çim, ağaç, gök ve renkli eşyalar değişmez.'));
    if (t.maskable) {
      controls.append(h('div', { class: 'chips', id: 'adv-region' },
        h('button', { type: 'button', class: 'chip' + (opts.region !== 'paint' ? ' on' : ''), id: 'adv-region-auto', onclick: () => { opts.region = 'auto'; drawControls(); soon(0); } }, 'Kendisi bulsun'),
        h('button', { type: 'button', class: 'chip' + (opts.region === 'paint' ? ' on' : ''), id: 'adv-region-paint', onclick: () => { opts.region = 'paint'; drawControls(); soon(0); } }, 'Ben boyayayım')));
      if (opts.region === 'paint') controls.append(h('div', { class: 'tiny' }, 'Sadece boyadığın yere uygulanır.'),
        slider({ label: 'Fırça', value: opts.brush, min: 6, max: 160, unit: 'px', onInput: v => { opts.brush = v; } }),
        h('div', { class: 'btnrow' }, btn('Boyamayı temizle', () => { mask.fill(0); result = null; paint(); soon(0); }, { cls: 'sm', id: 'adv-mask-clear' })));
      else controls.append(h('div', { class: 'tiny' }, tool === 'skin' ? 'Cildi kendim buluyorum; saç, göz ve arka plan değişmez.' : 'Parlayan yerleri kendim buluyorum.'));
      if (result?.note === 'noskin') controls.append(h('div', { class: 'tiny warn', id: 'adv-noskin' }, 'Bu fotoğrafta cilt bulamadım. "Ben boyayayım" ile yeri gösterebilirsin.'));
      if (result?.note === 'noglare') controls.append(h('div', { class: 'tiny warn', id: 'adv-noglare' }, 'Belirgin bir parlama bulamadım. "Ben boyayayım" ile yeri gösterebilirsin.'));
    }
    if (tool === 'liquify') controls.append(h('div', { class: 'tiny' }, 'Fotoğrafın üstünde parmağını sürükle. İt: sürüklediğin yöne kaydırır. Şişir ve büz: basılı tuttuğun yeri büyütür ya da küçültür. Geri al fırçası eski hâline getirir.'),
      h('div', { class: 'btnrow' }, btn('Hepsini sıfırla', () => { field = null; result = null; paint(); }, { icon: 'restore', cls: 'sm', id: 'adv-liq-reset' })));
    if (tool === 'screen') {
      controls.append(h('div', { class: 'tiny' }, screenImg ? 'Mavi köşeleri tutup ekranın köşelerine sürükle.' : 'Ekrana koyacağın görseli seç (uygulama ekranı, web sitesi, ilan görseli). Ekranı kendim bulmaya çalışırım; köşeleri sen de düzeltebilirsin.'),
        h('div', { class: 'btnrow' }, btn(screenImg ? 'Başka görsel' : 'Ekrana konacak görseli seç', () => pickScreenImage(), { icon: 'image', cls: 'sm', id: 'adv-screen-pick' }),
          btn('Ekranı yeniden bul', () => { quad = defaultQuad(); paint(); soon(0); }, { cls: 'sm ghost', id: 'adv-screen-find' })));
    }
    if (t.multi) {
      controls.append(h('div', { class: 'tiny' }, tool === 'hdr' ? 'Tek fotoğrafla da çalışır: gölgeleri açar, parlak yerleri yumuşatır. Pencere dışı bembeyazsa aynı yerden farklı pozlamayla çektiğin fotoğrafları ekle (karanlık, normal, aydınlık); manzarayı karanlık çekimden geri getiririm, hareket eden insan ve arabadan iz bırakmam.' : 'Aynı yerden farklı noktalara netleyerek çektiğin fotoğrafları ekle. Her yerin net olduğu tek fotoğraf çıkar.'),
        h('div', { class: 'btnrow' }, btn(others.length ? 'Başka çekim ekle' : 'Diğer çekimleri ekle', () => pickOthers(), { icon: 'image', cls: 'sm', id: 'adv-multi-pick' }),
          others.length ? btn('Çekimleri temizle', () => { others = []; result = null; drawControls(); paint(); }, { cls: 'sm ghost', id: 'adv-multi-clear' }) : null),
        h('div', { class: 'tiny', id: 'adv-multi-count' }, others.length ? `Bu fotoğrafla birlikte ${others.length + 1} çekim birleşiyor. Küçük el titremelerini kendim hizalıyorum.` : tool === 'hdr' ? 'Şimdilik tek fotoğraftan HDR yapıyorum.' : 'Henüz ek çekim yok.'));
      if (tool === 'hdr' && result?.info) controls.append(h('div', { class: 'tiny', id: 'adv-hdr-info' }, hdrText(result.info)));
    }
    for (const [k, label] of (t.colors2 || [])) controls.append(colorField(label, opts[k], v => { opts[k] = v; soon(); }, v => { opts[k] = v; soon(0); }));
    if (tool === 'art-duotone' && brand()?.primary) controls.append(h('div', { class: 'tiny' }, 'Renkler müşterinin marka renklerinden geldi.'));
    for (const [k, label, , mn = 0, mx = 100, un = '%', st = 1] of (t.sliders || [])) if (!(useModelCut() && k === 'tolerance') && !(tool === 'hdr' && k === 'ghost' && !others.length)) controls.append(slider({ label, value: opts[k], min: mn, max: mx, step: st, unit: un, onInput: v => { opts[k] = v; soon(); }, onChange: v => { opts[k] = v; soon(0); } }));
    if (tool === 'denoise') controls.append(h('div', { class: 'tiny', id: 'adv-noise-level' }, noiseText()),
      h('div', { class: 'tiny' }, 'Işık kumlanması gri karıncalanmayı, renk kumlanması kırmızı-yeşil benekleri siler. Ayrıntıyı koru ince dokuyu (tuğla, yaprak, kumaş) yerinde bırakır; Doğal doku fotoğrafın plastik görünmesini engeller. Tek tek parlayan sıcak pikselleri de kendim temizlerim.'));
    if (tool === 'sharpen' || tool === 'denoise') {
      controls.append(h('div', { class: 'chips', id: 'adv-zoom' },
        h('button', { type: 'button', class: 'chip' + (!zoomOn ? ' on' : ''), id: 'adv-zoom-off', onclick: () => { zoomOn = false; result = null; drawControls(); soon(0); } }, 'Bütün fotoğraf'),
        h('button', { type: 'button', class: 'chip' + (zoomOn ? ' on' : ''), id: 'adv-zoom-on', onclick: () => { zoomOn = true; result = null; drawControls(); soon(0); } }, 'Yakından bak (1:1)')),
        tool !== 'sharpen' ? null : h('div', { class: 'tiny' }, opts.mode === 'deblur' ? 'Hafif odak kaçması ve el titremesini geri toplar. Yarıçapı bulanıklığın büyüklüğüne göre artır; fazlası kenarlarda çizgi yapar.'
          : opts.mode === 'edges' ? 'Yalnızca belirgin kenarları netleştirir; gökyüzü, duvar ve cilt gibi düz yerler kumlanmaz.'
          : 'İnce doku ve ayrıntıyı ortaya çıkarır. Hâle koruması kenarlardaki beyaz/siyah çizgiyi engeller, kumlanma koruması düz yerleri sakin tutar.'),
        zoomOn ? h('div', { class: 'tiny' }, (tool === 'denoise' ? 'Kumlanmayı' : 'Netliği') + ' gerçek boyda görmek için fotoğrafın aslından bir parça gösteriyorum. Parmağınla sürükleyerek başka yere bak.') : null);
    }
    if (tool === 'upscale') {
      const f = Number(opts.factor) || 2, fs = fullSideOf('upscale'), k = fs / Math.max(dims.w, dims.h);
      const sw = Math.round(dims.w * k), sh = Math.round(dims.h * k), z = upscaleSize(sw, sh, f);
      controls.append(h('div', { class: 'tiny', id: 'adv-up-size' }, `Sonuç ${z.W} × ${z.H} piksel olacak${z.limited ? ' (telefonun güvenli sınırına göre ayarlandı)' : ''}.`),
        h('div', { class: 'tiny' }, 'Önizlemede fotoğrafın bir parçasını gerçek boyda gösteriyorum; parmağınla sürükleyerek gez. "Önce"ye basılı tutunca sıradan büyütmeyi görürsün. Yapay zeka gibi olmayan ayrıntı uydurmaz; kenarları düzgün ve net tutar.'));
    }
    if (ALTERS_REALITY.has(tool)) controls.append(h('div', { class: 'tiny warn' }, 'Bu araç fotoğraftaki gerçeği değiştirir. Dışa aktarmada "Temsili görseldir" yazısını eklemeyi hatırlatırım.'));
  }

  function pickSkyPhoto() {
    const inp = h('input', { type: 'file', accept: 'image/*', style: 'display:none' });
    inp.addEventListener('change', async () => {
      const f = inp.files?.[0]; inp.remove(); if (!f) return;
      try {
        const d = await decodeImage(f, { maxSide: 1600 });
        const c = downscale(d.img, d.w, d.h, 1600); d.img.close?.(); if (d.url) URL.revokeObjectURL(d.url);
        skyPhoto = getData(c); opts.skyImg = skyPhoto; opts.style = 'photo'; drawControls(); soon(0);
      } catch (e) { toast('Fotoğraf açılamadı: ' + (e.message || e), { kind: 'bad' }); }
    });
    document.body.append(inp); inp.click();
  }

  function pickRefPhoto() {
    const inp = h('input', { type: 'file', accept: 'image/*', style: 'display:none' });
    inp.addEventListener('change', async () => {
      const f = inp.files?.[0]; inp.remove(); if (!f) return;
      try {
        const d = await decodeImage(f, { maxSide: 800 });
        const c = downscale(d.img, d.w, d.h, 800); d.img.close?.(); if (d.url) URL.revokeObjectURL(d.url);
        refPhoto = getData(c); opts.refImg = refPhoto; drawControls(); soon(0);
      } catch (e) { toast('Fotoğraf açılamadı: ' + (e.message || e), { kind: 'bad' }); }
    });
    document.body.append(inp); inp.click();
  }

  function pickScreenImage() {
    const inp = h('input', { type: 'file', accept: 'image/*', style: 'display:none' });
    inp.addEventListener('change', async () => {
      const f = inp.files?.[0]; inp.remove(); if (!f) return;
      try {
        const d = await decodeImage(f, { maxSide: 2000 });
        const c = downscale(d.img, d.w, d.h, 2000); d.img.close?.(); if (d.url) URL.revokeObjectURL(d.url);
        screenImg = getData(c); if (!quad) quad = defaultQuad(); drawControls(); soon(0);
      } catch (e) { toast('Görsel açılamadı: ' + (e.message || e), { kind: 'bad' }); }
    });
    document.body.append(inp); inp.click();
  }
  // ek çekimler: önizleme boyutuna indirilir, dosyası tam çözünürlük için saklanır
  async function decodeTo(f, W, H) {
    const d = await decodeImage(f, { maxSide: Math.max(W, H) * 1.05 });
    try {
      if (Math.abs(d.w / d.h - W / H) > 0.02 * (W / H)) throw new Error('oran');
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      c.getContext('2d').drawImage(d.img, 0, 0, W, H); return getData(c);
    } finally { d.img.close?.(); if (d.url) URL.revokeObjectURL(d.url); }
  }
  function pickOthers() {
    const inp = h('input', { type: 'file', accept: 'image/*', multiple: true, style: 'display:none' });
    inp.addEventListener('change', async () => {
      const files = [...(inp.files || [])]; inp.remove(); let bad = 0;
      for (const f of files.slice(0, 8 - others.length)) {
        try { others.push({ file: f, img: await decodeTo(f, PW, PH) }); }
        catch (e) { bad++; }
      }
      if (bad) toast(`${bad} fotoğraf eklenemedi: hepsi aynı boyutta ve aynı yönde çekilmiş olmalı`, { kind: 'bad', ms: 2600 });
      drawControls(); soon(0);
    });
    document.body.append(inp); inp.click();
  }
  function scaleMask(m, W, H) {
    const out = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) { const sy = Math.min(PH - 1, (y * PH / H) | 0); for (let x = 0; x < W; x++) out[y * W + x] = m[sy * PW + Math.min(PW - 1, (x * PW / W) | 0)]; }
    return out;
  }

  // ——— tanıma modeli yardımcıları ———
  const work = async (label, fn) => { busy = true; busyTag.textContent = label; busyTag.classList.remove('hidden'); try { return await fn(); } catch (e) { toast('Seçilemedi: ' + (e.message || e), { kind: 'bad' }); return null; } finally { busy = false; busyTag.classList.add('hidden'); busyTag.textContent = 'Hesaplanıyor…'; } };
  async function tapErase(nx, ny) {
    if (busy) return;
    const o = await work('Seçiliyor…', async () => {
      // silmede dokunmatik seçim önce: dokunulan en küçük nesneyi (pencere, tabela) alır; yoksa güçlü motor
      if (aiReady()) { const o = await objectMask(baseC, nx, ny, { W: PW, H: PH }).catch(() => null); if (o) return o; }
      if (segReady()) { const m = await tapSelect(baseC, nx, ny); const r = resampleMask(m, PW, PH), bin = new Uint8Array(PW * PH); let n = 0; for (let i = 0; i < r.length; i++) if (r[i] > 115) { bin[i] = 1; n++; } if (n > 20 && n < PW * PH * 0.9) return { bin }; }
      return null;
    });
    if (!o) { toast('Orada bir nesne seçemedim; fırçayla boyayabilirsin', { ms: 1800 }); return; }
    addToMask(growMask(o.bin, PW, PH, Math.max(2, Math.round(Math.min(PW, PH) / 200))));
  }
  function addToMask(bin, clip) {
    let n = 0;
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) { const i = y * PW + x; if (bin[i] && (!clip || (x >= clip.x0 && x <= clip.x1 && y >= clip.y0 && y <= clip.y1))) { if (!mask[i]) n++; mask[i] = 1; } }
    result = null; paint();
    if (n) toast('Seçildi. Silmek için "Sil"e dokun.', { ms: 1400 });
    return n;
  }
  async function findObjects() {
    if (busy) return;
    const r = await work('Nesneler aranıyor…', () => detect(baseC));
    if (!r) return;
    objs = r.slice(0, 12); drawControls();
  }
  async function pickObject(o) {
    if (busy) return;
    const cx = o.x + o.w / 2, cy = o.y + o.h / 2, size = Math.min(1, Math.max(0.15, Math.max(o.w * PW, o.h * PH) / Math.max(PW, PH) * 1.5));
    const r = await work(o.label + ' seçiliyor…', () => objectMask(baseC, cx, cy, { W: PW, H: PH, crops: size >= 1 ? [1] : [size, 1] }));
    const pad = 0.12, clip = { x0: Math.floor((o.x - o.w * pad) * PW), y0: Math.floor((o.y - o.h * pad) * PH), x1: Math.ceil((o.x + o.w * (1 + pad)) * PW), y1: Math.ceil((o.y + o.h * (1 + pad)) * PH) };
    let n = r ? addToMask(growMask(r.bin, PW, PH, Math.max(2, Math.round(Math.min(PW, PH) / 200))), clip) : 0;
    if (!n) { // model kutunun içinden bir şey seçemediyse kutunun kendisi boyanır
      const b = new Uint8Array(PW * PH); for (let y = Math.max(0, clip.y0); y <= Math.min(PH - 1, clip.y1); y++) for (let x = Math.max(0, clip.x0); x <= Math.min(PW - 1, clip.x1); x++) b[y * PW + x] = 1;
      addToMask(b);
    }
    o.done = true; drawControls();
  }

  const L = () => ed.doc.layers.find(l => l.id === layerId);
  const holdBtn = btn('Önce', () => {}, { icon: 'eye', cls: 'sm', id: 'adv-before' });
  holdBtn.addEventListener('pointerdown', () => { before = true; paint(); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => holdBtn.addEventListener(ev, () => { if (before) { before = false; paint(); } }));
  const applyBtn = btn('Uygula', () => apply(), { icon: 'check', cls: 'primary', id: 'adv-apply' });
  const revertBtn = btn('Orijinale dön', () => revert(), { icon: 'restore', cls: 'sm ghost', id: 'adv-revert' });
  const actions = h('div', { class: 'btnrow adv-actions' }, holdBtn, L0.origAssetId ? revertBtn : null, applyBtn);

  async function apply() {
    if (busy) return;
    if (tool === 'erase' && !mask.some(v => v)) return toast(opts.pick === 'tap' && ai ? 'Önce silinecek şeye dokun' : 'Önce silinecek yeri boya');
    if (tool === 'recolor' && !opts.from) return toast('Önce fotoğrafta değişecek renge dokun');
    if (tool === 'sky' && opts.style === 'photo' && !opts.skyImg) return toast('Önce bir gökyüzü fotoğrafı seç');
    if (tool === 'screen' && !screenImg) return toast('Önce ekrana konacak görseli seç');
    if (Tool().refPhoto && !opts.refImg) return toast('Önce örnek fotoğrafı seç');
    if (tool === 'liquify' && (!field || fieldIsEmpty(field))) return toast('Önce fotoğrafın üstünde parmağını sürükle');
    if (Tool().multi && !Tool().multiOptional && !others.length) return toast('Önce diğer çekimleri ekle');
    if (Tool().maskable && opts.region === 'paint' && !mask.some(v => v)) return toast('Önce uygulanacak yeri boya');
    busy = true; applyBtn.disabled = true; busyTag.textContent = 'Tam çözünürlükte uygulanıyor…'; busyTag.classList.remove('hidden');
    try {
      const Lc = L(); const rec = await getAsset(Lc.assetId);
      const T = ADVANCED_TOOLS.find(x => x.id === tool);
      const cap = capOf(tool);
      const src = await assetCanvas(Lc.assetId, cap);
      if (!src) throw new Error('Fotoğrafın aslı bulunamadı');
      let out;
      if (useModelCut()) out = await cutoutFull(src, subj, subjMask, PW, PH, (opts.feather ?? 40) / 100);
      else if (tool === 'erase') out = await (await import('./fill.js')).eraseFullRes(src, mask, PW, PH, p => { busyTag.textContent = `Tam çözünürlükte dolduruluyor… %${Math.round(p * 100)}`; }); // yeni doldurma motoru (eski eraseFull yedek)
      else if (tool === 'upscale') {
        const full = getData(src), z = upscaleSize(full.width, full.height, Number(opts.factor) || 2);
        busyTag.textContent = `Büyütülüyor (${z.W} × ${z.H})…`;
        out = toCanvas(await runAsync('upscale', full, { ...opts, W: z.W, H: z.H }));
      }
      else {
        const full = getData(src);
        const fo = { ...opts, ...extraOpts() };
        if (T?.zoom) { fo.fullSide = Math.max(full.width, full.height); fo.pxScale = 1; }
        if (painting()) fo.mask = scaleMask(mask, full.width, full.height);
        if (tool === 'liquify') fo.field = field;
        if (Tool().multi) { busyTag.textContent = 'Çekimler hizalanıyor…'; fo.others = []; for (const o of others) fo.others.push(await decodeTo(o.file, full.width, full.height)); }
        const res = await runAsync(tool, full, fo);
        out = toCanvas(res);
      }
      const png = tool === 'cutout' || !!rec?.alpha;
      const name = (rec?.name || 'foto').replace(/\.[^.]+$/, '') + '-' + tool + (png ? '.png' : '.jpg');
      const na = await importCanvasAsset(out, { name, kind: 'photo', type: png ? 'image/png' : 'image/jpeg', quality: 0.95, meta: { from: Lc.assetId, tool } });
      const first = !Lc.origAssetId;
      ed.patch(layerId, {
        assetId: na.id, natW: na.w, natH: na.h,
        origAssetId: Lc.origAssetId || Lc.assetId, origNat: Lc.origNat || { w: Lc.natW || rec?.w, h: Lc.natH || rec?.h },
        edits: [...(Lc.edits || []), { tool, at: Date.now() }],
        altered: !!(Lc.altered || ALTERS_REALITY.has(tool)),
      });
      ed.commit?.();
      toast(`${ADVANCED_TOOLS.find(t => t.id === tool).label} uygulandı${first ? '. Orijinal saklı; istediğinde geri dönebilirsin.' : ''}`, { ms: 2200 });
      s.close();
    } catch (e) {
      toast('Uygulanamadı: ' + (e.message || e), { kind: 'bad' });
    } finally { busy = false; applyBtn.disabled = false; busyTag.classList.add('hidden'); busyTag.textContent = 'Hesaplanıyor…'; }
  }
  async function revert() {
    const Lc = L(); if (!Lc.origAssetId) return;
    const rec = await getAsset(Lc.origAssetId);
    if (!assetCache.has(Lc.origAssetId)) { const { loadAssets } = await import('./assets.js'); await loadAssets([Lc.origAssetId]); }
    ed.patch(layerId, { assetId: Lc.origAssetId, natW: Lc.origNat?.w || rec?.w, natH: Lc.origNat?.h || rec?.h, origAssetId: null, origNat: null, edits: [], altered: false });
    ed.commit?.(); toast('Orijinal fotoğrafa dönüldü'); s.close();
  }

  drawChips(); drawControls();
  const s = sheet({ title: artOnly ? 'Sanat modları' : 'İleri araçlar', cls: 'adv-sheet', full: true, body: h('div', { class: 'adv' }, stage, actions, controls, chips) });
  paint(); soon(0);
  return { close: () => s.close(), get state() { return { tool, opts, result, mask } } };
}

// ——— tam çözünürlükte silme: yalnızca boyanan bölge, kenarı yumuşak dikişle ———
// Fotoğrafın konusunu bul: dokunulan nokta, yoksa insan, yoksa en belirgin nesne, yoksa orta
export async function findSubject(c, subj) {
  // güçlü ayırma motoru varsa: dokunulan nesneye ya da fotoğrafın asıl konusuna yakından bakar
  if (segReady()) {
    try {
      if (subj?.type === 'tap') return { subj, m: await tapSelect(c, subj.nx, subj.ny) };
      const s = await saliency(c);
      if (salientOK(s)) return { subj: { type: 'salient' }, m: s };
    } catch (e) { if (!aiReady()) throw e; }
  }
  if (subj?.type === 'tap') return { subj, m: await selectAt(c, subj.nx, subj.ny) };
  const d = await detect(c, { min: 0.4 }).catch(() => []);
  const big = d.filter(o => o.w * o.h > 0.01).sort((a, b) => b.score * Math.sqrt(b.w * b.h) - a.score * Math.sqrt(a.w * a.h));
  const top = big[0];
  if (top && top.name === 'person') return { subj: { type: 'person' }, m: await personMask(c) };
  const nx = top ? top.x + top.w / 2 : 0.5, ny = top ? top.y + top.h / 2 : 0.55;
  return { subj: { type: 'object', nx, ny }, m: await selectAt(c, nx, ny) };
}
function withAlpha(img, alpha) {
  const d = new Uint8ClampedArray(img.data); for (let i = 0; i < alpha.length; i++) d[i * 4 + 3] = Math.min(d[i * 4 + 3], alpha[i]);
  return { width: img.width, height: img.height, data: d };
}
// Maskeden saydamlık: kenar fotoğrafın kendi renklerine oturtulur (saç, yaprak, ince parça korunur)
export function matte(img, m, feather, work = 1024) {
  try { return refineMatte(img, m, { feather, work }); } catch { return alphaFromMask(m, img.width, img.height, feather); }
}
// İki maskenin ne kadar örtüştüğü (64×64 ızgarada, 0..1)
export function maskIoU(a, b) {
  const A = resampleMask(a, 64, 64), B = resampleMask(b, 64, 64); let i = 0, u = 0;
  for (let k = 0; k < A.length; k++) { const x = A[k] > 127, y = B[k] > 127; if (x && y) i++; if (x || y) u++; }
  return u ? i / u : 0;
}
// Tam çözünürlük: önizlemede bulunan konunun çevresine yakından yeniden bakılır, kenarlar daha net çıkar
export async function cutoutFull(src, subj, pm, PW, PH, feather) {
  const { alpha, img } = await subjectAlphaFull(src, subj, pm, PW, PH, feather);
  // yarı saydam kenarlardan arka planın rengini çıkar (yeşil çim, mavi gök hâlesi kalmasın)
  let data = img.data; try { data = decontaminate(img, alpha); } catch { /* temizlenemezse olduğu gibi */ }
  return alphaCanvas({ width: img.width, height: img.height, data }, alpha);
}
// Konunun tam çözünürlükte saydamlığı (önizlemedeki maskenin çevresine yakından yeniden bakılır) ve fotoğrafın pikselleri
export async function subjectAlphaFull(src, subj, pm, PW, PH, feather) {
  const W = src.width, H = src.height;
  const pa = alphaFromMask(pm, PW, PH, 0);
  let x0 = PW, y0 = PH, x1 = -1, y1 = -1;
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) if (pa[y * PW + x] > 25) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) throw new Error('Konu bulunamadı');
  const padX = (x1 - x0) * 0.08 + 4, padY = (y1 - y0) * 0.08 + 4;
  const rx0 = Math.max(0, x0 - padX) / PW, ry0 = Math.max(0, y0 - padY) / PH, rx1 = Math.min(PW, x1 + padX) / PW, ry1 = Math.min(PH, y1 + padY) / PH;
  const region = { x: rx0, y: ry0, w: rx1 - rx0, h: ry1 - ry0 };
  let m = null;
  // konu zaten karenin büyük kısmıysa önizlemedeki maske yeterince ayrıntılı: ikinci kez bakmaya gerek yok
  if (subj?.type === 'salient' && region.w * region.h > 0.55) m = pm;
  else if (segReady()) {
    try {
      const s = await saliency(src, { region });
      const t = subj?.type === 'tap' ? keepPart(s, subj.nx, subj.ny) : s;
      // motorun yakın bakışı önizlemedeki konuyla uyuşuyorsa onu kullan (başka bir şeyi seçmesin)
      if (t && salientOK(t) && (subj?.type === 'salient' || maskIoU(t, pm) > 0.55)) m = t;
    } catch { m = null; }
  }
  if (!m && aiReady()) {
    try {
      if (subj?.type === 'person') m = await personMask(src, { region });
      else if (subj?.type === 'object' || subj?.type === 'tap') m = await selectAt(src, subj.nx ?? 0.5, subj.ny ?? 0.5, { region });
    } catch { m = null; }
  }
  if (!m) m = pm; // önizlemedeki maske büyütülerek kullanılır
  const img = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H);
  const alpha = matte(img, m, feather);
  return { alpha, img };
}
// Piksellere saydamlığı uygulayıp tuval yap
export function alphaCanvas(img, alpha) {
  const W = img.width, H = img.height, id = new ImageData(new Uint8ClampedArray(img.data), W, H);
  for (let i = 0; i < alpha.length; i++) id.data[i * 4 + 3] = Math.min(id.data[i * 4 + 3], alpha[i]);
  const out = document.createElement('canvas'); out.width = W; out.height = H; out.getContext('2d').putImageData(id, 0, 0);
  return out;
}

async function eraseFull(src, mask, PW, PH) {
  const W = src.width, H = src.height, sx = W / PW, sy = H / PH;
  let x0 = PW, y0 = PH, x1 = -1, y1 = -1;
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) if (mask[y * PW + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, m = Math.max(12, Math.round(Math.max(bw, bh) * 1.2));
  const rx0 = clamp(x0 - m, 0, PW - 1), ry0 = clamp(y0 - m, 0, PH - 1), rx1 = clamp(x1 + m, 0, PW - 1), ry1 = clamp(y1 + m, 0, PH - 1);
  // tam çözünürlükteki bölge
  const FX = Math.floor(rx0 * sx), FY = Math.floor(ry0 * sy), FW = Math.min(W - FX, Math.ceil((rx1 - rx0 + 1) * sx)), FH = Math.min(H - FY, Math.ceil((ry1 - ry0 + 1) * sy));
  const k = Math.min(1, ERASE_WORK / Math.max(FW, FH));
  const ww = Math.max(8, Math.round(FW * k)), wh = Math.max(8, Math.round(FH * k));
  const work = document.createElement('canvas'); work.width = ww; work.height = wh;
  const wx = work.getContext('2d', { willReadFrequently: true }); wx.imageSmoothingQuality = 'high'; wx.drawImage(src, FX, FY, FW, FH, 0, 0, ww, wh);
  const wm = new Uint8Array(ww * wh);
  for (let y = 0; y < wh; y++) for (let x = 0; x < ww; x++) {
    const px = Math.floor(rx0 + (x + 0.5) / ww * (rx1 - rx0 + 1)), py = Math.floor(ry0 + (y + 0.5) / wh * (ry1 - ry0 + 1));
    if (mask[clamp(py, 0, PH - 1) * PW + clamp(px, 0, PW - 1)]) wm[y * ww + x] = 1;
  }
  const dm = dilate(wm, ww, wh, Math.max(1, Math.round(2 * k * sx)));
  const filled = await runAsync('erase', wx.getImageData(0, 0, ww, wh), { mask: dm });
  // büyütüp maskeyle (yumuşak kenar) aslının üstüne koy
  const fc = toCanvas(filled);
  const mc = document.createElement('canvas'); mc.width = ww; mc.height = wh;
  const mx = mc.getContext('2d'); const mid = mx.createImageData(ww, wh); for (let i = 0; i < dm.length; i++) if (dm[i]) { mid.data[i * 4 + 3] = 255; } mx.putImageData(mid, 0, 0);
  const patch = document.createElement('canvas'); patch.width = FW; patch.height = FH;
  const px = patch.getContext('2d'); px.imageSmoothingQuality = 'high';
  px.drawImage(fc, 0, 0, FW, FH);
  px.globalCompositeOperation = 'destination-in';
  px.filter = `blur(${Math.max(1, Math.round(1.5 / k))}px)`; px.drawImage(mc, 0, 0, FW, FH); px.filter = 'none';
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const ox = out.getContext('2d'); ox.drawImage(src, 0, 0); ox.drawImage(patch, FX, FY);
  return out;
}
