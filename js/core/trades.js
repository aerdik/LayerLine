// Meslek dalları ve alt meslekler (Türkiye'ye göre). Müşteri kartında seçilir; uygulama seçime göre ayarlanır:
// şablon önceliği, cümle bankası, hazır etiketler, öne çıkan kapakları, etiketler (#), font ve renk önerisi, uyarılar.
// base: şablon motorunun bildiği temel sektör (emlak, yemek, sanayi, giyim, galeri, genel).
// phrases: cümle bankası bölümü. sub: [id, ad, etiketler (boşlukla), anahtar kelimeler]
import { normTR } from './util.js';

const F = (heading, headingW, body, bodyW, script) => ({ heading, headingW, body, bodyW, script });

export const TRADES = [
  { id: 'emlak', label: 'Emlak', icon: 'home', base: 'emlak', phrases: 'emlak', fonts: F('Montserrat', 800, 'Montserrat', 500, 'Great Vibes'), palette: ['#1f3a5f', '#c8a25a'],
    tags: 'emlak gayrimenkul satilik kiralik emlakofisi', hl: 'emlak', stickers: ['SATILIK', 'KİRALIK', 'SATILDI', 'YENİ İLAN', 'FIRSAT', 'ACİL'],
    subs: [['konut', 'Konut danışmanı (satılık, kiralık)', 'satilikdaire kiralikdaire evarayanlar', 'daire ev konut'], ['arsa', 'Arsa ve tarla', 'satilikarsa tarla imarliarsa', 'arsa tarla bağ'],
      ['ticari', 'Ticari (dükkan, ofis, depo)', 'satilikdukkan kiralikofis ticarigayrimenkul', 'dükkan ofis depo'], ['luks', 'Lüks konut ve villa', 'villa lukskonut mustakilev', 'villa lüks'],
      ['yazlik', 'Yazlık ve tatil evi', 'yazlik satilikyazlik', 'yazlık deniz'], ['proje', 'Proje ve yeni konut pazarlama', 'yeniproje projedensatilik', 'proje site rezidans'],
      ['degerleme', 'Değerleme ve ekspertiz', 'gayrimenkuldegerleme ekspertiz', 'ekspertiz değerleme'], ['yonetim', 'Site ve bina yönetimi', 'siteyonetimi binayonetimi', 'aidat yönetim'],
      ['gunluk', 'Günlük kiralık ve apart', 'gunlukkiralik apart', 'günlük apart'], ['yatirim', 'Yatırım danışmanlığı', 'gayrimenkulyatirimi', 'yatırım']] },
  { id: 'insaat', label: 'İnşaat ve yapı', icon: 'grid', base: 'sanayi', phrases: 'sanayi', fonts: F('Oswald', 700, 'Inter', 500, 'Kaushan Script'), palette: ['#f2a900', '#1f2328'],
    tags: 'insaat yapi tadilat dekorasyon', hl: 'insaat', stickers: ['ÜCRETSİZ KEŞİF', 'GARANTİLİ', 'YENİ PROJE', 'TESLİME HAZIR'],
    subs: [['muteahhit', 'Müteahhit ve yapı firması', 'muteahhit yapifirmasi yeniproje', 'müteahhit bina'], ['mimar', 'Mimarlık ofisi', 'mimarlik mimari projecizim', 'mimar proje'],
      ['icmimar', 'İç mimar', 'icmimar icmimarlik dekorasyon', 'iç mimar dekorasyon'], ['tadilat', 'Tadilat ve dekorasyon', 'tadilat anahtarteslim dekorasyon', 'tadilat'],
      ['boya', 'Boya ve badana', 'boyabadana ustaboyaci', 'boya badana'], ['alci', 'Alçı, kartonpiyer, asma tavan', 'alcipan asmatavan kartonpiyer', 'alçı tavan'],
      ['elektrik', 'Elektrik tesisatı', 'elektrikci elektriktesisati', 'elektrik'], ['su', 'Su ve sıhhi tesisat', 'tesisatci sihhitesisat', 'tesisat su'],
      ['dograma', 'PVC, alüminyum doğrama', 'pvc pencere aluminyumdograma', 'pencere kapı'], ['cambalkon', 'Cam balkon ve giyotin', 'cambalkon giyotincam', 'cam balkon'],
      ['cati', 'Çatı ve yalıtım', 'cati yalitim isiyalitim mantolama', 'çatı mantolama'], ['zemin', 'Parke, seramik, zemin', 'parke seramik zemin', 'parke seramik'],
      ['mutfak', 'Mutfak ve banyo dolabı', 'mutfakdolabi banyodolabi', 'mutfak dolap'], ['yapimarket', 'Yapı market ve nalbur', 'yapimarket nalbur', 'nalbur'],
      ['beton', 'Hazır beton, iş makinesi', 'hazirbeton ismakinesi', 'beton kepçe'], ['peyzaj', 'Peyzaj ve bahçe düzenleme', 'peyzaj bahcetasarimi', 'bahçe peyzaj']] },
  { id: 'yemek', label: 'Yemek', icon: 'sun', base: 'yemek', phrases: 'yemek', fonts: F('Bebas Neue', 400, 'Poppins', 400, 'Dancing Script'), palette: ['#c0392b', '#f4c542'],
    tags: 'yemek lezzet restoran afiyetolsun', hl: 'yemek', stickers: ['YENİ', 'GÜNÜN MENÜSÜ', 'PAKET SERVİS', 'İNDİRİM', 'AÇILDIK'],
    subs: [['restoran', 'Restoran', 'restoran aksamyemegi', 'restoran'], ['kebap', 'Kebap ve ocakbaşı', 'kebap ocakbasi adanakebap', 'kebap ızgara'],
      ['pide', 'Pide ve lahmacun', 'pide lahmacun', 'pide lahmacun'], ['doner', 'Döner', 'doner tavukdoner etdoner', 'döner'], ['burger', 'Burger', 'burger hamburger', 'burger'],
      ['pizza', 'Pizza', 'pizza pizzaci', 'pizza'], ['balik', 'Balık ve deniz ürünleri', 'balik balikrestoran denizurunleri', 'balık'], ['lokanta', 'Ev yemekleri ve lokanta', 'evyemekleri esnaflokantasi', 'lokanta sulu yemek'],
      ['kahvalti', 'Kahvaltı salonu', 'kahvalti serpmekahvalti', 'kahvaltı'], ['cigkofte', 'Çiğ köfte', 'cigkofte', 'çiğ köfte'], ['tatli', 'Tatlıcı ve baklava', 'baklava tatli sutlutatli', 'tatlı baklava'],
      ['pastane', 'Pastane ve butik pasta', 'pastane butikpasta dogumgunupastasi', 'pasta'], ['firin', 'Fırın ve unlu mamul', 'firin ekmek unlumamul', 'fırın ekmek'],
      ['dondurma', 'Dondurmacı', 'dondurma', 'dondurma'], ['sokak', 'Kokoreç, midye, sokak lezzetleri', 'kokorec midye sokaklezzetleri', 'kokoreç'], ['catering', 'Catering ve toplu yemek', 'catering topluyemek', 'catering'],
      ['tantuni', 'Tantuni, dürüm, köfte', 'tantuni durum kofte', 'tantuni köfte'], ['manti', 'Mantı ve gözleme', 'manti gozleme', 'mantı gözleme'], ['vegan', 'Vegan ve sağlıklı mutfak', 'vegan saglikliyasam', 'vegan']] },
  { id: 'kafe', label: 'Kafe ve içecek', icon: 'moon', base: 'yemek', phrases: 'yemek', fonts: F('DM Serif Display', 400, 'Outfit', 400, 'Sacramento'), palette: ['#6f4e37', '#e8d5b7'],
    tags: 'kafe kahve coffee kahvekeyfi', hl: 'kafe', stickers: ['YENİ', 'GÜNÜN KAHVESİ', 'CANLI MÜZİK', 'HAPPY HOUR'],
    subs: [['kafe', 'Kafe', 'kafe cafe', 'kafe'], ['kahve', 'Kahve dükkanı (3. dalga)', 'kahve specialtycoffee filtrekahve', 'kahve espresso'], ['nargile', 'Nargile kafe', 'nargile nargilekafe', 'nargile'],
      ['cay', 'Çay bahçesi', 'caybahcesi', 'çay'], ['bar', 'Bar ve meyhane', 'meyhane bar', 'meyhane bar'], ['kokteyl', 'Kokteyl bar', 'kokteyl', 'kokteyl'], ['icecek', 'Meyve suyu, bubble tea', 'bubbletea meyvesuyu smoothie', 'smoothie'],
      ['kitap', 'Kitap kafe', 'kitapkafe', 'kitap'], ['oyun', 'Oyun kafe', 'oyunkafe kutuoyunlari', 'oyun']] },
  { id: 'otomotiv', label: 'Otomotiv', icon: 'filmstrip', base: 'galeri', phrases: 'galeri', fonts: F('Saira Condensed', 700, 'Exo 2', 500, 'Kaushan Script'), palette: ['#d62828', '#111111'],
    tags: 'otomotiv araba oto', hl: 'galeri', stickers: ['SATILIK', 'SATILDI', 'HATASIZ', 'BOYASIZ', 'TAKAS OLUR', 'KREDİ'],
    subs: [['galeri', 'Oto galeri (2. el)', 'otogaleri satilikaraba ikincielaraba', 'galeri araba'], ['bayi', 'Sıfır araç bayisi', 'sifirarac otomotivbayi', 'bayi sıfır'],
      ['servis', 'Oto servis ve bakım', 'otoservis periyodikbakim', 'servis bakım'], ['kaporta', 'Kaporta ve boya', 'kaporta otoboya', 'kaporta boya'], ['yikama', 'Oto yıkama ve detaylı temizlik', 'otoyikama detailing seramikkaplama', 'yıkama'],
      ['lastik', 'Lastikçi ve jant', 'lastik jant rotbalans', 'lastik'], ['elektrik', 'Oto elektrik', 'otoelektrik', 'akü'], ['ekspertiz', 'Oto ekspertiz', 'otoekspertiz', 'ekspertiz'],
      ['kiralama', 'Araç kiralama', 'rentacar arackiralama', 'kiralama'], ['motor', 'Motosiklet', 'motosiklet motor', 'motor'], ['parca', 'Yedek parça', 'yedekparca otoparca', 'parça'],
      ['cekici', 'Çekici ve yol yardım', 'cekici yolyardim', 'çekici'], ['kaplama', 'Cam filmi ve kaplama', 'camfilmi araçkaplama ppf', 'kaplama'], ['karavan', 'Karavan', 'karavan', 'karavan']] },
  { id: 'guzellik', label: 'Güzellik ve bakım', icon: 'sparkle', base: 'genel', phrases: 'guzellik', fonts: F('Cormorant Garamond', 700, 'Josefin Sans', 400, 'Allura'), palette: ['#c9a0a0', '#2b2b2b'],
    tags: 'guzellik bakim guzellikmerkezi', hl: 'guzellik', stickers: ['YENİ', 'RANDEVU', 'İNDİRİM', 'KAMPANYA', 'ÖNCESİ', 'SONRASI'],
    subs: [['kuafor', 'Kadın kuaförü', 'kuafor sackesimi sacboyama ombre', 'saç kuaför'], ['berber', 'Berber ve erkek kuaförü', 'berber erkekkuaforu sakaltirasi', 'berber sakal'],
      ['merkez', 'Güzellik merkezi', 'guzellikmerkezi ciltbakimi', 'güzellik'], ['tirnak', 'Tırnak ve manikür', 'nailart protez tirnak manikur', 'tırnak'], ['kirpik', 'Kirpik ve kaş', 'ipekkirpik kaslaminasyonu', 'kirpik kaş'],
      ['epilasyon', 'Lazer epilasyon', 'lazerepilasyon', 'epilasyon'], ['cilt', 'Cilt bakımı', 'ciltbakimi hydrafacial', 'cilt'], ['makyaj', 'Makyaj artisti', 'makyaj gelinmakyaji', 'makyaj'],
      ['kalici', 'Kalıcı makyaj, microblading', 'kalicimakyaj microblading', 'kalıcı makyaj'], ['spa', 'Spa ve masaj', 'spa masaj', 'spa masaj'], ['solaryum', 'Solaryum', 'solaryum', 'bronz'],
      ['dovme', 'Dövme ve piercing', 'dovme tattoo piercing', 'dövme'], ['zayiflama', 'Bölgesel zayıflama', 'bolgeselzayiflama', 'zayıflama']] },
  { id: 'saglik', label: 'Sağlık', icon: 'plus', base: 'genel', phrases: 'genel', fonts: F('Manrope', 700, 'Inter', 400, 'Great Vibes'), palette: ['#1b7f8c', '#e6f4f1'],
    tags: 'saglik', hl: 'saglik', stickers: ['RANDEVU', 'YENİ', 'BİLGİLENDİRME'],
    note: 'Sağlık hizmetlerinde reklam kuralları sıkıdır: fiyat, indirim, “en iyi”, önce/sonra gibi ifadeler sorun olabilir. Bilgilendirici dil kullan.',
    subs: [['dis', 'Diş kliniği', 'disklinigi agizdissagligi', 'diş'], ['estetik', 'Estetik klinik', 'estetik', 'estetik'], ['poliklinik', 'Poliklinik ve tıp merkezi', 'tipmerkezi poliklinik', 'poliklinik'],
      ['fizik', 'Fizik tedavi', 'fiziktedavi fizyoterapi', 'fizik tedavi'], ['diyet', 'Diyetisyen', 'diyetisyen saglikliBeslenme', 'diyet'], ['psikolog', 'Psikolog ve danışman', 'psikolog psikolojikdanismanlik', 'psikolog'],
      ['optik', 'Optik', 'optik gozluk lens', 'gözlük'], ['isitme', 'İşitme cihazı', 'isitmecihazi', 'işitme'], ['lab', 'Laboratuvar ve görüntüleme', 'laboratuvar', 'tahlil'],
      ['hemsire', 'Evde bakım ve hemşirelik', 'evdebakim', 'bakım'], ['eczane', 'Eczane', 'eczane', 'eczane']] },
  { id: 'giyim', label: 'Giyim ve moda', icon: 'tag', base: 'giyim', phrases: 'giyim', fonts: F('Playfair Display', 700, 'Outfit', 400, 'Allura'), palette: ['#111111', '#d4af37'],
    tags: 'moda giyim butik stil', hl: 'giyim', stickers: ['YENİ SEZON', 'İNDİRİM', '%50', 'SON ÜRÜNLER', 'KARGO BEDAVA'],
    subs: [['butik', 'Kadın butik', 'butik kadingiyim', 'butik'], ['erkek', 'Erkek giyim', 'erkekgiyim erkekmodasi', 'erkek'], ['cocuk', 'Çocuk ve bebek giyim', 'cocukgiyim bebekgiyim', 'çocuk'],
      ['gelinlik', 'Gelinlik, abiye, nişanlık', 'gelinlik abiye nisanlik', 'gelinlik abiye'], ['damatlik', 'Damatlık ve takım elbise', 'damatlik takimelbise', 'damatlık'], ['ayakkabi', 'Ayakkabı ve çanta', 'ayakkabi canta', 'ayakkabı'],
      ['tesettur', 'Tesettür giyim', 'tesettur tesetturgiyim', 'tesettür'], ['icgiyim', 'İç giyim', 'icgiyim', 'iç giyim'], ['spor', 'Spor giyim', 'sporgiyim', 'spor'],
      ['terzi', 'Terzi ve tadilat', 'terzi', 'terzi'], ['ikinciel', 'İkinci el ve vintage', 'vintage ikincielgiyim', 'vintage'], ['online', 'Online butik', 'onlinebutik', 'online']] },
  { id: 'taki', label: 'Takı ve aksesuar', icon: 'star', base: 'giyim', phrases: 'giyim', fonts: F('Cinzel', 700, 'Raleway', 400, 'Great Vibes'), palette: ['#0f0f0f', '#c9a227'],
    tags: 'taki aksesuar', hl: 'giyim', stickers: ['YENİ', 'ÖZEL TASARIM', 'İNDİRİM'],
    subs: [['kuyumcu', 'Kuyumcu', 'kuyumcu altin pirlanta', 'altın'], ['saat', 'Saat', 'saat', 'saat'], ['bijuteri', 'Bijuteri', 'bijuteri', 'bijuteri'], ['gumus', 'Gümüş', 'gumus gumustaki', 'gümüş'], ['gozluk', 'Güneş gözlüğü', 'gunesgozlugu', 'gözlük']] },
  { id: 'magaza', label: 'Mağaza ve perakende', icon: 'shape', base: 'genel', phrases: 'genel', fonts: F('Poppins', 700, 'Poppins', 400, 'Dancing Script'), palette: ['#2d6a4f', '#ffd166'],
    tags: 'magaza alisveris', hl: 'magaza', stickers: ['İNDİRİM', 'YENİ ÜRÜN', 'KAMPANYA', 'STOKTA'],
    subs: [['market', 'Market', 'market', 'market'], ['kasap', 'Kasap ve şarküteri', 'kasap sarkuteri', 'et'], ['manav', 'Manav', 'manav meyve sebze', 'manav'], ['kuruyemis', 'Kuruyemiş ve aktar', 'kuruyemis aktar baharat', 'kuruyemiş'],
      ['cicek', 'Çiçekçi', 'cicekci cicek', 'çiçek'], ['kirtasiye', 'Kırtasiye ve kitabevi', 'kirtasiye kitap', 'kırtasiye'], ['oyuncak', 'Oyuncak', 'oyuncak', 'oyuncak'], ['telefon', 'Telefon ve elektronik', 'telefon elektronik', 'telefon'],
      ['beyazesya', 'Beyaz eşya', 'beyazesya', 'beyaz eşya'], ['zuccaciye', 'Züccaciye', 'zuccaciye', 'züccaciye'], ['hediyelik', 'Hediyelik eşya', 'hediyelik hediye', 'hediye'], ['kozmetik', 'Kozmetik mağazası', 'kozmetik', 'kozmetik'],
      ['tekel', 'Tekel ve büfe', 'bufe', 'büfe'], ['bebek', 'Bebek mağazası', 'bebekurunleri', 'bebek']] },
  { id: 'ev', label: 'Mobilya ve ev', icon: 'frame', base: 'genel', phrases: 'genel', fonts: F('Josefin Sans', 700, 'Work Sans', 400, 'Sacramento'), palette: ['#8b6f47', '#f3ece2'],
    tags: 'mobilya evdekorasyonu', hl: 'genel', stickers: ['YENİ KOLEKSİYON', 'İNDİRİM', 'ÜCRETSİZ MONTAJ'],
    subs: [['mobilya', 'Mobilya mağazası', 'mobilya koltuktakimi yatakodasi', 'mobilya'], ['hali', 'Halı ve kilim', 'hali kilim', 'halı'], ['perde', 'Perde ve stor', 'perde stor', 'perde'],
      ['aydinlatma', 'Aydınlatma', 'aydinlatma avize', 'avize'], ['tekstil', 'Ev tekstili', 'evtekstili nevresim', 'nevresim'], ['yatak', 'Yatak ve baza', 'yatak baza', 'yatak'], ['dekor', 'Dekorasyon ürünleri', 'dekorasyon evdekor', 'dekor']] },
  { id: 'sanayi', label: 'Sanayi ve üretim', icon: 'gear', base: 'sanayi', phrases: 'sanayi', fonts: F('Oswald', 700, 'Inter', 500, 'Kaushan Script'), palette: ['#1d3557', '#e63946'],
    tags: 'sanayi uretim imalat', hl: 'sanayi', stickers: ['YERLİ ÜRETİM', 'KALİTE', 'GARANTİ', 'İHRACAT'],
    subs: [['fabrika', 'Fabrika ve üretim tesisi', 'fabrika uretim', 'fabrika'], ['metal', 'Metal, kaynak, demir doğrama', 'metal kaynak demir', 'kaynak'], ['cnc', 'CNC, torna, freze', 'cnc torna freze', 'cnc'],
      ['plastik', 'Plastik ve kalıp', 'plastik kalip', 'plastik'], ['tekstil', 'Tekstil üretimi', 'tekstil konfeksiyon', 'tekstil'], ['gida', 'Gıda üretimi', 'gidauretimi', 'gıda'], ['ambalaj', 'Ambalaj', 'ambalaj', 'ambalaj'],
      ['makine', 'Makine imalatı', 'makine', 'makine'], ['mermer', 'Mermer ve granit', 'mermer granit', 'mermer'], ['imalat', 'Mobilya imalatı', 'mobilyaimalati', 'atölye'], ['matbaa', 'Matbaa ve reklam baskı', 'matbaa', 'matbaa'],
      ['kimya', 'Kimya ve temizlik ürünleri', 'kimya', 'kimya'], ['ahsap', 'Ahşap ve marangoz', 'marangoz ahsap', 'marangoz']] },
  { id: 'tarim', label: 'Tarım ve hayvancılık', icon: 'sun', base: 'genel', phrases: 'genel', fonts: F('Barlow', 700, 'Nunito', 400, 'Dancing Script'), palette: ['#386641', '#f2e8cf'],
    tags: 'tarim ciftci dogal', hl: 'tarim', stickers: ['DOĞAL', 'YENİ HASAT', 'YERLİ', 'TAZE'],
    subs: [['ciftlik', 'Çiftlik', 'ciftlik', 'çiftlik'], ['sera', 'Sera', 'sera', 'sera'], ['zirai', 'Tohum, fide, zirai ilaç', 'zirai fide tohum', 'zirai'], ['sut', 'Süt ve süt ürünleri', 'sut peynir', 'süt peynir'],
      ['bal', 'Bal ve arıcılık', 'bal aricilik', 'bal'], ['zeytin', 'Zeytin ve zeytinyağı', 'zeytin zeytinyagi', 'zeytin'], ['bag', 'Bağ, üzüm, kuru üzüm', 'uzum bag kuruuzum', 'üzüm bağ'], ['makine', 'Tarım makineleri', 'tarimmakineleri traktor', 'traktör'],
      ['fidan', 'Fidancılık', 'fidan fidancilik', 'fidan'], ['hayvan', 'Hayvancılık ve besi', 'hayvancilik besi', 'hayvan'], ['yem', 'Yem bayii', 'yem', 'yem']] },
  { id: 'turizm', label: 'Turizm ve konaklama', icon: 'pin', base: 'genel', phrases: 'genel', fonts: F('Abril Fatface', 400, 'Raleway', 400, 'Sacramento'), palette: ['#0077b6', '#ffb703'],
    tags: 'tatil turizm otel', hl: 'turizm', stickers: ['ERKEN REZERVASYON', 'SON ODALAR', 'HER ŞEY DAHİL'],
    subs: [['otel', 'Otel', 'otel', 'otel'], ['butik', 'Butik otel', 'butikotel', 'butik'], ['pansiyon', 'Pansiyon', 'pansiyon', 'pansiyon'], ['bungalov', 'Bungalov ve glamping', 'bungalov glamping', 'bungalov'],
      ['tur', 'Tur şirketi', 'tur geziturlari', 'tur'], ['kamp', 'Kamp alanı', 'kamp', 'kamp'], ['beach', 'Plaj ve beach club', 'beachclub plaj', 'plaj'], ['transfer', 'Transfer ve VIP', 'transfer vip', 'transfer'], ['tekne', 'Tekne turu', 'tekneturu', 'tekne']] },
  { id: 'etkinlik', label: 'Düğün ve etkinlik', icon: 'sparkle', base: 'genel', phrases: 'genel', fonts: F('Cormorant Garamond', 700, 'Raleway', 400, 'Great Vibes'), palette: ['#b08968', '#fdf6ec'],
    tags: 'dugun nisan organizasyon', hl: 'etkinlik', stickers: ['TARİHLER DOLUYOR', 'YENİ SEZON', 'ÖZEL FİYAT'],
    subs: [['salon', 'Düğün salonu', 'dugunsalonu', 'salon'], ['kir', 'Kır düğünü mekanı', 'kirdugunu', 'kır'], ['organizasyon', 'Organizasyon', 'organizasyon dogumgunu', 'organizasyon'], ['fotograf', 'Düğün fotoğrafçısı', 'dugunfotografcisi', 'fotoğraf'],
      ['susleme', 'Süsleme ve gelin evi', 'gelinevisusleme', 'süsleme'], ['muzik', 'DJ ve müzik', 'dj dugunmuzik', 'dj'], ['ses', 'Ses ve ışık', 'sesisik', 'ses ışık'], ['nikah', 'Nikah şekeri ve hediyelik', 'nikahsekeri', 'nikah şekeri'],
      ['davetiye', 'Davetiye', 'davetiye', 'davetiye'], ['kina', 'Kına ve nişan', 'kina nisan', 'kına']] },
  { id: 'egitim', label: 'Eğitim', icon: 'pen', base: 'genel', phrases: 'genel', fonts: F('Nunito', 800, 'Nunito', 400, 'Pacifico'), palette: ['#3a86ff', '#ffbe0b'],
    tags: 'egitim', hl: 'egitim', stickers: ['KAYITLAR BAŞLADI', 'ERKEN KAYIT', 'DENEME SINAVI'],
    subs: [['kurs', 'Dershane ve kurs merkezi', 'kursmerkezi yks lgs', 'kurs'], ['okul', 'Özel okul', 'ozelokul', 'okul'], ['kres', 'Anaokulu ve kreş', 'anaokulu kres', 'kreş'], ['dil', 'Dil kursu', 'ingilizcekursu dilkursu', 'dil'],
      ['surucu', 'Sürücü kursu', 'surucukursu ehliyet', 'ehliyet'], ['muzik', 'Müzik kursu', 'muzikkursu', 'müzik'], ['dans', 'Dans okulu', 'dans', 'dans'], ['etut', 'Etüt ve özel ders', 'ozelders etut', 'özel ders'], ['sanat', 'Resim ve sanat atölyesi', 'resimkursu sanat', 'resim']] },
  { id: 'spor', label: 'Spor ve yaşam', icon: 'sun', base: 'genel', phrases: 'genel', fonts: F('Anton', 400, 'Barlow', 500, 'Kaushan Script'), palette: ['#ff006e', '#111111'],
    tags: 'spor fitness', hl: 'spor', stickers: ['ÜCRETSİZ DENEME', 'KAYIT', 'KAMPANYA'],
    subs: [['salon', 'Spor salonu', 'sporsalonu gym fitness', 'gym'], ['pilates', 'Pilates ve yoga', 'pilates yoga', 'pilates'], ['crossfit', 'Crossfit ve fonksiyonel', 'crossfit', 'crossfit'], ['dovus', 'Dövüş sporları', 'boks kickboks', 'boks'],
      ['yuzme', 'Yüzme', 'yuzmekursu', 'yüzme'], ['halisaha', 'Halı saha', 'halisaha', 'halı saha'], ['pt', 'Kişisel antrenör', 'personaltrainer', 'antrenör'], ['bisiklet', 'Bisiklet', 'bisiklet', 'bisiklet']] },
  { id: 'danismanlik', label: 'Hukuk, finans, danışmanlık', icon: 'clipboard', base: 'genel', phrases: 'genel', fonts: F('Bodoni Moda', 700, 'Manrope', 400, 'Great Vibes'), palette: ['#14213d', '#b08d57'],
    tags: 'danismanlik', hl: 'genel', stickers: ['BİLGİLENDİRME', 'DUYURU'],
    note: 'Avukatlık ve bazı meslekler için reklam yasağı vardır: tanıtım değil, bilgilendirme dili kullan.',
    subs: [['avukat', 'Avukat ve hukuk bürosu', 'hukuk avukat', 'avukat'], ['mali', 'Mali müşavir', 'malimusavir muhasebe', 'muhasebe'], ['sigorta', 'Sigorta acentesi', 'sigorta kasko', 'sigorta'],
      ['ik', 'İnsan kaynakları', 'insankaynaklari', 'ik'], ['danisman', 'Danışmanlık', 'danismanlik', 'danışman'], ['kredi', 'Kredi ve finans danışmanı', 'kredi', 'kredi'], ['tercuman', 'Tercüme bürosu', 'tercume', 'tercüme']] },
  { id: 'hizmet', label: 'Ev ve kişisel hizmetler', icon: 'tools', base: 'sanayi', phrases: 'sanayi', fonts: F('Montserrat', 800, 'Inter', 500, 'Kaushan Script'), palette: ['#2a9d8f', '#264653'],
    tags: 'hizmet', hl: 'hizmet', stickers: ['7/24', 'ÜCRETSİZ KEŞİF', 'GARANTİLİ', 'HIZLI SERVİS'],
    subs: [['temizlik', 'Temizlik şirketi', 'temizlik evtemizligi', 'temizlik'], ['hali', 'Halı yıkama', 'haliyikama', 'halı yıkama'], ['nakliyat', 'Evden eve nakliyat', 'evdenevenakliyat', 'nakliyat'], ['ilaclama', 'İlaçlama', 'ilaclama', 'ilaçlama'],
      ['kombi', 'Kombi ve klima servisi', 'kombiservisi klima', 'kombi'], ['beyaz', 'Beyaz eşya servisi', 'beyazesyaservisi', 'servis'], ['cilingir', 'Çilingir', 'cilingir', 'çilingir'], ['havuz', 'Havuz bakımı', 'havuz', 'havuz'],
      ['kuru', 'Kuru temizleme', 'kurutemizleme', 'kuru temizleme'], ['ayakkabi', 'Ayakkabı tamiri', 'ayakkabitamiri', 'tamir'], ['bakici', 'Çocuk ve yaşlı bakımı', 'bakici', 'bakıcı'], ['su', 'Su arıtma ve damacana', 'suaritma', 'su']] },
  { id: 'teknoloji', label: 'Teknoloji ve dijital', icon: 'phone', base: 'genel', phrases: 'genel', fonts: F('Manrope', 800, 'Inter', 400, 'Great Vibes'), palette: ['#3a0ca3', '#4cc9f0'],
    tags: 'teknoloji dijital', hl: 'genel', stickers: ['YENİ', 'KAMPANYA', 'TEKNİK SERVİS'],
    subs: [['yazilim', 'Yazılım', 'yazilim', 'yazılım'], ['web', 'Web ve dijital ajans', 'webtasarim dijitalajans', 'web'], ['tamir', 'Telefon ve bilgisayar tamiri', 'telefontamiri', 'tamir'],
      ['kamera', 'Güvenlik kamerası ve alarm', 'guvenlikkamerasi', 'kamera'], ['internet', 'İnternet sağlayıcı', 'internet', 'internet'], ['eticaret', 'E-ticaret', 'eticaret', 'e-ticaret'], ['oyun', 'Oyun ve e-spor', 'espor', 'oyun']] },
  { id: 'evcil', label: 'Evcil hayvan', icon: 'user', base: 'genel', phrases: 'genel', fonts: F('Poppins', 800, 'Nunito', 400, 'Pacifico'), palette: ['#ff7b00', '#3d405b'],
    tags: 'evcilhayvan', hl: 'genel', stickers: ['YENİ', 'KAMPANYA', 'RANDEVU'],
    subs: [['veteriner', 'Veteriner kliniği', 'veteriner', 'veteriner'], ['petshop', 'Pet shop', 'petshop', 'mama'], ['kuafor', 'Pet kuaför', 'petkuafor', 'tıraş'], ['otel', 'Pet otel ve pansiyon', 'petotel', 'pansiyon'], ['egitim', 'Köpek eğitimi', 'kopekegitimi', 'eğitim']] },
  { id: 'medya', label: 'Medya ve yaratıcı işler', icon: 'photos', base: 'genel', phrases: 'genel', fonts: F('Archivo Black', 400, 'Work Sans', 400, 'Sacramento'), palette: ['#111111', '#f72585'],
    tags: 'fotograf video sosyalmedya', hl: 'medya', stickers: ['YENİ İŞ', 'REZERVASYON', 'KAMPANYA'],
    subs: [['fotograf', 'Fotoğraf stüdyosu', 'fotografci fotografstudyosu', 'fotoğraf'], ['video', 'Video prodüksiyon', 'videoproduksiyon', 'video'], ['sosyal', 'Sosyal medya ajansı', 'sosyalmedyayonetimi', 'sosyal medya'],
      ['reklam', 'Reklam ajansı', 'reklamajansi', 'reklam'], ['grafik', 'Grafik tasarım', 'grafiktasarim', 'tasarım'], ['icerik', 'İçerik üretici', 'icerikuretici', 'içerik'], ['drone', 'Drone çekimi', 'dronecekimi', 'drone']] },
  { id: 'lojistik', label: 'Lojistik ve ulaşım', icon: 'right', base: 'sanayi', phrases: 'sanayi', fonts: F('Oswald', 700, 'Barlow', 500, 'Kaushan Script'), palette: ['#003049', '#f77f00'],
    tags: 'lojistik nakliye', hl: 'sanayi', stickers: ['HIZLI TESLİMAT', 'GÜVENLİ', 'ŞEHİRLER ARASI'],
    subs: [['kargo', 'Kargo ve kurye', 'kargo kurye', 'kargo'], ['nakliye', 'Nakliye ve taşımacılık', 'nakliye', 'nakliye'], ['depo', 'Depo', 'depo', 'depo'], ['gumruk', 'Gümrük müşavirliği', 'gumruk', 'gümrük'], ['taksi', 'Taksi ve servis taşımacılığı', 'taksi servis', 'taksi']] },
  { id: 'enerji', label: 'Enerji', icon: 'sun', base: 'sanayi', phrases: 'sanayi', fonts: F('Barlow', 800, 'Inter', 500, 'Kaushan Script'), palette: ['#0b6e4f', '#f9c80e'],
    tags: 'enerji', hl: 'sanayi', stickers: ['TASARRUF', 'ÜCRETSİZ KEŞİF'],
    subs: [['gunes', 'Güneş paneli (GES)', 'gunesenerjisi ges', 'güneş'], ['akaryakit', 'Akaryakıt istasyonu', 'akaryakit', 'akaryakıt'], ['dogalgaz', 'Doğalgaz tesisatı', 'dogalgaz', 'doğalgaz'], ['jenerator', 'Jeneratör', 'jenerator', 'jeneratör']] },
  { id: 'kurum', label: 'Kurum, dernek, belediye', icon: 'home', base: 'genel', phrases: 'genel', fonts: F('Montserrat', 800, 'Inter', 400, 'Great Vibes'), palette: ['#c1121f', '#003049'],
    tags: '', hl: 'genel', stickers: ['DUYURU', 'ETKİNLİK', 'ANMA'],
    subs: [['belediye', 'Belediye', 'belediye', 'belediye'], ['dernek', 'Dernek ve vakıf', 'dernek', 'dernek'], ['oda', 'Meslek odası ve birlik', 'meslekodasi', 'oda'], ['kooperatif', 'Kooperatif', 'kooperatif', 'kooperatif'], ['okul', 'Okul ve öğrenci kulübü', 'kulup', 'kulüp']] },
  { id: 'genel', label: 'Diğer', icon: 'dots', base: 'genel', phrases: 'genel', fonts: F('Montserrat', 800, 'Inter', 500, 'Great Vibes'), palette: ['#1f3a5f', '#c8a25a'],
    tags: '', hl: 'genel', stickers: ['YENİ', 'İNDİRİM', 'KAMPANYA', 'DUYURU'], subs: [] },
];

