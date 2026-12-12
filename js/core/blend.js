// Karışım modları. Çoğu tarayıcının kendi (hızlı) motoruyla çizilir;
// tarayıcıda olmayanlar burada piksel piksel hesaplanır.
export const BLEND_GROUPS = [
  { label: 'Normal', modes: ['normal', 'dissolve'] },
  { label: 'Koyulaştır', modes: ['darken', 'multiply', 'color-burn', 'linear-burn', 'darker-color'] },
  { label: 'Açıklaştır', modes: ['lighten', 'screen', 'color-dodge', 'add', 'lighter-color'] },
  { label: 'Kontrast', modes: ['overlay', 'soft-light', 'hard-light', 'vivid-light', 'linear-light', 'pin-light', 'hard-mix'] },
  { label: 'Fark', modes: ['difference', 'exclusion', 'subtract', 'divide'] },
  { label: 'Renk', modes: ['hue', 'saturation', 'color', 'luminosity'] },
];

export const BLEND_LABELS = {
  normal: 'Normal', dissolve: 'Dağıt (Dissolve)',
  darken: 'Koyulaştır (Darken)', multiply: 'Çarp (Multiply)', 'color-burn': 'Renk yak (Color Burn)', 'linear-burn': 'Doğrusal yak (Linear Burn)', 'darker-color': 'Koyu renk (Darker Color)',
  lighten: 'Açıklaştır (Lighten)', screen: 'Ekran (Screen)', 'color-dodge': 'Renk soldur (Color Dodge)', add: 'Ekle (Add)', 'lighter-color': 'Açık renk (Lighter Color)',
  overlay: 'Kaplama (Overlay)', 'soft-light': 'Yumuşak ışık (Soft Light)', 'hard-light': 'Sert ışık (Hard Light)', 'vivid-light': 'Canlı ışık (Vivid Light)', 'linear-light': 'Doğrusal ışık (Linear Light)', 'pin-light': 'İğne ışık (Pin Light)', 'hard-mix': 'Sert karışım (Hard Mix)',
  difference: 'Fark (Difference)', exclusion: 'Dışlama (Exclusion)', subtract: 'Çıkar (Subtract)', divide: 'Böl (Divide)',
  hue: 'Ton (Hue)', saturation: 'Doygunluk (Saturation)', color: 'Renk (Color)', luminosity: 'Parlaklık (Luminosity)',
};
export const BLEND_ORDER = BLEND_GROUPS.flatMap(g => g.modes);

// Tarayıcı canvas'ının doğrudan desteklediği modlar.
export const NATIVE = {
  normal: 'source-over', darken: 'darken', multiply: 'multiply', 'color-burn': 'color-burn',
  lighten: 'lighten', screen: 'screen', 'color-dodge': 'color-dodge', add: 'lighter',
  overlay: 'overlay', 'soft-light': 'soft-light', 'hard-light': 'hard-light',
  difference: 'difference', exclusion: 'exclusion', hue: 'hue', saturation: 'saturation', color: 'color', luminosity: 'luminosity',
};
export const isNative = m => Object.prototype.hasOwnProperty.call(NATIVE, m);

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
// Ayrılabilir modlar: b = arka (backdrop), s = kaynak; 0..1
export const SEP = {
  normal: (b, s) => s,
  multiply: (b, s) => b * s,
  screen: (b, s) => b + s - b * s,
  darken: (b, s) => Math.min(b, s),
  lighten: (b, s) => Math.max(b, s),
  difference: (b, s) => Math.abs(b - s),
  exclusion: (b, s) => b + s - 2 * b * s,
  add: (b, s) => Math.min(1, b + s),
  subtract: (b, s) => Math.max(0, b - s),
  divide: (b, s) => (s <= 0 ? (b <= 0 ? 0 : 1) : Math.min(1, b / s)),
  'linear-burn': (b, s) => Math.max(0, b + s - 1),
  'color-burn': (b, s) => (b >= 1 ? 1 : s <= 0 ? 0 : 1 - Math.min(1, (1 - b) / s)),
  'color-dodge': (b, s) => (b <= 0 ? 0 : s >= 1 ? 1 : Math.min(1, b / (1 - s))),
  'hard-light': (b, s) => (s <= 0.5 ? b * 2 * s : SEP.screen(b, 2 * s - 1)),
  overlay: (b, s) => SEP['hard-light'](s, b),
  'soft-light': (b, s) => {
    if (s <= 0.5) return b - (1 - 2 * s) * b * (1 - b);
    const d = b <= 0.25 ? ((16 * b - 12) * b + 4) * b : Math.sqrt(b);
    return b + (2 * s - 1) * (d - b);
  },
  'vivid-light': (b, s) => (s <= 0.5 ? SEP['color-burn'](b, 2 * s) : SEP['color-dodge'](b, 2 * s - 1)),
  'linear-light': (b, s) => clamp01(b + 2 * s - 1),
  'pin-light': (b, s) => (s <= 0.5 ? Math.min(b, 2 * s) : Math.max(b, 2 * s - 1)),
  'hard-mix': (b, s) => (b + s >= 1 ? 1 : 0),
};

