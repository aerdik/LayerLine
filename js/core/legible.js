// Yazı okunurluğu ve sığdırma: yazının altındaki zemini ölçer, kontrast ve karışıklığa göre öneri verir.
import { clamp } from './util.js';

const lin = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
export function relLum(hex) {
  let s = String(hex || '#000').replace('#', ''); if (s.length === 3) s = s.split('').map(c => c + c).join('');
  const n = parseInt(s, 16) || 0; return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}
export const contrastRatio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

// data: ImageData of the area under the text (text layer hidden)
export function bgStats(data) {
  const d = data.data; let s = 0, s2 = 0, n = 0;
  for (let p = 0; p < d.length; p += 8) { const L = 0.2126 * lin(d[p]) + 0.7152 * lin(d[p + 1]) + 0.0722 * lin(d[p + 2]); s += L; s2 += L * L; n++; }
  const mean = s / Math.max(1, n); return { mean, std: Math.sqrt(Math.max(0, s2 / Math.max(1, n) - mean * mean)) };
}

// Sonuç: { ok, ratio, busy, level: 'iyi'|'idare'|'zayif', advice: [...] }
export function legibility(textHex, stats) {
  const t = relLum(textHex);
  // En kötü durum: zeminin yazıya en yakın tonu (ortalama ± sapma)
  const near = t > stats.mean ? Math.min(1, stats.mean + stats.std) : Math.max(0, stats.mean - stats.std);
  const ratio = contrastRatio(t, near), avg = contrastRatio(t, stats.mean);
  const busy = stats.std > 0.12;
  const level = ratio >= 4.5 ? 'iyi' : ratio >= 3 ? 'idare' : 'zayif';
  const advice = [];
  if (level !== 'iyi') {
    if (avg < 3) advice.push('color');
    advice.push(busy ? 'panel' : 'shadow');
  }
  return { ok: level === 'iyi', ratio: Math.round(ratio * 10) / 10, busy, level, advice, better: stats.mean > 0.35 ? '#111111' : '#ffffff' };
}

// Genişliğe sığdırma: en uzun satır hedef genişliğe otursun
export function fitSize(size, layoutWidth, targetW, min = 6, max = 1200) {
  if (!layoutWidth) return size;
  return clamp(Math.floor(size * (targetW / layoutWidth)), min, max);
}
