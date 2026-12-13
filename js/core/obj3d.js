// 3D nesne katmanı (yazı, logo, hazır şekil): saf veri ve geometri hazırlığı.
// Bu dosya tarayıcısız çalışır (birim testleri için): varsayılanlar, malzeme/ışık/hazır ayar listeleri,
// parametre özeti (hash), yol komutlarından (M L Q C Z) dış çizgi + delik ayrımı, hazır şekil yolları,
// logo görüntüsünden maske. Çizim (WebGL) obj3dgl.js'te, tuvale bağlantı obj3dhook.js'te.
import { uid, clone } from './util.js';
import { lineToCmds, lineAdvance } from './glyphs.js';

export const O3_VERSION = 1;

// ——— Malzemeler (PBR: pürüzlülük, metallik, cila, geçirgenlik) ———
// color: null ise kullanıcının rengi korunur; verilirse malzemenin kendi rengi gelir (altın, krom…)
export const MATERIALS = [
  { id: 'mat', label: 'Mat', note: 'Işığı yumuşak dağıtır', color: null, rough: 0.82, metal: 0, clear: 0 },
  { id: 'plastik', label: 'Parlak plastik', note: 'Oyuncak gibi parlak', color: null, rough: 0.28, metal: 0, clear: 0.8 },
  { id: 'metal', label: 'Metal', note: 'Fırçalanmış metal', color: '#b9bec6', rough: 0.38, metal: 1, clear: 0 },
  { id: 'krom', label: 'Krom', note: 'Ayna gibi parlak', color: '#e9edf2', rough: 0.06, metal: 1, clear: 0 },
  { id: 'altin', label: 'Altın', note: 'Parlak altın', color: '#f2c25b', rough: 0.2, metal: 1, clear: 0.3 },
  { id: 'gulaltin', label: 'Gül altını', note: 'Pembe altın', color: '#eaa58c', rough: 0.24, metal: 1, clear: 0.3 },
  { id: 'cam', label: 'Cam', note: 'Şeffaf, kenarları parlak', color: '#cfe9ff', rough: 0.04, metal: 0, clear: 1, glass: 0.18 },
  { id: 'buzlu', label: 'Buzlu cam', note: 'Yarı şeffaf, yumuşak', color: '#eef4f8', rough: 0.45, metal: 0, clear: 0.4, glass: 0.55 },
  { id: 'neon', label: 'Neon', note: 'Kendi ışığını verir', color: null, rough: 0.4, metal: 0, clear: 0, glow: 1 },
  { id: 'mermer', label: 'Mermer', note: 'Beyaz damarlı taş', color: '#f1efea', rough: 0.3, metal: 0, clear: 0.5, tex: 'mermer' },
  { id: 'ahsap', label: 'Ahşap', note: 'Ceviz damarlı', color: '#9a6236', rough: 0.6, metal: 0, clear: 0.15, tex: 'ahsap' },
];
export const materialById = id => MATERIALS.find(m => m.id === id) || MATERIALS[0];

// ——— Işık düzenleri ———
export const LIGHTS = [
  { id: 'studio', label: 'Stüdyo', note: 'Dengeli ana + dolgu + arka ışık', key: 2.6, fill: 0.9, rim: 1.6, amb: 0.25, env: 1, warm: '#ffffff', cool: '#ffffff' },
  { id: 'soft', label: 'Yumuşak', note: 'Gölgesiz, her yer aydınlık', key: 1.3, fill: 1.2, rim: 0.8, amb: 0.55, env: 1.25, warm: '#ffffff', cool: '#ffffff' },
  { id: 'drama', label: 'Dramatik', note: 'Yandan sert ışık, derin gölge', key: 4, fill: 0.15, rim: 2.2, amb: 0.06, env: 0.55, warm: '#fff4e6', cool: '#cfe0ff' },
  { id: 'sunset', label: 'Gün batımı', note: 'Sıcak ana ışık, mavi dolgu', key: 3, fill: 0.8, rim: 1.8, amb: 0.2, env: 0.8, warm: '#ffb36b', cool: '#7fa8ff' },
  { id: 'night', label: 'Gece', note: 'Karanlık, renkli kenar ışıkları', key: 1.2, fill: 0.3, rim: 3, amb: 0.08, env: 0.35, warm: '#ff4fd8', cool: '#33d6ff' },
  { id: 'top', label: 'Tepeden', note: 'Vitrin ışığı gibi yukarıdan', key: 3, fill: 0.5, rim: 1, amb: 0.2, env: 0.9, warm: '#ffffff', cool: '#ffffff' },
];
export const lightById = id => LIGHTS.find(l => l.id === id) || LIGHTS[0];

