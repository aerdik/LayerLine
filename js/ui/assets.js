// Fotoğraf ve logo içe alma. Orijinal dosya hiç değişmeden saklanır; editörde hızlı
// çalışmak için küçültülmüş bir önizleme kopyası kullanılır, dışa aktarmada orijinale dönülür.
import { putAsset, getAsset } from '../core/store.js';
import { uid } from '../core/util.js';
import { imageInfo, decodeTarget, halvingSteps, fitArea, SAFE_CANVAS_PX } from '../core/memsafe.js';

export const PROXY_MAX = 2048;
export const cache = new Map(); // id → { img, w, h, full:false }

// Çözme: dosya başlığından boyut okunur; gerekenden büyükse doğrudan küçük çözülür (iPhone belleği).
// natW/natH her zaman dosyanın asıl (yönü düzeltilmiş) boyutudur.
export async function decode(blob, { maxSide = Infinity, maxPx = SAFE_CANVAS_PX } = {}) {
  const isSvg = /svg/.test(blob.type);
  if (!isSvg && 'createImageBitmap' in window) {
    let info = null;
    try { info = imageInfo(new Uint8Array(await blob.slice(0, 524288).arrayBuffer())); } catch {}
    const t = decodeTarget(info, { maxSide, maxPx });
    if (t) {
      const ok = b => Math.abs(b.width / b.height - info.w / info.h) <= 0.03 * (info.w / info.h);
      try {
        let b = await createImageBitmap(blob, { ...t, resizeQuality: 'high' });
        // bazı tarayıcılar küçültmeyi döndürmeden önce uygular: o zaman ölçüler ters verilir
        if (!ok(b)) { b.close?.(); b = await createImageBitmap(blob, { resizeWidth: t.resizeHeight, resizeHeight: t.resizeWidth, resizeQuality: 'high' }); }
        if (ok(b)) return { img: b, w: b.width, h: b.height, natW: info.w, natH: info.h, reduced: true };
        b.close?.();
      } catch {}
    }
    try { const b = await createImageBitmap(blob); return { img: b, w: b.width, h: b.height, natW: b.width, natH: b.height }; } catch {}
  }
  const url = URL.createObjectURL(blob);
  try {
    const im = new Image(); im.decoding = 'async'; im.src = url;
    await im.decode();
    let w = im.naturalWidth, h = im.naturalHeight;
    if (isSvg && (!w || !h)) { w = 1000; h = 1000; }
    return { img: im, w, h, natW: w, natH: h, url };
  } catch (e) { URL.revokeObjectURL(url); throw new Error('Bu dosya açılamadı'); }
}

// Kaliteli küçültme: yarıya yarıya inerek
export function downscale(src, sw, sh, maxSide) {
  const k = Math.min(1, maxSide / Math.max(sw, sh));
  let tw = Math.max(1, Math.round(sw * k)), th = Math.max(1, Math.round(sh * k));
  if (tw * th > SAFE_CANVAS_PX) ({ w: tw, h: th } = fitArea(tw, th)); // tuval sınırı
  let cur = src;
  for (const [w, h] of halvingSteps(sw, sh, tw, th)) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, w, h);
    if (cur !== src) { cur.width = cur.height = 0; } // ara tuvalin belleği hemen bırakılır
    cur = c;
  }
  const c = document.createElement('canvas'); c.width = tw; c.height = th;
  const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, tw, th);
  if (cur !== src) { cur.width = cur.height = 0; }
  return c;
}

function hasAlpha(canvas) {
  const x = canvas.getContext('2d', { willReadFrequently: true });
  const step = Math.max(1, Math.floor(Math.sqrt((canvas.width * canvas.height) / 40000)));
  const d = x.getImageData(0, 0, canvas.width, canvas.height).data;
  for (let y = 0; y < canvas.height; y += step) for (let xx = 0; xx < canvas.width; xx += step) if (d[(y * canvas.width + xx) * 4 + 3] < 250) return true;
  return false;
}
const toBlob = (c, type, q) => new Promise(r => c.toBlob(r, type, q));

