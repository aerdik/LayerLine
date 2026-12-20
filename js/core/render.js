// Çizim motoru: belgeyi bir canvas bağlamına çizer. Editör, küçük resim ve dışa aktarma aynı motoru kullanır.
import { bgItems, isSolidBg } from './bgfill.js';
import { NATIVE, isNative, blendInto } from './blend.js';
import { layoutText, fontString, trackingPx } from './text.js';
import { genShape } from './matshapes.js';
import { deg2rad } from './util.js';
import { aabb } from './geometry.js';
import { developedSource } from './devcache.js';
import { hasFx, drawWithEffects, fxPad } from './effects.js';
import { setGlassFrame } from './glassfx.js';
import { emitPath } from './vector.js';
import { curveInfo, bendPoint, curveAmount } from './curve.js';
import { textProActive, textProLayout, drawTextPro } from './textpro.js'; // gelişmiş yazı (zengin, yola yazı, şerit)
import { drawObj3D, obj3dBox, obj3dMark } from './obj3dhook.js'; // 3D katman (yazı/logo/şekil)
import { paintWarped } from './warprender.js'; // perspektif aracı: katmanı duvara/tabelaya yatır

const scratch = { c: null };
function scratchCanvas(w, h) {
  if (!scratch.c) scratch.c = document.createElement('canvas');
  const c = scratch.c;
  if (c.width < w || c.height < h) { c.width = Math.max(c.width, w); c.height = Math.max(c.height, h); }
  return c;
}

const layoutCache = new Map();
let measureCtx = null;
export function measureFn(L) {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  measureCtx.font = fontString(L);
  return s => measureCtx.measureText(s).width;
}
export function textLayout(L) {
  if (textProActive(L)) return textProLayout(L);
  const cv = curveAmount(L);
  const key = [L.text, L.font, L.weight, L.italic, L.size, L.lineHeight, L.tracking, cv ? 'c' + cv : L.w, L.upper, fontEpoch].join('|');
  let lay = layoutCache.get(key);
  if (!lay) {
    if (cv) { // kavisli yazı tek satırdır
      lay = layoutText({ ...L, text: String(L.text || '').replace(/\s*\n\s*/g, ' '), w: 1e7 }, measureFn(L));
      const line = lay.lines[0] || { text: '', width: 0 };
      lay.lines = [line];
      lay.curve = curveInfo(L, line.width, lay.lineHeight);
      if (lay.curve) lay.height = lay.curve.height;
    } else lay = layoutText(L, measureFn(L));
    if (layoutCache.size > 400) layoutCache.clear();
    layoutCache.set(key, lay);
  }
  return lay;
}
let fontEpoch = 0;
export function invalidateTextCache() { fontEpoch++; layoutCache.clear(); }

function gradientFor(ctx, fill, w, h) {
  if (fill && fill.type === 'radial') { // ortadan dışa yumuşak geçiş (ışık halesi)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(w, h) / 2);
    g.addColorStop(0, fill.color); g.addColorStop(1, fill.color2 || fill.color); return g;
  }
  if (!fill || fill.type !== 'linear') return fill ? fill.color : '#000';
  const a = deg2rad(fill.angle ?? 90);
  const half = Math.abs((w / 2) * Math.cos(a)) + Math.abs((h / 2) * Math.sin(a));
  const g = ctx.createLinearGradient(-Math.cos(a) * half, -Math.sin(a) * half, Math.cos(a) * half, Math.sin(a) * half);
  g.addColorStop(0, fill.color); g.addColorStop(1, fill.color2 || fill.color);
  return g;
}

