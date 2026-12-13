// Açıklama ve etiket yazıcı: tasarımdaki bilgilerden (başlık, fiyat, konum, özellikler)
// ve müşteri kartından (telefon, WhatsApp, adres, kapanış yazısı, etiketler) Instagram açıklaması yazar.
// Yapay zeka yok: sektöre ve tona göre elle yazılmış cümle kalıpları; her "Yenile" başka bir kalıp seçer.
import { tradeProfile } from './trades.js';

export const TONES = [
  { value: 'kisa', label: 'Kısa' },
  { value: 'detayli', label: 'Detaylı' },
  { value: 'samimi', label: 'Samimi' },
  { value: 'kurumsal', label: 'Kurumsal' },
];
export const MAX_CAPTION = 2200, MAX_TAGS = 30;

const low = s => String(s || '').toLocaleLowerCase('tr-TR');
const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const ASCII = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
// "Turgutlu Merkez" → "turgutlumerkez" (etiketler arama için Türkçe harfsiz yazılır)
export function tagify(s) { return low(s).replace(/[çğıöşüâîû]/g, c => ASCII[c]).replace(/[^a-z0-9]+/g, ''); }
const pick = (arr, n) => arr[((n % arr.length) + arr.length) % arr.length];
// Türkçe bulunma eki: Turgutlu'da, İzmir'de, Manisa'da, Kuşadası'nda, Ödemiş'te
const HARD = 'fstkçşhp';
export function locative(name) {
  const n = clean(name); if (!n) return '';
  const l = low(n), vowels = l.match(/[aeıioöuü]/g) || [], last = vowels[vowels.length - 1] || 'e';
  const back = 'aıou'.includes(last), hard = HARD.includes(l[l.length - 1]);
  return `${n}’${hard ? 't' : 'd'}${back ? 'a' : 'e'}`;
}
const fmtPrice = v => { const s = clean(v); if (!s) return ''; if (/[₺$€]|tl\b/i.test(s)) return s; const d = s.replace(/[^\d]/g, ''); return d.length >= 4 ? d.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' ₺' : s; };

// Tasarımdan bilgileri topla: önce şablon alanları, yoksa tuvaldeki en büyük yazı başlık sayılır
export function captionFacts(doc) {
  const f = doc?.fields || {};
  const texts = (doc?.layers || []).filter(L => L.type === 'text' && L.visible !== false && clean(L.text)).sort((a, b) => (b.size || 0) - (a.size || 0));
  const title = clean(f.baslik || f.title || f.urun || f.kampanya || texts[0]?.text || '');
  const facts = [];
  if (f.m2) facts.push(`${clean(f.m2)} m²`);
  for (const k of ['oda', 'kat', 'tip', 'yil', 'km', 'yakit', 'vites']) if (f[k] && !facts.some(x => low(x).includes(low(f[k])))) facts.push(clean(f[k]) + (k === 'yil' ? ' model' : k === 'km' && !/km/i.test(f[k]) ? ' km' : ''));
  for (let i = 1; i <= 6; i++) if (f['oz' + i] && !facts.includes(clean(f['oz' + i]))) facts.push(clean(f['oz' + i]));
  const status = clean(f.durum || f.etiket || '');
  return {
    title, price: fmtPrice(f.fiyat || f.price || ''), oldPrice: fmtPrice(f.eskiFiyat || f.eski || ''),
    place: clean(f.konum || f.adres || ''), status, type: clean(f.tip || ''), facts: facts.slice(0, 6),
    date: clean(f.tarih || f.gun || ''), extra: clean(f.ozet || f.aciklama || ''),
    templateId: doc?.templateId || '',
  };
}

const sectorOfDoc = (client, facts) => client?.sector || (/emlak|ilan|daire|villa|arsa|kat-plan/.test(facts.templateId || '') || /m²/.test((facts.facts || []).join(' ')) || /satılık|kiralık/i.test(facts.status || '') ? 'emlak' : 'genel');

// Konumdan yer adları: "Turgutlu · Merkez" → ["Turgutlu", "Merkez"]
const places = (facts, client) => {
  const out = (facts.place || '').split(/\s*[·,/|-]\s*/).map(clean).filter(x => x && x.length < 30 && !/\d{3,}/.test(x));
  if (!out.length && client?.office?.ilce && client.office.ilce !== 'Merkez') out.push(client.office.ilce);
  if (!out.length && client?.office?.il) out.push(client.office.il);
  if (!out.length && client?.office?.address) { const a = client.office.address.split(/[,/]/).map(clean).filter(Boolean); const last = a[a.length - 1]; if (last && last.length < 30) out.push(last.replace(/^\d+\s*/, '').split(' ').pop()); }
  return out.slice(0, 2);
};

