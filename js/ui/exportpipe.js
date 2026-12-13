// Yüksek kaliteli dışa aktarma hattı:
// 1) Her fotoğraf/logo katmanı orijinal dosyadan çözülür, çıkışta kaplayacağı piksel ölçüsüne Lanczos-3 ile
//    (işçide) küçültülür ve piksel ızgarasına hizalanır: tarayıcı ikinci kez ölçeklemez.
// 2) Fotoğraf ayarları (geliştirme) bu çıkış ölçüsündeki kopyaya uygulanır, sonra fotoğrafa hedef boyuta
//    ayarlı, kenara duyarlı netlik verilir. Yazı ve vektörler dokunulmadan doğrudan hedef çözünürlükte çizilir.
// 3) JPEG kendi kodlayıcımızla (aşamalı, 4:4:4, sRGB profilli, isteğe bağlı boyut sınırı) yazılır;
//    PNG'ye sRGB etiketi eklenir.
import { renderToCanvas } from '../core/render.js';
import { prepareObj3D } from '../core/obj3dhook.js'; // 3D katman: motor ve yazı tipi dışa aktarmadan önce hazır olsun
import { fullResAssets, decode, cache as assetCache } from './assets.js';
import { getAsset } from '../core/store.js';
import { resample, layerJob } from '../core/resample.js';
import { outputSharpen, sharpParams } from '../core/outsharp.js';
import { prepareJPEG, encodePrepared } from '../core/jpegenc.js';
import { fitToSize } from '../core/sizetarget.js';
import { pngWithSRGB } from '../core/colortag.js';
import { developData, isNeutral } from '../core/develop.js';
import { lutFor } from '../core/luts.js';
import { unsharp } from '../core/exportcore.js';
import { makeZip } from '../core/zip.js';

// ---- işçi ----
let worker = null, workerBroken = false, jobN = 0;
const pending = new Map();
function getWorker() {
  if (worker || workerBroken) return worker;
  try {
    worker = new Worker(new URL('../core/exportq.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = e => { const p = pending.get(e.data.job); if (!p) return; if (e.data.progress != null) { p.onProgress?.(e.data.progress); return; } pending.delete(e.data.job); if (e.data.error) p.rej(new Error(e.data.error)); else p.res(e.data); };
    worker.onerror = e => { console.warn('dışa aktarma işçisi', e.message || e); workerBroken = true; worker = null; for (const p of pending.values()) p.rej(new Error('işçi durdu')); pending.clear(); };
  } catch (e) { workerBroken = true; worker = null; }
  return worker;
}
// İşçi yoksa (eski tarayıcı) aynı iş ana iş parçacığında yapılır
function local(msg) {
  if (msg.op === 'resample') {
    const out = msg.jobs.map(j => { const d = resample(new Uint8ClampedArray(msg.src), msg.sw, msg.sh, j.dw, j.dh, { rect: j.rect, linear: !!j.linear }); if (j.sharpen?.amount > 0) outputSharpen(d, j.dw, j.dh, sharpParams(j.sharpen.amount, j.sharpen.factor)); return d.buffer; });
    return { out };
  }
  if (msg.op === 'sharpen') { const d = new Uint8ClampedArray(msg.data); outputSharpen(d, msg.w, msg.h, sharpParams(msg.amount, msg.factor)); return { out: d.buffer }; }
  if (msg.op === 'jpeg') {
    const prep = prepareJPEG(new Uint8ClampedArray(msg.data), msg.w, msg.h, { subsample: msg.subsample });
    return fitToSize(q => encodePrepared(prep, { quality: q, progressive: msg.progressive }), msg.maxBytes || 0, { lo: 40, hi: msg.quality }).then(r => ({ out: r.result.buffer, q: r.q, ok: r.ok }));
  }
  throw new Error('bilinmeyen iş');
}
function call(msg, transfer = [], onProgress = null) {
  const w = getWorker();
  if (!w) return Promise.resolve().then(() => local(msg));
  const job = ++jobN;
  return new Promise((res, rej) => { pending.set(job, { res, rej, onProgress }); w.postMessage({ ...msg, job }, transfer); })
    .catch(err => { if (workerBroken) return local(msg); throw err; });
}

function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function pixelsOf(img, w, h) {
  const c = canvasOf(w, h), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h);
  c.width = c.height = 0; // iPhone tuval belleği hemen bırakılsın
  return d;
}
function toCanvas(buf, w, h) {
  const c = canvasOf(w, h);
  c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(buf), w, h), 0, 0);
  return c;
}

