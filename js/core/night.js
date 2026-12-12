// Gece stüdyosu çekirdeği: gündüz fotoğrafını geceye çevirme, pencere bulma, ışık yakma.
// Yapay zeka yok: gökyüzü kenardan taşma ile bulunur, pencereler dikdörtgen koyu cam alanlarından önerilir,
// ışıklar fiziksel olarak düşen (mesafenin karesiyle azalan) parıltı + "screen" karışımıyla eklenir.
import { lowBlur } from './develop.js';

const mk = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const lumOf = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const hex = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); const n = m ? parseInt(m[1], 16) : 0xffcf86; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

export const NIGHT_DEFAULTS = { strength: 80, sky: 85, dusk: 30, stars: 0, glow: 60 };

export const LIGHT_KINDS = [
  { id: 'window', label: 'Pencere', color: '#ffc97a', intensity: 80, size: 50, hint: 'Pencerenin içi yanar, çevresine ışık taşar' },
  { id: 'lamp', label: 'Lamba', color: '#ffd39a', intensity: 75, size: 40, hint: 'Avize, aplik, bahçe lambası' },
  { id: 'street', label: 'Sokak lambası', color: '#ffb366', intensity: 85, size: 70, hint: 'Turuncu sokak ışığı, aşağıya doğru yayılır' },
  { id: 'candle', label: 'Mum', color: '#ff9a3c', intensity: 70, size: 15, hint: 'Küçük, sıcak, titrek ışık' },
  { id: 'pool', label: 'Havuz', color: '#5fd4ff', intensity: 70, size: 60, hint: 'Havuz içi mavi ışık' },
];
export const kindOf = id => LIGHT_KINDS.find(k => k.id === id) || LIGHT_KINDS[1];

let seq = 0;
export function makeLight(kind, x, y, extra = {}) {
  const k = kindOf(kind);
  const L = { id: 'l' + Date.now().toString(36) + (seq++), kind: k.id, x, y, on: true, intensity: k.intensity, size: k.size, color: k.color, ...extra };
  if (k.id === 'window' && !L.w) { L.w = 0.07; L.h = 0.09; }
  return L;
}

// ——— gökyüzü maskesi: üst kenardan başlayan aydınlık, mavimsi/griye yakın bölge ———
export function skyMask(img) {
  const { width: W, height: H, data: d } = img; const N = W * H;
  const cand = new Uint8Array(N);
  for (let i = 0, p = 0; i < N; i++, p += 4) {
    const r = d[p] / 255, g = d[p + 1] / 255, b = d[p + 2] / 255, y = (i / W) | 0;
    const l = lumOf(r, g, b), mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0;
    if (y < H * 0.8 && l > 0.42 && b >= r - 0.03 && (sat < 0.55 || b > g)) cand[i] = 1;
  }
  // üst kenardan taşma (4 komşu); renk sıçramasını engellemek için komşu farkı sınırı
  const m = new Uint8Array(N), st = new Int32Array(N); let sp = 0;
  for (let x = 0; x < W; x++) if (cand[x]) { m[x] = 1; st[sp++] = x; }
  const near = (a, b) => { const pa = a * 4, pb = b * 4; return Math.abs(d[pa] - d[pb]) + Math.abs(d[pa + 1] - d[pb + 1]) + Math.abs(d[pa + 2] - d[pb + 2]) < 60; };
  while (sp) {
    const i = st[--sp], x = i % W;
    const nb = [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W];
    for (const j of nb) if (j >= 0 && j < N && !m[j] && cand[j] && near(i, j)) { m[j] = 1; st[sp++] = j; }
  }
  // yumuşak kenar
  const f = new Float32Array(N); for (let i = 0; i < N; i++) f[i] = m[i];
  const soft = lowBlur(f, W, H, Math.max(2, Math.min(W, H) / 160));
  let count = 0; for (let i = 0; i < N; i++) { soft[i] = clamp01(soft[i] * 1.15); if (m[i]) count++; }
  return { mask: soft, ratio: count / N };
}

