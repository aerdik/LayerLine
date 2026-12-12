// QR kod üretici (ISO/IEC 18004). Bayt kipi, sürüm 1–40, hata düzeltme L/M/Q/H, 8 maskeden en iyisi.
// Dış kütüphane yok. Çıktı: { size, get(x,y) } ve vektör yol (path) olarak çizim.

const ECC = { L: 0, M: 1, Q: 2, H: 3 };
const ECC_BITS = { L: 1, M: 0, Q: 3, H: 2 };
// [sürüm][ecc] → blok başına hata düzeltme baytı ve blok sayısı (Nayuki tabloları)
const ECW = [
  [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
];
const NB = [
  [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
];

function rawModules(v) {
  let r = (16 * v + 128) * v + 64;
  if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; }
  return r;
}
const dataCodewords = (v, e) => Math.floor(rawModules(v) / 8) - ECW[ECC[e]][v] * NB[ECC[e]][v];

// GF(256) Reed–Solomon
function rsMul(x, y) { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z & 255; }
function rsDivisor(deg) {
  const r = new Array(deg).fill(0); r[deg - 1] = 1;
  let root = 1;
  for (let i = 0; i < deg; i++) {
    for (let j = 0; j < r.length; j++) { r[j] = rsMul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; }
    root = rsMul(root, 2);
  }
  return r;
}
function rsRemainder(data, div) {
  const r = div.map(() => 0);
  for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= rsMul(c, f); }); }
  return r;
}

function utf8(str) { return Array.from(new TextEncoder().encode(String(str))); }

