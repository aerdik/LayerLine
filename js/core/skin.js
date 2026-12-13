// Yüz ve cilt rötuşu motoru: leke/sivilce temizleme (gözenek dokusu kopyalanarak), dokuyu koruyan yumuşatma
// (frekans ayırma + kenar koruma), ton eşitleme, kızarıklık, göz altı morluğu, göz parlaklığı ve netliği,
// diş beyazlatma, yüze yumuşak ışık, parlama (yağlanma) azaltma; noktalar biliniyorsa yüz/çene inceltme ve göz büyütme.
// Her yüz kendi kırpıntısında işlenir. Kırpıntı çok büyükse küçültülmüş kopyada hesaplanır, değişim farkı tam
// çözünürlüğe büyütülerek eklenir: gözenek dokusu (ince ayrıntı) aslından kalır. Saf fonksiyonlar; işçide çalışır.
import { gaussBlur } from './develop.js';
import { faceMasks, faceMetrics, toYUV, fromYUV, skinStats, skinLikelihood, rasterPoly } from './face.js';
import { shrinkRGB } from './guided.js';
import { newField, warpField } from './retouch.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Araçlar: kimlik, ad, açıklama. lm: yalnızca yüz noktaları (tanıma modeli) varken çalışır.
export const FACE_TOOLS = [
  { id: 'blemish', label: 'Leke ve sivilce', hint: 'Sivilce, kızarık nokta ve küçük lekeleri siler; gözenek dokusu yerinde kalır' },
  { id: 'smooth', label: 'Cilt yumuşatma', hint: 'Pürüzü yumuşatır, gözenekleri silmez (plastik görünmez)' },
  { id: 'tone', label: 'Ton eşitleme', hint: 'Alacalı, lekeli cilt rengini eşitler' },
  { id: 'redness', label: 'Kızarıklık', hint: 'Burun, yanak ve sivilce çevresindeki kızarıklığı azaltır' },
  { id: 'undereye', label: 'Göz altı morluğu', hint: 'Göz altındaki koyuluğu ve morluğu yanak rengine yaklaştırır' },
  { id: 'eyes', label: 'Göz parlaklığı ve netliği', hint: 'Gözleri hafifçe aydınlatır ve netleştirir, göz akındaki kızarıklığı alır' },
  { id: 'teeth', label: 'Diş beyazlatma', hint: 'Yalnızca dişlerdeki sarılığı alır; dudak ve dişeti değişmez' },
  { id: 'light', label: 'Yüze ışık', hint: 'Yüzün ortasına yumuşak bir ışık verir' },
  { id: 'shine', label: 'Parlama (yağlanma) azaltma', hint: 'Alın, burun ve yanaktaki flaş parlamasını alır' },
  { id: 'slim', label: 'Yüz ve çene inceltme', hint: 'Çene hattını hafifçe içeri alır', lm: true },
  { id: 'eyesize', label: 'Göz büyütme', hint: 'Gözleri hafifçe büyütür', lm: true },
];
export const PRESETS = {
  natural: { blemish: 70, smooth: 35, tone: 30, redness: 30, undereye: 35, eyes: 25, teeth: 30, light: 20, shine: 40, slim: 0, eyesize: 0 },
  strong: { blemish: 100, smooth: 58, tone: 48, redness: 50, undereye: 60, eyes: 45, teeth: 55, light: 35, shine: 65, slim: 30, eyesize: 15 },
  none: { blemish: 0, smooth: 0, tone: 0, redness: 0, undereye: 0, eyes: 0, teeth: 0, light: 0, shine: 0, slim: 0, eyesize: 0 },
};
const amt = (o, k) => clamp((o?.[k] ?? 0) / 100, 0, 1);
const anyTone = o => ['blemish', 'smooth', 'tone', 'redness', 'undereye', 'eyes', 'teeth', 'light', 'shine'].some(k => amt(o, k) > 0);

// Ağırlıklı (normalize) bulanıklık: yalnızca ağırlığı olan piksellerin ortalaması (cilt dışı karışmaz)
function weightedBlur(Wt, w, h, r) {
  const den = gaussBlur(Wt, w, h, r);
  return (C, fallback = null) => {
    const t = new Float32Array(C.length); for (let i = 0; i < C.length; i++) t[i] = C[i] * Wt[i];
    const num = gaussBlur(t, w, h, r);
    for (let i = 0; i < t.length; i++) num[i] = den[i] > 1e-3 ? num[i] / den[i] : (fallback ? fallback[i] : C[i]);
    return num;
  };
}

