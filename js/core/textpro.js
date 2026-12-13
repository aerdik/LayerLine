// Gelişmiş yazı çizimi: zengin yazı (kelime başına renk/kalınlık/boyut), yola yazı, dikey yazı,
// satır şeritleri (Instagram tarzı vurgu bantları), çoklu kontur, fotoğraflı yazı (yazı maskesi),
// kutuya sığdırma ve fontun kendi harf çiftleriyle (kerning) hassas harf aralığı.
// Düzen hesabı textprocore.js'te (saf); burada yalnızca tuval ölçümü ve çizim var.
import { textProActive, proLayoutCore } from './textprocore.js';
import { charOffsets } from './richtext.js';

export { textProActive };

const fontStr = st => `${st.italic ? 'italic ' : ''}${st.weight || 400} ${st.size}px "${st.font}", "Inter", sans-serif`;

let mctx = null, epoch = 0;
const wcache = new Map(), lcache = new Map(), asked = new Set();
function mc() {
  if (!mctx) { mctx = document.createElement('canvas').getContext('2d'); try { mctx.fontKerning = 'normal'; } catch {} }
  return mctx;
}
// Yazı tipi inince ölçümler yenilensin (editörden önce kaydolur: render.js bu dosyayı erkenden yükler)
if (typeof document !== 'undefined' && document.fonts?.addEventListener) document.fonts.addEventListener('loadingdone', () => clearTextProCache());
export function clearTextProCache() { epoch++; wcache.clear(); lcache.clear(); }

// Ölçüm: aynı yazı + font için önbellekli
export function measureStyled(str, st) {
  const f = fontStr(st), k = f + '\u0001' + str;
  let w = wcache.get(k);
  if (w === undefined) {
    const c = mc(); c.font = f; w = c.measureText(str).width;
    if (wcache.size > 6000) wcache.clear();
    wcache.set(k, w);
    // biçimde başka font / kalınlık varsa yükle (yüklenince loadingdone gelir, yeniden çizilir)
    if (!asked.has(f) && document.fonts?.load) { asked.add(f); document.fonts.load(f, 'ğşıİçöüAa').catch(() => {}); }
  }
  return w;
}

const KEYS = ['text', 'spans', 'spanText', 'font', 'weight', 'italic', 'size', 'lineHeight', 'tracking', 'w', 'autoW', 'align', 'upper', 'textCase', 'vertical', 'fitBox', 'onPath', 'curve'];
export function textProLayout(L) {
  const key = epoch + '|' + JSON.stringify(KEYS.map(k => L[k]));
  let lay = lcache.get(key);
  if (!lay) {
    lay = proLayoutCore(L, measureStyled);
    lay.trackingPx = ((L.tracking || 0) / 1000) * (L.size || 72);
    if (lcache.size > 300) lcache.clear();
    lcache.set(key, lay);
  }
  return lay;
}