const GENERIC_PLACE = new Set(['merkez', 'center', 'centrum', 'sehir', 'ilce', 'mahalle', 'mah', 'koy', 'sanayi', 'osb']);
const SECTOR_TAGS = {
  emlak: ['emlak', 'gayrimenkul', 'satilik', 'kiralik', 'satilikdaire', 'satilikev', 'yatirim', 'evarayanlar'],
  yemek: ['lezzet', 'yemek', 'afiyetolsun', 'kahvalti', 'kafe', 'restoran', 'yemektarifi'],
  sanayi: ['servis', 'bakim', 'otoservis', 'sanayi', 'tamir', 'yedekparca'],
  giyim: ['moda', 'butik', 'yenisezon', 'kombin', 'stil', 'tesettur'],
  galeri: ['satilikaraba', 'ikinciel', 'otogaleri', 'galeri', 'araba', 'otomobil'],
  genel: ['kampanya', 'firsat', 'yeni'],
};

export function suggestHashtags({ facts, client, max = 20 } = {}) {
  const sector = sectorOfDoc(client, facts || {}), f = facts || {}, out = [];
  const add = t => { const x = tagify(t); if (x.length >= 3 && x.length <= 40 && !out.includes(x)) out.push(x); };
  // müşterinin kendi etiketleri önce
  const own = Array.isArray(client?.hashtags) ? client.hashtags : String(client?.hashtags || '').split(/[\s,]+/);
  own.forEach(t => add(String(t).replace(/^#/, '')));
  const pl = places(f, client).filter(p => !GENERIC_PLACE.has(tagify(p))), st = low(f.status), tp = low(f.type);
  const p0 = pl.slice(0, 1);
  const isRent = /kiral/.test(st), sale = isRent ? 'kiralik' : 'satilik';
  if (client?.name) add(client.name);
  for (const p of pl) add(p);
  if (sector === 'emlak') {
    if (tp) add(sale + tp);
    for (const p of p0) { add(p + 'emlak'); add(p + sale); if (tp) add(p + sale + tp); }
    add(sale);
  } else if (sector === 'yemek') for (const p of p0) { add(p + 'yemek'); add(p + 'kafe'); add(p + 'lezzet'); }
  else if (sector === 'giyim') for (const p of p0) { add(p + 'butik'); add(p + 'moda'); }
  else if (sector === 'galeri') { for (const p of p0) add(p + 'galeri'); const brand = (f.title || '').split(' ')[0]; if (brand && brand.length > 2 && !/\d/.test(brand)) add(brand); }
  else if (sector === 'sanayi') for (const p of p0) { add(p + 'sanayi'); add(p + 'servis'); }
  if (client?.trade?.main) tradeProfile(client).tags.forEach(add);
  (SECTOR_TAGS[sector] || SECTOR_TAGS.genel).forEach(t => { if (sector === 'emlak' && ((isRent && t === 'satilik') || (!isRent && t === 'kiralik'))) return; add(t); });
  return out.slice(0, Math.min(max, MAX_TAGS)).map(t => '#' + t);
}

// Sektöre göre açılış ve çağrı cümleleri
const OPEN = {
  emlak: {
    kisa: ['{status} {type}{inplace}.', '{title}{inplace}.'],
    detayli: ['{title}{inplace}', '{status} {type}{inplace}: {title}'],
    samimi: ['{inplace2}yeni evinizi arıyorsanız bu ilana bir göz atın!', 'Hayalinizdeki ev {inplace3}sizi bekliyor.'],
    kurumsal: ['Portföyümüzde yeni: {title}{inplace}.', '{status} {type} | {place}'],
  },
  yemek: {
    kisa: ['{title}', 'Bugün menüde: {title}'],
    detayli: ['{title}', 'Sizin için hazırladık: {title}'],
    samimi: ['Canınız bir şey mi çekti? {title} sizi bekliyor!', 'Bu lezzete hayır demek zor: {title}'],
    kurumsal: ['{title}', 'Mutfağımızdan: {title}'],
  },
  galeri: {
    kisa: ['{title}', '{status} {title}'],
    detayli: ['{title}', '{status}: {title}'],
    samimi: ['Yeni yol arkadaşınız burada: {title}!', 'Bu araç kaçmaz: {title}'],
    kurumsal: ['Galerimizde: {title}', '{title} | {place}'],
  },
  genel: {
    kisa: ['{title}', '{title}{inplace}.'],
    detayli: ['{title}', '{title}{inplace}'],
    samimi: ['{title}! Kaçırmayın.', 'Size güzel bir haberimiz var: {title}'],
    kurumsal: ['{title}', 'Duyuru: {title}'],
  },
};
const CTA = {
  kisa: ['Bilgi için arayın.', 'Detaylar için mesaj atın.'],
  detayli: ['Detaylı bilgi ve randevu için bize ulaşın.', 'Yerinde görmek ve bilgi almak için hemen arayın.'],
  samimi: ['Merak ettiklerinizi sormak için bir mesaj uzağınızdayız.', 'Hemen yazın, birlikte bakalım.'],
  kurumsal: ['Bilgi ve randevu için iletişim bilgilerimizden bize ulaşabilirsiniz.', 'Ayrıntılı bilgi için ofisimizi arayabilirsiniz.'],
};
const EMO = { title: { emlak: '🏡', yemek: '🍽️', galeri: '🚗', giyim: '🛍️', sanayi: '🔧', genel: '✨' }, facts: '📐', price: '💰', old: '🔻', phone: '📞', wa: '💬', place: '📍', ig: '📷', date: '📅', web: '🌐' };

function fill(tpl, v) {
  let s = tpl.replace(/\{(\w+)\}/g, (_, k) => v[k] || '');
  return s.replace(/\s+([.,:!?])/g, '$1').replace(/^[\s:|,-]+|[\s:|,-]+$/g, '').replace(/\s{2,}/g, ' ').replace(/(^|\s)\|(\s|$)/g, ' | ').trim();
}

export function writeCaption({ facts, client, tone = 'detayli', emoji = true, variant = 0, hashtags = true, tagCount } = {}) {
  tagCount = tagCount ?? (tone === 'kisa' ? 8 : 15);
  const f = facts || {}, sector = sectorOfDoc(client, f), set = OPEN[sector] || OPEN.genel;
  const pl = places(f, client);
  const v = {
    title: f.title, status: f.status || (sector === 'emlak' ? 'Satılık' : ''), type: f.type || (sector === 'emlak' ? 'gayrimenkul' : ''),
    place: pl.join(' / '), inplace: pl.length ? ' | ' + pl.join(' / ') : '', inplace2: pl.length ? `${locative(pl[0])} ` : '', inplace3: pl.length ? `${locative(pl[0])} ` : '',
  };
  let open = fill(pick(set[tone] || set.detayli, variant), v);
  if (!open || open.length < 3) open = f.title || (client?.name || '');
  open = open.charAt(0).toLocaleUpperCase('tr-TR') + open.slice(1);
  const e = k => (emoji ? (k === 'title' ? (EMO.title[sector] || EMO.title.genel) : EMO[k]) + ' ' : '');
  const L = [];
  L.push(e('title') + open);
  const off = client?.office || {};
  if (tone === 'kisa') {
    const bits = [f.facts.slice(0, 3).join(' · '), f.price].filter(Boolean).join(' · ');
    if (bits) L.push(bits);
    const ph = off.phone || off.whatsapp;
    L.push(pick(CTA.kisa, variant) + (ph ? ' ' + e('phone') + ph : ''));
  } else {
    if (f.title && !open.includes(f.title) && tone !== 'kurumsal') L.push(f.title);
    if (f.extra) L.push(f.extra);
    const body = [];
    if (f.facts.length) body.push(e('facts') + f.facts.join(' · '));
    if (f.date) body.push(e('date') + f.date);
    if (f.oldPrice && f.price) body.push(e('old') + `${f.oldPrice} yerine ${f.price}`);
    else if (f.price) body.push(e('price') + f.price);
    if (body.length) L.push('', ...body);
    L.push('', pick(CTA[tone] || CTA.detayli, variant));
    const contact = [];
    if (off.phone) contact.push(e('phone') + off.phone);
    if (off.whatsapp && off.whatsapp !== off.phone) contact.push(e('wa') + 'WhatsApp: ' + off.whatsapp);
    if (off.address && tone !== 'samimi') contact.push(e('place') + off.address);
    if (off.web && tone === 'kurumsal') contact.push(e('web') + off.web);
    if (contact.length) L.push(...contact);
  }
  if (client?.captionEnd) L.push('', clean(client.captionEnd));
  if (hashtags) { const tags = suggestHashtags({ facts: f, client, max: tagCount }); if (tags.length) L.push('', tags.join(' ')); }
  return L.join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_CAPTION);
}
