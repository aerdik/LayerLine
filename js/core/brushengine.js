// Çizim motoru (saf mantık, tarayıcısız): titreme önleyici (ip fırça), basınç / eğim / hız kalınlığı,
// fırça tanımları, serpme ve damla noktaları, simetri, kaba çizimden temiz şekil tanıma,
// çizgiyi düzenlenebilir vektöre (kalem noktalarına) çevirme.

// ——— Fırçalar ———
// mode: ribbon = tek parça şerit (çizgi içinde üst üste binme koyulaşmaz), dabs = damla damla, spray = serpme
// pressure: basınç etkisi (0-1), speed: hız etkisi (- hızlanınca incelir), tilt: kalem yatınca kalınlaşma
export const BRUSHES = [
  { id: 'pen', label: 'Kalem', mode: 'ribbon', alpha: 1, pressure: 0.7, speed: -0.25, hard: true },
  { id: 'pencil', label: 'Kurşun kalem', mode: 'dabs', alpha: 0.8, pressure: 0.5, tilt: 1.6, spacing: 0.18, grain: 0.55, hard: true, sizeK: 0.6 },
  { id: 'brush', label: 'Fırça', mode: 'ribbon', alpha: 0.9, pressure: 0.9, speed: -0.1, soft: 0.18 },
  { id: 'marker', label: 'Keçeli', mode: 'ribbon', alpha: 0.6, pressure: 0.1, hard: true, sizeK: 1.4 },
  { id: 'highlighter', label: 'Fosforlu', mode: 'ribbon', alpha: 0.42, pressure: 0, hard: true, cap: 'butt', blend: 'multiply', sizeK: 3 },
  { id: 'airbrush', label: 'Hava fırçası', mode: 'dabs', alpha: 0.18, pressure: 0.6, spacing: 0.12, soft: 1, sizeK: 3, buildup: true },
  { id: 'calligraphy', label: 'Kaligrafi', mode: 'ribbon', alpha: 1, pressure: 0.5, nib: 45, hard: true, sizeK: 1.6 },
  { id: 'chalk', label: 'Tebeşir', mode: 'dabs', alpha: 0.85, pressure: 0.4, tilt: 0.8, spacing: 0.22, grain: 0.75, hard: true, sizeK: 1.3, square: true },
  { id: 'spray', label: 'Sprey', mode: 'spray', alpha: 0.9, pressure: 0.5, spacing: 0.2, density: 0.9, sizeK: 3 },
  { id: 'watercolor', label: 'Suluboya', mode: 'ribbon', alpha: 0.38, pressure: 0.8, soft: 0.08, wet: true, sizeK: 2.2 },
  { id: 'eraser', label: 'Silgi', mode: 'ribbon', alpha: 1, pressure: 0.3, erase: true, hard: true },
];
export const brushById = id => BRUSHES.find(b => b.id === id) || BRUSHES[0];

// Basınçla kalınlık (eski draw.js ile aynı): Apple Pencil basıncı yoksa (parmak, fare) 0.5 sayılır
export const widthAt = (size, pressure, k) => Math.max(0.5, size * (1 - k + k * 2 * (pressure || 0.5)));

// Kalem eğimi: altitude (0 = yatık, π/2 = dik) ve azimuth (yön). tiltX/tiltY derece cinsinden de gelebilir.
export function tiltOf(e) {
  if (!e) return { alt: Math.PI / 2, az: 0, has: false };
  if (typeof e.altitudeAngle === 'number' && e.pointerType === 'pen') return { alt: e.altitudeAngle, az: e.azimuthAngle || 0, has: e.altitudeAngle < Math.PI / 2 - 1e-3 };
  const tx = (e.tiltX || 0) * Math.PI / 180, ty = (e.tiltY || 0) * Math.PI / 180;
  if (!tx && !ty) return { alt: Math.PI / 2, az: 0, has: false };
  const az = Math.atan2(Math.tan(ty), Math.tan(tx));
  const alt = Math.atan(1 / Math.hypot(Math.tan(tx), Math.tan(ty)));
  return { alt, az, has: true };
}

