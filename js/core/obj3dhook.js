// 3D katmanı 2D çizim hattına bağlar (render.js buradan çağırır). three.js ilk 3D katmanda yüklenir.
// Her çizim, ayarların özeti + katman kutusu + piksel boyuna göre önbellekte tutulur; aynı ayarla tekrar çizilmez.
// Sürüklerken düşük çözünürlük, durunca tam çözünürlük; dışa aktarmada 2 kat örnekleme (net kenar).
// WebGL yoksa: son çizilen görüntü, o da yoksa düz 2D kalınlık taklidi gösterilir.
import { normalizeO3, renderKey, renderRegion, materialById, srcKey } from './obj3d.js';
import { srcShapes, prepareSrc } from './obj3dsrc.js';

let eng = null, engP = null;
export const state3d = { error: null, nogl: false, srcErrors: new Map(), interactive: false };
const cache = new Map();   // anahtar → { canvas, region, Lw, Lh }
const lastById = new Map(); // katman → son çizim (yeni çizim hazırlanırken gösterilir)
let cachePx = 0;
const CACHE_PX = 40e6;

function remember(key, r) {
  cache.set(key, r); cachePx += r.canvas.width * r.canvas.height;
  while (cachePx > CACHE_PX && cache.size > 1) {
    const k0 = cache.keys().next().value, e = cache.get(k0); cache.delete(k0);
    cachePx -= e.canvas.width * e.canvas.height;
  }
}
let redrawT = 0, epoch = 0;
// Efekt önbelleği için: hazırlık durumu değişince artar (efektli 3D katman eski görüntüde kalmasın)
export const obj3dMark = () => epoch + (state3d.interactive ? 'i' : '');
function requestRedraw() {
  epoch++;
  if (typeof window === 'undefined' || redrawT) return;
  redrawT = setTimeout(() => { redrawT = 0; window.dispatchEvent(new CustomEvent('layerline:redraw')); }, 16);
}
export function loadEngine() {
  if (eng) return Promise.resolve(eng);
  if (!engP) engP = import('./obj3dgl.js').then(m => { if (!m.webglOk()) { state3d.nogl = true; throw new Error('nogl'); } eng = m; return m; }).catch(e => { state3d.error = e; if (String(e && e.message) === 'nogl') state3d.nogl = true; engP = null; throw e; });
  return engP;
}
// Sürükleme sırasında düşük çözünürlük; bırakınca kendiliğinden tam çözünürlüğe döner
let idleT = 0;
export function setObj3DInteractive(on = true, idleMs = 260) {
  state3d.interactive = !!on;
  clearTimeout(idleT);
  if (on) idleT = setTimeout(() => { state3d.interactive = false; requestRedraw(); }, idleMs);
  else requestRedraw();
}
// Dışa aktarmadan önce: motor ve yazı tipleri hazır olsun (yoksa son görüntü kullanılır)
export async function prepareObj3D(doc, assets) {
  const ls = (doc && doc.layers || []).filter(L => L.type === 'obj3d' && L.visible !== false);
  if (!ls.length) return true;
  state3d.interactive = false;
  try { await loadEngine(); } catch { return false; }
  await Promise.all(ls.map(L => prepareSrc(L.o3, assets).catch(e => { state3d.srcErrors.set(srcKey(L.o3), e.message || String(e)); })));
  return true;
}
export const obj3dReady = (L) => !!eng && !!srcShapes(L.o3);
export const obj3dSrcError = L => state3d.srcErrors.get(srcKey(L.o3)) || null;
export function retryObj3D(L) { state3d.srcErrors.delete(srcKey(L.o3)); }

const quant = k => Math.pow(2, Math.ceil(Math.log2(Math.max(1e-3, k)) * 4 - 1e-6) / 4);

// Efekt (gölge, parlama) kutusu için: çizim bölgesi
export function obj3dBox(L) { const r = renderRegion(L, L.o3, Math.min(Math.abs(L.w), Math.abs(L.h)) * normalizeO3(L.o3).depth); return { w: Math.max(Math.abs(r.x0), Math.abs(r.x1)) * 2, h: Math.max(Math.abs(r.y0), Math.abs(r.y1)) * 2 }; }

