// Vektör dışa aktarma: belgeyi çizim listesine çevirir, sonra PDF, SVG veya EPS olarak yazar.
// Şekiller ve yazılar gerçek vektördür (yazılar çizgiye çevrilir, yazı tipi gerekmez).
// Fotoğraf, efektli ya da özel karışımlı katmanlar yüksek çözünürlüklü resim olarak gömülür.
import { bgItems } from './bgfill.js';
import { parsePath } from './vector.js';
import { genShape } from './matshapes.js';
import { lineToCmds, lineAdvance, pickFace } from './glyphs.js';
import { trackingPx } from './text.js';
import { bendPoint } from './curve.js';

const K = 0.5522847498;
const rad = d => (d * Math.PI) / 180;

// ——— matris yardımcıları: [a b c d e f] ———
export function layerMatrix(L) {
  const r = rad(L.rot || 0), co = Math.cos(r), si = Math.sin(r), fx = L.flipX ? -1 : 1, fy = L.flipY ? -1 : 1;
  return [co * fx, si * fx, -si * fy, co * fy, L.x, L.y];
}
const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
export function mapCmds(cmds, f) {
  return cmds.map(c => {
    if (c[0] === 'Z') return c;
    const o = [c[0]];
    for (let i = 1; i < c.length; i += 2) o.push(...f(c[i], c[i + 1]));
    return o;
  });
}