function shapePath(ctx, L) {
  const w = L.w, h = L.h, x = -w / 2, y = -h / 2;
  ctx.beginPath();
  switch (L.kind) {
    case 'ellipse': ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); break;
    case 'line': ctx.moveTo(x, 0); ctx.lineTo(x + w, 0); break;
    case 'triangle': ctx.moveTo(0, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); break;
    case 'star': {
      const n = Math.max(3, L.points || 5), ro = 1, ri = L.inner ?? 0.45;
      for (let i = 0; i < n * 2; i++) {
        const r = i % 2 ? ri : ro, a = -Math.PI / 2 + (i * Math.PI) / n;
        ctx.lineTo((Math.cos(a) * r * w) / 2, (Math.sin(a) * r * h) / 2);
      }
      ctx.closePath(); break;
    }
    case 'path': { const g = L.gen && genShape(L.gen, w, h); if (g) emitPath(ctx, g.d, w, h, [g.W, g.H]); else emitPath(ctx, L.d, w, h, L.vb); break; }
    case 'arrow': {
      const hw = Math.min(w * 0.45, h * 1.2), t = h * 0.36;
      ctx.moveTo(x, -t / 2); ctx.lineTo(x + w - hw, -t / 2); ctx.lineTo(x + w - hw, y); ctx.lineTo(x + w, 0);
      ctx.lineTo(x + w - hw, y + h); ctx.lineTo(x + w - hw, t / 2); ctx.lineTo(x, t / 2); ctx.closePath(); break;
    }
    default: {
      const r = Math.min(L.radius || 0, Math.abs(w) / 2, Math.abs(h) / 2);
      if (r > 0 && ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
    }
  }
}

function drawText(ctx, L) {
  const lay = textLayout(L);
  ctx.font = fontString(L);
  ctx.textBaseline = 'alphabetic';
  const tr = trackingPx(L);
  const top = -lay.height / 2;
  // yazı tipinin üst-alt payını hesaba katarak satırı dikeyde ortala
  const asc = L.size * 0.8, desc = L.size * 0.2;
  const fill = gradientFor(ctx, L.fill, L.w, lay.height);
  const drawLine = (line, i, mode) => {
    if (lay.curve) { // harf harf yay üzerine
      let sx = -line.width / 2;
      for (const ch of [...line.text]) {
        const cw = ctx.measureText(ch).width;
        const p = bendPoint(lay.curve, sx + cw / 2, 0);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        mode === 's' ? ctx.strokeText(ch, -cw / 2, 0) : ctx.fillText(ch, -cw / 2, 0);
        ctx.restore();
        sx += cw + tr;
      }
      return;
    }
    const ly = top + i * lay.lineHeight + (lay.lineHeight - (asc + desc)) / 2 + asc;
    let lx = L.align === 'left' ? -L.w / 2 : L.align === 'right' ? L.w / 2 - line.width : -line.width / 2;
    if (!tr) { mode === 's' ? ctx.strokeText(line.text, lx, ly) : ctx.fillText(line.text, lx, ly); return; }
    for (const ch of [...line.text]) {
      mode === 's' ? ctx.strokeText(ch, lx, ly) : ctx.fillText(ch, lx, ly);
      lx += ctx.measureText(ch).width + tr;
    }
  };
  const sh = L.shadow;
  const setShadow = on => {
    if (on && sh && sh.on) {
      const t = ctx.getTransform(); const k = Math.hypot(t.a, t.b) || 1;
      const a = deg2rad(L.rot || 0);
      // gölge ofseti ekran uzayında çalışır: katman dönmesinden bağımsız kalsın diye ölçekle çarp
      ctx.shadowColor = rgbaStr(sh.color, sh.opacity ?? 0.5);
      ctx.shadowBlur = (sh.blur || 0) * k; ctx.shadowOffsetX = (sh.dx || 0) * k; ctx.shadowOffsetY = (sh.dy || 0) * k;
      void a;
    } else { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0; }
  };
  if (L.stroke && L.stroke.on && L.stroke.width > 0) {
    setShadow(true);
    ctx.strokeStyle = L.stroke.color; ctx.lineWidth = L.stroke.width * 2; ctx.lineJoin = 'round'; ctx.miterLimit = 2;
    lay.lines.forEach((ln, i) => drawLine(ln, i, 's'));
    setShadow(false);
  } else setShadow(true);
  ctx.fillStyle = fill;
  lay.lines.forEach((ln, i) => drawLine(ln, i, 'f'));
  setShadow(false);
}

