// HDR motoru. İki iş yapar:
// 1) Çok çekim: farklı pozlamalı fotoğrafları hizalar, birbirine göre ışık eşlemesi çıkarır (histogram eşleme),
//    hareket eden şeyleri (insan, araba, perde, yaprak) bulup yalnız tek çekimden alır (hayalet kalmaz),
//    pencere ve parlak yerlerde karanlık çekimi, gölgede aydınlık çekimi öne çıkarır, sonra pozlama birleştirme
//    (Mertens) ile Laplace piramidinde karıştırır. Ton eşleme yok: sonuç doğal görünür, hale yapmaz.
// 2) Tek fotoğraf: aynı fotoğraftan doğrusal ışıkta sanal pozlamalar üretip aynı yolla birleştirir; gölgeler açılır,
//    parlak yerler yumuşar, yerel ayrıntı korunur. Yanık (tamamen beyaz) yerler geri gelmez; bunun için çekim eklenir.
import { clamp } from './util.js';
import { blur5, gaussPyr, gray, sameSize, cropFor, blendWeighted, alignShift, shiftImage } from './stack.js';

const S2L = new Float32Array(256);
for (let i = 0; i < 256; i++) { const v = i / 255; S2L[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
const lin2s = v => (v <= 0 ? 0 : v >= 1 ? 255 : 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Fotoğrafın ortalama doğrusal parlaklığı (seyrek örnekle)
export function meanLight(img) {
  const d = img.data, n = img.width * img.height, step = Math.max(1, Math.floor(n / 40000)); let s = 0, c = 0;
  for (let i = 0; i < n; i += step) { const p = i * 4; s += 0.2126 * S2L[d[p]] + 0.7152 * S2L[d[p + 1]] + 0.0722 * S2L[d[p + 2]]; c++; }
  return c ? s / c : 0;
}

// src'nin değerlerini ref'in pozlamasına çeviren tablo (kanal başına 256 giriş, 0..1). İki adım:
// 1) Model: doğrusal ışıkta tek bir kazanç (iki çekim arasındaki durak farkı), kararlı piksellerin ortancasından.
// 2) Düzeltme: kameranın ton eğrisi saf kazanç değildir; modele uyan piksellerin ortak histogramından her değer
//    için ref'teki ortanca alınır. Modele hiç uymayan pikseller (geçen insan, araba) bu adıma girmez; böylece
//    yalnız hareketli şeyin oluşturduğu renkler tabloyu kendine uydurup hareketi gizleyemez.
//    Boş kalan değerlerde düzeltme komşulardan doldurulur, en sonda tablo tekdüze yapılır.
export function exposureLut(src, ref) {
  const n = src.width * src.height, step = Math.max(1, Math.floor(n / 400000)), sd = src.data, rd = ref.data;
  const sstep = Math.max(1, Math.floor(n / 60000)), ratios = new Float32Array(Math.ceil(n / sstep) * 3); let nr = 0;
  for (let i = 0; i < n; i += sstep) {
    const p = i * 4;
    for (let c = 0; c < 3; c++) { const a = sd[p + c], b = rd[p + c]; if (a > 12 && a < 240 && b > 12 && b < 240) ratios[nr++] = Math.log(S2L[b] / S2L[a]); }
  }
  const rs = ratios.subarray(0, nr).sort();
  const gain = nr ? Math.exp(rs[nr >> 1]) : 1;
  const model = new Float32Array(256); for (let v = 0; v < 256; v++) model[v] = lin2s(S2L[v] * gain) / 255;
  // modele uzaklık: tipik uzaklığın birkaç katından fazlası hareket sayılır
  const res = new Float32Array(Math.ceil(n / sstep) * 3); let ns = 0;
  for (let i = 0; i < n; i += sstep) { const p = i * 4; for (let c = 0; c < 3; c++) res[ns++] = Math.abs(model[sd[p + c]] - rd[p + c] / 255); }
  const rr = res.subarray(0, ns).sort();
  const T = Math.max(0.06, (rr[ns >> 1] || 0) * 4);
  // bir pikselin herhangi bir kanalı modelden çok uzaksa piksel bütünüyle dışarıda kalır (hareket piksel olarak olur)
  const ok = new Uint8Array(n);
  for (let i = 0; i < n; i += step) { const p = i * 4; let m = 0; for (let c = 0; c < 3; c++) m = Math.max(m, Math.abs(model[sd[p + c]] - rd[p + c] / 255)); ok[i] = m <= T ? 1 : 0; }
  const out = [], J = new Uint32Array(65536);
  for (let c = 0; c < 3; c++) {
    J.fill(0);
    for (let i = 0; i < n; i += step) if (ok[i]) { const p = i * 4 + c; J[sd[p] * 256 + rd[p]]++; }
    const cor = new Float64Array(256), cnt = new Float64Array(256);
    for (let v = 0; v < 256; v++) {
      let tot = 0; const row = v * 256; for (let u = 0; u < 256; u++) tot += J[row + u];
      cnt[v] = tot; if (tot < 3) { cnt[v] = 0; continue; }
      let acc = 0, u = 0; for (; u < 256; u++) { acc += J[row + u]; if (acc >= tot / 2) break; }
      const before = acc - J[row + u], f = J[row + u] ? (tot / 2 - before) / J[row + u] : 0.5;
      cor[v] = (u - 0.5 + f) / 255 - model[v];
    }
    const has = []; for (let v = 0; v < 256; v++) if (cnt[v] > 0) has.push(v);
    const lut = new Float32Array(256);
    for (let v = 0; v < 256; v++) {
      let r = 0;
      if (cnt[v] > 0) r = cor[v];
      else if (has.length) {
        let a = -1, b = -1; for (const q of has) { if (q < v) a = q; else { b = q; break; } }
        r = a < 0 ? cor[b] : b < 0 ? cor[a] : cor[a] + (cor[b] - cor[a]) * (v - a) / (b - a);
      }
      lut[v] = clamp(model[v] + r, 0, 1);
    }
    // tekdüze yap (ağırlıklı havuzlama)
    const val = [], wt = [], len = [];
    for (let v = 0; v < 256; v++) {
      val.push(lut[v]); wt.push(cnt[v] + 0.5); len.push(1);
      while (val.length > 1 && val[val.length - 2] > val[val.length - 1]) {
        const w2 = wt.pop(), v2 = val.pop(), l2 = len.pop(), k = val.length - 1;
        val[k] = (val[k] * wt[k] + v2 * w2) / (wt[k] + w2); wt[k] += w2; len[k] += l2;
      }
    }
    let v = 0; for (let k = 0; k < val.length; k++) for (let j = 0; j < len[k]; j++) lut[v++] = clamp(val[k], 0, 1);
    out.push(lut);
  }
  out.gain = gain;
  return out;
}

// Düşük frekanslı harita: piramitte küçültüp ikili doğrusal büyütme (geniş, kenarsız yumuşatma)
function softMap(a, w, h, level) {
  if (level < 1) return a;
  const p = gaussPyr(a, w, h, level + 1), q = p[level], o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const fy = clamp((y + 0.5) * q.h / h - 0.5, 0, q.h - 1), y0 = fy | 0, y1 = Math.min(q.h - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = clamp((x + 0.5) * q.w / w - 0.5, 0, q.w - 1), x0 = fx | 0, x1 = Math.min(q.w - 1, x0 + 1), tx = fx - x0;
      o[y * w + x] = (q.a[y0 * q.w + x0] * (1 - tx) + q.a[y0 * q.w + x1] * tx) * (1 - ty) + (q.a[y1 * q.w + x0] * (1 - tx) + q.a[y1 * q.w + x1] * tx) * ty;
    }
  }
  return o;
}
const spreadLevel = (w, h, frac) => clamp(Math.round(Math.log2(Math.max(2, Math.min(w, h) * frac))), 0, 7);

// Hareket haritası: img (ref'e eşlenmiş) ile ref arasında tutarlı fark olan yerler. 1 = bu çekimi kullanma.
// İşaretli farklar bulanıklaştırılır: gürültü kendini götürür, gerçek değişim (bir alanın topluca farklı olması) kalır.
export function ghostMap(img, ref, lut, strength = 0.6) {
  const w = ref.width, h = ref.height, n = w * h, si = img.data, sr = ref.data;
  const v = new Float32Array(n), S = new Float32Array(n), D = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    // Yanık (>250) değer gerçeği değil yalnız bir alt sınırı söyler. Yine de tek yönlü kanıttır:
    // aydınlık çekim yanmışken ana çekim o noktada çok koyuysa orada bir şey hareket etmiştir (yanık beyaz masanın
    // önünden geçen insan gibi). Sınırın yanlış tarafındaki fark kanıt sayılır, öbür tarafı "karar verme".
    let one = false, any = false; const dc = [0, 0, 0];
    for (let c = 0; c < 3; c++) {
      const a = si[p + c], r = sr[p + c], d = lut[c][a] - r / 255;
      const lo = d > 0 ? a > 250 : d < 0 ? r > 250 : false; // fark yalnız artabilir yönde (simsiyah güvenilmez: siyah seviyesi, gürültü)
      const bothClip = (a > 250 && r > 250) || (a < 7 && r < 7);
      const ambig = (a > 250 || r > 250 || a < 7 || r < 7) && !lo;
      if (bothClip || ambig) { dc[c] = NaN; continue; }
      if (lo) { one = true; if (Math.abs(d) < 0.06) { dc[c] = NaN; continue; } }
      dc[c] = d; any = true;
    }
    if (!any || dc.some(x => x !== x) && !one) continue;
    // tablo eğimi büyükse (karanlık çekimin gölgesi yukarı çekiliyorsa) gürültü de büyür: o piksele az güven
    let sl = 0; for (let c = 0; c < 3; c++) { const q = si[p + c]; sl += (lut[c][Math.min(255, q + 4)] - lut[c][Math.max(0, q - 4)]) * 255 / (Math.min(255, q + 4) - Math.max(0, q - 4)); }
    const wv = Math.min(1, (2 / Math.max(1e-3, sl / 3)) ** 2) || 1;
    v[i] = wv; S[i] = one ? wv : wv * sl / 3;
    for (let c = 0; c < 3; c++) D[c][i] = dc[c] === dc[c] ? wv * dc[c] : 0;
  }
  const vb = blur5(blur5(v, w, h), w, h), Sb = blur5(blur5(S, w, h), w, h), Db = D.map(a => blur5(blur5(a, w, h), w, h));
  // gürültü düzeyi: kararlı piksellerdeki farkların ortancası (hareket küçük alan olduğundan ortancayı bozmaz)
  const dd = new Float32Array(n);
  for (let i = 0; i < n; i++) { if (vb[i] < 0.3) continue; let d = 0; for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(Db[c][i] / vb[i])); dd[i] = d / Math.max(1, Sb[i] / vb[i]); }
  const samp = []; for (let i = 0, st = Math.max(1, Math.floor(n / 60000)); i < n; i += st) if (vb[i] >= 0.3) samp.push(dd[i]);
  samp.sort((a, b) => a - b); const med = samp.length ? samp[samp.length >> 1] : 0;
  const tol = Math.max(0.014 + (1 - strength) * 0.08, med * (2.5 + (1 - strength) * 3)), g = new Float32Array(n);
  for (let i = 0; i < n; i++) if (vb[i] >= 0.3) g[i] = smooth(tol, tol * 1.8, dd[i]);
  // eşikli büyütme: kesin hareket olan yerden başlayıp zayıf ama tutarlı farkla bağlı pikselleri de al
  // (hareket eden şey bir bütündür; rengi arkasına benzeyen parçası da gitsin)
  const weak = Math.max(tol * 0.45, med * 2.4, 0.012), seen = new Uint8Array(n), st = new Int32Array(n); let sp = 0;
  for (let i = 0; i < n; i++) if (g[i] > 0.6) { seen[i] = 1; st[sp++] = i; }
  while (sp) {
    const i = st[--sp], x = i % w, y = (i / w) | 0;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) {
      if (j < 0 || seen[j]) continue;
      if (dd[j] > weak || (vb[j] < 0.3 && g[i] > 0.9)) { seen[j] = 1; g[j] = Math.max(g[j], 0.9); if (vb[j] >= 0.3) st[sp++] = j; }
    }
  }
  // tek piksellik kırıntıları at, kalanları biraz genişlet (hareketin kenarında iz kalmasın)
  const b = blur5(blur5(g, w, h), w, h);
  for (let i = 0; i < n; i++) g[i] = smooth(0.25, 0.55, b[i]);
  const s = softMap(g, w, h, spreadLevel(w, h, 1 / 140));
  let area = 0; for (let i = 0; i < n; i++) { const t = Math.max(g[i], clamp(s[i] * 2.5, 0, 1)); s[i] = t; if (t > 0.5) area++; }
  return { map: s, frac: area / n };
}

