// Fotoğraftan şablon: beğenilen bir gönderinin ekran görüntüsünden yalnız DÜZENİ çıkarır.
// Yazı alanları (yazı tanıma sonuçlarıyla), kutular, hap düğmeler, daireler, çizgiler, geçişli bantlar,
// fotoğraf alanları ve logo yeri bulunur; kaynağın yazıları, fotoğrafları ve logosu şablona girmez.
// Tamamı cihazda çalışır, DOM gerektirmez (çözümleme Worker'da, kurma ana iş parçacığında).
import { maskFeatures, rankFonts, estimateWeight, CLASS_OF_CAT, median, pct } from './fontmatch.js';
import { FONT_FEATS } from './fontfeat.js';
import { makeKit } from './tplengine.js';
import { DEFAULT_COLORS } from './clients.js';
import { rgbToHex, hexToRgb, rgbToHsl, contrast } from './brand.js';

const d2 = (a, b) => { const r = a[0] - b[0], g = a[1] - b[1], c = a[2] - b[2]; return r * r + g * g + c * c; };
const hexOf = c => rgbToHex({ r: c[0], g: c[1], b: c[2] });
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));

// ——— Yazı rolleri ———
export const ROLES = [
  { id: 'baslik', label: 'Başlık', ph: ['Başlık', 'Başlık Buraya', 'Büyük Başlık Buraya', 'Dikkat Çeken Başlık Buraya'] },
  { id: 'altbaslik', label: 'Alt başlık', ph: ['Alt başlık', 'Alt başlık yazısı', 'Kısa alt başlık yazısı buraya'] },
  { id: 'metin', label: 'Açıklama', ph: ['Açıklama', 'Kısa açıklama yazısı', 'Kısa açıklama yazısı buraya gelir', 'Ürününü ya da hizmetini birkaç cümleyle anlatan açıklama yazısı buraya gelir'] },
  { id: 'etiket', label: 'Etiket', ph: ['YENİ', 'FIRSAT', 'SATILIK', 'KAMPANYA'] },
  { id: 'buton', label: 'Düğme yazısı', ph: ['Bilgi al', 'Hemen ara', 'Detaylı bilgi', 'Hemen bilgi alın'] },
  { id: 'fiyat', label: 'Fiyat', ph: ['4.250.000'] },
  { id: 'indirim', label: 'İndirim oranı', ph: ['%20', '%30 İndirim', '%50’ye varan indirim'] },
  { id: 'telefon', label: 'Telefon', ph: ['0 (5xx) xxx xx xx'], bind: 'telefon' },
  { id: 'instagram', label: 'Instagram', ph: ['@hesabiniz'], bind: 'instagram' },
  { id: 'web', label: 'Web sitesi', ph: ['www.siteniz.com'], bind: 'web' },
  { id: 'eposta', label: 'E-posta', ph: ['bilgi@siteniz.com'], bind: 'eposta' },
  { id: 'adres', label: 'Adres', ph: ['Mahalle, Cadde No:1 İlçe / İl'], bind: 'adres' },
  { id: 'tarih', label: 'Tarih', ph: ['1 Ocak', '01.01.2027', '1-7 Ocak 2027'] },
  { id: 'firma', label: 'Firma adı', ph: ['Firma Adı'], bind: 'firma' },
  { id: 'yok', label: 'Kaldır (şablona girmesin)', ph: [''] },
];
export const roleById = id => ROLES.find(r => r.id === id) || ROLES[2];

// Yazının biçiminden rol tahmini (telefon, web, fiyat…); bulunamazsa null
export function patternRole(text) {
  const t = String(text || '').trim(), low = t.toLocaleLowerCase('tr-TR');
  if (!t) return null;
  const digits = (t.match(/\d/g) || []).length;
  if (/\S+@\S+\.[a-z]{2,}/i.test(t)) return 'eposta';
  if (/^@[\w.çğıöşü]{2,}$/i.test(t) || /instagram|insta\s*[:/]/i.test(low)) return 'instagram';
  if (/(www\.|https?:\/\/|\.com\b|\.com\.tr|\.net\b|\.org\b|\.tr\b|\.co\b|\.io\b)/i.test(t)) return 'web';
  if (digits >= 10 && /^[\d\s()+.\-/]+$/.test(t.replace(/^(tel|gsm|telefon|cep|whatsapp|wp)\s*[:.]?\s*/i, ''))) return 'telefon';
  if (/(^|\s)(tel|gsm|telefon|cep|whatsapp)\s*[:.]?\s*[\d(+]/i.test(t) && digits >= 7) return 'telefon';
  if (/%\s*\d|\d\s*%/.test(t)) return 'indirim';
  if (digits && /(₺|\btl\b|\$|€|\btry\b|\bbin\b|\bmilyon\b)/i.test(t)) return 'fiyat';
  if (/^\d{1,3}([.,]\d{3})+$/.test(t)) return 'fiyat';
  if (/\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/.test(t) || /\b\d{1,2}\s*(-\s*\d{1,2}\s*)?(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\b/i.test(low)) return 'tarih';
  if (/(\bmah\.|mahalle|\bcad\.|cadde|\bsok\.|sokak|bulvar|\bno\s*:)/i.test(low)) return 'adres';
  return null;
}

// ——— Küçültme (alan ortalaması) ———
export function downscale(img, maxSide) {
  const { width: W, height: H, data } = img;
  const f = Math.min(1, maxSide / Math.max(W, H));
  const w = Math.max(1, Math.round(W * f)), h = Math.max(1, Math.round(H * f));
  const out = new Float32Array(w * h * 3), cnt = new Float32Array(w * h);
  for (let y = 0; y < H; y++) {
    const yy = Math.min(h - 1, Math.floor(y * f));
    for (let x = 0; x < W; x++) {
      const xx = Math.min(w - 1, Math.floor(x * f)), o = (y * W + x) * 4, q = yy * w + xx;
      out[q * 3] += data[o]; out[q * 3 + 1] += data[o + 1]; out[q * 3 + 2] += data[o + 2]; cnt[q]++;
    }
  }
  for (let q = 0; q < w * h; q++) { const c = cnt[q] || 1; out[q * 3] /= c; out[q * 3 + 1] /= c; out[q * 3 + 2] /= c; }
  return { w, h, f: w / W, fy: h / H, rgb: out };
}

// ——— Yazı tanıma sonucunu parçalara böl: aynı satırda uzak kelimeler ayrı alan olur ———
// İki yazı tanıma sonucunu kelime kelime birleştir (ör. genel ve yerel eşiklemeli iki okuma):
// b'deki kelime a'da karşılığı yoksa eklenir, a'daki örtüşen kelimelerden daha güvenliyse onların yerine geçer.
export function mergeOcr(a, b, { minConf = 60 } = {}) {
  const words = (a?.lines || []).flatMap(l => l.words || []).map(w => ({ ...w }));
  const cen = w => [(w.bbox[0] + w.bbox[2]) / 2, (w.bbox[1] + w.bbox[3]) / 2];
  const hit = (w, v) => { const [cx, cy] = cen(v), [dx, dy] = cen(w); return (cx > w.bbox[0] && cx < w.bbox[2] && cy > w.bbox[1] && cy < w.bbox[3]) || (dx > v.bbox[0] && dx < v.bbox[2] && dy > v.bbox[1] && dy < v.bbox[3]); };
  for (const v of (b?.lines || []).flatMap(l => l.words || [])) {
    if (v.conf < minConf || !/[\p{L}\p{N}@]/u.test(v.text)) continue;
    const ov = words.filter(w => hit(w, v));
    if (!ov.length) { words.push({ ...v }); continue; }
    const mc = ov.reduce((s, w) => s + w.conf, 0) / ov.length;
    if (v.conf > mc + 8) { for (const w of ov) words.splice(words.indexOf(w), 1); words.push({ ...v }); }
  }
  return { lines: words.map(w => ({ text: w.text, conf: w.conf, bbox: w.bbox, words: [w] })) };
}

export function ocrSegments(ocr, { minConf = 45 } = {}) {
  // bütün kelimeler satırlara yeniden dizilir (tanıma bir satırı parçalara bölmüş ya da iki yazıyı birleştirmiş olabilir)
  const words = [];
  for (const ln of ocr?.lines || []) for (const wd of ln.words || []) {
    const t = String(wd.text || '').trim(); if (!t) continue;
    const alnum = (t.match(/[\p{L}\p{N}]/gu) || []).length;
    if (alnum && (wd.conf >= minConf || (wd.conf >= 30 && alnum >= 3 && alnum / t.length > 0.7))) words.push({ ...wd, text: t });
  }
  words.sort((a, b) => (a.bbox[1] + a.bbox[3]) - (b.bbox[1] + b.bbox[3]));
  const rows = [];
  for (const wd of words) {
    const h = wd.bbox[3] - wd.bbox[1];
    const row = rows.find(r => {
      const ov = Math.min(r.y1, wd.bbox[3]) - Math.max(r.y0, wd.bbox[1]);
      const rh = r.y1 - r.y0;
      return ov >= 0.6 * Math.min(h, rh) && Math.max(h, rh) / Math.max(1, Math.min(h, rh)) < 1.7;
    });
    if (row) { row.items.push(wd); row.y0 = Math.min(row.y0, wd.bbox[1]); row.y1 = Math.max(row.y1, wd.bbox[3]); }
    else rows.push({ y0: wd.bbox[1], y1: wd.bbox[3], items: [wd] });
  }
  const segs = [];
  for (const r of rows) {
    const its = r.items.sort((a, b) => a.bbox[0] - b.bbox[0]);
    const hgt = median(its.map(wd => wd.bbox[3] - wd.bbox[1]));
    let cur = null;
    for (const wd of its) {
      if (cur && wd.bbox[0] - cur.bbox[2] > Math.max(hgt * 1.3, 8)) { segs.push(cur); cur = null; }
      if (!cur) cur = { text: wd.text, conf: wd.conf, bbox: [...wd.bbox], words: [wd] };
      else { cur.text += ' ' + wd.text; cur.bbox = [Math.min(cur.bbox[0], wd.bbox[0]), Math.min(cur.bbox[1], wd.bbox[1]), Math.max(cur.bbox[2], wd.bbox[2]), Math.max(cur.bbox[3], wd.bbox[3])]; cur.words.push(wd); cur.conf = Math.min(cur.conf, wd.conf); }
    }
    if (cur) segs.push(cur);
  }
  return segs.map((s, i) => ({ ...s, id: 's' + i, text: s.text.replace(/\s+/g, ' ').trim() })).filter(s => s.bbox[3] - s.bbox[1] >= 5);
}

// ——— Bir yazı parçasının pikselleri: yazı rengi, arkasındaki renk, maske ve biçim ———
export function analyzeSegment(img, bbox) {
  const { width: W, height: H, data } = img;
  const bh = bbox[3] - bbox[1];
  const x0 = Math.max(0, Math.floor(bbox[0] - bh * 0.15)), x1 = Math.min(W - 1, Math.ceil(bbox[2] + bh * 0.15));
  const y0 = Math.max(0, Math.floor(bbox[1] - bh * 0.18)), y1 = Math.min(H - 1, Math.ceil(bbox[3] + bh * 0.18));
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  if (w < 3 || h < 3) return null;
  const px = new Float32Array(w * h * 3);
  let lo = null, hi = null, loL = 1e9, hiL = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = ((y + y0) * W + x + x0) * 4, q = (y * w + x) * 3;
    px[q] = data[o]; px[q + 1] = data[o + 1]; px[q + 2] = data[o + 2];
    const L = data[o] * 0.3 + data[o + 1] * 0.59 + data[o + 2] * 0.11;
    if (L < loL) { loL = L; lo = [data[o], data[o + 1], data[o + 2]]; }
    if (L > hiL) { hiL = L; hi = [data[o], data[o + 1], data[o + 2]]; }
  }
  // iki küme: yazı ve zemin
  let c = [lo, hi];
  const asg = new Uint8Array(w * h);
  for (let it = 0; it < 8; it++) {
    const s = [[0, 0, 0, 0], [0, 0, 0, 0]];
    for (let i = 0; i < w * h; i++) {
      const p = [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]], k = d2(p, c[0]) <= d2(p, c[1]) ? 0 : 1;
      asg[i] = k; s[k][0] += p[0]; s[k][1] += p[1]; s[k][2] += p[2]; s[k][3]++;
    }
    c = s.map((v, k) => v[3] ? [v[0] / v[3], v[1] / v[3], v[2] / v[3]] : c[k]);
  }
  // kenara dokunan küme zemindir
  let bd = [0, 0];
  for (let x = 0; x < w; x++) { bd[asg[x]]++; bd[asg[(h - 1) * w + x]]++; }
  for (let y = 0; y < h; y++) { bd[asg[y * w]]++; bd[asg[y * w + w - 1]]++; }
  const bgK = bd[0] >= bd[1] ? 0 : 1, txK = 1 - bgK;
  const mask = { w, h, data: new Uint8Array(w * h) };
  const sep = Math.sqrt(d2(c[0], c[1]));
  const core = [0, 0, 0, 0], bgc = [0, 0, 0, 0];
  for (let i = 0; i < w * h; i++) {
    const p = [px[i * 3], px[i * 3 + 1], px[i * 3 + 2]];
    if (asg[i] === txK) {
      mask.data[i] = 1;
      if (Math.sqrt(d2(p, c[txK])) < sep * 0.35) { core[0] += p[0]; core[1] += p[1]; core[2] += p[2]; core[3]++; }
    } else if (Math.sqrt(d2(p, c[bgK])) < sep * 0.35) { bgc[0] += p[0]; bgc[1] += p[1]; bgc[2] += p[2]; bgc[3]++; }
  }
  const textColor = core[3] ? [core[0] / core[3], core[1] / core[3], core[2] / core[3]] : c[txK];
  const boxColor = bgc[3] ? [bgc[0] / bgc[3], bgc[1] / bgc[3], bgc[2] / bgc[3]] : c[bgK];
  const feat = maskFeatures(mask);
  if (!feat || sep < 18) return null;
  // zeminin düzlüğü: yazının arkası fotoğraf mı düz renk mi
  let varBg = 0; for (let i = 0; i < w * h; i++) if (asg[i] === bgK) varBg += d2([px[i * 3], px[i * 3 + 1], px[i * 3 + 2]], c[bgK]);
  varBg = Math.sqrt(varBg / Math.max(1, w * h - core[3]));
  return {
    crop: [x0, y0, w, h], mask, feat, textColor, boxColor, sep, bgNoise: varBg,
    capH: feat.capH, baseline: y0 + feat.baseline, inkX0: x0 + feat.x0, inkX1: x0 + feat.x1, top: y0 + feat.baseline - feat.capH + 1,
  };
}