export function rgbaStr(hex, a) {
  let h = String(hex || '#000').replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h, 16) || 0;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function drawPlaceholder(ctx, L) {
  ctx.fillStyle = '#3a3a40'; ctx.fillRect(-L.w / 2, -L.h / 2, L.w, L.h);
  ctx.strokeStyle = '#6a6a72'; ctx.lineWidth = Math.max(1, L.w / 200);
  ctx.beginPath(); ctx.moveTo(-L.w / 2, -L.h / 2); ctx.lineTo(L.w / 2, L.h / 2); ctx.moveTo(L.w / 2, -L.h / 2); ctx.lineTo(-L.w / 2, L.h / 2); ctx.stroke();
}

// Şablondaki boş fotoğraf alanı: yumuşak gri zemin + fotoğraf simgesi
function drawSlot(ctx, L) {
  const w = L.w, h = L.h;
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, '#5b6068'); g.addColorStop(1, '#383b41');
  ctx.fillStyle = g; ctx.fillRect(-w / 2, -h / 2, w, h);
  const s = Math.min(w, h) * 0.16;
  if (s < 6) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.lineWidth = Math.max(1.5, s * 0.07); ctx.lineJoin = 'round';
  const bw = s * 1.5, bh = s * 1.1;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(-bw / 2, -bh / 2, bw, bh, s * 0.15); else ctx.rect(-bw / 2, -bh / 2, bw, bh);
  ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-bw / 2 + s * 0.12, bh / 2 - s * 0.12); ctx.lineTo(-s * 0.2, -s * 0.05); ctx.lineTo(s * 0.15, s * 0.25); ctx.lineTo(s * 0.35, s * 0.08); ctx.lineTo(bw / 2 - s * 0.12, bh / 2 - s * 0.12); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(s * 0.38, -s * 0.22, s * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Logo henüz yüklenmemişse firma adı yazıyla gösterilir (L.wm, şablon motoru doldurur)
function drawWordmark(ctx, L) {
  const wm = L.wm;
  const T = { type: 'text', text: wm.text, font: wm.font, weight: wm.weight || 700, italic: false, size: 100, lineHeight: 1.1, tracking: wm.tracking ?? 60, upper: true, w: 100000, align: 'center' };
  const lay = layoutText(T, measureFn(T));
  const tw = Math.max(1, ...lay.lines.map(l => l.width));
  T.size = Math.max(4, Math.min(100 * (L.w * 0.96) / tw, L.h * 0.5));
  T.w = L.w; T.align = wm.align || 'center';
  T.fill = { type: 'solid', color: wm.color || '#ffffff' };
  T.stroke = { on: false };
  T.shadow = wm.shadow ? { on: true, color: '#000000', blur: T.size * 0.25, dx: 0, dy: T.size * 0.04, opacity: 0.45 } : { on: false };
  T.rot = 0;
  drawText(ctx, T);
}

function clipShape(ctx, L) {
  if (L.mask === 'arch') { const w = Math.abs(L.w), h = Math.abs(L.h), r = Math.min(w / 2, h); ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(-w / 2, -h / 2, w, h, [r, r, 0, 0]); else ctx.rect(-w / 2, -h / 2, w, h); ctx.clip(); return; }
  if (L.mask === 'poly' && Array.isArray(L.maskPoly) && L.maskPoly.length >= 3) {
    const w = L.w, h = L.h; ctx.beginPath();
    L.maskPoly.forEach(([px, py], i) => { const x = -w / 2 + px * w, y = -h / 2 + py * h; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.closePath(); ctx.clip(); return;
  }
  if (L.mask === 'ellipse') { ctx.beginPath(); ctx.ellipse(0, 0, Math.abs(L.w) / 2, Math.abs(L.h) / 2, 0, 0, Math.PI * 2); ctx.clip(); return; }
  const r = Math.min(L.radius || 0, Math.abs(L.w) / 2, Math.abs(L.h) / 2);
  if (r > 0) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(-L.w / 2, -L.h / 2, L.w, L.h, r); else ctx.rect(-L.w / 2, -L.h / 2, L.w, L.h); ctx.clip(); }
}

export function drawLayerShape(ctx, L, assets) {
  ctx.translate(L.x, L.y);
  if (L.rot) ctx.rotate(deg2rad(L.rot));
  if (L.flipX || L.flipY) ctx.scale(L.flipX ? -1 : 1, L.flipY ? -1 : 1);
  switch (L.type) {
    case 'image': case 'logo': {
      const a = assets && assets.get(L.assetId);
      if (L.mask || L.radius) clipShape(ctx, L);
      if (!L.assetId && L.type === 'logo' && L.wm) { drawWordmark(ctx, L); break; }
      if (!L.assetId && L.slot) { drawSlot(ctx, L); break; }
      if (!a || !a.img) { drawPlaceholder(ctx, L); break; }
      const c = L.crop || { x: 0, y: 0, w: 1, h: 1 };
      const src = L.type === 'image' ? developedSource(a, L.adjust) : a.img;
      const sw = src === a.img ? a.w : src.width, sh = src === a.img ? a.h : src.height;
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(src, c.x * sw, c.y * sh, c.w * sw, c.h * sh, -L.w / 2, -L.h / 2, L.w, L.h);
      break;
    }
    case 'shape': {
      shapePath(ctx, L);
      if (L.fill && L.fill.on && L.kind !== 'line') {
        const fa = L.fill.alpha ?? 1, ga = ctx.globalAlpha;
        if (fa < 1) ctx.globalAlpha = ga * Math.max(0, fa);
        ctx.fillStyle = gradientFor(ctx, L.fill, L.w, L.h); ctx.fill();
        ctx.globalAlpha = ga;
      }
      if (L.stroke && L.stroke.on && L.stroke.width > 0) {
        ctx.strokeStyle = L.stroke.color; ctx.lineWidth = L.stroke.width; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
      }
      break;
    }
    case 'text': if (textProActive(L)) drawTextPro(ctx, L, assets); else drawText(ctx, L); break;
    case 'obj3d': drawObj3D(ctx, L, assets); break;
    default: break;
  }
}

// Efekti olan katman kendi tuvalinde efektleriyle birleştirilip çizilir.
export function paintLayer(ctx, L, assets) {
  if (!hasFx(L)) { drawLayerShape(ctx, L, assets); return; }
  let box = null;
  if (L.type === 'text') {
    const lay = textLayout(L);
    const sw = L.stroke && L.stroke.on ? L.stroke.width * 2 : 0;
    box = { w: Math.abs(L.w) + sw + L.size * 0.3, h: Math.max(Math.abs(L.h), lay.height) + sw + L.size * 0.5 };
  } else if (L.type === 'shape' && L.stroke && L.stroke.on) box = { w: Math.abs(L.w) + L.stroke.width, h: Math.abs(L.h) + L.stroke.width };
  else if (L.type === 'obj3d') { box = obj3dBox(L); L = { ...L, _r3: obj3dMark() }; }
  drawWithEffects(ctx, L, assets, drawLayerShape, box);
}

// Arka plan: düz renk, geçiş ya da desen (bgfill.js ile vektör dışa aktarmayla aynı liste)
const bgPathCache = new Map();
function cmdsPath(cmds) {
  const p = new Path2D();
  for (const c of cmds) { if (c[0] === 'M') p.moveTo(c[1], c[2]); else if (c[0] === 'L') p.lineTo(c[1], c[2]); else if (c[0] === 'C') p.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]); else if (c[0] === 'Q') p.quadraticCurveTo(c[1], c[2], c[3], c[4]); else if (c[0] === 'Z') p.closePath(); }
  return p;
}
export function paintBg(ctx, doc) {
  const bg = doc.bg;
  if (isSolidBg(bg)) { ctx.fillStyle = bg.color; ctx.fillRect(0, 0, doc.w, doc.h); return; }
  for (const it of bgItems(doc)) {
    const f = it.fill;
    if (f.type === 'linear') { const g = ctx.createLinearGradient(f.x1, f.y1, f.x2, f.y2); g.addColorStop(0, f.color); g.addColorStop(1, f.color2); ctx.fillStyle = g; }
    else if (f.type === 'radial') { const g = ctx.createRadialGradient(f.cx, f.cy, 0, f.cx, f.cy, f.r); g.addColorStop(0, f.color); g.addColorStop(1, f.color2); ctx.fillStyle = g; }
    else ctx.fillStyle = f.color;
    if (it.cmds.length === 5) { ctx.globalAlpha = it.opacity; ctx.fillRect(0, 0, doc.w, doc.h); ctx.globalAlpha = 1; continue; }
    const key = doc.w + 'x' + doc.h + ':' + bg.pattern + ':' + bg.scale;
    let path = bgPathCache.get(key);
    if (!path) { path = cmdsPath(it.cmds); if (bgPathCache.size > 12) bgPathCache.clear(); bgPathCache.set(key, path); }
    ctx.globalAlpha = it.opacity; ctx.fill(path); ctx.globalAlpha = 1;
  }
}