function paintFromRef(img, ref, lut, g) {
  const d = img.data, r = ref.data, o = new Uint8ClampedArray(d);
  for (let i = 0, p = 0; i < g.length; i++, p += 4) {
    const a = g[i]; if (a < 0.01) continue;
    for (let c = 0; c < 3; c++) o[p + c] = d[p + c] + (lut[c][r[p + c]] * 255 - d[p + c]) * a;
  }
  return { width: img.width, height: img.height, data: o };
}

// Mertens ağırlıkları: yerel ayrıntı × renk doygunluğu × iyi pozlanmışlık
function exposureWeights(img, wc, ws, sigma = 0.2) {
  const w = img.width, h = img.height, n = w * h, g = gray(img), d = img.data, W = new Float32Array(n), k = 1 / (2 * sigma * sigma);
  for (let y = 0; y < h; y++) {
    const up = Math.max(0, y - 1) * w, dn = Math.min(h - 1, y + 1) * w, r = y * w;
    for (let x = 0; x < w; x++) {
      const i = r + x, p = i * 4;
      const lap = Math.abs(4 * g[i] - g[r + Math.max(0, x - 1)] - g[r + Math.min(w - 1, x + 1)] - g[up + x] - g[dn + x]);
      const R = d[p] / 255, G = d[p + 1] / 255, B = d[p + 2] / 255, mu = (R + G + B) / 3;
      const sat = Math.sqrt(((R - mu) ** 2 + (G - mu) ** 2 + (B - mu) ** 2) / 3);
      const ex = Math.exp(-((R - 0.5) ** 2 + (G - 0.5) ** 2 + (B - 0.5) ** 2) * k);
      W[i] = Math.pow(lap + 1e-3, wc) * Math.pow(sat + 1e-3, ws) * (ex + 1e-6) + 1e-12;
    }
  }
  return W;
}

