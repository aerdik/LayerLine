// Cümle bankası: sektöre göre hazır başlık, slogan, özellik, çağrı ve kapanış cümleleri.
// Kullanıcı kendi cümlelerini de ekler (kv 'phraseBank', hesapla eşitlenir).
import { normTR } from './util.js';

export const PHRASE_KINDS = [
  { id: 'baslik', label: 'Başlık' },
  { id: 'slogan', label: 'Slogan' },
  { id: 'ozellik', label: 'Özellik' },
  { id: 'cagri', label: 'Çağrı' },
  { id: 'kapanis', label: 'Kapanış' },
];

const P = (sector, kind, list) => list.map(text => ({ sector, kind, text }));

export const PHRASES = [
  // ——— Emlak ———
  ...P('emlak', 'baslik', ['SATILIK', 'KİRALIK', 'YENİ İLAN', 'FİYAT DÜŞTÜ', 'SATILDI', 'KİRALANDI', 'ACİL SATILIK', 'YATIRIMLIK', 'SAHİBİNDEN GİBİ', 'AÇIK EV', 'HAFTANIN EVİ', 'PORTFÖYÜMÜZE EKLENDİ', 'Satılık Villa', 'Satılık Daire', 'Kiralık Daire', 'Satılık Arsa', 'Satılık Dükkân', 'Kiralık Ofis', 'Müstakil Ev', 'Bahçeli Dubleks']),
  ...P('emlak', 'slogan', ['Hayalinizdeki eve bir adım uzaktasınız.', 'Yeni bir hayata açılan kapı.', 'Konfor ve huzur bir arada.', 'Şehrin kalbinde, doğanın içinde.', 'Ailenizle büyüyeceğiniz ev.', 'Değeri her geçen gün artan bir yatırım.', 'Doğru ev, doğru fiyat, doğru zaman.', 'Güvenle alın, huzurla yaşayın.', 'Manzaranın keyfini her sabah çıkarın.', 'Her detayı düşünülmüş bir yaşam alanı.']),
  ...P('emlak', 'ozellik', ['Asansörlü', 'Otoparklı', 'Doğalgaz kombili', 'Yerden ısıtma', 'Ankastre mutfak', 'Ebeveyn banyolu', 'Geniş balkonlu', 'Site içerisinde', 'Havuzlu', 'Güvenlikli', 'Okullara yürüme mesafesinde', 'Toplu taşımaya yakın', 'Krediye uygun', 'Tapu hazır', 'Eşyalı', 'Sıfır bina', 'Deniz manzaralı', 'Bahçe kullanımlı', 'Çelik kapı', 'Isı yalıtımlı']),
  ...P('emlak', 'cagri', ['Hemen arayın, randevu alın.', 'Detaylı bilgi için DM’den yazın.', 'Yerinde görmek için bize ulaşın.', 'Bu fırsatı kaçırmayın!', 'Portföyümüzü incelemek için profilimize göz atın.', 'Evinizi değerinde satalım, bize ulaşın.', 'Ücretsiz değerleme için arayın.']),
  ...P('emlak', 'kapanis', ['Güvenilir emlak danışmanınız.', 'Doğru adres, doğru danışman.', 'Mülkünüz emin ellerde.', 'Her adımda yanınızdayız.']),
  // ——— Yemek / kafe ———
  ...P('yemek', 'baslik', ['GÜNÜN MENÜSÜ', 'YENİ LEZZET', 'HAFTA SONU KAHVALTISI', 'ŞEFİN ÖNERİSİ', 'TATLI SAATİ', 'KAHVE MOLASI', 'AÇILDIK', 'PAKET SERVİS', 'Taze ve Sıcak', 'Ev Yapımı', 'Özel Menü', 'İki Kişilik Kampanya']),
  ...P('yemek', 'slogan', ['Her lokmada ev tadı.', 'Günün en güzel molası.', 'Taze malzeme, gerçek lezzet.', 'Bir fincan kahve, bir dolu sohbet.', 'Mutfağımızdan sofranıza sevgiyle.', 'Lezzet sevenlerin buluşma noktası.', 'Odun ateşinde, sabırla pişti.', 'Sabahları burada başlıyor.']),
  ...P('yemek', 'ozellik', ['Günlük taze', 'Glutensiz seçenek', 'Vegan seçenek', 'Ev yapımı tatlılar', 'Çocuk menüsü', 'Bahçe oturma alanı', 'Ücretsiz Wi-Fi', 'Canlı müzik', 'Rezervasyon alınır', 'Gel al indirimi']),
  ...P('yemek', 'cagri', ['Rezervasyon için arayın.', 'Paket sipariş için WhatsApp’tan yazın.', 'Bu akşam sofranızı biz kuralım.', 'Arkadaşını etiketle, birlikte gelin!', 'Menünün tamamı profilde.']),
  ...P('yemek', 'kapanis', ['Afiyet olsun!', 'Sizi bekliyoruz.', 'Lezzetle kalın.']),
  // ——— Galeri ———
  ...P('galeri', 'baslik', ['SATILIK', 'YENİ GELDİ', 'HATASIZ', 'BOYASIZ', 'DEĞİŞENSİZ', 'İLK SAHİBİNDEN', 'TAKASA AÇIK', 'KREDİYE UYGUN', 'SIFIR KM', 'FIRSAT ARACI', 'GALERİMİZDE']),
  ...P('galeri', 'slogan', ['Güvenle alın, keyifle sürün.', 'Yolculuğunuz burada başlıyor.', 'Ekspertiz raporlu, sürprizsiz.', 'Hayalinizdeki araç galerimizde.', 'Doğru araç, doğru fiyat.']),
  ...P('galeri', 'ozellik', ['Servis bakımlı', 'Ekspertiz raporlu', 'Garantili', 'Otomatik vites', 'Dizel', 'Benzin + LPG', 'Hibrit', 'Elektrikli', 'Cam tavan', 'Geri görüş kamerası', 'Deri koltuk', 'Navigasyon', 'Yeni muayeneli', 'Tramer kaydı yok']),
  ...P('galeri', 'cagri', ['Test sürüşü için randevu alın.', 'Takas ve kredi için arayın.', 'Detaylar için DM’den yazın.', 'Aracı yerinde görmek için uğrayın.']),
  ...P('galeri', 'kapanis', ['İyi yolculuklar!', 'Güvenin adresi.', 'Sizi galerimize bekliyoruz.']),
  // ——— Giyim ———
  ...P('giyim', 'baslik', ['YENİ SEZON', 'YENİ GELENLER', 'İNDİRİM', 'SEZON SONU', 'KOMBİN ÖNERİSİ', 'TÜKENMEDEN', 'SON BEDENLER', 'ÇOK SATAN', 'Kapsül Koleksiyon', 'Hafta Sonu Stili']),
  ...P('giyim', 'slogan', ['Tarzını yansıt.', 'Her gün yeni bir sen.', 'Rahatlık ve şıklık bir arada.', 'Gardırobunun yeni favorisi.', 'Kendini iyi hisset.']),
  ...P('giyim', 'ozellik', ['%100 pamuk', 'Yerli üretim', 'Tüm bedenler', 'Sınırlı sayıda', 'Ücretsiz kargo', 'Kolay iade', 'Kapıda ödeme', 'El işçiliği']),
  ...P('giyim', 'cagri', ['Sipariş için DM’den yazın.', 'Beden bilgisi için mesaj atın.', 'Mağazamıza bekliyoruz.', 'Favorini yorumlara yaz!']),
  ...P('giyim', 'kapanis', ['Stilinle kal.', 'Keyifli alışverişler!']),
  // ——— Sanayi / servis ———
  ...P('sanayi', 'baslik', ['BAKIM ZAMANI', 'KAMPANYA', 'YENİ HİZMET', 'GARANTİLİ İŞÇİLİK', 'HIZLI SERVİS', 'ÜCRETSİZ KONTROL', 'Kış Bakımı', 'Yaz Bakımı', 'Orijinal Yedek Parça']),
  ...P('sanayi', 'slogan', ['İşinizi şansa bırakmayın.', 'Usta ellerde, garantili iş.', 'Yılların tecrübesiyle hizmetinizdeyiz.', 'Zamanında teslim, uygun fiyat.', 'Güvenilir servis, mutlu müşteri.']),
  ...P('sanayi', 'ozellik', ['Garantili işçilik', 'Orijinal parça', 'Aynı gün teslim', 'Ücretsiz ekspertiz', 'Yerinde servis', 'Taksit imkânı', 'Uzman kadro', 'Modern ekipman']),
  ...P('sanayi', 'cagri', ['Randevu için arayın.', 'Fiyat teklifi için yazın.', 'Atölyemize uğrayın.']),
  ...P('sanayi', 'kapanis', ['İşimiz güven.', 'Her zaman yanınızdayız.']),
  // ——— Güzellik ———
  ...P('guzellik', 'baslik', ['RANDEVU AÇIK', 'YENİ HİZMET', 'ÖNCE / SONRA', 'BAKIM GÜNÜ', 'GELİN PAKETİ', 'KAMPANYA', 'Kendine Zaman Ayır', 'Işıl Işıl Bir Görünüm']),
  ...P('guzellik', 'slogan', ['Güzelliğin doğal hali.', 'Kendini şımartmanın tam zamanı.', 'Uzman ellerde, profesyonel bakım.', 'Aynaya her bakışında gülümse.', 'İyi hissetmek bir bakım uzaklıkta.']),
  ...P('guzellik', 'ozellik', ['Hijyenik ortam', 'Uzman kadro', 'Kalıcı oje', 'Cilt bakımı', 'Kaş tasarımı', 'Profesyonel makyaj', 'Saç bakımı', 'Kişiye özel bakım']),
  ...P('guzellik', 'cagri', ['Randevu için DM’den yazın.', 'Yerini ayırt, kampanyayı kaçırma.', 'Arkadaşını etiketle, birlikte gelin!']),
  ...P('guzellik', 'kapanis', ['Güzellikle kalın.', 'Sizi bekliyoruz.']),
  // ——— Genel ———
  ...P('genel', 'baslik', ['YENİ', 'KAMPANYA', 'İNDİRİM', 'DUYURU', 'ÇOK YAKINDA', 'AÇILDIK', 'TEŞEKKÜRLER', 'ÇEKİLİŞ', 'HAFTANIN FIRSATI', 'SON GÜN']),
  ...P('genel', 'slogan', ['Kaliteyi uygun fiyata sunuyoruz.', 'Müşteri memnuniyeti önceliğimiz.', 'Yılların tecrübesiyle.', 'Fark yaratan hizmet.', 'Size özel çözümler.']),
  ...P('genel', 'ozellik', ['Ücretsiz danışmanlık', 'Hızlı teslimat', 'Taksit imkânı', 'Uygun fiyat', 'Garanti', 'Uzman ekip']),
  ...P('genel', 'cagri', ['Detaylı bilgi için arayın.', 'Bize DM’den ulaşın.', 'Profilimizi takip edin.', 'Kaydet, sonra bakarsın!', 'Bu gönderiyi paylaş, sevdiklerin de görsün.']),
  ...P('genel', 'kapanis', ['Teşekkür ederiz.', 'Sizi bekliyoruz.', 'İyi günler dileriz.']),
];

