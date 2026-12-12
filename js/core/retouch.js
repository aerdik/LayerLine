// Ürün, yemek ve kişi araçları: cilt rötuşu (frekans ayırma), parlama azaltma, moire giderme,
// sıvılaştırma (yer değiştirme alanı) ve ekran değiştirme (perspektifli yerleştirme).
// Hepsi yapay zekasız, klasik görüntü işleme; girdi ve çıktı {width, height, data} biçiminde.
import { gaussBlur } from './develop.js';
import { clamp } from './util.js';

const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const copy = img => ({ width: img.width, height: img.height, data: new Uint8ClampedArray(img.data) });
function planes(img) {
  const n = img.width * img.height, R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n), d = img.data;
  for (let i = 0, p = 0; i < n; i++, p += 4) { R[i] = d[p] / 255; G[i] = d[p + 1] / 255; B[i] = d[p + 2] / 255; }
  return [R, G, B];
}
function fromPlanes(img, R, G, B) {
  const out = copy(img), d = out.data;
  for (let i = 0, p = 0; i < R.length; i++, p += 4) { d[p] = R[i] * 255; d[p + 1] = G[i] * 255; d[p + 2] = B[i] * 255; }
  return out;
}

// ——— Cilt alanı: YCbCr aralığı, yumuşak kenarlı ———
export function skinMask(img) {
  const { width: w, height: h, data } = img, n = w * h, m = new Float32Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const y = 0.299 * r + 0.587 * g + 0.114 * b, cb = 128 - 0.1687 * r - 0.3313 * g + 0.5 * b, cr = 128 + 0.5 * r - 0.4187 * g - 0.0813 * b;
    const a = smooth(70, 82, cb) * (1 - smooth(122, 134, cb)) * smooth(130, 140, cr) * (1 - smooth(170, 182, cr)) * smooth(35, 70, y) * (r > b ? 1 : 0.3);
    m[i] = a;
  }
  return gaussBlur(m, w, h, Math.max(1, Math.min(w, h) / 300));
}

// ——— Cilt rötuşu: frekans ayırma. Doku (yüksek frekans) korunur, ton (düşük frekans) yumuşatılır,
// orta boy koyu lekeler çevresiyle doldurulur. o.mask verilirse yalnızca orası.
export function skinRetouch(img, o = {}) {
  const { width: w, height: h } = img, n = w * h;
  const amt = (o.amount ?? 100) / 100, sm = (o.smooth ?? 50) / 100, bl = (o.blemish ?? 60) / 100, tx = (o.texture ?? 70) / 100, tone = (o.tone ?? 30) / 100;
  let M;
  if (o.mask) { M = new Float32Array(n); for (let i = 0; i < n; i++) M[i] = o.mask[i] ? 1 : 0; M = gaussBlur(M, w, h, Math.max(1, Math.min(w, h) / 250)); }
  else M = skinMask(img);
  let any = 0; for (let i = 0; i < n; i += 7) if (M[i] > 0.2) { any = 1; break; }
  if (!any) { const out = copy(img); out.note = 'noskin'; return out; }
  const S = Math.max(w, h) / 1000, r = Math.max(1.5, 3 * S);
  const P = planes(img), out = [];
  // leke haritası: orta frekansta koyu tepecikler
  const Y = new Float32Array(n); for (let i = 0; i < n; i++) Y[i] = 0.299 * P[0][i] + 0.587 * P[1][i] + 0.114 * P[2][i];
  const yA = gaussBlur(Y, w, h, r * 0.6), yB = gaussBlur(Y, w, h, r * 4);
  const spot = new Float32Array(n);
  for (let i = 0; i < n; i++) spot[i] = smooth(0.012, 0.05, yB[i] - yA[i]) * bl;
  const spotS = gaussBlur(spot, w, h, r * 0.8);
  // kenar haritası: göz, kaş, dudak çizgileri yumuşamasın
  const edge = new Float32Array(n);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; edge[i] = smooth(0.03, 0.12, Math.hypot(yA[i + 1] - yA[i - 1], yA[i + w] - yA[i - w])); }
  const edgeS = gaussBlur(edge, w, h, r);
  // ortalama cilt rengi (ton eşitleme için)
  const mean = [0, 0, 0]; let ws = 0;
  for (let i = 0; i < n; i += 3) { const k = M[i]; if (k > 0.4) { mean[0] += P[0][i] * k; mean[1] += P[1][i] * k; mean[2] += P[2][i] * k; ws += k; } }
  for (let c = 0; c < 3; c++) mean[c] = ws ? mean[c] / ws : 0.6;
  const my = 0.299 * mean[0] + 0.587 * mean[1] + 0.114 * mean[2];
  for (let c = 0; c < 3; c++) {
    const I = P[c], low = gaussBlur(I, w, h, r), lowBig = gaussBlur(I, w, h, r * 4), o2 = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const hi = I[i] - low[i];
      const s = sm * (1 - edgeS[i] * 0.85);
      let lo = low[i] + (lowBig[i] - low[i]) * s;
      // ton eşitleme: kızarıklık ve lekeli ton ortalama cilt rengine yaklaşır (parlaklık korunur)
      if (tone > 0) { const target = mean[c] * (yB[i] / Math.max(0.05, my)); lo += (target - lo) * tone * 0.35; }
      let v = lo + hi * (0.35 + 0.65 * tx);
      v += (lowBig[i] - v) * spotS[i];
      const k = M[i] * amt;
      o2[i] = clamp(I[i] + (v - I[i]) * k, 0, 1);
    }
    out.push(o2);
  }
  const res = fromPlanes(img, out[0], out[1], out[2]); res.note = 'ok';
  return res;
}