// ——— şekiller yerel koordinatta (merkez 0,0) ———
function ellipseCmds(rx, ry, cx = 0, cy = 0) {
  const kx = rx * K, ky = ry * K;
  return [['M', cx + rx, cy], ['C', cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry], ['C', cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy],
    ['C', cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry], ['C', cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy], ['Z']];
}
function rectCmds(w, h, r = 0) {
  const x = -w / 2, y = -h / 2;
  r = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  if (!r) return [['M', x, y], ['L', x + w, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
  const k = r * (1 - K);
  return [['M', x + r, y], ['L', x + w - r, y], ['C', x + w - k, y, x + w, y + k, x + w, y + r], ['L', x + w, y + h - r], ['C', x + w, y + h - k, x + w - k, y + h, x + w - r, y + h],
    ['L', x + r, y + h], ['C', x + k, y + h, x, y + h - k, x, y + h - r], ['L', x, y + r], ['C', x, y + k, x + k, y, x + r, y], ['Z']];
}
export function shapeCmds(L) {
  const w = L.w, h = L.h, x = -w / 2, y = -h / 2;
  switch (L.kind) {
    case 'ellipse': return ellipseCmds(w / 2, h / 2);
    case 'line': return [['M', x, 0], ['L', x + w, 0]];
    case 'triangle': return [['M', 0, y], ['L', x + w, y + h], ['L', x, y + h], ['Z']];
    case 'star': {
      const n = Math.max(3, L.points || 5), out = [];
      for (let i = 0; i < n * 2; i++) { const r = i % 2 ? 0.45 : 1, a = -Math.PI / 2 + (i * Math.PI) / n; out.push([i ? 'L' : 'M', (Math.cos(a) * r * w) / 2, (Math.sin(a) * r * h) / 2]); }
      out.push(['Z']); return out;
    }
    case 'arrow': {
      const hw = Math.min(w * 0.45, h * 1.2), t = h * 0.36;
      return [['M', x, -t / 2], ['L', x + w - hw, -t / 2], ['L', x + w - hw, y], ['L', x + w, 0], ['L', x + w - hw, y + h], ['L', x + w - hw, t / 2], ['L', x, t / 2], ['Z']];
    }
    case 'path': {
      const g = L.gen && genShape(L.gen, w, h);
      const vb = g ? [g.W, g.H] : (L.vb || [100, 100]), sx = w / (vb[0] || 100), sy = h / (vb[1] || 100);
      return mapCmds(parsePath(g ? g.d : L.d), (px, py) => [x + px * sx, y + py * sy]);
    }
    default: return rectCmds(w, h, L.radius || 0);
  }
}

// Yerel kutudaki doğrusal geçişin uç noktaları (tuvaldekiyle aynı hesap)
function gradientLocal(fill, w, h) {
  const a = rad(fill.angle ?? 90), half = Math.abs((w / 2) * Math.cos(a)) + Math.abs((h / 2) * Math.sin(a));
  return [-Math.cos(a) * half, -Math.sin(a) * half, Math.cos(a) * half, Math.sin(a) * half];
}
function paint(fill, w, h, m) {
  if (!fill) return null;
  if (fill.type === 'linear' && fill.color2 && fill.color2 !== fill.color) {
    const [x1, y1, x2, y2] = gradientLocal(fill, w, h);
    const p1 = apply(m, x1, y1), p2 = apply(m, x2, y2);
    return { type: 'linear', color: fill.color, color2: fill.color2, x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1] };
  }
  return { type: 'solid', color: fill.color || '#000000' };
}

// Katman vektörle tam karşılanabiliyor mu? Karşılanamayanlar resim olarak gömülür.
export function vectorReason(L, { hasFx = () => false, isNative = () => true } = {}) {
  if (L.type === 'image') return 'fotoğraf';
  if (L.type === 'logo') return L.assetId ? 'resim logo' : (L.wm ? 'yazı logo' : null);
  if (L.type === 'shape' && L.hide) return 'gizleme';
  if (L.type === 'shape' && L.fill?.on !== false && L.fill?.type === 'radial') return 'ışık geçişi';
  if (hasFx(L)) return 'efekt';
  if (L.blend && L.blend !== 'normal' && !isNative(L.blend)) return 'karışım modu';
  if (L.blend && L.blend !== 'normal') return 'karışım modu';
  if (L.type === 'text' && L.shadow && L.shadow.on) return 'yazı gölgesi';
  return null;
}

// Yazı katmanı → yollar. fonts: Map(dosya → ayrıştırılmış yazı tipi), index: outlines/index.json
export function textItems(L, { fonts, index, layout, fallback = null }) {
  if (typeof fallback === 'function') fallback = fallback(L);
  const face = pickFace(index, L.font, L.weight || 400);
  const font = face && fonts.get(face.f);
  if (!font) return null;
  const lay = layout(L);
  const tr = trackingPx(L), size = L.size;
  const asc = size * 0.8, desc = size * 0.2, top = -lay.height / 2;
  const m = layerMatrix(L);
  const skew = L.italic ? 0.22 : 0;
  const cmds = [];
  if (lay.curve) { // kavisli yazı: harf noktaları yay üzerine bükülür
    const line = lay.lines[0];
    const lw = lineAdvance(font, line.text, size, tr, fallback);
    const info = lay.curve, k = lw > 0 ? line.width / lw : 1;
    lineToCmds(font, line.text, size, -lw / 2, 0, { tracking: tr, skew, map: (x, y) => { const p = bendPoint(info, x * k, y); return apply(m, p.x, p.y); }, out: cmds, fb: fallback });
  } else lay.lines.forEach((line, i) => {
    const ly = top + i * lay.lineHeight + (lay.lineHeight - (asc + desc)) / 2 + asc;
    const lw = lineAdvance(font, line.text, size, tr, fallback);
    const lx = L.align === 'left' ? -L.w / 2 : L.align === 'right' ? L.w / 2 - lw : -lw / 2;
    lineToCmds(font, line.text, size, lx, ly, { tracking: tr, skew, map: (x, y) => apply(m, x, y), out: cmds, fb: fallback });
  });
  if (!cmds.length) return [];
  const fill = paint(L.fill, L.w, lay.height, m);
  const items = [];
  if (L.stroke && L.stroke.on && L.stroke.width > 0) items.push({ kind: 'path', cmds, fill: null, stroke: { color: L.stroke.color, width: L.stroke.width * 2, join: 'round', cap: 'round' }, opacity: L.opacity ?? 1 });
  const bold = face.fakeBold ? { color: fill.type === 'solid' ? fill.color : fill.color, width: size * 0.035, join: 'round', cap: 'round' } : null;
  items.push({ kind: 'path', cmds, fill, stroke: bold, opacity: L.opacity ?? 1 });
  return items;
}

// Düzenlenebilir yazı (SVG'de <text>): satırlar, hizalama, font adı. Eğri yazı ve dikey yazı burada yok (çizgiye çevrilir).
const PS_W = { 100: 'Thin', 200: 'ExtraLight', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold', 900: 'Black' };
export function psName(family, weight = 400, italic = false) {
  const w = PS_W[Math.round((+weight || 400) / 100) * 100] || 'Regular';
  return String(family || 'Inter').replace(/[^A-Za-z0-9]/g, '') + '-' + (italic ? (w === 'Regular' ? 'Italic' : w + 'Italic') : w);
}
export function liveTextItem(L, layout) {
  if (L.vertical || Number(L.curve) || L.onPath || (L.textMask && L.textMask.on)) return null;
  const lay = layout(L); if (lay.curve) return null;
  const size = L.size, asc = size * 0.8, desc = size * 0.2, top = -lay.height / 2;
  const ax = L.align === 'left' ? -L.w / 2 : L.align === 'right' ? L.w / 2 : 0;
  const lines = lay.lines.map((line, i) => ({ text: L.upper ? String(line.text).toLocaleUpperCase('tr') : String(line.text), x: ax, y: top + i * lay.lineHeight + (lay.lineHeight - (asc + desc)) / 2 + asc }));
  // çok renkli yazı: satırlar özgün yazıyla birebir eşleşiyorsa renk parçaları korunur; eşleşmiyorsa çizgiye çevrilir
  if (Array.isArray(L.spans) && L.spans.length) {
    if (lay.lines.map(l => l.text).join('\n') !== String(L.text || '')) return null;
    let off = 0;
    for (const ln of lines) {
      const segs = []; const n = ln.text.length;
      const cuts = new Set([0, n]);
      for (const sp of L.spans) { for (const v of [sp.a - off, sp.b - off]) if (v > 0 && v < n) cuts.add(v); }
      const cs = [...cuts].sort((a, b) => a - b);
      for (let k = 0; k < cs.length - 1; k++) {
        const a = cs[k], b = cs[k + 1], mid = off + a;
        const sp = L.spans.find(x => mid >= x.a && mid < x.b);
        segs.push({ text: ln.text.slice(a, b), fill: sp?.color || null, weight: sp?.weight || null, italic: sp?.italic ?? null, scale: sp?.scale || null });
      }
      ln.segs = segs; off += n + 1;
    }
  }
  return { kind: 'text', m: layerMatrix(L), lines, anchor: L.align === 'left' ? 'start' : L.align === 'right' ? 'end' : 'middle', family: L.font, ps: psName(L.font, L.weight, L.italic),
    weight: L.weight || 400, italic: !!L.italic, size, spacing: (L.tracking || 0) * size / 1000, fill: L.fill?.color || '#000000', opacity: L.opacity ?? 1,
    stroke: L.stroke && L.stroke.on && L.stroke.width > 0 ? { color: L.stroke.color, width: L.stroke.width * 2 } : null };
}

// Belge → çizim listesi.
// raster(L) → { canvas|data, x, y, w, h } (belge koordinatında, eksene hizalı) — tarayıcıda render.js ile yapılır.
// Yazının içini değiştiren efektler (krom, altın varak, kabartma…): yazı resim olarak kalır, görünüm bozulmasın
const INNER_FX = new Set(['chrome', 'goldFoil', 'emboss', 'glossy', 'innerGlow', 'innerShadow', 'frosted', 'liquidGlass', 'glassCard', 'matteCard']);
export function buildDisplayList(doc, { fonts, index, layout, raster, hasFx, isNative, fallback = null, includeBg = true, liveText = false, liveFx = false } = {}) {
  const items = [], notes = new Set(), names = {};
  for (const L of doc.layers) names[L.id] = L.name || (L.type === 'text' ? String(L.text || 'Yazı').split('\n')[0].slice(0, 30) : 'Katman');
  if (includeBg && !doc.bg.transparent) items.push(...bgItems(doc));
  for (const L of doc.layers) {
    if (!L.visible || L.opacity <= 0) continue;
    if (L.type !== 'text' && L.type !== 'shape' && L.type !== 'image' && L.type !== 'logo') continue;
    if ((L.type === 'image' || L.type === 'logo') && !L.assetId && !(L.type === 'logo' && L.wm)) continue;
    const why = vectorReason(L, { hasFx, isNative });
    if (!why) {
      if (L.type === 'text') {
        if (liveText) { const lt = liveTextItem(L, layout); if (lt) { items.push({ ...lt, lid: L.id }); continue; } }
        const t = textItems(L, { fonts, index, layout, fallback });
        if (t) { items.push(...t.map(it => ({ ...it, lid: L.id }))); continue; }
        notes.add('yazı tipi yok');
      } else if (L.type === 'shape') {
        const m = layerMatrix(L);
        const cmds = mapCmds(shapeCmds(L), (x, y) => apply(m, x, y));
        const fill = L.fill && L.fill.on && L.kind !== 'line' ? paint(L.fill, L.w, L.h, m) : null;
        const stroke = L.stroke && L.stroke.on && L.stroke.width > 0 ? { color: L.stroke.color, width: L.stroke.width, join: 'round', cap: 'round' } : null;
        const fa = L.fill?.alpha ?? 1;
        if (fill && stroke && fa < 1) { // yarı saydam dolgu ile tam kontur ayrı çizilir
          items.push({ kind: 'path', cmds, fill, stroke: null, opacity: (L.opacity ?? 1) * fa, lid: L.id });
          items.push({ kind: 'path', cmds, fill: null, stroke, opacity: L.opacity ?? 1, lid: L.id });
        } else if (fill || stroke) items.push({ kind: 'path', cmds, fill, stroke, opacity: (L.opacity ?? 1) * (fill && !stroke ? fa : 1), lid: L.id });
        continue;
      }
    } else if (liveFx && liveText && L.type === 'text' && (why === 'efekt' || why === 'yazı gölgesi') && L.blend !== 'multiply' && !(L.effects || []).some(e => e && e.on !== false && INNER_FX.has(e.type))) {
      // efektli yazı: efekt resim katmanı (yazısız) + üstünde düzenlenebilir yazı
      const lt = liveTextItem(L, layout);
      if (lt) {
        const h = raster && raster(L, { halo: true });
        if (h) items.push({ kind: 'image', ...h, opacity: 1, lid: L.id + ':fx' });
        items.push({ ...lt, lid: L.id });
        names[L.id + ':fx'] = names[L.id] + ' (efekt)';
        notes.add('efektli yazı: efekt ayrı resim, yazı düzenlenebilir');
        continue;
      }
      notes.add(why);
    } else notes.add(why);
    const r = raster && raster(L);
    if (r) items.push({ kind: 'image', ...r, opacity: 1, lid: L.id });
  }
  return { items, notes: [...notes], w: doc.w, h: doc.h, names };
}

// ——— sınırlar ———
export function listBounds(list) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const it of list.items) {
    if (it.bg || it.kind === 'text') continue;
    if (it.kind === 'image') { x0 = Math.min(x0, it.x); y0 = Math.min(y0, it.y); x1 = Math.max(x1, it.x + it.w); y1 = Math.max(y1, it.y + it.h); continue; }
    const pad = it.stroke ? it.stroke.width / 2 : 0;
    for (const c of it.cmds) for (let i = 1; i < c.length; i += 2) { x0 = Math.min(x0, c[i] - pad); x1 = Math.max(x1, c[i] + pad); y0 = Math.min(y0, c[i + 1] - pad); y1 = Math.max(y1, c[i + 1] + pad); }
  }
  if (!isFinite(x0)) return { x: 0, y: 0, w: list.w, h: list.h };
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
// Sayfa: tüm tuval ya da çizimin etrafı (pay ile)
export function pageBox(list, { trim = false, margin = 0.04 } = {}) {
  if (!trim) return { x: 0, y: 0, w: list.w, h: list.h };
  const b = listBounds(list), p = Math.max(b.w, b.h) * margin;
  return { x: b.x - p, y: b.y - p, w: b.w + 2 * p, h: b.h + 2 * p };
}

// Renkleri tek renge çevir (beyaz/siyah logo)
// Tek renkli logo: alttaki dolu şeklin üstünde duran zıt renkli parçalar (rozetin içindeki beyaz ikon, daire içindeki harfler)
// düz boyanınca kaybolur. Bunlar şeklin içinden oyulur. pairs: knockoutPairs(doc) → Map(üst katman → alt katman).
export function recolorList(list, color, pairs = null) {
  const items = list.items.filter(it => !it.bg).map(it => it.kind === 'path' ? { ...it, fill: it.fill ? { type: 'solid', color } : null, stroke: it.stroke ? { ...it.stroke, color } : null } : { ...it, recolor: color });
  if (!pairs || !pairs.size) return { ...list, items };
  const paper = lum(color) > 0.5 ? '#111111' : '#ffffff';
  const byLid = new Map(); items.forEach((it, i) => { if (it.lid != null && !byLid.has(it.lid)) byLid.set(it.lid, []); if (it.lid != null) byLid.get(it.lid).push(i); });
  const drop = new Set();
  for (const [child, parent] of pairs) {
    const ci = byLid.get(child), pi = byLid.get(parent);
    if (!ci || !pi) continue;
    const P = items[pi[pi.length - 1]];
    const kids = ci.map(i => items[i]);
    const clean = P.kind === 'path' && P.fill && !P.stroke && (P.opacity ?? 1) >= 0.99 && kids.every(k => k.kind === 'path' && (k.opacity ?? 1) >= 0.99 && !(k.stroke && k.fill === null));
    if (clean) {
      const ps = Math.sign(signedArea(P.cmds)) || 1;
      let add = [];
      for (const k of kids) { const ks = Math.sign(signedArea(k.cmds)) || 1; add = add.concat(ks === ps ? reverseCmds(k.cmds) : k.cmds); if (k.stroke) P.stroke = null; }
      items[pi[pi.length - 1]] = { ...P, cmds: P.cmds.concat(add) };
      ci.forEach(i => drop.add(i));
    } else ci.forEach(i => { const it = items[i]; items[i] = it.kind === 'path' ? { ...it, fill: it.fill ? { type: 'solid', color: paper } : null, stroke: it.stroke ? { ...it.stroke, color: paper } : null } : { ...it, recolor: paper }; });
  }
  return { ...list, items: items.filter((_, i) => !drop.has(i)) };
}

const lum = hex => { const [r, g, b] = hexRGB(hex); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };
// Katman rengi (düz dolgu ya da yazı rengi); yoksa null
function layerColor(L) {
  if (L.type === 'shape') return L.fill && L.fill.on && L.kind !== 'line' ? L.fill.color : null;
  if (L.type === 'text') return L.fill ? L.fill.color : null;
  return null;
}
function layerBox(L) {
  const r = (L.rotation || 0) * Math.PI / 180, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
  const w = L.w * c + L.h * s, h = L.w * s + L.h * c;
  return { x0: L.x - w / 2, y0: L.y - h / 2, x1: L.x + w / 2, y1: L.y + h / 2 };
}
// Hangi katman hangisinin içinden oyulmalı: üstteki katman alttaki dolu şeklin kutusunun içinde ve renkleri belirgin zıt.
export function knockoutPairs(doc) {
  const out = new Map();
  const vis = doc.layers.filter(L => L.visible !== false && (L.opacity ?? 1) > 0);
  vis.forEach((L, i) => {
    const c = layerColor(L); if (!c || (L.opacity ?? 1) < 0.99) return;
    const b = layerBox(L);
    for (let j = i - 1; j >= 0; j--) {
      const P = vis[j];
      if (P.type !== 'shape') continue;
      const pc = layerColor(P); if (!pc) continue;
      const pb = layerBox(P), tol = Math.max(pb.x1 - pb.x0, pb.y1 - pb.y0) * 0.02;
      const inside = b.x0 >= pb.x0 - tol && b.y0 >= pb.y0 - tol && b.x1 <= pb.x1 + tol && b.y1 <= pb.y1 + tol;
      if (!inside) continue;
      if (Math.abs(lum(c) - lum(pc)) > 0.35) out.set(L.id, P.id);
      break; // en yakın içine aldığı şekle bakılır
    }
  });
  return out;
}
// Alt yolların toplam işaretli alanı (yön bulmak için; eğriler uç noktalarla yaklaşık)
export function signedArea(cmds) {
  let a = 0, sx = 0, sy = 0, cx = 0, cy = 0;
  for (const c of cmds) {
    if (c[0] === 'M') { a += cx * sy - sx * cy; sx = cx = c[1]; sy = cy = c[2]; continue; }
    if (c[0] === 'Z') { a += cx * sy - sx * cy; cx = sx; cy = sy; continue; }
    const pts = c[0] === 'L' ? [[c[1], c[2]]] : c[0] === 'Q' ? [[c[1], c[2]], [c[3], c[4]]] : [[c[1], c[2]], [c[3], c[4]], [c[5], c[6]]];
    for (const [x, y] of pts) { a += cx * y - x * cy; cx = x; cy = y; }
  }
  a += cx * sy - sx * cy;
  return a / 2;
}
// Her alt yolu ters yönde çiz (doldurulduğunda delik olsun diye)
export function reverseCmds(cmds) {
  const subs = []; let cur = null;
  for (const c of cmds) { if (c[0] === 'M') { cur = [c]; subs.push(cur); } else if (cur) cur.push(c); }
  const out = [];
  for (const sp of subs) {
    const closed = sp[sp.length - 1][0] === 'Z';
    const segs = sp.filter(c => c[0] !== 'Z');
    const pts = [[segs[0][1], segs[0][2]]];
    for (const c of segs.slice(1)) pts.push(c.slice(-2));
    out.push(['M', ...pts[pts.length - 1]]);
    for (let i = segs.length - 1; i >= 1; i--) {
      const c = segs[i], [px, py] = pts[i - 1];
      if (c[0] === 'L') out.push(['L', px, py]);
      else if (c[0] === 'Q') out.push(['Q', c[1], c[2], px, py]);
      else if (c[0] === 'C') out.push(['C', c[3], c[4], c[1], c[2], px, py]);
    }
    if (closed) out.push(['Z']);
  }
  return out;
}

// ——— yardımcılar ———
const num = v => { const r = Math.round(v * 100) / 100; return Object.is(r, -0) ? '0' : String(r); };
export function hexRGB(hex) {
  let h = String(hex || '#000').replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgb01 = hex => hexRGB(hex).map(v => +(v / 255).toFixed(4));
// İkinci derece eğriyi üçüncü dereceye çevir (PDF ve EPS yalnız C bilir)
function toCubic(cmds) {
  const out = []; let cx = 0, cy = 0, sx = 0, sy = 0;
  for (const c of cmds) {
    if (c[0] === 'M') { cx = sx = c[1]; cy = sy = c[2]; out.push(c); }
    else if (c[0] === 'L') { cx = c[1]; cy = c[2]; out.push(c); }
    else if (c[0] === 'C') { cx = c[5]; cy = c[6]; out.push(c); }
    else if (c[0] === 'Q') { const [, qx, qy, x, y] = c; out.push(['C', cx + (2 / 3) * (qx - cx), cy + (2 / 3) * (qy - cy), x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), x, y]); cx = x; cy = y; }
    else { out.push(c); cx = sx; cy = sy; }
  }
  return out;
}
export function cmdsToSvgD(cmds) {
  let s = '';
  for (const c of cmds) s += c[0] === 'Z' ? 'Z' : c[0] + c.slice(1).map(num).join(' ');
  return s;
}
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Renk: Illustrator 8 haneli (#rrggbbaa) ve rgba() rengi okumaz; renk + ayrı saydamlık (fill-opacity, stop-opacity) yazılır
export function svgPaint(attr, c) {
  const s = String(c || '').trim();
  let hex = s, a = 1, m;
  if (/^#[0-9a-f]{8}$/i.test(s)) { hex = s.slice(0, 7); a = parseInt(s.slice(7, 9), 16) / 255; }
  else if (/^#[0-9a-f]{4}$/i.test(s)) { hex = '#' + s.slice(1, 4); a = parseInt(s[4] + s[4], 16) / 255; }
  else if ((m = s.match(/^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+%?))?\s*\)$/i))) {
    hex = '#' + [m[1], m[2], m[3]].map(v => Math.max(0, Math.min(255, Math.round(+v))).toString(16).padStart(2, '0')).join('');
    if (m[4] != null) a = m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4];
  } else if (s === 'transparent') { hex = '#000000'; a = 0; }
  const op = attr === 'stop-color' ? 'stop-opacity' : attr + '-opacity';
  return ` ${attr}="${esc(hex)}"${a < 0.999 ? ` ${op}="${num(a)}"` : ''}`;
}