// İnce ayar için yazı maskesini küçük boya indir (büyük harf yüksekliği ~32 piksel)
export function miniMask(seg, capTarget = 32) {
  const { mask, feat } = seg;
  const k = Math.min(1, capTarget / feat.capH);
  const x0 = Math.max(0, feat.x0 - 2), x1 = Math.min(mask.w - 1, feat.x1 + 2);
  const w = Math.max(1, Math.round((x1 - x0 + 1) * k)), h = Math.max(1, Math.round(mask.h * k));
  if (w > 900) return null;
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let on = 0, n = 0;
    const sy0 = Math.floor(y / k), sy1 = Math.max(sy0 + 1, Math.floor((y + 1) / k)), sx0 = x0 + Math.floor(x / k), sx1 = Math.max(sx0 + 1, x0 + Math.floor((x + 1) / k));
    for (let yy = sy0; yy < Math.min(mask.h, sy1); yy++) for (let xx = sx0; xx < Math.min(mask.w, sx1); xx++) { on += mask.data[yy * mask.w + xx]; n++; }
    out[y * w + x] = n && on / n >= 0.5 ? 1 : 0;
  }
  return { w, h, data: out };
}

// ——— Renk bölgeleri (komşu piksele göre büyüyen bölgeler: düz renk ve geçişler tek bölge olur) ———
export function regions(sm, inp, { tNb = 16, tMean = 140 } = {}) {
  const { w, h, rgb } = sm, N = w * h;
  const lab = new Int32Array(N).fill(-1), list = [], st = new Int32Array(N);
  const tn = tNb * tNb, tm = tMean * tMean;
  for (let s = 0; s < N; s++) {
    if (lab[s] >= 0) continue;
    const id = list.length;
    const R = { id, n: 0, inp: 0, x0: w, y0: h, x1: -1, y1: -1, border: 0, sum: [0, 0, 0], sx: 0, sy: 0, sxx: 0, syy: 0, sxy: 0, scx: [0, 0, 0], scy: [0, 0, 0], scc: [0, 0, 0] };
    let sp = 0; st[sp++] = s; lab[s] = id;
    while (sp) {
      const p = st[--sp], x = p % w, y = (p - x) / w;
      const r = rgb[p * 3], g = rgb[p * 3 + 1], b = rgb[p * 3 + 2];
      R.n++; if (inp[p]) R.inp++;
      R.sum[0] += r; R.sum[1] += g; R.sum[2] += b;
      R.sx += x; R.sy += y; R.sxx += x * x; R.syy += y * y; R.sxy += x * y;
      R.scx[0] += r * x; R.scx[1] += g * x; R.scx[2] += b * x; R.scy[0] += r * y; R.scy[1] += g * y; R.scy[2] += b * y;
      R.scc[0] += r * r; R.scc[1] += g * g; R.scc[2] += b * b;
      if (x < R.x0) R.x0 = x; if (x > R.x1) R.x1 = x; if (y < R.y0) R.y0 = y; if (y > R.y1) R.y1 = y;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) R.border++;
      const mr = R.sum[0] / R.n, mg = R.sum[1] / R.n, mb = R.sum[2] / R.n;
      const nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
      for (const q of nb) {
        if (q < 0 || lab[q] >= 0) continue;
        const qr = rgb[q * 3], qg = rgb[q * 3 + 1], qb = rgb[q * 3 + 2];
        const dn = (qr - r) ** 2 + (qg - g) ** 2 + (qb - b) ** 2;
        if (dn > tn) continue;
        if ((qr - mr) ** 2 + (qg - mg) ** 2 + (qb - mb) ** 2 > tm) continue;
        lab[q] = id; st[sp++] = q;
      }
    }
    R.mean = R.sum.map(v => v / R.n);
    R.w = R.x1 - R.x0 + 1; R.h = R.y1 - R.y0 + 1;
    list.push(R);
  }
  return { lab, list };
}

// Bölgenin rengi konuma göre doğrusal değişiyor mu (geçişli bant)? En küçük kareler.
export function gradientFit(R) {
  const n = R.n; if (n < 30) return null;
  const mx = R.sx / n, my = R.sy / n;
  const vxx = R.sxx / n - mx * mx, vyy = R.syy / n - my * my, vxy = R.sxy / n - mx * my;
  const det = vxx * vyy - vxy * vxy; if (Math.abs(det) < 1e-6) return null;
  let tot = 0, res = 0;
  const coef = [];
  for (let k = 0; k < 3; k++) {
    const mc = R.sum[k] / n, cx = R.scx[k] / n - mc * mx, cy = R.scy[k] / n - mc * my;
    const a = (cx * vyy - cy * vxy) / det, b = (cy * vxx - cx * vxy) / det;
    const vc = R.scc[k] / n - mc * mc;
    const expl = a * cx + b * cy;
    tot += Math.max(0, vc); res += Math.max(0, vc - expl);
    coef.push([mc, a, b]);
  }
  const std = Math.sqrt(tot / 3), rstd = Math.sqrt(res / 3);
  if (std < 9 || rstd > std * 0.45) return null;
  // ana yön: renk değişiminin en büyük olduğu doğrultu
  let c00 = 0, c01 = 0, c11 = 0; for (const [, a, b] of coef) { c00 += a * a; c01 += a * b; c11 += b * b; }
  if (c00 + c11 < 1e-9) return null;
  const th = 0.5 * Math.atan2(2 * c01, c00 - c11), ax = Math.cos(th), ay = Math.sin(th);
  // bölgenin bu yöndeki uçları
  const hw = (R.w / 2) * Math.abs(ax) + (R.h / 2) * Math.abs(ay);
  const cxm = (R.x0 + R.x1) / 2, cym = (R.y0 + R.y1) / 2;
  const at = t => coef.map(([mc, a, b]) => clampN(mc + a * (cxm + ax * t - mx) + b * (cym + ay * t - my), 0, 255));
  const c0 = at(-hw), c1 = at(hw);
  if (Math.sqrt(d2(c0, c1)) < 24) return null;
  let ang = Math.atan2(ay, ax) * 180 / Math.PI;
  // yatay/dikey yakın açılar düzeltilir
  for (const a of [0, 90, 180, -90, 45, -45, 135, -135]) if (Math.abs(ang - a) < 6) ang = a;
  return { c0, c1, angle: Math.round(ang), std, rstd };
}