// ——— Parlama azaltma: yemek, cam ve metalde beyaza patlamış yansımalar.
// Parlak, renksiz ve çevresinden belirgin açık bölgeler bulunur; renk çevreden alınır, parlaklık bastırılır.
export function glareReduce(img, o = {}) {
  const { width: w, height: h, data } = img, n = w * h;
  const amt = (o.amount ?? 70) / 100, sens = (o.sens ?? 50) / 100;
  const S = Math.max(w, h) / 1000, R = Math.max(3, 14 * S);
  const V = new Float32Array(n), sat = new Float32Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) { const mx = Math.max(data[p], data[p + 1], data[p + 2]) / 255, mn = Math.min(data[p], data[p + 1], data[p + 2]) / 255; V[i] = mx; sat[i] = mx > 0 ? (mx - mn) / mx : 0; }
  const Vb = gaussBlur(V, w, h, R * 3); // yerel tepe: çevresinden belirgin açık
  const lo = 0.92 - sens * 0.17;
  let m = new Float32Array(n), cnt = 0;
  for (let i = 0; i < n; i++) { const s = smooth(lo, lo + 0.07, V[i]) * (1 - smooth(0.1, 0.3, sat[i])) * smooth(0.02, 0.08 - sens * 0.03, V[i] - Vb[i]); m[i] = s; if (s > 0.3) cnt++; }
  if (cnt < n * 0.0002) { const out = copy(img); out.note = 'noglare'; return out; }
  m = gaussBlur(m, w, h, Math.max(1, R * 0.25));
  for (let i = 0; i < n; i++) m[i] = clamp(m[i] * 1.6, 0, 1);
  // çevre rengi: maskesiz piksellerin ağırlıklı bulanığı
  const P = planes(img), keep = new Float32Array(n); for (let i = 0; i < n; i++) keep[i] = 1 - m[i];
  const kb = gaussBlur(keep, w, h, R * 2.5), surround = [];
  for (let c = 0; c < 3; c++) { const t = new Float32Array(n); for (let i = 0; i < n; i++) t[i] = P[c][i] * keep[i]; const tb = gaussBlur(t, w, h, R * 2.5); for (let i = 0; i < n; i++) tb[i] = kb[i] > 1e-3 ? tb[i] / kb[i] : P[c][i]; surround.push(tb); }
  const out = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  for (let i = 0; i < n; i++) {
    const k = m[i] * amt;
    if (k <= 0.001) { out[0][i] = P[0][i]; out[1][i] = P[1][i]; out[2][i] = P[2][i]; continue; }
    const sv = Math.max(surround[0][i], surround[1][i], surround[2][i]);
    const target = sv + (V[i] - sv) * 0.3; // yansımanın izi hafifçe kalır, tamamen silinmez
    const sc = sv > 1e-3 ? target / sv : 1;
    for (let c = 0; c < 3; c++) out[c][i] = clamp(P[c][i] + (surround[c][i] * sc - P[c][i]) * k, 0, 1);
  }
  const res = fromPlanes(img, out[0], out[1], out[2]); res.note = 'ok';
  return res;
}

