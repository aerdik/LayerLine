// Doldurma motoru için yapı ön adımı: deliğe giren düz çizgileri (pencere kasası, duvar köşesi, kaldırım,
// çit, çatı, ufuk) bulup deliğin içinden devam ettirir. Çizginin enine kesiti (koyu çubuk ya da iki renk arası kenar)
// deliğin iki yanından örneklenir ve delik içine boyanır. Boyanan şerit "bilinen" sayılır; geri kalanı doku
// doldurması tamamlar. Yanlış çizgi çizmemek için temkinli: iki yanda da desteklenen ya da böyle bir çizgiye
// dayanan (T birleşimi) çizgiler kabul edilir.
import { clamp } from './util.js';

const DEG = Math.PI / 180;

function dist(m, w, h) { // pah ölçüsüyle uzaklık (m=1 olan piksellere)
  const d = new Float32Array(w * h); for (let i = 0; i < d.length; i++) d[i] = m[i] ? 0 : 1e9;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; let v = d[i]; if (!v) continue; if (x > 0) v = Math.min(v, d[i - 1] + 1); if (y > 0) { v = Math.min(v, d[i - w] + 1); if (x > 0) v = Math.min(v, d[i - w - 1] + 1.414); if (x < w - 1) v = Math.min(v, d[i - w + 1] + 1.414); } d[i] = v; }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; let v = d[i]; if (!v) continue; if (x < w - 1) v = Math.min(v, d[i + 1] + 1); if (y < h - 1) { v = Math.min(v, d[i + w] + 1); if (x < w - 1) v = Math.min(v, d[i + w + 1] + 1.414); if (x > 0) v = Math.min(v, d[i + w - 1] + 1.414); } d[i] = v; }
  return d;
}