// ——— Hazır şekiller ———
export const SHAPES3D = [
  { id: 'rect', label: 'Kutu' },
  { id: 'rbox', label: 'Yuvarlak kutu' },
  { id: 'circle', label: 'Daire (para)' },
  { id: 'star', label: 'Yıldız' },
  { id: 'heart', label: 'Kalp' },
  { id: 'badge', label: 'Rozet' },
  { id: 'arrow', label: 'Ok' },
  { id: 'ring', label: 'Halka' },
  { id: 'sphere', label: 'Küre', solid: true },
  { id: 'cylinder', label: 'Silindir', solid: true },
];
export const isSolidShape = id => !!SHAPES3D.find(s => s.id === id && s.solid);

export const SHADOW_MODES = [
  { id: 'floor', label: 'Zemine' },
  { id: 'wall', label: 'Arkaya (duvar)' },
];

export const DEFAULT_O3 = {
  v: O3_VERSION,
  src: { kind: 'text', text: '3D YAZI', font: 'Montserrat', weight: 800, tracking: 0, lineHeight: 1.05, shape: 'star', assetId: null, detail: 60 },
  depth: 0.35,                              // derinlik (nesne yüksekliğine oran)
  bevel: { on: true, size: 0.45, seg: 4 }, // pah: kenar yuvarlatma
  rot: { x: -14, y: 24, z: 0 },             // derece
  fov: 32,                                  // perspektif (küçük = düz, büyük = derin)
  mat: { preset: 'altin', color: '#f2c25b', side: '', rough: 0.2, metal: 1, clear: 0.3 },
  light: { preset: 'studio', angle: 35, elev: 42, power: 1, env: 1 },
  shadow: { on: true, mode: 'floor', soft: 0.5, opacity: 0.45 },
};

// Eksik alanları varsayılanla doldur (eski kayıtlar, kısmi hazır ayar)
export function normalizeO3(o = {}) {
  const d = clone(DEFAULT_O3);
  const out = { ...d, ...(o || {}) };
  for (const k of ['src', 'bevel', 'rot', 'mat', 'light', 'shadow']) out[k] = { ...d[k], ...((o && o[k]) || {}) };
  out.v = O3_VERSION;
  out.depth = num(out.depth, 0, 3, d.depth);
  out.fov = num(out.fov, 1, 90, d.fov);
  for (const a of ['x', 'y', 'z']) out.rot[a] = num(out.rot[a], -720, 720, 0);
  out.bevel.size = num(out.bevel.size, 0, 1, d.bevel.size);
  out.bevel.seg = Math.round(num(out.bevel.seg, 1, 10, d.bevel.seg));
  return out;
}
const num = (v, a, b, def) => { v = Number(v); return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : def; };

// ——— Hazır ayarlar (tek dokunuş) ———
export const PRESETS3D = [
  { id: 'altin-logo', label: 'Altın logo', src: 'logo', o: { mat: { preset: 'altin' }, light: { preset: 'studio', angle: 35, elev: 42 }, depth: 0.22, bevel: { on: true, size: 0.55, seg: 5 }, rot: { x: -12, y: 22, z: 0 }, shadow: { on: true, mode: 'floor', soft: 0.6, opacity: 0.4 } } },
  { id: 'krom-yazi', label: 'Krom yazı', src: 'text', o: { mat: { preset: 'krom' }, light: { preset: 'studio', angle: -30, elev: 50 }, depth: 0.3, bevel: { on: true, size: 0.6, seg: 5 }, rot: { x: -10, y: -18, z: 0 }, shadow: { on: true, mode: 'floor', soft: 0.5, opacity: 0.45 } } },
  { id: 'neon-tabela', label: 'Neon tabela', src: 'text', o: { mat: { preset: 'neon', color: '#ff3fb4' }, light: { preset: 'night', angle: 20, elev: 30 }, depth: 0.12, bevel: { on: true, size: 0.9, seg: 6 }, rot: { x: 0, y: 0, z: 0 }, shadow: { on: false } } },
  { id: 'cam-rozet', label: 'Cam rozet', src: 'shape', shape: 'badge', o: { mat: { preset: 'cam' }, light: { preset: 'studio', angle: 40, elev: 55 }, depth: 0.16, bevel: { on: true, size: 1, seg: 6 }, rot: { x: -16, y: 20, z: 0 }, shadow: { on: true, mode: 'wall', soft: 0.7, opacity: 0.3 } } },
  { id: 'gul-yazi', label: 'Gül altını yazı', src: 'text', o: { mat: { preset: 'gulaltin' }, light: { preset: 'soft', angle: 30, elev: 40 }, depth: 0.25, bevel: { on: true, size: 0.6, seg: 5 }, rot: { x: -8, y: 16, z: 0 }, shadow: { on: true, mode: 'wall', soft: 0.75, opacity: 0.3 } } },
  { id: 'plastik-yazi', label: 'Renkli plastik', src: 'text', o: { mat: { preset: 'plastik', color: '#2f7bff' }, light: { preset: 'studio', angle: 30, elev: 45 }, depth: 0.45, bevel: { on: true, size: 0.8, seg: 6 }, rot: { x: -18, y: 26, z: 0 }, shadow: { on: true, mode: 'floor', soft: 0.55, opacity: 0.4 } } },
  { id: 'mermer-yazi', label: 'Mermer yazı', src: 'text', o: { mat: { preset: 'mermer' }, light: { preset: 'top', angle: 25, elev: 60 }, depth: 0.4, bevel: { on: true, size: 0.35, seg: 3 }, rot: { x: -12, y: 20, z: 0 }, shadow: { on: true, mode: 'floor', soft: 0.5, opacity: 0.45 } } },
  { id: 'ahsap-tabela', label: 'Ahşap tabela', src: 'text', o: { mat: { preset: 'ahsap' }, light: { preset: 'sunset', angle: 40, elev: 35 }, depth: 0.35, bevel: { on: true, size: 0.3, seg: 3 }, rot: { x: -8, y: -20, z: 0 }, shadow: { on: true, mode: 'wall', soft: 0.6, opacity: 0.35 } } },
  { id: 'buzlu-yazi', label: 'Buzlu cam yazı', src: 'text', o: { mat: { preset: 'buzlu' }, light: { preset: 'soft', angle: 30, elev: 45 }, depth: 0.3, bevel: { on: true, size: 0.8, seg: 6 }, rot: { x: -10, y: 18, z: 0 }, shadow: { on: true, mode: 'wall', soft: 0.8, opacity: 0.25 } } },
  { id: 'mat-minimal', label: 'Mat minimal', src: 'text', o: { mat: { preset: 'mat', color: '#f4f1ea' }, light: { preset: 'drama', angle: 60, elev: 35 }, depth: 0.3, bevel: { on: true, size: 0.25, seg: 3 }, rot: { x: -6, y: 30, z: 0 }, shadow: { on: true, mode: 'floor', soft: 0.4, opacity: 0.5 } } },
  { id: 'altin-yildiz', label: 'Altın yıldız', src: 'shape', shape: 'star', o: { mat: { preset: 'altin' }, light: { preset: 'studio', angle: 35, elev: 45 }, depth: 0.25, bevel: { on: true, size: 0.7, seg: 5 }, rot: { x: -15, y: 25, z: 8 }, shadow: { on: true, mode: 'floor', soft: 0.6, opacity: 0.4 } } },
  { id: 'krom-kalp', label: 'Krom kalp', src: 'shape', shape: 'heart', o: { mat: { preset: 'krom' }, light: { preset: 'studio', angle: -35, elev: 45 }, depth: 0.35, bevel: { on: true, size: 1, seg: 8 }, rot: { x: -10, y: 22, z: 0 }, shadow: { on: true, mode: 'floor', soft: 0.6, opacity: 0.4 } } },
];
export const presetById = id => PRESETS3D.find(p => p.id === id) || null;