// ——— Moire giderme: ekran, kumaş ve çatı desenlerindeki dalgalanma.
// Renk moiresi: yüksek frekanslı renk dalgası olan yerlerde renk kanalları güçlü bulanıklaştırılır.
// Işık moiresi: ince ve düzenli desen enerjisinin yüksek olduğu yerlerde hafif yumuşatma.
export function moireRemove(img, o = {}) {
  const { width: w, height: h, data } = img, n = w * h;
  const ca = (o.chroma ?? 80) / 100, la = (o.luma ?? 30) / 100;
  const S = Math.max(w, h) / 1000, r = Math.max(1.5, 2.5 * S);
  const Y = new Float32Array(n), Cb = new Float32Array(n), Cr = new Float32Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) { const R = data[p] / 255, G = data[p + 1] / 255, B = data[p + 2] / 255; Y[i] = 0.299 * R + 0.587 * G + 0.114 * B; Cb[i] = B - Y[i]; Cr[i] = R - Y[i]; }
  const cbS = gaussBlur(Cb, w, h, r), crS = gaussBlur(Cr, w, h, r), cbB = gaussBlur(Cb, w, h, r * 4), crB = gaussBlur(Cr, w, h, r * 4);
  const e = new Float32Array(n); for (let i = 0; i < n; i++) e[i] = Math.abs(Cb[i] - cbS[i]) + Math.abs(Cr[i] - crS[i]) + 0.6 * (Math.abs(cbS[i] - cbB[i]) + Math.abs(crS[i] - crB[i]));
  const eS = gaussBlur(e, w, h, r * 3);
  const yS = gaussBlur(Y, w, h, Math.max(1, r * 0.6)), yB = gaussBlur(Y, w, h, r * 3);
  const hf = new Float32Array(n), mf = new Float32Array(n);
  for (let i = 0; i < n; i++) { hf[i] = Math.abs(Y[i] - yS[i]); mf[i] = Math.abs(yS[i] - yB[i]); }
  const hfS = gaussBlur(hf, w, h, r * 3), mfS = gaussBlur(mf, w, h, r * 3);
  const out = copy(img), d = out.data;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const kc = smooth(0.02, 0.07, eS[i]) * ca;
    const cb = Cb[i] + (cbB[i] - Cb[i]) * kc, cr = Cr[i] + (crB[i] - Cr[i]) * kc;
    // düzenli ince desen: yüksek frekans enerjisi orta frekansa göre baskın, ama tek bir sert kenar değil
    const kl = smooth(0.015, 0.05, hfS[i]) * smooth(0.6, 1.4, hfS[i] / Math.max(1e-3, mfS[i])) * la;
    const y = Y[i] + (yS[i] - Y[i]) * kl;
    const R = y + cr, B = y + cb, G = (y - 0.299 * R - 0.114 * B) / 0.587;
    d[p] = clamp(R, 0, 1) * 255; d[p + 1] = clamp(G, 0, 1) * 255; d[p + 2] = clamp(B, 0, 1) * 255;
  }
  return out;
}

