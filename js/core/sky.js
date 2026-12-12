// Gökyüzü değiştirme: gökyüzü maskesi bulunur, yerine hazır (kodla üretilen) bir gök ya da
// kullanıcının kendi gökyüzü fotoğrafı konur; ön plan yeni göğün ışığına hafifçe uydurulur.
// Hazır gökler fotoğraf değil, kodla çizilir: telif sorunu yok, her boyutta keskin.
import { fbm } from './art.js';
import { gaussBlur } from './develop.js';

const AN = 420; // gökyüzü küçük kopyada aranır: hızlı ve az bellek

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const grad = (stops, t) => { // [[t,[r,g,b]],…]
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return mix3(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
  return stops[stops.length - 1][1];
};


// ——— Gökyüzünü bul ———
// Mavi gök, açık gri/beyaz kapalı hava ve ağaç dallarının arasındaki gök delikleri.
// Beyaz duvarın gök sanılmaması için: üst kenara bağlı olmalı ve dokusu çok düz olmalı.
export function findSky(img) {
  const { width: W, height: H, data: D } = img;
  const k = Math.min(1, AN / Math.max(W, H)), w = Math.max(8, Math.round(W * k)), h = Math.max(8, Math.round(H * k)), n = w * h;
  // küçük kopya (kutu ortalaması)
  const R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor(y / h * H), y1 = Math.max(y0 + 1, Math.floor((y + 1) / h * H));
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x / w * W), x1 = Math.max(x0 + 1, Math.floor((x + 1) / w * W));
      let r = 0, g = 0, b = 0, c = 0;
      const sy = Math.max(1, (y1 - y0) >> 2), sx = Math.max(1, (x1 - x0) >> 2); // her pikseli okumaya gerek yok
      for (let yy = y0; yy < y1; yy += sy) for (let xx = x0; xx < x1; xx += sx) { const p = (yy * W + xx) * 4; r += D[p]; g += D[p + 1]; b += D[p + 2]; c++; }
      const i = y * w + x; R[i] = r / c / 255; G[i] = g / c / 255; B[i] = b / c / 255;
    }
  }
  const L = new Float32Array(n); for (let i = 0; i < n; i++) L[i] = 0.299 * R[i] + 0.587 * G[i] + 0.114 * B[i];
  // doku: komşu farkının yerel ortalaması
  const T0 = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; const a = x < w - 1 ? Math.abs(L[i + 1] - L[i]) : 0, b = y < h - 1 ? Math.abs(L[i + w] - L[i]) : 0; T0[i] = a + b; }
  const T = gaussBlur(T0, w, h, 2);
  const blue = new Uint8Array(n), pale = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const r = R[i], g = G[i], b = B[i], l = L[i], mx = Math.max(r, g, b), sat = mx ? (mx - Math.min(r, g, b)) / mx : 0, y = (i / w) | 0;
    const low = y > h * 0.85; // altta yalnızca açık mavi gök kabul edilir (su ve beyaz zemin karışmasın)
    if (b > r + 0.04 && b >= g - 0.07 && (l > 0.28 || (b > r + 0.2 && l > 0.16)) && T[i] < 0.09) blue[i] = 1;
    else if (!low && l > 0.6 && sat < 0.16 && T[i] < 0.025) pale[i] = 1;
    if (low && blue[i] && b - r < 0.1) blue[i] = 0;
  }
  const cand = i => blue[i] || pale[i];
  // üst kenardan ve güçlü maviden taşma
  const m = new Uint8Array(n), st = new Int32Array(n); let sp = 0;
  const seed = i => { if (!m[i]) { m[i] = 1; st[sp++] = i; } };
  for (let y = 0; y < Math.max(1, Math.round(h * 0.03)); y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (cand(i)) seed(i); }
  for (let i = 0; i < n; i++) if (blue[i] && (i / w | 0) < h * 0.6 && B[i] - R[i] > 0.14 && L[i] > 0.35) seed(i);
  const near = (a, b) => Math.abs(R[a] - R[b]) + Math.abs(G[a] - G[b]) + Math.abs(B[a] - B[b]) < 0.16;
  while (sp) {
    const i = st[--sp], x = i % w;
    if (x > 0 && !m[i - 1] && cand(i - 1) && near(i, i - 1)) seed(i - 1);
    if (x < w - 1 && !m[i + 1] && cand(i + 1) && near(i, i + 1)) seed(i + 1);
    if (i >= w && !m[i - w] && cand(i - w) && near(i, i - w)) seed(i - w);
    if (i + w < n && !m[i + w] && cand(i + w) && near(i, i + w)) seed(i + w);
  }
  // mavisiz küçük beyaz/gri parçaları at: cephe panelleri, tabelalar, beyaz duvar parçaları
  {
    const lab = new Int32Array(n).fill(-1), q = new Int32Array(n);
    for (let i0 = 0; i0 < n; i0++) {
      if (!m[i0] || lab[i0] >= 0) continue;
      let qh = 0, qt = 0, area = 0, nbl = 0; q[qt++] = i0; lab[i0] = i0;
      while (qh < qt) {
        const i = q[qh++], x = i % w; area++; if (blue[i]) nbl++;
        const nb4 = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w];
        for (const j of nb4) if (j >= 0 && j < n && m[j] && lab[j] < 0) { lab[j] = i0; q[qt++] = j; }
      }
      if (nbl / area < 0.1 && area < n * 0.04) for (let t = 0; t < qt; t++) m[q[t]] = 0;
    }
  }
  // beyaz/gri bölge sadece kendisiyse ve küçük, düz olmayan bir şeyse at (duvar, tabela)
  let cnt = 0, nb = 0; for (let i = 0; i < n; i++) if (m[i]) { cnt++; if (blue[i]) nb++; }
  if (cnt && nb / cnt < 0.05) { // tamamen kapalı hava: üst sıranın en az üçte biri gök olmalı
    let topc = 0; for (let x = 0; x < w; x++) topc += m[x];
    if (topc < w / 3) { m.fill(0); cnt = 0; }
  }
  // dal aralarındaki gök: satır ortalama gök rengine çok yakın aday pikseller
  if (cnt) {
    const rr = new Float32Array(h), rg = new Float32Array(h), rb = new Float32Array(h), rc = new Float32Array(h);
    for (let i = 0; i < n; i++) if (m[i]) { const y = (i / w) | 0; rr[y] += R[i]; rg[y] += G[i]; rb[y] += B[i]; rc[y]++; }
    let lr = 0, lg = 0, lb = 0, have = false; let last = 0;
    for (let y = 0; y < h; y++) { if (rc[y] > 2) { lr = rr[y] / rc[y]; lg = rg[y] / rc[y]; lb = rb[y] / rc[y]; have = true; last = y; } if (have) { rr[y] = lr; rg[y] = lg; rb[y] = lb; rc[y] = 1; } else rc[y] = 0; }
    for (let i = 0; i < n; i++) { const y = (i / w) | 0; if (!m[i] && cand(i) && rc[y] && y <= last && Math.abs(R[i] - rr[y]) + Math.abs(G[i] - rg[y]) + Math.abs(B[i] - rb[y]) < 0.12) { m[i] = 1; cnt++; } }
  }
  const ratio = cnt / n;
  // yumuşak maske, büyük boya çıkarılır
  const f = new Float32Array(n); for (let i = 0; i < n; i++) f[i] = m[i];
  const soft = gaussBlur(f, w, h, 1);
  const mask = new Float32Array(W * H);
  if (cnt) for (let y = 0; y < H; y++) {
    const fy = Math.min(h - 1, Math.max(0, (y + 0.5) * h / H - 0.5)), y0 = fy | 0, y1 = Math.min(h - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < W; x++) {
      const fx = Math.min(w - 1, Math.max(0, (x + 0.5) * w / W - 0.5)), x0 = fx | 0, x1 = Math.min(w - 1, x0 + 1), tx = fx - x0;
      const v = (soft[y0 * w + x0] * (1 - tx) + soft[y0 * w + x1] * tx) * (1 - ty) + (soft[y1 * w + x0] * (1 - tx) + soft[y1 * w + x1] * tx) * ty;
      mask[y * W + x] = clamp01((v - 0.15) / 0.7);
    }
  }
  // eski göğün yerel rengi (kenarlarda eski gök rengini ayıklamak için)
  const OR = new Float32Array(n), OG = new Float32Array(n), OB = new Float32Array(n);
  if (cnt) {
    const mr = new Float32Array(n), mg = new Float32Array(n), mb = new Float32Array(n);
    let gr = 0, gg = 0, gb = 0;
    for (let i = 0; i < n; i++) if (m[i]) { mr[i] = R[i]; mg[i] = G[i]; mb[i] = B[i]; gr += R[i]; gg += G[i]; gb += B[i]; }
    gr /= cnt; gg /= cnt; gb /= cnt;
    const rad = Math.max(3, Math.round(Math.max(w, h) / 40));
    const sm = gaussBlur(f, w, h, rad), sr = gaussBlur(mr, w, h, rad), sg = gaussBlur(mg, w, h, rad), sb = gaussBlur(mb, w, h, rad);
    for (let i = 0; i < n; i++) { const q = clamp01(sm[i] / 0.08); const z = sm[i] > 1e-4 ? 1 / sm[i] : 0; OR[i] = mix(gr, sr[i] * z, q); OG[i] = mix(gg, sg[i] * z, q); OB[i] = mix(gb, sb[i] * z, q); }
  }
  return { mask, ratio, small: { w, h, soft, OR, OG, OB } };
}