// Bir noktadaki kalınlık. pt: { p (basınç), v (hız px/ms), alt (eğim), dir (yön açısı), az }
export function strokeWidth(B, size, pt) {
  const s = size * (B.sizeK || 1);
  let w = widthAt(s, pt.p, B.pressure || 0);
  if (B.speed && pt.v != null) w *= Math.max(0.35, Math.min(1.6, 1 + B.speed * Math.min(3, pt.v)));
  if (B.tilt && pt.alt != null) { const lay = 1 - Math.min(1, Math.max(0, pt.alt / (Math.PI / 2))); w *= 1 + B.tilt * lay * lay * 2; }
  if (B.nib != null && pt.dir != null) { // yassı uç: çizgi uca dik gidince kalın, paralel gidince ince
    const nib = (pt.az != null && pt.hasTilt ? pt.az : B.nib * Math.PI / 180);
    w *= 0.14 + 0.86 * Math.abs(Math.sin(pt.dir - nib));
  }
  return Math.max(0.5, w);
}

// ——— Titreme önleyici: ip fırça (lazy brush) + yumuşatma ———
// radius: fırça ucunun parmağı takip ettiği ip boyu (px). smooth: 0-1 ek yumuşatma.
export function createStabilizer({ radius = 0, smooth = 0 } = {}) {
  let brush = null, out = null, last = null;
  const k = 1 - Math.min(0.95, Math.max(0, smooth));
  const emit = (b, src) => {
    if (!out) out = { ...b }; else { out = { ...src, x: out.x + (b.x - out.x) * k, y: out.y + (b.y - out.y) * k, p: out.p + ((b.p ?? 0.5) - out.p) * k }; }
    return { ...src, x: out.x, y: out.y, p: out.p };
  };
  return {
    push(pt) {
      last = pt;
      if (!brush) { brush = { ...pt }; out = { ...pt }; return [{ ...pt }]; }
      const dx = pt.x - brush.x, dy = pt.y - brush.y, d = Math.hypot(dx, dy);
      if (d <= radius) { brush.p = pt.p; return []; }
      const m = (d - radius) / d;
      brush = { ...pt, x: brush.x + dx * m, y: brush.y + dy * m };
      return [emit(brush, pt)];
    },
    // parmak kalkınca uç son noktaya yetişsin (çizgi kısa kalmasın)
    finish() {
      if (!last || !out) return [];
      const res = [], d = Math.hypot(last.x - out.x, last.y - out.y), n = Math.min(12, Math.ceil(d / 3));
      for (let i = 1; i <= n; i++) { const t = i / n; res.push({ ...last, x: out.x + (last.x - out.x) * t, y: out.y + (last.y - out.y) * t }); }
      if (n) out = { ...last };
      return res;
    },
  };
}
export function stabilize(pts, opts) { const S = createStabilizer(opts); const o = []; for (const p of pts) o.push(...S.push(p)); o.push(...S.finish()); return o; }
// Pürüzlülük ölçüsü: ikinci farkların ortalama karesi (testler ve otomatik ayar için)
export function roughness(pts) {
  let s = 0, n = 0;
  for (let i = 2; i < pts.length; i++) { const ax = pts[i].x - 2 * pts[i - 1].x + pts[i - 2].x, ay = pts[i].y - 2 * pts[i - 1].y + pts[i - 2].y; s += ax * ax + ay * ay; n++; }
  return n ? s / n : 0;
}

// Hız (px/ms) ve yön ekle: kalınlık hesabı için
export function annotate(pts) {
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[Math.min(pts.length - 1, i + 1)];
    const dt = Math.max(1, (b.t ?? i * 8) - (a.t ?? (i - 1) * 8));
    const v = i ? Math.hypot(b.x - a.x, b.y - a.y) / dt : 0;
    b.v = i ? (a.v ?? v) * 0.6 + v * 0.4 : 0;
    b.dir = Math.atan2(c.y - a.y, c.x - a.x) || (a.dir ?? 0);
  }
  return pts;
}