// Malzeme seçilince: rengi malzemenin kendi rengi (varsa) ya da mevcut renk
export function applyMaterial(o3, id, keepColor = null) {
  const m = materialById(id);
  const color = keepColor || m.color || o3.mat.color || '#f2c25b';
  return { ...o3, mat: { preset: m.id, color, side: '', rough: m.rough, metal: m.metal, clear: m.clear } };
}
// Hazır ayarı uygula: kaynak (yazı/logo) korunur, görünüm değişir
export function applyPreset(o3, id, { logoAssetId = null } = {}) {
  const p = presetById(id); if (!p) return o3;
  let o = normalizeO3({ ...o3, ...clone(p.o), mat: o3.mat, light: { ...o3.light, ...(p.o.light || {}) }, shadow: { ...o3.shadow, ...(p.o.shadow || {}) } });
  o = applyMaterial(o, p.o.mat.preset, p.o.mat.color || null);
  if (p.src === 'shape' && o3.src.kind !== 'logo') o.src = { ...o.src, kind: 'shape', shape: p.shape };
  if (p.src === 'logo' && logoAssetId) o.src = { ...o.src, kind: 'logo', assetId: logoAssetId };
  return o;
}

// ——— Katman ———
export function createObj3DLayer(doc, { o3 = {}, x, y, w, h, name } = {}) {
  const o = normalizeO3(o3);
  const m = Math.min(doc.w, doc.h);
  const L = {
    id: uid('ly'), type: 'obj3d', name: name || nameFor(o),
    x: x ?? doc.w / 2, y: y ?? doc.h / 2, w: w || Math.round(m * 0.7), h: h || Math.round(m * 0.25),
    rot: 0, opacity: 1, blend: 'normal', visible: true, locked: false, flipX: false, flipY: false, effects: [],
    o3: o,
  };
  if (o.src.kind === 'logo' && o.src.assetId) L.assetId = o.src.assetId; // varlık yüklensin, yedeğe girsin
  return L;
}
export function nameFor(o) {
  const s = o.src || {};
  if (s.kind === 'text') return '3D: ' + (String(s.text || 'Yazı').replace(/\s+/g, ' ').trim().slice(0, 20) || 'Yazı');
  if (s.kind === 'logo') return '3D logo';
  return '3D ' + ((SHAPES3D.find(x => x.id === s.shape) || SHAPES3D[0]).label.toLocaleLowerCase('tr-TR'));
}
// Katmanın boyunu nesnenin ön görünüş oranına uydur (genişlik sabit)
export function fitBoxToAspect(L, aspect, { maxW = null, maxH = null } = {}) {
  if (!(aspect > 0)) return L;
  const area = Math.abs(L.w * L.h);
  let w = Math.sqrt(area * aspect), h = w / aspect;
  if (maxW && w > maxW) { w = maxW; h = w / aspect; }
  if (maxH && h > maxH) { h = maxH; w = h * aspect; }
  L.w = Math.round(w); L.h = Math.round(h);
  return L;
}

