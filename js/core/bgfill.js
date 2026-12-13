// Tuval arka planı: düz renk, doğrusal geçiş, dairesel geçiş ve desen.
// Hem ekrandaki çizim hem de vektör dışa aktarma (SVG/PDF/EPS) aynı listeyi kullanır,
// böylece gördüğün arka plan dosyada da aynı çıkar.

export const BG_KINDS = [
  { value: 'solid', label: 'Düz' },
  { value: 'linear', label: 'Geçiş' },
  { value: 'radial', label: 'Dairesel' },
  { value: 'pattern', label: 'Desen' },
];
export const BG_PATTERNS = [
  { id: 'dots', label: 'Noktalar' },
  { id: 'grid', label: 'Kareli' },
  { id: 'stripes', label: 'Çizgili' },
  { id: 'diagonal', label: 'Çapraz' },
  { id: 'checker', label: 'Dama' },
  { id: 'waves', label: 'Dalga' },
  { id: 'cross', label: 'Artı' },
  { id: 'rings', label: 'Halka' },
];
// Hazır geçişler (iki renk + açı)
export const BG_PRESETS = [
  { kind: 'linear', color: '#0f2027', color2: '#2c5364', angle: 135 },
  { kind: 'linear', color: '#141e30', color2: '#c9a227', angle: 160 },
  { kind: 'linear', color: '#f8f4ec', color2: '#d9c7a7', angle: 90 },
  { kind: 'linear', color: '#ff7e5f', color2: '#feb47b', angle: 45 },
  { kind: 'linear', color: '#1d2b64', color2: '#f8cdda', angle: 120 },
  { kind: 'radial', color: '#3a3f47', color2: '#0b0c10' },
  { kind: 'radial', color: '#ffffff', color2: '#e7e2d8' },
  { kind: 'linear', color: '#004e3b', color2: '#00b37a', angle: 90 },
];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const HEX = /^#[0-9a-f]{6}$/i;

export function normBg(bg = {}) {
  const kind = BG_KINDS.some(k => k.value === bg.kind) ? bg.kind : 'solid';
  return {
    color: HEX.test(bg.color || '') ? bg.color : '#ffffff',
    transparent: !!bg.transparent,
    kind,
    color2: HEX.test(bg.color2 || '') ? bg.color2 : '#000000',
    angle: Number.isFinite(+bg.angle) ? ((+bg.angle % 360) + 360) % 360 : 90,
    cx: clamp(Number.isFinite(+bg.cx) ? +bg.cx : 0.5, 0, 1),
    cy: clamp(Number.isFinite(+bg.cy) ? +bg.cy : 0.5, 0, 1),
    pattern: BG_PATTERNS.some(p => p.id === bg.pattern) ? bg.pattern : 'dots',
    scale: clamp(Number.isFinite(+bg.scale) ? +bg.scale : 1, 0.3, 4),
    strength: clamp(Number.isFinite(+bg.strength) ? +bg.strength : 0.35, 0.05, 1),
  };
}

// Yalnız düz renkli mi? (eski belgeler ve hızlı yol)
export const isSolidBg = bg => !bg || !bg.kind || bg.kind === 'solid';