/**
 * Belgeyi W×H çıkışa yüksek kaliteyle çiz. Döner: canvas.
 * sharpen: { on, amount } — fotoğraf katmanlarına çıkış netliği. linear: doğrusal ışıkta küçült.
 */
export async function renderHQ(doc, W, H, { sharpen = { on: true, amount: 0.45 }, linear = false, onProgress = null } = {}) {
  const kx = W / doc.w, ky = H / doc.h;
  const handled = [], other = [];
  const recs = new Map();
  for (const L of doc.layers) {
    if (!L.assetId) continue;
    const ok = (L.type === 'image' || L.type === 'logo') && L.visible !== false && !(L.opacity <= 0);
    if (!ok) { other.push(L); continue; }
    if (!recs.has(L.assetId)) recs.set(L.assetId, await getAsset(L.assetId).catch(() => null));
    const rec = recs.get(L.assetId);
    if (!rec || /svg/.test(rec.type || '')) { other.push(L); continue; } // SVG logo: vektörden doğrudan çizilir
    handled.push(L);
  }
  const replaced = new Map(); // katman id → { key, crop, adjustDone }
  const extra = new Map();
  const byAsset = new Map();
  for (const L of handled) { if (!byAsset.has(L.assetId)) byAsset.set(L.assetId, []); byAsset.get(L.assetId).push(L); }
  let done = 0; const total = Math.max(1, handled.length);
  for (const [id, layers] of byAsset) {
    let d = null;
    try { d = await decode(recs.get(id).blob, {}); } catch (e) { console.warn('çözülemedi', id, e); }
    if (!d) { other.push(...layers); continue; }
    const sw = d.w, sh = d.h;
    let px;
    try { px = pixelsOf(d.img, sw, sh); } catch (e) { console.warn(e); other.push(...layers); continue; } finally { d.img.close?.(); if (d.url) URL.revokeObjectURL(d.url); }
    const jobs = layers.map(L => {
      const needDev = L.type === 'image' && !isNeutral(L.adjust);
      const j = layerJob(L, kx, ky, sw, sh, { fullImage: true });
      // geliştirme gerekiyorsa netlik ondan sonra ayrı yapılır
      const sh2 = L.type === 'image' && sharpen?.on && sharpen.amount > 0 ? { amount: sharpen.amount, factor: j.factor } : null;
      return { L, j, needDev, sharpen: sh2 };
    });
    const r = await call({ op: 'resample', src: px.data.buffer, sw, sh, jobs: jobs.map(o => ({ dw: o.j.dw, dh: o.j.dh, rect: o.j.rect, linear, sharpen: o.needDev ? null : o.sharpen })) }, [px.data.buffer],
      p => onProgress?.((done + p * layers.length) / total));
    for (let n = 0; n < jobs.length; n++) {
      const { L, j, needDev, sharpen: sh2 } = jobs[n];
      let buf = r.out[n];
      if (needDev) {
        const img = new ImageData(new Uint8ClampedArray(buf), j.dw, j.dh);
        developData(img, L.adjust, { lutFor });
        buf = img.data.buffer;
        if (sh2) buf = (await call({ op: 'sharpen', data: buf, w: j.dw, h: j.dh, amount: sh2.amount, factor: sh2.factor }, [buf])).out;
      }
      const key = `__hq_${L.id}`;
      const cv = toCanvas(buf, j.dw, j.dh);
      extra.set(key, { img: cv, w: j.dw, h: j.dh, full: true });
      replaced.set(L.id, { key, crop: j.crop, dev: needDev });
    }
    done += layers.length; onProgress?.(done / total);
  }
  // kalan katmanlar için eski yol (SVG, çözülemeyenler, diğer varlıklı katman türleri)
  const base = other.length ? await fullResAssets({ ...doc, layers: other }, W / doc.w) : new Map(assetCache);
  for (const [k, v] of extra) base.set(k, v);
  const doc2 = { ...doc, layers: doc.layers.map(L => { const r = replaced.get(L.id); return r ? { ...L, assetId: r.key, crop: r.crop, adjust: r.dev ? null : L.adjust } : L; }) };
  await prepareObj3D(doc2, base);
  const c = renderToCanvas(doc2, base, W, H);
  for (const v of extra.values()) { v.img.width = v.img.height = 0; }
  // fotoğraf katmanlarının ortalama küçültme oranı (bilgi için)
  c._hq = { layers: handled.length, linear };
  return c;
}

