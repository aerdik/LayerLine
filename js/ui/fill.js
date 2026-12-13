// Doldurma motorunun ekranları: "Akıllı doldur (nesne sil)" ve "Fotoğrafı genişlet".
// Önizleme küçük kopyada, "Uygula" fotoğrafın aslında (yalnız gereken bölgede) çalışır ve yeni bir fotoğraf
// sürümü yazar; eski sürüm silinmez, geri al ve "Orijinale dön" her zaman çalışır.
// Ağır iş arka planda (fill.worker.js): arayüz donmaz, ilerleme çubuğu var, "Durdur" işi hemen keser.
import { h, btn, toast, sheet, slider, segmented, toggle } from './dom.js';
import { cache as assetCache, assetCanvas, importCanvasAsset, downscale } from './assets.js';
import { getAsset } from '../core/store.js';
import { clamp } from '../core/util.js';
import { fillImage, expandImage, expandGeometry, brushDab, lassoMask, binMask, maskBBox, FillCancelled } from '../core/fill.js';

const PREVIEW = 900, FULL_CAP = 4096, EXPAND_PREVIEW = 480, EXPAND_MAXPX = 8e6;

// ——— arka plan işi: her iş kendi işçisinde, durdurmak = işçiyi kapatmak ———
let jobN = 0;
export function runFillJob(kind, img, mask, opts = {}, onProgress = null) {
  let cancel = () => {}, done = false;
  const promise = new Promise((resolve, reject) => {
    const job = ++jobN;
    const local = () => { // işçi yoksa ana iş parçacığında (durdurma bayrakla)
      let stop = false; cancel = () => { stop = true; };
      setTimeout(() => {
        try { const o = { ...opts, onProgress, shouldCancel: () => stop }; resolve(kind === 'expand' ? expandImage(img, opts.geom, o) : fillImage(img, mask, o)); }
        catch (e) { reject(e); } finally { done = true; }
      }, 30);
    };
    let wk = null;
    try { wk = typeof Worker !== 'undefined' ? new Worker(new URL('../core/fill.worker.js', import.meta.url), { type: 'module' }) : null; } catch { wk = null; }
    if (!wk) return local();
    const end = () => { done = true; try { wk.terminate(); } catch { /* yok */ } };
    cancel = () => { if (done) return; end(); reject(new FillCancelled()); };
    wk.onmessage = e => {
      const d = e.data || {}; if (d.job !== job) return;
      if (d.progress != null) { onProgress && onProgress(d.progress); return; }
      end();
      if (d.cancelled) reject(new FillCancelled()); else if (d.error) reject(new Error(d.error)); else resolve(d.out);
    };
    wk.onerror = ev => { ev.preventDefault?.(); if (done) return; end(); done = false; local(); };
    wk.postMessage({ job, kind, img: { width: img.width, height: img.height, data: img.data }, mask, opts });
  });
  return { promise, cancel: () => cancel() };
}