// ——— Rastgele sayı (çizgi tekrar çizilince aynı serpme çıksın) ———
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Damla yerleri: noktalar arası eşit aralıkla (aralık = kalınlık × spacing)
export function dabsAlong(pts, widthOf, spacing = 0.2, carry = 0) {
  const out = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.hypot(b.x - a.x, b.y - a.y);
    let s = carry;
    while (s <= d) {
      const t = d ? s / d : 0, q = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, p: (a.p ?? 0.5) + ((b.p ?? 0.5) - (a.p ?? 0.5)) * t, v: b.v, alt: b.alt, dir: b.dir, az: b.az, hasTilt: b.hasTilt };
      const w = widthOf(q); out.push({ ...q, w });
      s += Math.max(0.6, w * spacing);
    }
    carry = s - d;
  }
  return { dabs: out, carry };
}

// ——— Simetri ———
// mode: none | v (dikey eksen) | h (yatay eksen) | quad (ikisi) | radial (n kol) | kaleido (n kol + ayna)
export function symmetryMaps(mode, cx, cy, n = 6) {
  const I = p => p;
  const mx = p => ({ ...p, x: 2 * cx - p.x, dir: p.dir != null ? Math.PI - p.dir : p.dir });
  const my = p => ({ ...p, y: 2 * cy - p.y, dir: p.dir != null ? -p.dir : p.dir });
  const rot = a => p => { const dx = p.x - cx, dy = p.y - cy, c = Math.cos(a), s = Math.sin(a); return { ...p, x: cx + dx * c - dy * s, y: cy + dx * s + dy * c, dir: p.dir != null ? p.dir + a : p.dir }; };
  if (mode === 'v') return [I, mx];
  if (mode === 'h') return [I, my];
  if (mode === 'quad') return [I, mx, my, p => mx(my(p))];
  if (mode === 'radial' || mode === 'kaleido') {
    const k = Math.max(2, Math.min(24, n | 0)), out = [];
    for (let i = 0; i < k; i++) { const r = rot((i * 2 * Math.PI) / k); out.push(r); if (mode === 'kaleido') out.push(p => r(mx(p))); }
    return out;
  }
  return [I];
}
export const SYMMETRY = [
  { id: 'none', label: 'Kapalı' }, { id: 'v', label: 'Dikey ayna' }, { id: 'h', label: 'Yatay ayna' },
  { id: 'quad', label: 'Dört köşe' }, { id: 'radial', label: 'Çiçek (döner)' }, { id: 'kaleido', label: 'Kaleydoskop' },
];

// ——— Yardımcılar ———
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function pathLength(pts) { let s = 0; for (let i = 1; i < pts.length; i++) s += dist(pts[i], pts[i - 1]); return s; }
export function resample(pts, n = 64) {
  const L = pathLength(pts); if (pts.length < 2 || L <= 0) return pts.map(p => ({ x: p.x, y: p.y }));
  const step = L / (n - 1), out = [{ x: pts[0].x, y: pts[0].y }]; let acc = 0;
  for (let i = 1; i < pts.length && out.length < n; i++) {
    let a = pts[i - 1]; const b = pts[i]; let d = dist(a, b);
    while (acc + d >= step && out.length < n) {
      const t = (step - acc) / d, q = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      out.push(q); a = q; d = dist(a, b); acc = 0;
    }
    acc += d;
  }
  while (out.length < n) out.push({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y });
  return out;
}
function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0;
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}
// Ramer–Douglas–Peucker sadeleştirme
export function simplify(pts, eps) {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const st = [[0, pts.length - 1]];
  while (st.length) {
    const [i, j] = st.pop(); let m = -1, md = eps;
    for (let k = i + 1; k < j; k++) { const d = segDist(pts[k], pts[i], pts[j]); if (d > md) { md = d; m = k; } }
    if (m > 0) { keep[m] = 1; st.push([i, m], [m, j]); }
  }
  return pts.filter((_, i) => keep[i]);
}
const turn = (a, b, c) => { const a1 = Math.atan2(b.y - a.y, b.x - a.x), a2 = Math.atan2(c.y - b.y, c.x - b.x); let d = Math.abs(a2 - a1); if (d > Math.PI) d = 2 * Math.PI - d; return d; };