// Ana çizim. ctx üzerinde "belge koordinatı → cihaz pikseli" dönüşümü önceden kurulmuş olmalı.
export function renderDoc(ctx, doc, assets, { checker = false, override = null, hide = null, noFront = false, onlyFront = false } = {}) {
  const T = ctx.getTransform();
  setGlassFrame(doc.w, doc.h); // cam efektleri belgenin dışını örneklemesin
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, doc.w, doc.h); ctx.clip();
  if (doc.bg.transparent) {
    if (checker) drawChecker(ctx, doc.w, doc.h, T);
  } else paintBg(ctx, doc);
  for (let L of doc.layers) {
    if (override && override.id === L.id) L = { ...L, ...override.patch };
    if (!L.visible || (hide && hide.has(L.id)) || L.opacity <= 0) continue;
    if (L.type === 'shape' && L.hide) { paintHide(ctx, doc, L, T); continue; }
    if (L.warp && paintWarped(ctx, doc, L, assets, T, paintLayer)) continue; // perspektifli katman (warprender.js)
    if (L.type === 'image' && (L.merge?.mode || L.front?.on) && paintMerged(ctx, doc, L, assets, T, { noFront, onlyFront, override })) continue; // şekille birleştir
    const mode = L.blend || 'normal';
    if (isNative(mode)) {
      ctx.save();
      ctx.globalCompositeOperation = NATIVE[mode];
      ctx.globalAlpha = L.opacity;
      paintLayer(ctx, L, assets);
      ctx.restore();
    } else customBlend(ctx, doc, L, assets, T, mode);
  }
  ctx.restore();
}