const getData = c => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
function toCanvas(img) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const id = c.getContext('2d').createImageData(img.width, img.height); id.data.set(img.data); c.getContext('2d').putImageData(id, 0, 0);
  return c;
}
function pickImageLayer(ed, layerId) {
  const doc = ed.doc, sel = layerId ? doc.layers.find(l => l.id === layerId) : ed.selected?.();
  if (sel && sel.type === 'image' && sel.assetId) return sel;
  return doc.layers.slice().reverse().find(l => l.type === 'image' && l.assetId) || null;
}
// küçük kopyadaki maskeyi (0..255) tam çözünürlükteki bir bölgeye taşı (çift doğrusal, sonra eşik)
function liftMask(m, PW, PH, W, H, rx, ry, rw, rh) {
  const out = new Uint8Array(rw * rh), sx = PW / W, sy = PH / H;
  for (let y = 0; y < rh; y++) {
    const fy = clamp((y + ry + 0.5) * sy - 0.5, 0, PH - 1), y0 = fy | 0, y1 = Math.min(PH - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < rw; x++) {
      const fx = clamp((x + rx + 0.5) * sx - 0.5, 0, PW - 1), x0 = fx | 0, x1 = Math.min(PW - 1, x0 + 1), tx = fx - x0;
      const v = (m[y0 * PW + x0] * (1 - tx) + m[y0 * PW + x1] * tx) * (1 - ty) + (m[y1 * PW + x0] * (1 - tx) + m[y1 * PW + x1] * tx) * ty;
      out[y * rw + x] = v > 127 ? 1 : 0;
    }
  }
  return out;
}
// yeni fotoğraf sürümünü katmana yaz (geri alınabilir, aslı saklı)
async function commitVersion(ed, L, canvas, tool, layerPatch = {}) {
  const rec = await getAsset(L.assetId).catch(() => null);
  const png = !!rec?.alpha;
  const name = (rec?.name || 'foto').replace(/\.[^.]+$/, '') + '-' + tool + (png ? '.png' : '.jpg');
  const na = await importCanvasAsset(canvas, { name, kind: 'photo', type: png ? 'image/png' : 'image/jpeg', quality: 0.95, meta: { from: L.assetId, tool } });
  const first = !L.origAssetId;
  ed.patch(L.id, {
    assetId: na.id, natW: na.w, natH: na.h,
    origAssetId: L.origAssetId || L.assetId, origNat: L.origNat || { w: L.natW || rec?.w, h: L.natH || rec?.h },
    edits: [...(L.edits || []), { tool, at: Date.now() }],
    altered: true, ...layerPatch,
  });
  ed.commit?.();
  return first;
}

// İleri araçlardaki "Silme" için: önizleme maskesi (PW×PH, 0/1) fotoğrafın aslında, yalnız delik çevresinde doldurulur.
export async function eraseFullRes(srcC, mask, PW, PH, onProgress = null) {
  const W = srcC.width, H = srcC.height, k = W / PW, m255 = new Uint8Array(mask.length);
  for (let i = 0; i < mask.length; i++) m255[i] = mask[i] ? 255 : 0;
  const hb = maskBBox(m255, PW, PH); if (!hb) return srcC;
  const m = Math.max(hb.x1 - hb.x0 + 1, hb.y1 - hb.y0 + 1) * 1.6 + 12;
  const rx = clamp(Math.floor((hb.x0 - m) * k), 0, W - 1), ry = clamp(Math.floor((hb.y0 - m) * k), 0, H - 1);
  const rw = clamp(Math.ceil((hb.x1 + m) * k), rx + 1, W) - rx, rh = clamp(Math.ceil((hb.y1 + m) * k), ry + 1, H) - ry;
  const region = srcC.getContext('2d', { willReadFrequently: true }).getImageData(rx, ry, rw, rh);
  const res = await runFillJob('fill', region, liftMask(m255, PW, PH, W, H, rx, ry, rw, rh), { grow: Math.max(1, Math.round(1.5 * k)), feather: 1.5 * k }, onProgress).promise;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const ox = out.getContext('2d'); ox.drawImage(srcC, 0, 0); ox.putImageData(new ImageData(new Uint8ClampedArray(res.data), res.width, res.height), rx, ry);
  return out;
}

