// Zengin yazı: tek yazı katmanında kelime ya da seçim başına farklı renk, kalınlık, boyut, italik, font,
// vurgu (fosforlu kalem) ve alt çizgi. Saf mantık: tarayıcısız çalışır (birim testleri için).
//
// Biçim aralıkları (span): { a, b, color?, weight?, scale?, italic?, font?, hl?, under? }
//   a, b: yazıdaki karakter sırası (b hariç). Aralıklar üst üste binebilir; sonraki öncekini ezer.
// L.spanText: aralıkların hesaplandığı yazı. Yazı başka yerde (yazı düzenleme kutusu) değişirse
// aralıklar fark bulunarak yeni yazıya taşınır (remapSpans), böylece renkler kaymaz.

export const STYLE_KEYS = ['color', 'weight', 'scale', 'italic', 'font', 'hl', 'under'];

const chars = s => Array.from(String(s ?? ''));
const len = s => chars(s).length;

// ——— Büyük / küçük harf (Türkçe kurallarıyla, karakter başına: aralıklar kaymasın) ———
export const CASES = [
  { id: 'none', label: 'Olduğu gibi' },
  { id: 'upper', label: 'TÜMÜ BÜYÜK' },
  { id: 'lower', label: 'tümü küçük' },
  { id: 'title', label: 'Her Kelime Büyük' },
  { id: 'sentence', label: 'Cümle düzeni' },
];
const up = c => { const u = c.toLocaleUpperCase('tr-TR'); return u.length === 1 ? u : c; };
const lo = c => { const u = c.toLocaleLowerCase('tr-TR'); return u.length === 1 ? u : c; };
export function applyCase(text, mode) {
  const cs = chars(text);
  if (!mode || mode === 'none') return cs.join('');
  if (mode === 'upper') return cs.map(up).join('');
  if (mode === 'lower') return cs.map(lo).join('');
  let start = true; const out = [];
  for (const c of cs) {
    const letter = /\p{L}/u.test(c);
    if (mode === 'title') { out.push(letter ? (start ? up(c) : lo(c)) : c); start = !letter && !/['’]/.test(c); }
    else { out.push(letter ? (start ? up(c) : lo(c)) : c); if (letter) start = false; if (/[.!?\n]/.test(c)) start = true; }
  }
  return out.join('');
}
export function caseModeOf(L) { return L.textCase && L.textCase !== 'none' ? L.textCase : L.upper ? 'upper' : 'none'; }

// ——— Aralık işlemleri ———
const hasStyle = s => STYLE_KEYS.some(k => s[k] !== undefined && s[k] !== null);
export function normalizeSpans(spans, n = Infinity) {
  const out = [];
  for (const s of spans || []) {
    if (!s) continue;
    const a = Math.max(0, Math.min(n, Math.round(s.a))), b = Math.max(0, Math.min(n, Math.round(s.b)));
    if (!(b > a)) continue;
    const o = { a, b };
    for (const k of STYLE_KEYS) if (s[k] !== undefined && s[k] !== null) o[k] = s[k];
    if (hasStyle(o)) out.push(o);
  }
  return out;
}

// Seçime biçim ver: [a,b) aralığına style eklenir (null değer o özelliği kaldırır)
export function setStyle(spans, a, b, style) {
  if (!(b > a)) return normalizeSpans(spans);
  const out = [];
  const clearKeys = Object.keys(style).filter(k => style[k] === null || style[k] === undefined);
  for (const s of spans || []) {
    if (s.b <= a || s.a >= b || !clearKeys.length) { out.push({ ...s }); continue; }
    // seçimle kesişen parçadan silinen özellikler çıkar
    if (s.a < a) out.push({ ...s, b: a });
    const mid = { ...s, a: Math.max(s.a, a), b: Math.min(s.b, b) };
    for (const k of clearKeys) delete mid[k];
    out.push(mid);
    if (s.b > b) out.push({ ...s, a: b });
  }
  const add = { a, b };
  for (const [k, v] of Object.entries(style)) if (v !== null && v !== undefined && STYLE_KEYS.includes(k)) add[k] = v;
  if (hasStyle(add)) out.push(add);
  return normalizeSpans(out);
}
export function clearStyles(spans, a, b) { return setStyle(spans, a, b, Object.fromEntries(STYLE_KEYS.map(k => [k, null]))); }

// i. karakterin birleşik biçimi
export function styleAt(spans, i) {
  const st = {};
  for (const s of spans || []) if (i >= s.a && i < s.b) for (const k of STYLE_KEYS) if (s[k] !== undefined) st[k] = s[k];
  return st;
}

// Tek düzenleme parçası: p konumunda del karakter silinip yerine ins karakter yazıldı.
// Aralığın içine ya da sonuna yazılan yazı onun biçimini alır; değiştirilen kelime biçimini korur.
export function applyHunk(spans, p, del, ins, insText = '') {
  const q = p + del, glue = !/^\s/.test(insText); // boşlukla başlayan ekleme önceki kelimeye yapışmaz
  const glueR = !/\s$/.test(insText); // en başa yazılan ayrı kelime ("Acil ") sonraki kelimenin biçimini almaz
  const A = x => (x < p ? x : x === p ? (del > 0 || (p === 0 && glueR) ? p : p + ins) : x >= q ? x - del + ins : p);
  const B = x => (x < p || (x === p && (del > 0 || !glue)) ? x : x >= q ? x - del + ins : p + ins);
  return normalizeSpans((spans || []).map(s => ({ ...s, a: A(s.a), b: B(s.b) })));
}
export const insertAt = (spans, pos, n) => applyHunk(spans, pos, 0, n);
export const deleteRange = (spans, p, q) => applyHunk(spans, p, Math.max(0, q - p), 0);

// Eski yazı → yeni yazı farkı (en uzun ortak alt dizi): her düzenleme parçası sondan başa uygulanır
export function diffHunks(A, B) {
  let p = 0; while (p < A.length && p < B.length && A[p] === B[p]) p++;
  let s = 0; while (s < A.length - p && s < B.length - p && A[A.length - 1 - s] === B[B.length - 1 - s]) s++;
  const a = A.slice(p, A.length - s), b = B.slice(p, B.length - s), n = a.length, m = b.length;
  if (!n || !m || n * m > 4e6) return n || m ? [{ p, del: n, ins: m, text: b.join('') }] : [];
  const W = m + 1, D = new Int32Array((n + 1) * W);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) D[i * W + j] = a[i] === b[j] ? D[(i + 1) * W + j + 1] + 1 : Math.max(D[(i + 1) * W + j], D[i * W + j + 1]);
  const hunks = []; let i = 0, j = 0, cur = null;
  const flush = () => { if (cur) { hunks.push(cur); cur = null; } };
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { flush(); i++; j++; continue; }
    if (!cur) cur = { p: p + i, del: 0, ins: 0, text: '' };
    if (j < m && (i >= n || D[i * W + j + 1] >= D[(i + 1) * W + j])) { cur.ins++; cur.text += b[j]; j++; } else { cur.del++; i++; }
  }
  flush();
  return hunks;
}
export function remapSpans(spans, oldText, newText) {
  if (!spans || !spans.length) return [];
  const A = chars(oldText), B = chars(newText);
  if (oldText === newText) return normalizeSpans(spans, B.length);
  let out = spans;
  for (const h of diffHunks(A, B).reverse()) out = applyHunk(out, h.p, h.del, h.ins, h.text);
  return normalizeSpans(out, B.length);
}
// Katmanın geçerli aralıkları (yazı başka yerden değiştiyse taşınmış hali)
export function spansOf(L) {
  if (!L.spans || !L.spans.length) return [];
  const t = String(L.text ?? '');
  return L.spanText === undefined || L.spanText === t ? normalizeSpans(L.spans, len(t)) : remapSpans(L.spans, L.spanText, t);
}