function rgba(hex, a) {
  let h = String(hex || '#000').replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16) || 0;
  const a2 = h.length === 8 ? (parseInt(h.slice(6, 8), 16) / 255) * a : a;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a2})`;
}
function gradient(ctx, fill, w, h) {
  if (!fill || fill.type !== 'linear') return fill ? fill.color : '#000';
  const a = ((fill.angle ?? 90) * Math.PI) / 180;
  const half = Math.abs((w / 2) * Math.cos(a)) + Math.abs((h / 2) * Math.sin(a));
  const g = ctx.createLinearGradient(-Math.cos(a) * half, -Math.sin(a) * half, Math.cos(a) * half, Math.sin(a) * half);
  g.addColorStop(0, fill.color); g.addColorStop(1, fill.color2 || fill.color);
  return g;
}
function rrect(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
}

// Yazıyı (bütün parçalarıyla) bir kez çizer. mode: 'f' doldur | 's' kontur. paint(st) → o parçanın boyası
function passText(ctx, L, lay, mode, paint) {
  const tr = st => ((L.tracking || 0) / 1000) * st.size;
  const put = (t, x, y) => (mode === 's' ? ctx.strokeText(t, x, y) : ctx.fillText(t, x, y));
  if (lay.mode === 'lines') {
    for (const ln of lay.rich) for (const s of ln.segs) {
      if (s.space || !s.text) continue;
      ctx.font = fontStr(s.st);
      const p = paint(s.st); if (mode === 's') ctx.strokeStyle = p; else ctx.fillStyle = p;
      const t = tr(s.st);
      if (!t) put(s.text, s.x, ln.y);
      else { const o = charOffsets(s.text, q => measureStyled(q, s.st), t); o.chars.forEach((ch, i) => put(ch, s.x + o.xs[i], ln.y)); }
      if (s.st.under && mode === 'f') ctx.fillRect(s.x, ln.y + s.st.size * 0.09, s.w - (t || 0), Math.max(1, s.st.size * 0.06));
    }
    return;
  }
  for (const g of lay.glyphs) {
    if (!g.ch.trim()) continue;
    ctx.font = fontStr(g.st);
    const p = paint(g.st); if (mode === 's') ctx.strokeStyle = p; else ctx.fillStyle = p;
    ctx.save(); ctx.translate(g.x, g.y); if (g.rot) ctx.rotate(g.rot);
    put(g.ch, -g.cw / 2, 0);
    if (g.st.under && mode === 'f') ctx.fillRect(-g.w / 2, g.st.size * 0.09, g.w, Math.max(1, g.st.size * 0.06));
    ctx.restore();
  }
}

// Kelime vurgusu (fosforlu kalem) ve satır şeritleri
function drawBacks(ctx, L, lay) {
  const pill = L.pill && L.pill.on ? L.pill : null;
  if (pill && lay.mode === 'lines') {
    const sz = lay.size || L.size || 72, px = (pill.padX ?? 0.3) * sz, py = (pill.padY ?? 0.1) * sz;
    ctx.save(); ctx.globalAlpha *= pill.opacity ?? 1; ctx.fillStyle = pill.color || '#000000';
    ctx.beginPath();
    if (pill.mode === 'box') {
      const W = Math.max(...lay.rich.map(l => l.width), 1), top = lay.rich[0].top, bot = lay.rich[lay.rich.length - 1].top + lay.rich[lay.rich.length - 1].lh;
      const x0 = Math.min(...lay.rich.map(l => l.x0));
      rrect(ctx, x0 - px, top - py, W + 2 * px, bot - top + 2 * py, (pill.radius ?? 0.3) * sz);
    } else for (const ln of lay.rich) {
      if (!(ln.width > 0)) continue;
      const hgt = ln.asc + ln.desc + 2 * py, y = ln.y - ln.asc - py;
      rrect(ctx, ln.x0 - px, y, ln.width + 2 * px, hgt, (pill.radius ?? 0.3) * hgt);
    }
    ctx.fill(); ctx.restore();
  }
  // kelime vurgusu
  if (lay.mode === 'lines') {
    for (const ln of lay.rich) for (const s of ln.segs) {
      if (!s.st.hl || !s.text) continue;
      const sz = s.st.size; ctx.fillStyle = s.st.hl;
      ctx.beginPath(); rrect(ctx, s.x - sz * 0.08, ln.y - sz * 0.78, s.w + sz * 0.16, sz * 1.02, sz * 0.12); ctx.fill();
    }
  } else for (const g of lay.glyphs) {
    if (!g.st.hl) continue;
    ctx.save(); ctx.translate(g.x, g.y); if (g.rot) ctx.rotate(g.rot);
    ctx.fillStyle = g.st.hl; ctx.fillRect(-g.w / 2 - 0.5, -g.st.size * 0.78, g.w + 1, g.st.size * 1.02); ctx.restore();
  }
}

export function drawTextPro(ctx, L, assets) {
  const lay = textProLayout(L);
  const W = lay.box.w, H = lay.box.h;
  ctx.textBaseline = 'alphabetic';
  try { ctx.fontKerning = 'normal'; } catch {}
  const T0 = ctx.getTransform(), k = Math.hypot(T0.a, T0.b) || 1;
  const sh = L.shadow && L.shadow.on ? L.shadow : null;
  const setShadow = on => {
    if (on && sh) { ctx.shadowColor = rgba(sh.color, sh.opacity ?? 0.5); ctx.shadowBlur = (sh.blur || 0) * k; ctx.shadowOffsetX = (sh.dx || 0) * k; ctx.shadowOffsetY = (sh.dy || 0) * k; }
    else { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0; }
  };
  drawBacks(ctx, L, lay);
  // konturlar: en kalından inceye (çoklu kontur + klasik kontur)
  const strokes = [...(L.strokes || []).filter(s => s && s.width > 0).map(s => ({ ...s })), ...(L.stroke && L.stroke.on && L.stroke.width > 0 ? [{ color: L.stroke.color, width: L.stroke.width, opacity: 1 }] : [])].sort((a, b) => b.width - a.width);
  let first = true;
  ctx.lineJoin = 'round'; ctx.miterLimit = 2;
  for (const s of strokes) {
    setShadow(first); first = false;
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * (s.opacity ?? 1);
    ctx.lineWidth = s.width * 2;
    passText(ctx, L, lay, 's', () => s.color || '#000000');
    ctx.globalAlpha = ga;
  }
  setShadow(first);
  const base = gradient(ctx, L.fill, W, H);
  const m = L.textMask && L.textMask.on ? L.textMask : null;
  const a = m && assets && assets.get ? assets.get(m.assetId) : null;
  if (a && a.img) drawMasked(ctx, L, lay, a, m, W, H, k, setShadow, first);
  else passText(ctx, L, lay, 'f', st => st.color || base);
  setShadow(false);
}

// Fotoğraflı yazı: harfler ayrı tuvale çizilir, fotoğraf yalnızca harflerin içine konur
function drawMasked(ctx, L, lay, a, m, W, H, k, setShadow, shadowOn) {
  const T = ctx.getTransform();
  const pad = (lay.size || L.size || 72) * 0.6;
  const pts = [[-W / 2 - pad, -H / 2 - pad], [W / 2 + pad, -H / 2 - pad], [W / 2 + pad, H / 2 + pad], [-W / 2 - pad, H / 2 + pad]].map(([x, y]) => [T.a * x + T.c * y + T.e, T.b * x + T.d * y + T.f]);
  const x0 = Math.floor(Math.min(...pts.map(p => p[0]))), y0 = Math.floor(Math.min(...pts.map(p => p[1])));
  const x1 = Math.ceil(Math.max(...pts.map(p => p[0]))), y1 = Math.ceil(Math.max(...pts.map(p => p[1])));
  let w = x1 - x0, h = y1 - y0;
  if (w <= 0 || h <= 0) return;
  const lim = Math.min(1, 4096 / Math.max(w, h)); // çok büyük dışa aktarmada bellek sınırı
  const off = document.createElement('canvas'); off.width = Math.ceil(w * lim); off.height = Math.ceil(h * lim);
  const o = off.getContext('2d');
  o.setTransform(T.a * lim, T.b * lim, T.c * lim, T.d * lim, (T.e - x0) * lim, (T.f - y0) * lim);
  o.textBaseline = 'alphabetic'; try { o.fontKerning = 'normal'; } catch {}
  passText(o, L, lay, 'f', st => st.color && m.keepColors ? st.color : '#000');
  o.globalCompositeOperation = 'source-in';
  const iw = a.w || a.img.width, ih = a.h || a.img.height, sc = Math.max(W / iw, H / ih) * (m.scale || 1);
  o.imageSmoothingQuality = 'high';
  o.drawImage(a.img, -iw * sc / 2 + (m.dx || 0) * W, -ih * sc / 2 + (m.dy || 0) * H, iw * sc, ih * sc);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  setShadow(shadowOn);
  ctx.drawImage(off, x0, y0, w, h);
  ctx.restore();
}
