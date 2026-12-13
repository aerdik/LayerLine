// Yüz geometrisi: 68 noktalı yüz haritası (çene, kaş, göz, burun, dudak), yüz bölgeleri ve maskeleri,
// tanıma modeli yokken klasik yüz bulma (cilt bölgesi + göz/ağız koyu leke geometrisi).
// Saf fonksiyonlar: sayfada, işçide (worker) ve Node testlerinde çalışır. Koordinatlar fotoğrafa oranla (0..1) tutulur.
import { gaussBlur } from './develop.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// 68 noktalı haritada parçalar (iBUG 300-W sırası, face-api ile aynı)
export const PARTS = { jaw: [0, 16], browL: [17, 21], browR: [22, 26], noseBridge: [27, 30], noseBase: [31, 35], eyeL: [36, 41], eyeR: [42, 47], lipOut: [48, 59], lipIn: [60, 67] };
const range = ([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// Ortalama yüz (iki göz merkezi (-1,0) ve (1,0) olacak biçimde): göz ve ağız yerinden tüm haritayı tahmin etmek için.
// Tanıma modelinin iki önden portrede bulduğu noktaların ortalaması.
export const MEAN_FACE = [-2.452, -0.11, -2.408, 0.528, -2.317, 1.13, -2.223, 1.666, -2.042, 2.278, -1.72, 2.768, -1.313, 3.133, -0.783, 3.514, -0.036, 3.713, 0.696, 3.5, 1.131, 3.142, 1.478, 2.812, 1.767, 2.319, 1.966, 1.728, 2.058, 1.182, 2.13, 0.625, 2.161, 0.006, -1.839, -0.445, -1.545, -0.582, -1.171, -0.635, -0.829, -0.61, -0.525, -0.5, 0.616, -0.497, 0.903, -0.598, 1.206, -0.645, 1.566, -0.597, 1.803, -0.459, 0.043, 0.07, 0.058, 0.475, 0.076, 0.865, 0.067, 1.214, -0.385, 1.37, -0.199, 1.449, 0.034, 1.494, 0.26, 1.425, 0.436, 1.374, -1.378, -0.027, -1.15, -0.104, -0.862, -0.109, -0.619, 0.031, -0.843, 0.119, -1.148, 0.09, 0.602, 0.032, 0.872, -0.12, 1.174, -0.11, 1.348, 0.001, 1.149, 0.107, 0.856, 0.09, -1.01, 2.012, -0.636, 1.911, -0.186, 1.852, 0.029, 1.892, 0.238, 1.834, 0.665, 1.914, 0.99, 2.01, 0.624, 2.335, 0.332, 2.488, 0.008, 2.543, -0.281, 2.507, -0.618, 2.367, -0.956, 2.024, -0.299, 2.016, 0.024, 2.025, 0.315, 2.024, 0.913, 2.003, 0.315, 2.243, 0.022, 2.277, -0.27, 2.258];
const MEAN_MOUTH_Y = 2.15; // ortalama yüzde ağız merkezinin göz çizgisine uzaklığı

const mean = (P, idx) => { let x = 0, y = 0; for (const i of idx) { x += P[i][0]; y += P[i][1]; } return [x / idx.length, y / idx.length]; };

// Göz merkezlerinden (ve varsa ağızdan) piksel koordinatında 68 nokta: benzerlik dönüşümü, ağız verilirse dikey ölçek ayrı
export function fitTemplate(le, re, mouth = null) {
  const cx = (le[0] + re[0]) / 2, cy = (le[1] + re[1]) / 2, d = Math.hypot(re[0] - le[0], re[1] - le[1]) / 2 || 1;
  const ux = (re[0] - le[0]) / (2 * d), uy = (re[1] - le[1]) / (2 * d); // yüzün yatay yönü; dikey (aşağı) = (-uy, ux)
  let sy = 1;
  if (mouth) { const my = ((mouth[0] - cx) * -uy + (mouth[1] - cy) * ux) / d; if (my > 0.8) sy = clamp(my / MEAN_MOUTH_Y, 0.7, 1.4); }
  const P = [];
  for (let i = 0; i < 68; i++) { const a = MEAN_FACE[i * 2] * d, b = MEAN_FACE[i * 2 + 1] * d * sy; P.push([cx + a * ux - b * uy, cy + a * uy + b * ux]); }
  return P;
}

// Yüz nesnesi: pts 68 nokta (0..1), box (0..1), kaynak. approx: noktalar tahmini (inceltme/göz büyütme kapalı)
export function makeFace(ptsPx, W, H, { score = 1, source = 'model', approx = false } = {}) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of ptsPx) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const fh = y1 - y0; y0 -= fh * 0.35; // alın
  return { pts: ptsPx.map(([x, y]) => [x / W, y / H]), box: { x: x0 / W, y: y0 / H, w: (x1 - x0) / W, h: (y1 - y0) / H }, score, source, approx, on: true };
}
export function faceFromEyes(le, re, mouth, W, H, o = {}) { return makeFace(fitTemplate(le, re, mouth), W, H, { approx: true, source: 'classic', ...o }); }

