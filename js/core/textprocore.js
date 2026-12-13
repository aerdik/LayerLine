// Gelişmiş yazı düzeni (saf mantık): zengin yazı satırları, yola yazı, dikey yazı, kutuya sığdırma.
// Çizim js/core/textpro.js'te; ölçüm dışarıdan verilir: measure(str, st) → genişlik.
import { layoutRich, alignLine, styledRuns, displayRich, spansOf } from './richtext.js';
import { flattenCmds, arcTable, layoutOnPath, ptsBounds } from './pathtext.js';
import { curveAmount, curveInfo, bendPoint } from './curve.js';

// Bu katman gelişmiş motorla mı çizilir? (eski yazılar eski motorla, aynen)
export function textProActive(L) {
  if (!L || L.type !== 'text') return false;
  return !!((L.spans && L.spans.length) || (L.onPath && L.onPath.cmds && L.onPath.cmds.length) || (L.pill && L.pill.on) || (L.strokes && L.strokes.length) ||
    (L.textMask && L.textMask.on && L.textMask.assetId) || L.vertical || (L.fitBox && L.fitBox.on) || (L.textCase && L.textCase !== 'none') || L.align === 'justify');
}
// Kapalı ayarları at (kayıt temiz kalsın)
export function cleanTextPro(L) {
  const o = { ...L };
  if (!o.spans || !o.spans.length) { delete o.spans; delete o.spanText; }
  if (!o.onPath || !o.onPath.cmds || !o.onPath.cmds.length) delete o.onPath;
  if (!o.pill || !o.pill.on) delete o.pill;
  if (!o.strokes || !o.strokes.length) delete o.strokes;
  if (!o.textMask || !o.textMask.on) delete o.textMask;
  if (!o.vertical) delete o.vertical;
  if (!o.fitBox || !o.fitBox.on) delete o.fitBox;
  if (!o.textCase || o.textCase === 'none') delete o.textCase;
  return o;
}

const trOf = (L, st) => ((L.tracking || 0) / 1000) * st.size;

// Harf başına biçimli liste (yola ve dikey yazı için). Genişlikler önek ölçümüyle: kerning korunur.
function glyphList(L, measure, { joinLines = true } = {}) {
  const runs = styledRuns(L, joinLines ? displayRich(L).replace(/\n/g, ' ') : displayRich(L), spansOf(L));
  const out = [];
  for (const r of runs) {
    const cs = Array.from(r.text); let pre = '', pw = 0;
    for (const ch of cs) {
      const nw = measure(pre + ch, r.st), w = Math.max(0, nw - pw);
      out.push({ ch, st: r.st, w: w + trOf(L, r.st), cw: measure(ch, r.st) });
      pre += ch; pw = nw;
      if (pre.length > 24) { pre = ch; pw = measure(ch, r.st); } // uzun önekte ölçümü sınırla
    }
  }
  return out;
}

function pathLayout(L, measure) {
  const op = L.onPath, k = op.scale || 1;
  const cmds = k === 1 ? op.cmds : op.cmds.map(c => (c[0] === 'Z' ? ['Z'] : [c[0], ...c.slice(1).map(v => v * k)]));
  const sub = flattenCmds(cmds, { tol: 0.4 })[0];
  const gl = glyphList(L, measure);
  const maxSize = Math.max(L.size || 72, ...gl.map(g => g.st.size));
  if (!sub) return null;
  const T = arcTable(sub.pts, sub.closed);
  const placed = layoutOnPath(gl.map(g => g.w), T, { start: op.start ?? 0.5, align: op.align || 'center', offset: op.offset || 0, flip: !!op.flip });
  const glyphs = gl.map((g, i) => ({ ...g, x: placed[i].x, y: placed[i].y, rot: placed[i].rot }));
  const b = ptsBounds(sub.pts), pad = Math.abs(op.offset || 0) + maxSize * 1.05;
  const w = 2 * Math.max(Math.abs(b.x0), Math.abs(b.x1)) + 2 * pad, h = 2 * Math.max(Math.abs(b.y0), Math.abs(b.y1)) + 2 * pad;
  return { mode: 'path', glyphs, size: L.size, box: { w, h }, width: w, height: h, lineHeight: maxSize * (L.lineHeight || 1.2), lines: [{ text: displayRich(L), width: w - (L.size || 72) * 0.12 }], path: sub.pts, len: T.len };
}

