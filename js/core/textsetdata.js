// Hazır yazı şablonlarının kataloğu. Ölçüler "u" birimiyle: tuvalin kısa kenarının yüzde biri.
// T(yazı, font, boy, seçenekler)  B(hangi yazı, tür, seçenekler)
// Yazı seçenekleri: w kalınlık, up büyük harf, tr harf aralığı, it eğik, lh satır yüksekliği, al hizalama,
//   p renk, g geçiş [renk1, renk2, açı], s kontur [renk, kalınlık/boy], sh gölge [renk, bulanıklık, dy, dx, koyuluk],
//   fx efektler, gap üstteki satırla boşluk (u), j önceki yazının yanına, jg yan boşluk (u), va hizalama (base/mid/top),
//   cv kavis (-100..100), rot eğiklik, op saydamlık, role (head/accent/body).
// Kutu türleri: box zemin, frame çerçeve, under alt çizgi, over üst çizgi, strike üstü çizili, mark vurgu,
//   lines iki yanda çizgi, dot daire. of: yazının sırası ya da 'all'; row: satırın tamamına sar.
// Renk adları: main (marka), acc (ikinci renk), dark, deep, light (beyaz), black, onMain, onAcc, soft,
//   gold, cream, red, yellow, none. Tasarımların hepsi Layerline için yazıldı.
const T = (text, font, sz, o = {}) => ({ k: 't', text, font, sz, ...o });
const B = (of, kind, o = {}) => ({ k: 'b', of, kind, ...o });
const SH = ['black', 0.16, 0.05, 0, 0.45];      // okunur gölge
const SHS = ['black', 0.3, 0.08, 0, 0.55];      // güçlü gölge
const OUT = 'none';

export const TS_CATS = [
  { id: 'baslik', label: 'Başlık + alt yazı' },
  { id: 'fiyat', label: 'Fiyat' },
  { id: 'kampanya', label: 'Kampanya, indirim' },
  { id: 'emlak', label: 'Emlak' },
  { id: 'duyuru', label: 'Açılış, duyuru' },
  { id: 'yemek', label: 'Yemek, kafe' },
  { id: 'moda', label: 'Moda, güzellik' },
  { id: 'arac', label: 'Araç, galeri' },
  { id: 'tebrik', label: 'Özel gün, tebrik' },
  { id: 'alinti', label: 'Alıntı, yorum' },
  { id: 'cagri', label: 'Çağrı, sosyal' },
  { id: 'efekt', label: 'Efektli yazı' },
];

const D = [];
const S = (cat, id, name, parts, o = {}) => D.push({ id: cat + '-' + id, cat, name, parts, ...o });

// ——— Başlık + alt yazı ———
S('baslik', 'klasik', 'Kalın başlık, ince alt', [T('YENİ PROJE', 'Montserrat', 10, { w: 800, sh: SH }), T('Şehrin kalbinde modern yaşam', 'Montserrat', 3.4, { w: 400, gap: 0.8, sh: SH })]);
S('baslik', 'ust-etiket', 'Üstte etiket', [T('ÖZEL SEÇKİ', 'Inter', 2.6, { w: 600, tr: 300, p: 'acc', sh: SH }), T('Yaz Koleksiyonu', 'Playfair Display', 10, { w: 700, gap: 0.6, sh: SH }), T('Sınırlı sayıda, yalnızca bu ay', 'Inter', 3, { w: 400, gap: 0.8, sh: SH })]);
S('baslik', 'el-yazisi', 'El yazısı + kalın', [T('Yepyeni', 'Great Vibes', 9, { p: 'acc', sh: SH }), T('SEZON', 'Anton', 16, { gap: -2.6, tr: 40, sh: SH }), T('Şimdi mağazalarda', 'Montserrat', 3, { w: 500, tr: 120, up: true, gap: 0.8, sh: SH })]);
S('baslik', 'kutulu', 'Kutulu başlık', [T('BÜYÜK AÇILIŞ', 'Bebas Neue', 9, { p: 'onMain', tr: 40 }), B(0, 'box', { p: 'main', px: 0.45, py: 0.12 }), T('Cumartesi 10.00, herkes davetli', 'Montserrat', 3.2, { w: 500, gap: 1.2, sh: SH })]);
S('baslik', 'alt-cizgi', 'Alt çizgili', [T('Neden Biz?', 'DM Serif Display', 10, { sh: SH }), B(0, 'under', { p: 'acc', t: 0.6, fr: 0.35, gp: 0.8 }), T('Yirmi yıllık tecrübe, binlerce mutlu müşteri', 'DM Sans', 3.2, { gap: 1, sh: SH })]);
S('baslik', 'yan-cizgi', 'Yan çizgili üst yazı', [T('2026', 'Josefin Sans', 3, { w: 600, tr: 400, sh: SH }), B(0, 'lines', { p: 'light', t: 0.25, len: 7, gp: 1.6 }), T('KOLEKSİYON', 'Cinzel', 10, { w: 700, gap: 0.6, sh: SH })]);
S('baslik', 'vurgu', 'Vurgulu kelime', [T('Bu hafta', 'Poppins', 4, { w: 500, sh: SH }), T('KAÇIRMA', 'Poppins', 11, { w: 900, gap: 0.2, p: 'black' }), B(1, 'mark', { p: 'yellow' }), T('Sepette ek fırsatlar seni bekliyor', 'Poppins', 3, { w: 400, gap: 1, sh: SH })]);
S('baslik', 'iki-renk', 'İki renkli başlık', [T('DOĞAYLA', 'Oswald', 11, { w: 700, sh: SH }), T('İÇ İÇE', 'Oswald', 11, { w: 700, p: 'acc', gap: -0.6, sh: SH }), T('Yeşil alan · Yürüyüş yolu · Göl manzarası', 'Barlow', 3, { w: 500, gap: 1, sh: SH })]);
S('baslik', 'ince-genis', 'İnce ve geniş', [T('MİNİMAL', 'Outfit', 9, { w: 200, tr: 400, sh: SH }), T('az ama öz', 'Outfit', 3.2, { w: 400, tr: 200, gap: 0.6, sh: SH })]);
S('baslik', 'dergi', 'Dergi kapağı', [T('Sayı 12', 'DM Sans', 2.6, { w: 600, tr: 200, up: true, sh: SH }), T('Işığın\nPeşinde', 'Fraunces', 11, { w: 700, lh: 0.95, gap: 0.6, sh: SH }), T('Fotoğrafçının gözünden şehir', 'DM Sans', 3, { gap: 1, it: true, sh: SH })]);
S('baslik', 'cerceveli', 'Çerçeveli başlık', [T('ATÖLYE', 'Marcellus', 9, { tr: 200, sh: SH }), B(0, 'frame', { p: 'light', t: 0.3, px: 0.6, py: 0.3 }), T('El yapımı, tek tek üretildi', 'Lora', 3.2, { it: true, gap: 1.4, sh: SH })]);
S('baslik', 'sola', 'Sola yaslı başlık', [T('HAFTANIN', 'Barlow Condensed', 4, { w: 600, tr: 200, p: 'acc', sh: SH }), T('Seçtikleri', 'Bricolage Grotesque', 10, { w: 800, gap: 0, sh: SH }), B(1, 'under', { p: 'acc', t: 0.6, fr: 0.3, gp: 0.6 }), T('Ekibimizin favorileri bir arada', 'Inter', 3, { gap: 1, sh: SH })], { al: 'left' });
S('baslik', 'sag', 'Sağa yaslı başlık', [T('Yeni', 'Pinyon Script', 7, { p: 'acc', sh: SH }), T('BAŞLANGIÇLAR', 'Montserrat', 7, { w: 800, gap: -1, sh: SH }), T('Hayalindeki ev için ilk adım', 'Montserrat', 3, { gap: 0.8, sh: SH })], { al: 'right' });
S('baslik', 'serit', 'Şerit başlık', [T('BİLGİLENDİRME', 'Rubik', 3, { w: 700, tr: 200, p: 'onAcc' }), B(0, 'box', { p: 'acc', px: 0.8, py: 0.35 }), T('Çalışma saatlerimiz değişti', 'Rubik', 7, { w: 700, gap: 1.4, sh: SH })]);
S('baslik', 'buyuk-rakam', 'Büyük rakamlı', [T('3', 'Bodoni Moda', 26, { w: 700, p: 'acc', sh: SH }), T('ADIMDA\nYENİ EVİN', 'Montserrat', 5, { w: 800, lh: 1, al: 'left', j: true, jg: 1.4, va: 'mid', sh: SH })]);
S('baslik', 'soru', 'Soru başlığı', [T('Biliyor muydunuz?', 'Caveat', 7, { w: 700, p: 'acc', sh: SH }), T('Doğru ışık, satışı %30 hızlandırır', 'Manrope', 5, { w: 800, gap: 0.6, sh: SH })]);
S('baslik', 'katman', 'Kart başlık', [T('REHBER', 'Space Grotesk', 2.8, { w: 700, tr: 300, p: 'acc' }), T('İlk Evini\nAlırken', 'Space Grotesk', 8, { w: 700, lh: 1, gap: 0.6, p: 'light' }), T('Bilmen gereken 7 şey', 'Space Grotesk', 3.2, { gap: 1, p: 'light' }), B('all', 'box', { p: 'black', op: 0.62, px: 3, py: 2.6, r: 0.06 })]);
S('baslik', 'cam', 'Cam kart başlık', [T('Hoş geldin', 'Allura', 8, { p: 'light' }), T('YENİ SAYFAMIZA', 'Urbanist', 5, { w: 800, tr: 100, gap: -0.6, p: 'light' }), B('all', 'box', { p: 'light', op: 0.22, px: 3, py: 2.2, r: 0.12, st: ['light', 0.15] })]);

