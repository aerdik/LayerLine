// Listeden toplu gönderi: emlakçının gönderdiği ilan metnini (WhatsApp mesajı, not, sahibinden kopyası)
// ilanlara böler, her ilandan başlık, fiyat, oda, m², konum, kat ve araç bilgilerini çıkarır.
// İnternet ve yapay zeka gerektirmez; DOM'suz çalışır (birim testleri için).

const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}\u{20E3}]/gu;
const WA_PREFIX = /^\s*\[?\d{1,2}[./]\d{1,2}[./]\d{2,4}[, ]+\d{1,2}:\d{2}(?::\d{2})?\]?\s*(?:-\s*)?[^:\n]{1,40}:\s*/;
const SEP = /^\s*(?:-{3,}|={3,}|\*{3,}|_{3,}|•{3,}|~{3,})\s*$/;
const NUM_START = /^\s*(?:(?:ilan|İLAN|İlan)\s*(?:no\s*)?\d{1,3}\b[.:)\-]?|\d{1,2}\s*[).]\s+|\d{1,2}\s*-\s+(?=\S))/;
const PHONE = /(?:\+?90[\s.-]?)?0?\s?5\d{2}[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}/;
const FOOTER = /(arayın|arayınız|aramanız|bilgi için|iletişim|whatsapp|dm['’]?den|mesaj atın|ulaşabilirsiniz|portföy|danışman)/i;

export const ROOM_RE = /(?<![\d+])(\d{1,2})\s*\+\s*(\d)(?!\d)/;
const AREA_RE = /(\d{1,3}(?:[.\s]\d{3})+|\d{1,6})(?:[.,]\d+)?\s*(?:m²|m2|mt²|mt2|metrekare|metre\s*kare|m\s*kare|㎡)(?![a-zçğıöşü])/gi;
const DURUM_RE = [['DEVREN KİRALIK', /devren\s+kiral[ıi]k/i], ['DEVREN SATILIK', /devren(\s+sat[ıi]l[ıi]k)?/i], ['KİRALIK', /kiral[ıi]k/i], ['SATILIK', /sat[ıi]l[ıi]k/i]];
const TYPES = [['Müstakil Ev', /m[üu]stakil(\s+ev)?/i], ['Villa', /\bvilla/i], ['Dubleks', /dubleks|tripleks/i], ['Rezidans', /rezidans/i], ['Daire', /\bdaire/i],
  ['Arsa', /\barsa\b|\bimarl[ıi]\b/i], ['Tarla', /\btarla/i], ['Bağ', /\bba[ğg]\b|ba[ğg]\s*evi/i], ['Dükkan', /d[üu]kk[aâ]n/i], ['İşyeri', /i[şs]\s*yeri|işyeri/i], ['Ofis', /\bofis/i],
  ['Depo', /\bdepo\b/i], ['Fabrika', /fabrika/i], ['Bina', /komple\s+bina|\bbina\b(?!\s*ya[şs])/i], ['Yazlık', /yazl[ıi]k/i], ['Çiftlik', /çiftlik|ciftlik/i]];
const LAND = new Set(['Arsa', 'Tarla', 'Bağ']);
const FUEL = [['Benzin + LPG', /benzin\s*(?:\+|ve|\/)\s*lpg/i], ['Hibrit', /hibrit|hybrid/i], ['Elektrik', /elektrikli|\belektrik\b/i], ['Dizel', /dizel|diesel|\btdi\b|\bdci\b|\bcrdi\b|\bmultijet\b/i], ['LPG', /\blpg\b/i], ['Benzin', /benzin/i]];
const GEAR = [['Yarı otomatik', /yar[ıi]\s*otomatik/i], ['Otomatik', /otomatik|\bdsg\b|\bcvt\b|\bedc\b/i], ['Manuel', /manuel|manüel|düz\s*vites/i]];

const trLower = s => s.toLocaleLowerCase('tr-TR');
export function titleCase(s) {
  return trLower(s).replace(/(^|[\s(/·-])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase('tr-TR'));
}
const isUpperText = s => { const L = s.replace(/[^\p{L}]/gu, ''); return L.length > 3 && L === L.toLocaleUpperCase('tr-TR'); };
const fmtThousands = n => Number(n).toLocaleString('tr-TR');
const clean = s => s.replace(EMOJI, ' ').replace(/^[\s•▪◾◽▫●○◆◇►▶➤➡→✓✔*·\-–—]+/, '').replace(/[ \t]+/g, ' ').trim();

// "4.250.000 TL", "4,25 milyon", "850 bin ₺", "₺1.200.000", "3.5M" → sayı; para birimi ya da çarpan yoksa null
export function parsePrice(text, { labeled = false } = {}) {
  const s = String(text || '');
  const re = /(₺|tl\b|try\b)?\s*(\d{1,3}(?:[.\s]\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)\s*(milyon|mn\b|m\b|bin\b|k\b)?\s*(₺|tl\b|try\b|lira\b)?/gi;
  const out = [];
  let m;
  while ((m = re.exec(s))) {
    const [, cur1, num, mult, cur2] = m;
    if (!num) continue;
    const after = s.slice(m.index + m[0].length, m.index + m[0].length + 4);
    if (/^\s*(m²|m2|mt|km|\+|ada|parsel|yaş|kat|oda)/i.test(after)) continue;
    const hasCur = !!(cur1 || cur2), M = mult ? trLower(mult) : '';
    let v;
    if (/[.\s]\d{3}/.test(num) && !M) v = Number(num.replace(/,\d+$/, '').replace(/[.\s]/g, ''));
    else {
      const f = Number(num.replace(/\./g, M ? '.' : '').replace(',', '.'));
      v = M === 'milyon' || M === 'mn' || M === 'm' ? f * 1e6 : M === 'bin' || M === 'k' ? f * 1e3 : f;
    }
    if (!isFinite(v) || v <= 0) continue;
    // "m" çarpanı yalnızca para birimiyle ya da etiketle anlamlı ("145 m" metre olabilir)
    if (M === 'm' && !hasCur && !labeled) continue;
    if (!hasCur && !M && !labeled) continue;
    if (v < 100 && !M) continue;
    out.push(Math.round(v));
  }
  return out;
}

// Metni ilanlara böl: ayraç çizgileri, "1)" / "İlan 2" başlangıçları, WhatsApp mesaj başlıkları ya da boş satırlar
export function splitListings(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  const chunks = []; let cur = [];
  const push = () => { const t = cur.join('\n').trim(); if (t) chunks.push(t); cur = []; };
  const numbered = lines.filter(l => NUM_START.test(l)).length >= 2;
  for (const raw of lines) {
    let l = raw;
    if (WA_PREFIX.test(l)) { push(); l = l.replace(WA_PREFIX, ''); }
    if (SEP.test(l)) { push(); continue; }
    if (numbered && NUM_START.test(l) && cur.some(x => x.trim())) push();
    if (!l.trim()) { cur.push(''); if (!numbered) push(); continue; }
    cur.push(l);
  }
  push();
  if (numbered) return chunks.map(c => c.trim()).filter(Boolean);
  // Boş satırla bölünmüş parçaları ilanlara topla: fiyatı olmayan ilan bir sonraki parçayı da alır,
  // iletişim / kapanış satırları önceki ilana eklenir.
  const groups = [];
  for (const c of chunks) {
    const last = groups[groups.length - 1];
    if (!last) { groups.push(c); continue; }
    const lastHas = hasPrice(last), cHas = hasPrice(c);
    const footerOnly = !cHas && !ROOM_RE.test(c) && (FOOTER.test(c) || PHONE.test(c) || c.length < 4);
    const startsNew = cHas || ROOM_RE.test(c) || DURUM_RE.some(([, r]) => r.test(c.split('\n')[0])) || TYPES.some(([, r]) => r.test(c.split('\n')[0]));
    if (footerOnly || !lastHas || (!startsNew && !cHas)) groups[groups.length - 1] = last + '\n' + c;
    else groups.push(c);
  }
  return groups;
}
function hasPrice(t) { return t.split('\n').some(l => parsePrice(l, { labeled: /fiyat|bedel|kira\s*:|ücret/i.test(l) }).length); }

// Başlık satırını temizle: baştaki "Satılık", "Acil", "Fiyatı düştü!" gibi sözleri ve
// tek satırlık ilanlarda fiyat, km, m², yakıt gibi bilgilerin başladığı yerden sonrasını at
const E = '(?![\\p{L}\\d])'; // \b Türkçe harflerde çalışmaz
const LEAD = new RegExp('^\\s*(?:(?:acil|fırsat|firsat|sahibinden|fiyat[ıi]?\\s*düştü|indirim(?:li)?|yeni\\s*ilan|portföyümüzde)' + E + '[\\s!:.,-]*)+', 'u');
const CUT = new RegExp('(?:^|\\s)(?:\\d{1,3}(?:[.\\s]\\d{3})+|\\d+(?:[.,]\\d+)?)\\s*(?:tl|₺|milyon|bin|km|m²|m2)' + E + '|(?:^|\\s)(?:eski\\s*fiyat|fiyat[ıi]?|benzin|dizel|lpg|hibrit|otomatik|manuel)' + E + '|₺', 'u');
export function cutTitle(line) {
  let l = line, lo = trLower(l);
  const lead = LEAD.exec(lo); if (lead) { l = l.slice(lead[0].length); lo = lo.slice(lead[0].length); }
  for (const [, r] of DURUM_RE) { const m = new RegExp('^\\s*' + r.source + '\\s*[!:,-]*\\s*', 'i').exec(lo); if (m) { l = l.slice(m[0].length); lo = lo.slice(m[0].length); } }
  const c = CUT.exec(lo); if (c && c.index > 3) l = l.slice(0, c.index);
  return l.replace(/[\s!.,;:·-]+$/, '').trim();
}

function kv(lines) {
  const map = {};
  for (const l of lines) {
    const m = /^([\p{L} ²2./]{2,24}?)\s*[:=]\s*(.+)$/u.exec(l);
    if (m) map[trLower(m[1]).replace(/\s+/g, ' ').trim()] = m[2].trim();
  }
  return map;
}
const pick = (map, ...keys) => { for (const k of keys) for (const [kk, v] of Object.entries(map)) if (kk === k || kk.startsWith(k + ' ') || kk.endsWith(' ' + k)) return v; return ''; };

// Bir ilanın metninden alanları çıkar
export function parseListing(raw) {
  const text = String(raw || '').trim();
  const rawLines = text.split('\n').map(l => l.replace(NUM_START, '').trim()).filter(Boolean);
  const pinLine = rawLines.find(l => /📍|🗺/u.test(l));
  const lines = rawLines.map(clean).filter(Boolean);
  const all = lines.join('\n');
  const low = trLower(all); // Türkçe büyük İ/I düzenli ifadelerde doğru eşleşsin
  const map = kv(lines);
  const f = {};

  // Araç mı?
  const carHints = [/\bkm\b/i.test(low), FUEL.some(([, r]) => r.test(low)), GEAR.some(([, r]) => r.test(low)), /\bmodel\b|\bmarka\b|\bhasar|tramer|boya|değişen/i.test(low)].filter(Boolean).length;
  const roomHit = ROOM_RE.exec(all);
  const areaHits = [...all.matchAll(AREA_RE)];
  const kind = carHints >= 2 && !roomHit && !areaHits.length ? 'arac' : 'emlak';

  // Fiyat: önce "Fiyat:" satırı, sonra para birimli en büyük sayı; "eski fiyat" ayrı
  const priceLines = lines.filter(l => /fiyat|bedel|kira\b|ücret|₺|\btl\b|milyon|\bbin\b/i.test(l));
  let eski = null, fiyat = null;
  for (const l of priceLines) {
    const labeled = /fiyat|bedel|kira|ücret/i.test(l);
    const ps = parsePrice(l, { labeled });
    if (!ps.length) continue;
    if (/eski|önceki|iken|yerine/i.test(l) && ps.length >= 2) { eski = ps[0]; fiyat = ps[ps.length - 1]; break; }
    if (/eski|önceki/i.test(l)) { eski = ps[0]; continue; }
    if (labeled && fiyat == null) fiyat = Math.max(...ps);
    else if (fiyat == null) fiyat = Math.max(...ps);
  }
  if (fiyat != null) f.fiyat = String(fiyat);
  if (eski != null && eski !== fiyat) f.eskifiyat = String(eski);
  if (/\/\s*ay|aylık|ayl[ıi]k/i.test(priceLines.join(' ')) && f.fiyat) f.fiyatNot = 'aylık';

  // Durum
  const durumSrc = trLower(pick(map, 'durum', 'tip', 'ilan tipi') || all);
  const d = DURUM_RE.find(([, r]) => r.test(durumSrc));
  const type = (TYPES.find(([, r]) => r.test(trLower(pick(map, 'emlak tipi', 'tür', 'türü', 'cins') || ''))) || TYPES.find(([, r]) => r.test(low)) || [null])[0];
  if (kind === 'emlak') {
    f.durum = d ? d[0] : (f.fiyatNot ? 'KİRALIK' : 'SATILIK');
    if (LAND.has(type) && f.durum === 'SATILIK') f.durum = 'SATILIK ARSA';
  }
  if (type) f.tip = type;

  if (kind === 'emlak') {
    // Oda
    const odaV = pick(map, 'oda', 'oda sayısı');
    const rm = ROOM_RE.exec(odaV) || roomHit;
    if (rm) f.oda = `${rm[1]}+${rm[2]}`; else if (/stüdyo|studyo|1\s*\+\s*0/i.test(low)) f.oda = '1+0';
    // m²: brüt önce, sonra net, sonra ilk
    const m2Of = s => { const mm = [...String(s).matchAll(AREA_RE)][0] || /^\s*(\d{1,3}(?:[.\s]\d{3})+|\d{1,6})\s*$/.exec(String(s)); return mm ? Number(mm[1].replace(/[.\s]/g, '')) : null; };
    const brut = m2Of(pick(map, 'brüt', 'brüt m²', 'brüt m2', 'brut')) ?? m2Of((lines.find(l => /brüt|brut/i.test(l)) || ''));
    const net = m2Of(pick(map, 'net', 'net m²', 'net m2')) ?? m2Of((lines.find(l => /\bnet\b/i.test(l)) || ''));
    const plain = m2Of(pick(map, 'm²', 'm2', 'metrekare', 'alan', 'yüzölçümü', 'büyüklük')) ?? (areaHits[0] ? Number(areaHits[0][1].replace(/[.\s]/g, '')) : null);
    const m2 = brut || plain || net;
    if (m2) f.m2 = fmtThousands(m2);
    // Kat / bina yaşı
    const katBits = [];
    const kv1 = pick(map, 'kat', 'bulunduğu kat');
    const km = /(\d{1,2})\s*\.\s*kat|(\d{1,2})\s*nci\s*kat/i.exec(all);
    const special = /(bahçe katı|zemin kat|yüksek giriş|giriş kat[ıi]?|çatı katı|ara kat|en üst kat|bahçe dubleks|çatı dubleks)/i.exec(low);
    if (kv1) katBits.push(/^\d+$/.test(kv1) ? `${kv1}. kat` : kv1);
    else if (special) katBits.push(special[1].charAt(0).toLocaleUpperCase('tr-TR') + trLower(special[1]).slice(1));
    else if (km) katBits.push(`${km[1] || km[2]}. kat`);
    const yasV = pick(map, 'bina yaşı', 'yaş', 'yapı yaşı');
    const ym = /(\d{1,2})\s*yaşında|bina\s*yaşı\s*:?\s*(\d{1,2})/i.exec(all);
    if (/sıfır\s*(bina|daire)|yeni\s*bina|0\s*yaşında/i.test(low)) katBits.push('Sıfır bina');
    else if (yasV && /^\d+$/.test(yasV)) katBits.push(`${yasV} yaşında`);
    else if (ym) katBits.push(`${ym[1] || ym[2]} yaşında`);
    if (katBits.length) f.kat = katBits.join(' · ');
    // Ada / parsel
    const ap = /(\d{1,6})\s*ada\s*[,/-]?\s*(\d{1,5})\s*parsel/i.exec(low);
    const ada = pick(map, 'ada') || (ap && ap[1]) || (/\bada\s*(?:no)?\s*:?\s*(\d{1,6})/i.exec(low) || [])[1];
    const parsel = pick(map, 'parsel') || (ap && ap[2]) || (/\bparsel\s*(?:no)?\s*:?\s*(\d{1,5})/i.exec(low) || [])[1];
    if (ada) f.ada = String(ada).replace(/\D/g, '');
    if (parsel) f.parsel = String(parsel).replace(/\D/g, '');
  } else {
    const yil = pick(map, 'yıl', 'model yılı', 'model') ;
    const ym = /\b(19[89]\d|20[0-4]\d)\b/.exec(yil || all);
    if (ym) f.yil = ym[1];
    const kmm = /(\d{1,3}(?:[.\s]\d{3})+|\d{1,7})\s*km\b/i.exec(pick(map, 'km', 'kilometre') ? pick(map, 'km', 'kilometre') + ' km' : all);
    if (kmm) f.km = fmtThousands(kmm[1].replace(/[.\s]/g, ''));
    const fu = FUEL.find(([, r]) => r.test(trLower(pick(map, 'yakıt') || all))); if (fu) f.yakit = fu[0];
    const ge = GEAR.find(([, r]) => r.test(trLower(pick(map, 'vites') || all))); if (ge) f.vites = ge[0];
  }

  // Konum
  const konumV = pick(map, 'konum', 'adres', 'mahalle', 'yer', 'lokasyon', 'bölge', 'semt');
  const locRe = /(mah(?:allesi)?\b\.?|mh\.|köyü|sokak|sk\.|cadde|cad\.|bulvar|blv\.|mevkii?|sitesi)/i;
  let konum = konumV || (pinLine ? clean(pinLine) : '') || lines.find(l => locRe.test(l) && l.length < 80) || lines.find(l => /^[\p{Lu}][\p{L}]+\s*\/\s*[\p{Lu}][\p{L}]+$/u.test(l)) || '';
  konum = konum.replace(/^(konum|adres|mahalle|yer)\s*:\s*/i, '').replace(/\s*\/\s*/g, ' · ').trim();
  if (konum) f.konum = isUpperText(konum) ? titleCase(konum) : konum;

  // Başlık
  const isMeta = l => /^[\p{L} ²2./]{2,24}\s*[:=]/u.test(l) || parsePrice(l, { labeled: /fiyat/i.test(l) }).length && l.replace(/[\d.,\s₺]|tl|milyon|bin|fiyat|:/gi, '').length < 6 || l === konum || PHONE.test(l) || FOOTER.test(l);
  let title = pick(map, 'başlık', 'baslik', 'ilan başlığı', 'araç', 'marka model', 'marka');
  if (!title) {
    for (const l0 of lines.slice(0, 4)) {
      if (isMeta(l0)) continue;
      const l = cutTitle(l0);
      if (l.length >= 4 && l.length <= 80) { title = l; break; }
    }
  }
  if (title && !isUpperText(title)) title = title.charAt(0).toLocaleUpperCase('tr-TR') + title.slice(1);
  if (title && isUpperText(title)) title = titleCase(title).replace(/(\d)\+(\d)/g, '$1+$2').replace(/\bM²\b/g, 'm²');
  if (!title) title = kind === 'arac' ? '' : [f.oda, type].filter(Boolean).join(' ');
  if (title) f[kind === 'arac' ? 'marka' : 'baslik'] = title;

  const missing = kind === 'arac' ? ['marka', 'fiyat'].filter(k => !f[k]) : ['baslik', 'fiyat'].filter(k => !f[k]);
  return { kind, fields: f, raw: text, missing };
}

export function parseListings(text) {
  return splitListings(text).map(parseListing).filter(l => Object.keys(l.fields).length > 1 || l.fields.fiyat || l.fields.baslik);
}

// Haftanın ilanları gibi tek satırlık özet: "Merkez · 3+1 · 3.450.000 ₺"
export function listingSummary(l) {
  const f = l.fields, price = f.fiyat ? fmtThousands(f.fiyat) + ' ₺' : '';
  if (l.kind === 'arac') return [f.marka && f.marka.replace(/\b(19|20)\d\d\b\s*/, '').split(' ').slice(0, 2).join(' '), f.yil, price].filter(Boolean).join(' · ');
  const yer = f.konum ? f.konum.split(/\s*·\s*/).find(p => locish(p)) || f.konum.split(/\s*·\s*/)[0] : '';
  return [yer && yer.replace(/\s*mah(allesi)?\.?$/i, ' Mah.').trim(), f.oda || f.tip || '', price].filter(Boolean).join(' · ');
}
const locish = p => /mah|mh\.|köy|mevki/i.test(p);

// Şablon alanlarını ilandan doldur: şablonun örnek değerleri gerçek gönderiye sızmasın diye
// ilanda olmayan yazı alanları boş bırakılır (boş satırlar tasarımdan kendiliğinden çıkar).
export function fieldsForListing(tpl, listing, base = {}) {
  const f = { ...base };
  const src = listing.fields;
  for (const d of tpl.fields || []) {
    if (d.type === 'person') continue;
    if (d.type === 'choice') { if (src[d.key] && (d.options || []).includes(src[d.key])) f[d.key] = src[d.key]; continue; }
    let v = src[d.key];
    if (v == null && d.key === 'baslik' && src.marka) v = src.marka;
    if (v == null && d.key === 'marka' && src.baslik) v = src.baslik;
    if (v != null && d.type === 'price' && src.fiyatNot === 'aylık' && d.key === 'fiyat') v = fmtThousands(v) + ' ₺ / ay';
    f[d.key] = v == null ? '' : String(v);
  }
  // Özellik satırları (oz1, oz2…): ilandan çıkan bilgilerle doldurulur, kalanlar boş kalır ve tasarımdan çıkar
  const ozKeys = (tpl.fields || []).filter(d => /^oz\d+$/.test(d.key)).map(d => d.key);
  if (ozKeys.length && !ozKeys.some(k => src[k])) {
    const facts = listingFacts(src);
    ozKeys.forEach((k, i) => { f[k] = facts[i] || ''; });
  }
  if (tpl.fields?.some(d => d.key === 'ozet') && src.ozet == null) f.ozet = listingFacts(src).slice(0, 3).join(' · ');
  // "Satıldı" şablonunun alt başlığı: başlık + konum
  if (tpl.fields?.some(d => d.key === 'durum2') && src.baslik && src.konum && f.baslik === src.baslik) f.baslik = `${src.baslik} · ${src.konum.split(/\s*·\s*/)[0]}`;
  return f;
}

export function listingFacts(src) {
  const out = [];
  if (src.m2) out.push(`${src.m2} m²`);
  if (src.oda) out.push(src.oda);
  if (src.kat) out.push(src.kat);
  if (src.tip && !out.some(x => x.toLocaleLowerCase('tr-TR').includes(String(src.tip).toLocaleLowerCase('tr-TR')))) out.push(src.tip);
  if (src.ada || src.parsel) out.push([src.ada && `Ada ${src.ada}`, src.parsel && `Parsel ${src.parsel}`].filter(Boolean).join(' · '));
  if (src.yil) out.push(`${src.yil} model`);
  if (src.km) out.push(`${src.km} km`);
  if (src.yakit) out.push(src.yakit);
  if (src.vites) out.push(src.vites);
  return out;
}

// "Haftanın ilanları": dörder dörder özet satırları
export function weeklyFields(tpl, listings, base = {}) {
  const keys = (tpl.fields || []).filter(d => /^ilan\d+$/.test(d.key)).map(d => d.key);
  const out = [];
  for (let i = 0; i < listings.length; i += keys.length || 4) {
    const f = { ...base };
    keys.forEach((k, j) => { const l = listings[i + j]; f[k] = l ? listingSummary(l) : ''; });
    out.push({ fields: f, items: listings.slice(i, i + keys.length) });
  }
  return out;
}

// Gönderi açıklaması: emlakçının kendi metni (sayfa düzeni korunur) + müşterinin kapanış yazısı ve etiketleri
export function listingCaption(listing, tail = '') {
  const body = listing.raw.split('\n').map(l => l.replace(WA_PREFIX, '').trimEnd()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  return (body + (tail || '')).slice(0, 2200);
}