function verticalLayout(L, measure) {
  const gl = glyphList(L, measure, { joinLines: false });
  const cols = [[]];
  for (const g of gl) { if (g.ch === '\n') cols.push([]); else cols[cols.length - 1].push(g); }
  const lhK = L.lineHeight || 1.2, base = L.size || 72;
  const colW = cols.map(c => Math.max(base, ...c.map(g => g.st.size)) * lhK);
  const W = colW.reduce((a, b) => a + b, 0);
  const colH = cols.map(c => c.reduce((s, g) => s + g.st.size * 0.92 + trOf(L, g.st), 0));
  const H = Math.max(base, ...colH);
  const glyphs = []; let x = -W / 2;
  cols.forEach((c, i) => {
    const cx = x + colW[i] / 2;
    let y = L.align === 'right' ? H / 2 - colH[i] : L.align === 'left' || L.align === 'justify' ? -H / 2 : -colH[i] / 2;
    for (const g of c) { glyphs.push({ ...g, x: cx, y: y + g.st.size * 0.78, rot: 0, upright: true }); y += g.st.size * 0.92 + trOf(L, g.st); }
    x += colW[i];
  });
  return { mode: 'vertical', glyphs, size: L.size, box: { w: W, h: H }, width: W, height: H, lineHeight: base * lhK, lines: [{ text: displayRich(L), width: W }] };
}

// Kutuya sığan en büyük boyut (yazı şablonlarındaki fitFontSize mantığı, zengin yazı için)
export function fitRichSize(L, measure, boxW, boxH, { min = 6, max = 1200 } = {}) {
  const words = { ...L, text: String(L.text ?? '').replace(/[ \t]/g, '\n'), spanText: L.spanText === undefined ? undefined : String(L.spanText).replace(/[ \t]/g, '\n') };
  let lo = min, hi = max, best = min;
  for (let i = 0; i < 26 && hi - lo > 0.25; i++) {
    const mid = (lo + hi) / 2;
    const lay = layoutRich({ ...L, size: mid, autoW: false, w: boxW }, measure);
    const longest = layoutRich({ ...words, size: mid, autoW: true }, measure).width;
    if (lay.height <= boxH + 1e-6 && longest <= boxW + 0.5) { best = mid; lo = mid; } else hi = mid;
  }
  return Math.max(min, Math.floor(best * 4) / 4);
}

// Kavisli yazı (eski "Kavis" ayarı) gelişmiş özelliklerle birlikte: harfler aynı yay üzerine
function curveLayout(L, measure) {
  const gl = glyphList(L, measure);
  const total = gl.reduce((a, g) => a + g.w, 0), lh = (L.size || 72) * (L.lineHeight || 1.2);
  const info = curveInfo(L, total, lh);
  if (!info) return null;
  let acc = -total / 2;
  const glyphs = gl.map(g => { const p = bendPoint(info, acc + g.w / 2, 0); acc += g.w; return { ...g, x: p.x, y: p.y, rot: p.rot }; });
  return { mode: 'path', glyphs, size: L.size, box: { w: info.width, h: info.height }, width: info.width, height: info.height, lineHeight: lh, lines: [{ text: displayRich(L), width: total }], curve: info };
}

export function proLayoutCore(L, measure) {
  if (L.onPath && L.onPath.cmds && L.onPath.cmds.length) { const p = pathLayout(L, measure); if (p) return p; }
  if (curveAmount(L) && !L.vertical) { const c = curveLayout(L, measure); if (c) return c; }
  if (L.vertical) return verticalLayout(L, measure);
  let size = L.size || 72, box = null, M = L;
  if (L.fitBox && L.fitBox.on && L.fitBox.w > 0 && L.fitBox.h > 0) {
    size = fitRichSize(L, measure, L.fitBox.w, L.fitBox.h, { max: L.fitBox.max || 1200, min: L.fitBox.min || 6 });
    M = { ...L, size, autoW: false, w: L.fitBox.w };
    box = { w: L.fitBox.w, h: L.fitBox.h };
  }
  const lay = layoutRich(M, measure);
  const W = box ? box.w : M.autoW !== false ? lay.width : Math.max(1, M.w || 1);
  const H = box ? box.h : lay.height;
  const dy = (H - lay.height) / 2 - H / 2;
  const align = M.align || 'center';
  const rich = lay.lines.map(ln => ({ ...ln, segs: alignLine(ln, W, align), y: dy + ln.base, top: dy + ln.top, x0: align === 'left' || align === 'justify' ? -W / 2 : align === 'right' ? W / 2 - ln.width : -ln.width / 2 }));
  return { mode: 'lines', size, rich, box: { w: W, h: H }, width: lay.width, height: H, lineHeight: size * (L.lineHeight || 1.2), lines: lay.lines.map(l => ({ text: l.segs.map(s => s.text).join(''), width: l.width })) };
}
