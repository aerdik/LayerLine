// Kumlanma (gürültü) giderme motoru. Yapay zeka yok, model yok.
// Yöntem: à-trous dalgacık ayrıştırması (B3 eğrisi) + her katta yumuşak (Wiener benzeri) eşik.
// Gürültü düzeyi fotoğrafın kendisinden ölçülür ve ışığa göre değişir: gece fotoğrafında karanlık yerler
// daha kumludur, aydınlık yerler daha az. Işık (luma) ve renk (kroma) kumlanması ayrı ayrı temizlenir.
// Önce tek tek parlayan "sıcak pikseller" (gece çekiminde kırmızı/beyaz noktalar) ayıklanır.
// DOM gerektirmez; Web Worker'da ve testlerde çalışır.

// B3 eğrisi à-trous katlarında birim beyaz gürültünün ayrıntı katsayısı sapması (Starck).
const LVL = [0.890, 0.201, 0.086, 0.041, 0.020, 0.010, 0.005];
const K5 = [1 / 16, 4 / 16, 6 / 16, 4 / 16, 1 / 16];
const NB = 8; // ışık dilimi sayısı (gürültü eğrisi için)

// Bir katta düzleştirme: 5 dokunuşlu ayrılabilir çekirdek, dokunuşlar arası 2^j boşluk (kenarda yansıtma)
function atrous(src, w, h, step, tmp, dst) {
  const refl = (i, n) => { if (i < 0) i = -i; if (i >= n) i = 2 * n - 2 - i; return i < 0 ? 0 : i >= n ? n - 1 : i; };
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let s = 0;
      if (x >= 2 * step && x < w - 2 * step) { const b = row + x; s = K5[0] * (src[b - 2 * step] + src[b + 2 * step]) + K5[1] * (src[b - step] + src[b + step]) + K5[2] * src[b]; }
      else for (let k = -2; k <= 2; k++) s += K5[k + 2] * src[row + refl(x + k * step, w)];
      tmp[row + x] = s;
    }
  }
  for (let y = 0; y < h; y++) {
    const inner = y >= 2 * step && y < h - 2 * step, row = y * w;
    for (let x = 0; x < w; x++) {
      let s = 0;
      if (inner) { const b = row + x, o1 = step * w, o2 = 2 * o1; s = K5[0] * (tmp[b - o2] + tmp[b + o2]) + K5[1] * (tmp[b - o1] + tmp[b + o1]) + K5[2] * tmp[b]; }
      else for (let k = -2; k <= 2; k++) s += K5[k + 2] * tmp[refl(y + k * step, h) * w + x];
      dst[row + x] = s;
    }
  }
  return dst;
}

// Kaba ışık haritası (gürültü eğrisinden piksel başına düzey okumak için)
function coarseLuma(Y, w, h, tmp) {
  let a = new Float32Array(Y.length), b = new Float32Array(Y.length);
  atrous(Y, w, h, 1, tmp, a); atrous(a, w, h, 2, tmp, b); atrous(b, w, h, 4, tmp, a);
  return a;
}

// Gürültü eğrisi. Ölçü olarak 2x2 Haar köşegen katsayısı kullanılır (x00 - x01 - x10 + x11) / 2:
// düz yüzey, eğim, yatay ve dikey kenarlar (duvar, pencere, kapı) bunu sıfırlar; geriye büyük ölçüde gürültü kalır.
// Fotoğraf 8x8 bloklara bölünür; her blokta 16 katsayının ortancası alınır (köşe ve çapraz desen azınlıkta kalır).
// Her ışık diliminde blokların alt-orta kısmı (%35) alınır; az örnekli dilim komşudan doldurulur,
// tek bir dilim dokuyla dolu olsa bile komşu dilimlerden ve genel düzeyden çok sapamaz.
export function noiseCurve(X, coarse, w, h) {
  const B = 8, bins = Array.from({ length: NB }, () => []), all = [], v = new Float32Array(16);
  for (let by = 0; by + B <= h; by += B) for (let bx = 0; bx + B <= w; bx += B) {
    let k = 0, m = 0;
    for (let y = by; y < by + B; y += 2) for (let x = bx; x < bx + B; x += 2) {
      const i = y * w + x; v[k++] = Math.abs(X[i] - X[i + 1] - X[i + w] + X[i + w + 1]) / 2;
      m += coarse[i];
    }
    v.sort();
    const md = (v[7] + v[8]) / 2, lb = Math.max(0, Math.min(NB - 1, (m / 16 * NB) | 0));
    bins[lb].push(md); all.push(md);
  }
  const corr = 1 / 0.6745 / 0.818; // ortanca -> sapma; blok ortancalarının alt kısmını almanın düzeltmesi
  const pct = (arr, q) => { if (!arr.length) return 0; const a = Float32Array.from(arr).sort(); return a[Math.min(a.length - 1, Math.floor(a.length * q))]; };
  const g = pct(all, 0.35) * corr, floor = pct(all, 0.05) * corr;
  const curve = new Float32Array(NB), ok = new Array(NB).fill(false);
  const minN = Math.max(12, all.length * 0.01);
  for (let b = 0; b < NB; b++) if (bins[b].length >= minN) { curve[b] = pct(bins[b], 0.35) * corr; ok[b] = true; }
  for (let b = 0; b < NB; b++) if (!ok[b]) {
    let best = -1; for (let d = 1; d < NB && best < 0; d++) { if (b - d >= 0 && ok[b - d]) best = b - d; else if (b + d < NB && ok[b + d]) best = b + d; }
    curve[b] = best >= 0 ? curve[best] : g;
  }
  const sm = Float32Array.from(curve);
  for (let b = 0; b < NB; b++) {
    const nb = [b - 1, b + 1].filter(k => k >= 0 && k < NB).map(k => curve[k]);
    sm[b] = Math.max(Math.min(curve[b], 1.6 * Math.max(...nb), 4 * Math.max(g, 1e-4)), floor * 0.5);
  }
  return { curve: sm, global: g };
}