// Piksel koordinatında yüz ölçüleri
export function faceMetrics(P) {
  const eL = mean(P, range(PARTS.eyeL)), eR = mean(P, range(PARTS.eyeR));
  const D = Math.hypot(eR[0] - eL[0], eR[1] - eL[1]) || 1;
  const ux = (eR[0] - eL[0]) / D, uy = (eR[1] - eL[1]) / D; // yatay; aşağı = (-uy, ux)
  const fw = Math.hypot(P[16][0] - P[0][0], P[16][1] - P[0][1]) || D * 2.2;
  const eyeWL = Math.hypot(P[39][0] - P[36][0], P[39][1] - P[36][1]), eyeWR = Math.hypot(P[45][0] - P[42][0], P[45][1] - P[42][1]);
  const mouth = mean(P, range(PARTS.lipIn)), center = mean(P, [27, 28, 29, 30]);
  return { eL, eR, D, ux, uy, dx: -uy, dy: ux, fw, eyeWL, eyeWR, mouth, center, chin: P[8], angle: Math.atan2(uy, ux) };
}

// ——— çokgenler (piksel koordinatı) ———
const shift = (p, M, s, sx = 0) => [p[0] + M.dx * s + M.ux * sx, p[1] + M.dy * s + M.uy * sx];
const scaleAbout = (poly, c, k) => poly.map(([x, y]) => [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k]);
// Kalın çizgi: noktalardan geçen şerit
function band(pts, half, M) {
  const top = [], bot = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    top.push([pts[i][0] + nx * half, pts[i][1] + ny * half]); bot.push([pts[i][0] - nx * half, pts[i][1] - ny * half]);
  }
  // uçları biraz uzat
  return [...top, ...bot.reverse()];
}
export function facePolys(P) {
  const M = faceMetrics(P), D = M.D;
  const jaw = range(PARTS.jaw).map(i => P[i]);
  const browsL = range(PARTS.browL).map(i => P[i]), browsR = range(PARTS.browR).map(i => P[i]);
  // alın: kaşların üstünden yay; uçlar çene başlangıcından yukarı
  const fore = [shift(P[16], M, -0.45 * D), ...[...browsR].reverse().map((p, i) => shift(p, M, -(0.75 + 0.25 * Math.sin(Math.PI * (i + 1) / 6)) * D)), ...[...browsL].reverse().map((p, i) => shift(p, M, -(0.75 + 0.25 * Math.sin(Math.PI * (i + 1) / 6)) * D)), shift(P[0], M, -0.45 * D)];
  const oval = [...jaw, ...fore];
  // boyun: çenenin altına daralan şerit
  const neck = [P[4], P[5], P[6], P[7], P[8], P[9], P[10], P[11], P[12], shift(P[12], M, 0.9 * D, -0.15 * D), shift(P[8], M, 1.0 * D), shift(P[4], M, 0.9 * D, 0.15 * D)];
  const eyeL = range(PARTS.eyeL).map(i => P[i]), eyeR = range(PARTS.eyeR).map(i => P[i]);
  const lipOut = range(PARTS.lipOut).map(i => P[i]), lipIn = range(PARTS.lipIn).map(i => P[i]);
  // burun deliği ve burun altı: leke sanılmasın
  const nb = mean(P, range(PARTS.noseBase));
  const nostril = [shift(P[31], M, -0.12 * D, -0.1 * D), shift(P[33], M, -0.18 * D), shift(P[35], M, -0.12 * D, 0.1 * D), shift(P[35], M, 0.14 * D, 0.08 * D), shift(nb, M, 0.22 * D), shift(P[31], M, 0.14 * D, -0.08 * D)];
  // göz altı: alt kirpik çizgisinin hemen altındaki hilal
  const under = (a, b, c, d, eyeW) => {
    const lid = [P[a], P[b], P[c], P[d]];
    const top = lid.map(p => shift(p, M, 0.2 * eyeW)), bot = lid.map((p, i) => shift(p, M, (0.5 + 0.25 * Math.sin(Math.PI * i / 3)) * eyeW));
    return [...top, ...bot.reverse()];
  };
  const underL = under(36, 41, 40, 39, M.eyeWL), underR = under(42, 47, 46, 45, M.eyeWR);
  // yanak referansı: göz altının altında
  const cheek = (u, eyeW) => u.map(p => shift(p, M, 0.75 * eyeW));
  return {
    M, oval, neck, fore,
    eyeL, eyeR, eyeLx: scaleAbout(eyeL, mean(P, range(PARTS.eyeL)), 1.45), eyeRx: scaleAbout(eyeR, mean(P, range(PARTS.eyeR)), 1.45),
    browL: band(browsL, 0.22 * D, M), browR: band(browsR, 0.22 * D, M),
    lipOut, lipOutx: scaleAbout(lipOut, mean(P, range(PARTS.lipOut)), 1.12), lipIn, nostril,
    underL, underR, cheekL: cheek(underL, M.eyeWL), cheekR: cheek(underR, M.eyeWR),
    // leke sanılmaması gereken yapı: kirpik çizgisi, göz pınarı, burun yanı gölgesi
    eyeLw: scaleAbout(eyeL, mean(P, range(PARTS.eyeL)), 1.9), eyeRw: scaleAbout(eyeR, mean(P, range(PARTS.eyeR)), 1.9),
    noseL: band([P[39], P[31]], 0.13 * D, M), noseR: band([P[42], P[35]], 0.13 * D, M),
  };
}

