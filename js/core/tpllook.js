// Tarz düğmesi: aynı şablonun tek dokunuşla farklı görünümleri. Renkler rol olarak saklandığı için
// (primary, dark, light…) tarz yalnız rollerin değerini değiştirir; okunurluk her adımda korunur.
// Aynala ve köşe stili katman geometrisini değiştirir, her çalışmaya (şablonlu olsun olmasın) uygulanabilir.
import { contrast, luminance, shade, textOn } from './brand.js';
import { FONT_PAIRS } from './fontpairs.js';

export const LOOK_TONES = [
  { id: '', label: 'Şablondaki gibi' },
  { id: 'koyu', label: 'Koyu' },
  { id: 'acik', label: 'Açık' },
  { id: 'marka', label: 'Marka dolu' },
  { id: 'editorial', label: 'Editorial' },
];
export const CORNERS = [{ id: '', label: 'Şablondaki gibi' }, { id: 'keskin', label: 'Keskin' }, { id: 'yuvarlak', label: 'Yuvarlak' }];
export const EMPTY_LOOK = Object.freeze({ tone: '', rot: 0, pair: '', mirror: false, corner: '' });

export function normalizeLook(l) {
  if (!l || typeof l !== 'object') return null;
  const out = {
    tone: LOOK_TONES.some(t => t.id === l.tone) ? l.tone : '',
    rot: [0, 1, 2].includes(l.rot) ? l.rot : 0,
    pair: FONT_PAIRS.some(p => p.id === l.pair) ? l.pair : '',
    mirror: !!l.mirror,
    corner: CORNERS.some(c => c.id === l.corner) ? l.corner : '',
  };
  return isPlain(out) ? null : out;
}
export function isPlain(l) { return !l || (!l.tone && !l.rot && !l.pair && !l.mirror && !l.corner); }

