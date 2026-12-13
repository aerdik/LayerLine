// Pencere motoru: gündüz fotoğrafında pencereleri bulur, camı çerçeveden ayırır, gece ışığını gerçekçi yakar.
// Yapay zeka yok. Bulma üç ipucunu birleştirir:
//  1) çok eşikli aday bölgeler: çevresinden koyu cam, duvar renginden ayrılan cam ve göğü yansıtan açık cam,
//  2) dikdörtgen kenar desteği: pencerenin dört kenarında güçlü yatay ve dikey kenar,
//  3) cephe ızgarası: pencereler sıra ve sütun hâlinde tekrar eder, kaçan pencereler ızgaradan tamamlanır.
import { lowBlur } from './develop.js';

const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;

// ——— yardımcılar ———
function lumArr(img) {
  const { width: W, height: H, data: d } = img, Y = new Float32Array(W * H);
  for (let i = 0, p = 0; i < Y.length; i++, p += 4) Y[i] = (0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2]) / 255;
  return Y;
}
// üstten taşan gökyüzü (night.js'deki ile aynı mantık, hafif)
function skyFill(img) {
  const { width: W, height: H, data: d } = img, N = W * H, m = new Uint8Array(N), st = new Int32Array(N); let sp = 0;
  const cand = i => { const p = i * 4, r = d[p] / 255, g = d[p + 1] / 255, b = d[p + 2] / 255, l = 0.2126 * r + 0.7152 * g + 0.0722 * b, mx = Math.max(r, g, b), mn = Math.min(r, g, b); return (b > r + 0.1 && b >= g - 0.02 && l > 0.12) || (l > 0.35 && b >= r - 0.03 && ((mx - mn) / (mx || 1) < 0.55 || b > g)); };
  // tohum: üst yarıdaki belirgin gök mavisi; mavi yoksa (kapalı hava) üst sıra
  const blue = i => { const p = i * 4, r = d[p], g = d[p + 1], b = d[p + 2]; return b > r + 28 && b >= g && b > 90; };
  for (let i = 0; i < W * Math.floor(H * 0.55); i += 2) if (blue(i)) { m[i] = 1; st[sp++] = i; }
  const fallback = sp < W * H * 0.004;
  if (fallback) for (let x = 0; x < W; x++) if (cand(x)) { m[x] = 1; st[sp++] = x; }
  const near = (a, b) => { const pa = a * 4, pb = b * 4; return Math.abs(d[pa] - d[pb]) + Math.abs(d[pa + 1] - d[pb + 1]) + Math.abs(d[pa + 2] - d[pb + 2]) < 48; };
  while (sp) {
    const i = st[--sp], x = i % W;
    if (x > 0 && !m[i - 1] && cand(i - 1) && near(i, i - 1)) { m[i - 1] = 1; st[sp++] = i - 1; }
    if (x < W - 1 && !m[i + 1] && cand(i + 1) && near(i, i + 1)) { m[i + 1] = 1; st[sp++] = i + 1; }
    if (i + W < N && !m[i + W] && cand(i + W) && near(i, i + W)) { m[i + W] = 1; st[sp++] = i + W; }
    if (i >= W && !m[i - W] && cand(i - W) && near(i, i - W)) { m[i - W] = 1; st[sp++] = i - W; }
  }
  // mavisiz (kapalı) gökte taşma bütün cepheyi kaplarsa bu gök değil, kadrajı dolduran açık renkli duvardır
  if (fallback) { let c = 0; for (let i = 0; i < N; i++) c += m[i]; if (c > N * 0.6) m.fill(0); }
  // gök bölgesi ya üst kenara değer ya da büyüktür; küçük kapalı mavi parçalar (camdaki gök yansıması) gök değildir
  {
    const lab = new Int32Array(N), q = new Int32Array(N); let nl = 0;
    for (let s0 = 0; s0 < N; s0++) {
      if (!m[s0] || lab[s0]) continue;
      nl++; let qh = 0, qt = 0; q[qt++] = s0; lab[s0] = nl; let top = false;
      while (qh < qt) { const i = q[qh++], x = i % W; if (i < W * 2) top = true; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && m[j] && !lab[j]) { lab[j] = nl; q[qt++] = j; } }
      if (!top && qt < N * 0.03) for (let k = 0; k < qt; k++) m[q[k]] = 0;
    }
  }
  // dallar ve yapraklar arasından görünen gök parçaları: taşmayla ulaşılamaz, rengi ana göğe benzer
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < N; i += 3) if (m[i]) { const p = i * 4; r += d[p]; g += d[p + 1]; b += d[p + 2]; n++; }
  if (n > N * 0.02) {
    r /= n; g /= n; b /= n;
    // aday: ana göğe benzeyen ama taşmayla ulaşılmamış bölgeler; çevresi çoğunlukla gök ya da yaprak/dal ise gök sayılır
    // (pencere camındaki gök yansıması duvar ve çerçeveyle çevrilidir, gök sayılmaz)
    const c2 = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (!m[i] && cand(i)) { const p = i * 4; if (Math.abs(d[p] - r) + Math.abs(d[p + 1] - g) + Math.abs(d[p + 2] - b) < 75) c2[i] = 1; }
    const lab = new Int32Array(N), q = new Int32Array(N); let nl = 0;
    const leafy = j => { const p = j * 4, R = d[p], G = d[p + 1], B = d[p + 2]; return m[j] || (G > R && G > B * 0.95) || R + G + B < 150; };
    for (let s0 = 0; s0 < N; s0++) {
      if (!c2[s0] || lab[s0]) continue;
      nl++; let qh = 0, qt = 0; q[qt++] = s0; lab[s0] = nl; let ring = 0, ringOk = 0;
      while (qh < qt) {
        const i = q[qh++], x = i % W;
        for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
          if (j < 0 || j >= N || lab[j] === nl) continue;
          if (c2[j] && !lab[j]) { lab[j] = nl; q[qt++] = j; } else if (!c2[j]) { ring++; if (leafy(j)) ringOk++; }
        }
      }
      if (ring && ringOk / ring > 0.6) for (let k = 0; k < qt; k++) m[q[k]] = 1;
    }
  }
  return m;
}
// bitki örtüsü: yeşil baskın ve dokulu
function vegetation(img) {
  const { data: d } = img, N = img.width * img.height, v = new Uint8Array(N);
  for (let i = 0, p = 0; i < N; i++, p += 4) { const r = d[p], g = d[p + 1], b = d[p + 2]; if (g > r * 1.06 && g > b * 1.04 && g - Math.min(r, b) > 14) v[i] = 1; }
  return v;
}
function sobel(Y, W, H) {
  const gx = new Float32Array(W * H), gy = new Float32Array(W * H);
  for (let y = 1; y < H - 1; y++) for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) {
    const a = Y[i - W - 1], b = Y[i - W], c = Y[i - W + 1], dd = Y[i - 1], f = Y[i + 1], g = Y[i + W - 1], h = Y[i + W], k = Y[i + W + 1];
    gx[i] = Math.abs((c + 2 * f + k) - (a + 2 * dd + g)); gy[i] = Math.abs((g + 2 * h + k) - (a + 2 * b + c));
  }
  return { gx, gy };
}
function pct(arr, q, step = 7) { const s = []; for (let i = 0; i < arr.length; i += step) s.push(arr[i]); s.sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))] || 0; }