// ——— SVG ———
// imageData(it) → 'data:image/png;base64,…'
export function toSVG(list, { box = pageBox(list), title = 'Layerline', imageData = it => it.dataUrl || '', layered = false } = {}) {
  const defs = [], body = [];
  let gi = 0;
  const one = it => {
    const op = it.opacity < 1 ? ` opacity="${num(it.opacity)}"` : '';
    // Illustrator yalnız xlink:href okur (href boş bağlantı sanılır); veri yoksa resim yerine gri kutu
    if (it.kind === 'image') {
      const d = imageData(it), tf = it.m ? ` transform="matrix(${it.m.map(num).join(' ')})"` : '';
      const el = /^data:image\//.test(d || '') ? `<image x="${num(it.x)}" y="${num(it.y)}" width="${num(it.w)}" height="${num(it.h)}" preserveAspectRatio="none"${tf}${it.clip ? '' : op} xlink:href="${d}"/>` : `<rect x="${num(it.x)}" y="${num(it.y)}" width="${num(it.w)}" height="${num(it.h)}" fill="#9a9a9a"${tf}${it.clip ? '' : op}/>`;
      if (!it.clip) return el;
      // tam fotoğraf + çerçeve kırpma yolu: Illustrator'da Clipping Mask (Kırpma Maskesi) grubu, fotoğraf içinde kaydırılır
      const id = 'c' + gi++;
      defs.push(`<clipPath id="${id}"><path d="${cmdsToSvgD(it.clip)}"/></clipPath>`);
      return `<g clip-path="url(#${id})"${op}>${el}</g>`;
    }
    if (it.kind === 'text') {
      const m = it.m, st = it.stroke ? `${svgPaint('stroke', it.stroke.color)} stroke-width="${num(it.stroke.width)}" stroke-linejoin="round" paint-order="stroke"` : '';
      const ls = it.spacing ? ` letter-spacing="${num(it.spacing)}"` : '';
      const seg = g => `<tspan${g.fill ? svgPaint('fill', g.fill) : ''}${g.weight ? ` font-weight="${g.weight}"` : ''}${g.italic ? ' font-style="italic"' : ''}${g.scale ? ` font-size="${num(it.size * g.scale)}"` : ''}>${esc(g.text)}</tspan>`;
      const tsp = it.lines.map(l => `<tspan x="${num(l.x)}" y="${num(l.y)}">${l.segs ? l.segs.map(seg).join('') : esc(l.text)}</tspan>`).join('');
      return `<text transform="matrix(${m.map(num).join(' ')})" font-family="'${esc(it.ps)}', '${esc(it.family)}'" font-size="${num(it.size)}" font-weight="${it.weight}"${it.italic ? ' font-style="italic"' : ''} text-anchor="${it.anchor}"${svgPaint('fill', it.fill)}${ls}${st}${op} xml:space="preserve">${tsp}</text>`;
    }
    let fill = 'none', fillAttr = null;
    if (it.fill && it.fill.type === 'linear') {
      const id = 'g' + gi++, f = it.fill;
      defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${num(f.x1)}" y1="${num(f.y1)}" x2="${num(f.x2)}" y2="${num(f.y2)}"><stop offset="0"${svgPaint('stop-color', f.color)}/><stop offset="1"${svgPaint('stop-color', f.color2)}/></linearGradient>`);
      fill = `url(#${id})`;
    } else if (it.fill && it.fill.type === 'radial') {
      const id = 'g' + gi++, f = it.fill;
      defs.push(`<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${num(f.cx)}" cy="${num(f.cy)}" r="${num(f.r)}"><stop offset="0"${svgPaint('stop-color', f.color)}/><stop offset="1"${svgPaint('stop-color', f.color2)}/></radialGradient>`);
      fill = `url(#${id})`;
    } else if (it.fill) fillAttr = svgPaint('fill', it.fill.color);
    const st = it.stroke ? `${svgPaint('stroke', it.stroke.color)} stroke-width="${num(it.stroke.width)}" stroke-linejoin="${it.stroke.join || 'round'}" stroke-linecap="${it.stroke.cap || 'round'}"` : '';
    return `<path d="${cmdsToSvgD(it.cmds)}"${fillAttr || ` fill="${fill}"`}${st}${op}/>`;
  };
  if (!layered) for (const it of list.items) body.push(one(it));
  else {
    // katmanlar: aynı katmanın parçaları bir grupta; Illustrator bunları katman panelinde adıyla gösterir
    const used = new Set(); let cur = null, buf = [];
    const flush = () => {
      if (!buf.length) return;
      if (cur == null) { body.push(...buf); buf = []; return; }
      const name = (list.names && list.names[cur]) || 'Katman';
      let id = svgId(name), k = 2; while (used.has(id)) id = svgId(name) + '_' + k++;
      used.add(id);
      body.push(`<g id="${id}" data-name="${esc(name)}">\n${buf.join('\n')}\n</g>`); buf = [];
    };
    for (const it of list.items) { const lid = it.lid ?? null; if (lid !== cur) { flush(); cur = lid; } buf.push(one(it)); }
    flush();
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" version="1.1" viewBox="${num(box.x)} ${num(box.y)} ${num(box.w)} ${num(box.h)}" width="${num(box.w)}" height="${num(box.h)}">\n<title>${esc(title)}</title>\n${defs.length ? `<defs>${defs.join('')}</defs>\n` : ''}${body.join('\n')}\n</svg>\n`;
}
// Illustrator katman adı: harf, rakam ve alt çizgi (Türkçe harfler sadeleşir), adın tamamı data-name'de
const TRA = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'İ': 'I', 'ö': 'o', 'ş': 's', 'ü': 'u', 'Ç': 'C', 'Ğ': 'G', 'Ö': 'O', 'Ş': 'S', 'Ü': 'U' };
export function svgId(name) {
  let t = String(name || 'Katman').replace(/[çğıİöşüÇĞÖŞÜ]/g, c => TRA[c]).replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  if (!t || /^[0-9-]/.test(t)) t = 'K_' + t;
  return t.slice(0, 60);
}

