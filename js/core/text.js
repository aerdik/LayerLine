// Yazı yerleşimi: kutu genişliğine göre satır kaydırma. Ölçüm fonksiyonu dışarıdan verilir
// (tarayıcıda canvas.measureText, testte sahte ölçüm).
import { upperTR } from './util.js';

export function fontString(L, size = L.size) {
  return `${L.italic ? 'italic ' : ''}${L.weight || 400} ${size}px "${L.font}", "Inter", sans-serif`;
}
export function displayText(L) { return L.upper ? upperTR(L.text || '') : (L.text || ''); }
export const trackingPx = L => ((L.tracking || 0) / 1000) * L.size;

// measure(str) → genişlik (px, harf aralığı hariç)
export function layoutText(L, measure) {
  const tr = trackingPx(L);
  const width = s => (s ? measure(s) + tr * [...s].length : 0);
  const maxW = Math.max(1, L.w);
  const lines = [];
  for (const para of displayText(L).split('\n')) {
    const words = para.split(/(\s+)/).filter(x => x.length);
    let cur = '';
    const pushLine = s => lines.push({ text: s.replace(/\s+$/, ''), width: width(s.replace(/\s+$/, '')) });
    if (!words.length) { lines.push({ text: '', width: 0 }); continue; }
    for (const w of words) {
      const test = cur + w;
      if (width(test.replace(/\s+$/, '')) <= maxW || !cur.trim()) {
        if (!cur.trim() && width(w) > maxW && !/^\s+$/.test(w)) {
          // tek kelime kutuya sığmıyor: harf harf böl
          let piece = cur;
          for (const ch of [...w]) {
            if (width(piece + ch) > maxW && piece.trim()) { pushLine(piece); piece = ''; }
            piece += ch;
          }
          cur = piece;
        } else cur = test;
      } else {
        pushLine(cur);
        cur = /^\s+$/.test(w) ? '' : w;
        if (width(cur) > maxW) {
          let piece = '';
          for (const ch of [...cur]) {
            if (width(piece + ch) > maxW && piece) { pushLine(piece); piece = ''; }
            piece += ch;
          }
          cur = piece;
        }
      }
    }
    pushLine(cur);
  }
  const lh = L.size * (L.lineHeight || 1.2);
  return { lines, lineHeight: lh, height: Math.max(lh, lines.length * lh), trackingPx: tr };
}

// Yazının kutuya sığması için en büyük punto (pratiklik: "yazı sığdırma")
export function fitFontSize(L, measure, maxH, { min = 8, max = 1000 } = {}) {
  let lo = min, hi = max, best = min;
  for (let i = 0; i < 24 && lo <= hi; i++) {
    const mid = (lo + hi) / 2;
    const lay = layoutText({ ...L, size: mid }, s => measure(s, mid));
    const widest = Math.max(0, ...lay.lines.map(l => l.width));
    if (lay.height <= maxH && widest <= L.w + 0.5) { best = mid; lo = mid + 0.5; } else hi = mid - 0.5;
  }
  return Math.floor(best);
}