// bağlı bölgeler (4 komşu) → kutular
function components(mask, W, H, minPix) {
  const N = W * H, lab = new Int32Array(N), st = new Int32Array(N), out = []; let n = 0;
  for (let s0 = 0; s0 < N; s0++) {
    if (!mask[s0] || lab[s0]) continue;
    n++; let sp = 0; st[sp++] = s0; lab[s0] = n; let cnt = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;
    while (sp) {
      const i = st[--sp], x = i % W, y = (i / W) | 0; cnt++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && mask[i - 1] && !lab[i - 1]) { lab[i - 1] = n; st[sp++] = i - 1; }
      if (x < W - 1 && mask[i + 1] && !lab[i + 1]) { lab[i + 1] = n; st[sp++] = i + 1; }
      if (y > 0 && mask[i - W] && !lab[i - W]) { lab[i - W] = n; st[sp++] = i - W; }
      if (y < H - 1 && mask[i + W] && !lab[i + W]) { lab[i + W] = n; st[sp++] = i + W; }
    }
    if (cnt >= minPix) out.push({ x0, y0, x1, y1, cnt });
  }
  return out;
}
// kayıtla bölünmüş camları birleştir (bitişik ve birleşince hâlâ dolu)
function mergeSplit(comps, gap) {
  if (comps.length > 400) { comps.sort((a, b) => b.cnt - a.cnt); comps.length = 400; }
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < comps.length && !merged; i++) for (let j = i + 1; j < comps.length; j++) {
      const a = comps[i], b = comps[j];
      if (a.x0 - gap > b.x1 || b.x0 - gap > a.x1 || a.y0 - gap > b.y1 || b.y0 - gap > a.y1) continue;
      const u = { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), cnt: a.cnt + b.cnt };
      if (u.cnt / ((u.x1 - u.x0 + 1) * (u.y1 - u.y0 + 1)) < 0.6) continue;
      // benzer boy: iki camın yüksekliği (yan yana) ya da genişliği (üst üste) uyuşmalı
      const side = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.6 * Math.min(a.y1 - a.y0, b.y1 - b.y0) || Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 0.6 * Math.min(a.x1 - a.x0, b.x1 - b.x0);
      if (!side) continue;
      comps[i] = u; comps.splice(j, 1); merged = true; break;
    }
  }
  return comps;
}

