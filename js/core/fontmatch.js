// Fotoğraftan şablon: yazının biçimini ölçme ve uygulamadaki 151 fonttan en yakınını bulma.
// Aynı ölçüm fonksiyonu (maskFeatures) hem font tablosunu üretirken hem de kaynak görseldeki
// yazıya uygulanır; böylece karşılaştırma aynı terazide yapılır. DOM gerektirmez.

// ——— Bağlantılı parçalar (8 komşu) ———
export function components(mask) {
  const { w, h, data } = mask, lab = new Int32Array(w * h), comps = [];
  const stack = new Int32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!data[i] || lab[i]) continue;
    const id = comps.length + 1;
    let sp = 0; stack[sp++] = i; lab[i] = id;
    let x0 = w, y0 = h, x1 = -1, y1 = -1, n = 0;
    while (sp) {
      const p = stack[--sp], x = p % w, y = (p - x) / w;
      n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy; if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx; if (xx < 0 || xx >= w) continue;
          const q = yy * w + xx;
          if (data[q] && !lab[q]) { lab[q] = id; stack[sp++] = q; }
        }
      }
    }
    comps.push({ id, x0, y0, x1, y1, n, w: x1 - x0 + 1, h: y1 - y0 + 1 });
  }
  return { lab, comps };
}

const median = a => { if (!a.length) return 0; const s = [...a].sort((p, q) => p - q), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const pct = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.round((s.length - 1) * p)))]; };
export { median, pct };

// Yazı maskesinin biçim özellikleri. mask: { w, h, data (0/1) }.
// capH: büyük harf (ya da çıkıntılı harf) yüksekliği, xH: küçük harf yüksekliği (yoksa 0), stem: dikey çizgi kalınlığı,
// contrast: dikey/yatay çizgi oranı, slant: eğiklik (italik), serif: ayak kalınlığı / gövde, density: mürekkep oranı.
export function maskFeatures(mask) {
  const { w, h, data } = mask;
  const { lab, comps } = components(mask);
  if (!comps.length) return null;
  const maxH = Math.max(...comps.map(c => c.h)), maxN = Math.max(...comps.map(c => c.n));
  const main = comps.filter(c => c.h >= maxH * 0.3 && c.n >= maxN * 0.04);
  if (!main.length) return null;
  const mainIds = new Set(main.map(c => c.id));
  // taban çizgisi: harflerin çoğunun alt kenarı (kuyruklu harfler azınlıkta)
  const bottoms = main.map(c => c.y1);
  const baseline = pct(bottoms, 0.6);
  const onBase = main.filter(c => c.y1 >= baseline - Math.max(1, maxH * 0.08));
  // büyük harf tepesi: çoğunluğun tepesi; küçük harfli yazıda büyük harf / çıkıntılı harf (b, d, l…) azınlıkta
  // kalır, o zaman belirgin biçimde yüksekte duran tepeler alınır (yanlışlıkla değen küçük parçalar sayılmaz)
  const tops = onBase.map(c => c.y0);
  const q = pct(tops, 0.15), hi = tops.filter(t => t < q - 0.25 * (baseline - q));
  const capTop = hi.length ? median(hi) : q;
  const capH = Math.max(1, baseline - capTop + 1);
  const lowTops = onBase.filter(c => c.y0 > capTop + capH * 0.2).map(c => c.y0);
  const xH = lowTops.length >= 2 ? baseline - median(lowTops) + 1 : 0;
  const ref = xH && lowTops.length >= onBase.length * 0.4 ? xH : capH;
  const inMain = i => data[i] && mainIds.has(lab[i]);
  // gövde kalınlığı: orta banttaki yatay koşular
  const runsH = [], y0 = Math.round(baseline - ref * 0.72), y1 = Math.round(baseline - ref * 0.3);
  for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) {
    let run = 0;
    for (let x = 0; x <= w; x++) {
      const on = x < w && inMain(y * w + x);
      if (on) run++; else if (run) { if (run <= capH * 0.6) runsH.push(run); run = 0; }
    }
  }
  const runsV = [];
  for (const c of main) {
    for (let x = c.x0; x <= c.x1; x++) {
      let run = 0;
      for (let y = c.y0; y <= c.y1 + 1; y++) {
        const on = y <= c.y1 && lab[y * w + x] === c.id;
        if (on) run++; else if (run) { if (run <= capH * 0.4) runsV.push(run); run = 0; }
      }
    }
  }
  const stem = Math.max(1, median(runsH));
  const hstem = Math.max(1, median(runsV));
  // ayak (serif): taban çizgisinin hemen üstündeki koşular gövdeden ne kadar geniş
  const foot = [];
  for (let y = Math.round(baseline - capH * 0.09); y <= Math.round(baseline - capH * 0.02); y++) {
    if (y < 0 || y >= h) continue;
    let run = 0;
    for (let x = 0; x <= w; x++) {
      const on = x < w && inMain(y * w + x);
      if (on) run++; else if (run) { foot.push(run); run = 0; }
    }
  }
  const serif = foot.length ? median(foot) / stem : 1;
  // eğiklik: sütun izdüşümünü en keskin yapan kaydırma
  const pts = [];
  const stepP = Math.max(1, Math.floor((w * h) / 60000));
  for (let i = 0, k = 0; i < w * h; i++) if (inMain(i) && (k++ % stepP === 0)) pts.push(i);
  let best = 0, bestS = -Infinity;
  for (let s = -0.3; s <= 0.45001; s += 0.03) {
    const hist = new Float32Array(w + Math.ceil(h * 0.5) + 4);
    const off = Math.ceil(h * 0.35) + 1;
    for (const i of pts) { const x = i % w, y = (i - x) / w; const xx = Math.round(x - s * (baseline - y)) + off; if (xx >= 0 && xx < hist.length) hist[xx]++; }
    let sh = 0; for (const v of hist) sh += v * v;
    if (sh > bestS * 1.0005) { bestS = sh; best = s; }
  }
  let ink = 0, x0 = w, x1 = 0;
  for (const c of main) { ink += c.n; x0 = Math.min(x0, c.x0); x1 = Math.max(x1, c.x1); }
  const width = Math.max(1, x1 - x0 + 1);
  return {
    capH, xH, baseline, width, x0, x1,
    stemR: stem / capH, hstemR: hstem / capH, contrast: stem / hstem, serif, slant: Math.round(best * 100) / 100,
    xR: xH ? xH / capH : 0, density: ink / (width * capH), n: main.length,
  };
}