export async function importImage(file, { kind = 'photo' } = {}) {
  const d = await decode(file, { maxSide: PROXY_MAX * 2 }); // önizleme için tamamını çözmeye gerek yok
  const proxyCanvas = downscale(d.img, d.w, d.h, PROXY_MAX);
  const alpha = kind === 'logo' || /png|webp|svg|gif/.test(file.type) ? hasAlpha(proxyCanvas) : false;
  const proxy = await toBlob(proxyCanvas, alpha ? 'image/png' : 'image/jpeg', 0.9);
  const id = uid('as');
  await putAsset({ id, blob: file, proxy, type: file.type, name: file.name, w: d.natW || d.w, h: d.natH || d.h, alpha, kind, createdAt: Date.now() });
  if (d.url) URL.revokeObjectURL(d.url);
  if (d.img.close) d.img.close();
  cache.set(id, { img: proxyCanvas, w: proxyCanvas.width, h: proxyCanvas.height, full: false });
  return { id, w: d.natW || d.w, h: d.natH || d.h, alpha };
}

// Vesikalık: en uzun kenar 1800 piksele küçültülüp saklanır. Gönderide yeterince net, cihazda ve eşitlemede az yer kaplar
// (bir ofise istediğin kadar kişi eklenebilir; liste ve yedek yavaşlamaz).
export async function importPortrait(file, { maxSide = 1800 } = {}) {
  const d = await decode(file, { maxSide: maxSide * 2 });
  const c = downscale(d.img, d.w, d.h, maxSide);
  if (d.url) URL.revokeObjectURL(d.url);
  d.img.close?.();
  const alpha = /png|webp/.test(file.type) && hasAlpha(c);
  return importCanvasAsset(c, { name: file.name || 'vesikalik.jpg', kind: 'photo', type: alpha ? 'image/png' : 'image/jpeg', quality: 0.9 });
}

// Kişilerin vesikalığı şeffaf PNG mi (eski kayıtlarda bilgi yok: varlığın kaydından bakılır). Değişen olursa true döner.
export async function markPeopleAlpha(client) {
  let changed = false;
  for (const p of client?.people || []) {
    if (!p.photo?.assetId || typeof p.photo.alpha === 'boolean') continue;
    const rec = await getAsset(p.photo.assetId).catch(() => null);
    if (!rec) continue;
    p.photo.alpha = !!rec.alpha; changed = true;
  }
  return changed;
}

// Uygulamanın kendi ürettiği görseli (arka planı silinmiş logo, beyaz/siyah logo vb.) PNG varlık olarak sakla
export async function importCanvasAsset(canvas, { name = 'logo.png', kind = 'logo', type = 'image/png', quality = 0.95, meta = null } = {}) {
  const alpha = type === 'image/png';
  const blob = await toBlob(canvas, type, quality);
  const id = uid('as');
  const proxyCanvas = Math.max(canvas.width, canvas.height) > PROXY_MAX ? downscale(canvas, canvas.width, canvas.height, PROXY_MAX) : canvas;
  const proxy = proxyCanvas === canvas ? blob : await toBlob(proxyCanvas, type, 0.9);
  await putAsset({ id, blob, proxy, type, name, w: canvas.width, h: canvas.height, alpha, kind, createdAt: Date.now(), ...(meta ? { meta } : {}) });
  cache.set(id, { img: proxyCanvas, w: proxyCanvas.width, h: proxyCanvas.height, full: false });
  return { id, w: canvas.width, h: canvas.height, alpha };
}

// Bir varlığın tam boyutlu görüntüsünü tuvale çiz (logo işleme için)
export async function assetCanvas(id, maxSide = 1600) {
  const rec = await getAsset(id); if (!rec) return null;
  const d = await decode(rec.blob, { maxSide });
  const c = downscale(d.img, d.w, d.h, maxSide);
  if (d.url) URL.revokeObjectURL(d.url);
  d.img.close?.();
  return c;
}

export async function loadAssets(ids) {
  await Promise.all(ids.filter(id => !cache.has(id)).map(async id => {
    const rec = await getAsset(id);
    if (!rec) return;
    try { const d = await decode(rec.proxy || rec.blob); cache.set(id, { img: d.img, w: d.w, h: d.h, full: false }); } catch (e) { console.warn('varlık açılamadı', id, e); }
  }));
  return cache;
}