// ——— kutu puanı: kenar sürekliliği + iç/dış farkı + içerinin sadeliği ———
// kenar puanı, kenar boyunca güçlü çizginin ne kadar kesintisiz sürdüğüdür (birkaç parlak nokta puanı şişirmez).
function makeScorer(ctx) {
  const { W, H, Y, gx, gy, tg, bad } = ctx;
  const cov = (arr, along, fixed, a0, a1, vertical) => {
    a0 = Math.max(1, Math.round(a0)); a1 = Math.min((vertical ? H : W) - 2, Math.round(a1)); fixed = Math.round(fixed);
    if (a1 < a0) return 0; let hit = 0, n = 0; const st = Math.max(1, Math.round((a1 - a0) / 40));
    for (let t = a0; t <= a1; t += st) {
      let m = 0;
      for (let k = -1; k <= 1; k++) { const f = fixed + k; if (f < 1 || f > (vertical ? W : H) - 2) continue; const v = vertical ? arr[t * W + f] : arr[f * W + t]; if (v > m) m = v; }
      n++; if (m > tg) hit++;
    }
    return n ? hit / n : 0;
  };
  return b => {
    const { x0, y0, x1, y1 } = b, bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const ix = Math.max(1, Math.round(bw * 0.1)), iy = Math.max(1, Math.round(bh * 0.1));
    const e = [cov(gx, 0, x0, y0 + iy, y1 - iy, true), cov(gx, 0, x1, y0 + iy, y1 - iy, true), cov(gy, 0, y0, x0 + ix, x1 - ix, false), cov(gy, 0, y1, x0 + ix, x1 - ix, false)].sort((a, c) => a - c);
    const edge = (e[0] * 0.3 + e[1] * 0.7 + e[2] + e[3]) / 3;
    const r = Math.max(2, Math.round(Math.min(bw, bh) * 0.25));
    let si = 0, ni = 0, so = 0, no = 0, sb = 0, ob = 0, tx = 0, tn = 0;
    const sx = Math.max(1, Math.round(bw / 28)), sy = Math.max(1, Math.round(bh / 28));
    for (let y = Math.max(0, y0 - r); y <= Math.min(H - 1, y1 + r); y += sy) for (let x = Math.max(0, x0 - r); x <= Math.min(W - 1, x1 + r); x += sx) {
      const i = y * W + x, inside = x >= x0 && x <= x1 && y >= y0 && y <= y1;
      if (inside) {
        si += Y[i]; ni++; if (bad[i]) sb++;
        if (x > x0 + ix && x < x1 - ix && y > y0 + iy && y < y1 - iy) { tn++; if (gx[i] > tg || gy[i] > tg) tx++; }
      } else { so += Y[i]; no++; if (bad[i]) ob++; }
    }
    const mi = ni ? si / ni : 0, mo = no ? so / no : 0;
    const contrast = Math.min(1, Math.abs(mo - mi) / 0.2);
    const badFrac = Math.max(ni ? sb / ni : 0, no ? (ob / no - 0.15) * 1.2 : 0), dens = tn ? tx / tn : 0;
    const busy = clamp01((dens - 0.2) / 0.25); // oyma, taş süsleme, yaprak: içi kenarla dolu
    const s = (edge * 0.65 + contrast * 0.35) * (1 - 0.75 * busy) * (1 - Math.min(1, badFrac * 1.6));
    return { edge, contrast, badFrac, busy, inLum: mi, outLum: mo, score: s };
  };
}