// Ayrılamayan modlar (W3C compositing spec)
const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
function clipColor(c) {
  const L = lum(...c), n = Math.min(...c), x = Math.max(...c);
  let [r, g, b] = c;
  if (n < 0) { r = L + ((r - L) * L) / (L - n); g = L + ((g - L) * L) / (L - n); b = L + ((b - L) * L) / (L - n); }
  if (x > 1) { r = L + ((r - L) * (1 - L)) / (x - L); g = L + ((g - L) * (1 - L)) / (x - L); b = L + ((b - L) * (1 - L)) / (x - L); }
  return [r, g, b];
}
function setLum(c, l) { const d = l - lum(...c); return clipColor([c[0] + d, c[1] + d, c[2] + d]); }
const sat = c => Math.max(...c) - Math.min(...c);
function setSat(c, s) {
  const idx = [0, 1, 2].sort((a, b) => c[a] - c[b]);
  const out = [0, 0, 0];
  const [mn, md, mx] = idx;
  if (c[mx] > c[mn]) { out[md] = ((c[md] - c[mn]) * s) / (c[mx] - c[mn]); out[mx] = s; }
  out[mn] = 0;
  return out;
}
export const NONSEP = {
  hue: (B, S) => setLum(setSat(S, sat(B)), lum(...B)),
  saturation: (B, S) => setLum(setSat(B, sat(S)), lum(...B)),
  color: (B, S) => setLum(S, lum(...B)),
  luminosity: (B, S) => setLum(B, lum(...S)),
  'darker-color': (B, S) => (B[0] + B[1] + B[2] <= S[0] + S[1] + S[2] ? B : S),
  'lighter-color': (B, S) => (B[0] + B[1] + B[2] >= S[0] + S[1] + S[2] ? B : S),
};

// Hafif sahte rastgele sayı (dissolve deseni kararlı kalsın diye piksel konumuna bağlı)
const hash = i => { let x = (i * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; return (x >>> 0) / 4294967296; };

// dst: arka plan ImageData.data (yerinde değişir), src: katman ImageData.data, opacity 0..1
export function blendInto(dst, src, mode, opacity = 1) {
  const sep = SEP[mode], ns = NONSEP[mode];
  if (!sep && !ns && mode !== 'dissolve') throw new Error('Bilinmeyen karışım modu: ' + mode);
  const n = dst.length;
  for (let i = 0; i < n; i += 4) {
    let as = (src[i + 3] / 255) * opacity;
    if (as <= 0) continue;
    const ab = dst[i + 3] / 255;
    const sr = src[i] / 255, sg = src[i + 1] / 255, sb = src[i + 2] / 255;
    const br = dst[i] / 255, bg = dst[i + 1] / 255, bb = dst[i + 2] / 255;
    let mr, mg, mb;
    if (mode === 'dissolve') {
      if (hash(i >> 2) > as) continue;
      as = 1; mr = sr; mg = sg; mb = sb;
    } else if (sep) { mr = sep(br, sr); mg = sep(bg, sg); mb = sep(bb, sb); }
    else { [mr, mg, mb] = ns([br, bg, bb], [sr, sg, sb]); }
    // W3C: Cs' = (1 - αb)·Cs + αb·B(Cb, Cs); sonra source-over
    const ao = as + ab * (1 - as);
    const mix = (s, b, m) => (as * ((1 - ab) * s + ab * m) + (1 - as) * ab * b) / ao;
    dst[i] = Math.round(clamp01(mix(sr, br, mr)) * 255);
    dst[i + 1] = Math.round(clamp01(mix(sg, bg, mg)) * 255);
    dst[i + 2] = Math.round(clamp01(mix(sb, bb, mb)) * 255);
    dst[i + 3] = Math.round(ao * 255);
  }
  return dst;
}