// Sektöre uygun olanlar önce, genel olanlar sonra; arama Türkçe karaktere duyarsız
export function phrasesFor({ sector = 'genel', kind = null, q = '', own = [] } = {}) {
  const n = normTR(q || '');
  const ownList = (own || []).map(t => (typeof t === 'string' ? { sector: 'own', kind: null, text: t, own: true } : { ...t, own: true }));
  const pool = [...ownList, ...PHRASES.filter(p => p.sector === sector), ...(sector === 'genel' ? [] : PHRASES.filter(p => p.sector === 'genel'))];
  const seen = new Set();
  return pool.filter(p => {
    if (kind && p.kind && p.kind !== kind && !p.own) return false;
    if (n && !normTR(p.text).includes(n)) return false;
    const k = normTR(p.text); if (seen.has(k)) return false; seen.add(k); return true;
  });
}

// İmlecin olduğu yere ekle (satır başına ya da boşlukla)
export function insertPhrase(value, start, end, phrase) {
  const v = String(value ?? ''), s = Math.max(0, Math.min(start ?? v.length, v.length)), e = Math.max(s, Math.min(end ?? s, v.length));
  const before = v.slice(0, s), after = v.slice(e);
  const sepL = !before || /[\s\n]$/.test(before) ? '' : (/[.!?]$/.test(before) ? ' ' : (phrase.length > 18 ? '\n' : ' '));
  const sepR = !after || /^[\s\n.,!?]/.test(after) ? '' : ' ';
  const text = before + sepL + phrase + sepR + after;
  return { text, cursor: (before + sepL + phrase).length };
}
