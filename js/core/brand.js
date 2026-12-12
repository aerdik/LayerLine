// Marka yardımcıları: renk hesapları, logodan renk paleti çıkarma, düz zeminli logonun
// arka planını temizleme, beyaz/siyah logo çeşitleri. DOM gerektirmez; testlerde çalışır.
import { clamp } from './util.js';

export function hexToRgb(hex) {
  let h = String(hex || '#000').replace('#', '').trim();
  if (h.length === 3 || h.length === 4) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (!isFinite(n)) return { r: 0, g: 0, b: 0 };
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}
export const rgbToHex = ({ r, g, b }) => '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
export function withAlpha(hex, a) { return rgbToHex(hexToRgb(hex)) + clamp(Math.round(a * 255), 0, 255).toString(16).padStart(2, '0'); }

const lin = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
export function luminance(hex) { const { r, g, b } = hexToRgb(hex); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); }
export function contrast(a, b) { const la = luminance(a), lb = luminance(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); }
export function isDark(hex) { return luminance(hex) < 0.22; }
// Zemin rengine göre okunaklı yazı rengi
export function textOn(bg, dark = '#16181d', light = '#ffffff') { return contrast(bg, light) >= contrast(bg, dark) ? light : dark; }

export function rgbToHsl({ r, g, b }) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return { h: 0, s: 0, l };
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s, l };
}
export function hslToHex({ h, s, l }) {
  h = ((h % 360) + 360) % 360 / 360;
  const f = (p, q, t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  if (s === 0) return rgbToHex({ r: l * 255, g: l * 255, b: l * 255 });
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  return rgbToHex({ r: f(p, q, h + 1 / 3) * 255, g: f(p, q, h) * 255, b: f(p, q, h - 1 / 3) * 255 });
}
export function shade(hex, dl) { const c = rgbToHsl(hexToRgb(hex)); return hslToHex({ ...c, l: clamp(c.l + dl, 0, 1) }); }
function dist2(a, b) { const dr = a.r - b.r, dg = a.g - b.g, db = a.b - b.b; return 2 * dr * dr + 4 * dg * dg + 3 * db * db; }

// Görüntü piksellerinden baskın renkler (k-ortalamalar). data: RGBA dizisi.
export function extractColors(data, { k = 6, maxSamples = 12000, minAlpha = 200 } = {}) {
  const n = data.length / 4;
  const step = Math.max(1, Math.floor(n / maxSamples));
  const px = [];
  for (let i = 0; i < n; i += step) {
    const o = i * 4;
    if (data[o + 3] < minAlpha) continue;
    px.push({ r: data[o], g: data[o + 1], b: data[o + 2] });
  }
  if (!px.length) return [];
  // başlangıç: en uzak noktalar
  const cents = [px[Math.floor(px.length / 2)]];
  while (cents.length < Math.min(k, px.length)) {
    let best = null, bd = -1;
    for (let i = 0; i < px.length; i += Math.max(1, Math.floor(px.length / 2000))) {
      const d = Math.min(...cents.map(c => dist2(c, px[i])));
      if (d > bd) { bd = d; best = px[i]; }
    }
    if (bd < 200) break;
    cents.push({ ...best });
  }
  let assign = new Int32Array(px.length);
  for (let it = 0; it < 10; it++) {
    const sum = cents.map(() => ({ r: 0, g: 0, b: 0, n: 0 }));
    for (let i = 0; i < px.length; i++) {
      let bi = 0, bd = Infinity;
      for (let j = 0; j < cents.length; j++) { const d = dist2(cents[j], px[i]); if (d < bd) { bd = d; bi = j; } }
      assign[i] = bi; const s = sum[bi]; s.r += px[i].r; s.g += px[i].g; s.b += px[i].b; s.n++;
    }
    cents.forEach((c, j) => { const s = sum[j]; if (s.n) { c.r = s.r / s.n; c.g = s.g / s.n; c.b = s.b / s.n; } });
  }
  const counts = new Array(cents.length).fill(0);
  for (let i = 0; i < px.length; i++) counts[assign[i]]++;
  // birbirine çok yakın renkleri birleştir
  const out = [];
  cents.map((c, j) => ({ c, n: counts[j] })).filter(x => x.n > 0).sort((a, b) => b.n - a.n).forEach(x => {
    const m = out.find(o => dist2(o.c, x.c) < 900);
    if (m) m.n += x.n; else out.push({ c: { ...x.c }, n: x.n });
  });
  return out.map(({ c, n }) => {
    const hex = rgbToHex(c); const hsl = rgbToHsl(hexToRgb(hex));
    return { hex, share: n / px.length, s: hsl.s, l: hsl.l, h: hsl.h };
  });
}

const chromatic = c => c.s > 0.22 && c.l > 0.08 && c.l < 0.92;
// Renklerden marka rolleri: ana, ikinci, koyu, açık, vurgu
export function paletteRoles(colors, fallback = {}) {
  const chroma = colors.filter(chromatic).sort((a, b) => (b.share * (0.5 + b.s)) - (a.share * (0.5 + a.s)));
  const darks = colors.filter(c => c.l < 0.25).sort((a, b) => b.share - a.share);
  let primary = chroma[0]?.hex || darks[0]?.hex || fallback.primary || '#1f3a5f';
  let secondary = chroma.find(c => c.hex !== primary && Math.abs(((c.h - (chroma[0]?.h || 0)) + 540) % 360 - 180) > 25)?.hex || null;
  const dark = darks[0] && darks[0].hex !== primary ? darks[0].hex : (isDark(primary) ? shade(primary, -0.08) : '#16181d');
  if (!secondary) {
    const p = rgbToHsl(hexToRgb(primary));
    secondary = p.s < 0.15 ? '#c8a25a' : hslToHex({ h: p.h, s: Math.min(1, p.s * 0.9 + 0.05), l: p.l > 0.5 ? p.l - 0.25 : Math.min(0.72, p.l + 0.28) });
  }
  const light = '#ffffff';
  const paper = hslToHex({ h: rgbToHsl(hexToRgb(primary)).h, s: 0.18, l: 0.965 });
  return { primary, secondary, accent: secondary, dark, light, paper };
}

// Düz renkli zemini (ör. beyaz arka planlı JPG logo) kenarlardan başlayarak saydamlaştır.
// Kenarlara bağlı ve zemin rengine yakın pikseller silinir; kenarlar yumuşatılır.
export function removeFlatBackground(img, { tol = 38, soft = 26 } = {}) {
  const { width: w, height: h, data } = img;
  // zemin rengi: kenar piksellerinin en sık rengi (kaba nicemleme)
  const bins = new Map();
  const edge = [];
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) edge.push(y * w, y * w + w - 1);
  for (const i of edge) { const o = i * 4; if (data[o + 3] < 20) continue; const key = (data[o] >> 4) << 8 | (data[o + 1] >> 4) << 4 | (data[o + 2] >> 4); bins.set(key, (bins.get(key) || 0) + 1); }
  if (!bins.size) return { removed: 0, bg: null };
  const [topKey, topN] = [...bins.entries()].sort((a, b) => b[1] - a[1])[0];
  if (topN < edge.length * 0.4) return { removed: 0, bg: null }; // zemin düz değil
  let sr = 0, sg = 0, sb = 0, sn = 0;
  for (const i of edge) { const o = i * 4; const key = (data[o] >> 4) << 8 | (data[o + 1] >> 4) << 4 | (data[o + 2] >> 4); if (key === topKey) { sr += data[o]; sg += data[o + 1]; sb += data[o + 2]; sn++; } }
  const bg = { r: sr / sn, g: sg / sn, b: sb / sn };
  const d = i => { const o = i * 4; const dr = data[o] - bg.r, dg = data[o + 1] - bg.g, db = data[o + 2] - bg.b; return Math.sqrt((dr * dr + dg * dg + db * db) / 3); };
  const seen = new Uint8Array(w * h);
  const stack = [];
  for (const i of edge) if (!seen[i] && d(i) <= tol + soft) { seen[i] = 1; stack.push(i); }
  let removed = 0;
  while (stack.length) {
    const i = stack.pop();
    const dd = d(i);
    const o = i * 4;
    if (dd <= tol) { data[o + 3] = 0; removed++; }
    else { // yumuşak kenar: kısmi saydamlık, rengi zeminden arındır
      const a = clamp((dd - tol) / soft, 0, 1);
      const na = Math.round(data[o + 3] * a);
      if (a > 0.02) for (let c = 0; c < 3; c++) data[o + c] = clamp(Math.round((data[o + c] - [bg.r, bg.g, bg.b][c] * (1 - a)) / a), 0, 255);
      data[o + 3] = na;
      continue; // kenarın ötesine yayılma
    }
    const x = i % w, y = (i / w) | 0;
    if (x > 0 && !seen[i - 1] && d(i - 1) <= tol + soft) { seen[i - 1] = 1; stack.push(i - 1); }
    if (x < w - 1 && !seen[i + 1] && d(i + 1) <= tol + soft) { seen[i + 1] = 1; stack.push(i + 1); }
    if (y > 0 && !seen[i - w] && d(i - w) <= tol + soft) { seen[i - w] = 1; stack.push(i - w); }
    if (y < h - 1 && !seen[i + w] && d(i + w) <= tol + soft) { seen[i + w] = 1; stack.push(i + w); }
  }
  return { removed, bg: rgbToHex(bg) };
}