const levelsHdr = (w, h) => clamp(Math.floor(Math.log2(Math.min(w, h))) - 1, 2, 10);

// Ortak birleştirme: imgs[ref] referans çekim; rel[k] = log2(parlaklık_k / parlaklık_ref)
function fuse(imgs, ref, rel, o, ghosts = null, clip = null) {
  const w = imgs[0].width, h = imgs[0].height, n = w * h;
  const wc = (o.contrast ?? 100) / 100, ws = (o.saturation ?? 100) / 100;
  const win = (o.windows ?? 60) / 100, sh = (o.shadows ?? 40) / 100;
  // parlak ve karanlık bölgeler referansın yumuşatılmış ışığından bulunur: ağırlıklar keskin kenar yapmaz
  const Y = softMap(gray(imgs[ref]), w, h, spreadLevel(w, h, 1 / 90));
  const W = imgs.map((img, k) => {
    const Wk = exposureWeights(img, wc, ws), r = rel[k];
    if (k === ref) { for (let i = 0; i < n; i++) Wk[i] += 1e-7; return Wk; }
    const dark = r < -0.25, bright = r > 0.25, gk = ghosts?.[k]?.map;
    for (let i = 0; i < n; i++) {
      const hf = smooth(0.7, 0.97, Y[i]), sf = 1 - smooth(0.06, 0.32, Y[i]);
      let m = 1;
      if (dark) m *= (1 + win * 4 * hf) * (1 - sh * 0.7 * sf);
      if (bright) m *= (1 - win * 0.95 * hf) * (1 + sh * 3 * sf);
      if (gk) m *= 1 - 0.25 * gk[i];  // içerik zaten referanstan boyandı; ağırlığı biraz kıs yeter
      if (clip && dark) m *= 1 - clip[i];
      Wk[i] *= m;
    }
    return Wk;
  });
  return blendWeighted(imgs, W, levelsHdr(w, h));
}