// ——— PDF ———
// images: it → { rgb: Uint8Array (w*h*3), alpha: Uint8Array|null, pw, ph } ; deflate(Uint8Array) → Promise<Uint8Array>
// ppi: belge pikselinin baskı yoğunluğu (sayfa ölçüsü = piksel / ppi inç)
export async function toPDF(list, { box = pageBox(list), title = 'Layerline', ppi = 300, images = null, deflate = null, layered = false } = {}) {
  const k = 72 / ppi, W = box.w * k, H = box.h * k;
  const objs = []; // { id, dict, stream? }
  const add = (dict, stream = null) => { objs.push({ dict, stream }); return objs.length; };
  const enc = new TextEncoder();
  const z = async bytes => (deflate ? { data: await deflate(bytes), filter: '/Filter /FlateDecode ' } : { data: bytes, filter: '' });
  const gs = new Map(), pats = [], xobjs = [];
  const gsFor = a => { const key = num(a); if (!gs.has(key)) gs.set(key, `GS${gs.size}`); return gs.get(key); };
  const ctm = `${num(k)} 0 0 ${num(-k)} ${num(-box.x * k)} ${num((box.y + box.h) * k)}`;
  let s = `q ${ctm} cm\n`;
  const pathOps = cmds => toCubic(cmds).map(c => c[0] === 'M' ? `${num(c[1])} ${num(c[2])} m` : c[0] === 'L' ? `${num(c[1])} ${num(c[2])} l` : c[0] === 'C' ? `${c.slice(1).map(num).join(' ')} c` : 'h').join('\n');
  // katmanlar (PDF isteğe bağlı içerik grupları): Acrobat ve Illustrator katman panelinde adıyla görünür
  const ocs = []; let ocCur;
  const ocOpen = lid => { if (!layered || lid == null) return; let i = ocs.findIndex(o => o.lid === lid); if (i < 0) { ocs.push({ lid, name: (list.names && list.names[lid]) || 'Katman' }); i = ocs.length - 1; } s += `/OC /OC${i} BDC\n`; };
  for (const it of list.items) {
    if (it.kind === 'text') continue;
    if (layered && (it.lid ?? null) !== ocCur) { if (ocCur != null) s += 'EMC\n'; ocCur = it.lid ?? null; ocOpen(ocCur); }
    s += 'q\n';
    if (it.opacity < 1) s += `/${gsFor(it.opacity)} gs\n`;
    if (it.kind === 'image') {
      const name = `Im${xobjs.length}`; xobjs.push({ name, it });
      s += `${num(it.w)} 0 0 ${num(-it.h)} ${num(it.x)} ${num(it.y + it.h)} cm /${name} Do\n`;
    } else {
      const p = pathOps(it.cmds);
      if (it.fill && (it.fill.type === 'linear' || it.fill.type === 'radial')) {
        const name = `P${pats.length}`; pats.push({ name, f: it.fill });
        s += `${p}\n/Pattern cs /${name} scn\n`;
      } else if (it.fill) s += `${p}\n${rgb01(it.fill.color).join(' ')} rg\n`;
      else s += `${p}\n`;
      if (it.stroke) s += `${rgb01(it.stroke.color).join(' ')} RG ${num(it.stroke.width)} w ${it.stroke.join === 'miter' ? 0 : 1} j ${it.stroke.cap === 'butt' ? 0 : 1} J\n`;
      s += it.fill && it.stroke ? 'B\n' : it.fill ? 'f\n' : it.stroke ? 'S\n' : 'n\n';
    }
    s += 'Q\n';
  }
  if (layered && ocCur != null) s += 'EMC\n';
  s += 'Q\n';
  // nesneler: 1 katalog, 2 sayfalar, 3 sayfa, 4 içerik, sonra kaynaklar
  add('<< /Type /Catalog /Pages 2 0 R >>');
  add('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  const pageIdx = add(null);
  const content = await z(enc.encode(s));
  const contentId = add(`<< ${content.filter}/Length ${content.data.length} >>`, content.data);
  const res = [];
  if (gs.size) res.push('/ExtGState << ' + [...gs].map(([a, n]) => `/${n} ${add(`<< /Type /ExtGState /ca ${a} /CA ${a} >>`)} 0 R`).join(' ') + ' >>');
  if (pats.length) {
    const ents = pats.map(({ name, f }) => {
      const fn = add(`<< /FunctionType 2 /Domain [0 1] /C0 [${rgb01(f.color).join(' ')}] /C1 [${rgb01(f.color2).join(' ')}] /N 1 >>`);
      const sh = f.type === 'radial' ? add(`<< /ShadingType 3 /ColorSpace /DeviceRGB /Coords [${[f.cx, f.cy, 0, f.cx, f.cy, f.r].map(num).join(' ')}] /Function ${fn} 0 R /Extend [true true] >>`)
        : add(`<< /ShadingType 2 /ColorSpace /DeviceRGB /Coords [${[f.x1, f.y1, f.x2, f.y2].map(num).join(' ')}] /Function ${fn} 0 R /Extend [true true] >>`);
      return `/${name} ${add(`<< /PatternType 2 /Shading ${sh} 0 R /Matrix [${ctm}] >>`)} 0 R`;
    });
    res.push('/Pattern << ' + ents.join(' ') + ' >>');
  }
  if (xobjs.length) {
    const ents = [];
    for (const { name, it } of xobjs) {
      const im = images ? await images(it) : null;
      if (!im) continue;
      let smask = '';
      if (im.alpha) { const a = await z(im.alpha); smask = ` /SMask ${add(`<< /Type /XObject /Subtype /Image /Width ${im.pw} /Height ${im.ph} /ColorSpace /DeviceGray /BitsPerComponent 8 ${a.filter}/Length ${a.data.length} >>`, a.data)} 0 R`; }
      const d = await z(im.rgb);
      ents.push(`/${name} ${add(`<< /Type /XObject /Subtype /Image /Width ${im.pw} /Height ${im.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8${smask} ${d.filter}/Length ${d.data.length} >>`, d.data)} 0 R`);
    }
    res.push('/XObject << ' + ents.join(' ') + ' >>');
  }
  if (ocs.length) {
    const ids = ocs.map(o => add(`<< /Type /OCG /Name ${pdfText(o.name)} >>`));
    res.push('/Properties << ' + ids.map((id, i) => `/OC${i} ${id} 0 R`).join(' ') + ' >>');
    const refs = ids.map(id => `${id} 0 R`).join(' ');
    objs[0].dict = `<< /Type /Catalog /Pages 2 0 R /OCProperties << /OCGs [${refs}] /D << /Order [${[...ids].reverse().map(id => `${id} 0 R`).join(' ')}] /ON [${refs}] >> >> >>`;
  }
  objs[pageIdx - 1].dict = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(W)} ${num(H)}] /Contents ${contentId} 0 R /Resources << ${res.join(' ')} >> >>`;
  const t16 = [0xfe, 0xff]; for (const ch of String(title)) { const c = ch.codePointAt(0); if (c > 0xffff) continue; t16.push(c >> 8, c & 255); }
  const info = add(`<< /Title <${t16.map(b => b.toString(16).padStart(2, '0')).join('')}> /Producer (Layerline) >>`);
  // yaz
  const parts = [], offs = [];
  let len = 0;
  const push = b => { const u = typeof b === 'string' ? enc.encode(b) : b; parts.push(u); len += u.length; };
  push('%PDF-1.4\n'); push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  objs.forEach((o, i) => {
    offs.push(len);
    push(`${i + 1} 0 obj\n${o.dict}\n`);
    if (o.stream) { push('stream\n'); push(o.stream); push('\nendstream\n'); }
    push('endobj\n');
  });
  const xref = len;
  push(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join(''));
  push(`trailer\n<< /Size ${objs.length + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(len); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

function pdfText(t) { const b = [0xfe, 0xff]; for (const ch of String(t)) { const c = ch.codePointAt(0); if (c > 0xffff) continue; b.push(c >> 8, c & 255); } return '<' + b.map(x => x.toString(16).padStart(2, '0')).join('') + '>'; }

// ——— EPS (PostScript 3) ———
function ascii85(bytes) {
  let out = '', line = 0;
  const put = s => { out += s; line += s.length; if (line >= 76) { out += '\n'; line = 0; } };
  for (let i = 0; i < bytes.length; i += 4) {
    const n = Math.min(4, bytes.length - i);
    let v = 0; for (let j = 0; j < 4; j++) v = v * 256 + (j < n ? bytes[i + j] : 0);
    if (v === 0 && n === 4) { put('z'); continue; }
    const c = []; for (let j = 0; j < 5; j++) { c.unshift(String.fromCharCode(33 + (v % 85))); v = Math.floor(v / 85); }
    put(c.slice(0, n + 1).join(''));
  }
  return out + '~>';
}
export async function toEPS(list, { box = pageBox(list), title = 'Layerline', ppi = 300, images = null } = {}) {
  const k = 72 / ppi, W = box.w * k, H = box.h * k;
  const L = [];
  L.push('%!PS-Adobe-3.0 EPSF-3.0', `%%BoundingBox: 0 0 ${Math.ceil(W)} ${Math.ceil(H)}`, `%%HiResBoundingBox: 0 0 ${num(W)} ${num(H)}`,
    `%%Title: ${String(title).replace(/[^\x20-\x7e]/g, '?')}`, '%%Creator: Layerline', '%%LanguageLevel: 3', '%%Pages: 1', '%%EndComments', '%%BeginProlog',
    '/m {moveto} bind def /l {lineto} bind def /c {curveto} bind def /h {closepath} bind def', '%%EndProlog', '%%Page: 1 1', 'save',
    `[${num(k)} 0 0 ${num(-k)} ${num(-box.x * k)} ${num((box.y + box.h) * k)}] concat`);
  const notes = new Set();
  for (const it of list.items) {
    if (it.kind === 'text') continue;
    if (it.opacity < 1) notes.add('saydamlık');
    if (it.kind === 'image') {
      const im = images ? await images(it) : null;
      if (!im) continue;
      const data = new Uint8Array(im.pw * im.ph * 4);
      for (let i = 0, j = 0; i < im.pw * im.ph; i++) { data[j++] = im.alpha ? (im.alpha[i] >= 128 ? 255 : 0) : 255; data[j++] = im.rgb[i * 3]; data[j++] = im.rgb[i * 3 + 1]; data[j++] = im.rgb[i * 3 + 2]; }
      L.push('gsave', `${num(it.x)} ${num(it.y)} translate ${num(it.w)} ${num(it.h)} scale`, '/DeviceRGB setcolorspace',
        `<< /ImageType 3 /InterleaveType 1 /DataDict << /ImageType 1 /Width ${im.pw} /Height ${im.ph} /BitsPerComponent 8 /Decode [0 1 0 1 0 1] /ImageMatrix [${im.pw} 0 0 ${im.ph} 0 0] /DataSource currentfile /ASCII85Decode filter >>`,
        `/MaskDict << /ImageType 1 /Width ${im.pw} /Height ${im.ph} /BitsPerComponent 8 /Decode [1 0] /ImageMatrix [${im.pw} 0 0 ${im.ph} 0 0] >> >> image`,
        ascii85(data), 'grestore');
      continue;
    }
    const p = toCubic(it.cmds).map(c => c[0] === 'M' ? `${num(c[1])} ${num(c[2])} m` : c[0] === 'L' ? `${num(c[1])} ${num(c[2])} l` : c[0] === 'C' ? `${c.slice(1).map(num).join(' ')} c` : 'h').join(' ');
    if (it.fill && it.fill.type === 'linear') {
      const f = it.fill;
      L.push('gsave', 'newpath ' + p, 'clip newpath', `<< /ShadingType 2 /ColorSpace /DeviceRGB /Coords [${[f.x1, f.y1, f.x2, f.y2].map(num).join(' ')}] /Function << /FunctionType 2 /Domain [0 1] /C0 [${rgb01(f.color).join(' ')}] /C1 [${rgb01(f.color2).join(' ')}] /N 1 >> /Extend [true true] >> shfill`, 'grestore');
    } else if (it.fill && it.fill.type === 'radial') {
      const f = it.fill;
      L.push('gsave', 'newpath ' + p, 'clip newpath', `<< /ShadingType 3 /ColorSpace /DeviceRGB /Coords [${[f.cx, f.cy, 0, f.cx, f.cy, f.r].map(num).join(' ')}] /Function << /FunctionType 2 /Domain [0 1] /C0 [${rgb01(f.color).join(' ')}] /C1 [${rgb01(f.color2).join(' ')}] /N 1 >> /Extend [true true] >> shfill`, 'grestore');
    } else if (it.fill) L.push('newpath ' + p, `${rgb01(it.fill.color).join(' ')} setrgbcolor fill`);
    if (it.stroke) L.push('newpath ' + p, `${rgb01(it.stroke.color).join(' ')} setrgbcolor ${num(it.stroke.width)} setlinewidth ${it.stroke.join === 'miter' ? 0 : 1} setlinejoin ${it.stroke.cap === 'butt' ? 0 : 1} setlinecap stroke`);
  }
  L.push('restore', 'showpage', '%%EOF', '');
  return { text: L.join('\n'), notes: [...notes] };
}

// ——— resim pikselleri: RGBA → RGB + alfa (PDF/EPS için) ———
export function splitRGBA(data, pw, ph, recolor = null) {
  const n = pw * ph, rgb = new Uint8Array(n * 3), alpha = new Uint8Array(n);
  let anyA = false;
  const rc = recolor ? hexRGB(recolor) : null;
  for (let i = 0; i < n; i++) {
    const a = data[i * 4 + 3];
    alpha[i] = a; if (a < 255) anyA = true;
    if (rc) { rgb[i * 3] = rc[0]; rgb[i * 3 + 1] = rc[1]; rgb[i * 3 + 2] = rc[2]; }
    else if (a > 0 && a < 255) { // önceden çarpılmış değil; doğrudan kopyala
      rgb[i * 3] = data[i * 4]; rgb[i * 3 + 1] = data[i * 4 + 1]; rgb[i * 3 + 2] = data[i * 4 + 2];
    } else { rgb[i * 3] = data[i * 4]; rgb[i * 3 + 1] = data[i * 4 + 1]; rgb[i * 3 + 2] = data[i * 4 + 2]; }
  }
  return { rgb, alpha: anyA ? alpha : null, pw, ph };
}