// Bölgenin kutu içindeki maskesiyle şekil modelleri karşılaştırılır (dikdörtgen, yuvarlak köşe, hap, elips)
function shapeModel(R, lab, inp, w, holeRoot = null) {
  const bw = R.w, bh = R.h, mn = Math.min(bw, bh);
  // okunmamış yazı ya da ikon şeklin içinde delik bırakır: delikler şekle sayılır
  const at = (x, y) => { const l = lab[(R.y0 + y) * w + R.x0 + x]; return l === R.id || (holeRoot && inside(holeRoot, l, R.id)); };
  const wild = (x, y) => inp[(R.y0 + y) * w + R.x0 + x] === 1;
  // köşe eksikliğinden yarıçap
  const cs = Math.max(1, Math.floor(mn / 2));
  let miss = 0;
  for (const [ox, oy, sx, sy] of [[0, 0, 1, 1], [bw - 1, 0, -1, 1], [0, bh - 1, 1, -1], [bw - 1, bh - 1, -1, -1]]) {
    for (let j = 0; j < cs; j++) for (let i = 0; i < cs; i++) { const x = ox + sx * i, y = oy + sy * j; if (!at(x, y) && !wild(x, y)) miss++; }
  }
  const r = Math.min(mn / 2, Math.sqrt(miss / 4 / (1 - Math.PI / 4)));
  const inRR = (x, y, rr) => {
    const px = x + 0.5, py = y + 0.5;
    const dx = px < rr ? rr - px : px > bw - rr ? px - (bw - rr) : 0, dy = py < rr ? rr - py : py > bh - rr ? py - (bh - rr) : 0;
    return dx * dx + dy * dy <= rr * rr;
  };
  const inEl = (x, y) => { const u = (x + 0.5 - bw / 2) / (bw / 2), v = (y + 0.5 - bh / 2) / (bh / 2); return u * u + v * v <= 1; };
  const iou = fn => {
    let a = 0, u = 0;
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { if (wild(x, y)) continue; const m = at(x, y), q = fn(x, y); if (m && q) a++; if (m || q) u++; }
    return u ? a / u : 0;
  };
  const rr = r < 0.8 ? 0 : r;
  const cand = [
    { kind: 'rect', radius: 0, iou: iou(() => true), simple: 0.012 },
    { kind: 'ellipse', radius: 0, iou: iou(inEl) },
  ];
  if (rr) cand.push({ kind: 'rect', radius: rr, iou: iou((x, y) => inRR(x, y, rr)) });
  if (rr && rr < mn / 2 - 0.5) cand.push({ kind: 'rect', radius: mn / 2, iou: iou((x, y) => inRR(x, y, mn / 2)) });
  // sade köşe eşitliğe yakın durumda tercih edilir (kenar yumuşatması köşeyi yuvarlak gösterebilir)
  cand.sort((a, b) => (b.iou + (b.simple || 0)) - (a.iou + (a.simple || 0)));
  // kare kutuda tam yuvarlak köşe = daire
  if (cand[0].kind === 'rect' && cand[0].radius >= mn / 2 - 0.6 && Math.abs(bw - bh) <= Math.max(1, Math.max(bw, bh) * 0.06)) return { kind: 'ellipse', radius: 0, iou: cand[0].iou, fill: R.n / (bw * bh) };
  return { ...cand[0], fill: R.n / (bw * bh) };
}

// Çerçeve (içi boş dikdörtgen): pikseller kutunun kenar şeridinde toplanmış mı
function outlineModel(R, lab, w) {
  const bw = R.w, bh = R.h;
  if (bw < 8 || bh < 8) return null;
  const t = Math.max(1, Math.round(R.n / (2 * (bw + bh))));
  if (t * 4 > Math.min(bw, bh)) return null;
  let inBand = 0, perim = 0, cover = 0;
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
    const band = x < t + 1 || y < t + 1 || x >= bw - t - 1 || y >= bh - t - 1;
    const on = lab[(R.y0 + y) * w + R.x0 + x] === R.id;
    if (band) { perim++; if (on) cover++; }
    if (on && band) inBand++;
  }
  if (inBand / R.n > 0.92 && cover / perim > 0.75) return { kind: 'outline', width: t };
  return null;
}

// Dışbükey zarf + sadeleştirme: eğik bant, üçgen gibi düz kenarlı şekiller
function hullPoly(R, lab, w) {
  const pts = [];
  for (let y = R.y0; y <= R.y1; y++) {
    let a = -1, b = -1;
    for (let x = R.x0; x <= R.x1; x++) if (lab[y * w + x] === R.id) { if (a < 0) a = x; b = x; }
    if (a >= 0) { pts.push([a, y], [b + 1, y], [a, y + 1], [b + 1, y + 1]); }
  }
  if (pts.length < 6) return null;
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  let hull = lo.slice(0, -1).concat(up.slice(0, -1));
  let area = 0; for (let i = 0; i < hull.length; i++) { const a = hull[i], b = hull[(i + 1) % hull.length]; area += a[0] * b[1] - b[0] * a[1]; }
  area = Math.abs(area) / 2;
  if (!area || R.n / area < 0.88) return null;
  // sadeleştir: köşe sayısı 3-8
  const tol = Math.max(1, Math.min(R.w, R.h) * 0.04);
  const dp = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return Math.abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / L; };
  let changed = true;
  while (changed && hull.length > 3) {
    changed = false;
    for (let i = 0; i < hull.length; i++) {
      const a = hull[(i - 1 + hull.length) % hull.length], b = hull[(i + 1) % hull.length];
      if (dp(hull[i], a, b) < tol) { hull.splice(i, 1); changed = true; break; }
    }
  }
  if (hull.length > 8) return null;
  return { kind: 'poly', pts: hull.map(([x, y]) => [(x - R.x0) / R.w, (y - R.y0) / (R.h)]) };
}

