// Otomatik eleme: bulanık, çok karanlık / çok parlak, göz kırpma yerine pratik ölçüler ve benzer kareler.
// Hepsi küçük bir önizleme üzerinde (ör. 320 px) çalışır; hızlıdır, internet ve yapay zeka gerektirmez.

export function lumaOf(img) {
  const { width: w, height: h, data } = img, Y = new Float32Array(w * h);
  for (let i = 0, p = 0; i < Y.length; i++, p += 4) Y[i] = (0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2]) / 255;
  return Y;
}

// Netlik: Laplace varyansı, en net %20'lik bölgeye bakarak (arka planı bulanık portreler cezalanmasın)
export function sharpness(img) {
  const { width: w, height: h } = img, Y = lumaOf(img);
  const bs = Math.max(8, Math.round(Math.min(w, h) / 6)), blocks = [];
  for (let by = 1; by + bs < h - 1; by += bs) for (let bx = 1; bx + bs < w - 1; bx += bs) {
    let s = 0, s2 = 0, n = 0;
    for (let y = by; y < by + bs; y++) for (let x = bx; x < bx + bs; x++) {
      const i = y * w + x, l = 4 * Y[i] - Y[i - 1] - Y[i + 1] - Y[i - w] - Y[i + w];
      s += l; s2 += l * l; n++;
    }
    blocks.push(s2 / n - (s / n) ** 2);
  }
  if (!blocks.length) return 0;
  blocks.sort((a, b) => b - a);
  const top = blocks.slice(0, Math.max(1, Math.ceil(blocks.length * 0.2)));
  return (top.reduce((a, b) => a + b, 0) / top.length) * 1000;
}

export function exposureStats(img) {
  const Y = lumaOf(img); let s = 0, lo = 0, hi = 0;
  for (const v of Y) { s += v; if (v < 0.03) lo++; if (v > 0.98) hi++; }
  return { mean: s / Y.length, dark: lo / Y.length, clip: hi / Y.length };
}

// Fark karması (dHash): 9×8 gri küçültme, yan yana pikselleri karşılaştır → 64 bit
export function dhash(img) {
  const { width: w, height: h } = img, Y = lumaOf(img), bits = [];
  const at = (x, y) => { // kutu ortalaması
    const x0 = Math.floor(x * w / 9), x1 = Math.max(x0 + 1, Math.floor((x + 1) * w / 9)), y0 = Math.floor(y * h / 8), y1 = Math.max(y0 + 1, Math.floor((y + 1) * h / 8));
    let s = 0, n = 0; for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { s += Y[yy * w + xx]; n++; } return s / n;
  };
  for (let y = 0; y < 8; y++) { const row = []; for (let x = 0; x < 9; x++) row.push(at(x, y)); for (let x = 0; x < 8; x++) bits.push(row[x] > row[x + 1] ? 1 : 0); }
  return bits;
}
export const hamming = (a, b) => { let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++; return d; };

// Bütün seti değerlendir: her fotoğraf için { flags:[], keep:boolean, group }
export function cullSet(items, { blurRel = 0.35, simDist = 7 } = {}) {
  // items: [{ id, sharp, exp:{mean,dark,clip}, hash, date }]
  const sh = items.map(i => i.sharp).filter(v => v > 0).sort((a, b) => a - b);
  const med = sh.length ? sh[Math.floor(sh.length / 2)] : 0;
  const out = items.map(i => ({ id: i.id, flags: [], keep: true, group: null }));
  items.forEach((it, k) => {
    const o = out[k];
    if (med && it.sharp < med * blurRel) o.flags.push('bulanık');
    if (it.exp.mean < 0.12 || it.exp.dark > 0.5) o.flags.push('çok karanlık');
    if (it.exp.clip > 0.25 || it.exp.mean > 0.9) o.flags.push('çok parlak');
  });
  // benzer kareler: birbirine benzeyenleri grupla, grubun en netini tut
  let g = 0;
  for (let i = 0; i < items.length; i++) {
    if (out[i].group !== null) continue;
    const members = [i];
    for (let j = i + 1; j < items.length; j++) {
      if (out[j].group !== null) continue;
      const near = items[i].date && items[j].date ? Math.abs(items[i].date - items[j].date) < 120000 : true;
      if (near && hamming(items[i].hash, items[j].hash) <= simDist) members.push(j);
    }
    if (members.length > 1) {
      g++; let best = members[0];
      for (const m of members) { out[m].group = g; if (items[m].sharp > items[best].sharp) best = m; }
      for (const m of members) if (m !== best) out[m].flags.push('benzer kare');
    }
  }
  for (const o of out) o.keep = o.flags.length === 0;
  return out;
}

// Çekim tarihine göre gün gruplaması (ör. "12 Aralık" çekimi)
export function groupByDay(items) {
  const map = new Map();
  for (const it of items) {
    const d = it.date ? new Date(it.date) : null;
    const key = d ? `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}` : 'tarihsiz';
    if (!map.has(key)) map.set(key, { key, date: d, items: [] });
    map.get(key).items.push(it);
  }
  return [...map.values()].sort((a, b) => (b.date || 0) - (a.date || 0));
}