// ——————————————————— Akıllı doldur (nesne sil) ———————————————————
export async function openSmartFill(ed, layerId = null) {
  const L0 = pickImageLayer(ed, layerId);
  const a = L0 && assetCache.get(L0.assetId);
  if (!a || !a.img) { toast('Önce bir fotoğraf koy'); return; }
  const id = L0.id, Lnow = () => ed.doc.layers.find(l => l.id === id) || L0;
  const baseC = downscale(a.img, a.w, a.h, PREVIEW), base = getData(baseC), PW = base.width, PH = base.height;
  // maskeler (0..255): silinecek yer, "buradan al", "buraya dokunma"
  const M = { hole: new Uint8Array(PW * PH), source: new Uint8Array(PW * PH), exclude: new Uint8Array(PW * PH) };
  const st = { tool: 'brush', target: 'hole', size: 34, hard: 0.6, grow: 3, feather: 2, result: null, before: false, job: null, undo: [] };
  let ai = false;
  import('../core/ai.js').then(m => m.aiReady() ? true : m.checkAI().then(s => !!(s.base || s.seg))).then(v => { ai = v || ai; drawTools(); }).catch(() => {});
  import('../core/seg.js').then(m => { if (m.segReady()) { ai = true; drawTools(); } }).catch(() => {});

  const pv = h('canvas', { class: 'adv-canvas', id: 'sf-canvas', width: PW, height: PH });
  const ov = h('canvas', { class: 'adv-overlay', id: 'sf-overlay', width: PW, height: PH });
  const tag = h('span', { class: 'dv-tag hidden' }, 'Önce');
  const bar = h('i', {}), prog = h('div', { class: 'sf-prog hidden', id: 'sf-prog' }, h('div', { class: 'sf-bar' }, bar), h('span', { id: 'sf-prog-t' }, 'Dolduruluyor…'));
  const stage = h('div', { class: 'adv-stage' }, pv, ov, tag, prog);
  const tools = h('div', { class: 'sf-tools' }), controls = h('div', { class: 'adv-controls sf-controls' });
  const info = h('p', { class: 'muted sf-info', id: 'sf-info' });

  const paint = (lasso = null) => {
    const x = pv.getContext('2d'); x.clearRect(0, 0, PW, PH);
    x.drawImage(st.result && !st.before ? toCanvas(st.result) : baseC, 0, 0, PW, PH);
    tag.classList.toggle('hidden', !st.before);
    const o = ov.getContext('2d'); o.clearRect(0, 0, PW, PH);
    if (st.before || st.result) return;
    const im = o.createImageData(PW, PH), d = im.data;
    for (let i = 0; i < PW * PH; i++) {
      const hv = M.hole[i], sv = M.source[i], ev = M.exclude[i];
      if (hv) { d[i * 4] = 255; d[i * 4 + 1] = 50; d[i * 4 + 2] = 80; d[i * 4 + 3] = hv * 0.6; }
      else if (ev) { d[i * 4] = 60; d[i * 4 + 1] = 140; d[i * 4 + 2] = 255; d[i * 4 + 3] = ev * 0.45; }
      else if (sv) { d[i * 4] = 40; d[i * 4 + 1] = 220; d[i * 4 + 2] = 120; d[i * 4 + 3] = sv * 0.4; }
    }
    o.putImageData(im, 0, 0);
    if (lasso && lasso.length > 1) {
      const r = ov.getBoundingClientRect(), k = PW / (r.width || PW);
      o.save(); o.lineWidth = 2 * k; o.strokeStyle = '#fff'; o.setLineDash([6 * k, 4 * k]); o.beginPath(); lasso.forEach(([px, py], i) => i ? o.lineTo(px, py) : o.moveTo(px, py)); o.stroke(); o.restore();
    }
  };
  const hasHole = () => M.hole.some(v => v > 127);
  const changed = () => { st.result = null; updInfo(); paint(); };
  const snapshot = () => { st.undo.push({ hole: M.hole.slice(), source: M.source.slice(), exclude: M.exclude.slice() }); if (st.undo.length > 20) st.undo.shift(); };
  function updInfo() {
    const t = { hole: 'Silinecek yeri boya, çevresini çiz ya da üstüne dokun.', source: 'Doldururken örnek alınacak yeri boya (ör. çimin temiz bir kısmı). Boş bırakırsan fotoğrafın her yerinden alınır.', exclude: 'Doldurmada örnek alınmasın istediğin yeri boya (ör. başka bir eşya, yazı).' };
    info.textContent = st.result ? 'Sonuç hazır. "Önce"ye basılı tut, karşılaştır. Beğendiysen "Uygula".' : t[st.target];
  }

  // ——— işaretleme: fırça, kement, dokun-seç, silgi ———
  const posOf = e => { const r = ov.getBoundingClientRect(); return [((e.clientX ?? 0) - r.left) * PW / (r.width || PW), ((e.clientY ?? 0) - r.top) * PH / (r.height || PH)]; };
  const brushR = () => { const r = ov.getBoundingClientRect(); return Math.max(2, st.size / 2 * PW / (r.width || PW)); };
  let drawing = false, last = null, lasso = null;
  const dabAt = p => brushDab(M[st.target], PW, PH, p[0], p[1], brushR(), st.hard, st.tool === 'eraser');
  const strokeTo = p => { if (last) { const n = Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1]) / Math.max(1, brushR() / 3)); for (let i = 1; i <= n; i++) dabAt([last[0] + (p[0] - last[0]) * i / n, last[1] + (p[1] - last[1]) * i / n]); } else dabAt(p); last = p; };
  ov.addEventListener('pointerdown', e => {
    if (st.job) return;
    if (st.result) { st.result = null; }
    const p = posOf(e);
    if (st.tool === 'tap') { tapPick(p[0] / PW, p[1] / PH); return; }
    snapshot(); ov.setPointerCapture?.(e.pointerId);
    if (st.tool === 'lasso') { lasso = [p]; paint(lasso); return; }
    drawing = true; last = null; strokeTo(p); paint();
  });
  ov.addEventListener('pointermove', e => {
    if (lasso) { const p = posOf(e), q = lasso[lasso.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 2) { lasso.push(p); paint(lasso); } return; }
    if (drawing) { strokeTo(posOf(e)); paint(); }
  });
  const end = () => {
    if (lasso) { const m = lassoMask(lasso, PW, PH), t = M[st.target]; for (let i = 0; i < m.length; i++) if (m[i]) t[i] = 255; lasso = null; changed(); return; }
    if (drawing) { drawing = false; last = null; changed(); }
  };
  ov.addEventListener('pointerup', end); ov.addEventListener('pointercancel', end);

  async function tapPick(nx, ny) {
    setBusy('Seçiliyor…', null);
    try {
      const [A, S] = await Promise.all([import('../core/ai.js'), import('../core/seg.js')]);
      let bin = null;
      if (A.aiReady()) { const o = await A.objectMask(baseC, nx, ny, { W: PW, H: PH }).catch(() => null); if (o) bin = o.bin; }
      if (!bin && S.segReady()) { const m = await S.tapSelect(baseC, nx, ny); const r = A.resampleMask(m, PW, PH), b = new Uint8Array(PW * PH); let n = 0; for (let i = 0; i < r.length; i++) if (r[i] > 115) { b[i] = 1; n++; } if (n > 20 && n < PW * PH * 0.9) bin = b; }
      if (!bin) { toast('Orada bir nesne seçemedim; fırçayla boyayabilirsin', { ms: 1800 }); return; }
      snapshot(); const g = A.growMask(bin, PW, PH, Math.max(2, Math.round(Math.min(PW, PH) / 200))), t = M[st.target];
      for (let i = 0; i < g.length; i++) if (g[i]) t[i] = 255;
      changed(); toast('Seçildi. "Önizle" ya da "Uygula"ya dokun.', { ms: 1400 });
    } catch (e) { toast('Seçilemedi: ' + (e.message || e), { kind: 'bad' }); }
    finally { setBusy(null); }
  }

  // ——— çalıştırma ———
  function setBusy(label, p = null) {
    prog.classList.toggle('hidden', !label);
    if (label) { prog.querySelector('#sf-prog-t').textContent = label + (p != null ? ` %${Math.round(p * 100)}` : ''); bar.style.width = (p != null ? Math.round(p * 100) : 8) + '%'; }
    stopBtn.classList.toggle('hidden', !label || !st.job);
    for (const b of [previewBtn, applyBtn]) b.disabled = !!label;
  }
  const engineOpts = scale => ({ grow: Math.round(st.grow * scale), feather: st.feather * scale });
  async function preview() {
    if (!hasHole()) return toast('Önce silinecek yeri işaretle');
    const hole = binMask(M.hole, PW * PH), src = M.source.some(v => v > 127) ? binMask(M.source, PW * PH) : null, ex = M.exclude.some(v => v > 127) ? binMask(M.exclude, PW * PH) : null;
    const job = st.job = runFillJob('fill', { width: PW, height: PH, data: new Uint8ClampedArray(base.data) }, hole, { ...engineOpts(1), source: src, exclude: ex, workMax: 420 }, p => setBusy('Dolduruluyor…', p));
    setBusy('Dolduruluyor…', 0);
    try { st.result = await job.promise; updInfo(); paint(); }
    catch (e) { if (!(e instanceof FillCancelled || e?.cancelled)) toast('Doldurulamadı: ' + (e.message || e), { kind: 'bad' }); }
    finally { st.job = null; setBusy(null); }
  }
  async function apply() {
    if (!hasHole()) return toast('Önce silinecek yeri işaretle');
    const Lc = Lnow();
    setBusy('Fotoğrafın aslı hazırlanıyor…', 0);
    try {
      const srcC = await assetCanvas(Lc.assetId, FULL_CAP);
      if (!srcC) throw new Error('Fotoğrafın aslı bulunamadı');
      const W = srcC.width, H = srcC.height, k = W / PW;
      // yalnız gereken bölge: delik + çevresi (+ "buradan al" alanı)
      const hb = maskBBox(binMask(M.hole, PW * PH), PW, PH), sb = M.source.some(v => v > 127) ? maskBBox(binMask(M.source, PW * PH), PW, PH) : null;
      const g = st.grow + st.feather + 2, m = Math.max(hb.x1 - hb.x0 + 1, hb.y1 - hb.y0 + 1) * 1.6 + g + 8;
      let x0 = hb.x0 - m, y0 = hb.y0 - m, x1 = hb.x1 + m, y1 = hb.y1 + m;
      if (sb) { x0 = Math.min(x0, sb.x0 - 4); y0 = Math.min(y0, sb.y0 - 4); x1 = Math.max(x1, sb.x1 + 4); y1 = Math.max(y1, sb.y1 + 4); }
      const rx = clamp(Math.floor(x0 * k), 0, W - 1), ry = clamp(Math.floor(y0 * k), 0, H - 1), rw = clamp(Math.ceil(x1 * k), rx + 1, W) - rx, rh = clamp(Math.ceil(y1 * k), ry + 1, H) - ry;
      const ctx = srcC.getContext('2d', { willReadFrequently: true }), region = ctx.getImageData(rx, ry, rw, rh);
      const lift = mm => mm.some(v => v > 127) ? liftMask(mm, PW, PH, W, H, rx, ry, rw, rh) : null;
      const job = st.job = runFillJob('fill', region, lift(M.hole), { ...engineOpts(k), source: lift(M.source), exclude: lift(M.exclude) }, p => setBusy('Tam çözünürlükte dolduruluyor…', p));
      setBusy('Tam çözünürlükte dolduruluyor…', 0);
      const res = await job.promise;
      const out = document.createElement('canvas'); out.width = W; out.height = H;
      const ox = out.getContext('2d'); ox.drawImage(srcC, 0, 0); ox.putImageData(new ImageData(new Uint8ClampedArray(res.data), res.width, res.height), rx, ry);
      setBusy('Kaydediliyor…', 1);
      const first = await commitVersion(ed, Lc, out, 'smart-fill');
      toast(`Dolduruldu${first ? '. Orijinal saklı; istediğinde geri dönebilirsin.' : ''}`, { ms: 2200 });
      s.close();
    } catch (e) {
      if (!(e instanceof FillCancelled || e?.cancelled)) toast('Uygulanamadı: ' + (e.message || e), { kind: 'bad' });
    } finally { st.job = null; setBusy(null); }
  }

  // ——— denetimler ———
  function drawTools() {
    const opts = [{ value: 'brush', label: 'Fırça', icon: 'brush' }, { value: 'lasso', label: 'Çevresini çiz', icon: 'shape' }];
    if (ai) opts.push({ value: 'tap', label: 'Dokun seç', icon: 'wand' });
    opts.push({ value: 'eraser', label: 'Silgi', icon: 'x' });
    if (st.tool === 'tap' && !ai) st.tool = 'brush';
    tools.replaceChildren(
      segmented([{ value: 'hole', label: 'Silinecek yer' }, { value: 'source', label: 'Buradan al' }, { value: 'exclude', label: 'Buradan alma' }], st.target, v => { st.target = v; updInfo(); }, { cls: 'sf-target' }),
      segmented(opts, st.tool, v => { st.tool = v; drawControls(); }, { cls: 'sf-tool' }),
    );
  }
  function drawControls() {
    const kids = [];
    if (st.tool === 'brush' || st.tool === 'eraser') {
      kids.push(slider({ label: 'Fırça boyu', value: st.size, min: 6, max: 140, onInput: v => { st.size = v; } }));
      kids.push(slider({ label: 'Fırça kenarı (sertlik)', value: Math.round(st.hard * 100), min: 0, max: 100, unit: '%', onInput: v => { st.hard = v / 100; } }));
    }
    kids.push(slider({ label: 'Seçimi büyüt', value: st.grow, min: 0, max: 20, unit: 'px', onChange: v => { st.grow = v; st.result = null; paint(); } }));
    kids.push(slider({ label: 'Geçiş yumuşaklığı', value: st.feather, min: 0, max: 12, unit: 'px', onChange: v => { st.feather = v; st.result = null; paint(); } }));
    controls.replaceChildren(...kids);
  }
  const previewBtn = btn('Önizle', preview, { icon: 'eye', id: 'sf-preview' });
  const applyBtn = btn('Uygula', apply, { icon: 'check', cls: 'primary', id: 'sf-apply' });
  const stopBtn = btn('Durdur', () => st.job?.cancel(), { icon: 'x', cls: 'danger hidden', id: 'sf-stop' });
  const beforeBtn = btn('Önce', () => {}, { cls: 'sm', id: 'sf-before', title: 'Basılı tut: eski hâli' });
  const hold = v => e => { e.preventDefault?.(); st.before = v; paint(); };
  beforeBtn.addEventListener('pointerdown', hold(true)); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) beforeBtn.addEventListener(ev, hold(false));
  const undoBtn = btn('Geri', () => { const u = st.undo.pop(); if (!u) return; M.hole.set(u.hole); M.source.set(u.source); M.exclude.set(u.exclude); changed(); }, { icon: 'undo', cls: 'sm', id: 'sf-undo' });
  const clearBtn = btn('Temizle', () => { snapshot(); M[st.target].fill(0); changed(); }, { cls: 'sm', id: 'sf-clear' });
  const actions = h('div', { class: 'btnrow adv-actions' }, undoBtn, clearBtn, beforeBtn, stopBtn, previewBtn, applyBtn);

  drawTools(); drawControls(); updInfo();
  const s = sheet({ title: 'Akıllı doldur (nesne sil)', cls: 'adv-sheet sf-sheet', full: true, onClose: () => st.job?.cancel(), body: h('div', { class: 'adv' }, stage, actions, tools, info, controls) });
  paint();
  return s;
}