// ——— gündüzden geceye renk dönüşümü ———
export function nightGrade(img, o = {}) {
  const s = clamp01((o.strength ?? NIGHT_DEFAULTS.strength) / 100), skyK = clamp01((o.sky ?? NIGHT_DEFAULTS.sky) / 100);
  const dusk = clamp01((o.dusk ?? NIGHT_DEFAULTS.dusk) / 100), stars = clamp01((o.stars ?? 0) / 100);
  const { width: W, height: H, data: d } = img; const N = W * H;
  const out = mk(W, H); const q = out.data;
  const { mask } = skyK > 0 ? skyMask(img) : { mask: null };
  // gökyüzü renkleri: tepede derin lacivert, ufukta (akşam tonu arttıkça) mor-turuncu
  const top = [0.02, 0.035, 0.09], hzBlue = [0.10, 0.17, 0.33], hzDusk = [0.42, 0.22, 0.30];
  const hz = hzBlue.map((v, k) => v + (hzDusk[k] - v) * dusk);
  // kesin "ufuk" yüksekliği: maskenin en alt sıraları
  let skyBottom = 0; if (mask) for (let y = H - 1; y >= 0 && !skyBottom; y--) for (let x = 0; x < W; x += 4) if (mask[y * W + x] > 0.5) { skyBottom = y; break; }
  skyBottom = Math.max(skyBottom, H * 0.2);
  const tint = [1 - 0.42 * s, 1 - 0.25 * s, 1 + 0.08 * s], gam = 1 + 0.9 * s, gain = 1 - 0.5 * s, desat = 0.45 * s;
  let rnd = 1234567; const rand = () => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0, p = 0; i < N; i++, p += 4) {
    let r = d[p] / 255, g = d[p + 1] / 255, b = d[p + 2] / 255;
    const l = lumOf(r, g, b);
    r = r + (l - r) * desat; g = g + (l - g) * desat; b = b + (l - b) * desat;
    const nl = Math.pow(l, gam) * gain, k = l > 1e-4 ? nl / l : 0;
    r = clamp01(r * k * tint[0]); g = clamp01(g * k * tint[1]); b = clamp01(b * k * tint[2] + 0.012 * s);
    if (mask && mask[i] > 0.01) {
      const y = (i / W) | 0, t = clamp01(y / skyBottom), a = mask[i] * skyK;
      // bulut dokusu az da olsa kalsın
      const tex = (l - 0.7) * 0.12;
      let sr = top[0] + (hz[0] - top[0]) * t * t + tex, sg = top[1] + (hz[1] - top[1]) * t * t + tex, sb = top[2] + (hz[2] - top[2]) * t * t + tex;
      if (stars && t < 0.75 && rand() < 0.0009 * stars) { const st = 0.55 + rand() * 0.45; sr = sg = sb = st; }
      r = r + (sr - r) * a; g = g + (sg - g) * a; b = b + (sb - b) * a;
    }
    q[p] = r * 255 + 0.5; q[p + 1] = g * 255 + 0.5; q[p + 2] = b * 255 + 0.5; q[p + 3] = d[p + 3];
  }
  return out;
}

// ——— pencere önerisi: çevresinden koyu, dolu dikdörtgen bölgeler ———
export function findWindows(img, max = 30) {
  const { width: W, height: H, data: d } = img; const N = W * H;
  const Y = new Float32Array(N); for (let i = 0, p = 0; i < N; i++, p += 4) Y[i] = lumOf(d[p], d[p + 1], d[p + 2]) / 255;
  const local = lowBlur(Y, W, H, Math.max(6, Math.min(W, H) / 22));
  const { mask: sky } = skyMask(img);
  const c = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (sky[i] < 0.3 && Y[i] < local[i] - 0.07) c[i] = 1;
  const lab = new Int32Array(N), st = new Int32Array(N); const comps = []; let n = 0;
  const minA = (Math.min(W, H) / 60) ** 2, maxA = N / 18;
  for (let s0 = 0; s0 < N; s0++) {
    if (!c[s0] || lab[s0]) continue;
    n++; let sp = 0; st[sp++] = s0; lab[s0] = n;
    let cnt = 0, x0 = W, y0 = H, x1 = 0, y1 = 0, dark = 0;
    while (sp) {
      const i = st[--sp], x = i % W, y = (i / W) | 0; cnt++; dark += local[i] - Y[i];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && c[i - 1] && !lab[i - 1]) { lab[i - 1] = n; st[sp++] = i - 1; }
      if (x < W - 1 && c[i + 1] && !lab[i + 1]) { lab[i + 1] = n; st[sp++] = i + 1; }
      if (y > 0 && c[i - W] && !lab[i - W]) { lab[i - W] = n; st[sp++] = i - W; }
      if (y < H - 1 && c[i + W] && !lab[i + W]) { lab[i + W] = n; st[sp++] = i + W; }
    }
    if (cnt >= minA / 6) comps.push({ x0, y0, x1, y1, cnt, dark });
  }
  // kayıtlarla (çerçeve çıtaları) bölünmüş camları tek pencerede birleştir
  if (comps.length > 500) { comps.sort((a, b) => b.cnt - a.cnt); comps.length = 500; }
  const gap = Math.max(2, Math.round(Math.min(W, H) / 70));
  let merged = true;
  while (merged) {
    merged = false;
    for (let i = 0; i < comps.length && !merged; i++) for (let j = i + 1; j < comps.length; j++) {
      const a = comps[i], b = comps[j];
      if (a.x0 - gap > b.x1 || b.x0 - gap > a.x1 || a.y0 - gap > b.y1 || b.y0 - gap > a.y1) continue;
      const u = { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), cnt: a.cnt + b.cnt, dark: a.dark + b.dark };
      if (u.cnt / ((u.x1 - u.x0 + 1) * (u.y1 - u.y0 + 1)) < 0.6) continue;
      comps[i] = u; comps.splice(j, 1); merged = true; break;
    }
  }
  const out = [];
  for (const k of comps) {
    const bw = k.x1 - k.x0 + 1, bh = k.y1 - k.y0 + 1, area = bw * bh, fill = k.cnt / area, asp = bw / bh;
    if (area < minA || area > maxA || fill < 0.55 || asp < 0.22 || asp > 4.5) continue;
    out.push({ x: (k.x0 + bw / 2) / W, y: (k.y0 + bh / 2) / H, w: bw / W, h: bh / H, score: fill * (k.dark / k.cnt) * Math.sqrt(area) });
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, max).map(({ score, ...r }) => r);
}