// ——— Ana çözümleme ———
// img: { width, height, data RGBA }, ocr: { lines:[{ text, conf, bbox:[x0,y0,x1,y1], words:[{text,conf,bbox}] }] } ya da null
export function analyzeImage(img, ocr, { work = 600, onProgress = () => {} } = {}) {
  const W = img.width, H = img.height;
  onProgress(0.05, 'Yazılar ölçülüyor');
  // 1) yazı parçaları
  const sm = downscale(img, work), N = sm.w * sm.h;
  // yazı tanıma yoksa (dil dosyası inmemiş): harfe benzeyen küçük parçalar satır satır toplanır, yazı içeriği boş kalır
  let segs = ocr ? ocrSegments(ocr) : textLikeSegments(sm, W, H);
  segs = segs.map(s => { const a = analyzeSegment(img, s.bbox); return a ? { ...s, ...a, role0: patternRole(s.text) } : null; }).filter(Boolean)
    // yazı tanımanın fotoğraf dokusundan uydurduğu kısa parçalar: düşük güven + gürültülü zemin
    .filter(s => s.guess || !(s.bgNoise > 38 && s.conf < 70 && s.text.length < 4))
    // tek harf sanılan dolu işaret (logodaki daire, ikon): harflerin mürekkep oranı bu kadar yüksek olmaz
    .filter(s => s.guess || s.text.replace(/[^\p{L}\p{N}]/gu, '').length > 2 || s.feat.density < 0.55);
  // 2) küçük çalışma görüntüsü, yazıların yeri zemin rengiyle doldurulur
  const inp = new Uint8Array(N);
  const fx = sm.f, fy = sm.fy;
  for (const s of segs) {
    const a = Math.max(0, Math.floor(s.bbox[0] * fx) - 1), b = Math.min(sm.w - 1, Math.ceil(s.bbox[2] * fx) + 1);
    const c = Math.max(0, Math.floor(s.bbox[1] * fy) - 1), d = Math.min(sm.h - 1, Math.ceil(s.bbox[3] * fy) + 1);
    for (let y = c; y <= d; y++) for (let x = a; x <= b; x++) { const q = y * sm.w + x; inp[q] = 1; sm.rgb[q * 3] = s.boxColor[0]; sm.rgb[q * 3 + 1] = s.boxColor[1]; sm.rgb[q * 3 + 2] = s.boxColor[2]; }
  }
  onProgress(0.3, 'Kutular ve renk alanları aranıyor');
  const { lab, list } = regions(sm, inp);
  const holeRoot = enclosures(lab, list, sm.w, N);
  const FRAG = 14;
  // 3) arka plan: kenarlara en çok dokunan büyük bölge
  const borderTotal = 2 * (sm.w + sm.h);
  // zemin: kenarlara yeterince dokunan en geniş düz bölge
  const bgR = list.filter(R => R.n > N * 0.05 && R.border > borderTotal * 0.12).sort((a, b) => b.n - a.n)[0];
  const bgSolid = bgR || null;
  // zemin sanılan alan aslında fotoğraf mı (renkleri düz ya da düzgün geçişli değil, dağınık)
  let photoBg = false;
  if (bgSolid) {
    const R = bgSolid, v = [0, 1, 2].map(k => R.scc[k] / R.n - (R.sum[k] / R.n) ** 2), std = Math.sqrt(Math.max(0, (v[0] + v[1] + v[2]) / 3));
    const g = std > 12 ? gradientFit(R) : null;
    photoBg = std > 12 && !(g && g.rstd < 8);
  }
  // 4) fotoğraf hücreleri: küçük parçacıklı (dokulu) alanlar
  const CS = Math.max(6, Math.round(Math.max(sm.w, sm.h) / 50));
  const gw = Math.ceil(sm.w / CS), gh = Math.ceil(sm.h / CS);
  const frag = new Float32Array(gw * gh), known = new Float32Array(gw * gh);
  const isFrag = new Uint8Array(N);
  for (let q = 0; q < N; q++) if (list[lab[q]].n < FRAG && !inp[q]) isFrag[q] = 1;
  for (let y = 0; y < sm.h; y++) for (let x = 0; x < sm.w; x++) {
    const q = y * sm.w + x; if (inp[q]) continue;
    const g = Math.floor(y / CS) * gw + Math.floor(x / CS); known[g]++; if (isFrag[q]) frag[g]++;
  }
  const cell = new Uint8Array(gw * gh);
  for (let g = 0; g < gw * gh; g++) cell[g] = known[g] > CS * CS * 0.25 ? (frag[g] / known[g] > 0.3 ? 1 : 0) : 2; // 2: bilinmiyor (yazı)
  // bilinmeyen hücreler komşulara göre (yazı fotoğrafın üstündeyse fotoğraf sayılır)
  for (let pass = 0; pass < 3; pass++) for (let g = 0; g < gw * gh; g++) if (cell[g] === 2) {
    const x = g % gw, y = (g - x) / gw; let p = 0, s = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue; const v = cell[yy * gw + xx]; if (v === 1) p++; if (v === 0) s++; }
    if (p > s) cell[g] = 1; else if (s) cell[g] = 0;
  }
  // kapatma: tek hücrelik boşlukları doldur
  const pc = Uint8Array.from(cell, v => v === 1 ? 1 : 0);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const g = y * gw + x; if (pc[g]) continue;
    const L = x > 0 && cell[g - 1] === 1, Rr = x < gw - 1 && cell[g + 1] === 1, U = y > 0 && cell[g - gw] === 1, D = y < gh - 1 && cell[g + gw] === 1;
    if ((L && Rr) || (U && D)) pc[g] = 1;
  }
  onProgress(0.5, 'Fotoğraf alanları aranıyor');
  // hücre bileşenleri
  const pl = new Int32Array(gw * gh).fill(-1), photoComps = [];
  for (let g = 0; g < gw * gh; g++) {
    if (!pc[g] || pl[g] >= 0) continue;
    const st = [g]; pl[g] = photoComps.length; let x0 = gw, y0 = gh, x1 = 0, y1 = 0, n = 0;
    while (st.length) { const p = st.pop(), x = p % gw, y = (p - x) / gw; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= gw || yy >= gh) continue; const q = yy * gw + xx; if (pc[q] && pl[q] < 0) { pl[q] = photoComps.length; st.push(q); } } }
    photoComps.push({ x0, y0, x1, y1, n });
  }
  // piksel sınırları: hücre kutusunu kenarlardaki dokulu piksel oranına göre daralt
  const toFull = (x, y) => [x / fx, y / fy];
  const photos = [];
  for (const P of photoComps) {
    let a = P.x0 * CS, b = Math.min(sm.w - 1, (P.x1 + 1) * CS - 1), c = P.y0 * CS, d = Math.min(sm.h - 1, (P.y1 + 1) * CS - 1);
    const area = (b - a + 1) * (d - c + 1);
    if (area < N * 0.012 || P.n < 4) continue;
    const colFrac = x => { let f = 0, k = 0; for (let y = c; y <= d; y++) { const q = y * sm.w + x; if (inp[q]) continue; k++; f += isFrag[q] || list[lab[q]].n < N * 0.002 ? 1 : 0; } return k ? f / k : 1; };
    const rowFrac = y => { let f = 0, k = 0; for (let x = a; x <= b; x++) { const q = y * sm.w + x; if (inp[q]) continue; k++; f += isFrag[q] || list[lab[q]].n < N * 0.002 ? 1 : 0; } return k ? f / k : 1; };
    // dışa doğru genişlet (fotoğrafın kenarı hücre ortasında kalmış olabilir), sonra içe daralt
    while (a > 0 && colFrac(a - 1) > 0.25) a--; while (b < sm.w - 1 && colFrac(b + 1) > 0.25) b++;
    while (c > 0 && rowFrac(c - 1) > 0.25) c--; while (d < sm.h - 1 && rowFrac(d + 1) > 0.25) d++;
    while (b - a > 4 && colFrac(a) < 0.12) a++; while (b - a > 4 && colFrac(b) < 0.12) b--;
    while (d - c > 4 && rowFrac(c) < 0.12) c++; while (d - c > 4 && rowFrac(d) < 0.12) d--;
    photos.push({ sx0: a, sy0: c, sx1: b, sy1: d });
  }
  // fotoğrafa dokunan düzensiz büyük bölgeler (gökyüzü gibi düz alanlar) fotoğrafa katılır
  const geo = new Map();
  for (const R of list) {
    if (R.n < N * 0.0015 && !(R.n >= 20 && (R.w <= 3 || R.h <= 3))) continue;
    if (R === bgSolid || R.inp / R.n > 0.5) continue;
    const ol = outlineModel(R, lab, sm.w);
    const m = ol || shapeModel(R, lab, inp, sm.w, holeRoot);
    geo.set(R.id, m);
  }
  for (const Ph of photos) {
    for (const R of list) {
      const m = geo.get(R.id); if (!m || m.kind === 'outline' || (m.iou ?? 0) >= 0.9) continue;
      if (R === bgSolid) continue;
      const ix = Math.min(R.x1, Ph.sx1 + 2) - Math.max(R.x0, Ph.sx0 - 2), iy = Math.min(R.y1, Ph.sy1 + 2) - Math.max(R.y0, Ph.sy0 - 2);
      if (ix > 0 && iy > 0 && R.n > N * 0.004) { Ph.sx0 = Math.min(Ph.sx0, R.x0); Ph.sy0 = Math.min(Ph.sy0, R.y0); Ph.sx1 = Math.max(Ph.sx1, R.x1); Ph.sy1 = Math.max(Ph.sy1, R.y1); R.inPhoto = true; }
    }
    const e = 0.025;
    if (Ph.sx0 < sm.w * e) Ph.sx0 = 0; if (Ph.sy0 < sm.h * e) Ph.sy0 = 0; if (Ph.sx1 > sm.w * (1 - e)) Ph.sx1 = sm.w - 1; if (Ph.sy1 > sm.h * (1 - e)) Ph.sy1 = sm.h - 1;
  }
  // iç içe fotoğraf kutuları birleşir
  for (let i = 0; i < photos.length; i++) for (let j = photos.length - 1; j > i; j--) {
    const A = photos[i], B = photos[j];
    const ix = Math.min(A.sx1, B.sx1) - Math.max(A.sx0, B.sx0), iy = Math.min(A.sy1, B.sy1) - Math.max(A.sy0, B.sy0);
    const aB = (B.sx1 - B.sx0) * (B.sy1 - B.sy0), aA = (A.sx1 - A.sx0) * (A.sy1 - A.sy0);
    if (ix > 0 && iy > 0 && ix * iy > 0.5 * Math.min(aA, aB)) { A.sx0 = Math.min(A.sx0, B.sx0); A.sy0 = Math.min(A.sy0, B.sy0); A.sx1 = Math.max(A.sx1, B.sx1); A.sy1 = Math.max(A.sy1, B.sy1); photos.splice(j, 1); }
  }
  // daire maskeli fotoğraf mı
  for (const Ph of photos) {
    const bw = Ph.sx1 - Ph.sx0 + 1, bh = Ph.sy1 - Ph.sy0 + 1;
    let inE = 0, nE = 0, inC = 0, nC = 0;
    for (let y = Ph.sy0; y <= Ph.sy1; y++) for (let x = Ph.sx0; x <= Ph.sx1; x++) {
      const q = y * sm.w + x; if (inp[q]) continue;
      const u = (x + 0.5 - Ph.sx0 - bw / 2) / (bw / 2), v = (y + 0.5 - Ph.sy0 - bh / 2) / (bh / 2), rr = u * u + v * v;
      const tex = isFrag[q] || list[lab[q]].n < N * 0.002 || list[lab[q]].inPhoto;
      if (rr <= 0.8) { nE++; if (tex) inE++; } else if (rr > 1.25) { nC++; if (tex) inC++; }
    }
    Ph.mask = nC > 8 && inE / Math.max(1, nE) > 0.45 && inC / nC < 0.15 && bw / bh > 0.7 && bw / bh < 1.45 ? 'ellipse' : null;
    const [X0, Y0] = toFull(Ph.sx0, Ph.sy0), [X1, Y1] = toFull(Ph.sx1 + 1, Ph.sy1 + 1);
    Ph.box = [X0, Y0, X1 - X0, Y1 - Y0];
  }
  // fotoğrafın dokusundan uydurulmuş kısa "yazılar" atılır (fotoğrafın üstüne yazılmış gerçek yazılar uzun ve güvenli okunur)
  for (let i = segs.length - 1; i >= 0; i--) {
    const q = segs[i], cx = (q.bbox[0] + q.bbox[2]) / 2 * fx, cy = (q.bbox[1] + q.bbox[3]) / 2 * fy;
    if (q.guess || !photos.some(P => cx >= P.sx0 && cx <= P.sx1 && cy >= P.sy0 && cy <= P.sy1)) continue;
    if (q.bgNoise > 30 && (q.text.replace(/[^\p{L}\p{N}]/gu, '').length < 4 || q.conf < 85)) segs.splice(i, 1);
  }
  // 5) şekiller
  onProgress(0.65, 'Şekiller ayıklanıyor');
  const shapes = [];
  const insidePhoto = R => photos.some(P => { const ix = Math.min(R.x1, P.sx1) - Math.max(R.x0, P.sx0) + 1, iy = Math.min(R.y1, P.sy1) - Math.max(R.y0, P.sy0) + 1; return ix > 0 && iy > 0 && ix * iy > 0.7 * R.w * R.h; });
  for (const R of list) {
    const m = geo.get(R.id); if (!m || R.inPhoto) continue;
    const thin = Math.min(R.w, R.h) <= Math.max(2, Math.round(Math.max(sm.w, sm.h) * 0.006)) && Math.max(R.w, R.h) >= Math.min(sm.w, sm.h) * 0.06;
    let kind = null, extra = {};
    if (!thin && Math.min(R.w, R.h) <= 3) continue; // harf ve kenar kırıntıları
    if (thin && R.n / (R.w * R.h) > 0.6) {
      if (edgeBlend(sm, R)) continue; // iki alan arasındaki kenar yumuşatma şeridi, çizgi değil
      kind = 'line'; extra.vertical = R.h > R.w; extra.width = Math.min(R.w, R.h);
    }
    else if (m.kind === 'outline') { kind = 'outline'; extra.width = m.width; }
    else if (m.iou >= 0.86) { kind = m.kind; extra.radius = m.radius; }
    else { const pg = R.n > N * 0.004 ? hullPoly(R, lab, sm.w) : null; if (pg) { kind = 'poly'; extra.pts = pg.pts; } }
    if (!kind) { R.irregular = true; continue; }
    if (insidePhoto(R) && !(kind !== 'poly' && (m.iou ?? 1) >= 0.93 && R.n > N * 0.004)) continue;
    const gr = kind === 'line' || kind === 'outline' ? null : gradientFit(R);
    const [X0, Y0] = toFull(R.x0, R.y0), [X1, Y1] = toFull(R.x1 + 1, R.y1 + 1);
    shapes.push({ id: 'h' + R.id, kind, box: [X0, Y0, X1 - X0, Y1 - Y0], color: R.mean, grad: gr, area: R.n / N, ...extra, radius: extra.radius ? extra.radius / fx : 0, width: extra.width ? extra.width / fx : 0, iou: m.iou ?? 1 });
  }
  // ince çizgi küçültmede iki şeride bölünebilir (kenar yumuşatması): yan yana iki paralel çizgi tek çizgi olur
  for (let i = 0; i < shapes.length; i++) for (let j = shapes.length - 1; j > i; j--) {
    const A = shapes[i], B = shapes[j];
    if (A.kind !== 'line' || B.kind !== 'line' || !!A.vertical !== !!B.vertical) continue;
    const [p, q] = A.vertical ? [1, 0] : [0, 1];
    const ov = Math.min(A.box[p] + A.box[p + 2], B.box[p] + B.box[p + 2]) - Math.max(A.box[p], B.box[p]);
    const gap = Math.max(A.box[q], B.box[q]) - Math.min(A.box[q] + A.box[q + 2], B.box[q] + B.box[q + 2]);
    if (ov < 0.8 * Math.min(A.box[p + 2], B.box[p + 2]) || gap > 1.5 / fx) continue;
    const bgc = bgSolid ? bgSolid.mean : [255, 255, 255];
    if (d2(B.color, bgc) > d2(A.color, bgc)) A.color = B.color;
    const lo = Math.min(A.box[q], B.box[q]), hi = Math.max(A.box[q] + A.box[q + 2], B.box[q] + B.box[q + 2]);
    const a0 = Math.min(A.box[p], B.box[p]), a1 = Math.max(A.box[p] + A.box[p + 2], B.box[p] + B.box[p + 2]);
    A.box = A.vertical ? [lo, a0, hi - lo, a1 - a0] : [a0, lo, a1 - a0, hi - lo];
    A.width = hi - lo; A.area += B.area;
    shapes.splice(j, 1);
  }
  // 5b) yazı tanımanın kaçırdığı yazılar: bir şeklin (ya da zeminin) içinde dizi halinde duran delikler
  //     (ör. renkli düğmedeki beyaz yazı). İçerikleri boş kalır; arayüz bu alanları ayrıca okutur.
  const hostIds = new Set([...shapes.filter(S => S.kind !== 'line' && S.kind !== 'outline').map(S => +S.id.slice(1)), ...(bgSolid && !photoBg ? [bgSolid.id] : [])]);
  const missed = [];
  {
    const host = new Int32Array(list.length).fill(-1);
    const inPh = R => photos.some(P => { const cx = (R.x0 + R.x1) / 2, cy = (R.y0 + R.y1) / 2; return cx >= P.sx0 - 2 && cx <= P.sx1 + 2 && cy >= P.sy0 - 2 && cy <= P.sy1 + 2; });
    const cand = list.filter(R => {
      if (hostIds.has(R.id) || R.inPhoto || R.inp / R.n >= 0.3 || R.n < 6 || R.h < 4 || R.n / (R.w * R.h) <= 0.08) return false;
      const r = hostOf(holeRoot, R.id, hostIds); if (r < 0 || R.h > list[r].h * 0.85 || inPh(R)) return false;
      host[R.id] = r; return true;
    });
    // harf dizileri; aynı satırdaki yakın diziler (kelimeler) birleşir
    const grps = chainGroups(cand, (A, B) => host[A.id] === host[B.id]).filter(g => g.length >= 2);
    const bb = g => [Math.min(...g.map(R => R.x0)), Math.min(...g.map(R => R.y0)), Math.max(...g.map(R => R.x1)), Math.max(...g.map(R => R.y1))];
    for (let i = 0; i < grps.length; i++) for (let j = grps.length - 1; j > i; j--) {
      const A = bb(grps[i]), B = bb(grps[j]), hh = Math.max(A[3] - A[1], B[3] - B[1]) + 1;
      const ov = Math.min(A[3], B[3]) - Math.max(A[1], B[1]) + 1, gap = Math.max(A[0], B[0]) - Math.min(A[2], B[2]);
      if (host[grps[i][0].id] === host[grps[j][0].id] && ov >= hh * 0.6 && gap <= hh * 1.6) { grps[i].push(...grps[j]); grps.splice(j, 1); }
    }
    for (const grp of grps) {
      if (grp.length < 3) continue;
      const x0 = Math.min(...grp.map(R => R.x0)), x1 = Math.max(...grp.map(R => R.x1)), y0 = Math.min(...grp.map(R => R.y0)), y1 = Math.max(...grp.map(R => R.y1));
      if (x1 - x0 < (y1 - y0) * 1.5) continue;
      const bbox = [x0 / fx, y0 / fy, (x1 + 1) / fx, (y1 + 1) / fy];
      if (segs.some(q => q.bbox[0] < bbox[2] && q.bbox[2] > bbox[0] && q.bbox[1] < bbox[3] && q.bbox[3] > bbox[1])) continue;
      const a = analyzeSegment(img, bbox); if (!a) continue;
      for (const R of grp) R.textLike = true;
      const sg = { id: 'm' + missed.length, text: '', conf: 0, guess: true, bbox, words: [], ...a, role0: null };
      missed.push(sg); segs.push(sg);
    }
  }
  // okunmamış yazının harfleri şekil sayılmaz
  for (let i = shapes.length - 1; i >= 0; i--) if (list[+shapes[i].id.slice(1)]?.textLike) shapes.splice(i, 1);
  // fotoğraf zeminli gönderi: tüm tuval tek fotoğraf alanı; şekillerden yalnız tasarıma ait olanlar kalır
  // (yazı taşıyan kutular, yuvarlak köşeli kutular, kenardan kenara şeritler, uzun çizgiler)
  if (photoBg) {
    const tseg = [...segs];
    const holds = S => tseg.some(q => { const cx = (q.bbox[0] + q.bbox[2]) / 2, cy = (q.bbox[1] + q.bbox[3]) / 2; return cx > S.box[0] && cx < S.box[0] + S.box[2] && cy > S.box[1] && cy < S.box[1] + S.box[3]; });
    for (let i = shapes.length - 1; i >= 0; i--) {
      const S = shapes[i], [x, y, w, h] = S.box;
      const bar = !S.grad && x <= W * 0.01 && x + w >= W * 0.99 && h < H * 0.15;
      const keep = S.kind === 'line' ? Math.max(w, h) > Math.max(W, H) * 0.3 : (!S.grad && (holds(S) || (S.radius > 0 && S.iou >= 0.9))) || bar;
      if (!keep) shapes.splice(i, 1);
    }
    photos.length = 0;
    photos.push({ sx0: 0, sy0: 0, sx1: sm.w - 1, sy1: sm.h - 1, mask: null, box: [0, 0, W, H], full: true });
  }
  // görselin ne kadarı "fotoğraf gibi": küçük parçacıklar, düzensiz bölgeler, fotoğraf alanları
  let texPx = 0, freePx = 0;
  for (let q = 0; q < N; q++) {
    if (inp[q]) continue; freePx++;
    const R = list[lab[q]];
    if (R === bgSolid || R.textLike) continue;
    if (R.inPhoto || R.irregular || R.n < N * 0.0015) texPx++;
  }
  const texture = freePx ? texPx / freePx : 0;
  // 6) logo: köşelerde/üst-alt ortada, küçük, çok renkli ya da düzensiz parçalar (+ yanındaki kısa yazı)
  onProgress(0.78, 'Logo yeri aranıyor');
  const pieces = [];
  const kept = new Set(shapes.map(S => S.id));
  const contactSegs = segs.filter(s => s.role0);
  // içinde başka renkte parça taşıyan küçük şekil (daire içinde ikon gibi) logo parçası olabilir
  const holed = new Set();
  for (const R of list) if (R.n >= 4 && !R.textLike && holeRoot[R.id] >= 0 && d2(R.mean, list[holeRoot[R.id]].mean) > 40 * 40) holed.add(holeRoot[R.id]);
  for (const R of list) {
    if (R === bgSolid || R.inPhoto || R.textLike || R.n < 10 || R.n > N * 0.03 || (kept.has('h' + R.id) && !(holed.has(R.id) && R.n < N * 0.012)) || R.inp / R.n > 0.3) continue;
    if (Math.min(R.w, R.h) <= 2 || R.n / (R.w * R.h) < 0.15) continue; // kenar yumuşatma şeritleri
    const p = { x0: R.x0 / fx, y0: R.y0 / fy, x1: (R.x1 + 1) / fx, y1: (R.y1 + 1) / fy, g: true };
    const pcx = (p.x0 + p.x1) / 2, pcy = (p.y0 + p.y1) / 2;
    if (photos.some(P => P.box[2] * P.box[3] > W * H * 0.05 && pcx > P.box[0] && pcx < P.box[0] + P.box[2] && pcy > P.box[1] && pcy < P.box[1] + P.box[3])
      && !(photoBg && shapes.some(S => S.kind !== 'line' && pcx > S.box[0] && pcx < S.box[0] + S.box[2] && pcy > S.box[1] && pcy < S.box[1] + S.box[3]))) continue;
    // yazının hemen yanında, yazıyla aynı boyda duran işaret (₺, ikon) yazıya aittir; logo yanındaki ad ise logodan küçüktür
    if (segs.some(q => { const hh = q.bbox[3] - q.bbox[1], ov = Math.min(p.y1, q.bbox[3]) - Math.max(p.y0, q.bbox[1]);
      return p.y1 - p.y0 <= hh * 1.3 && ov >= (p.y1 - p.y0) * 0.6 && Math.max(p.x0 - q.bbox[2], q.bbox[0] - p.x1) < hh * 1.2; })) continue;
    // telefon, instagram satırının yanındaki küçük ikonlar logo değildir
    if (contactSegs.some(s => { const hh = s.bbox[3] - s.bbox[1]; return p.y0 < s.bbox[3] + hh * 0.3 && p.y1 > s.bbox[1] - hh * 0.3 && p.x1 > s.bbox[0] - hh * 2.5 && p.x0 < s.bbox[2] + hh * 2.5; })) continue;
    pieces.push(p);
  }
  for (let i = photos.length - 1; i >= 0; i--) {
    const P = photos[i], a = P.box[2] * P.box[3] / (W * H);
    if (a < 0.05) { pieces.push({ x0: P.box[0], y0: P.box[1], x1: P.box[0] + P.box[2], y1: P.box[1] + P.box[3], g: true, photo: i }); }
  }
  const lowSegs = segs.filter(s => s.conf < 60 && !s.role0 && !s.guess);
  for (const s of lowSegs) pieces.push({ x0: s.bbox[0], y0: s.bbox[1], x1: s.bbox[2], y1: s.bbox[3], g: true, seg: s.id });
  const edgeZone = p => { const cx = (p.x0 + p.x1) / 2 / W, cy = (p.y0 + p.y1) / 2 / H; return cy < 0.2 || cy > 0.84 || ((cx < 0.25 || cx > 0.75) && (cy < 0.3 || cy > 0.75)); };
  const cand = pieces.filter(edgeZone);
  const dil = W * 0.025, clusters = [];
  for (const p of cand) {
    const hit = clusters.find(c => p.x0 < c.x1 + dil && p.x1 > c.x0 - dil && p.y0 < c.y1 + dil && p.y1 > c.y0 - dil);
    if (hit) { hit.x0 = Math.min(hit.x0, p.x0); hit.y0 = Math.min(hit.y0, p.y0); hit.x1 = Math.max(hit.x1, p.x1); hit.y1 = Math.max(hit.y1, p.y1); hit.items.push(p); }
    else clusters.push({ ...p, items: [p] });
  }
  let logo = null;
  for (const c of clusters) {
    const cw = c.x1 - c.x0, ch = c.y1 - c.y0;
    if (cw < W * 0.04 || ch < H * 0.02 || cw > W * 0.55 || ch > H * 0.2) continue;
    const ink = c.items.reduce((s, p) => s + (p.x1 - p.x0) * (p.y1 - p.y0), 0);
    const cy = (c.y0 + c.y1) / 2 / H, cx = (c.x0 + c.x1) / 2 / W;
    const score = Math.min(1, ink / (cw * ch)) + (cy < 0.2 ? 0.6 : 0.3) + (Math.abs(cx - 0.5) < 0.1 || cx < 0.25 || cx > 0.75 ? 0.3 : 0) + Math.min(0.5, c.items.length * 0.1);
    if (!logo || score > logo.score) logo = { ...c, score };
  }
  const logoSegs = new Set();
  if (logo) {
    // logonun yanındaki kısa yazı (marka adı) logoya dahil
    const lh = logo.y1 - logo.y0;
    for (const s of segs) {
      const [a, b, c, d] = s.bbox;
      if (s.role0) continue;
      const near = a < logo.x1 + lh * 0.6 && c > logo.x0 - lh * 0.6 && b < logo.y1 + lh * 0.35 && d > logo.y0 - lh * 0.35;
      if (near && (d - b) <= lh * 1.1 && s.text.split(' ').length <= 4) { logoSegs.add(s.id); logo.x0 = Math.min(logo.x0, a); logo.y0 = Math.min(logo.y0, b); logo.x1 = Math.max(logo.x1, c); logo.y1 = Math.max(logo.y1, d); }
    }
    for (const it of logo.items) if (it.seg) logoSegs.add(it.seg);
    const photoIdx = new Set(logo.items.filter(it => it.photo != null).map(it => it.photo));
    for (const i of [...photoIdx].sort((a, b) => b - a)) photos.splice(i, 1);
    // logo alanındaki küçük şekiller logonun parçası
    for (let i = shapes.length - 1; i >= 0; i--) { const [x, y, w, h] = shapes[i].box; if (x >= logo.x0 - 2 && y >= logo.y0 - 2 && x + w <= logo.x1 + 2 && y + h <= logo.y1 + 2) shapes.splice(i, 1); }
    const cx = (logo.x0 + logo.x1) / 2 / W;
    logo = { box: [logo.x0, logo.y0, logo.x1 - logo.x0, logo.y1 - logo.y0], align: cx < 0.35 ? 'l' : cx > 0.65 ? 'r' : 'c' };
  }
  // 7) yazı alanları
  onProgress(0.88, 'Yazı alanları gruplanıyor');
  const textSegs = mergeRow(segs.filter(s => !logoSegs.has(s.id)), img);
  const blocks = groupBlocks(textSegs, { W, H });
  // kutunun içindeki yazı: arkasındaki şekil
  for (const B of blocks) {
    const [bx, by, bw, bh] = B.box;
    let host = null;
    for (const S of shapes) {
      if (S.kind === 'line' || S.kind === 'outline') continue;
      const [x, y, w, h] = S.box;
      if (bx >= x - 2 && by >= y - 2 && bx + bw <= x + w + 2 && by + bh <= y + h + 2 && (!host || w * h < host.box[2] * host.box[3])) host = S;
    }
    B.host = host ? host.id : null;
    B.onPhoto = photos.some(P => { const [x, y, w, h] = P.box; return bx >= x && by >= y && bx + bw <= x + w && by + bh <= y + h; }) && !host;
  }
  assignRoles(blocks, shapes, { W, H });
  // 8) renkler
  const bgColor = bgSolid ? bgSolid.mean : averageBorder(sm);
  const bgGrad = bgSolid && !photoBg ? gradientFit(bgSolid) : null;
  const palette = buildPalette({ bg: bgColor, shapes, blocks, N });
  onProgress(1, 'Hazır');
  return {
    w: W, h: H, textOk: !!ocr,
    bg: { color: hexOf(bgColor), grad: bgGrad ? { c0: hexOf(bgGrad.c0), c1: hexOf(bgGrad.c1), angle: bgGrad.angle } : null, photo: photoBg || (!bgSolid && photos.some(P => P.box[2] * P.box[3] > W * H * 0.6)) },
    blocks, shapes: shapes.map(S => ({ ...S, color: hexOf(S.color), grad: S.grad ? { c0: hexOf(S.grad.c0), c1: hexOf(S.grad.c1), angle: S.grad.angle } : null })),
    photos: photos.map((P, i) => ({ id: 'p' + i, box: P.box, mask: P.mask })), logo, palette,
    // ayrıca okutulacak alanlar (tam boy piksel kutusu x, y, g, y)
    texture: Math.round(texture * 1000) / 1000,
    missed: missed.filter(m => !logoSegs.has(m.id)).map(m => ({ id: m.id, box: [m.bbox[0], m.bbox[1], m.bbox[2] - m.bbox[0], m.bbox[3] - m.bbox[1]] })),
  };
}

