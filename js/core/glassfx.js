// Cam ve ışık efektleri: sıvı cam (iPhone gibi), buzlu cam, şeffaf cam, akrilik, cam kart,
// renk geçişli cam, neon, parlayan kontur, yumuşak ışıma, bokeh, ışık sızıntısı, hologram,
// krom, altın varak, iç gölge, parlak üst ışık, mat kart, kabartma, iki renk ton.
// Hepsi katman efekti listesine (L.effects, makeFx) girer; effects.js bu modülü çağırır.
// "Arka plan" (backdrop) efektleri katmanın altında zaten çizilmiş olanı okur, küçültüp
// bulanıklaştırır, katmanın biçiminde kırar. Bütün ölçüler belge pikselindedir: önizleme ve
// tam çözünürlüklü dışa aktarma aynı görünür. Saf hesaplar (mesafe alanı, kırılma, bulanıklık,
// önbellek) DOM'suz çalışır ve Node'da test edilir; tuval işleri fonksiyonların içindedir.
import { clamp } from './util.js';

// ——— Parametre tanımları ———
// p: [anahtar, etiket, min, max, birim]
const GLASS_PARAMS = [
  ['opacity', 'Görünürlük (saydamlık)', 0, 100, '%'],
  ['blur', 'Buzlanma (bulanıklık)', 0, 80, 'px'],
  ['refract', 'Kırılma', 0, 100, '%'],
  ['mag', 'Büyütme (mercek)', 0, 60, '%'],
  ['disp', 'Renk kayması (kromatik)', 0, 100, '%'],
  ['edge', 'Kenar eğimi (kalınlık)', 2, 120, 'px'],
  ['light', 'Kenar ışığı', 0, 100, '%'],
  ['angle', 'Işık yönü', -180, 180, '°'],
  ['tint', 'Renk tonu gücü', 0, 100, '%'],
  ['sat', 'Arkadakinin doygunluğu', 0, 200, '%'],
  ['bright', 'Parlaklık', -50, 50, ''],
  ['grain', 'Kumlanma (gren)', 0, 100, '%'],
  ['streak', 'Yansıma çizgisi', 0, 100, '%'],
  ['border', 'Çerçeve çizgisi', 0, 100, '%'],
  ['shadow', 'Gölge', 0, 100, '%'],
  ['radius', 'Köşe yuvarlaklığı', 0, 400, 'px'],
  ['fill', 'Katmanın kendi rengi', 0, 100, '%'],
];
const GLASS_BASE = { opacity: 100, blur: 0, refract: 0, mag: 0, disp: 0, edge: 16, light: 50, angle: -135, color: '#ffffff', tint: 10, sat: 100, bright: 0, grain: 0, streak: 0, border: 0, shadow: 20, radius: 0, fill: 0 };
const glass = (label, short, over, extra = {}) => ({
  label, short, group: 'glass', cat: 'cam', backdrop: true,
  def: { ...GLASS_BASE, ...over },
  params: extra.params || GLASS_PARAMS, colors: extra.colors || ['color'],
  colorLabels: { color: 'Ton rengi', color2: 'İkinci ton rengi' },
});