// kenarları en güçlü çizgiye oturt (±%22)
function snapBox(b, ctx) {
  const { W, H, gx, gy } = ctx; const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1;
  const colSum = (x, ya, yb) => { if (x < 1 || x > W - 2) return 0; let s = 0; for (let y = ya; y <= yb; y++) s += gx[y * W + x]; return s; };
  const rowSum = (y, xa, xb) => { if (y < 1 || y > H - 2) return 0; let s = 0; for (let x = xa; x <= xb; x++) s += gy[y * W + x]; return s; };
  const ya = Math.round(b.y0 + bh * 0.2), yb = Math.round(b.y1 - bh * 0.2), xa = Math.round(b.x0 + bw * 0.2), xb = Math.round(b.x1 - bw * 0.2);
  const best = (c, r, f) => { let bi = c, bv = f(c) * 1.08; for (let k = c - r; k <= c + r; k++) { const v = f(k); if (v > bv) { bv = v; bi = k; } } return bi; };
  const rx = Math.max(1, Math.round(bw * 0.22)), ry = Math.max(1, Math.round(bh * 0.22));
  const n = { x0: best(b.x0, rx, x => colSum(x, ya, yb)), x1: best(b.x1, rx, x => colSum(x, ya, yb)), y0: best(b.y0, ry, y => rowSum(y, xa, xb)), y1: best(b.y1, ry, y => rowSum(y, xa, xb)) };
  if (n.x1 - n.x0 < bw * 0.6 || n.y1 - n.y0 < bh * 0.6) return b;
  return { ...b, ...n };
}
const iouB = (a, b) => { const ix = Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) + 1), iy = Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) + 1), I = ix * iy, A = (a.x1 - a.x0 + 1) * (a.y1 - a.y0 + 1), B = (b.x1 - b.x0 + 1) * (b.y1 - b.y0 + 1); return I / (A + B - I); };
const contains = (a, b) => b.x0 >= a.x0 - 1 && b.x1 <= a.x1 + 1 && b.y0 >= a.y0 - 1 && b.y1 <= a.y1 + 1;

