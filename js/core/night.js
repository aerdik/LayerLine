// Gece stüdyosu çekirdeği: gündüz fotoğrafını geceye çevirme, pencere bulma, ışık yakma.
// Yapay zeka yok: gökyüzü kenardan taşma ile bulunur, pencereler dikdörtgen koyu cam alanlarından önerilir,
// ışıklar fiziksel olarak düşen (mesafenin karesiyle azalan) parıltı + "screen" karışımıyla eklenir.
import { lowBlur, gaussBlur } from './develop.js';
import { seeded, detectWindows, glassMask, maskToB64, kelvinHex } from './windows.js';

const mk = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const lumOf = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const hex = c => { const m = /^#?([0-9a-f]{6})$/i.exec(c || ''); const n = m ? parseInt(m[1], 16) : 0xffcf86; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

export const NIGHT_DEFAULTS = { strength: 80, sky: 85, dusk: 30, stars: 0, glow: 60, lit: 80, temp: 3000, variety: 50, curtains: 35 };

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

// ——— gündüzden geceye: "mavi saat" ışık modeli ———
// Gündüz fotoğrafındaki güneş ışığı (parlak cephe, sert gölge) büyük ölçekte bastırılır, yerine gökten gelen
// soğuk ve yumuşak ortam ışığı konur; doku (tuğla, sıva, yaprak) korunur. Gökyüzü ufukta açık, tepede derin
// lacivert bir gradyana çevrilir, bulut dokusu az da olsa kalır. Hesap doğrusal ışıkta yapılır.
const L8 = new Float32Array(256); for (let i = 0; i < 256; i++) { const v = i / 255; L8[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
const G12 = new Uint8ClampedArray(4097); for (let i = 0; i <= 4096; i++) { const v = i / 4096; G12[i] = Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255); }
const toG = v => G12[v <= 0 ? 0 : v >= 1 ? 4096 : (v * 4096 + 0.5) | 0];
const lin3 = c => c.map(v => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// küçük kopyada gök maskesi, sonra büyüt (büyük fotoğrafta bellek ve süre dostu)
function skyMaskScaled(img, maxSide = 900) {
  const { width: W, height: H } = img; const k = Math.min(1, maxSide / Math.max(W, H));
  if (k >= 1) return skyMask(img);
  const sw = Math.max(1, Math.round(W * k)), sh = Math.max(1, Math.round(H * k)); const sm = mk(sw, sh), d = img.data, q = sm.data;
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const x0 = Math.floor(x / k), x1 = Math.min(W, Math.max(x0 + 1, Math.floor((x + 1) / k))), y0 = Math.floor(y / k), y1 = Math.min(H, Math.max(y0 + 1, Math.floor((y + 1) / k)));
    let r = 0, g = 0, b = 0, n = 0; for (let yy = y0; yy < y1; yy += 2) for (let xx = x0; xx < x1; xx += 2) { const p = (yy * W + xx) * 4; r += d[p]; g += d[p + 1]; b += d[p + 2]; n++; }
    const p = (y * sw + x) * 4; q[p] = r / n; q[p + 1] = g / n; q[p + 2] = b / n; q[p + 3] = 255;
  }
  const s = skyMask(sm);
  return { small: s.mask, sw, sh, k, ratio: s.ratio };
}
function sampleSmall(m, sw, sh, fx, fy) {
  const x = clamp01(fx) * (sw - 1), y = clamp01(fy) * (sh - 1), x0 = Math.min(sw - 2, x | 0), y0 = Math.min(sh - 2, y | 0);
  if (sw < 2 || sh < 2) return m[0];
  const tx = x - x0, ty = y - y0, i = y0 * sw + x0;
  return (m[i] * (1 - tx) + m[i + 1] * tx) * (1 - ty) + (m[i + sw] * (1 - tx) + m[i + sw + 1] * tx) * ty;
}

export function nightGrade(img, o = {}) {
  const s = clamp01((o.strength ?? NIGHT_DEFAULTS.strength) / 100), skyK = clamp01((o.sky ?? NIGHT_DEFAULTS.sky) / 100);
  const dusk = clamp01((o.dusk ?? NIGHT_DEFAULTS.dusk) / 100), stars = clamp01((o.stars ?? 0) / 100);
  const { width: W, height: H, data: d } = img; const S = Math.min(W, H);
  const out = mk(W, H); const q = out.data;
  // gök maskesi
  const sk = skyK > 0 ? skyMaskScaled(img) : null;
  const skyAt = sk ? (sk.small ? (x, y) => sampleSmall(sk.small, sk.sw, sk.sh, (x + 0.5) / W, (y + 0.5) / H) : (x, y) => sk.mask[y * W + x]) : () => 0;
  // ufuk: gökyüzünün en alt sırası (küçük maskeden)
  let skyBottom = 0;
  if (sk) { const m = sk.small || sk.mask, sw = sk.small ? sk.sw : W, sh = sk.small ? sk.sh : H; for (let y = sh - 1; y >= 0 && !skyBottom; y--) for (let x = 0; x < sw; x += 2) if (m[y * sw + x] > 0.5) { skyBottom = (y + 1) / sh * H; break; } }
  skyBottom = Math.max(skyBottom, H * 0.2);
  // doğrusal parlaklık ve büyük ölçekli aydınlatma (güneş + gölge deseni)
  // büyük ölçekli aydınlatma küçük bir ızgarada hesaplanır (tam boy dizi yok: büyük fotoğrafta bellek dostu)
  const rad = Math.max(6, S / 28), f = Math.max(1, Math.floor(rad / 8)), gw = Math.ceil(W / f), gh = Math.ceil(H / f);
  const gs = new Float32Array(gw * gh), gc = new Float32Array(gw * gh);
  for (let y = 0, i = 0; y < H; y++) { const row = ((y / f) | 0) * gw; for (let x = 0; x < W; x++, i++) { const p = i * 4, k = row + ((x / f) | 0); gs[k] += 0.2126 * L8[d[p]] + 0.7152 * L8[d[p + 1]] + 0.0722 * L8[d[p + 2]]; gc[k]++; } }
  for (let k = 0; k < gs.length; k++) gs[k] /= gc[k] || 1;
  const G = gaussBlur(gs, gw, gh, rad / f);
  for (let k = 0; k < G.length; k++) G[k] = Math.log(Math.max(G[k], 1e-5)); // ızgarada logaritma: piksel başına bir log az
  const Bat = (x, y) => {
    const fx = Math.min(gw - 1, Math.max(0, (x + 0.5) / f - 0.5)), fy = Math.min(gh - 1, Math.max(0, (y + 0.5) / f - 0.5));
    if (gw < 2 || gh < 2) return G[0];
    const x0 = Math.min(gw - 2, fx | 0), y0 = Math.min(gh - 2, fy | 0), tx = fx - x0, ty = fy - y0, k = y0 * gw + x0;
    return (G[k] * (1 - tx) + G[k + 1] * tx) * (1 - ty) + (G[k + gw] * (1 - tx) + G[k + gw + 1] * tx) * ty;
  };
  // ortam ışığı: mavi saatte gökten gelen soğuk ışık (parlaklığı 1'e normalize)
  const amb = [0.6, 0.78, 1.15], ambL = 0.2126 * amb[0] + 0.7152 * amb[1] + 0.0722 * amb[2];
  const am = amb.map(v => 1 + (v / ambL - 1) * s);
  // gök renkleri (doğrusal): tepe derin lacivert, ufuk açık mavi; akşam tonu ufka mercan-mor ekler
  const top = lin3([0.035, 0.07, 0.17]), hzB = lin3([0.24, 0.36, 0.56]), hzD = lin3([0.74, 0.46, 0.42]), mid = lin3([0.09, 0.16, 0.33]);
  const desat = 0.45 * s, lexpo = Math.log(0.042), LN4 = Math.log(4); // gece ortam seviyesi
  let rnd = 1234567; const rand = () => (rnd = (rnd * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let y = 0, i = 0; y < H; y++) {
    const t = clamp01(y / skyBottom); // 0 tepe, 1 ufuk
    const tt = t * t;
    const sr = top[0] + (mid[0] - top[0]) * Math.min(1, t * 1.6), sg = top[1] + (mid[1] - top[1]) * Math.min(1, t * 1.6), sb = top[2] + (mid[2] - top[2]) * Math.min(1, t * 1.6);
    const hzw = sstep(0.45, 1, t), hr = hzB[0] + (hzD[0] - hzB[0]) * dusk * sstep(0.6, 1, t), hg = hzB[1] + (hzD[1] - hzB[1]) * dusk * sstep(0.6, 1, t), hb = hzB[2] + (hzD[2] - hzB[2]) * dusk * sstep(0.6, 1, t);
    const gR = sr + (hr - sr) * hzw, gG = sg + (hg - sg) * hzw, gB = sb + (hb - sb) * hzw; void tt;
    for (let x = 0; x < W; x++, i++) {
      const p = i * 4;
      let r = L8[d[p]], g = L8[d[p + 1]], b = L8[d[p + 2]];
      const yl = Math.max(0.2126 * r + 0.7152 * g + 0.0722 * b, 1e-5), lb = Bat(x, y), ly = Math.log(yl);
      // renk oranı (yansıtma) + biraz soluklaştırma
      let cr = r / yl, cg = g / yl, cb = b / yl;
      cr = 1 + (cr - 1) * (1 - desat); cg = 1 + (cg - 1) * (1 - desat); cb = 1 + (cb - 1) * (1 - desat);
      // aydınlatmayı sıkıştır: güneşli cephe ile gölge arasındaki fark ~1/3'e iner, doku kalır (log uzayında)
      const ld = Math.min(LN4, ly - lb);
      const yo = Math.exp(ly * (1 - s) + (lexpo + 0.5 * lb + 0.9 * ld) * s);
      r = cr * yo * am[0]; g = cg * yo * am[1]; b = cb * yo * am[2] + 0.002 * s;
      const a = sk ? Math.min(1, skyAt(x, y) * skyK * 1.18) : 0;
      if (a > 0.004) {
        // bulut dokusu: gökyüzünün yerel farkı hafifçe kalır
        const tex = 1 + (Math.exp(ld) - 1) * 0.35;
        let kr = gR * tex, kg = gG * tex, kb = gB * tex;
        if (stars && t < 0.7 && rand() < 0.0011 * stars) { const st = 0.25 + rand() * 0.55; kr = kg = kb = st; }
        r += (kr - r) * a; g += (kg - g) * a; b += (kb - b) * a;
      }
      q[p] = toG(r); q[p + 1] = toG(g); q[p + 2] = toG(b); q[p + 3] = d[p + 3];
    }
  }
  return out;
}

// ——— pencere önerisi: yeni pencere motoru (windows.js) ———
export function findWindows(img, max = 40) {
  return detectWindows(img, { max }).map(({ x, y, w, h }) => ({ x, y, w, h }));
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
  const q = out.data, dd = dayImg ? dayImg.data : null, glowK = clamp01((o.glow ?? NIGHT_DEFAULTS.glow) / 100);
  const S = Math.min(W, H);
  // doğrusal ışıkta çalışılır: yüzeye vuran ışık yüzeyin rengiyle (gündüz görüntüsünden) çarpılır, böylece
  // beyaz duvar sıcak parlar, koyu çimen az aydınlanır; ışık kaynağının kendisi ve hale ayrıca eklenir.
  const light = (p, cr, cg, cb, e, halo) => { // e: yüzeye vuran ışık, halo: havadaki parıltı (ikisi doğrusal)
    if (e <= 0.0005 && halo <= 0.0005) return;
    const ar = dd ? L8[dd[p]] : 0.35, ag = dd ? L8[dd[p + 1]] : 0.35, ab = dd ? L8[dd[p + 2]] : 0.35;
    q[p] = toG(L8[q[p]] + (ar * e + halo) * cr);
    q[p + 1] = toG(L8[q[p + 1]] + (ag * e + halo) * cg);
    q[p + 2] = toG(L8[q[p + 2]] + (ab * e + halo) * cb);
  };
  for (const L of lights || []) {
    if (!L.on) { if (L.kind === 'window' && o.unlit !== false) darkWindow(q, dd, W, H, L); continue; }
    const I = clamp01((L.intensity ?? 70) / 100), sz = (L.size ?? 50) / 100;
    let [cr, cg, cb] = lin3(hex(L.color));
    const cx = L.x * W, cy = L.y * H;
    // her pencere birebir aynı yanmasın: kimliğe bağlı küçük sıcaklık ve parlaklık farkı (yalnız otomatik önerilenlerde)
    let vary = 1;
    if (L.kind === 'window' && L.auto) {
      const vary0 = (o.variety ?? 50) / 100, rnd = seeded(L.id);
      const u = rnd(), v = rnd();
      vary = 1 - vary0 * 0.5 + vary0 * 0.7 * v; const t = (u - 0.5) * vary0; cg = Math.max(0.05, cg * (1 + t * 0.35)); cb = Math.max(0.01, cb * (1 + t));
    }
    const cl = Math.max(cr, cg, cb) || 1; cr /= cl; cg /= cl; cb /= cl;
    if (L.kind === 'window') { litWindow(q, dd, W, H, L, cr, cg, cb, I * vary, sz, glowK, light, o.curtains ?? 35); continue; }
    // nokta ışıklar: kaynak (parlak çekirdek) + yüzeylere düşen ışık (uzaklıkla azalır) + havada hale
    const base = { lamp: 0.06, street: 0.13, candle: 0.022, pool: 0.14 }[L.kind] || 0.06;
    const R = S * base * (0.35 + 1.3 * sz) * (0.5 + glowK);
    const core = Math.max(1.2, R * (L.kind === 'candle' ? 0.08 : 0.055));
    const down = L.kind === 'street' ? 1.9 : L.kind === 'pool' ? 0.7 : 1.2;
    const ry = R * down, up = L.kind === 'pool' ? R * 0.7 : L.kind === 'street' ? R * 0.55 : R;
    const bx0 = Math.max(0, Math.floor(cx - R)), bx1 = Math.min(W - 1, Math.ceil(cx + R)), by0 = Math.max(0, Math.floor(cy - up)), by1 = Math.min(H - 1, Math.ceil(cy + ry));
    const eK = I * (L.kind === 'pool' ? 1.1 : 1.6), hK = I * 0.18 * (0.5 + glowK), r0 = R * 0.16;
    for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
      const dx = (x - cx) / R, dyv = y >= cy ? (y - cy) / ry : (cy - y) / up;
      const r2 = dx * dx + dyv * dyv; if (r2 >= 1) continue;
      const dc = Math.hypot(x - cx, y - cy), win = (1 - r2) ** 2;
      const e = eK * win / (1 + (dc / r0) ** 2);
      const halo = hK * Math.exp(-(dc * dc) / (R * R * 0.04));
      const p = (y * W + x) * 4;
      light(p, cr, cg, cb, e, halo);
      if (dc < core) { const hot = (1 - dc / core) ** 1.5 * I; const t = hot; q[p] = toG(L8[q[p]] + (1 - L8[q[p]]) * t); q[p + 1] = toG(L8[q[p + 1]] + (0.95 - L8[q[p + 1]]) * t); q[p + 2] = toG(L8[q[p + 2]] + (0.85 - L8[q[p + 2]]) * t); }
    }
  }
  return out;
}


// ——— pencere ışığı (yeni motor) ———
// Camın içi: odanın tavan ışığı (üstte parlak), içerideki eşyanın gölgesi (altta koyu), perde ya da jaluzi;
// kayıt ve çerçeve koyu siluet kalır, kenarına ince ışık vurur; camın üstüne hafif soğuk gök yansıması düşer.
// Dışarı: pencere boşluğunun yan yüzleri ve denizlik parlar, duvara aşağı doğru açılan ışık düşer, havada hafif hale olur.
const STYLES = ['room', 'room', 'curtain', 'blind', 'room', 'curtain'];
export function windowStyle(L, curtains = 35) {
  if (L.style && L.style !== 'auto') return L.style;
  const r = seeded(L.id + 's'); const u = r();
  if (u < curtains / 100 * 0.75) return 'curtain';
  if (u < curtains / 100) return 'blind';
  return STYLES[(r() * 2) | 0] === 'room' ? 'room' : 'room';
}
function winGeom(L, W, H) {
  const ww = Math.max(2, L.w * W), wh = Math.max(2, L.h * H), x0 = L.x * W - ww / 2, y0 = L.y * H - wh / 2;
  const mk2 = windowMask(L);
  const mAt = mk2 ? (x, y) => { const mx = Math.min(mk2.w - 1, Math.max(0, ((x - x0 + 0.5) / ww * mk2.w) | 0)), my = Math.min(mk2.h - 1, Math.max(0, ((y - y0 + 0.5) / wh * mk2.h) | 0)); return mk2.v[my * mk2.w + mx] / 255; } : () => 1;
  return { ww, wh, x0, y0, x1: x0 + ww, y1: y0 + wh, mAt, ix0: Math.max(0, Math.floor(x0)), ix1: Math.min(W, Math.ceil(x0 + ww)), iy0: Math.max(0, Math.floor(y0)), iy1: Math.min(H, Math.ceil(y0 + wh)) };
}
// yanmayan pencere: cam koyu, üstünde gecenin soğuk yansıması
function darkWindow(q, dd, W, H, L) {
  const g = winGeom(L, W, H);
  for (let y = g.iy0; y < g.iy1; y++) for (let x = g.ix0; x < g.ix1; x++) {
    const mw = g.mAt(x, y); if (mw <= 0.01) continue;
    const p = (y * W + x) * 4, vy = (y + 0.5 - g.y0) / g.wh;
    const refl = 0.003 + 0.009 * (1 - vy) ** 2; // üstte gök yansıması
    const a = mw * 0.75;
    const r = L8[q[p]], gg = L8[q[p + 1]], b = L8[q[p + 2]];
    q[p] = toG(r + (r * 0.35 + refl * 0.55 - r) * a); q[p + 1] = toG(gg + (gg * 0.35 + refl * 0.75 - gg) * a); q[p + 2] = toG(b + (b * 0.4 + refl * 1.15 - b) * a);
  }
}
function litWindow(q, dd, W, H, L, cr, cg, cb, Ie, sz, glowK, light, curtains = 35) {
  const g = winGeom(L, W, H), { ww, wh, x0, y0, x1, y1, mAt, ix0, ix1, iy0, iy1 } = g;
  const style = windowStyle(L, L.curtains ?? curtains), rnd = seeded(L.id + 'r');
  // gündüz camın ortalama parlaklığı (çerçeve/kayıt ile camı ayırmak için, maske yoksa)
  let mean = 0, cnt = 0;
  if (dd) for (let y = iy0; y < iy1; y++) for (let x = ix0; x < ix1; x++) { if (mAt(x, y) < 0.5) continue; const p = (y * W + x) * 4; mean += lumOf(dd[p], dd[p + 1], dd[p + 2]) / 255; cnt++; }
  mean = cnt ? mean / cnt : 0.4;
  const hasMask = !!L.m;
  const soft = Math.max(0.8, Math.min(ww, wh) * 0.05);
  // perde rengi: sıcak krem ya da hafif renkli; jaluzi aralığı
  const ct = rnd(), curt = [1, 0.93 - ct * 0.1, 0.8 - ct * 0.15], slat = Math.max(2, wh / (9 + rnd() * 6));
  const fold = 3 + ((rnd() * 4) | 0), phase = rnd() * 6.28;
  const lampX = 0.3 + rnd() * 0.4; // tavan lambası yatayda biraz yana kayabilir
  for (let y = iy0; y < iy1; y++) for (let x = ix0; x < ix1; x++) {
    const mw = mAt(x, y); if (mw <= 0.01) continue;
    const edge = clamp01(Math.min(x + 0.5 - x0, x1 - x - 0.5, y + 0.5 - y0, y1 - y - 0.5) / soft + 0.5);
    const p = (y * W + x) * 4;
    const dl = dd ? lumOf(dd[p], dd[p + 1], dd[p + 2]) / 255 : mean;
    const glass = hasMask ? 1 : clamp01(0.95 + (mean - dl) * 2.6);
    const vy = (y + 0.5 - y0) / wh, vx = (x + 0.5 - x0) / ww;
    let em, tr = cr, tg2 = cg, tb = cb;
    if (style === 'curtain') {
      // ışık perdenin arkasından süzülür: düz, yumuşak, dikey kıvrımlar
      const f = 0.9 + 0.1 * Math.sin(vx * fold * 6.283 + phase);
      em = Ie * 0.95 * f * (0.8 + 0.2 * (1 - vy));
      tr = cr * curt[0]; tg2 = cg * curt[1]; tb = cb * curt[2];
    } else if (style === 'blind') {
      const ph = ((y + 0.5 - y0) % slat) / slat;
      const sl = 0.62 + 0.3 * Math.cos(ph * 6.283) ** 2; // ışık çıtaların arasından, yumuşak geçişle
      em = Ie * 1.0 * sl * (0.65 + 0.35 * (1 - vy));
    } else {
      // oda: tavandaki lamba üstte parlak, aşağıda eşya ve zemin daha koyu; yanlara doğru azalır
      const dx = vx - lampX, top = Math.exp(-(dx * dx) / 0.18) * (1 - vy) ** 1.2;
      const floor = vy > 0.72 ? 0.62 + 0.38 * (1 - (vy - 0.72) / 0.28) : 1;
      const tex = dd ? 0.82 + 0.36 * clamp01(0.5 + (dl - mean) * 1.6) : 1; // içerideki perde/eşya izi
      em = Ie * (0.42 + 0.7 * top) * floor * tex;
    }
    em = Math.min(0.97, em * 1.12);
    // soğuk gök yansıması camın üst kısmında (Fresnel), ışığı az olan camda daha belirgin
    const refl = (0.035 + 0.05 * (1 - vy) ** 3) * (1 - Math.min(1, em * 1.4));
    const a = clamp01(glass * mw * edge);
    const nr = L8[q[p]], ng = L8[q[p + 1]], nb = L8[q[p + 2]];
    q[p] = toG(nr + (em * tr + refl * 0.5 - nr) * a); q[p + 1] = toG(ng + (em * tg2 + refl * 0.7 - ng) * a); q[p + 2] = toG(nb + (em * tb + refl * 1.1 - nb) * a);
  }
  // kayıt ve çerçevenin cama bakan kenarına ince ışık (iç kenar parlaması)
  if (hasMask) for (let y = iy0 + 1; y < iy1 - 1; y++) for (let x = ix0 + 1; x < ix1 - 1; x++) {
    if (mAt(x, y) > 0.5) continue;
    const nb = mAt(x - 1, y) + mAt(x + 1, y) + mAt(x, y - 1) + mAt(x, y + 1); if (nb < 0.5) continue;
    light((y * W + x) * 4, cr, cg, cb, Ie * 0.35, Ie * 0.05);
  }
  // dışarı taşan ışık
  const R = Math.max(ww, wh) * (0.6 + 1.6 * sz) * (0.4 + glowK);
  const down = wh * (0.9 + 2.2 * sz) * (0.4 + glowK);
  const gx0 = Math.max(0, Math.floor(x0 - R)), gx1 = Math.min(W - 1, Math.ceil(x1 + R)), gy0 = Math.max(0, Math.floor(y0 - R * 0.6)), gy1 = Math.min(H - 1, Math.ceil(y1 + down));
  const dim = style === 'curtain' ? 0.85 : style === 'blind' ? 0.7 : 1;
  const spillK = Ie * glowK * 0.38 * dim, haloK = Ie * glowK * 0.1 * dim, hr = Math.max(ww, wh) * 0.45;
  const sillH = Math.max(1.5, wh * 0.06), reveal = Math.max(1.5, Math.min(ww, wh) * 0.07);
  for (let y = gy0; y <= gy1; y++) for (let x = gx0; x <= gx1; x++) {
    const inside = x >= x0 && x < x1 && y >= y0 && y < y1;
    if (inside && mAt(x, y) > 0.5) continue;
    const dx = x < x0 ? x0 - x : x >= x1 ? x - x1 + 1 : 0, dyU = y < y0 ? y0 - y : 0, dyD = y >= y1 ? y - y1 + 1 : 0;
    let e = 0;
    if (dyD > 0) { const sp = ww * 0.45 + dyD * 0.55; e = Math.exp(-dyD / down * 2.2) * Math.exp(-(dx * dx) / (sp * sp)); }
    const d = Math.hypot(dx, dyU + dyD * 0.7);
    e = Math.max(e, Math.exp(-d / (R * 0.35)) * 0.45);
    // pencere boşluğunun yan yüzleri (söve) ve denizlik: pencereye bitişik ince bant güçlü aydınlanır
    if (!inside && d < reveal) e += (1 - d / reveal) * 1.1;
    if (dyD > 0 && dyD < sillH && dx < ww * 0.05) e += 1.4 * (1 - dyD / sillH);
    const halo = Math.exp(-(d * d) / (hr * hr));
    light((y * W + x) * 4, cr, cg, cb, e * spillK, halo * haloK);
  }
}

// tek çağrıda: gece + ışıklar (iş parçacığında çalışır)
export function nightRender(img, o = {}) {
  const n = nightGrade(img, o.grade || {});
  return addLights(n, img, o.lights || [], o.grade || {});
}
// pencereleri bul ve yak: her pencerenin camı çerçeveden ayrılır (kayıtlar koyu kalır),
// gece her oda yanmaz: "lit" oranı kadarı yanar (hangi pencerelerin yanacağı kimliğe bağlı, her açılışta aynı)
export function suggestLights(img, o = {}) {
  const lit = o.lit ?? 80, temp = o.temp ?? 3000;
  const W = img.width, H = img.height;
  const wins = detectWindows(img, { max: o.max ?? 40 });
  const ls = wins.map(r => {
    const box = { x0: Math.round((r.x - r.w / 2) * W), y0: Math.round((r.y - r.h / 2) * H), x1: Math.round((r.x + r.w / 2) * W) - 1, y1: Math.round((r.y + r.h / 2) * H) - 1 };
    const m = maskToB64(glassMask(img, box));
    return makeLight('window', r.x, r.y, { w: r.w, h: r.h, auto: true, m, temp, color: kelvinHex(temp), glass: r.glass });
  });
  if (ls.length < 4 && lit >= 50) { for (const L of ls) L.on = true; return ls; }
  applyLit(ls, lit);
  return ls;
}
// "Yanan pencere oranı" kaydırıcısı: otomatik bulunan pencerelerden hangilerinin yanacağı (her pencerenin kendi sabit zarı)
// Oran tam tutturulur (12 pencerede %80 → 10 yanık): her pencere kendi zarına göre sıralanır, en yüksekler yanar.
// Oran artınca yanan pencere sönmez, yalnız yenileri yanar. Oran 0'dan büyükse en az biri yanar.
export function applyLit(lights, lit) {
  const auto = lights.filter(L => L.kind === 'window' && L.auto);
  if (!auto.length) return lights;
  const k = lit > 0 ? Math.max(1, Math.round(auto.length * lit / 100)) : 0;
  const rank = auto.map(L => [seeded(L.id + 'on')(), L]).sort((a, b) => b[0] - a[0]);
  rank.forEach(([, L], i) => { L.on = i < k; });
  return lights;
}
// pencere ışığının sıcaklığı (Kelvin): renk de buna göre ayarlanır
export function setTemp(L, K) { L.temp = Math.round(K); L.color = kelvinHex(K); return L; }
export const WINDOW_STYLES = [
  { id: 'auto', label: 'Karışık' }, { id: 'room', label: 'Oda' }, { id: 'curtain', label: 'Perde' }, { id: 'blind', label: 'Jaluzi' },
];