// küçük alandan çift doğrusal örnek
function bil(A, w, h, fx, fy) {
  fx = Math.min(w - 1, Math.max(0, fx)); fy = Math.min(h - 1, Math.max(0, fy));
  const x0 = fx | 0, y0 = fy | 0, x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
  return (A[y0 * w + x0] * (1 - tx) + A[y0 * w + x1] * tx) * (1 - ty) + (A[y1 * w + x0] * (1 - tx) + A[y1 * w + x1] * tx) * ty;
}

// t: 0 tepe, 1 ufuk; u,v: 1000 piksellik ölçekte konum
export const SKIES = {
  clear: { label: 'Açık mavi', top: [[0, [0.16, 0.42, 0.82]], [0.6, [0.42, 0.66, 0.93]], [1, [0.78, 0.88, 0.97]]], clouds: 0.12, cloudCol: [1, 1, 1], scale: 260, sharp: 0.65, light: [1, 1, 1.02] },
  clouds: { label: 'Bulutlu', top: [[0, [0.2, 0.45, 0.8]], [1, [0.7, 0.82, 0.95]]], clouds: 0.55, cloudCol: [0.99, 0.99, 1], shade: [0.72, 0.76, 0.84], scale: 220, sharp: 0.5, light: [1, 1, 1] },
  sunset: { label: 'Gün batımı', top: [[0, [0.22, 0.2, 0.45]], [0.45, [0.75, 0.38, 0.42]], [0.8, [0.98, 0.6, 0.3]], [1, [1, 0.82, 0.5]]], clouds: 0.35, cloudCol: [1, 0.66, 0.45], shade: [0.48, 0.3, 0.42], scale: 300, sharp: 0.55, light: [1.06, 0.97, 0.88], stretch: 3 },
  dramatic: { label: 'Dramatik', top: [[0, [0.17, 0.22, 0.3]], [1, [0.55, 0.6, 0.68]]], clouds: 0.85, cloudCol: [0.86, 0.87, 0.9], shade: [0.3, 0.33, 0.4], scale: 180, sharp: 0.35, light: [0.94, 0.96, 1] },
  dusk: { label: 'Mavi saat', top: [[0, [0.06, 0.1, 0.28]], [0.6, [0.2, 0.3, 0.6]], [1, [0.62, 0.55, 0.72]]], clouds: 0.15, cloudCol: [0.55, 0.5, 0.7], shade: [0.2, 0.2, 0.35], scale: 280, sharp: 0.6, light: [0.88, 0.92, 1.05], stars: true },
};

