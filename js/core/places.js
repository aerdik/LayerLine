// Türkiye'nin 81 ili ve 973 ilçesi (TÜİK 2025 verisi, TurkiyeAPI derlemesi, MIT lisanslı; koordinatlar OpenStreetMap il merkezi).
// Satır: [plaka, il, enlem, boylam, bölge, 'ilçe|ilçe|…']. Hiçbir il varsayılan değildir; seçim kullanıcıdan gelir.
import { normTR } from './util.js';
const RAW = [
  [1, 'Adana', 36.986, 35.325, 'Akdeniz', 'Aladağ|Ceyhan|Çukurova|Feke|İmamoğlu|Karaisalı|Karataş|Kozan|Pozantı|Saimbeyli|Sarıçam|Seyhan|Tufanbeyli|Yumurtalık|Yüreğir'],
  [2, 'Adıyaman', 37.760, 38.277, 'Güneydoğu Anadolu', 'Merkez|Besni|Çelikhan|Gerger|Gölbaşı|Kahta|Samsat|Sincik|Tut'],
  [3, 'Afyonkarahisar', 38.757, 30.539, 'Ege', 'Merkez|Başmakçı|Bayat|Bolvadin|Çay|Çobanlar|Dazkırı|Dinar|Emirdağ|Evciler|Hocalar|İhsaniye|İscehisar|Kızılören|Sandıklı|Sinanpaşa|Sultandağı|Şuhut'],
  [4, 'Ağrı', 39.719, 43.050, 'Doğu Anadolu', 'Merkez|Diyadin|Doğubayazıt|Eleşkirt|Hamur|Patnos|Taşlıçay|Tutak'],
  [5, 'Amasya', 40.650, 35.833, 'Karadeniz', 'Merkez|Göynücek|Gümüşhacıköy|Hamamözü|Merzifon|Suluova|Taşova'],
  [6, 'Ankara', 39.921, 32.854, 'İç Anadolu', 'Akyurt|Altındağ|Ayaş|Bala|Beypazarı|Çamlıdere|Çankaya|Çubuk|Elmadağ|Etimesgut|Evren|Gölbaşı|Güdül|Haymana|Kahramankazan|Kalecik|Keçiören|Kızılcahamam|Mamak|Nallıhan|Polatlı|Pursaklar|Sincan|Şereflikoçhisar|Yenimahalle'],
  [7, 'Antalya', 36.887, 30.703, 'Akdeniz', 'Akseki|Aksu|Alanya|Demre|Döşemealtı|Elmalı|Finike|Gazipaşa|Gündoğmuş|İbradı|Kaş|Kemer|Kepez|Konyaaltı|Korkuteli|Kumluca|Manavgat|Muratpaşa|Serik'],
  [8, 'Artvin', 41.183, 41.829, 'Karadeniz', 'Merkez|Ardanuç|Arhavi|Borçka|Hopa|Kemalpaşa|Murgul|Şavşat|Yusufeli'],
  [9, 'Aydın', 37.848, 27.844, 'Ege', 'Bozdoğan|Buharkent|Çine|Didim|Efeler|Germencik|İncirliova|Karacasu|Karpuzlu|Koçarlı|Köşk|Kuşadası|Kuyucak|Nazilli|Söke|Sultanhisar|Yenipazar'],
  [10, 'Balıkesir', 39.647, 27.888, 'Marmara', 'Altıeylül|Ayvalık|Balya|Bandırma|Bigadiç|Burhaniye|Dursunbey|Edremit|Erdek|Gömeç|Gönen|Havran|İvrindi|Karesi|Kepsut|Manyas|Marmara|Savaştepe|Sındırgı|Susurluk'],
  [11, 'Bilecik', 40.144, 29.975, 'Marmara', 'Merkez|Bozüyük|Gölpazarı|İnhisar|Osmaneli|Pazaryeri|Söğüt|Yenipazar'],
  [12, 'Bingöl', 38.886, 40.497, 'Doğu Anadolu', 'Merkez|Adaklı|Genç|Karlıova|Kiğı|Solhan|Yayladere|Yedisu'],
  [13, 'Bitlis', 38.402, 42.108, 'Doğu Anadolu', 'Merkez|Adilcevaz|Ahlat|Güroymak|Hizan|Mutki|Tatvan'],
  [14, 'Bolu', 40.733, 31.611, 'Karadeniz', 'Merkez|Dörtdivan|Gerede|Göynük|Kıbrıscık|Mengen|Mudurnu|Seben|Yeniçağa'],
  [15, 'Burdur', 37.725, 30.289, 'Akdeniz', 'Merkez|Ağlasun|Altınyayla|Bucak|Çavdır|Çeltikçi|Gölhisar|Karamanlı|Kemer|Tefenni|Yeşilova'],
  [16, 'Bursa', 40.183, 29.068, 'Marmara', 'Büyükorhan|Gemlik|Gürsu|Harmancık|İnegöl|İznik|Karacabey|Keles|Kestel|Mudanya|Mustafakemalpaşa|Nilüfer|Orhaneli|Orhangazi|Osmangazi|Yenişehir|Yıldırım'],
  [17, 'Çanakkale', 40.146, 26.403, 'Marmara', 'Merkez|Ayvacık|Bayramiç|Biga|Bozcaada|Çan|Eceabat|Ezine|Gelibolu|Gökçeada|Lapseki|Yenice'],
  [18, 'Çankırı', 40.597, 33.621, 'Marmara', 'Merkez|Atkaracalar|Bayramören|Çerkeş|Eldivan|Ilgaz|Kızılırmak|Korgun|Kurşunlu|Orta|Şabanözü|Yapraklı'],
  [19, 'Çorum', 40.550, 34.954, 'Karadeniz', 'Merkez|Alaca|Bayat|Boğazkale|Dodurga|İskilip|Kargı|Laçin|Mecitözü|Oğuzlar|Ortaköy|Osmancık|Sungurlu|Uğurludağ'],
  [20, 'Denizli', 37.783, 29.097, 'Ege', 'Acıpayam|Babadağ|Baklan|Bekilli|Beyağaç|Bozkurt|Buldan|Çal|Çameli|Çardak|Çivril|Güney|Honaz|Kale|Merkezefendi|Pamukkale|Sarayköy|Serinhisar|Tavas'],
  [21, 'Diyarbakır', 37.916, 40.236, 'Güneydoğu Anadolu', 'Bağlar|Bismil|Çermik|Çınar|Çüngüş|Dicle|Eğil|Ergani|Hani|Hazro|Kayapınar|Kocaköy|Kulp|Lice|Silvan|Sur|Yenişehir'],
  [22, 'Edirne', 41.676, 26.559, 'Marmara', 'Merkez|Enez|Havsa|İpsala|Keşan|Lalapaşa|Meriç|Süloğlu|Uzunköprü'],
  [23, 'Elazığ', 38.675, 39.223, 'Doğu Anadolu', 'Merkez|Ağın|Alacakaya|Arıcak|Baskil|Karakoçan|Keban|Kovancılar|Maden|Palu|Sivrice'],
  [24, 'Erzincan', 39.747, 39.491, 'Doğu Anadolu', 'Merkez|Çayırlı|İliç|Kemah|Kemaliye|Otlukbeli|Refahiye|Tercan|Üzümlü'],
  [25, 'Erzurum', 39.906, 41.273, 'Doğu Anadolu', 'Aşkale|Aziziye|Çat|Hınıs|Horasan|İspir|Karaçoban|Karayazı|Köprüköy|Narman|Oltu|Olur|Palandöken|Pasinler|Pazaryolu|Şenkaya|Tekman|Tortum|Uzundere|Yakutiye'],
  [26, 'Eskişehir', 39.774, 30.519, 'İç Anadolu', 'Alpu|Beylikova|Çifteler|Günyüzü|Han|İnönü|Mahmudiye|Mihalgazi|Mihalıççık|Odunpazarı|Sarıcakaya|Seyitgazi|Sivrihisar|Tepebaşı'],
  [27, 'Gaziantep', 37.063, 37.379, 'Güneydoğu Anadolu', 'Araban|İslahiye|Karkamış|Nizip|Nurdağı|Oğuzeli|Şahinbey|Şehitkamil|Yavuzeli'],
  [28, 'Giresun', 40.917, 38.385, 'Karadeniz', 'Merkez|Alucra|Bulancak|Çamoluk|Çanakçı|Dereli|Doğankent|Espiye|Eynesil|Görele|Güce|Keşap|Piraziz|Şebinkarahisar|Tirebolu|Yağlıdere'],
  [29, 'Gümüşhane', 40.462, 39.476, 'Karadeniz', 'Merkez|Kelkit|Köse|Kürtün|Şiran|Torul'],
  [30, 'Hakkari', 37.577, 43.738, 'Güneydoğu Anadolu', 'Merkez|Çukurca|Derecik|Şemdinli|Yüksekova'],
  [31, 'Hatay', 36.203, 36.160, 'Akdeniz', 'Altınözü|Antakya|Arsuz|Belen|Defne|Dörtyol|Erzin|Hassa|İskenderun|Kırıkhan|Kumlu|Payas|Reyhanlı|Samandağ|Yayladağı'],
  [32, 'Isparta', 37.764, 30.555, 'Akdeniz', 'Merkez|Aksu|Atabey|Eğirdir|Gelendost|Gönen|Keçiborlu|Senirkent|Sütçüler|Şarkikaraağaç|Uluborlu|Yalvaç|Yenişarbademli'],
  [33, 'Mersin', 36.798, 34.630, 'Akdeniz', 'Akdeniz|Anamur|Aydıncık|Bozyazı|Çamlıyayla|Erdemli|Gülnar|Mezitli|Mut|Silifke|Tarsus|Toroslar|Yenişehir'],
  [34, 'İstanbul', 41.006, 28.976, 'Marmara', 'Adalar|Arnavutköy|Ataşehir|Avcılar|Bağcılar|Bahçelievler|Bakırköy|Başakşehir|Bayrampaşa|Beşiktaş|Beykoz|Beylikdüzü|Beyoğlu|Büyükçekmece|Çatalca|Çekmeköy|Esenler|Esenyurt|Eyüpsultan|Fatih|Gaziosmanpaşa|Güngören|Kadıköy|Kağıthane|Kartal|Küçükçekmece|Maltepe|Pendik|Sancaktepe|Sarıyer|Silivri|Sultanbeyli|Sultangazi|Şile|Şişli|Tuzla|Ümraniye|Üsküdar|Zeytinburnu'],
  [35, 'İzmir', 38.419, 27.128, 'Ege', 'Aliağa|Balçova|Bayındır|Bayraklı|Bergama|Beydağ|Bornova|Buca|Çeşme|Çiğli|Dikili|Foça|Gaziemir|Güzelbahçe|Karabağlar|Karaburun|Karşıyaka|Kemalpaşa|Kınık|Kiraz|Konak|Menderes|Menemen|Narlıdere|Ödemiş|Seferihisar|Selçuk|Tire|Torbalı|Urla'],
  [36, 'Kars', 40.607, 43.095, 'Doğu Anadolu', 'Merkez|Akyaka|Arpaçay|Digor|Kağızman|Sarıkamış|Selim|Susuz'],
  [37, 'Kastamonu', 41.377, 33.777, 'Karadeniz', 'Merkez|Abana|Ağlı|Araç|Azdavay|Bozkurt|Cide|Çatalzeytin|Daday|Devrekani|Doğanyurt|Hanönü|İhsangazi|İnebolu|Küre|Pınarbaşı|Seydiler|Şenpazar|Taşköprü|Tosya'],
  [38, 'Kayseri', 38.722, 35.487, 'İç Anadolu', 'Akkışla|Bünyan|Develi|Felahiye|Hacılar|İncesu|Kocasinan|Melikgazi|Özvatan|Pınarbaşı|Sarıoğlan|Sarız|Talas|Tomarza|Yahyalı|Yeşilhisar'],
  [39, 'Kırklareli', 41.737, 27.224, 'Marmara', 'Merkez|Babaeski|Demirköy|Kofçaz|Lüleburgaz|Pehlivanköy|Pınarhisar|Vize'],
  [40, 'Kırşehir', 39.146, 34.161, 'İç Anadolu', 'Merkez|Akçakent|Akpınar|Boztepe|Çiçekdağı|Kaman|Mucur'],
  [41, 'Kocaeli', 40.765, 29.941, 'Marmara', 'Başiskele|Çayırova|Darıca|Derince|Dilovası|Gebze|Gölcük|İzmit|Kandıra|Karamürsel|Kartepe|Körfez'],
  [42, 'Konya', 37.873, 32.492, 'İç Anadolu', 'Ahırlı|Akören|Akşehir|Altınekin|Beyşehir|Bozkır|Cihanbeyli|Çeltik|Çumra|Derbent|Derebucak|Doğanhisar|Emirgazi|Ereğli|Güneysınır|Hadim|Halkapınar|Hüyük|Ilgın|Kadınhanı|Karapınar|Karatay|Kulu|Meram|Sarayönü|Selçuklu|Seydişehir|Taşkent|Tuzlukçu|Yalıhüyük|Yunak'],
  [43, 'Kütahya', 39.420, 29.986, 'Ege', 'Merkez|Altıntaş|Aslanapa|Çavdarhisar|Domaniç|Dumlupınar|Emet|Gediz|Hisarcık|Pazarlar|Simav|Şaphane|Tavşanlı'],
  [44, 'Malatya', 38.349, 38.319, 'Doğu Anadolu', 'Akçadağ|Arapgir|Arguvan|Battalgazi|Darende|Doğanşehir|Doğanyol|Hekimhan|Kale|Kuluncak|Pütürge|Yazıhan|Yeşilyurt'],
  [45, 'Manisa', 38.613, 27.433, 'Ege', 'Ahmetli|Akhisar|Alaşehir|Demirci|Gölmarmara|Gördes|Kırkağaç|Köprübaşı|Kula|Salihli|Sarıgöl|Saruhanlı|Selendi|Soma|Şehzadeler|Turgutlu|Yunusemre'],
  [46, 'Kahramanmaraş', 37.581, 36.928, 'Akdeniz', 'Afşin|Andırın|Çağlayancerit|Dulkadiroğlu|Ekinözü|Elbistan|Göksun|Nurhak|Onikişubat|Pazarcık|Türkoğlu'],
  [47, 'Mardin', 37.313, 40.735, 'Güneydoğu Anadolu', 'Artuklu|Dargeçit|Derik|Kızıltepe|Mazıdağı|Midyat|Nusaybin|Ömerli|Savur|Yeşilli'],
  [48, 'Muğla', 37.215, 28.364, 'Ege', 'Bodrum|Dalaman|Datça|Fethiye|Kavaklıdere|Köyceğiz|Marmaris|Menteşe|Milas|Ortaca|Seydikemer|Ula|Yatağan'],
  [49, 'Muş', 38.732, 41.490, 'Doğu Anadolu', 'Merkez|Bulanık|Hasköy|Korkut|Malazgirt|Varto'],
  [50, 'Nevşehir', 38.625, 34.715, 'İç Anadolu', 'Merkez|Acıgöl|Avanos|Derinkuyu|Gülşehir|Hacıbektaş|Kozaklı|Ürgüp'],
  [51, 'Niğde', 37.970, 34.676, 'İç Anadolu', 'Merkez|Altunhisar|Bor|Çamardı|Çiftlik|Ulukışla'],
  [52, 'Ordu', 40.985, 37.880, 'Karadeniz', 'Akkuş|Altınordu|Aybastı|Çamaş|Çatalpınar|Çaybaşı|Fatsa|Gölköy|Gülyalı|Gürgentepe|İkizce|Kabadüz|Kabataş|Korgan|Kumru|Mesudiye|Perşembe|Ulubey|Ünye'],
  [53, 'Rize', 41.025, 40.520, 'Karadeniz', 'Merkez|Ardeşen|Çamlıhemşin|Çayeli|Derepazarı|Fındıklı|Güneysu|Hemşin|İkizdere|İyidere|Kalkandere|Pazar'],
  [54, 'Sakarya', 40.773, 30.404, 'Marmara', 'Adapazarı|Akyazı|Arifiye|Erenler|Ferizli|Geyve|Hendek|Karapürçek|Karasu|Kaynarca|Kocaali|Pamukova|Sapanca|Serdivan|Söğütlü|Taraklı'],
  [55, 'Samsun', 41.295, 36.332, 'Karadeniz', '19 Mayıs|Alaçam|Asarcık|Atakum|Ayvacık|Bafra|Canik|Çarşamba|Havza|İlkadım|Kavak|Ladik|Salıpazarı|Tekkeköy|Terme|Vezirköprü|Yakakent'],
  [56, 'Siirt', 37.927, 41.942, 'Güneydoğu Anadolu', 'Merkez|Baykan|Eruh|Kurtalan|Pervari|Şirvan|Tillo'],
  [57, 'Sinop', 42.027, 35.151, 'Karadeniz', 'Merkez|Ayancık|Boyabat|Dikmen|Durağan|Erfelek|Gerze|Saraydüzü|Türkeli'],
  [58, 'Sivas', 39.750, 37.015, 'İç Anadolu', 'Merkez|Akıncılar|Altınyayla|Divriği|Doğanşar|Gemerek|Gölova|Gürün|Hafik|İmranlı|Kangal|Koyulhisar|Suşehri|Şarkışla|Ulaş|Yıldızeli|Zara'],
  [59, 'Tekirdağ', 40.978, 27.511, 'Marmara', 'Çerkezköy|Çorlu|Ergene|Hayrabolu|Kapaklı|Malkara|Marmaraereğlisi|Muratlı|Saray|Süleymanpaşa|Şarköy'],
  [60, 'Tokat', 40.323, 36.552, 'Karadeniz', 'Merkez|Almus|Artova|Başçiftlik|Erbaa|Niksar|Pazar|Reşadiye|Sulusaray|Turhal|Yeşilyurt|Zile'],
  [61, 'Trabzon', 41.005, 39.730, 'Karadeniz', 'Akçaabat|Araklı|Arsin|Beşikdüzü|Çarşıbaşı|Çaykara|Dernekpazarı|Düzköy|Hayrat|Köprübaşı|Maçka|Of|Ortahisar|Sürmene|Şalpazarı|Tonya|Vakfıkebir|Yomra'],
  [62, 'Tunceli', 39.106, 39.548, 'Doğu Anadolu', 'Merkez|Çemişgezek|Hozat|Mazgirt|Nazımiye|Ovacık|Pertek|Pülümür'],
  [63, 'Şanlıurfa', 37.160, 38.792, 'Güneydoğu Anadolu', 'Akçakale|Birecik|Bozova|Ceylanpınar|Eyyübiye|Halfeti|Haliliye|Harran|Hilvan|Karaköprü|Siverek|Suruç|Viranşehir'],
  [64, 'Uşak', 38.674, 29.406, 'Ege', 'Merkez|Banaz|Eşme|Karahallı|Sivaslı|Ulubey'],
  [65, 'Van', 38.501, 43.395, 'Doğu Anadolu', 'Bahçesaray|Başkale|Çaldıran|Çatak|Edremit|Erciş|Gevaş|Gürpınar|İpekyolu|Muradiye|Özalp|Saray|Tuşba'],
  [66, 'Yozgat', 39.822, 34.808, 'İç Anadolu', 'Merkez|Akdağmadeni|Aydıncık|Boğazlıyan|Çandır|Çayıralan|Çekerek|Kadışehri|Saraykent|Sarıkaya|Sorgun|Şefaatli|Yenifakılı|Yerköy'],
  [67, 'Zonguldak', 41.453, 31.788, 'Karadeniz', 'Merkez|Alaplı|Çaycuma|Devrek|Ereğli|Gökçebey|Kilimli|Kozlu'],
  [68, 'Aksaray', 38.371, 34.027, 'İç Anadolu', 'Merkez|Ağaçören|Eskil|Gülağaç|Güzelyurt|Ortaköy|Sarıyahşi|Sultanhanı'],
  [69, 'Bayburt', 40.255, 40.221, 'Karadeniz', 'Merkez|Aydıntepe|Demirözü'],
  [70, 'Karaman', 37.181, 33.219, 'İç Anadolu', 'Merkez|Ayrancı|Başyayla|Ermenek|Kazımkarabekir|Sarıveliler'],
  [71, 'Kırıkkale', 39.841, 33.506, 'İç Anadolu', 'Merkez|Bahşılı|Balışeyh|Çelebi|Delice|Karakeçili|Keskin|Sulakyurt|Yahşihan'],
  [72, 'Batman', 37.884, 41.128, 'Güneydoğu Anadolu', 'Merkez|Beşiri|Gercüş|Hasankeyf|Kozluk|Sason'],
  [73, 'Şırnak', 37.522, 42.457, 'Güneydoğu Anadolu', 'Merkez|Beytüşşebap|Cizre|Güçlükonak|İdil|Silopi|Uludere'],
  [74, 'Bartın', 41.635, 32.337, 'Karadeniz', 'Merkez|Amasra|Kurucaşile|Ulus'],
  [75, 'Ardahan', 41.110, 42.704, 'Doğu Anadolu', 'Merkez|Çıldır|Damal|Göle|Hanak|Posof'],
  [76, 'Iğdır', 39.922, 44.047, 'Doğu Anadolu', 'Merkez|Aralık|Karakoyunlu|Tuzluca'],
  [77, 'Yalova', 40.658, 29.270, 'Marmara', 'Merkez|Altınova|Armutlu|Çınarcık|Çiftlikköy|Termal'],
  [78, 'Karabük', 41.196, 32.623, 'Karadeniz', 'Merkez|Eflani|Eskipazar|Ovacık|Safranbolu|Yenice'],
  [79, 'Kilis', 36.717, 37.115, 'Güneydoğu Anadolu', 'Merkez|Elbeyli|Musabeyli|Polateli'],
  [80, 'Osmaniye', 37.073, 36.251, 'Akdeniz', 'Merkez|Bahçe|Düziçi|Hasanbeyli|Kadirli|Sumbas|Toprakkale'],
  [81, 'Düzce', 40.839, 31.160, 'Karadeniz', 'Merkez|Akçakoca|Cumayeri|Çilimli|Gölyaka|Gümüşova|Kaynaşlı|Yığılca'],
];
export const PROVINCES = RAW.map(([plate, name, lat, lon, region, ds]) => ({ plate, id: 'il' + plate, name, lat, lon, region, districts: ds.split('|') }));
export const DISTRICT_COUNT = PROVINCES.reduce((s, p) => s + p.districts.length, 0);
export const provinceByPlate = n => PROVINCES.find(p => p.plate === +n) || null;
const key = s => normTR(String(s || '')).replace(/[^a-z0-9]/g, '');
export const provinceByName = name => { const k = key(name); return k ? PROVINCES.find(p => key(p.name) === k) || null : null; };
// "Turgutlu, Manisa" / "Manisa Turgutlu" / "turgutlu" gibi serbest yazıdan il ve ilçe bulur
export function findPlace(text) {
  const words = String(text || '').split(/[\s,/·\-]+/).map(key).filter(Boolean);
  if (!words.length) return null;
  let prov = null, dist = null;
  for (const w of words) { const p = PROVINCES.find(x => key(x.name) === w); if (p) { prov = p; break; } }
  for (const w of words) {
    const pool = prov ? [prov] : PROVINCES;
    for (const p of pool) { const d = p.districts.find(x => key(x) === w && x !== 'Merkez'); if (d) { dist = d; prov = prov || p; break; } }
    if (dist) break;
  }
  return prov ? { province: prov, district: dist } : null;
}
// Arama: il ya da ilçe adının başından eşleşenler önce; en çok `limit` sonuç
export function searchPlaces(q, limit = 30) {
  const k = key(q); if (!k) return [];
  const out = [];
  for (const p of PROVINCES) {
    const pk = key(p.name);
    if (pk.includes(k)) out.push({ province: p, district: null, score: pk.startsWith(k) ? 0 : 2 });
    for (const d of p.districts) { const dk = key(d); if (d !== 'Merkez' && dk.includes(k)) out.push({ province: p, district: d, score: dk.startsWith(k) ? 1 : 3 }); }
  }
  return out.sort((a, b) => a.score - b.score || a.province.name.localeCompare(b.province.name, 'tr')).slice(0, limit);
}
export const placeLabel = (prov, dist) => (!prov ? '' : dist && dist !== 'Merkez' ? `${dist}, ${prov.name}` : prov.name);
// Birkaç ilçenin kendi koordinatı (il merkezinden uzak olanlar); diğerleri il merkezini kullanır.
const DISTRICT_COORDS = {
  'Manisa/Turgutlu': [38.5, 27.7], 'Muğla/Bodrum': [37.034, 27.43], 'İzmir/Çeşme': [38.324, 26.303], 'Muğla/Fethiye': [36.622, 29.116],
  'Muğla/Marmaris': [36.855, 28.274], 'Antalya/Alanya': [36.544, 31.999], 'Antalya/Kemer': [36.6, 30.56], 'Aydın/Kuşadası': [37.858, 27.261],
  'Aydın/Didim': [37.375, 27.268], 'Balıkesir/Ayvalık': [39.319, 26.694], 'Balıkesir/Edremit': [39.596, 27.024], 'Çanakkale/Ayvacık': [39.6, 26.4],
};
// Seçilen il/ilçe için güneş hesabında kullanılacak nokta
export function placeCoords(il, ilce) {
  const p = typeof il === 'object' ? il : provinceByName(il); if (!p) return null;
  const c = ilce && DISTRICT_COORDS[`${p.name}/${ilce}`];
  return { lat: c ? c[0] : p.lat, lon: c ? c[1] : p.lon, name: placeLabel(p, ilce) };
}