export const GLASS_FX = {
  liquidGlass: glass('Sıvı cam (iPhone gibi)', 'Sıvı cam', { blur: 2, refract: 70, mag: 10, disp: 35, edge: 34, light: 90, tint: 6, sat: 115, bright: 6, shadow: 30 }),
  frosted: glass('Buzlu cam', 'Buzlu cam', { blur: 22, edge: 18, light: 35, tint: 22, sat: 120, bright: 6, grain: 22, border: 25, shadow: 20 }),
  clearGlass: glass('Şeffaf cam', 'Şeffaf cam', { refract: 35, disp: 20, edge: 16, light: 90, tint: 3, streak: 45, border: 30, shadow: 14 }),
  acrylic: glass('Akrilik', 'Akrilik', { blur: 30, edge: 10, light: 25, color: '#1d2230', tint: 45, sat: 170, grain: 35, border: 15, shadow: 25 }),
  glassCard: glass('Cam kart (glassmorphism)', 'Cam kart', { blur: 16, edge: 14, light: 45, tint: 16, sat: 130, bright: 4, grain: 6, border: 55, shadow: 35, radius: 36 }),
  gradientGlass: glass('Renk geçişli cam', 'Geçişli cam', { blur: 18, edge: 16, light: 50, color: '#7a5cff', color2: '#00d4ff', gangle: 135, tint: 38, sat: 130, border: 40, shadow: 30, radius: 28 },
    { params: [...GLASS_PARAMS.slice(0, 9), ['gangle', 'Geçiş açısı', -180, 180, '°'], ...GLASS_PARAMS.slice(9)], colors: ['color', 'color2'] }),

  neon: { label: 'Neon tüp', short: 'Neon', group: 'glass', cat: 'isik', def: { opacity: 100, size: 40, core: 70, tube: 0, bloom: 60, color: '#ff2bd6' },
    params: [['opacity', 'Güç', 0, 100, '%'], ['size', 'Işık yayılması', 2, 200, 'px'], ['core', 'Beyaz çekirdek', 0, 100, '%'], ['tube', 'Tüp kalınlığı (0 = dolu)', 0, 40, 'px'], ['bloom', 'Hale yoğunluğu', 0, 100, '%']],
    colors: ['color'], colorLabels: { color: 'Neon rengi' } },
  outlineGlow: { label: 'Parlayan kontur', short: 'Işıklı kontur', group: 'glass', cat: 'isik', def: { opacity: 100, width: 4, gap: 0, size: 24, color: '#3cf2ff' },
    params: [['opacity', 'Güç', 0, 100, '%'], ['width', 'Kontur kalınlığı', 1, 40, 'px'], ['gap', 'Boşluk', 0, 40, 'px'], ['size', 'Işık yayılması', 0, 150, 'px']],
    colors: ['color'], colorLabels: { color: 'Işık rengi' } },
  softGlow: { label: 'Yumuşak ışıma (bloom)', short: 'Işıma', group: 'glass', cat: 'isik', def: { opacity: 60, size: 30, tint: 0, color: '#ffffff' },
    params: [['opacity', 'Güç', 0, 100, '%'], ['size', 'Yayılma', 2, 150, 'px'], ['tint', 'Renk tonu', 0, 100, '%']],
    colors: ['color'], colorLabels: { color: 'Işık rengi' } },
  bokeh: { label: 'Bokeh ışıltı', short: 'Bokeh', group: 'glass', cat: 'isik', def: { opacity: 70, count: 18, size: 40, spread: 60, soft: 50, seed: 7, color: '#ffd27a', color2: '#ff7ab8' },
    params: [['opacity', 'Güç', 0, 100, '%'], ['count', 'Sayı', 3, 60, ''], ['size', 'Daire boyutu', 4, 200, 'px'], ['spread', 'Yayılma alanı', 0, 150, '%'], ['soft', 'Yumuşaklık', 0, 100, '%'], ['seed', 'Dağılım', 1, 99, '']],
    colors: ['color', 'color2'], colorLabels: { color: 'Birinci renk', color2: 'İkinci renk' } },
  lightLeak: { label: 'Işık sızıntısı / mercek parlaması', short: 'Işık sızıntısı', group: 'glass', cat: 'isik', def: { opacity: 70, angle: -35, size: 60, flare: 50, color: '#ff8a3d', color2: '#ffd36b' },
    params: [['opacity', 'Güç', 0, 100, '%'], ['angle', 'Işığın geldiği yön', -180, 180, '°'], ['size', 'Boyut', 10, 150, '%'], ['flare', 'Mercek parlaması', 0, 100, '%']],
    colors: ['color', 'color2'], colorLabels: { color: 'Sıcak renk', color2: 'Parlak renk' } },

  holo: { label: 'Hologram (yanardöner)', short: 'Hologram', group: 'glass', cat: 'yuzey', def: { opacity: 85, angle: 30, shift: 0, sat: 70, scale: 60, sheen: 50 },
    params: [['opacity', 'Güç', 0, 100, '%'], ['angle', 'Bant açısı', -180, 180, '°'], ['shift', 'Renk kaydır', 0, 100, '%'], ['sat', 'Canlılık', 0, 100, '%'], ['scale', 'Bant genişliği', 10, 200, '%'], ['sheen', 'Parıltı', 0, 100, '%']],
    colors: [], colorLabels: {} },
  chrome: { label: 'Krom (ayna metal)', short: 'Krom', group: 'glass', cat: 'yuzey', def: { opacity: 100, edge: 12, contrast: 70, light: 70, angle: -120, tint: 10, color: '#c8d6ff' },
    params: [['opacity', 'Güç', 0, 100, '%'], ['edge', 'Kabartma (eğim)', 1, 60, 'px'], ['contrast', 'Kontrast', 0, 100, '%'], ['light', 'Parlama', 0, 100, '%'], ['angle', 'Işık yönü', -180, 180, '°'], ['tint', 'Renk tonu', 0, 100, '%']],
    colors: ['color'], colorLabels: { color: 'Ton rengi' } },
  goldFoil: { label: 'Altın varak', short: 'Altın', group: 'glass', cat: 'yuzey', def: { opacity: 100, edge: 10, shine: 70, grain: 30, angle: -120, color: '#d4a640' },
    params: [['opacity', 'Güç', 0, 100, '%'], ['edge', 'Kabartma (eğim)', 1, 60, 'px'], ['shine', 'Parıltı', 0, 100, '%'], ['grain', 'Varak dokusu', 0, 100, '%'], ['angle', 'Işık yönü', -180, 180, '°']],
    colors: ['color'], colorLabels: { color: 'Altın tonu' } },
  innerShadow: { label: 'İç gölge', short: 'İç gölge', group: 'glass', cat: 'yuzey', def: { opacity: 55, angle: -90, dist: 8, blur: 14, color: '#000000' },
    params: [['opacity', 'Koyuluk', 0, 100, '%'], ['angle', 'Işık yönü', -180, 180, '°'], ['dist', 'Uzaklık', 0, 80, 'px'], ['blur', 'Bulanıklık', 0, 80, 'px']],
    colors: ['color'], colorLabels: { color: 'Gölge rengi' } },
  glossy: { label: 'Parlak üst ışık (glossy)', short: 'Parlak', group: 'glass', cat: 'yuzey', def: { opacity: 55, height: 50, curve: 40, color: '#ffffff' },
    params: [['opacity', 'Güç', 0, 100, '%'], ['height', 'Parlak alan yüksekliği', 10, 100, '%'], ['curve', 'Kavis', 0, 100, '%']],
    colors: ['color'], colorLabels: { color: 'Işık rengi' } },
  matteCard: { label: 'Mat kart (yumuşak yükselti)', short: 'Mat kart', group: 'glass', cat: 'yuzey', def: { opacity: 60, elev: 24, soft: 60, light: 30, color: '#0b1020' },
    params: [['opacity', 'Gölge koyuluğu', 0, 100, '%'], ['elev', 'Yükselti', 1, 120, 'px'], ['soft', 'Yumuşaklık', 0, 100, '%'], ['light', 'Üst kenar ışığı', 0, 100, '%']],
    colors: ['color'], colorLabels: { color: 'Gölge rengi' } },
  emboss: { label: 'Kabartma / gömme', short: 'Kabartma', group: 'glass', cat: 'yuzey', def: { opacity: 80, depth: 60, edge: 8, soft: 30, angle: -135, color: '#ffffff', color2: '#000000' },
    params: [['opacity', 'Güç', 0, 100, '%'], ['depth', 'Derinlik (eksi = gömme)', -100, 100, ''], ['edge', 'Eğim genişliği', 1, 60, 'px'], ['soft', 'Yumuşaklık', 0, 100, '%'], ['angle', 'Işık yönü', -180, 180, '°']],
    colors: ['color', 'color2'], colorLabels: { color: 'Işık rengi', color2: 'Gölge rengi' } },
  duotone: { label: 'İki renk ton (duotone)', short: 'İki renk', group: 'glass', cat: 'yuzey', def: { opacity: 100, contrast: 0, color: '#14213d', color2: '#ffb703' },
    params: [['opacity', 'Güç', 0, 100, '%'], ['contrast', 'Kontrast', -50, 50, '']],
    colors: ['color', 'color2'], colorLabels: { color: 'Gölgeler', color2: 'Işıklar' } },
};
export const GLASS_TYPES = Object.keys(GLASS_FX);
export const GLASS_CATS = [{ id: 'cam', label: 'Cam' }, { id: 'isik', label: 'Işık' }, { id: 'yuzey', label: 'Yüzey' }];
export const isGlassType = t => Object.prototype.hasOwnProperty.call(GLASS_FX, t);
export const isBackdropType = t => !!(GLASS_FX[t] && GLASS_FX[t].backdrop);
export const needsBackdrop = list => Array.isArray(list) && list.some(e => e && e.on !== false && isBackdropType(e.type));

