// Fiyat ve ölçü biçimleme (Türkçe): "4500000 tl" → "4.500.000 ₺", "120 m2" → "120 m²",
// "4,5 milyon" → 4.500.000. Saf işlevler; yazı düzenleyicide ve marka alanlarında kullanılır.

export const CURRENCIES = [
  { id: 'try', label: '₺ (sonda)', sym: '₺', after: true },
  { id: 'tl', label: 'TL', sym: 'TL', after: true },
  { id: 'try-pre', label: '₺ (başta)', sym: '₺', after: false },
  { id: 'usd', label: '$', sym: '$', after: false },
  { id: 'eur', label: '€', sym: '€', after: false },
  { id: 'gbp', label: '£', sym: '£', after: false },
];
const CUR_WORDS = [
  [/^(₺|tl|try|türk lirası|turk lirasi|lira)$/i, 'try'],
  [/^(\$|usd|dolar)$/i, 'usd'],
  [/^(€|eur|euro|avro)$/i, 'eur'],
  [/^(£|gbp|sterlin)$/i, 'gbp'],
];
export function currencyOf(word) {
  const w = String(word || '').trim().toLocaleLowerCase('tr-TR');
  for (const [re, id] of CUR_WORDS) if (re.test(w)) return id;
  return null;
}

// Binlik ayırıcı nokta, ondalık virgül
export function groupTR(n, decimals = null) {
  if (!isFinite(n)) return '';
  const neg = n < 0; n = Math.abs(n);
  let d = decimals;
  if (d == null) d = Number.isInteger(n) ? 0 : (Math.round(n * 100) % 10 === 0 ? 1 : 2);
  const fixed = n.toFixed(d);
  const [i, f] = fixed.split('.');
  const g = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-' : '') + g + (f && +f ? ',' + f.replace(/0+$/, '') : '');
}

const MULT = { bin: 1e3, b: 1e3, k: 1e3, milyon: 1e6, mn: 1e6, m: 1e6, milyar: 1e9, mr: 1e9 };

// "4.500.000", "4500000", "4,5 milyon", "4.5M", "750 bin", "1.250,50" → sayı
export function parseAmount(input) {
  let s = String(input ?? '').trim().toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ');
  if (!s) return NaN;
  s = s.replace(/[₺$€£]|\b(tl|try|usd|eur|gbp|dolar|euro|avro|sterlin|lira|türk lirası)\b/g, '').trim();
  const m = /^(-?[\d.,]+)\s*(bin|milyon|milyar|mn|mr|b|k|m)?\.?$/.exec(s);
  if (!m) return NaN;
  let num = m[1];
  const dots = (num.match(/\./g) || []).length, commas = (num.match(/,/g) || []).length;
  if (commas && dots) {
    // hangisi sondaysa o ondalıktır
    if (num.lastIndexOf(',') > num.lastIndexOf('.')) num = num.replace(/\./g, '').replace(',', '.');
    else num = num.replace(/,/g, '');
  } else if (commas) {
    // "4,5" ondalık; "4,500,000" binlik
    num = commas === 1 && !/,\d{3}$/.test(num) ? num.replace(',', '.') : (commas === 1 && m[2] ? num.replace(',', '.') : num.replace(/,/g, ''));
  } else if (dots) {
    // "4.500.000" binlik; "4.5" (çarpanla) ondalık
    num = dots === 1 && (m[2] || !/\.\d{3}$/.test(num)) ? num : num.replace(/\./g, '');
  }
  const v = parseFloat(num);
  if (!isFinite(v)) return NaN;
  return m[2] ? v * MULT[m[2]] : v;
}

export function formatPrice(input, { currency = 'try', short = false } = {}) {
  const v = typeof input === 'number' ? input : parseAmount(input);
  if (!isFinite(v)) return String(input ?? '');
  const c = CURRENCIES.find(x => x.id === currency) || CURRENCIES[0];
  const body = short ? shortAmount(v) : groupTR(Math.round(v * 100) / 100);
  if (!c.sym) return body;
  return c.after ? `${body} ${c.sym}` : `${c.sym}${body}`;
}

