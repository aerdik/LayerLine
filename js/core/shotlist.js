// Çekim yardımcısı: meslek dalına göre çekim listesi ve ipuçları. Sahada tek tek işaretlenir, metin olarak kopyalanır.
// Çekim: [id, başlık, ipucu, ışık (golden | blue | day | any), yön (yatay | dikey | kare)]
import { tradeOf } from './trades.js';

const S = (id, title, tip, light = 'any', frame = 'yatay') => ({ id, title, tip, light, frame });

const LISTS = {
  emlak: { tips: ['Bütün ışıkları ve perdeleri aç, dağınıklığı kadraj dışına al.', 'Tripod ve 3–5 pozluk HDR çek; pencere dışı yanmasın.', 'Kamera göğüs hizasında, dikey çizgiler dik olsun.', 'Geniş açı kullan ama 16 mm’den (tam kare) daha geniş gitme.', 'Klozet kapağını kapat, aynada kendini gösterme.'],
    shots: [S('dis', 'Dış cephe (tam görünüm)', 'Cephe güneş alırken çek. Aşağıdaki saat önerisine bak.', 'day'), S('dis-aksam', 'Dış cephe akşam (ışıklar yanık)', 'Mavi saatte içerideki bütün ışıklar açık.', 'blue'),
      S('giris', 'Giriş ve kapı', 'Kapı açık, paspas düz.'), S('salon', 'Salon (köşeden geniş)', 'Odanın en uzak köşesinden, iki duvar görünsün.'), S('salon2', 'Salon (ters açı)', 'Pencereye sırtını dön, ikinci kare.'),
      S('mutfak', 'Mutfak', 'Tezgâhı boşalt, bir kase meyve yeter.'), S('mutfak-detay', 'Mutfak detayı (ankastre, tezgâh)', 'Yakın plan, ışığı yandan al.', 'any', 'dikey'),
      S('yatak', 'Yatak odası', 'Yatağı düzelt, yastıklar simetrik.'), S('cocuk', 'Diğer odalar', 'Her odadan en az bir geniş kare.'), S('banyo', 'Banyo', 'Havlular katlı, klozet kapalı.', 'any', 'dikey'),
      S('balkon', 'Balkon ve manzara', 'Manzaranın en iyi göründüğü açı.', 'golden'), S('bahce', 'Bahçe, havuz, otopark', 'Varsa ortak alanlar.', 'golden'),
      S('detay', 'Öne çıkan detaylar (şömine, parke, vitrin)', 'Satışa yardım eden 3–4 yakın plan.', 'any', 'dikey'), S('cevre', 'Çevre ve sokak', 'Okul, park, ulaşım gibi yakın yerler.'),
      S('dikey', 'Hikâye/reels için dikey kareler', 'Her önemli odadan bir dikey kare de çek.', 'any', 'dikey')],
    subs: { arsa: [S('drone', 'Havadan genel görünüm', 'Parsel sınırını sonra çizmek için tam üstten bir kare.', 'day'), S('yol', 'Yol cephesi', 'Yola bağlantıyı gösteren kare.'), S('tabela', 'İmar/parsel tabelası', 'Varsa ada-parsel bilgisi.')],
      luks: [S('havuz', 'Havuz ve dış yaşam alanı', 'Altın saatte, su yüzeyi sakin.', 'golden'), S('alacakaranlik', 'Alacakaranlık villa', 'Bütün dış aydınlatma açık.', 'blue')],
      ticari: [S('vitrin', 'Vitrin ve tabela cephesi', 'Cadde trafiğini gösteren bir kare.'), S('m2', 'İç hacim (en geniş açı)', 'Metrekareyi hissettiren köşe kadrajı.')] } },
  insaat: { tips: ['Önce/sonra için aynı noktadan, aynı yükseklikten çek.', 'İş güvenliği: ekipte baret ve yelek olsun.', 'İlerlemeyi her hafta aynı açıdan belgele.'],
    shots: [S('once', 'Önce hâli', 'Sonra aynı noktadan tekrar çekeceksin, yerini işaretle.'), S('surec', 'Çalışma anı', 'Usta elleri ve alet yakın plan.', 'any', 'dikey'), S('malzeme', 'Malzeme ve kalite detayı', 'Marka ve doku görünsün.'),
      S('sonra', 'Sonra hâli', 'Önce karesiyle aynı açı.'), S('ekip', 'Ekip fotoğrafı', 'Doğal ışıkta, logolu kıyafetle.'), S('dis', 'Bina dış cephe', 'Cephe güneş alırken.', 'day'), S('drone', 'Şantiye havadan', 'İlerleme takibi için.')] },
  yemek: { tips: ['Pencere ışığı en iyisi; flaş kullanma.', 'Yemek sıcakken ve buharı varken çek.', 'Üstten (flat lay) ve 45° iki açı dene.', 'Tabak kenarını temizle, bir çatal/peçete yeter.'],
    shots: [S('imza', 'İmza ürün (45°)', 'Yanal pencere ışığı, arka plan sade.', 'day', 'kare'), S('ustten', 'Masa üstten (flat lay)', 'Birden çok tabak, düzenli yerleşim.', 'day', 'kare'),
      S('hazirlik', 'Hazırlık anı', 'Usta eli, ateş, tava hareketi.', 'any', 'dikey'), S('mekan', 'Mekân genel', 'Masalar düzenli, ışıklar açık.'), S('mekan-dolu', 'Müşterili mekân', 'Yüzleri göstermeden doluluk hissi.'),
      S('ekip', 'Ekip ve şef', 'Önlüklü, gülümseyen.'), S('detay', 'Malzeme detayları', 'Taze sebze, baharat, ekmek.', 'any', 'dikey'), S('dis', 'Dış cephe ve tabela', 'Akşam tabela ışığı yanarken.', 'blue'),
      S('menu', 'Menü ve fiyat panosu', 'Okunur, düz açıdan.'), S('paket', 'Paket servis sunumu', 'Logolu poşet ve kutular.')] },
  kafe: { tips: ['Fincanı pencere kenarına al, köpük sanatı taze olsun.', 'Eller ve hareket: döküş, karıştırma.', 'Mekânın köşe dekorlarını hikâye için ayrı çek.'],
    shots: [S('kahve', 'İmza kahve (yan açı)', 'Köpük deseni net, arka plan bulanık.', 'day', 'dikey'), S('dokus', 'Döküş anı', 'Seri çekim kullan.', 'any', 'dikey'), S('tatli', 'Tatlı ve eşlikçi', 'Kahveyle birlikte.', 'day', 'kare'),
      S('bar', 'Bar ve makine', 'Barista çalışırken.'), S('mekan', 'Mekân genel', 'Gün ışığı içerideyken.'), S('kose', 'Köşe ve dekor detayları', 'Bitki, kitap, aydınlatma.', 'any', 'dikey'),
      S('dis', 'Dış cephe ve masa', 'Akşam ışıklar yanarken.', 'blue'), S('menu', 'Menü panosu', 'Okunur, düz açıdan.'), S('ekip', 'Barista portresi', 'Doğal ışıkta.')] },
  otomotiv: { tips: ['Aracı yıka, lastikleri parlat, plakayı sonra kapat.', 'Altın saatte, arka planı sade bir yerde çek.', 'Ön tekerleği hafif kameraya doğru çevir.', 'Polarize filtre camdaki yansımayı keser.'],
    shots: [S('on34', 'Ön çapraz (3/4)', 'En çok satan kare; tekerlek kameraya dönük.', 'golden'), S('arka34', 'Arka çapraz', 'Stop lambaları yanık olabilir.', 'golden'), S('yan', 'Tam yan', 'Diz hizasından.'),
      S('on', 'Tam ön', 'Farlar yanık.'), S('ic', 'İç mekân (ön konsol)', 'Arka koltuktan geniş.'), S('koltuk', 'Koltuklar', 'Deri dokusu görünsün.'), S('gosterge', 'Gösterge ve km', 'Kontak açık.'),
      S('jant', 'Jant ve lastik', 'Yakın plan.', 'any', 'dikey'), S('motor', 'Motor bölümü', 'Temiz ve kuru.'), S('bagaj', 'Bagaj', 'Boş ve temiz.'), S('detay', 'Logo ve detaylar', 'Far, amblem, dikiş.', 'any', 'dikey')] },
  guzellik: { tips: ['Yüz için yumuşak, önden ışık; halka ışık iyi gider.', 'Önce/sonra için aynı ışık, aynı açı, aynı mesafe.', 'Müşterinin paylaşım iznini almayı unutma.'],
    shots: [S('once', 'İşlem öncesi', 'Sabit ışık ve açı; yerini işaretle.'), S('surec', 'İşlem anı', 'Eller ve aletler yakın plan.', 'any', 'dikey'), S('sonra', 'İşlem sonrası', 'Önce karesiyle aynı açı.'),
      S('detay', 'Detay (tırnak, saç ucu, kaş)', 'Makro yakın plan.', 'any', 'kare'), S('urun', 'Kullanılan ürünler', 'Raf veya düzenli masa.', 'any', 'kare'), S('salon', 'Salon genel', 'Temiz ve ışıklı.'),
      S('ekip', 'Uzman portresi', 'Önlüklü, güven veren.'), S('dis', 'Tabela ve giriş', 'Akşam ışıklı.', 'blue')] },
  saglik: { tips: ['Hasta yüzünü gösterme; izin yoksa hiç çekme.', 'Temiz, ferah, aydınlık bir his ver.', 'Cihazları markası okunur çek.'],
    shots: [S('bekleme', 'Bekleme salonu', 'Boş ve düzenli.'), S('oda', 'Muayene/tedavi odası', 'Geniş açı, ışık açık.'), S('cihaz', 'Cihaz ve donanım', 'Yakın plan.', 'any', 'dikey'),
      S('hekim', 'Hekim portresi', 'Önlüklü, sade arka plan.', 'any', 'dikey'), S('ekip', 'Ekip fotoğrafı', 'Herkes üniformalı.'), S('dis', 'Bina ve tabela', 'Gündüz, tabela okunur.', 'day')] },
  giyim: { tips: ['Ürünü ütüle, etiketleri gizle.', 'Düz fon ve manken çekimi ayrı ayrı yap.', 'Kumaş dokusu için yan ışık.'],
    shots: [S('urun', 'Ürün düz fon (ön)', 'Beyaz veya gri fon.', 'any', 'dikey'), S('arka', 'Ürün arka', 'Aynı ışıkta.', 'any', 'dikey'), S('model', 'Model üzerinde (boy)', 'Doğal ışıkta, sade mekân.', 'golden', 'dikey'),
      S('kombin', 'Kombin', 'Ayakkabı ve aksesuarla.', 'any', 'dikey'), S('doku', 'Kumaş ve dikiş detayı', 'Yan ışıkla makro.', 'any', 'kare'), S('flatlay', 'Flat lay', 'Üstten, düzenli yerleşim.', 'day', 'kare'),
      S('magaza', 'Mağaza içi', 'Askılar düzenli.'), S('vitrin', 'Vitrin', 'Yansımaya dikkat; akşam ışıklı.', 'blue')] },
  taki: { tips: ['Makro lens veya telefonun makro modu.', 'Siyah kadife ve beyaz fon dene.', 'Parıltı için küçük noktasal ışık.'],
    shots: [S('urun', 'Ürün makro', 'Taşlar net.', 'any', 'kare'), S('uzerinde', 'Takılı hâli (el, boyun)', 'Doğal ten ışığı.', 'day', 'dikey'), S('kutu', 'Kutu ve sunum', 'Hediye hissi.', 'any', 'kare'),
      S('koleksiyon', 'Koleksiyon dizilimi', 'Simetrik.', 'any', 'kare'), S('vitrin', 'Vitrin', 'Yansıma olmasın.'), S('atolye', 'Atölye ve el işçiliği', 'Usta eli.', 'any', 'dikey')] },
  magaza: { tips: ['Rafları doldur ve hizala.', 'Fiyat etiketleri okunur olsun.', 'Kampanya ürünlerini öne al.'],
    shots: [S('dis', 'Dış cephe ve tabela', 'Gündüz ve akşam iki kare.', 'day'), S('ic', 'Mağaza içi genel', 'Ön kapıdan.'), S('raf', 'Raflar ve reyonlar', 'Düz açı.'), S('urun', 'Öne çıkan ürünler', 'Yakın plan.', 'any', 'kare'),
      S('kasa', 'Kasa ve karşılama', 'Gülen çalışan.'), S('ekip', 'Ekip', 'Logolu kıyafetle.'), S('kampanya', 'Kampanya köşesi', 'Fiyat görünsün.', 'any', 'dikey')] },
  ev: { tips: ['Ürünü yaşam alanı içinde göster.', 'Gün ışığı ve sıcak bir kare.', 'Ölçü hissi için yanına bilinen bir obje koy.'],
    shots: [S('yasam', 'Yaşam alanında ürün', 'Dekor içinde geniş kare.', 'day'), S('urun', 'Ürün tek başına', 'Sade fon.', 'any', 'kare'), S('doku', 'Malzeme ve doku', 'Ahşap, kumaş yakın plan.', 'any', 'dikey'),
      S('ozellik', 'Özellik gösterimi', 'Açılan, katlanan parçalar.'), S('showroom', 'Showroom genel', 'Işıklar açık.'), S('ekip', 'Ekip ve atölye', 'Üretim anı.')] },
  sanayi: { tips: ['İş güvenliği ekipmanı tam olsun.', 'Makine hareketini seri çekimle yakala.', 'Kıvılcım ve hareket için hızlı enstantane.'],
    shots: [S('tesis', 'Tesis dış görünüm', 'Gündüz, logo görünür.', 'day'), S('hat', 'Üretim hattı', 'Geniş açı.'), S('makine', 'Makine çalışırken', 'Hareket donmuş.', 'any', 'dikey'),
      S('usta', 'Usta ve operatör', 'Baret ve yelekle.', 'any', 'dikey'), S('urun', 'Bitmiş ürün', 'Temiz fon.', 'any', 'kare'), S('kalite', 'Kalite kontrol', 'Ölçüm anı.'), S('depo', 'Depo ve sevkiyat', 'Düzenli raflar.'), S('drone', 'Tesis havadan', 'Büyüklük hissi.')] },
  tarim: { tips: ['Altın saat tarlayı çok güzel gösterir.', 'Toprak, el ve ürün yakın planları hikâye anlatır.', 'Mevsim değişimini aynı noktadan belgele.'],
    shots: [S('tarla', 'Tarla/bahçe genel', 'Altın saatte.', 'golden'), S('urun', 'Ürün yakın plan', 'Taze, damlalı.', 'any', 'kare'), S('hasat', 'Hasat anı', 'Eller ve kasalar.', 'golden', 'dikey'),
      S('uretici', 'Üretici portresi', 'Tarlada.', 'golden', 'dikey'), S('makine', 'Traktör ve ekipman', 'Hareket hâlinde.'), S('paket', 'Paketleme ve sunum', 'Logolu kasa.'), S('drone', 'Havadan arazi', 'Desen ve sıralar.')] },
  turizm: { tips: ['Odaları ışıklar açık, perdeler açık çek.', 'Havuz ve manzara için altın saat.', 'Mavi saatte dış cephe en etkileyici hâlinde.'],
    shots: [S('dis', 'Dış cephe', 'Mavi saatte ışıklar yanık.', 'blue'), S('lobi', 'Lobi ve resepsiyon', 'Geniş açı.'), S('oda', 'Oda (köşeden)', 'Yatak düzgün.'), S('banyo', 'Banyo', 'Havlular katlı.', 'any', 'dikey'),
      S('manzara', 'Manzara', 'Balkon veya pencereden.', 'golden'), S('havuz', 'Havuz ve plaj', 'Sakin su.', 'golden'), S('kahvalti', 'Kahvaltı ve restoran', 'Sabah ışığı.', 'day'),
      S('aktivite', 'Aktiviteler', 'İnsanlı, hareketli.'), S('detay', 'Karşılama detayları', 'Havlu sanatı, ikram.', 'any', 'dikey')] },
  etkinlik: { tips: ['Önce mekânı boşken çek.', 'Seri çekim ve iki gövde/lens hazır olsun.', 'Ana anların listesini organizatörle konuş.'],
    shots: [S('mekan', 'Mekân boş hâli', 'Dekor tamamken.'), S('dekor', 'Dekor ve masa detayı', 'Yakın plan.', 'any', 'dikey'), S('giris', 'Karşılama ve giriş', 'Misafirler gelirken.'),
      S('ana', 'Ana an (pasta, sahne, ilk dans)', 'Seri çekim.'), S('kalabalik', 'Kalabalık ve eğlence', 'Geniş açı.'), S('portre', 'Ev sahibi portreleri', 'Altın saatte dışarıda.', 'golden', 'dikey'),
      S('ekip', 'Organizasyon ekibi', 'Logolu.'), S('dikey', 'Reels için dikey kareler', 'Her ana andan bir dikey.', 'any', 'dikey')] },
  egitim: { tips: ['Çocuk yüzleri için veli izni şart.', 'Etkinlik anlarını doğal yakala.', 'Sınıfları dolu ve aydınlık göster.'],
    shots: [S('bina', 'Bina ve bahçe', 'Gündüz.', 'day'), S('sinif', 'Sınıf', 'Işıklar açık.'), S('ders', 'Ders anı', 'Yüzleri izinsiz gösterme.'), S('etkinlik', 'Etkinlik ve atölye', 'Hareketli.', 'any', 'dikey'),
      S('ogretmen', 'Öğretmen portreleri', 'Sade arka plan.', 'any', 'dikey'), S('lab', 'Laboratuvar ve kütüphane', 'Düzenli.'), S('basari', 'Başarı ve ödül', 'Kupa, sertifika.')] },
  spor: { tips: ['Hızlı enstantane ile hareketi dondur.', 'Ter ve efor gerçek görünsün.', 'Ekipmanı temiz ve düzenli göster.'],
    shots: [S('salon', 'Salon genel', 'Boşken ve doluyken.'), S('antrenman', 'Antrenman anı', 'Hareket donmuş.', 'any', 'dikey'), S('ekipman', 'Ekipman', 'Yakın plan.', 'any', 'kare'),
      S('hoca', 'Antrenör portresi', 'Güçlü ışık.', 'any', 'dikey'), S('grup', 'Grup dersi', 'Enerjik.'), S('donusum', 'Önce/sonra (izinli)', 'Aynı açı ve ışık.'), S('dis', 'Bina ve giriş', 'Akşam ışıklı.', 'blue')] },
  evcil: { tips: ['Göz hizasına in.', 'Ödül ve ses ile dikkat çek.', 'Hızlı enstantane, seri çekim.'],
    shots: [S('portre', 'Hayvan portresi', 'Göz hizasından.', 'day', 'dikey'), S('bakim', 'Bakım/tedavi anı', 'Sakin anlar.'), S('once', 'Tıraş öncesi', 'Aynı açı.'), S('sonra', 'Tıraş sonrası', 'Aynı açı.'),
      S('urun', 'Mama ve ürünler', 'Raf düzenli.', 'any', 'kare'), S('mekan', 'Klinik/mağaza içi', 'Temiz.'), S('ekip', 'Ekip ve sahipler', 'Mutlu anlar.')] },
  genel: { tips: ['Işığı yandan al, sert öğle güneşinden kaçın.', 'Her konudan bir yatay bir dikey kare çek.', 'Logo ve tabela görünür olsun.'],
    shots: [S('dis', 'Dış cephe ve tabela', 'Gündüz okunur.', 'day'), S('ic', 'İç mekân genel', 'Işıklar açık.'), S('urun', 'Ürün/hizmet yakın plan', 'Sade fon.', 'any', 'kare'),
      S('surec', 'Çalışma anı', 'Eller ve hareket.', 'any', 'dikey'), S('ekip', 'Ekip fotoğrafı', 'Doğal ışıkta.'), S('portre', 'Kurucu/uzman portresi', 'Sade arka plan.', 'any', 'dikey'),
      S('detay', 'Marka detayları', 'Logo, ambalaj, kartvizit.', 'any', 'kare'), S('dikey', 'Hikâye/reels için dikey kareler', 'Her konudan bir dikey.', 'any', 'dikey')] },
};
const ALIAS = { danismanlik: 'genel', hizmet: 'genel', teknoloji: 'genel', medya: 'genel', lojistik: 'sanayi', enerji: 'sanayi', kurum: 'genel' };

