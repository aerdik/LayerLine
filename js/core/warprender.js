// Perspektif aracı: perspektifli katmanın çizimi. render.js'teki tek satırlık kancadan çağrılır ve
// her katman türünde aynı çalışır (fotoğraf, logo, yazı, şekil, materyal parçası, efektler dahil):
// katman önce kendi tuvaline düz çizilir, sonra düzleme (kutu → dörtgen) yatırılır.
// Düzenlerken hızlı ağ (üçgen ağ + canvas dönüşümü), dururken ve dışa aktarmada piksel piksel eşleme
// (alt örneklemeli, dikişsiz, yumuşak kenarlı). Sonuç belge biriminde önbelleklenir: kaydırınca yeniden hesaplanmaz.
import { hasWarp, planeMatrix, flatCorners, frontRect, planeMag, meshPoints, meshTris, affine3, pickSubdiv, warpExact, softenRGBA, shadeTransfer } from './warp.js';
import { invert3 } from './retouch.js';
import { NATIVE, isNative, blendInto } from './blend.js';
import { hasFx, fxPad } from './effects.js';
import { fontString } from './text.js';
import { isDraft } from './devcache.js';

let quality = 'auto';
// 'fast': ekrandaki tuvalde hep ağ (sürüklerken), 'auto': önbellekte yoksa piksel piksel
export function setWarpQuality(q) { quality = q === 'fast' ? 'fast' : 'auto'; }
export function warpQuality() { return quality; }

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; };

// Piksel bütçeli küçük önbellek (iPhone belleği)
function lru(maxPx, maxN) {
  const m = new Map(); let px = 0;
  return {
    get(k) { const v = m.get(k); if (v) { m.delete(k); m.set(k, v); } return v; },
    set(k, v, n) { if (m.has(k)) { px -= m.get(k).px; m.delete(k); } v.px = n; m.set(k, v); px += n; while ((px > maxPx || m.size > maxN) && m.size > 1) { const [k0, v0] = m.entries().next().value; m.delete(k0); px -= v0.px; } },
    clear() { m.clear(); px = 0; },
  };
}
const srcCache = lru(36e6, 8), outCache = lru(30e6, 10);
const slow = new Map(); // katman → son piksel piksel çizimin süresi
export function clearWarpCache() { srcCache.clear(); outCache.clear(); slow.clear(); }

function contentKey(L, assets) {
  const { warp, opacity, blend, name, locked, visible, ...rest } = L;
  const a = L.assetId && assets && assets.get ? assets.get(L.assetId) : null;
  let fk = '';
  if (L.type === 'text' && typeof document !== 'undefined' && document.fonts && document.fonts.check) { try { fk = document.fonts.check(fontString(L)) ? 'f1' : 'f0'; } catch { fk = ''; } }
  return JSON.stringify(rest) + '|' + (a ? `${a.w}x${a.h}${a.img ? 1 : 0}` : '-') + '|' + (isDraft() ? 'd' : '') + fk + '|' + (warp.soft || 0);
}

// Katmanın düz halinin kaplayabileceği alan (yazı payı, kontur, gölge, efektler)
function contentRect(L) {
  const c = flatCorners(L);
  const xs = c.map(p => p[0]), ys = c.map(p => p[1]);
  let pad = 2 + (L.warp.soft || 0) * 2.5;
  if (hasFx(L)) pad += fxPad(L) + (L.type === 'text' ? L.size : 0);
  if (L.type === 'text') {
    pad += L.size * 0.35 + (L.stroke && L.stroke.on ? L.stroke.width * 2 : 0);
    if (L.shadow && L.shadow.on) pad += (L.shadow.blur || 0) * 1.5 + Math.max(Math.abs(L.shadow.dx || 0), Math.abs(L.shadow.dy || 0));
    // yazı kutusu satırlardan kısa kalabilir (kavisli yazı, uzun satır)
    pad += Math.abs(L.h) * 0.25;
  } else if (L.type === 'shape' && L.stroke && L.stroke.on) pad += L.stroke.width;
  return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
}

