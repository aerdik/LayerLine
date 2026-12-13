// Satış materyalleri: rozet, patlama, kurdele, fiyat etiketi, balon, ok, çağrı çizgisi, çerçeve,
// konum, özellik çipi ve süsler. Hepsi vektör (matshapes.js üretir), müşteri renginden boyanır,
// içindeki yazı düzenlenir. Bir materyal aynı `link` kimliğini taşıyan katmanlardır; gövde
// katmanı `mat` bilgisini, diğer parçalar `mp` (şekil/ikon) ya da `mt` (yazı) bilgisini taşır.
// Yazı değişince ya da boyut değişince fitMaterial parçaları yeniden yerleştirir.
// Tasarımların hepsi özgündür; hiçbir markanın çizimi kopyalanmadı.
import { uid, clone, luminance, deg2rad, clamp } from './util.js';
import { createShapeLayer, createTextLayer, addLayer, uniqueName } from './doc.js';
import { genShape, SHAPE_INFO, BODY_SHAPES, GENS } from './matshapes.js';
import { iconById } from './vector.js';
import { shade } from './brand.js';
import { makeFx } from './effects.js';

export const MAT_CATS = [
  { id: 'satis', label: 'Satış durumu' },
  { id: 'indirim', label: 'İndirim ve kampanya' },
  { id: 'rozet', label: 'Patlama ve rozet' },
  { id: 'kurdele', label: 'Kurdele ve bant' },
  { id: 'fiyat', label: 'Fiyat etiketi' },
  { id: 'balon', label: 'Konuşma balonu' },
  { id: 'ok', label: 'Ok ve yön' },
  { id: 'cagri', label: 'Çağrı çizgisi' },
  { id: 'cerceve', label: 'Çerçeve ve daire' },
  { id: 'konum', label: 'Konum' },
  { id: 'emlak', label: 'Emlak özellikleri' },
  { id: 'arac', label: 'Araç' },
  { id: 'yemek', label: 'Yemek ve kafe' },
  { id: 'magaza', label: 'Mağaza ve giyim' },
  { id: 'guzellik', label: 'Güzellik ve bakım' },
  { id: 'iletisim', label: 'İletişim ve genel' },
  { id: 'ozel', label: 'Özel gün ve mevsim' },
  { id: 'sus', label: 'Süsler' },
  { id: 'bos', label: 'Boş biçimler' },
];

// Stiller: hepsi her materyale uygulanır
export const MAT_STYLES = [
  { id: 'duz', label: 'Düz' }, { id: 'gecis', label: 'Geçişli' }, { id: 'cizgi', label: 'Çizgi' },
  { id: 'cikartma', label: 'Çıkartma' }, { id: 'golge', label: 'Sert gölge' }, { id: 'cam', label: 'Cam' },
  { id: 'neon', label: 'Neon' }, { id: 'kenarli', label: 'Kenarlı' }, { id: 'sivi', label: 'Sıvı cam' },
];
// Renk seçenekleri: marka renkleri ya da sabit satış renkleri
export const MAT_COLORS = [
  { id: 'marka', label: 'Marka' }, { id: 'marka2', label: 'Marka 2' },
  { id: '#e3342f', label: 'Kırmızı' }, { id: '#ffc928', label: 'Sarı' }, { id: '#ff7a1a', label: 'Turuncu' },
  { id: '#1fa45b', label: 'Yeşil' }, { id: '#1f6feb', label: 'Mavi' }, { id: '#7b3fe4', label: 'Mor' },
  { id: '#e84a8a', label: 'Pembe' }, { id: '#c9a24a', label: 'Altın' }, { id: '#16181d', label: 'Siyah' }, { id: '#ffffff', label: 'Beyaz' },
];

const RED = '#e3342f', YEL = '#ffc928', ORA = '#ff7a1a', GRN = '#1fa45b', BLU = '#1f6feb', BLK = '#16181d', WHT = '#ffffff', GLD = '#c9a24a', PNK = '#e84a8a', PUR = '#7b3fe4';

// ——— Katalog yapıcıları ———
// Parça: { k:'shape'|'icon'|'text', gen, icon, paint, box, under, text, size, font, weight, main, upper, lh, align, tracking }
// box: 'in' (gövdenin iç alanı) | { in:[a,b,c,d] } (iç alanın kesri) | { f:[a,b,c,d] } (bütün kutunun kesri) | 'chipIcon' | 'chipText'
const ROUND = new Set(['daire', 'patlama', 'patlama-sivri', 'patlama-bagir', 'muhur', 'cark', 'damga', 'halka', 'kalkan', 'altigen', 'sekizgen', 'elmas', 'kalp', 'blob', 'kemer', 'balon-bagir', 'pin', 'pin-dolu']);
const tx = (text, o = {}) => ({ k: 'text', text, size: 0.46, paint: 'ink', main: true, upper: false, ...o });
const kw = (...a) => a.flat().join(' ');

const ribbonParts = [{ k: 'shape', gen: { g: 'kurdele-kuyruk' }, paint: 'dark', box: { f: [0, 0, 1, 1] }, under: true }, { k: 'shape', gen: { g: 'kurdele-kivrim' }, paint: 'deep', box: { f: [0, 0, 1, 1] }, under: true }];
const CAT = [];
const seen = new Set();
function put(it) {
  let id = it.id, n = 2;
  while (seen.has(id)) id = it.id + '-' + n++;
  seen.add(id); it.id = id;
  CAT.push(it);
  return it;
}
// Yazılı rozet: g gövde, metin tek ya da iki satır
// Yuvarlak gövdede uzun tek satırı ortadaki boşluktan iki satıra böl
function breakMid(t) {
  t = String(t);
  if (t.includes('\n') || t.length < 9 || !t.includes(' ')) return t;
  const mid = t.length / 2; let best = -1;
  for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return t.slice(0, best) + '\n' + t.slice(best + 1);
}
function badge(cat, name, text, g, o = {}) {
  if ((ROUND.has(g) || g === 'balon-dusunce' || g === 'bulut') && !o.keepLine) text = breakMid(text);
  const round = ROUND.has(g), lines = String(text).split('\n').length;
  const ratio = o.ratio || (round ? (SHAPE_INFO[g]?.[1] || 1) : SHAPE_INFO[g]?.[1] || 3);
  return put({
    id: o.id || slug(cat + '-' + name + '-' + g), name, cat, kw: kw(o.kw || [], text.replace(/\n/g, ' ')),
    gen: { g, p: o.p || {} }, ratio, h: o.h || (round ? 0.3 : g === 'kurdele-bant' ? 0.12 : 0.1), layout: round ? 'fixed' : 'grow', minR: o.minR || ratio,
    color: o.color || 'marka', style: o.style || 'duz',
    parts: [...(o.under || (g === 'kurdele-bant' ? ribbonParts : [])), tx(text, { size: o.size || (round ? (lines > 1 ? 0.2 : 0.24) : (lines > 1 ? 0.34 : 0.52)), weight: o.weight || 800, upper: o.upper ?? true, lh: lines > 1 ? 1.12 : 1.02, tracking: o.tracking ?? 20, box: o.box }), ...(o.over || [])],
  });
}
// Üstte küçük satır + altta büyük yazı
function badge2(cat, name, small, big, g, o = {}) {
  if (String(big).length > 14 && !o.keepLine) big = breakMid(big);
  const round = ROUND.has(g), ratio = o.ratio || SHAPE_INFO[g]?.[1] || 3;
  return put({
    id: o.id || slug(cat + '-' + name + '-' + g), name, cat, kw: kw(o.kw || [], small, big),
    gen: { g, p: o.p || {} }, ratio, h: o.h || (round ? 0.32 : 0.15), layout: round ? 'fixed' : 'grow', minR: ratio,
    color: o.color || 'marka', style: o.style || 'duz',
    parts: [...(o.under || []),
      tx(small, { size: round ? 0.11 : 0.24, weight: 600, font: 'body', main: false, upper: o.upperSmall ?? true, tracking: 60, box: { in: round ? [0, 0.02, 1, 0.3] : [0, 0, 1, 0.36] } }),
      tx(big, { size: round ? 0.26 : 0.5, weight: 800, upper: o.upper ?? false, lh: big.includes('\n') ? 1.1 : 1, box: { in: round ? [0, 0.3, 1, 1] : [0, 0.34, 1, 1] } })],
  });
}
// İkon + yazı çipi
function chip(cat, name, icon, text, o = {}) {
  const g = o.g || 'pill';
  return put({
    id: o.id || slug(cat + '-' + name), name, cat, kw: kw(o.kw || [], text, iconById(icon)?.label || ''),
    gen: { g, p: {} }, ratio: 3, h: o.h || 0.075, layout: 'chip', minR: 1.6,
    color: o.color || 'marka', style: o.style || 'duz',
    parts: [{ k: 'icon', icon, paint: 'ink', box: 'chipIcon' }, tx(text, { size: 0.42, weight: 700, font: 'body', upper: false, tracking: 0, box: 'chipText' })],
  });
}
// Yalnız ikon rozet (daire içinde ikon)
function iconBadge(cat, name, icon, g = 'daire', o = {}) {
  return put({
    id: o.id || slug(cat + '-ikon-' + icon + '-' + g), name, cat, kw: kw(o.kw || [], iconById(icon)?.label || '', 'ikon'),
    gen: { g, p: {} }, ratio: SHAPE_INFO[g]?.[1] || 1, h: 0.16, layout: 'fixed', minR: 1,
    color: o.color || 'marka', style: o.style || 'duz',
    parts: [{ k: 'icon', icon, paint: 'ink', box: { in: [0.08, 0.08, 0.92, 0.92] } }],
  });
}
// Yazısız biçim (ok, süs, çerçeve…)
function bare(cat, name, g, o = {}) {
  const r = GENS[g](100, 100, o.p || {});
  return put({
    id: o.id || slug(cat + '-' + g + (o.p ? '-' + JSON.stringify(o.p).replace(/\W/g, '') : '')), name, cat, kw: kw(o.kw || [], SHAPE_INFO[g]?.[0] || ''),
    gen: { g, p: o.p || {} }, ratio: o.ratio || SHAPE_INFO[g]?.[1] || 1, h: o.h || 0.22, layout: 'none', minR: 0,
    color: o.color || 'marka', style: o.style || 'duz', line: !!r.line,
    parts: o.parts || [],
  });
}
// Çağrı çizgisi + etiket yazısı (fotoğraf üstünde özellik göstermek için)
function callout(name, g, text, o = {}) {
  const above = g === 'cagri-dirsek' ? { f: [0.42, -0.62, 1, -0.06] } : { f: [0.16, -0.9, 1, 0.3] };
  return put({
    id: o.id || slug('cagri-' + name + '-' + g), name, cat: 'cagri', kw: kw(o.kw || [], text, 'çağrı ok etiket'),
    gen: { g, p: {} }, ratio: SHAPE_INFO[g]?.[1] || 2.2, h: o.h || (g === 'cagri-dirsek' ? 0.14 : 0.05), layout: 'fixed', minR: 0,
    color: o.color || WHT, style: o.style || 'duz', line: true,
    parts: [tx(text, { k: 'text', size: g === 'cagri-dirsek' ? 0.36 : 1.1, paint: 'main', weight: 700, font: 'body', upper: false, tracking: 0, align: 'left', box: above })],
  });
}
function slug(s) {
  return String(s).toLocaleLowerCase('tr').replace(/[çÇ]/g, 'c').replace(/[ğĞ]/g, 'g').replace(/[ıİ]/g, 'i').replace(/[öÖ]/g, 'o').replace(/[şŞ]/g, 's').replace(/[üÜ]/g, 'u').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
}