const sigmaAt = (curve, v) => { const t = Math.max(0, Math.min(NB - 1, v * NB - 0.5)), i = Math.floor(t), f = t - i; return curve[i] * (1 - f) + curve[Math.min(NB - 1, i + 1)] * f; };

// Kutu ortalaması (ayrılabilir, kayan toplam, kenarda kırpma)
function boxMean(src, w, h, r, tmp, dst) {
  for (let y = 0; y < h; y++) {
    const row = y * w; let s = 0, c = 0;
    for (let x = 0; x <= Math.min(r, w - 1); x++) { s += src[row + x]; c++; }
    for (let x = 0; x < w; x++) {
      tmp[row + x] = s / c;
      const a = x + r + 1, b = x - r; if (a < w) { s += src[row + a]; c++; } if (b >= 0) { s -= src[row + b]; c--; }
    }
  }
  for (let x = 0; x < w; x++) {
    let s = 0, c = 0;
    for (let y = 0; y <= Math.min(r, h - 1); y++) { s += tmp[y * w + x]; c++; }
    for (let y = 0; y < h; y++) {
      dst[y * w + x] = s / c;
      const a = y + r + 1, b = y - r; if (a < h) { s += tmp[a * w + x]; c++; } if (b >= 0) { s -= tmp[b * w + x]; c--; }
    }
  }
  return dst;
}

// Bir kanalı temizler: her katta yerel Wiener süzgeci (katsayının çevresindeki gücü gürültüyle kıyaslar).
// Gücü gürültüden çok büyük olan kenar ve ayrıntı korunur, gürültü düzeyindeki dalgalanma söner.
// sig: piksel başına gürültü (bu kanal için), kOf(j): o kattaki eşik çarpanı (1 = kuramsal en iyi)
function shrinkChannel(X, w, h, levels, sig, kOf, tmp) {
  const n = w * h, out = new Float32Array(n), D = new Float32Array(n), V = new Float32Array(n);
  let cur = Float32Array.from(X), nxt = new Float32Array(n);
  for (let j = 0; j < levels; j++) {
    atrous(cur, w, h, 1 << j, tmp, nxt);
    const k = kOf(j) * LVL[j];
    for (let i = 0; i < n; i++) { const d = cur[i] - nxt[i]; D[i] = d; V[i] = d * d; }
    if (k <= 0) { for (let i = 0; i < n; i++) out[i] += D[i]; }
    else {
      boxMean(V, w, h, Math.min(7, 2 + j), tmp, V);
      for (let i = 0; i < n; i++) {
        const nv = (k * sig[i]) ** 2, v = V[i];
        out[i] += v > nv ? D[i] * (v - nv) / v : 0;
      }
    }
    const t = cur; cur = nxt; nxt = t;
  }
  for (let i = 0; i < n; i++) out[i] += cur[i];
  return out;
}

// Sıcak pikseller: komşularının hepsinden belirgin şekilde parlak tek pikseller (uzun pozlamada kırmızı/beyaz noktalar).
// Koyu tek noktalara dokunulmaz: uzaktaki kuş, anten ucu gibi gerçek ayrıntı olabilir.
// Yerine komşuların ortancası konur (her kanal ayrı). Döndürülen: düzeltilen piksel sayısı.
export function fixHotPixels(img, sigmaGlobal = 0.02) {
  const { width: w, height: h, data } = img; let fixed = 0;
  if (w < 3 || h < 3) return 0;
  const thr = Math.max(0.2, 6 * sigmaGlobal) * 255;
  const Y = new Float32Array(w * h);
  for (let i = 0, p = 0; i < w * h; i++, p += 4) Y[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  const nb = new Float32Array(8), idx = [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1];
  const marks = [];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, v = Y[i]; let mx = -1e9;
    for (let k = 0; k < 8; k++) { const u = Y[i + idx[k]]; if (u > mx) mx = u; }
    if (v > mx + thr) marks.push(i);
  }
  for (const i of marks) {
    const p = i * 4;
    for (let c = 0; c < 3; c++) {
      for (let k = 0; k < 8; k++) nb[k] = data[(i + idx[k]) * 4 + c];
      nb.sort(); data[p + c] = (nb[3] + nb[4]) / 2;
    }
    fixed++;
  }
  return fixed;
}