export const LIGHTS = { golden: 'Altın saat', blue: 'Mavi saat', day: 'Gündüz', any: 'Her saat' };
export const FRAMES = { yatay: 'Yatay', dikey: 'Dikey', kare: 'Kare' };

export function shotList(client) {
  const { main, sub } = tradeOf(client);
  const key = LISTS[main.id] ? main.id : (ALIAS[main.id] || 'genel');
  const L = LISTS[key];
  const extra = (sub && L.subs?.[sub[0]]) || [];
  return { group: key, label: sub ? `${main.label} › ${sub[1]}` : main.label, tips: L.tips, shots: [...L.shots, ...extra] };
}
export const SHOT_GROUPS = Object.keys(LISTS);

// İşaretleme durumu: { done: [id], custom: [{id, title}], note }
export function progress(list, state = {}) {
  const all = [...list.shots, ...(state.custom || [])], done = new Set(state.done || []);
  const n = all.filter(s => done.has(s.id)).length;
  return { done: n, total: all.length, pct: all.length ? Math.round((n / all.length) * 100) : 0 };
}
export function toggleShot(state = {}, id) {
  const done = new Set(state.done || []);
  done.has(id) ? done.delete(id) : done.add(id);
  return { ...state, done: [...done] };
}
export function addCustom(state = {}, title) {
  const t = String(title || '').trim(); if (!t) return state;
  const custom = [...(state.custom || [])];
  custom.push({ id: 'c' + Date.now().toString(36) + custom.length, title: t, tip: '', light: 'any', frame: 'yatay', custom: true });
  return { ...state, custom };
}
export function removeCustom(state = {}, id) {
  return { ...state, custom: (state.custom || []).filter(s => s.id !== id), done: (state.done || []).filter(d => d !== id) };
}
// Metin olarak (WhatsApp/not için)
export function shotText(list, state = {}, { title = 'Çekim listesi', client = '', date = '', sun = '' } = {}) {
  const done = new Set(state.done || []);
  const lines = [`${title}${client ? ' · ' + client : ''}${date ? ' · ' + date : ''}`];
  if (sun) lines.push(sun);
  lines.push('');
  for (const s of [...list.shots, ...(state.custom || [])]) lines.push(`${done.has(s.id) ? '☑' : '☐'} ${s.title}${s.light && s.light !== 'any' ? ` (${LIGHTS[s.light].toLowerCase()})` : ''}`);
  if (state.note) lines.push('', 'Not: ' + state.note);
  return lines.join('\n');
}
