// Katman efektleri: zemin gölgesi, temas gölgesi, atılan gölge, klasik gölge, yansıma,
// dış/iç parlama, kontur (çift), uzun gölge, kenar ışığı. Hepsi bozmadan çalışır:
// katman önce kendi tuvaline çizilir, efektler onun saydamlığından (alfa) üretilir.
// Bulanıklık için tarayıcının kendi gölge bulanıklığı kullanılır (iPhone Safari dahil her yerde var).
import { uid, clamp } from './util.js';
import { isDraft } from './devcache.js';
import { GLASS_FX, isGlassType, needsBackdrop, glassPad, composeGlass, drawGlassStage, backdropEnv, backdropCacheKey, clearGlassCache } from './glassfx.js';

// p: [anahtar, etiket, min, max, birim, adım]
export const FX = {
  ground: { label: 'Zemin gölgesi (elips)', short: 'Zemin', def: { width: 90, height: 12, soft: 40, opacity: 55, y: 0, color: '#000000' },
    params: [['width', 'Genişlik', 20, 220, '%'], ['height', 'Yükseklik', 2, 60, '%'], ['soft', 'Yumuşaklık', 0, 150, 'px'], ['opacity', 'Koyuluk', 0, 100, '%'], ['y', 'Dikey kaydır', -40, 40, '%']], colors: ['color'] },
  contact: { label: 'Temas gölgesi', short: 'Temas', def: { width: 70, soft: 10, opacity: 80, color: '#000000' },
    params: [['width', 'Genişlik', 10, 150, '%'], ['soft', 'Yumuşaklık', 0, 60, 'px'], ['opacity', 'Koyuluk', 0, 100, '%']], colors: ['color'] },
  cast: { label: 'Atılan gölge (ışık yönü)', short: 'Atılan', def: { angle: -40, length: 55, soft: 30, opacity: 45, color: '#000000' },
    params: [['angle', 'Işık açısı', -80, 80, '°'], ['length', 'Uzunluk', 5, 160, '%'], ['soft', 'Yumuşaklık', 0, 120, 'px'], ['opacity', 'Koyuluk', 0, 100, '%']], colors: ['color'] },
  drop: { label: 'Klasik gölge', short: 'Gölge', def: { dx: 0, dy: 12, blur: 24, opacity: 50, color: '#000000' },
    params: [['dx', 'Yatay kaydır', -150, 150, 'px'], ['dy', 'Dikey kaydır', -150, 150, 'px'], ['blur', 'Bulanıklık', 0, 150, 'px'], ['opacity', 'Saydamlık', 0, 100, '%']], colors: ['color'] },
  reflect: { label: 'Yansıma (parlak zemin)', short: 'Yansıma', def: { height: 45, gap: 0, opacity: 35 },
    params: [['height', 'Yükseklik', 5, 100, '%'], ['gap', 'Boşluk', 0, 120, 'px'], ['opacity', 'Görünürlük', 0, 100, '%']], colors: [] },
  glow: { label: 'Dış parlama', short: 'Parlama', def: { size: 30, opacity: 70, color: '#ffffff' },
    params: [['size', 'Boyut', 1, 150, 'px'], ['opacity', 'Güç', 0, 100, '%']], colors: ['color'] },
  innerGlow: { label: 'İç parlama', short: 'İç parlama', def: { size: 20, opacity: 60, color: '#ffffff' },
    params: [['size', 'Boyut', 1, 120, 'px'], ['opacity', 'Güç', 0, 100, '%']], colors: ['color'] },
  stroke: { label: 'Kontur (çift olabilir)', short: 'Kontur', def: { width: 6, color: '#ffffff', width2: 0, color2: '#000000' },
    params: [['width', 'Kalınlık', 0, 60, 'px'], ['width2', 'İkinci kontur', 0, 60, 'px']], colors: ['color', 'color2'] },
  longShadow: { label: 'Uzun gölge', short: 'Uzun', def: { angle: 45, length: 180, opacity: 35, color: '#000000' },
    params: [['angle', 'Açı', -180, 180, '°'], ['length', 'Uzunluk', 10, 800, 'px'], ['opacity', 'Koyuluk', 0, 100, '%']], colors: ['color'] },
  rim: { label: 'Kenar ışığı', short: 'Kenar', def: { size: 6, angle: -45, opacity: 80, color: '#ffffff' },
    params: [['size', 'Kalınlık', 1, 40, 'px'], ['angle', 'Işık yönü', -180, 180, '°'], ['opacity', 'Güç', 0, 100, '%']], colors: ['color'] },
  ...GLASS_FX, // cam ve ışık efektleri (glassfx.js)
};
export const FX_ORDER = ['longShadow', 'cast', 'ground', 'contact', 'reflect', 'drop', 'glow', 'stroke', '@art', 'innerGlow', 'rim'];