// ——— Şekille birleştir (0.42) ———
// L.merge = { mode: 'clip' | 'pop', shape: id, line: 0..1 (katman yüksekliği; çizginin üstü şeklin dışına taşar), soft: 0..100,
//             paint: [{ add, r, pts: [[nx, ny]...] }] (katman kutusuna göre 0..1; fırçayla sınır düzeltme) }
// L.front = { on, shape: id, line: 0..1 (şekil yüksekliği; çizginin altı kişinin önünde kalır), soft, paint } (şekil kutusuna göre)
const mergeCanvases = [];
function fullCanvas(i, w, h) {
  let c = mergeCanvases[i];
  if (!c) { c = mergeCanvases[i] = document.createElement('canvas'); }
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } else { const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, w, h); }
  return c;
}
function inFrame(x, L) { x.translate(L.x, L.y); if (L.rot) x.rotate(deg2rad(L.rot)); if (L.flipX || L.flipY) x.scale(L.flipX ? -1 : 1, L.flipY ? -1 : 1); }
// yatay çizgiden (yerel y) aşağısı ya da yukarısı, yumuşak geçişle
function bandFill(x, L, yl, soft, below) {
  const W = Math.abs(L.w) * 3, top = -Math.abs(L.h) * 3, bot = Math.abs(L.h) * 3, sp = Math.max(0.5, soft);
  const g = x.createLinearGradient(0, yl - sp, 0, yl + sp);
  g.addColorStop(0, below ? 'rgba(255,255,255,0)' : '#ffffff'); g.addColorStop(1, below ? '#ffffff' : 'rgba(255,255,255,0)');
  x.fillStyle = below ? '#ffffff' : '#ffffff';
  if (below) x.fillRect(-W / 2, yl + sp, W, bot - yl); else x.fillRect(-W / 2, top, W, yl - sp - top);
  x.fillStyle = g; x.fillRect(-W / 2, yl - sp, W, sp * 2);
}
function paintStrokes(x, L, paint) {
  for (const st of paint || []) {
    if (!st?.pts?.length) continue;
    x.globalCompositeOperation = st.add ? 'source-over' : 'destination-out';
    x.strokeStyle = x.fillStyle = '#ffffff'; x.lineCap = 'round'; x.lineJoin = 'round';
    const r = Math.max(1, (st.r || 0.05) * Math.abs(L.w)), P = ([nx, ny]) => [-L.w / 2 + nx * L.w, -L.h / 2 + ny * L.h];
    if (st.pts.length === 1) { const [px, py] = P(st.pts[0]); x.beginPath(); x.arc(px, py, r / 2, 0, Math.PI * 2); x.fill(); continue; }
    x.lineWidth = r; x.beginPath(); st.pts.forEach((p, i) => { const [px, py] = P(p); if (i) x.lineTo(px, py); else x.moveTo(px, py); }); x.stroke();
  }
  x.globalCompositeOperation = 'source-over';
}
// arka planı ayrılmamış (şeffaf olmayan) vesikalık şekilden taşamaz: taşma ve öndeki parça kapanır, fotoğraf şekle kırpılır
export const popOff = L => !!(L.cutout && L.cutShown === false);
export function paintMergeMask(x, L, S) {
  const m = L.merge;
  x.save(); x.save(); inFrame(x, S); x.fillStyle = x.strokeStyle = '#ffffff';
  shapePath(x, S);
  if (S.kind !== 'line') x.fill();
  if (S.stroke?.on && S.stroke.width > 0) { x.lineWidth = S.stroke.width; x.lineJoin = 'round'; x.stroke(); }
  x.restore();
  x.save(); inFrame(x, L);
  if (m.mode === 'pop' && !popOff(L)) bandFill(x, L, -L.h / 2 + (m.line ?? 0.3) * L.h, ((m.soft ?? 10) / 100) * Math.abs(L.h) * 0.12, false);
  paintStrokes(x, L, m.paint);
  x.restore(); x.restore();
}
export function paintFrontMask(x, F, fr) {
  x.save(); inFrame(x, F);
  bandFill(x, F, -F.h / 2 + (fr.line ?? 0.6) * F.h, ((fr.soft ?? 10) / 100) * Math.abs(F.h) * 0.12, true);
  paintStrokes(x, F, fr.paint);
  x.restore();
}
function compositeOff(ctx, off, Lx) {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const mode = Lx.blend || 'normal';
  ctx.globalCompositeOperation = isNative(mode) ? NATIVE[mode] : 'source-over';
  ctx.globalAlpha = Lx.opacity ?? 1;
  ctx.drawImage(off, 0, 0); ctx.restore();
}
function paintMerged(ctx, doc, L, assets, T, { noFront = false, onlyFront = false, override = null } = {}) {
  const all = doc.allLayers || doc.layers;
  const find = id => { const o = all.find(x => x.id === id); return o && override && override.id === o.id ? { ...o, ...override.patch } : o; };
  const S = L.merge?.mode ? find(L.merge.shape) : null;
  const F = L.front?.on && !noFront && !popOff(L) ? find(L.front.shape) : null;
  if (!S && !F) return false;
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  const off = fullCanvas(0, cw, ch), o = off.getContext('2d');
  o.setTransform(T); paintLayer(o, L, assets);
  if (S) {
    const mk = fullCanvas(1, cw, ch), mx = mk.getContext('2d'); mx.setTransform(T); paintMergeMask(mx, L, S);
    o.setTransform(1, 0, 0, 1, 0, 0); o.globalCompositeOperation = 'destination-in'; o.drawImage(mk, 0, 0); o.globalCompositeOperation = 'source-over';
  }
  if (!onlyFront) compositeOff(ctx, off, L);
  if (F && F.visible !== false) {
    const f2 = fullCanvas(0, cw, ch), fo = f2.getContext('2d'); fo.setTransform(T); paintLayer(fo, F, assets);
    const mk = fullCanvas(1, cw, ch), mx = mk.getContext('2d'); mx.setTransform(T); paintFrontMask(mx, F, L.front);
    fo.setTransform(1, 0, 0, 1, 0, 0); fo.globalCompositeOperation = 'destination-in'; fo.drawImage(mk, 0, 0); fo.globalCompositeOperation = 'source-over';
    compositeOff(ctx, f2, F);
  }
  return true;
}