// Yazı tanıma olmadan yazı satırı tahmini: aynı renkte, yan yana dizilmiş, benzer boyda küçük parçalar
export function textLikeSegments(sm, W, H) {
  const { lab, list } = regions(sm, new Uint8Array(sm.w * sm.h), { tNb: 22, tMean: 60 });
  const N = sm.w * sm.h;
  // dokulu (fotoğraf) alanlardaki parçacıklar harf sayılmaz
  const fragAround = R => {
    let f = 0, n = 0;
    const pad = Math.max(2, Math.round(R.h * 0.5));
    for (let y = Math.max(0, R.y0 - pad); y <= Math.min(sm.h - 1, R.y1 + pad); y += 2) for (let x = Math.max(0, R.x0 - pad); x <= Math.min(sm.w - 1, R.x1 + pad); x += 2) { n++; if (list[lab[y * sm.w + x]].n < 14) f++; }
    return n ? f / n : 0;
  };
  const g = list.filter(R => R.n >= 6 && R.n <= N * 0.01 && R.h >= 4 && R.h <= sm.h * 0.15 && R.w <= sm.w * 0.2 && !R.border && R.n / (R.w * R.h) > 0.1 && R.n / (R.w * R.h) < 0.97 && fragAround(R) < 0.12);
  const out = [];
  for (const grp of chainGroups(g)) {
    if (grp.length < 3) continue;
    const x0 = Math.min(...grp.map(R => R.x0)), x1 = Math.max(...grp.map(R => R.x1)), y0 = Math.min(...grp.map(R => R.y0)), y1 = Math.max(...grp.map(R => R.y1));
    if (x1 - x0 < (y1 - y0) * 1.5) continue;
    out.push({ text: '', conf: 0, guess: true, bbox: [x0 / sm.f, y0 / sm.fy, (x1 + 1) / sm.f, (y1 + 1) / sm.fy], words: [] });
  }
  return out.map((s, i) => ({ ...s, id: 'g' + i }));
}