// ——— Katalog ———
// 1) Satış durumu: her yazı üç biçimde (hap, oklu bant, patlama/mühür)
const SALE = [
  ['Satılık', 'SATILIK', RED], ['Kiralık', 'KİRALIK', BLU], ['Satıldı', 'SATILDI', RED], ['Kiralandı', 'KİRALANDI', BLU],
  ['Fırsat', 'FIRSAT', YEL], ['Yeni', 'YENİ', 'marka'], ['Yeni ilan', 'YENİ İLAN', 'marka'], ['Acil', 'ACİL', RED],
  ['Acil satılık', 'ACİL SATILIK', RED], ['Son 3 gün', 'SON 3 GÜN', ORA], ['Kaçırma', 'KAÇIRMA', RED], ['Özel fiyat', 'ÖZEL FİYAT', 'marka'],
  ['Yatırımlık', 'YATIRIMLIK', GRN], ['Takaslı', 'TAKASLI', ORA], ['Krediye uygun', 'KREDİYE UYGUN', GRN], ['Yeni fiyat', 'YENİ FİYAT', 'marka'],
  ['Fiyat düştü', 'FİYAT DÜŞTÜ', RED], ['Rezerve', 'REZERVE', BLK], ['Opsiyonlu', 'OPSİYONLU', BLK], ['Son daire', 'SON 1 DAİRE', RED],
  ['Ön satış', 'ÖN SATIŞ', 'marka'], ['Teslime hazır', 'TESLİME HAZIR', GRN], ['Sıfır', 'SIFIR', 'marka'], ['Eşyalı', 'EŞYALI', 'marka'],
  ['Tapu hazır', 'TAPU HAZIR', GRN], ['İskanlı', 'İSKANLI', GRN], ['Portföyde', 'PORTFÖYDE', 'marka'], ['Açık ev', 'AÇIK EV', ORA],
  ['Satışta', 'SATIŞTA', 'marka'], ['Kiralamada', 'KİRADA', BLU], ['Devren', 'DEVREN', ORA], ['Pazarlıklı', 'PAZARLIKLI', 'marka'],
];
for (const [name, text, color] of SALE) {
  badge('satis', name, text, 'pill', { color, kw: 'emlak galeri durum' });
  badge('satis', name, text, text.length > 9 ? 'bayrak-kuyruk' : 'ok-bant', { color, kw: 'emlak galeri durum bant' });
  badge('satis', name, text.length > 6 && text.includes(' ') ? text.replace(' ', '\n') : text, text.length > 10 ? 'muhur' : 'patlama', { color, kw: 'emlak galeri durum rozet patlama' });
}
badge('satis', 'Satıldı damgası', 'SATILDI', 'damga', { color: RED, style: 'duz', kw: 'damga mühür' });
badge('satis', 'Kiralandı damgası', 'KİRALANDI', 'damga', { color: BLU, kw: 'damga mühür' });
badge('satis', 'Satıldı yırtık', 'SATILDI', 'yirtik', { color: RED });
badge('satis', 'Satılık eğik', 'SATILIK', 'egik', { color: RED });
badge('satis', 'Kiralık eğik', 'KİRALIK', 'egik', { color: BLU });
badge2('satis', 'Sahibine hayırlı olsun', 'SATILDI', 'Hayırlı olsun', 'kutu', { color: RED, kw: 'teslim tebrik' });
badge2('satis', 'Anahtar teslim', 'TESLİM', 'Anahtar teslim', 'pill', { color: GRN, kw: 'teslim' });

// 2) İndirim ve kampanya
for (const p of [10, 15, 20, 25, 30, 40, 50, 60, 70]) {
  badge2('indirim', `%${p} indirim`, 'İNDİRİM', `%${p}`, p >= 50 ? 'patlama-bagir' : p >= 30 ? 'patlama-sivri' : 'patlama', { color: p >= 50 ? RED : p >= 30 ? ORA : YEL, upper: true, kw: 'yüzde indirim kampanya' });
}
for (const p of [10, 20, 30, 50]) badge('indirim', `%${p} bant`, `%${p} İNDİRİM`, 'zikzak-bant', { color: RED, kw: 'yüzde indirim' });
const CAMP = [
  ['2 al 1 öde', '2 AL\n1 ÖDE', 'patlama-sivri', RED], ['1 alana 1 bedava', '1 ALANA\n1 BEDAVA', 'muhur', ORA], ['Kargo bedava', 'KARGO BEDAVA', 'pill', GRN],
  ['Ücretsiz kargo', 'ÜCRETSİZ KARGO', 'ok-bant', GRN], ['Sepette indirim', 'SEPETTE %20', 'fiyat-etiketi', RED], ['Büyük indirim', 'BÜYÜK\nİNDİRİM', 'patlama-bagir', RED],
  ['Sezon sonu', 'SEZON SONU', 'dalgali-bant', ORA], ['Büyük fırsat', 'BÜYÜK FIRSAT', 'iki-uclu', YEL], ['Stoklarla sınırlı', 'STOKLARLA SINIRLI', 'keskin', BLK],
  ['Bugüne özel', 'BUGÜNE ÖZEL', 'pill', RED], ['Hafta sonuna özel', 'HAFTA SONUNA ÖZEL', 'bayrak-kuyruk', 'marka'], ['Kampanya', 'KAMPANYA', 'patlama', RED],
  ['Yeni sezon', 'YENİ SEZON', 'pill', 'marka'], ['Yeni ürün', 'YENİ ÜRÜN', 'patlama', YEL], ['Açılışa özel', 'AÇILIŞA\nÖZEL', 'muhur', RED],
  ['Çok satan', 'ÇOK SATAN', 'kurdele-bant', ORA], ['Sınırlı sayıda', 'SINIRLI SAYIDA', 'kutu', BLK], ['Tükenmeden', 'TÜKENMEDEN AL', 'zikzak-bant', RED],
  ['Hediyeli', 'HEDİYELİ', 'cark', PNK], ['Peşin fiyatına', 'PEŞİN FİYATINA\n3 TAKSİT', 'kutu', 'marka'], ['Taksit imkânı', 'TAKSİT İMKÂNI', 'pill', GRN],
  ['Fiyatlar düştü', 'FİYATLAR\nDÜŞTÜ', 'patlama-bagir', RED], ['Son gün', 'SON GÜN', 'zikzak-bant', RED], ['Son saatler', 'SON SAATLER', 'pill', RED],
  ['Kaçırılmaz', 'KAÇIRILMAZ\nFIRSAT', 'muhur', YEL], ['Dev kampanya', 'DEV\nKAMPANYA', 'patlama-bagir', ORA], ['Net fiyat', 'NET FİYAT', 'keskin', 'marka'],
  ['Kupon', 'KUPON KODU', 'bilet', 'marka'], ['İndirim kodu', 'İNDİRİM KODU', 'bilet', RED], ['Yılbaşı indirimi', 'YILBAŞI\nİNDİRİMİ', 'muhur', RED],
  ['Okula dönüş', 'OKULA DÖNÜŞ', 'pill', BLU], ['Yaz indirimi', 'YAZ İNDİRİMİ', 'dalgali-bant', ORA], ['Kış fırsatı', 'KIŞ FIRSATI', 'dalgali-bant', BLU],
];
for (const [name, text, g, color] of CAMP) badge('indirim', name, text, g, { color, kw: 'kampanya indirim' });
badge2('indirim', 'Başlayan fiyatlarla', 'BAŞLAYAN FİYATLARLA', '₺ 99', 'kutu', { color: RED, kw: 'fiyat' });
badge2('indirim', 'Sadece bugün', 'SADECE BUGÜN', '%30', 'patlama', { color: RED });
badge2('indirim', 'İkinci ürün', '2. ÜRÜNDE', '%50', 'muhur', { color: ORA });