// ——— Fiyat ———
S('fiyat', 'buyuk', 'Büyük fiyat', [T('SATIŞ FİYATI', 'Montserrat', 2.6, { w: 700, tr: 250, sh: SH }), T('4.250.000', 'Anton', 14, { gap: 0.4, sh: SH }), T('TL', 'Anton', 6, { j: true, jg: 1, sh: SH })]);
S('fiyat', 'kutu', 'Kutulu fiyat', [T('₺', 'Montserrat', 6, { w: 800, p: 'onMain' }), T('2.950.000', 'Montserrat', 9, { w: 800, p: 'onMain', j: true, jg: 0.6 }), B(0, 'box', { p: 'main', row: true, px: 0.5, py: 0.25, r: 0.15 }), T('Peşin fiyatına 12 ay taksit', 'Montserrat', 3, { w: 500, gap: 1.2, sh: SH })]);
S('fiyat', 'eski-yeni', 'Eski fiyat + yeni fiyat', [T('1.899 TL', 'Barlow', 5, { w: 500, op: 0.85, sh: SH }), B(0, 'strike', { p: 'red', rot: -8 }), T('1.299 TL', 'Barlow', 12, { w: 800, gap: 0.2, p: 'acc', sh: SH })]);
S('fiyat', 'yuvarlak', 'Daire içinde fiyat', [T('SADECE', 'Oswald', 3, { w: 500, tr: 150, p: 'onMain' }), T('149₺', 'Oswald', 10, { w: 700, gap: -0.2, p: 'onMain' }), B('all', 'dot', { p: 'main', px: 2.2 })]);
S('fiyat', 'aylik', 'Aylık kira', [T('Aylık', 'Dancing Script', 6, { w: 700, p: 'acc', sh: SH }), T('35.000 TL', 'Bebas Neue', 12, { gap: -1, tr: 20, sh: SH }), T('+ aidat 1.200 TL', 'Barlow', 3, { w: 500, gap: 0.6, sh: SH })]);
S('fiyat', 'den-baslayan', '"…den başlayan" fiyat', [T('99', 'Archivo Black', 15, { sh: SH }), T(',90\nTL', 'Archivo Black', 4.4, { lh: 1, al: 'left', j: true, jg: 0.4, va: 'top', sh: SH }), T("'den başlayan fiyatlarla", 'Archivo Narrow', 3.6, { w: 500, gap: 0.6, sh: SH })]);
S('fiyat', 'etiket', 'Etiket fiyatı', [T('FİYAT', 'Rubik', 2.8, { w: 700, tr: 200, p: 'onAcc' }), B(0, 'box', { p: 'acc', px: 0.7, py: 0.3, r: 0.5 }), T('750.000 TL', 'Rubik', 8, { w: 800, gap: 0.8, sh: SH })]);
S('fiyat', 'yatirim', 'Yatırım fiyatı', [T('m² fiyatı', 'Lora', 3.6, { it: true, sh: SH }), T('48.500 TL', 'Playfair Display', 10, { w: 700, gap: 0.2, sh: SH }), B(1, 'under', { p: 'gold', t: 0.3, fr: 0.5, gp: 0.6 }), T('Bölge ortalamasının altında', 'Lora', 3, { gap: 1, sh: SH })]);
S('fiyat', 'taksit', 'Taksitli fiyat', [T('12', 'Anton', 14, { p: 'acc', sh: SH }), T('AY\nTAKSİT', 'Anton', 5, { lh: 0.95, al: 'left', j: true, jg: 0.8, va: 'mid', sh: SH }), T('Peşin fiyatına, kartına göre', 'Inter', 3, { gap: 0.8, sh: SH })]);
S('fiyat', 'menu-fiyat', 'Menü fiyatı', [T('Günün Menüsü', 'Courgette', 5, { sh: SH }), T('220₺', 'Abril Fatface', 11, { gap: 0, p: 'acc', sh: SH }), T('çorba · ana yemek · tatlı', 'Raleway', 3, { w: 600, tr: 100, gap: 0.6, sh: SH })]);
S('fiyat', 'pastil', 'Hap fiyat', [T('BUGÜN', 'Montserrat', 3, { w: 800, tr: 150, p: 'onAcc' }), B(0, 'box', { p: 'acc', px: 0.8, py: 0.35, r: 0.5 }), T('₺499', 'Montserrat', 6, { w: 800, j: true, jg: 1.2, va: 'mid', sh: SH })]);
S('fiyat', 'ince-luks', 'Lüks fiyat', [T('başlangıç', 'Cormorant Garamond', 4, { it: true, w: 500, sh: SH }), T('€ 1.2M', 'Cormorant Garamond', 13, { w: 600, gap: -0.6, tr: 40, sh: SH }), B(1, 'lines', { p: 'gold', t: 0.2, len: 5, gp: 1.6 })]);
S('fiyat', 'kart', 'Fiyat kartı', [T('KAMPANYALI FİYAT', 'Inter', 2.6, { w: 700, tr: 200, p: 'main' }), T('3.490 TL', 'Inter', 9, { w: 800, gap: 0.4, p: 'black' }), T('Kampanya 30 Haziran\'a kadar', 'Inter', 2.8, { gap: 0.6, p: 'black', op: 0.75 }), B('all', 'box', { p: 'light', px: 3, py: 2.4, r: 0.1, fx: [['drop', { dy: 0.6, blur: 1.6, opacity: 30 }]] })]);
S('fiyat', 'neon-fiyat', 'Parlayan fiyat', [T('%50', 'Righteous', 13, { p: 'light', fx: [['glow', { size: 2.2, opacity: 85, color: 'acc' }]] }), T('indirimli fiyat', 'Righteous', 3.6, { gap: 0, p: 'acc', fx: [['glow', { size: 1.2, opacity: 60, color: 'acc' }]] })]);
S('fiyat', 'pazarlik', 'Pazarlık payı', [T('2.100.000 TL', 'Saira Condensed', 11, { w: 700, sh: SH }), T('PAZARLIK PAYI VAR', 'Saira Condensed', 3.4, { w: 700, tr: 200, p: 'onMain', gap: 0.8 }), B(1, 'box', { p: 'main', px: 0.8, py: 0.3 })]);
S('fiyat', 'yan-yana', 'Önce ve sonra fiyat', [T('ÖNCE', 'Teko', 3.6, { w: 500, tr: 100, op: 0.8, sh: SH }), T('2.400₺', 'Teko', 7, { w: 500, j: true, jg: 0.8, op: 0.8, sh: SH }), B(1, 'strike', { p: 'red', rot: -6 }), T('ŞİMDİ', 'Teko', 3.6, { w: 600, tr: 100, p: 'acc', gap: 0.2, sh: SH }), T('1.690₺', 'Teko', 12, { w: 600, j: true, jg: 0.8, p: 'acc', sh: SH })]);