// ——— Bir yüz kırpıntısında ışık/renk düzlemleri üzerinde bütün rötuş ———
// Y, U, V değişir (yerinde). masks: faceMasks çıktısı (ya da fırça bölgesi), M: yüz ölçüleri, o: güçler (0..100)
export function retouchPlanes(Y, U, V, w, h, masks, M, o) {
  const n = w * h, Fw = Math.max(16, M.fw), info = { spots: 0, teeth: false, shine: 0 };
  const skin = masks.skin, feat = masks.feat;
  const sf = Math.max(0.7, Fw * 0.006), sb = Math.max(2.5, Fw * 0.04), ss = Math.max(1.5, Fw * 0.022), st = Math.max(4, Fw * 0.12);
  const stats = masks.stats;
  // çekirdek cilt: lekeyi aradığımız ve doku kopyaladığımız yer
  // kenardan içeri çekilmiş (aşındırılmış) bölge: yüz kenarında arka plan leke sanılmasın
  const base = masks.core || skin, er = gaussBlur(base, w, h, Math.max(1.5, sb * 0.5));
  const core = new Float32Array(n); let skinN = 0;
  for (let i = 0; i < n; i++) { core[i] = sstep(0.55, 0.85, Math.min(er[i], base[i])) * (1 - feat[i]); if (skin[i] > 0.05) skinN++; }
  if (skinN < 20) return info;

  // 1) leke ve sivilce: yakın çevresinden koyu ya da kızarık küçük adacıklar → komşu temiz cildin dokusuyla iyileştir
  const kb = amt(o, 'blemish');
  if (kb > 0) {
    let hc = core;
    if (masks.noheal) { hc = new Float32Array(n); for (let i = 0; i < n; i++) hc[i] = core[i] * (1 - masks.noheal[i]); }
    info.spots = healSpots(Y, U, V, w, h, hc, base, Fw, sf, sb, kb, masks.like || skin);
  }

  // 2) parlama: çevresinden belirgin açık ve rengi solmuş cilt
  const ksh = amt(o, 'shine');
  const Ys1 = gaussBlur(Y, w, h, sf);
  const nbT = weightedBlur(skin, w, h, st);
  if (ksh > 0) {
    const tY = nbT(Ys1), Us = gaussBlur(U, w, h, sf), Vs = gaussBlur(V, w, h, sf), tU = nbT(Us), tV = nbT(Vs);
    let m = new Float32Array(n), cnt = 0;
    for (let i = 0; i < n; i++) {
      if (skin[i] < 0.05) continue;
      const hl = sstep(0.035, 0.11, Ys1[i] - tY[i]) * sstep(stats.my, stats.my + 0.14, Ys1[i]);
      const sat = Math.hypot(Us[i], Vs[i]), ref = Math.max(0.01, Math.hypot(tU[i], tV[i]));
      m[i] = hl * (1 - sstep(0.55, 0.95, sat / ref)) * skin[i]; if (m[i] > 0.3) cnt++;
    }
    info.shine = cnt / Math.max(1, skinN);
    if (cnt) {
      m = gaussBlur(m, w, h, sf * 2.5); for (let i = 0; i < n; i++) m[i] = clamp(m[i] * 1.4, 0, 1);
      const keep = new Float32Array(n); for (let i = 0; i < n; i++) keep[i] = skin[i] * (1 - sstep(0.1, 0.4, m[i]));
      const nbS = weightedBlur(keep, w, h, sb * 1.6), sY = nbS(Ys1), sU = nbS(Us), sV = nbS(Vs);
      for (let i = 0; i < n; i++) {
        const k = m[i] * ksh; if (k < 1e-3) continue;
        if (Ys1[i] > sY[i]) Y[i] -= (Ys1[i] - sY[i]) * k * 0.8; // doku (ince ayrıntı) kalır, yalnızca parlak taban iner
        U[i] += (sU[i] - Us[i]) * k * 0.6; V[i] += (sV[i] - Vs[i]) * k * 0.6;
      }
    }
  }

  // 3) yumuşatma: orta frekans (pürüz, alacalık) kenar korumalı azaltılır; ince doku (gözenek) en az %85 kalır
  const ks = amt(o, 'smooth'), kt = amt(o, 'tone'), kr = amt(o, 'redness');
  const Yf = gaussBlur(Y, w, h, sf), nbM = weightedBlur(skin, w, h, ss), Ym = nbM(Yf, Yf);
  const Uf = gaussBlur(U, w, h, sf), Vf = gaussBlur(V, w, h, sf), Um = nbM(Uf, Uf), Vm = nbM(Vf, Vf);
  const dv = new Float32Array(n); for (let i = 0; i < n; i++) { const d = Yf[i] - Ym[i]; dv[i] = d * d; }
  const vv = gaussBlur(dv, w, h, ss);
  const edge = new Float32Array(n); for (let i = 0; i < n; i++) edge[i] = sstep(0.022, 0.065, Math.sqrt(vv[i]));
  const tY = kt > 0 ? nbT(Ym) : null, tU = kt > 0 ? nbT(Um) : null, tV = kt > 0 ? nbT(Vm) : null;
  for (let i = 0; i < n; i++) {
    const sk = skin[i]; if (sk < 1e-3) continue;
    const flat = 1 - edge[i];
    let y = Y[i], u = U[i], v = V[i];
    if (ks > 0) {
      const mid = 1 - ks * 0.75 * flat * sk, fine = 1 - ks * 0.1 * sk;
      y = Ym[i] + (Yf[i] - Ym[i]) * mid + (Y[i] - Yf[i]) * fine;
      const kc = ks * 0.6 * flat * sk; u += (Um[i] - u) * kc; v += (Vm[i] - v) * kc;
    }
    if (kt > 0) { // ton: bölgesel cilt ortalamasına yaklaştır (ışık az, renk daha çok)
      y += (tY[i] - Ym[i]) * kt * 0.3 * flat * sk;
      u += (tU[i] - Um[i]) * kt * 0.6 * sk; v += (tV[i] - Vm[i]) * kt * 0.5 * sk;
    }
    if (kr > 0) { const ex = Vm[i] - stats.mv - 0.006; if (ex > 0) { v -= ex * kr * 0.75 * sk; u += ex * kr * 0.08 * sk; } }
    Y[i] = y; U[i] = u; V[i] = v;
  }

  // 4) göz altı: yanak rengine ve ışığına yaklaştır
  const ku = amt(o, 'undereye');
  if (ku > 0 && masks.under && masks.cheek) {
    let sy = 0, su = 0, sv = 0, c = 0;
    for (let i = 0; i < n; i++) { const wgt = masks.cheek[i] * skin[i]; if (wgt > 0.2) { sy += Ym[i] * wgt; su += Um[i] * wgt; sv += Vm[i] * wgt; c += wgt; } }
    if (c > 4) {
      sy /= c; su /= c; sv /= c;
      const Yl = gaussBlur(Y, w, h, ss);
      for (let i = 0; i < n; i++) {
        const k = masks.under[i] * ku; if (k < 1e-3) continue;
        Y[i] += Math.max(0, sy - Yl[i]) * k * 0.85;
        U[i] += (su - Um[i]) * k * 0.6; V[i] += (sv - Vm[i]) * k * 0.6;
      }
    }
  }

  // 5) gözler: hafif aydınlatma, göz akındaki kızarıklık, netleştirme
  const ke = amt(o, 'eyes');
  if (ke > 0 && masks.eyes) {
    const E = masks.eyes, Yd = gaussBlur(Y, w, h, Math.max(0.6, Fw * 0.004)), Yd2 = gaussBlur(Y, w, h, Math.max(1, Fw * 0.012));
    let me = 0, ce = 0; for (let i = 0; i < n; i++) if (E[i] > 0.5) { me += Y[i]; ce++; }
    me = ce ? me / ce : 0.5;
    for (let i = 0; i < n; i++) {
      const k = E[i] * ke; if (k < 1e-3) continue;
      let y = Y[i] + (Y[i] - Yd[i]) * 1.1 * k + (Yd[i] - Yd2[i]) * 0.5 * k;
      y += 0.09 * k * Math.sin(Math.PI * clamp(y, 0, 1));
      const sc = sstep(me, me + 0.12, Y[i]) * (1 - sstep(0.04, 0.1, Math.hypot(U[i], V[i])));
      if (sc > 0) { V[i] -= Math.max(0, V[i]) * 0.7 * k * sc; U[i] -= U[i] * 0.3 * k * sc; y += 0.05 * k * sc * (1 - y); }
      Y[i] = y;
    }
  }

  // 6) dişler: ağız içinde açık, dudaktan ve dişetinden az kırmızı pikseller; yalnızca sarılık alınır
  const kd = amt(o, 'teeth');
  if (masks.mouthIn) {
    const Mi = masks.mouthIn, vals = [];
    for (let i = 0; i < n; i++) if (Mi[i] > 0.5) vals.push(Y[i]);
    if (vals.length > 6) {
      vals.sort((a, b) => a - b);
      const thr = Math.max(0.3, Math.min(vals[Math.floor(vals.length * 0.35)], vals[Math.floor(vals.length * 0.9)] - 0.12));
      const t = new Float32Array(n); let area = 0;
      for (let i = 0; i < n; i++) { if (Mi[i] < 0.02) continue; t[i] = Mi[i] * sstep(thr, thr + 0.08, Y[i]) * (1 - sstep(0.07, 0.11, V[i])); area += t[i]; }
      info.teeth = area > Fw * Fw * 0.002;
      if (info.teeth && kd > 0) {
        const ts = gaussBlur(t, w, h, Math.max(0.6, Fw * 0.004));
        for (let i = 0; i < n; i++) {
          const k = ts[i] * kd; if (k < 1e-3) continue;
          if (U[i] < 0) U[i] -= U[i] * 0.8 * k;
          if (V[i] > 0) V[i] -= V[i] * 0.5 * k;
          Y[i] += 0.08 * k * (1 - Y[i]);
        }
      }
    }
  }

  // 7) yüze ışık: burun kökü çevresinde yumuşak aydınlatma (yumuşak "dodge")
  const kl = amt(o, 'light');
  if (kl > 0) {
    const rx = Fw * 0.5, ry = Fw * 0.75, [cx, cy] = M.center;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, wgt = skin[i] + (masks.eyes ? masks.eyes[i] * 0.4 : 0); if (wgt < 1e-3) continue;
      const ax = x - cx, ay = y - cy, a = ax * M.ux + ay * M.uy, b = ax * M.dx + ay * M.dy;
      const L = Math.exp(-1.6 * ((a / rx) ** 2 + (b / ry) ** 2)) * Math.min(1, wgt) * kl;
      Y[i] = 1 - (1 - Y[i]) * (1 - 0.17 * L); U[i] *= 1 + 0.05 * L; V[i] *= 1 + 0.05 * L;
    }
  }
  return info;
}