// ——— pencereleri bul ———
// dönüş: [{ x, y, w, h, score, glass: 'dark'|'light' }] (0..1 kesirleri, merkez + boy)
export function detectWindows(img, o = {}) {
  const max = o.max ?? 60;
  const { width: W, height: H, data: d } = img, N = W * H, S = Math.min(W, H);
  const Y = lumArr(img);
  const local = lowBlur(Y, W, H, Math.max(6, S / 18));
  const sky = skyFill(img), veg = vegetation(img);
  const bad = new Uint8Array(N); for (let i = 0; i < N; i++) bad[i] = sky[i] | veg[i];
  const { gx, gy } = sobel(Y, W, H);
  // kenar eşiği: cephedeki (gök ve bitki dışı) kenarların üst dilimi
  const gs = []; for (let i = 0; i < N; i += 3) if (!bad[i]) gs.push(Math.max(gx[i], gy[i]));
  const tg = Math.max(0.12, pct(gs, 0.8, 1));
  const ctx = { W, H, Y, gx, gy, tg, bad };
  const score = makeScorer(ctx);
  // duvar rengi: gök/bitki dışı, düz (kenarsız) piksellerin ortancası
  const wr = [], wg = [], wb = [];
  for (let i = 0; i < N; i += 5) if (!bad[i] && gx[i] + gy[i] < tg * 0.6) { const p = i * 4; wr.push(d[p]); wg.push(d[p + 1]); wb.push(d[p + 2]); }
  const med = a => { a.sort((x, y) => x - y); return a.length ? a[a.length >> 1] : 128; };
  const wall = [med(wr), med(wg), med(wb)];
  const wallL = (0.2126 * wall[0] + 0.7152 * wall[1] + 0.0722 * wall[2]) / 255;
  // aday maskeleri
  const masks = [];
  for (const t of [0.05, 0.1, 0.17]) { const m = new Uint8Array(N); for (let i = 0; i < N; i++) if (!bad[i] && Y[i] < local[i] - t) m[i] = 1; masks.push(m); }
  for (const t of [0.09, 0.15]) { // açık cam: çevresinden parlak, mavimsi ya da gri
    const m = new Uint8Array(N); for (let i = 0, p = 0; i < N; i++, p += 4) if (!bad[i] && Y[i] > local[i] + t && d[p + 2] >= d[p] + 8) m[i] = 1; masks.push(m);
  }
  for (const t of [70, 110]) { // duvar renginden ayrılan (renk farkı; gölge payı için parlaklık farkı yarım sayılır)
    const m = new Uint8Array(N);
    for (let i = 0, p = 0; i < N; i++, p += 4) {
      if (bad[i]) continue;
      const l = Y[i] || 1e-3, k = wallL / l; // gölgede kalan duvar: rengi aynı, parlaklığı düşük → oranla karşılaştır
      const dr = d[p] * k - wall[0], dg = d[p + 1] * k - wall[1], db = d[p + 2] * k - wall[2];
      const chroma = Math.hypot(dr, dg, db), dl = Math.abs(Y[i] - wallL) * 255;
      if (chroma * 0.8 + dl * 0.35 > t && Math.abs(Y[i] - local[i]) > 0.03) m[i] = 1;
    }
    masks.push(m);
  }
  const minSide = Math.max(5, S / 50), minA = minSide * minSide, maxA = N / 14;
  const gap = Math.max(2, Math.round(S / 90));
  let cands = [];
  for (const m of masks) {
    const comps = mergeSplit(components(m, W, H, minA / 5), gap);
    for (const k of comps) {
      const bw = k.x1 - k.x0 + 1, bh = k.y1 - k.y0 + 1, A = bw * bh, asp = bw / bh;
      if (A < minA || A > maxA || k.cnt / A < 0.5 || asp < 0.28 || asp > 4.5 || Math.min(bw, bh) < minSide * 0.7) continue;
      if (k.x0 <= 1 || k.y0 <= 1 || k.x1 >= W - 2 || k.y1 >= H - 2) continue;
      cands.push(k);
    }
  }
  // kenara oturt ve puanla
  cands = cands.map(k => { const s = snapBox(k, ctx); return { ...s, ...score(s) }; }).filter(c => c.badFrac < 0.35);
  // en iyi puanlıdan başlayarak çakışanları ele; içinde iki ya da daha çok pencere olan büyük kutu da elenir
  cands.sort((a, b) => b.score - a.score);
  const keep = [];
  for (const c of cands) {
    if (c.score < 0.32) break;
    if (keep.some(k => contains(k, c) || (iouB(k, c) > 0.3 && !contains(c, k)))) continue;
    const inner = keep.filter(k => contains(c, k));
    if (inner.length) {
      // daha büyük kutu içindeki camları kapsıyor: bölmelerin toplamı kutuyu dolduruyorsa ve kenarı güçlüyse bütün pencere odur
      const A = (c.x1 - c.x0 + 1) * (c.y1 - c.y0 + 1), ia = inner.reduce((s, k) => s + (k.x1 - k.x0 + 1) * (k.y1 - k.y0 + 1), 0);
      const best = Math.max(...inner.map(k => k.score));
      if (ia / A > 0.35 && c.score >= best * 0.72 && c.edge >= 0.5) { for (const k of inner) keep.splice(keep.indexOf(k), 1); keep.push(c); }
      continue;
    }
    keep.push(c);
  }
  // bölmeleri tek pencerede topla: yan yana ya da üst üste, hizalı, benzer camlar (kayıt ya da kanat çıtası arada)
  paneMerge(keep, ctx, score);
  // ——— cephe ızgarası: benzer boyda pencereler sıra ve sütunlara dizilir; boş hücreler denenir ———
  const added = gridFill(keep, ctx, score);
  let all = [...keep, ...added];
  all = all.filter(c => !all.some(k => k !== c && contains(k, c) && (k.x1 - k.x0) * (k.y1 - k.y0) > (c.x1 - c.x0) * (c.y1 - c.y0)));
  // zayıf ve yalnız olanlar: ızgaraya uymayan, düşük puanlı aday elenir
  const strong = all.filter(c => (c.score >= 0.7 && c.busy < 0.5) || ((c.grid || c.gridSupport >= 2) && c.score >= 0.4));
  all = strong.sort((a, b) => b.score - a.score).slice(0, max);
  return all.map(c => {
    const bw = c.x1 - c.x0 + 1, bh = c.y1 - c.y0 + 1;
    return { x: (c.x0 + bw / 2) / W, y: (c.y0 + bh / 2) / H, w: bw / W, h: bh / H, score: +c.score.toFixed(3), glass: c.inLum < c.outLum ? 'dark' : 'light' };
  });
}