// ——— Kampanya, indirim ———
S('kampanya', 'yuzde', 'Büyük yüzde', [T('%', 'Anton', 10, { p: 'acc', sh: SH }), T('40', 'Anton', 20, { j: true, jg: 0.2, sh: SH }), T('İNDİRİM', 'Anton', 7, { gap: -0.6, tr: 60, sh: SH })]);
S('kampanya', 'yuzde-yan', 'Yüzde + yan yazı', [T('%30', 'Archivo Black', 16, { sh: SH }), T('İNDİRİM\nFIRSATI', 'Archivo Black', 4.8, { lh: 1, al: 'left', j: true, jg: 1, sh: SH, p: 'acc' })]);
S('kampanya', 'son-gun', 'Son gün', [T('SON', 'Bebas Neue', 8, { tr: 60, p: 'onMain' }), B(0, 'box', { p: 'main', px: 0.4, py: 0.1 }), T('3 GÜN', 'Bebas Neue', 16, { gap: 0.4, tr: 20, sh: SH }), T('Fırsatı kaçırmayın', 'Montserrat', 3, { w: 600, gap: 0.6, sh: SH })]);
S('kampanya', 'efsane', 'Efsane günler', [T('Efsane', 'Kaushan Script', 10, { p: 'acc', rot: -6, sh: SH }), T('GÜNLER', 'Bebas Neue', 15, { gap: -2.6, tr: 60, sh: SH }), T('BAŞLADI', 'Montserrat', 3.6, { w: 800, tr: 400, gap: 0.4, sh: SH })]);
S('kampanya', '1-alana-1', '1 alana 1 bedava', [T('1 ALANA', 'Luckiest Guy', 9, { p: 'light', s: ['main', 0.08], sh: SHS }), T('1 BEDAVA', 'Luckiest Guy', 12, { gap: 0, p: 'yellow', s: ['main', 0.08], sh: SHS })]);
S('kampanya', 'kupon', 'Kupon kodu', [T('İNDİRİM KODU', 'Space Mono', 2.8, { w: 700, tr: 150, sh: SH }), T('YAZ25', 'Space Mono', 8, { w: 700, gap: 0.8, tr: 100, p: 'light' }), B(1, 'frame', { p: 'light', t: 0.25, px: 0.6, py: 0.3 }), T('Sepette %25 ek indirim', 'Space Mono', 2.8, { gap: 1.2, sh: SH })]);
S('kampanya', 'kara-cuma', 'Büyük indirim haftası', [T('BÜYÜK', 'Dela Gothic One', 8, { p: 'light', sh: SH }), T('İNDİRİM', 'Dela Gothic One', 10, { gap: 0, p: 'acc', sh: SH }), T('HAFTASI', 'Dela Gothic One', 8, { gap: 0, p: 'light', sh: SH }), T('24 – 30 KASIM', 'Space Grotesk', 3, { w: 700, tr: 300, gap: 1, p: 'onMain' }), B(3, 'box', { p: 'main', px: 0.8, py: 0.35 })]);
S('kampanya', 'firsat', 'Fırsat ürünü', [T('FIRSAT', 'Russo One', 10, { p: 'yellow', s: ['black', 0.06], sh: SH }), T('ÜRÜNÜ', 'Russo One', 5, { gap: 0, tr: 200, sh: SH })]);
S('kampanya', 'sezon-sonu', 'Sezon sonu', [T('sezon sonu', 'Pacifico', 7, { sh: SH }), T('%70', 'Anton', 18, { gap: -1, p: 'acc', sh: SH }), T("'E VARAN İNDİRİM", 'Anton', 4.6, { tr: 60, gap: -0.4, sh: SH })]);
S('kampanya', 'kargo', 'Ücretsiz kargo', [T('ÜCRETSİZ', 'Montserrat', 7, { w: 900, sh: SH }), T('KARGO', 'Montserrat', 7, { w: 900, gap: -0.4, p: 'onAcc' }), B(1, 'box', { p: 'acc', px: 0.35, py: 0.06 }), T('500 TL ve üzeri siparişlerde', 'Montserrat', 2.8, { w: 500, gap: 1, sh: SH })]);
S('kampanya', 'sinirli', 'Sınırlı stok', [T('SINIRLI STOK', 'Barlow Condensed', 7, { w: 800, tr: 60, p: 'onMain' }), B(0, 'box', { p: 'red', px: 0.5, py: 0.12, rot: -3 }), T('Tükenmeden yakala', 'Caveat', 6, { w: 700, gap: 1, sh: SH })]);
S('kampanya', 'hafta-sonu', 'Hafta sonuna özel', [T('Hafta Sonuna', 'Playball', 7, { p: 'acc', sh: SH }), T('ÖZEL', 'Abril Fatface', 14, { gap: -1.2, sh: SH }), T('Cumartesi · Pazar', 'Lato', 3.2, { w: 700, tr: 200, gap: 0.6, up: true, sh: SH })]);
S('kampanya', 'ikinci', 'İkinciye indirim', [T('2.', 'Fjalla One', 14, { p: 'acc', sh: SH }), T('ÜRÜNE\n%50', 'Fjalla One', 6, { lh: 1, al: 'left', j: true, jg: 0.8, va: 'mid', sh: SH })]);
S('kampanya', 'flash', 'Işık hızında fırsat', [T('FLAŞ', 'Bungee', 10, { p: 'yellow', fx: [['longShadow', { angle: 45, length: 1.2, opacity: 60, color: 'deep' }]] }), T('İNDİRİM', 'Bungee', 7, { gap: 0, p: 'light', fx: [['longShadow', { angle: 45, length: 1.2, opacity: 60, color: 'deep' }]] }), T('Sadece bugün 12.00 – 18.00', 'Rubik', 3, { w: 600, gap: 1, sh: SH })]);
S('kampanya', 'sepet', 'Sepette ek indirim', [T('SEPETTE', 'Oswald', 4, { w: 500, tr: 250, sh: SH }), T('+%15', 'Oswald', 14, { w: 700, gap: -0.6, p: 'acc', sh: SH }), T('EK İNDİRİM', 'Oswald', 5, { w: 600, tr: 120, gap: -0.6, sh: SH })]);
S('kampanya', 'ogrenci', 'Öğrenciye özel', [T('Öğrencilere', 'Caveat', 6.6, { w: 700, sh: SH }), T('%20 İNDİRİM', 'Kanit', 8, { w: 800, gap: 0, p: 'onAcc' }), B(1, 'box', { p: 'acc', px: 0.45, py: 0.1, r: 0.2 }), T('Öğrenci belgesiyle geçerli', 'Kanit', 2.8, { gap: 1, sh: SH })]);
S('kampanya', 'acil', 'Acil satılık', [T('ACİL', 'Black Ops One', 12, { p: 'red', s: ['light', 0.06], sh: SH }), T('SATILIK', 'Black Ops One', 8, { gap: -0.4, sh: SH }), T('Sahibi yurt dışına taşınıyor', 'Barlow', 3, { w: 500, gap: 0.8, sh: SH })]);
S('kampanya', 'yeni-yil', 'Yılbaşı kampanyası', [T('Yeni yıla', 'Great Vibes', 8, { p: 'gold', sh: SH }), T('ÖZEL İNDİRİM', 'Cinzel', 7, { w: 700, gap: -0.6, sh: SH }), B(1, 'lines', { p: 'gold', t: 0.2, len: 4, gp: 1.2 }), T('31 Aralık\'a kadar', 'Cinzel', 2.8, { gap: 1, tr: 150, sh: SH })]);

