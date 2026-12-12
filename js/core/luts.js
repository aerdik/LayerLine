// Atmosfer paketleri: renk derecelendirme reçetelerinden üretilen 3B LUT'lar (33³).
// Her paket "hava" verir; güç kaydırıcısıyla karıştırılır, ten ve beyazlar develop.js'te korunur.
import { clamp } from './util.js';
import { rgb2hsl, hsl2rgb, bakeLut, sampleLut } from './develop.js';

const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
const tintRgb = (hue, s) => hsl2rgb(hue, 1, 0.5).map(v => (v - 0.5) * s);

// Reçete → fonksiyon
export function grade(g) {
  const sh = g.shadows ? tintRgb(g.shadows[0], g.shadows[1]) : [0, 0, 0];
  const mid = g.mids ? tintRgb(g.mids[0], g.mids[1]) : [0, 0, 0];
  const hi = g.highs ? tintRgb(g.highs[0], g.highs[1]) : [0, 0, 0];
  return (r, gg, b) => {
    let R = r, G = gg, B = b;
    // seviye: kaldırma (fade/matte), kazanç, gama
    if (g.lift || g.gain || g.gamma) {
      const L0 = g.lift || 0, G1 = g.gain ?? 1, gm = g.gamma ?? 1;
      const f = v => Math.pow(clamp(L0 + v * (G1 - L0), 0, 1), 1 / gm);
      R = f(R); G = f(G); B = f(B);
    }
    // kontrast (S eğrisi)
    if (g.contrast) {
      const k = g.contrast; const s = v => { const x = v - 0.5; return clamp(0.5 + x * (1 + k) - (k > 0 ? 4 * k * x * x * x : 0) * 0.9, 0, 1); };
      R = s(R); G = s(G); B = s(B);
    }
    const Y = luma(R, G, B);
    // bölünmüş tonlama: gölge / orta / parlak renk
    const ws = 1 - smooth(0.0, 0.55, Y), wh = smooth(0.45, 1, Y), wm = 1 - ws - wh;
    R += sh[0] * ws + mid[0] * wm + hi[0] * wh; G += sh[1] * ws + mid[1] * wm + hi[1] * wh; B += sh[2] * ws + mid[2] * wm + hi[2] * wh;
    // ton/doygunluk kaydırmaları
    if (g.sat != null || g.hueShift || g.tealOrange || g.greens || g.bw) {
      let [h, s, l] = rgb2hsl(clamp(R, 0, 1), clamp(G, 0, 1), clamp(B, 0, 1));
      if (g.tealOrange) {
        // ten tonlarını turuncuya, maviyi/yeşili camgöbeğine çek
        const k = g.tealOrange;
        if (h > 90 && h < 260) h += (190 - h) * 0.35 * k; else if (h < 70 || h > 330) { const hh = h > 330 ? h - 360 : h; h = hh + (28 - hh) * 0.3 * k; }
      }
      if (g.greens) { const w = Math.max(0, 1 - Math.abs(h - 110) / 55); h += g.greens[0] * w; s = clamp(s * (1 + g.greens[1] * w), 0, 1); }
      if (g.hueShift) h += g.hueShift;
      if (g.sat != null) s = clamp(s * g.sat, 0, 1);
      if (g.bw) s = 0;
      [R, G, B] = hsl2rgb(h, s, l);
    }
    if (g.warm) { R += g.warm * 0.06; B -= g.warm * 0.06; }
    if (g.fadeHi) { const t = smooth(0.7, 1, luma(R, G, B)); R -= g.fadeHi * t * 0.12; G -= g.fadeHi * t * 0.12; B -= g.fadeHi * t * 0.12; }
    return [clamp(R, 0, 1), clamp(G, 0, 1), clamp(B, 0, 1)];
  };
}