// 4.500.000 → "4,5 Milyon"; 750.000 → "750 Bin"
export function shortAmount(v) {
  const a = Math.abs(v);
  if (a >= 1e9) return groupTR(Math.round(v / 1e8) / 10) + ' Milyar';
  if (a >= 1e6) return groupTR(Math.round(v / 1e5) / 10) + ' Milyon';
  if (a >= 1e4) return groupTR(Math.round(v / 1e3)) + ' Bin';
  return groupTR(v);
}

// "120 m2", "120m²", "120 metrekare", "1250 m2" → "120 m²", "1.250 m²"
export function formatArea(input, { unit = 'm²' } = {}) {
  const s = String(input ?? '').trim();
  const m = /^([\d.,]+)\s*(m2|m²|metrekare|mt2|mkare|m\^2|dönüm|donum|da)?$/i.exec(s);
  if (!m) return s;
  const v = parseAmount(m[1]);
  if (!isFinite(v)) return s;
  const u = /dönüm|donum|da/i.test(m[2] || '') ? 'dönüm' : unit;
  return `${groupTR(v)} ${u}`;
}

// Serbest yazıdaki fiyat ve ölçüleri düzeltir. Döner: { text, changes }
export function formatText(text, { currency = null, short = false } = {}) {
  let changes = 0;
  let s = String(text ?? '');
  const amt = '(\\d[\\d.,]*)(?:\\s*(bin|milyon|milyar))?';
  // 1) para: "4500000 tl", "4.500.000TL", "₺4500000", "$ 250000", "4,5 milyon tl"
  const after = new RegExp(`(^|[^\\w.,])${amt}\\s*(₺|tl|try|usd|eur|gbp|dolar|euro|avro|\\$|€|£)(?![\\wçğıöşü])`, 'giu');
  s = s.replace(after, (all, pre, n, mult, cur) => {
    const v = parseAmount(n + (mult ? ' ' + mult : ''));
    if (!isFinite(v)) return all;
    const id = currency || currencyOf(cur) || 'try';
    const out = pre + formatPrice(v, { currency: id === 'try' && /tl/i.test(cur) && !currency ? 'tl' : id, short });
    if (out !== all) changes++;
    return out;
  });
  const before = new RegExp(`(^|[^\\w])(₺|\\$|€|£)\\s*${amt}(?![\\d])`, 'gu');
  s = s.replace(before, (all, pre, cur, n, mult) => {
    const v = parseAmount(n + (mult ? ' ' + mult : ''));
    if (!isFinite(v)) return all;
    const id = currency || ({ '₺': 'try-pre', $: 'usd', '€': 'eur', '£': 'gbp' }[cur]);
    const out = pre + formatPrice(v, { currency: id, short });
    if (out !== all) changes++;
    return out;
  });
  // 2) alan: "120 m2", "120m²", "1250 metrekare"
  s = s.replace(/(^|[^\w.,])(\d[\d.,]*)\s*(m2|m²|metrekare|mt2)(?![\wçğıöşü])/giu, (all, pre, n) => {
    const v = parseAmount(n);
    if (!isFinite(v)) return all;
    const out = `${pre}${groupTR(v)} m²`;
    if (out !== all) changes++;
    return out;
  });
  // 3) kilometre (galeri): "150000 km" → "150.000 km"
  s = s.replace(/(^|[^\w.,])(\d{4,}|\d{1,3}(?:\.\d{3})+)\s*km\b/giu, (all, pre, n) => {
    const out = `${pre}${groupTR(parseAmount(n))} km`;
    if (out !== all) changes++;
    return out;
  });
  // 4) oda sayısı: "3 + 1" → "3+1"
  s = s.replace(/\b(\d{1,2})\s*\+\s*(\d)\b/g, (all, a, b) => { const out = `${a}+${b}`; if (out !== all) changes++; return out; });
  return { text: s, changes };
}