// ——— Şekil tanıma: kaba çizim → temiz daire, elips, dikdörtgen, üçgen, çizgi, ok ———
export function recognizeShape(raw) {
  const pts = (raw || []).filter((p, i, a) => !i || dist(p, a[i - 1]) > 0.01);
  if (pts.length < 5) return null;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  const diag = Math.hypot(x1 - x0, y1 - y0); if (diag < 12) return null;
  const P = resample(pts, 96), len = pathLength(P);
  const gap = dist(P[0], P[P.length - 1]);
  const closed = gap < 0.22 * diag && len > 1.6 * diag;
  if (!closed) {
    const A = P[0], B = P[P.length - 1], ch = dist(A, B);
    const dev = Math.max(...P.map(p => segDist(p, A, B)));
    if (ch > 0.8 * len && dev < 0.07 * ch) return { kind: 'line', x1: A.x, y1: A.y, x2: B.x, y2: B.y, score: 1 - dev / (0.07 * ch) };
    // ok: başlangıçtan en uzak nokta uçtur; oraya kadar düz gövde, sonrası uca yakın, geriye dönük kanatlar
    let ti = 0, td = 0; P.forEach((p, i) => { const d = dist(p, A); if (d > td) { td = d; ti = i; } });
    const tip = P[ti], shaft = P.slice(0, ti + 1), tail = P.slice(ti);
    if (ti > 8 && tail.length > 4) {
      const sdev = Math.max(...shaft.map(p => segDist(p, A, tip)));
      const tl = pathLength(tail), ux = (tip.x - A.x) / td, uy = (tip.y - A.y) / td;
      const near = tail.every(p => dist(p, tip) < 0.5 * td);
      const back = tail.slice(1).reduce((s, p) => s + ((p.x - tip.x) * ux + (p.y - tip.y) * uy), 0) / (tail.length - 1);
      const side = tail.map(p => (p.x - tip.x) * uy - (p.y - tip.y) * ux);
      const reach = Math.max(...side.map(Math.abs));
      if (sdev < 0.09 * td && tl > 0.12 * td && near && back < -0.03 * td && reach > 0.06 * td)
        return { kind: 'arrow', x1: A.x, y1: A.y, x2: tip.x, y2: tip.y, head: Math.min(0.45 * td, Math.max(reach, -back) * 1.1), score: 0.8 };
    }
    return null;
  }
  // kapalı: önce elips uyumu (ana eksenlere göre)
  const n = P.length - 1, Q = P.slice(0, n);
  let cx = 0, cy = 0; for (const p of Q) { cx += p.x; cy += p.y; } cx /= n; cy /= n;
  let sxx = 0, syy = 0, sxy = 0; for (const p of Q) { const dx = p.x - cx, dy = p.y - cy; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; }
  const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), c = Math.cos(th), s = Math.sin(th);
  const U = Q.map(p => ({ x: (p.x - cx) * c + (p.y - cy) * s, y: -(p.x - cx) * s + (p.y - cy) * c }));
  let ux0 = Infinity, ux1 = -Infinity, uy0 = Infinity, uy1 = -Infinity; for (const u of U) { ux0 = Math.min(ux0, u.x); ux1 = Math.max(ux1, u.x); uy0 = Math.min(uy0, u.y); uy1 = Math.max(uy1, u.y); }
  const ax = (ux1 - ux0) / 2 || 1, ay = (uy1 - uy0) / 2 || 1, mx = (ux0 + ux1) / 2, my = (uy0 + uy1) / 2;
  const rs = U.map(u => Math.hypot((u.x - mx) / ax, (u.y - my) / ay));
  const rm = rs.reduce((a, b) => a + b, 0) / rs.length, cv = Math.sqrt(rs.reduce((a, b) => a + (b - rm) ** 2, 0) / rs.length) / (rm || 1);
  const ecx = cx + mx * c - my * s, ecy = cy + mx * s + my * c;
  const ellipse = () => {
    let rx = ax, ry = ay, rot = th * 180 / Math.PI;
    if (Math.max(rx, ry) / Math.min(rx, ry) < 1.18) { rx = ry = (rx + ry) / 2; rot = 0; }
    return { kind: rx === ry ? 'circle' : 'ellipse', cx: ecx, cy: ecy, rx, ry, rot: snapRot(rot), score: 1 - cv };
  };
  if (cv < 0.075) return ellipse();
  // çokgen: köşe sayısı (en uzak noktadan başlayarak sadeleştir)
  let si = 0, sd = 0; Q.forEach((p, i) => { const d = Math.hypot(p.x - cx, p.y - cy); if (d > sd) { sd = d; si = i; } });
  const loop = [...Q.slice(si), ...Q.slice(0, si), Q[si]];
  let V = simplify(loop, 0.06 * diag).slice(0, -1);
  for (let changed = true; changed && V.length > 2;) {
    changed = false;
    for (let i = 0; i < V.length; i++) {
      const a = V[(i - 1 + V.length) % V.length], b = V[i], cc = V[(i + 1) % V.length];
      if (turn(a, b, cc) < 0.5 || dist(a, b) < 0.08 * diag) { V.splice(i, 1); changed = true; break; }
    }
  }
  if (V.length === 4) {
    const ang = V.map((b, i) => turn(V[(i + 3) % 4], b, V[(i + 1) % 4]));
    if (ang.every(a => Math.abs(a - Math.PI / 2) < 0.55)) {
      // en uzun kenarın açısıyla döndürülmüş kutu
      let best = 0, bl = 0; for (let i = 0; i < 4; i++) { const l = dist(V[i], V[(i + 1) % 4]); if (l > bl) { bl = l; best = i; } }
      const a = Math.atan2(V[(best + 1) % 4].y - V[best].y, V[(best + 1) % 4].x - V[best].x);
      let rot = snapRot(a * 180 / Math.PI) % 180; if (rot > 90) rot -= 180; if (rot <= -90) rot += 180;
      if (Math.abs(rot) > 45) rot = rot > 0 ? rot - 90 : rot + 90;
      const r = rot * Math.PI / 180, rc = Math.cos(r), rsn = Math.sin(r);
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const p of Q) { const u = p.x * rc + p.y * rsn, v = -p.x * rsn + p.y * rc; a0 = Math.min(a0, u); a1 = Math.max(a1, u); b0 = Math.min(b0, v); b1 = Math.max(b1, v); }
      // köşe yuvarlaklığı yüzünden kutu biraz büyük çıkar: köşe noktalarıyla ortala
      const mu = (a0 + a1) / 2, mv = (b0 + b1) / 2;
      return { kind: 'rect', cx: mu * rc - mv * rsn, cy: mu * rsn + mv * rc, w: a1 - a0, h: b1 - b0, rot, score: 0.85 };
    }
  }
  if (V.length === 3) return { kind: 'triangle', pts: V.map(p => [p.x, p.y]), score: 0.8 };
  if (cv < 0.12) return ellipse();
  return null;
}
function snapRot(deg) {
  let r = ((deg % 180) + 180) % 180; if (r > 90) r -= 180;
  for (const t of [-90, 0, 90]) if (Math.abs(r - t) < 8) return t === -90 ? 90 : t;
  return Math.round(r * 10) / 10;
}
export const SHAPE_NAMES = { line: 'Çizgi', arrow: 'Ok', circle: 'Daire', ellipse: 'Elips', rect: 'Dikdörtgen', triangle: 'Üçgen' };