// Çokgeni ızgaraya doldur (tarama çizgisi, çift-tek kuralı). ox, oy: çokgen koordinatından çıkarılacak kayma.
export function rasterPoly(poly, w, h, out = new Float32Array(w * h), val = 1, ox = 0, oy = 0) {
  let ymin = Infinity, ymax = -Infinity;
  for (const p of poly) { if (p[1] - oy < ymin) ymin = p[1] - oy; if (p[1] - oy > ymax) ymax = p[1] - oy; }
  const y0 = Math.max(0, Math.floor(ymin)), y1 = Math.min(h - 1, Math.ceil(ymax)), xs = [];
  for (let y = y0; y <= y1; y++) {
    const sy = y + 0.5; xs.length = 0;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const ay = poly[i][1] - oy, by = poly[j][1] - oy;
      if ((ay > sy) !== (by > sy)) xs.push(poly[i][0] - ox + (sy - ay) / (by - ay) * (poly[j][0] - poly[i][0]));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.max(0, Math.ceil(xs[k] - 0.5)), b = Math.min(w - 1, Math.floor(xs[k + 1] - 0.5));
      for (let x = a; x <= b; x++) out[y * w + x] = val;
    }
  }
  return out;
}
const soft = (m, w, h, r) => (r >= 1 ? gaussBlur(m, w, h, r) : m);

