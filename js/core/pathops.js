// Yol işlemleri: kalem aracının noktaları → yol, şekil birleştirme (birleştir / çıkar / kesiştir / ayır),
// komut listesini katman yoluna çevirme. Tarayıcısız çalışır (birim testleri için).
import { traceLoops, loopArea, smoothLoop, loopToPath } from './vector.js';

const F = v => +(+v).toFixed(2);

// Komut listesinin sınırı (eğri kontrol noktaları dahil)
export function cmdsBounds(cmds) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const c of cmds) for (let i = 1; i + 1 < c.length; i += 2) { const x = c[i], y = c[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return isFinite(x0) ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

// Bezier eğrilerinin gerçek uç noktalarıyla sıkı sınır (kalem aracının katman kutusu için)
export function tightBounds(cmds) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, px = 0, py = 0, sx = 0, sy = 0;
  const add = (x, y) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; };
  const cub = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
  const roots = (a, b, c, d) => { // türev sıfırları
    const A = -a + 3 * b - 3 * c + d, B = 2 * (a - 2 * b + c), C = b - a, out = [];
    if (Math.abs(A) < 1e-9) { if (Math.abs(B) > 1e-9) out.push(-C / B); }
    else { const D = B * B - 4 * A * C; if (D >= 0) { const s = Math.sqrt(D); out.push((-B + s) / (2 * A), (-B - s) / (2 * A)); } }
    return out.filter(t => t > 0 && t < 1);
  };
  for (const c of cmds) {
    if (c[0] === 'M') { px = sx = c[1]; py = sy = c[2]; add(px, py); }
    else if (c[0] === 'L') { px = c[1]; py = c[2]; add(px, py); }
    else if (c[0] === 'Q') { // dereceyi yükselt
      const q = ['C', px + 2 / 3 * (c[1] - px), py + 2 / 3 * (c[2] - py), c[3] + 2 / 3 * (c[1] - c[3]), c[4] + 2 / 3 * (c[2] - c[4]), c[3], c[4]];
      for (const t of roots(px, q[1], q[3], q[5])) add(cub(px, q[1], q[3], q[5], t), cub(py, q[2], q[4], q[6], t));
      for (const t of roots(py, q[2], q[4], q[6])) add(cub(px, q[1], q[3], q[5], t), cub(py, q[2], q[4], q[6], t));
      px = c[3]; py = c[4]; add(px, py);
    } else if (c[0] === 'C') {
      for (const t of roots(px, c[1], c[3], c[5])) add(cub(px, c[1], c[3], c[5], t), cub(py, c[2], c[4], c[6], t));
      for (const t of roots(py, c[2], c[4], c[6])) add(cub(px, c[1], c[3], c[5], t), cub(py, c[2], c[4], c[6], t));
      px = c[5]; py = c[6]; add(px, py);
    } else if (c[0] === 'Z') { px = sx; py = sy; }
  }
  return isFinite(x0) ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

// Belge koordinatındaki komutları katman yoluna çevir: { d, vb, x, y, w, h } (x,y merkez)
export function cmdsToLayerPath(cmds, box = tightBounds(cmds)) {
  if (!box) return null;
  const w = Math.max(box.w, 1), h = Math.max(box.h, 1);
  const ox = box.x - (w - box.w) / 2, oy = box.y - (h - box.h) / 2;
  let d = '';
  for (const c of cmds) {
    if (c[0] === 'Z') { d += 'Z'; continue; }
    d += c[0];
    for (let i = 1; i < c.length; i += 2) d += (i > 1 ? ' ' : '') + F(c[i] - ox) + ' ' + F(c[i + 1] - oy);
  }
  return { d, vb: [F(w), F(h)], x: ox + w / 2, y: oy + h / 2, w, h };
}

// Katman yolunu (d, vb, katman kutusu ve dönüşüm) belge koordinatına geri aç
export function layerPathToCmds(cmds, L) {
  const vb = L.vb || [100, 100], sx = L.w / vb[0], sy = L.h / vb[1];
  const r = (L.rot || 0) * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r), fx = L.flipX ? -1 : 1, fy = L.flipY ? -1 : 1;
  const T = (x, y) => { const lx = (x * sx - L.w / 2) * fx, ly = (y * sy - L.h / 2) * fy; return [L.x + lx * cs - ly * sn, L.y + lx * sn + ly * cs]; };
  return cmds.map(c => { if (c[0] === 'Z') return ['Z']; const o = [c[0]]; for (let i = 1; i < c.length; i += 2) o.push(...T(c[i], c[i + 1])); return o; });
}

