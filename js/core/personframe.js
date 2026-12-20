// Arka planı ayrılmamış (şeffaf olmayan) vesikalık için düzgün çerçeve.
// Şablonlar kesik kişi (arka planı silinmiş PNG) için büyük bir kutu ayırır; o kutuya ham dikdörtgen fotoğraf
// konunca yazıların, kartların, rozetlerin üstüne biner. Burada kutunun içinde hiçbir yazıya, karta ya da
// süse değmeyen en büyük dikey alan bulunur, fotoğraf oraya yuvarlak köşeli (küçükse daire) olarak oturur,
// altına beyaz kenarlı gölgeli bir çerçeve katmanı gelir. Şeffaf PNG gelince eski "taşan kişi" düzeni geri döner.
import { uid } from './util.js';
import { frameFit } from './photoframe.js';

const AREA = b => Math.max(0, b[2]) * Math.max(0, b[3]);
const inter = (a, b) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]));
const clip = (a, b) => { const x0 = Math.max(a[0], b[0]), y0 = Math.max(a[1], b[1]), x1 = Math.min(a[0] + a[2], b[0] + b[2]), y1 = Math.min(a[1] + a[3], b[1] + b[3]); return [x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0)]; };
const grow = (b, g) => [b[0] - g, b[1] - g, b[2] + g * 2, b[3] + g * 2];
const inside = (b, x, y) => x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3];
// döndürülmüş katmanın eksenlere hizalı kutusu
export function aabb(L, w = Math.abs(L.w), h = Math.abs(L.h), cx = L.x, cy = L.y) {
  const a = ((L.rot || 0) * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const W = w * c + h * s, H = w * s + h * c;
  return [cx - W / 2, cy - H / 2, W, H];
}
const alphaOf = col => { const m = /^#[0-9a-f]{6}([0-9a-f]{2})$/i.exec(col || ''); if (m) return parseInt(m[1], 16) / 255; const r = /rgba\([^)]*,\s*([\d.]+)\s*\)/i.exec(col || ''); return r ? +r[1] : 1; };
// yazının gerçekte kapladığı alan (ölçülebiliyorsa), yoksa yazı kutusu
export function textBox(L, layout) {
  const tf = L.tf || {}, bw = tf.boxW || Math.abs(L.w), bh = tf.boxH || Math.abs(L.h);
  let w = bw, h = bh;
  if (layout) { try { const lay = layout(L); if (lay?.lines?.length) { w = Math.min(bw * 1.05, Math.max(...lay.lines.map(l => l.width || 0))); h = lay.height || h; } } catch { /* ölçülemedi */ } }
  const x0 = L.x - bw / 2, x = L.align === 'left' ? x0 : L.align === 'right' ? x0 + bw - w : L.x - w / 2;
  return aabb(L, w, h, x + w / 2, L.y);
}
const visibleText = L => L.type === 'text' && L.visible !== false && String(L.text || '').trim();
const filled = S => S.type === 'shape' && S.kind !== 'line' && S.visible !== false && (S.opacity ?? 1) > 0.3 && ((S.fill?.on && alphaOf(S.fill.color) > 0.35) || (S.stroke?.on && S.stroke.width > 2));

// En büyük boş dikdörtgen (ızgara üzerinde), en/boy oranı amin..amax aralığına sığdırılmış hâliyle
function bestRect(R, blocks, amin, amax, prefer) {
  const G = 44, cw = R[2] / G, ch = R[3] / G;
  if (cw <= 0 || ch <= 0) return null;
  const free = new Uint8Array(G * G);
  for (let gy = 0; gy < G; gy++) for (let gx = 0; gx < G; gx++) {
    const cell = [R[0] + gx * cw + cw * 0.15, R[1] + gy * ch + ch * 0.15, cw * 0.7, ch * 0.7];
    free[gy * G + gx] = blocks.some(b => inter(cell, b) > 0) ? 0 : 1;
  }
  let best = null;
  const col = new Uint8Array(G);
  for (let i = 0; i < G; i++) {
    col.fill(1);
    for (let j = i; j < G; j++) {
      for (let c = 0; c < G; c++) col[c] &= free[j * G + c];
      const fh = (j - i + 1) * ch;
      let c = 0;
      while (c < G) {
        if (!col[c]) { c++; continue; }
        let e = c; while (e < G && col[e]) e++;
        const fw = (e - c) * cw;
        let pw = fw, ph = fh;
        if (pw / ph > amax) pw = ph * amax; else if (pw / ph < amin) ph = pw / amin;
        const fx = R[0] + c * cw, fy = R[1] + i * ch;
        // yer tercihi: şablonun kişi için düşündüğü yere yakın olan (küçük pay)
        const cx = Math.min(Math.max(prefer[0], fx + pw / 2), fx + fw - pw / 2), cy = Math.min(Math.max(prefer[1], fy + ph / 2), fy + fh - ph / 2);
        const d = Math.hypot(cx - prefer[0], cy - prefer[1]) / Math.hypot(R[2], R[3]);
        const score = pw * ph * (1 - 0.25 * d);
        if (!best || score > best.score) best = { score, free: [fx, fy, fw, fh], w: pw, h: ph, cx, cy };
        c = e;
      }
    }
  }
  return best;
}

// Kişi fotoğrafının çevresindeki engeller: yazılar, yazılı kartlar/bantlar, rozet/ikon/logo gibi küçük öğeler, diğer kişiler
export function obstacles(doc, L, idx, CB, layout, done, loose = false) {
  const W = doc.w, H = doc.h, WH = W * H, layers = doc.layers;
  const texts = layers.filter(visibleText).map(T => textBox(T, layout));
  const out = [];
  let container = null;
  for (let i = 0; i < layers.length; i++) {
    const O = layers[i];
    if (O === L || O.visible === false || O.autoFrameOf) continue;
    if (O.type === 'text') {
      if (!visibleText(O)) continue;
      const tb = textBox(O, layout);
      if (loose && i < idx && AREA(tb) > WH * 0.06) { // dev harf/rakam süsü: kişi en çok yarısının önüne geçer, yarısı görünür kalır
        const near = (tb[0] + tb[2] / 2) > (CB[0] + CB[2] / 2) - tb[2] * 0.1;
        out.push(near ? [tb[0] + tb[2] * 0.45, tb[1], tb[2] * 0.55, tb[3]] : [tb[0], tb[1], tb[2] * 0.55, tb[3]]); continue;
      }
      out.push(tb); continue;
    }
    if (O.type === 'image') {
      if (O.cutout && O.cbox) { const f = done.get(O.id); if (f) out.push(f); continue; } // diğer kesik kişi: yerleştiyse
      const b = aabb(O);
      if (AREA(b) > WH * 0.5) continue; // zemin fotoğrafı
      out.push(b); continue;
    }
    if (O.type !== 'shape' || O.kind === 'line' || !filled(O)) continue;
    const b = aabb(O), a = AREA(b);
    if (a > WH * 0.45 || a < WH * 0.0015 || Math.min(b[2], b[3]) < 8 * Math.min(W, H) / 1080) continue; // zemin, toz, ince ayraç
    const pm = L.merge || L.popMerge, pf = L.front || L.popFront;
    if (pm?.shape === O.id || pf?.shape === O.id) continue;
    const hasText = texts.some(t => inside(b, t[0] + t[2] / 2, t[1] + t[3] / 2) && AREA(clip(t, b)) > AREA(t) * 0.5);
    // kişiyi içine alan kart: kap (fotoğraf onun içinde kalır)
    if (AREA(clip(CB, b)) >= AREA(CB) * 0.8 && a < WH * 0.45 && O.fill?.on) { if (!container || a < AREA(container)) container = b; continue; }
    if (hasText) { out.push(b); continue; }
    // kişinin arkasındaki süs (hale, daire, ışık): altta, merkezi kişi kutusunda, yazısız → engel değil
    const cx = b[0] + b[2] / 2, cy = b[1] + b[3] / 2;
    if (i < idx && inside(CB, cx, cy) && a <= AREA(CB) * 1.4 && a >= AREA(CB) * 0.15) continue;
    if (!O.fill?.on && a > WH * 0.06) continue; // büyük kontur halkası (süs)
    if (a < WH * 0.2) out.push(b);
  }
  return { out, container };
}

const isPop = L => !!(L.merge?.mode || L.popMerge);
function restorePop(L) {
  if (L.popMerge) { L.merge = L.popMerge; delete L.popMerge; }
  if (L.popFront) { L.front = L.popFront; delete L.popFront; }
}

export function frameOpaquePeople(doc, { layout = null, refit = null } = {}) {
  if (globalThis.__noPersonFrame) return; // yalnız karşılaştırma görüntüsü için (eski davranış)
  const W = doc.w, H = doc.h, u = Math.min(W, H) / 1080, layers = doc.layers, M = Math.min(W, H);
  const cuts = [];
  for (const L of layers) {
    if (L.type !== 'image' || !L.cutout || !L.cbox) continue;
    const fid = 'pf_' + L.id;
    const F = layers.find(o => o.autoFrameOf === L.id);
    const opaque = !L.cutShown && L.visible !== false;
    if (!opaque) {
      if (F) { F.visible = false; F.autoHidden = true; }
      if (L.link === fid) delete L.link;
      restorePop(L);
      if (L.cutFx) { L.effects = L.cutFx; delete L.cutFx; }
      if (L.cutShown && L.pfOn) { L.radius = 0; if (L.autoMask) L.mask = null; L.autoMask = false; }
      L.pfOn = false;
      continue;
    }
    // taşan kişi şekli (yıldız, daire, kemer): arka planlı fotoğraf şekle kırpılmaz, şeklin içine çerçeveli daire olarak oturur
    if (L.merge?.mode) { L.popMerge = L.merge; delete L.merge; }
    if (L.front) { L.popFront = L.front; delete L.front; }
    const S = L.popMerge ? layers.find(o => o.id === L.popMerge.shape) : null;
    let CB = clip(L.cbox, [0, 0, W, H]);
    if (S) { const sb = aabb(S), k = S.kind === 'star' ? 0.62 : 0.86; CB = clip([sb[0] + sb[2] * (1 - k) / 2, sb[1] + sb[3] * (S.kind === 'star' ? 0.27 : (1 - k) / 2), sb[2] * k, sb[3] * k], [0, 0, W, H]); }
    cuts.push({ L, F, CB, pop: !!S, idx: layers.indexOf(L) });
  }
  if (!cuts.length) return cleanup(layers);
  // üst üste binen kişi kutuları: aradaki çizgiden bölünür (her kişiye kendi yeri)
  const gapS = 18 * u;
  for (let i = 0; i < cuts.length; i++) for (let j = i + 1; j < cuts.length; j++) {
    const a = cuts[i], b = cuts[j];
    if (a.L.userBox || b.L.userBox || !inter(a.CB, b.CB)) continue;
    if (a.pop !== b.pop) { // şekilli kişi ortada: yanındakiler onun kutusundan çıkar
      const P = a.pop ? a : b, Q = a.pop ? b : a, pc = P.CB[0] + P.CB[2] / 2, qc = Q.CB[0] + Q.CB[2] / 2;
      if (qc < pc) { const r = P.CB[0] - gapS; Q.CB = [Q.CB[0], Q.CB[1], Math.max(0, r - Q.CB[0]), Q.CB[3]]; }
      else { const l = P.CB[0] + P.CB[2] + gapS; Q.CB = [l, Q.CB[1], Math.max(0, Q.CB[0] + Q.CB[2] - l), Q.CB[3]]; }
      continue;
    }
    const ac = [a.CB[0] + a.CB[2] / 2, a.CB[1] + a.CB[3] / 2], bc = [b.CB[0] + b.CB[2] / 2, b.CB[1] + b.CB[3] / 2];
    if (Math.abs(ac[0] - bc[0]) >= Math.abs(ac[1] - bc[1]) * 0.6) {
      const mid = (ac[0] + bc[0]) / 2, [Lf, Rt] = ac[0] < bc[0] ? [a, b] : [b, a];
      Lf.CB = [Lf.CB[0], Lf.CB[1], Math.max(0, Math.min(Lf.CB[0] + Lf.CB[2], mid - gapS / 2) - Lf.CB[0]), Lf.CB[3]];
      const l = Math.max(Rt.CB[0], mid + gapS / 2); Rt.CB = [l, Rt.CB[1], Math.max(0, Rt.CB[0] + Rt.CB[2] - l), Rt.CB[3]];
    } else {
      const mid = (ac[1] + bc[1]) / 2, [Tp, Bt] = ac[1] < bc[1] ? [a, b] : [b, a];
      Tp.CB = [Tp.CB[0], Tp.CB[1], Tp.CB[2], Math.max(0, Math.min(Tp.CB[1] + Tp.CB[3], mid - gapS / 2) - Tp.CB[1])];
      const t = Math.max(Bt.CB[1], mid + gapS / 2); Bt.CB = [Bt.CB[0], t, Bt.CB[2], Math.max(0, Bt.CB[1] + Bt.CB[3] - t)];
    }
  }
  // yer bul
  const done = new Map();
  for (const c of cuts) {
    const { L, CB } = c;
    if (L.userBox) { c.rect = [...CB]; c.circle = L.mask === 'ellipse'; c.free = c.rect; done.set(L.id, c.rect); continue; }
    const m = 34 * u, gap = 20 * u;
    const place = loose => {
      const { out, container } = obstacles(doc, L, c.idx, CB, layout, done, loose);
      let R = clip(CB, [m, m, W - 2 * m, H - 2 * m]);
      if (container && !c.pop) { const p = Math.max(16 * u, Math.min(container[2], container[3]) * 0.05); R = clip(R, grow(container, -p)); }
      return bestRect(R, out.map(b => grow(b, gap)), c.pop ? 1 : 0.74, c.pop ? 1 : 1.02, [CB[0] + CB[2] / 2, CB[1] + CB[3] * (c.pop ? 0.5 : 0.42)]);
    };
    let best = place(false);
    if (!best || best.w < M * 0.2) { const b2 = place(true); if (b2 && (!best || b2.w * b2.h > best.w * best.h * 1.3)) best = b2; }
    if (!best) { c.rect = [...CB]; c.free = c.rect; L.frameFail = true; done.set(L.id, c.rect); continue; }
    L.frameFail = best.w < M * 0.14;
    c.free = best.free;
    c.rect = [best.cx - best.w / 2, best.cy - best.h / 2, best.w, best.h];
    c.circle = c.pop || Math.max(best.w, best.h) < M * 0.27;
    if (c.circle && !c.pop) { // küçük alan: daire avatar
      const sd = Math.min(best.free[2], best.free[3], Math.max(best.w, best.h) * 1.15);
      const cx = Math.min(Math.max(best.cx, best.free[0] + sd / 2), best.free[0] + best.free[2] - sd / 2), cy = Math.min(Math.max(best.cy, best.free[1] + sd / 2), best.free[1] + best.free[3] - sd / 2);
      c.rect = [cx - sd / 2, cy - sd / 2, sd, sd];
    }
    done.set(L.id, grow(c.rect, 8 * u));
  }
  // aynı sıradaki kişiler (ekip): aynı boy, aynı biçim, aynı hiza
  const used = new Set();
  for (const a of cuts) {
    if (used.has(a) || a.L.userBox || a.pop) continue;
    const g = cuts.filter(b => !b.L.userBox && !b.pop && Math.abs(b.L.cbox[3] - a.L.cbox[3]) < a.L.cbox[3] * 0.15 && Math.abs((b.L.cbox[1] + b.L.cbox[3] / 2) - (a.L.cbox[1] + a.L.cbox[3] / 2)) < H * 0.08);
    g.forEach(b => used.add(b));
    if (g.length < 2) continue;
    const circle = g.some(b => b.circle), w = Math.min(...g.map(b => b.rect[2])), h = circle ? w : Math.min(...g.map(b => b.rect[3]));
    const fit = (b, cy) => { const cx = Math.min(Math.max(b.rect[0] + b.rect[2] / 2, b.free[0] + w / 2), b.free[0] + b.free[2] - w / 2); return [cx - w / 2, cy - h / 2, w, h]; };
    const cyAvg = g.reduce((s0, b) => s0 + b.rect[1] + b.rect[3] / 2, 0) / g.length;
    const ok = g.every(b => { const r = fit(b, cyAvg); return r[1] >= b.free[1] - 1 && r[1] + r[3] <= b.free[1] + b.free[3] + 1 && w <= b.free[2] + 1; });
    for (const b of g) { b.circle = circle; b.rect = ok ? fit(b, cyAvg) : fit(b, b.rect[1] + b.rect[3] / 2); }
  }
  // uygula
  for (const c of cuts) {
    const { L } = c; let { F } = c;
    const [x, y, w, h] = c.rect, circle = !!c.circle;
    Object.assign(L, { x: x + w / 2, y: y + h / 2, w, h, rot: 0 });
    L.pfOn = true; L.autoMask = circle; L.mask = circle ? 'ellipse' : null;
    L.radius = circle ? 0 : Math.min(30 * u, Math.min(w, h) * 0.08);
    if (!L.cutFx) L.cutFx = L.effects || []; L.effects = [];
    if (L.natW && !L.fitOwn) L.fit = L.pframe ? frameFit(L.pframe, L.natW, L.natH, w, h) : { zoom: 1, px: 0.5, py: 0.22 };
    if (refit) refit(L);
    // çerçeve: beyaz kenar + yumuşak gölge, fotoğrafın hemen altında
    const bw = Math.max(5 * u, Math.min(w, h) * 0.022);
    if (!F) {
      F = { id: uid('ly'), name: 'Fotoğraf çerçevesi', type: 'shape', kind: 'rect', rot: 0, opacity: 1, blend: 'normal', visible: true, locked: false, flipX: false, flipY: false,
        fill: { on: true, type: 'solid', color: '#ffffff', color2: '#ffffff', angle: 90 }, stroke: { on: false, color: '#000000', width: 4 }, radius: 0, points: 5, roles: { fill: null, fill2: null, stroke: null },
        effects: [{ id: uid('fx'), type: 'drop', on: true, dx: 0, dy: Math.round(12 * u), blur: Math.round(30 * u), opacity: 42, color: '#000000' }], autoFrameOf: L.id };
      layers.splice(layers.indexOf(L), 0, F);
    }
    Object.assign(F, { x: L.x, y: L.y, w: w + bw * 2, h: h + bw * 2, kind: circle ? 'ellipse' : 'rect', radius: circle ? 0 : L.radius + bw, visible: true });
    F.autoHidden = false;
    if (!L.link) L.link = 'pf_' + L.id;
    F.link = L.link;
  }
  cleanup(layers);
}
// sahibi kalmayan çerçeveler
function cleanup(layers) { for (let i = layers.length - 1; i >= 0; i--) { const F = layers[i]; if (F.autoFrameOf && !layers.some(o => o.id === F.autoFrameOf)) layers.splice(i, 1); } }