export function encodeQR(text, { ecc = 'M', minVersion = 1, boostEcc = true } = {}) {
  const bytes = utf8(text);
  let v, e = ecc;
  for (v = minVersion; v <= 40; v++) {
    const cap = dataCodewords(v, e) * 8;
    const need = 4 + (v < 10 ? 8 : 16) + bytes.length * 8;
    if (need <= cap) break;
  }
  if (v > 40) throw new Error('Yazı QR kod için çok uzun');
  const used = 4 + (v < 10 ? 8 : 16) + bytes.length * 8;
  if (boostEcc) for (const up of ['M', 'Q', 'H']) if (ECC[up] > ECC[e] && used <= dataCodewords(v, up) * 8) e = up;
  // bit akışı
  const bits = [];
  const push = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  push(4, 4); push(bytes.length, v < 10 ? 8 : 16); for (const b of bytes) push(b, 8);
  const capBits = dataCodewords(v, e) * 8;
  push(0, Math.min(4, capBits - bits.length));
  push(0, (8 - bits.length % 8) % 8);
  for (let pad = 0xec; bits.length < capBits; pad ^= 0xec ^ 0x11) push(pad, 8);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  // bloklara böl, hata düzeltme ekle, iç içe geçir
  const nb = NB[ECC[e]][v], ecw = ECW[ECC[e]][v], raw = Math.floor(rawModules(v) / 8);
  const shortN = nb - raw % nb, shortLen = Math.floor(raw / nb);
  const div = rsDivisor(ecw), blocks = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const dat = data.slice(k, k + shortLen - ecw + (i < shortN ? 0 : 1)); k += dat.length;
    const ec = rsRemainder(dat, div);
    if (i < shortN) dat.push(0);
    blocks.push(dat.concat(ec));
  }
  const all = [];
  for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== shortLen - ecw || j >= shortN) all.push(b[i]); });
  // matris
  const N = v * 4 + 17;
  const mod = Array.from({ length: N }, () => new Array(N).fill(false));
  const fn = Array.from({ length: N }, () => new Array(N).fill(false));
  const set = (x, y, d) => { mod[y][x] = d; fn[y][x] = true; };
  for (let i = 0; i < N; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const finder = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)), xx = x + dx, yy = y + dy; if (xx >= 0 && xx < N && yy >= 0 && yy < N) set(xx, yy, d !== 2 && d !== 4); } };
  finder(3, 3); finder(N - 4, 3); finder(3, N - 4);
  const align = [];
  if (v > 1) { const n = Math.floor(v / 7) + 2, step = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2; align.push(6); for (let p = N - 7; align.length < n; p -= step) align.splice(1, 0, p); }
  align.forEach((a, i) => align.forEach((b, j) => { if ((i === 0 && j === 0) || (i === 0 && j === align.length - 1) || (i === align.length - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(a + dx, b + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
  const drawFormat = (mask) => {
    const d = (ECC_BITS[e] << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((d << 10) | r) ^ 0x5412, g = i => ((b >>> i) & 1) !== 0;
    for (let i = 0; i <= 5; i++) set(8, i, g(i));
    set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, g(i));
    for (let i = 0; i < 8; i++) set(N - 1 - i, 8, g(i));
    for (let i = 8; i < 15; i++) set(8, N - 15 + i, g(i));
    set(8, N - 8, true);
  };
  drawFormat(0);
  if (v >= 7) {
    let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const b = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const bit = ((b >>> i) & 1) !== 0, a = N - 11 + i % 3, c = Math.floor(i / 3); set(a, c, bit); set(c, a, bit); }
  }
  // veri yerleştir (zikzak)
  let i = 0;
  for (let right = N - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < N; vert++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? N - 1 - vert : vert;
      if (!fn[y][x] && i < all.length * 8) { mod[y][x] = ((all[i >>> 3] >>> (7 - (i & 7))) & 1) !== 0; i++; }
    }
  }
  const maskFn = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0, (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];
  const applyMask = mk => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!fn[y][x] && maskFn[mk](x, y)) mod[y][x] = !mod[y][x]; };
  let best = 0, bestPen = Infinity;
  for (let mk = 0; mk < 8; mk++) { applyMask(mk); drawFormat(mk); const p = penalty(mod, N); if (p < bestPen) { bestPen = p; best = mk; } applyMask(mk); }
  applyMask(best); drawFormat(best);
  return { size: N, version: v, ecc: e, mask: best, get: (x, y) => x >= 0 && y >= 0 && x < N && y < N && mod[y][x], rows: mod };
}

function penalty(m, N) {
  let r = 0;
  const runs = line => { let p = 0, c = 1; for (let i = 1; i <= line.length; i++) { if (i < line.length && line[i] === line[i - 1]) c++; else { if (c >= 5) p += c - 2; c = 1; } } return p; };
  const pat = line => { let p = 0; const s = line.map(b => (b ? 1 : 0)).join(''); const a = '10111010000', b = '00001011101'; for (let i = 0; i + 11 <= s.length; i++) { const t = s.substr(i, 11); if (t === a || t === b) p += 40; } return p; };
  for (let y = 0; y < N; y++) { r += runs(m[y]) + pat(m[y]); }
  for (let x = 0; x < N; x++) { const col = m.map(row => row[x]); r += runs(col) + pat(col); }
  for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) { const c = m[y][x]; if (c === m[y][x + 1] && c === m[y + 1][x] && c === m[y + 1][x + 1]) r += 3; }
  let dark = 0; for (const row of m) for (const b of row) if (b) dark++;
  const total = N * N, k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
  return r + Math.max(0, k) * 10;
}