const rect = (x, y, w, h) => [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
const K = 0.5522847498;
function circle(cx, cy, r) {
  const k = r * K;
  return [['M', cx + r, cy], ['C', cx + r, cy + k, cx + k, cy + r, cx, cy + r], ['C', cx - k, cy + r, cx - r, cy + k, cx - r, cy],
    ['C', cx - r, cy - k, cx - k, cy - r, cx, cy - r], ['C', cx + k, cy - r, cx + r, cy - k, cx + r, cy], ['Z']];
}
// Halka: dış daire saat yönünde, iç daire ters yönde (çift-sıfır kuralıyla da delik kalır)
function ring(cx, cy, r, t) {
  const o = circle(cx, cy, r);
  const rev = [['M', cx + r - t, cy]];
  const k = (r - t) * K, q = r - t;
  rev.push(['C', cx + q, cy - k, cx + k, cy - q, cx, cy - q], ['C', cx - k, cy - q, cx - q, cy - k, cx - q, cy],
    ['C', cx - q, cy + k, cx - k, cy + q, cx, cy + q], ['C', cx + k, cy + q, cx + q, cy + k, cx + q, cy], ['Z']);
  return [...o, ...rev];
}

// Desen hücresi boyu (belge pikseli)
export function patternCell(w, h, scale = 1) { return Math.max(8, Math.round((Math.min(w, h) / 16) * scale)); }

// Desenin tüm parçaları tek yol olarak (tek dolgu = hızlı çizim, az nesne)
export function patternCmds(w, h, bg) {
  const b = normBg(bg), c = patternCell(w, h, b.scale), out = [];
  const cols = Math.ceil(w / c) + 1, rows = Math.ceil(h / c) + 1;
  switch (b.pattern) {
    case 'dots': for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) out.push(...circle(x * c + (y % 2 ? c / 2 : 0), y * c, c * 0.14)); break;
    case 'grid': { const t = Math.max(1, c * 0.05); for (let x = 0; x < cols; x++) out.push(...rect(x * c - t / 2, 0, t, h)); for (let y = 0; y < rows; y++) out.push(...rect(0, y * c - t / 2, w, t)); break; }
    case 'stripes': for (let y = 0; y < rows; y++) out.push(...rect(0, y * c, w, c * 0.42)); break;
    case 'checker': for (let y = 0; y < rows; y++) for (let x = (y % 2); x < cols; x += 2) out.push(...rect(x * c, y * c, c, c)); break;
    case 'diagonal': {
      const t = c * 0.32, n = Math.ceil((w + h) / c) + 1;
      for (let i = -1; i < n; i++) { const x0 = i * c - h; out.push(['M', x0, h], ['L', x0 + t, h], ['L', x0 + t + h, 0], ['L', x0 + h, 0], ['Z']); }
      break;
    }
    case 'waves': {
      const t = Math.max(1.5, c * 0.08), amp = c * 0.18, seg = 12;
      for (let y = 0; y < rows; y++) {
        const y0 = y * c, top = [], bot = [];
        for (let x = 0, i = 0; x <= w + c; x += c / seg, i++) { const yy = y0 + Math.sin((x / c) * Math.PI * 2) * amp; top.push([x, yy - t / 2]); bot.push([x, yy + t / 2]); }
        out.push(['M', ...top[0]], ...top.slice(1).map(p => ['L', ...p]), ...bot.reverse().map(p => ['L', ...p]), ['Z']);
      }
      break;
    }
    case 'cross': {
      const a = c * 0.22, t = Math.max(1, c * 0.06);
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const X = x * c + c / 2, Y = y * c + c / 2; out.push(...rect(X - a, Y - t / 2, a * 2, t), ...rect(X - t / 2, Y - a, t, a * 2)); }
      break;
    }
    case 'rings': for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) out.push(...ring(x * c + c / 2, y * c + c / 2, c * 0.3, Math.max(1, c * 0.06))); break;
  }
  return out;
}

// Doğrusal geçiş uç noktaları: tuvalin ortasından, açıya göre köşeden köşeye
export function linearEnds(w, h, angle) {
  const a = (angle * Math.PI) / 180, half = Math.abs((w / 2) * Math.cos(a)) + Math.abs((h / 2) * Math.sin(a));
  return { x1: w / 2 - Math.cos(a) * half, y1: h / 2 - Math.sin(a) * half, x2: w / 2 + Math.cos(a) * half, y2: h / 2 + Math.sin(a) * half };
}
// Dairesel geçiş: merkezden en uzak köşeye
export function radialGeom(w, h, cx, cy) {
  const X = cx * w, Y = cy * h, r = Math.max(Math.hypot(X, Y), Math.hypot(w - X, Y), Math.hypot(X, h - Y), Math.hypot(w - X, h - Y));
  return { cx: X, cy: Y, r };
}

export const mixHex = (a, c, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(c.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

// Arka planın çizim listesi (belge koordinatında): taban + varsa desen
export function bgItems(doc) {
  const bg = doc.bg || {};
  if (bg.transparent) return [];
  const b = normBg(bg), w = doc.w, h = doc.h, base = rect(0, 0, w, h);
  if (b.kind === 'linear') return [{ kind: 'path', cmds: base, fill: { type: 'linear', color: b.color, color2: b.color2, ...linearEnds(w, h, b.angle) }, opacity: 1, bg: true }];
  if (b.kind === 'radial') return [{ kind: 'path', cmds: base, fill: { type: 'radial', color: b.color, color2: b.color2, ...radialGeom(w, h, b.cx, b.cy) }, opacity: 1, bg: true }];
  const items = [{ kind: 'path', cmds: base, fill: { type: 'solid', color: b.color }, opacity: 1, bg: true }];
  // Desen rengi tabanla önceden karıştırılır: saydamlık gerekmez, EPS'de de aynı görünür
  if (b.kind === 'pattern') items.push({ kind: 'path', cmds: patternCmds(w, h, b), fill: { type: 'solid', color: mixHex(b.color, b.color2, b.strength) }, opacity: 1, bg: true });
  return items;
}

// Arka planın ortalama rengi (yazının okunurluğu ve damlalık önerileri için)
export function bgAverage(bg) {
  const b = normBg(bg);
  if (b.kind === 'solid') return b.color;
  return mixHex(b.color, b.color2, b.kind === 'pattern' ? b.strength * 0.35 : 0.5);
}
