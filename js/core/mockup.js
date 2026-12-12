// Logo maketleri için çekirdek: logoyu bir sahnedeki dörtgene perspektifle (ve kupa gibi yüzeylerde
// silindir eğrisiyle) yerleştirir; sahnenin ışığını ve kıvrımlarını logoya geçirir. Tarayıcısız çalışır.
import { homography, invert3, mapPt } from './retouch.js';

const lumAt = (d, i) => (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;

// dst: sahne (ImageData benzeri, yerinde değişir), src: logo (saydam), quad: piksel köşeleri (sol üst, sağ üst, sağ alt, sol alt)
// o.curve: 0..1 silindir eğriliği (kupa), o.shade: 0..1 sahne ışığının logoya geçmesi, o.opacity, o.pad: kenar payı (0..0.4)
export function placeLogo(dst, src, quad, o = {}) {
  const { width: W, height: H, data: d } = dst, { width: sw, height: sh, data: s } = src;
  const Hm = homography(quad), Hi = invert3(Hm); if (!Hi) return dst;
  const shade = o.shade ?? 0.6, op = o.opacity ?? 1, curve = Math.max(0, Math.min(0.95, o.curve || 0)), pad = o.pad ?? 0;
  const A = curve * Math.PI / 2, sinA = Math.sin(A) || 1;
  // dörtgen oranına göre logoyu ortala (sığdır)
  const qw = (Math.hypot(quad[1][0] - quad[0][0], quad[1][1] - quad[0][1]) + Math.hypot(quad[2][0] - quad[3][0], quad[2][1] - quad[3][1])) / 2;
  const qh = (Math.hypot(quad[3][0] - quad[0][0], quad[3][1] - quad[0][1]) + Math.hypot(quad[2][0] - quad[1][0], quad[2][1] - quad[1][1])) / 2;
  const effW = curve ? qw * (A / sinA) : qw; // eğri yüzeyin açılmış genişliği
  const ra = (effW / Math.max(1, qh)) / (sw / sh);
  let u0 = pad, v0 = pad, us = 1 - 2 * pad, vs = 1 - 2 * pad;
  if (ra > 1) { u0 = (1 - us / ra) / 2; us = us / ra; } else { v0 = (1 - vs * ra) / 2; vs = vs * ra; }
  // dörtgen içi ortalama parlaklık (gölgelendirme referansı)
  const xs = quad.map(p => p[0]), ys = quad.map(p => p[1]);
  const bx0 = Math.max(0, Math.floor(Math.min(...xs))), bx1 = Math.min(W - 1, Math.ceil(Math.max(...xs))), by0 = Math.max(0, Math.floor(Math.min(...ys))), by1 = Math.min(H - 1, Math.ceil(Math.max(...ys)));
  let ref = 0, rn = 0;
  for (let y = by0; y <= by1; y += 3) for (let x = bx0; x <= bx1; x += 3) { const [u, v] = mapPt(Hi, x + 0.5, y + 0.5); if (u < 0 || u > 1 || v < 0 || v > 1) continue; ref += lumAt(d, (y * W + x) * 4); rn++; }
  ref = rn ? ref / rn : 0.5;
  const SS = [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]];
  for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
    let r = 0, g = 0, b = 0, a = 0;
    for (const [ox, oy] of SS) {
      let [u, v] = mapPt(Hi, x + ox, y + oy);
      if (u < 0 || u > 1 || v < 0 || v > 1) continue;
      if (curve) { const t = Math.asin(Math.max(-1, Math.min(1, (2 * u - 1) * sinA))); u = (t / A + 1) / 2; }
      const su = (u - u0) / us, sv = (v - v0) / vs;
      if (su < 0 || su > 1 || sv < 0 || sv > 1) continue;
      const fx = su * (sw - 1), fy = sv * (sh - 1), x0 = fx | 0, y0 = fy | 0, x1 = Math.min(sw - 1, x0 + 1), y1 = Math.min(sh - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
      const i00 = (y0 * sw + x0) * 4, i10 = (y0 * sw + x1) * 4, i01 = (y1 * sw + x0) * 4, i11 = (y1 * sw + x1) * 4;
      const w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
      const al = (s[i00 + 3] * w00 + s[i10 + 3] * w10 + s[i01 + 3] * w01 + s[i11 + 3] * w11) / 255;
      if (al <= 0) continue;
      // önceden çarpılmış ortalama
      r += (s[i00] * s[i00 + 3] * w00 + s[i10] * s[i10 + 3] * w10 + s[i01] * s[i01 + 3] * w01 + s[i11] * s[i11 + 3] * w11) / 255;
      g += (s[i00 + 1] * s[i00 + 3] * w00 + s[i10 + 1] * s[i10 + 3] * w10 + s[i01 + 1] * s[i01 + 3] * w01 + s[i11 + 1] * s[i11 + 3] * w11) / 255;
      b += (s[i00 + 2] * s[i00 + 3] * w00 + s[i10 + 2] * s[i10 + 3] * w10 + s[i01 + 2] * s[i01 + 3] * w01 + s[i11 + 2] * s[i11 + 3] * w11) / 255;
      a += al;
    }
    if (a <= 0) continue;
    const i = (y * W + x) * 4, cov = a / 4 * op;
    let f = 1;
    if (shade > 0) f = Math.max(0.25, Math.min(1.45, Math.pow(Math.max(0.02, lumAt(d, i)) / Math.max(0.02, ref), shade)));
    r = r / a * f; g = g / a * f; b = b / a * f;
    d[i] = d[i] + (Math.min(255, r) - d[i]) * cov;
    d[i + 1] = d[i + 1] + (Math.min(255, g) - d[i + 1]) * cov;
    d[i + 2] = d[i + 2] + (Math.min(255, b) - d[i + 2]) * cov;
  }
  return dst;
}