// Lekeleri bul ve iyileştir. Dönen: iyileştirilen leke sayısı.
function healSpots(Y, U, V, w, h, core, dst, Fw, sf, sb, kb, like) {
  const n = w * h;
  const Yf = gaussBlur(Y, w, h, sf), Vf = gaussBlur(V, w, h, sf);
  const nb = weightedBlur(core, w, h, sb), Yb = nb(Yf), Vb = nb(Vf);
  // cildin olağan dalgalanması (gürbüz): |Yf - Yb| ortancası
  const devs = []; for (let i = 0; i < n; i += 3) if (core[i] > 0.6) devs.push(Math.abs(Yf[i] - Yb[i]));
  if (devs.length < 10) return 0;
  devs.sort((a, b) => a - b);
  const sd = 1.4826 * devs[devs.length >> 1];
  const thr = Math.max(0.05 - 0.032 * kb, 3.2 * sd), thrR = Math.max(0.035 - 0.02 * kb, 3.2 * sd * 0.6);
  const B = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (core[i] < 0.5) continue;
    const dark = Yb[i] - Yf[i], red = Vf[i] - Vb[i];
    if (dark > thr || (red > thrR && dark > thr * 0.25)) B[i] = 1;
  }
  // bileşenler
  const lab = new Int32Array(n), comps = [], stack = [];
  const aMax = Math.PI * (Fw * 0.045) ** 2, aMin = Math.max(4, Math.PI * (Fw * 0.004) ** 2);
  let id = 0;
  for (let s = 0; s < n; s++) {
    if (!B[s] || lab[s]) continue;
    id++; const px = []; let x0 = w, y0 = h, x1 = -1, y1 = -1; stack.push(s); lab[s] = id;
    while (stack.length) {
      const i = stack.pop(), x = i % w, y = (i / w) | 0; px.push(i);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (px.length > aMax * 1.2) continue;
      if (x > 0 && B[i - 1] && !lab[i - 1]) { lab[i - 1] = id; stack.push(i - 1); }
      if (x < w - 1 && B[i + 1] && !lab[i + 1]) { lab[i + 1] = id; stack.push(i + 1); }
      if (y > 0 && B[i - w] && !lab[i - w]) { lab[i - w] = id; stack.push(i - w); }
      if (y < h - 1 && B[i + w] && !lab[i + w]) { lab[i + w] = id; stack.push(i + w); }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, a = px.length;
    if (a > aMax || a < aMin) continue; // leke değil: büyük gölge ya da gözenek boyunda kumlanma
    if (a > 12 && (Math.max(bw, bh) > 4 * Math.min(bw, bh) || a < bw * bh * 0.22)) continue; // ince uzun çizgi (kırışık, saç teli)
    // çevresi cilt olmalı (saç ucu, kirpik, fon kenarı leke değildir): lekenin biraz dışındaki halkaya bak
    const rg = Math.ceil(Math.max(2, Math.sqrt(a / Math.PI))) + 1;
    let rs = 0, rc = 0;
    for (let yy = Math.max(0, y0 - 2 * rg); yy <= Math.min(h - 1, y1 + 2 * rg); yy++) for (let xx = Math.max(0, x0 - 2 * rg); xx <= Math.min(w - 1, x1 + 2 * rg); xx++) {
      if (xx >= x0 - rg && xx <= x1 + rg && yy >= y0 - rg && yy <= y1 + rg) continue;
      const i = yy * w + xx; rs += like[i] > 0.5 ? 1 : 0; rc++;
    }
    if (rc && rs / rc < 0.75) continue;
    comps.push({ px, x0, y0, x1, y1, a });
  }
  if (!comps.length) return 0;
  // iyileştirmede kullanılmayacak yerler (lekelerin genişletilmiş hâli)
  const grow0 = sf * 1.5 + 1;
  const Bs = gaussBlur(Float32Array.from(B), w, h, grow0 + 1);
  const wt = new Float32Array(n); for (let i = 0; i < n; i++) wt[i] = core[i] * (1 - sstep(0.02, 0.15, Bs[i]));
  const nbL = weightedBlur(wt, w, h, sb);
  const Ys = Float32Array.from(Y), Us = Float32Array.from(U), Vs = Float32Array.from(V); // kaynak: iyileştirmeden önceki hâl
  const YL = nbL(Ys), UL = nbL(Us), VL = nbL(Vs);
  let healed = 0;
  for (const c of comps) {
    const rho = Math.sqrt(c.a / Math.PI), grow = rho * 0.6 + grow0;
    const g = Math.ceil(grow * 2 + 1);
    const lx0 = Math.max(0, c.x0 - g), ly0 = Math.max(0, c.y0 - g), lx1 = Math.min(w - 1, c.x1 + g), ly1 = Math.min(h - 1, c.y1 + g);
    const lw = lx1 - lx0 + 1, lh = ly1 - ly0 + 1;
    let A = new Float32Array(lw * lh);
    for (const i of c.px) A[(((i / w) | 0) - ly0) * lw + (i % w - lx0)] = 1;
    A = gaussBlur(A, lw, lh, grow);
    let mx = 0; for (let i = 0; i < A.length; i++) if (A[i] > mx) mx = A[i];
    for (let i = 0; i < A.length; i++) A[i] = clamp(A[i] / (mx || 1) * 2.4, 0, 1);
    // kaynak yönü: 8 yönden, temiz ve benzer tonlu cilt
    let best = null;
    for (const L of [2 * rho + grow + 2, 3 * rho + 2 * grow + 3, 4.5 * rho + 3 * grow + 4]) {
      for (let k = 0; k < 8; k++) {
        const ox = Math.round(Math.cos(k * Math.PI / 4) * L), oy = Math.round(Math.sin(k * Math.PI / 4) * L);
        let cost = 0, sw = 0, bad = false;
        for (let yy = 0; yy < lh && !bad; yy++) for (let xx = 0; xx < lw; xx++) {
          const a = A[yy * lw + xx]; if (a < 0.05) continue;
          const px = lx0 + xx, py = ly0 + yy, qx = px + ox, qy = py + oy;
          if (qx < 0 || qy < 0 || qx >= w || qy >= h) { bad = true; break; }
          const p = py * w + px, q = qy * w + qx;
          if (wt[q] < 0.45 || YL[q] - Ys[q] > thr * 0.7) { bad = true; break; } // kaynakta koyu ayrıntı (saç, kirpik) olmasın
          cost += a * (Math.abs(YL[q] - YL[p]) + Math.abs(VL[q] - VL[p]) * 1.5); sw += a;
        }
        if (bad || !sw) continue;
        cost /= sw;
        if (!best || cost < best.cost) best = { ox, oy, cost };
      }
      if (best) break;
    }
    const ox = best ? best.ox : 0, oy = best ? best.oy : 0;
    for (let yy = 0; yy < lh; yy++) for (let xx = 0; xx < lw; xx++) {
      const px = lx0 + xx, py = ly0 + yy, p = py * w + px;
      const a = A[yy * lw + xx] * Math.min(1, 0.5 + kb * 0.7) * sstep(0.15, 0.5, dst[p]); if (a < 1e-3) continue;
      if (best) {
        const q = (py + oy) * w + (px + ox);
        Y[p] += (YL[p] + (Ys[q] - YL[q]) - Y[p]) * a;
        U[p] += (UL[p] + (Us[q] - UL[q]) - U[p]) * a;
        V[p] += (VL[p] + (Vs[q] - VL[q]) - V[p]) * a;
      } else { // temiz kaynak yoksa: çevre tonu, ince doku korunur
        Y[p] += (YL[p] + (Ys[p] - Yf[p]) * 0.6 - Y[p]) * a; U[p] += (UL[p] - U[p]) * a; V[p] += (VL[p] - V[p]) * a;
      }
    }
    healed++;
  }
  return healed;
}