// ——— Font sınıfı ———
export const CLASS_OF_CAT = { tirnakli: 'serif', el: 'script', dar: 'condensed', sade: 'sans', yuvarlak: 'sans', kalin: 'sans', teknik: 'sans', gosterisli: 'display' };
export const CLASS_LABEL = { serif: 'Tırnaklı', script: 'El yazısı', condensed: 'Dar', sans: 'Sade', display: 'Gösterişli' };

// Türkçe harfleri tablo karakterine indir
const BASE_CH = { 'Ç': 'C', 'Ğ': 'G', 'İ': 'I', 'Ö': 'O', 'Ş': 'S', 'Ü': 'U', 'Â': 'A', 'Î': 'I', 'Û': 'U', 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };
export const TABLE_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,:-@%+/&!?₺()';
// adv: TABLE_CHARS sırasıyla binde em cinsinden genişlikler
export function predictWidth(adv, text) {
  let s = 0;
  for (const ch0 of String(text)) {
    const ch = BASE_CH[ch0] || ch0;
    const i = TABLE_CHARS.indexOf(ch);
    s += i >= 0 ? adv[i] : adv[TABLE_CHARS.indexOf('o')] || 500;
  }
  return s / 1000;
}

// Ölçülen yazı + tablo → sıralı aday listesi.
// m: { capH (px), width (px, yazının mürekkep genişliği), text, upper, feat (maskFeatures) }
// table: [{ f: family, cat, capH, xH, w: { '400': { adv, up, mix }, '700': {...} } }]
export function rankFonts(m, table, { limit = 8 } = {}) {
  const out = [];
  const feat = m.feat || {};
  const hasLower = /[a-zçğıöşü]/.test(m.text || '') && !m.upper;
  for (const F of table) {
    let best = null;
    for (const wk of Object.keys(F.w)) {
      const W = F.w[wk], ref = hasLower ? W.mix : W.up;
      if (!ref) continue;
      let s = 0;
      // genişlik: aynı büyük harf yüksekliğinde yazının boyu (dar / geniş fontu ayırır)
      if (m.text && m.width && m.capH) {
        // küçük harfli yazıda boy x yüksekliğinden daha sağlam ölçülür (çıkıntılar büyük harften uzun olabilir)
        const em = hasLower && feat.xH && F.xH ? feat.xH / F.xH : m.capH / F.capH;
        const pred = predictWidth(W.adv, m.text) * em;
        const r = Math.log(m.width / Math.max(1, pred));
        const n = [...m.text].length;
        // yazı fonttan genişse harf aralığı açılmış olabilir (büyük harfte sık görülür): daha hafif ceza
        const k = r > 0 && !hasLower ? (n > 3 ? 1.4 : 3) : 5;
        s += k * r * r * 10;
      }
      if (feat.stemR) s += 6 * (Math.log(feat.stemR / ref.stemR)) ** 2;
      if (feat.contrast) s += 0.8 * (Math.log(feat.contrast / ref.contrast)) ** 2;
      if (feat.serif) s += 0.9 * (Math.log(feat.serif / ref.serif)) ** 2;
      if (feat.slant != null) s += 18 * (feat.slant - ref.slant) ** 2;
      if (hasLower && feat.xR && ref.xR) s += 14 * (feat.xR - ref.xR) ** 2;
      if (feat.density && ref.density) s += 1.2 * (Math.log(feat.density / ref.density)) ** 2;
      // bitişik yazı: harf başına parça sayısı (el yazısında harfler birbirine bağlanır)
      const nL = (m.text || '').replace(/[^\p{L}]/gu, '').length;
      if (nL >= 4 && feat.n && ref.conn) s += 5 * (Math.min(1.2, feat.n / nL) - ref.conn) ** 2;
      if (!best || s < best.score) best = { family: F.f, cat: F.cat, weight: Number(wk), score: s };
    }
    if (best) out.push(best);
  }
  out.sort((a, b) => a.score - b.score);
  return out.slice(0, limit);
}

