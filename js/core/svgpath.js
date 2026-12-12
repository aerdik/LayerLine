// Tam SVG path dilini (göreli komutlar, H V S T A dahil) uygulamanın kendi
// mutlak M L C Q Z alt kümesine çevirir. Yaylar (A) kübik eğrilere bölünür.

const f = v => +(+v).toFixed(3);
const TOKEN = /([MmLlHhVvCcSsQqTtAaZz])|(-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/g;
const ARGS = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

function tokens(d) {
  const out = [];
  let m;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(d))) out.push(m[1] ? m[1] : Number(m[2]));
  return out;
}

// Yay bayrakları sıkışık yazılabilir ("a1 1 0 011 1"): sayıları elle ayıkla
function arcArgs(str) {
  const nums = [];
  let i = 0;
  const num = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/i;
  while (i < str.length) {
    const ch = str[i];
    if (ch === ' ' || ch === ',' || ch === '\n' || ch === '\t') { i++; continue; }
    const k = nums.length % 7;
    if (k === 3 || k === 4) { if (ch === '0' || ch === '1') { nums.push(+ch); i++; continue; } }
    const m = str.slice(i).match(num);
    if (!m) { i++; continue; }
    nums.push(Number(m[0])); i += m[0].length;
  }
  return nums;
}

// Yayı merkez biçimine çevirip ≤90° parçalara böler; her parça [c1x,c1y,c2x,c2y,x,y]
export function arcToCubics(x1, y1, rx, ry, phi, fa, fs, x2, y2) {
  if (x1 === x2 && y1 === y2) return [];
  rx = Math.abs(rx); ry = Math.abs(ry);
  if (!rx || !ry) return [[x1, y1, x2, y2, x2, y2]];
  const p = phi * Math.PI / 180, cp = Math.cos(p), sp = Math.sin(p);
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  const x1p = cp * dx + sp * dy, y1p = -sp * dx + cp * dy;
  const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
  if (lam > 1) { const s = Math.sqrt(lam); rx *= s; ry *= s; }
  const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
  const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
  let co = Math.sqrt(Math.max(0, num / den));
  if (fa === fs) co = -co;
  const cxp = co * rx * y1p / ry, cyp = -co * ry * x1p / rx;
  const cx = cp * cxp - sp * cyp + (x1 + x2) / 2, cy = sp * cxp + cp * cyp + (y1 + y2) / 2;
  const ang = (ux, uy, vx, vy) => { const a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); return a; };
  const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
  let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
  if (!fs && dt > 0) dt -= 2 * Math.PI;
  else if (fs && dt < 0) dt += 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9));
  const seg = dt / n, k = 4 / 3 * Math.tan(seg / 4);
  const out = [];
  const P = (t) => [cx + rx * Math.cos(t) * cp - ry * Math.sin(t) * sp, cy + rx * Math.cos(t) * sp + ry * Math.sin(t) * cp];
  const D = (t) => [-rx * Math.sin(t) * cp - ry * Math.cos(t) * sp, -rx * Math.sin(t) * sp + ry * Math.cos(t) * cp];
  for (let i = 0; i < n; i++) {
    const a = t1 + i * seg, b = a + seg;
    const [ax, ay] = P(a), [bx, by] = P(b), [dax, day] = D(a), [dbx, dby] = D(b);
    out.push([ax + k * dax, ay + k * day, bx - k * dbx, by - k * dby, bx, by]);
  }
  out[out.length - 1][4] = x2; out[out.length - 1][5] = y2;
  return out;
}