// ——— Emlak ———
S('emlak', 'satilik-villa', 'Satılık villa', [T('SATILIK', 'Montserrat', 4, { w: 800, tr: 400, sh: SH }), T('Villa', 'Playfair Display', 16, { w: 700, it: true, gap: -1, sh: SH }), T('Havuzlu · Bahçeli · Deniz manzaralı', 'Montserrat', 3, { w: 500, gap: 0.6, sh: SH })]);
S('emlak', 'kiralik', 'Kiralık daire', [T('KİRALIK', 'Bebas Neue', 6, { tr: 150, p: 'onAcc' }), B(0, 'box', { p: 'acc', px: 0.6, py: 0.15 }), T('3+1 DAİRE', 'Bebas Neue', 14, { gap: 0.6, tr: 30, sh: SH }), T('Metroya 5 dakika · Eşyalı', 'Inter', 3, { gap: 0.4, sh: SH })]);
S('emlak', 'oda-m2', 'Oda + metrekare', [T('4+1', 'Oswald', 11, { w: 700, sh: SH }), T('|', 'Oswald', 9, { w: 300, j: true, jg: 1.4, op: 0.6, sh: SH }), T('185 m²', 'Oswald', 11, { w: 700, j: true, jg: 1.4, sh: SH }), T('Net kullanım alanı', 'Barlow', 3, { w: 500, tr: 100, gap: 0.4, sh: SH })]);
S('emlak', 'yeni-ilan', 'Yeni ilan', [T('YENİ', 'Montserrat', 3, { w: 800, tr: 200, p: 'onMain' }), B(0, 'box', { p: 'main', px: 0.7, py: 0.35, r: 0.5 }), T('İLAN', 'Montserrat', 3, { w: 800, tr: 200, j: true, jg: 1.2, va: 'mid', sh: SH }), T('Bahçe Katı Dubleks', 'DM Serif Display', 9, { gap: 0.8, sh: SH })]);
S('emlak', 'satildi', 'Satıldı', [T('SATILDI', 'Archivo Black', 11, { p: 'light', tr: 40 }), B(0, 'box', { p: 'red', px: 0.35, py: 0.12, rot: -4 }), T('Bir aileyi daha yeni evine kavuşturduk', 'Montserrat', 3, { w: 500, gap: 4.2, sh: SH })]);
S('emlak', 'adres', 'Konum başlığı', [T('MUĞLA / BODRUM', 'Montserrat', 2.8, { w: 700, tr: 300, p: 'acc', sh: SH }), T('Yalıkavak', 'Fraunces', 12, { w: 700, gap: 0.2, sh: SH }), T('Marinaya 800 metre', 'Montserrat', 3, { gap: 0.4, sh: SH })]);
S('emlak', 'acik-ev', 'Açık ev günü', [T('Açık Ev', 'Allura', 10, { p: 'acc', sh: SH }), T('PAZAR 11.00 – 16.00', 'Josefin Sans', 4, { w: 700, tr: 150, gap: -0.6, sh: SH }), T('Randevusuz gezebilirsiniz', 'Josefin Sans', 3, { gap: 0.6, sh: SH })]);
S('emlak', 'yatirimlik', 'Yatırımlık', [T('YATIRIMLIK', 'Big Shoulders Display', 10, { w: 800, tr: 40, sh: SH }), B(0, 'under', { p: 'acc', t: 0.7, fr: 1, gp: 0.4 }), T('Kira getirisi yüksek, kiracılı teslim', 'Barlow', 3.2, { w: 500, gap: 1, sh: SH })]);
S('emlak', 'arsa', 'Satılık arsa', [T('SATILIK ARSA', 'Saira Condensed', 8, { w: 800, tr: 40, sh: SH }), T('ADA 1452 · PARSEL 7', 'Saira Condensed', 3.4, { w: 600, tr: 200, gap: 0.6, p: 'onMain' }), B(1, 'box', { p: 'main', px: 0.7, py: 0.3 }), T('İmarlı · Yola cepheli · 1.250 m²', 'Barlow', 3, { gap: 0.8, sh: SH })]);
S('emlak', 'krediye', 'Krediye uygun', [T('KREDİYE UYGUN', 'Montserrat', 3.6, { w: 800, tr: 100, p: 'onAcc' }), B(0, 'box', { p: 'acc', px: 0.7, py: 0.35, r: 0.5 }), T('Tapusu hazır, hemen taşınılabilir', 'Montserrat', 3, { w: 500, gap: 1, sh: SH })]);
S('emlak', 'luks-konut', 'Lüks konut', [T('PRESTİJ', 'Cormorant Garamond', 3.4, { w: 600, tr: 500, p: 'gold', sh: SH }), T('Rezidans', 'Cormorant Garamond', 14, { w: 600, gap: -0.4, sh: SH }), B(1, 'under', { p: 'gold', t: 0.2, fr: 0.25, gp: 0.4 }), T('Concierge · Spa · Kapalı otopark', 'Manrope', 2.8, { tr: 100, gap: 1.2, sh: SH })]);
S('emlak', 'kampanya-konut', 'Kampanyalı konut', [T('%0', 'Anton', 16, { p: 'acc', sh: SH }), T('FAİZ', 'Anton', 7, { j: true, jg: 1, sh: SH }), T('24 ay vade, %25 peşinatla', 'Montserrat', 3.2, { w: 600, gap: 0.2, sh: SH })]);
S('emlak', 'teslim', 'Anahtar teslim', [T('Anahtar Teslim', 'DM Serif Display', 9, { sh: SH }), T('HAZİRAN 2027', 'DM Sans', 3.2, { w: 700, tr: 300, gap: 0.6, p: 'acc', sh: SH }), B(1, 'lines', { p: 'acc', t: 0.25, len: 4, gp: 1.2 })]);
S('emlak', 'manzara', 'Manzara vurgusu', [T('Her sabah', 'Sacramento', 9, { sh: SH }), T('DENİZ MANZARASI', 'Raleway', 6, { w: 800, tr: 100, gap: -0.6, sh: SH })]);
S('emlak', 'proje', 'Proje lansmanı', [T('LANSMAN', 'Michroma', 2.8, { tr: 400, p: 'acc', sh: SH }), T('MAVİ\nKONAKLARI', 'Michroma', 7, { lh: 1.1, gap: 0.8, tr: 40, sh: SH }), T('Ön satışa özel fiyatlar', 'Sora', 3, { gap: 1, sh: SH })]);
S('emlak', 'danisman', 'Danışman imzası', [T('Gayrimenkul Danışmanı', 'Inter', 2.8, { w: 500, tr: 100, op: 0.85, sh: SH }), T('Adınız Soyadınız', 'Montserrat', 6, { w: 700, gap: 0.2, sh: SH }), T('0 (5xx) xxx xx xx', 'Montserrat', 3.6, { w: 600, gap: 0.6, p: 'acc', sh: SH })], { al: 'left' });
S('emlak', 'takasli', 'Takaslı', [T('TAKASLI', 'Rubik', 4, { w: 800, tr: 150, p: 'onMain' }), B(0, 'box', { p: 'main', px: 0.6, py: 0.3, r: 0.2 }), T('Araç ya da daire ile takas olur', 'Rubik', 3, { w: 500, gap: 1, sh: SH })]);
S('emlak', 'ozellikler', 'Özellik satırı', [T('3+1', 'Manrope', 4, { w: 800, p: 'onMain' }), B(0, 'box', { p: 'main', px: 0.5, py: 0.3, r: 0.25 }), T('145 m²', 'Manrope', 4, { w: 800, p: 'onMain', j: true, jg: 2.2 }), B(1, 'box', { p: 'main', px: 0.5, py: 0.3, r: 0.25 }), T('Havuzlu', 'Manrope', 4, { w: 800, p: 'onMain', j: true, jg: 2.2 }), B(2, 'box', { p: 'main', px: 0.5, py: 0.3, r: 0.25 })]);

// ——— Açılış, duyuru ———
S('duyuru', 'acildik', 'Açıldık', [T('Kapılarımızı', 'Dancing Script', 6, { w: 700, sh: SH }), T('AÇTIK!', 'Paytone One', 14, { gap: -1, p: 'acc', sh: SH }), T('Sizi bekliyoruz', 'Nunito', 3.4, { w: 700, gap: 0.4, sh: SH })]);
S('duyuru', 'cok-yakinda', 'Çok yakında', [T('ÇOK', 'Syne', 8, { w: 800, sh: SH }), T('YAKINDA', 'Syne', 8, { w: 800, gap: -0.8, p: 'acc', sh: SH }), T('Takipte kalın', 'Syne', 3, { w: 500, tr: 300, gap: 1, up: true, sh: SH })]);
S('duyuru', 'tarih', 'Tarihli duyuru', [T('15', 'Bodoni Moda', 18, { w: 700, sh: SH }), T('HAZİRAN\nCUMARTESİ', 'Jost', 4, { w: 600, lh: 1.15, tr: 150, al: 'left', j: true, jg: 1.2, va: 'mid', sh: SH }), T('Büyük açılışımıza davetlisiniz', 'Jost', 3.2, { gap: 0.6, sh: SH })]);
S('duyuru', 'tasindik', 'Taşındık', [T('Taşındık', 'Pacifico', 11, { sh: SH }), T('YENİ ADRESİMİZ', 'Montserrat', 3, { w: 800, tr: 250, gap: 0.6, p: 'acc', sh: SH }), T('Cumhuriyet Cad. No: 00', 'Montserrat', 3.4, { w: 500, gap: 0.4, sh: SH })]);
S('duyuru', 'tatil', 'Tatil duyurusu', [T('BAYRAM TATİLİ', 'Oswald', 7, { w: 600, tr: 40, sh: SH }), T('1 – 4 Nisan arası kapalıyız', 'Lato', 3.4, { w: 700, gap: 0.6, p: 'onMain' }), B(1, 'box', { p: 'main', px: 0.7, py: 0.35, r: 0.2 })]);
S('duyuru', 'etkinlik', 'Etkinlik', [T('CANLI MÜZİK', 'Monoton', 7, { p: 'acc', fx: [['glow', { size: 1.4, opacity: 70, color: 'acc' }]] }), T('Her cuma 21.00', 'Righteous', 4.4, { gap: 0.6, p: 'light' })]);
S('duyuru', 'is-ilani', 'Ekibimize katıl', [T('EKİBİMİZE', 'Archivo Black', 6, { sh: SH }), T('KATIL', 'Archivo Black', 12, { gap: -0.4, p: 'acc', sh: SH }), T('Satış danışmanı arıyoruz', 'Archivo', 3.4, { w: 600, gap: 0.4, sh: SH })]);
S('duyuru', 'onemli', 'Önemli duyuru', [T('ÖNEMLİ', 'Rubik', 3.4, { w: 800, tr: 250, p: 'onAcc' }), B(0, 'box', { p: 'acc', px: 0.8, py: 0.3 }), T('DUYURU', 'Rubik', 10, { w: 900, gap: 0.6, sh: SH }), T('Detaylar açıklamada', 'Rubik', 3, { gap: 0.4, sh: SH })]);
S('duyuru', 'yeni-urun', 'Yeni ürün', [T('new', 'Mea Culpa', 9, { p: 'acc', sh: SH }), T('YENİ ÜRÜN', 'Unbounded', 7, { w: 700, gap: -1.6, sh: SH }), T('Raflarda yerini aldı', 'Figtree', 3.2, { gap: 0.6, sh: SH })]);
S('duyuru', 'cekilis', 'Çekiliş', [T('ÇEKİLİŞ', 'Bangers', 13, { p: 'yellow', s: ['deep', 0.07], sh: SHS, tr: 40 }), T('Takip et · Beğen · 2 arkadaşını etiketle', 'Nunito', 3, { w: 800, gap: 0.8, sh: SH })]);
S('duyuru', 'webinar', 'Canlı yayın', [T('● CANLI', 'Inter', 3, { w: 800, tr: 150, p: 'onMain' }), B(0, 'box', { p: 'red', px: 0.6, py: 0.3, r: 0.25 }), T('Ev alırken 10 püf noktası', 'Inter', 6, { w: 800, gap: 1, sh: SH }), T('Perşembe 20.30 · Instagram', 'Inter', 3, { gap: 0.4, sh: SH })]);
S('duyuru', 'yildonumu', 'Yıl dönümü', [T('10', 'Abril Fatface', 22, { p: 'gold', sh: SH }), T('YIL', 'Cinzel', 5, { w: 700, tr: 300, gap: -1, sh: SH }), T('Birlikte nice yıllara', 'Parisienne', 6, { gap: 0.2, sh: SH })]);
S('duyuru', 'calisma-saati', 'Çalışma saatleri', [T('ÇALIŞMA SAATLERİ', 'Barlow Condensed', 4.4, { w: 700, tr: 120, sh: SH }), B(0, 'under', { p: 'acc', t: 0.35, fr: 0.3, gp: 0.6 }), T('Hafta içi 09.00 – 19.00\nCumartesi 10.00 – 17.00', 'Barlow', 4, { w: 500, lh: 1.4, gap: 1.2, sh: SH })]);
S('duyuru', 'kapali', 'Bugün kapalıyız', [T('Bugün', 'Yellowtail', 7, { sh: SH }), T('KAPALIYIZ', 'League Gothic', 14, { gap: -1, tr: 40, sh: SH }), T('Yarın 09.00\'da görüşmek üzere', 'Barlow', 3.2, { gap: 0.4, sh: SH })]);