function paneMerge(keep, ctx, score) {
  const { W, H } = ctx, S = Math.min(W, H), gapMax = Math.max(3, S / 60);
  let again = true;
  while (again) {
    again = false;
    for (let i = 0; i < keep.length && !again; i++) for (let j = i + 1; j < keep.length; j++) {
      const a = keep[i], b = keep[j];
      const ah = a.y1 - a.y0 + 1, bh = b.y1 - b.y0 + 1, aw = a.x1 - a.x0 + 1, bw = b.x1 - b.x0 + 1;
      const gx_ = Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1) - 1, gy_ = Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1) - 1;
      const side = gx_ >= -2 && gx_ <= gapMax && Math.abs(a.y0 - b.y0) < Math.max(ah, bh) * 0.15 && Math.abs(a.y1 - b.y1) < Math.max(ah, bh) * 0.15;
      const stack = gy_ >= -2 && gy_ <= gapMax && Math.abs(a.x0 - b.x0) < Math.max(aw, bw) * 0.15 && Math.abs(a.x1 - b.x1) < Math.max(aw, bw) * 0.15;
      if (!side && !stack) continue;
      if (Math.abs(a.inLum - b.inLum) > (stack ? 0.3 : 0.18)) continue;
      const u = { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
      const sc = score(u);
      if (sc.score < Math.min(a.score, b.score) * 0.7) continue;
      keep[i] = { ...u, ...sc, panes: (a.panes || 1) + (b.panes || 1) }; keep.splice(j, 1); again = true; break;
    }
  }
}

function gridFill(keep, ctx, score) {
  const { W, H } = ctx; const added = [];
  if (keep.length < 2) return added;
  const used = new Set();
  for (let i = 0; i < keep.length; i++) {
    if (used.has(i)) continue;
    const a = keep[i], aw = a.x1 - a.x0 + 1, ah = a.y1 - a.y0 + 1;
    const grp = keep.map((b, j) => ({ b, j })).filter(({ b }) => { const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1; return Math.abs(bw - aw) < aw * 0.3 && Math.abs(bh - ah) < ah * 0.3; });
    grp.forEach(g => used.add(g.j));
    for (const g of grp) g.b.gridSupport = grp.length - 1;
    if (grp.length < 3) continue;
    const mw = grp.reduce((s, g) => s + g.b.x1 - g.b.x0 + 1, 0) / grp.length, mh = grp.reduce((s, g) => s + g.b.y1 - g.b.y0 + 1, 0) / grp.length;
    const cl = (vals, tol) => { vals.sort((x, y) => x - y); const out = []; for (const v of vals) { const l = out[out.length - 1]; if (l && v - l.v / l.n < tol) { l.v += v; l.n++; } else out.push({ v, n: 1 }); } return out.map(o => ({ c: o.v / o.n, n: o.n })); };
    const rows = cl(grp.map(g => (g.b.y0 + g.b.y1) / 2), mh * 0.45), cols = cl(grp.map(g => (g.b.x0 + g.b.x1) / 2), mw * 0.45);
    const minScore = Math.min(...grp.map(g => g.b.score));
    const ref = grp.map(g => g.b.score).sort((x, y) => x - y)[grp.length >> 1];
    for (const r of rows) for (const c of cols) {
      if (r.n + c.n < 3) continue;
      const box = { x0: Math.round(c.c - mw / 2), x1: Math.round(c.c + mw / 2) - 1, y0: Math.round(r.c - mh / 2), y1: Math.round(r.c + mh / 2) - 1 };
      if (box.x0 < 2 || box.y0 < 2 || box.x1 > W - 3 || box.y1 > H - 3) continue;
      if ([...keep, ...added].some(k => iouB(k, box) > 0.15)) continue;
      const sb = snapBox(box, ctx), sc = score(sb);
      if (sc.badFrac > 0.3) continue;
      if (sc.score >= Math.min(ref * 0.55, minScore * 0.9) && sc.edge > 0.25) added.push({ ...sb, ...sc, grid: true });
    }
    for (const g of grp) g.b.grid = true;
  }
  return added;
}