// ——— Özet (hash): aynı ayar = aynı önbellek ———
export function stableStr(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
  if (Array.isArray(v)) return '[' + v.map(stableStr).join(',') + ']';
  return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + stableStr(v[k])).join(',') + '}';
}
export function hashStr(s) {
  let h = 0x811c9dc5; // FNV-1a 32
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
export const hashO3 = o3 => hashStr(stableStr(normalizeO3(o3)));
// Geometriyi etkileyen kısım (malzeme, ışık, açı değişince geometri yeniden kurulmaz)
export function geomKey(o3) {
  const o = normalizeO3(o3), s = o.src;
  const src = s.kind === 'text' ? { k: 't', t: s.text, f: s.font, w: s.weight, tr: s.tracking, lh: s.lineHeight }
    : s.kind === 'logo' ? { k: 'l', a: s.assetId, d: s.detail } : { k: 's', s: s.shape };
  return hashStr(stableStr({ src, d: o.depth, b: o.bevel.on ? [o.bevel.size, o.bevel.seg] : 0 }));
}
// Kaynak yolun anahtarı (yazı tipi / logo / şekil): derinlik değişse de yol aynı
export function srcKey(o3) {
  const s = normalizeO3(o3).src;
  return hashStr(stableStr(s.kind === 'text' ? [s.text, s.font, s.weight, s.tracking, s.lineHeight] : s.kind === 'logo' ? [s.assetId, s.detail] : [s.shape]));
}
// Çizim anahtarı: tüm ayarlar + katman kutusu + piksel boyu
export const renderKey = (L, px, extra = '') => hashO3(L.o3) + ':' + Math.round(Math.abs(L.w)) + 'x' + Math.round(Math.abs(L.h)) + ':' + px.toFixed(3) + extra;

// ——— Yol komutlarından çokgenlere ———
// cmds: [['M',x,y],['L',x,y],['Q',cx,cy,x,y],['C',x1,y1,x2,y2,x,y],['Z']] (y aşağı)
// tol: eğrileri kaç birimlik parçalara böleceğimiz
export function flattenCmds(cmds, tol = 1) {
  const out = []; let cur = null, px = 0, py = 0, sx = 0, sy = 0;
  const seg = len => Math.max(2, Math.min(64, Math.ceil(len / Math.max(1e-6, tol))));
  const push = (x, y) => { if (!cur) { cur = [[px, py]]; } const l = cur[cur.length - 1]; if (Math.abs(l[0] - x) > 1e-9 || Math.abs(l[1] - y) > 1e-9) cur.push([x, y]); };
  const close = () => { if (cur && cur.length) out.push(cur); cur = null; };
  for (const c of cmds) {
    if (c[0] === 'M') { close(); px = sx = c[1]; py = sy = c[2]; cur = [[px, py]]; }
    else if (c[0] === 'L') { push(c[1], c[2]); px = c[1]; py = c[2]; }
    else if (c[0] === 'Q') {
      const n = seg(Math.hypot(c[1] - px, c[2] - py) + Math.hypot(c[3] - c[1], c[4] - c[2]));
      for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; push(u * u * px + 2 * u * t * c[1] + t * t * c[3], u * u * py + 2 * u * t * c[2] + t * t * c[4]); }
      px = c[3]; py = c[4];
    } else if (c[0] === 'C') {
      const n = seg(Math.hypot(c[1] - px, c[2] - py) + Math.hypot(c[3] - c[1], c[4] - c[2]) + Math.hypot(c[5] - c[3], c[6] - c[4]));
      for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; push(u * u * u * px + 3 * u * u * t * c[1] + 3 * u * t * t * c[3] + t * t * t * c[5], u * u * u * py + 3 * u * u * t * c[2] + 3 * u * t * t * c[4] + t * t * t * c[6]); }
      px = c[5]; py = c[6];
    } else if (c[0] === 'Z') { px = sx; py = sy; close(); }
  }
  close();
  // kapanış tekrarı ve dejenere konturlar
  return out.map(p => { if (p.length > 1) { const a = p[0], b = p[p.length - 1]; if (Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9) p.pop(); } return p; }).filter(p => p.length >= 3);
}

export const polyArea = p => { let a = 0; for (let i = 0, n = p.length; i < n; i++) { const q = p[i], r = p[(i + 1) % n]; a += q[0] * r[1] - r[0] * q[1]; } return a / 2; };
export function pointInPoly(x, y, p) {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const xi = p[i][0], yi = p[i][1], xj = p[j][0], yj = p[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const bboxOf = p => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of p) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { x0, y0, x1, y1 }; };