const darkEnough = (hex, against = '#ffffff', min = 4.2) => {
  let c = hex;
  for (let i = 0; i < 14 && contrast(c, against) < min; i++) c = shade(c, luminance(against) > 0.5 ? -0.06 : 0.06);
  return c;
};
const mix = (a, b, t) => {
  const p = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16));
  const A = p(a), B = p(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
};
const hex6 = h => (typeof h === 'string' && /^#[0-9a-f]{6}/i.test(h) ? h.slice(0, 7).toLowerCase() : null);

// Zemin rengine bakıp şablonun koyu mu açık mı kurulduğunu anlar
export function isDarkBase(bgHex) { const h = hex6(bgHex); return h ? luminance(h) < 0.3 : true; }

// Açık ↔ koyu: zıt çiftler birlikte yer değiştirir (koyu üstüne açık yazı → açık üstüne koyu yazı)
function invert(c) {
  const L = hex6(c.light) || '#ffffff', D = hex6(c.dark) || '#16181d';
  return { ...c, dark: L, light: D, paper: mix(D, '#ffffff', 0.09) };
}

// colors: müşterinin renkleri, bgHex: şablon zemininin bu renklerle çözülmüş hali
export function lookColors(colors, look, bgHex) {
  if (!look || (!look.tone && !look.rot)) return colors;
  let c = { ...colors };
  const darkBase = isDarkBase(bgHex);
  if (look.tone === 'acik' && darkBase) c = invert(c);
  else if (look.tone === 'koyu' && !darkBase) c = invert(c);
  else if (look.tone === 'koyu') c.dark = darkEnough(hex6(c.dark) || '#16181d', '#ffffff', 12);
  else if (look.tone === 'marka') {
    const P = hex6(c.primary) || '#1f3a5f', S = hex6(c.secondary) || '#c8a25a';
    const deep = darkEnough(P, '#ffffff', 4.6);
    c = { ...c, dark: deep, paper: mix(P, '#ffffff', 0.9), primary: S, secondary: contrast(S, deep) >= 2.6 ? S : '#ffffff' };
    if (!darkBase) c = invert(c);
  } else if (look.tone === 'editorial') {
    // Krem zemin, kömür yazı, marka rengi yalnız vurguda. Koyu kurulmuş şablonda "dark" zemin rolüdür.
    const P = hex6(colors.primary) || '#1f3a5f', CREAM = '#f6f1e8', INK = '#1c1b19';
    const acc = darkEnough(P, CREAM, 3.2);
    c = darkBase ? { ...c, dark: CREAM, light: INK, paper: '#2a2825', primary: INK, secondary: acc }
      : { ...c, light: CREAM, paper: '#ece5d8', dark: INK, primary: INK, secondary: acc };
  }
  if (look.rot) {
    const order = ['primary', 'secondary', 'dark'];
    const vals = order.map(k => c[k]);
    const n = look.rot % 3;
    const rotated = order.map((_, i) => vals[(i + n) % 3]);
    order.forEach((k, i) => { c[k] = rotated[i]; });
    // zemin olarak kullanılan "dark" üstünde "light" yazı okunmalı
    const lt = hex6(c.light) || '#ffffff';
    if (contrast(c.dark, lt) < 3.2) c.dark = darkEnough(hex6(c.dark) || '#16181d', lt, 3.4);
  }
  return c;
}

export function pairById(id) { return FONT_PAIRS.find(p => p.id === id) || null; }
// Font seti seçildiyse şablonun başlık / metin / el yazısı rolleri o setten gelir
export function lookFonts(fonts, look) {
  const id = look?.pair || (look?.tone === 'editorial' ? 'editoryal' : '');
  const p = id && pairById(id);
  if (!p) return fonts;
  return { ...fonts, heading: p.head.family, headingW: p.head.weight || 700, body: p.body.family, bodyW: p.body.weight || 400, script: p.accent?.family || fonts.script };
}
export function lookFamilies(look) {
  const id = look?.pair || (look?.tone === 'editorial' ? 'editoryal' : '');
  const p = id && pairById(id);
  return p ? [[p.head.family, p.head.weight || 700], [p.body.family, p.body.weight || 400], [p.body.family, 700], [p.accent?.family, 400]].filter(x => x[0]) : [];
}

// ——— Aynala: düzeni sağ-sol çevirir. Yazılar ve fotoğraflar ters dönmez, yalnız yer değiştirir ———
const flipAlign = a => (a === 'left' ? 'right' : a === 'right' ? 'left' : a);
export function mirrorLayers(layers, W) {
  for (const L of layers) {
    L.x = W - L.x;
    if (L.tf) L.tf.left = W - L.tf.left - L.tf.boxW;
    if (L.type === 'text') L.align = flipAlign(L.align);
    if (L.cbox) L.cbox = [W - L.cbox[0] - L.cbox[2], L.cbox[1], L.cbox[2], L.cbox[3]];
    if (L.tplBox) { const [bx, by, bw, bh, al] = L.tplBox; L.tplBox = [W - bx - bw, by, bw, bh, al === 'l' ? 'r' : al === 'r' ? 'l' : al]; }
    if (L.logoBox) {
      const [bx, by, bw, bh] = L.logoBox.b;
      L.logoBox = { ...L.logoBox, b: [W - bx - bw, by, bw, bh], align: L.logoBox.align === 'l' ? 'r' : L.logoBox.align === 'r' ? 'l' : L.logoBox.align };
    }
    if (L.type === 'shape') {
      if (L.kind === 'path') L.flipX = !L.flipX;
      if (L.fill?.type === 'linear') L.fill.angle = (180 - (L.fill.angle ?? 90) + 360) % 360;
    }
    if (L.type === 'image' && L.fit) { L.fit.px = 1 - (L.fit.px ?? 0.5); }
    if (L.rot) L.rot = -L.rot;
  }
  return layers;
}
export function mirrorDoc(doc) { mirrorLayers(doc.layers, doc.w); doc.look = { ...(doc.look || EMPTY_LOOK), mirror: !doc.look?.mirror }; return doc; }

// ——— Köşe stili: kartlar, paneller ve fotoğraf kutuları keskin ya da yuvarlak olur ———
// Tuvali kaplayan zeminler ve çizgiler etkilenmez; özgün yarıçap saklanır, "Şablondaki gibi" geri getirir.
export function cornerLayers(layers, W, H, mode, u = W / 1080) {
  for (const L of layers) {
    const isBox = (L.type === 'shape' && L.kind === 'rect') || (L.type === 'image' && !L.mask);
    if (!isBox) continue;
    const full = L.w >= W * 0.98 || L.h >= H * 0.98;
    if (L.r0 == null) L.r0 = L.radius || 0;
    if (!mode || full) { L.radius = L.r0; continue; }
    const small = Math.min(L.w, L.h);
    if (mode === 'keskin') L.radius = 0;
    else if (mode === 'yuvarlak') L.radius = Math.max(L.r0, Math.min(small * 0.18, 44 * u));
  }
  return layers;
}
export function cornerDoc(doc, mode) { cornerLayers(doc.layers, doc.w, doc.h, mode, (doc.split?.cols ? doc.w / doc.split.cols : doc.w) / 1080); doc.look = { ...(doc.look || EMPTY_LOOK), corner: mode || '' }; return doc; }

export const nextRot = r => ((r || 0) + 1) % 3;
export { textOn as _textOn };

// ——— Okunurluk koruması: yazının altında kalan dolu zemine bakar, okunmuyorsa okunaklı renge döner ———
// Yalnız şablondan gelen renkler (roles.fill dolu) düzeltilir; elle seçilen renge dokunulmaz.
// Fotoğraf üstündeki yazılar karartmaya ve gölgeye güvenir, onlara bakılmaz.
const solidC = c => typeof c === 'string' && (c.length <= 7 || parseInt(c.slice(7, 9), 16) > 200);
export function underColor(layers, idx, docBg) {
  const T = layers[idx];
  for (let j = idx - 1; j >= 0; j--) {
    const S = layers[j];
    if (S.visible === false) continue;
    if (!(Math.abs(S.x - T.x) <= S.w / 2 && Math.abs(S.y - T.y) <= S.h / 2)) continue;
    if (S.type === 'image') return 'photo';
    if (S.type === 'shape' && S.fill?.on && S.kind !== 'line' && (S.opacity ?? 1) >= 0.6 && solidC(S.fill.color) && (S.fill.type !== 'linear' || solidC(S.fill.color2))) {
      if (S.kind === 'path' && S.w * S.h < T.w * T.h * 0.5) continue;
      return S.fill.color.slice(0, 7);
    }
  }
  return (docBg || '#ffffff').slice(0, 7);
}
export function guardContrast(doc, min = 1.6) {
  const layers = doc.layers;
  let fixed = 0;
  layers.forEach((T, i) => {
    if (T.type !== 'text' || T.visible === false || !T.roles?.fill || !T.fill?.color) return;
    const bg = underColor(layers, i, doc.bg?.color);
    if (bg === 'photo') return;
    const fg = T.fill.color, a = fg.length > 7 ? fg.slice(7, 9) : '';
    if (contrast(fg.slice(0, 7), bg) >= min) return;
    T.fill.color = textOn(bg) + a; fixed++;
  });
  return fixed;
}

// Hazır çalışmaya yeni tarzı uygula: geometri (aynala, köşe) burada değişir; renk ve fontlar
// çağıran tarafın yapacağı applyBinding ile yenilenir. Kaydırmalı serilerde aynala sayfa sırasını bozacağı için atlanır.
export function applyLookToDoc(doc, look) {
  const next = { ...EMPTY_LOOK, ...(look || {}) };
  const cur = { ...EMPTY_LOOK, ...(doc.look || {}) };
  const series = doc.split?.cols > 1;
  if (!series && !!next.mirror !== !!cur.mirror) mirrorDoc(doc);
  if ((next.corner || '') !== (cur.corner || '')) cornerDoc(doc, next.corner);
  doc.look = normalizeLook({ ...next, mirror: series ? false : !!doc.look?.mirror, corner: next.corner });
  return doc;
}