// ——— Hazır ön ayarlar (her efekt için) ———
export const GLASS_PRESETS = {
  liquidGlass: [{ id: 'ios', label: 'iOS', p: {} }, { id: 'kalin', label: 'Kalın mercek', p: { refract: 95, mag: 22, edge: 55, disp: 50 } }, { id: 'ince', label: 'İnce kenar', p: { refract: 45, edge: 14, mag: 4, light: 70 } }, { id: 'koyu', label: 'Koyu cam', p: { color: '#0b0d12', tint: 38, bright: -10, light: 60 } }, { id: 'buzlu', label: 'Hafif buzlu', p: { blur: 10, tint: 12, grain: 8 } }],
  frosted: [{ id: 'beyaz', label: 'Beyaz buz', p: {} }, { id: 'yogun', label: 'Yoğun', p: { blur: 40, tint: 35, grain: 30 } }, { id: 'hafif', label: 'Hafif', p: { blur: 10, tint: 10, grain: 10 } }, { id: 'gece', label: 'Gece', p: { color: '#101420', tint: 45, bright: -8 } }],
  clearGlass: [{ id: 'temiz', label: 'Temiz', p: {} }, { id: 'parlak', label: 'Parlak', p: { light: 100, streak: 75 } }, { id: 'mercek', label: 'Mercek', p: { refract: 70, mag: 15, edge: 30 } }],
  acrylic: [{ id: 'koyu', label: 'Koyu akrilik', p: {} }, { id: 'acik', label: 'Açık akrilik', p: { color: '#f2f4f8', tint: 40, bright: 6 } }, { id: 'renkli', label: 'Renkli', p: { color: '#2b5cff', tint: 35, sat: 190 } }],
  glassCard: [{ id: 'klasik', label: 'Klasik', p: {} }, { id: 'koyu', label: 'Koyu kart', p: { color: '#0e1118', tint: 40, border: 35, bright: -6 } }, { id: 'buz', label: 'Buz', p: { blur: 30, tint: 28, grain: 18 } }, { id: 'yuvarlak', label: 'Çok yuvarlak', p: { radius: 90 } }],
  gradientGlass: [{ id: 'mor', label: 'Mor-mavi', p: {} }, { id: 'gunbatimi', label: 'Gün batımı', p: { color: '#ff5f6d', color2: '#ffc371' } }, { id: 'deniz', label: 'Deniz', p: { color: '#00b4db', color2: '#0083b0' } }, { id: 'yesil', label: 'Nane', p: { color: '#11998e', color2: '#38ef7d' } }],
  neon: [{ id: 'pembe', label: 'Pembe', p: {} }, { id: 'mavi', label: 'Buz mavisi', p: { color: '#22d3ff' } }, { id: 'yesil', label: 'Yeşil', p: { color: '#39ff14' } }, { id: 'turuncu', label: 'Turuncu', p: { color: '#ff7a18' } }, { id: 'tup', label: 'İnce tüp', p: { tube: 3, size: 50, core: 85 } }],
  outlineGlow: [{ id: 'cam', label: 'Camgöbeği', p: {} }, { id: 'altin', label: 'Altın', p: { color: '#ffcc33', size: 30 } }, { id: 'ince', label: 'İnce', p: { width: 2, size: 14 } }],
  softGlow: [{ id: 'yumusak', label: 'Yumuşak', p: {} }, { id: 'ruya', label: 'Rüya', p: { size: 60, opacity: 75 } }, { id: 'sicak', label: 'Sıcak', p: { tint: 60, color: '#ffb36b' } }],
  bokeh: [{ id: 'sicak', label: 'Sıcak ışıklar', p: {} }, { id: 'soguk', label: 'Soğuk', p: { color: '#7ad7ff', color2: '#b07aff' } }, { id: 'altin', label: 'Altın', p: { color: '#ffd36b', color2: '#ffae3d', count: 30, size: 26 } }],
  lightLeak: [{ id: 'film', label: 'Film', p: {} }, { id: 'gunes', label: 'Güneş', p: { color: '#ffb347', color2: '#fff2a8', flare: 80 } }, { id: 'pembe', label: 'Pembe', p: { color: '#ff4f8b', color2: '#ffb3c7', flare: 20 } }],
  holo: [{ id: 'klasik', label: 'Klasik', p: {} }, { id: 'pastel', label: 'Pastel', p: { sat: 40, sheen: 70 } }, { id: 'canli', label: 'Canlı', p: { sat: 100, scale: 35 } }],
  chrome: [{ id: 'ayna', label: 'Ayna', p: {} }, { id: 'mavi', label: 'Mavi krom', p: { color: '#7fb2ff', tint: 35 } }, { id: 'yumusak', label: 'Saten', p: { contrast: 35, light: 40 } }],
  goldFoil: [{ id: 'altin', label: 'Altın', p: {} }, { id: 'gul', label: 'Rose gold', p: { color: '#e0a196' } }, { id: 'gumus', label: 'Gümüş', p: { color: '#c9ced6' } }, { id: 'bakir', label: 'Bakır', p: { color: '#c26b35' } }],
  innerShadow: [{ id: 'yumusak', label: 'Yumuşak', p: {} }, { id: 'derin', label: 'Derin', p: { dist: 16, blur: 20, opacity: 75 } }, { id: 'ince', label: 'İnce', p: { dist: 3, blur: 5, opacity: 45 } }],
  glossy: [{ id: 'klasik', label: 'Klasik', p: {} }, { id: 'jel', label: 'Jel', p: { opacity: 80, height: 45, curve: 70 } }, { id: 'hafif', label: 'Hafif', p: { opacity: 30, height: 35 } }],
  matteCard: [{ id: 'yumusak', label: 'Yumuşak', p: {} }, { id: 'yuksek', label: 'Yüksek', p: { elev: 56, opacity: 70 } }, { id: 'alcak', label: 'Alçak', p: { elev: 8, opacity: 45 } }],
  emboss: [{ id: 'kabartma', label: 'Kabartma', p: {} }, { id: 'gomme', label: 'Gömme', p: { depth: -60 } }, { id: 'derin', label: 'Derin', p: { depth: 100, edge: 16 } }],
  duotone: [{ id: 'gece', label: 'Gece-altın', p: {} }, { id: 'pembe', label: 'Pembe-mor', p: { color: '#3a0ca3', color2: '#f72585' } }, { id: 'yesil', label: 'Yeşil', p: { color: '#081c15', color2: '#95d5b2' } }],
};

// ——— Değer düzeltme, ön ayar ve kayıt biçimi ———
const HEX = /^#[0-9a-f]{6}$/i;
// Efekt nesnesini tanımdaki aralıklara oturt (eski belge/bozuk veri güvenli açılsın)
export function sanitizeGlass(e) {
  const d = GLASS_FX[e && e.type]; if (!d) return e;
  const out = { ...e };
  for (const [k, , mn, mx] of d.params) { const v = Number(out[k]); out[k] = Number.isFinite(v) ? clamp(v, mn, mx) : d.def[k]; }
  for (const ck of d.colors) if (!HEX.test(String(out[ck] || ''))) out[ck] = d.def[ck];
  return out;
}
export function glassDefaults(type) { const d = GLASS_FX[type]; return d ? { ...d.def } : null; }
export function presetParams(type, presetId) {
  const d = GLASS_FX[type]; if (!d) return null;
  const p = (GLASS_PRESETS[type] || []).find(x => x.id === presetId);
  return p ? sanitizeGlass({ type, ...d.def, ...p.p }) : null;
}
// Efekt → kaydedilebilir ön ayar (kimlik, açık/kapalı bilgisi atılır)
export function presetFromFx(e, name) {
  const d = GLASS_FX[e && e.type]; if (!d) return null;
  const s = sanitizeGlass(e), params = {};
  for (const [k] of d.params) params[k] = s[k];
  for (const ck of d.colors) params[ck] = s[ck];
  return { kind: 'glassfx', type: e.type, name: String(name || d.short).slice(0, 40), params };
}
// Ön ayar → efekt nesnesi (makeFx biçimi). Tanımda olmayan anahtarlar alınmaz.
export function fxFromPreset(p, id) {
  const d = GLASS_FX[p && p.type]; if (!d) return null;
  const params = {};
  for (const [k] of d.params) if (p.params && k in p.params) params[k] = p.params[k];
  for (const ck of d.colors) if (p.params && ck in p.params) params[ck] = p.params[ck];
  return sanitizeGlass({ id, type: p.type, on: true, ...d.def, ...params });
}

// Efektin katman kutusundan taşma payı (belge birimi)
export function glassPad(e, bw, bh) {
  switch (e.type) {
    case 'neon': return e.size * 2.2 + 4;
    case 'outlineGlow': return e.gap + e.width + e.size * 1.8 + 4;
    case 'softGlow': return e.size * 1.6 + 2;
    case 'matteCard': return e.elev * (1.6 + e.soft / 60) + 4;
    case 'bokeh': return Math.max(bw, bh) * e.spread / 200 + e.size * 1.2 + 2;
    default:
      if (isBackdropType(e.type)) return Math.max(e.shadow > 0 ? e.edge * 0.6 + 26 : 0, e.edge * e.refract / 100 + e.blur * 2.2 + 4);
      return 0;
  }
}