// ——— Bütün fotoğraf: yüzleri sırayla kırpıp işler ———
// img: {width,height,data}; faces: [{pts (0..1), approx, on}]; o: araç güçleri (0..100)
// x.brush: { w, h, data: Int8Array } fotoğrafa oranlı fırça (1 ekle, -1 çıkar); x.workCap: kırpıntının en uzun kenarı sınırı
// x.wantMask: önizleme için cilt maskesi (Uint8, fotoğraf boyutunda); x.onProgress(0..1)
export function retouchImage(img, faces, o, x = {}) {
  const { width: W, height: H } = img;
  const out = { width: W, height: H, data: new Uint8ClampedArray(img.data) };
  const cap = x.workCap || 1400, brush = x.brush || null;
  const maskOut = x.wantMask ? new Uint8Array(W * H) : null;
  const act = (faces || []).filter(f => f && f.on !== false && f.pts?.length === 68);
  const info = { faces: act.length, spots: 0, teeth: false, warped: false, approx: act.some(f => f.approx), brushOnly: false };
  const bs = brush ? brushSampler(brush) : null;
  const total = act.length * 2 + 1; let step = 0;
  const prog = () => x.onProgress?.(Math.min(1, ++step / total));
  const rects = [];
  for (const f of act) {
    const P = f.pts.map(([px, py]) => [px * W, py * H]);
    const r = faceRect(P, W, H); rects.push(r);
    if (anyTone(o)) {
      const res = processRegion(out, r, P, o, bs, cap, maskOut, W, H);
      info.spots += res.spots; info.teeth = info.teeth || res.teeth;
    }
    prog();
  }
  // fırçayla eklenen ama hiçbir yüzün içinde olmayan cilt (boyun, kol, yüz bulunamadıysa yüz)
  if (bs && anyTone(o)) {
    const r = brushRect(brush, W, H, rects);
    if (r) { const res = processRegion(out, r, null, o, bs, cap, maskOut, W, H); info.spots += res.spots; info.brushOnly = true; }
  }
  prog();
  // biçim: inceltme ve göz büyütme (yalnızca gerçek yüz noktalarıyla)
  if (amt(o, 'slim') > 0 || amt(o, 'eyesize') > 0) {
    act.forEach((f, k) => { if (!f.approx) { warpFace(out, rects[k], f.pts.map(([px, py]) => [px * W, py * H]), o); info.warped = true; } prog(); });
  }
  x.onProgress?.(1);
  if (maskOut) out.mask = maskOut;
  out.info = info;
  return out;
}