// Tanınan şekli çizilecek kırık çizgilere çevir (ok: gövde + iki kanat)
export function shapeToPolylines(S, n = 72) {
  if (!S) return [];
  if (S.kind === 'line') return [[{ x: S.x1, y: S.y1 }, { x: S.x2, y: S.y2 }]];
  if (S.kind === 'arrow') {
    const a = Math.atan2(S.y2 - S.y1, S.x2 - S.x1), hd = S.head || Math.hypot(S.x2 - S.x1, S.y2 - S.y1) * 0.25, sp = 0.5;
    const b1 = { x: S.x2 - Math.cos(a - sp) * hd, y: S.y2 - Math.sin(a - sp) * hd }, b2 = { x: S.x2 - Math.cos(a + sp) * hd, y: S.y2 - Math.sin(a + sp) * hd };
    return [[{ x: S.x1, y: S.y1 }, { x: S.x2, y: S.y2 }], [b1, { x: S.x2, y: S.y2 }, b2]];
  }
  if (S.kind === 'circle' || S.kind === 'ellipse') {
    const r = (S.rot || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), out = [];
    for (let i = 0; i <= n; i++) { const t = (i / n) * 2 * Math.PI, x = Math.cos(t) * S.rx, y = Math.sin(t) * S.ry; out.push({ x: S.cx + x * c - y * s, y: S.cy + x * s + y * c }); }
    return [out];
  }
  if (S.kind === 'rect') {
    const r = (S.rot || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), hw = S.w / 2, hh = S.h / 2;
    const P = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh], [-hw, -hh]].map(([x, y]) => ({ x: S.cx + x * c - y * s, y: S.cy + x * s + y * c }));
    return [P];
  }
  if (S.kind === 'triangle') return [[...S.pts, S.pts[0]].map(([x, y]) => ({ x, y }))];
  return [];
}