// Cihaz pikselinde katmanın tuvalle kesişen kutusu
function deviceBox(ctx, doc, L, T, pad = 0) {
  const b0 = aabb(L);
  const b = { x0: b0.x0 - pad, y0: b0.y0 - pad, x1: b0.x1 + pad, y1: b0.y1 + pad };
  const pts = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map(([x, y]) => ({ x: T.a * x + T.c * y + T.e, y: T.b * x + T.d * y + T.f }));
  const docPts = [[0, 0], [doc.w, doc.h]].map(([x, y]) => ({ x: T.a * x + T.c * y + T.e, y: T.b * x + T.d * y + T.f }));
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  const x0 = Math.max(0, Math.floor(Math.max(Math.min(...pts.map(p => p.x)), Math.min(docPts[0].x, docPts[1].x)) - 2));
  const y0 = Math.max(0, Math.floor(Math.max(Math.min(...pts.map(p => p.y)), Math.min(docPts[0].y, docPts[1].y)) - 2));
  const x1 = Math.min(cw, Math.ceil(Math.min(Math.max(...pts.map(p => p.x)), Math.max(docPts[0].x, docPts[1].x)) + 2));
  const y1 = Math.min(ch, Math.ceil(Math.min(Math.max(...pts.map(p => p.y)), Math.max(docPts[0].y, docPts[1].y)) + 2));
  return { x0, y0, w: x1 - x0, h: y1 - y0 };
}

