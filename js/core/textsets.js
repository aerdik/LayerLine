// Hazır yazı şablonları: başlık + alt yazı, fiyat, kampanya, emlak, menü, tebrik, alıntı, çağrı ve
// efektli yazılar. Her şablon birbirine bağlı yazı ve kutu katmanlarıdır (aynı `link`).
// İlk yazı katmanı (çapa) `tset` bilgisini taşır; diğer yazılar ve kutular `ts` bilgisini taşır.
// Yazı değişince flowTextSet hepsini alt alta yeniden dizer, kutuları yazıya göre büyütür.
// Renkler markadan gelir (main/acc/…); tasarımların hepsi özgündür.
import { uid, clone, deg2rad, luminance } from './util.js';
import { createShapeLayer, createTextLayer, addLayer, uniqueName } from './doc.js';
import { makeFx } from './effects.js';
import { palette, roughLayout, groupExtent } from './materials.js';
import { TEXT_SET_DATA, TS_CATS } from './textsetdata.js';

export { TS_CATS };

// El yazısı fontlar: yazı tipi çifti değişirken "vurgu" sayılır
export const SCRIPT_FONTS = new Set(['Great Vibes', 'Allura', 'Parisienne', 'Dancing Script', 'Pacifico', 'Sacramento', 'Alex Brush', 'Yellowtail', 'Caveat', 'Kaushan Script', 'Pinyon Script', 'Italianno', 'Damion', 'Courgette', 'Kalam', 'Petit Formal Script', 'Allison', 'Birthstone', 'Ephesis', 'Imperial Script', 'Ms Madi', 'Corinthia', 'Lavishly Yours', 'Mea Culpa', 'Bad Script', 'Marck Script', 'Playball', 'Yesteryear', 'Arizonia', 'Patrick Hand', 'Shadows Into Light Two', 'WindSong', 'Luxurious Script', 'Bonheur Royale', 'Passions Conflict', 'Sassy Frass', 'Comforter', 'Lobster']);

// ——— Katalog ———
const CAT = [];
for (const it of TEXT_SET_DATA) {
  const texts = it.parts.filter(p => p.k === 't');
  CAT.push({ ...it, kw: [it.kw || '', ...texts.map(p => p.text.replace(/\n/g, ' '))].join(' ').toLocaleLowerCase('tr') });
}
export const TEXT_SETS = CAT;
export const TS_COUNT = CAT.length;
export const tsById = id => CAT.find(x => x.id === id) || null;
export const tsFonts = item => [...new Set(item.parts.filter(p => p.k === 't').map(p => `${p.font}|${p.w || 400}|${p.it ? 1 : 0}`))].map(s => { const [f, w, i] = s.split('|'); return { family: f, weight: +w, italic: i === '1' }; });