// Yüzün bir kırpıntısı (ox, oy kayması, w×h) için bütün bölge maskeleri. Y, U, V: kırpıntının ışık ve renk düzlemleri.
// P: kırpıntı koordinatında 68 nokta. Dönen maskeler 0..1.
export function faceMasks(Y, U, V, w, h, P) {
  const G = facePolys(P), M = G.M, n = w * h, D = M.D;
  const R = (poly, r = 0) => soft(rasterPoly(poly, w, h), w, h, r);
  const oval = R(G.oval, Math.max(1, D * 0.06)), neck = R(G.neck, Math.max(1, D * 0.12));
  const feat = new Float32Array(n);
  for (const p of [G.eyeLx, G.eyeRx, G.browL, G.browR, G.lipOutx, G.nostril]) rasterPoly(p, w, h, feat);
  const featS = soft(feat, w, h, Math.max(1, D * 0.04));
  // cilt rengi örneği: oval içi, özellikler dışı (yanak, alın, burun)
  const area = new Float32Array(n);
  for (let i = 0; i < n; i++) area[i] = oval[i] > 0.95 && featS[i] < 0.02 ? 1 : 0;
  const st = skinStats(Y, U, V, area);
  // parlama payı yalnız çevresi cilt olan yerde geçerli (beyaz fon, gömlek, saç arası ışık cilt sayılmasın)
  const like = skinLikelihood(Y, U, V, st, false, false), looseN = skinLikelihood(Y, U, V, st, true, false);
  const likeSh = skinLikelihood(Y, U, V, st, false, true), looseSh = skinLikelihood(Y, U, V, st, true, true);
  // küçük delikleri (sivilce, leke, göz altı koyuluğu) kapat: çevresi ciltse ve rengi cilde yakınsa cilt say
  const near = soft(like, w, h, Math.max(1, D * 0.22)), nearB = soft(like, w, h, Math.max(1, D * 0.4)), loose = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const inS = sstep(0.5, 0.8, nearB[i]);
    loose[i] = Math.max(looseN[i], inS * looseSh[i]);
    like[i] = Math.max(like[i], inS * likeSh[i], sstep(0.55, 0.85, near[i]) * looseN[i]);
  }
  const likeS = soft(like, w, h, Math.max(1, D * 0.015));
  const skin = new Float32Array(n);
  for (let i = 0; i < n; i++) skin[i] = Math.max(oval[i], neck[i] * 0.85) * likeS[i] * (1 - featS[i]);
  const eyes = R(G.eyeL, Math.max(0.8, D * 0.02)); rasterPoly(G.eyeR, w, h, eyes);
  const eyesS = soft(eyes, w, h, Math.max(0.8, D * 0.02));
  const under = R(G.underL); rasterPoly(G.underR, w, h, under);
  const underS = soft(under, w, h, Math.max(1, D * 0.06));
  for (let i = 0; i < n; i++) underS[i] *= Math.max(likeS[i], loose[i] * oval[i]) * (1 - featS[i] * 0.5);
  const mouthIn = R(G.lipIn, Math.max(0.6, D * 0.008));
  const core = new Float32Array(n);
  for (let i = 0; i < n; i++) core[i] = Math.max(oval[i], neck[i] * 0.85) * loose[i] * (1 - featS[i]);
  const nh = new Float32Array(n);
  for (const p of [G.eyeLw, G.eyeRw, G.noseL, G.noseR]) rasterPoly(p, w, h, nh);
  const noheal = soft(nh, w, h, Math.max(1, D * 0.04));
  return { skin, core, oval, eyes: eyesS, under: underS, mouthIn, feat: featS, like: likeS, noheal, stats: st, polys: G };
}

// Cilt rengi istatistiği: (U, V) ortalaması ve kovaryansı, ışık ortalaması ve sapması. İki geçişte aykırılar atılır.
export function skinStats(Y, U, V, wts) {
  const one = (keep) => {
    let s = 0, mu = 0, mv = 0, my = 0;
    for (let i = 0; i < wts.length; i++) if (wts[i] > 0 && keep(i)) { s++; mu += U[i]; mv += V[i]; my += Y[i]; }
    if (s < 12) return null;
    mu /= s; mv /= s; my /= s;
    let cuu = 0, cvv = 0, cuv = 0, vy = 0;
    for (let i = 0; i < wts.length; i++) if (wts[i] > 0 && keep(i)) { const a = U[i] - mu, b = V[i] - mv, c = Y[i] - my; cuu += a * a; cvv += b * b; cuv += a * b; vy += c * c; }
    cuu = cuu / s + 6e-5; cvv = cvv / s + 6e-5; cuv /= s; vy = Math.sqrt(vy / s);
    const det = cuu * cvv - cuv * cuv;
    return { n: s, mu, mv, my, sy: Math.max(0.02, vy), iuu: cvv / det, ivv: cuu / det, iuv: -cuv / det };
  };
  let s = one(() => true);
  if (!s) return { n: 0, mu: -0.04, mv: 0.06, my: 0.6, sy: 0.15, iuu: 1 / 0.0016, ivv: 1 / 0.0016, iuv: 0 };
  const md = i => { const a = U[i] - s.mu, b = V[i] - s.mv; return a * a * s.iuu + 2 * a * b * s.iuv + b * b * s.ivv; };
  const s0 = s; const s2 = one(i => md(i) < 6.25 && Y[i] > s0.my - 2.5 * s0.sy);
  return s2 || s;
}
// loose: geniş tolerans; ışığa bakmaz (koyu leke, kızarıklık, göz altı morluğu da cilt sayılır)
export function skinLikelihood(Y, U, V, st, loose = false, shine = true) {
  const out = new Float32Array(Y.length), mm = st.mu * st.mu + st.mv * st.mv || 1;
  const m0 = loose ? 3.5 : 2.2, m1 = loose ? 7 : 3.8, ylo = loose ? 0.06 : st.my - 3.4 * st.sy, yhi = loose ? 0.14 : st.my - 2.0 * st.sy;
  const mah = (a, b) => Math.sqrt(Math.max(0, a * a * st.iuu + 2 * a * b * st.iuv + b * b * st.ivv));
  for (let i = 0; i < Y.length; i++) {
    let m = mah(U[i] - st.mu, V[i] - st.mv);
    // parlama: aydınlık ve rengi solmuş cilt (renk, cilt renginin sıfıra doğru doğrusunda)
    if (shine && m > m0 && Y[i] > st.my + 0.5 * st.sy) {
      const t = clamp((U[i] * st.mu + V[i] * st.mv) / mm, 0.15, 1);
      m = Math.min(m, mah(U[i] - t * st.mu, V[i] - t * st.mv) + (1 - sstep(st.my, st.my + 0.12, Y[i])) * 3);
    }
    out[i] = (1 - sstep(m0, m1, m)) * sstep(ylo, yhi, Y[i]);
  }
  return out;
}