// Bazı alt mesleklerin ana dalından farklı duran görünüşü
const SUB_STYLE = {
  'guzellik.berber': { fonts: F('Bebas Neue', 400, 'Barlow', 500, 'Kaushan Script'), palette: ['#1a1a1a', '#b08d57'] },
  'guzellik.dovme': { fonts: F('Anton', 400, 'Barlow', 500, 'Kaushan Script'), palette: ['#111111', '#c1121f'] },
  'yemek.pastane': { fonts: F('Playfair Display', 700, 'Nunito', 400, 'Great Vibes'), palette: ['#e8a0b4', '#5c3d2e'] },
  'yemek.tatli': { fonts: F('Playfair Display', 700, 'Nunito', 400, 'Great Vibes'), palette: ['#7a4e2d', '#e9c46a'] },
  'yemek.burger': { fonts: F('Anton', 400, 'Poppins', 500, 'Kaushan Script'), palette: ['#e63946', '#ffb703'] },
  'yemek.vegan': { fonts: F('Outfit', 700, 'Nunito', 400, 'Sacramento'), palette: ['#2d6a4f', '#d8f3dc'] },
  'kafe.bar': { fonts: F('Abril Fatface', 400, 'Raleway', 400, 'Sacramento'), palette: ['#2b193d', '#e0a458'] },
  'otomotiv.yikama': { fonts: F('Exo 2', 800, 'Exo 2', 500, 'Kaushan Script'), palette: ['#0077b6', '#90e0ef'] },
  'otomotiv.motor': { fonts: F('Anton', 400, 'Barlow', 500, 'Kaushan Script'), palette: ['#111111', '#ff6b00'] },
  'giyim.gelinlik': { fonts: F('Cormorant Garamond', 700, 'Raleway', 400, 'Great Vibes'), palette: ['#f6f1eb', '#b08968'] },
  'giyim.cocuk': { fonts: F('Nunito', 800, 'Nunito', 400, 'Pacifico'), palette: ['#ff8fab', '#80b3ff'] },
  'emlak.luks': { fonts: F('Cinzel', 700, 'Raleway', 400, 'Great Vibes'), palette: ['#0f0f0f', '#c9a227'] },
  'saglik.dis': { palette: ['#0096c7', '#e0f7fa'] },
  'egitim.kres': { fonts: F('Nunito', 800, 'Nunito', 400, 'Pacifico'), palette: ['#ff6b6b', '#4ecdc4'] },
};

