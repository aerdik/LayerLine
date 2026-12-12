// Panorama birleştirme: soldan sağa çekilmiş fotoğrafları tek geniş fotoğrafa diker.
// Yöntem (yapay zekasız, klasik): silindirik izdüşüm (eğri düzeltme) → kenar görüntülerinde
// kaba-ince kaydırma araması (normalize çapraz ilinti) → pozlama eşitleme → en az fark yolu (dikiş)
// boyunca yumuşak geçiş → boş kenarları otomatik kırpma. Görüntüler {w,h,data:Uint8ClampedArray RGBA}.

const clampI = (v, a, b) => (v < a ? a : v > b ? b : v);

export function resizeImg(img, nw, nh) {
  nw = Math.max(1, Math.round(nw)); nh = Math.max(1, Math.round(nh));
  const { w, h, data } = img; const out = new Uint8ClampedArray(nw * nh * 4);
  // küçültmede kutu ortalaması, büyütmede çift doğrusal
  const sx = w / nw, sy = h / nh;
  if (sx > 1.5 || sy > 1.5) {
    for (let y = 0; y < nh; y++) {
      const y0 = Math.floor(y * sy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * sy));
      for (let x = 0; x < nw; x++) {
        const x0 = Math.floor(x * sx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * sx));
        let r = 0, g = 0, b = 0, a = 0, n = 0;
        for (let yy = y0; yy < y1 && yy < h; yy++) for (let xx = x0; xx < x1 && xx < w; xx++) { const i = (yy * w + xx) * 4; r += data[i]; g += data[i + 1]; b += data[i + 2]; a += data[i + 3]; n++; }
        const o = (y * nw + x) * 4; out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = a / n;
      }
    }
    return { w: nw, h: nh, data: out };
  }
  for (let y = 0; y < nh; y++) {
    const fy = clampI((y + 0.5) * sy - 0.5, 0, h - 1), y0 = Math.floor(fy), y1 = Math.min(h - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < nw; x++) {
      const fx = clampI((x + 0.5) * sx - 0.5, 0, w - 1), x0 = Math.floor(fx), x1 = Math.min(w - 1, x0 + 1), tx = fx - x0;
      const o = (y * nw + x) * 4;
      for (let c = 0; c < 4; c++) {
        const a = data[(y0 * w + x0) * 4 + c], b = data[(y0 * w + x1) * 4 + c], cc = data[(y1 * w + x0) * 4 + c], d = data[(y1 * w + x1) * 4 + c];
        out[o + c] = (a + (b - a) * tx) * (1 - ty) + (cc + (d - cc) * tx) * ty;
      }
    }
  }
  return { w: nw, h: nh, data: out };
}

// Telefonun yatay görüş açısına göre odak uzaklığı (piksel). Yatay çekim ~65°, dikey çekim ~50°.
export function guessFocal(w, h, hfovDeg = null) {
  const fov = (hfovDeg ?? (w >= h ? 65 : 50)) * Math.PI / 180;
  return (w / 2) / Math.tan(fov / 2);
}

// Silindirik izdüşüm: geniş açıda kenarlarda büyüyen eğriliği düzeltir; mask=1 dolu piksel.
export function cylWarp(img, f) {
  const { w, h, data } = img;
  const cx = (w - 1) / 2, cy = (h - 1) / 2;
  const half = f * Math.atan((w / 2) / f);
  const W = Math.max(1, Math.round(half * 2)), ucx = (W - 1) / 2;
  const out = new Uint8ClampedArray(W * h * 4), mask = new Uint8Array(W * h);
  for (let u = 0; u < W; u++) {
    const th = (u - ucx) / f, ct = Math.cos(th), xs = f * Math.tan(th) + cx;
    if (xs < 0 || xs > w - 1) continue;
    const x0 = Math.floor(xs), x1 = Math.min(w - 1, x0 + 1), tx = xs - x0;
    for (let v = 0; v < h; v++) {
      const ys = (v - cy) / ct + cy;
      if (ys < 0 || ys > h - 1) continue;
      const y0 = Math.floor(ys), y1 = Math.min(h - 1, y0 + 1), ty = ys - y0;
      const o = (v * W + u) * 4;
      for (let c = 0; c < 3; c++) {
        const a = data[(y0 * w + x0) * 4 + c], b = data[(y0 * w + x1) * 4 + c], cc = data[(y1 * w + x0) * 4 + c], d = data[(y1 * w + x1) * 4 + c];
        out[o + c] = (a + (b - a) * tx) * (1 - ty) + (cc + (d - cc) * tx) * ty;
      }
      out[o + 3] = 255; mask[v * W + u] = 1;
    }
  }
  return { w: W, h, data: out, mask };
}
export function flatWarp(img) {
  const mask = new Uint8Array(img.w * img.h).fill(1);
  return { w: img.w, h: img.h, data: img.data, mask };
}