// ——— Yemek, kafe ———
S('yemek', 'gunun', 'Günün lezzeti', [T('Günün', 'Lobster', 7, { p: 'acc', sh: SH }), T('LEZZETİ', 'Alfa Slab One', 10, { gap: -1, sh: SH }), T('Fırından yeni çıktı', 'Raleway', 3.2, { w: 600, gap: 0.6, sh: SH })]);
S('yemek', 'kahve', 'Kahve molası', [T('kahve', 'Pacifico', 10, { sh: SH }), T('MOLASI', 'Josefin Sans', 5, { w: 700, tr: 400, gap: -0.6, sh: SH }), T('İkinci kahve bizden', 'Josefin Sans', 3, { gap: 0.6, p: 'acc', sh: SH })]);
S('yemek', 'menu-baslik', 'Menü başlığı', [T('MENÜ', 'Playfair Display', 12, { w: 700, tr: 200, sh: SH }), B(0, 'lines', { p: 'acc', t: 0.2, len: 6, gp: 1.6 }), T('akşam yemeği', 'Italianno', 7, { gap: -1, p: 'acc', sh: SH })]);
S('yemek', 'kahvalti', 'Serpme kahvaltı', [T('Serpme', 'Courgette', 7, { sh: SH }), T('KAHVALTI', 'Anton', 13, { gap: -0.6, tr: 40, sh: SH }), T('Hafta sonu 08.00 – 14.00', 'Montserrat', 3, { w: 600, gap: 0.4, p: 'onAcc' }), B(2, 'box', { p: 'acc', px: 0.6, py: 0.3, r: 0.5 })]);
S('yemek', 'sef', 'Şefin önerisi', [T('ŞEFİN', 'Cinzel', 4, { w: 700, tr: 400, sh: SH }), T('Önerisi', 'Great Vibes', 12, { gap: -1.4, p: 'acc', sh: SH }), T('Fırında kuzu incik, taze otlar', 'Lora', 3.2, { it: true, gap: 0.2, sh: SH })]);
S('yemek', 'tatli', 'Tatlı', [T('TATLI', 'Shrikhand', 12, { p: 'light', s: ['main', 0.06], fx: [['longShadow', { angle: 45, length: 1, opacity: 100, color: 'main' }]] }), T('KRİZİ', 'Shrikhand', 8, { gap: -0.4, p: 'acc', fx: [['longShadow', { angle: 45, length: 0.8, opacity: 100, color: 'deep' }]] })]);
S('yemek', 'paket', 'Paket servis', [T('PAKET SERVİS', 'Oswald', 6, { w: 700, tr: 80, sh: SH }), T('0 (2xx) xxx xx xx', 'Oswald', 8, { w: 500, gap: 0.6, p: 'acc', sh: SH }), T('Sıcak sıcak kapında', 'Caveat', 5, { w: 700, gap: 0.2, sh: SH })]);
S('yemek', 'pizza', 'Büyük boy fırsatı', [T('BÜYÜK BOY', 'Bowlby One SC', 7, { p: 'yellow', sh: SHS }), T('2 AL 1 ÖDE', 'Bowlby One SC', 10, { gap: 0, sh: SHS }), T('Salı ve çarşamba', 'Nunito', 3.4, { w: 800, gap: 0.6, sh: SH })]);
S('yemek', 'organik', 'Doğal ürün', [T('%100', 'Baloo 2', 7, { w: 800, p: 'acc', sh: SH }), T('doğal', 'Sacramento', 13, { gap: -2.6, sh: SH }), T('Katkısız · Köyden sofranıza', 'Quicksand', 3, { w: 600, gap: 1.4, sh: SH })]);
S('yemek', 'happy', 'Mutlu saatler', [T('MUTLU', 'Righteous', 7, { p: 'light', fx: [['glow', { size: 1.4, opacity: 80, color: 'acc' }]] }), T('SAATLER', 'Righteous', 7, { gap: 0, p: 'acc', fx: [['glow', { size: 1.4, opacity: 80, color: 'acc' }]] }), T('17.00 – 19.00 tüm içecekler %30', 'Rubik', 3, { w: 500, gap: 1, p: 'light' })]);
S('yemek', 'yeni-menu', 'Yeni menü', [T('YENİ', 'Montserrat', 3, { w: 800, tr: 300, p: 'onMain' }), B(0, 'box', { p: 'main', px: 0.7, py: 0.3 }), T('Yaz Menümüz', 'Playfair Display', 10, { w: 700, it: true, gap: 0.8, sh: SH }), T('Hafif, taze ve renkli', 'Raleway', 3.2, { w: 500, gap: 0.2, sh: SH })]);
S('yemek', 'rezervasyon', 'Rezervasyon', [T('Rezervasyon için', 'Lora', 3.6, { it: true, sh: SH }), T('0 (2xx) xxx xx xx', 'Lora', 6, { w: 700, gap: 0.2, sh: SH }), B(1, 'frame', { p: 'light', t: 0.2, px: 0.6, py: 0.35 })]);
S('yemek', 'el-yapimi', 'El yapımı', [T('el yapımı', 'Caveat', 8, { w: 700, rot: -5, sh: SH }), T('EV MAKARNASI', 'Fjalla One', 8, { gap: -0.6, tr: 40, sh: SH })]);
S('yemek', 'tavsiye', 'Müdavim tavsiyesi', [T('Müdavimlerin', 'Kalam', 5, { w: 700, sh: SH }), T('FAVORİSİ', 'Changa', 10, { w: 800, gap: -0.6, p: 'acc', sh: SH }), T('★★★★★', 'Inter', 3.6, { gap: 0.4, p: 'yellow', sh: SH })]);