// Kırık çizgiyi araya noktalar koyarak sıklaştır (temiz şekli fırçayla çizerken damla aralığı için)
export function densify(poly, step = 4) {
  const out = [];
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1], b = poly[i], n = Math.max(1, Math.ceil(dist(a, b) / step));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) out.push({ x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n, p: 0.5 });
  }
  return out;
}

// ——— Çizgi → kalem noktaları (sonradan Kalem aracıyla düzenlenebilen vektör) ———
// anchor: { x, y, in, out } (pathops.anchorsToCmds biçimi). Catmull-Rom eğrisi ile yumuşak tutamaklar.
export function fitAnchors(pts, eps = 2, closed = false) {
  let P = simplify(pts.map(p => ({ x: p.x, y: p.y })), eps);
  if (closed && P.length > 3 && dist(P[0], P[P.length - 1]) < eps * 2) P = P.slice(0, -1);
  if (P.length < 2) return P.map(p => ({ ...p, in: null, out: null }));
  const n = P.length, at = i => (closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))]);
  return P.map((p, i) => {
    const a = at(i - 1), b = at(i + 1);
    const tx = (b.x - a.x) / 6, ty = (b.y - a.y) / 6;
    const end = !closed && (i === 0 || i === n - 1);
    return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), in: end && i === 0 ? null : { x: +(p.x - tx).toFixed(2), y: +(p.y - ty).toFixed(2) }, out: end && i === n - 1 ? null : { x: +(p.x + tx).toFixed(2), y: +(p.y + ty).toFixed(2) } };
  });
}

// ——— Çizim kaydı (stüdyo katmanları için JSON) ———
// Bir çizgi: { b: fırça, c: renk, s: kalınlık, o: saydamlık 0-1, m: karışım, sym, pts: [[x,y,p], …] }
export function packStroke(st) {
  return { b: st.brush, c: st.color, s: +(+st.size).toFixed(2), o: +(+st.opacity).toFixed(3), m: st.blend || 'normal', seed: st.seed | 0, sym: st.sym || 'none', pts: st.pts.map(p => [+p.x.toFixed(1), +p.y.toFixed(1), +(p.p ?? 0.5).toFixed(3)]) };
}
export function unpackStroke(o) {
  return { brush: o.b, color: o.c, size: o.s, opacity: o.o, blend: o.m || 'normal', seed: o.seed | 0, sym: o.sym || 'none', pts: (o.pts || []).map(([x, y, p]) => ({ x, y, p })) };
}