// Ölçülen gövde kalınlığına göre kalınlık (100-900)
export function estimateWeight(F, feat, hasLower) {
  const ks = Object.keys(F.w).map(Number).sort((p, q) => p - q), wa = ks[0], wb = ks[ks.length - 1];
  const a = F.w[wa], b = F.w[wb];
  const ra = (hasLower ? a.mix : a.up)?.stemR, rb = (hasLower ? b.mix : b.up)?.stemR;
  if (!feat?.stemR || !ra || !rb || wa === wb || Math.abs(rb - ra) < 1e-4) return feat?.stemR && ra && feat.stemR > ra * 1.3 ? Math.max(wa, 700) : wa;
  const w = wa + (wb - wa) * (feat.stemR - ra) / (rb - ra);
  return Math.max(100, Math.min(900, Math.round(w / 100) * 100));
}

// İnce ayar: adayın aynı yazıyla çizilmiş maskesi kaynak maskeyle karşılaştırılır (tarayıcıda çizilir).
// İki maske de büyük harf yüksekliği aynı olacak şekilde ölçeklenmiş kabul edilir.
export function compareMasks(src, cand) {
  const a = src.feat || maskFeatures(src), b = cand.feat || maskFeatures(cand);
  if (!a || !b) return Infinity;
  let s = 0;
  s += 8 * (Math.log((a.width / a.capH) / (b.width / b.capH))) ** 2 * 10;
  s += 6 * (Math.log(a.stemR / b.stemR)) ** 2;
  s += 0.8 * (Math.log(a.contrast / b.contrast)) ** 2;
  s += 0.9 * (Math.log(a.serif / b.serif)) ** 2;
  s += 18 * (a.slant - b.slant) ** 2;
  if (a.xR && b.xR) s += 14 * (a.xR - b.xR) ** 2;
  s += 1.2 * (Math.log(a.density / b.density)) ** 2;
  if (a.n && b.n) s += 2 * (Math.log(a.n / b.n)) ** 2;
  // sütun izdüşümü benzerliği (harf şekilleri)
  s += 3 * (1 - profileCorr(src, a, cand, b));
  return s;
}
function profile(m, f, n = 96) {
  const out = new Float32Array(n), span = Math.max(1, f.x1 - f.x0 + 1);
  for (let y = 0; y < m.h; y++) for (let x = f.x0; x <= f.x1; x++) if (m.data[y * m.w + x]) out[Math.min(n - 1, Math.floor((x - f.x0) / span * n))]++;
  return out;
}
function profileCorr(ma, fa, mb, fb) {
  const p = profile(ma, fa), q = profile(mb, fb);
  let mp = 0, mq = 0; for (let i = 0; i < p.length; i++) { mp += p[i]; mq += q[i]; } mp /= p.length; mq /= q.length;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < p.length; i++) { const a = p[i] - mp, b = q[i] - mq; sxy += a * b; sxx += a * a; syy += b * b; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0;
}
