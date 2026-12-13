// Hava ve bulut değiştirici: gökyüzü yeniden çizilir (8 hazır hava, 7 bulut türü), sahnenin ışığı ve rengi
// yeni havaya uydurulur (güneşin yönü, sıcaklık, kapalı havada yumuşak gölge), camlara yeni gök yansır;
// üstüne sis, yağmur, kar, yerde kar ve ıslak zemin katmanları eklenebilir.
// Hepsi kodla üretilir: hazır bulut fotoğrafı yok, telif sorunu yok, her boyutta keskin.
// Her zaman fotoğrafın aslından yeniden hesaplanır; ayarlar katmanda saklanır.
import { findSky } from './sky.js';
import { fbm, rng } from './art.js';
import { gaussBlur } from './develop.js';
import { refineField } from './guided.js';
import { detectWindows, glassMask } from './windows.js';

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const grad = (stops, t) => {
  if (t <= stops[0][0]) return stops[0][1];
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return mix3(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
  return stops[stops.length - 1][1];
};

// ——— Bulut türleri ———
// scale: bulut boyu (1000 piksellik ölçekte), stretch: yatay uzama, sharp: kenar sertliği (küçük = sert),
// puff: kabarıklık (pamuk bulut), patch: bulutların kümelenmesi, thin: incelik (tüy bulutta saydam), warp: dalgalanma
export const CLOUDS = [
  { id: 'cumulus', label: 'Pamuk', hint: 'Kabarık beyaz yaz bulutları', scale: 210, stretch: 1.35, sharp: 0.28, puff: 0.8, patch: 0.55, thin: 0, warp: 0.35, oct: 6 },
  { id: 'strato', label: 'Yayvan', hint: 'Geniş, yassı bulut kümeleri', scale: 270, stretch: 2.3, sharp: 0.45, puff: 0.35, patch: 0.3, thin: 0, warp: 0.5, oct: 5 },
  { id: 'alto', label: 'Benekli', hint: 'Küçük benekler halinde bulutlar', scale: 62, stretch: 1.5, sharp: 0.32, puff: 0.3, patch: 0.75, thin: 0.15, warp: 0.25, oct: 4 },
  { id: 'cirrus', label: 'Tüy', hint: 'Yüksekte ince, saçak saçak bulutlar', scale: 330, stretch: 5, sharp: 0.7, puff: 0, patch: 0.5, thin: 0.55, warp: 1.1, oct: 5 },
  { id: 'stratus', label: 'Katman', hint: 'Göğü kaplayan düz bulut örtüsü', scale: 360, stretch: 1.7, sharp: 1.4, puff: 0.15, patch: 0, thin: 0, warp: 0.7, oct: 6 },
  { id: 'storm', label: 'Fırtına', hint: 'Koyu, ağır yağmur bulutları', scale: 190, stretch: 1.9, sharp: 0.42, puff: 0.6, patch: 0.15, thin: 0, warp: 0.6, oct: 6 },
  { id: 'none', label: 'Bulutsuz', hint: 'Tertemiz gök', scale: 200, stretch: 1, sharp: 1, puff: 0, patch: 0, thin: 0, warp: 0, oct: 1 },
];
export const cloudOf = id => CLOUDS.find(c => c.id === id) || CLOUDS[0];

// ——— Hazır havalar ———
// sky: tepe→ufuk renk geçişi; lit/shade: bulutun güneş alan ve gölgede kalan rengi; sun: güneş parlaması rengi;
// g: sahne ayarı (exp: pozlama (durak), con: kontrast, sat: doygunluk, temp: sıcaklık, lift: gölge açma, hi: parlak alanları bastırma)
export const WEATHERS = [
  { id: 'sunny', label: 'Açık güneşli', sky: [[0, [0.13, 0.38, 0.8]], [0.55, [0.36, 0.62, 0.92]], [1, [0.76, 0.87, 0.97]]], lit: [1, 1, 1], shade: [0.7, 0.75, 0.84], sun: [1, 0.97, 0.86],
    d: { cloud: 'cumulus', cover: 18, sunGlow: 55, sunX: 70, sunY: 22, fog: 0, rain: 0, snow: 0, ground: 0, wet: 0, reflect: 60 }, g: { exp: 0.06, con: 0.1, sat: 0.12, temp: 0.03, lift: 0, hi: 0 } },
  { id: 'partly', label: 'Parçalı bulutlu', sky: [[0, [0.17, 0.42, 0.8]], [1, [0.7, 0.83, 0.95]]], lit: [1, 0.99, 0.97], shade: [0.6, 0.65, 0.75], sun: [1, 0.96, 0.85],
    d: { cloud: 'cumulus', cover: 52, sunGlow: 35, sunX: 65, sunY: 28, fog: 0, rain: 0, snow: 0, ground: 0, wet: 0, reflect: 55 }, g: { exp: 0.02, con: 0.06, sat: 0.06, temp: 0.01, lift: 0, hi: 0 } },
  { id: 'overcast', label: 'Kapalı', sky: [[0, [0.56, 0.59, 0.64]], [1, [0.8, 0.82, 0.84]]], lit: [0.86, 0.87, 0.89], shade: [0.55, 0.57, 0.62], sun: [0.9, 0.9, 0.9],
    d: { cloud: 'stratus', cover: 88, sunGlow: 0, sunX: 50, sunY: 30, fog: 8, rain: 0, snow: 0, ground: 0, wet: 0, reflect: 45 }, g: { exp: -0.04, con: -0.16, sat: -0.22, temp: -0.03, lift: 0.14, hi: 0.1 } },
  { id: 'sunset', label: 'Gün batımı', sky: [[0, [0.2, 0.2, 0.44]], [0.42, [0.72, 0.38, 0.44]], [0.78, [0.99, 0.58, 0.3]], [1, [1, 0.8, 0.5]]], lit: [1, 0.68, 0.44], shade: [0.46, 0.3, 0.42], sun: [1, 0.72, 0.38],
    d: { cloud: 'strato', cover: 38, sunGlow: 80, sunX: 75, sunY: 92, fog: 0, rain: 0, snow: 0, ground: 0, wet: 0, reflect: 70 }, g: { exp: -0.1, con: 0.06, sat: 0.08, temp: 0.16, lift: 0, hi: 0.05 } },
  { id: 'bluehour', label: 'Mavi saat', sky: [[0, [0.05, 0.09, 0.26]], [0.6, [0.19, 0.29, 0.58]], [1, [0.6, 0.54, 0.7]]], lit: [0.55, 0.5, 0.68], shade: [0.18, 0.18, 0.32], sun: [0.75, 0.6, 0.75],
    d: { cloud: 'cirrus', cover: 22, sunGlow: 20, sunX: 30, sunY: 100, fog: 0, rain: 0, snow: 0, ground: 0, wet: 0, reflect: 70 }, g: { exp: -0.55, con: 0.04, sat: -0.05, temp: -0.12, lift: 0, hi: 0.1 } },
  { id: 'foggy', label: 'Sisli', sky: [[0, [0.72, 0.74, 0.76]], [1, [0.86, 0.87, 0.88]]], lit: [0.9, 0.9, 0.91], shade: [0.72, 0.73, 0.75], sun: [0.95, 0.95, 0.92],
    d: { cloud: 'stratus', cover: 70, sunGlow: 12, sunX: 40, sunY: 30, fog: 62, rain: 0, snow: 0, ground: 0, wet: 0, reflect: 30 }, g: { exp: 0.02, con: -0.22, sat: -0.3, temp: -0.02, lift: 0.12, hi: 0.05 } },
  { id: 'rainy', label: 'Yağmurlu', sky: [[0, [0.3, 0.32, 0.36]], [1, [0.56, 0.58, 0.6]]], lit: [0.66, 0.67, 0.7], shade: [0.24, 0.25, 0.29], sun: [0.7, 0.7, 0.72],
    d: { cloud: 'storm', cover: 90, sunGlow: 0, sunX: 50, sunY: 30, fog: 22, rain: 55, snow: 0, ground: 0, wet: 60, reflect: 40 }, g: { exp: -0.2, con: -0.04, sat: -0.26, temp: -0.06, lift: 0.06, hi: 0.12 } },
  { id: 'snowy', label: 'Karlı', sky: [[0, [0.62, 0.66, 0.72]], [1, [0.86, 0.88, 0.91]]], lit: [0.94, 0.95, 0.97], shade: [0.66, 0.69, 0.75], sun: [0.95, 0.96, 1],
    d: { cloud: 'stratus', cover: 80, sunGlow: 0, sunX: 50, sunY: 30, fog: 18, rain: 0, snow: 50, ground: 40, wet: 0, reflect: 35 }, g: { exp: 0.06, con: -0.1, sat: -0.34, temp: -0.08, lift: 0.1, hi: 0 } },
];
export const weatherOf = id => WEATHERS.find(w => w.id === id) || WEATHERS[1];

// Ayar varsayılanları: hazır havanın kendi değerleri + ortak olanlar
export function weatherDefaults(id = 'partly') {
  const W = weatherOf(id);
  return { preset: W.id, amount: 100, match: 70, size: 50, moveX: 0, moveY: 0, seed: 7, ...W.d };
}

// ——— Gökyüzü maskesi (aynı fotoğraf için önbellek: önizleme her kaydırıcıda yeniden aranmasın) ———
const memo = new Map();
const keyOf = img => { const d = img.data, n = d.length; let h = img.width * 31 + img.height; for (let k = 0; k < 97; k++) { const p = Math.floor((k + 0.5) / 97 * (n / 4)) * 4; h = (h * 33 + d[p] * 7 + d[p + 1] * 3 + d[p + 2]) >>> 0; } return h; };
function remember(key, f) { if (memo.has(key)) return memo.get(key); const v = f(); memo.set(key, v); if (memo.size > 6) memo.delete(memo.keys().next().value); return v; }

export function skyInfo(img) {
  return remember('sky' + keyOf(img), () => {
    const { width: W, height: H } = img;
    const s = findSky(img);
    let mask = s.mask;
    if (s.ratio >= 0.02) { try { mask = refineField(img, Float32Array.from(mask), { amount: 1 }); } catch { /* kaba maske kalsın */ } }
    // ufuk: sütunlarda göğün bittiği yerlerin büyük çoğunluğu
    const { w: sw, h: sh, soft } = s.small;
    const cols = []; for (let x = 0; x < sw; x++) for (let y = sh - 1; y >= 0; y--) if (soft[y * sw + x] > 0.5) { cols.push(y); break; }
    cols.sort((a, b) => a - b);
    const horizon = s.ratio >= 0.02 ? Math.max(H * 0.15, ((cols.length ? cols[Math.floor(cols.length * 0.85)] : sh * 0.4) + 1) * H / sh) : H * 0.38;
    // ufkun çok altında gök olmaz: cam kapı ve pencerelerdeki gök yansıması gök sanılıp boyanmasın
    if (s.ratio >= 0.02) {
      const y0 = Math.floor(horizon + H * 0.1), y1 = horizon + H * 0.16;
      for (let y = Math.max(0, y0); y < H; y++) { const f = y >= y1 ? 0 : 1 - (y - y0) / (y1 - y0); if (f >= 1) continue; for (let x = 0, i = y * W; x < W; x++, i++) mask[i] *= f; }
    }
    return { mask, ratio: s.ratio, small: s.small, horizon };
  });
}
function windowsOf(img) {
  return remember('win' + keyOf(img), () => { try { return detectWindows(img, { max: 60 }); } catch { return []; } });
}

// ——— Bulut yoğunluğu: 0..1 ———
function cloudField(C, u, v, cover, seed) {
  if (C.id === 'none' || cover <= 0) return 0;
  const sx = u / C.scale / C.stretch, sy = v / C.scale;
  // dalgalanma: bulut kenarları düz dalga gibi görünmesin
  const wx = C.warp ? (fbm(sx * 0.7 + 11, sy * 0.7, seed + 5, 3) - 0.5) * C.warp : 0, wy = C.warp ? (fbm(sx * 0.7, sy * 0.7 + 7, seed + 9, 3) - 0.5) * C.warp * 0.6 : 0;
  let n = fbm(sx + wx, sy + wy, seed, C.oct);
  if (C.puff) { const r = 1 - Math.abs(fbm(sx * 2.1 + wx, sy * 2.1 + wy, seed + 3, 4) * 2 - 1); n = mix(n, n * 0.75 + r * 0.3, C.puff); }
  if (C.patch) { const p = fbm(sx * 0.33 + 5, sy * 0.33, seed + 21, 3); n -= (0.5 - p) * C.patch * 0.55; }
  const cov = cover / 100, th = 0.62 - cov * 0.5;
  let d = smooth(th, th + C.sharp * 0.32 + 0.02, n);
  if (C.thin) d *= 1 - C.thin * (1 - fbm(sx * 3 + 2, sy * 6, seed + 33, 3));
  if (C.id === 'stratus') d = clamp01(d * 0.6 + cov * 0.55);
  return clamp01(d);
}

// Yeni gök: (X, Y) fotoğraf pikseli; k: 1000 piksel ölçeği; hz: ufuk yüksekliği (piksel); W: fotoğraf genişliği
function skyAt(Wd, C, o, X, Y, k, hz, Wpx) {
  const t = clamp01(Y / hz);
  let c = grad(Wd.sky, t);
  // güneş parlaması
  const sunX = (o.sunX / 100) * Wpx, sunY = (o.sunY / 100) * hz, dx = (X - sunX) / k, dy = (Y - sunY) / k;
  const dist = Math.sqrt(dx * dx + dy * dy * 1.6), glow = (o.sunGlow / 100);
  if (glow > 0) { const g = glow * (0.5 * Math.exp(-dist * dist / 9000) + 0.35 * Math.exp(-dist / 260)); c = mix3(c, Wd.sun, clamp01(g)); }
  // bulutlar: ufka doğru incelir ve sıklaşır (perspektif)
  const sz = Math.pow(2, (o.size - 50) / 35), persp = 1 + 1.1 * t * t;
  const u = (X / k) / sz + o.moveX * 6, v = (Y / k) * persp / sz + o.moveY * 4;
  const d = cloudField(C, u, v, o.cover, o.seed) * (0.55 + 0.45 * smooth(0, 0.25, 1 - t * 0.6));
  if (d > 0.003) {
    // ışık: güneşe bakan yan parlak, alt yüz koyu
    const sxn = Math.max(-1, Math.min(1, (sunX - X) / (Wpx * 0.35))), sy = (u / C.scale / C.stretch), syy = v / C.scale, e = 0.06;
    const a = fbm(sy, syy, o.seed, Math.min(4, C.oct)), b = fbm(sy + sxn * e, syy - e * 1.3, o.seed, Math.min(4, C.oct));
    let lit = clamp01(0.55 + (b - a) * 6 + (1 - d) * 0.25);
    lit = mix(lit, clamp01(lit + 0.35 * Math.exp(-dist / 200) * glow), 0.8); // güneşe yakın bulut kenarı gümüş gibi parlar
    const cc = mix3(Wd.shade, Wd.lit, lit);
    c = mix3(c, cc, clamp01(d * (C.thin ? 0.85 : 1)));
  }
  return c;
}

// ——— Ana işlem ———
// o: weatherDefaults alanları. Döner: yeni görüntü (.note: 'ok' ya da 'nosky' (gök yok, yalnız hava katmanları))
export function applyWeather(img, o0 = {}) {
  const o = { ...weatherDefaults(o0.preset || 'partly'), ...o0 };
  const Wd = weatherOf(o.preset), C = cloudOf(o.cloud);
  const { width: W, height: H, data } = img, N = W * H, k = Math.max(W, H) / 1000;
  const amt = clamp01(o.amount / 100), match = clamp01(o.match / 100);
  const info = skyInfo(img), { mask, small, horizon: hz } = info, hasSky = info.ratio >= 0.02;
  const R = new Float32Array(N), G = new Float32Array(N), B = new Float32Array(N);
  for (let i = 0, p = 0; i < N; i++, p += 4) { R[i] = data[p] / 255; G[i] = data[p + 1] / 255; B[i] = data[p + 2] / 255; }

  // 1) yeni gök küçük kopyada çizilir, sonra büyütülür
  const gk = Math.min(1, 900 / Math.max(W, H)), gw = Math.max(4, Math.round(W * gk)), gh = Math.max(4, Math.round(H * gk));
  const NR = new Float32Array(gw * gh), NG = new Float32Array(gw * gh), NB = new Float32Array(gw * gh);
  const skyRows = Math.min(gh, Math.ceil((hz * 1.3) * gk) + 2);
  for (let y = 0; y < gh; y++) {
    if (y >= skyRows) { const j = y * gw; NR.copyWithin(j, j - gw, j); NG.copyWithin(j, j - gw, j); NB.copyWithin(j, j - gw, j); continue; }
    for (let x = 0; x < gw; x++) { const c = skyAt(Wd, C, o, (x + 0.5) / gk, (y + 0.5) / gk, k, hz, W); const j = y * gw + x; NR[j] = c[0]; NG[j] = c[1]; NB[j] = c[2]; }
  }
  const bilG = (A, x, y) => { const fx = Math.min(gw - 1, Math.max(0, (x + 0.5) * gk - 0.5)), fy = Math.min(gh - 1, Math.max(0, (y + 0.5) * gk - 0.5)), x0 = fx | 0, y0 = fy | 0, x1 = Math.min(gw - 1, x0 + 1), y1 = Math.min(gh - 1, y0 + 1), tx = fx - x0, ty = fy - y0; return (A[y0 * gw + x0] * (1 - tx) + A[y0 * gw + x1] * tx) * (1 - ty) + (A[y1 * gw + x0] * (1 - tx) + A[y1 * gw + x1] * tx) * ty; };
  // ufuk rengi: sahneye yansıyan ortam ışığı
  let hr = 0, hg = 0, hb = 0; { const yy = Math.min(gh - 1, Math.floor(hz * 0.85 * gk)); for (let x = 0; x < gw; x++) { const j = yy * gw + x; hr += NR[j]; hg += NG[j]; hb += NB[j]; } hr /= gw; hg /= gw; hb /= gw; }
  const hy = 0.299 * hr + 0.587 * hg + 0.114 * hb || 1, cap = v => Math.max(0.78, Math.min(1.22, v)), amb = [cap(hr / hy), cap(hg / hy), cap(hb / hy)];

  // 2) sahnenin ışığı yeni havaya uyar (gökte değil, ön planda)
  const g = Wd.g, ex = Math.pow(2, g.exp * match), con = g.con * match, sat = g.sat * match, tmp = g.temp * match, lift = g.lift * match, hi = g.hi * match;
  const sunStr = (o.sunGlow / 100) * match, sunPX = (o.sunX / 100) * W, sunCol = Wd.sun;
  const { w: sw, h: sh, OR, OG, OB } = small, ssx = sw / W, ssy = sh / H;
  const bilS = (A, x, y) => { const fx = Math.min(sw - 1, Math.max(0, (x + 0.5) * ssx - 0.5)), fy = Math.min(sh - 1, Math.max(0, (y + 0.5) * ssy - 0.5)), x0 = fx | 0, y0 = fy | 0, x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1), tx = fx - x0, ty = fy - y0; return (A[y0 * sw + x0] * (1 - tx) + A[y0 * sw + x1] * tx) * (1 - ty) + (A[y1 * sw + x0] * (1 - tx) + A[y1 * sw + x1] * tx) * ty; };
  // kenar hâlesi: göğün hemen yanındaki piksellerde eski göğün rengi ne kadar karışmış, renk yönünden bulunur
  // (kule, çatı ve ağaç kenarında mavi çizgi kalmasın); o kadarı yeni gök rengiyle değiştirilir
  const M = mask, near = hasSky ? gaussBlur(mask, W, H, Math.max(2, Math.round(k * 3))) : null;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const m = hasSky ? M[i] : 0, fg = 1 - m;
    let r = R[i], gg = G[i], b = B[i];
    if (fg > 0.002 && match > 0) {
      const l0 = 0.299 * r + 0.587 * gg + 0.114 * b;
      r *= ex; gg *= ex; b *= ex;
      // gölge açma (kapalı havada gölge yumuşar), parlak alanları bastırma
      let l = 0.299 * r + 0.587 * gg + 0.114 * b;
      // parlaklık değişimi renge eşit eklenir (çok karanlık piksellerde çarpmak renk kırıntısı yapar)
      if (lift || hi) { const nl = clamp01(l + lift * Math.pow(1 - l, 3) * 1.4 - hi * l * l * l), dl = nl - l; r += dl; gg += dl; b += dl; l = nl; }
      if (con) { const nl = clamp01((l - 0.45) * (1 + con) + 0.45), dl = nl - l; r += dl; gg += dl; b += dl; l = nl; }
      if (sat) { r = l + (r - l) * (1 + sat); gg = l + (gg - l) * (1 + sat); b = l + (b - l) * (1 + sat); }
      if (tmp) { r *= 1 + tmp * 0.55; gg *= 1 + tmp * 0.12; b *= 1 - tmp * 0.6; }
      // ortam ışığı: ufkun rengi (gün batımında sıcak, mavi saatte serin)
      const af = 0.25 * match; r *= mix(1, amb[0], af); gg *= mix(1, amb[1], af); b *= mix(1, amb[2], af);
      // güneş: güneş tarafındaki aydınlık yüzeyler ısınır ve parlar
      if (sunStr > 0) { const side = Math.exp(-Math.abs(x - sunPX) / (W * 0.55)), lw = smooth(0.25, 0.85, l0), s = sunStr * 0.28 * side * lw; r = mix(r, r * sunCol[0] * 1.25, s); gg = mix(gg, gg * sunCol[1] * 1.25, s); b = mix(b, b * sunCol[2] * 1.25, s); }
      r = mix(R[i], r, fg); gg = mix(G[i], gg, fg); b = mix(B[i], b, fg);
    }
    // gök: eski göğün payı çıkarılıp yeni gök konur (dal, kuş, çatı kenarı korunur, hâle kalmaz)
    if (hasSky && near[i] > 0.03 && m < 0.9) {
      const or = bilS(OR, x, y), og = bilS(OG, x, y), ob = bilS(OB, x, y), sl = 0.299 * or + 0.587 * og + 0.114 * ob;
      const p = i * 4, pr = data[p] / 255, pg = data[p + 1] / 255, pb = data[p + 2] / 255, pl = 0.299 * pr + 0.587 * pg + 0.114 * pb;
      const cr = or - sl, cg = og - sl, cb = ob - sl, n2 = cr * cr + cg * cg + cb * cb;
      if (n2 > 0.002) {
        const ae = clamp01(((pr - pl) * cr + (pg - pl) * cg + (pb - pl) * cb) / n2) * Math.min(1, near[i] * 3) * (1 - m) * 0.85;
        if (ae > 0.01) {
          const nr = bilG(NR, x, y), ng = bilG(NG, x, y), nb = bilG(NB, x, y), nl = 0.299 * nr + 0.587 * ng + 0.114 * nb;
          // yalnızca renk payı değişir, parlaklık kenarın kendi parlaklığı kalır
          r = clamp01(r + ae * ((nr - nl) - cr)); gg = clamp01(gg + ae * ((ng - nl) - cg)); b = clamp01(b + ae * ((nb - nl) - cb));
        }
      }
    }
    if (m > 0.002) {
      const nr = bilG(NR, x, y), ng = bilG(NG, x, y), nb = bilG(NB, x, y);
      const or = bilS(OR, x, y), og = bilS(OG, x, y), ob = bilS(OB, x, y);
      const e = m < 0.75 ? 0 : m >= 1 ? 1 : ((m - 0.75) / 0.25) ** 2 * (3 - 2 * (m - 0.75) / 0.25);
      r = mix(clamp01(r + m * (nr - or)), nr, e); gg = mix(clamp01(gg + m * (ng - og)), ng, e); b = mix(clamp01(b + m * (nb - ob)), nb, e);
    }
    R[i] = r; G[i] = gg; B[i] = b;
  }

  // 3) camlara yeni gök yansır
  if (o.reflect > 0 && (o.preset !== 'partly' || hasSky || true)) {
    const wins = windowsOf(img), rf = (o.reflect / 100) * 0.5;
    for (const wv of wins) {
      if (wv.score < 0.25) continue;
      const x0 = Math.max(0, Math.round((wv.x - wv.w / 2) * W)), y0 = Math.max(0, Math.round((wv.y - wv.h / 2) * H)), x1 = Math.min(W - 1, Math.round((wv.x + wv.w / 2) * W)), y1 = Math.min(H - 1, Math.round((wv.y + wv.h / 2) * H));
      if (x1 - x0 < 3 || y1 - y0 < 3) continue;
      const gm = glassMask(img, { x0, y0, x1, y1 }), bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      for (let yy = y0; yy <= y1; yy++) {
        const my = Math.min(gm.h - 1, Math.floor((yy - y0) / bh * gm.h));
        // yansıyan gök: camın üst kısmında göğün ufka yakın tonu, altta daha koyu/yer tonu
        const ty = (yy - y0) / bh, sky0 = Math.max(0, hz * (0.95 - 0.6 * (1 - ty)));
        for (let xx = x0; xx <= x1; xx++) {
          const mx = Math.min(gm.w - 1, Math.floor((xx - x0) / bw * gm.w)), gv = gm.v[my * gm.w + mx] / 255;
          if (gv < 0.05) continue;
          const i = yy * W + xx, a = gv * rf * (1 - (hasSky ? M[i] : 0)) * (0.65 + 0.35 * (1 - ty));
          const sr = bilG(NR, xx, sky0), sg = bilG(NG, xx, sky0), sb = bilG(NB, xx, sky0);
          // ekran karışımı: cam koyuysa gök belirgin, açıksa hafif
          R[i] = mix(R[i], 1 - (1 - R[i]) * (1 - sr * 0.85), a); G[i] = mix(G[i], 1 - (1 - G[i]) * (1 - sg * 0.85), a); B[i] = mix(B[i], 1 - (1 - B[i]) * (1 - sb * 0.85), a);
        }
      }
    }
  }

  // 4) ıslak zemin: ufkun altı koyulaşır, doygunlaşır, parlak yerler hafif ışıldar
  if (o.wet > 0) {
    const wt = o.wet / 100;
    for (let y = Math.floor(hz), i = Math.floor(hz) * W; y < H; y++) {
      const f = wt * smooth(hz, hz + (H - hz) * 0.5, y);
      for (let x = 0; x < W; x++, i++) {
        const m = hasSky ? M[i] : 0; if (m > 0.5) continue;
        const l = 0.299 * R[i] + 0.587 * G[i] + 0.114 * B[i], q = 1 - 0.22 * f, s = 1 + 0.25 * f, sp = f * 0.25 * smooth(0.6, 0.95, l);
        let r = l + (R[i] - l) * s, gg = l + (G[i] - l) * s, b = l + (B[i] - l) * s;
        R[i] = r * q + sp; G[i] = gg * q + sp; B[i] = b * q + sp * 1.05;
      }
    }
  }

  // 5) yerde kar: ufkun altındaki çim, çalı ve toprak beyazlar; yaprak ve çim dokusu karın içinde gölge olarak kalır.
  // Duvar, cam ve tabelaya dokunulmaz (renginden ve dokusundan ayrılır)
  if (o.ground > 0) {
    const gs = o.ground / 100;
    const Y0 = new Float32Array(N); for (let i = 0; i < N; i++) Y0[i] = 0.299 * R[i] + 0.587 * G[i] + 0.114 * B[i];
    const T0 = new Float32Array(N); for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) { const i = y * W + x; T0[i] = Math.abs(Y0[i + 1] - Y0[i]) + Math.abs(Y0[i + W] - Y0[i]); }
    const T = gaussBlur(T0, W, H, Math.max(1, Math.round(k * 3)));
    const Ym = gaussBlur(Y0, W, H, Math.max(2, Math.round(k * 10)));
    const top = Math.floor(hz * 0.85);
    for (let y = top, i = top * W; y < H; y++) {
      const fy = smooth(hz * 0.85, hz + (H - hz) * 0.2, y), low = smooth(hz + (H - hz) * 0.15, hz + (H - hz) * 0.45, y);
      for (let x = 0; x < W; x++, i++) {
        const m = hasSky ? M[i] : 0; if (m > 0.3) continue;
        const r = R[i], gg = G[i], b = B[i], mx = Math.max(r, gg, b), sa = mx ? (mx - Math.min(r, gg, b)) / mx : 0;
        const veg = gg > r * 1.02 && gg > b * 1.04 ? smooth(0.04, 0.16, sa) : 0; // çim, çalı, ağaç
        const earth = r >= gg && gg >= b && sa > 0.12 && sa < 0.6 && mx < 0.7 ? smooth(0.02, 0.06, T[i]) * low : 0; // dokulu toprak
        const cov = smooth(0.2, 0.5, fbm(x / k / 30, y / k / 18, 77, 3) * 0.6 + 0.4 * gs + 0.15);
        // çimde kar düz örter; ağaç ve çalıda yalnızca ışık alan üst yüzlere tutunur, gölgeli içleri koyu kalır
        const ground = smooth(hz + (H - hz) * 0.4, hz + (H - hz) * 0.7, y), tops = smooth(-0.03, 0.07, Y0[i] - Ym[i]);
        const w = clamp01(Math.max(veg * mix(tops * 0.85, 1, ground), earth * 0.85) * fy * cov * Math.min(1, gs * 1.7));
        if (w < 0.01) continue;
        const shade = clamp01(0.7 + 0.6 * (Y0[i] / (Ym[i] || 1) - 1) + 0.25 * (Ym[i] - 0.3));
        const sn = 0.66 + 0.32 * shade;
        R[i] = mix(r, sn * 0.95, w); G[i] = mix(gg, sn * 0.97, w); B[i] = mix(b, sn, w);
      }
    }
  }

  // 6) sis: gök ve ufuk çizgisi yoğun örtülür; yakındaki bina ve ağaçlarda hafif bir pus kalır (seçilebilsin),
  // ufka yaklaştıkça ve alçak yerlerde yoğunlaşır, yer yer dalgalanır
  if (o.fog > 0) {
    const fz = o.fog / 100, fc = mix3([0.82, 0.84, 0.86], Wd.lit, 0.35), band = Math.max(8, (H - hz) * 0.35, H * 0.08);
    for (let y = 0, i = 0; y < H; y++) {
      const nearHz = Math.exp(-Math.abs(y - hz) / band), below = y > hz ? clamp01((y - hz) / Math.max(1, H - hz)) : 0;
      for (let x = 0; x < W; x++, i++) {
        const m = hasSky ? M[i] : 0;
        const wave = 0.75 + 0.5 * fbm(x / k / 160, y / k / 60, 31, 3);
        const fgA = (0.35 + 0.45 * nearHz) * (1 - below * 0.45);
        const a = clamp01(fz * mix(fgA, 0.92, m) * wave);
        R[i] = mix(R[i], fc[0], a); G[i] = mix(G[i], fc[1], a); B[i] = mix(B[i], fc[2], a);
      }
    }
  }

  // 7) yağmur: rüzgârla hafif eğik çizgiler; yakındakiler uzun ve kalın, uzaktakiler ince
  if (o.rain > 0) {
    const A = new Float32Array(N), rd = rng((o.seed * 9973) ^ 0x5bd1);
    const cnt = Math.round((o.rain / 100) * N / 900 * Math.min(1, 1.4 / k) * k * k * 0.6 + (o.rain / 100) * 400);
    const ang = 0.18; // eğim
    for (let s = 0; s < cnt; s++) {
      const near = rd() ** 2.2, len = (8 + near * 46) * k, al = 0.06 + 0.16 * near + 0.06 * rd(), wdt = near > 0.7 ? 2 : 1;
      const x0 = rd() * (W + len * ang) - len * ang, y0 = rd() * (H + len) - len;
      const steps = Math.ceil(len);
      for (let t = 0; t < steps; t++) {
        const yy = y0 + t, xx = x0 + t * ang; if (yy < 0 || yy >= H) continue;
        const fade = Math.sin(Math.PI * t / steps);
        for (let q = 0; q < wdt; q++) { const xi = Math.floor(xx) + q; if (xi < 0 || xi >= W) continue; const fx = xx - Math.floor(xx); const i = (yy | 0) * W + xi; A[i] = Math.min(1, A[i] + al * fade * (q === 0 ? 1 - fx * 0.5 : 0.5 + fx * 0.5)); }
      }
    }
    const Ab = gaussBlur(A, W, H, Math.max(0.6, k * 0.5));
    for (let i = 0; i < N; i++) { const a = Ab[i] * 1.6; if (a < 0.002) continue; R[i] = mix(R[i], 0.86, clamp01(a)); G[i] = mix(G[i], 0.88, clamp01(a)); B[i] = mix(B[i], 0.92, clamp01(a)); }
  }

  // 8) kar taneleri: uzaktakiler küçük ve keskin, yakındakiler büyük ve bulanık
  if (o.snow > 0) {
    const A = new Float32Array(N), rd = rng((o.seed * 7919) ^ 0x2c1b);
    const cnt = Math.round((o.snow / 100) * (N / 1100) * Math.min(1, 1.3 / k) + (o.snow / 100) * 300);
    for (let s = 0; s < cnt; s++) {
      const near = rd() ** 3, rad = (0.7 + near * 4.5) * k, al = 0.45 + 0.45 * rd() * (1 - near * 0.5);
      const cx = rd() * W, cy = rd() * H, rr = Math.ceil(rad + 1), soft = 0.35 + near * 0.6;
      for (let yy = Math.max(0, Math.floor(cy - rr)); yy <= Math.min(H - 1, Math.ceil(cy + rr)); yy++) for (let xx = Math.max(0, Math.floor(cx - rr)); xx <= Math.min(W - 1, Math.ceil(cx + rr)); xx++) {
        const d = Math.hypot(xx - cx, yy - cy) / rad; if (d >= 1) continue;
        const v = al * (1 - smooth(1 - soft, 1, d)); const i = yy * W + xx; if (v > A[i]) A[i] = v;
      }
    }
    for (let i = 0; i < N; i++) { const a = A[i]; if (a < 0.003) continue; R[i] = mix(R[i], 0.97, a); G[i] = mix(G[i], 0.98, a); B[i] = mix(B[i], 1, a); }
  }

  // 9) güç: aslıyla karışım
  const out = new Uint8ClampedArray(data.length);
  for (let i = 0, p = 0; i < N; i++, p += 4) {
    out[p] = mix(data[p], clamp01(R[i]) * 255, amt); out[p + 1] = mix(data[p + 1], clamp01(G[i]) * 255, amt); out[p + 2] = mix(data[p + 2], clamp01(B[i]) * 255, amt); out[p + 3] = data[p + 3];
  }
  return { width: W, height: H, data: out, note: hasSky ? 'ok' : 'nosky' };
}