// Dışa aktarma için tam kalite: gereken piksel kadar orijinalden çöz (SVG ise vektörden çiz)
export async function fullResAssets(doc, scale) {
  const out = new Map();
  for (const L of doc.layers) {
    if (!L.assetId || out.has(L.assetId)) continue;
    const rec = await getAsset(L.assetId);
    if (!rec) continue;
    const c = L.crop || { w: 1, h: 1 };
    const needW = (Math.abs(L.w) * scale) / c.w, needH = (Math.abs(L.h) * scale) / c.h;
    const prev = out.get(L.assetId);
    const proxy = cache.get(L.assetId);
    if (proxy && proxy.w >= needW * 0.98 && proxy.h >= needH * 0.98 && !/svg/.test(rec.type)) { out.set(L.assetId, proxy); continue; }
    try {
      const isSvg = /svg/.test(rec.type);
      const maxSide = Math.min(8192, Math.max(needW, needH) * 1.05);
      const d = await decode(rec.blob, { maxSide });
      let img;
      if (isSvg) {
        const k = Math.max(needW / d.w, needH / d.h, 1), f = fitArea(d.w * k, d.h * k);
        const cv = document.createElement('canvas'); cv.width = f.w; cv.height = f.h;
        cv.getContext('2d').drawImage(d.img, 0, 0, cv.width, cv.height); img = cv;
      } else if (Math.max(d.w, d.h) > maxSide || d.w * d.h > SAFE_CANVAS_PX) { img = downscale(d.img, d.w, d.h, maxSide); d.img.close?.(); }
      else img = d.img;
      out.set(L.assetId, { img, w: img.width, h: img.height, full: true });
      if (d.url) URL.revokeObjectURL(d.url);
      void prev;
    } catch { if (proxy) out.set(L.assetId, proxy); }
  }
  for (const [k, v] of cache) if (!out.has(k)) out.set(k, v);
  return out;
}

// Fotoğraf makinesi / SD kart dosyası: RAW ise gömülü tam boy JPEG çıkarılır ve yönü düzeltilir.
// Çekim tarihi ve makine bilgisi varlıkla birlikte saklanır (gün gruplaması ve eleme için).
export async function importCameraFile(file) {
  const { isRaw, extractFromRaw, readJpegMeta } = await import('../core/raw.js');
  if (!isRaw(file.name)) {
    let meta = null;
    if (/jpe?g/i.test(file.type) || /\.jpe?g$/i.test(file.name)) { try { meta = readJpegMeta(new Uint8Array(await file.slice(0, 131072).arrayBuffer())); } catch {} }
    const r = await importImage(file);
    await tagAsset(r.id, { shotAt: (meta && meta.date) || file.lastModified || null, model: (meta && meta.model) || '', source: 'camera' });
    return { ...r, date: (meta && meta.date) || file.lastModified || null, name: file.name };
  }
  const ex = extractFromRaw(new Uint8Array(await file.arrayBuffer()));
  let blob = new Blob([ex.jpeg], { type: 'image/jpeg' });
  const o = ex.previewHasOrientation ? 1 : ex.orientation;
  if (o === 3 || o === 6 || o === 8) {
    const d = await decode(blob);
    const rot = o === 6 ? 90 : o === 8 ? -90 : 180;
    const c = document.createElement('canvas');
    c.width = rot === 180 ? d.w : d.h; c.height = rot === 180 ? d.h : d.w;
    const x = c.getContext('2d'); x.translate(c.width / 2, c.height / 2); x.rotate(rot * Math.PI / 180); x.drawImage(d.img, -d.w / 2, -d.h / 2);
    blob = await toBlob(c, 'image/jpeg', 0.95);
    if (d.url) URL.revokeObjectURL(d.url);
  }
  const jpgName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
  const r = await importImage(new File([blob], jpgName, { type: 'image/jpeg', lastModified: file.lastModified }));
  await tagAsset(r.id, { shotAt: ex.date || file.lastModified || null, model: ex.model, source: 'raw', rawName: file.name });
  return { ...r, date: ex.date || file.lastModified || null, name: file.name, raw: true };
}
async function tagAsset(id, extra) { const rec = await getAsset(id); if (rec) await putAsset({ ...rec, ...extra }); }
