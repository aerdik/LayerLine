// Logo arka planı kaldırma (düz ya da hafif gürültülü zemin). Tarayıcısız çalışır, test edilir.
// Eski yöntemden farkları:
//  - Zemin rengi ve gürültüsü kenarlardan ölçülür; JPEG/WhatsApp gürültüsünde tolerans kendini ayarlar.
//  - Harflerin içindeki zemin (O, A, e, R, B gibi delikler) de silinir; ama rozet/kutu içindeki beyaz yazı ve
//    şekiller korunur: delik, çizgi gibi ince bir mürekkebin içindeyse silinir, dolu bir şeklin içindeyse kalır.
//  - Kenar yumuşaklığı alt piksel doğrulukta: yarı saydam kenarın rengi zeminden arındırılır (beyaz hâle kalmaz).
//  - Zeminde kalan tek tük gürültü noktaları temizlenir.
// Giriş: { width, height, data: RGBA } (yerinde değiştirilir). Dönüş: { ok, bg, removed, holes, kept, reason }

const sq = v => v * v;

export function estimateBackground(img) {
  const { width: w, height: h, data } = img;
  const edge = [];
  const bw = Math.max(1, Math.round(Math.min(w, h) * 0.01)); // kenardan 1% şerit
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < bw || y < bw || x >= w - bw || y >= h - bw) edge.push(y * w + x);
  const bins = new Map();
  let opaque = 0;
  for (const i of edge) { const o = i * 4; if (data[o + 3] < 200) continue; opaque++; const k = (data[o] >> 4) << 8 | (data[o + 1] >> 4) << 4 | (data[o + 2] >> 4); bins.set(k, (bins.get(k) || 0) + 1); }
  if (opaque < edge.length * 0.5) return { ok: false, reason: 'transparent' };
  // komşu kutularla birlikte en kalabalık renk
  let best = null, bestN = 0;
  for (const k of bins.keys()) {
    const r = k >> 8, g = (k >> 4) & 15, b = k & 15; let n = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dg = -1; dg <= 1; dg++) for (let db = -1; db <= 1; db++) n += bins.get(((r + dr) << 8) | ((g + dg) << 4) | (b + db)) || 0;
    if (n > bestN) { bestN = n; best = k; }
  }
  const share = bestN / opaque;
  if (share < 0.55) return { ok: false, reason: 'busy', share };
  const r0 = (best >> 8) * 16 + 8, g0 = ((best >> 4) & 15) * 16 + 8, b0 = (best & 15) * 16 + 8;
  let sr = 0, sg = 0, sb = 0, n = 0;
  const near = [];
  for (const i of edge) { const o = i * 4; if (data[o + 3] < 200) continue; if (Math.abs(data[o] - r0) <= 24 && Math.abs(data[o + 1] - g0) <= 24 && Math.abs(data[o + 2] - b0) <= 24) { sr += data[o]; sg += data[o + 1]; sb += data[o + 2]; n++; near.push(o); } }
  const bg = { r: sr / n, g: sg / n, b: sb / n };
  let v = 0; for (const o of near) v += sq(data[o] - bg.r) + sq(data[o + 1] - bg.g) + sq(data[o + 2] - bg.b);
  const noise = Math.sqrt(v / Math.max(1, near.length) / 3);
  return { ok: true, bg, noise, share };
}

// Algısal ağırlıklı renk uzaklığı (0..~255)
function distFn(data, bg) {
  return o => { const dr = data[o] - bg.r, dg = data[o + 1] - bg.g, db = data[o + 2] - bg.b; const rm = (data[o] + bg.r) / 2; return Math.sqrt(((512 + rm) * dr * dr / 256 + 4 * dg * dg + (767 - rm) * db * db / 256) / 9); };
}