function sourceFor(L, assets, rect, s, paintLayer, key) {
  let e = srcCache.get(key);
  if (e) return e;
  const cw = Math.max(1, Math.ceil((rect[2] - rect[0]) * s)), ch = Math.max(1, Math.ceil((rect[3] - rect[1]) * s));
  const c = mk(cw, ch), x = c.getContext('2d', { willReadFrequently: true });
  x.setTransform(s, 0, 0, s, -rect[0] * s, -rect[1] * s);
  x.save(); paintLayer(x, L, assets); x.restore();
  const soft = (L.warp.soft || 0) * s;
  e = { canvas: c, img: null, cw, ch };
  if (soft >= 0.6) {
    const id = x.getImageData(0, 0, cw, ch), sd = softenRGBA(id, soft);
    x.setTransform(1, 0, 0, 1, 0, 0); x.putImageData(new ImageData(sd.data, cw, ch), 0, 0);
    e.img = { width: cw, height: ch, data: sd.data };
  }
  srcCache.set(key, e, cw * ch);
  return e;
}

// Hızlı yol: üçgen ağ, her üçgen afin dönüşümle; komşu üçgenler 0.6 piksel taşırılır (dikiş görünmesin)
function meshDraw(src, rect, s, M, k, gx0, gy0, gw, gh) {
  const c = mk(gw, gh), x = c.getContext('2d');
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  const n = pickSubdiv(M, rect, k, 0.35, 32), V = meshPoints(M, rect, n);
  const S = v => [(v.s[0] - rect[0]) * s, (v.s[1] - rect[1]) * s], Dd = v => [v.d[0] * k - gx0, v.d[1] * k - gy0];
  for (const [a, b, cc] of meshTris(n)) {
    const A = V[a], B = V[b], C = V[cc]; if (!A.d || !B.d || !C.d) continue;
    const s0 = S(A), s1 = S(B), s2 = S(C), d0 = Dd(A), d1 = Dd(B), d2 = Dd(C);
    const xs = [d0[0], d1[0], d2[0]], ys = [d0[1], d1[1], d2[1]];
    if (Math.max(...xs) < -1 || Math.min(...xs) > gw + 1 || Math.max(...ys) < -1 || Math.min(...ys) > gh + 1) continue;
    const T = affine3(s0, s1, s2, d0, d1, d2); if (!T) continue;
    const cx = (d0[0] + d1[0] + d2[0]) / 3, cy = (d0[1] + d1[1] + d2[1]) / 3;
    const ex = p => { const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1; return [p[0] + (dx / l) * 0.6, p[1] + (dy / l) * 0.6]; };
    const e0 = ex(d0), e1 = ex(d1), e2 = ex(d2);
    x.save();
    x.beginPath(); x.moveTo(e0[0], e0[1]); x.lineTo(e1[0], e1[1]); x.lineTo(e2[0], e2[1]); x.closePath(); x.clip();
    x.setTransform(T[0], T[1], T[2], T[3], T[4], T[5]);
    const sx0 = Math.max(0, Math.floor(Math.min(s0[0], s1[0], s2[0])) - 2), sy0 = Math.max(0, Math.floor(Math.min(s0[1], s1[1], s2[1])) - 2);
    const sx1 = Math.min(src.cw, Math.ceil(Math.max(s0[0], s1[0], s2[0])) + 2), sy1 = Math.min(src.ch, Math.ceil(Math.max(s0[1], s1[1], s2[1])) + 2);
    if (sx1 > sx0 && sy1 > sy0) x.drawImage(src.canvas, sx0, sy0, sx1 - sx0, sy1 - sy0, sx0, sy0, sx1 - sx0, sy1 - sy0);
    x.restore();
  }
  return c;
}