// ——————————————————— Fotoğrafı genişlet ———————————————————
export const EXPAND_PRESETS = [
  { value: 'doc', label: 'Tuvale göre' }, { value: '4:5', label: '4:5 dikey', ar: 4 / 5 }, { value: '9:16', label: '9:16 hikâye', ar: 9 / 16 },
  { value: '1:1', label: '1:1 kare', ar: 1 }, { value: '16:9', label: '16:9 yatay', ar: 16 / 9 }, { value: 'free', label: 'Her yandan pay' },
];
export async function openExpand(ed, layerId = null) {
  const L0 = pickImageLayer(ed, layerId);
  const a = L0 && assetCache.get(L0.assetId);
  if (!a || !a.img) { toast('Önce bir fotoğraf koy'); return; }
  const id = L0.id, Lnow = () => ed.doc.layers.find(l => l.id === id) || L0;
  const baseC = downscale(a.img, a.w, a.h, EXPAND_PREVIEW), base = getData(baseC), PW = base.width, PH = base.height;
  const docAR = ed.doc.w / ed.doc.h, imgAR = PW / PH;
  const st = { preset: Math.abs(docAR / imgAR - 1) > 0.03 ? 'doc' : '4:5', pos: 0.5, extra: 10, result: null, geom: null, job: null };
  const arOf = p => p === 'doc' ? docAR : p === 'free' ? 0 : EXPAND_PRESETS.find(x => x.value === p).ar;
  const geomFor = (w, h, maxPx = 64e6) => {
    const ar = arOf(st.preset), vert = ar && w / h > ar;
    return expandGeometry(w, h, ar, vert ? 0.5 : st.pos, vert ? st.pos : 0.5, st.preset === 'free' ? st.extra / 100 : 0, maxPx);
  };

  const pv = h('canvas', { class: 'adv-canvas', id: 'ex-canvas', width: PW, height: PH });
  const bar = h('i', {}), prog = h('div', { class: 'sf-prog hidden', id: 'ex-prog' }, h('div', { class: 'sf-bar' }, bar), h('span', { id: 'ex-prog-t' }, 'Genişletiliyor…'));
  const stage = h('div', { class: 'adv-stage' }, pv, prog);
  const controls = h('div', { class: 'adv-controls sf-controls' }), info = h('p', { class: 'muted sf-info', id: 'ex-info' });

  function paint() {
    const g = st.geom || geomFor(PW, PH);
    if (pv.width !== g.W || pv.height !== g.H) { pv.width = g.W; pv.height = g.H; }
    const x = pv.getContext('2d'); x.clearRect(0, 0, g.W, g.H);
    if (st.result) x.drawImage(toCanvas(st.result), 0, 0);
    else {
      x.fillStyle = '#2a2d33'; x.fillRect(0, 0, g.W, g.H);
      x.save(); x.strokeStyle = 'rgba(255,255,255,.25)'; x.setLineDash([6, 6]); x.strokeRect(0.5, 0.5, g.W - 1, g.H - 1); x.restore();
      x.drawImage(baseC, g.ox, g.oy, g.sw, g.sh);
    }
    x.save(); x.strokeStyle = '#4da3ff'; x.lineWidth = Math.max(1.5, g.W / 300); x.setLineDash([8, 6]); x.strokeRect(g.ox + 0.5, g.oy + 0.5, g.sw - 1, g.sh - 1); x.restore();
    const add = (g.W * g.H) / (g.sw * g.sh) - 1;
    info.textContent = add < 0.005 ? 'Fotoğraf zaten bu oranda; genişletmeye gerek yok.' : `Fotoğraf ${g.W > g.sw ? 'yanlara' : ''}${g.W > g.sw && g.H > g.sh ? ' ve ' : ''}${g.H > g.sh ? 'üste-alta' : ''} doğru %${Math.round(add * 100)} büyüyecek. Yeni kısımlar fotoğrafın kendi kenarlarından üretilir (gökyüzü, çim, duvar, zemin).`;
  }
  function setBusy(label, p = null) {
    prog.classList.toggle('hidden', !label);
    if (label) { prog.querySelector('#ex-prog-t').textContent = label + (p != null ? ` %${Math.round(p * 100)}` : ''); bar.style.width = (p != null ? Math.round(p * 100) : 8) + '%'; }
    stopBtn.classList.toggle('hidden', !label || !st.job);
    for (const b of [previewBtn, applyBtn]) b.disabled = !!label;
  }
  const reset = () => { st.result = null; st.geom = geomFor(PW, PH); paint(); };
  async function preview() {
    const g = st.geom = geomFor(PW, PH);
    if (g.W === g.sw && g.H === g.sh) return toast('Fotoğraf zaten bu oranda');
    const job = st.job = runFillJob('expand', { width: PW, height: PH, data: new Uint8ClampedArray(base.data) }, null, { geom: g, workMax: 200, emK: 0.5 }, p => setBusy('Genişletiliyor…', p));
    setBusy('Genişletiliyor…', 0);
    try { st.result = await job.promise; paint(); }
    catch (e) { if (!(e instanceof FillCancelled || e?.cancelled)) toast('Genişletilemedi: ' + (e.message || e), { kind: 'bad' }); }
    finally { st.job = null; setBusy(null); }
  }
  async function apply() {
    const Lc = Lnow();
    setBusy('Fotoğrafın aslı hazırlanıyor…', 0);
    try {
      const srcC = await assetCanvas(Lc.assetId, FULL_CAP);
      if (!srcC) throw new Error('Fotoğrafın aslı bulunamadı');
      const g = geomFor(srcC.width, srcC.height, EXPAND_MAXPX);
      if (g.W === g.sw && g.H === g.sh) { toast('Fotoğraf zaten bu oranda'); return; }
      const img = getData(srcC);
      const job = st.job = runFillJob('expand', img, null, { geom: g }, p => setBusy('Tam çözünürlükte genişletiliyor…', p));
      setBusy('Tam çözünürlükte genişletiliyor…', 0);
      const res = await job.promise;
      setBusy('Kaydediliyor…', 1);
      // katman: genişleyen fotoğraf, aynı ölçekte; tuvale göre seçildiyse tuvali kaplar, yoksa tuvale sığar
      const doc = ed.doc, cw = (Lc.crop?.w ?? 1) * (Lc.natW || srcC.width), ppu = Lc.w / Math.max(1, cw) * ((Lc.natW || srcC.width) / srcC.width) / g.scale;
      let lw = g.W * ppu, lh = g.H * ppu, lx = Lc.x, ly = Lc.y;
      // eski fotoğrafın merkezi yerinde kalsın: yeni kutunun merkezi kayar
      lx += ((g.W / 2) - (g.ox + g.sw / 2)) * ppu; ly += ((g.H / 2) - (g.oy + g.sh / 2)) * ppu;
      if (st.preset === 'doc') { lw = doc.w; lh = doc.h; lx = doc.w / 2; ly = doc.h / 2; }
      else { const f = Math.min(1, doc.w / lw, doc.h / lh); if (f < 1) { lw *= f; lh *= f; lx = doc.w / 2; ly = doc.h / 2; } }
      const lp = Lc.fit ? { fit: { ...Lc.fit } } : { x: lx, y: ly, w: lw, h: lh, crop: { x: 0, y: 0, w: 1, h: 1 } };
      const first = await commitVersion(ed, Lc, toCanvas(res), 'expand-canvas', lp);
      toast(`Fotoğraf genişletildi${first ? '. Orijinal saklı; istediğinde geri dönebilirsin.' : ''}`, { ms: 2200 });
      s.close();
    } catch (e) {
      if (!(e instanceof FillCancelled || e?.cancelled)) toast('Uygulanamadı: ' + (e.message || e), { kind: 'bad' });
    } finally { st.job = null; setBusy(null); }
  }
  function drawControls() {
    const ar = arOf(st.preset), vert = ar ? PW / PH > ar : false;
    const kids = [segmented(EXPAND_PRESETS.map(p => ({ value: p.value, label: p.label })), st.preset, v => { st.preset = v; drawControls(); reset(); }, { cls: 'ex-preset' })];
    if (st.preset === 'free') kids.push(slider({ label: 'Her yandan pay', value: st.extra, min: 2, max: 40, unit: '%', onChange: v => { st.extra = v; reset(); } }));
    else kids.push(h('div', { class: 'field' }, h('span', { class: 'lbl' }, 'Fotoğrafın yeri'),
      segmented(vert ? [{ value: 0, label: 'Üstte' }, { value: 0.5, label: 'Ortada' }, { value: 1, label: 'Altta' }] : [{ value: 0, label: 'Solda' }, { value: 0.5, label: 'Ortada' }, { value: 1, label: 'Sağda' }], st.pos, v => { st.pos = v; reset(); }, { cls: 'ex-pos' })));
    controls.replaceChildren(...kids);
  }
  const previewBtn = btn('Önizle', preview, { icon: 'eye', id: 'ex-preview' });
  const applyBtn = btn('Uygula', apply, { icon: 'check', cls: 'primary', id: 'ex-apply' });
  const stopBtn = btn('Durdur', () => st.job?.cancel(), { icon: 'x', cls: 'danger hidden', id: 'ex-stop' });
  const actions = h('div', { class: 'btnrow adv-actions' }, stopBtn, previewBtn, applyBtn);
  drawControls();
  st.geom = geomFor(PW, PH);
  const s = sheet({ title: 'Fotoğrafı genişlet', cls: 'adv-sheet sf-sheet', full: true, onClose: () => st.job?.cancel(), body: h('div', { class: 'adv' }, stage, actions, controls, info) });
  paint();
  void toggle;
  return s;
}