export function removeLogoBackground(img, { strength = 0.5, holes = 'auto', debug = false } = {}) {
  const { width: w, height: h, data } = img, n = w * h;
  const est = estimateBackground(img);
  if (!est.ok) return { ok: false, removed: 0, reason: est.reason };
  const { bg } = est;
  const D = distFn(data, bg);
  const raw = new Float32Array(n); for (let i = 0; i < n; i++) raw[i] = D(i * 4);
  // bölge kararları için 3x3 ortalama: JPEG gürültüsü ve kenar dalgalanması (ringing) delikleri bölmez, nokta bırakmaz
  const dist = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, c = 0; for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue; for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; s += raw[yy * w + xx]; c++; } }
    const m = s / c, r0 = raw[y * w + x]; dist[y * w + x] = Math.min(r0, m * 1.15 + 1); // ince çizgiyi silmesin: ham değerden büyük olmaz
  }
  // tolerans: gürültüye göre (JPEG zeminde 6-10 civarı), güç kaydırıcısıyla
  const lo = Math.max(10, Math.min(46, est.noise * 3.2 + 8 + strength * 16)); // bunun altı kesin zemin
  const hi = lo + 22 + strength * 10;                                         // bunun üstü kesin logo
  // 1) dış zemin: kenarlardan yayılım (yumuşak kenarı da içine alır ama ötesine geçmez)
  const lab = new Int32Array(n).fill(-1); // -1: işlenmedi; 0: dış zemin; >0 iç zemin bileşeni
  const stack = new Int32Array(n); let sp = 0;
  const push = i => { lab[i] = 0; stack[sp++] = i; };
  for (let x = 0; x < w; x++) { if (dist[x] < hi && lab[x] < 0) push(x); const j = (h - 1) * w + x; if (dist[j] < hi && lab[j] < 0) push(j); }
  for (let y = 0; y < h; y++) { const a = y * w, b = a + w - 1; if (dist[a] < hi && lab[a] < 0) push(a); if (dist[b] < hi && lab[b] < 0) push(b); }
  while (sp) {
    const i = stack[--sp]; if (dist[i] >= lo) continue; // yumuşak kenardan öteye yayılma
    const x = i % w;
    if (x > 0 && lab[i - 1] < 0 && dist[i - 1] < hi) push(i - 1);
    if (x < w - 1 && lab[i + 1] < 0 && dist[i + 1] < hi) push(i + 1);
    if (i >= w && lab[i - w] < 0 && dist[i - w] < hi) push(i - w);
    if (i < n - w && lab[i + w] < 0 && dist[i + w] < hi) push(i + w);
  }
  // 2) mürekkep (logo) bileşenleri: dış zemin olmayan ve zemine uzak pikseller, 8 komşu
  const ink = new Int32Array(n).fill(0); let inkN = 0; const inkInfo = [null];
  for (let s = 0; s < n; s++) {
    if (ink[s] || lab[s] === 0 || dist[s] < lo) continue;
    const id = ++inkN; let cnt = 0, x0 = w, y0 = h, x1 = 0, y1 = 0, per = 0;
    ink[s] = id; stack[sp++] = s;
    while (sp) {
      const i = stack[--sp], x = i % w, y = (i / w) | 0; cnt++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue; const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) { if (!dx || !dy) per++; continue; }
        const j = yy * w + xx; const isInk = lab[j] !== 0 && dist[j] >= lo;
        if (!isInk) { if (!dx || !dy) per++; continue; }
        if (!ink[j]) { ink[j] = id; stack[sp++] = j; }
      }
    }
    inkInfo.push({ cnt, x0, y0, x1, y1, per, fill: cnt / ((x1 - x0 + 1) * (y1 - y0 + 1)), stroke: 2 * cnt / Math.max(1, per) });
  }
  // 3) iç zemin bölgeleri (delikler): dış zemine bağlı olmayan, zemine yakın piksel grupları
  let holeN = 0, holesRemoved = 0, holesKept = 0;
  const holeOf = new Int32Array(n); const holesIn = {}; const cand = [];
  for (let s = 0; s < n; s++) {
    if (lab[s] >= 0 || dist[s] >= lo) continue;
    const id = ++holeN; const px = []; let x0 = w, y0 = h, x1 = 0, y1 = 0; const around = new Map();
    lab[s] = id; stack[sp++] = s;
    while (sp) {
      const i = stack[--sp], x = i % w, y = (i / w) | 0; px.push(i);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= n) continue;
        if (lab[j] < 0 && dist[j] < lo) { lab[j] = id; stack[sp++] = j; }
        else if (ink[j]) around.set(ink[j], (around.get(ink[j]) || 0) + 1);
      }
    }
    // çevreleyen mürekkep: en çok değen bileşen
    let enc = 0, encN = 0; for (const [k, v] of around) if (v > encN) { encN = v; enc = k; }
    const I = inkInfo[enc];
    const hw = x1 - x0 + 1, hh = y1 - y0 + 1;
    let remove = false;
    if (holes === 'all') remove = true;
    else if (holes === 'auto' && I) {
      // deliğin kendi kalınlığı (2·alan/çevre) ile çevreleyen logonun çizgi kalınlığı karşılaştırılır:
      // harf içi (O, D, A, e) kalın bir boşluktur; dolu rozetin içindeki beyaz yazı ince çizgidir ve çok sayıdadır
      let per = 0;
      for (const i of px) { const x = i % w; if (x === 0 || lab[i - 1] !== id) per++; if (x === w - 1 || lab[i + 1] !== id) per++; if (i < w || lab[i - w] !== id) per++; if (i >= n - w || lab[i + w] !== id) per++; }
      const thick = 2 * px.length / Math.max(1, per);
      const ratio = thick / Math.max(1, I.stroke);
      if (px.length > 6) holesIn[enc] = (holesIn[enc] || 0) + 1;
      cand.push({ id, px, enc, ratio, fill: I.fill, box: (hw * hh) / ((I.x1 - I.x0 + 1) * (I.y1 - I.y0 + 1)) });
      remove = null; // karar, bileşendeki delik sayısı bilinince
    }
    if (remove === null) continue;
    for (const i of px) holeOf[i] = remove ? id : -id;
    if (remove) holesRemoved++; else holesKept++;
  }
  for (const c of cand) {
    const remove = c.px.length > 3 && c.ratio >= (c.fill < 0.7 ? 0.2 : 0.2 + (c.fill - 0.6) * 1.35) && (c.box >= (c.fill < 0.7 ? 0.012 : 0.03) || c.ratio >= 0.6) && ((holesIn[c.enc] || 0) <= 2 || c.ratio >= 0.5);
    for (const i of c.px) holeOf[i] = remove ? c.id : -c.id;
    if (remove) holesRemoved++; else holesKept++;
  }
  // 4) saydamlık: kesin zemin 0; zemine değen kenar pikselinde saydamlık = (zemine uzaklık) / (yakındaki logo renginin uzaklığı)
  //    böylece kenarlar alt piksel doğrulukta yumuşak kalır ve renk zeminden arındırılır
  let removed = 0;
  const isBg = i => lab[i] === 0 || holeOf[i] > 0;
  const clear = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (isBg(i) && dist[i] < lo) { clear[i] = 1; data[i * 4 + 3] = 0; removed++; }
  for (let i = 0; i < n; i++) {
    if (clear[i]) continue;
    const x = i % w, y = (i / w) | 0;
    let edge = false;
    for (let dy = -1; dy <= 1 && !edge; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && clear[yy * w + xx]) { edge = true; break; } }
    if (!edge) continue;
    let ref = hi;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h) { const d = raw[yy * w + xx]; if (d > ref) ref = d; } }
    let a = (raw[i] - lo * 0.5) / Math.max(1, ref - lo * 0.5);
    if (a >= 0.96) continue;
    soften(data, i * 4, a, bg);
    if (a < 0.05) removed++;
  }
  // 5) zeminde kalan gürültü noktaları: çok küçük, zemine yakın renkte, yalnız mürekkep parçaları
  const minSpeck = Math.max(4, Math.round(n * 0.00003));
  for (let id = 1; id <= inkN; id++) {
    const I = inkInfo[id]; if (I.cnt > minSpeck) continue;
    // ortalama uzaklık düşükse (soluk nokta) sil
    let sum = 0, c = 0;
    for (let y = I.y0; y <= I.y1; y++) for (let x = I.x0; x <= I.x1; x++) { const i = y * w + x; if (ink[i] === id) { sum += dist[i]; c++; } }
    if (c && sum / c < hi * 1.15) for (let y = I.y0; y <= I.y1; y++) for (let x = I.x0; x <= I.x1; x++) { const i = y * w + x; if (ink[i] === id) data[i * 4 + 3] = 0; }
  }
  const out = { ok: true, bg: hex(bg), removed, holes: holesRemoved, kept: holesKept, lo: Math.round(lo), hi: Math.round(hi) };
  if (debug) out.cands = cand.map(c => ({ n: c.px.length, ratio: +c.ratio.toFixed(2), fill: +c.fill.toFixed(2), box: +c.box.toFixed(3), holes: holesIn[c.enc], x: c.px[0] % w, y: (c.px[0] / w) | 0 }));
  return out;
}

function soften(data, o, a, bg) {
  a = Math.max(0, Math.min(1, a));
  if (a > 0.02) { const k = 1 / a; data[o] = clampB((data[o] - bg.r * (1 - a)) * k); data[o + 1] = clampB((data[o + 1] - bg.g * (1 - a)) * k); data[o + 2] = clampB((data[o + 2] - bg.b * (1 - a)) * k); }
  data[o + 3] = Math.round(data[o + 3] * a);
}
const clampB = v => v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
const hex = c => '#' + [c.r, c.g, c.b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