// ——— Sıvılaştırma: yer değiştirme alanı. Alan, görüntü genişliğine/yüksekliğine göre oran olarak tutulur;
// böylece önizlemede çizilen alan tam çözünürlükte de aynen uygulanır. out(p) = img(p + u(p)).
export function newField(w, h) { return { w, h, dx: new Float32Array(w * h), dy: new Float32Array(w * h) }; }
// Fırça darbesi: mode push | bloat | pinch | twirl | restore; (x,y) ve (vx,vy) alan pikseli cinsinden
export function liquifyDab(F, x, y, vx, vy, radius, mode = 'push', strength = 0.5) {
  const { w, h, dx, dy } = F, r2 = radius * radius;
  const x0 = Math.max(0, Math.floor(x - radius)), x1 = Math.min(w - 1, Math.ceil(x + radius)), y0 = Math.max(0, Math.floor(y - radius)), y1 = Math.min(h - 1, Math.ceil(y + radius));
  // itme için kaynak alanın yerel kopyası (kaydırarak örnekleme, birikmiş alan da taşınsın)
  let src = null, cx0 = 0, cy0 = 0, cw = 0, ch = 0;
  if (mode === 'push') {
    const m = Math.ceil(Math.hypot(vx, vy)) + 2;
    cx0 = Math.max(0, x0 - m); cy0 = Math.max(0, y0 - m); cw = Math.min(w - 1, x1 + m) - cx0 + 1; ch = Math.min(h - 1, y1 + m) - cy0 + 1;
    src = { dx: new Float32Array(cw * ch), dy: new Float32Array(cw * ch) };
    for (let yy = 0; yy < ch; yy++) { const o = (cy0 + yy) * w + cx0; src.dx.set(dx.subarray(o, o + cw), yy * cw); src.dy.set(dy.subarray(o, o + cw), yy * cw); }
  }
  for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
    const ddx = xx - x, ddy = yy - y, d2 = ddx * ddx + ddy * ddy; if (d2 > r2) continue;
    const f = Math.pow(1 - d2 / r2, 2) * strength, i = yy * w + xx;
    if (mode === 'push') {
      // içerik fırçayla birlikte gitsin: yeni u(p) = u(p - v f) - v f
      const sx = clamp(xx - vx * f, cx0, cx0 + cw - 1) - cx0, sy = clamp(yy - vy * f, cy0, cy0 + ch - 1) - cy0;
      const ix = sx | 0, iy = sy | 0, tx = sx - ix, ty = sy - iy, ix1 = Math.min(cw - 1, ix + 1), iy1 = Math.min(ch - 1, iy + 1);
      const s = (a) => (a[iy * cw + ix] * (1 - tx) + a[iy * cw + ix1] * tx) * (1 - ty) + (a[iy1 * cw + ix] * (1 - tx) + a[iy1 * cw + ix1] * tx) * ty;
      dx[i] = s(src.dx) - vx * f / w; dy[i] = s(src.dy) - vy * f / h;
    } else if (mode === 'bloat' || mode === 'pinch') {
      const sg = mode === 'bloat' ? -1 : 1, k = 0.12 * f * sg;
      dx[i] += ddx * k / w; dy[i] += ddy * k / h;
    } else if (mode === 'twirl') {
      const k = 0.08 * f; dx[i] += -ddy * k / w; dy[i] += ddx * k / h;
    } else if (mode === 'restore') { dx[i] *= 1 - f; dy[i] *= 1 - f; }
  }
}
export function fieldIsEmpty(F) { for (let i = 0; i < F.dx.length; i++) if (F.dx[i] || F.dy[i]) return false; return true; }
export function warpField(img, F) {
  const { width: W, height: H, data } = img, out = copy(img), d = out.data;
  const sx = (F.w - 1) / Math.max(1, W - 1), sy = (F.h - 1) / Math.max(1, H - 1);
  for (let y = 0; y < H; y++) {
    const fy = y * sy, iy = Math.min(F.h - 2, fy | 0), ty = F.h > 1 ? fy - iy : 0;
    for (let x = 0; x < W; x++) {
      const fx = x * sx, ix = Math.min(F.w - 2, fx | 0), tx = F.w > 1 ? fx - ix : 0;
      const a = iy * F.w + ix, b = a + 1, c = a + F.w, e = c + 1;
      const ux = ((F.dx[a] * (1 - tx) + F.dx[b] * tx) * (1 - ty) + (F.dx[c] * (1 - tx) + F.dx[e] * tx) * ty) * W;
      const uy = ((F.dy[a] * (1 - tx) + F.dy[b] * tx) * (1 - ty) + (F.dy[c] * (1 - tx) + F.dy[e] * tx) * ty) * H;
      if (!ux && !uy) continue;
      const px = clamp(x + ux, 0, W - 1), py = clamp(y + uy, 0, H - 1);
      const x0 = px | 0, y0 = py | 0, x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1), qx = px - x0, qy = py - y0;
      const di = (y * W + x) * 4, i00 = (y0 * W + x0) * 4, i10 = (y0 * W + x1) * 4, i01 = (y1 * W + x0) * 4, i11 = (y1 * W + x1) * 4;
      for (let k = 0; k < 4; k++) d[di + k] = (data[i00 + k] * (1 - qx) + data[i10 + k] * qx) * (1 - qy) + (data[i01 + k] * (1 - qx) + data[i11 + k] * qx) * qy;
    }
  }
  return out;
}