// 3) Patlama ve rozet
const ROZ = [
  ['Kalite', 'KALİTE', 'muhur', GLD], ['Garantili', 'GARANTİLİ', 'cark', GRN], ['Yerli üretim', '%100\nYERLİ', 'muhur', RED], ['Organik', 'ORGANİK', 'cark', GRN],
  ['El yapımı', 'EL\nYAPIMI', 'damga', 'marka'], ['Doğal', 'DOĞAL', 'blob', GRN], ['Onaylı', 'ONAYLI', 'kalkan', BLU], ['Güvenilir', 'GÜVENİLİR', 'kalkan', 'marka'],
  ['Birinci sınıf', '1.\nSINIF', 'muhur', GLD], ['Premium', 'PREMIUM', 'altigen', BLK], ['Lüks', 'LÜKS', 'elmas', GLD], ['Sıcak', 'SICAK', 'patlama-sivri', ORA],
  ['Özel', 'ÖZEL', 'patlama', 'marka'], ['En iyi', 'EN\nİYİ', 'muhur', GLD], ['Yılın ürünü', 'YILIN\nÜRÜNÜ', 'cark', GLD], ['Favori', 'FAVORİ', 'kalp', PNK],
  ['Tavsiye', 'TAVSİYE\nEDİLİR', 'muhur', GRN], ['Uzman', 'UZMAN', 'kalkan', 'marka'], ['Hijyen', 'HİJYEN\nONAYLI', 'kalkan', BLU], ['Yeni geldi', 'YENİ\nGELDİ', 'patlama-sivri', YEL],
  ['İlk kez', 'İLK\nKEZ', 'patlama', ORA], ['Taze', 'TAZE', 'blob', GRN], ['Ekonomik', 'EKONOMİK', 'sekizgen', GRN], ['Hızlı teslim', 'HIZLI\nTESLİM', 'altigen', ORA],
  ['10 yıl', '10.\nYIL', 'muhur', GLD], ['Teşekkürler', 'TEŞEKKÜRLER', 'bulut', 'marka'], ['Wow', 'VAY!', 'patlama-bagir', YEL], ['Dikkat', 'DİKKAT', 'sekizgen', RED],
];
for (const [name, text, g, color] of ROZ) badge('rozet', name, text, g, { color, kw: 'rozet mühür' });
for (const g of ['daire', 'patlama', 'patlama-sivri', 'patlama-bagir', 'muhur', 'cark', 'damga', 'halka']) badge('rozet', SHAPE_INFO[g][0] + ' rozeti', 'YAZI', g, { kw: 'boş rozet' });
for (const ic of ['yildiz', 'kalp', 'tac', 'kupa', 'onay', 'simsek', 'hediye', 'yuzde', 'tik-rozet', 'elmas']) iconBadge('rozet', (iconById(ic)?.label || ic) + ' rozeti', ic, ic === 'yuzde' ? 'patlama' : 'daire', { color: ic === 'kalp' ? PNK : ic === 'tac' || ic === 'kupa' ? GLD : 'marka' });

// 4) Kurdele ve bant: kuyruk ve kıvrım parçalarıyla
const RIB = [['Yeni', 'YENİ'], ['Satıldı', 'SATILDI'], ['İndirim', 'İNDİRİM'], ['Özel', 'ÖZEL'], ['Kampanya', 'KAMPANYA'], ['En çok satan', 'EN ÇOK SATAN'], ['Kaçırma', 'KAÇIRMA'],
  ['Açılış', 'AÇILIŞ'], ['Fırsat', 'FIRSAT'], ['Hoş geldiniz', 'HOŞ GELDİNİZ'], ['Tebrikler', 'TEBRİKLER'], ['Yeni sezon', 'YENİ SEZON'], ['Lansman', 'LANSMAN']];
for (const [name, text] of RIB) badge('kurdele', 'Kurdele: ' + name, text, 'kurdele-bant', { under: ribbonParts, color: name === 'Satıldı' || name === 'İndirim' ? RED : 'marka', ratio: 3.4, h: 0.12, kw: 'kurdele bant' });
for (const [name, text, g, color] of [['Bant: yeni', 'YENİ', 'iki-uclu', 'marka'], ['Bant: satılık', 'SATILIK', 'iki-uclu', RED], ['Bant: duyuru', 'DUYURU', 'bayrak-kuyruk', ORA], ['Bant: dalgalı', 'BAŞLIK', 'dalgali-bant', 'marka'], ['Bant: zikzak', 'BAŞLIK', 'zikzak-bant', 'marka'], ['Bant: yırtık kâğıt', 'NOT', 'yirtik', WHT], ['Bant: bilet', 'GİRİŞ', 'bilet', ORA], ['Bant: kemer', 'HOŞ\nGELDİN', 'kemer', 'marka']])
  badge('kurdele', name, text, g, { color, kw: 'bant şerit' });
// Köşe bandı: yazı 45° döner
for (const [name, text, color] of [['Köşe: yeni', 'YENİ', 'marka'], ['Köşe: satıldı', 'SATILDI', RED], ['Köşe: indirim', '%20', RED], ['Köşe: kiralık', 'KİRALIK', BLU], ['Köşe: özel', 'ÖZEL', GLD]])
  put({ id: slug('kose-' + name), name, cat: 'kurdele', kw: kw('köşe bant şerit', text), gen: { g: 'kose-bant', p: {} }, ratio: 1, h: 0.3, layout: 'fixed', minR: 1, color, style: 'duz', corner: true,
    parts: [tx(text, { size: 0.085, weight: 800, upper: true, tracking: 40, rot: 45, box: { f: [0.6, 0.08, 0.92, 0.4] } })] });

// 5) Fiyat etiketi
const PR = [
  ['Fiyat', 'FİYAT', '₺ 4.250.000', 'kutu', 'marka'], ['Satış fiyatı', 'SATIŞ FİYATI', '₺ 1.850.000', 'keskin', 'marka'], ['Kira', 'AYLIK KİRA', '₺ 18.000', 'pill', BLU],
  ['m² fiyatı', 'm² FİYATI', '₺ 25.000', 'pahli', 'marka'], ['Peşin fiyat', 'PEŞİN', '₺ 950.000', 'fiyat-etiketi', RED], ['Başlangıç', 'BAŞLAYAN', '₺ 2.400.000', 'kutu', GRN],
  ['Kişi başı', 'KİŞİ BAŞI', '₺ 450', 'fiyat-etiketi-yuvarlak', ORA], ['Menü fiyatı', 'MENÜ', '₺ 290', 'fiyat-etiketi', RED], ['Sadece', 'SADECE', '₺ 49', 'fiyat-etiketi-yuvarlak', YEL],
  ['Seans', 'SEANS', '₺ 750', 'pill', PNK], ['Peşinat', 'PEŞİNAT', '%25', 'kutu', GRN], ['Taksit', 'AYLIK', '₺ 12.500', 'bilet', 'marka'],
  ['Araç fiyatı', 'FİYAT', '₺ 1.290.000', 'egik', RED], ['Gecelik', 'GECELİK', '₺ 3.200', 'pill', 'marka'], ['Saatlik', 'SAATLİK', '₺ 600', 'kutu', 'marka'],
];
for (const [name, small, big, g, color] of PR) badge2('fiyat', name, small, big, g, { color, kw: 'fiyat tl lira' });
for (const [name, big, g, color] of [['Fiyat: daire', '₺ 99', 'daire', RED], ['Fiyat: patlama', '₺ 199', 'patlama', YEL], ['Fiyat: mühür', '₺ 1.500', 'muhur', RED], ['Fiyat: kalp', '₺ 349', 'kalp', PNK]])
  badge('fiyat', name, big, g, { color, upper: false, kw: 'fiyat tl' });
badge('fiyat', 'Fiyat etiketi (asma)', '₺ 990', 'fiyat-etiketi', { color: RED, upper: false, kw: 'fiyat asma etiket' });
badge('fiyat', 'Fiyat etiketi (yumuşak)', '₺ 990', 'fiyat-etiketi-yuvarlak', { color: YEL, upper: false, kw: 'fiyat etiket' });
// Eski fiyat üstü çizili + yeni fiyat
for (const [name, g, color] of [['Eski / yeni fiyat', 'kutu', RED], ['Eski / yeni fiyat (hap)', 'pill', 'marka'], ['Eski / yeni fiyat (mühür)', 'muhur', RED]]) {
  const round = ROUND.has(g);
  put({ id: slug('fiyat-' + name), name, cat: 'fiyat', kw: 'eski fiyat yeni fiyat indirim çizili', gen: { g, p: {} }, ratio: round ? 1 : 2.6, h: round ? 0.32 : 0.16, layout: round ? 'fixed' : 'grow', minR: round ? 1 : 2.6, color, style: 'duz',
    parts: [tx('₺ 1.200', { size: round ? 0.12 : 0.26, weight: 600, font: 'body', main: false, upper: false, tracking: 0, box: { in: round ? [0.1, 0.02, 0.9, 0.3] : [0, 0, 1, 0.36] } }),
      { k: 'shape', gen: { g: 'ayrac' }, line: true, paint: 'ink', box: { in: round ? [0.25, 0.14, 0.75, 0.18] : [0.3, 0.16, 0.7, 0.2] }, strike: true },
      tx('₺ 899', { size: round ? 0.26 : 0.5, weight: 800, upper: false, lh: 1, box: { in: round ? [0, 0.32, 1, 1] : [0, 0.34, 1, 1] } })] });
}

// 6) Konuşma balonu
const BAL = [
  ['Merhaba', 'Merhaba!', 'balon'], ['Hemen ara', 'Hemen ara!', 'balon-sag'], ['Bunu kaçırma', 'Bunu kaçırma!', 'balon-bagir'], ['Sizi bekliyoruz', 'Sizi bekliyoruz', 'balon'],
  ['Yorumunu yaz', 'Yorumunu yaz', 'balon-oval'], ['Ne dersin', 'Ne dersin?', 'balon-dusunce'], ['Biliyor muydunuz', 'Biliyor muydunuz?', 'balon-dusunce'],
  ['Soru cevap', 'Soru & cevap', 'balon'], ['Bu ev satılık', 'Bu ev satılık!', 'balon-sag'], ['Mesaj at', 'DM’den yaz', 'balon-oval'], ['Yeni', 'Yeni geldi!', 'balon-bagir'],
  ['Teşekkürler', 'Teşekkürler!', 'balon'], ['Müşteri yorumu', '“Harika bir deneyim”', 'balon-sag'], ['Sence hangisi', 'Sence hangisi?', 'balon-dusunce'], ['Vay', 'Vay be!', 'balon-bagir'],
  ['Bilgi', 'Bilgi için yaz', 'balon-oval'], ['İpucu', 'İpucu', 'balon'], ['Duyuru', 'Duyuru!', 'balon-bagir'],
];
for (const [name, text, g] of BAL) badge('balon', 'Balon: ' + name, text, g, { color: g === 'balon-bagir' ? YEL : WHT, upper: false, size: g === 'balon-bagir' ? 0.16 : 0.2, weight: 700, kw: 'konuşma balonu baloncuk', ratio: SHAPE_INFO[g][1], h: 0.22 });
for (const g of ['balon', 'balon-sag', 'balon-oval', 'balon-dusunce', 'balon-bagir']) bare('balon', SHAPE_INFO[g][0] + ' (boş)', g, { color: WHT, kw: 'balon boş' });

