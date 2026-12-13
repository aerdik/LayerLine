// Editör tuvalinde kaydırmalı gönderi ve profil yapbozu işaretleri: sayfa numaraları, kesimden taşan yazının
// kırmızı çerçevesi, yapbozda her parçanın paylaşım sırası. editor.js drawOverlay içinden çağrılır (belge koordinatı).
import { slideInfo, edgeWarnings } from '../core/carousel.js';
import { splitSpec, splitTiles } from '../core/split.js';
import { textLayout } from '../core/render.js';
import { corners } from '../core/geometry.js';

export const inkMeasure = L => { try { const lay = textLayout(L); return Math.max(0, ...lay.lines.map(l => l.width)); } catch { return 0; } };

function pill(ctx, x, y, text, k, { bg = 'rgba(20,22,28,.78)', fg = '#fff', fs = 12 } = {}) {
  ctx.font = `700 ${fs * k}px Inter, system-ui, sans-serif`;
  const w = ctx.measureText(text).width + 14 * k, hh = (fs + 9) * k;
  ctx.fillStyle = bg; ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, hh, hh / 2); else ctx.rect(x, y, w, hh);
  ctx.fill();
  ctx.fillStyle = fg; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.fillText(text, x + 7 * k, y + hh / 2 + 0.5 * k);
  return w;
}

export function drawSlideMarks(ctx, doc, zoom) {
  const k = 1 / (zoom || 1);
  const spec = splitSpec(doc);
  if (spec.cols * spec.rows < 2) return;
  ctx.save(); ctx.setLineDash([]);
  if (spec.mode === 'grid') {
    // yapboz: her parçada paylaşım sırası
    for (const t of splitTiles(doc.w, doc.h, spec)) {
      const label = `${t.post}. paylaş${t.post === 1 ? ' (ilk)' : ''}`;
      const off = spec.fit ? spec.fit.m * doc.w : 0;
      pill(ctx, t.x + off + 8 * k, t.y + 8 * k, label, k, { bg: t.post === 1 ? 'rgba(232,163,61,.95)' : 'rgba(20,22,28,.78)', fg: t.post === 1 ? '#1b1b1b' : '#fff' });
    }
  } else {
    const { n, tw } = slideInfo(doc);
    for (let i = 0; i < n; i++) pill(ctx, i * tw + 8 * k, 8 * k, `${i + 1}/${n}`, k);
    // kesimden taşan yazı: kırmızı kesikli çerçeve
    const warn = edgeWarnings(doc, { measure: inkMeasure }).filter(w => w.kind === 'cut');
    if (warn.length) {
      ctx.strokeStyle = 'rgba(255,70,70,.95)'; ctx.lineWidth = 2 * k; ctx.setLineDash([6 * k, 4 * k]);
      for (const w of warn) {
        const L = doc.layers.find(l => l.id === w.id); if (!L) continue;
        const c = corners(L); ctx.beginPath(); c.forEach((p, j) => (j ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.stroke();
      }
      ctx.setLineDash([]);
      const L0 = doc.layers.find(l => l.id === warn[0].id);
      if (L0) { const c = corners(L0); pill(ctx, Math.min(...c.map(p => p.x)), Math.max(...c.map(p => p.y)) + 4 * k, 'Kesimden taşıyor', k, { bg: 'rgba(220,50,50,.92)' }); }
    }
  }
  ctx.restore();
}
