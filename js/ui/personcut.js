// Danışman fotoğrafının arka planı ayrılmış kopyası (arsa ilanı gibi şablonlarda kişi zeminin önünde durur).
// Bir kere yapılır, müşteri kartında kişinin yanında saklanır; fotoğraf değişirse kendiliğinden yeniden yapılır.
import { assetCanvas, importCanvasAsset } from './assets.js';
import { segReady, checkSeg } from '../core/seg.js';
import { aiReady } from '../core/ai.js';
import { cutoutOf } from '../core/clients.js';

const jobs = new Map();
export const cutoutEngineReady = async () => segReady() || aiReady() || (await checkSeg().catch(() => false)) || aiReady();

// Saydam kenarları kırpar (kişi kutuya sığarken boşluk kalmasın); alt kenar olduğu gibi kalır
export function alphaBounds(data, w, h, th = 12) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > th) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  const m = Math.round(Math.max(x1 - x0, y1 - y0) * 0.015);
  x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w - 1, x1 + m); y1 = Math.min(h - 1, y1 + m);
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
function trim(c) {
  const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
  const b = alphaBounds(d.data, c.width, c.height); if (!b) return null;
  // konu fotoğrafın çok küçük bir parçasıysa (yanlış seçim) kullanma
  if (b.w * b.h < c.width * c.height * 0.03) return null;
  const o = document.createElement('canvas'); o.width = b.w; o.height = b.h;
  o.getContext('2d').drawImage(c, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
  return o;
}

async function make(photo) {
  if (!(await cutoutEngineReady())) return null;
  const { findSubject, cutoutFull } = await import('./advanced.js');
  const pv = await assetCanvas(photo.assetId, 1024), src = await assetCanvas(photo.assetId, 2000);
  if (!pv || !src) return null;
  // danışman fotoğrafında konu kişidir: kişi bulunursa ayırma motoru tam onun üstüne bakar (arkadaki kaya, araba seçilmez)
  let hint = null;
  if (aiReady()) {
    const { detect } = await import('../core/ai.js');
    const ps = (await detect(pv, { min: 0.4 }).catch(() => [])).filter(o => o.name === 'person').sort((a, b) => b.w * b.h - a.w * a.h);
    if (ps[0]) hint = { type: 'tap', nx: ps[0].x + ps[0].w / 2, ny: ps[0].y + ps[0].h * 0.42 };
  }
  const { subj, m } = await findSubject(pv, hint);
  if (!hint && subj.type === 'object') return null; // ne kişi ne de belirgin bir konu bulundu: tahminle kesme
  const out = await cutoutFull(src, subj, m, pv.width, pv.height, 0.3);
  const t = trim(out); if (!t) return null;
  const a = await importCanvasAsset(t, { name: 'kisi-arkaplansiz.png', kind: 'photo', type: 'image/png' });
  return { assetId: a.id, w: a.w, h: a.h, of: photo.assetId };
}

// Kişinin kesiği yoksa yapar (aynı fotoğraf için tek iş). Sonuç kişiye yazılır; kaydetmek çağıranın işi.
export function ensureCutout(person) {
  // otomatik ayırma kapalı: vesikalık olduğu gibi kullanılır, şeffaf PNG ise arka plansız sayılır
  return Promise.resolve(cutoutOf(person));
}
// Eski otomatik ayırma (şimdilik kullanılmıyor; fotoğraf katmanlarındaki araçlar ayrı)
export function autoCutout(person) {
  if (!person?.photo?.assetId) return Promise.resolve(null);
  const have = cutoutOf(person); if (have) return Promise.resolve(have);
  const key = person.photo.assetId;
  if (!jobs.has(key)) jobs.set(key, make(person.photo).catch(e => { console.warn('kesik yapılamadı', e); return null; }).finally(() => setTimeout(() => jobs.delete(key), 0)));
  return jobs.get(key).then(r => { if (r && person.photo?.assetId === r.of) person.cutout = r; return r; });
}