export function faceRect(P, W, H) {
  const M = faceMetrics(P);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of P) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const D = M.D, pad = D * 0.45;
  // dönük yüzde alın ve boyun yönü eğik olabilir: dört yana pay
  x0 -= pad + D * 0.6 * Math.abs(M.uy); x1 += pad + D * 0.6 * Math.abs(M.uy); y0 -= D * 1.25; y1 += D * 1.15;
  const X0 = clamp(Math.floor(x0), 0, W - 1), Y0 = clamp(Math.floor(y0), 0, H - 1), X1 = clamp(Math.ceil(x1), 0, W - 1), Y1 = clamp(Math.ceil(y1), 0, H - 1);
  return { x: X0, y: Y0, w: Math.max(1, X1 - X0 + 1), h: Math.max(1, Y1 - Y0 + 1) };
}
function brushSampler(b) {
  return (fx, fy) => { const x = clamp(Math.floor(fx * b.w), 0, b.w - 1), y = clamp(Math.floor(fy * b.h), 0, b.h - 1); return b.data[y * b.w + x]; };
}
function brushRect(b, W, H, rects) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1, c = 0;
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    if (b.data[y * b.w + x] <= 0) continue;
    const px = (x + 0.5) / b.w * W, py = (y + 0.5) / b.h * H;
    if (rects.some(r => px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h)) continue;
    c++; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
  }
  if (c < 4) return null;
  const pad = Math.max(8, Math.max(x1 - x0, y1 - y0) * 0.1);
  const X0 = clamp(Math.floor(x0 - pad), 0, W - 1), Y0 = clamp(Math.floor(y0 - pad), 0, H - 1), X1 = clamp(Math.ceil(x1 + pad), 0, W - 1), Y1 = clamp(Math.ceil(y1 + pad), 0, H - 1);
  return { x: X0, y: Y0, w: X1 - X0 + 1, h: Y1 - Y0 + 1 };
}

