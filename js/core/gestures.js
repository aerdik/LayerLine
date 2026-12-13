// Parmak dokunuşu kısayolları (Procreate alışkanlığı): iki parmakla dokun = geri al, üç parmakla dokun = yinele.
// Dokunuş sayılması için kısa (< 380 ms) ve neredeyse kımıldamadan (< 14 px) olmalı.
export const FINGER_TAP = { ms: 380, move: 14 };
export function fingerTapAction({ n = 0, ms = Infinity, move = Infinity } = {}) {
  if (ms > FINGER_TAP.ms || move > FINGER_TAP.move) return null;
  if (n === 2) return 'undo';
  if (n === 3) return 'redo';
  return null;
}
// Bir parmak grubunun başlangıçtan en çok ne kadar kaydığı
export function maxDrift(starts, now) {
  let m = 0;
  for (const [id, a] of starts) { const b = now.get(id); if (b) m = Math.max(m, Math.hypot(b.sx - a.sx, b.sy - a.sy)); }
  return m;
}