export function skyColor(style, u, v, t, seed = 5) {
  const S = SKIES[style] || SKIES.clear;
  let c = grad(S.top, t);
  if (S.clouds > 0) {
    const st = S.stretch || 1.6; // bulutlar yatayda uzun
    const n = fbm(u / S.scale / st, v / S.scale, seed, 5);
    const cov = 1 - S.clouds; // kaplama: yüksek → daha çok bulut
    const d = clamp01((n - cov * 0.62 - 0.2) / (S.sharp * 0.5));
    const persp = 0.55 + 0.45 * t; // ufka doğru bulutlar sıklaşır ve incelir
    const a = clamp01(d * persp * 1.3);
    const lit = fbm(u / S.scale / st + 3, (v - 25) / S.scale, seed, 4); // üstten ışık alan kısım parlak
    const cc = S.shade ? mix3(S.shade, S.cloudCol, clamp01(0.35 + (n - lit) * 3 + 0.4)) : S.cloudCol;
    c = mix3(c, cc, a);
  }
  if (S.stars && t < 0.6) { const h = fbm(u * 0.9, v * 0.9, seed + 99, 1); if (h > 0.83) { const s = (h - 0.83) * 6 * (1 - t / 0.6); c = c.map(x => clamp01(x + s)); } }
  return c;
}

// Kullanıcının fotoğrafı: gökyüzü alanını kaplayacak biçimde ortalanıp kırpılır
function sampleImage(sky, x, yTop, w, hSky) {
  const k = Math.max(w / sky.width, hSky / sky.height), ox = (sky.width * k - w) / 2;
  const sx = Math.min(sky.width - 1, Math.max(0, Math.floor((x + ox) / k))), sy = Math.min(sky.height - 1, Math.max(0, Math.floor(yTop / k)));
  const p = (sy * sky.width + sx) * 4; return [sky.data[p] / 255, sky.data[p + 1] / 255, sky.data[p + 2] / 255];
}