// ——— Biçimli düzen ———
// Temel biçim + aralık → çizim biçimi
export function resolveStyle(L, st) {
  return {
    font: st.font || L.font || 'Inter',
    weight: st.weight || L.weight || 400,
    italic: st.italic ?? !!L.italic,
    size: (L.size || 72) * (st.scale || 1),
    color: st.color || null,
    hl: st.hl || null,
    under: !!st.under,
  };
}
const styleKey = r => `${r.font}|${r.weight}|${r.italic ? 1 : 0}|${r.size}|${r.color}|${r.hl}|${r.under ? 1 : 0}`;

// Karakterleri aynı biçimli parçalara ayır. Döner: [{ text, a, st }] (a: kaynak yazıdaki başlangıç)
export function styledRuns(L, text = displayRich(L), spans = spansOf(L)) {
  const cs = chars(text), runs = [];
  let cur = null;
  for (let i = 0; i < cs.length; i++) {
    const r = resolveStyle(L, styleAt(spans, i)), k = styleKey(r);
    if (cur && cur.k === k && cs[i] !== '\n' && cur.text !== '\n') cur.text += cs[i];
    else { cur = { text: cs[i], a: i, st: r, k }; runs.push(cur); }
  }
  return runs.map(({ k, ...r }) => r);
}
export function displayRich(L) { return applyCase(String(L.text ?? ''), caseModeOf(L)); }