// Gizleme katmanı (plaka, yüz, ev numarası): altındaki görüntüyü bulanıklaştırır ya da pikselleştirir.
// Sadece küçült-büyüt kullanır; Safari'de tuval filtresi gerekmez.
function paintHide(ctx, doc, L, T) {
  const k = Math.hypot(T.a, T.b) || 1;
  const amt = Math.max(1, (L.hide.amount || 20) * k);
  const pad = L.hide.mode === 'pixel' ? 0 : (L.hide.amount || 20);
  const { x0, y0, w, h } = deviceBox(ctx, doc, L, T, pad);
  if (w <= 0 || h <= 0) return;
  const src = document.createElement('canvas'); src.width = w; src.height = h;
  const sx = src.getContext('2d'); sx.drawImage(ctx.canvas, x0, y0, w, h, 0, 0, w, h);
  const pixel = L.hide.mode === 'pixel';
  const f = pixel ? amt : Math.max(1.5, amt / 3);
  const sw = Math.max(1, Math.round(w / f)), sh = Math.max(1, Math.round(h / f));
  const small = document.createElement('canvas'); small.width = sw; small.height = sh;
  const smx = small.getContext('2d'); smx.imageSmoothingEnabled = true; smx.imageSmoothingQuality = 'high';
  if (!pixel) { // kademeli küçültme daha yumuşak bulanıklık verir
    let cur = src, cw = w, ch = h;
    while (cw / 2 > sw && ch / 2 > sh) { const t = document.createElement('canvas'); t.width = Math.max(1, Math.round(cw / 2)); t.height = Math.max(1, Math.round(ch / 2)); const tx = t.getContext('2d'); tx.imageSmoothingQuality = 'high'; tx.drawImage(cur, 0, 0, t.width, t.height); cur = t; cw = t.width; ch = t.height; }
    smx.drawImage(cur, 0, 0, sw, sh);
  } else smx.drawImage(src, 0, 0, sw, sh);
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const ox = out.getContext('2d');
  if (pixel) { ox.imageSmoothingEnabled = false; ox.drawImage(small, 0, 0, w, h); }
  else { // iki kez büyüt: kare kare görünmesin
    const mid = document.createElement('canvas'); mid.width = Math.min(w, sw * 4); mid.height = Math.min(h, sh * 4);
    const mx = mid.getContext('2d'); mx.imageSmoothingEnabled = true; mx.imageSmoothingQuality = 'high'; mx.drawImage(small, 0, 0, mid.width, mid.height);
    ox.imageSmoothingEnabled = true; ox.imageSmoothingQuality = 'high'; ox.drawImage(mid, 0, 0, w, h);
  }
  ctx.save();
  ctx.translate(L.x, L.y); if (L.rot) ctx.rotate(deg2rad(L.rot));
  const feather = !pixel && L.hide.soft;
  shapePath(ctx, { ...L, kind: L.kind === 'ellipse' || L.kind === 'path' ? L.kind : 'rect' });
  ctx.clip();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = L.opacity;
  ctx.drawImage(out, x0, y0);
  void feather;
  ctx.restore();
}