// ——— Moda, güzellik ———
S('moda', 'koleksiyon', 'Yeni koleksiyon', [T('NEW', 'Bodoni Moda', 4, { w: 500, tr: 600, sh: SH }), T('Collection', 'Bodoni Moda', 12, { it: true, w: 500, gap: -0.4, sh: SH }), T('Sonbahar · Kış 2026', 'Jost', 3, { tr: 300, gap: 0.6, sh: SH })]);
S('moda', 'butik', 'Butik', [T('butik', 'Allison', 14, { sh: SH }), T('ŞIKLIĞIN ADRESİ', 'Josefin Sans', 3.6, { w: 600, tr: 300, gap: -2.2, sh: SH })]);
S('moda', 'randevu', 'Randevu al', [T('Randevunuzu', 'Parisienne', 7, { sh: SH }), T('ŞİMDİ ALIN', 'Montserrat', 5, { w: 700, tr: 200, gap: -0.4, p: 'onAcc' }), B(1, 'box', { p: 'acc', px: 0.6, py: 0.3, r: 0.5 })]);
S('moda', 'guzellik', 'Güzellik salonu', [T('Işıltını', 'Ephesis', 10, { p: 'acc', sh: SH }), T('KEŞFET', 'Cormorant Garamond', 9, { w: 600, tr: 300, gap: -1.6, sh: SH }), T('Cilt bakımı · Makyaj · Saç tasarımı', 'Manrope', 2.8, { tr: 100, gap: 0.6, sh: SH })]);
S('moda', 'trend', 'Trend', [T('TREND', 'Syne', 12, { w: 800, sh: SH }), T('alarmı', 'Corinthia', 12, { gap: -4.2, p: 'acc', rot: -6, sh: SH })]);
S('moda', 'stil', 'Stil önerisi', [T('STİL', 'Six Caps', 22, { tr: 60, sh: SH }), T('önerisi', 'Ms Madi', 9, { j: true, jg: 0.8, va: 'mid', p: 'acc', sh: SH })]);
S('moda', 'indirim-moda', 'Moda indirimi', [T('SALE', 'Bodoni Moda', 14, { w: 700, tr: 100, sh: SH }), B(0, 'over', { p: 'light', t: 0.2, fr: 1, gp: 0.6 }), B(0, 'under', { p: 'light', t: 0.2, fr: 1, gp: 0.6 }), T('Seçili ürünlerde %50\'ye varan', 'Jost', 3, { tr: 100, gap: 1.2, sh: SH })]);
S('moda', 'kombin', 'Günün kombini', [T('GÜNÜN', 'Antonio', 5, { w: 600, tr: 300, sh: SH }), T('kombini', 'Lavishly Yours', 13, { gap: -2.6, p: 'acc', sh: SH })]);
S('moda', 'nail', 'Tırnak tasarımı', [T('nail', 'Sassy Frass', 13, { p: 'acc', sh: SH }), T('ART STUDIO', 'Poppins', 4, { w: 600, tr: 400, gap: -2.4, sh: SH })]);
S('moda', 'gelinlik', 'Gelin', [T('Gelin', 'Pinyon Script', 14, { sh: SH }), T('KOLEKSİYONU', 'Cormorant', 4, { w: 600, tr: 500, gap: -1.6, sh: SH }), B(1, 'lines', { p: 'gold', t: 0.15, len: 5, gp: 1.4 })]);
S('moda', 'sac', 'Saç bakımı', [T('Saçların', 'Kaushan Script', 7, { sh: SH }), T('BAYRAM ETSİN', 'Kanit', 8, { w: 800, gap: -0.6, p: 'acc', sh: SH }), T('Keratin bakımında %20 indirim', 'Kanit', 3, { gap: 0.6, sh: SH })]);
S('moda', 'once-sonra', 'Önce ve sonra', [T('ÖNCE', 'Montserrat', 4.6, { w: 800, tr: 200, p: 'onMain' }), B(0, 'box', { p: 'main', px: 0.6, py: 0.3 }), T('→', 'Montserrat', 6, { w: 800, j: true, jg: 2, va: 'mid', sh: SH }), T('SONRA', 'Montserrat', 4.6, { w: 800, tr: 200, p: 'onAcc', j: true, jg: 2 }), B(2, 'box', { p: 'acc', px: 0.6, py: 0.3 })]);
S('moda', 'parfum', 'Parfüm', [T('Eau de', 'Italianno', 7, { p: 'gold', sh: SH }), T('PARFUM', 'Gilda Display', 10, { tr: 300, gap: -1, sh: SH })]);
S('moda', 'yeni-sezon-m', 'Yeni sezon geldi', [T('YENİ SEZON', 'Outfit', 7, { w: 800, tr: 60, p: 'black' }), B(0, 'box', { p: 'light', px: 0.4, py: 0.12 }), T('GELDİ', 'Outfit', 7, { w: 800, tr: 60, gap: 0.2, p: 'light' }), B(2 - 1, 'box', { p: 'black', px: 0.4, py: 0.12 })]);

// ——— Araç, galeri ———
S('arac', 'satilik-arac', 'Satılık araç', [T('SATILIK', 'Big Shoulders Display', 5, { w: 800, tr: 300, p: 'acc', sh: SH }), T('2021 SEDAN', 'Big Shoulders Display', 12, { w: 800, gap: -0.4, sh: SH }), T('48.000 km · Otomatik · Dizel', 'Barlow Condensed', 4, { w: 500, tr: 80, gap: 0.4, sh: SH })]);
S('arac', 'hatasiz', 'Hatasız boyasız', [T('HATASIZ', 'Teko', 10, { w: 600, tr: 60, sh: SH }), T('BOYASIZ', 'Teko', 10, { w: 600, tr: 60, gap: -1.2, p: 'acc', sh: SH }), T('Ekspertiz raporu hazır', 'Barlow', 3.2, { gap: 0.6, sh: SH })]);
S('arac', 'servis', 'Servis kampanyası', [T('PERİYODİK BAKIM', 'Chakra Petch', 6, { w: 700, sh: SH }), T('%25 İNDİRİM', 'Chakra Petch', 5, { w: 700, gap: 0.8, p: 'onAcc' }), B(1, 'box', { p: 'acc', px: 0.5, py: 0.25 })]);
S('arac', 'hiz', 'Hız', [T('GÜÇ', 'Russo One', 12, { it: true, p: 'light', fx: [['longShadow', { angle: 160, length: 2.5, opacity: 50, color: 'main' }]] }), T('VE KONFOR', 'Russo One', 5, { gap: 0, it: true, tr: 100, sh: SH })]);
S('arac', 'galeri', 'Galeri adı', [T('OTO', 'Oxanium', 4, { w: 700, tr: 600, p: 'acc', sh: SH }), T('GALERİ', 'Oxanium', 12, { w: 800, gap: -0.6, tr: 100, sh: SH }), B(1, 'under', { p: 'acc', t: 0.4, fr: 1, gp: 0.4 })]);
S('arac', 'takas-arac', 'Takasa açık', [T('TAKASA', 'Mohave', 9, { w: 700, sh: SH }), T('AÇIK', 'Mohave', 9, { w: 700, j: true, jg: 1.2, p: 'onAcc' }), B(1, 'box', { p: 'acc', px: 0.3, py: 0.05 })]);
S('arac', 'kiralama', 'Araç kiralama', [T('Günlük', 'Yellowtail', 7, { p: 'acc', sh: SH }), T('1.250 TL', 'Bebas Neue', 14, { gap: -1, sh: SH }), T('Sigorta dahil · Sınırsız km', 'Barlow', 3, { gap: 0.4, sh: SH })]);
S('arac', 'lastik', 'Lastik değişimi', [T('KIŞ LASTİĞİ', 'Exo 2', 7, { w: 800, it: true, sh: SH }), T('ZAMANI GELDİ', 'Exo 2', 4, { w: 700, tr: 200, gap: 0.6, p: 'onMain' }), B(1, 'box', { p: 'main', px: 0.6, py: 0.3, rot: -2 })]);
S('arac', 'teknik', 'Teknik bilgi', [T('MOTOR', 'Rajdhani', 3, { w: 700, tr: 300, p: 'acc', sh: SH }), T('1.6 TURBO', 'Rajdhani', 8, { w: 700, j: true, jg: 1.4, va: 'mid', sh: SH }), T('GÜÇ', 'Rajdhani', 3, { w: 700, tr: 300, gap: 0.4, p: 'acc', sh: SH }), T('180 HP', 'Rajdhani', 8, { w: 700, j: true, jg: 1.4, va: 'mid', sh: SH })], { al: 'left' });
S('arac', 'yeni-gelen', 'Yeni gelen', [T('YENİ GELDİ', 'Audiowide', 6, { p: 'light', fx: [['glow', { size: 1.4, opacity: 70, color: 'main' }]] }), T('Showroomda sizi bekliyor', 'Sora', 3.2, { gap: 0.8, sh: SH })]);
S('arac', 'ekspertiz', 'Ekspertiz', [T('✓', 'Inter', 6, { w: 800, p: 'onMain' }), B(0, 'dot', { p: 'main', px: 0.3 }), T('EKSPERTİZ\nGARANTİLİ', 'Barlow Condensed', 5, { w: 700, lh: 1, al: 'left', j: true, jg: 1.6, va: 'mid', sh: SH })]);
S('arac', 'sifir', 'Sıfır km', [T('0', 'Michroma', 16, { p: 'acc', sh: SH }), T('KM', 'Michroma', 6, { j: true, jg: 0.8, sh: SH }), T('Galeriden ilk sahibine', 'Sora', 3, { gap: 0.6, sh: SH })]);