// Hazır setler (tek dokunuş)
export const FX_SETS = [
  { id: 'urun', label: 'Ürün zemini', fx: [['ground', { width: 95, height: 10, soft: 45, opacity: 50 }], ['contact', {}]] },
  { id: 'araba', label: 'Araba vitrini', fx: [['ground', { width: 105, height: 9, soft: 50, opacity: 60 }], ['contact', { width: 85 }], ['reflect', { height: 35, opacity: 25 }]] },
  { id: 'gunes', label: 'Güneşli dış mekan', fx: [['cast', { angle: -45, length: 70, opacity: 40 }], ['contact', { opacity: 70 }]] },
  { id: 'okunur', label: 'Okunur yazı', fx: [['drop', { dy: 6, blur: 18, opacity: 55 }], ['stroke', { width: 3, color: '#000000' }]] },
  { id: 'cikartma', label: 'Çıkartma', fx: [['stroke', { width: 14, color: '#ffffff' }], ['drop', { dy: 8, blur: 16, opacity: 35 }]] },
  { id: 'neon', label: 'Neon', fx: [['glow', { size: 40, opacity: 90, color: '#3cf2ff' }], ['innerGlow', { size: 10, opacity: 70, color: '#ffffff' }]] },
  { id: 'duz', label: 'Düz tasarım', fx: [['longShadow', { angle: 45, length: 220, opacity: 30 }]] },
  { id: 'ayir', label: 'Arka plandan ayır', fx: [['rim', { size: 5, opacity: 70 }], ['glow', { size: 24, opacity: 35, color: '#ffffff' }]] },
];

export function makeFx(type, over = {}) {
  const d = FX[type]; if (!d) throw new Error('bilinmeyen efekt ' + type);
  return { id: uid('fx'), type, on: true, ...d.def, ...over };
}
export function fxFromSet(setId) {
  const s = FX_SETS.find(x => x.id === setId);
  return s ? s.fx.map(([t, o]) => makeFx(t, o)) : [];
}
export function activeFx(L) { return Array.isArray(L.effects) ? L.effects.filter(e => e && e.on !== false && FX[e.type]) : []; }
export function hasFx(L) { return activeFx(L).length > 0; }