// Eski yöntem (karşılaştırma için): tarayıcı ölçeklemesi + 3×3 netlik
export async function renderLegacy(doc, W, H, { sharpen = { on: true, amount: 0.35 } } = {}) {
  const assets = await fullResAssets(doc, W / doc.w);
  await prepareObj3D(doc, assets);
  const c = renderToCanvas(doc, assets, W, H);
  if (sharpen?.on) { const x = c.getContext('2d', { willReadFrequently: true }); const id = x.getImageData(0, 0, W, H); unsharp(id.data, W, H, sharpen.amount); x.putImageData(id, 0, 0); }
  return c;
}

const toBlob = (c, type, q) => new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Görüntü oluşturulamadı'))), type, q));

/**
 * Tuvali dosyaya çevir. format: 'jpeg' | 'png'. quality: 0..1. maxBytes: 0 = sınırsız.
 * Döner: { blob, q, ok } — ok=false: boyut sınırına en düşük kalitede de inilemedi.
 */
export async function encodeCanvas(canvas, { format = 'jpeg', quality = 0.9, progressive = true, subsample = '444', maxBytes = 0 } = {}) {
  if (format === 'png') {
    const b = await toBlob(canvas, 'image/png');
    return { blob: new Blob([pngWithSRGB(new Uint8Array(await b.arrayBuffer()))], { type: 'image/png' }), q: 100, ok: !maxBytes || b.size <= maxBytes };
  }
  const w = canvas.width, h = canvas.height;
  const d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 255) { const a = d[i] / 255; d[i - 3] = d[i - 3] * a + 255 * (1 - a); d[i - 2] = d[i - 2] * a + 255 * (1 - a); d[i - 1] = d[i - 1] * a + 255 * (1 - a); d[i] = 255; }
  try {
    const r = await call({ op: 'jpeg', data: d.buffer, w, h, quality: Math.round(Math.max(0.4, Math.min(1, quality)) * 100), progressive, subsample, maxBytes }, [d.buffer]);
    return { blob: new Blob([r.out], { type: 'image/jpeg' }), q: r.q, ok: r.ok };
  } catch (e) {
    console.warn('JPEG kodlayıcı çalışmadı, tarayıcıya bırakıldı', e);
    return { blob: await toBlob(canvas, 'image/jpeg', quality), q: Math.round(quality * 100), ok: true };
  }
}

// Birden çok dosyayı tek ZIP dosyası yap (sıkıştırmasız; JPEG zaten sıkıştırılmış)
export async function zipFiles(files, name) {
  const items = [];
  for (const f of files) items.push({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) });
  return new File([makeZip(items)], name, { type: 'application/zip' });
}