// Bir bölgeyi (yüz kırpıntısı ya da fırça bölgesi) işle, farkı tam çözünürlüğe ekle
function processRegion(out, r, P, o, bs, cap, maskOut, W, H) {
  const k = Math.min(1, cap / Math.max(r.w, r.h)), ww = Math.max(4, Math.round(r.w * k)), wh = Math.max(4, Math.round(r.h * k));
  const sx = ww / r.w, sy = wh / r.h;
  const { R, G, B } = k < 1 ? shrinkRGB(out, r, ww, wh) : cropRGB(out, r);
  const { Y, U, V } = toYUV(R, G, B), n = ww * wh;
  let masks, M;
  // fırça: çalışma ızgarasında (-1..1)
  let br = null;
  if (bs) { br = new Float32Array(n); let any = false; for (let y = 0; y < wh; y++) for (let x = 0; x < ww; x++) { const v = bs((r.x + (x + 0.5) / sx) / W, (r.y + (y + 0.5) / sy) / H); if (v) { br[y * ww + x] = v; any = true; } } if (!any) br = null; }
  if (P) {
    const Pw = P.map(([x, y]) => [(x - r.x) * sx, (y - r.y) * sy]);
    masks = faceMasks(Y, U, V, ww, wh, Pw); M = faceMetrics(Pw);
    const cheek = rasterPoly(masks.polys.cheekL, ww, wh); rasterPoly(masks.polys.cheekR, ww, wh, cheek); masks.cheek = cheek;
  } else {
    if (!br) return { spots: 0, teeth: false };
    // yalnızca fırça: boyanan yerin rengi cilt örneği olur
    const add = new Float32Array(n); for (let i = 0; i < n; i++) add[i] = br[i] > 0 ? 1 : 0;
    const st = skinStats(Y, U, V, add), like = skinLikelihood(Y, U, V, st);
    let c = 0; for (let i = 0; i < n; i++) c += add[i];
    const fw = Math.max(40, Math.sqrt(c) * 1.4);
    masks = { skin: new Float32Array(n), feat: new Float32Array(n), stats: st, like };
    M = { fw, D: fw / 2.2, center: [ww / 2, wh / 2], ux: 1, uy: 0, dx: 0, dy: 1 };
  }
  // fırça: ekle tam cilt, çıkar sıfır; kenar yumuşak
  if (br) {
    const sk = masks.skin, blurB = gaussBlur(br, ww, wh, Math.max(1, M.fw * 0.01));
    for (let i = 0; i < n; i++) { const b = blurB[i]; if (b > 0) sk[i] = Math.max(sk[i], Math.min(1, b * 1.6) * (P ? 1 : 0.35 + 0.65 * masks.like[i])); else if (b < 0) sk[i] *= 1 - Math.min(1, -b * 1.6); }
    for (const m of [masks.under, masks.core]) if (m) for (let i = 0; i < n; i++) { const b = blurB[i]; if (b < 0) m[i] *= 1 - Math.min(1, -b * 1.6); else if (b > 0 && m === masks.core) m[i] = Math.max(m[i], Math.min(1, b * 1.6) * masks.like[i]); }
  }
  const Y0 = Float32Array.from(Y), U0 = Float32Array.from(U), V0 = Float32Array.from(V);
  const res = retouchPlanes(Y, U, V, ww, wh, masks, M, o);
  // fark → tam çözünürlük
  const dR = new Float32Array(n), dG = new Float32Array(n), dB = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [r0, g0, b0] = fromYUV(Y0[i], U0[i], V0[i]), [r1, g1, b1] = fromYUV(Y[i], U[i], V[i]);
    dR[i] = r1 - r0; dG[i] = g1 - g0; dB[i] = b1 - b0;
  }
  const d = out.data;
  for (let y = 0; y < r.h; y++) {
    const fy = clamp((y + 0.5) * sy - 0.5, 0, wh - 1), y0 = Math.min(wh - 2, fy | 0), ty = fy - y0;
    for (let x = 0; x < r.w; x++) {
      const fx = clamp((x + 0.5) * sx - 0.5, 0, ww - 1), x0 = Math.min(ww - 2, fx | 0), tx = fx - x0;
      const a = y0 * ww + x0, b = a + 1, c = a + ww, e = c + 1;
      const s = (A) => (A[a] * (1 - tx) + A[b] * tx) * (1 - ty) + (A[c] * (1 - tx) + A[e] * tx) * ty;
      const p = ((r.y + y) * W + r.x + x) * 4;
      const vr = s(dR), vg = s(dG), vb = s(dB);
      if (vr || vg || vb) { d[p] = d[p] + vr * 255; d[p + 1] = d[p + 1] + vg * 255; d[p + 2] = d[p + 2] + vb * 255; }
      if (maskOut) { const m = s(masks.skin) * 255; const q = (r.y + y) * W + r.x + x; if (m > maskOut[q]) maskOut[q] = m; }
    }
  }
  return res;
}
function cropRGB(img, r) {
  const { width: W, data: D } = img, n = r.w * r.h, R = new Float32Array(n), G = new Float32Array(n), B = new Float32Array(n);
  for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) { const p = ((r.y + y) * W + r.x + x) * 4, i = y * r.w + x; R[i] = D[p] / 255; G[i] = D[p + 1] / 255; B[i] = D[p + 2] / 255; }
  return { R, G, B };
}