// Ana işlev. Ayarlar 0-1 arası:
//  luma: ışık kumlanması gücü, chroma: renk kumlanması gücü, detail: ince ayrıntıyı koru,
//  grain: doğal doku (silinen kumlanmanın küçük bir kısmını geri koyar, plastik görünmesin), hot: sıcak piksel temizliği
export function denoiseImage(img, { luma = 0.5, chroma = 0.6, detail = 0.5, grain = 0.1, hot = true } = {}) {
  const { width: w, height: h } = img, n = w * h;
  const out = { width: w, height: h, data: new Uint8ClampedArray(img.data) };
  if (w < 4 || h < 4 || (luma <= 0 && chroma <= 0 && !hot)) return out;
  const tmp = new Float32Array(n);
  const d = out.data;
  const Y = new Float32Array(n), Cb = new Float32Array(n), Cr = new Float32Array(n);
  const toYCC = () => { for (let i = 0, p = 0; i < n; i++, p += 4) { const r = d[p] / 255, g = d[p + 1] / 255, b = d[p + 2] / 255, y = 0.299 * r + 0.587 * g + 0.114 * b; Y[i] = y; Cb[i] = b - y; Cr[i] = r - y; } };
  toYCC();
  let coarse = coarseLuma(Y, w, h, tmp);
  const nY = noiseCurve(Y, coarse, w, h);
  let stats = { sigma: nY.global, curve: Array.from(nY.curve), hot: 0 };
  if (hot) {
    const fixed = fixHotPixels(out, nY.global);
    stats.hot = fixed;
    if (fixed) { toYCC(); }
  }
  const sig = new Float32Array(n);
  // ışık kumlanması
  let Y2 = Y;
  if (luma > 0) {
    for (let i = 0; i < n; i++) sig[i] = sigmaAt(nY.curve, coarse[i]);
    const s = Math.sqrt(luma * 3), keepFine = 1 - 0.55 * detail; // ayrıntıyı koru: en ince iki kattaki eşiği düşürür
    Y2 = shrinkChannel(Y, w, h, 5, sig, j => s * (j === 0 ? keepFine : j === 1 ? (1 + keepFine) / 2 : 1) * (j >= 3 ? 0.8 : 1), tmp);
    if (grain > 0) for (let i = 0; i < n; i++) Y2[i] += grain * 0.5 * (Y[i] - Y2[i]);
  }
  // renk kumlanması: gürültü eğrisi her renk kanalı için ayrı ölçülür; lekeler iri olduğu için 6 kat
  let Cb2 = Cb, Cr2 = Cr;
  if (chroma > 0) {
    const s = Math.sqrt(chroma * 3), kc = j => s * (j < 2 ? 1 : j < 4 ? 1.3 : 1.6);
    const nB = noiseCurve(Cb, coarse, w, h);
    for (let i = 0; i < n; i++) sig[i] = Math.max(1e-4, sigmaAt(nB.curve, coarse[i]));
    Cb2 = shrinkChannel(Cb, w, h, 6, sig, kc, tmp);
    const nR = noiseCurve(Cr, coarse, w, h);
    for (let i = 0; i < n; i++) sig[i] = Math.max(1e-4, sigmaAt(nR.curve, coarse[i]));
    Cr2 = shrinkChannel(Cr, w, h, 6, sig, kc, tmp);
    stats.chroma = [nB.global, nR.global];
  }
  coarse = null;
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const y = Y2[i], r = y + Cr2[i], b = y + Cb2[i], g = (y - 0.299 * r - 0.114 * b) / 0.587;
    d[p] = r * 255; d[p + 1] = g * 255; d[p + 2] = b * 255;
  }
  out.stats = stats;
  return out;
}

// Yalnızca ölçüm: fotoğrafın ne kadar kumlu olduğunu söyler (0-255 ölçeğinde ortalama sapma)
export function measureNoise(img) {
  const { width: w, height: h, data } = img, n = w * h;
  if (w < 8 || h < 8) return { sigma: 0, level: 'yok' };
  const Y = new Float32Array(n), tmp = new Float32Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) Y[i] = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) / 255;
  const c = coarseLuma(Y, w, h, tmp), { curve, global } = noiseCurve(Y, c, w, h);
  const worst = Math.max(...curve) * 255, s = global * 255;
  return { sigma: s, worst, level: worst < 2 ? 'çok az' : worst < 4.5 ? 'az' : worst < 9 ? 'orta' : 'çok' };
}