function gray(img) {
  const { w, h, data } = img; const g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114;
  return g;
}
// Kenar görüntüsü: ışık farkından az etkilenir, eşleşmeyi sağlamlaştırır
function grad(g, w, h, mask) {
  const out = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (mask && !(mask[i - 1] && mask[i + 1] && mask[i - w] && mask[i + w])) continue;
    const gx = g[i + 1] - g[i - 1], gy = g[i + w] - g[i - w];
    out[i] = Math.sqrt(gx * gx + gy * gy);
  }
  return out;
}
function downMask(mask, w, h, nw, nh) {
  const out = new Uint8Array(nw * nh);
  for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
    const sx = Math.min(w - 1, Math.floor((x + 0.5) * w / nw)), sy = Math.min(h - 1, Math.floor((y + 0.5) * h / nh));
    out[y * nw + x] = mask[sy * w + sx];
  }
  return out;
}
// A'nın üstüne (dx,dy) kaydırılmış B için ilinti puanı
function nccAt(A, B, dx, dy, step = 1) {
  const x0 = Math.max(0, dx), x1 = Math.min(A.w, dx + B.w), y0 = Math.max(0, dy), y1 = Math.min(A.h, dy + B.h);
  if (x1 - x0 < 4 || y1 - y0 < 4) return { s: -2, n: 0 };
  let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0, n = 0;
  for (let y = y0; y < y1; y += step) {
    const ra = y * A.w, rb = (y - dy) * B.w - dx;
    for (let x = x0; x < x1; x += step) {
      if (!A.m[ra + x] || !B.m[rb + x]) continue;
      const a = A.g[ra + x], b = B.g[rb + x];
      sa += a; sb += b; saa += a * a; sbb += b * b; sab += a * b; n++;
    }
  }
  if (n < 30) return { s: -2, n };
  const cov = sab - sa * sb / n, va = saa - sa * sa / n, vb = sbb - sb * sb / n;
  if (va <= 1e-6 || vb <= 1e-6) return { s: -2, n };
  return { s: cov / Math.sqrt(va * vb), n };
}
function level(img, mask, nh) {
  const nw = Math.max(8, Math.round(img.w * nh / img.h));
  const r = resizeImg(img, nw, nh);
  const m = downMask(mask, img.w, img.h, nw, nh);
  return { w: nw, h: nh, g: grad(gray(r), nw, nh, m), m };
}

// İki komşu fotoğrafın (warp edilmiş) kayması: B'nin sol üst köşesi A'nın koordinatlarında.
// minOv/maxOv: üst üste binme oranı aralığı, dyMax: dikey kayma sınırı (yükseklik oranı)
export function matchPair(A, B, { minOv = 0.12, maxOv = 0.85, dyMax = 0.12, coarseH = 96, fineH = 640 } = {}) {
  const cA = level(A, A.mask, Math.min(coarseH, A.h)), cB = level(B, B.mask, Math.min(coarseH, A.h));
  const k1 = cA.h / A.h;
  const dxLo = Math.floor(cA.w * (1 - maxOv)), dxHi = Math.ceil(cA.w * (1 - minOv));
  const dyR = Math.ceil(cA.h * dyMax);
  let best = { s: -3, dx: 0, dy: 0 };
  for (let dy = -dyR; dy <= dyR; dy++) for (let dx = dxLo; dx <= dxHi; dx++) {
    const r = nccAt(cA, cB, dx, dy, 1);
    if (r.s > best.s) best = { s: r.s, dx, dy };
  }
  // ince seviye
  const fH = Math.min(fineH, A.h);
  let dx = best.dx / k1, dy = best.dy / k1, score = best.s;
  if (fH > cA.h * 1.5) {
    const fA = level(A, A.mask, fH), fB = level(B, B.mask, fH);
    const k2 = fA.h / A.h;
    const bx = Math.round(dx * k2), by = Math.round(dy * k2), R = Math.ceil(k2 / k1) + 1;
    let fb = { s: -3, dx: bx, dy: by };
    for (let yy = by - R; yy <= by + R; yy++) for (let xx = bx - R; xx <= bx + R; xx++) {
      const r = nccAt(fA, fB, xx, yy, 1);
      if (r.s > fb.s) fb = { s: r.s, dx: xx, dy: yy };
    }
    dx = fb.dx / k2; dy = fb.dy / k2; score = fb.s;
  }
  return { dx, dy, score };
}