// A konturu B'nin içinde mi? (birkaç örnek noktanın çoğunluğu; sınır üstü noktalara dayanıklı)
function containsPoly(B, A, bb, ba) {
  if (ba.x0 < bb.x0 - 1e-9 || ba.x1 > bb.x1 + 1e-9 || ba.y0 < bb.y0 - 1e-9 || ba.y1 > bb.y1 + 1e-9) return false;
  const n = A.length, k = Math.min(n, 7); let yes = 0;
  for (let i = 0; i < k; i++) { const q = A[Math.floor((i * n) / k)]; if (pointInPoly(q[0], q[1], B)) yes++; }
  return yes * 2 > k;
}

// Üst üste binen ve kendini kesen konturları "sıfırdan farklı sarım" kuralıyla birleştir.
// Değişken yazı tiplerinden üretilen dosyalarda (ör. Montserrat) harfler üst üste binen parçalardan oluşur;
// 3D kalınlık için temiz dış çizgi + delik gerekir. Kesişen kenarlar bölünür, her parçanın iki yanındaki sarım
// sayısına bakılır: bir yanı dolu, öbür yanı boş olan kenarlar sınırdır; sınırlar yeniden halkalara bağlanır.
// Konturlar kutuları kesişen kümelere ayrılır (her harf ya da bitişik harfler ayrı hesaplanır).
export function unionNonzero(contours) {
  const C = contours.filter(p => p.length >= 3);
  if (C.length <= 1 && !C.some(selfCrosses)) return C;
  const bbs = C.map(bboxOf), par = C.map((_, i) => i);
  const find = i => (par[i] === i ? i : (par[i] = find(par[i])));
  for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
    const a = bbs[i], b = bbs[j];
    if (a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1) par[find(i)] = find(j);
  }
  const groups = new Map();
  C.forEach((p, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(p); });
  const out = [];
  for (const g of groups.values()) {
    if (g.length === 1 && !selfCrosses(g[0])) { out.push(g[0]); continue; }
    out.push(...unionGroup(g));
  }
  return out;
}
function selfCrosses(p) {
  const n = p.length; if (n < 4) return false;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    if (segHit(p[i], p[(i + 1) % n], p[j], p[(j + 1) % n])) return true;
  }
  return false;
}
function segHit(a, b, c, d) {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1];
  const den = rx * sy - ry * sx; if (Math.abs(den) < 1e-12) return false;
  const qx = c[0] - a[0], qy = c[1] - a[1], t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den;
  return t > 1e-9 && t < 1 - 1e-9 && u > 1e-9 && u < 1 - 1e-9;
}
function unionGroup(polys) {
  let X0 = Infinity, Y0 = Infinity, X1 = -Infinity, Y1 = -Infinity;
  for (const p of polys) for (const [x, y] of p) { if (x < X0) X0 = x; if (x > X1) X1 = x; if (y < Y0) Y0 = y; if (y > Y1) Y1 = y; }
  const S = Math.max(X1 - X0, Y1 - Y0) || 1, E = 1e-9;
  const segs = [];
  for (const p of polys) for (let i = 0, n = p.length; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n];
    if (a[0] !== b[0] || a[1] !== b[1]) segs.push({ a, b, cuts: [], x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]) });
  }
  // kesişimler: her kenar kesildiği yerlerden bölünür (aynı nokta iki kenarda da aynı nesne)
  const onSeg = (s, P) => { const rx = s.b[0] - s.a[0], ry = s.b[1] - s.a[1], L2 = rx * rx + ry * ry; const t = ((P[0] - s.a[0]) * rx + (P[1] - s.a[1]) * ry) / L2; if (t <= E || t >= 1 - E) return; const dx = s.a[0] + rx * t - P[0], dy = s.a[1] + ry * t - P[1]; if (dx * dx + dy * dy < (S * 1e-9) ** 2 * 1e6) s.cuts.push({ t, P }); };
  // ızgara: yalnızca aynı hücredeki kenar çiftleri denenir (uzun el yazısı kelimelerde de hızlı)
  const G = Math.max(1, Math.min(160, Math.ceil(Math.sqrt(segs.length) / 1.5))), cw = (X1 - X0) / G || 1, ch = (Y1 - Y0) / G || 1;
  const cx = v => Math.min(G - 1, Math.max(0, Math.floor((v - X0) / cw))), cy = v => Math.min(G - 1, Math.max(0, Math.floor((v - Y0) / ch)));
  const grid = new Map();
  segs.forEach((g, i) => { g.cx0 = cx(g.x0); g.cx1 = cx(g.x1); g.cy0 = cy(g.y0); g.cy1 = cy(g.y1); for (let y = g.cy0; y <= g.cy1; y++) for (let x = g.cx0; x <= g.cx1; x++) { const k = y * G + x; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(i); } });
  const pair = (A, B) => {
      if (A.x0 > B.x1 || B.x0 > A.x1 || A.y0 > B.y1 || B.y0 > A.y1) return;
      const rx = A.b[0] - A.a[0], ry = A.b[1] - A.a[1], sx = B.b[0] - B.a[0], sy = B.b[1] - B.a[1];
      const den = rx * sy - ry * sx, qx = B.a[0] - A.a[0], qy = B.a[1] - A.a[1];
      if (Math.abs(den) <= 1e-12 * (rx * rx + ry * ry + sx * sx + sy * sy)) { // paralel: aynı doğrudaysa uçlar birbirini böler
        if (Math.abs(qx * ry - qy * rx) <= 1e-9 * S * Math.hypot(rx, ry)) { onSeg(A, B.a); onSeg(A, B.b); onSeg(B, A.a); onSeg(B, A.b); }
        return;
      }
      const t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den;
      if (t < -E || t > 1 + E || u < -E || u > 1 + E) return;
      const tA = t <= E ? 0 : t >= 1 - E ? 1 : t, uB = u <= E ? 0 : u >= 1 - E ? 1 : u;
      const P = tA === 0 ? A.a : tA === 1 ? A.b : uB === 0 ? B.a : uB === 1 ? B.b : [A.a[0] + rx * t, A.a[1] + ry * t];
      if (tA > 0 && tA < 1) A.cuts.push({ t: tA, P });
      if (uB > 0 && uB < 1) B.cuts.push({ t: uB, P });
  };
  for (const [k, l] of grid) {
    const gx = k % G, gy = (k / G) | 0;
    for (let m = 0; m < l.length; m++) for (let n = m + 1; n < l.length; n++) {
      const A = segs[l[m]], B = segs[l[n]];
      if (Math.max(A.cx0, B.cx0) !== gx || Math.max(A.cy0, B.cy0) !== gy) continue; // çift yalnız bir hücrede denensin
      pair(A, B);
    }
  }
  // sarım sayısı: yatay şeritlere ayrılmış kenarlarla
  const rows = Array.from({ length: G }, () => []);
  for (const g of segs) for (let y = g.cy0; y <= g.cy1; y++) rows[y].push(g);
  const windAt = (x, y) => {
    let w = 0;
    for (const g of rows[cy(y)]) {
      const a = g.a, b = g.b;
      if (a[1] <= y) { if (b[1] > y && (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]) > 0) w++; }
      else if (b[1] <= y && (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]) < 0) w--;
    }
    return w;
  };
  // parçalar ve sınır testi
  const q = S * 1e-7, key = P => Math.round(P[0] / q) + ',' + Math.round(P[1] / q);
  const delta = S * 2e-5, edges = [], seen = new Set();
  for (const s of segs) {
    const pts = [s.a, ...s.cuts.sort((m, n) => m.t - n.t).map(c => c.P), s.b];
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      if (len < q) continue;
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = (-dy / len) * delta, ny = (dx / len) * delta;
      const inL = windAt(mx + nx, my + ny) !== 0, inR = windAt(mx - nx, my - ny) !== 0;
      if (inL === inR) continue;
      const e = inL ? { a, b } : { a: b, b: a };
      const k = key(e.a) + '>' + key(e.b);
      if (seen.has(k)) continue; seen.add(k);
      edges.push(e);
    }
  }
  // sınır kenarlarını halkalara bağla (dolu taraf solda; dallanmada en sola dönen seçilir)
  const from = new Map();
  for (const e of edges) { const k = key(e.a); if (!from.has(k)) from.set(k, []); from.get(k).push(e); }
  const loops = [];
  for (const e0 of edges) {
    if (e0.used) continue;
    const loop = []; let e = e0, guard = 0;
    while (e && !e.used && guard++ < edges.length + 2) {
      e.used = true; loop.push(e.a);
      const k = key(e.b);
      if (k === key(e0.a)) break;
      const cand = (from.get(k) || []).filter(c => !c.used);
      if (!cand.length) { e = null; break; }
      const dx = e.b[0] - e.a[0], dy = e.b[1] - e.a[1];
      let best = cand[0], bv = -Infinity;
      for (const c of cand) { const ex = c.b[0] - c.a[0], ey = c.b[1] - c.a[1]; const v = Math.atan2(dx * ey - dy * ex, dx * ex + dy * ey); if (v > bv) { bv = v; best = c; } }
      e = best;
    }
    if (loop.length >= 3 && Math.abs(polyArea(loop)) > q * q * 100) loops.push(loop);
  }
  return loops;
}

