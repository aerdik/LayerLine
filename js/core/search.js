// "Nerede bulurum?" araması: Türkçe günlük dil, yazım hatası ve İngilizce terimlerle eşleşir.
import { normTR } from './util.js';

export function lev(a, b, max = 3) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = new Array(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let cur = [i], rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      cur[j] = v; if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    for (let j = 0; j <= b.length; j++) prev[j] = cur[j];
  }
  return prev[b.length];
}

// Bir sorgu kelimesinin, bir metnin kelimelerine ne kadar uyduğu (0..1)
function wordScore(q, words) {
  let best = 0;
  for (const w of words) {
    if (w === q) return 1;
    if (w.startsWith(q)) best = Math.max(best, 0.9 - Math.min(0.3, (w.length - q.length) * 0.02));
    else if (q.length >= 4 && w.includes(q)) best = Math.max(best, 0.7);
    else if (w.length >= 3 && q.length > w.length && q.startsWith(w) && q.length - w.length <= 5) best = Math.max(best, 0.72); // Türkçe ek: yazıya, logoyu
    else if (q.length >= 3) {
      const tol = q.length <= 4 ? 1 : 2;
      const d = lev(q, w.slice(0, q.length + 1), tol);
      const d2 = lev(q, w, tol);
      const dd = Math.min(d, d2);
      if (dd <= tol) best = Math.max(best, 0.65 - dd * 0.12);
    }
  }
  return best;
}

export function prepare(items) {
  return items.map(it => {
    const title = normTR(it.title);
    const kws = Array.isArray(it.keywords) ? it.keywords : String(it.keywords || '').split(/\s+/);
    const kw = normTR([it.title, ...kws, it.group || ''].join(' '));
    return { it, title, words: [...new Set(kw.split(' ').filter(Boolean))] };
  });
}

// Soru kalıpları: aramada yok sayılır
const STOP = new Set(['nasil', 'nerede', 'nerde', 'ne', 'neden', 'yapilir', 'yaparim', 'yapabilirim', 'bulurum', 'bul', 'istiyorum', 'lazim', 'icin', 'ile', 've', 'bir', 'bu', 'su', 'mi', 'mu', 'var', 'yok', 'nasil']);
export function search(prepared, query, limit = 12) {
  const q = normTR(query);
  if (!q) return [];
  let qs = q.split(' ').filter(Boolean);
  const content = qs.filter(w => !STOP.has(w));
  if (content.length) qs = content;
  const need = qs.length <= 2 ? qs.length : Math.ceil(qs.length * 0.6);
  const out = [];
  for (const p of prepared) {
    let total = 0, hit = 0;
    for (const w of qs) {
      const s = wordScore(w, p.words);
      if (s > 0) { hit++; total += s; }
    }
    if (hit < need) continue;
    let score = total / qs.length;
    if (p.title === q) score += 0.5; else if (p.title.startsWith(q)) score += 0.3; else if (p.title.includes(q)) score += 0.15;
    if (p.it.soon) score -= 0.05;
    out.push({ item: p.it, score });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit).map(r => r.item);
}
