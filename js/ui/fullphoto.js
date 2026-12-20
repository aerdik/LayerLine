// Kırpılmayan fotoğraf (0.45): Photoshop'a ve Illustrator'a fotoğraf kırpılmış pikseller olarak değil, tam hâliyle ve
// çerçevesi maske olarak gider. Bilgisayarda fotoğraf maskenin içinde elle kaydırılır, büyütülür.
//  - PSD: çerçeve katmanı (dolgu %0) + üstünde kırpma maskeli (clipping) tam fotoğraf katmanı
//  - SVG: clipPath içinde tam fotoğraf (Illustrator'da Clipping Mask / Kırpma Maskesi grubu)
import { renderDoc } from '../core/render.js';
import { layerMatrix } from '../core/vexport.js';

const MAX_SIDE = 8192, MAX_PX = 36e6;
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const ap = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

// Bu yolla gidebilen fotoğraf: düz fotoğraf (şekille birleştir, perspektif, efekt, gizleme yok)
export function framable(L) {
  return L && L.type === 'image' && !!L.assetId && L.visible !== false && !L.warp && !L.merge?.mode && !L.front?.on && !(L.effects && L.effects.length) && !L.hide && (!L.blend || L.blend === 'normal');
}
// Çerçeve fotoğrafın bir kısmını gizliyor mu (kırpma, yuvarlak köşe, daire, kemer, çokgen)
export function cuts(L) {
  const c = L.crop || { x: 0, y: 0, w: 1, h: 1 };
  return c.w < 0.999 || c.h < 0.999 || c.x > 0.001 || c.y > 0.001 || !!L.mask || (L.radius || 0) > 0;
}
// Tam fotoğrafın belge birimlerindeki boyu ve yerleşim matrisi: yerel (0..fw, 0..fh) → belge
export function fullGeom(L) {
  const c = L.crop || { x: 0, y: 0, w: 1, h: 1 };
  const w = Math.abs(L.w), h = Math.abs(L.h);
  const fw = w / Math.max(1e-6, c.w), fh = h / Math.max(1e-6, c.h);
  const ox = (0.5 - (c.x + c.w / 2)) * fw, oy = (0.5 - (c.y + c.h / 2)) * fh;
  const m = mul(layerMatrix(L), [1, 0, 0, 1, ox - fw / 2, oy - fh / 2]);
  return { fw, fh, m };
}
// Çerçevenin yolu (belge birimlerinde, M/L/C/Z komutları)
export function frameCmds(L) {
  const w = Math.abs(L.w), h = Math.abs(L.h), x0 = -w / 2, y0 = -h / 2, k = 0.5523;
  let cmds;
  const rrect = (r, rb = r) => {
    r = Math.min(r, w / 2, h / 2); rb = Math.min(rb, w / 2, h / 2);
    return [['M', x0 + r, y0], ['L', x0 + w - r, y0], ['C', x0 + w - r + r * k, y0, x0 + w, y0 + r - r * k, x0 + w, y0 + r],
      ['L', x0 + w, y0 + h - rb], ['C', x0 + w, y0 + h - rb + rb * k, x0 + w - rb + rb * k, y0 + h, x0 + w - rb, y0 + h],
      ['L', x0 + rb, y0 + h], ['C', x0 + rb - rb * k, y0 + h, x0, y0 + h - rb + rb * k, x0, y0 + h - rb],
      ['L', x0, y0 + r], ['C', x0, y0 + r - r * k, x0 + r - r * k, y0, x0 + r, y0], ['Z']];
  };
  if (L.mask === 'ellipse') { const rx = w / 2, ry = h / 2; cmds = [['M', rx, 0], ['C', rx, ry * k, rx * k, ry, 0, ry], ['C', -rx * k, ry, -rx, ry * k, -rx, 0], ['C', -rx, -ry * k, -rx * k, -ry, 0, -ry], ['C', rx * k, -ry, rx, -ry * k, rx, 0], ['Z']]; }
  else if (L.mask === 'arch') cmds = rrect(Math.min(w / 2, h), 0);
  else if (L.mask === 'poly' && Array.isArray(L.maskPoly) && L.maskPoly.length >= 3) cmds = [...L.maskPoly.map(([px, py], i) => [i ? 'L' : 'M', x0 + px * w, y0 + py * h]), ['Z']];
  else cmds = rrect(L.radius || 0);
  const m = layerMatrix(L);
  return cmds.map(c => {
    if (c[0] === 'Z') return c;
    const o = [c[0]];
    for (let i = 1; i < c.length; i += 2) o.push(...ap(m, c[i], c[i + 1]));
    return o;
  });
}
// Tam fotoğrafı (ayarlarıyla) döndürmeden çiz: canvas + yerleşim matrisi
export function fullPhotoCanvas(doc, L, assets, scale = 1) {
  const { fw, fh, m } = fullGeom(L);
  const a = assets?.get(L.assetId);
  // kaynağın çözünürlüğünde çiz (yüklü görüntü ne kadar büyükse); en az istenen ölçek kadar
  let s = Math.max(scale, a && a.w ? a.w / fw : scale);
  s = Math.min(s, MAX_SIDE / Math.max(fw, fh), Math.sqrt(MAX_PX / (fw * fh)));
  s = Math.max(s, 0.05);
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(fw * s)); c.height = Math.max(1, Math.round(fh * s));
  const x = c.getContext('2d');
  x.setTransform(c.width / fw, 0, 0, c.height / fh, 0, 0);
  const P = { ...L, crop: { x: 0, y: 0, w: 1, h: 1 }, x: fw / 2, y: fh / 2, w: fw, h: fh, rot: 0, flipX: false, flipY: false, mask: null, radius: 0, opacity: 1, blend: 'normal', visible: true, effects: [] };
  renderDoc(x, { ...doc, w: fw, h: fh, bg: { ...(doc.bg || {}), transparent: true }, layers: [P], allLayers: [P] }, assets);
  return { canvas: c, fw, fh, m };
}
// PSD için: tam fotoğrafın belge piksellerindeki hâli (eksenlere hizalı, belgenin dışına taşabilir)
export function fullPhotoPixels(doc, L, assets, s = 1) {
  const F = fullPhotoCanvas(doc, L, assets, s);
  const pts = [[0, 0], [F.fw, 0], [0, F.fh], [F.fw, F.fh]].map(([u, v]) => ap(F.m, u, v));
  let x0 = Math.min(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), x1 = Math.max(...pts.map(p => p[0])), y1 = Math.max(...pts.map(p => p[1]));
  // çok büyük taşmayı sınırla (belgenin üç katı)
  x0 = Math.max(x0, -doc.w); y0 = Math.max(y0, -doc.h); x1 = Math.min(x1, doc.w * 2); y1 = Math.min(y1, doc.h * 2);
  const W = Math.max(1, Math.round((x1 - x0) * s)), H = Math.max(1, Math.round((y1 - y0) * s));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
  x.transform(...F.m);
  x.drawImage(F.canvas, 0, 0, F.fw, F.fh);
  return { left: Math.round(x0 * s), top: Math.round(y0 * s), imageData: x.getImageData(0, 0, W, H), full: { w: F.canvas.width, h: F.canvas.height, fw: F.fw, fh: F.fh } };
}
// PSD için: çerçevenin şekli (opak beyaz, belge piksellerinde)
export function framePixels(doc, L, s = 1) {
  const c = document.createElement('canvas'); c.width = Math.round(doc.w * s); c.height = Math.round(doc.h * s);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.setTransform(s, 0, 0, s, 0, 0);
  const cmds = frameCmds(L);
  x.beginPath();
  for (const k of cmds) { if (k[0] === 'M') x.moveTo(k[1], k[2]); else if (k[0] === 'L') x.lineTo(k[1], k[2]); else if (k[0] === 'C') x.bezierCurveTo(k[1], k[2], k[3], k[4], k[5], k[6]); else x.closePath(); }
  x.fillStyle = '#ffffff'; x.fill();
  const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let i = 0; i < c.width; i++) if (a[(y * c.width + i) * 4 + 3]) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  return { left: x0, top: y0, imageData: x.getImageData(x0, y0, x1 - x0 + 1, y1 - y0 + 1) };
}
