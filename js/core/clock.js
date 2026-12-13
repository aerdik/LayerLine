// Üst çubuktaki saat ve tarih: saf yardımcılar (zamanlama ve biçim)
const GUN = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const GUN_UZUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
const AY = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const AY_UZUN = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const two = n => String(n).padStart(2, '0');
export function clockParts(d = new Date()) {
  return {
    digits: two(d.getHours()) + two(d.getMinutes()),
    time: `${two(d.getHours())}:${two(d.getMinutes())}`,
    date: `${d.getDate()} ${AY[d.getMonth()]} ${GUN[d.getDay()]}`,
    dateLong: `${d.getDate()} ${AY_UZUN[d.getMonth()]} ${d.getFullYear()}, ${GUN_UZUN[d.getDay()]}`,
    dayKey: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`,
  };
}
// Bir sonraki dakika başına kalan süre (saniye saniye çalışmamak için; pil dostu)
export const msToNextMinute = (now = Date.now()) => 60000 - (now % 60000) + 30;
// Değişen basamakların sırası (yalnız onlar kayarak değişir)
export function changedDigits(prev = '', next = '') {
  const out = [];
  for (let i = 0; i < next.length; i++) if (prev[i] !== next[i]) out.push(i);
  return out;
}
