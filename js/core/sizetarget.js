// Dosya boyutu hedefi ("2 MB altı" gibi): JPEG kalitesini ikili aramayla, sınırın altında kalan
// en yüksek kaliteye ayarlar. encodeAt(q) → { size } ya da bayt dizisi (senkron ya da Promise).
export const SIZE_LIMITS = [
  { value: 0, label: 'Sınırsız' },
  { value: 1 << 20, label: '1 MB altı' },
  { value: 2 << 20, label: '2 MB altı' },
  { value: 4 << 20, label: '4 MB altı' },
];

const sizeOf = r => (r == null ? Infinity : typeof r === 'number' ? r : r.size != null ? r.size : r.length != null ? r.length : r.byteLength);

/**
 * target: bayt. lo/hi: kalite aralığı (IJG 1-100). Döner: { q, result, size, ok, tries }
 * ok=false: en düşük kalitede bile sınır aşıldı (yine de en küçük sonuç döner).
 */
export async function fitToSize(encodeAt, target, { lo = 40, hi = 92 } = {}) {
  let tries = 0;
  const run = async q => { tries++; const r = await encodeAt(q); return { q, r, size: sizeOf(r) }; };
  const top = await run(hi);
  if (!target || top.size <= target) return { q: hi, result: top.r, size: top.size, ok: true, tries };
  let best = null, a = lo, b = hi - 1, low = null;
  while (a <= b) {
    const m = (a + b) >> 1;
    const t = await run(m);
    if (t.size <= target) { best = t; a = m + 1; } else { b = m - 1; if (m === lo) low = t; }
  }
  if (best) return { q: best.q, result: best.r, size: best.size, ok: true, tries };
  const l = low || (await run(lo));
  return { q: lo, result: l.r, size: l.size, ok: false, tries };
}