// Logonun baskın rengi koyu mu? (koyu zeminde beyaz çeşit seçmek için)
export function isDarkLogo(src) {
  const { data } = src; let l = 0, n = 0;
  for (let i = 0; i < data.length; i += 16) { const a = data[i + 3] / 255; if (a < 0.5) continue; l += lumAt(data, i); n++; }
  return n ? l / n < 0.45 : false;
}
export const lum = hex => { const v = parseInt(String(hex).slice(1, 7), 16); return (0.299 * (v >> 16 & 255) + 0.587 * (v >> 8 & 255) + 0.114 * (v & 255)) / 255; };

// Akıllı renk: logoyu tümden siyah/beyaz yapmak yerine yalnızca zeminde kaybolacak renksiz kısımlarını çevir.
// toDark: açık zemin için (beyaz/açık gri kısımlar koyulaşır), değilse koyu zemin için (siyah/koyu gri kısımlar beyazlaşır).
// Renkli kısım yoksa ya da çevrilen logo zeminde yine zayıf kalacaksa null döner (o zaman düz siyah/beyaz kullanılır).
export function adaptLogo(src, toDark) {
  const { data, width, height } = src, out = new Uint8ClampedArray(data);
  let n = 0, colored = 0, weak = 0;
  const ink = toDark ? 17 : 255;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]; if (a < 128) continue; n++;
    const r = data[i], g = data[i + 1], b = data[i + 2], sat = (Math.max(r, g, b) - Math.min(r, g, b)) / 255, l = lumAt(data, i);
    if (sat > 0.18) { colored++; if (toDark ? l > 0.82 : l < 0.22) weak++; continue; }
    if (toDark ? l > 0.62 : l < 0.38) { out[i] = out[i + 1] = out[i + 2] = ink; }
  }
  if (!n || colored / n < 0.04 || weak / n > 0.08) return null;
  return { data: out, width, height };
}
