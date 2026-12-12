// Sürüm ve değişiklik listesi. Her yeni sürümde en üste eklenir.
export const VERSION = '0.12.0';
export const CHANGES = [
  {
    v: '0.12.0', date: '2026-12-12', title: 'Plaka kapatma, öne çıkan kapak seti, kat planı',
    items: [
      'Plaka kapat (Ekle › Plaka kapat, ya da fotoğraf seçiliyken Plaka): plakaya bir kez dokun, kendisi bulur ve eğimine göre kutuyu oturtur. Bulamazsa kutu yine konur, sürükleyip köşesinden büyütürsün',
      'Plakayı dört şekilde kapat: bulanık, pikselli, müşterinin logosuyla ya da yazıyla (galeri adı, telefon…). Logolu ve yazılı kapakta zemin rengi, yazı rengi ve ince çerçeve senin elinde. Birden çok araçta her plakaya ayrı dokunursun',
      'Öne çıkan kapak seti (Başlangıç › Müşteri işleri): müşterinin sektörüne göre hazır kapak listesi (emlakta Satılık, Kiralık, Satıldı, Arsa…; galeride Sıfır, İkinci el, Takas…; yemekte Menü, Kampanya…). Renkler müşteri kartından gelir',
      'Kapaklarda 5 stil: dolu renk, geçişli, halkalı, açık ton, koyu. Her kapağın adını, ikonunu değiştir, ekle, çıkar. İkon Instagram\'ın kestiği ortadaki dairede kalır',
      'Kapakları tek dokunuşla ZIP olarak indir ya da Fotoğraflar\'a kaydet; dosyalar sırayla adlanır (01-satilik.png…)',
      'Kat planı (Ekle › Kat planı, ya da Başlangıç › Müşteri işleri): odaları adı ve metresiyle yaz, kapıyı ve pencereyi hangi duvarda olduğunu seçerek koy. Odaları sürükleyip birbirine daya, kenarlar yapışır',
      'Her odanın m² hesabı ve toplam alan kendiliğinden yazılır. Başlık, ölçüleri göster, "Ölçüler yaklaşıktır" notu, duvar ve zemin rengi ayarlanır. Plan sonradan Planı düzenle ile yeniden açılır',
      'Nerede bulurum? aramasında yeni araçlar: plaka, kat planı, öne çıkan kapak',
    ],
  },
  {
    v: '0.11.0', date: '2026-12-12', title: 'Çoklu seçim, Parçalarım, panorama ve renk araçları',
    items: [
      'Birden çok öğeyi birlikte seç: hiçbir şey seçili değilken alttaki Seç ile, ya da bir öğe seçiliyken Çoklu seç ile dokunduklarını ekle. Boş yerde parmağını sürükleyerek çerçeveyle de seçersin',
      'Seçilenleri birlikte taşı, kopyala, sil. Seçilenleri düzenle ekranında: sola, ortaya, sağa, üste, alta hizala; yatay ve dikey eşit aralık; aynı genişlik ve aynı yükseklik',
      'Grupla: logo ile yazısı, ikon ile telefonu gibi parçalar artık tek parça gibi taşınır ve büyür. Grubu çöz ile yeniden ayırırsın',
      'Parçalarım: hazırladığın bir öğe grubunu (iletişim satırı, fiyat etiketi, logo + slogan…) kaydet, sonra Ekle › Parçalarım ile her işte tek dokunuşla koy. Başka boyuttaki tuvale konunca kendiliğinden ölçeklenir',
      'Panorama birleştirme (Başlangıç › Fotoğraf işleri): yan yana çektiğin 2–10 kareyi seç, tek geniş fotoğraf olsun. Döndürerek ya da yana kayarak çekimi kendisi anlar, dikişleri gizler, kareler arasındaki ışık farkını eşitler, kenar boşluklarını kırpar',
      'Panoramayı tek dokunuşla kaydırmalı gönderiye böl, çalışma olarak aç ya da Fotoğraflar\'a kaydet. Ortak alanı az olan kareler için uyarır',
      'Renk eşleme (İleri araçlar): beğendiğin bir fotoğrafın renk havasını bu fotoğrafa taşır. Aynı serinin karelerini tek renkte toplamak için birebir',
      'Duvar renk temizliği (İleri araçlar › Emlak için özel): çimden ve ağaçtan duvara vuran yeşili, beyaz duvardaki renk kaymasını bölge bölge temizler; istersen sarı ampul ışığını da. Çim, gök ve renkli eşyalar değişmez',
      'Nerede bulurum? aramasında yeni araçlar: panorama, grupla, renk eşle, duvar, parçalarım',
    ],
  },
  {
    v: '0.10.0', date: '2026-12-12', title: 'Serbest ekleme, 19 yeni sektör şablonu, hızlı gönderi',
    items: [
      'Ekle (alttaki araçların en başında, her zaman görünür): yazı, başlık, fotoğraf, müşteri logosu, kutu, daire, çizgi, ok, yıldız, ikon, kalem, serbest çizim ve gizleme alanı tek yerde. Şablonun üstüne ya da yanına istediğini koyarsın',
      '12 hazır etiket: YENİ, %20 İNDİRİM, FIRSAT, SATILDI, SON 3 GÜN, ÜCRETSİZ KARGO, AÇILDIK, KAMPANYA, ACİL SATILIK, SIFIR KM, GÜNÜN MENÜSÜ, HEMEN ARA. Renkleri müşterinin renklerinden gelir, yazısına iki kez dokunup değiştirirsin',
      'Etiket tek parça taşınır, büyür, döner, kopyalanır, silinir. Parçaları ayrı oynatmak istersen seçip Ayır',
      'Müşteri bilgisi tek dokunuşla: telefon, adres, web, Instagram, e-posta, çalışma saatleri (ikonuyla birlikte), hashtagler, yasal bilgi ve hazır yazılar',
      'Şablondaki her öğe serbest: taşı, büyüt, döndür, sil, rengini değiştir. Bir yazının kendiliğinden küçülüp büyümesini istemezsen seç, Şablondan ayır',
      '19 yeni sektör şablonu. Yemek: vitrin, ızgara menü, haftalık menü, kombo, sipariş. Oto galeri: vitrin, detay, ekspertiz, kredi. Giyim ve dükkan: ürün ızgarası, kemerli vitrin, dükkan vitrini, fiyat etiketi. Sanayi: fiyat listesi, vitrin, randevu. Herkes için: geri sayım, açıldık, anket',
      'Şablon grupları müşterinin sektörüne göre adlanır: galeride "Araç ilanı", yemekte "Menü / ürün", sanayide "Hizmet / fiyat"',
      'Hızlı gönderi (Başlangıç ekranının en üstü): fotoğrafları seç, son müşterinle şablonlar fotoğraf sayısına göre sıralanır. "Oluştur ve hemen dışa aktar" ile tek dokunuşla paylaşım ekranına geçersin',
      'İlk kullanımda kısa ipuçları çıkar; düzenleyicideki ipucu hiçbir düğmenin üstüne binmez, ilk dokunuşta kapanır. Ayarlar > Yardım ve ipuçları ile yeniden gösterirsin ya da kapatırsın',
      'Dışa aktarmada Boyut ve Biçim seçicileri bazı telefonlarda ezilip görünmüyordu, düzeltildi. iPad ve yatay telefonda ekranlar ortada, okunur genişlikte',
    ],
  },
  {
    v: '0.9.0', date: '2026-12-12', title: 'Şablon kütüphanesi ve 12 yeni emlak şablonu',
    items: [
      'Şablondan başla artık bir kütüphane: üstteki kutucuklarla İlan, Ticari / arsa, Kaydırmalı, Satıldı / duyuru, Tanıtım ve Şablonlarım arasında geçersin',
      '12 yeni emlak şablonu: şeritli ilan (danışmanlı ve fiyatlı), eğik bantlı ilan (danışmanlı ve fiyatlı), dükkan / ticari (büyük m², özellik şeridi, 4 fotoğraf), arsa, ortalı başlık, kolaj, lüks villa, kaydırmalı gönderi kapağı ve detay sayfası, danışman tanıtımı',
      'Özellik satırlarının yanında ikon kutusu var: Otomatik bırakırsan yazıya göre ikonu kendisi seçer (m², oda, kat, otopark, havuz…), istersen 20 ikondan birini sen seçersin',
      'Boş bıraktığın özellik satırı tasarımdan çıkar, alttakiler yukarı kayar, arkadaki panel de kısalır. Editördeki Marka panelinden değiştirince de aynı şekilde çalışır',
      'Şablonlarım: beğendiğin bir tasarımı Marka > "Şablon olarak kaydet" ile kendi şablonun yap. Kütüphanede başka müşteri seçip tek dokunuşla aynı tasarımı kurarsın; logo, renk, kişi ve iletişim bilgileri o müşteriye göre değişir. Adını değiştirebilir, silebilirsin',
      'Listeden gönderide yeni şablonların özellik satırları ilandaki m², oda, kat, ada/parsel bilgisiyle kendiliğinden dolar',
    ],
  },
  {
    v: '0.8.0', date: '2026-12-12', title: 'Listeden toplu gönderi, parsel sınırı, elle eleme',
    items: [
      'Listeden gönderi (Başlangıç > Listeden gönderi): emlakçının WhatsApp ya da not metnini yapıştır, her ilan için hazır bir gönderi çıkar. Fiyat, oda, m², kat, konum, ada/parsel (araçta yıl, km, yakıt, vites) metinden kendiliğinden okunur',
      'Her ilanın kartında önizleme, eksik bilgi uyarısı ve "Bilgileri düzelt" var. Fotoğrafları tek tek ya da hepsini sırayla dağıtarak koyarsın; "Hepsini oluştur" deyince açıklamaları da içinde, Son çalışmalar’a kaydedilir',
      'Kiralıkta fiyatın yanına "/ ay" eklenir; araç ilanları gelirse galeri şablonuna kendisi geçer; Haftanın ilanları şablonu seçilirse 4’er ilan bir gönderide toplanır',
      'Parsel sınırı (fotoğraf seçiliyken Parsel): arsa ya da tarla fotoğrafında köşelere dokunarak sınırı çiz; ada, parsel ve m² (ya da dönüm) etiketi ve "Sınırlar yaklaşıktır" notu eklenir. Sonradan "Parseli düzenle" ile köşeleri değiştirebilirsin',
      'Toplu düzenlemede elle eleme: her fotoğrafa yıldız, renk etiketi, kabul ya da ret. Seçilen, reddedilen, yıldız, renk ve ada göre süzgeç; "Reddedilenleri kaldır" tek dokunuşla',
      'Onay için gönderilen görselin altına son kayıtlı sürüm adı (v1, v2…), tarih ve not yazılır (Dışa aktar > Onay görseli). İstersen kapatabilir, notu değiştirebilirsin',
    ],
  },
  {
    v: '0.7.0', date: '2026-12-12', title: 'Logoyu PDF, SVG, EPS olarak kaydetme, kalem ve maketler',
    items: [
      'Vektör dışa aktarma (Logo stüdyosu > PDF / SVG / EPS, ya da Dışa aktar > Vektör olarak kaydet): matbaa, tabelacı ve kaşe için gerçek vektör dosya; ne kadar büyütülse de bozulmaz',
      'Yazılar dosyada çizgiye çevrilir: karşı tarafta font yüklü olmasa da aynen görünür. Türkçe harfler ve harf aralıkları korunur',
      'Fotoğraf, efekt ya da karışım modu olan katmanlar yüksek çözünürlüklü resim olarak gömülür; ekranda hangilerinin gömüldüğü yazar',
      'Logo paketi (Logo kiti > Tam paket): renkli, beyaz ve siyah logo; PDF, SVG, EPS ve 512, 1024, 2048, 4096 piksel saydam PNG tek ZIP içinde. Müşteriye ya da matbaaya tek dosya gönderirsin',
      'Kalem aracı (Logo stüdyosu > Kalem ya da Şekil > Kalem): dokunarak nokta koy, sürükleyerek eğri yap, ilk noktaya dokununca şekil kapanır. Sonradan seçip "Kalemle düzenle"',
      'Şekilleri birleştir: birleştir, çıkar, kesiştir, ayır. Yazılar ve logolar da birleşir',
      'Yazıyı şekle çevir: harfleri tek tek düzenleyip başka şekillerle birleştirebilirsin',
      'Logo maketleri: dükkan tabelası, ofis duvarı, tişört, kupa, Instagram profili ve açık/koyu zemin testi. Müşteriye göstermek için JPG kaydedilir',
      'Beyaz ve siyah logoda rozetin içindeki ikon ya da harfler artık kaybolmuyor: şeklin içinden oyuluyor (logo kiti, paket ve maketlerde)',
      'Yazı tipi verisi ilk vektör kayıtta bir kere iner (yaklaşık 10 MB içinden sadece gerekenler), sonra internetsiz çalışır',
    ],
  },
  {
    v: '0.6.0', date: '2026-12-12', title: 'Logo stüdyosu',
    items: [
      'Logo başlatıcı (Yeni çalışma > Logo tasarımı): firma adını, sloganı, sektörü ve renkleri gir, 24 farklı logo taslağı çıkar; beğenmezsen "Daha fazla taslak". Müşteri kartından tek dokunuşla doldurulur',
      'Taslağı seçince her parçası (yazı, ikon, rozet, şerit) ayrı katman olur; yazıyı, fontu ve renkleri değiştirebilirsin',
      'Vektör şekiller: ikonlar ve çevrilen logolar her boyutta net, büyütünce bozulmaz',
      'İkon kütüphanesi (Şekil > İkon): emlak, yemek, sanayi, giyim, oto galeri ve genel için 45 ikon; hepsi bu uygulama için çizildi',
      'Logoyu vektöre çevir: bulanık, pikselli ya da fotoğrafı çekilmiş eski logoyu renklerini sadeleştirip pürüzsüz eğrilerle yeniden çizer; renk sayısı, yumuşaklık ve ayrıntı ayarlanır',
      'Logo kiti: renkli, beyaz, siyah saydam PNG, Instagram profil fotoğrafı (1080), filigran ve sadece ikon; tek dokunuşla müşteri kartına kaydedilir',
      'Logo çalışmasında alttaki araçlarda "Logo stüdyosu" kendiliğinden görünür',
    ],
  },
  {
    v: '0.5.0', date: '2026-12-12', title: 'Rötuş, HDR ve ekran değiştirme',
    items: [
      'Cilt rötuşu (İleri > Cilt rötuşu): sivilce ve küçük lekeleri siler, cildi dokusunu kaybetmeden yumuşatır, ten rengini eşitler; saç, göz ve arka plan değişmez',
      'Parlama azaltma: alın, cam, tabak ve ürün üstündeki parlak yansımaları çevresinin rengiyle bastırır',
      'Moire giderme: kumaşta ve ekranda çıkan dalgalı gökkuşağı desenini temizler',
      'Cilt rötuşu ve parlama azaltmada "Ben boyayayım" seçeneği: sadece boyadığın yere uygulanır',
      'HDR birleştirme: farklı pozlamayla çektiğin fotoğrafları birleştirir; pencere dışı da iç mekan da düzgün görünür. El titremesini kendisi hizalar',
      'Odak birleştirme: farklı yerlere netlediğin çekimlerden her yeri net tek fotoğraf çıkarır (ürün ve yemek için)',
      'Ekran değiştirme: telefon, bilgisayar ya da televizyon ekranına kendi görselini perspektifle yerleştirir; ekranı kendisi bulur, köşeleri sürükleyip düzeltebilirsin',
      'Sıvılaştırma: parmağınla it, şişir, büz, kıvır ya da eski hâline getir',
    ],
  },
  {
    v: '0.4.0', date: '2026-12-12', title: 'Sanat modları ve gökyüzü',
    items: [
      'Sanat modları (fotoğrafı seç > Sanat): eskiz, kara kalem, mürekkep, mavi plan, sulu boya, yağlı boya, pastel, vintage, film, eskimiş baskı, polaroid, ışık sızıntısı, siyah beyaz, halftone, iki renk (marka renkleriyle) ve mozaik',
      'Gökyüzü değiştirme (İleri > Gökyüzü değiştirme): açık mavi, bulutlu, gün batımı, dramatik, mavi saat ya da kendi gökyüzü fotoğrafın; dal ve çatı kenarları korunur, ön plan yeni ışığa uyar',
      'Otomatik dikey (Düzenle > Perspektif): eğik duvar ve kolonları tek dokunuşla dik yapar',
      'Büyük fotoğraflarda iPhone koruması: 48 MP ve üstü dosyalar gerektiği kadar küçük açılır, uygulama kapanmaz ya da boş görüntü vermez',
    ],
  },
  {
    v: '0.3.0', date: '2026-12-12', title: 'Tanıma modeli: dokun, seçsin',
    items: [
      'Telefonda çalışan tanıma modeli: pencereyi, insanı, arabayı, eşyayı kenarlarıyla tanır. Bir kere iner (yaklaşık 22 MB), sonra internetsiz çalışır; fotoğrafların hiçbir yere gitmez',
      'Gece stüdyosu: dokunduğun pencere tam şekliyle yanar; "Pencereleri bul" artık her pencerenin gerçek şeklini çıkarır',
      'Nesne silme: silmek istediğin şeye dokunman yeterli; "Nesneleri bul" fotoğraftaki insanları, arabaları, saksıları listeler',
      'Arka plan kaldırma: konuyu kendisi bulur (insan, ürün, ev), istersen dokunup değiştirirsin; kenarlar tam çözünürlükte yeniden hesaplanır',
      'Ayarlar > Tanıma modeli: durum, indir ve sil düğmeleri',
    ],
  },
  {
    v: '0.2.0', date: '2026-12-12', title: 'Bütün araçlar geldi',
    items: [
      'Müşteri kartları: logo çeşitleri, renkler, fontlar, emlakçılar, hashtag ve yasal bilgiler bir kere girilir',
      'Sektöre göre hazır şablonlar: emlak, yemek, giyim, sanayi, galeri ve dahası',
      'Fotoğraf araçları: otomatik ışık ve renk, perspektif, LUT atmosfer paketleri',
      '20 fotoğrafı tek tuşla, her birini kendine göre düzenleme ve seri eşitleme',
      'Bölünmüş carousel, Instagram profil önizlemesi, gölge ve katman efektleri',
      'Kişiselleştirilebilir araç çubuğu, kısayollar, okunabilirlik kontrolü',
      'İleri araçlar: kumlanma, sis, nesne silme, pencere dengeleme',
      'Gece stüdyosu: gündüzü geceye çevir, pencere ve lambaları tek tek yak',
      'İçerik takvimi, sürüm geçmişi ve çizim stüdyosu',
    ],
  },
  {
    v: '0.1.0', date: '2026-12-12', title: 'Temel atıldı',
    items: [
      'Başlangıç ekranı: çalışma alanları, hazır Instagram boyutları, son işler',
      'Katmanlı editör: fotoğraf, yazı, şekil ve logo katmanları',
      '27 karışım modu, parmağı kaydırarak canlı önizleme',
      'Akıllı hizalama, Instagram ölü alan ve 3:4 ızgara göstergesi',
      '80 Türkçe uyumlu font',
      'Dışa aktarma ekranı: önizleme, filigran, carousel parçaları, açıklama',
      'Her değişiklikte otomatik kayıt, çevrimdışı çalışma, güncelleme düğmesi',
      '"Nerede bulurum?" araması',
    ],
  },
];