// ctx: katmanın yerel koordinatı kurulmuş (merkez 0,0) bağlam
export function drawObj3D(ctx, L, assets) {
  const o = normalizeO3(L.o3);
  const T = ctx.getTransform(); const k = Math.hypot(T.a, T.b) || 1;
  const inter = state3d.interactive;
  const kr = quant(k) * (inter ? 0.5 : 1);
  const key = renderKey(L, kr, inter ? ':i' : '');
  let r = cache.get(key);
  if (!r) {
    const src = srcShapes(o);
    if (eng && src) {
      try { r = eng.render3D(L, o, src, { k: kr, ss: inter ? 1 : 2, interactive: inter }); remember(key, r); state3d.error = null; }
      catch (e) { state3d.error = e; console.warn('3D çizilemedi', e); }
    } else {
      if (!eng && !state3d.nogl) loadEngine().then(requestRedraw, () => requestRedraw());
      const sk = srcKey(o);
      if (!src && !state3d.srcErrors.has(sk)) prepareSrc(o, assets).then(() => requestRedraw(), e => { state3d.srcErrors.set(sk, e.message || String(e)); requestRedraw(); });
    }
  }
  if (r) { lastById.set(L.id, r); return blit(ctx, L, r); }
  const last = lastById.get(L.id);
  if (last) return blit(ctx, L, last);
  return fallback2D(ctx, L, o);
}
function blit(ctx, L, r) {
  const fx = Math.abs(L.w) / r.Lw, fy = Math.abs(L.h) / r.Lh, g = r.region;
  const sm = ctx.imageSmoothingEnabled, q = ctx.imageSmoothingQuality;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(r.canvas, g.x0 * fx, g.y0 * fy, g.w * fx, g.h * fy);
  ctx.imageSmoothingEnabled = sm; ctx.imageSmoothingQuality = q;
}

// WebGL yokken ya da ilk yükleme sürerken: şekli düz renkle, arkada kalınlık izleriyle çiz
function fallback2D(ctx, L, o) {
  const w = Math.abs(L.w), h = Math.abs(L.h);
  const src = srcShapes(o);
  const col = o.mat.color || materialById(o.mat.preset).color || '#cccccc';
  ctx.save();
  if (src && src.shapes && src.shapes.length) {
    const sx = w / src.w, sy = h / src.h;
    const path = new Path2D();
    for (const s of src.shapes) for (const poly of [s.outer, ...s.holes]) { poly.forEach(([x, y], i) => (i ? path.lineTo(x * sx, -y * sy) : path.moveTo(x * sx, -y * sy))); path.closePath(); }
    const d = Math.max(2, Math.min(w, h) * o.depth * 0.35), n = Math.ceil(Math.min(24, d));
    const dx = Math.sin((o.rot.y * Math.PI) / 180) * -1 || -0.5, dy = 0.8;
    ctx.fillStyle = shade(col, 0.55);
    for (let i = n; i > 0; i--) { ctx.save(); ctx.translate((dx * d * i) / n, (dy * d * i) / n); ctx.fill(path, 'nonzero'); ctx.restore(); }
    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2); g.addColorStop(0, shade(col, 1.15)); g.addColorStop(1, shade(col, 0.85));
    ctx.fillStyle = g; ctx.fill(path, 'nonzero');
  } else if (src && src.solid) {
    const g = ctx.createRadialGradient(-w * 0.15, -h * 0.2, 0, 0, 0, Math.max(w, h) / 2);
    g.addColorStop(0, shade(col, 1.3)); g.addColorStop(1, shade(col, 0.6));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    // yükleniyor: ince kesikli çerçeve
    const k = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1;
    ctx.strokeStyle = 'rgba(140,160,200,.7)'; ctx.lineWidth = 1.5 / k; ctx.setLineDash([6 / k, 5 / k]);
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.setLineDash([]); ctx.fillStyle = 'rgba(140,160,200,.85)'; ctx.font = `600 ${Math.max(8, Math.min(h * 0.3, w * 0.1))}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('3D', 0, 0);
  }
  ctx.restore();
}
function shade(hex, k) {
  let s = String(hex || '#ccc').replace('#', ''); if (s.length === 3) s = s.split('').map(c => c + c).join('');
  const n = parseInt(s.slice(0, 6), 16) || 0, f = v => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
export function clearObj3DCache() { cache.clear(); cachePx = 0; }