// Aynı satırda, aynı boyda ve renkte duran ayrı parçalar (yazı tanıma büyük başlığı kelime kelime bölebilir) birleşir
function mergeRow(segs, img) {
  const out = [...segs].sort((a, b) => a.inkX0 - b.inkX0);
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < out.length && !changed; i++) for (let j = i + 1; j < out.length; j++) {
      const A = out[i], B = out[j], cap = Math.max(A.capH, B.capH);
      // çıkıntısız küçük harflerden oluşan ya da okunmamış parça x yüksekliğinde ölçülür: oran daha geniş tutulur
      const xOnly = q => q.guess || /^[acemnorsuvwxzçğıöşü]+$/.test(q.text);
      if (Math.abs(A.baseline - B.baseline) > cap * 0.18 || Math.max(A.capH, B.capH) / Math.min(A.capH, B.capH) > (xOnly(A) || xOnly(B) ? 1.75 : 1.3)) continue;
      const gap = Math.max(A.inkX0, B.inkX0) - Math.min(A.inkX1, B.inkX1);
      if (gap > cap * 1.3 || d2(A.textColor, B.textColor) > 50 * 50) continue;
      const [L, R] = A.inkX0 <= B.inkX0 ? [A, B] : [B, A];
      const bbox = [Math.min(A.bbox[0], B.bbox[0]), Math.min(A.bbox[1], B.bbox[1]), Math.max(A.bbox[2], B.bbox[2]), Math.max(A.bbox[3], B.bbox[3])];
      const a = analyzeSegment(img, bbox); if (!a) continue;
      // kelimeler soldan sağa; yakın kelimeler bitişik yazılır (yazı tanıma bir kelimeyi bölmüş olabilir)
      const ws = [...(L.words?.length ? L.words : L.text ? [{ text: L.text, bbox: L.bbox }] : []), ...(R.words?.length ? R.words : R.text ? [{ text: R.text, bbox: R.bbox }] : [])].sort((p, q) => p.bbox[0] - q.bbox[0]);
      let text = '';
      ws.forEach((w, k) => { text += (k && w.bbox[0] - ws[k - 1].bbox[2] > cap * 0.2 ? ' ' : '') + w.text; });
      const m = { ...L, ...a, bbox, text, conf: Math.min(L.conf, R.conf), guess: L.guess && R.guess, role0: patternRole(text), words: ws };
      out.splice(j, 1); out[i] = m; changed = true; break;
    }
  }
  return out;
}

// Yan yana dizilmiş, benzer boyda ve renkte küçük bölgeleri satırlara zincirle (harf dizisi)
function chainGroups(regs, same = () => true) {
  const g = [...regs].sort((a, b) => a.x0 - b.x0);
  const par = g.map((_, i) => i), find = i => (par[i] === i ? i : (par[i] = find(par[i])));
  for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
    const A = g[i], B = g[j];
    const hm = Math.max(A.h, B.h);
    if (B.x0 - A.x1 > hm * 1.1) continue;
    const ov = Math.min(A.y1, B.y1) - Math.max(A.y0, B.y0);
    if (ov < Math.min(A.h, B.h) * 0.5 || hm / Math.min(A.h, B.h) > 2.4 || d2(A.mean, B.mean) > 45 * 45 || !same(A, B)) continue;
    par[find(j)] = find(i);
  }
  const groups = new Map();
  g.forEach((R, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(R); });
  return [...groups.values()];
}

// Her küçük bölge için onu çevreleyen bölge (delik → çevreleyen). Bir bölgenin kenar komşularının çoğu
// tek bir bölgeyse ona bağlanır; zincir (harfin içindeki boşluk → harf → kutu) en dıştakine kadar izlenir.
function enclosures(lab, list, w, N) {
  const dom = new Int32Array(list.length).fill(-1), h = N / w;
  for (const S of list) {
    if (S.border || S.n > N * 0.02) continue;
    const cnt = new Map(), cut = Math.max(10, S.n * 0.35); let tot = 0;
    for (let y = S.y0; y <= S.y1; y++) for (let x = S.x0; x <= S.x1; x++) {
      const p = y * w + x; if (lab[p] !== S.id) continue;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) {
        if (q < 0) continue; const l = lab[q]; if (l === S.id || list[l].n < cut) continue; // kenar yumuşatma kırıntıları sayılmaz
        tot++; cnt.set(l, (cnt.get(l) || 0) + 1);
      }
    }
    let best = -1, bn = 0; for (const [l, n] of cnt) if (n > bn) { bn = n; best = l; }
    if (best >= 0 && bn >= tot * 0.6) dom[S.id] = best;
  }
  // yalnız gerçekten çevreleyen (kutusu içinde kalan, daha büyük) bağlantılar kalır
  for (const S of list) {
    const r = dom[S.id]; if (r < 0) continue;
    const R = list[r];
    if (!(R.n > S.n * 2 && S.x0 >= R.x0 && S.x1 <= R.x1 && S.y0 >= R.y0 && S.y1 <= R.y1)) dom[S.id] = -1;
  }
  return dom;
}
// l bölgesi R'nin içinde mi (delik zinciri boyunca)
function inside(parent, l, rid) { for (let k = 0; l >= 0 && k < 6; k++) { l = parent[l]; if (l === rid) return true; } return false; }
// zincirde kümeden ilk ata
function hostOf(parent, l, set) { for (let k = 0; l >= 0 && k < 6; k++) { l = parent[l]; if (set.has(l)) return l; } return -1; }

