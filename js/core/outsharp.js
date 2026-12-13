// Çıkış netleştirmesi ("Ekran için"): küçültmeden sonra, hedef boyuta göre ayarlı, kenara duyarlı netlik.
// - Yalnız parlaklığa (luma) uygulanır: renk saçağı olmaz.
// - Kenar maskesi: düz alanlar (gökyüzü, duvar, düz zemin) ve hafif gren olduğu gibi kalır.
// - Hale sınırı: sonuç çevredeki 3×3 en koyu / en açık değerin biraz dışına taşamaz; yazı keskinleşir ama
//   etrafında beyaz/siyah çizgi (hale) oluşmaz.
// - Küçültme oranına uyar: büyük oranda küçültülen fotoğraf daha çok, zaten 1080 olan tasarım daha az netleşir.
// Saf JS: Node'da test edilir, Web Worker'da çalışır.

export const SCREEN_PRESETS = [
  { id: 'off', label: 'Kapalı', amount: 0 },
  { id: 'low', label: 'Hafif', amount: 0.25 },
  { id: 'std', label: 'Standart', amount: 0.45 },
  { id: 'high', label: 'Güçlü', amount: 0.7 },
];
export function presetForAmount(on, amount) {
  if (!on || !amount) return 'off';
  let best = SCREEN_PRESETS[1], d = Infinity;
  for (const p of SCREEN_PRESETS.slice(1)) { const dd = Math.abs(p.amount - amount); if (dd < d) { d = dd; best = p; } }
  return d < 0.03 ? best.id : null;
}

/**
 * Hedef boyuta göre parametreler. amount: kullanıcı ayarı (0..1), factor: kaynak/çıkış küçültme oranı (≥1)
 * Lightroom'daki "Ekran için" çıkış netliğine benzer: yarıçap çıkış pikselinde ~0.6-0.9 px.
 */
export function sharpParams(amount, factor = 1) {
  const f = Math.max(1, factor || 1);
  const lf = Math.log2(f);
  const k = Math.max(0.6, Math.min(1.15, 0.6 + 0.3 * lf)); // 1× → 0.6, 2× → 0.9, 4× ve üstü → ~1.15
  return {
    amount: Math.max(0, amount) * 2.2 * k,
    radius: Math.max(0.55, Math.min(0.95, 0.6 + 0.15 * lf)),
    edgeLo: 4, edgeHi: 20, // Sobel/4 eşikleri (0-255): altı düz alan, üstü tam netlik
    halo: 6 + 6 * Math.max(0, amount), // 3×3 komşu aralığının dışına en fazla bu kadar taşabilir
  };
}

function gaussKernel(sigma) {
  const r = Math.max(1, Math.ceil(sigma * 3)), k = new Float32Array(r * 2 + 1);
  let s = 0;
  for (let i = -r; i <= r; i++) { const v = Math.exp(-(i * i) / (2 * sigma * sigma)); k[i + r] = v; s += v; }
  for (let i = 0; i < k.length; i++) k[i] /= s;
  return { k, r };
}

/**
 * data: RGBA Uint8ClampedArray (yerinde değiştirilir). params: sharpParams() çıktısı ya da { amount, radius, ... }
 * Döner: data
 */
export function outputSharpen(data, w, h, params) {
  const P = { radius: 0.7, edgeLo: 4, edgeHi: 20, halo: 8, ...params };
  if (!(P.amount > 0) || w < 3 || h < 3) return data;
  const n = w * h, Y = new Float32Array(n);
  for (let i = 0, p = 0; i < n; i++, p += 4) Y[i] = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
  // ayrılabilir Gauss bulanıklığı
  const { k, r } = gaussKernel(P.radius);
  const T = new Float32Array(n), B = new Float32Array(n);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let t = -r; t <= r; t++) { let xx = x + t; xx = xx < 0 ? 0 : xx >= w ? w - 1 : xx; s += Y[row + xx] * k[t + r]; }
      T[row + x] = s;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let t = -r; t <= r; t++) { let yy = y + t; yy = yy < 0 ? 0 : yy >= h ? h - 1 : yy; s += T[yy * w + x] * k[t + r]; }
      B[y * w + x] = s;
    }
  }
  const lo = P.edgeLo, span = Math.max(1e-3, P.edgeHi - P.edgeLo), amt = P.amount, halo = P.halo;
  for (let y = 0; y < h; y++) {
    const y0 = y > 0 ? y - 1 : 0, y1 = y < h - 1 ? y + 1 : h - 1;
    for (let x = 0; x < w; x++) {
      const x0 = x > 0 ? x - 1 : 0, x1 = x < w - 1 ? x + 1 : w - 1;
      const i = y * w + x, p = i * 4;
      if (data[p + 3] === 0) continue;
      const a = Y[y0 * w + x0], b = Y[y0 * w + x], c = Y[y0 * w + x1], d = Y[y * w + x0], e = Y[i], f = Y[y * w + x1], g = Y[y1 * w + x0], hh = Y[y1 * w + x], ii = Y[y1 * w + x1];
      // kenar şiddeti (Sobel, 0-255 ölçeğine yakın)
      const gx = (c + 2 * f + ii - a - 2 * d - g) * 0.25, gy = (g + 2 * hh + ii - a - 2 * b - c) * 0.25;
      const gm = Math.sqrt(gx * gx + gy * gy);
      if (gm <= lo) continue;
      let m = (gm - lo) / span; if (m > 1) m = 1; m = m * m * (3 - 2 * m);
      let ny = e + amt * m * (e - B[i]);
      // hale sınırı
      const mn = Math.min(a, b, c, d, e, f, g, hh, ii), mx = Math.max(a, b, c, d, e, f, g, hh, ii);
      if (ny > mx + halo) ny = mx + halo; else if (ny < mn - halo) ny = mn - halo;
      const dY = ny - e;
      if (dY > -0.5 && dY < 0.5) continue;
      data[p] = data[p] + dY; data[p + 1] = data[p + 1] + dY; data[p + 2] = data[p + 2] + dY;
    }
  }
  return data;
}

// Basit ölçüm: bir yatay kenar profilinde (satır) en büyük komşu fark — testler ve önizleme için
export function edgeContrast(data, w, h, y) {
  let m = 0;
  for (let x = 1; x < w; x++) { const a = (y * w + x - 1) * 4, b = (y * w + x) * 4; const d = Math.abs(data[b] - data[a]); if (d > m) m = d; }
  return m;
}