// Pencere çekme: referansta yanık (beyaz) kalan yerlere, orayı yanmadan görmüş en aydınlık karanlık çekimi koy.
// Maske yalnız yanık piksellerden çıkar ve birkaç piksel yumuşatılır: pencere çerçevesine taşmaz, hale yapmaz.
function windowPull(out, imgs, ref, rel, win, ghosts) {
  if (win <= 0) return 0;
  const w = out.width, h = out.height, n = w * h, R = imgs[ref].data, o = out.data;
  const order = rel.map((r, k) => [r, k]).filter(([r, k]) => k !== ref && r < -0.25).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  if (!order.length) return 0;
  const m = new Float32Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) m[i] = smooth(238, 253, Math.max(R[p], R[p + 1], R[p + 2]));
  const mb = blur5(blur5(m, w, h), w, h); let area = 0;
  const amt = Math.min(1, win * 1.3), lift = 0.04 + win * 0.1;
  // hedef: o pikseli yanmadan görmüş en aydınlık karanlık çekim, biraz aydınlatılmış
  const T = [new Float32Array(n), new Float32Array(n), new Float32Array(n)], A = new Float32Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const a = Math.max(m[i] * 0.6, mb[i]) * amt; if (a < 0.01) continue;
    let k = order[order.length - 1];
    for (const j of order) { const d = imgs[j].data; if (Math.max(d[p], d[p + 1], d[p + 2]) < 246 && !(ghosts?.[j]?.map[i] > 0.5)) { k = j; break; } }
    const d = imgs[k].data; A[i] = a; area++;
    for (let c = 0; c < 3; c++) { const v = d[p + c] / 255; T[c][i] = 255 * (v + (1 - v) * lift) - o[p + c]; }
  }
  if (!area) return 0;
  // farkın kaba (düşük frekans) kısmı tam, ince kısmı çok az uygulanır: dışarının genel ışığı ve renkleri karanlık
  // çekimden gelir, birleştirmenin ince ayrıntısı kalır. Fark yalnız maske içinde yayılır (çerçeveye taşmaz).
  const lv = Math.max(2, spreadLevel(w, h, 1 / 120)), mA = softMap(A, w, h, lv);
  const Lc = T.map(t => { const q = new Float32Array(n); for (let i = 0; i < n; i++) q[i] = t[i] * A[i]; return softMap(q, w, h, lv); });
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    const a = A[i]; if (!a) continue;
    for (let c = 0; c < 3; c++) { const low = mA[i] > 1e-3 ? Lc[c][i] / mA[i] : T[c][i]; o[p + c] = o[p + c] + a * (low + 0.15 * (T[c][i] - low)); }
  }
  return area / n;
}