// Konturları dış çizgi + delik gruplarına ayır. Sarım yönüne bakılmaz (yazı tiplerinde tutarsız olabilir):
// iç içelik derinliği çiftse dış, tekse deliktir (O'nun içi, 8'in iki gözü, Ö'nün noktaları ayrı dış).
// Çıkış y yukarıdır (three.js), dış çizgi saat yönü tersine (alan > 0), delikler saat yönüne (alan < 0).
export function buildShapes(contours, { flipY = true, minArea = 0, union = true } = {}) {
  const C = (union ? unionNonzero(contours) : contours).map(p => (flipY ? p.map(([x, y]) => [x, -y]) : p.map(([x, y]) => [x, y])))
    .map(p => ({ p, a: polyArea(p), bb: bboxOf(p) })).filter(c => Math.abs(c.a) > minArea);
  const n = C.length, parentsOf = C.map(() => []);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (i === j || Math.abs(C[j].a) <= Math.abs(C[i].a)) continue;
    if (containsPoly(C[j].p, C[i].p, C[j].bb, C[i].bb)) parentsOf[i].push(j);
  }
  const depth = parentsOf.map(l => l.length);
  const shapes = new Map();
  const orient = (p, positive) => ((polyArea(p) > 0) === positive ? p : [...p].reverse());
  C.forEach((c, i) => { if (depth[i] % 2 === 0) shapes.set(i, { outer: orient(c.p, true), holes: [] }); });
  C.forEach((c, i) => {
    if (depth[i] % 2 === 0) return;
    // en yakın (en küçük) kapsayan dış kontur
    let best = -1;
    for (const j of parentsOf[i]) if (depth[j] === depth[i] - 1 && (best < 0 || Math.abs(C[j].a) < Math.abs(C[best].a))) best = j;
    if (best >= 0 && shapes.has(best)) shapes.get(best).holes.push(orient(c.p, false));
  });
  return [...shapes.values()];
}