function meanLumOverlap(A, B, dx, dy) {
  const x0 = Math.max(0, Math.round(dx)), x1 = Math.min(A.w, Math.round(dx) + B.w), y0 = Math.max(0, Math.round(dy)), y1 = Math.min(A.h, Math.round(dy) + B.h);
  let la = 0, lb = 0, n = 0; const st = Math.max(1, Math.floor((x1 - x0) * (y1 - y0) / 40000));
  for (let y = y0; y < y1; y += st) for (let x = x0; x < x1; x += st) {
    const ia = y * A.w + x, ib = (y - Math.round(dy)) * B.w + (x - Math.round(dx));
    if (!A.mask[ia] || !B.mask[ib]) continue;
    la += A.data[ia * 4] * 0.299 + A.data[ia * 4 + 1] * 0.587 + A.data[ia * 4 + 2] * 0.114;
    lb += B.data[ib * 4] * 0.299 + B.data[ib * 4 + 1] * 0.587 + B.data[ib * 4 + 2] * 0.114; n++;
  }
  return n > 50 && lb > 1 ? la / lb : 1;
}

// En az fark yolu: üst üste binen bölgede yukarıdan aşağı, her satırda en fazla 1 piksel sapan dikiş.
// Döndürür: her satır için dikişin sütunu (global x).
export function seamPath(canvas, cov, W, H, B, bx, by, x0, x1) {
  const ow = x1 - x0; const seam = new Float32Array(H).fill((x0 + x1) / 2);
  if (ow < 3) return seam;
  const cost = new Float32Array(ow * H), back = new Int8Array(ow * H);
  for (let y = 0; y < H; y++) for (let i = 0; i < ow; i++) {
    const x = x0 + i, gi = y * W + x, by2 = y - by, bx2 = x - bx;
    let c = 1e4; // ikisi de yoksa yüksek
    if (by2 >= 0 && by2 < B.h && bx2 >= 0 && bx2 < B.w && B.mask[by2 * B.w + bx2] && cov[gi]) {
      const bi = (by2 * B.w + bx2) * 4, ci = gi * 4;
      c = Math.abs(canvas[ci] - B.data[bi]) + Math.abs(canvas[ci + 1] - B.data[bi + 1]) + Math.abs(canvas[ci + 2] - B.data[bi + 2]);
    } else if (cov[gi] || (by2 >= 0 && by2 < B.h && bx2 >= 0 && bx2 < B.w)) c = 2e3;
    // kenarlara yakın dikişten kaçın (geçişe yer kalsın)
    const edge = Math.min(i, ow - 1 - i); if (edge < ow * 0.12) c += (ow * 0.12 - edge) * 6;
    cost[y * ow + i] = c;
  }
  for (let y = 1; y < H; y++) for (let i = 0; i < ow; i++) {
    let bi = i, bc = cost[(y - 1) * ow + i];
    if (i > 0 && cost[(y - 1) * ow + i - 1] < bc) { bc = cost[(y - 1) * ow + i - 1]; bi = i - 1; }
    if (i < ow - 1 && cost[(y - 1) * ow + i + 1] < bc) { bc = cost[(y - 1) * ow + i + 1]; bi = i + 1; }
    cost[y * ow + i] += bc; back[y * ow + i] = bi - i;
  }
  let bi = 0, bc = Infinity;
  for (let i = 0; i < ow; i++) if (cost[(H - 1) * ow + i] < bc) { bc = cost[(H - 1) * ow + i]; bi = i; }
  for (let y = H - 1; y >= 0; y--) { seam[y] = x0 + bi; if (y > 0) bi += back[y * ow + bi]; }
  return seam;
}