// Tek fotoğraf: doğrusal ışıkta sanal pozlamalar (ör. −1,4 / 0 / +1,3 durak) üret ve birleştir
export function exposeImage(img, gain) {
  const lut = new Uint8ClampedArray(256); for (let v = 0; v < 256; v++) lut[v] = Math.round(lin2s(S2L[v] * gain));
  const d = img.data, o = new Uint8ClampedArray(d.length);
  for (let p = 0; p < d.length; p += 4) { o[p] = lut[d[p]]; o[p + 1] = lut[d[p + 1]]; o[p + 2] = lut[d[p + 2]]; o[p + 3] = d[p + 3]; }
  return { width: img.width, height: img.height, data: o };
}
export function singleHdr(img, o = {}) {
  const win = (o.windows ?? 60) / 100, sh = (o.shadows ?? 40) / 100;
  const evs = [-(0.3 + win * 1.8), 0, 0.4 + sh * 2.2];
  const imgs = evs.map(ev => (ev === 0 ? img : exposeImage(img, 2 ** ev)));
  // yanık yerde bilgi yok: karartılmış sanal çekim orayı griye çevirmesin, beyaz beyaz kalsın
  const n = img.width * img.height, d = img.data, clip = new Float32Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) clip[i] = smooth(228, 252, Math.max(d[p], d[p + 1], d[p + 2]));
  const cb = blur5(blur5(clip, img.width, img.height), img.width, img.height);
  for (let i = 0; i < n; i++) cb[i] = Math.max(clip[i], cb[i]);
  const out = fuse(imgs, 1, evs, { ...o, windows: o.windows ?? 60, shadows: o.shadows ?? 40 }, null, cb);
  for (let p = 3; p < out.data.length; p += 4) out.data[p] = img.data[p];
  out.note = 'single'; out.info = { frames: 1, single: true, ghost: 0 };
  return out;
}