// rgb: Float32 (w*h*3), hole: Uint8. Bulunan çizgiler rgb'ye boyanır; boyanan pikseller döner (Uint8) + çizgi listesi.
export function extendLines(rgb, w, h, hole, o = {}) {
  const painted = new Uint8Array(w * h), lines = [];
  // algılama küçük kopyada (hızlı ve gürültüye dayanıklı)
  const s = Math.min(1, (o.detectMax ?? 720) / Math.max(w, h)), dw = Math.max(8, Math.round(w * s)), dh = Math.max(8, Math.round(h * s));
  const Y = new Float32Array(dw * dh), H = new Uint8Array(dw * dh);
  for (let y = 0; y < dh; y++) for (let x = 0; x < dw; x++) {
    const xa = Math.floor(x / s), xb = Math.max(xa + 1, Math.floor((x + 1) / s)), ya = Math.floor(y / s), yb = Math.max(ya + 1, Math.floor((y + 1) / s));
    let sum = 0, k = 0, ho = 0;
    for (let yy = ya; yy < Math.min(h, yb); yy++) for (let xx = xa; xx < Math.min(w, xb); xx++) { const i = yy * w + xx; if (hole[i]) ho = 1; sum += 0.299 * rgb[i * 3] + 0.587 * rgb[i * 3 + 1] + 0.114 * rgb[i * 3 + 2]; k++; }
    Y[y * dw + x] = k ? sum / k : 0; H[y * dw + x] = ho;
  }
  let hb = null; for (let i = 0; i < H.length; i++) if (H[i]) { const x = i % dw, y = (i - x) / dw; if (!hb) hb = { x0: x, y0: y, x1: x, y1: y }; else { hb.x0 = Math.min(hb.x0, x); hb.x1 = Math.max(hb.x1, x); hb.y0 = Math.min(hb.y0, y); hb.y1 = Math.max(hb.y1, y); } }
  if (!hb) return { painted, lines };
  const hs = Math.max(hb.x1 - hb.x0 + 1, hb.y1 - hb.y0 + 1);
  if (hs < 4) return { painted, lines }; // küçük lekelerde gerek yok
  const D = dist(H, dw, dh), R = clamp(Math.round(hs * 0.45), 10, 60);
  // eğim (Sobel)
  const M = new Float32Array(dw * dh), PH = new Float32Array(dw * dh);
  for (let y = 1; y < dh - 1; y++) for (let x = 1; x < dw - 1; x++) {
    const i = y * dw + x;
    if (H[i] || H[i - 1] || H[i + 1] || H[i - dw] || H[i + dw] || H[i - dw - 1] || H[i - dw + 1] || H[i + dw - 1] || H[i + dw + 1]) continue;
    const gx = (Y[i - dw + 1] + 2 * Y[i + 1] + Y[i + dw + 1] - Y[i - dw - 1] - 2 * Y[i - 1] - Y[i + dw - 1]) / 4;
    const gy = (Y[i + dw - 1] + 2 * Y[i + dw] + Y[i + dw + 1] - Y[i - dw - 1] - 2 * Y[i - dw] - Y[i - dw + 1]) / 4;
    M[i] = Math.hypot(gx, gy); let ph = Math.atan2(gy, gx); if (ph < 0) ph += Math.PI; if (ph >= Math.PI) ph -= Math.PI; PH[i] = ph;
  }
  const thr = o.edgeThr ?? 14;
  // Hough: yalnız deliğin çevresindeki halkada, eğim yönüne yakın açılara oy
  const diag = Math.ceil(Math.hypot(dw, dh)), NR = 2 * diag + 1, NT = 180, acc = new Float32Array(NT * NR);
  const cosT = new Float32Array(NT), sinT = new Float32Array(NT); for (let t = 0; t < NT; t++) { cosT[t] = Math.cos(t * DEG); sinT[t] = Math.sin(t * DEG); }
  const cs = t => Math.cos(t * DEG), sn_ = t => Math.sin(t * DEG);
  for (let y = 1; y < dh - 1; y++) for (let x = 1; x < dw - 1; x++) {
    const i = y * dw + x; if (M[i] < thr || D[i] > R || D[i] < 1) continue;
    const t0 = Math.round(PH[i] / DEG);
    for (let dt = -2; dt <= 2; dt++) { const t = (t0 + dt + NT) % NT, rho = Math.round(x * cosT[t] + y * sinT[t]) + diag; acc[t * NR + rho] += 1; }
  }
  const peaks = [], minVotes = Math.max(6, R * 0.5);
  for (let t = 0; t < NT; t++) for (let r = 1; r < NR - 1; r++) {
    const v = acc[t * NR + r]; if (v < minVotes) continue;
    let mx = true;
    for (let dt = -3; dt <= 3 && mx; dt++) for (let dr = -3; dr <= 3; dr++) { if (!dt && !dr) continue; const tt = (t + dt + NT) % NT, rr = r + dr; if (rr < 0 || rr >= NR) continue; const u = acc[tt * NR + rr]; if (u > v || (u === v && (dt < 0 || (dt === 0 && dr < 0)))) { mx = false; break; } }
    if (mx) peaks.push(t >= 135 ? { t: t - 180, rho: -(r - diag), v } : { t, rho: r - diag, v });
  }
  peaks.sort((a, b) => b.v - a.v); peaks.length = Math.min(peaks.length, 90);
  // açıyı ve konumu destekleyen kenar piksellerine en küçük kareler (PCA) ile oturt: Hough'un 1° basamağı
  // deliğin öbür yanında birkaç piksel kayma yapar
  if (o.debug) o.debug.push({ pre: peaks.slice(0, 6).map(p => [p.t, p.rho, p.v]) });
  const ringPx = [];
  for (let y = 1; y < dh - 1; y++) for (let x = 1; x < dw - 1; x++) { const i = y * dw + x; if (M[i] >= thr && D[i] <= R * 1.5 && D[i] >= 1) ringPx.push(i); }
  for (const p of peaks) {
    const t0 = p.t;
    for (let pass = 0; pass < 3; pass++) {
      const c = cs(p.t), sn = sn_(p.t), tol = pass ? 2.5 : 4; let sx = 0, sy = 0, k = 0; const pts = [];
      for (const i of ringPx) { const x = i % dw, y = (i - x) / dw; if (Math.abs(x * c + y * sn - p.rho) > tol) continue; let d = Math.abs(PH[i] / DEG - ((p.t + 180) % 180)); if (d > 90) d = 180 - d; if (d > 15) continue; pts.push(x, y); sx += x; sy += y; k++; }
      if (k < 6) break;
      const mx = sx / k, my = sy / k; let cxx = 0, cyy = 0, cxy = 0;
      for (let j = 0; j < pts.length; j += 2) { const dx = pts[j] - mx, dy = pts[j + 1] - my; cxx += dx * dx; cyy += dy * dy; cxy += dx * dy; }
      // normal = en küçük özdeğerin özvektörü
      const th = 0.5 * Math.atan2(2 * cxy, cxx - cyy); // ana yön açısı
      let nt = th / DEG + 90; while (nt >= 135) nt -= 180; while (nt < -45) nt += 180;
      let dd = Math.abs(nt - t0); if (dd > 90) dd = 180 - dd; if (dd > 5) break;
      // yön sürekliliği (ρ işareti) için açıyı eskisine en yakın temsile getir
      if (Math.abs(nt - p.t) > 90) nt += nt < p.t ? 180 : -180;
      p.t = nt; p.rho = mx * cs(nt) + my * sn_(nt);
    }
  }
  for (let a = 0; a < peaks.length; a++) for (let b = peaks.length - 1; b > a; b--) { let d = Math.abs(peaks[a].t - peaks[b].t); if (d > 90) d = 180 - d; if (d < 1.5 && Math.abs(peaks[a].rho - peaks[b].rho) < 1.5) peaks.splice(b, 1); }
  if (o.debug) o.debug.push({ post: peaks.slice(0, 6).map(p => [p.t, p.rho, p.v]) });
  // her aday çizgi boyunca: delik aralıkları ve iki yandaki kenar desteği
  const support = (x, y, t) => { // (x,y) yakınında bu yönde kenar var mı
    const xi = Math.round(x), yi = Math.round(y); let best = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = xi + dx, yy = yi + dy; if (xx < 1 || yy < 1 || xx >= dw - 1 || yy >= dh - 1) continue; const i = yy * dw + xx; if (M[i] < thr) continue; let d = Math.abs(PH[i] / DEG - (t + 180) % 180); if (d > 90) d = 180 - d; if (d <= 8) best = 1; }
    return best;
  };
  const cands = [];
  for (const p of peaks) {
    const c = cs(p.t), sn = sn_(p.t), ux = -sn, uy = c; // çizgi yönü u, normal n=(c,sn)
    const ox = p.rho * c, oy = p.rho * sn;
    // çizginin görüntü içindeki parametre aralığı
    let tmin = -diag, tmax = diag;
    const seq = [];
    for (let tt = tmin; tt <= tmax; tt++) { const x = ox + ux * tt, y = oy + uy * tt; if (x < 0 || y < 0 || x > dw - 1 || y > dh - 1) continue; const i = Math.round(y) * dw + Math.round(x); seq.push({ tt, x, y, hole: H[i], sup: H[i] ? 0 : support(x, y, p.t) }); }
    if (seq.length < 4) continue;
    // delik aralıkları
    for (let k = 0; k < seq.length; k++) {
      if (!seq[k].hole) continue;
      let e = k; while (e + 1 < seq.length && seq[e + 1].hole) e++;
      if (e - k + 1 >= 2) {
        const run = (from, dir) => { let n = 0, gap = 0; for (let j = from; j >= 0 && j < seq.length; j += dir) { if (seq[j].hole) break; if (seq[j].sup) { n++; gap = 0; } else if (++gap > (n ? 2 : 4)) break; if (n + gap > R * 2) break; } return n; };
        const sa = k > 0 ? run(k - 1, -1) : 0, sb = e < seq.length - 1 ? run(e + 1, 1) : 0;
        cands.push({ t: p.t, rho: p.rho, ta: seq[k].tt, tb: seq[e].tt, sa, sb, v: p.v });
      }
      k = e;
    }
  }
  const Lmin = Math.max(5, R * 0.35), Lone = Math.max(10, R * 0.6);
  let two = cands.filter(c => c.sa >= Lmin && c.sb >= Lmin), one = cands.filter(c => !(c.sa >= Lmin && c.sb >= Lmin) && Math.max(c.sa, c.sb) >= Lone);
  // tekrarlayan desen (çizgili kumaş, dama, karo): aynı yönde düzenli aralıklı çok çizgi varsa o yön
  // doku doldurmaya kalır (desen yamalarla zaten kusursuz sürer, çizgi boyamak bozar)
  const all = peaks;
  const periodic = t => {
    const rs = [...new Set(all.filter(c => { let d = Math.abs(c.t - t); if (d > 90) d = 180 - d; return d <= 3; }).map(c => c.rho))].sort((a, b) => a - b);
    if (rs.length < 5) return false;
    const gaps = []; for (let k = 1; k < rs.length; k++) if (rs[k] - rs[k - 1] > 1) gaps.push(rs[k] - rs[k - 1]);
    if (gaps.length < 4) return false;
    gaps.sort((a, b) => a - b); const med = gaps[gaps.length >> 1];
    return gaps.filter(g => Math.abs(g - med) <= Math.max(2, med * 0.25)).length >= gaps.length * 0.7;
  };
  const perCache = new Map(), isPer = t => { if (!perCache.has(t)) perCache.set(t, periodic(t)); return perCache.get(t); };
  // çevrede düzenli tekrar eden desen varsa (çizgili, karo, çit) çizgi boyama hiç yapılmaz: desen yamalarla
  // zaten kusursuz sürer, desenin köşegenlerinden çıkan sahte çizgiler ise bozar
  if (peaks.slice(0, 12).some(p => isPer(p.t))) return { painted, lines };
  two = two.filter(c => !isPer(c.t)); one = one.filter(c => !isPer(c.t));
  if (o.debug) o.debug.push({ s, R, cands: cands.map(c => [c.t, c.rho, c.ta, c.tb, c.sa, c.sb]) });
  // paralel yakın çizgileri (çubuğun iki kenarı) tek yapıda birleştir
  const group = (list, kind) => {
    list = list.slice().sort((a, b) => a.t - b.t || a.rho - b.rho);
    const groups = [];
    for (const c of list) {
      const g = groups.find(g => { let d = Math.abs(g.t - c.t); if (d > 90) d = 180 - d; return d <= 2 && Math.abs(g.rho1 - c.rho) <= Math.max(4, hs * 0.04) + 6 && !(c.tb < g.ta - 2 || c.ta > g.tb + 2); });
      if (g) { g.rho0 = Math.min(g.rho0, c.rho); g.rho1 = Math.max(g.rho1, c.rho); g.ta = Math.min(g.ta, c.ta); g.tb = Math.max(g.tb, c.tb); g.sa = Math.max(g.sa, c.sa); g.sb = Math.max(g.sb, c.sb); }
      else groups.push({ t: c.t, rho0: c.rho, rho1: c.rho, ta: c.ta, tb: c.tb, sa: c.sa, sb: c.sb, kind });
    }
    return groups;
  };
  // tam çözünürlükte boyama: enine kesit iki yandan örneklenir, aradaki uzunluk boyunca karıştırılır
  const is = 1 / s, known = i => !hole[i];
  const sample = (x, y, out) => { // çift doğrusal, yalnız bilinen piksellerden
    const x0 = Math.floor(x), y0 = Math.floor(y); let k = 0; out[0] = out[1] = out[2] = 0;
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const xx = x0 + dx, yy = y0 + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const i = yy * w + xx; if (!known(i)) continue; const wt = (dx ? x - x0 : 1 - (x - x0)) * (dy ? y - y0 : 1 - (y - y0)) + 1e-4; out[0] += rgb[i * 3] * wt; out[1] += rgb[i * 3 + 1] * wt; out[2] += rgb[i * 3 + 2] * wt; k += wt; }
    if (k) { out[0] /= k; out[1] /= k; out[2] /= k; } return k > 0;
  };
  const tmp = [0, 0, 0];
  const evaluate = g => {
    const c = cs(g.t), sn = sn_(g.t), ux = -sn, uy = c;
    const rho = ((g.rho0 + g.rho1) / 2 + 0.5 * (c + sn)) * is - 0.5 * (c + sn); // küçük kopya → tam çözünürlük (piksel merkezleri)
    const hw = ((g.rho1 - g.rho0) / 2 + 2.2) * is;
    const ta = (g.ta - 1.5) * is, tb = (g.tb + 1.5) * is, n = Math.ceil(hw);
    const S = Math.ceil(4 * is + 0.035 * (tb - ta)), E = Math.ceil(6 * is), NE = n + S + E; // iki uç arasında küçük açı hatası için kayma payı
    const prof = (side) => { // side -1: ta tarafı, +1: tb tarafı. Çizgi boyunca ortanca (araya giren başka çubuk etkilemesin)
      const P = []; const len = Math.max(2, Math.min(side < 0 ? g.sa : g.sb, 30)) * is;
      const rs = [], gs = [], bs = [];
      for (let d = -NE; d <= NE; d++) { rs.length = gs.length = bs.length = 0;
        for (let q = 1.5; q <= 1.5 + len; q += Math.max(1, len / 24)) { const t = side < 0 ? ta - q : tb + q, x = c * (rho + d) + ux * t, y = sn * (rho + d) + uy * t; if (sample(x, y, tmp)) { rs.push(tmp[0]); gs.push(tmp[1]); bs.push(tmp[2]); } }
        if (!rs.length) { P.push(null); continue; }
        const med = a => { a.sort((u, v) => u - v); return a[a.length >> 1]; };
        P.push([med(rs), med(gs), med(bs)]); }
      return P;
    };
    let A = g.sa > 0 ? prof(-1) : null, B = g.sb > 0 ? prof(1) : null;
    if (!A) A = B; if (!B) B = A; if (!A) return false;
    // B'yi A'ya hizala: A(d) ≈ B(d + δ); iki uç birbirine benzemiyorsa (aynı yapı değil) çizme
    let bestD = 0, bestE = Infinity;
    for (let dl = -S; dl <= S; dl++) { let e = 0, k = 0; for (let d = -n; d <= n; d++) { const pa = A[d + NE], pb = B[d + dl + NE]; if (!pa || !pb) continue; e += Math.abs(pa[0] - pb[0]) + Math.abs(pa[1] - pb[1]) + Math.abs(pa[2] - pb[2]); k += 3; } if (k > n * 3 && e / k + Math.abs(dl) * 0.05 < bestE) { bestE = e / k + Math.abs(dl) * 0.05; bestD = dl; } }
    if (o.debug) o.debug.push({ g: [g.t, g.rho0, g.rho1, g.ta, g.tb, g.kind], diff: bestE, shift: bestD });
    // kesit şekli benzerliği (parlaklık profillerinin ilintisi)
    let corr = 1; { const ya = [], yb = []; for (let d = -n; d <= n; d++) { const pa = A[d + NE], pb = B[d + bestD + NE]; if (!pa || !pb) continue; ya.push(0.299 * pa[0] + 0.587 * pa[1] + 0.114 * pa[2]); yb.push(0.299 * pb[0] + 0.587 * pb[1] + 0.114 * pb[2]); }
      const m = a => a.reduce((u, v) => u + v, 0) / a.length, ma = m(ya), mb = m(yb); let sab = 0, saa = 0, sbb = 0; for (let k = 0; k < ya.length; k++) { sab += (ya[k] - ma) * (yb[k] - mb); saa += (ya[k] - ma) ** 2; sbb += (yb[k] - mb) ** 2; }
      corr = saa > 1 && sbb > 1 ? sab / Math.sqrt(saa * sbb) : 0; }
    if (o.debug) o.debug[o.debug.length - 1].corr = corr;
    if (!(bestE <= (o.profTol ?? 28) || (bestE <= 60 && corr >= 0.7))) return false;
    // iki uç arasında büyük kayma: çizgi aslında eğik/kırık ya da iki ayrı yapı → çizme
    if (Math.abs(bestD) > Math.max(3 * is, 0.02 * (tb - ta))) return false;
    // çizgi gerçekten bir yapı mı: kesitte belirgin bir fark olmalı (düz duvar boyanmaz)
    let lo = 1e9, hi = -1e9; for (let d = -n; d <= n; d++) { const pa = A[d + NE]; if (!pa) continue; const yv = 0.299 * pa[0] + 0.587 * pa[1] + 0.114 * pa[2]; lo = Math.min(lo, yv); hi = Math.max(hi, yv); }
    if (hi - lo < 12) return false;
    // şerit genişliği: yalnız bir kenarı bulunmuş çubukta (öbür kenar zayıf) kesit, iki yanda düz zemine
    // varana kadar genişletilir
    const lum = d => { const pa = A[d + NE], pb = B[d + bestD + NE]; const p = pa && pb ? [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, (pa[2] + pb[2]) / 2] : (pa || pb); return p ? 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2] : null; };
    const reach = dir => { let far = null; for (let d = n + E; d > n && far === null; d--) { const v = lum(dir * d); if (v !== null && dir * d + NE >= 0 && dir * d + NE <= 2 * NE) far = v; } if (far === null) return hw;
      for (let d = Math.ceil(hw); d <= n + E; d++) { const v = lum(dir * d); if (v === null || Math.abs(v - far) < 8) return Math.max(hw, d); } return Math.max(hw, n + E); };
    const hwL = reach(-1), hwR = reach(1);
    g.ev = { c, sn, ux, uy, rho, hw: Math.max(hwL, hwR), hwL, hwR, ta, tb, S, NE, A, B, bestD, score: bestE + 2 * Math.abs(bestD) / Math.max(1, is) };
    return true;
  };
  const draw = g => {
    const { c, sn, ux, uy, rho, hw, hwL, hwR, ta, tb, S, NE, A, B, bestD } = g.ev;
    const at = (P, x) => { const xi = clamp(x + NE, 0, 2 * NE), k0 = Math.floor(xi), k1 = Math.min(2 * NE, k0 + 1), fr = xi - k0, p0 = P[k0] || P[k1], p1 = P[k1] || P[k0]; if (!p0) return null; return [p0[0] * (1 - fr) + p1[0] * fr, p0[1] * (1 - fr) + p1[1] * fr, p0[2] * (1 - fr) + p1[2] * fr]; };
    // boyanacak kutu
    const pts = [[ta, -hw - S], [ta, hw + S], [tb, -hw - S], [tb, hw + S]].map(([t, d]) => [c * (rho + d) + ux * t, sn * (rho + d) + uy * t]);
    const bx0 = Math.max(0, Math.floor(Math.min(...pts.map(p => p[0])))), bx1 = Math.min(w - 1, Math.ceil(Math.max(...pts.map(p => p[0])))), by0 = Math.max(0, Math.floor(Math.min(...pts.map(p => p[1])))), by1 = Math.min(h - 1, Math.ceil(Math.max(...pts.map(p => p[1]))));
    let np = 0;
    for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
      const i = y * w + x; if (!hole[i]) continue;
      const t = x * ux + y * uy; if (t < ta || t > tb) continue;
      const f = (t - ta) / Math.max(1e-6, tb - ta), d = x * c + y * sn - rho - bestD * f;
      if (d < -hwL || d > hwR) continue;
      const va = at(A, d), vb = at(B, d + bestD); if (!va || !vb) continue;
      for (let ch = 0; ch < 3; ch++) rgb[i * 3 + ch] = va[ch] * (1 - f) + vb[ch] * f;
      painted[i] = 1; np++;
    }
    if (np) lines.push({ angle: g.t, rho, hw, ta, tb, kind: g.kind, px: np });
    return np > 0;
  };
  // önce iki yanda da görünen çizgiler
  // aynı yapının sahte kopyaları (çubuğun bir kenarından öbür kenarına çapraz giden çizgi gibi) elenir:
  // birbirine yakın açılı ve delik içinde örtüşen adaylardan kesitleri en iyi uyanı kalır
  const ev2 = group(two, 2).filter(g => evaluate(g)).sort((a, b) => a.ev.score - b.ev.score), ok2 = [];
  for (const g of ev2) {
    const clash = ok2.some(a => {
      let d = Math.abs(a.t - g.t); if (d > 90) d = 180 - d; if (d > 8) return false;
      // iki çizginin delik ortasındaki uzaklığı
      const mx = (hb.x0 + hb.x1) / 2 * is, my = (hb.y0 + hb.y1) / 2 * is;
      const da = mx * a.ev.c + my * a.ev.sn - a.ev.rho, dg = mx * g.ev.c + my * g.ev.sn - g.ev.rho;
      const pa = [mx - a.ev.c * da, my - a.ev.sn * da], pg = [mx - g.ev.c * dg, my - g.ev.sn * dg];
      return Math.hypot(pa[0] - pg[0], pa[1] - pg[1]) < a.ev.hw + g.ev.hw + 2 * is;
    });
    if (!clash && draw(g)) ok2.push(g);
  }
  // T birleşimi: tek yanlı çizgi, boyanmış iki yanlı bir yapıyla delik içinde kesişirse oraya kadar uzar
  const ext = [];
  for (const c of one) {
    const cc = cs(c.t), sc = sn_(c.t), from = c.sa >= c.sb ? c.ta : c.tb;
    let bestT = null;
    for (const a of ok2) {
      let dtt = Math.abs(a.t - c.t); if (dtt > 90) dtt = 180 - dtt; if (dtt < 20) continue;
      const ar = (a.rho0 + a.rho1) / 2, ca = cs(a.t), sa = sn_(a.t), det = cc * sa - sc * ca; if (Math.abs(det) < 1e-6) continue;
      const x = (c.rho * sa - ar * sc) / det, y = (cc * ar - ca * c.rho) / det; // kesişim noktası
      const tc = -sc * x + cc * y, tq = -sa * x + ca * y;
      if (tc < c.ta - 1 || tc > c.tb + 1 || tq < a.ta - 2 || tq > a.tb + 2) continue;
      if (bestT === null || Math.abs(tc - from) < Math.abs(bestT - from)) bestT = tc;
    }
    if (bestT === null) continue;
    // yapının öbür kenarına kadar uzat (kasanın içine gömülsün)
    const pad = 3;
    if (c.sa >= c.sb) ext.push({ ...c, tb: Math.round(bestT) + pad, sb: 0 }); else ext.push({ ...c, ta: Math.round(bestT) - pad, sa: 0 });
  }
  if (o.debug) o.debug.push({ one: one.length, ext: ext.length, ok2: ok2.map(g => [g.t, g.rho0, g.rho1, g.ta, g.tb]) });
  group(ext, 1).forEach(g => { if (evaluate(g)) draw(g); });
  return { painted, lines };
}