// ——— Özel gün, tebrik ———
S('tebrik', 'iyi-bayramlar', 'Bayram tebriği', [T('İyi', 'Great Vibes', 9, { p: 'gold', sh: SH }), T('BAYRAMLAR', 'Cinzel', 8, { w: 700, tr: 150, gap: -1.4, sh: SH }), T('Sevdiklerinizle huzurlu bir bayram dileriz', 'Lora', 3, { it: true, gap: 0.8, sh: SH })]);
S('tebrik', 'yeni-yil', 'Mutlu yıllar', [T('Mutlu', 'Arizonia', 9, { p: 'gold', sh: SH }), T('YILLAR', 'Marcellus', 10, { tr: 300, gap: -1.6, sh: SH }), T('2027', 'Marcellus', 4, { tr: 600, gap: 0.4, p: 'gold', sh: SH }), B(2, 'lines', { p: 'gold', t: 0.15, len: 6, gp: 1.4 })]);
S('tebrik', 'anneler', 'Anneler günü', [T('Anneler Günün', 'Dancing Script', 8, { w: 700, sh: SH }), T('KUTLU OLSUN', 'Quicksand', 4, { w: 700, tr: 300, gap: 0.2, sh: SH }), T('♥', 'Inter', 4, { gap: 0.4, p: 'acc', sh: SH })]);
S('tebrik', 'babalar', 'Babalar günü', [T('Babalar Günü', 'Bad Script', 7, { sh: SH }), T('KAHRAMANIMIZA', 'Archivo Black', 6, { gap: 0, sh: SH }), T('Sonsuz sevgiyle', 'Archivo', 3, { w: 500, gap: 0.4, sh: SH })]);
S('tebrik', 'ogretmen', 'Öğretmenler günü', [T('24 Kasım', 'Patrick Hand', 6, { p: 'acc', sh: SH }), T('ÖĞRETMENLER GÜNÜ', 'Nunito', 6, { w: 900, gap: 0, sh: SH }), T('Emeğinize teşekkürler', 'Nunito', 3.2, { w: 600, gap: 0.4, sh: SH })]);
S('tebrik', 'cumhuriyet', 'Cumhuriyet bayramı', [T('29 EKİM', 'Bebas Neue', 6, { tr: 200, p: 'onMain' }), B(0, 'box', { p: 'red', px: 0.6, py: 0.15 }), T('CUMHURİYET BAYRAMI', 'Bebas Neue', 10, { gap: 0.6, tr: 30, sh: SH }), T('Kutlu olsun', 'Parisienne', 6, { gap: -0.4, sh: SH })]);
S('tebrik', 'dogum-gunu', 'Doğum günü', [T('İyi ki', 'Sacramento', 9, { sh: SH }), T('DOĞDUN', 'Grandstander', 10, { w: 800, gap: -1.4, p: 'acc', sh: SH }), T('Nice mutlu yaşlara', 'Grandstander', 3.2, { w: 600, gap: 0.4, sh: SH })]);
S('tebrik', 'kadinlar', 'Kadınlar günü', [T('8 MART', 'Outfit', 4, { w: 800, tr: 400, p: 'acc', sh: SH }), T('Dünya Kadınlar Günü', 'DM Serif Display', 9, { gap: 0.2, sh: SH }), T('Güçlü kadınlara', 'Ms Madi', 7, { gap: -0.6, sh: SH })]);
S('tebrik', 'tesekkur', 'Teşekkürler', [T('Teşekkürler', 'Allura', 12, { sh: SH }), T('10.000 TAKİPÇİ', 'Montserrat', 4, { w: 800, tr: 200, gap: -0.6, p: 'onAcc' }), B(1, 'box', { p: 'acc', px: 0.6, py: 0.3, r: 0.5 })]);
S('tebrik', 'ramazan', 'Ramazan', [T('Hoş geldin', 'Imperial Script', 8, { p: 'gold', sh: SH }), T('ON BİR AYIN SULTANI', 'Cormorant Garamond', 5, { w: 600, tr: 200, gap: -0.8, sh: SH }), T('Hayırlı Ramazanlar', 'Cormorant Garamond', 3.6, { it: true, gap: 0.4, sh: SH })]);
S('tebrik', 'kandil', 'Kandil', [T('Kandiliniz', 'Corinthia', 12, { p: 'gold', sh: SH }), T('MÜBAREK OLSUN', 'Marcellus', 4, { tr: 300, gap: -1.4, sh: SH })]);
S('tebrik', 'sevgililer', 'Sevgililer günü', [T('love', 'WindSong', 12, { p: 'acc', sh: SH }), T('14 ŞUBAT', 'Jost', 4, { w: 600, tr: 500, gap: -1, sh: SH }), T('Sevgilerin en güzeline', 'Jost', 3, { gap: 0.4, sh: SH })]);
S('tebrik', 'gecmis-olsun', 'Geçmiş olsun', [T('Geçmiş Olsun', 'Courgette', 8, { sh: SH }), T('Yanınızdayız', 'Lato', 3.6, { w: 700, tr: 200, gap: 0.6, up: true, sh: SH })]);
S('tebrik', 'tebrikler', 'Tebrikler', [T('TEBRİKLER', 'Unbounded', 8, { w: 800, p: 'yellow', sh: SH }), T('Yeni evinizde mutluluklar dileriz', 'Figtree', 3.4, { w: 500, gap: 0.8, sh: SH })]);

// ——— Alıntı, yorum ———
S('alinti', 'tirnak', 'Büyük tırnaklı alıntı', [T('“', 'Playfair Display', 16, { w: 700, p: 'acc', sh: SH }), T('Hayalimizdeki evi\nbir haftada bulduk.', 'Playfair Display', 6, { it: true, lh: 1.2, gap: -6, sh: SH }), T('— Ayşe & Mehmet', 'Inter', 3.2, { w: 600, gap: 1, sh: SH })]);
S('alinti', 'yildizli', 'Yıldızlı yorum', [T('★★★★★', 'Inter', 4.4, { p: 'yellow', tr: 100, sh: SH }), T('"Hızlı, güler yüzlü ve dürüst."', 'Lora', 5, { it: true, gap: 0.6, sh: SH }), T('Google yorumu', 'Inter', 2.8, { w: 600, tr: 150, gap: 0.6, up: true, sh: SH })]);
S('alinti', 'kart-yorum', 'Kartta yorum', [T('MÜŞTERİMİZ DİYOR Kİ', 'DM Sans', 2.6, { w: 700, tr: 200, p: 'main' }), T('Her detayı düşünmüşler.\nGönül rahatlığıyla tavsiye ederim.', 'DM Serif Display', 4.6, { lh: 1.25, gap: 0.8, p: 'black' }), T('Can Y. · Ev sahibi', 'DM Sans', 2.8, { w: 600, gap: 1, p: 'black', op: 0.7 }), B('all', 'box', { p: 'light', px: 3.2, py: 2.6, r: 0.06 })]);
S('alinti', 'soz', 'Günün sözü', [T('günün sözü', 'Caveat', 5.4, { w: 700, p: 'acc', sh: SH }), T('Ev, kalbin\nolduğu yerdir.', 'Fraunces', 8, { w: 600, lh: 1.05, gap: 0.4, sh: SH })]);
S('alinti', 'ince', 'İnce alıntı', [T('"Az, çoktur."', 'Cormorant Garamond', 9, { it: true, w: 500, sh: SH }), B(0, 'under', { p: 'light', t: 0.15, fr: 0.2, gp: 1 }), T('MİMARİ ÜZERİNE', 'Manrope', 2.6, { w: 600, tr: 400, gap: 1.6, sh: SH })]);
S('alinti', 'motivasyon', 'Motivasyon', [T('BUGÜN', 'Anton', 9, { tr: 60, sh: SH }), T('başla', 'Mea Culpa', 14, { gap: -4, p: 'acc', rot: -5, sh: SH })]);
S('alinti', 'yan-cizgi', 'Kenar çizgili alıntı', [T('Satın aldığımız her şey\nbir hikâyenin parçası.', 'Lora', 5.4, { it: true, lh: 1.25, al: 'left', sh: SH }), T('— Kurucumuz', 'Lora', 3, { gap: 0.8, al: 'left', op: 0.85, sh: SH })], { al: 'left' });
S('alinti', 'sayi', 'Sayılarla biz', [T('1.200+', 'Montserrat', 11, { w: 800, p: 'acc', sh: SH }), T('MUTLU AİLE', 'Montserrat', 3.6, { w: 700, tr: 300, gap: 0, sh: SH })]);
S('alinti', 'neden', 'Neden biz', [T('NEDEN', 'Oswald', 4, { w: 500, tr: 300, sh: SH }), T('BİZ?', 'Oswald', 14, { w: 700, gap: 0.6, p: 'acc', sh: SH }), T('Şeffaf süreç · Hızlı satış · Profesyonel çekim', 'Barlow', 3, { gap: 0.4, sh: SH })]);
S('alinti', 'ipucu', 'İpucu', [T('İPUCU', 'Space Grotesk', 3, { w: 700, tr: 250, p: 'onAcc' }), B(0, 'box', { p: 'acc', px: 0.7, py: 0.3, r: 0.3 }), T('Evi göstermeden önce\nperdeleri sonuna kadar açın.', 'Space Grotesk', 4.6, { w: 500, lh: 1.25, gap: 1, sh: SH })]);