export const CONSENT_VERSION = 1;
export const CONSENT = {
  title: "Layerline'a hoş geldin",
  intro: 'Layerline kişisel kullanım için geliştirilmiş bir fotoğraf düzenleme ve tasarım uygulamasıdır. Satılmaz, dağıtılmaz ve herhangi bir hizmet taahhüdü vermez.',
  sections: [
    ['Verilerin', 'Fotoğrafların, müşteri bilgilerin ve çalışmaların yalnızca bu cihazda ve kendi iCloud hesabında saklanır. Uygulama hiçbir veriyi bir sunucuya göndermez. Cihaz kaybı, silinme veya bozulmaya karşı yedek almak kullanıcının sorumluluğundadır.'],
    ['Sorumluluk', 'Uygulama "olduğu gibi" sunulur. Hatasız ve kesintisiz çalışacağı garanti edilmez. Veri kaybı, hatalı çıktı veya uygulamanın kullanımından doğabilecek doğrudan ya da dolaylı hiçbir zarardan geliştirici sorumlu tutulamaz.'],
    ['İçerik', 'Düzenlenen fotoğrafların, logoların, yazıların ve paylaşımların doğruluğu, telif ve kullanım hakları ile yasalara uygunluğu kullanıcıya aittir. Gerçeği değiştiren düzenlemeler (gece görünümü, gökyüzü değiştirme, nesne silme, sanal döşeme) ilanlarda kullanılıyorsa "temsili görsel" olarak belirtilmesi önerilir.'],
    ['Üçüncü taraf bileşenler', 'Uygulamadaki fontlar, ikonlar ve açık kaynak modeller kendi ücretsiz lisanslarıyla gelir; lisans listesi Ayarlar > Hakkında bölümündedir.'],
  ],
  accept: 'Okudum, kabul ediyorum',
};
