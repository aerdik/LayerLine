// Yüz rötuşu ekranı: leke, cilt yumuşatma (doku kalır), ton, kızarıklık, göz altı, göz, diş, yüze ışık, parlama,
// çene inceltme ve göz büyütme. Yüzler cihazda bulunur (yüz noktası modeli; açılamazsa klasik yöntem).
// Önizleme küçük kopyada, "Uygula" asıl çözünürlükte arka planda çalışır ve yeni bir fotoğraf sürümü yazar (geri alınabilir).
import { h, btn, toast, sheet, slider, toggle, segmented } from './dom.js';
import { FACE_TOOLS, PRESETS, retouchImage } from '../core/skin.js';
import { findFacesClassic } from '../core/face.js';
import { cache as assetCache, assetCanvas, importCanvasAsset, downscale } from './assets.js';
import { getAsset } from '../core/store.js';
import { detectFaces } from './facemodel.js';

const PREVIEW = 1100, PREVIEW_WORK = 900, FULL_CAP = 4000, FULL_WORK = 1400;

// ——— arka plan iş parçacığı (yoksa ana iş parçacığında) ———
let worker = null, jobN = 0; const waiting = new Map();
function getWorker() {
  if (worker !== null) return worker;
  try {
    worker = new Worker(new URL('../core/face.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = e => {
      const w = waiting.get(e.data.job); if (!w) return;
      if (e.data.progress != null && !e.data.out) { w.progress?.(e.data.progress); return; }
      waiting.delete(e.data.job); e.data.error ? w.reject(new Error(e.data.error)) : w.resolve(e.data.out);
    };
    worker.onerror = () => { worker = false; for (const w of waiting.values()) w.fallback(); waiting.clear(); };
  } catch { worker = false; }
  return worker;
}
export function runFace(kind, img, faces, opts, x = {}, progress) {
  const wk = typeof Worker !== 'undefined' ? getWorker() : false;
  const local = () => new Promise((res, rej) => setTimeout(() => {
    try { res(kind === 'find' ? findFacesClassic(img) : retouchImage(img, faces, opts, { ...x, onProgress: progress })); } catch (e) { rej(e); }
  }, 0));
  if (!wk) return local();
  return new Promise((resolve, reject) => {
    const job = ++jobN;
    waiting.set(job, { resolve, reject, progress, fallback: () => local().then(resolve, reject) });
    // görüntü kopyalanır (önizleme tabanı korunur)
    wk.postMessage({ job, kind, img: { width: img.width, height: img.height, data: img.data }, faces, opts, x });
  });
}

const getData = c => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
function toCanvas(img) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); const id = x.createImageData(img.width, img.height); id.data.set(img.data); x.putImageData(id, 0, 0);
  return c;
}
// son açılan ekran (deneme ve hata ayıklama için durum okunur)
export let lastFace = null;
const LM_ONLY = new Set(FACE_TOOLS.filter(t => t.lm).map(t => t.id));