// ——— Kalem aracı ———
// anchor: { x, y, in: {x,y}|null, out: {x,y}|null } (belge koordinatında). Tutamağı olmayan nokta köşedir.
export function anchorsToCmds(anchors, closed = false) {
  const n = anchors.length;
  if (!n) return [];
  const out = [['M', anchors[0].x, anchors[0].y]];
  const seg = (a, b) => {
    const o = a.out || a, i = b.in || b;
    if ((o.x === a.x && o.y === a.y) && (i.x === b.x && i.y === b.y)) out.push(['L', b.x, b.y]);
    else out.push(['C', o.x, o.y, i.x, i.y, b.x, b.y]);
  };
  for (let k = 1; k < n; k++) seg(anchors[k - 1], anchors[k]);
  if (closed && n > 2) { seg(anchors[n - 1], anchors[0]); out.push(['Z']); }
  return out;
}
// Sürükleyerek eğri: çıkış tutamağı parmağın olduğu yer, giriş tutamağı onun aynası
export function dragHandles(a, px, py) {
  if (Math.hypot(px - a.x, py - a.y) < 1e-6) return { ...a, in: null, out: null };
  return { ...a, out: { x: px, y: py }, in: { x: 2 * a.x - px, y: 2 * a.y - py } };
}
// Kalem verisini katmanın kendi kutusuna göre sakla / geri aç (taşınıp büyütülse de düzenlenebilsin)
export function anchorsToLocal(anchors, L) {
  const vb = L.vb || [L.w, L.h], kx = vb[0] / L.w, ky = vb[1] / L.h, x0 = L.x - L.w / 2, y0 = L.y - L.h / 2;
  const t = p => (p ? { x: F((p.x - x0) * kx), y: F((p.y - y0) * ky) } : null);
  return anchors.map(a => ({ ...t(a), in: t(a.in), out: t(a.out) }));
}
export function anchorsFromLocal(local, L) {
  const vb = L.vb || [L.w, L.h], sx = L.w / vb[0], sy = L.h / vb[1];
  const r = (L.rot || 0) * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r), fx = L.flipX ? -1 : 1, fy = L.flipY ? -1 : 1;
  const t = p => { if (!p) return null; const lx = (p.x * sx - L.w / 2) * fx, ly = (p.y * sy - L.h / 2) * fy; return { x: L.x + lx * cs - ly * sn, y: L.y + lx * sn + ly * cs }; };
  return local.map(a => ({ ...t(a), in: t(a.in), out: t(a.out) }));
}

// ——— Şekil birleştirme (maskeler üzerinde) ———
// masks: aynı boyutta Uint8Array'ler, alt katmandan üste doğru. op: union | subtract | intersect | exclude
export const OPS = [
  { id: 'union', label: 'Birleştir', small: 'Hepsini tek şekil yap' },
  { id: 'subtract', label: 'Çıkar', small: 'Üsttekiler alttakinden oyulur' },
  { id: 'intersect', label: 'Kesiştir', small: 'Sadece ortak alan kalır' },
  { id: 'exclude', label: 'Ayır', small: 'Üst üste binen yerler boşalır' },
];
export function combineMasks(masks, op) {
  if (!masks.length) return null;
  const n = masks[0].length, out = new Uint8Array(masks[0]);
  for (let m = 1; m < masks.length; m++) {
    const b = masks[m];
    if (op === 'union') for (let i = 0; i < n; i++) out[i] = out[i] | b[i];
    else if (op === 'subtract') for (let i = 0; i < n; i++) out[i] = out[i] & (b[i] ^ 1);
    else if (op === 'intersect') for (let i = 0; i < n; i++) out[i] = out[i] & b[i];
    else if (op === 'exclude') for (let i = 0; i < n; i++) out[i] = out[i] ^ b[i];
  }
  return out;
}
// Alfa (RGBA) → ikili maske
export function alphaMask(data, thr = 128) { const n = data.length >> 2, m = new Uint8Array(n); for (let i = 0; i < n; i++) m[i] = data[i * 4 + 3] >= thr ? 1 : 0; return m; }
// Maske → yol (maske pikseli koordinatında). Küçük kırıntılar atılır, köşeler korunur.
export function maskToPath(mask, w, h, { smooth = 0.35, minArea = null } = {}) {
  let count = 0; for (let i = 0; i < mask.length; i++) count += mask[i];
  if (!count) return null;
  const minA = minArea ?? Math.max(3, w * h * 0.00002);
  const loops = traceLoops(mask, w, h).filter(l => Math.abs(loopArea(l)) >= minA);
  if (!loops.length) return null;
  return loops.map(l => loopToPath(smoothLoop(l, { smooth, eps: 0.45 }))).join(' ');
}