// 7) Ok ve yön
for (const g of ['ok', 'ok-kavisli', 'ok-donen', 'chevron', 'cift-chevron', 'kaydir', 'ok-yukari', 'ok-asagi', 'el-oku', 'kivrik-ok', 'cizgi-yol', 'noktali-yol'])
  bare('ok', SHAPE_INFO[g][0], g, { kw: 'ok yön işaret', h: g.startsWith('ok-') && g !== 'ok-kavisli' && g !== 'ok-donen' ? 0.26 : 0.16, color: ['el-oku', 'kivrik-ok', 'cizgi-yol', 'noktali-yol'].includes(g) ? WHT : 'marka' });
for (const [name, text] of [['Kaydır', 'KAYDIR'], ['Devamı', 'DEVAMI'], ['Detaylar', 'DETAYLAR'], ['Profilde', 'LİNK PROFİLDE'], ['Hemen ara ok', 'HEMEN ARA'], ['Bilgi al', 'BİLGİ AL']])
  badge('ok', 'Oklu: ' + name, text, 'ok-bant', { kw: 'ok kaydır yön', color: 'marka' });
put({ id: 'ok-kaydir-yazili', name: 'Kaydır (yazılı)', cat: 'ok', kw: 'kaydır swipe carousel', gen: { g: 'kaydir', p: {} }, ratio: 1.8, h: 0.08, layout: 'none', minR: 0, color: WHT, style: 'duz',
  parts: [tx('KAYDIR', { size: 0.5, paint: 'main', weight: 800, upper: true, tracking: 80, box: { f: [-1.9, 0.1, -0.15, 0.9] }, align: 'right' })] });

// 8) Çağrı çizgisi (fotoğraf üstü)
for (const t of ['Ebeveyn banyosu', 'Geniş balkon', 'Ankastre mutfak', 'Yeni boya', 'Ahşap parke', 'Deniz manzarası', 'Kapalı otopark', 'Akıllı ev', 'Giyinme odası', 'Orijinal', 'Değişensiz', 'Yeni lastik', 'El yapımı', 'Doğal malzeme'])
  callout(t, 'cagri-dirsek', t);
for (const t of ['Ön cephe', 'Bahçe', 'Havuz', 'Çatı katı']) callout(t, 'cagri-duz', t);
put({ id: 'olcu-12m', name: 'Ölçü oku', cat: 'cagri', kw: 'ölçü metre uzunluk genişlik', gen: { g: 'olcu-oku', p: {} }, ratio: 6, h: 0.05, layout: 'fixed', minR: 0, color: WHT, style: 'duz', line: true,
  parts: [tx('12 m', { size: 1, paint: 'main', weight: 700, font: 'body', upper: false, tracking: 0, box: { f: [0.3, -1.3, 0.7, -0.05] } })] });
for (const g of ['el-daire', 'alt-cizgi']) bare('cagri', SHAPE_INFO[g][0], g, { color: g === 'alt-cizgi' ? YEL : RED, kw: 'vurgula işaretle' });

// 9) Çerçeve ve daire
for (const g of ['cerceve', 'cift-cerceve', 'kose-parantez', 'daire-cerceve', 'halka', 'el-daire', 'yuvarlak-kose']) bare('cerceve', SHAPE_INFO[g][0], g, { color: WHT, h: 0.4, kw: 'çerçeve' });
for (const [name, text, g] of [['Başlık çerçevesi', 'BAŞLIK', 'cerceve'], ['Çift çerçeve yazı', 'ÖZEL', 'cift-cerceve'], ['Köşeli vurgu', 'YENİ', 'kose-parantez'], ['Daire yazı', 'NEW', 'daire-cerceve']])
  put({ id: slug('cerceve-' + name), name, cat: 'cerceve', kw: kw('çerçeve yazı', text), gen: { g, p: {} }, ratio: SHAPE_INFO[g][1] * (g === 'daire-cerceve' ? 1 : 2), h: 0.14, layout: g === 'daire-cerceve' ? 'fixed' : 'grow', minR: 1, color: WHT, style: 'duz',
    parts: [tx(text === 'NEW' ? 'YENİ' : text, { size: 0.4, paint: 'main', weight: 800, upper: true, tracking: 80, box: { f: [0.12, 0.18, 0.88, 0.82] } })] });

// 10) Konum
for (const g of ['pin', 'pin-dolu']) bare('konum', SHAPE_INFO[g][0], g, { color: RED, h: 0.16, kw: 'konum pin harita' });
iconBadge('konum', 'Konum rozeti', 'konum', 'daire', { color: RED, kw: 'konum' });
for (const t of ['Şehir, İlçe', 'Merkeze 5 dk', 'Denize 300 m', 'Metroya 2 dk', 'Okula yürüme mesafesi', 'Hastaneye 10 dk', 'AVM’ye 5 dk', 'Havalimanına 20 dk', 'Otoyola 1 km', 'Sahile 1 km', 'Üniversiteye 10 dk', 'Çarşıya yakın'])
  chip('konum', 'Konum: ' + t, 'konum', t, { kw: 'konum yakın mesafe' });
for (const [t, ic] of [['Okul yakın', 'okul'], ['Market yakın', 'market'], ['Otobüs durağı', 'otobus'], ['Hastane yakın', 'hastane'], ['Cami yakın', 'cami'], ['Park yakın', 'park'], ['Deniz yakın', 'deniz']])
  chip('konum', t, ic, t, { kw: 'konum yakın' });

// 11) Emlak özellikleri (ikonlu çipler)
const EM = [
  ['3+1', 'ev'], ['145 m²', 'olcu'], ['2 banyo', 'banyo'], ['3 yatak odası', 'yatak'], ['Otopark', 'otopark'], ['Kapalı otopark', 'otopark-kapali'], ['Havuz', 'havuz'], ['Asansör', 'asansor'],
  ['Doğalgaz', 'dogalgaz'], ['Elektrik', 'simsek'], ['Su', 'damla'], ['Yol cepheli', 'yol'], ['Deniz manzarası', 'deniz'], ['Balkon', 'balkon'], ['Ebeveyn banyosu', 'banyo'],
  ['Klima', 'klima'], ['Kombi', 'kombi'], ['Şömine', 'somine'], ['Yerden ısıtma', 'yerden-isitma'], ['Güneş paneli', 'gunes-paneli'], ['Eşyalı', 'kanepe'], ['Site içi', 'bina'],
  ['Güvenlik', 'guvenlik'], ['Çocuk parkı', 'cocuk-parki'], ['Spor salonu', 'spor'], ['Depreme dayanıklı', 'deprem'], ['Tapu hazır', 'tapu'], ['İmara uygun', 'imar'],
  ['Zeytinlik', 'zeytin'], ['Bağ', 'bag'], ['Tarla', 'tarla'], ['Kuyu', 'kuyu'], ['Elektrik direği', 'direk'], ['Evcil hayvan dostu', 'pati'], ['Bahçe', 'agac'],
  ['Kat 3', 'merdiven'], ['Yeni bina', 'bina'], ['Arsa 500 m²', 'arsa'], ['Ada / parsel', 'harita'], ['İnternet', 'wifi'], ['Çamaşır odası', 'camasir'], ['Ankastre mutfak', 'mutfak'],
  ['Villa', 'villa'], ['Anahtar teslim', 'anahtar'], ['Dağ manzarası', 'dag'], ['Güney cephe', 'gunes'], ['Krediye uygun', 'kredi'], ['Takasa uygun', 'takas'],
];
for (const [t, ic] of EM) chip('emlak', t, ic, t, { kw: 'emlak özellik ev daire' });
for (const ic of ['ev', 'anahtar', 'bina', 'villa', 'havuz', 'arsa', 'tapu']) iconBadge('emlak', (iconById(ic)?.label || ic) + ' rozeti', ic, 'daire', { kw: 'emlak' });

// 12) Araç
const AR = [
  ['45.000 km', 'gosterge'], ['Otomatik vites', 'vites'], ['Manuel vites', 'vites'], ['Dizel', 'pompa'], ['Benzinli', 'pompa'], ['Hibrit', 'simsek'], ['Elektrikli', 'aku'],
  ['Değişensiz', 'onay'], ['Boyasız', 'onay'], ['Hasar kaydı yok', 'kalkan'], ['Ekspertizli', 'ekspertiz'], ['Takasa açık', 'takas'], ['Krediye uygun', 'kredi'],
  ['Garantili', 'tik-rozet'], ['Bakımları yapıldı', 'anahtar-alet'], ['Yeni lastik', 'lastik'], ['Jant', 'jant'], ['1.6 motor', 'motor'], ['Model 2022', 'takvim'], ['Tek el', 'kisi'], ['Motosiklet', 'motosiklet'],
];
for (const [t, ic] of AR) chip('arac', t, ic, t, { kw: 'araç araba galeri oto' });
for (const [name, text, g, color] of [['Sıfır km', 'SIFIR\nKM', 'muhur', 'marka'], ['Galeriden', 'GALERİDEN', 'pill', 'marka'], ['Hatasız', 'HATASIZ', 'patlama', GRN], ['Ekspertiz raporlu', 'EKSPERTİZ\nRAPORLU', 'kalkan', BLU], ['Yeni geldi araç', 'YENİ GELDİ', 'ok-bant', ORA], ['Vade imkânı', 'VADE İMKÂNI', 'pill', GRN]])
  badge('arac', name, text, g, { color, kw: 'araç galeri' });
iconBadge('arac', 'Araba rozeti', 'araba', 'daire', { kw: 'araç' });