// Kapsama haritasından boşluksuz en geniş dikdörtgen (kaba ama hızlı)
export function autoCrop(cov, W, H) {
  const top = new Int32Array(W).fill(H), bot = new Int32Array(W).fill(-1);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) if (cov[y * W + x]) { top[x] = y; break; }
    for (let y = H - 1; y >= 0; y--) if (cov[y * W + x]) { bot[x] = y; break; }
  }
  const okH = x => bot[x] - top[x] + 1;
  let maxH = 0; for (let x = 0; x < W; x++) maxH = Math.max(maxH, okH(x));
  let best = null;
  // farklı eşiklerde sol/sağ sınırı dene, alanı en büyük olanı seç
  for (const th of [0.95, 0.9, 0.85, 0.8, 0.7, 0.6]) {
    let l = 0; while (l < W && okH(l) < maxH * th) l++;
    let r = W - 1; while (r > l && okH(r) < maxH * th) r--;
    if (r <= l) continue;
    let t = 0, b = H - 1;
    for (let x = l; x <= r; x++) { t = Math.max(t, top[x]); b = Math.min(b, bot[x]); }
    if (b <= t) continue;
    const area = (r - l + 1) * (b - t + 1);
    if (!best || area > best.area) best = { x: l, y: t, w: r - l + 1, h: b - t + 1, area };
  }
  return best ? { x: best.x, y: best.y, w: best.w, h: best.h } : { x: 0, y: 0, w: W, h: H };
}

