// Plaka bulma ve kapatma: plakaya yakın bir yere dokunulunca açık renkli, düşük doygunluklu
// dikdörtgen alanı noktadan büyüterek bulur, döndürülmüş bir kutuya oturtur; kapatma katmanlarını üretir.
import { createShapeLayer, createImageLayer, createTextLayer } from './doc.js';
import { uid } from './util.js';

const PAD_W = 1.06, PAD_H = 1.22;

function dims(img) { return { W: img.width ?? img.w, H: img.height ?? img.h }; }

// Dokunulan yerin çevresinde plakanın beyaz zeminine ait bir tohum noktası arar
function seedNear(img, x, y, R) {
  const { W, H } = dims(img), d = img.data;
  let best = null, bs = -1e9;
  const x0 = Math.max(0, Math.round(x - R)), x1 = Math.min(W - 1, Math.round(x + R));
  const y0 = Math.max(0, Math.round(y - R)), y1 = Math.min(H - 1, Math.round(y + R));
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
    const dx = i - x, dy = j - y; if (dx * dx + dy * dy > R * R) continue;
    const o = (j * W + i) * 4, r = d[o], g = d[o + 1], b = d[o + 2];
    const Y = 0.299 * r + 0.587 * g + 0.114 * b, C = Math.max(r, g, b) - Math.min(r, g, b);
    const s = Y - 2 * C - 0.15 * Math.hypot(dx, dy);
    if (Y > 105 && s > bs) { bs = s; best = { x: i, y: j, Y }; }
  }
  return best;
}

function grow(img, seed, T, C, maxArea, maxR) {
  const { W, H } = dims(img), d = img.data;
  const seen = new Uint8Array(W * H), stack = [seed.y * W + seed.x], px = [];
  seen[stack[0]] = 1;
  while (stack.length) {
    const p = stack.pop(), x = p % W, y = (p - x) / W;
    px.push(p);
    if (px.length > maxArea) return null;
    const nb = [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1];
    for (const q of nb) {
      if (q < 0 || seen[q]) continue;
      seen[q] = 1;
      const qx = q % W, qy = (q - qx) / W;
      if (Math.abs(qx - seed.x) > maxR || Math.abs(qy - seed.y) > maxR) return null; // taştı
      const o = q * 4, r = d[o], g = d[o + 1], b = d[o + 2];
      const Y = 0.299 * r + 0.587 * g + 0.114 * b, c = Math.max(r, g, b) - Math.min(r, g, b);
      if (Y >= T && c <= C) stack.push(q);
    }
  }
  return px;
}

const pct = (a, q) => a[Math.max(0, Math.min(a.length - 1, Math.round((a.length - 1) * q)))];

// Bölgeye döndürülmüş kutu oturtur (temel eksenler)
export function fitBox(px, W) {
  const n = px.length; if (n < 8) return null;
  let mx = 0, my = 0;
  for (const p of px) { mx += p % W; my += (p - (p % W)) / W; }
  mx /= n; my /= n;
  let cxx = 0, cyy = 0, cxy = 0;
  for (const p of px) { const x = (p % W) - mx, y = (p - (p % W)) / W - my; cxx += x * x; cyy += y * y; cxy += x * y; }
  const th = 0.5 * Math.atan2(2 * cxy, cxx - cyy), ux = Math.cos(th), uy = Math.sin(th);
  const pu = new Float32Array(n), pv = new Float32Array(n);
  px.forEach((p, i) => { const x = (p % W) - mx, y = (p - (p % W)) / W - my; pu[i] = x * ux + y * uy; pv[i] = -x * uy + y * ux; });
  pu.sort(); pv.sort();
  const u0 = pct(pu, 0.01), u1 = pct(pu, 0.99), v0 = pct(pv, 0.01), v1 = pct(pv, 0.99);
  const w = Math.max(1, u1 - u0 + 1), h = Math.max(1, v1 - v0 + 1);
  const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
  let rot = th * 180 / Math.PI;
  if (rot > 90) rot -= 180; if (rot < -90) rot += 180;
  return { x: mx + cu * ux - cv * uy, y: my + cu * uy + cv * ux, w, h, rot, fill: n / (w * h), n };
}

export function plateScore(b) {
  if (!b || b.n < 30) return 0;
  const a = b.w / b.h;
  const near = (t, s) => Math.exp(-(Math.log(a / t) ** 2) / (2 * s * s));
  const as = Math.max(near(4.5, 0.42), 0.7 * near(2.0, 0.3));
  const fs = Math.max(0, Math.min(1, (b.fill - 0.33) / 0.32));
  return as * fs;
}