// Kapak puanı: net, dengeli pozlanmış, renkli ve kontrastlı kare öne çıkar (0-100).
export function coverScore(img) {
  const { data } = img, Y = lumaOf(img);
  const sh = sharpness(img), ex = exposureStats(img);
  let cs = 0, n = 0, m = 0, m2 = 0;
  for (let p = 0, i = 0; p < data.length; p += 16, i += 4) { // her 4 pikselden biri yeter
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const rg = r - g, yb = 0.5 * (r + g) - b; cs += Math.sqrt(rg * rg + yb * yb); n++;
    const v = Y[i]; m += v; m2 += v * v;
  }
  const colorful = Math.min(1, cs / n / 60);
  const mean = m / n, contrast = Math.min(1, Math.sqrt(Math.max(0, m2 / n - mean * mean)) / 0.25);
  const sharp = Math.min(1, Math.log10(1 + sh) / 2.2);
  const expo = Math.max(0, 1 - Math.abs(ex.mean - 0.48) / 0.35) * (1 - Math.min(1, ex.clip * 6)) * (1 - Math.min(1, ex.dark * 4));
  return Math.round(100 * (0.35 * sharp + 0.3 * expo + 0.2 * colorful + 0.15 * contrast));
}

// Logo için en sakin köşe: dört köşedeki kutuların parlaklık varyansı en düşük olan.
// Dönen: { corner: 'tl'|'tr'|'bl'|'br', bright: 0-1 } (açık zeminde koyu logo seçmek için)
export function quietCorner(img, frac = 0.22) {
  const { width: w, height: h } = img, Y = lumaOf(img);
  const bw = Math.max(2, Math.round(w * frac)), bh = Math.max(2, Math.round(h * frac * (w / h > 1 ? 1.3 : 0.8)));
  const boxes = { tl: [0, 0], tr: [w - bw, 0], bl: [0, h - bh], br: [w - bw, h - bh] };
  let best = null;
  for (const [k, [x0, y0]] of Object.entries(boxes)) {
    let s = 0, s2 = 0, n = 0;
    for (let y = y0; y < y0 + bh; y++) for (let x = x0; x < x0 + bw; x++) { const v = Y[y * w + x]; s += v; s2 += v * v; n++; }
    const mean = s / n, vari = s2 / n - mean * mean;
    const score = vari + (k[0] === 't' ? 0.002 : 0); // eşitlikte alt köşeler (ölü alanlara daha az girer)
    if (!best || score < best.score) best = { corner: k, bright: mean, score };
  }
  return { corner: best.corner, bright: best.bright };
}

// ——— Elle eleme: yıldız (0–5), renk etiketi, seçildi / reddedildi bayrağı, ada göre arama ———
export const LABEL_COLORS = [
  { id: 'red', label: 'Kırmızı', hex: '#ff5a4f' }, { id: 'yellow', label: 'Sarı', hex: '#ffd23f' }, { id: 'green', label: 'Yeşil', hex: '#2bd96b' },
  { id: 'blue', label: 'Mavi', hex: '#3fa9ff' }, { id: 'purple', label: 'Mor', hex: '#b37bff' },
];
export const nextColor = c => { const i = LABEL_COLORS.findIndex(x => x.id === c); return i === LABEL_COLORS.length - 1 ? '' : LABEL_COLORS[i + 1].id; };
// Aynı yıldıza tekrar dokununca sıfırlanır
export const setStars = (cur, n) => (cur === n ? 0 : Math.max(0, Math.min(5, n)));
const fold = s => String(s || '').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i');
// f: { flag: 'all'|'pick'|'reject'|'none', minStars, color, q } → eşleşen öğelerin sırası (asıl dizideki yerleri)
export function filterItems(items, f = {}) {
  const q = fold(f.q).trim();
  const out = [];
  items.forEach((it, i) => {
    const flag = it.flag || '';
    if (f.flag === 'pick' && flag !== 'pick') return;
    if (f.flag === 'reject' && flag !== 'reject') return;
    if (f.flag === 'none' && flag) return;
    if (f.minStars && (it.stars || 0) < f.minStars) return;
    if (f.color && it.color !== f.color) return;
    if (q && !fold(it.name).includes(q)) return;
    out.push(i);
  });
  return out;
}
export function cullCounts(items) {
  const c = { all: items.length, pick: 0, reject: 0, none: 0, stars: [0, 0, 0, 0, 0, 0], colors: {} };
  for (const it of items) { c[it.flag || 'none']++; c.stars[it.stars || 0]++; if (it.color) c.colors[it.color] = (c.colors[it.color] || 0) + 1; }
  return c;
}
// Bayrak dizideki yeri de belirler: reddedilen dışarıda kalır, seçilen geri alınır
export function applyFlag(it, flag) {
  const nf = it.flag === flag ? '' : flag;
  it.flag = nf;
  if (nf === 'reject') it.skip = true; else if (nf === 'pick') it.skip = false;
  return it;
}