// Ana giriş: başka çekim yoksa tek fotoğraf HDR'ı
export function hdrFuse(base, others = [], o = {}) {
  const list = [base, ...others.filter(Boolean)];
  if (list.length < 2) return singleHdr(base, o);
  if (!sameSize(list)) throw new Error('Fotoğrafların boyutu aynı değil');
  const w = base.width, h = base.height;
  // çerçeve hep düzenlenen fotoğrafa (ilk çekim) göre kalır
  const shifts = [{ dx: 0, dy: 0 }], imgs = [base];
  for (let k = 1; k < list.length; k++) {
    const s = o.align === false ? { dx: 0, dy: 0 } : alignShift(base, list[k]);
    shifts.push(s); imgs.push(shiftImage(list[k], s.dx, s.dy));
  }
  // referans: ortası en iyi pozlanmış çekim (hareket kararları buna göre)
  const L = imgs.map(meanLight), score = L.map(v => Math.abs(Math.log2((v + 1e-4) / 0.18)));
  let ref = 0; score.forEach((s, k) => { if (s < score[ref] - 0.35) ref = k; });
  const rel = L.map(v => Math.log2((v + 1e-4) / (L[ref] + 1e-4)));
  const strength = (o.ghost ?? 60) / 100;
  let ghosts = null, gfrac = 0;
  if (strength > 0) {
    ghosts = imgs.map((img, k) => (k === ref ? null : ghostMap(img, imgs[ref], exposureLut(img, imgs[ref]), strength)));
    for (const g of ghosts) if (g) gfrac = Math.max(gfrac, g.frac);
    // hareketli yerde o çekimin içeriğini, referansın bu çekimin pozlamasına çevrilmiş hâliyle değiştir:
    // piramidin kaba katlarında ağırlık sızsa bile hayalet görünmez
    imgs.forEach((img, k) => { const g = ghosts[k]; if (g && g.frac > 0) imgs[k] = paintFromRef(img, imgs[ref], exposureLut(imgs[ref], img), g.map); });
  }
  const out = fuse(imgs, ref, rel, o, ghosts);
  const wfrac = windowPull(out, imgs, ref, rel, (o.windows ?? 60) / 100, ghosts);
  out.note = 'ok'; out.shifts = shifts; out.crop = cropFor(shifts, w, h);
  out.info = { frames: list.length, ref, ghost: gfrac, windows: wfrac, single: false };
  return out;
}

// Eski arayüz: tek fotoğrafta 'need' der (testler ve eski çağrılar için)
export function hdrMerge(base, others = [], o = {}) {
  if (!others.filter(Boolean).length) { const r = { width: base.width, height: base.height, data: new Uint8ClampedArray(base.data) }; r.note = 'need'; return r; }
  return hdrFuse(base, others, o);
}