// ——— Ekran değiştirme: perspektif (homografi) ile görseli dört köşeye yerleştirme ———
// Kare [0,1]² → dörtgen eşlemesi; köşe sırası: sol üst, sağ üst, sağ alt, sol alt
export function homography(q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = den ? (dx3 * dy2 - dx2 * dy3) / den : 0, hh = den ? (dx1 * dy3 - dx3 * dy1) / den : 0;
  return [x1 - x0 + g * x1, x3 - x0 + hh * x3, x0, y1 - y0 + g * y1, y3 - y0 + hh * y3, y0, g, hh, 1];
}
export function invert3(m) {
  const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
  if (!det) return null; const k = 1 / det;
  return [A * k, -(b * i - c * h) * k, (b * f - c * e) * k, B * k, (a * i - c * g) * k, -(a * f - c * d) * k, C * k, -(a * h - b * g) * k, (a * e - b * d) * k];
}
export function mapPt(m, x, y) { const z = m[6] * x + m[7] * y + m[8]; return [(m[0] * x + m[1] * y + m[2]) / z, (m[3] * x + m[4] * y + m[5]) / z]; }
// Ekran için kendiliğinden köşe önerisi: fotoğraftaki en büyük koyu ve düz dörtgen bölge
export function guessScreen(img) {
  const { width: w, height: h, data } = img, n = w * h;
  const Y = new Float32Array(n); for (let i = 0, p = 0; i < n; i++, p += 4) Y[i] = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) / 255;
  const B = gaussBlur(Y, w, h, 2); const v = new Float32Array(n); for (let i = 0; i < n; i++) v[i] = Math.abs(Y[i] - B[i]);
  const vb = gaussBlur(v, w, h, 3);
  const dark = new Uint8Array(n); for (let i = 0; i < n; i++) dark[i] = B[i] < 0.22 && vb[i] < 0.025 ? 1 : 0;
  // en büyük bağlı bileşen
  const lab = new Int32Array(n), stack = []; let best = null, id = 0;
  for (let s = 0; s < n; s++) {
    if (!dark[s] || lab[s]) continue; id++; let cnt = 0, minS = 1e9, maxS = -1e9, minD = 1e9, maxD = -1e9; const c = { tl: 0, tr: 0, br: 0, bl: 0 };
    stack.push(s); lab[s] = id;
    while (stack.length) {
      const i = stack.pop(), x = i % w, y = (i / w) | 0; cnt++;
      if (x + y < minS) { minS = x + y; c.tl = i; } if (x + y > maxS) { maxS = x + y; c.br = i; } if (x - y > maxD) { maxD = x - y; c.tr = i; } if (x - y < minD) { minD = x - y; c.bl = i; }
      for (const j of [i - 1, i + 1, i - w, i + w]) { if (j < 0 || j >= n || lab[j] || !dark[j]) continue; if ((j === i - 1 && x === 0) || (j === i + 1 && x === w - 1)) continue; lab[j] = id; stack.push(j); }
    }
    if (!best || cnt > best.cnt) best = { cnt, c };
  }
  if (!best || best.cnt < n * 0.02) return null;
  const pt = i => [(i % w) / w, ((i / w) | 0) / h];
  const q = [pt(best.c.tl), pt(best.c.tr), pt(best.c.br), pt(best.c.bl)];
  // dörtgen alanı bileşene yakın değilse (düzensiz leke) öneri yok
  const area = Math.abs((q[0][0] * q[1][1] - q[1][0] * q[0][1]) + (q[1][0] * q[2][1] - q[2][0] * q[1][1]) + (q[2][0] * q[3][1] - q[3][0] * q[2][1]) + (q[3][0] * q[0][1] - q[0][0] * q[3][1])) / 2;
  if (best.cnt / n < area * 0.7) return null;
  return q;
}
// img: arka plan, scr: yerleştirilecek görsel, quad: oransal köşeler (0..1), o.glass: cam yansıması, o.fit: 'cover' | 'contain'
export function placeScreen(img, scr, quad, o = {}) {
  const { width: W, height: H, data } = img, out = copy(img), d = out.data;
  if (!scr || !quad) return out;
  const q = quad.map(([x, y]) => [x * W, y * H]);
  const Hm = homography(q), Hi = invert3(Hm); if (!Hi) return out;
  const glass = (o.glass ?? 30) / 100, dim = (o.dim ?? 10) / 100, cover = o.fit !== 'contain';
  // ekran oranı: dörtgenin kenar uzunluklarından
  const qw = (Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) + Math.hypot(q[2][0] - q[3][0], q[2][1] - q[3][1])) / 2;
  const qh = (Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]) + Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1])) / 2;
  const sw = scr.width, sh = scr.height, ra = (qw / Math.max(1, qh)) / (sw / sh);
  let u0 = 0, v0 = 0, us = 1, vs = 1; // görsel içi kırpma (cover) ya da boşluk (contain)
  if (cover) { if (ra > 1) { vs = 1 / ra; v0 = (1 - vs) / 2; } else { us = ra; u0 = (1 - us) / 2; } }
  else { if (ra > 1) { us = ra; u0 = (1 - us) / 2; } else { vs = 1 / ra; v0 = (1 - vs) / 2; } }
  const xs = q.map(p => p[0]), ys = q.map(p => p[1]);
  const bx0 = Math.max(0, Math.floor(Math.min(...xs)) - 1), bx1 = Math.min(W - 1, Math.ceil(Math.max(...xs)) + 1), by0 = Math.max(0, Math.floor(Math.min(...ys)) - 1), by1 = Math.min(H - 1, Math.ceil(Math.max(...ys)) + 1);
  const SS = [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]; // kenarlarda yumuşak geçiş için alt örnekleme
  for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
    let cov = 0, r = 0, g = 0, b = 0, uu = 0, vv = 0;
    for (const [ox, oy] of SS) {
      const [u, v] = mapPt(Hi, x + ox, y + oy);
      if (u < 0 || u > 1 || v < 0 || v > 1) continue;
      cov++; uu += u; vv += v;
      const su = u0 + u * us, sv = v0 + v * vs;
      if (su < 0 || su > 1 || sv < 0 || sv > 1) continue; // contain: siyah boşluk
      const fx = su * (sw - 1), fy = sv * (sh - 1), x0 = fx | 0, y0 = fy | 0, x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
      const s = scr.data, i00 = (y0 * sw + x0) * 4, i10 = (y0 * sw + x1) * 4, i01 = (y1 * sw + x0) * 4, i11 = (y1 * sw + x1) * 4;
      r += (s[i00] * (1 - tx) + s[i10] * tx) * (1 - ty) + (s[i01] * (1 - tx) + s[i11] * tx) * ty;
      g += (s[i00 + 1] * (1 - tx) + s[i10 + 1] * tx) * (1 - ty) + (s[i01 + 1] * (1 - tx) + s[i11 + 1] * tx) * ty;
      b += (s[i00 + 2] * (1 - tx) + s[i10 + 2] * tx) * (1 - ty) + (s[i01 + 2] * (1 - tx) + s[i11 + 2] * tx) * ty;
    }
    if (!cov) continue;
    const a = cov / SS.length, k = 1 / cov; r *= k; g *= k; b *= k; uu *= k; vv *= k;
    // cam: sol üstten sağ alta yumuşak çapraz yansıma; ekran ışığı ortama göre hafif kısılır
    const refl = glass * 0.22 * smooth(0, 0.5, 1 - Math.abs((uu + vv) * 0.5 - 0.35) * 2.2);
    const p = (y * W + x) * 4, kk = 1 - dim * 0.35;
    const cr = r * kk + (255 - r * kk) * refl, cg = g * kk + (255 - g * kk) * refl, cb = b * kk + (255 - b * kk) * refl;
    d[p] = data[p] + (cr - data[p]) * a; d[p + 1] = data[p + 1] + (cg - data[p + 1]) * a; d[p + 2] = data[p + 2] + (cb - data[p + 2]) * a;
  }
  return out;
}