// ——— Biçim: çene hattını içeri al, gözleri büyüt (sıvılaştırma alanıyla) ———
// Alan kırpıntıya oranlı tutulur: out(p) = img(p + u(p)); u dışa bakarsa içerik içeri kayar.
export function faceField(rect, P, o, fwN = 160) {
  const M = faceMetrics(P), ks = amt(o, 'slim'), ke = amt(o, 'eyesize');
  const fhN = Math.max(8, Math.round(fwN * rect.h / rect.w)), F = newField(fwN, fhN);
  // çene hattı (2..14), aşağısı daha çok
  const jaw = []; for (let i = 2; i <= 14; i++) jaw.push(P[i]);
  const dense = []; for (let i = 0; i + 1 < jaw.length; i++) for (let t = 0; t < 1; t += 0.25) dense.push([jaw[i][0] + (jaw[i + 1][0] - jaw[i][0]) * t, jaw[i][1] + (jaw[i + 1][1] - jaw[i][1]) * t, i + 2 + t]);
  const Rj = M.fw * 0.32, maxS = ks * M.fw * 0.045;
  const eyes = [[M.eL, Math.max(M.eyeWL, M.D * 0.35)], [M.eR, Math.max(M.eyeWR, M.D * 0.35)]];
  const cx = M.center[0], cy = M.center[1];
  for (let gy = 0; gy < fhN; gy++) for (let gx = 0; gx < fwN; gx++) {
    const px = rect.x + gx / (fwN - 1) * (rect.w - 1), py = rect.y + gy / (fhN - 1) * (rect.h - 1);
    let ux = 0, uy = 0;
    if (maxS > 0) {
      let best = 0, bx = 0, by = 0;
      for (const [jx, jy, idx] of dense) {
        const d2 = (px - jx) ** 2 + (py - jy) ** 2; if (d2 >= Rj * Rj) continue;
        // çene ucu (8) ve şakak tarafı (2, 14) daha az; çene köşesi bölgesi en çok
        const along = Math.sin(Math.PI * (idx - 2) / 12), wj = 0.35 + 0.65 * along * (Math.abs(idx - 8) > 1 ? 1 : 0.55);
        const f = (1 - d2 / (Rj * Rj)) ** 2 * wj;
        if (f > best) { best = f; bx = jx - cx; by = jy - cy; }
      }
      if (best > 0) {
        // dışa doğru, yüzün yatay ekseni ağırlıklı
        const a = bx * M.ux + by * M.uy, b = bx * M.dx + by * M.dy, l = Math.hypot(a, b * 0.4) || 1;
        const da = a / l, db = (b * 0.4) / l;
        ux += (da * M.ux + db * M.dx) * maxS * best; uy += (da * M.uy + db * M.dy) * maxS * best;
      }
    }
    if (ke > 0) for (const [c, ew] of eyes) {
      const R = ew * 1.5, dx = px - c[0], dy = py - c[1], d2 = dx * dx + dy * dy; if (d2 >= R * R) continue;
      const f = (1 - d2 / (R * R)) ** 2; ux -= dx * ke * 0.2 * f; uy -= dy * ke * 0.2 * f;
    }
    const i = gy * fwN + gx; F.dx[i] = ux / rect.w; F.dy[i] = uy / rect.h;
  }
  return F;
}
function warpFace(out, rect0, P, o) {
  // alanın etkisi kırpıntı kenarına ulaşmasın: çene etki yarıçapı kadar genişlet, kenarda sıfıra indir
  const M = faceMetrics(P), g = Math.ceil(M.fw * 0.36), W0 = out.width, H0 = out.height;
  const x0 = Math.max(0, rect0.x - g), y0 = Math.max(0, rect0.y - g), x1 = Math.min(W0 - 1, rect0.x + rect0.w - 1 + g), y1 = Math.min(H0 - 1, rect0.y + rect0.h - 1 + g);
  const rect = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  const F = faceField(rect, P, o);
  for (let gy = 0; gy < F.h; gy++) for (let gx = 0; gx < F.w; gx++) {
    const e = Math.min(gx, gy, F.w - 1 - gx, F.h - 1 - gy), f = Math.min(1, e / 3), i = gy * F.w + gx;
    F.dx[i] *= f; F.dy[i] *= f;
  }
  const crop = { width: rect.w, height: rect.h, data: new Uint8ClampedArray(rect.w * rect.h * 4) }, W = out.width;
  for (let y = 0; y < rect.h; y++) crop.data.set(out.data.subarray(((rect.y + y) * W + rect.x) * 4, ((rect.y + y) * W + rect.x + rect.w) * 4), y * rect.w * 4);
  const wv = warpField(crop, F);
  for (let y = 0; y < rect.h; y++) out.data.set(wv.data.subarray(y * rect.w * 4, (y + 1) * rect.w * 4), ((rect.y + y) * W + rect.x) * 4);
}