// Paketler: genel atmosferler + sektör setleri
export const LUT_PACKS = [
  { id: 'gunbatimi', label: 'Sıcak gün batımı', set: 'atmosfer', g: { shadows: [265, 0.06], highs: [32, 0.16], warm: 0.6, sat: 1.12, contrast: 0.12 } },
  { id: 'temizgunduz', label: 'Temiz gündüz', set: 'atmosfer', g: { highs: [205, 0.03], sat: 1.08, contrast: 0.1, gain: 1.03 } },
  { id: 'sinematik', label: 'Sinematik akşam', set: 'atmosfer', g: { shadows: [195, 0.12], highs: [30, 0.1], tealOrange: 0.8, contrast: 0.18, sat: 0.95, lift: 0.02 } },
  { id: 'sicakic', label: 'Sıcak iç mekan', set: 'atmosfer', g: { mids: [35, 0.07], highs: [40, 0.06], warm: 0.35, sat: 1.04, gamma: 1.05 } },
  { id: 'ferahbeyaz', label: 'Ferah beyaz', set: 'atmosfer', g: { gamma: 1.12, gain: 1.04, sat: 0.92, highs: [210, 0.02], contrast: -0.04 } },
  { id: 'lukskoyu', label: 'Lüks koyu', set: 'atmosfer', g: { gamma: 0.88, contrast: 0.22, shadows: [220, 0.06], highs: [38, 0.06], sat: 0.88, fadeHi: 0.2 } },
  { id: 'istah', label: 'İştah açıcı sıcak', set: 'yemek', g: { mids: [28, 0.08], warm: 0.45, sat: 1.18, contrast: 0.14, greens: [-6, 0.15] } },
  { id: 'taze', label: 'Taze ve canlı', set: 'yemek', g: { sat: 1.15, greens: [4, 0.3], contrast: 0.1, gain: 1.03 } },
  { id: 'kahve', label: 'Kahve tonu', set: 'yemek', g: { shadows: [25, 0.1], mids: [30, 0.06], sat: 0.9, contrast: 0.12, lift: 0.02 } },
  { id: 'metalik', label: 'Soğuk metalik', set: 'galeri', g: { shadows: [215, 0.1], highs: [200, 0.05], sat: 0.85, contrast: 0.22, warm: -0.3 } },
  { id: 'showroom', label: 'Parlak showroom', set: 'galeri', g: { gamma: 1.06, contrast: 0.16, sat: 1.1, highs: [210, 0.03] } },
  { id: 'gecesehir', label: 'Gece şehir', set: 'galeri', g: { shadows: [230, 0.14], highs: [300, 0.06], tealOrange: 0.5, contrast: 0.2, gamma: 0.92 } },
  { id: 'emlakferah', label: 'Ferah emlak', set: 'emlak', g: { gamma: 1.08, gain: 1.03, sat: 1.04, greens: [6, 0.1], highs: [205, 0.02] } },
  { id: 'emlakaksam', label: 'Akşam villası', set: 'emlak', g: { shadows: [240, 0.08], highs: [30, 0.14], warm: 0.35, contrast: 0.14, sat: 1.06 } },
  { id: 'emlakgok', label: 'Mavi gökyüzü', set: 'emlak', g: { tealOrange: 0.35, sat: 1.1, contrast: 0.08, greens: [5, 0.12] } },
  { id: 'pastel', label: 'Moda pastel', set: 'giyim', g: { lift: 0.05, sat: 0.8, contrast: -0.06, highs: [330, 0.04], shadows: [200, 0.04] } },
  { id: 'filmsoluk', label: 'Film soluk', set: 'giyim', g: { lift: 0.06, fadeHi: 0.3, shadows: [180, 0.06], highs: [40, 0.06], sat: 0.85, contrast: 0.08 } },
  { id: 'siyahbeyaz', label: 'Siyah beyaz', set: 'giyim', g: { bw: true, contrast: 0.2 } },
  { id: 'celik', label: 'Çelik mavi', set: 'sanayi', g: { shadows: [210, 0.12], mids: [205, 0.04], sat: 0.8, contrast: 0.2 } },
  { id: 'endustri', label: 'Endüstriyel sert', set: 'sanayi', g: { contrast: 0.3, sat: 0.75, shadows: [30, 0.05], highs: [45, 0.05], gamma: 0.95 } },
];
export const LUT_SETS = [
  { id: 'atmosfer', label: 'Atmosfer' }, { id: 'emlak', label: 'Emlak' }, { id: 'yemek', label: 'Yemek' },
  { id: 'galeri', label: 'Oto galeri' }, { id: 'giyim', label: 'Giyim' }, { id: 'sanayi', label: 'Sanayi' }, { id: 'benim', label: 'Benim paketlerim' },
];

const baked = new Map();
const custom = new Map(); // id → { label, lut:{N,t} } (içe alınan .cube dosyaları)
export function registerCustomLut(id, label, lut) { custom.set(id, { id, label, lut, set: 'benim' }); baked.delete(id); }
export function customLuts() { return [...custom.values()]; }
export function allPacks() { return [...LUT_PACKS, ...customLuts()]; }
export function packById(id) { return LUT_PACKS.find(p => p.id === id) || custom.get(id) || null; }

// develop.js için: id → (r,g,b) => [r,g,b]
export function lutFor(id) {
  if (!baked.has(id)) {
    const p = packById(id); if (!p) return null;
    baked.set(id, p.lut || bakeLut(grade(p.g), 33));
  }
  const L = baked.get(id);
  return (r, g, b) => sampleLut(L, r, g, b);
}