// Efektlerin katman kutusundan ne kadar taşacağı (belge birimi)
export function fxPad(L, bw = Math.abs(L.w), bh = Math.abs(L.h)) {
  let p = 0;
  const list = activeFx(L);
  if (!list.length) return 0;
  for (const e of list) {
    switch (e.type) {
      case 'ground': p = Math.max(p, bw * e.width / 200 - bw / 2 + e.soft * 1.2, bw * e.height / 100 + e.soft * 1.2 + Math.abs(e.y) * bh / 100); break;
      case 'contact': p = Math.max(p, e.soft * 1.5 + 4); break;
      case 'cast': p = Math.max(p, Math.abs(Math.tan(e.angle * Math.PI / 180)) * bh * e.length / 100 + e.soft * 1.2); break;
      case 'reflect': p = Math.max(p, bh * e.height / 100 + e.gap + 2); break;
      case 'drop': p = Math.max(p, Math.max(Math.abs(e.dx), Math.abs(e.dy)) + e.blur * 1.2); break;
      case 'glow': p = Math.max(p, e.size * 1.6); break;
      case 'stroke': p = Math.max(p, e.width + e.width2 + 3); break;
      case 'longShadow': p = Math.max(p, e.length + 2); break;
      default: p = Math.max(p, glassPad(e, bw, bh)); break;
    }
  }
  return Math.ceil(p + 2);
}

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };
const rgba = (hex, a) => {
  let s = String(hex || '#000').replace('#', ''); if (s.length === 3) s = s.split('').map(c => c + c).join('');
  const n = parseInt(s, 16) || 0; return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${clamp(a, 0, 1)})`;
};

// Gölge hilesi: çizimi tuvalin dışına kaydırıp sadece (bulanık, renkli) gölgesini içeri düşür.
function shadowPaint(ctx, { color, alpha, blur = 0, dx = 0, dy = 0 }, draw) {
  const OFF = ctx.canvas.width + 4096;
  ctx.save();
  ctx.shadowColor = rgba(color, alpha); ctx.shadowBlur = Math.max(0, blur);
  ctx.shadowOffsetX = OFF + dx; ctx.shadowOffsetY = dy;
  draw(OFF);
  ctx.restore();
}
function silhouette(src, color) {
  const c = mk(src.width, src.height), x = c.getContext('2d');
  x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
  return c;
}
function blurred(src, color, alpha, blur, dx = 0, dy = 0) {
  const c = mk(src.width, src.height), x = c.getContext('2d');
  shadowPaint(x, { color, alpha, blur, dx, dy }, off => { x.setTransform(1, 0, 0, 1, -off, 0); x.drawImage(src, 0, 0); });
  return c;
}

// Alfa sınırları (nesnenin gerçek alt kenarı ve genişliği) — küçültülmüş kopyadan okunur
export function alphaBounds(src, box) {
  const S = 160, k = Math.min(1, S / Math.max(src.width, src.height));
  const w = Math.max(1, Math.round(src.width * k)), h = Math.max(1, Math.round(src.height * k));
  const c = mk(w, h), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(src, 0, 0, w, h);
  let d;
  try { d = x.getImageData(0, 0, w, h).data; } catch { return box; }
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) if (d[(y * w + i) * 4 + 3] > 24) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return box;
  return { x0: x0 / k, x1: (x1 + 1) / k, y0: y0 / k, y1: (y1 + 1) / k };
}

// art: katman tuvali (efekt payı dahil). box: katman kutusunun art içindeki yeri. k: belge→piksel ölçeği.
export function composeFx(art, effects, k, box, env = null) {
  const W = art.width, H = art.height;
  const gl = effects.filter(e => isGlassType(e.type)), G = gl.length ? composeGlass(art, gl, k, box, env) : null;
  const out = mk(W, H), o = out.getContext('2d');
  const b = alphaBounds(art, box);
  const cw = b.x1 - b.x0, ch = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2;
  const byType = {};
  for (const e of effects) (byType[e.type] = byType[e.type] || []).push(e);
  for (const t of FX_ORDER) {
    if (t === '@art') { if (G) drawGlassStage(o, G); else o.drawImage(art, 0, 0); continue; }
    for (const e of byType[t] || []) {
      const A = (e.opacity ?? 100) / 100;
      switch (t) {
        case 'ground': {
          const rw = cw * e.width / 200, rh = Math.max(1, cw * e.height / 200), cy = b.y1 + (e.y || 0) * ch / 100;
          shadowPaint(o, { color: e.color, alpha: A, blur: e.soft * k }, off => { o.setTransform(1, 0, 0, 1, -off, 0); o.fillStyle = '#000'; o.beginPath(); o.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2); o.fill(); });
          break;
        }
        case 'contact': {
          const rw = cw * e.width / 200, rh = Math.max(1.5, cw * 0.012 + 1);
          shadowPaint(o, { color: e.color, alpha: A, blur: e.soft * k }, off => { o.setTransform(1, 0, 0, 1, -off, 0); o.fillStyle = '#000'; o.beginPath(); o.ellipse(cx, b.y1 - rh * 0.3, rw, rh, 0, 0, Math.PI * 2); o.fill(); });
          break;
        }
        case 'cast': {
          const len = e.length / 100, t2 = len * Math.tan(e.angle * Math.PI / 180), q = len * 0.5;
          const c = mk(W, H), x = c.getContext('2d');
          shadowPaint(x, { color: e.color, alpha: 1, blur: e.soft * k }, off => { x.setTransform(1, 0, -t2, q, t2 * b.y1 - off, b.y1 * (1 - q)); x.drawImage(art, 0, 0); });
          // uzaklaştıkça solsun
          x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-in';
          const g = x.createLinearGradient(0, b.y1, 0, b.y1 - ch * q - 1);
          g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0.12)');
          x.fillStyle = g; x.fillRect(0, 0, W, H);
          o.save(); o.globalAlpha = A; o.drawImage(c, 0, 0); o.restore();
          break;
        }
        case 'reflect': {
          const gap = e.gap * k, rh = ch * e.height / 100;
          const c = mk(W, H), x = c.getContext('2d');
          x.setTransform(1, 0, 0, -1, 0, 2 * b.y1 + gap); x.drawImage(art, 0, 0);
          x.setTransform(1, 0, 0, 1, 0, 0);
          x.globalCompositeOperation = 'destination-in';
          const g = x.createLinearGradient(0, b.y1 + gap, 0, b.y1 + gap + Math.max(1, rh));
          g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
          x.fillStyle = g; x.fillRect(0, 0, W, H);
          x.clearRect(0, 0, W, Math.max(0, b.y1 + gap - 0.5));
          o.save(); o.globalAlpha = A; o.drawImage(c, 0, 0); o.restore();
          break;
        }
        case 'drop':
          shadowPaint(o, { color: e.color, alpha: A, blur: e.blur * k, dx: e.dx * k, dy: e.dy * k }, off => { o.setTransform(1, 0, 0, 1, -off, 0); o.drawImage(art, 0, 0); });
          break;
        case 'glow': {
          const g = blurred(art, e.color, 1, e.size * k);
          o.save(); o.globalAlpha = Math.min(1, A); o.drawImage(g, 0, 0); if (A > 0.6) { o.globalAlpha = (A - 0.6) * 1.5; o.drawImage(g, 0, 0); } o.restore();
          break;
        }
        case 'stroke': {
          const ring = (r, color) => {
            if (r <= 0) return;
            const s = silhouette(art, color), n = clamp(Math.ceil(r * 2.2), 8, 72);
            for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; o.drawImage(s, Math.cos(a) * r, Math.sin(a) * r); }
            if (r > 3) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + Math.PI / n; o.drawImage(s, Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6); }
          };
          ring((e.width + e.width2) * k, e.width2 > 0 ? e.color2 : e.color);
          if (e.width2 > 0) ring(e.width * k, e.color);
          break;
        }
        case 'longShadow': {
          const s = silhouette(art, e.color), L = e.length * k, a = e.angle * Math.PI / 180;
          const c = mk(W, H), x = c.getContext('2d');
          const step = Math.max(1, L / 320);
          for (let d = step; d <= L; d += step) x.drawImage(s, Math.cos(a) * d, Math.sin(a) * d);
          o.save(); o.globalAlpha = A; o.drawImage(c, 0, 0); o.restore();
          break;
        }
        case 'innerGlow': {
          const outside = mk(W, H), x = outside.getContext('2d');
          x.fillStyle = e.color; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'destination-out'; x.drawImage(art, 0, 0);
          const g = blurred(outside, e.color, 1, e.size * k), gx = g.getContext('2d');
          gx.globalCompositeOperation = 'destination-in'; gx.drawImage(art, 0, 0);
          o.save(); o.globalAlpha = A; o.drawImage(g, 0, 0); o.restore();
          break;
        }
        case 'rim': {
          const a = e.angle * Math.PI / 180, r = e.size * k;
          const s = silhouette(art, e.color), x = s.getContext('2d');
          x.globalCompositeOperation = 'destination-out'; x.drawImage(art, -Math.cos(a) * r, -Math.sin(a) * r);
          const g = blurred(s, e.color, 1, Math.max(0.5, r * 0.35)), gx = g.getContext('2d');
          gx.globalCompositeOperation = 'destination-in'; gx.drawImage(art, 0, 0);
          o.save(); o.globalAlpha = A; o.drawImage(g, 0, 0); o.restore();
          break;
        }
        default: break;
      }
    }
  }
  return out;
}

// Önbellek: konum değişince (sürükleme) yeniden hesaplanmaz.
const cache = new Map();
const MAX_SIDE = 4096;
export function clearFxCache() { cache.clear(); clearGlassCache(); }

// drawShape(ctx, L) katmanı (0,0) merkezde çizer. ctx'in o anki dönüşümü belge→piksel olmalı.
export function drawWithEffects(ctx, L, assets, drawShape, contentBox = null) {
  const T = ctx.getTransform();
  let k = Math.hypot(T.a, T.b) || 1;
  const bw = Math.abs(contentBox ? contentBox.w : L.w), bh = Math.abs(contentBox ? contentBox.h : L.h);
  const pad = fxPad(L, bw, bh);
  const need = Math.max(bw, bh) + pad * 2;
  if (need * k > MAX_SIDE) k = MAX_SIDE / need;
  const a = assets && assets.get && assets.get(L.assetId);
  const { x: _x, y: _y, ...rest } = L;
  let key = JSON.stringify(rest) + '|' + k.toFixed(4) + '|' + (a ? `${a.w}x${a.h}${a.img ? 1 : 0}` : '-') + '|' + (isDraft() ? 'd' : 'f') + '|' + bw + 'x' + bh;
  // Cam efektleri altta çizilmiş olanı okur: konum ve alttakinin imzası anahtara girer
  let env = null;
  if (needsBackdrop(activeFx(L))) { env = backdropEnv(ctx, L, k, Math.ceil((bw + pad * 2) * k), Math.ceil((bh + pad * 2) * k)); key = backdropCacheKey(key, L, env.sig); }
  let hit = cache.get(key);
  if (!hit) {
    const W = Math.ceil((bw + pad * 2) * k), H = Math.ceil((bh + pad * 2) * k);
    const art = mk(W, H), ax = art.getContext('2d');
    ax.setTransform(k, 0, 0, k, W / 2, H / 2);
    drawShape(ax, { ...L, x: 0, y: 0, rot: 0 }, assets);
    const box = { x0: pad * k, y0: pad * k, x1: W - pad * k, y1: H - pad * k };
    hit = { canvas: composeFx(art, activeFx(L), k, box, env), k, W, H };
    if (cache.size > 24) cache.delete(cache.keys().next().value);
    cache.set(key, hit);
  }
  ctx.save();
  ctx.translate(L.x, L.y);
  if (L.rot) ctx.rotate(L.rot * Math.PI / 180);
  ctx.scale(1 / hit.k, 1 / hit.k);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(hit.canvas, -hit.W / 2, -hit.H / 2);
  ctx.restore();
}