// ——— ışıkları ekle (screen karışımı; ışık yalnızca etki alanında hesaplanır) ———
// pencere maskesi: { w, h, b64 } → çözülmüş hali bir kere hesaplanır
const maskCache = new Map();
export function windowMask(L) {
  const m = L && L.m; if (!m || !m.b64 || !m.w || !m.h) return null;
  const key = m.w + 'x' + m.h + ':' + m.b64;
  let v = maskCache.get(key);
  if (!v) {
    try { const s = atob(m.b64); v = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) v[i] = s.charCodeAt(i); } catch { return null; }
    if (v.length !== m.w * m.h) return null;
    if (maskCache.size > 200) maskCache.clear();
    maskCache.set(key, v);
  }
  return { w: m.w, h: m.h, v };
}
export function addLights(nightImg, dayImg, lights, o = {}) {
  const W = nightImg.width, H = nightImg.height; const out = mk(W, H); out.data.set(nightImg.data);
  const q = out.data, dd = dayImg ? dayImg.data : null, glowK = (o.glow ?? NIGHT_DEFAULTS.glow) / 100;
  const S = Math.min(W, H);
  const screen = (p, cr, cg, cb, a) => {
    if (a <= 0.002) return;
    q[p] = 255 - (255 - q[p]) * (1 - clamp01(cr * a));
    q[p + 1] = 255 - (255 - q[p + 1]) * (1 - clamp01(cg * a));
    q[p + 2] = 255 - (255 - q[p + 2]) * (1 - clamp01(cb * a));
  };
  for (const L of lights || []) {
    if (!L.on) continue;
    const [cr, cg, cb] = hex(L.color), I = clamp01((L.intensity ?? 70) / 100), sz = (L.size ?? 50) / 100;
    const cx = L.x * W, cy = L.y * H;
    if (L.kind === 'window') {
      const ww = Math.max(2, L.w * W), wh = Math.max(2, L.h * H), x0 = Math.round(cx - ww / 2), y0 = Math.round(cy - wh / 2);
      // modelle seçilmiş pencerenin gerçek şekli (varsa): dikdörtgenin içinde yalnız cam yanar
      const mk2 = windowMask(L), mAt = mk2 ? (x, y) => { const mx = Math.min(mk2.w - 1, Math.max(0, ((x - x0 + 0.5) / ww * mk2.w) | 0)), my = Math.min(mk2.h - 1, Math.max(0, ((y - y0 + 0.5) / wh * mk2.h) | 0)); return mk2.v[my * mk2.w + mx] / 255; } : () => 1;
      // camın içi: gündüz koyu olan yerler (cam) yanar, açık olan (çerçeve, perde kenarı) silüet kalır
      let mean = 0, cnt = 0;
      if (dd) for (let y = Math.max(0, y0); y < Math.min(H, y0 + wh); y++) for (let x = Math.max(0, x0); x < Math.min(W, x0 + ww); x++) { const mw = mAt(x, y); if (mw < 0.5) continue; const p = (y * W + x) * 4; mean += lumOf(dd[p], dd[p + 1], dd[p + 2]) / 255; cnt++; }
      mean = cnt ? mean / cnt : 0.5;
      for (let y = Math.max(0, y0); y < Math.min(H, y0 + wh); y++) for (let x = Math.max(0, x0); x < Math.min(W, x0 + ww); x++) {
        const p = (y * W + x) * 4, mw = mAt(x, y);
        if (mw < 1) screen(p, cr, cg, cb, (1 - mw) * 0.55 * I * glowK * 1.4); // şeklin dışı: taşan ışık
        if (mw <= 0.01) continue;
        const dl = dd ? lumOf(dd[p], dd[p + 1], dd[p + 2]) / 255 : mean;
        const glass = clamp01(0.92 + (mean - dl) * 2.4);
        // içeride biraz derinlik: alt-orta daha sıcak ve parlak
        const vy = (y - y0) / wh, vx = Math.abs((x - x0) / ww - 0.5) * 2, depth = 0.88 + 0.12 * vy - 0.1 * vx * vx;
        const a = clamp01(I * 1.18 * glass * depth) * mw;
        const tr = 0.18 + cr * 0.82, tg = 0.12 + cg * 0.82, tb = 0.05 + cb * 0.78;
        q[p] = q[p] + (tr * 255 - q[p]) * a; q[p + 1] = q[p + 1] + (tg * 255 - q[p + 1]) * a; q[p + 2] = q[p + 2] + (tb * 255 - q[p + 2]) * a;
      }
      // dışarı taşan ışık
      const R = Math.max(ww, wh) * (0.5 + 1.2 * sz) * (0.4 + glowK);
      const gx0 = Math.max(0, Math.floor(x0 - R)), gx1 = Math.min(W - 1, Math.ceil(x0 + ww + R)), gy0 = Math.max(0, Math.floor(y0 - R)), gy1 = Math.min(H - 1, Math.ceil(y0 + wh + R * 1.4));
      for (let y = gy0; y <= gy1; y++) for (let x = gx0; x <= gx1; x++) {
        const dx = x < x0 ? x0 - x : x > x0 + ww ? x - x0 - ww : 0, dyr = y < y0 ? y0 - y : y > y0 + wh ? (y - y0 - wh) / 1.4 : 0;
        if (!dx && !dyr) continue;
        const dist = Math.hypot(dx, dyr) / R; if (dist >= 1) continue;
        const f = (1 - dist) ** 2 * 0.55 * I * glowK * 1.4;
        screen((y * W + x) * 4, cr, cg, cb, f);
      }
      continue;
    }
    // nokta ışıklar
    const base = { lamp: 0.06, street: 0.12, candle: 0.022, pool: 0.14 }[L.kind] || 0.06;
    const R = S * base * (0.35 + 1.3 * sz) * (0.5 + glowK);
    const core = R * (L.kind === 'candle' ? 0.08 : 0.06);
    const down = L.kind === 'street' ? 1.8 : L.kind === 'pool' ? 0.7 : 1.15; // sokak ışığı aşağı yayılır
    const ry = R * down, x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(W - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R * (L.kind === 'pool' ? 0.7 : 1))), y1 = Math.min(H - 1, Math.ceil(cy + ry));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = (x - cx) / R, dyv = y >= cy ? (y - cy) / ry : (cy - y) / (L.kind === 'pool' ? R * 0.7 : R);
      const r2 = dx * dx + dyv * dyv; if (r2 >= 1) continue;
      const fall = (1 - Math.sqrt(r2)) ** 2 / (1 + r2 * 6);
      const dc = Math.hypot(x - cx, y - cy);
      const hot = dc < core ? 1 - dc / core : 0;
      const p = (y * W + x) * 4;
      screen(p, cr, cg, cb, I * fall * 1.1);
      if (hot) screen(p, 1, 0.97, 0.9, hot * I);
    }
  }
  return out;
}

// tek çağrıda: gece + ışıklar (iş parçacığında çalışır)
export function nightRender(img, o = {}) {
  const n = nightGrade(img, o.grade || {});
  return addLights(n, img, o.lights || [], o.grade || {});
}
export function suggestLights(img) {
  return findWindows(img).map(r => makeLight('window', r.x, r.y, { w: r.w * 1.02, h: r.h * 1.02, auto: true }));
}