// Biçimli satır düzeni.
// measure(str, st) → genişlik (harf aralığı hariç). opts: { maxW, size, lineHeight, tracking, align }
// Döner: { lines: [{ segs: [{ text, a, st, x, w }], width, asc, desc, lh, top, base, last }], width, height }
export function layoutRich(L, measure, { maxW = L.autoW !== false ? Infinity : Math.max(1, L.w || 1) } = {}) {
  const runs = styledRuns(L);
  const trOf = st => ((L.tracking || 0) / 1000) * st.size;
  const segW = (text, st) => (text ? measure(text, st) + trOf(st) * len(text) : 0);
  // yazıyı belirteçlere böl: kelime, boşluk, satır sonu. Bir kelime birden çok biçim taşıyabilir.
  const toks = [];
  let tk = null;
  for (const r of runs) {
    const parts = r.text.split(/(\n|\s+)/).filter(x => x.length);
    let off = 0;
    for (const p of parts) {
      const kind = p === '\n' ? 'nl' : /^\s+$/.test(p) ? 'sp' : 'w';
      const seg = { text: p, a: r.a + off, st: r.st };
      off += len(p);
      if (kind === 'w' && tk && tk.kind === 'w') tk.segs.push(seg);
      else { tk = { kind, segs: [seg] }; toks.push(tk); }
    }
  }
  for (const t of toks) t.w = t.segs.reduce((s, g) => s + segW(g.text, g.st), 0);
  const lines = [];
  let line = null;
  const newLine = () => { line = { items: [], width: 0 }; lines.push(line); };
  newLine();
  const breakWord = t => { // tek kelime kutudan geniş: harf harf böl
    for (const g of t.segs) for (const ch of chars(g.text)) {
      const w = segW(ch, g.st);
      if (line.width + w > maxW && line.items.some(x => x.kind === 'w')) newLine();
      line.items.push({ kind: 'w', segs: [{ text: ch, a: g.a, st: g.st }], w }); line.width += w;
    }
  };
  for (const t of toks) {
    if (t.kind === 'nl') { line.endsPara = true; newLine(); continue; }
    if (t.kind === 'sp') { if (line.items.length) { line.items.push(t); line.width += t.w; } continue; }
    const trailing = line.items.length && line.items[line.items.length - 1].kind === 'sp' ? line.items[line.items.length - 1].w : 0;
    if (line.items.length && line.width + t.w > maxW + 0.01) {
      if (trailing) { line.items.pop(); line.width -= trailing; }
      newLine();
    }
    if (t.w > maxW && !line.items.length) breakWord(t);
    else { line.items.push(t); line.width += t.w; }
  }
  if (lines.length) lines[lines.length - 1].endsPara = true;
  const baseSize = L.size || 72, lhK = L.lineHeight || 1.2;
  let y = 0, maxWidth = 0;
  const out = lines.map(ln => {
    while (ln.items.length && ln.items[ln.items.length - 1].kind === 'sp') { ln.width -= ln.items.pop().w; }
    let x = 0; const segs = [];
    const spaces = ln.items.filter(i => i.kind === 'sp').length;
    for (const it of ln.items) for (const g of it.segs) { const w = segW(g.text, g.st); segs.push({ text: g.text, a: g.a, st: g.st, x, w, space: it.kind === 'sp' }); x += w; }
    const maxSize = segs.length ? Math.max(...segs.map(s => s.st.size)) : baseSize;
    const lh = maxSize * lhK;
    const asc = maxSize * 0.8, desc = maxSize * 0.2;
    const r = { segs, width: Math.max(0, ln.width), asc, desc, lh, top: y, base: y + (lh - (asc + desc)) / 2 + asc, last: !!ln.endsPara, spaces };
    y += lh; maxWidth = Math.max(maxWidth, r.width);
    return r;
  });
  return { lines: out, width: maxWidth, height: Math.max(baseSize * lhK, y) };
}