// Ana işlev. imgs: soldan sağa sıralı fotoğraflar. Döndürür: {w,h,data,crop,offsets,scores}
// opts: projection 'cyl'|'flat', crop true/false, maxPx çıktı piksel sınırı, workH eşleme yüksekliği, onProgress(0..1)
export function stitch(imgs, { projection = 'auto', crop = true, maxPx = 16000000, maxH = 3000, workH = 640, hfov = null, exposure = true, onProgress = null } = {}) {
  if (!imgs || imgs.length < 2) throw new Error('Panorama için en az 2 fotoğraf gerekli');
  if (imgs.length > 12) throw new Error('En fazla 12 fotoğraf birleştirilebilir');
  const H0 = Math.min(...imgs.map(i => i.h));
  // 1) eşleme ölçeğinde: hepsini aynı yüksekliğe getir ve izdüş
  const wh = Math.min(workH, H0);
  const small = imgs.map(im => resizeImg(im, im.w * wh / im.h, wh));
  const warpAll = mode => small.map(r => (mode === 'flat' ? flatWarp(r) : cylWarp(r, guessFocal(r.w, r.h, hfov))));
  let work, first = null;
  if (projection === 'auto') {
    // ilk komşu çiftte iki yöntemi de dene, ilintisi yüksek olanı seç
    const wc = warpAll('cyl'), wf = warpAll('flat');
    const mc = matchPair(wc[0], wc[1]), mf = matchPair(wf[0], wf[1]);
    if (mf.score > mc.score + 0.05) { projection = 'flat'; work = wf; first = mf; } else { projection = 'cyl'; work = wc; first = mc; }
  } else work = warpAll(projection);
  const prog = (p) => onProgress && onProgress(Math.min(1, p));
  const pairs = [];
  for (let i = 0; i < work.length - 1; i++) {
    pairs.push(i === 0 && first ? first : matchPair(work[i], work[i + 1]));
    prog(0.1 + 0.4 * (i + 1) / (work.length - 1));
  }
  const weak = pairs.map((p, i) => ({ i, score: p.score })).filter(p => p.score < 0.25);
  // 2) çıktı ölçeği
  const natW = work.reduce((s, w, i) => s + (i < pairs.length ? pairs[i].dx : w.w), 0) * (H0 / wh);
  let outH = Math.min(H0, maxH);
  let scale = outH / wh;
  const area = natW * (H0 / wh) * scale * (outH / H0) * 1.15 * outH;
  if (natW * (outH / H0) * outH * 1.15 > maxPx) { outH = Math.floor(Math.sqrt(maxPx / (natW / H0 * 1.15))); scale = outH / wh; }
  void area;
  const outs = imgs.map(im => {
    const r = resizeImg(im, im.w * outH / im.h, outH);
    return projection === 'flat' ? flatWarp(r) : cylWarp(r, guessFocal(r.w, r.h, hfov));
  });
  prog(0.6);
  // konumlar
  const pos = [{ x: 0, y: 0 }];
  for (let i = 0; i < pairs.length; i++) pos.push({ x: pos[i].x + pairs[i].dx * scale, y: pos[i].y + pairs[i].dy * scale });
  const minY = Math.min(...pos.map(p => p.y)), maxY = Math.max(...pos.map((p, i) => p.y + outs[i].h));
  const W = Math.ceil(Math.max(...pos.map((p, i) => p.x + outs[i].w))), H = Math.ceil(maxY - minY);
  for (const p of pos) { p.x = Math.round(p.x); p.y = Math.round(p.y - minY); }
  // pozlama: komşular arası oran, birikimli, ortalaması 1'e çekilir
  const gains = [1];
  for (let i = 1; i < outs.length; i++) gains.push(exposure ? gains[i - 1] * clampI(meanLumOverlap(outs[i - 1], outs[i], pos[i].x - pos[i - 1].x, pos[i].y - pos[i - 1].y), 0.6, 1.6) : 1);
  const gm = Math.exp(gains.reduce((s, g) => s + Math.log(g), 0) / gains.length);
  for (let i = 0; i < gains.length; i++) gains[i] /= gm;
  // 3) birleştir
  const canvas = new Uint8ClampedArray(W * H * 4), cov = new Uint8Array(W * H);
  for (let i = 0; i < outs.length; i++) {
    const B = outs[i], bx = pos[i].x, by = pos[i].y, g = gains[i];
    let seam = null, F = 0, ovL = 0, ovR = 0;
    if (i > 0) {
      ovL = bx; ovR = Math.min(W, pos[i - 1].x + outs[i - 1].w);
      if (ovR - ovL > 2) { seam = seamPath(canvas, cov, W, H, B, bx, by, ovL, ovR); F = Math.max(6, Math.min((ovR - ovL) * 0.15, 60)); }
    }
    for (let y = 0; y < B.h; y++) {
      const Y = y + by; if (Y < 0 || Y >= H) continue;
      for (let x = 0; x < B.w; x++) {
        const mi = y * B.w + x; if (!B.mask[mi]) continue;
        const X = x + bx; if (X < 0 || X >= W) continue;
        const gi = Y * W + X, o = gi * 4, s = mi * 4;
        const r = Math.min(255, B.data[s] * g), gg = Math.min(255, B.data[s + 1] * g), b = Math.min(255, B.data[s + 2] * g);
        if (!cov[gi]) { canvas[o] = r; canvas[o + 1] = gg; canvas[o + 2] = b; canvas[o + 3] = 255; cov[gi] = 1; continue; }
        let wB = 1;
        if (seam && X < ovR) { const t = (X - seam[Y] + F) / (2 * F); wB = t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); }
        if (wB <= 0) continue;
        canvas[o] = canvas[o] * (1 - wB) + r * wB; canvas[o + 1] = canvas[o + 1] * (1 - wB) + gg * wB; canvas[o + 2] = canvas[o + 2] * (1 - wB) + b * wB;
      }
    }
    prog(0.6 + 0.35 * (i + 1) / outs.length);
  }
  const box = crop ? autoCrop(cov, W, H) : { x: 0, y: 0, w: W, h: H };
  let out = { w: W, h: H, data: canvas };
  if (crop && (box.w < W || box.h < H)) out = cropImg(out, box);
  prog(1);
  return { ...out, crop: box, full: { w: W, h: H }, offsets: pos, scores: pairs.map(p => p.score), weak: weak.map(w => w.i), gains, projection };
}

export function cropImg(img, r) {
  const out = new Uint8ClampedArray(r.w * r.h * 4);
  for (let y = 0; y < r.h; y++) out.set(img.data.subarray(((y + r.y) * img.w + r.x) * 4, ((y + r.y) * img.w + r.x + r.w) * 4), y * r.w * 4);
  return { w: r.w, h: r.h, data: out };
}

// Dosya adlarından çekim sırası tahmini (IMG_1234 < IMG_1235); yoksa verilen sıra
export function orderByName(files) {
  const key = f => String(f.name || '').toLowerCase().replace(/\d+/g, d => d.padStart(10, '0'));
  return files.slice().sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : (a.lastModified || 0) - (b.lastModified || 0)));
}