// İnce bölgenin rengi iki yanındaki renklerin karışımı mı (kenar yumuşatması)?
function edgeBlend(sm, R) {
  const vert = R.h > R.w, { w, h, rgb } = sm;
  const at = (x, y) => { x = clampN(Math.round(x), 0, w - 1); y = clampN(Math.round(y), 0, h - 1); const q = (y * w + x) * 3; return [rgb[q], rgb[q + 1], rgb[q + 2]]; };
  let hits = 0, tries = 0;
  for (const t of [0.25, 0.5, 0.75]) {
    const x = R.x0 + (R.w - 1) * t, y = R.y0 + (R.h - 1) * t;
    const a = vert ? at(R.x0 - 2, y) : at(x, R.y0 - 2), b = vert ? at(R.x1 + 2, y) : at(x, R.y1 + 2), m = vert ? at((R.x0 + R.x1) / 2, y) : at(x, (R.y0 + R.y1) / 2);
    tries++;
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L2 = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
    if (L2 < 30 * 30) continue;
    const tt = clampN(((m[0] - a[0]) * ab[0] + (m[1] - a[1]) * ab[1] + (m[2] - a[2]) * ab[2]) / L2, 0, 1);
    const p = [a[0] + ab[0] * tt, a[1] + ab[1] * tt, a[2] + ab[2] * tt];
    if (tt > 0.08 && tt < 0.92 && d2(p, m) < 14 * 14) hits++;
  }
  return hits >= 2;
}

function averageBorder(sm) {
  const s = [0, 0, 0]; let n = 0;
  const add = q => { s[0] += sm.rgb[q * 3]; s[1] += sm.rgb[q * 3 + 1]; s[2] += sm.rgb[q * 3 + 2]; n++; };
  for (let x = 0; x < sm.w; x++) { add(x); add((sm.h - 1) * sm.w + x); }
  for (let y = 0; y < sm.h; y++) { add(y * sm.w); add(y * sm.w + sm.w - 1); }
  return s.map(v => v / n);
}

// ——— Satırları yazı alanlarına grupla ———
export function groupBlocks(segs, { W }) {
  const sorted = [...segs].sort((a, b) => a.baseline - b.baseline || a.inkX0 - b.inkX0);
  const blocks = [];
  for (const s of sorted) {
    let host = null;
    for (const B of blocks) {
      const last = B.lines[B.lines.length - 1];
      if (s.role0 || B.role0) break;
      const capR = Math.max(s.capH, last.capH) / Math.min(s.capH, last.capH);
      if (capR > 1.3) continue;
      if (d2(s.textColor, last.textColor) > 70 * 70 || d2(s.boxColor, last.boxColor) > 60 * 60) continue;
      const cap = (s.capH + last.capH) / 2;
      const gap = s.top - last.baseline;
      if (gap < -cap * 0.2 || gap > cap * 1.25) continue;
      const ov = Math.min(s.inkX1, B.x1) - Math.max(s.inkX0, B.x0);
      const cS = (s.inkX0 + s.inkX1) / 2, cB = (B.x0 + B.x1) / 2;
      const aligned = Math.abs(s.inkX0 - B.x0) < cap * 0.6 || Math.abs(cS - cB) < cap || Math.abs(s.inkX1 - B.x1) < cap * 0.6;
      if (ov <= 0 && !aligned) continue;
      host = B; break;
    }
    if (host) { host.lines.push(s); host.x0 = Math.min(host.x0, s.inkX0); host.x1 = Math.max(host.x1, s.inkX1); }
    else blocks.push({ lines: [s], x0: s.inkX0, x1: s.inkX1, role0: s.role0 });
  }
  return blocks.map((B, i) => finishBlock(B, i, W));
}