// ——— cam maskesi: kutunun içinde çerçeve ve kayıtları (ince boydan boya çizgiler) camdan ayırır ———
// dönüş: { w, h, v: Uint8Array 0..255 } (255 = cam)
export function glassMask(img, box, res = 48) {
  const { width: W, height: H, data: d } = img;
  const x0 = box.x0, y0 = box.y0, bw = box.x1 - box.x0 + 1, bh = box.y1 - box.y0 + 1;
  const mw = Math.max(4, Math.min(res, bw)), mh = Math.max(4, Math.min(res, Math.round(res * bh / bw), bh));
  const col = new Float32Array(mw * mh * 3);
  for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) {
    const x = Math.min(W - 1, Math.max(0, Math.round(x0 + (i + 0.5) / mw * bw - 0.5))), y = Math.min(H - 1, Math.max(0, Math.round(y0 + (j + 0.5) / mh * bh - 0.5))), p = (y * W + x) * 4, k = (j * mw + i) * 3;
    col[k] = d[p]; col[k + 1] = d[p + 1]; col[k + 2] = d[p + 2];
  }
  // çerçeve rengi: kutunun en dış halkası
  let fr = 0, fg = 0, fb = 0, fn = 0;
  for (let j = 0; j < mh; j++) for (let i = 0; i < mw; i++) if (i === 0 || j === 0 || i === mw - 1 || j === mh - 1) { const k = (j * mw + i) * 3; fr += col[k]; fg += col[k + 1]; fb += col[k + 2]; fn++; }
  fr /= fn; fg /= fn; fb /= fn;
  const near = new Uint8Array(mw * mh);
  let gr = 0, gg = 0, gb = 0, gn = 0;
  for (let j = 1; j < mh - 1; j++) for (let i = 1; i < mw - 1; i++) { const k = (j * mw + i) * 3; gr += col[k]; gg += col[k + 1]; gb += col[k + 2]; gn++; }
  gr /= gn || 1; gg /= gn || 1; gb /= gn || 1;
  const sep = Math.hypot(fr - gr, fg - gg, fb - gb);
  const thr = Math.max(22, sep * 0.42);
  for (let k = 0; k < mw * mh; k++) near[k] = Math.hypot(col[k * 3] - fr, col[k * 3 + 1] - fg, col[k * 3 + 2] - fb) < thr ? 1 : 0;
  const v = new Uint8Array(mw * mh).fill(255);
  if (sep > 30) {
    // boydan boya çerçeve renginde sütun/satır → kayıt
    for (let i = 0; i < mw; i++) { let s = 0; for (let j = 0; j < mh; j++) s += near[j * mw + i]; if (s > mh * 0.72) for (let j = 0; j < mh; j++) v[j * mw + i] = 0; }
    for (let j = 0; j < mh; j++) { let s = 0; for (let i = 0; i < mw; i++) s += near[j * mw + i]; if (s > mw * 0.72) for (let i = 0; i < mw; i++) v[j * mw + i] = 0; }
  }
  // kutu tam cama oturduysa dış halka da camdır: bu kez camın ortanca renginden belirgin ayrılan ince boydan boya çizgiler kayıttır
  const med = c => { const a = []; for (let k = 0; k < mw * mh; k++) a.push(col[k * 3 + c]); a.sort((x, y) => x - y); return a[a.length >> 1]; };
  const m0 = [med(0), med(1), med(2)];
  const far = new Uint8Array(mw * mh);
  for (let k = 0; k < mw * mh; k++) far[k] = Math.hypot(col[k * 3] - m0[0], col[k * 3 + 1] - m0[1], col[k * 3 + 2] - m0[2]) > 55 ? 1 : 0;
  const thinRuns = (n, other, at) => { // ardışık kayıt sütunları/satırları; yalnız ince olanlar
    const on = []; for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < other; j++) s += at(i, j); on.push(s > other * 0.72); }
    const out = []; for (let i = 0; i < n;) { if (!on[i]) { i++; continue; } let e = i; while (e + 1 < n && on[e + 1]) e++; if (e - i + 1 <= Math.max(2, n * 0.14) && i > 0 && e < n - 1) out.push([i, e]); i = e + 1; }
    return out;
  };
  for (const [a, b] of thinRuns(mw, mh, (i, j) => far[j * mw + i])) for (let i = a; i <= b; i++) for (let j = 0; j < mh; j++) v[j * mw + i] = 0;
  for (const [a, b] of thinRuns(mh, mw, (j, i) => far[j * mw + i])) for (let j = a; j <= b; j++) for (let i = 0; i < mw; i++) v[j * mw + i] = 0;
  return { w: mw, h: mh, v };
}
export const maskToB64 = m => { let s = ''; for (let i = 0; i < m.v.length; i++) s += String.fromCharCode(m.v[i]); return { w: m.w, h: m.h, b64: btoa(s) }; };

