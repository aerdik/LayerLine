// Yola yazı: yazıyı kalem yolu, şekil kenarı ya da elle çizilen çizgi boyunca dizer.
// Saf mantık (tarayıcısız): yol düzleştirme, yay uzunluğu tablosu, harf yerleşimi, şekil → yol.
import { parsePath } from './vector.js';

// ——— Komut listesi → kırık çizgi (her alt yol ayrı) ———
// cmds: [['M',x,y],['L',x,y],['C',x1,y1,x2,y2,x,y],['Q',x1,y1,x,y],['Z']]
export function flattenCmds(cmds, { tol = 0.5 } = {}) {
  const subs = []; let cur = null, px = 0, py = 0, sx = 0, sy = 0;
  const steps = d => Math.max(2, Math.min(64, Math.ceil(Math.sqrt(d / Math.max(0.05, tol)) * 2)));
  for (const c of cmds || []) {
    if (c[0] === 'M') { cur = { pts: [[c[1], c[2]]], closed: false }; subs.push(cur); px = sx = c[1]; py = sy = c[2]; continue; }
    if (!cur) { cur = { pts: [[px, py]], closed: false }; subs.push(cur); }
    if (c[0] === 'L') { cur.pts.push([c[1], c[2]]); px = c[1]; py = c[2]; }
    else if (c[0] === 'C') {
      const d = Math.hypot(c[1] - px, c[2] - py) + Math.hypot(c[3] - c[1], c[4] - c[2]) + Math.hypot(c[5] - c[3], c[6] - c[4]);
      const n = steps(d);
      for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; cur.pts.push([u * u * u * px + 3 * u * u * t * c[1] + 3 * u * t * t * c[3] + t * t * t * c[5], u * u * u * py + 3 * u * u * t * c[2] + 3 * u * t * t * c[4] + t * t * t * c[6]]); }
      px = c[5]; py = c[6];
    } else if (c[0] === 'Q') {
      const d = Math.hypot(c[1] - px, c[2] - py) + Math.hypot(c[3] - c[1], c[4] - c[2]);
      const n = steps(d);
      for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; cur.pts.push([u * u * px + 2 * u * t * c[1] + t * t * c[3], u * u * py + 2 * u * t * c[2] + t * t * c[4]]); }
      px = c[3]; py = c[4];
    } else if (c[0] === 'Z') { cur.closed = true; if (Math.hypot(px - sx, py - sy) > 1e-6) cur.pts.push([sx, sy]); px = sx; py = sy; }
  }
  // art arda aynı noktaları at
  for (const s of subs) s.pts = s.pts.filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-6);
  return subs.filter(s => s.pts.length >= 2);
}

// Yay uzunluğu tablosu
export function arcTable(pts, closed = false) {
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, s, len: s[s.length - 1], closed };
}
// s uzunluğundaki nokta ve teğet açısı. Açık yolda uçların dışına teğet doğrultusunda uzar.
export function pointAt(T, s) {
  const { pts, len } = T;
  if (T.closed && len > 0) s = ((s % len) + len) % len;
  const n = pts.length;
  if (s <= 0 || n < 2) { const a = Math.atan2(pts[1][1] - pts[0][1], pts[1][0] - pts[0][0]); return { x: pts[0][0] + Math.cos(a) * s, y: pts[0][1] + Math.sin(a) * s, a }; }
  if (s >= len) { const a = Math.atan2(pts[n - 1][1] - pts[n - 2][1], pts[n - 1][0] - pts[n - 2][0]); const e = s - len; return { x: pts[n - 1][0] + Math.cos(a) * e, y: pts[n - 1][1] + Math.sin(a) * e, a }; }
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T.s[m] <= s) lo = m; else hi = m; }
  const seg = T.s[hi] - T.s[lo] || 1, t = (s - T.s[lo]) / seg;
  const a = Math.atan2(pts[hi][1] - pts[lo][1], pts[hi][0] - pts[lo][0]);
  return { x: pts[lo][0] + (pts[hi][0] - pts[lo][0]) * t, y: pts[lo][1] + (pts[hi][1] - pts[lo][1]) * t, a };
}
// Harfin oturduğu yerde yumuşak teğet: harf genişliği boyunca ortalama yön (köşelerde harf zıplamasın)
export function tangentAt(T, s, span) {
  const a = pointAt(T, s - span / 2), b = pointAt(T, s + span / 2);
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  return d > 1e-6 ? Math.atan2(b.y - a.y, b.x - a.x) : pointAt(T, s).a;
}

// Harfleri yol boyunca diz.
// adv: harf genişlikleri (harf aralığı dahil). opts:
//   start: 0..1 yolun neresinden (align'a göre referans), align: 'start' | 'center' | 'end'
//   offset: yoldan dik uzaklık (+ yukarı/sol taraf), flip: yolu ters çevir (dairenin içine yazmak için)
// Döner: [{ x, y, rot, s, w }] — x,y harfin taban çizgisindeki orta noktası
export function layoutOnPath(adv, T, { start = 0, align = 'start', offset = 0, flip = false } = {}) {
  const total = adv.reduce((a, b) => a + b, 0);
  let s0 = start * T.len;
  if (align === 'center') s0 -= total / 2; else if (align === 'end') s0 -= total;
  const out = []; let acc = 0;
  for (const w of adv) {
    let s = s0 + acc + w / 2;
    if (flip) s = T.len - s;
    const p = pointAt(T, s);
    let a = tangentAt(T, s, Math.max(w * 0.8, 1));
    if (flip) { a += Math.PI; if (a > Math.PI) a -= 2 * Math.PI; }
    // dik yön: ilerleme yönünün solu (ekranda y aşağı: soldaki normal = (sin a, -cos a))
    const nx = Math.sin(a), ny = -Math.cos(a);
    out.push({ x: p.x + nx * offset, y: p.y + ny * offset, rot: a, s, w });
    acc += w;
  }
  return out;
}

