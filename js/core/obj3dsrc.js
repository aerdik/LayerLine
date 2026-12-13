// 3D nesnenin kaynağı → düz şekiller (dış çizgi + delikler). Tarayıcıda çalışır:
// yazı tipi verisi outlines/ klasöründen ilk kullanımda iner (sonra önbellekten, internetsiz),
// logo ise katmanın görselinden vektöre çevrilir. Sonuç anahtara göre saklanır; aynı yazı tekrar hesaplanmaz.
import { parseTTF, pickFace, missingChars } from './glyphs.js';
import { normalizeO3, srcKey, flattenCmds, buildShapes, normalizeShapes, shapeCmds, textCmds, logoMask, isSolidShape } from './obj3d.js';
import { maskToPath } from './pathops.js';
import { parsePath } from './vector.js';

const BASE = new URL('../../outlines/', import.meta.url);
let indexP = null;
const faces = new Map();   // dosya → ayrıştırılmış yazı tipi (ya da Promise)
const done = new Map();    // srcKey → { shapes, w, h, solid, missing }
const pending = new Map(); // srcKey → Promise

function outlineIndex() {
  if (!indexP) indexP = fetch(new URL('index.json', BASE)).then(r => { if (!r.ok) throw new Error('Yazı tipi listesi inmedi'); return r.json(); }).catch(e => { indexP = null; throw e; });
  return indexP;
}
async function face(file) {
  if (faces.has(file)) return faces.get(file);
  const p = fetch(new URL(file, BASE)).then(r => { if (!r.ok) throw new Error('Yazı tipi inmedi: ' + file); return r.arrayBuffer(); }).then(b => parseTTF(b));
  faces.set(file, p);
  try { const f = await p; faces.set(file, f); return f; } catch (e) { faces.delete(file); throw e; }
}

// Hazırsa şekil verisini hemen döndürür, değilse null
export function srcShapes(o3) {
  const o = normalizeO3(o3);
  if (o.src.kind === 'shape' && isSolidShape(o.src.shape)) return { solid: o.src.shape, shapes: [], w: o.src.shape === 'cylinder' ? 1 / 1.1 : 1, h: 1 };
  return done.get(srcKey(o)) || null;
}

// Gerekenleri yükle ve hesapla. assets: Map(assetId → { img, w, h })
export function prepareSrc(o3, assets) {
  const o = normalizeO3(o3), key = srcKey(o);
  const ready = srcShapes(o); if (ready) return Promise.resolve(ready);
  if (pending.has(key)) return pending.get(key);
  const p = build(o, assets).then(r => { done.set(key, r); if (done.size > 60) done.delete(done.keys().next().value); return r; }).finally(() => pending.delete(key));
  pending.set(key, p);
  return p;
}

async function build(o, assets) {
  const s = o.src;
  if (s.kind === 'text') {
    const index = await outlineIndex();
    const f = pickFace(index, s.font, s.weight || 400), fb = pickFace(index, 'Inter', s.weight || 400);
    if (!f) throw new Error('Yazı tipi bulunamadı');
    const F = await face(f.f), FB = fb ? await face(fb.f) : null;
    const text = String(s.text || '').trim() ? s.text : ' ';
    const cmds = textCmds(F, text, { fb: FB, tracking: s.tracking || 0, lineHeight: s.lineHeight || 1.05, size: 100 });
    const shapes = buildShapes(flattenCmds(cmds, 0.9), { minArea: 0.5 });
    const miss = missingChars(F, text).filter(ch => !FB || !FB.cmap.has(ch.codePointAt(0)));
    return { ...normalizeShapes(shapes), missing: miss };
  }
  if (s.kind === 'logo') {
    const a = assets && s.assetId ? assets.get(s.assetId) : null;
    if (!a || !a.img) throw new Error('Logo görseli bulunamadı');
    const max = 900, k = Math.min(1, max / Math.max(a.w, a.h));
    const w = Math.max(8, Math.round(a.w * k)), h = Math.max(8, Math.round(a.h * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(a.img, 0, 0, w, h);
    const img = x.getImageData(0, 0, w, h);
    const m = logoMask(img, { thr: 40 + (100 - (s.detail ?? 60)) * 0.4 });
    const d = maskToPath(m, c.width, c.height, { smooth: 0.45 });
    if (!d) throw new Error('Logoda şekil bulunamadı');
    const shapes = buildShapes(flattenCmds(parsePath(d), 1.2), { minArea: (c.width * c.height) * 0.00004 });
    if (!shapes.length) throw new Error('Logoda şekil bulunamadı');
    return { ...normalizeShapes(shapes), missing: [] };
  }
  const shapes = buildShapes(flattenCmds(shapeCmds(s.shape), 0.6));
  return { ...normalizeShapes(shapes), missing: [] };
}