// 13) Yemek ve kafe
for (const [name, text, g, color] of [['Günün menüsü', 'GÜNÜN MENÜSÜ', 'kurdele-bant', RED], ['Şefin önerisi', 'ŞEFİN\nÖNERİSİ', 'muhur', GLD], ['Yeni lezzet', 'YENİ\nLEZZET', 'patlama-sivri', ORA], ['Ev yapımı', 'EV YAPIMI', 'damga', 'marka'],
  ['Taze', 'TAZE', 'blob', GRN], ['Sıcak servis', 'SICAK SERVİS', 'pill', RED], ['Kahvaltı', 'KAHVALTI', 'bulut', YEL], ['Brunch', 'BRUNCH', 'pill', ORA], ['Çay bizden', 'ÇAY\nBİZDEN', 'cark', RED],
  ['Tatlı ikramı', 'TATLI\nİKRAM', 'kalp', PNK], ['Vegan', 'VEGAN', 'blob', GRN], ['Glutensiz', 'GLUTENSİZ', 'cark', GRN], ['Kampanyalı menü', 'KAMPANYALI MENÜ', 'zikzak-bant', RED],
  ['2. kahve bizden', '2. KAHVE\nBİZDEN', 'muhur', 'marka'], ['Bugün açığız', 'BUGÜN AÇIĞIZ', 'pill', GRN], ['Rezervasyon', 'REZERVASYON', 'bilet', 'marka'], ['Yeni menü', 'YENİ MENÜ', 'ok-bant', 'marka'],
  ['Öğle menüsü', 'ÖĞLE MENÜSÜ', 'kutu', ORA], ['Akşam menüsü', 'AKŞAM MENÜSÜ', 'kutu', BLK], ['Acılı', 'ACILI', 'patlama-sivri', RED]])
  badge('yemek', name, text, g, { color, kw: 'yemek kafe restoran menü' });
for (const [t, ic] of [['Paket servis', 'paket'], ['Eve servis', 'kurye'], ['Sıcak çorba', 'corba'], ['Taze kahve', 'kahve'], ['Türk kahvesi', 'turk-kahvesi'], ['Çay', 'cay'], ['Izgara', 'kebap'], ['Pizza', 'pizza'],
  ['Burger', 'burger'], ['Pasta', 'pasta'], ['Fırından taze', 'kruvasan'], ['Dondurma', 'dondurma'], ['Acılı seçenek', 'biber'], ['Ücretsiz Wi-Fi', 'wifi'], ['Şef', 'sef'], ['Afiyet olsun', 'catal-bicak']])
  chip('yemek', t, ic, t, { kw: 'yemek kafe' });

// 14) Mağaza ve giyim
for (const [name, text, g, color] of [['Yeni sezon mağaza', 'YENİ SEZON', 'kutu', BLK], ['Sınırlı stok', 'SINIRLI STOK', 'pill', RED], ['Tükendi', 'TÜKENDİ', 'damga', RED], ['Tekrar stokta', 'TEKRAR STOKTA', 'ok-bant', GRN],
  ['Ön sipariş', 'ÖN SİPARİŞ', 'pill', 'marka'], ['İade garantisi', 'İADE\nGARANTİLİ', 'kalkan', GRN], ['%100 pamuk', '%100\nPAMUK', 'muhur', 'marka'], ['Yerli üretim', 'YERLİ\nÜRETİM', 'cark', RED],
  ['Online sipariş', 'ONLINE SİPARİŞ', 'pill', BLU], ['Mağazada', 'MAĞAZADA', 'keskin', 'marka'], ['Yeni koleksiyon', 'YENİ KOLEKSİYON', 'kurdele-bant', 'marka'], ['Beden', 'S · M · L · XL', 'pill', BLK]])
  badge('magaza', name, text, g, { color, kw: 'mağaza giyim butik' });
for (const [t, ic] of [['Ücretsiz kargo', 'kamyon'], ['Aynı gün kargo', 'kurye'], ['Kapıda ödeme', 'kart'], ['Hediye paketi', 'hediye'], ['Sepete ekle', 'sepet'], ['Alışveriş', 'poset'], ['Paketlendi', 'koli'],
  ['Ayakkabı', 'ayakkabi'], ['Elbise', 'elbise'], ['Tişört', 'tisort'], ['Saat', 'saat-kol'], ['Takı', 'yuzuk'], ['Çanta', 'canta'], ['Gözlük', 'gozluk']])
  chip('magaza', t, ic, t, { kw: 'mağaza giyim' });

// 15) Güzellik ve bakım
for (const [name, text, g, color] of [['Öncesi', 'ÖNCESİ', 'pill', BLK], ['Sonrası', 'SONRASI', 'pill', PNK], ['Yeni hizmet', 'YENİ\nHİZMET', 'patlama', PNK], ['Gelin paketi', 'GELİN PAKETİ', 'kurdele-bant', GLD],
  ['İlk seansa özel', 'İLK SEANSA\nÖZEL', 'muhur', PNK], ['Uzman kadro', 'UZMAN KADRO', 'pill', 'marka'], ['Doğal ürün', 'DOĞAL\nÜRÜN', 'blob', GRN], ['Randevulu', 'RANDEVULU', 'bilet', 'marka']])
  badge('guzellik', name, text, g, { color, kw: 'güzellik kuaför salon bakım' });
for (const [t, ic] of [['Randevu al', 'takvim'], ['Cilt bakımı', 'damla'], ['Manikür', 'oje'], ['Kalıcı oje', 'oje'], ['Makyaj', 'ruj'], ['Saç kesimi', 'makas'], ['Fön', 'fon'], ['Saç bakımı', 'tarak'],
  ['Parfüm', 'parfum'], ['Spa', 'mum'], ['Hijyen', 'kalkan'], ['Işıltı', 'ayna']])
  chip('guzellik', t, ic, t, { color: PNK, kw: 'güzellik bakım' });

// 16) İletişim ve genel
for (const [t, ic] of [['Hemen ara', 'telefon'], ['Bilgi için DM', 'mesaj'], ['Mesaj at', 'mesaj'], ['Randevu', 'takvim'], ['Linki profilde', 'kure'], ['Kaydet', 'etiket'], ['Paylaş', 'megafon'], ['Yorum yap', 'mesaj'],
  ['Takip et', 'kisi'], ['Çalışma saatleri', 'saat'], ['7/24 açık', 'kum-saati'], ['Adres', 'konum'], ['Web sitesi', 'kure'], ['E-posta', 'zarf'], ['Ekibimiz', 'grup'], ['Fotoğraf çekimi', 'kamera'],
  ['Dikkat', 'uyari'], ['Güvenli ödeme', 'kilit'], ['Bildirim', 'zil'], ['Not', 'kalem']])
  chip('iletisim', t, ic, t, { kw: 'iletişim genel çağrı' });
for (const [name, text, g, color] of [['Hemen ara bant', 'HEMEN ARA', 'pill', GRN], ['Bilgi al bant', 'BİLGİ AL', 'pill', 'marka'], ['Kaydet bunu', 'KAYDET', 'pill', BLK], ['Takipte kal', 'TAKİPTE KAL', 'ok-bant', 'marka'],
  ['Duyuru', 'DUYURU', 'bayrak-kuyruk', ORA], ['Önemli', 'ÖNEMLİ', 'pill', RED], ['Bilgilendirme', 'BİLGİLENDİRME', 'kutu', BLU], ['Kapalıyız', 'BUGÜN KAPALIYIZ', 'pill', BLK], ['Açığız', 'AÇIĞIZ', 'pill', GRN],
  ['Yakında', 'YAKINDA', 'patlama', 'marka'], ['Çok yakında', 'ÇOK YAKINDA', 'kurdele-bant', BLK], ['Çekiliş', 'ÇEKİLİŞ', 'patlama-bagir', PUR], ['Kazanan', 'KAZANAN', 'muhur', GLD]])
  badge('iletisim', name, text, g, { color, kw: 'genel duyuru' });

// 17) Özel gün ve mevsim
for (const [name, small, big, g, color] of [
  ['Ramazan Bayramı', 'RAMAZAN BAYRAMINIZ', 'Mübarek olsun', 'kutu', GRN], ['Kurban Bayramı', 'KURBAN BAYRAMINIZ', 'Mübarek olsun', 'kutu', GRN], ['Kandil', 'KANDİLİNİZ', 'Mübarek olsun', 'pill', PUR],
  ['Yeni yıl', 'YENİ YILINIZ', 'Kutlu olsun', 'kutu', RED], ['Anneler Günü', 'ANNELER GÜNÜ', 'Kutlu olsun', 'pill', PNK], ['Babalar Günü', 'BABALAR GÜNÜ', 'Kutlu olsun', 'pill', BLU],
  ['Sevgililer Günü', '14 ŞUBAT', 'Sevgililer Günü', 'kalp', RED], ['Öğretmenler Günü', '24 KASIM', 'Öğretmenler Günü', 'kutu', 'marka'], ['Cumhuriyet Bayramı', '29 EKİM', 'Cumhuriyet Bayramı', 'pill', RED],
  ['23 Nisan', '23 NİSAN', 'Ulusal Egemenlik ve\nÇocuk Bayramı', 'kutu', RED], ['19 Mayıs', '19 MAYIS', 'Gençlik ve\nSpor Bayramı', 'kutu', RED], ['30 Ağustos', '30 AĞUSTOS', 'Zafer Bayramı', 'kutu', RED],
  ['Kadınlar Günü', '8 MART', 'Dünya Kadınlar Günü', 'pill', PUR], ['Hayırlı cumalar', 'HAYIRLI', 'Cumalar', 'pill', GRN], ['Hoş geldin bahar', 'HOŞ GELDİN', 'Bahar', 'bulut', GRN],
  ['Hoş geldin yaz', 'HOŞ GELDİN', 'Yaz', 'pill', ORA], ['Hoş geldin kış', 'HOŞ GELDİN', 'Kış', 'pill', BLU], ['İyi tatiller', 'İYİ', 'Tatiller', 'pill', ORA]])
  badge2('ozel', name, small, big, g, { color, kw: 'özel gün bayram kutlama' });