// Modülleri tek vektör yola çevir. style: 'square' | 'dots' | 'rounded'. Sessiz alan (quiet) modül cinsinden.
// clear: ortada logo için boş bırakılacak oran (0..0.3)
export function qrPath(q, { style = 'square', quiet = 2, clear = 0 } = {}) {
  const N = q.size, T = N + quiet * 2, f = v => +v.toFixed(3);
  const c0 = (N - Math.round(N * clear)) / 2, c1 = N - c0;
  const inClear = (x, y) => clear > 0 && x >= Math.floor(c0) - 0.5 && x < Math.ceil(c1) + 0.5 && y >= Math.floor(c0) - 0.5 && y < Math.ceil(c1) + 0.5;
  const isFinder = (x, y) => (x < 7 && y < 7) || (x >= N - 7 && y < 7) || (x < 7 && y >= N - 7);
  const parts = [];
  const rect = (x, y, w, h) => parts.push(`M${f(x)} ${f(y)} L${f(x + w)} ${f(y)} L${f(x + w)} ${f(y + h)} L${f(x)} ${f(y + h)} Z`);
  const holeRect = (x, y, w, h) => parts.push(`M${f(x)} ${f(y)} L${f(x)} ${f(y + h)} L${f(x + w)} ${f(y + h)} L${f(x + w)} ${f(y)} Z`);
  const K = 0.5523;
  const circle = (cx, cy, r, ccw = false) => {
    const k = r * K;
    parts.push(ccw
      ? `M${f(cx)} ${f(cy - r)} C${f(cx - k)} ${f(cy - r)} ${f(cx - r)} ${f(cy - k)} ${f(cx - r)} ${f(cy)} C${f(cx - r)} ${f(cy + k)} ${f(cx - k)} ${f(cy + r)} ${f(cx)} ${f(cy + r)} C${f(cx + k)} ${f(cy + r)} ${f(cx + r)} ${f(cy + k)} ${f(cx + r)} ${f(cy)} C${f(cx + r)} ${f(cy - k)} ${f(cx + k)} ${f(cy - r)} ${f(cx)} ${f(cy - r)} Z`
      : `M${f(cx)} ${f(cy - r)} C${f(cx + k)} ${f(cy - r)} ${f(cx + r)} ${f(cy - k)} ${f(cx + r)} ${f(cy)} C${f(cx + r)} ${f(cy + k)} ${f(cx + k)} ${f(cy + r)} ${f(cx)} ${f(cy + r)} C${f(cx - k)} ${f(cy + r)} ${f(cx - r)} ${f(cy + k)} ${f(cx - r)} ${f(cy)} C${f(cx - r)} ${f(cy - k)} ${f(cx - k)} ${f(cy - r)} ${f(cx)} ${f(cy - r)} Z`);
  };
  const rrect = (x, y, w, h, r, ccw = false) => {
    const k = r * (1 - K);
    if (!ccw) parts.push(`M${f(x + r)} ${f(y)} L${f(x + w - r)} ${f(y)} C${f(x + w - k)} ${f(y)} ${f(x + w)} ${f(y + k)} ${f(x + w)} ${f(y + r)} L${f(x + w)} ${f(y + h - r)} C${f(x + w)} ${f(y + h - k)} ${f(x + w - k)} ${f(y + h)} ${f(x + w - r)} ${f(y + h)} L${f(x + r)} ${f(y + h)} C${f(x + k)} ${f(y + h)} ${f(x)} ${f(y + h - k)} ${f(x)} ${f(y + h - r)} L${f(x)} ${f(y + r)} C${f(x)} ${f(y + k)} ${f(x + k)} ${f(y)} ${f(x + r)} ${f(y)} Z`);
    else parts.push(`M${f(x + r)} ${f(y)} C${f(x + k)} ${f(y)} ${f(x)} ${f(y + k)} ${f(x)} ${f(y + r)} L${f(x)} ${f(y + h - r)} C${f(x)} ${f(y + h - k)} ${f(x + k)} ${f(y + h)} ${f(x + r)} ${f(y + h)} L${f(x + w - r)} ${f(y + h)} C${f(x + w - k)} ${f(y + h)} ${f(x + w)} ${f(y + h - k)} ${f(x + w)} ${f(y + h - r)} L${f(x + w)} ${f(y + r)} C${f(x + w)} ${f(y + k)} ${f(x + w - k)} ${f(y)} ${f(x + w - r)} ${f(y)} Z`);
  };
  // Bulucu kareler (köşe gözleri) tek parça çizilir; stile göre köşesi yuvarlanır
  const eye = (fx, fy) => {
    const x = fx + quiet, y = fy + quiet;
    if (style === 'square') { rect(x, y, 7, 7); holeRect(x + 1, y + 1, 5, 5); rect(x + 2, y + 2, 3, 3); }
    else { rrect(x, y, 7, 7, 2); rrect(x + 1, y + 1, 5, 5, 1.3, true); rrect(x + 2, y + 2, 3, 3, style === 'dots' ? 1.5 : 0.9); }
  };
  eye(0, 0); eye(N - 7, 0); eye(0, N - 7);
  for (let y = 0; y < N; y++) {
    if (style === 'square') {
      // yatay koşuları birleştir: daha az nokta, daha temiz vektör
      let x = 0;
      while (x < N) {
        if (q.get(x, y) && !isFinder(x, y) && !inClear(x, y)) { let e = x; while (e + 1 < N && q.get(e + 1, y) && !isFinder(e + 1, y) && !inClear(e + 1, y)) e++; rect(x + quiet, y + quiet, e - x + 1, 1); x = e + 1; }
        else x++;
      }
    } else {
      for (let x = 0; x < N; x++) {
        if (!q.get(x, y) || isFinder(x, y) || inClear(x, y)) continue;
        if (style === 'dots') circle(x + quiet + 0.5, y + quiet + 0.5, 0.46);
        else rrect(x + quiet + 0.04, y + quiet + 0.04, 0.92, 0.92, 0.3);
      }
    }
  }
  return { d: parts.join(' '), vb: [T, T], modules: N };
}