// Tek renkli logo çeşidi (beyaz, siyah, marka rengi): saydamlık korunur, renk değişir.
export function recolor(img, hex) {
  const { r, g, b } = hexToRgb(hex); const d = img.data;
  for (let i = 0; i < d.length; i += 4) { d[i] = r; d[i + 1] = g; d[i + 2] = b; }
  return img;
}
export function hasTransparency(img) {
  const d = img.data; let n = 0;
  for (let i = 3; i < d.length; i += 4 * 7) if (d[i] < 200) { if (++n > 20) return true; }
  return false;
}
// Logonun ortalama (opak) rengi: zemine göre çeşit seçmek için
export function averageOpaque(img) {
  const d = img.data; let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 4 * 5) if (d[i + 3] > 200) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
  return n ? rgbToHex({ r: r / n, g: g / n, b: b / n }) : '#888888';
}

// Zemin rengine en uygun logo çeşidi. logos: { color, white, black } (her biri {assetId,w,h,avg})
export function pickLogoVariant(logos, bg) {
  if (!logos) return null;
  const has = k => logos[k] && logos[k].assetId;
  // Dolu rozet logolar (zemini kendi içinde olan) tek renge boyanınca içi kaybolur: her zeminde renkli hali
  if (has('color') && logos.color.solid) return 'color';
  if (bg === 'photo') return has('white') ? 'white' : has('color') ? 'color' : has('black') ? 'black' : null;
  if (has('color')) {
    const avg = logos.color.avg || '#888888';
    if (contrast(avg, bg) >= 2.2) return 'color';
  }
  const darkBg = isDark(bg) || contrast(bg, '#ffffff') > contrast(bg, '#000000');
  if (darkBg && has('white')) return 'white';
  if (!darkBg && has('black')) return 'black';
  return has('color') ? 'color' : has('white') ? 'white' : has('black') ? 'black' : null;
}

// Saydam kenar boşluğunu kırpmak için: opak piksellerin sınırı (thr üstü alfa)
export function alphaBounds(img, thr = 8) {
  const { width: w, height: h, data } = img;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > thr) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// Logo "dolu rozet" mi? (kutusunun çoğu opak ve içinde açık-koyu ayrım var: tek renge boyanırsa okunmaz)
export function logoSolid(img) {
  const { width: w, height: h, data } = img; const n = w * h; if (!n) return false;
  let op = 0; const lum = [];
  const step = Math.max(1, Math.floor(n / 20000));
  for (let i = 0; i < n; i += step) { const j = i * 4; if (data[j + 3] > 200) { op++; lum.push((0.2126 * data[j] + 0.7152 * data[j + 1] + 0.0722 * data[j + 2]) / 255); } }
  const cov = op / Math.ceil(n / step);
  if (cov < 0.7 || lum.length < 10) return false;
  lum.sort((a, b) => a - b);
  return lum[Math.floor(lum.length * 0.95)] - lum[Math.floor(lum.length * 0.05)] > 0.25;
}
