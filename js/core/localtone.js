// Akıllı ışık: yerel ton eşleme (kenar koruyan taban/ayrıntı ayrımı).
// Lightroom'un "Gölgeler/Parlak alanlar"ı gibi yerel çalışır: pencereli iç mekânda oda aydınlanır, pencere geri gelir,
// ters ışıkta bina açılır, gökyüzü yanmaz. Parlaklık log alanında yönlendirmeli süzgeçle (He ve ark.) taban ve ayrıntıya
// ayrılır; yalnız taban sıkıştırılır, ayrıntı korunur (hale yapmaz). Katsayılar küçük ızgarada hesaplanır, tam
// çözünürlükte uygulanır: 12 MP fotoğrafta da hafif. Yarıçap görüntü boyuna orantılı: taslak ve tam kalite aynı görünür.
import { boxMean } from './guided.js';

const S2L = new Float32Array(256);
for (let i = 0; i < 256; i++) { const v = i / 255; S2L[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
const GN = 4096, L2S = new Float32Array(GN + 1);
for (let i = 0; i <= GN; i++) { const v = i / GN; L2S[i] = 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055); }
const toS = v => { if (v <= 0) return 0; if (v >= 1) return 255; const f = v * GN, i = f | 0; return L2S[i] + (L2S[i + 1] - L2S[i]) * (f - i); };
const FLOOR = 1 / 1024; // −10 durak: bundan karanlığı gürültüdür, kaldırılmaz
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Log parlaklığı küçük ızgaraya alan ortalamasıyla indir
export function logGrid(img, work = 384) {
  const { width: W, height: H, data: D } = img;
  const k = Math.min(1, work / Math.max(W, H)), ww = Math.max(2, Math.round(W * k)), wh = Math.max(2, Math.round(H * k));
  const s = new Float32Array(ww * wh), c = new Float32Array(ww * wh);
  const step = Math.max(1, Math.floor(Math.sqrt((W * H) / (ww * wh * 16)))); // hücre başına ~16 örnek yeter
  for (let y = 0; y < H; y += step) {
    const gy = Math.min(wh - 1, (y * wh / H) | 0);
    for (let x = 0; x < W; x += step) {
      const p = (y * W + x) * 4; if (D[p + 3] < 8) continue;
      const Y = 0.2126 * S2L[D[p]] + 0.7152 * S2L[D[p + 1]] + 0.0722 * S2L[D[p + 2]];
      const i = gy * ww + Math.min(ww - 1, (x * ww / W) | 0); s[i] += Math.log2(Y + FLOOR); c[i]++;
    }
  }
  let mean = 0, mc = 0; for (let i = 0; i < s.length; i++) if (c[i]) { mean += s[i]; mc += c[i]; }
  mean = mc ? mean / mc : -2.5;
  for (let i = 0; i < s.length; i++) s[i] = c[i] ? s[i] / c[i] : mean;
  return { L: s, w: ww, h: wh };
}

// Gri yönlendirmeli süzgeç (kendisi rehber): q = a·I + b; ortalama katsayılar döner
export function grayGuided(I, w, h, r, eps) {
  const n = w * h, tmp = new Float32Array(n), mI = boxMean(I, w, h, r, new Float32Array(n), tmp);
  const II = new Float32Array(n); for (let i = 0; i < n; i++) II[i] = I[i] * I[i];
  const mII = boxMean(II, w, h, r, new Float32Array(n), tmp);
  const A = new Float32Array(n), B = new Float32Array(n);
  for (let i = 0; i < n; i++) { const v = mII[i] - mI[i] * mI[i]; const a = v / (v + eps); A[i] = a; B[i] = mI[i] - a * mI[i]; }
  return { a: boxMean(A, w, h, r, new Float32Array(n), tmp), b: boxMean(B, w, h, r, new Float32Array(n), tmp) };
}

// Fotoğrafın yerel ışık aralığı (durak): taban katmanının %3 ve %97 dilimleri arası. Normal fotoğraf ~3–5, ters ışık 6+.
export function lightRange(img) {
  const g = logGrid(img, 96), r = Math.max(1, Math.round(Math.max(g.w, g.h) * 0.04));
  const C = grayGuided(g.L, g.w, g.h, r, 0.35), base = new Float32Array(g.L.length);
  for (let i = 0; i < base.length; i++) base[i] = C.a[i] * g.L[i] + C.b[i];
  const s = Array.from(base).sort((x, y) => x - y), q = t => s[Math.min(s.length - 1, Math.floor(t * s.length))];
  return { range: q(0.97) - q(0.03), lo: q(0.03), hi: q(0.97), med: q(0.5) };
}

// Taban için hedef (log2 doğrusal parlaklık). Gölgeler orta griye doğru açılır, yalnız çok parlak yerler (gökyüzü, pencere)
// biraz bastırılır: beyaz duvar beyaz kalır. k 0..1.
export const SHADOW_T = -2.3, HIGH_T = -0.25;
export function toneTarget(B, k) {
  let t = B;
  if (B < SHADOW_T) {
    t = SHADOW_T - (SHADOW_T - B) * (1 - 0.7 * k);
    const deep = clamp((B + 9.5) / 2.5, 0, 1); // −9 durak altı: gece, saf siyah; kaldırılmaz
    t = B + (t - B) * deep;
  } else if (B > HIGH_T) t = HIGH_T + (B - HIGH_T) * (1 - 0.5 * k);
  return clamp(t, B - 1.0 * k, B + 3 * k);
}

// img (RGBA ImageData) yerinde. amount 0..100.
export function localTone(img, amount, { work = 384 } = {}) {
  const k = clamp(amount / 100, 0, 1); if (!k) return img;
  const { width: W, height: H, data: D } = img;
  const g = logGrid(img, work), ww = g.w, wh = g.h;
  const r = Math.max(2, Math.round(Math.max(ww, wh) * 0.045));
  const C = grayGuided(g.L, ww, wh, r, 0.35);
  const dk = 0.18 * k; // ayrıntı (doku) hafifçe artar: sıkıştırılmış fotoğraf düz görünmesin
  const sx = ww / W, sy = wh / H, A = C.a, Bc = C.b, rA = new Float32Array(ww), rB = new Float32Array(ww);
  const X0 = new Int32Array(W), X1 = new Int32Array(W), TX = new Float32Array(W);
  for (let x = 0; x < W; x++) { let gx = (x + 0.5) * sx - 0.5; gx = gx < 0 ? 0 : gx > ww - 1 ? ww - 1 : gx; X0[x] = gx | 0; X1[x] = X0[x] + 1 < ww ? X0[x] + 1 : X0[x]; TX[x] = gx - X0[x]; }
  for (let y = 0; y < H; y++) {
    let gy = (y + 0.5) * sy - 0.5; gy = gy < 0 ? 0 : gy > wh - 1 ? wh - 1 : gy;
    const y0 = gy | 0, y1 = y0 + 1 < wh ? y0 + 1 : y0, ty = gy - y0, o0 = y0 * ww, o1 = y1 * ww;
    for (let i = 0; i < ww; i++) { rA[i] = A[o0 + i] * (1 - ty) + A[o1 + i] * ty; rB[i] = Bc[o0 + i] * (1 - ty) + Bc[o1 + i] * ty; }
    for (let x = 0; x < W; x++) {
      const p = (y * W + x) * 4; if (D[p + 3] === 0) continue;
      const x0 = X0[x], x1 = X1[x], tx = TX[x];
      const a = rA[x0] + (rA[x1] - rA[x0]) * tx, b = rB[x0] + (rB[x1] - rB[x0]) * tx;
      let R = S2L[D[p]], G = S2L[D[p + 1]], Bl = S2L[D[p + 2]];
      const Y = 0.2126 * R + 0.7152 * G + 0.0722 * Bl, L = Math.log2(Y + FLOOR);
      const Bs = a * L + b, gain = toneTarget(Bs, k) - Bs + (L - Bs) * dk;
      if (gain > -0.005 && gain < 0.005) continue;
      const f = Math.pow(2, gain); R *= f; G *= f; Bl *= f;
      // parlakta yumuşak sıkıştırma (açılan orta ton beyaza vurmasın, renk tonu korunur)
      const mx = R > G ? (R > Bl ? R : Bl) : (G > Bl ? G : Bl);
      if (mx > 0.92) { const c = (0.92 + 0.08 * (1 - Math.exp(-(mx - 0.92) / 0.08))) / mx; R *= c; G *= c; Bl *= c; }
      D[p] = toS(R); D[p + 1] = toS(G); D[p + 2] = toS(Bl);
    }
  }
  return img;
}