// Herhangi bir SVG d → mutlak "M L C Q Z" dizisi
export function normalizeSvgPath(d) {
  const src = String(d || '');
  // Yay içeren komutların argümanlarını ayrı oku (bayrak sıkışması)
  const parts = [];
  const re = /([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)/g;
  let m;
  while ((m = re.exec(src))) {
    const c = m[1];
    const nums = c === 'A' || c === 'a' ? arcArgs(m[2]) : tokens(m[2]).filter(x => typeof x === 'number');
    parts.push([c, nums]);
  }
  const out = [];
  let x = 0, y = 0, sx = 0, sy = 0, lc = null, lq = null;
  for (const [c0, nums] of parts) {
    const up = c0.toUpperCase(), rel = c0 !== up, n = ARGS[up];
    if (up === 'Z') { out.push('Z'); x = sx; y = sy; lc = lq = null; continue; }
    if (!n) continue;
    for (let i = 0; i + n <= nums.length; i += n) {
      const a = nums.slice(i, i + n);
      const cmd = up === 'M' && i > 0 ? 'L' : up;
      if (cmd === 'M') { x = rel ? x + a[0] : a[0]; y = rel ? y + a[1] : a[1]; sx = x; sy = y; out.push(`M${f(x)} ${f(y)}`); lc = lq = null; }
      else if (cmd === 'L') { x = rel ? x + a[0] : a[0]; y = rel ? y + a[1] : a[1]; out.push(`L${f(x)} ${f(y)}`); lc = lq = null; }
      else if (cmd === 'H') { x = rel ? x + a[0] : a[0]; out.push(`L${f(x)} ${f(y)}`); lc = lq = null; }
      else if (cmd === 'V') { y = rel ? y + a[0] : a[0]; out.push(`L${f(x)} ${f(y)}`); lc = lq = null; }
      else if (cmd === 'C' || cmd === 'S') {
        let x1, y1, x2, y2, ex, ey;
        if (cmd === 'C') { [x1, y1, x2, y2, ex, ey] = rel ? [x + a[0], y + a[1], x + a[2], y + a[3], x + a[4], y + a[5]] : a; }
        else { x1 = lc ? 2 * x - lc[0] : x; y1 = lc ? 2 * y - lc[1] : y; [x2, y2, ex, ey] = rel ? [x + a[0], y + a[1], x + a[2], y + a[3]] : a; }
        out.push(`C${f(x1)} ${f(y1)} ${f(x2)} ${f(y2)} ${f(ex)} ${f(ey)}`);
        lc = [x2, y2]; lq = null; x = ex; y = ey;
      } else if (cmd === 'Q' || cmd === 'T') {
        let x1, y1, ex, ey;
        if (cmd === 'Q') { [x1, y1, ex, ey] = rel ? [x + a[0], y + a[1], x + a[2], y + a[3]] : a; }
        else { x1 = lq ? 2 * x - lq[0] : x; y1 = lq ? 2 * y - lq[1] : y; [ex, ey] = rel ? [x + a[0], y + a[1]] : a; }
        out.push(`Q${f(x1)} ${f(y1)} ${f(ex)} ${f(ey)}`);
        lq = [x1, y1]; lc = null; x = ex; y = ey;
      } else if (cmd === 'A') {
        const ex = rel ? x + a[5] : a[5], ey = rel ? y + a[6] : a[6];
        for (const c of arcToCubics(x, y, a[0], a[1], a[2], a[3], a[4], ex, ey)) out.push(`C${c.map(f).join(' ')}`);
        x = ex; y = ey; lc = lq = null;
      }
    }
  }
  return out.join(' ');
}

// Tek veya çok yollu SVG metninden { d, vb } çıkar (basit içe aktarma için)
export function svgToPath(svgText) {
  const vbm = String(svgText).match(/viewBox\s*=\s*["']([^"']+)["']/i);
  const vbn = vbm ? vbm[1].trim().split(/[\s,]+/).map(Number) : [0, 0, 24, 24];
  const ds = [...String(svgText).matchAll(/<path[^>]*\sd\s*=\s*["']([^"']+)["']/gi)].map(m => m[1]);
  let d = ds.map(normalizeSvgPath).join(' ');
  if (vbn[0] || vbn[1]) d = shiftPath(d, -vbn[0], -vbn[1]);
  return { d, vb: [vbn[2] || 24, vbn[3] || 24] };
}

export function shiftPath(d, dx, dy) {
  return d.replace(/([MLCQ])([^MLCQZ]*)/g, (all, c, rest) => {
    const n = rest.trim().split(/\s+/).map(Number);
    for (let i = 0; i < n.length; i += 2) { n[i] = f(n[i] + dx); n[i + 1] = f(n[i + 1] + dy); }
    return c + n.join(' ') + ' ';
  }).trim();
}