function exactDraw(src, rect, s, Mi, k, gx0, gy0, gw, gh) {
  if (!src.img) { const d = src.canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, src.cw, src.ch); src.img = { width: src.cw, height: src.ch, data: d.data }; }
  const data = warpExact(src.img, { x0: rect[0], y0: rect[1], s }, Mi, { width: gw, height: gh, gx0, gy0, k }, { samples: gw * gh > 4e6 ? 2 : 4 });
  const c = mk(gw, gh); c.getContext('2d').putImageData(new ImageData(data, gw, gh), 0, 0);
  return c;
}

// render.js kancası: perspektifli katmanı çizdiyse true döner (geçersiz veride false: düz çizilir)
export function paintWarped(ctx, doc, L, assets, T, paintLayer) {
  if (!hasWarp(L)) return false;
  const W = L.warp, M = planeMatrix(W), Mi = invert3(M);
  if (!Mi) return true;
  const rect = frontRect(M, contentRect(L), W.box);
  if (!rect) return true;
  const k = Math.hypot(T.a, T.b) || 1;
  // perspektifli halin belge birimindeki kutusu ∩ tuval
  const P = [[rect[0], rect[1]], [rect[2], rect[1]], [rect[2], rect[3]], [rect[0], rect[3]]].map(([x, y]) => { const z = M[6] * x + M[7] * y + M[8]; return [(M[0] * x + M[1] * y + M[2]) / z, (M[3] * x + M[4] * y + M[5]) / z]; });
  let r0 = Math.max(0, Math.min(...P.map(p => p[0]))), r1 = Math.min(doc.w, Math.max(...P.map(p => p[0])));
  let r2 = Math.max(0, Math.min(...P.map(p => p[1]))), r3 = Math.min(doc.h, Math.max(...P.map(p => p[1])));
  const interactive = !!(ctx.canvas && ctx.canvas.isConnected);
  if (interactive && (r1 - r0) * (r3 - r2) * k * k > 6e6) { // çok yakınlaştırılmış: yalnızca görünen kısım
    const I = invert3([T.a, T.c, T.e, T.b, T.d, T.f, 0, 0, 1]);
    if (I) {
      const cw = ctx.canvas.width, ch = ctx.canvas.height;
      const V = [[0, 0], [cw, 0], [cw, ch], [0, ch]].map(([x, y]) => [I[0] * x + I[1] * y + I[2], I[3] * x + I[4] * y + I[5]]);
      r0 = Math.max(r0, Math.min(...V.map(p => p[0]))); r1 = Math.min(r1, Math.max(...V.map(p => p[0])));
      r2 = Math.max(r2, Math.min(...V.map(p => p[1]))); r3 = Math.min(r3, Math.max(...V.map(p => p[1])));
    }
  }
  if (!(r1 > r0) || !(r3 > r2)) return true;
  let kk = k;
  const area = (r1 - r0) * (r3 - r2) * kk * kk;
  if (area > 16e6) kk *= Math.sqrt(16e6 / area);
  const gx0 = Math.floor(r0 * kk), gy0 = Math.floor(r2 * kk), gw = Math.ceil(r1 * kk) - gx0, gh = Math.ceil(r3 * kk) - gy0;
  if (gw <= 0 || gh <= 0) return true;
  // kaynak çözünürlüğü: çıktıdaki en büyük büyütmeye göre (çeyrek oktav adımlı: önbellek tutsun)
  const rw = rect[2] - rect[0], rh = rect[3] - rect[1];
  let s = kk * planeMag(M, rect) * 1.1;
  s = Math.pow(2, Math.ceil(Math.log2(Math.max(1e-3, s)) * 4) / 4);
  s = Math.min(s, 4096 / Math.max(rw, rh), Math.sqrt(12e6 / Math.max(1, rw * rh)));
  const skey = contentKey(L, assets) + '|' + rect.map(v => v.toFixed(2)).join(',') + '|' + s.toFixed(5);
  const src = sourceFor(L, assets, rect, s, paintLayer, skey);
  const okey = skey + '|' + W.box.join(',') + '|' + W.quad.flat().join(',') + '|' + kk.toFixed(5) + '|' + [gx0, gy0, gw, gh].join(',');
  let hit = outCache.get(okey), inter = hit && hit.canvas;
  if (!inter) {
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let fast = interactive && quality === 'fast';
    const sl = slow.get(L.id);
    if (!fast && interactive && sl && sl.ms > 35 && t0 - sl.t < 400) fast = true;
    if (fast) inter = meshDraw(src, rect, s, M, kk, gx0, gy0, gw, gh);
    else {
      inter = exactDraw(src, rect, s, Mi, kk, gx0, gy0, gw, gh);
      outCache.set(okey, { canvas: inter }, gw * gh);
      const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      slow.set(L.id, { t: t1, ms: t1 - t0 });
      if (slow.size > 50) slow.delete(slow.keys().next().value);
    }
  }
  const mode = L.blend || 'normal', op = L.opacity ?? 1;
  const shading = (W.shade > 0) || (W.texture > 0);
  const dx = gx0 / kk, dy = gy0 / kk, dw = gw / kk, dh = gh / kk;
  if (!shading && isNative(mode)) {
    ctx.save();
    ctx.globalCompositeOperation = NATIVE[mode]; ctx.globalAlpha *= op;
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(inter, dx, dy, dw, dh);
    ctx.restore();
    return true;
  }
  // cihaz pikselinde: altındaki görüntüyü oku, ışığı/dokuyu aktar, özel karışımı uygula
  const D = [[dx, dy], [dx + dw, dy], [dx + dw, dy + dh], [dx, dy + dh], [0, 0], [doc.w, doc.h]].map(([x, y]) => [T.a * x + T.c * y + T.e, T.b * x + T.d * y + T.f]);
  const cw = ctx.canvas.width, ch = ctx.canvas.height;
  const X0 = Math.max(0, Math.floor(Math.max(Math.min(D[0][0], D[1][0], D[2][0], D[3][0]), Math.min(D[4][0], D[5][0]))));
  const Y0 = Math.max(0, Math.floor(Math.max(Math.min(D[0][1], D[1][1], D[2][1], D[3][1]), Math.min(D[4][1], D[5][1]))));
  const X1 = Math.min(cw, Math.ceil(Math.min(Math.max(D[0][0], D[1][0], D[2][0], D[3][0]), Math.max(D[4][0], D[5][0]))));
  const Y1 = Math.min(ch, Math.ceil(Math.min(Math.max(D[0][1], D[1][1], D[2][1], D[3][1]), Math.max(D[4][1], D[5][1]))));
  const w = X1 - X0, h = Y1 - Y0;
  if (w <= 0 || h <= 0) return true;
  const tmp = mk(w, h), tx = tmp.getContext('2d', { willReadFrequently: true });
  tx.setTransform(T.a, T.b, T.c, T.d, T.e - X0, T.f - Y0);
  tx.imageSmoothingEnabled = true; tx.imageSmoothingQuality = 'high';
  tx.drawImage(inter, dx, dy, dw, dh);
  const fg = tx.getImageData(0, 0, w, h), bg = ctx.getImageData(X0, Y0, w, h);
  if (shading) shadeTransfer(fg.data, bg.data, w, h, W);
  if (isNative(mode)) {
    tx.setTransform(1, 0, 0, 1, 0, 0); tx.putImageData(fg, 0, 0);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = NATIVE[mode]; ctx.globalAlpha *= op;
    ctx.drawImage(tmp, X0, Y0);
    ctx.restore();
  } else {
    blendInto(bg.data, fg.data, mode, op * ctx.globalAlpha);
    ctx.putImageData(bg, X0, Y0);
  }
  return true;
}