// o: { style, amount (0-100), match (0-100: ön planı yeni ışığa uydurma), skyImg? }
export function replaceSky(img, o = {}) {
  const { width: W, height: H, data } = img, N = W * H, k = Math.max(W, H) / 1000;
  const { mask, ratio, small } = findSky(img);
  const res = { width: W, height: H, data: new Uint8ClampedArray(data) };
  if (ratio < 0.02) { res.note = 'nosky'; return res; }
  const { w: sw, h: sh, soft, OR, OG, OB } = small;
  // göğün alt sınırı (ufuk): sütunlarda göğün bittiği yerlerin büyük çoğunluğu
  const cols = []; for (let x = 0; x < sw; x++) for (let y = sh - 1; y >= 0; y--) if (soft[y * sw + x] > 0.5) { cols.push(y); break; }
  cols.sort((a, b) => a - b);
  const bottom = Math.max(H * 0.15, ((cols.length ? cols[Math.floor(cols.length * 0.85)] : sh * 0.4) + 1) * H / sh);
  const amt = clamp01((o.amount ?? 100) / 100), match = clamp01((o.match ?? 50) / 100), style = o.style || 'clouds';
  const S = SKIES[style] || SKIES.clear, seed = o.seed ?? 5;
  // yeni gök daha küçük bir kopyada çizilir, sonra büyütülür (bulutlar yumuşak; büyük fotoğrafta hızlı)
  const gk = Math.min(1, 1400 / Math.max(W, H)), gw = Math.max(4, Math.round(W * gk)), gh = Math.max(4, Math.round(H * gk));
  const NR = new Float32Array(gw * gh), NG = new Float32Array(gw * gh), NB = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++) {
    const Y = (y + 0.5) / gk; if (Y > bottom * 1.25 + 4 / gk) { const j = y * gw; for (let x = 0; x < gw; x++) { NR[j + x] = NR[j - gw + x]; NG[j + x] = NG[j - gw + x]; NB[j + x] = NB[j - gw + x]; } continue; }
    for (let x = 0; x < gw; x++) {
      const X = (x + 0.5) / gk, c = o.skyImg ? sampleImage(o.skyImg, X, Y, W, bottom) : skyColor(style, X / k, Y / k, clamp01(Y / bottom), seed);
      const j = y * gw + x; NR[j] = c[0]; NG[j] = c[1]; NB[j] = c[2];
    }
  }
  // ufuk rengi: ön plana yansıyacak ışık
  let hr = 0, hg = 0, hb = 0; const hy0 = Math.min(gh - 1, Math.floor(bottom * 0.9 * gk));
  for (let x = 0; x < gw; x++) { const j = hy0 * gw + x; hr += NR[j]; hg += NG[j]; hb += NB[j]; }
  hr /= gw; hg /= gw; hb /= gw;
  const hy = 0.299 * hr + 0.587 * hg + 0.114 * hb || 1;
  const tint = o.skyImg ? [hr / hy, hg / hy, hb / hy] : S.light;
  const d = res.data, sx = sw / W, sy = sh / H;
  for (let y = 0, i = 0; y < H; y++) {
    const fy = (y + 0.5) * sy - 0.5, gy = (y + 0.5) * gk - 0.5;
    for (let x = 0; x < W; x++, i++) {
      const p = i * 4, a = mask[i] * amt;
      let r = data[p] / 255, g = data[p + 1] / 255, b = data[p + 2] / 255;
      if (a > 0.002) {
        const fx = (x + 0.5) * sx - 0.5, gx = (x + 0.5) * gk - 0.5;
        const nr = bil(NR, gw, gh, gx, gy), ng = bil(NG, gw, gh, gx, gy), nb = bil(NB, gw, gh, gx, gy);
        const or = bil(OR, sw, sh, fx, fy), og = bil(OG, sw, sh, fx, fy), ob = bil(OB, sw, sh, fx, fy);
        // kenar: eski göğün payı çıkarılıp yeni gök eklenir (dal, kuş, çatı kenarı korunur, hâle kalmaz)
        const e = a < 0.75 ? 0 : a >= 1 ? 1 : ((a - 0.75) / 0.25) ** 2 * (3 - 2 * (a - 0.75) / 0.25);
        r = mix(r + a * (nr - or), nr, e * amt); g = mix(g + a * (ng - og), ng, e * amt); b = mix(b + a * (nb - ob), nb, e * amt);
      }
      // ön plan: yeni göğün ışığı (gün batımında sıcak, mavi saatte serin)
      const f = (1 - mask[i]) * match * 0.6 * amt;
      if (f > 0) { r *= mix(1, tint[0], f); g *= mix(1, tint[1], f); b *= mix(1, tint[2], f); }
      d[p] = clamp01(r) * 255; d[p + 1] = clamp01(g) * 255; d[p + 2] = clamp01(b) * 255;
    }
  }
  res.note = 'ok';
  return res;
}
