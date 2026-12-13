// Filigran çizimi: dışa aktarma ve toplu düzenleme ortak kullanır.
import { watermarkRect, tileGrid } from '../core/exportcore.js';
import { loadAssets, cache as assetCache } from './assets.js';

export async function drawWatermark(x, X, Y, W, H, wm) {
  const op = Math.max(0.02, Math.min(1, Number(wm.opacity) || 0));
  const lay = document.createElement('canvas'); lay.width = Math.max(1, Math.round(W)); lay.height = Math.max(1, Math.round(H));
  const g = lay.getContext('2d');
  let draw, aspect;
  if (wm.kind === 'logo' && wm.assetId) {
    await loadAssets([wm.assetId]);
    const a = assetCache.get(wm.assetId);
    if (!a) return;
    aspect = a.w / a.h; draw = r => g.drawImage(a.img, r.x, r.y, r.w, r.h);
  } else {
    const text = (wm.text || 'ÖNİZLEME').toLocaleUpperCase('tr-TR');
    g.font = `800 100px Montserrat, "UI", sans-serif`;
    const tw = g.measureText(text).width; aspect = tw / 100;
    draw = r => { const fs = r.h; g.font = `800 ${fs}px Montserrat, "UI", sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = wm.color || '#fff'; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = fs * 0.15; g.fillText(text, r.x + r.w / 2, r.y + r.h / 2, r.w); };
  }
  if (wm.pos === 'tile') {
    const r0 = watermarkRect(W, H, 'c', wm.size * 0.7, aspect);
    g.translate(W / 2, H / 2); g.rotate(-Math.PI / 9); g.translate(-W / 2, -H / 2);
    for (const r of tileGrid(W * 1.4, H * 1.4, r0.w, r0.h)) draw({ ...r, x: r.x - W * 0.2, y: r.y - H * 0.2 });
  } else draw(watermarkRect(W, H, wm.pos, wm.size, aspect));
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = op; x.globalCompositeOperation = 'source-over'; x.shadowColor = 'transparent';
  x.drawImage(lay, X || 0, Y || 0); x.restore();
  lay.width = lay.height = 0;
}