// Satırı hizala: segment x'lerini kutu içindeki konuma çevirir (kutu merkezli: -W/2..W/2).
// justify: son satır hariç boşluklar genişletilir.
export function alignLine(line, W, align) {
  const free = W - line.width;
  let x0 = align === 'left' || align === 'justify' ? -W / 2 : align === 'right' ? W / 2 - line.width : -line.width / 2;
  const extra = align === 'justify' && !line.last && line.spaces > 0 && free > 0 ? free / line.spaces : 0;
  let add = 0;
  return line.segs.map(s => { const o = { ...s, x: x0 + s.x + add }; if (s.space && extra) { add += extra; o.w = s.w + extra; } return o; });
}

// Harf aralığı varken harf konumları: önekler ölçülür, böylece fontun kendi çift aralıkları (kerning) korunur
export function charOffsets(text, measure, tracking = 0) {
  const cs = chars(text), xs = [];
  let pre = '';
  for (let i = 0; i < cs.length; i++) { xs.push((pre ? measure(pre) : 0) + tracking * i); pre += cs[i]; }
  return { chars: cs, xs, width: (cs.length ? measure(cs.join('')) : 0) + tracking * cs.length };
}

// Kayıt için temiz biçim (JSON): boş değerler atılır
export function serializeRich(L) {
  const spans = spansOf(L);
  return spans.length ? { spans, spanText: String(L.text ?? '') } : { spans: [], spanText: String(L.text ?? '') };
}

// Seçilecek kelimeler (arayüzde kelimeye dokunarak seçmek için): [{ a, b, text }]
export function wordRanges(text) {
  const out = []; const cs = chars(text); let i = 0;
  while (i < cs.length) {
    if (/\s/.test(cs[i])) { i++; continue; }
    let j = i; while (j < cs.length && !/\s/.test(cs[j])) j++;
    out.push({ a: i, b: j, text: cs.slice(i, j).join('') }); i = j;
  }
  return out;
}
// Fiyat / sayı içeren kelimeler (tek dokunuşla "fiyatı vurgula")
export function priceRanges(text) {
  const out = []; const s = chars(text).join('');
  const re = /(?:[₺$€£]\s?)?\d[\d.,]*(?:\s?(?:TL|₺|tl|bin|milyon|m²|m2|USD|EUR|\$|€|%))?/g;
  let m;
  while ((m = re.exec(s))) {
    if (!/\d/.test(m[0])) continue;
    const a = len(s.slice(0, m.index)), b = a + len(m[0].replace(/\s+$/, ''));
    out.push({ a, b, text: m[0].trim() });
  }
  return out;
}