// Yerleşimde çakışma ölçüsü: art arda iki harfin merkezleri arası / yarı genişlik toplamı (1 = tam bitişik)
export function spacingRatios(placed) {
  const r = [];
  for (let i = 1; i < placed.length; i++) {
    const a = placed[i - 1], b = placed[i];
    r.push(Math.hypot(b.x - a.x, b.y - a.y) / ((a.w + b.w) / 2 || 1));
  }
  return r;
}

// Kırık çizginin sınırı
export function ptsBounds(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}

// ——— Şekil katmanının kenarı → belge koordinatında yol ———
const K = 0.5522847498; // dörtte bir daireyi kübik eğriyle çizme katsayısı
function localOutline(S) {
  const w = S.w, h = S.h, x = -w / 2, y = -h / 2;
  switch (S.kind) {
    case 'ellipse': { // tepeden başlar, saat yönünde
      const rx = w / 2, ry = h / 2;
      return [['M', 0, -ry], ['C', K * rx, -ry, rx, -K * ry, rx, 0], ['C', rx, K * ry, K * rx, ry, 0, ry], ['C', -K * rx, ry, -rx, K * ry, -rx, 0], ['C', -rx, -K * ry, -K * rx, -ry, 0, -ry], ['Z']];
    }
    case 'line': return [['M', x, 0], ['L', x + w, 0]];
    case 'triangle': return [['M', x, y + h], ['L', 0, y], ['L', x + w, y + h], ['Z']];
    case 'star': {
      const n = Math.max(3, S.points || 5), ri = S.inner ?? 0.45, c = [];
      for (let i = 0; i < n * 2; i++) { const r = i % 2 ? ri : 1, a = -Math.PI / 2 + (i * Math.PI) / n; c.push([i ? 'L' : 'M', (Math.cos(a) * r * w) / 2, (Math.sin(a) * r * h) / 2]); }
      c.push(['Z']); return c;
    }
    case 'arrow': return [['M', x, 0], ['L', x + w, 0]];
    case 'path': {
      const vb = S.vb || [100, 100], sx = w / (vb[0] || 100), sy = h / (vb[1] || 100);
      return parsePath(S.d).map(c => (c[0] === 'Z' ? ['Z'] : [c[0], ...c.slice(1).map((v, i) => (i % 2 ? y + v * sy : x + v * sx))]));
    }
    default: { // dikdörtgen: sol üstten saat yönünde (yazı üst kenardan başlar)
      const r = Math.min(S.radius || 0, Math.abs(w) / 2, Math.abs(h) / 2);
      if (r <= 0) return [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
      const k = r * (1 - K);
      return [['M', x + r, y], ['L', x + w - r, y], ['C', x + w - k, y, x + w, y + k, x + w, y + r], ['L', x + w, y + h - r], ['C', x + w, y + h - k, x + w - k, y + h, x + w - r, y + h],
        ['L', x + r, y + h], ['C', x + k, y + h, x, y + h - k, x, y + h - r], ['L', x, y + r], ['C', x, y + k, x + k, y, x + r, y], ['Z']];
    }
  }
}
export function shapeOutlineCmds(S) {
  const r = (S.rot || 0) * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r), fx = S.flipX ? -1 : 1, fy = S.flipY ? -1 : 1;
  const T = (x, y) => { const lx = x * fx, ly = y * fy; return [S.x + lx * cs - ly * sn, S.y + lx * sn + ly * cs]; };
  return localOutline(S).map(c => { if (c[0] === 'Z') return ['Z']; const o = [c[0]]; for (let i = 1; i < c.length; i += 2) o.push(...T(c[i], c[i + 1])); return o; });
}

// Komutları bir merkeze göre taşı (yazı katmanının yerel koordinatına almak için)
export function shiftCmds(cmds, dx, dy, k = 1) {
  return cmds.map(c => (c[0] === 'Z' ? ['Z'] : [c[0], ...c.slice(1).map((v, i) => +((v + (i % 2 ? dy : dx)) * k).toFixed(2))]));
}
export function cmdsBox(cmds) {
  const subs = flattenCmds(cmds, { tol: 1 });
  return ptsBounds(subs.flatMap(s => s.pts));
}
// Hazır yollar (yerel, merkez 0,0): yay, dalga, daire, gülümseme
export function presetPath(kind, w = 800, h = 300) {
  const x = -w / 2, y = -h / 2;
  if (kind === 'wave') return [['M', x, 0], ['C', x + w * 0.17, -h / 2, x + w * 0.33, -h / 2, x + w / 2, 0], ['C', x + w * 0.67, h / 2, x + w * 0.83, h / 2, x + w, 0]];
  if (kind === 'circle') { const r = w / 2; return [['M', 0, -r], ['C', K * r, -r, r, -K * r, r, 0], ['C', r, K * r, K * r, r, 0, r], ['C', -K * r, r, -r, K * r, -r, 0], ['C', -r, -K * r, -K * r, -r, 0, -r], ['Z']]; }
  if (kind === 'smile') return [['M', x, y], ['C', x + w * 0.25, y + h * 1.2, x + w * 0.75, y + h * 1.2, x + w, y]];
  if (kind === 'line') return [['M', x, 0], ['L', x + w, 0]];
  return [['M', x, h / 2], ['C', x + w * 0.25, -h / 2 - h * 0.2, x + w * 0.75, -h / 2 - h * 0.2, x + w, h / 2]]; // yay
}