function customBlend(ctx, doc, L, assets, T, mode) {
  // Katmanın cihazdaki kapsadığı alan (tuvalle kesişimi)
  const b0 = aabb(L), fp = hasFx(L) ? fxPad(L) + (L.type === 'text' ? L.size : 0) : 0;
  const b = { x0: b0.x0 - fp, y0: b0.y0 - fp, x1: b0.x1 + fp, y1: b0.y1 + fp };
  const pts = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1]].map(([x, y]) => ({ x: T.a * x + T.c * y + T.e, y: T.b * x + T.d * y + T.f }));
  const docPts = [[0, 0], [doc.w, doc.h]].map(([x, y]) => ({ x: T.a * x + T.c * y + T.e, y: T.b * x + T.d * y + T.f }));
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  const x0 = Math.max(0, Math.floor(Math.max(Math.min(...pts.map(p => p.x)), Math.min(docPts[0].x, docPts[1].x)) - 2));
  const y0 = Math.max(0, Math.floor(Math.max(Math.min(...pts.map(p => p.y)), Math.min(docPts[0].y, docPts[1].y)) - 2));
  const x1 = Math.min(cw, Math.ceil(Math.min(Math.max(...pts.map(p => p.x)), Math.max(docPts[0].x, docPts[1].x)) + 2));
  const y1 = Math.min(ch, Math.ceil(Math.min(Math.max(...pts.map(p => p.y)), Math.max(docPts[0].y, docPts[1].y)) + 2));
  const w = x1 - x0, h = y1 - y0;
  if (w <= 0 || h <= 0) return;
  const off = scratchCanvas(w, h);
  const o = off.getContext('2d', { willReadFrequently: true });
  o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, w, h);
  o.setTransform(T.a, T.b, T.c, T.d, T.e - x0, T.f - y0);
  o.save(); paintLayer(o, L, assets); o.restore();
  const src = o.getImageData(0, 0, w, h);
  const dst = ctx.getImageData(x0, y0, w, h);
  blendInto(dst.data, src.data, mode, L.opacity);
  ctx.putImageData(dst, x0, y0);
}

function drawChecker(ctx, w, h, T) {
  const k = Math.hypot(T.a, T.b) || 1;
  const s = 10 / k;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#d9d9de';
  for (let y = 0, r = 0; y < h; y += s, r++) for (let x = (r % 2) * s; x < w; x += s * 2) ctx.fillRect(x, y, s, s);
}

// Belgeyi istenen genişlikte bir canvas'a çiz (küçük resim / dışa aktarma)
export function renderToCanvas(doc, assets, outW, outH = Math.round((outW * doc.h) / doc.w), canvas = null) {
  const c = canvas || document.createElement('canvas');
  c.width = outW; c.height = outH;
  const ctx = c.getContext('2d', { willReadFrequently: false });
  ctx.setTransform(outW / doc.w, 0, 0, outH / doc.h, 0, 0);
  renderDoc(ctx, doc, assets);
  return c;
}