function finishBlock(B, i, W) {
  const L = B.lines;
  const capH = median(L.map(s => s.capH));
  const text = L.map(s => s.text).join('\n');
  const letters = text.replace(/[^\p{L}]/gu, '');
  const upper = letters.length >= 2 && letters === letters.toLocaleUpperCase('tr-TR');
  const widest = L.reduce((a, s) => (s.inkX1 - s.inkX0 > a.inkX1 - a.inkX0 ? s : a), L[0]);
  const top = Math.min(...L.map(s => s.top)), bottom = Math.max(...L.map(s => s.baseline));
  const gaps = L.slice(1).map((s, k) => s.baseline - L[k].baseline);
  // hizalama
  let align = 'left';
  if (L.length > 1) {
    const sp = arr => Math.max(...arr) - Math.min(...arr);
    const lefts = sp(L.map(s => s.inkX0)), rights = sp(L.map(s => s.inkX1)), cents = sp(L.map(s => (s.inkX0 + s.inkX1) / 2));
    align = cents <= lefts && cents <= rights ? 'center' : rights < lefts ? 'right' : 'left';
    if (lefts < capH * 0.3 && rights < capH * 0.3) align = Math.abs((B.x0 + B.x1) / 2 - W / 2) < W * 0.04 ? 'center' : 'left';
  } else {
    const c = (B.x0 + B.x1) / 2;
    align = Math.abs(c - W / 2) < W * 0.035 ? 'center' : c > W / 2 && W - B.x1 < B.x0 ? 'right' : 'left';
  }
  // font
  const m = { capH: widest.capH, width: widest.inkX1 - widest.inkX0 + 1, text: widest.text, upper, feat: widest.feat };
  const cands = rankFonts(m, FONT_FEATS, { limit: 12 });
  const best = cands[0];
  const F = best ? FONT_FEATS.find(f => f.f === best.family) : null;
  const hasLower = /[a-zçğıöşü]/.test(widest.text) && !upper;
  const weight = F ? estimateWeight(F, widest.feat, hasLower) : 700;
  // küçük harfli yazıda boy x yüksekliğinden (çıkıntılı harfler büyük harften uzun olabilir)
  const wf = widest.feat;
  const em = F ? (hasLower && wf?.xH && F.xH && wf.xR > 0.3 ? (wf.xH / F.xH) * (capH / widest.capH) : capH / F.capH) : capH / 0.7;
  // harf aralığı: ölçülen genişlik fontun doğal genişliğinden fazlaysa
  let tracking = 0;
  if (F && best) {
    const advW = F.w[best.weight]?.adv || Object.values(F.w)[0].adv;
    let pred = 0; for (const ch of widest.text) pred += advW[TABLE_IDX(ch)] ?? 550;
    pred = pred / 1000 * em;
    const n = [...widest.text].length;
    const extra = (m.width - pred) / Math.max(1, n - 1);
    if (n > 2 && m.width > pred * 1.06) tracking = Math.round(clampN(extra / em * 1000, 0, 800) / 10) * 10;
  }
  const lineHeight = gaps.length ? clampN(median(gaps) / em, 0.8, 2.4) : 1.15;
  const avgColor = L[0].textColor;
  return {
    id: 'b' + i, text, lines: L.map(s => ({ text: s.text, x0: s.inkX0, x1: s.inkX1, baseline: s.baseline, capH: s.capH, conf: s.conf })),
    box: [B.x0, top, B.x1 - B.x0 + 1, bottom - top + 1], capH, em, size: em, lineHeight: Math.round(lineHeight * 100) / 100, tracking, align, upper,
    italic: (widest.feat?.slant || 0) > 0.12 && !(F && CLASS_OF_CAT[F.cat] === 'script'),
    color: hexOf(avgColor), boxColor: hexOf(L[0].boxColor), role0: B.role0 || null, conf: Math.min(...L.map(s => s.conf)),
    font: best ? { family: best.family, weight, cat: best.cat, cls: CLASS_OF_CAT[best.cat] || 'sans' } : null,
    cands: cands.map(c => c.family), mini: miniMask(widest), miniText: widest.text,
  };
}
const TABLE_STR = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:-@%+/&!?₺()';
const TR_BASE = { 'Ç': 'C', 'Ğ': 'G', 'İ': 'I', 'Ö': 'O', 'Ş': 'S', 'Ü': 'U', 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u' };
function TABLE_IDX(ch) { const i = TABLE_STR.indexOf(TR_BASE[ch] || ch); return i < 0 ? 40 : i; }

// ——— Rolleri ata: biçimden bulunanlar önce, kalanlar boyuta göre ———
export function assignRoles(blocks, shapes, { W, H }) {
  const free = blocks.filter(B => !B.role0).sort((a, b) => b.capH - a.capH);
  const shapeOf = id => shapes.find(S => S.id === id);
  const top = free[0]?.capH || 0;
  free.forEach((B, k) => {
    const words = B.text.split(/\s+/).length;
    const host = shapeOf(B.host);
    const pill = host && host.kind === 'rect' && host.radius >= Math.min(host.box[2], host.box[3]) * 0.3;
    const buttony = host && host.box[3] < B.box[3] * (pill ? 4.6 : 3.2) && words <= 4;
    if (k === 0 && !(buttony && free.length > 1 && words <= 2)) B.role = 'baslik';
    else if (buttony && (pill || /ara|bilgi|tıkla|hemen|sipariş|başvur|incele|keşfet|randevu/i.test(B.text))) B.role = 'buton';
    else if (buttony && B.upper && words <= 2) B.role = 'etiket';
    else if (B.capH >= top * 0.55 && B.lines.length <= 2) B.role = 'altbaslik';
    else if (B.upper && words <= 2 && B.lines.length === 1) B.role = 'etiket';
    else B.role = 'metin';
  });
  for (const B of blocks) if (B.role0) B.role = B.role0;
  // köşedeki kısa marka adı (logo bulunamadıysa)
  for (const B of blocks) {
    if (B.role !== 'etiket' && B.role !== 'metin') continue;
    const cy = (B.box[1] + B.box[3] / 2) / H, cx = (B.box[0] + B.box[2] / 2) / W;
    if (cy < 0.12 && (cx < 0.3 || cx > 0.7) && B.text.split(/\s+/).length <= 3 && B.lines.length === 1) B.role = 'firma';
  }
  return blocks;
}

function buildPalette({ bg, shapes, blocks }) {
  const items = [{ c: bg, w: 1, kind: 'bg' }];
  for (const S of shapes) { items.push({ c: S.color, w: S.area * 3, kind: 'shape' }); if (S.grad) { items.push({ c: S.grad.c0, w: S.area, kind: 'shape' }, { c: S.grad.c1, w: S.area, kind: 'shape' }); } }
  for (const B of blocks) { const t = hexToRgb(B.color); items.push({ c: [t.r, t.g, t.b], w: 0.05 + B.capH / 1000, kind: 'text' }); }
  const out = [];
  for (const it of items) {
    const m = out.find(o => d2(o.c, it.c) < 28 * 28);
    if (m) m.w += it.w; else out.push({ c: [...it.c], w: it.w, kinds: new Set([it.kind]) });
    if (m) m.kinds.add(it.kind);
  }
  return out.sort((a, b) => b.w - a.w).slice(0, 8).map(o => ({ hex: hexOf(o.c), share: Math.round(o.w * 1000) / 1000, kinds: [...o.kinds] }));
}

// ——— Kaynak renklerinden marka rollerine eşleme ———
export function colorRoles(analysis) {
  const all = analysis.palette.map(p => ({ ...p, hsl: rgbToHsl(hexToRgb(p.hex)) }));
  const chroma = all.filter(p => p.hsl.s > 0.25 && p.hsl.l > 0.12 && p.hsl.l < 0.9);
  const map = new Map();
  if (chroma[0]) map.set(chroma[0].hex, 'primary');
  const hueD = (a, b) => Math.abs(((a - b) + 540) % 360 - 180);
  if (chroma[1]) map.set(chroma[1].hex, hueD(chroma[1].hsl.h, chroma[0].hsl.h) < 18 ? 'primary' : 'secondary');
  for (const p of chroma.slice(2)) map.set(p.hex, hueD(p.hsl.h, chroma[0].hsl.h) <= hueD(p.hsl.h, chroma[1]?.hsl.h ?? 999) ? 'primary' : 'secondary');
  return hex => {
    if (map.has(hex)) return map.get(hex);
    const c = rgbToHsl(hexToRgb(hex));
    if (c.s > 0.25 && c.l > 0.12 && c.l < 0.9) {
      let best = null, bd = 1e9;
      for (const [hx, role] of map) { const d = d2(Object.values(hexToRgb(hx)), Object.values(hexToRgb(hex))); if (d < bd) { bd = d; best = role; } }
      return best || 'primary';
    }
    if (c.l > 0.93) return 'light';
    if (c.l > 0.8) return 'paper';
    if (c.l < 0.3) return 'dark';
    return c.l < 0.55 ? 'dark@0.75' : 'dark@0.35';
  };
}

// ——— Şablon katmanlarını kur ———
// opts: { preset:{id,w,h}, keepText, colorMode:'source'|'brand', fontMode:'match'|'brand', roles:{blokId:rol} }
export function buildImported(an, { preset, keepText = false, colorMode = 'source', fontMode = 'match', roles = {}, fonts = {} } = {}) {
  const W = preset.w, H = preset.h, sx = W / an.w, sy = H / an.h, su = Math.sqrt(sx * sy), u = W / 1080;
  const role = colorMode === 'brand' ? colorRoles(an) : null;
  const tok = hex => (role ? role(hex) : hex);
  const kit = makeKit({ W, H, u, colors: { ...DEFAULT_COLORS }, fonts: { heading: 'Montserrat', headingW: 800, body: 'Inter', bodyW: 500, script: 'Great Vibes' } });
  const B = b => [b[0] * sx, b[1] * sy, b[2] * sx, b[3] * sy];
  const items = [];
  // zemin geçişi tam boy dikdörtgen olur
  if (an.bg.grad) items.push({ area: 2, L: kit.rect([0, 0, W, H], { fill: tok(an.bg.grad.c0), fill2: tok(an.bg.grad.c1), angle: an.bg.grad.angle, name: 'Geçişli zemin' }) });
  an.photos.forEach((P, i) => {
    const L = kit.photo('foto' + (i + 1), B(P.box), { mask: P.mask || null, name: `${i + 1}. fotoğraf alanı` });
    items.push({ area: (P.box[2] * P.box[3]) / (an.w * an.h), L });
  });
  const hugOf = new Map();
  const blocks = an.blocks.map(b => ({ ...b, role: roles[b.id] || b.role }));
  for (const b of blocks) {
    const S = b.host && an.shapes.find(x => x.id === b.host);
    if (!S || b.role === 'yok' || !['buton', 'etiket', 'fiyat', 'indirim'].includes(b.role) || blocks.filter(o => o.host === b.host && o.role !== 'yok').length !== 1) continue;
    // yalnız yazıyı saran küçük kutular (düğme, rozet) yazıyla birlikte uzar/kısalır; tam boy bant olduğu gibi kalır
    if (S.box[2] < an.w * 0.85 && S.box[2] <= b.box[2] * 2.2 + b.capH * 4 && S.box[3] <= b.box[3] * 3.4) hugOf.set(b.host, b);
  }
  for (const S of an.shapes) {
    const b = B(S.box), name = { rect: S.radius ? 'Yuvarlak köşeli kutu' : 'Kutu', ellipse: 'Daire', line: 'Çizgi', outline: 'Çerçeve', poly: 'Şekil' }[S.kind];
    let L;
    const fill = tok(S.grad ? S.grad.c0 : S.color), fill2 = S.grad ? tok(S.grad.c1) : null;
    if (S.kind === 'line') {
      if (!S.vertical) L = kit.line(b[0], b[1] + b[3] / 2, b[2], { width: Math.max(2, S.width * sy), color: tok(S.color), name });
      else L = kit.rect(b, { fill: tok(S.color), name });
    } else if (S.kind === 'outline') L = kit.rect(b, { stroke: tok(S.color), sw: Math.max(2, S.width * su), name });
    else if (S.kind === 'ellipse') L = kit.ellipse(b, { fill, fill2, angle: S.grad?.angle, name });
    else if (S.kind === 'poly') L = kit.poly(S.pts, b, { fill, fill2, angle: S.grad?.angle, name });
    else {
      const hb = hugOf.get(S.id);
      L = kit.rect(b, { fill, fill2, angle: S.grad?.angle, radius: S.radius * su, name: hb ? 'Düğme zemini' : name });
      if (hb) { const tb = B(hb.box); L.hug = { tk: 'imp_' + hb.id, px: Math.max(4, tb[0] - b[0]), py: Math.max(2, (b[3] - tb[3]) / 2), minW: b[2] * 0.6 }; }
    }
    items.push({ area: S.area, L });
  }
  items.sort((a, b) => b.area - a.area);
  const layers = items.map(it => it.L);
  // yazılar
  const fields = {}, defs = [], used = {};
  const container = b => {
    const S = b.host ? an.shapes.find(s => s.id === b.host) : null;
    if (S) return [S.box[0] * sx, (S.box[0] + S.box[2]) * sx];
    const m = W * 0.06; return [Math.min(m, b.box[0] * sx), Math.max(W - m, (b.box[0] + b.box[2]) * sx)];
  };
  for (const b of blocks) {
    if (b.role === 'yok') continue;
    const R = roleById(b.role);
    used[R.id] = (used[R.id] || 0) + 1;
    // müşteri kartına bağlı görevlerde alan adı kart bilgisinden ayrı olmalı (yoksa kart boşken yedek yazı ezilir)
    const key = (R.bind ? 'yedek_' : '') + (used[R.id] > 1 ? `${R.id}${used[R.id]}` : R.id);
    const size = b.em * su, n = b.lines.length, lh = b.lineHeight || 1.15;
    const ink = B(b.box);
    const [cl, cr] = container(b);
    let left, boxW;
    if (b.align === 'center') { const cx = ink[0] + ink[2] / 2; const half = Math.max(ink[2] / 2 * 1.04, Math.min(cx - cl, cr - cx) * 0.96); left = cx - half; boxW = half * 2; }
    else if (b.align === 'right') { const r = ink[0] + ink[2] + size * 0.04; left = Math.min(r - ink[2] * 1.04, cl + (cr - r)); boxW = r - left; }
    else { left = ink[0] - size * 0.04; boxW = Math.max(ink[2] * 1.04, cr - (left - cl) - left); }
    const base0 = b.lines[0].baseline * sy;
    const cy = base0 + n * lh * size / 2 - lh * size / 2 - 0.3 * size;
    const boxH = n * lh * size * 1.08;
    const text = keepText ? b.text : placeholderFor(R, b.text);
    fields[key] = R.id === 'fiyat' && !keepText ? '4.250.000' : text;
    const src = b.font || { family: 'Inter', weight: 600, cls: 'sans' };
    const chosen = fonts[b.id] || src;
    const fRole = b.role === 'baslik' || b.role === 'altbaslik' || b.role === 'etiket' || b.role === 'fiyat' || b.role === 'indirim' || b.role === 'buton' ? 'heading' : 'body';
    const font = fontMode === 'brand' ? (chosen.cls === 'script' ? 'script' : fRole) : chosen.family;
    const bind = R.bind ? `{${R.bind}|${key}}` : `{${key}}`;
    const priceSuffix = /\bTL\b/i.test(b.text) ? ' TL' : /₺/.test(b.text) ? ' ₺' : /\$/.test(b.text) ? ' $' : /€/.test(b.text) ? ' €' : ' ₺';
    const L = kit.text(bind, [left, cy - boxH / 2, boxW, boxH], {
      font, w: fontMode === 'brand' ? undefined : chosen.weight, size: size / u, lh, tr: b.tracking || 0, align: b.align, upper: !!b.upper,
      italic: !!b.italic && fontMode !== 'brand', color: tok(b.color), key: 'imp_' + b.id, maxLines: Math.max(n, R.id === 'metin' ? n + 1 : n), anchor: 'c', name: R.label + (used[R.id] > 1 ? ' ' + used[R.id] : ''),
    });
    L.impRole = R.id;
    if (b.onPhoto && !b.host) L.shadow = { on: true, color: '#000000', blur: 14 * u, dx: 0, dy: 2 * u, opacity: 0.35 };
    layers.push(L);
    defs.push({ key, label: R.bind ? `${R.label} (müşteri kartı boşsa)` : R.label, type: R.id === 'fiyat' ? 'price' : n > 1 || R.id === 'metin' ? 'area' : 'text', ...(R.id === 'fiyat' ? { suffix: priceSuffix } : {}), def: fields[key] });
  }
  if (an.logo) {
    const bgT = an.bg.photo || an.photos.some(P => { const [x, y, w, h] = P.box, [lx, ly, lw, lh2] = an.logo.box; return lx >= x && ly >= y && lx + lw <= x + w && ly + lh2 <= y + h; }) ? 'photo' : tok(logoBg(an));
    layers.push(kit.logo(B(an.logo.box), bgT, { align: an.logo.align }));
  }
  return { w: W, h: H, preset: preset.id, layers, fields, defs, bg: { color: an.bg.color, transparent: false }, bgRole: tok(an.bg.color) };
}

function logoBg(an) {
  const [lx, ly, lw, lh] = an.logo.box, cx = lx + lw / 2, cy = ly + lh / 2;
  let best = null;
  for (const S of an.shapes) { const [x, y, w, h] = S.box; if (S.kind !== 'line' && S.kind !== 'outline' && cx > x && cx < x + w && cy > y && cy < y + h && (!best || w * h < best.box[2] * best.box[3])) best = S; }
  return best ? best.color : an.bg.color;
}

// Aynı rolde, kaynağa en yakın uzunlukta yer tutucu (düzen bozulmasın)
export function placeholderFor(R, src) {
  const n = [...String(src || '')].length, lines = String(src || '').split('\n').length;
  const ph = R.ph.reduce((a, p) => Math.abs([...p].length - n) < Math.abs([...a].length - n) ? p : a, R.ph[0]);
  if (lines > 1 && R.id === 'metin') return R.ph[R.ph.length - 1];
  return ph;
}

// Önizlemede seçilebilsin diye: her yazı alanının kaynaktaki kutusu (0..1 oranında)
export function blockRects(an) { return an.blocks.map(b => ({ id: b.id, role: b.role, x: b.box[0] / an.w, y: b.box[1] / an.h, w: b.box[2] / an.w, h: b.box[3] / an.h })); }

// Kaynağın en-boy oranına en yakın boyut
export function nearestPreset(w, h, presets) {
  const r = h / w;
  return presets.reduce((a, p) => Math.abs(Math.log((p.h / p.w) / r)) < Math.abs(Math.log((a.h / a.w) / r)) ? p : a, presets[0]);
}
export { contrast as _contrast, pct as _pct, shapeModel as _shapeModel, enclosures as _enclosures };