for (const [t, ic, color] of [['Ramazan', 'hilal-yildiz', GRN], ['Yılbaşı', 'cam-agaci', RED], ['Bahar', 'lale', PNK], ['Kutlama', 'havai-fisek', PUR], ['Yaz', 'semsiye', ORA], ['Kış', 'kar', BLU], ['Doğum günü', 'balon-uc', PNK], ['Bayram şekeri', 'seker', RED], ['Paskalya', 'yumurta', YEL], ['Sevgi', 'kalp', RED]])
  iconBadge('ozel', t + ' rozeti', ic, 'daire', { color, kw: 'özel gün mevsim' });

// 18) Süsler
for (const g of ['isilti', 'isiltilar', 'konfeti', 'yildizlar', 'isinlar', 'nokta-izgara', 'ayrac', 'noktali-yol', 'yuvarlak-kose', 'dalga', 'kivrim', 'alt-cizgi'])
  bare('sus', SHAPE_INFO[g][0], g, { color: ['konfeti', 'isilti', 'isiltilar', 'yildizlar'].includes(g) ? YEL : 'marka', kw: 'süs dekor', h: ['ayrac', 'dalga', 'kivrim', 'alt-cizgi'].includes(g) ? 0.06 : 0.2 });
for (let v = 0; v < 4; v++) bare('sus', 'Yumuşak leke ' + (v + 1), 'blob', { p: { v }, color: 'marka2', kw: 'leke organik zemin', h: 0.36 });
for (const g of ['kalp', 'bulut', 'elmas', 'altigen']) bare('sus', SHAPE_INFO[g][0], g, { kw: 'süs biçim', h: 0.18 });

// 19) Boş biçimler: her gövde yazısız
for (const g of BODY_SHAPES) bare('bos', SHAPE_INFO[g][0], g, { kw: 'boş biçim şekil', h: ROUND.has(g) ? 0.26 : 0.1 });

export const MATERIALS = CAT;
export const matById = id => CAT.find(m => m.id === id) || null;
export const matsOf = cat => CAT.filter(m => m.cat === cat);
export const MAT_COUNT = CAT.length;

// ——— Renk ———
export const inkOn = bg => (luminance(bg) > 0.55 ? '#16181d' : '#ffffff');
export function palette(color, colors = {}) {
  const c = { primary: '#1f3a5f', accent: '#c8a25a', ...colors };
  const main = color === 'marka2' ? (c.accent || c.secondary) : color === 'marka' || !color ? c.primary : color;
  const acc = color === 'marka' ? (c.accent || c.secondary || '#c8a25a') : color === 'marka2' ? c.primary : (luminance(main) > 0.55 ? '#16181d' : '#ffc928');
  return { main, acc, ink: inkOn(main), dark: shade(main, -0.14), deep: shade(main, -0.28), light: '#ffffff', black: '#16181d' };
}
function tokenColor(tok, pal, style) {
  if (tok === 'ink') return style === 'cizgi' || style === 'neon' ? pal.main : style === 'cam' || style === 'sivi' ? '#ffffff' : pal.ink;
  return pal[tok] || tok || pal.main;
}

// ——— Ölçüm ———
// layout(L) → { lines:[{width}], height }. Tarayıcıda render.textLayout verilir; yoksa kaba tahmin.
export function roughLayout(L) {
  const lines = String(L.upper ? String(L.text).toLocaleUpperCase('tr') : L.text).split('\n');
  const ch = (L.weight || 400) >= 700 ? 0.64 : 0.56, tr = (L.tracking || 0) / 1000;
  return { lines: lines.map(t => ({ text: t, width: [...t].length * L.size * (ch + tr) })), height: lines.length * L.size * (L.lineHeight || 1.15), lineHeight: L.size * (L.lineHeight || 1.15) };
}
const natW = (T, size, layout) => Math.max(1, ...layout({ ...T, size, w: 1e7 }).lines.map(l => l.width));

// ——— Kutular ———
function innerPx(anchor, W, H) {
  const r = genShape(anchor.gen, W, H);
  const i = r?.inner || [0.1, 0.1, 0.9, 0.9];
  return [i[0] * W, i[1] * H, i[2] * W, i[3] * H];
}
function boxPx(spec, W, H, inner, chipInfo) {
  if (spec === 'chipIcon') return chipInfo.icon;
  if (spec === 'chipText') return chipInfo.text;
  if (spec && spec.f) return [spec.f[0] * W, spec.f[1] * H, spec.f[2] * W, spec.f[3] * H];
  if (spec && spec.in) { const [x0, y0, x1, y1] = inner, w = x1 - x0, h = y1 - y0; return [x0 + spec.in[0] * w, y0 + spec.in[1] * h, x0 + spec.in[2] * w, y0 + spec.in[3] * h]; }
  return inner;
}
function chipBoxes(inner, H) {
  const [x0, y0, x1, y1] = inner, ih = y1 - y0, s = ih * 0.92, gap = H * 0.16;
  const iy = (y0 + y1) / 2;
  return { icon: [x0, iy - s / 2, x0 + s, iy + s / 2], text: [x0 + s + gap, y0, x1, y1], lead: s + gap };
}

// ——— Katmanları kur ———
export function materialGroup(doc, L) {
  if (!L) return null;
  const ls = L.link ? doc.layers.filter(o => o.link === L.link) : [L];
  const anchor = ls.find(o => o.mat);
  return anchor ? { anchor, layers: ls } : null;
}
export const isMaterial = (doc, L) => !!materialGroup(doc, L);

export function buildMaterial(doc, item, { colors = {}, fonts = {}, x = doc.w / 2, y = doc.h / 2, color = null, style = null, layout = roughLayout, scale = 1 } = {}) {
  const m = Math.min(doc.w, doc.h), link = uid('ln');
  const H = Math.round(m * (item.h || 0.12) * scale), W = Math.round(H * (item.ratio || 1));
  const fHead = fonts.heading || 'Montserrat', fBody = fonts.body || fHead, fScript = fonts.script || fHead;
  const S = createShapeLayer(doc, 'path', { x, y, w: W, h: H, gen: clone(item.gen), d: '', vb: [W, H], link,
    fill: { on: !item.line, type: 'solid', color: '#000000', color2: '#000000', angle: 90 }, stroke: { on: !!item.line, color: '#000000', width: Math.max(3, Math.round(m * 0.006)) } });
  S.name = uniqueName(doc, item.name);
  S.mat = { id: item.id, color: color || item.color || 'marka', style: style || item.style || 'duz', layout: item.layout || 'none', minR: item.minR || 0, h0: H, s0: Math.sqrt(W * H), line: !!item.line, corner: !!item.corner };
  S.mp = { role: 'body', paint: 'main' };
  const under = [], over = [];
  for (const p of item.parts || []) {
    let L;
    if (p.k === 'text') {
      const font = p.font === 'body' ? fBody : p.font === 'script' ? fScript : fHead;
      L = createTextLayer(doc, { text: p.text, font, weight: p.weight || 700, align: p.align || 'center', lineHeight: p.lh || 1.05, tracking: p.tracking || 0, upper: !!p.upper, autoW: false, link, size: Math.max(6, Math.round(H * p.size)) });
      L.name = 'Yazı: ' + String(p.text).split('\n')[0].slice(0, 24);
      L.mt = { box: p.box || 'in', size: p.size, main: !!p.main, paint: p.paint || 'ink', rot: p.rot || 0 };
    } else if (p.k === 'icon') {
      const ic = iconById(p.icon);
      L = createShapeLayer(doc, 'path', { d: ic?.d || '', vb: [100, 100], link, fill: { on: true, type: 'solid', color: '#ffffff', color2: '#ffffff', angle: 90 }, stroke: { on: false, color: '#ffffff', width: 2 } });
      L.name = 'İkon: ' + (ic?.label || p.icon);
      L.mp = { role: 'icon', paint: p.paint || 'ink', box: p.box };
    } else {
      const line = !!p.line || !!(GENS[p.gen.g] && GENS[p.gen.g](100, 100, {}).line);
      L = createShapeLayer(doc, 'path', { gen: clone(p.gen), d: '', vb: [100, 100], link, fill: { on: !line, type: 'solid', color: '#000000', color2: '#000000', angle: 90 }, stroke: { on: line, color: '#000000', width: Math.max(2, Math.round(H * 0.04)) } });
      L.name = 'Parça: ' + (SHAPE_INFO[p.gen.g]?.[0] || p.gen.g);
      L.mp = { role: 'shape', paint: p.paint || 'dark', box: p.box || { f: [0, 0, 1, 1] }, line, solid: !line && !p.strike };
    }
    (p.under ? under : over).push(L);
  }
  const layers = [...under, S, ...over];
  applyStyle(layers, S, palette(S.mat.color, colors));
  fitMaterial(doc, S, layout, layers);
  return layers;
}
export function addMaterial(doc, item, opts = {}) {
  const ls = buildMaterial(doc, item, opts);
  for (const L of ls) addLayer(doc, L);
  return ls;
}