export function shapesBounds(shapes) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of shapes) for (const [x, y] of s.outer) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return isFinite(x0) ? { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 } : null;
}
// Ortala ve yüksekliği 1 yap (geometri her zaman aynı ölçekte kurulur)
export function normalizeShapes(shapes) {
  const b = shapesBounds(shapes); if (!b || b.w <= 0 || b.h <= 0) return { shapes: [], w: 0, h: 0 };
  const s = 1 / b.h, cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  const t = p => p.map(([x, y]) => [(x - cx) * s, (y - cy) * s]);
  return { shapes: shapes.map(q => ({ outer: t(q.outer), holes: q.holes.map(t) })), w: b.w * s, h: 1 };
}

// ——— Hazır şekil yolları (0..100 kutusu, y aşağı) ———
const circlePts = (cx, cy, r, n = 96, f = null) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2, rr = f ? r * f(a) : r; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; });
const polyCmds = (pts, out = []) => { pts.forEach(([x, y], i) => out.push([i ? 'L' : 'M', x, y])); out.push(['Z']); return out; };
export function shapeCmds(kind) {
  switch (kind) {
    case 'rect': return polyCmds([[0, 0], [100, 0], [100, 100], [0, 100]]);
    case 'rbox': { const r = 22, o = []; o.push(['M', r, 0], ['L', 100 - r, 0], ['Q', 100, 0, 100, r], ['L', 100, 100 - r], ['Q', 100, 100, 100 - r, 100], ['L', r, 100], ['Q', 0, 100, 0, 100 - r], ['L', 0, r], ['Q', 0, 0, r, 0], ['Z']); return o; }
    case 'circle': return polyCmds(circlePts(50, 50, 50, 128));
    case 'star': return polyCmds(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 21 : 50, a = -Math.PI / 2 + (i * Math.PI) / 5; return [50 + Math.cos(a) * r, 52 + Math.sin(a) * r]; }));
    case 'heart': return [['M', 50, 92], ['C', 18, 70, 0, 50, 0, 30], ['C', 0, 12, 13, 0, 28, 0], ['C', 39, 0, 46, 6, 50, 15], ['C', 54, 6, 61, 0, 72, 0], ['C', 87, 0, 100, 12, 100, 30], ['C', 100, 50, 82, 70, 50, 92], ['Z']];
    case 'badge': { const o = polyCmds(circlePts(50, 50, 47, 192, a => 1 + 0.06 * Math.cos(a * 16))); polyCmds(circlePts(50, 50, 33, 96).reverse(), o); polyCmds(circlePts(50, 50, 29, 96), o); return o; }
    case 'arrow': return polyCmds([[0, 34], [58, 34], [58, 8], [100, 50], [58, 92], [58, 66], [0, 66]]);
    case 'ring': { const o = polyCmds(circlePts(50, 50, 50, 128)); polyCmds(circlePts(50, 50, 30, 96).reverse(), o); return o; }
    default: return polyCmds([[0, 0], [100, 0], [100, 100], [0, 100]]);
  }
}

// ——— Yazıdan yol (yazı tipi verisi glyphs.parseTTF ile) ———
// Satırlar ortalanır; Türkçe harf yazı tipinde yoksa yedek yazı tipinden (fb) alınır.
export function textCmds(font, text, { fb = null, tracking = 0, lineHeight = 1.05, size = 100 } = {}) {
  const lines = String(text || '').split(/\r?\n/).map(s => s.replace(/\s+$/, ''));
  const out = [];
  const tr = (tracking / 1000) * size;
  lines.forEach((ln, i) => {
    if (!ln.trim()) return;
    const w = lineAdvance(font, ln, size, tr, fb);
    lineToCmds(font, ln, size, -w / 2, i * size * lineHeight, { tracking: tr, out, fb });
  });
  return out;
}