// ——— Çağrı, sosyal ———
S('cagri', 'takip', 'Takip et', [T('TAKİP ET', 'Montserrat', 4.6, { w: 800, tr: 200, p: 'onMain' }), B(0, 'box', { p: 'main', px: 0.8, py: 0.4, r: 0.5 }), T('@hesapadi', 'Montserrat', 4, { w: 600, gap: 1, sh: SH })]);
S('cagri', 'dm', 'DM at', [T('Detaylar için', 'Caveat', 6, { w: 700, sh: SH }), T('DM', 'Archivo Black', 10, { gap: -0.6, p: 'onAcc' }), B(1, 'box', { p: 'acc', px: 0.35, py: 0.08, r: 0.15 })]);
S('cagri', 'ara', 'Hemen ara', [T('HEMEN ARA', 'Oswald', 5, { w: 700, tr: 150, sh: SH }), T('0 (5xx) xxx xx xx', 'Oswald', 8, { w: 500, gap: 0.2, p: 'acc', sh: SH })]);
S('cagri', 'kaydir', 'Kaydır', [T('KAYDIR', 'Inter', 3.6, { w: 800, tr: 300, sh: SH }), T('→', 'Inter', 6, { w: 400, j: true, jg: 1.4, va: 'mid', sh: SH })]);
S('cagri', 'kaydet', 'Kaydet', [T('Bu gönderiyi', 'Kalam', 5, { w: 700, sh: SH }), T('KAYDET', 'Rubik', 9, { w: 900, gap: -0.6, p: 'acc', sh: SH }), T('İhtiyacın olduğunda kaybolmasın', 'Rubik', 3, { gap: 0.2, sh: SH })]);
S('cagri', 'link', 'Bağlantı profilde', [T('Bağlantı profilde', 'Figtree', 4, { w: 700, p: 'onMain' }), B(0, 'box', { p: 'main', px: 0.7, py: 0.4, r: 0.5 }), T('↑', 'Figtree', 4, { w: 700, j: true, jg: 1.2, va: 'mid', p: 'onMain' })]);
S('cagri', 'yorum', 'Yorumlara yaz', [T('Sence hangisi?', 'Poppins', 6, { w: 800, sh: SH }), T('A mı, B mi? Yorumlara yaz', 'Poppins', 3.4, { w: 500, gap: 0.4, sh: SH })]);
S('cagri', 'whatsapp', 'WhatsApp hattı', [T('WhatsApp', 'Montserrat', 3.6, { w: 700, p: 'onMain' }), B(0, 'box', { p: '#25a35a', px: 0.6, py: 0.3, r: 0.5 }), T('0 (5xx) xxx xx xx', 'Montserrat', 5, { w: 700, j: true, jg: 1.6, va: 'mid', sh: SH })]);
S('cagri', 'etiketle', 'Arkadaşını etiketle', [T('Bunu görmesi gereken', 'Nunito', 3.6, { w: 700, sh: SH }), T('ARKADAŞINI ETİKETLE', 'Nunito', 5.4, { w: 900, gap: 0.2, p: 'acc', sh: SH })]);
S('cagri', 'yeni-video', 'Yeni video', [T('▶', 'Inter', 5, { p: 'onMain' }), B(0, 'dot', { p: 'red', px: 0.5 }), T('YENİ VİDEO\nYAYINDA', 'Bebas Neue', 6, { lh: 1, al: 'left', j: true, jg: 1.6, va: 'mid', sh: SH })]);
S('cagri', 'web', 'Web adresi', [T('www.siteadi.com', 'Manrope', 4, { w: 700, tr: 50, sh: SH }), B(0, 'under', { p: 'acc', t: 0.3, fr: 1, gp: 0.4 })]);
S('cagri', 'bilgi', 'Bilgi ve randevu', [T('BİLGİ VE RANDEVU', 'Barlow', 3, { w: 700, tr: 250, sh: SH }), T('0 (2xx) xxx xx xx', 'Barlow', 6, { w: 700, gap: 0.4, p: 'onMain' }), B(1, 'box', { p: 'main', px: 0.5, py: 0.2 }), T('Pazartesi – Cumartesi 09.00 – 19.00', 'Barlow', 2.8, { gap: 0.8, sh: SH })]);

// ——— Efektli yazı ———
S('efekt', 'neon-pembe', 'Neon', [T('neon', 'Pacifico', 14, { p: 'light', fx: [['glow', { size: 2.6, opacity: 95, color: '#ff4fd8' }], ['innerGlow', { size: 0.4, opacity: 60, color: '#ff4fd8' }]] })], { color: '#ff4fd8' });
S('efekt', 'neon-marka', 'Marka renkli neon', [T('AÇIĞIZ', 'Monoton', 10, { p: 'light', fx: [['glow', { size: 2.4, opacity: 95, color: 'main' }]] }), T('gece yarısına kadar', 'Sacramento', 7, { gap: 0, p: 'light', fx: [['glow', { size: 1.6, opacity: 80, color: 'acc' }]] })]);
S('efekt', 'kontur', 'Sadece kontur', [T('ÖZGÜR', 'Anton', 18, { p: OUT, s: ['light', 0.025] }), T('ruh', 'Mea Culpa', 12, { gap: -6, p: 'acc', sh: SH })]);
S('efekt', 'kontur-dolu', 'Kontur + dolu tekrar', [T('YAZ', 'Archivo Black', 13, { p: OUT, s: ['light', 0.03] }), T('YAZ', 'Archivo Black', 13, { gap: -6.4, p: OUT, s: ['light', 0.03] }), T('YAZ', 'Archivo Black', 13, { gap: -6.4, p: 'acc' })]);
S('efekt', 'gecis', 'Renk geçişli', [T('GÜN BATIMI', 'Montserrat', 10, { w: 900, g: ['acc', 'main', 0] }), T('Kumsal partisi · Cumartesi', 'Montserrat', 3.2, { w: 500, gap: 0.6, sh: SH })]);
S('efekt', 'altin', 'Altın yazı', [T('GOLD', 'Cinzel', 14, { w: 800, g: ['#f7e3a1', '#a77b2c', 90], sh: ['black', 0.2, 0.05, 0, 0.5] }), T('premium üyelik', 'Pinyon Script', 7, { gap: -1, p: 'gold', sh: SH })]);
S('efekt', 'uzun-golge', 'Uzun gölge', [T('DÜZ', 'Rubik Mono One', 12, { p: 'light', fx: [['longShadow', { angle: 45, length: 3, opacity: 45, color: 'black' }]] }), T('tasarım', 'Rubik', 4, { w: 700, tr: 300, gap: 1, p: 'light' })]);
S('efekt', '3d', 'Üç boyutlu', [T('3D', 'Rammetto One', 16, { p: 'yellow', s: ['deep', 0.03], fx: [['longShadow', { angle: 60, length: 1.6, opacity: 100, color: 'deep' }]] }), T('BOYUT KAZAN', 'Rammetto One', 4, { gap: 1.2, p: 'light', s: ['deep', 0.08] })]);
S('efekt', 'kavisli', 'Kavisli başlık', [T('ŞEHRİN EN İYİ KAHVESİ', 'Josefin Sans', 4.4, { w: 700, tr: 200, cv: 45, sh: SH }), T('Barista', 'Great Vibes', 12, { gap: 0, p: 'acc', sh: SH })]);
S('efekt', 'kavisli-alt', 'Gülümseyen kavis', [T('Mutluluk', 'Pacifico', 10, { sh: SH }), T('BURADA BAŞLAR', 'Quicksand', 4, { w: 700, tr: 300, cv: -45, gap: 0.2, sh: SH })]);
S('efekt', 'cikartma', 'Çıkartma yazı', [T('HELLO!', 'Luckiest Guy', 13, { p: 'acc', s: ['light', 0.1], fx: [['drop', { dy: 0.4, blur: 0.8, opacity: 35 }]] })]);
S('efekt', 'cift-kontur', 'Çift kontur', [T('PARTİ', 'Bungee', 12, { p: 'yellow', fx: [['stroke', { width: 0.05, color: 'deep', width2: 0.05, color2: 'light' }]] })]);
S('efekt', 'golgeli', 'Yumuşak gölge', [T('Sakin', 'Fraunces', 14, { w: 600, it: true, sh: ['black', 0.4, 0.1, 0, 0.6] }), T('HAFTA SONU', 'Manrope', 3.6, { w: 600, tr: 400, gap: 0.2, sh: SH })]);
S('efekt', 'eko', 'Yankı', [T('RİTİM', 'League Gothic', 16, { p: OUT, s: ['acc', 0.02], op: 0.6 }), T('RİTİM', 'League Gothic', 16, { gap: -15.6, p: 'light', sh: SH })]);
S('efekt', 'krom', 'Krom', [T('METAL', 'Michroma', 10, { g: ['#ffffff', '#6d7682', 90], s: ['#2b2f36', 0.03], sh: SH })]);
S('efekt', 'gokkusagi', 'Renkli yazı', [T('ÇOCUK', 'Baloo 2', 12, { w: 800, g: ['#ff7a1a', '#7b3fe4', 0], s: ['light', 0.06], sh: SH }), T('ATÖLYESİ', 'Baloo 2', 6, { w: 800, gap: -0.6, p: 'light', s: ['#7b3fe4', 0.06] })]);
S('efekt', 'damga', 'Damga', [T('ONAYLI', 'Saira Stencil One', 9, { p: 'red', rot: -10, op: 0.9 }), B(0, 'frame', { p: 'red', t: 0.6, px: 0.35, py: 0.2, r: 0.1, rot: -10, op: 0.9 })]);
S('efekt', 'cam-yazi', 'Buzlu cam yazı', [T('SERİN', 'Comfortaa', 11, { w: 700, p: 'light', op: 0.9, fx: [['glow', { size: 1.2, opacity: 50, color: 'light' }]] }), T('lezzetler', 'Allura', 7, { gap: -0.8, p: 'light' }), B('all', 'box', { p: 'light', op: 0.18, px: 3, py: 2, r: 0.2, st: ['light', 0.12] })]);

export const TEXT_SET_DATA = D;