// ——— Renk ———
const RAW = { white: '#ffffff', black: '#16181d', gold: '#c9a24a', red: '#e3342f', yellow: '#ffc928', cream: '#f4ead9', gray: '#9aa0a8', none: 'transparent' };
export function tsPalette(color, colors = {}) {
  const p = palette(color, colors);
  const ink = c => (luminance(c) > 0.55 ? '#16181d' : '#ffffff');
  return { ...p, light: '#ffffff', onMain: ink(p.main), onAcc: ink(p.acc), soft: mix(p.main, '#ffffff', 0.82) };
}
function mix(a, b, t) {
  const pa = hexRgb(a), pb = hexRgb(b); if (!pa || !pb) return a;
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
function hexRgb(c) { const m = /^#([0-9a-f]{6})$/i.exec(c || ''); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : null; }
export function tok(t, pal) {
  if (!t) return pal.main;
  if (t[0] === '#' || t === 'transparent') return t;
  return pal[t] || RAW[t] || pal.main;
}

// ——— Grup ———
export function textSetGroup(doc, L) {
  if (!L || !L.link) return L && L.tset ? { anchor: L, layers: [L] } : null;
  const ls = doc.layers.filter(o => o.link === L.link);
  const anchor = ls.find(o => o.tset);
  return anchor ? { anchor, layers: ls } : null;
}
export const isTextSet = (doc, L) => !!(L && (L.tset || L.ts) && textSetGroup(doc, L));

// ——— Boyama: şablondaki renk adlarını katmanlara yaz ———
function paintText(L, pal, u) {
  const s = L.ts.st, k = L.size;
  L.fill = s.g ? { type: 'linear', color: tok(s.g[0], pal), color2: tok(s.g[1], pal), angle: s.g[2] ?? 90 } : { type: 'solid', color: tok(s.p || 'light', pal), color2: tok(s.p || 'light', pal), angle: 90 };
  L.stroke = s.s ? { on: true, color: tok(s.s[0], pal), width: Math.max(1, Math.round(s.s[1] * k * 10) / 10) } : { on: false, color: '#000000', width: 4 };
  L.shadow = s.sh ? { on: true, color: tok(s.sh[0], pal), blur: Math.round(s.sh[1] * k), dx: Math.round((s.sh[3] || 0) * k), dy: Math.round(s.sh[2] * k), opacity: s.sh[4] ?? 0.5 } : { on: false, color: '#000000', blur: 12, dx: 0, dy: 4, opacity: 0.5 };
  L.effects = (s.fx || []).map(([type, o]) => {
    const over = {};
    // kontur kalınlığı yazı boyuna, parlama/gölge/uzun gölge ölçüsü tasarım birimine (u) göre
    for (const [key, v] of Object.entries(o || {})) over[key] = key.startsWith('color') ? tok(v, pal) : (['width', 'width2'].includes(key) ? Math.round(v * k * 10) / 10 : ['dx', 'dy', 'blur', 'size', 'length'].includes(key) ? Math.round(v * (u || k * 0.1) * 10) / 10 : v);
    return makeFx(type, over);
  });
  L.opacity = s.op ?? 1;
  L.ts.sz0 = k;
}
function paintBox(B, pal, u) {
  const s = B.ts.st;
  const line = B.ts.kind === 'frame';
  B.fill = s.g ? { on: !line, type: 'linear', color: tok(s.g[0], pal), color2: tok(s.g[1], pal), angle: s.g[2] ?? 90 } : { on: !line, type: 'solid', color: tok(s.p || 'main', pal), color2: tok(s.p || 'main', pal), angle: 90 };
  const sw = s.st ? s.st[1] * u : (line ? (s.t || 0.35) * u : 0);
  B.stroke = line || s.st ? { on: true, color: tok(s.st ? s.st[0] : (s.p || 'main'), pal), width: Math.max(1, Math.round(sw * 10) / 10) } : { on: false, color: '#000000', width: 2 };
  B.effects = (s.fx || []).map(([type, o]) => {
    const over = {};
    for (const [key, v] of Object.entries(o || {})) over[key] = key.startsWith('color') ? tok(v, pal) : (['dx', 'dy', 'blur', 'size', 'width', 'width2', 'length'].includes(key) ? Math.round(v * u * 10) / 10 : v);
    return makeFx(type, over);
  });
  B.opacity = s.op ?? 1;
}
export function paintTextSet(layers, pal) {
  const A = layers.find(o => o.tset); const u = A ? A.tset.u : 10;
  for (const L of layers) { if (L.type === 'text' && L.ts) paintText(L, pal, u); else if (L.ts?.box) paintBox(L, pal, u); }
}

// ——— Kurulum ———
// u: şablonun birimi (kısa kenarın yüzde biri × ölçek). Yazı boyları ve boşluklar bu birimle yazılır.
export function buildTextSet(doc, item, { colors = {}, color = null, x = doc.w / 2, y = doc.h / 2, scale = 1, layout = roughLayout, fonts = null } = {}) {
  const m = Math.min(doc.w, doc.h), u = m * 0.01 * scale * (item.scale || 1), link = uid('ln');
  const texts = [], boxes = [];
  let ti = 0;
  for (const p of item.parts) {
    if (p.k !== 't') continue;
    const fam = fonts && p.role !== 'fixed' ? (fonts[roleOf(p, item)] || p.font) : p.font;
    const T = createTextLayer(doc, { text: p.text, font: fam, weight: p.w || 400, italic: !!p.it, size: Math.max(5, Math.round(p.sz * u * 10) / 10), lineHeight: p.lh || 1.1, tracking: p.tr || 0, upper: !!p.up, align: p.al || item.al || 'center', curve: p.cv || 0, autoW: true, link });
    T.name = 'Yazı: ' + String(p.text).split('\n')[0].slice(0, 24);
    T.ts = { i: ti, gap: p.gap ?? (ti ? 1.2 : 0), j: !!p.j, jg: p.jg ?? 1, va: p.va || 'base', rot: p.rot || 0, role: roleOf(p, item), font0: p.font, st: { p: p.p, g: p.g, s: p.s, sh: p.sh, fx: p.fx, op: p.op } };
    texts.push(T); ti++;
  }
  for (const p of item.parts) {
    if (p.k !== 'b') continue;
    const sides = p.kind === 'lines' ? ['l', 'r'] : [null];
    for (const side of sides) {
      const kind = p.kind === 'dot' ? 'ellipse' : 'rect';
      const B = createShapeLayer(doc, kind, { link, w: 10, h: 10 });
      B.name = 'Kutu: ' + (BOX_NAMES[p.kind] || p.kind);
      B.ts = { box: true, of: p.of ?? 0, kind: p.kind, row: !!p.row, side, px: p.px ?? 0.4, py: p.py ?? 0.18, r: p.r ?? 0, t: p.t ?? 0.5, len: p.len ?? 6, g: p.gp ?? 1.2, fr: p.fr ?? 1, rot: p.rot || 0, st: { p: p.p, g: p.g, st: p.st, t: p.t, fx: p.fx, op: p.op } };
      boxes.push(B);
    }
  }
  const A = texts[0];
  A.tset = { id: item.id, color: color || item.color || 'marka', u, ax: 0, ay: 0, al: item.al || 'center', pair: null };
  const layers = [...boxes, ...texts];
  paintTextSet(layers, tsPalette(A.tset.color, colors));
  A.tset.colors = { primary: colors.primary, accent: colors.accent || colors.secondary };
  // İlk dizilişte bloğun ortası (x, y) olsun
  A.x = x; A.y = y; A.tset.cx = x; A.tset.cy = y; A.tset.fresh = true;
  flowTextSet(doc, A, layout, layers);
  return layers;
}
const BOX_NAMES = { box: 'zemin', frame: 'çerçeve', under: 'alt çizgi', over: 'üst çizgi', strike: 'üstü çizili', mark: 'vurgu', lines: 'yan çizgi', dot: 'daire' };
function roleOf(p, item) {
  if (p.role) return p.role;
  if (SCRIPT_FONTS.has(p.font)) return 'accent';
  const max = Math.max(...item.parts.filter(q => q.k === 't' && !SCRIPT_FONTS.has(q.font)).map(q => q.sz));
  return p.sz >= max * 0.7 ? 'head' : 'body';
}
export function addTextSet(doc, item, opts = {}) {
  const ls = buildTextSet(doc, item, opts);
  for (const L of ls) addLayer(doc, L);
  return ls;
}

// ——— Ölçüm ———
function measure(T, layout) {
  const lay = layout({ ...T, w: 1e7 });
  const nat = Math.max(0, ...lay.lines.map(l => l.width));
  let w = Math.max(Math.ceil(nat + T.size * 0.12), T.size * 0.6);
  const full = layout({ ...T, w });
  let hh = Math.max(full.height, T.size * 0.5);
  if (full.curve) w = Math.ceil(full.curve.width + T.size * 0.1);
  const n = Math.max(1, (full.lines || lay.lines).length), lh = (T.lineHeight || 1.1) * T.size;
  const blFirst = ((T.lineHeight || 1.1) - 1) / 2 * T.size + 0.8 * T.size;
  return { w, h: hh, n, lh, blLast: full.curve ? hh * 0.62 : blFirst + (n - 1) * lh };
}

// ——— Yerleşim ———
// Yazılar satırlara dizilir (j: bir önceki yazının yanına), satırlar alt alta durur. Kutular yazıya,
// satıra ya da bütün bloğa sarılır. Blok ortası sabit kalır; grup dönmüşse yerel eksende çalışır.
export function flowTextSet(doc, any, layout = roughLayout, layersIn = null) {
  const g = layersIn ? { anchor: layersIn.find(o => o.tset), layers: layersIn } : textSetGroup(doc, any);
  if (!g || !g.anchor) return false;
  if (!layersIn && !g.anchor.link) return false;
  const A = g.anchor, S = A.tset;
  const texts = g.layers.filter(o => o.type === 'text' && o.ts).sort((a, b) => a.ts.i - b.ts.i);
  const boxes = g.layers.filter(o => o.ts?.box);
  if (!texts.length) return false;
  // 1) Birim: grup büyütüldüyse çapa yazının boyu oranında
  const p0 = tsById(S.id)?.parts.filter(p => p.k === 't')[A.ts.i];
  const uNow = p0 && A.ts.sz0 ? S.u * (A.size / A.ts.sz0) : S.u;
  const ku = uNow / S.u;
  // dönme: çapanın kendi eğikliği çıkınca bloğun açısı
  const rot = ((A.rot || 0) - (A.ts.rot || 0) + 540) % 360 - 180;
  const a = deg2rad(rot), cs = Math.cos(a), sn = Math.sin(a);
  // blok ortası: çapanın konumundan geri hesapla (ilk kurulumda verilen nokta)
  let cx, cy;
  if (S.fresh) { cx = S.cx; cy = S.cy; delete S.fresh; }
  else { const ox = S.ax * ku, oy = S.ay * ku; cx = A.x - (ox * cs - oy * sn); cy = A.y - (ox * sn + oy * cs); }
  const u = uNow;
  // 2) Ölçü değiştiyse yazıların kontur/gölge/efektlerini orantıla
  for (const T of texts) {
    const k = T.ts.sz0 ? T.size / T.ts.sz0 : 1;
    if (Math.abs(k - 1) > 0.004) { scaleTextFx(T, k); T.ts.sz0 = T.size; }
  }
  if (Math.abs(ku - 1) > 0.004) { for (const B of boxes) scaleBoxFx(B, ku); S.u = uNow; }
  // 3) Ölç ve kutu paylarını bul
  const M = texts.map(T => ({ T, m: measure(T, layout), l: 0, r: 0, t: 0, b: 0 }));
  const byI = new Map(M.map(o => [o.T.ts.i, o]));
  for (const B of boxes) {
    const o = byI.get(B.ts.of); if (!o || B.ts.of === 'all' || B.ts.row) continue;
    const s = o.T.size, k = B.ts.kind;
    if (k === 'box' || k === 'frame') { const px = B.ts.px * s, py = B.ts.py * s; o.l = Math.max(o.l, px); o.r = Math.max(o.r, px); o.t = Math.max(o.t, py); o.b = Math.max(o.b, py); }
    else if (k === 'dot') { const d = Math.max(o.m.w, o.m.h) + 2 * B.ts.px * s; o.l = o.r = Math.max(o.l, (d - o.m.w) / 2); o.t = o.b = Math.max(o.t, (d - o.m.h) / 2); }
    else if (k === 'under') o.b = Math.max(o.b, (B.ts.g + B.ts.t) * u);
    else if (k === 'over') o.t = Math.max(o.t, (B.ts.g + B.ts.t) * u);
    else if (k === 'lines' && B.ts.side === 'l') { const e = (B.ts.g + B.ts.len) * u; o.l = Math.max(o.l, e); o.r = Math.max(o.r, e); }
  }
  // 4) Satırlar
  const rows = [];
  for (const o of M) { if (o.T.ts.j && rows.length) rows[rows.length - 1].items.push(o); else rows.push({ items: [o], gap: o.T.ts.gap }); }
  for (const R of rows) {
    // satır içi: yan yana
    let x = 0;
    R.items.forEach((o, i) => { if (i) x += o.T.ts.jg * u; o.fx0 = x; x += o.l + o.m.w + o.r; });
    R.w = x;
    const va = R.items.length > 1 ? R.items[1].T.ts.va : 'base';
    let top = Infinity, bot = -Infinity;
    for (const o of R.items) {
      const tTop = va === 'mid' ? -o.m.h / 2 : va === 'top' ? o.t : -o.m.blLast;
      o.ty = tTop; top = Math.min(top, tTop - o.t); bot = Math.max(bot, tTop + o.m.h + o.b);
    }
    R.top = top; R.bot = bot;
    // satır kutusu payları
    for (const B of boxes) if (B.ts.row && R.items.some(o => o.T.ts.i === B.ts.of)) {
      const s = R.items[0].T.size, px = B.ts.px * s, py = B.ts.py * s;
      R.pl = Math.max(R.pl || 0, px); R.pt = Math.max(R.pt || 0, py);
    }
    R.pl = R.pl || 0; R.pt = R.pt || 0;
  }
  // alt alta
  let y = 0;
  rows.forEach((R, i) => {
    const gap = i ? R.gap * u : 0;
    const off = y + gap + R.pt - R.top; // satırın taban çizgisi
    R.base = off; y = off + R.bot + R.pt;
    const al = S.al, W = R.w + 2 * R.pl;
    R.x0 = (al === 'left' ? 0 : al === 'right' ? -W : -W / 2) + R.pl;
  });
  // 5) Yerel kutular
  const loc = new Map(); // katman → [cx, cy, w, h]
  for (const R of rows) for (const o of R.items) {
    const tx = R.x0 + o.fx0 + o.l, ty = R.base + o.ty;
    o.box = [tx, ty, tx + o.m.w, ty + o.m.h];
    loc.set(o.T, [tx + o.m.w / 2, ty + o.m.h / 2, o.m.w, o.m.h]);
  }
  const ext = ls => ls.reduce((e, b) => [Math.min(e[0], b[0]), Math.min(e[1], b[1]), Math.max(e[2], b[2]), Math.max(e[3], b[3])], [Infinity, Infinity, -Infinity, -Infinity]);
  for (const B of boxes) {
    const k = B.ts.kind;
    let r;
    if (B.ts.of === 'all') {
      const e = ext(M.map(o => [o.box[0] - o.l, o.box[1] - o.t, o.box[2] + o.r, o.box[3] + o.b]));
      const px = B.ts.px * u, py = B.ts.py * u; r = [e[0] - px, e[1] - py, e[2] + px, e[3] + py];
      // daire: bütün yazı dairenin içine sığsın (dikdörtgenin köşegeni kadar çap)
      if (k === 'dot') { const d = Math.hypot(e[2] - e[0], e[3] - e[1]) * 0.9 + 2 * px, mx = (e[0] + e[2]) / 2, my = (e[1] + e[3]) / 2; r = [mx - d / 2, my - d / 2, mx + d / 2, my + d / 2]; }
    } else {
      const o = byI.get(B.ts.of); if (!o) continue;
      const s = o.T.size, [x0, y0, x1, y1] = o.box;
      if (B.ts.row) {
        const R = rows.find(R => R.items.includes(o));
        const e = ext(R.items.map(q => [q.box[0] - q.l, q.box[1] - q.t, q.box[2] + q.r, q.box[3] + q.b]));
        r = [e[0] - R.pl, e[1] - R.pt, e[2] + R.pl, e[3] + R.pt];
      } else if (k === 'box' || k === 'frame') r = [x0 - B.ts.px * s, y0 - B.ts.py * s, x1 + B.ts.px * s, y1 + B.ts.py * s];
      else if (k === 'dot') { const d = Math.max(x1 - x0, y1 - y0) + 2 * B.ts.px * s, mx = (x0 + x1) / 2, my = (y0 + y1) / 2; r = [mx - d / 2, my - d / 2, mx + d / 2, my + d / 2]; }
      else if (k === 'under' || k === 'over') {
        const w = (x1 - x0 - s * 0.12) * B.ts.fr, t = B.ts.t * u, mx = (x0 + x1) / 2;
        const ax = S.al === 'left' && B.ts.fr < 1 ? x0 + s * 0.06 + w / 2 : S.al === 'right' && B.ts.fr < 1 ? x1 - s * 0.06 - w / 2 : mx;
        const yy = k === 'under' ? y1 + B.ts.g * u : y0 - B.ts.g * u - t;
        r = [ax - w / 2, yy, ax + w / 2, yy + t];
      } else if (k === 'strike') { const my = y0 + (y1 - y0) * 0.55, t = Math.max(2, s * 0.08); r = [x0 - s * 0.04, my - t / 2, x1 + s * 0.04, my + t / 2]; }
      else if (k === 'mark') { r = [x0 - s * 0.08, y0 + (y1 - y0) * 0.5, x1 + s * 0.08, y1 - (y1 - y0) * 0.06]; }
      else if (k === 'lines') {
        const my = (y0 + y1) / 2 + s * 0.04, t = B.ts.t * u, len = B.ts.len * u, gap = B.ts.g * u;
        r = B.ts.side === 'l' ? [x0 - gap - len, my - t / 2, x0 - gap, my + t / 2] : [x1 + gap, my - t / 2, x1 + gap + len, my + t / 2];
      }
    }
    if (!r) continue;
    loc.set(B, [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2, Math.max(1, r[2] - r[0]), Math.max(1, r[3] - r[1])]);
  }
  // 6) Bloğu ortala, belgeye taşı
  const all = [...loc.values()].map(([x, y, w, h]) => [x - w / 2, y - h / 2, x + w / 2, y + h / 2]);
  const E = ext(all), mx = (E[0] + E[2]) / 2, my = (E[1] + E[3]) / 2;
  const fx = A.flipX ? -1 : 1;
  for (const [L, [lx0, ly0, w, h]] of loc) {
    const lx = (lx0 - mx) * fx, ly = ly0 - my;
    L.x = cx + lx * cs - ly * sn; L.y = cy + lx * sn + ly * cs;
    L.rot = ((rot + (L.ts.rot || 0)) + 540) % 360 - 180;
    if (L.type === 'text') { L.w = Math.ceil(w); L.h = h; L.autoW = true; }
    else {
      L.w = Math.max(1, w); L.h = Math.max(1, h);
      const rr = L.ts.kind === 'box' || L.ts.kind === 'frame' || L.ts.kind === 'mark' || L.ts.kind === 'under' || L.ts.kind === 'over' || L.ts.kind === 'lines' || L.ts.kind === 'strike' ? L.ts.r : 0;
      L.radius = Math.round(Math.min(L.w, L.h) * Math.min(0.5, rr) * 10) / 10;
    }
  }
  const al = loc.get(A);
  S.ax = (al[0] - mx) * fx; S.ay = al[1] - my;
  return true;
}
const TFX = ['dx', 'dy', 'blur', 'size', 'width', 'width2', 'length'];
function scaleTextFx(T, k) {
  if (T.stroke?.on) T.stroke.width = Math.max(1, Math.round(T.stroke.width * k * 10) / 10);
  if (T.shadow?.on) { T.shadow.blur = Math.round(T.shadow.blur * k * 10) / 10; T.shadow.dx = Math.round(T.shadow.dx * k * 10) / 10; T.shadow.dy = Math.round(T.shadow.dy * k * 10) / 10; }
  for (const f of T.effects || []) for (const key of TFX) if (typeof f[key] === 'number') f[key] = Math.round(f[key] * k * 10) / 10;
}
function scaleBoxFx(B, k) {
  if (B.stroke?.on) B.stroke.width = Math.max(1, Math.round(B.stroke.width * k * 10) / 10);
  for (const f of B.effects || []) for (const key of TFX) if (typeof f[key] === 'number') f[key] = Math.round(f[key] * k * 10) / 10;
}

// ——— Sonradan değiştirme ———
export function recolorTextSet(doc, any, { color, colors } = {}, layout = roughLayout) {
  const g = textSetGroup(doc, any); if (!g) return false;
  const A = g.anchor;
  if (color !== undefined) A.tset.color = color || 'marka';
  const cols = { ...(A.tset.colors || {}), ...(colors || {}) };
  // boyamadan önce ölçek farkını sıfırla: değerler yazının şimdiki boyundan hesaplanır
  paintTextSet(g.layers, tsPalette(A.tset.color, cols));
  return flowTextSet(doc, A, layout);
}
// Yazı tipi çifti: { head:{family,weight,upper,tracking}, accent:{…}, body:{…} } ya da null (şablonun kendisi)
export function setTextSetFonts(doc, any, pair, layout = roughLayout, weightOf = (f, w) => w) {
  const g = textSetGroup(doc, any); if (!g) return false;
  const A = g.anchor, item = tsById(A.tset.id);
  const parts = item ? item.parts.filter(p => p.k === 't') : [];
  for (const T of g.layers.filter(o => o.type === 'text' && o.ts)) {
    const p = parts[T.ts.i];
    if (!pair) { if (p) { T.font = p.font; T.weight = weightOf(p.font, p.w || 400); T.upper = !!p.up; T.tracking = p.tr || 0; } continue; }
    const r = pair[T.ts.role] || (T.ts.role === 'accent' ? null : pair.body);
    if (!r) continue;
    T.font = r.family;
    T.weight = weightOf(r.family, r.weight || (p?.w ?? T.weight));
    if (T.ts.role === 'head') { T.upper = r.upper ?? T.upper; T.tracking = r.tracking ?? T.tracking; }
  }
  A.tset.pair = pair ? (pair.id || 'ozel') : null;
  return flowTextSet(doc, A, layout);
}

// Editörün patch çağrısından: yazı değiştiyse grubu yeniden diz
export function onTextSetPatch(doc, L, p, layout = roughLayout) {
  if (!L || !L.link || !(L.tset || L.ts)) return false;
  const g = textSetGroup(doc, L); if (!g) return false;
  if (L.type === 'text' && ['text', 'font', 'weight', 'tracking', 'lineHeight', 'size', 'upper', 'italic', 'curve', 'align'].some(k => k in p)) return flowTextSet(doc, g.anchor, layout);
  return false;
}
// Tuvalde taşıma/boyut/dönme sonrası (bağlı ortaklar zaten birlikte hareket etti)
export function afterTextSetEdit(doc, L, kind, layout = roughLayout) {
  if (kind === 'move' || !L || !L.link) return false;
  const g = textSetGroup(doc, L); if (!g) return false;
  if (L.ts?.box && kind !== 'rotate') return false; // kutu elle boyutlandı: dokunma (ortaklar zaten uyuldu)
  return flowTextSet(doc, g.anchor, layout);
}

// Önizleme/ekleme: verilen kutuya sığacak ölçüde kur
export function buildTextSetFitted(doc, item, opts = {}, boxW = doc.w * 0.8, boxH = doc.h * 0.6) {
  let ls = buildTextSet(doc, item, opts);
  const e = groupExtent(ls);
  const k = Math.min(boxW / Math.max(1, e.w), boxH / Math.max(1, e.h), 1.6);
  if (Math.abs(k - 1) > 0.03) ls = buildTextSet(doc, item, { ...opts, scale: (opts.scale || 1) * k });
  return ls;
}

export function tsSearchItems() {
  const catName = Object.fromEntries(TS_CATS.map(c => [c.id, c.label]));
  return CAT.map(m => ({ id: m.id, title: m.name, keywords: [m.kw, catName[m.cat]].join(' '), group: catName[m.cat] }));
}
export { clone };