// ——— renk sıcaklığı (Kelvin) → sRGB 0..1 (Tanner Helland yaklaşımı) ———
export function kelvinRGB(K) {
  const t = Math.max(1000, Math.min(12000, K)) / 100; let r, g, b;
  if (t <= 66) { r = 255; g = 99.4708025861 * Math.log(t) - 161.1195681661; b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307; }
  else { r = 329.698727446 * Math.pow(t - 60, -0.1332047592); g = 288.1221695283 * Math.pow(t - 60, -0.0755148492); b = 255; }
  return [r, g, b].map(v => clamp01(v / 255));
}
export const kelvinHex = K => '#' + kelvinRGB(K).map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');

// tohumlu küçük rastgele (pencere kimliğinden)
export function seeded(id) { let h = 2166136261; for (const ch of String(id || '')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); let s = h >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

// ——— dokunulan yerdeki pencere (tanıma modeli olmadan) ———
// Önce otomatik bulunanlara bakar; dokunulan yer birinin içindeyse onu verir. Değilse dokunulan renkten
// benzer pikselleri büyütür, çıkan kutuyu en güçlü kenarlara oturtur. Bulamazsa null.
const atCache = new WeakMap();
export function windowAt(img, fx, fy) {
  const { width: W, height: H, data: d } = img, S = Math.min(W, H);
  let c = atCache.get(img);
  if (!c) { const Y = lumArr(img); const { gx, gy } = sobel(Y, W, H); c = { Y, gx, gy, wins: detectWindows(img) }; atCache.set(img, c); }
  const hit = c.wins.filter(r => Math.abs(fx - r.x) <= r.w / 2 && Math.abs(fy - r.y) <= r.h / 2).sort((a, b) => a.w * a.h - b.w * b.h)[0];
  if (hit) return { x: hit.x, y: hit.y, w: hit.w, h: hit.h, glass: hit.glass, found: true };
  const sx = Math.min(W - 1, Math.max(0, Math.round(fx * W))), sy = Math.min(H - 1, Math.max(0, Math.round(fy * H)));
  // tohum rengi: 5x5 ortalaması
  let r0 = 0, g0 = 0, b0 = 0, n0 = 0;
  for (let y = Math.max(0, sy - 2); y <= Math.min(H - 1, sy + 2); y++) for (let x = Math.max(0, sx - 2); x <= Math.min(W - 1, sx + 2); x++) { const p = (y * W + x) * 4; r0 += d[p]; g0 += d[p + 1]; b0 += d[p + 2]; n0++; }
  r0 /= n0; g0 /= n0; b0 /= n0;
  const R = Math.round(S / 4), lx0 = Math.max(0, sx - R), lx1 = Math.min(W - 1, sx + R), ly0 = Math.max(0, sy - R), ly1 = Math.min(H - 1, sy + R);
  const lw = lx1 - lx0 + 1, seen = new Uint8Array(lw * (ly1 - ly0 + 1));
  const tol = 42, st = [sx, sy]; seen[(sy - ly0) * lw + sx - lx0] = 1;
  let bx0 = sx, bx1 = sx, by0 = sy, by1 = sy, cnt = 0, edgeHit = 0;
  while (st.length) {
    const y = st.pop(), x = st.pop(); cnt++;
    if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y;
    if (x === lx0 || x === lx1 || y === ly0 || y === ly1) edgeHit++;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (nx < lx0 || nx > lx1 || ny < ly0 || ny > ly1) continue;
      const k = (ny - ly0) * lw + nx - lx0; if (seen[k]) continue; seen[k] = 1;
      const p = (ny * W + nx) * 4;
      if (Math.hypot(d[p] - r0, d[p + 1] - g0, d[p + 2] - b0) < tol) { st.push(nx, ny); }
    }
  }
  const bw = bx1 - bx0 + 1, bh = by1 - by0 + 1, minSide = Math.max(4, S / 60);
  if (edgeHit > 4 || bw < minSide || bh < minSide || cnt / (bw * bh) < 0.4 || bw / bh > 6 || bh / bw > 6) return null;
  const tg = 0.12, ctx = { W, H, Y: c.Y, gx: c.gx, gy: c.gy, tg, bad: new Uint8Array(W * H) };
  const b = snapBox({ x0: bx0, y0: by0, x1: bx1, y1: by1 }, ctx);
  const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1;
  return { x: (b.x0 + w / 2) / W, y: (b.y0 + h / 2) / H, w: w / W, h: h / H, glass: lumOf(r0, g0, b0) / 255 < 0.5 ? 'dark' : 'light', found: false };
}
const lumOf = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