// img: {width,height,data} (ya da {w,h,data}); x,y: dokunulan nokta (görüntü pikseli)
export function findPlate(img, x, y, { pad = true } = {}) {
  const { W, H } = dims(img), m = Math.min(W, H), M = Math.max(W, H);
  const fallback = () => { const w = Math.round(W * 0.16); return { found: false, x, y, w, h: Math.round(w / 4.6), rot: 0, score: 0 }; };
  const seed = seedNear(img, x, y, Math.max(4, m * 0.025));
  if (!seed) return fallback();
  const maxArea = Math.round(W * H * 0.06), maxR = Math.round(M * 0.22);
  let best = null;
  for (const f of [0.92, 0.84, 0.76, 0.68, 0.6]) {
    const T = Math.max(85, seed.Y * f);
    const px = grow(img, seed, T, 70, maxArea, maxR);
    if (!px) continue;
    const b = fitBox(px, W), s = plateScore(b);
    if (b && (!best || s > best.score)) best = { ...b, score: s };
  }
  if (!best || best.score < 0.22) return fallback();
  extendBlueStrip(img, best);
  const k = pad ? [PAD_W, PAD_H] : [1, 1];
  return { found: true, x: best.x, y: best.y, w: best.w * k[0], h: best.h * k[1], rot: best.rot, score: best.score };
}

// Plakanın solundaki mavi TR şeridi beyaz bölgeye girmez: uçlardan birinde mavi varsa kutuyu o yana uzat
function extendBlueStrip(img, b) {
  const { W, H } = dims(img), d = img.data, a = b.rot * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a);
  const blueAt = side => {
    let blue = 0, n = 0;
    for (let t = 0.5; t <= 0.16 * b.w / 1; t += 1) for (let s = -0.3; s <= 0.3; s += 0.15) {
      const u = side * (b.w / 2 + t), v = s * b.h;
      const x = Math.round(b.x + u * ux - v * uy), y = Math.round(b.y + u * uy + v * ux);
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const o = (y * W + x) * 4; n++;
      if (d[o + 2] > d[o] + 40 && d[o + 2] > d[o + 1] + 15) blue++;
    }
    return n ? blue / n : 0;
  };
  for (const side of [-1, 1]) {
    if (blueAt(side) < 0.35) continue;
    const add = b.w * 0.09;
    b.w += add; b.x += side * ux * add / 2; b.y += side * uy * add / 2;
    break;
  }
}

export const PLATE_STYLES = [
  { id: 'blur', label: 'Bulanık' },
  { id: 'pixel', label: 'Pikselli' },
  { id: 'logo', label: 'Logolu' },
  { id: 'text', label: 'Yazılı' },
];

// Kapatma katmanları. box: belge koordinatında {x,y,w,h,rot}
export function buildPlateLayers(doc, box, opt = {}) {
  const st = opt.style || 'blur', m = Math.min(doc.w, doc.h);
  const base = { x: box.x, y: box.y, w: Math.max(4, Math.round(box.w)), h: Math.max(4, Math.round(box.h)), rot: Math.round((box.rot || 0) * 10) / 10 };
  const plateBox = { x: base.x, y: base.y, w: base.w, h: base.h, rot: base.rot };
  if (st === 'blur' || st === 'pixel') {
    const amount = opt.amount || Math.max(6, Math.round((st === 'pixel' ? base.h / 4 : base.h / 3)));
    const L = createShapeLayer(doc, 'rect', { ...base, radius: Math.round(base.h * 0.12), fill: { on: false, type: 'solid', color: '#000000' }, stroke: { on: false, color: '#ffffff', width: 0 }, hide: { mode: st, amount } });
    L.name = 'Plaka kapama'; L.plateBox = plateBox; L.plateOpt = { style: st };
    return [L];
  }
  const bg = opt.color || '#ffffff', fg = opt.textColor || '#111111';
  const rect = createShapeLayer(doc, 'rect', { ...base, radius: Math.round(base.h * 0.14), fill: { on: true, type: 'solid', color: bg, color2: bg, angle: 90 }, stroke: { on: !!opt.border, color: fg, width: Math.max(1, Math.round(base.h * 0.05)) } });
  rect.name = 'Plaka kapama'; rect.plateBox = plateBox; rect.plateOpt = { style: st, color: bg, textColor: fg, text: opt.text || '', border: !!opt.border };
  const out = [rect];
  if (st === 'logo' && opt.logo && opt.logo.assetId) {
    const lg = opt.logo, bw = base.w * 0.84, bh = base.h * 0.72, k = Math.min(bw / lg.w, bh / lg.h);
    const L = createImageLayer(doc, { assetId: lg.assetId, natW: lg.w, natH: lg.h, name: 'Plaka logosu', type: 'logo' });
    Object.assign(L, { x: base.x, y: base.y, w: lg.w * k, h: lg.h * k, rot: base.rot });
    out.push(L);
  } else {
    const text = (opt.text || '').trim() || 'GALERİ';
    const size = Math.max(6, Math.round(Math.min(base.h * 0.56, (base.w * 0.88) / Math.max(1, text.length * 0.66))));
    const T = createTextLayer(doc, { text, font: opt.font || 'Montserrat', weight: 800, size, x: base.x, y: base.y, w: Math.round(base.w * 0.94), upper: false, fill: { type: 'solid', color: fg, color2: fg, angle: 90 } });
    T.rot = base.rot; T.name = 'Plaka yazısı';
    out.push(T);
  }
  if (out.length > 1) { const link = uid('ln'); for (const L of out) L.link = link; }
  void m;
  return out;
}