export async function openFace(ed, layerId) {
  const L0 = ed.doc.layers.find(l => l.id === layerId);
  const a = L0 && assetCache.get(L0.assetId);
  if (!a || !a.img) { toast('Önce bir fotoğraf koy'); return; }
  const baseC = downscale(a.img, a.w, a.h, PREVIEW);
  const base = getData(baseC);
  const PW = base.width, PH = base.height;
  // güçler (0..100) ve araç açık/kapalı (önce-sonra karşılaştırması için)
  const vals = { ...PRESETS.natural }, on = Object.fromEntries(FACE_TOOLS.map(t => [t.id, true]));
  let faces = [], source = '', result = null, maskImg = null, info = null, before = false, busy = false, timer = 0, gen = 0;
  let showMask = false, brushMode = 'off', brushSize = 34, preset = 'natural';
  const brush = { w: PW, h: PH, data: new Int8Array(PW * PH) };
  const hasLM = () => faces.some(f => f.on !== false && !f.approx);
  const optsNow = () => { const o = {}; for (const t of FACE_TOOLS) o[t.id] = on[t.id] && (!LM_ONLY.has(t.id) || hasLM()) ? vals[t.id] : 0; return o; };
  const brushUsed = () => brush.data.some(v => v);

  // ——— sahne ———
  const pv = h('canvas', { class: 'adv-canvas', id: 'face-canvas', width: PW, height: PH });
  const ov = h('canvas', { class: 'adv-overlay', id: 'face-overlay', width: PW, height: PH });
  const tag = h('span', { class: 'dv-tag hidden' }, 'Önce');
  const busyTag = h('span', { class: 'adv-busy hidden', id: 'face-busy' }, 'Hesaplanıyor…');
  const stage = h('div', { class: 'adv-stage' }, pv, ov, tag, busyTag);
  const status = h('div', { class: 'tiny face-status', id: 'face-status' }, 'Yüzler aranıyor…');
  // görünüm: bütün fotoğraf ya da yüzlere yakın bölge (önizleme pikseli)
  let view = { x: 0, y: 0, w: PW, h: PH }, zoom = false;
  function zoomRect() {
    let v = { x: 0, y: 0, w: PW, h: PH };
    const fs = faces.filter(f => f.on !== false);
    if (fs.length) {
      let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
      for (const f of fs) { x0 = Math.min(x0, f.box.x); y0 = Math.min(y0, f.box.y); x1 = Math.max(x1, f.box.x + f.box.w); y1 = Math.max(y1, f.box.y + f.box.h); }
      const cx = (x0 + x1) / 2 * PW, cy = (y0 + y1) / 2 * PH, ar = PW / PH;
      let w = (x1 - x0) * PW * 1.7, hh = (y1 - y0) * PH * 1.45;
      if (w / hh > ar) hh = w / ar; else w = hh * ar;
      w = Math.min(PW, Math.max(w, 120)); hh = Math.min(PH, Math.max(hh, 120 / ar));
      v = { x: Math.round(Math.min(PW - w, Math.max(0, cx - w / 2))), y: Math.round(Math.min(PH - hh, Math.max(0, cy - hh / 2))), w: Math.round(w), h: Math.round(hh) };
    }
    return v;
  }
  const zoomUseful = () => zoomRect().w < PW * 0.8;
  function setView() {
    const v = zoom && zoomUseful() ? zoomRect() : { x: 0, y: 0, w: PW, h: PH };
    view = v;
    // tuval görünümün kendi piksel boyunda (yakında fotoğrafın asıl ayrıntısı görünür)
    for (const c of [pv, ov]) if (c.width !== v.w || c.height !== v.h) { c.width = v.w; c.height = v.h; }
  }
  function paint() {
    const { x: vx, y: vy, w: vw, h: vh } = view;
    const x = pv.getContext('2d'); x.clearRect(0, 0, vw, vh);
    x.drawImage(before || !result ? baseC : toCanvas(result), vx, vy, vw, vh, 0, 0, vw, vh);
    tag.classList.toggle('hidden', !before);
    const o = ov.getContext('2d'); o.clearRect(0, 0, vw, vh);
    if (before) return;
    if (showMask || brushMode !== 'off') {
      // cilt maskesi pembe; fırçayla çıkarılan yer mavi
      const id = o.createImageData(vw, vh), m = maskImg;
      for (let yy = 0; yy < vh; yy++) for (let xx = 0; xx < vw; xx++) {
        const i = (vy + yy) * PW + vx + xx, q = (yy * vw + xx) * 4, b = brush.data[i];
        if (b < 0) { id.data[q] = 40; id.data[q + 1] = 120; id.data[q + 2] = 255; id.data[q + 3] = 110; continue; }
        const v = Math.max(m ? m[i] : 0, b > 0 ? 200 : 0);
        if (v > 8) { id.data[q] = 255; id.data[q + 1] = 50; id.data[q + 2] = 120; id.data[q + 3] = Math.round(v * 0.55); }
      }
      o.putImageData(id, 0, 0);
    }
    // bulunan yüzler: ince çerçeve ve numara (birden çok yüz varsa)
    if (faces.length > 1 || showMask) {
      o.lineWidth = Math.max(1.5, vw / 500); o.font = `${Math.round(Math.max(12, vw / 45))}px system-ui, sans-serif`;
      faces.forEach((f, i) => {
        const b = f.box; o.strokeStyle = f.on === false ? 'rgba(255,255,255,.45)' : 'rgba(255,214,0,.95)';
        o.setLineDash(f.on === false ? [6, 5] : []); o.strokeRect(b.x * PW - vx, b.y * PH - vy, b.w * PW, b.h * PH);
        o.fillStyle = o.strokeStyle; o.fillText(String(i + 1), b.x * PW - vx + 4, b.y * PH - vy + Math.max(14, vw / 40));
      });
      o.setLineDash([]);
    }
  }
  const soon = (ms = 200) => { clearTimeout(timer); timer = setTimeout(preview, ms); };
  async function preview() {
    const my = ++gen;
    const o = optsNow();
    if (!faces.some(f => f.on !== false) && !brushUsed()) { result = null; maskImg = null; info = null; paint(); drawInfo(); return; }
    busyTag.textContent = 'Hesaplanıyor…'; busyTag.classList.remove('hidden');
    try {
      const out = await runFace('retouch', base, faces, o, { brush: brushUsed() ? brush : null, workCap: PREVIEW_WORK, wantMask: true },
        p => { if (my === gen) busyTag.textContent = `Hesaplanıyor… %${Math.round(p * 100)}`; });
      if (my !== gen) return;
      result = out; maskImg = out.mask || null; info = out.info;
    } catch (e) { if (my === gen) toast('Önizleme yapılamadı: ' + (e.message || e), { kind: 'bad' }); }
    finally { if (my === gen) busyTag.classList.add('hidden'); }
    paint(); drawInfo();
  }

  // ——— fırça: cilt maskesine ekle / çıkar (önizleme ızgarasında, oransal saklanır) ———
  const posOf = e => { const r = ov.getBoundingClientRect(); return [view.x + ((e.clientX ?? 0) - r.left) * view.w / (r.width || view.w), view.y + ((e.clientY ?? 0) - r.top) * view.h / (r.height || view.h)]; };
  let drawing = false, last = null;
  const dab = (x, y) => {
    const v = brushMode === 'add' ? 1 : -1, rr = Math.max(2, brushSize * view.w / 900 / 2);
    for (let yy = Math.max(0, Math.floor(y - rr)); yy <= Math.min(PH - 1, Math.ceil(y + rr)); yy++) for (let xx = Math.max(0, Math.floor(x - rr)); xx <= Math.min(PW - 1, Math.ceil(x + rr)); xx++)
      if ((xx - x) ** 2 + (yy - y) ** 2 <= rr * rr) brush.data[yy * PW + xx] = v;
  };
  const stroke = p => { if (last) { const n = Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1]) / 3); for (let i = 1; i <= n; i++) dab(last[0] + (p[0] - last[0]) * i / n, last[1] + (p[1] - last[1]) * i / n); } else dab(p[0], p[1]); last = p; };
  ov.addEventListener('pointerdown', e => {
    if (brushMode === 'off') { faceTap(e); return; }
    drawing = true; last = null; ov.setPointerCapture?.(e.pointerId); stroke(posOf(e)); paint();
  });
  ov.addEventListener('pointermove', e => { if (!drawing) return; stroke(posOf(e)); paint(); });
  const endStroke = () => { if (!drawing) return; drawing = false; last = null; paint(); soon(0); drawControls(); };
  ov.addEventListener('pointerup', endStroke); ov.addEventListener('pointercancel', endStroke);
  // fırça kapalıyken bir yüze dokunmak o yüzü açar/kapatır (grup fotoğrafı)
  function faceTap(e) {
    if (faces.length < 2) return;
    const [x, y] = posOf(e), k = faces.findIndex(f => x / PW >= f.box.x && x / PW <= f.box.x + f.box.w && y / PH >= f.box.y && y / PH <= f.box.y + f.box.h);
    if (k < 0) return;
    faces[k].on = faces[k].on === false; drawControls(); paint(); soon(0);
  }

  // ——— denetimler ———
  const controls = h('div', { class: 'col adv-controls face-controls', id: 'face-controls' });
  const infoLine = h('div', { class: 'tiny', id: 'face-info' });
  function drawInfo() {
    if (!info) { infoLine.textContent = ''; return; }
    const parts = [];
    if (info.spots) parts.push(`${info.spots} leke düzeltildi`);
    if (on.teeth && vals.teeth > 0 && info.faces) parts.push(info.teeth ? 'dişler bulundu' : 'diş görünmüyor');
    if (info.brushOnly) parts.push('fırçayla boyanan cilt de işlendi');
    infoLine.textContent = parts.join(' · ');
  }
  function setPreset(p) {
    preset = p; Object.assign(vals, PRESETS[p]); for (const t of FACE_TOOLS) on[t.id] = true;
    drawControls(); soon(0);
  }
  function drawControls() {
    const lmOK = hasLM();
    const rows = FACE_TOOLS.map(t => {
      const dis = t.lm && !lmOK;
      const sw = toggle('', on[t.id] && !dis, v => { on[t.id] = v; preset = ''; drawControls(); soon(0); }, { id: 'face-on-' + t.id });
      sw.title = on[t.id] ? 'Bu düzeltmeyi kapatıp önceki hâli gör' : 'Bu düzeltmeyi aç';
      const sl = slider({ label: t.label, value: vals[t.id], min: 0, max: 100, onInput: v => { vals[t.id] = v; preset = ''; markPreset(); soon(); }, onChange: v => { vals[t.id] = v; soon(0); } });
      const row = h('div', { class: 'face-row' + (dis || !on[t.id] ? ' off' : ''), id: 'face-row-' + t.id, title: t.hint }, sw, sl);
      if (dis) { row.querySelectorAll('input').forEach(i => { i.disabled = true; }); row.append(h('div', { class: 'tiny' }, 'Yalnızca yüz noktaları bulununca çalışır.')); }
      return row;
    });
    const presets = h('div', { class: 'chips', id: 'face-presets' },
      [['natural', 'Doğal rötuş'], ['strong', 'Güçlü'], ['none', 'Sıfırla']].map(([p, lbl]) =>
        h('button', { type: 'button', class: 'chip' + (preset === p ? ' on' : ''), id: 'face-p-' + p, 'data-p': p, onclick: () => setPreset(p) }, lbl)));
    const faceChips = faces.length > 1 ? h('div', { class: 'chips', id: 'face-faces' },
      faces.map((f, i) => h('button', { type: 'button', class: 'chip' + (f.on !== false ? ' on' : ''), id: 'face-f-' + i,
        onclick: () => { f.on = f.on === false; drawControls(); paint(); soon(0); } }, `Yüz ${i + 1}`))) : null;
    const brushRow = h('div', { class: 'col face-brush' },
      h('div', { class: 'tiny' }, 'Cilt fırçası: maskeye ekle (boyun, kol, kaçan yer) ya da çıkar (saç, sakal, takı)'),
      segmented([{ value: 'off', label: 'Kapalı' }, { value: 'add', label: 'Ekle' }, { value: 'remove', label: 'Çıkar' }], brushMode,
        v => { brushMode = v; if (v !== 'off') showMask = true; drawControls(); paint(); }, { cls: 'face-brush-mode' }),
      brushMode !== 'off' ? slider({ label: 'Fırça boyu', value: brushSize, min: 8, max: 120, onInput: v => { brushSize = v; } }) : null,
      brushUsed() ? btn('Fırçayı temizle', () => { brush.data.fill(0); drawControls(); paint(); soon(0); }, { icon: 'restore', cls: 'sm ghost', id: 'face-brush-clear' }) : null);
    controls.replaceChildren(
      status, faceChips, faces.length > 1 ? h('div', { class: 'tiny' }, 'Rötuşlanacak yüzleri seç (fotoğrafta yüze dokunarak da açıp kapatabilirsin).') : null,
      faces.length && (zoom || zoomUseful()) ? h('div', { class: 'chips' }, h('button', { type: 'button', class: 'chip' + (zoom ? ' on' : ''), id: 'face-zoom',
        onclick: () => { zoom = !zoom; setView(); drawControls(); paint(); } }, zoom ? 'Bütün fotoğrafı göster' : 'Yüze yakınlaş')) : null,
      presets, infoLine, ...rows,
      toggle('Cilt maskesini göster', showMask, v => { showMask = v; paint(); }, { id: 'face-mask' }),
      brushRow);
    // brush modu düğmelerine sabit kimlik (deneme ve erişim için)
    controls.querySelectorAll('.face-brush-mode button').forEach((b, i) => { b.id = 'face-brush-' + ['off', 'add', 'remove'][i]; });
    drawInfo();
  }
  const markPreset = () => controls.querySelectorAll('#face-presets .chip').forEach(c => c.classList.toggle('on', c.dataset.p === preset));

  // ——— yüz bulma ———
  async function findFaces() {
    const st = t => { status.textContent = t; };
    try {
      faces = await detectFaces(baseC, { onStatus: st });
      source = 'model';
    } catch (e) {
      // model açılamadı: klasik yöntem (cilt bölgesi + göz/ağız koyu lekeleri). Çene inceltme ve göz büyütme kapalı kalır.
      st('Yüz modeli açılamadı, basit yöntemle arıyorum…');
      try { faces = await runFace('find', base); } catch { faces = []; }
      source = 'classic';
    }
    const n = faces.length;
    if (!n) st('Yüz bulunamadı. Cilt fırçasıyla "Ekle"yi seçip rötuşlanacak cildi boyayabilirsin.');
    else if (source === 'model') st(n === 1 ? 'Yüz ve yüz noktaları bulundu.' : `${n} yüz bulundu.`);
    else st(`${n === 1 ? 'Bir yüz' : n + ' yüz'} bulundu (basit yöntemle; yüz noktaları tahmini olduğu için çene inceltme ve göz büyütme kapalı).`);
    // yüz küçükse (boy fotoğrafı) yakın görünümle başla; telefonda ayrıntı görünsün
    zoom = faces.length > 0 && zoomUseful() && Math.max(...faces.map(f => Math.max(f.box.w, f.box.h * PH / PW))) < 0.35;
    setView(); drawControls(); paint(); soon(0);
  }

  // ——— önce/sonra, uygula, orijinale dön ———
  const L = () => ed.doc.layers.find(l => l.id === layerId);
  const holdBtn = btn('Önce', () => {}, { icon: 'eye', cls: 'sm', id: 'face-before' });
  holdBtn.addEventListener('pointerdown', () => { before = true; paint(); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => holdBtn.addEventListener(ev, () => { if (before) { before = false; paint(); } }));
  const applyBtn = btn('Uygula', () => apply(), { icon: 'check', cls: 'primary', id: 'face-apply' });
  const revertBtn = btn('Orijinale dön', () => revert(), { icon: 'restore', cls: 'sm ghost', id: 'face-revert' });
  const actions = h('div', { class: 'btnrow adv-actions' }, holdBtn, L0.origAssetId ? revertBtn : null, applyBtn);

  async function apply() {
    if (busy) return;
    const o = optsNow();
    if (!faces.some(f => f.on !== false) && !brushUsed()) return toast('Yüz yok: önce cilt fırçasıyla rötuşlanacak yeri boya');
    if (!Object.values(o).some(v => v > 0)) return toast('Bütün düzeltmeler kapalı');
    busy = true; applyBtn.disabled = true; busyTag.textContent = 'Asıl boyutta uygulanıyor…'; busyTag.classList.remove('hidden');
    try {
      const Lc = L(); const rec = await getAsset(Lc.assetId);
      const src = await assetCanvas(Lc.assetId, FULL_CAP);
      if (!src) throw new Error('Fotoğrafın aslı bulunamadı');
      const full = getData(src);
      const res = await runFace('retouch', full, faces, o, { brush: brushUsed() ? brush : null, workCap: FULL_WORK },
        p => { busyTag.textContent = `Asıl boyutta uygulanıyor… %${Math.round(p * 100)}`; });
      const out = toCanvas(res);
      const png = !!rec?.alpha;
      const name = (rec?.name || 'foto').replace(/\.[^.]+$/, '') + '-yuz' + (png ? '.png' : '.jpg');
      const na = await importCanvasAsset(out, { name, kind: 'photo', type: png ? 'image/png' : 'image/jpeg', quality: 0.95, meta: { from: Lc.assetId, tool: 'face-retouch' } });
      const first = !Lc.origAssetId, shape = o.slim > 0 || o.eyesize > 0;
      ed.patch(layerId, {
        assetId: na.id, natW: na.w, natH: na.h,
        origAssetId: Lc.origAssetId || Lc.assetId, origNat: Lc.origNat || { w: Lc.natW || rec?.w, h: Lc.natH || rec?.h },
        edits: [...(Lc.edits || []), { tool: 'face-retouch', at: Date.now(), opts: o }],
        altered: !!(Lc.altered || shape),
      });
      ed.commit?.();
      toast(`Yüz rötuşu uygulandı${first ? '. Orijinal saklı; istediğinde geri dönebilirsin.' : ''}`, { ms: 2200 });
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

  drawControls();
  const s = sheet({ title: 'Yüz rötuşu', cls: 'adv-sheet face-sheet', full: true, body: h('div', { class: 'adv' }, stage, actions, controls) });
  paint();
  findFaces();
  return lastFace = { close: () => s.close(), get state() { return { faces, vals: { ...vals }, on: { ...on }, info, preset, source, brushMode, busy, zoom, view: { ...view }, PW, PH } } };
}