// ——— Saf matematik ———
// Mesafe alanı (iki geçişli chamfer): şeklin içindeki her pikselin en yakın dış piksele uzaklığı.
// alpha: 0..1 dizisi. Dışarıda 0.
export function distanceField(alpha, W, H, thr = 0.5, { edge = true } = {}) {
  // edge: tuvalin dışı uzaklık kaynağı sayılır mı (şeklin içinden kenara uzaklıkta evet; şeklin dışından şekle uzaklıkta hayır,
  // yoksa ışıklı kontur tuvalin kenarında kare bir çizgi çizer)
  const D = new Float32Array(W * H), INF = 1e9, B = Math.SQRT2, o = edge ? 0 : INF;
  for (let i = 0; i < W * H; i++) D[i] = alpha[i] >= thr ? INF : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; let d = D[i]; if (!d) continue;
    const l = x > 0 ? D[i - 1] + 1 : o + 1, u = y > 0 ? D[i - W] + 1 : o + 1;
    const ul = x > 0 && y > 0 ? D[i - W - 1] + B : o + B, ur = x < W - 1 && y > 0 ? D[i - W + 1] + B : o + B;
    d = Math.min(d, l, u, ul, ur); D[i] = d;
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x; let d = D[i]; if (!d) continue;
    const r = x < W - 1 ? D[i + 1] + 1 : o + 1, dn = y < H - 1 ? D[i + W] + 1 : o + 1;
    const dr = x < W - 1 && y < H - 1 ? D[i + W + 1] + B : o + B, dl = x > 0 && y < H - 1 ? D[i + W - 1] + B : o + B;
    d = Math.min(d, r, dn, dr, dl); D[i] = d;
  }
  // kenar yumuşaklığı: kısmi alfa yarım piksel içeri/dışarı kaydırır
  for (let i = 0; i < W * H; i++) if (D[i]) D[i] = Math.max(0.01, D[i] - 1 + clamp(alpha[i], 0, 1));
  return D;
}
// Mercek kesiti: t = kenardan uzaklık / eğim genişliği. h: yükseklik (0 kenar, 1 düz yüzey)
export function lensProfile(t) {
  const u = 1 - clamp(t, 0, 1);
  return { h: Math.sqrt(Math.max(0, 1 - u * u)), u };
}
// Kırılma: kenarda dışarıdan örnekleme (piksel). Düz yüzeyde 0, kenarda en çok strength×eğim.
export function refractOffset(t, edgePx, strength) {
  if (!(strength > 0) || t >= 1) return 0;
  const u = 1 - clamp(t, 0, 1);
  return strength * edgePx * u * u * (0.6 + 0.4 * u);
}
// Büyütme: merkeze doğru küçültülmüş koordinattan örnekle
export function magnifyPoint(x, y, cx, cy, mag) { const s = 1 / (1 + Math.max(0, mag)); return [cx + (x - cx) * s, cy + (y - cy) * s]; }
// Kırılma haritası: her piksel için örnekleme noktası (tek kanal). Testlerde ve hata ayıklamada kullanılır.
export function refractionMap(D, W, H, { edgePx, strength = 0, mag = 0, cx = W / 2, cy = H / 2 }) {
  const out = new Float32Array(W * H * 2);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    let [sx, sy] = magnifyPoint(x, y, cx, cy, mag);
    const d = D[i];
    if (d > 0) {
      const off = refractOffset(d / edgePx, edgePx, strength);
      if (off > 0) { const n = outwardNormal(D, W, H, x, y); sx += n[0] * off; sy += n[1] * off; }
    }
    out[i * 2] = sx; out[i * 2 + 1] = sy;
  }
  return out;
}
// Kenara doğru (dışa) birim yön: mesafe alanının eğiminin tersi
export function outwardNormal(D, W, H, x, y) {
  const i = y * W + x;
  const gx = (x < W - 1 ? D[i + 1] : D[i]) - (x > 0 ? D[i - 1] : D[i]);
  const gy = (y < H - 1 ? D[i + W] : D[i]) - (y > 0 ? D[i - W] : D[i]);
  const l = Math.hypot(gx, gy);
  return l > 1e-4 ? [-gx / l, -gy / l] : [0, 0];
}
// n geçişli kutu bulanıklığı için yarıçap r'nin verdiği sigma
export const boxSigma = (r, n = 3) => Math.sqrt(n * ((2 * r + 1) ** 2 - 1) / 12);
// Bulanıklık planı: sigma (cihaz pikseli) → küçültme oranı + kutu yarıçapı. Çözünürlükten bağımsız sonuç verir.
export function blurPlan(sigmaPx) {
  if (!(sigmaPx > 0.35)) return { f: 1, r: 0, n: 0 };
  if (sigmaPx < 1) return { f: 1, r: 1, n: 1 };
  if (sigmaPx < 1.9) return { f: 1, r: 1, n: 3 };
  const s2 = boxSigma(2);
  return { f: Math.max(1 / 32, Math.min(1, s2 / sigmaPx)), r: 2, n: 3 };
}
// RGBA kutu bulanıklığı (yerinde), kenarlarda sıkıştırılmış
export function boxBlurRGBA(px, w, h, r, passes = 3) {
  if (r < 1 || w < 1 || h < 1) return px;
  const tmp = new Float32Array(Math.max(w, h) * 4), n = 2 * r + 1;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) blurLine(px, y * w * 4, 4, w, r, n, tmp);
    for (let x = 0; x < w; x++) blurLine(px, x * 4, w * 4, h, r, n, tmp);
  }
  return px;
}
function blurLine(px, start, stride, len, r, n, tmp) {
  for (let c = 0; c < 4; c++) {
    let s = 0;
    for (let k = -r; k <= r; k++) s += px[start + clamp(k, 0, len - 1) * stride + c];
    for (let i = 0; i < len; i++) {
      tmp[i * 4 + c] = s / n;
      s += px[start + Math.min(len - 1, i + r + 1) * stride + c] - px[start + Math.max(0, i - r) * stride + c];
    }
  }
  for (let i = 0; i < len; i++) for (let c = 0; c < 4; c++) px[start + i * stride + c] = tmp[i * 4 + c];
}
// Görüntü imzası (FNV-1a): alttaki içerik değişti mi?
export function pixelHash(u8) { let h = 2166136261 >>> 0; for (let i = 0; i < u8.length; i++) { h ^= u8[i]; h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); }
// Gren için belge koordinatına bağlı sabit gürültü (0..1)
export function hash2(x, y) { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
// Tohumlu rastgele (bokeh dağılımı)
export function rng(seed) { let a = (seed * 2654435761) >>> 0 || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const hexRgb = hex => { let s = String(hex || '#000').replace('#', ''); if (s.length === 3) s = s.split('').map(c => c + c).join(''); const n = parseInt(s, 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
// Katmanın yerel tuvali ↔ cihaz pikseli: yerel = S · T⁻¹ · cihaz.  T: [a,b,c,d,e,f] belge→cihaz
export function backdropMatrix(T, L, k, W, H) {
  const [a, b, c, d, e, f] = T, det = a * d - b * c || 1e-9;
  const ia = d / det, ib = -b / det, ic = -c / det, id = a / det, ie = (c * f - d * e) / det, iff = (b * e - a * f) / det; // T⁻¹
  const r = -(L.rot || 0) * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r);
  // S = çevir(W/2,H/2) · ölçek(k) · döndür(-rot) · çevir(-x,-y)
  const sa = k * cs, sb = k * sn, sc = -k * sn, sd = k * cs;
  const se = W / 2 + sa * -L.x + sc * -L.y, sf = H / 2 + sb * -L.x + sd * -L.y;
  // S · T⁻¹
  return [sa * ia + sc * ib, sb * ia + sd * ib, sa * ic + sc * id, sb * ic + sd * id, sa * ie + sc * iff + se, sb * ie + sd * iff + sf];
}
export const applyMat = (M, x, y) => [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]];

// ——— Önbellek: arkadaki bulanık görüntü ———
// Anahtar: alttakinin imzası + bulanıklık + boyut. Alttaki içerik, konum ya da ölçek değişirse imza değişir → yeniden hesap.
export class GlassCache {
  constructor(max = 12) { this.max = max; this.m = new Map(); this.hits = 0; this.misses = 0; }
  key(sig, blurPx, W, H) { return `${sig}|${(+blurPx).toFixed(2)}|${W}x${H}`; }
  get(key) { const v = this.m.get(key); if (v === undefined) { this.misses++; return null; } this.hits++; this.m.delete(key); this.m.set(key, v); return v; }
  set(key, v) { if (this.m.has(key)) this.m.delete(key); this.m.set(key, v); while (this.m.size > this.max) this.m.delete(this.m.keys().next().value); return v; }
  clear() { this.m.clear(); }
  get size() { return this.m.size; }
}
const bdCache = new GlassCache(10);
export function clearGlassCache() { bdCache.clear(); }
// Çizim önbelleği için alttakinin imzasını anahtara ekle
export function backdropCacheKey(baseKey, L, sig) { return `${baseKey}|@${Math.round(L.x * 100) / 100},${Math.round(L.y * 100) / 100}|${sig}`; }

// ——— Belge çerçevesi (arka plan okunurken belgenin dışı alınmaz) ———
let frame = null;
export function setGlassFrame(w, h) { frame = w > 0 && h > 0 ? { w, h } : null; }

// ——— Tuval yardımcıları (yalnız tarayıcıda) ———
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const ctx2 = (c, read) => c.getContext('2d', read ? { willReadFrequently: true } : undefined);
const rgba = (hex, a) => { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${clamp(a, 0, 1)})`; };
function readPx(c) { return ctx2(c, true).getImageData(0, 0, c.width, c.height); }

// Alttaki çizimi katmanın yerel tuvaline al. scale<1: küçültülmüş kopya.
function grab(src, T, L, k, W, H, scale = 1) {
  const c = mk(W * scale, H * scale), x = ctx2(c, true);
  const M = backdropMatrix([T.a, T.b, T.c, T.d, T.e, T.f], L, k, W, H).map(v => v * scale);
  x.setTransform(M[0], M[1], M[2], M[3], M[4], M[5]);
  if (frame) { // belgenin dışını alma (editördeki sahne zemini örneklenmesin)
    x.beginPath();
    const pts = [[0, 0], [frame.w, 0], [frame.w, frame.h], [0, frame.h]].map(([u, v]) => [T.a * u + T.c * v + T.e, T.b * u + T.d * v + T.f]);
    pts.forEach(([u, v], i) => i ? x.lineTo(u, v) : x.moveTo(u, v)); x.closePath(); x.clip();
  }
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0);
  return c;
}
// drawWithEffects için: alttakinin imzası ve istenince bulanık arka plan
export function backdropEnv(ctx, L, k, W, H) {
  const T = ctx.getTransform(), src = ctx.canvas;
  let sig = 'x';
  try {
    const s = Math.min(1, 28 / Math.max(W, H)), tiny = grab(src, T, L, k, W, H, s);
    sig = pixelHash(readPx(tiny).data) + ':' + W + 'x' + H + ':' + k.toFixed(4);
  } catch { sig = 'e' + Math.random(); }
  let sharp = null;
  const get = blurPx => {
    const key = bdCache.key(sig, blurPx, W, H), hit = bdCache.get(key);
    if (hit) return hit;
    const plan = blurPlan(blurPx);
    if (!plan.r) { sharp = sharp || readPx(grab(src, T, L, k, W, H)); return bdCache.set(key, sharp); }
    const small = shrink(grab(src, T, L, k, W, H, Math.min(1, plan.f * 4)), Math.max(1, Math.round(W * plan.f)), Math.max(1, Math.round(H * plan.f))), id = readPx(small);
    boxBlurRGBA(id.data, small.width, small.height, plan.r, plan.n);
    ctx2(small, true).putImageData(id, 0, 0);
    const up = mk(W, H), ux = ctx2(up, true); ux.imageSmoothingEnabled = true; ux.imageSmoothingQuality = 'high';
    ux.drawImage(small, 0, 0, W, H);
    return bdCache.set(key, readPx(up));
  };
  return { sig, get };
}

// Kademeli küçültme (tek adımda küçültmek titreşimli/kırık görünür)
function shrink(c, tw, th) {
  while (c.width / 2 >= tw && c.height / 2 >= th) { const t = mk(c.width / 2, c.height / 2), x = ctx2(t); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, t.width, t.height); c = t; }
  if (c.width === tw && c.height === th) return c;
  const t = mk(tw, th), x = ctx2(t, true); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, tw, th); return t;
}
// Gölge hilesi ile bulanık renkli siluet (tarayıcının gölge bulanıklığı her yerde var)
function shadowOf(src, color, alpha, blur, dx = 0, dy = 0) {
  const c = mk(src.width, src.height), x = ctx2(c), OFF = src.width + 4096;
  x.shadowColor = rgba(color, alpha); x.shadowBlur = Math.max(0, blur); x.shadowOffsetX = OFF + dx; x.shadowOffsetY = dy;
  x.setTransform(1, 0, 0, 1, -OFF, 0); x.drawImage(src, 0, 0);
  return c;
}
function tinted(src, color) { const c = mk(src.width, src.height), x = ctx2(c); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); return c; }
// Kendi renkleriyle bulanık kopya (bloom için)
function blurColor(src, sigmaPx) {
  const plan = blurPlan(sigmaPx);
  const small = shrink(src, Math.max(1, Math.round(src.width * plan.f)), Math.max(1, Math.round(src.height * plan.f))), sx = ctx2(small, true);
  if (plan.r) { const id = sx.getImageData(0, 0, small.width, small.height); boxBlurRGBA(id.data, small.width, small.height, plan.r, plan.n); sx.putImageData(id, 0, 0); }
  const out = mk(src.width, src.height), ox = ctx2(out); ox.imageSmoothingQuality = 'high'; ox.drawImage(small, 0, 0, out.width, out.height);
  return out;
}

// Şekil bilgisi: alfa, mesafe alanı, sınırlar. radius>0: kutunun köşeleri yuvarlanır.
function shapeInfo(art, box, radiusPx) {
  let src = art;
  if (radiusPx > 0.5) {
    src = mk(art.width, art.height); const x = ctx2(src);
    x.drawImage(art, 0, 0); x.globalCompositeOperation = 'destination-in';
    const r = Math.min(radiusPx, (box.x1 - box.x0) / 2, (box.y1 - box.y0) / 2);
    x.beginPath(); if (x.roundRect) x.roundRect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0, r); else x.rect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0); x.fill();
  }
  const W = art.width, H = art.height, id = readPx(src), a = new Float32Array(W * H);
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let i = 0; i < W * H; i++) { const v = id.data[i * 4 + 3] / 255; a[i] = v; if (v > 0.1) { const x = i % W, y = (i / W) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 < 0) { x0 = 0; y0 = 0; x1 = W - 1; y1 = H - 1; }
  return { src, id, a, D: distanceField(a, W, H), W, H, b: { x0, y0, x1: x1 + 1, y1: y1 + 1 } };
}

// ——— Cam: arka planı kır, bulanıklaştır, renklendir, kenar ışığı ———
function renderGlass(S, e, k, env) {
  const { W, H, a, D, b } = S;
  const out = new ImageData(W, H), o = out.data;
  const blurPx = e.blur * k, bd = env ? env.get(blurPx) : null, p = bd && bd.data;
  const B = Math.max(1, e.edge * k), ref = e.refract / 100, ms = 1 / (1 + e.mag / 100), ca = e.disp / 100 * 0.45;
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const la = e.angle * Math.PI / 180, lx = Math.cos(la), ly = Math.sin(la);
  const [tr, tg, tb] = hexRgb(e.color), [tr2, tg2, tb2] = hexRgb(e.color2 || e.color);
  const ga = (e.gangle ?? 0) * Math.PI / 180, gx = Math.cos(ga), gy = Math.sin(ga);
  const gExt = Math.abs((b.x1 - b.x0) / 2 * gx) + Math.abs((b.y1 - b.y0) / 2 * gy) || 1;
  const ta = e.tint / 100, sat = e.sat / 100, br = e.bright * 1.6, light = e.light / 100, op = e.opacity / 100;
  const grain = e.grain / 100 * 46, streak = e.streak / 100, border = e.border / 100;
  const rimW = Math.max(0.9, 2.1 * k), bw = Math.max(1, 1.6 * k), dark = 0.16 * Math.min(1, ref * 1.5 + 0.15);
  const diag = Math.hypot(b.x1 - b.x0, b.y1 - b.y0) || 1;
  const nr = Math.max(B, rimW * 7, bw * 3);
  const sample = (x, y, c) => { // çift doğrusal örnekleme (kenarda sıkıştır)
    x = x < 0 ? 0 : x > W - 1.001 ? W - 1.001 : x; y = y < 0 ? 0 : y > H - 1.001 ? H - 1.001 : y;
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = (y0 * W + x0) * 4 + c;
    const v0 = p[i] + (p[i + 4] - p[i]) * fx, v1 = p[i + W * 4] + (p[i + W * 4 + 4] - p[i + W * 4]) * fx;
    return v0 + (v1 - v0) * fy;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, m = a[i];
    if (m <= 0.004) continue;
    const d = D[i], t = d / B;
    let nx = 0, ny = 0;
    if (d < nr) { const gxv = (x < W - 1 ? D[i + 1] : d) - (x > 0 ? D[i - 1] : d), gyv = (y < H - 1 ? D[i + W] : d) - (y > 0 ? D[i - W] : d); const l = Math.hypot(gxv, gyv); if (l > 1e-4) { nx = -gxv / l; ny = -gyv / l; } }
    const off = refractOffset(t, B, ref);
    let sx = cx + (x - cx) * ms + nx * off, sy = cy + (y - cy) * ms + ny * off;
    let r, g, bl, A;
    if (p) {
      if (ca > 0 && off > 0.3) { const dc = off * ca; r = sample(sx + nx * dc, sy + ny * dc, 0); g = sample(sx, sy, 1); bl = sample(sx - nx * dc, sy - ny * dc, 2); }
      else { r = sample(sx, sy, 0); g = sample(sx, sy, 1); bl = sample(sx, sy, 2); }
      A = sample(sx, sy, 3) / 255;
    } else { r = tr; g = tg; bl = tb; A = 0; }
    // arkadakinin doygunluğu ve parlaklığı
    if (sat !== 1) { const lum = 0.2126 * r + 0.7152 * g + 0.0722 * bl; r = lum + (r - lum) * sat; g = lum + (g - lum) * sat; bl = lum + (bl - lum) * sat; }
    r += br; g += br; bl += br;
    // renk tonu (geçişli camda konuma göre iki renk)
    let cr = tr, cg = tg, cb = tb;
    if (e.color2) { const s = clamp(((x - cx) * gx + (y - cy) * gy) / gExt * 0.5 + 0.5, 0, 1); cr = tr + (tr2 - tr) * s; cg = tg + (tg2 - tg) * s; cb = tb + (tb2 - tb) * s; }
    const tA = A < 1 ? ta + (1 - ta) * (1 - A) * 0.85 : ta; // arkada bir şey yoksa ton görünür
    r += (cr - r) * tA; g += (cg - g) * tA; bl += (cb - bl) * tA;
    // kenar: hafif koyulaşma (derinlik) + ışık
    if (t < 1) { const u = 1 - t, dk = 1 - dark * u * u * u; r *= dk; g *= dk; bl *= dk; }
    if (light > 0 && d < nr) {
      const f = nx * lx + ny * ly, fp = f > 0 ? f : 0, fn = f < 0 ? -f : 0;
      const spec = fp * fp * 1.15 + fn * fn * 0.6 + 0.16;
      const hl = Math.min(1, light * spec * (Math.exp(-d / rimW) * 1.1 + Math.exp(-d / (B * 0.35)) * 0.42));
      r += (255 - r) * hl; g += (255 - g) * hl; bl += (255 - bl) * hl;
    }
    if (border > 0 && d < bw * 1.5) {
      const f = nx * lx + ny * ly, w = border * (0.55 + 0.45 * Math.abs(f)) * clamp(1.5 - d / bw, 0, 1);
      r += (255 - r) * w; g += (255 - g) * w; bl += (255 - bl) * w;
    }
    if (streak > 0) { // çapraz yansıma çizgileri
      const s = ((x - cx) * 0.5 + (y - cy) * -0.866) / diag;
      const v = streak * (Math.exp(-(((s - 0.12) / 0.09) ** 2)) * 0.32 + Math.exp(-(((s + 0.2) / 0.025) ** 2)) * 0.28);
      r += (255 - r) * v; g += (255 - g) * v; bl += (255 - bl) * v;
    }
    if (grain > 0) { const n = (hash2(Math.floor((x - W / 2) / k), Math.floor((y - H / 2) / k)) - 0.5) * grain; r += n; g += n; bl += n; }
    const j = i * 4;
    o[j] = r; o[j + 1] = g; o[j + 2] = bl;
    o[j + 3] = 255 * m * op * (A + (1 - A) * 0.55);
  }
  const c = mk(W, H); ctx2(c).putImageData(out, 0, 0);
  if (e.fill > 0) { const x = ctx2(c); x.globalAlpha = op * e.fill / 100; x.drawImage(S.src, 0, 0); }
  return c;
}

// ——— Neon tüp ———
function renderNeon(S, e, k) {
  const { W, H, a, D } = S, out = new ImageData(W, H), o = out.data;
  const [r0, g0, b0] = hexRgb(e.color), tube = e.tube * k, core = e.core / 100;
  let maxD = 0; for (let i = 0; i < D.length; i++) if (D[i] > maxD) maxD = D[i];
  const coreW = Math.max(1.2, maxD * 0.95);
  // tüp rengi: canlı renk, ortası beyaza
  const mx = Math.max(r0, g0, b0, 1), vr = r0 * 255 / mx, vg = g0 * 255 / mx, vb = b0 * 255 / mx;
  for (let i = 0; i < W * H; i++) {
    let m = a[i]; if (m <= 0.004) continue;
    const d = D[i];
    let c;
    if (tube > 0) { m *= clamp(tube - d + 0.5, 0, 1); if (m <= 0.004) continue; c = 1 - Math.abs(d - tube / 2) / Math.max(0.5, tube / 2); }
    else c = clamp(d / coreW, 0, 1);
    const q = clamp((c - 0.15) / 0.75, 0, 1), w = core * q * q * (3 - 2 * q);
    const j = i * 4;
    o[j] = vr + (255 - vr) * w; o[j + 1] = vg + (255 - vg) * w; o[j + 2] = vb + (255 - vb) * w; o[j + 3] = 255 * m;
  }
  const body = mk(W, H); ctx2(body).putImageData(out, 0, 0);
  const s = e.size * k, op = e.opacity / 100, bloom = e.bloom / 100;
  const under = mk(W, H), u = ctx2(under);
  // hale katmanları: [bulanıklık, güç]. İnce harflerde ışık yayılınca söner; güç 1'i aşınca üst üste eklenir.
  const layers = [[s * 2.2, 1.6 * bloom], [s, 1.2 * bloom + 0.6], [s * 0.4, 1.4], [s * 0.12, 1]];
  for (const [bl, al] of layers) {
    const g = shadowOf(body, e.color, 1, bl);
    for (let left = al * op; left > 0.01; left -= 1) { u.globalAlpha = Math.min(1, left); u.drawImage(g, 0, 0); }
  }
  const fin = mk(W, H), f = ctx2(fin); f.globalAlpha = clamp(0.35 + op * 0.65, 0, 1); f.drawImage(body, 0, 0);
  return { under, body: fin };
}

// ——— Parlayan kontur ———
function renderOutlineGlow(S, e, k) {
  const { W, H, a } = S, inv = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) inv[i] = 1 - a[i];
  const Do = distanceField(inv, W, H, 0.5, { edge: false }), gap = e.gap * k, wd = Math.max(0.8, e.width * k);
  const out = new ImageData(W, H), o = out.data, [r, g, b] = hexRgb(e.color);
  for (let i = 0; i < W * H; i++) {
    const d = Do[i]; if (!d) continue;
    const v = clamp(d - gap + 0.5, 0, 1) * clamp(gap + wd - d + 0.5, 0, 1); if (v <= 0) continue;
    const j = i * 4; o[j] = r + (255 - r) * 0.35; o[j + 1] = g + (255 - g) * 0.35; o[j + 2] = b + (255 - b) * 0.35; o[j + 3] = 255 * v;
  }
  const ring = mk(W, H); ctx2(ring).putImageData(out, 0, 0);
  const op = e.opacity / 100, under = mk(W, H), u = ctx2(under);
  if (e.size > 0) { u.globalAlpha = 0.55 * op; u.drawImage(shadowOf(ring, e.color, 1, e.size * k), 0, 0); u.globalAlpha = 0.8 * op; u.drawImage(shadowOf(ring, e.color, 1, e.size * k * 0.3), 0, 0); }
  const over = mk(W, H), ov = ctx2(over); ov.globalAlpha = op; ov.drawImage(ring, 0, 0);
  return { under, over };
}

// ——— Yüzey (piksel) efektleri: krom, altın, hologram, kabartma, iki renk ———
const CHROME = [[0, [255, 255, 255]], [0.2, [222, 230, 240]], [0.44, [141, 151, 166]], [0.5, [42, 47, 55]], [0.57, [92, 100, 114]], [0.8, [205, 213, 224]], [1, [248, 250, 252]]];
const GOLD = [[0, [255, 246, 200]], [0.2, [243, 210, 122]], [0.45, [200, 150, 46]], [0.53, [128, 84, 16]], [0.62, [183, 131, 36]], [0.82, [240, 207, 116]], [1, [255, 241, 184]]];
export function envColor(stops, v) {
  v = clamp(v, 0, 1);
  for (let i = 1; i < stops.length; i++) if (v <= stops[i][0]) {
    const [p0, c0] = stops[i - 1], [p1, c1] = stops[i], t = (v - p0) / (p1 - p0 || 1);
    return [c0[0] + (c1[0] - c0[0]) * t, c0[1] + (c1[1] - c0[1]) * t, c0[2] + (c1[2] - c0[2]) * t];
  }
  return stops[stops.length - 1][1].slice();
}
function hsl2rgb(h, s, l) { h = ((h % 1) + 1) % 1; const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q; const f = t => { t = ((t % 1) + 1) % 1; return 255 * (t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p); }; return [f(h + 1 / 3), f(h), f(h - 1 / 3)]; }

function surfacePass(S, art, e, k) {
  const { W, H, a, D, b } = S;
  const id = readPx(art), px = id.data;
  const op = e.opacity / 100, la = (e.angle ?? -120) * Math.PI / 180, lx = Math.cos(la), ly = Math.sin(la);
  const B = Math.max(1, (e.edge || 8) * k), bh = Math.max(1, b.y1 - b.y0), bwid = Math.max(1, b.x1 - b.x0);
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const [tr, tg, tb] = hexRgb(e.color || '#ffffff'), [t2r, t2g, t2b] = hexRgb(e.color2 || '#000000');
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (a[i] <= 0.004) continue;
    const j = i * 4, d = D[i], t = d / B, u = t < 1 ? 1 - t : 0;
    let nx = 0, ny = 0;
    if (u > 0) { const n = outwardNormal(D, W, H, x, y); nx = n[0]; ny = n[1]; }
    const R = px[j], G = px[j + 1], Bl = px[j + 2];
    let r = R, g = G, bl = Bl;
    switch (e.type) {
      case 'chrome': case 'goldFoil': {
        const gold = e.type === 'goldFoil';
        const v = (y - b.y0) / bh * 0.82 + (x - cx) / bwid * 0.12 + (nx * 0.18 - ny * 0.42) * u * (gold ? 0.8 : 1.1);
        let c = envColor(gold ? GOLD : CHROME, v + 0.06);
        if (!gold) { const ct = 0.45 + e.contrast / 100 * 0.9; c = c.map(q => 128 + (q - 128) * ct); const tt = e.tint / 100; c = [c[0] + (tr - c[0]) * tt * 0.6, c[1] + (tg - c[1]) * tt * 0.6, c[2] + (tb - c[2]) * tt * 0.6]; }
        else { c = [c[0] * tr / 212, c[1] * tg / 166, c[2] * tb / 64 * 0.5 + c[2] * 0.5]; }
        const lumA = (0.299 * R + 0.587 * G + 0.114 * Bl) / 255;
        const f = Math.max(0, -(nx * lx + ny * ly)) * u, spec = Math.pow(f, 3) * (gold ? e.shine : e.light) / 100;
        const sh = Math.max(0, nx * lx + ny * ly) * u * 0.35;
        c = c.map(q => q * (0.82 + 0.18 * lumA) * (1 - sh));
        c = c.map(q => q + (255 - q) * Math.min(1, spec * 1.4));
        if (gold && e.grain > 0) { const n = hash2(Math.floor((x - W / 2) / k * 1.5), Math.floor((y - H / 2) / k * 1.5)); const gv = (n - 0.5) * e.grain * 0.6 + (n > 0.985 ? e.grain * 1.2 : 0); c = c.map(q => q + gv); }
        if (d < 1.2 * k) c = c.map(q => q * 0.8);
        r = c[0]; g = c[1]; bl = c[2];
        break;
      }
      case 'holo': {
        const ha = e.angle * Math.PI / 180, sc = Math.max(4, e.scale / 100 * Math.max(bwid, bh) * 0.6);
        const ux = (x - cx) / k, uy = (y - cy) / k;
        let s = ((x - cx) * Math.cos(ha) + (y - cy) * Math.sin(ha)) / sc + e.shift / 100 + 0.12 * Math.sin(ux * 0.021 + uy * 0.013) + (nx + ny) * u * 0.15;
        const c = hsl2rgb(s, 0.25 + e.sat / 100 * 0.75, 0.68);
        const lum = (0.299 * R + 0.587 * G + 0.114 * Bl) / 255;
        const sheen = e.sheen / 100 * Math.exp(-((((s * 0.5 - Math.floor(s * 0.5)) - 0.5) / 0.07) ** 2)) * 0.7;
        r = c[0] * (0.55 + 0.6 * lum); g = c[1] * (0.55 + 0.6 * lum); bl = c[2] * (0.55 + 0.6 * lum);
        r += (255 - r) * sheen; g += (255 - g) * sheen; bl += (255 - bl) * sheen;
        break;
      }
      case 'emboss': {
        if (!u) continue;
        const prof = Math.pow(u, 0.5 + e.soft / 40) * e.depth / 100;
        const hl = -(nx * lx + ny * ly) * prof; // ışığa bakan kenar aydınlanır
        if (hl > 0) { const w = Math.min(1, hl * 1.3); r += (tr - r) * w; g += (tg - g) * w; bl += (tb - bl) * w; }
        else { const w = Math.min(1, -hl * 1.3); r += (t2r - r) * w; g += (t2g - g) * w; bl += (t2b - bl) * w; }
        break;
      }
      case 'duotone': {
        let l = (0.299 * R + 0.587 * G + 0.114 * Bl) / 255;
        const ct = 1 + e.contrast / 50; l = clamp((l - 0.5) * ct + 0.5, 0, 1);
        r = tr + (t2r - tr) * l; g = tg + (t2g - tg) * l; bl = tb + (t2b - tb) * l;
        break;
      }
      default: break;
    }
    px[j] = R + (r - R) * op; px[j + 1] = G + (g - G) * op; px[j + 2] = Bl + (bl - Bl) * op;
  }
  void cy;
  const c = mk(W, H); ctx2(c).putImageData(id, 0, 0);
  return c;
}

function renderInnerShadow(S, e, k) {
  const { W, H, src } = S, la = e.angle * Math.PI / 180, dx = -Math.cos(la) * e.dist * k, dy = -Math.sin(la) * e.dist * k;
  const outside = mk(W, H), x = ctx2(outside);
  x.fillStyle = e.color; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'destination-out'; x.drawImage(src, 0, 0);
  const g = shadowOf(outside, e.color, e.opacity / 100, e.blur * k, dx, dy), gx = ctx2(g);
  gx.globalCompositeOperation = 'destination-in'; gx.drawImage(src, 0, 0);
  return g;
}
function renderGlossy(S, e) {
  const { W, H, src, b } = S, c = mk(W, H), x = ctx2(c), bh = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2;
  const yb = b.y0 + bh * e.height / 100, cv = e.curve / 100 * bh * 0.22;
  const g = x.createLinearGradient(0, b.y0, 0, Math.max(b.y0 + 1, yb + cv));
  g.addColorStop(0, rgba(e.color, 0.95 * e.opacity / 100)); g.addColorStop(0.7, rgba(e.color, 0.35 * e.opacity / 100)); g.addColorStop(1, rgba(e.color, 0.12 * e.opacity / 100));
  x.fillStyle = g; x.beginPath(); x.moveTo(b.x0 - 2, b.y0 - 2); x.lineTo(b.x1 + 2, b.y0 - 2); x.lineTo(b.x1 + 2, yb - cv); x.quadraticCurveTo(cx, yb + cv * 1.6, b.x0 - 2, yb - cv); x.closePath(); x.fill();
  x.globalCompositeOperation = 'destination-in'; x.drawImage(src, 0, 0);
  return c;
}
function renderMatte(S, e, k) {
  const { W, H, src, a, D } = S, el = e.elev * k, op = e.opacity / 100, sf = 0.6 + e.soft / 100 * 1.2;
  const under = mk(W, H), u = ctx2(under);
  u.drawImage(shadowOf(src, e.color, 0.38 * op, el * 1.1 * sf, 0, el * 0.5), 0, 0);
  u.drawImage(shadowOf(src, e.color, 0.3 * op, el * 0.3 * sf, 0, el * 0.1), 0, 0);
  let over = null;
  if (e.light > 0) {
    const out = new ImageData(W, H), o = out.data, lw = Math.max(1, 1.4 * k);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (a[i] <= 0.004 || D[i] > lw * 2) continue;
      const n = outwardNormal(D, W, H, x, y), f = Math.max(0, -n[1]);
      const v = e.light / 100 * f * clamp(2 - D[i] / lw, 0, 1) * a[i] * 0.85; if (v <= 0) continue;
      o[i * 4] = 255; o[i * 4 + 1] = 255; o[i * 4 + 2] = 255; o[i * 4 + 3] = 255 * Math.min(1, v);
    }
    over = mk(W, H); ctx2(over).putImageData(out, 0, 0);
  }
  return { under, over };
}
function renderSoftGlow(S, art, e, k) {
  let g = blurColor(art, e.size * k * 0.6);
  if (e.tint > 0) { const t = tinted(g, e.color), x = ctx2(g); x.globalAlpha = e.tint / 100; x.drawImage(t, 0, 0); }
  const op = e.opacity / 100, under = mk(art.width, art.height), u = ctx2(under);
  u.globalAlpha = op; u.drawImage(g, 0, 0);
  const over = mk(art.width, art.height), ov = ctx2(over); ov.globalAlpha = op * 0.55; ov.drawImage(g, 0, 0);
  return { under, over };
}
function renderBokeh(S, e, k) {
  const { W, H, b } = S, c = mk(W, H), x = ctx2(c), R = rng(e.seed * 7919 + 13);
  const bw = b.x1 - b.x0, bh = b.y1 - b.y0, sp = Math.max(bw, bh) * e.spread / 200;
  const [r1, g1, b1] = hexRgb(e.color), [r2, g2, b2] = hexRgb(e.color2);
  x.globalCompositeOperation = 'screen';
  for (let n = 0; n < Math.round(e.count); n++) {
    const px = b.x0 - sp + R() * (bw + sp * 2), py = b.y0 - sp + R() * (bh + sp * 2);
    const rad = e.size * k * (0.35 + R() * 0.85), m = R(), al = e.opacity / 100 * (0.25 + R() * 0.55);
    const cr = r1 + (r2 - r1) * m, cg = g1 + (g2 - g1) * m, cb = b1 + (b2 - b1) * m, col = a2 => `rgba(${cr | 0},${cg | 0},${cb | 0},${clamp(a2, 0, 1)})`;
    const s = 1 - e.soft / 100 * 0.75;
    const g = x.createRadialGradient(px, py, 0, px, py, rad);
    g.addColorStop(0, col(al * 0.55)); g.addColorStop(Math.max(0.05, s * 0.85), col(al * 0.62)); g.addColorStop(Math.max(0.1, s), col(al * 0.85)); g.addColorStop(1, col(0));
    x.fillStyle = g; x.beginPath(); x.arc(px, py, rad, 0, Math.PI * 2); x.fill();
  }
  return c;
}
function applyLightLeak(S, body, e, k) {
  const { W, H, b, src } = S, x = ctx2(body), bw = b.x1 - b.x0, bh = b.y1 - b.y0, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const la = e.angle * Math.PI / 180, diag = Math.hypot(bw, bh), sx = cx + Math.cos(la) * diag * 0.55, sy = cy + Math.sin(la) * diag * 0.55;
  const op = e.opacity / 100, R = diag * e.size / 100;
  const leak = mk(W, H), l = ctx2(leak);
  const g = l.createRadialGradient(sx, sy, 0, sx, sy, R);
  g.addColorStop(0, rgba(e.color2, 0.95 * op)); g.addColorStop(0.35, rgba(e.color, 0.7 * op)); g.addColorStop(1, rgba(e.color, 0));
  l.fillStyle = g; l.fillRect(0, 0, W, H);
  if (e.flare > 0) { // mercek parlaması: çizgi + hayaletler
    const f = e.flare / 100, dx = cx - sx, dy = cy - sy;
    l.save(); l.translate(sx, sy); l.scale(1, 0.06);
    const st = l.createRadialGradient(0, 0, 0, 0, 0, R * 0.9); st.addColorStop(0, rgba('#ffffff', 0.9 * f * op)); st.addColorStop(1, rgba('#ffffff', 0));
    l.fillStyle = st; l.beginPath(); l.arc(0, 0, R * 0.9, 0, Math.PI * 2); l.fill(); l.restore();
    for (const [t, rr, al] of [[0.45, 0.05, 0.35], [0.75, 0.09, 0.22], [1.15, 0.035, 0.4], [1.45, 0.13, 0.16]]) {
      const gx = sx + dx * t, gy = sy + dy * t, r = diag * rr;
      const gg = l.createRadialGradient(gx, gy, 0, gx, gy, r); gg.addColorStop(0, rgba(e.color2, al * f * op * 0.6)); gg.addColorStop(0.8, rgba(e.color2, al * f * op)); gg.addColorStop(1, rgba(e.color2, 0));
      l.fillStyle = gg; l.beginPath(); l.arc(gx, gy, r, 0, Math.PI * 2); l.fill();
    }
  }
  x.save(); x.globalCompositeOperation = 'screen'; x.drawImage(leak, 0, 0);
  x.globalCompositeOperation = 'destination-in'; x.drawImage(src, 0, 0); x.restore();
  void k;
}

// ——— Ana giriş: effects.js composeFx '@art' yerine bunu çizer ———
// art: katman tuvali; list: bu modülün efektleri; k: belge→piksel; box: katman kutusu; env: backdropEnv sonucu
export function composeGlass(art, list, k, box, env) {
  const W = art.width, H = art.height;
  const rad = Math.max(0, ...list.filter(e => isBackdropType(e.type)).map(e => e.radius || 0)) * k;
  const S = shapeInfo(art, box, rad);
  const S0 = rad > 0.5 ? shapeInfo(art, box, 0) : S;
  const under = [], over = [];
  let body = S0.src;
  for (const raw of list) {
    const e = sanitizeGlass(raw);
    switch (e.type) {
      case 'neon': { const r = renderNeon(S0, e, k); under.push(r.under); body = r.body; break; }
      case 'outlineGlow': { const r = renderOutlineGlow(S0, e, k); under.push(r.under); over.push(r.over); break; }
      case 'softGlow': { const r = renderSoftGlow(S0, body, e, k); under.push(r.under); over.push(r.over); break; }
      case 'bokeh': under.push(renderBokeh(S0, e, k)); break;
      case 'matteCard': { const r = renderMatte(S, e, k); under.push(r.under); if (r.over) over.push(r.over); break; }
      case 'lightLeak': { const c = mk(W, H); ctx2(c).drawImage(body, 0, 0); applyLightLeak(S0, c, e, k); body = c; break; }
      case 'innerShadow': over.push(renderInnerShadow(S0, e, k)); break;
      case 'glossy': over.push(renderGlossy(S0, e)); break;
      case 'chrome': case 'goldFoil': case 'holo': case 'emboss': case 'duotone': body = surfacePass(S0, body, e, k); break;
      default:
        if (isBackdropType(e.type)) {
          if (e.shadow > 0) under.push(shadowOf(S.src, '#000000', e.shadow / 100 * 0.55, (e.edge * 0.5 + 18) * k, 0, (3 + e.edge * 0.12) * k));
          body = renderGlass(S, e, k, env);
        }
    }
  }
  return { under, body, over };
}
export function drawGlassStage(o, G) {
  for (const c of G.under) o.drawImage(c, 0, 0);
  o.drawImage(G.body, 0, 0);
  for (const c of G.over) o.drawImage(c, 0, 0);
}