// ——— Logodan maske: saydam PNG ise alfa, düz zeminli ise kenar rengine göre zemin silinir ———
// img: { width, height, data } (RGBA). Dönüş: Uint8Array (1 = logo)
export function logoMask(img, { thr = 48 } = {}) {
  const { width: w, height: h, data } = img, n = w * h, m = new Uint8Array(n);
  let clear = 0;
  for (let i = 0; i < n; i++) if (data[i * 4 + 3] < 128) clear++;
  if (clear > n * 0.02) { for (let i = 0; i < n; i++) m[i] = data[i * 4 + 3] >= 128 ? 1 : 0; return m; }
  // kenarlardaki en yaygın renk = zemin
  const edge = []; const take = i => edge.push([data[i * 4], data[i * 4 + 1], data[i * 4 + 2]]);
  for (let x = 0; x < w; x++) { take(x); take((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { take(y * w); take(y * w + w - 1); }
  const med = k => { const a = edge.map(e => e[k]).sort((p, q) => p - q); return a[a.length >> 1]; };
  const bg = [med(0), med(1), med(2)];
  const t2 = thr * thr;
  for (let i = 0; i < n; i++) { const dr = data[i * 4] - bg[0], dg = data[i * 4 + 1] - bg[1], db = data[i * 4 + 2] - bg[2]; m[i] = dr * dr + dg * dg + db * db > t2 ? 1 : 0; }
  return m;
}

// ——— Ekrana yansıtma yardımcıları (WebGL olmadan da kullanılır) ———
// Derece → radyan döndürme matrisi (önce X, sonra Y, sonra Z; three.js 'XYZ' sırası)
export function rotMatrix({ x = 0, y = 0, z = 0 }) {
  const a = (x * Math.PI) / 180, b = (y * Math.PI) / 180, c = (z * Math.PI) / 180;
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  // R = Rx * Ry * Rz (three.js Euler XYZ)
  return [
    cb * cc, -cb * sc, sb,
    ca * sc + sa * sb * cc, ca * cc - sa * sb * sc, -sa * cb,
    sa * sc - ca * sb * cc, sa * cc + ca * sb * sc, ca * cb,
  ];
}
export const applyMat = (M, [x, y, z]) => [M[0] * x + M[1] * y + M[2] * z, M[3] * x + M[4] * y + M[5] * z, M[6] * x + M[7] * y + M[8] * z];

// Kamera uzaklığı: fov (derece) ve katman kutusundan. R = kutunun uzun kenarı.
export function cameraFor(Lw, Lh, fov) {
  const R = Math.max(Lw, Lh), D = (R / 2) / Math.tan(((fov * Math.PI) / 180) / 2);
  const fovN = (2 * Math.atan((Lh / 2) / D) * 180) / Math.PI; // kutuyu z=0 düzleminde tam kaplayan dikey açı
  return { D, fovN, R };
}
// Dönmüş nesnenin (kutu köşeleri) katman düzlemindeki yansıması: {x0,y0,x1,y1} (y aşağı, merkez 0)
export function projectedBounds(Lw, Lh, depthW, rot, fov) {
  const { D } = cameraFor(Lw, Lh, fov), M = rotMatrix(rot);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const p = applyMat(M, [sx * Lw / 2, sy * Lh / 2, sz * depthW / 2]);
    const k = D / Math.max(D * 0.05, D - p[2]);
    const X = p[0] * k, Y = -p[1] * k;
    if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
  }
  return { x0, y0, x1, y1 };
}
// Çizilecek bölge: katman kutusu ∪ dönmüş nesne + gölge payı (katman birimi, merkez 0, y aşağı)
export function renderRegion(L, o3, depthW) {
  const Lw = Math.abs(L.w), Lh = Math.abs(L.h), o = normalizeO3(o3);
  const pb = projectedBounds(Lw, Lh, depthW, o.rot, o.fov);
  const m = Math.max(Lw, Lh) * 0.04 + Math.min(Lw, Lh) * 0.06;
  let x0 = Math.min(-Lw / 2, pb.x0) - m, x1 = Math.max(Lw / 2, pb.x1) + m, y0 = Math.min(-Lh / 2, pb.y0) - m, y1 = Math.max(Lh / 2, pb.y1) + m;
  if (o.shadow.on) {
    const s = Math.min(Lw, Lh) * (0.25 + o.shadow.soft * 0.35);
    if (o.shadow.mode === 'wall') { x0 -= s; x1 += s; y0 -= s * 0.5; y1 += s; }
    else { x0 -= s * 0.8; x1 += s * 0.8; y1 += Math.max(Lh * 0.35, s); }
  }
  if (o.mat.preset === 'neon') { const g = Math.min(Lw, Lh) * 0.35; x0 -= g; x1 += g; y0 -= g; y1 += g; }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