// Eski sektör kimlikleri → yeni dal
const LEGACY = { emlak: 'emlak', yemek: 'yemek', sanayi: 'sanayi', giyim: 'giyim', galeri: 'otomotiv', genel: 'genel' };
export const tradeById = id => TRADES.find(t => t.id === id) || null;
export const subOf = (trade, subId) => (trade?.subs || []).find(s => s[0] === subId) || null;

// Müşterinin dalı: { main, sub } (eski kartlarda sadece sector vardır)
export function tradeOf(client) {
  const tr = client?.trade;
  const main = tradeById(tr?.main) || tradeById(LEGACY[client?.sector] || '') || tradeById('genel');
  const sub = subOf(main, tr?.sub);
  return { main, sub };
}
export function tradeLabel(client) {
  const { main, sub } = tradeOf(client);
  return sub ? `${main.label} › ${sub[1]}` : main.label;
}

// Arama: ad, alt meslek, etiket ve anahtar kelimelerde
export function searchTrades(q) {
  const n = normTR(q || '').trim();
  if (!n) return TRADES.map(t => ({ main: t, subs: t.subs }));
  const out = [];
  for (const t of TRADES) {
    const mainHit = normTR(t.label).includes(n);
    const nameHits = t.subs.filter(s => normTR(s[1]).includes(n));
    const subs = t.subs.filter(s => normTR(`${s[1]} ${s[2]} ${s[3]}`).includes(n));
    if (mainHit || subs.length) out.push({ main: t, subs: mainHit ? t.subs : subs, score: mainHit ? 0 : nameHits.length ? 1 : 2 });
  }
  return out.sort((a, b) => a.score - b.score).map(({ main, subs }) => ({ main, subs }));
}