// Hazır içerik biçimleri
export function qrPayload(kind, v = {}) {
  const t = s => String(s ?? '').trim();
  const digits = s => t(s).replace(/[^\d+]/g, '');
  switch (kind) {
    case 'web': { const u = t(v.url); return /^[a-z]+:\/\//i.test(u) ? u : u ? 'https://' + u : ''; }
    case 'phone': return digits(v.phone) ? 'tel:' + digits(v.phone) : '';
    case 'whatsapp': { let n = digits(v.phone).replace(/^\+/, ''); if (n.startsWith('0')) n = '90' + n.slice(1); else if (n.length === 10) n = '90' + n; return n ? `https://wa.me/${n}${t(v.text) ? '?text=' + encodeURIComponent(t(v.text)) : ''}` : ''; }
    case 'instagram': { const u = t(v.user).replace(/^@/, ''); return u ? 'https://instagram.com/' + u : ''; }
    case 'maps': return t(v.url) ? (/^https?:/i.test(t(v.url)) ? t(v.url) : 'https://maps.google.com/?q=' + encodeURIComponent(t(v.url))) : '';
    case 'email': return t(v.email) ? 'mailto:' + t(v.email) : '';
    case 'wifi': { const esc = s => t(s).replace(/([\\;,:"])/g, '\\$1'); return t(v.ssid) ? `WIFI:T:${v.pass ? (v.enc || 'WPA') : 'nopass'};S:${esc(v.ssid)};${v.pass ? 'P:' + esc(v.pass) + ';' : ''};` : ''; }
    case 'vcard': {
      const lines = ['BEGIN:VCARD', 'VERSION:3.0', `FN:${t(v.name)}`];
      if (t(v.org)) lines.push(`ORG:${t(v.org)}`);
      if (digits(v.phone)) lines.push(`TEL;TYPE=CELL:${digits(v.phone)}`);
      if (t(v.email)) lines.push(`EMAIL:${t(v.email)}`);
      if (t(v.url)) lines.push(`URL:${t(v.url)}`);
      if (t(v.address)) lines.push(`ADR:;;${t(v.address).replace(/\n/g, ' ')};;;;`);
      lines.push('END:VCARD');
      return t(v.name) || digits(v.phone) ? lines.join('\n') : '';
    }
    default: return t(v.text);
  }
}