// ——— Stil ———
function setFx(L, list) { L.effects = list.map(([type, o]) => makeFx(type, o)); }
export function applyStyle(layers, anchor, pal) {
  const st = anchor.mat.style, H = Math.abs(anchor.h), W = Math.abs(anchor.w), U = Math.min(H, W);
  for (const L of layers) {
    if (L.hide) continue;
    if (L.mt) { // yazı
      L.fill = { type: 'solid', color: tokenColor(L.mt.paint, pal, st), color2: '#ffffff', angle: 90 };
      L.stroke = { ...(L.stroke || {}), on: false };
      L.effects = st === 'neon' ? [] : L.effects && L.effects.length && L.mt.userFx ? L.effects : [];
      if (st === 'neon') setFx(L, [['glow', { size: Math.round(L.size * 0.5), opacity: 80, color: pal.main }]]);
      if (anchor.mat.line || anchor.mat.layout === 'none') { // fotoğraf üstündeki yazı okunur olsun
        L.shadow = { on: st !== 'neon', color: '#000000', blur: Math.round(L.size * 0.35), dx: 0, dy: Math.round(L.size * 0.06), opacity: 0.55 };
      }
      continue;
    }
    const role = L.mp?.role;
    const c = tokenColor(role === 'body' ? 'main' : L.mp?.paint, pal, st);
    const line = role === 'body' ? anchor.mat.line : !!L.mp?.line;
    L.effects = [];
    if (role === 'icon') { L.fill = { on: true, type: 'solid', color: c, color2: c, angle: 90 }; L.stroke = { on: false, color: c, width: 2 }; continue; }
    if (line) {
      const w = Math.max(2, Math.round((role === 'body' ? Math.min(U * 0.09, anchor.mat.s0 * 0.035) : H * 0.03)));
      L.fill = { on: false, type: 'solid', color: c, color2: c, angle: 90 };
      L.stroke = { on: true, color: c, width: role === 'body' ? w : Math.max(2, Math.round(H * 0.025)) };
      if (role === 'body') {
        if (st === 'cikartma') setFx(L, [['stroke', { width: Math.round(w * 1.2), color: '#ffffff', width2: 0, color2: '#000000' }]]);
        if (st === 'golge' || st === 'duz') setFx(L, [['drop', { dx: 0, dy: Math.round(w * 0.8), blur: Math.round(w * 2), opacity: st === 'duz' ? 35 : 80, color: '#000000' }]]);
        if (st === 'neon') setFx(L, [['glow', { size: Math.round(w * 4), opacity: 85, color: c }]]);
      }
      continue;
    }
    const solid = role === 'body' || L.mp?.solid;
    const fill = { on: true, type: 'solid', color: c, color2: c, angle: 90 };
    let stroke = { on: false, color: c, width: Math.max(2, Math.round(U * 0.04)) };
    if (solid) {
      if (st === 'gecis') { fill.type = 'linear'; fill.color = shade(c, 0.1); fill.color2 = shade(c, -0.14); fill.angle = 90; }
      if (st === 'cizgi' || st === 'neon') { fill.on = false; stroke = { on: true, color: c, width: Math.max(2, Math.round(U * (st === 'neon' ? 0.035 : 0.045))) }; }
      if (st === 'cam') { fill.color = '#ffffff'; fill.color2 = '#ffffff'; fill.alpha = 0.2; stroke = { on: true, color: '#ffffff', width: Math.max(1, Math.round(U * 0.018)) }; }
      if (st === 'kenarli') stroke = { on: true, color: pal.ink === '#ffffff' ? '#ffffff' : pal.black, width: Math.max(2, Math.round(U * 0.03)) };
      if (role === 'body' || L.mp?.solid) {
        if (st === 'cikartma') setFx(L, [['stroke', { width: Math.max(3, Math.round(U * 0.06)), color: '#ffffff', width2: 0, color2: '#000000' }], ['drop', { dx: 0, dy: Math.round(U * 0.04), blur: Math.round(U * 0.08), opacity: 35, color: '#000000' }]]);
        if (st === 'golge') setFx(L, [['drop', { dx: Math.round(U * 0.06), dy: Math.round(U * 0.06), blur: 0, opacity: 100, color: shade(c, -0.32) }]]);
        if (st === 'neon') setFx(L, [['glow', { size: Math.round(U * 0.22), opacity: 85, color: c }]]);
        if (st === 'cam') setFx(L, [['drop', { dx: 0, dy: Math.round(U * 0.05), blur: Math.round(U * 0.14), opacity: 22, color: '#000000' }]]);
        if (st === 'sivi') setFx(L, [['liquidGlass', { edge: Math.max(4, Math.round(U * 0.16)), tint: 14, color: c, shadow: 26 }]]); // cam ve ışık efektleri (glassfx.js)
      }
    } else if (st === 'cizgi' || st === 'neon' || st === 'cam') { // kıvrım/kuyruk: çizgi stilde ince kontur
      fill.on = st === 'cam'; if (st === 'cam') { fill.color = '#ffffff'; fill.alpha = 0.12; }
      stroke = { on: true, color: st === 'cam' ? '#ffffff' : c, width: Math.max(1, Math.round(U * 0.03)) };
    }
    L.fill = fill; L.stroke = stroke;
  }
}

// Renk/stil değiştir. Cam stilinde arka planı bulanıklaştıran gizleme katmanı eklenir.
export function restyle(doc, any, { color, style, colors = {}, layout = roughLayout } = {}) {
  const g = materialGroup(doc, any); if (!g) return null;
  const A = g.anchor;
  if (color) A.mat.color = color;
  if (style) A.mat.style = style;
  let glass = g.layers.find(o => o.hide && o.mp?.role === 'glass');
  if (A.mat.style === 'cam' && !A.mat.line && !glass) {
    glass = createShapeLayer(doc, 'path', { gen: clone(A.gen), d: A.d, vb: A.vb, x: A.x, y: A.y, w: A.w, h: A.h, rot: A.rot, link: A.link, fill: { on: false, type: 'solid', color: '#000000' }, stroke: { on: false, color: '#ffffff', width: 0 }, hide: { mode: 'blur', amount: Math.max(6, Math.round(Math.min(A.w, A.h) * 0.14)) } });
    glass.name = uniqueName(doc, 'Cam bulanıklığı'); glass.mp = { role: 'glass' };
    const first = Math.min(...g.layers.map(o => doc.layers.indexOf(o)).filter(i => i >= 0));
    addLayer(doc, glass, Math.max(0, first));
  } else if (A.mat.style !== 'cam' && glass) {
    doc.layers.splice(doc.layers.indexOf(glass), 1);
  }
  const ls = materialGroup(doc, A).layers;
  applyStyle(ls, A, palette(A.mat.color, colors));
  fitMaterial(doc, A, layout);
  return ls;
}

// Gövdeyi başka biçime çevir (yazılı rozetler birbirine dönüşebilir)
export function swapShape(doc, any, g, { layout = roughLayout, colors = {} } = {}) {
  const grp = materialGroup(doc, any); if (!grp || !GENS[g]) return false;
  const A = grp.anchor, round = ROUND.has(g);
  A.gen = { g, p: {} }; A.mat.userR = 0;
  for (const o of grp.layers) if (o.mp?.role === 'glass') o.gen = { g, p: {} };
  // bant ↔ yuvarlak geçişinde ölçü ve yerleşim
  const H = Math.abs(A.h);
  if (round && A.mat.layout === 'grow') { A.mat.layout = 'fixed'; const s = Math.sqrt(Math.abs(A.w * A.h)) * 1.25; A.w = A.h = s; A.mat.minR = 1; }
  else if (!round && A.mat.layout === 'fixed' && (A.mat.minR || 1) <= 1.3) { A.mat.layout = 'grow'; A.h = Math.round(H * 0.42); A.w = A.h * (SHAPE_INFO[g]?.[1] || 3); A.mat.minR = SHAPE_INFO[g]?.[1] || 3; }
  else if (A.mat.layout !== 'chip') A.mat.minR = round ? 1 : SHAPE_INFO[g]?.[1] || A.mat.minR;
  // gövdeye bağlı parçalar (kurdele kuyruğu gibi) yeni biçime uymaz: kaldır
  for (const o of grp.layers) if (o.mp?.role === 'shape' && !o.mp.strike) doc.layers.splice(doc.layers.indexOf(o), 1);
  for (const T of grp.layers) if (T.mt) {
    if (T.mt.box === 'chipText') continue;
    if (round && T.mt.size > 0.3) T.mt.size = T.mt.main ? 0.22 : 0.11;
    if (!round && T.mt.size < 0.3) T.mt.size = T.mt.main ? (grp.layers.filter(o => o.mt).length > 1 ? 0.5 : 0.52) : 0.24;
  }
  A.mat.h0 = Math.abs(A.h); A.mat.s0 = Math.sqrt(Math.abs(A.w * A.h));
  applyStyle(materialGroup(doc, A).layers, A, palette(A.mat.color, colors));
  fitMaterial(doc, A, layout);
  return true;
}