// Seçimin uygulamaya etkileri (saf). Kullanıcının elle değiştirdiği font ve renklere dokunmaz.
export function tradeProfile(client) {
  const { main, sub } = tradeOf(client);
  const style = (sub && SUB_STYLE[`${main.id}.${sub[0]}`]) || {};
  const words = s => String(s || '').split(/\s+/).filter(Boolean);
  const tags = [...words(sub?.[2]), ...words(main.tags)].filter((t, i, a) => a.indexOf(t) === i);
  return {
    main: main.id, sub: sub?.[0] || null, label: sub ? `${main.label} › ${sub[1]}` : main.label,
    base: main.base, phrases: main.phrases, fonts: style.fonts || main.fonts, palette: style.palette || main.palette, tags,
    highlight: main.hl, stickers: main.stickers, note: main.note || '',
    keywords: words(sub?.[3]).concat(words(main.label.toLocaleLowerCase('tr-TR'))),
    templateSectors: [main.id, main.base].filter((x, i, a) => a.indexOf(x) === i),
  };
}

// Müşteriye uygula: { client, changes: [Türkçe açıklamalar] }
export function applyTrade(client, mainId, subId = null, { prevFonts = null } = {}) {
  const c = { ...client };
  const main = tradeById(mainId) || tradeById('genel');
  const before = tradeProfile(client);
  c.trade = { main: main.id, sub: subOf(main, subId) ? subId : null };
  c.sector = main.base;
  const p = tradeProfile(c), changes = [];
  const pf = prevFonts || before.fonts;
  const fontsUntouched = !client.fonts || ['heading', 'body', 'script'].every(k => !client.fonts[k] || client.fonts[k] === pf[k]);
  if (fontsUntouched) {
    if (p.fonts.heading !== client.fonts?.heading || p.fonts.body !== client.fonts?.body) changes.push(`Fontlar: ${p.fonts.heading} ve ${p.fonts.body}`);
    c.fonts = { ...p.fonts };
  }
  const ownTags = String(client.hashtags || '').split(/[\s,]+/).map(t => t.replace(/^#+/, '')).filter(Boolean);
  const oldAuto = new Set(before.tags);
  if (!ownTags.length || ownTags.every(t => oldAuto.has(t))) {
    c.hashtags = p.tags.slice(0, 12).map(t => '#' + t).join(' ');
    if (c.hashtags !== (client.hashtags || '')) changes.push('Etiket listesi bu dala göre dolduruldu');
  }
  if (client.colorsAuto !== false && !client.logos?.original) {
    c.colors = { ...(client.colors || {}), primary: p.palette[0], secondary: p.palette[1], accent: p.palette[1] };
    changes.push('Renk önerisi kondu (logo yüklenince renkler logodan alınır)');
  }
  changes.push('Şablonlar, cümle bankası, hazır etiketler ve öne çıkan kapakları bu dala göre sıralanır');
  if (p.note) changes.push(p.note);
  return { client: c, changes, profile: p };
}

// Kısa yardımcılar: müşteri yoksa genel
export const phraseSector = client => client ? tradeProfile(client).phrases : 'genel';
export const templateSectors = client => client ? tradeProfile(client).templateSectors : null;

// Seçilen dala özel hazır etiketler (Ekle › Etiketler'de önce bunlar çıkar). base: genel hazır etiket listesi
export function tradeStickers(client, base = []) {
  if (!client?.trade?.main) return base;
  const shapes = ['pill', 'burst', 'ribbon', 'tag', 'circle', 'outline'], roles = ['accent', 'primary'];
  const have = new Set(base.map(p => p.text));
  const own = tradeProfile(client).stickers.filter(t => !have.has(t)).map((t, i) => {
    const words = t.split(' ');
    const shape = shapes[i % shapes.length];
    const text = shape === 'circle' && words.length > 1 ? words.join('\n') : t;
    return { id: 'tr-' + i, label: t.charAt(0) + t.slice(1).toLocaleLowerCase('tr-TR'), text, shape, role: roles[i % 2], ...(shape === 'outline' ? { color: '#ffffff' } : {}) };
  });
  const pri = new Set(tradeProfile(client).stickers);
  return [...own, ...base.filter(p => pri.has(p.text)), ...base.filter(p => !pri.has(p.text))];
}
