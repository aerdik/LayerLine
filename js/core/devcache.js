// Geliştirilmiş (düzenlenmiş) fotoğraf önbelleği. Orijinal piksel değişmez; katmanın "adjust" ayarları
// bir kopya üzerinde uygulanır ve sonuç anahtar (görüntü + ayar) ile saklanır.
// Kaydırıcı sürüklenirken "taslak" kalitede (küçük) çalışılır, bırakınca tam kalite hesaplanır.
import { developData, adjustKey, isNeutral } from './develop.js';
import { lutFor } from './luts.js';

const store = new WeakMap(); // kaynak görüntü → Map(anahtar → { canvas, draft })
let draft = false;
export const DRAFT_MAX = 900;
export function setDraft(v) { draft = !!v; }
export function isDraft() { return draft; }

function mkCanvas(w, h) {
  if (typeof document !== 'undefined' && document.createElement) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  return new OffscreenCanvas(w, h);
}

function bucketFor(img) {
  let m = store.get(img);
  if (!m) { m = new Map(); store.set(img, m); }
  return m;
}

// Kaynak görüntüyü (gerekirse küçülterek) bir canvas'a çizip piksellerini geliştirir.
export function developImage(img, w, h, adjust, maxSide = 0) {
  const k = maxSide ? Math.min(1, maxSide / Math.max(w, h)) : 1;
  const tw = Math.max(1, Math.round(w * k)), th = Math.max(1, Math.round(h * k));
  const c = mkCanvas(tw, th);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(img, 0, 0, tw, th);
  const data = x.getImageData(0, 0, tw, th);
  developData(data, adjust, { lutFor });
  x.putImageData(data, 0, 0);
  return c;
}

// Çizimde kullanılacak kaynak: ayar yoksa orijinal görüntü, varsa geliştirilmiş kopya.
export function developedSource(a, adjust) {
  if (!a || !a.img || isNeutral(adjust)) return a ? a.img : null;
  const key = adjustKey(adjust);
  const m = bucketFor(a.img);
  const hit = m.get(key);
  if (hit && (!hit.draft || draft)) return hit.canvas;
  const canvas = developImage(a.img, a.w, a.h, adjust, draft ? DRAFT_MAX : 0);
  // aynı görüntü için en fazla birkaç sürüm tut (geri al / ileri al hızlı kalsın)
  if (m.size > 6) m.delete(m.keys().next().value);
  m.set(key, { canvas, draft });
  return canvas;
}

export function clearDeveloped(img) { if (img) store.delete(img); }