// ——— Yerleşim ———
// Gövdeyi yazıya göre büyütür, parçaları gövdeye göre yerleştirir. Gövde dönmüş/aynalanmış olabilir.
export function fitMaterial(doc, any, layout = roughLayout, layersIn = null) {
  const g = layersIn ? { anchor: layersIn.find(o => o.mat), layers: layersIn } : materialGroup(doc, any);
  if (!g || !g.anchor) return false;
  const A = g.anchor, M = A.mat;
  const H = Math.max(4, Math.abs(A.h));
  let W = Math.max(4, Math.abs(A.w));
  const texts = g.layers.filter(o => o.mt);
  const sizeOf = T => Math.max(4, T.mt.size * H);
  // 1) Büyüyen gövde: ana yazı iç alana sığana kadar genişlet
  if (M.layout === 'grow' || M.layout === 'chip') {
    W = Math.max(H * Math.max(M.minR || 1, M.userR || 0), 4);
    for (let it = 0; it < 5; it++) {
      const inner = innerPx(A, W, H);
      const ch = M.layout === 'chip' ? chipBoxes(inner, H) : null;
      let need = 0;
      for (const T of texts) {
        const b = boxPx(T.mt.box, W, H, inner, ch || { icon: inner, text: inner });
        const bh = b[3] - b[1];
        const n = String(T.text).split('\n').length, lh = T.lineHeight || 1.05;
        const s = Math.min(sizeOf(T), bh / (n * lh));
        const want = natW(T, s, layout) * 1.04;
        const frac = M.layout === 'chip' ? 1 : (b[2] - b[0]) / Math.max(1, inner[2] - inner[0]);
        const innerW = inner[2] - inner[0];
        const extra = M.layout === 'chip' ? ch.lead : 0;
        need = Math.max(need, want / frac + extra - innerW);
      }
      if (need <= 0.5) break;
      const ifr = Math.max(0.2, (innerPx(A, W, H)[2] - innerPx(A, W, H)[0]) / W);
      W += need / ifr;
    }
    W = Math.max(W, H * Math.max(M.minR || 1, M.userR || 0));
  }
  W = Math.round(W);
  A.w = (A.w < 0 ? -1 : 1) * W;
  const r = genShape(A.gen, W, Math.round(H));
  if (r) { A.kind = 'path'; A.d = r.d; A.vb = [r.W, r.H]; }
  // 2) Ölçü değiştiyse efektleri ve çizgi kalınlığını orantıla
  const s1 = Math.sqrt(W * H), k = M.s0 ? s1 / M.s0 : 1;
  if (Math.abs(k - 1) > 0.015) {
    for (const L of g.layers) scaleFx(L, k);
    M.s0 = s1; M.h0 = H;
  }
  // 3) Parçaları yerleştir
  const inner = innerPx(A, W, H), ch = chipBoxes(inner, H);
  const rot = A.rot || 0, a = deg2rad(rot), cs = Math.cos(a), sn = Math.sin(a);
  const fx = A.flipX ? -1 : 1, fy = A.flipY ? -1 : 1;
  const place = (L, b) => {
    const lx = ((b[0] + b[2]) / 2 - W / 2) * fx, ly = ((b[1] + b[3]) / 2 - H / 2) * fy;
    L.x = A.x + lx * cs - ly * sn; L.y = A.y + lx * sn + ly * cs;
  };
  for (const L of g.layers) {
    if (L === A) continue;
    if (L.mp?.role === 'glass') { Object.assign(L, { x: A.x, y: A.y, w: A.w, h: A.h, rot, flipX: A.flipX, flipY: A.flipY, gen: clone(A.gen), d: A.d, vb: A.vb, kind: 'path' }); L.hide = { ...L.hide, amount: Math.max(6, Math.round(Math.min(W, H) * 0.14)) }; continue; }
    if (L.mt) {
      const b = boxPx(L.mt.box, W, H, inner, ch);
      const bw = Math.max(4, b[2] - b[0]), bh = Math.max(4, b[3] - b[1]);
      const n = String(L.text).split('\n').length, lh = L.lineHeight || 1.05;
      let s = L.mt.manual ? L.size : sizeOf(L);
      const tw = natW(L, s, layout);
      const rot45 = L.mt.rot ? Math.abs(Math.cos(deg2rad(L.mt.rot))) : 1;
      const room = L.mt.rot ? Math.hypot(bw, bh) * 0.92 : bw;
      if (tw > room * 0.98) s *= room * 0.98 / tw;
      if (!L.mt.rot && n * lh * s > bh * (M.layout === 'none' || M.line ? 3 : 1.08)) s = bh * (M.layout === 'none' || M.line ? 3 : 1.08) / (n * lh);
      void rot45;
      L.size = Math.max(4, Math.round(s * 10) / 10);
      L.autoW = false;
      L.w = Math.ceil(L.mt.rot ? room : Math.max(bw, natW(L, L.size, layout) * 1.02));
      L.h = Math.max(layout({ ...L }).height, L.size * 0.5);
      L.rot = ((rot + (L.mt.rot || 0) * fx * fy) + 540) % 360 - 180;
      place(L, b);
      continue;
    }
    if (L.mp?.role === 'icon') {
      const b = boxPx(L.mp.box, W, H, inner, ch);
      const s = Math.max(4, Math.min(b[2] - b[0], b[3] - b[1]));
      L.w = s; L.h = s; L.rot = rot; place(L, [(b[0] + b[2]) / 2 - s / 2, (b[1] + b[3]) / 2 - s / 2, (b[0] + b[2]) / 2 + s / 2, (b[1] + b[3]) / 2 + s / 2]);
      continue;
    }
    if (L.mp?.role === 'shape') {
      const b = boxPx(L.mp.box, W, H, inner, ch);
      const pw = Math.max(2, b[2] - b[0]), ph = Math.max(2, b[3] - b[1]);
      L.w = Math.round(pw) * (A.flipX ? -1 : 1) * (L.w < 0 && !A.flipX ? -1 : 1); L.h = Math.round(ph); L.flipX = A.flipX; L.flipY = A.flipY; L.rot = rot;
      L.w = Math.abs(L.w);
      const rr = L.gen && genShape(L.gen, L.w, L.h);
      if (rr) { L.kind = 'path'; L.d = rr.d; L.vb = [rr.W, rr.H]; }
      place(L, b);
    }
  }
  return true;
}
const FX_KEYS = ['dx', 'dy', 'blur', 'size', 'width', 'width2', 'length', 'soft', 'gap'];
function scaleFx(L, k) {
  if (L.effects) for (const f of L.effects) for (const key of FX_KEYS) if (typeof f[key] === 'number' && (f.type !== 'ground' && f.type !== 'contact' && f.type !== 'cast' && f.type !== 'reflect' || key === 'soft')) f[key] = Math.round(f[key] * k * 100) / 100;
  if (L.type === 'shape' && L.stroke?.width) L.stroke.width = Math.max(1, Math.round(L.stroke.width * k * 10) / 10);
}

// Yazının boyu elle değişti: büyüyen rozetlerde gövde de aynı oranda büyür
export function onTextSize(doc, T, oldSize, layout = roughLayout) {
  const g = materialGroup(doc, T); if (!g || !T.mt || !oldSize) return false;
  const k = T.size / oldSize, A = g.anchor;
  if ((A.mat.layout === 'grow' || A.mat.layout === 'chip') && T.mt.main) { A.h = Math.max(8, Math.abs(A.h) * k); T.mt.manual = false; }
  else T.mt.manual = true;
  fitMaterial(doc, A, layout);
  return true;
}

// Editörde elle değişiklik sonrası: gövde ölçüsü değiştiyse yeniden yerleştir, parça elle oynadıysa serbest bırak
export function afterMaterialEdit(doc, L, kind, layout = roughLayout) {
  if (kind === 'move') return false;
  const g = materialGroup(doc, L); if (!g || !g.anchor) return false;
  const A = g.anchor;
  if (kind !== 'rotate' && (A.mat.layout === 'grow' || A.mat.layout === 'chip')) A.mat.userR = Math.abs(A.w) / Math.max(1, Math.abs(A.h));
  return fitMaterial(doc, A, layout);
}
// Yazı içeriği/boyutu/rengi değişince grubu güncelle (editörün patch çağrısından)
export function onMaterialPatch(doc, L, p, old = {}, layout = roughLayout) {
  const g = materialGroup(doc, L); if (!g || !g.anchor) return false;
  const A = g.anchor;
  if (L === A && p.fill && p.fill.color && /^#[0-9a-f]{6}$/i.test(p.fill.color)) A.mat.color = p.fill.color;
  if (L.mt && 'size' in p && old.size && old.size !== L.size) return onTextSize(doc, L, old.size, layout);
  if (L.mt && ('text' in p || 'font' in p || 'weight' in p || 'tracking' in p || 'lineHeight' in p)) return fitMaterial(doc, A, layout);
  if (L === A && ('w' in p || 'h' in p)) return afterMaterialEdit(doc, A, 'resize', layout);
  return false;
}

// Arama için kayıtlar
export function searchItems() {
  const catName = Object.fromEntries(MAT_CATS.map(c => [c.id, c.label]));
  return CAT.map(m => ({ id: m.id, title: m.name, keywords: [m.kw, SHAPE_INFO[m.gen.g]?.[0] || '', catName[m.cat]].join(' '), group: catName[m.cat] }));
}
export { clamp };

// Şablondaki materyaller: alan yazısı değişince kutuya yeniden sığar, rengi müşteri/tarz renginden gelir
export function fitTplMaterials(doc, colors = {}, layout = roughLayout) {
  layout = layout || roughLayout;
  for (const A of doc.layers) {
    if (!A.mat || !A.tplBox) continue;
    const g = materialGroup(doc, A); if (!g) continue;
    if (A.visible === false) continue;
    applyStyle(g.layers, A, palette(A.mat.color, colors));
    const [bx, by, bw, bh, al] = A.tplBox;
    A.h = (A.h < 0 ? -1 : 1) * A.tplH; if (A.mat.layout !== 'grow' && A.mat.layout !== 'chip') A.w = (A.w < 0 ? -1 : 1) * A.tplW;
    fitMaterial(doc, A, layout);
    let e = groupExtent(g.layers.filter(L => L.visible !== false));
    const k = Math.min(1, bw / Math.max(1, e.w), bh / Math.max(1, e.h));
    if (k < 0.985) { A.h *= k; A.w *= k; fitMaterial(doc, A, layout); e = groupExtent(g.layers.filter(L => L.visible !== false)); }
    const cx = al === 'l' ? bx + e.w / 2 : al === 'r' ? bx + bw - e.w / 2 : bx + bw / 2, cy = by + bh / 2;
    const dx = cx - (e.x0 + e.x1) / 2, dy = cy - (e.y0 + e.y1) / 2;
    if (Number.isFinite(dx) && Number.isFinite(dy)) for (const L of g.layers) { L.x += dx; L.y += dy; }
  }
}
// Önizleme ve ekleme için: materyali verilen kutuya sığacak ölçüde kur
export function buildFitted(doc, item, opts = {}, boxW = doc.w * 0.8, boxH = doc.h * 0.6) {
  let ls = buildMaterial(doc, item, opts);
  const ext = groupExtent(ls);
  const k = Math.min(boxW / Math.max(1, ext.w), boxH / Math.max(1, ext.h));
  if (Math.abs(k - 1) > 0.03) ls = buildMaterial(doc, item, { ...opts, scale: (opts.scale || 1) * k });
  // Grubun tamamını (yazı çıkıntıları dahil) istenen merkeze ortala
  const e = groupExtent(ls), cx = opts.x ?? doc.w / 2, cy = opts.y ?? doc.h / 2;
  const dx = cx - (e.x0 + e.x1) / 2, dy = cy - (e.y0 + e.y1) / 2;
  if (Number.isFinite(dx) && Number.isFinite(dy)) for (const L of ls) { L.x += dx; L.y += dy; }
  return ls;
}
// Bağlı grubun yaklaşık kapladığı alan (dönmeyi hesaba katmadan)
export function groupExtent(ls) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const L of ls) { const w = Math.abs(L.w) / 2, h = Math.abs(L.h) / 2; x0 = Math.min(x0, L.x - w); y0 = Math.min(y0, L.y - h); x1 = Math.max(x1, L.x + w); y1 = Math.max(y1, L.y + h); }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