// RGBA → Y, U(Cb), V(Cr) düzlemleri (0..1, renk sıfır merkezli)
export function toYUV(R, G, B) {
  const n = R.length, Y = new Float32Array(n), U = new Float32Array(n), V = new Float32Array(n);
  for (let i = 0; i < n; i++) { const y = 0.299 * R[i] + 0.587 * G[i] + 0.114 * B[i]; Y[i] = y; U[i] = (B[i] - y) * 0.564; V[i] = (R[i] - y) * 0.713; }
  return { Y, U, V };
}
export function fromYUV(y, u, v) { const r = y + 1.403 * v, b = y + 1.773 * u, g = (y - 0.299 * r - 0.114 * b) / 0.587; return [r, g, b]; }

// ——— Klasik yüz bulma (model yokken): cilt bölgeleri, içlerinde yan yana iki koyu leke (göz) ve altlarında ağız ———
// img: {width,height,data}. Dönen yüzler makeFace biçiminde, approx: true.
export function findFacesClassic(img, { maxSide = 360 } = {}) {
  const { width: W0, height: H0, data } = img;
  const k = Math.min(1, maxSide / Math.max(W0, H0)), w = Math.max(8, Math.round(W0 * k)), h = Math.max(8, Math.round(H0 * k)), n = w * h;
  const Y = new Float32Array(n), U = new Float32Array(n), V = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = (Math.min(H0 - 1, Math.floor((y + 0.5) / k)) * W0 + Math.min(W0 - 1, Math.floor((x + 0.5) / k))) * 4, i = y * w + x;
    const r = data[p] / 255, g = data[p + 1] / 255, b = data[p + 2] / 255, yy = 0.299 * r + 0.587 * g + 0.114 * b;
    Y[i] = yy; U[i] = (b - yy) * 0.564; V[i] = (r - yy) * 0.713;
  }
  // geniş cilt aralığı (YCbCr; Cb 77..127, Cr 133..173 → sıfır merkezli)
  const sk = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const cb = U[i] * 255, cr = V[i] * 255; sk[i] = cb > -52 && cb < -1 && cr > 5 && cr < 46 && Y[i] > 0.15 && Y[i] < 0.97 && cr > -cb * 0.25 ? 1 : 0; }
  // kapatma: küçük delikler (göz, ağız) bileşeni bölmesin diye maske bulanıklaştırılıp eşiklenir
  const skS = gaussBlur(Float32Array.from(sk), w, h, Math.max(1, Math.min(w, h) / 120));
  const bin = new Uint8Array(n); for (let i = 0; i < n; i++) bin[i] = skS[i] > 0.45 ? 1 : 0;
  const lab = new Int32Array(n), faces = [], stack = [];
  const Yb = gaussBlur(Y, w, h, Math.max(1, Math.min(w, h) / 200));
  let id = 0;
  for (let s = 0; s < n; s++) {
    if (!bin[s] || lab[s]) continue;
    id++; let cnt = 0, x0 = w, y0 = h, x1 = -1, y1 = -1; stack.push(s); lab[s] = id;
    while (stack.length) {
      const i = stack.pop(), x = i % w, y = (i / w) | 0; cnt++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && bin[i - 1] && !lab[i - 1]) { lab[i - 1] = id; stack.push(i - 1); }
      if (x < w - 1 && bin[i + 1] && !lab[i + 1]) { lab[i + 1] = id; stack.push(i + 1); }
      if (y > 0 && bin[i - w] && !lab[i - w]) { lab[i - w] = id; stack.push(i - w); }
      if (y < h - 1 && bin[i + w] && !lab[i + w]) { lab[i + w] = id; stack.push(i + w); }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (cnt < n * 0.002 || bw < 10 || bh < 12) continue;
    // yüz büyük bir bölgenin (yüz+boyun+kol) üst kısmı olabilir: üstteki kareye bak
    const fh = Math.min(bh, Math.round(bw * 1.45)), fy1 = y0 + fh - 1;
    const f = eyesIn(Yb, U, V, lab, id, w, x0, y0, x1, fy1);
    if (!f) continue;
    const ip = ([x, y]) => [(x + 0.5) / k, (y + 0.5) / k];
    faces.push(faceFromEyes(ip(f.le), ip(f.re), f.mouth ? ip(f.mouth) : null, W0, H0, { score: Math.min(1, f.score) }));
  }
  faces.sort((a, b) => b.box.w * b.box.h - a.box.w * a.box.h);
  return faces.slice(0, 12);
}
// Bileşenin içinde göz çifti ara: cilt ortalamasından belirgin koyu, yatayda yan yana iki bölge
function eyesIn(Y, U, V, lab, id, w, x0, y0, x1, y1) {
  let s = 0, c = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * w + x; if (lab[i] === id) { s += Y[i]; c++; } }
  if (!c) return null;
  const my = s / c, bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  // aday koyu noktalar: üst %65'te, cilt dışında (delik) ya da çok koyu
  const cand = [];
  const ey0 = y0 + Math.round(bh * 0.12), ey1 = y0 + Math.round(bh * 0.62);
  const r = Math.max(1, Math.round(bw * 0.05));
  for (let y = ey0; y <= ey1; y += 1) for (let x = x0 + Math.round(bw * 0.1); x <= x1 - Math.round(bw * 0.1); x += 1) {
    const i = y * w + x, v = Y[i];
    if (v > my - 0.12) continue;
    // yerel en koyu nokta
    let ok = true;
    for (let dy = -r; dy <= r && ok; dy++) for (let dx = -r; dx <= r; dx++) { const j = i + dy * w + dx; if (j !== i && Y[j] < v) { ok = false; break; } }
    if (ok) cand.push([x, y, my - v]);
  }
  let best = null;
  for (let a = 0; a < cand.length; a++) for (let b = a + 1; b < cand.length; b++) {
    let [ax, ay, ad] = cand[a], [bx, by, bd] = cand[b];
    if (ax > bx) [ax, ay, ad, bx, by, bd] = [bx, by, bd, ax, ay, ad];
    const dx = bx - ax, dy = by - ay, dist = Math.hypot(dx, dy);
    if (dist < bw * 0.25 || dist > bw * 0.62 || Math.abs(dy) > dist * 0.3) continue;
    const mid = (ax + bx) / 2, sym = 1 - Math.abs(mid - (x0 + x1) / 2) / (bw * 0.5);
    if (sym < 0.55) continue;
    // ağız: gözlerin ortasının altında, kırmızımsı ya da koyu yatay bölge
    const ux = dx / dist, uy = dy / dist, cx = mid, cy = (ay + by) / 2;
    let mouth = null, ms = 0;
    for (let t = 0.75; t <= 1.35; t += 0.05) {
      const mx = Math.round(cx - uy * dist * t), myy = Math.round(cy + ux * dist * t);
      if (myy < 0 || myy >= Y.length / w || mx < 0 || mx >= w) continue;
      const i = myy * w + mx, sc = (V[i] - 0.06) * 6 + (my - Y[i]) * 2;
      if (sc > ms) { ms = sc; mouth = [mx, myy]; }
    }
    // gözün üstünde kaş olur: iki adayın da üstünde koyu bir aday varsa bu çift kaş değil göz
    const browOver = (px, py) => cand.some(([cx2, cy2]) => Math.abs(cx2 - px) < dist * 0.3 && py - cy2 > dist * 0.1 && py - cy2 < dist * 0.6);
    const brows = (browOver(ax, ay) ? 1 : 0) + (browOver(bx, by) ? 1 : 0);
    const score = Math.min(1, (ad + bd) * 2) * sym * (0.7 + Math.min(0.3, ms)) * (1 + 0.25 * brows) * (1 - Math.abs(dy) / dist);
    if (!best || score > best.score) best = { le: [ax, ay], re: [bx, by], mouth: ms > 0.15 ? mouth : null, score };
  }
  return best && best.score > 0.12 ? best : null;
}
