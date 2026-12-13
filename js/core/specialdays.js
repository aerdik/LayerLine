// Özel günler üç kümede: Türkiye (resmî, millî, anma, meslek ve yerel günler), Dünya (uluslararası günler) ve İslami
// (bayramlar, kandiller, mübarek günler). Anma günleri hiçbir zaman kutlama diliyle yazılmaz.
// Dinî günler Diyanet takviminden (2026–2027 doğrulandı); sonraki yıllar ay yılıyla hesaplanır ve "yaklaşık" işaretlenir.
// tone: kutlama | anma | dini | kampanya. sectors: '*' herkes; yoksa meslek dalı (trades.js) id'leri.
const RELIGIOUS = {
  2026: { regaip: '2026-12-10', mirac: '2026-01-15', berat: '2026-02-02', ramazan: '2026-02-19', kadir: '2026-03-16', ramazanbayrami: '2026-03-20', kurbanbayrami: '2026-05-27', hicri: '2026-06-16', asure: '2026-06-25', mevlid: '2026-08-24', ucaylar: '2026-12-10' },
  2027: { regaip: '2027-12-02', mirac: '2027-01-04', berat: '2027-01-22', ramazan: '2027-02-08', kadir: '2027-03-05', ramazanbayrami: '2027-03-09', kurbanbayrami: '2027-05-16', hicri: '2027-06-06', asure: '2027-06-15', mevlid: '2027-08-13', ucaylar: '2027-11-29' },
};
const LUNAR_YEAR = 354.367;
const pad = n => String(n).padStart(2, '0');
const ymdOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// Dinî günün o yıl içindeki tarih(ler)i: tablo varsa tablodan, yoksa en yakın doğrulanmış tarihten ay yılı adımıyla
function religious(key, year) {
  const known = Object.keys(RELIGIOUS).map(y => fromYmd(RELIGIOUS[y][key]));
  const out = RELIGIOUS[year] ? [{ date: RELIGIOUS[year][key], approx: false }] : [];
  const base = fromYmd(RELIGIOUS[2027][key]);
  for (let k = -3; k <= 40; k++) {
    const d = addDays(base, Math.round(k * LUNAR_YEAR));
    // aynı yıl içinde ikinci kez gelen gün (ay yılı kısa olduğu için) ya da tablo dışı yıllar
    if (d.getFullYear() === year && known.every(x => Math.abs(x - d) > 200 * 86400000)) out.push({ date: ymdOf(d), approx: true });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
const nthWeekday = (year, month, weekday, n) => { const d = new Date(year, month, 1); const add = (weekday - d.getDay() + 7) % 7; return new Date(year, month, 1 + add + (n - 1) * 7); };
const lastWeekday = (year, month, weekday) => { const d = new Date(year, month + 1, 0); return new Date(year, month, d.getDate() - ((d.getDay() - weekday + 7) % 7)); };
const fixed = (m, d) => y => [{ date: `${y}-${pad(m)}-${pad(d)}`, approx: false }];
const calc = fn => y => [{ date: ymdOf(fn(y)), approx: false }];
const rel = (key, off = 0) => y => {
  if (!off) return religious(key, y);
  // arefe gibi kaydırılmış günler: komşu yıllardan da bakılır ki yıl sınırında kaybolmasın
  return [y - 1, y, y + 1].flatMap(yy => religious(key, yy)).map(w => ({ ...w, date: ymdOf(addDays(fromYmd(w.date), off)) }))
    .filter(w => +w.date.slice(0, 4) === y).filter((w, i, a) => a.findIndex(x => x.date === w.date) === i);
};
// Haftalık gün (Cuma): yılın bütün cumaları; listede yalnızca ilk geleni gösterilir
const weekly = weekday => y => { const out = []; for (let d = nthWeekday(y, 0, weekday, 1); d.getFullYear() === y; d = addDays(d, 7)) out.push({ date: ymdOf(d), approx: false }); return out; };

// title: görselde büyük yazı; msgs: kısa kutlama metinleri (müşteri adıyla birlikte kullanılabilir)
export const SPECIAL_DAYS = [
  { id: 'yilbasi', name: 'Yılbaşı', tone: 'kutlama', sectors: '*', when: fixed(1, 1), title: 'Mutlu Yıllar', palette: ['#0f2a44', '#d4af37'],
    msgs: ['Yeni yılın sevdiklerinizle birlikte sağlık, huzur ve mutluluk getirmesini dileriz.', 'Yeni yılda da yanınızdayız. Mutlu yıllar!', 'Güzel bir yıl için teşekkür ederiz. Yeni yılınız kutlu olsun.'], tags: 'mutluyıllar yeniyıl yılbaşı', lead: 7 },
  { id: 'sevgililer', name: 'Sevgililer Günü', tone: 'kampanya', sectors: ['taki', 'giyim', 'kafe', 'yemek', 'guzellik', 'magaza', 'ev', 'turizm', 'etkinlik', 'genel'], when: fixed(2, 14), title: 'Sevgililer Günü', palette: ['#b3123b', '#ffd1dc'],
    msgs: ['Sevdiklerinize özel anlar için buradayız.', 'Sevginin en güzel hâli için size özel seçtik.', 'Sevgililer Günü’ne özel sürprizlerimizi kaçırmayın.'], tags: 'sevgililergünü 14şubat aşk', lead: 10 },
  { id: 'kadinlar', name: 'Dünya Kadınlar Günü', tone: 'kutlama', sectors: '*', when: fixed(3, 8), title: '8 Mart Dünya Kadınlar Günü', palette: ['#6a1b9a', '#f3e5f5'],
    msgs: ['Hayatın her alanında emeği olan bütün kadınların Dünya Kadınlar Günü kutlu olsun.', 'Emeğiyle, gücüyle hayatımıza değer katan kadınlara teşekkürler.'], tags: '8mart dünyakadınlargünü kadınlargünü', lead: 3 },
  { id: 'tip', name: '14 Mart Tıp Bayramı', tone: 'kutlama', sectors: ['saglik', 'egitim', 'kurum'], when: fixed(3, 14), title: '14 Mart Tıp Bayramı', palette: ['#0d6e6e', '#e0f2f1'],
    msgs: ['Sağlığımız için emek veren bütün hekimlerimize ve sağlık çalışanlarımıza teşekkür ederiz.', 'Sağlığımız için emek veren bütün sağlık çalışanlarının Tıp Bayramı kutlu olsun.'], tags: '14marttıpbayramı tıpbayramı sağlıkçalışanları', lead: 3 },
  { id: 'canakkale', name: '18 Mart Çanakkale Zaferi', tone: 'anma', sectors: '*', when: fixed(3, 18), title: 'Çanakkale Geçilmez', palette: ['#1b1b1b', '#c62828'],
    msgs: ['Vatan için canını veren aziz şehitlerimizi saygı ve rahmetle anıyoruz.', '18 Mart Şehitleri Anma Günü ve Çanakkale Deniz Zaferi’nin yıl dönümünde bütün şehitlerimizi rahmetle anıyoruz.'], tags: '18mart çanakkalegeçilmez şehitlerimiz', lead: 2 },
  { id: 'nevruz', name: 'Nevruz', tone: 'kutlama', sectors: ['tarim', 'turizm', 'kafe', 'yemek', 'genel'], when: fixed(3, 21), title: 'Nevruz Bayramı', palette: ['#2e7d32', '#ffeb3b'],
    msgs: ['Baharın gelişini sevinçle karşılıyor, bereketli bir yıl diliyoruz.', 'Baharın gelişi bereket getirsin. Nevruz Bayramınız kutlu olsun.'], tags: 'nevruz bahar', lead: 2 },
  { id: 'cocuk23', name: '23 Nisan', tone: 'kutlama', sectors: '*', when: fixed(4, 23), title: '23 Nisan', palette: ['#e30a17', '#ffffff'],
    msgs: ['23 Nisan Ulusal Egemenlik ve Çocuk Bayramı kutlu olsun.', 'Geleceğimiz olan bütün çocukların 23 Nisan Ulusal Egemenlik ve Çocuk Bayramı kutlu olsun.'], tags: '23nisan çocukbayramı ulusalegemenlik', lead: 3 },
  { id: 'emek', name: '1 Mayıs', tone: 'kutlama', sectors: '*', when: fixed(5, 1), title: '1 Mayıs', palette: ['#c62828', '#fff3e0'],
    msgs: ['Alın terinin değerini bilen herkesin emeğine saygıyla.', 'Alın teri ve emekle çalışan herkesin 1 Mayıs Emek ve Dayanışma Günü kutlu olsun.'], tags: '1mayıs emekvedayanışmagünü', lead: 2 },
  { id: 'anneler', name: 'Anneler Günü', tone: 'kampanya', sectors: '*', when: calc(y => nthWeekday(y, 4, 0, 2)), title: 'Anneler Günü', palette: ['#ad1457', '#fce4ec'],
    msgs: ['Bütün annelerin Anneler Günü kutlu olsun.', 'Sevgisiyle hayatımızı güzelleştiren bütün annelerin günü kutlu olsun.', 'Anneler Günü’ne özel hediye fikirlerimiz sizi bekliyor.'], tags: 'annelergünü anne', lead: 10 },
  { id: 'genclik19', name: '19 Mayıs', tone: 'kutlama', sectors: '*', when: fixed(5, 19), title: '19 Mayıs', palette: ['#e30a17', '#ffffff'],
    msgs: ['Geleceğimizi emanet ettiğimiz gençlerimizin bayramı kutlu olsun.', '19 Mayıs Atatürk’ü Anma, Gençlik ve Spor Bayramı kutlu olsun.'], tags: '19mayıs gençlikvesporbayramı', lead: 3 },
  { id: 'babalar', name: 'Babalar Günü', tone: 'kampanya', sectors: '*', when: calc(y => nthWeekday(y, 5, 0, 3)), title: 'Babalar Günü', palette: ['#1a3a5c', '#e3f2fd'],
    msgs: ['Bütün babaların Babalar Günü kutlu olsun.', 'Hayatımızın kahramanlarına teşekkürler. Babalar Günü kutlu olsun.', 'Babalar Günü’ne özel seçtiklerimize göz atın.'], tags: 'babalargünü baba', lead: 10 },
  { id: 'demokrasi', name: '15 Temmuz', tone: 'anma', sectors: '*', when: fixed(7, 15), title: '15 Temmuz', palette: ['#1b1b1b', '#c62828'],
    msgs: ['Milletin iradesine sahip çıkan şehitlerimizi rahmetle anıyoruz.', '15 Temmuz Demokrasi ve Millî Birlik Günü’nde şehitlerimizi rahmetle anıyoruz.'], tags: '15temmuz demokrasivemillibirlikgünü', lead: 2 },
  { id: 'fotograf', name: 'Dünya Fotoğraf Günü', tone: 'kutlama', sectors: ['medya'], when: fixed(8, 19), title: 'Dünya Fotoğraf Günü', palette: ['#212121', '#ffc107'],
    msgs: ['Anları ölümsüz kılan bütün fotoğrafçıların günü kutlu olsun.', 'Anı ölümsüzleştiren herkesin Dünya Fotoğraf Günü kutlu olsun.'], tags: 'dünyafotoğrafgünü fotoğraf', lead: 3 },
  { id: 'zafer30', name: '30 Ağustos', tone: 'kutlama', sectors: '*', when: fixed(8, 30), title: '30 Ağustos', palette: ['#e30a17', '#ffffff'],
    msgs: ['Büyük Zafer’in yıl dönümünde başta Gazi Mustafa Kemal Atatürk olmak üzere bütün kahramanlarımızı saygıyla anıyoruz.', '30 Ağustos Zafer Bayramı’nın yıl dönümü kutlu olsun.'], tags: '30ağustos zaferbayramı', lead: 3 },
  { id: 'okul', name: 'Okula dönüş', tone: 'kampanya', sectors: ['egitim', 'giyim', 'magaza', 'teknoloji'], when: calc(y => nthWeekday(y, 8, 1, 2)), title: 'Okullar Açılıyor', palette: ['#f9a825', '#1565c0'],
    msgs: ['Bütün öğrencilere başarılı ve mutlu bir eğitim yılı dileriz.', 'Okula hazırlık alışverişiniz için buradayız.'], tags: 'okullaraçılıyor okuladönüş', lead: 10 },
  { id: 'kahve', name: 'Dünya Kahve Günü', tone: 'kampanya', sectors: ['kafe', 'yemek'], when: fixed(10, 1), title: 'Dünya Kahve Günü', palette: ['#4e342e', '#d7ccc8'],
    msgs: ['Dünya Kahve Günü kutlu olsun. Kahveniz bizden olsun!', 'Bugün kahve içmek için iyi bir sebebiniz var.'], tags: 'dünyakahvegünü kahve', lead: 3 },
  { id: 'cumhuriyet', name: '29 Ekim', tone: 'kutlama', sectors: '*', when: fixed(10, 29), title: '29 Ekim', palette: ['#e30a17', '#ffffff'],
    msgs: ['29 Ekim Cumhuriyet Bayramımız kutlu olsun.', 'Cumhuriyetimizin yeni yaşı kutlu olsun. Nice yıllara!'], tags: '29ekim cumhuriyetbayramı', lead: 5 },
  { id: 'ataturk10', name: '10 Kasım', tone: 'anma', sectors: '*', when: fixed(11, 10), title: '10 Kasım', palette: ['#111111', '#9e9e9e'],
    msgs: ['Ebediyete intikalinin yıl dönümünde Ulu Önder Mustafa Kemal Atatürk’ü saygı, minnet ve özlemle anıyoruz.', 'Cumhuriyetimizin kurucusu Gazi Mustafa Kemal Atatürk’ü saygı, sevgi ve özlemle anıyoruz.'], tags: '10kasım atatürk saygıylaanıyoruz', lead: 2 },
  { id: 'ogretmen', name: 'Öğretmenler Günü', tone: 'kutlama', sectors: '*', when: fixed(11, 24), title: 'Öğretmenler Günü', palette: ['#283593', '#e8eaf6'],
    msgs: ['Bize yol gösteren bütün öğretmenlerimize teşekkür ederiz.', 'Emekleriyle geleceğimizi yetiştiren bütün öğretmenlerimizin günü kutlu olsun.'], tags: '24kasım öğretmenlergünü', lead: 3 },
  { id: 'karacuma', name: 'Efsane Cuma', tone: 'kampanya', sectors: ['magaza', 'giyim', 'taki', 'teknoloji', 'ev', 'guzellik', 'spor', 'otomotiv', 'genel'], when: calc(y => lastWeekday(y, 10, 5)), title: 'Efsane Cuma', palette: ['#000000', '#ffd600'],
    msgs: ['Yılın en büyük indirimleri başladı.', 'Efsane Cuma’ya özel fırsatları kaçırmayın.'], tags: 'efsanecuma blackfriday indirim', lead: 7 },
  // Dinî günler
  { id: 'ramazan', name: 'Ramazan ayı başlangıcı', tone: 'dini', sectors: '*', when: rel('ramazan'), title: 'Hoş Geldin Ya Şehr-i Ramazan', palette: ['#0b3d2e', '#d4af37'],
    msgs: ['On bir ayın sultanı Ramazan ayının hayırlara vesile olmasını dileriz.', 'Ramazan ayınız mübarek olsun.'], tags: 'ramazan hoşgeldinramazan', lead: 5 },
  { id: 'kadir', name: 'Kadir Gecesi', tone: 'dini', sectors: '*', when: rel('kadir'), title: 'Kadir Geceniz Mübarek Olsun', palette: ['#102a43', '#d4af37'],
    msgs: ['Bin aydan hayırlı bu gecenin hayırlara vesile olmasını dileriz.', 'Bin aydan hayırlı Kadir Gecesi’nin hayırlara vesile olmasını dileriz.'], tags: 'kadirgecesi', lead: 2 },
  { id: 'ramazanbayrami', name: 'Ramazan Bayramı', tone: 'dini', sectors: '*', when: rel('ramazanbayrami'), title: 'Ramazan Bayramınız Mübarek Olsun', palette: ['#0b3d2e', '#d4af37'],
    msgs: ['Ramazan Bayramınızı en içten dileklerimizle kutlarız.', 'Sevdiklerinizle birlikte sağlıklı ve huzurlu bir bayram geçirmenizi dileriz.'], tags: 'ramazanbayramı bayram iyibayramlar', lead: 5 },
  { id: 'kurbanbayrami', name: 'Kurban Bayramı', tone: 'dini', sectors: '*', when: rel('kurbanbayrami'), title: 'Kurban Bayramınız Mübarek Olsun', palette: ['#3e2723', '#d4af37'],
    msgs: ['Kurban Bayramınızı en içten dileklerimizle kutlarız.', 'Bayramın birlik, beraberlik ve bereket getirmesini dileriz.'], tags: 'kurbanbayramı bayram iyibayramlar', lead: 5 },
  { id: 'regaip', name: 'Regaip Kandili', tone: 'dini', sectors: '*', when: rel('regaip'), title: 'Regaip Kandiliniz Mübarek Olsun', palette: ['#1a237e', '#d4af37'],
    msgs: ['Üç ayların başlangıcı olan Regaip Kandili’nin hayırlara vesile olmasını dileriz.', 'Üç ayların ve Regaip Kandili’nin hayırlara vesile olmasını dileriz.'], tags: 'regaipkandili kandil üçaylar', lead: 2 },
  { id: 'mirac', name: 'Miraç Kandili', tone: 'dini', sectors: '*', when: rel('mirac'), title: 'Miraç Kandiliniz Mübarek Olsun', palette: ['#1a237e', '#d4af37'],
    msgs: ['Bu mübarek gecenin size ve sevdiklerinize huzur getirmesini dileriz.', 'Miraç Kandili’nin hayırlara vesile olmasını dileriz.'], tags: 'miraçkandili kandil', lead: 2 },
  { id: 'berat', name: 'Berat Kandili', tone: 'dini', sectors: '*', when: rel('berat'), title: 'Berat Kandiliniz Mübarek Olsun', palette: ['#1a237e', '#d4af37'],
    msgs: ['Bu mübarek gecenin bereket ve huzur getirmesini dileriz.', 'Berat Kandili’nin hayırlara vesile olmasını dileriz.'], tags: 'beratkandili kandil', lead: 2 },
  { id: 'mevlid', name: 'Mevlid Kandili', tone: 'dini', sectors: '*', when: rel('mevlid'), title: 'Mevlid Kandiliniz Mübarek Olsun', palette: ['#1a237e', '#d4af37'],
    msgs: ['Bu mübarek gecenin size ve sevdiklerinize huzur getirmesini dileriz.', 'Mevlid Kandili’nin hayırlara vesile olmasını dileriz.'], tags: 'mevlidkandili kandil', lead: 2 },
  { id: 'hicri', name: 'Hicri Yılbaşı', tone: 'dini', sectors: '*', when: rel('hicri'), title: 'Hicri Yılbaşı', palette: ['#0b3d2e', '#d4af37'],
    msgs: ['Yeni hicri yılın hayırlı ve bereketli geçmesini dileriz.', 'Hicri yeni yılın hayırlar getirmesini dileriz.'], tags: 'hicriyılbaşı', lead: 2 },
  // ——— Türkiye: millî ve anma günleri, meslek günleri ———
  { id: 'gazeteciler', cat: 'turkiye', name: 'Çalışan Gazeteciler Günü', tone: 'kutlama', sectors: ['medya', 'kurum'], when: fixed(1, 10), title: '10 Ocak Çalışan Gazeteciler Günü', palette: ['#263238', '#eceff1'],
    msgs: ['Doğru haber için emek veren bütün basın çalışanlarının günü kutlu olsun.', 'Halkın haber alma hakkı için çalışan bütün gazetecilerin günü kutlu olsun.'], tags: '10ocak çalışangazetecilergünü', lead: 2 },
  { id: 'istiklalmarsi', cat: 'turkiye', name: 'İstiklal Marşı’nın Kabulü', tone: 'anma', sectors: '*', when: fixed(3, 12), title: '12 Mart', palette: ['#111111', '#c62828'],
    msgs: ['İstiklal Marşı’mızın kabulünün yıl dönümünde millî şairimiz Mehmet Akif Ersoy’u saygı ve rahmetle anıyoruz.', 'İstiklal Marşı’nın Kabulü ve Mehmet Akif Ersoy’u Anma Günü’nde millî şairimizi saygıyla anıyoruz.'], tags: '12mart istiklalmarşı mehmetakifersoy', lead: 2 },
  { id: 'avukatlar', cat: 'turkiye', name: 'Avukatlar Günü', tone: 'kutlama', sectors: ['danismanlik', 'kurum'], when: fixed(4, 5), title: '5 Nisan Avukatlar Günü', palette: ['#1a237e', '#e8eaf6'],
    msgs: ['Hak ve adalet için emek veren bütün avukatlarımızın günü kutlu olsun.', 'Savunmanın sesi olan bütün meslektaşlarımızın Avukatlar Günü kutlu olsun.'], tags: '5nisan avukatlargünü', lead: 2 },
  { id: 'polis', cat: 'turkiye', name: 'Türk Polis Teşkilatı’nın Kuruluşu', tone: 'kutlama', sectors: ['kurum', 'genel'], when: fixed(4, 10), title: '10 Nisan Polis Haftası', palette: ['#0d47a1', '#e3f2fd'],
    msgs: ['Huzurumuz ve güvenliğimiz için görev yapan bütün emniyet mensuplarımızın Polis Haftası kutlu olsun.', 'Gece gündüz görev başında olan polislerimize teşekkür ederiz.'], tags: '10nisan polishaftası', lead: 2 },
  { id: 'hidirellez', cat: 'turkiye', name: 'Hıdırellez', tone: 'kutlama', sectors: ['kafe', 'yemek', 'turizm', 'etkinlik', 'tarim', 'genel'], when: fixed(5, 6), title: 'Hıdırellez', palette: ['#2e7d32', '#fff8e1'],
    msgs: ['Baharın ve bereketin bayramı Hıdırellez kutlu olsun. Dilekleriniz gerçek olsun.', 'Hıdırellez’in bolluk ve bereket getirmesini dileriz.'], tags: 'hıdırellez bahar', lead: 2 },
  { id: 'eczacilar', cat: 'turkiye', name: 'Eczacılık Günü', tone: 'kutlama', sectors: ['saglik'], when: fixed(5, 14), title: '14 Mayıs Eczacılık Günü', palette: ['#00695c', '#e0f2f1'],
    msgs: ['Sağlığımız için emek veren bütün eczacılarımızın günü kutlu olsun.', 'Sağlığınız için her zaman yanınızdayız. Eczacılık Günü kutlu olsun.'], tags: '14mayıs eczacılıkgünü', lead: 2 },
  { id: 'istanbulfetih', cat: 'turkiye', name: 'İstanbul’un Fethi', tone: 'kutlama', sectors: '*', when: fixed(5, 29), title: '29 Mayıs 1453', palette: ['#7b1f1f', '#d4af37'],
    msgs: ['İstanbul’un Fethi’nin yıl dönümünde Fatih Sultan Mehmet Han ve kahraman ordusunu rahmetle anıyoruz.', 'Bir çağı kapatıp yeni bir çağ açan İstanbul’un Fethi’nin yıl dönümü kutlu olsun.'], tags: '29mayıs1453 istanbulunfethi', lead: 2 },
  { id: 'kabotaj', cat: 'turkiye', name: 'Denizcilik ve Kabotaj Bayramı', tone: 'kutlama', sectors: ['turizm', 'lojistik', 'kurum'], when: fixed(7, 1), title: '1 Temmuz Denizcilik ve Kabotaj Bayramı', palette: ['#0d47a1', '#ffffff'],
    msgs: ['Denizlerimizin bayramı kutlu olsun. Bütün denizcilerimize sağlıklı ve bereketli seferler dileriz.', 'Denizcilik ve Kabotaj Bayramı kutlu olsun.'], tags: '1temmuz kabotajbayramı denizcilik', lead: 2 },
  { id: 'basin', cat: 'turkiye', name: 'Gazeteciler ve Basın Bayramı', tone: 'kutlama', sectors: ['medya'], when: fixed(7, 24), title: '24 Temmuz Basın Bayramı', palette: ['#263238', '#ffc107'],
    msgs: ['Basın özgürlüğü için emek veren bütün basın mensuplarının bayramı kutlu olsun.', '24 Temmuz Gazeteciler ve Basın Bayramı kutlu olsun.'], tags: '24temmuz basınbayramı', lead: 2 },
  { id: 'gaziler', cat: 'turkiye', name: 'Gaziler Günü', tone: 'anma', sectors: '*', when: fixed(9, 19), title: '19 Eylül Gaziler Günü', palette: ['#1b1b1b', '#c62828'],
    msgs: ['Vatanımız için canlarını hiçe sayan bütün gazilerimize minnet ve saygıyla.', 'Gaziler Günü’nde kahraman gazilerimizi saygıyla selamlıyor, şehitlerimizi rahmetle anıyoruz.'], tags: '19eylül gazilergünü', lead: 2 },
  { id: 'kadinhaklari', cat: 'turkiye', name: 'Kadınlara Seçme ve Seçilme Hakkı', tone: 'kutlama', sectors: '*', when: fixed(12, 5), title: '5 Aralık Dünya Kadın Hakları Günü', palette: ['#6a1b9a', '#f3e5f5'],
    msgs: ['Türk kadınına seçme ve seçilme hakkının tanınmasının yıl dönümü kutlu olsun.', '5 Aralık Dünya Kadın Hakları Günü kutlu olsun.'], tags: '5aralık kadınhaklarıgünü', lead: 2 },
  // ——— Dünya: uluslararası günler ———
  { id: 'tuketici', cat: 'dunya', name: 'Dünya Tüketici Hakları Günü', tone: 'kampanya', sectors: ['magaza', 'giyim', 'teknoloji', 'ev', 'genel'], when: fixed(3, 15), title: 'Tüketici Hakları Günü', palette: ['#00695c', '#e0f2f1'],
    msgs: ['Haklarınızı biliyor, memnuniyetinizi her şeyin önünde tutuyoruz.', 'Dünya Tüketici Hakları Günü’nde bize duyduğunuz güven için teşekkürler.'], tags: 'tüketicihaklarıgünü', lead: 2 },
  { id: 'mutluluk', cat: 'dunya', name: 'Dünya Mutluluk Günü', tone: 'kutlama', sectors: ['kafe', 'yemek', 'guzellik', 'spor', 'magaza', 'genel'], when: fixed(3, 20), title: 'Dünya Mutluluk Günü', palette: ['#f9a825', '#fffde7'],
    msgs: ['Bugün sizi mutlu eden küçük şeylerin günü. Gülümsemeyi unutmayın!', 'Dünya Mutluluk Günü kutlu olsun. Mutluluğunuz bizim için önemli.'], tags: 'dünyamutlulukgünü mutluluk', lead: 2 },
  { id: 'su', cat: 'dunya', name: 'Dünya Su Günü', tone: 'kutlama', sectors: ['tarim', 'enerji', 'kurum', 'insaat', 'genel'], when: fixed(3, 22), title: 'Dünya Su Günü', palette: ['#0277bd', '#e1f5fe'],
    msgs: ['Her damla değerli. Suyu korumak hepimizin görevi.', 'Dünya Su Günü’nde suyu bilinçli kullanmaya davet ediyoruz.'], tags: 'dünyasugünü su', lead: 2 },
  { id: 'saglikgunu', cat: 'dunya', name: 'Dünya Sağlık Günü', tone: 'kutlama', sectors: ['saglik', 'spor', 'guzellik'], when: fixed(4, 7), title: 'Dünya Sağlık Günü', palette: ['#00838f', '#e0f7fa'],
    msgs: ['Sağlıklı bir yaşam için bugün küçük bir adım atın.', 'Dünya Sağlık Günü’nde herkese sağlıklı günler dileriz.'], tags: 'dünyasağlıkgünü sağlık', lead: 2 },
  { id: 'dunyagunu', cat: 'dunya', name: 'Dünya Günü', tone: 'kutlama', sectors: ['tarim', 'enerji', 'kurum', 'evcil', 'turizm', 'genel'], when: fixed(4, 22), title: 'Dünya Günü', palette: ['#2e7d32', '#e8f5e9'],
    msgs: ['Tek bir dünyamız var. Onu birlikte koruyalım.', 'Dünya Günü’nde doğaya ve geleceğe sahip çıkalım.'], tags: 'dünyagünü doğa', lead: 2 },
  { id: 'hemsireler', cat: 'dunya', name: 'Hemşireler Günü', tone: 'kutlama', sectors: ['saglik'], when: fixed(5, 12), title: 'Hemşireler Günü', palette: ['#ad1457', '#fce4ec'],
    msgs: ['Şefkatiyle iyileştiren bütün hemşirelerimizin günü kutlu olsun.', 'Emekleri için bütün hemşirelerimize teşekkür ederiz.'], tags: 'hemşirelergünü', lead: 2 },
  { id: 'cevre', cat: 'dunya', name: 'Dünya Çevre Günü', tone: 'kutlama', sectors: '*', when: fixed(6, 5), title: 'Dünya Çevre Günü', palette: ['#2e7d32', '#f1f8e9'],
    msgs: ['Daha yeşil bir gelecek için hep birlikte.', 'Dünya Çevre Günü’nde doğayı korumak için küçük bir adım atalım.'], tags: 'dünyaçevregünü çevre', lead: 3 },
  { id: 'muzik', cat: 'dunya', name: 'Dünya Müzik Günü', tone: 'kutlama', sectors: ['medya', 'etkinlik', 'kafe', 'egitim'], when: fixed(6, 21), title: 'Dünya Müzik Günü', palette: ['#311b92', '#ede7f6'],
    msgs: ['Hayatımıza ritim katan müziğin günü kutlu olsun.', 'Dünya Müzik Günü’nde en sevdiğiniz şarkıyı açın.'], tags: 'dünyamüzikgünü müzik', lead: 2 },
  { id: 'cikolata', cat: 'dunya', name: 'Dünya Çikolata Günü', tone: 'kampanya', sectors: ['kafe', 'yemek', 'magaza'], when: fixed(7, 7), title: 'Dünya Çikolata Günü', palette: ['#4e342e', '#efebe9'],
    msgs: ['Bugün tatlı bir mola vermek için harika bir gün.', 'Dünya Çikolata Günü’ne özel lezzetlerimizi denediniz mi?'], tags: 'dünyaçikolatagünü çikolata', lead: 3 },
  { id: 'arkadaslik', cat: 'dunya', name: 'Arkadaşlık Günü', tone: 'kampanya', sectors: ['kafe', 'yemek', 'taki', 'giyim', 'etkinlik', 'genel'], when: calc(y => nthWeekday(y, 7, 0, 1)), title: 'Arkadaşlık Günü', palette: ['#ef6c00', '#fff3e0'],
    msgs: ['İyi ki varsınız dostlar. Arkadaşlık Günü kutlu olsun.', 'En güzel anlar arkadaşlarla paylaşılanlar. Bugün onları buluşturun.'], tags: 'arkadaşlıkgünü dostluk', lead: 3 },
  { id: 'turizm', cat: 'dunya', name: 'Dünya Turizm Günü', tone: 'kutlama', sectors: ['turizm', 'yemek', 'kafe', 'lojistik'], when: fixed(9, 27), title: 'Dünya Turizm Günü', palette: ['#00838f', '#fff8e1'],
    msgs: ['Misafirlerimizi ağırlamaktan mutluluk duyuyoruz. Dünya Turizm Günü kutlu olsun.', 'Yeni yerler, yeni hikâyeler. Dünya Turizm Günü kutlu olsun.'], tags: 'dünyaturizmgünü turizm', lead: 2 },
  { id: 'mimarlik', cat: 'dunya', name: 'Dünya Mimarlık Günü', tone: 'kutlama', sectors: ['insaat', 'emlak', 'ev'], when: calc(y => nthWeekday(y, 9, 1, 1)), title: 'Dünya Mimarlık Günü', palette: ['#37474f', '#eceff1'],
    msgs: ['Yaşam alanlarımızı tasarlayan bütün mimarların günü kutlu olsun.', 'Dünya Mimarlık Günü’nde iyi tasarlanmış yaşam alanlarına selam olsun.'], tags: 'dünyamimarlıkgünü mimarlık', lead: 2 },
  { id: 'hayvanlar', cat: 'dunya', name: 'Hayvanları Koruma Günü', tone: 'kutlama', sectors: ['evcil', 'tarim', 'kurum', 'genel'], when: fixed(10, 4), title: 'Hayvanları Koruma Günü', palette: ['#6d4c41', '#fff8e1'],
    msgs: ['Can dostlarımızı korumak hepimizin görevi.', 'Hayvanları Koruma Günü’nde sokaktaki dostlarımız için bir kap su, bir avuç mama.'], tags: 'hayvanlarıkorumagünü candostlar', lead: 2 },
  { id: 'gida', cat: 'dunya', name: 'Dünya Gıda Günü', tone: 'kutlama', sectors: ['yemek', 'kafe', 'tarim', 'magaza'], when: fixed(10, 16), title: 'Dünya Gıda Günü', palette: ['#558b2f', '#f1f8e9'],
    msgs: ['Sofralarımıza emek veren herkese teşekkürler. İsraf etmeyelim.', 'Dünya Gıda Günü’nde ekmeğimizi israf etmeyelim.'], tags: 'dünyagıdagünü israfetme', lead: 2 },
  { id: 'sehircilik', cat: 'dunya', name: 'Dünya Şehircilik Günü', tone: 'kutlama', sectors: ['insaat', 'emlak', 'kurum'], when: fixed(11, 8), title: 'Dünya Şehircilik Günü', palette: ['#455a64', '#eceff1'],
    msgs: ['Yaşanabilir şehirler için emek veren herkesin günü kutlu olsun.', 'Dünya Şehircilik Günü’nde daha yeşil ve yaşanabilir şehirler diliyoruz.'], tags: 'dünyaşehircilikgünü', lead: 2 },
  { id: 'engelliler', cat: 'dunya', name: 'Dünya Engelliler Günü', tone: 'kutlama', sectors: '*', when: fixed(12, 3), title: '3 Aralık Dünya Engelliler Günü', palette: ['#1565c0', '#e3f2fd'],
    msgs: ['Engelleri birlikte kaldıralım. Herkes için erişilebilir bir hayat.', 'Dünya Engelliler Günü’nde eşit ve erişilebilir bir yaşam için farkındalık.'], tags: '3aralık dünyaengellilergünü', lead: 2 },
  // ——— İslami: mübarek günler ———
  { id: 'ucaylar', cat: 'islami', name: 'Üç Ayların Başlangıcı', tone: 'dini', sectors: '*', when: rel('ucaylar'), title: 'Üç Aylarınız Mübarek Olsun', palette: ['#1a237e', '#d4af37'],
    msgs: ['Rahmet ve bereket mevsimi üç ayların hayırlara vesile olmasını dileriz.', 'Mübarek üç ayların size ve sevdiklerinize huzur getirmesini dileriz.'], tags: 'üçaylar mübarekgünler', lead: 2 },
  { id: 'ramazanarefe', cat: 'islami', name: 'Ramazan Bayramı Arifesi', tone: 'dini', sectors: '*', when: rel('ramazanbayrami', -1), title: 'Bayram Arifeniz Mübarek Olsun', palette: ['#0b3d2e', '#d4af37'],
    msgs: ['Bayram arifesinin size ve sevdiklerinize huzur getirmesini dileriz.', 'Hayırlı arifeler. Yarın bayram!'], tags: 'arife bayramarifesi', lead: 2 },
  { id: 'kurbanarefe', cat: 'islami', name: 'Kurban Bayramı Arifesi (Arefe)', tone: 'dini', sectors: '*', when: rel('kurbanbayrami', -1), title: 'Arefe Gününüz Mübarek Olsun', palette: ['#3e2723', '#d4af37'],
    msgs: ['Arefe gününün hayırlara vesile olmasını dileriz.', 'Hayırlı arifeler. Kurban Bayramı’na sağlıkla erişmeyi dileriz.'], tags: 'arefe kurbanbayramı', lead: 2 },
  { id: 'asure', cat: 'islami', name: 'Aşure Günü', tone: 'dini', sectors: '*', when: rel('asure'), title: 'Aşure Günü', palette: ['#4e342e', '#d4af37'],
    msgs: ['Bereketin ve paylaşmanın simgesi Aşure Günü’nün hayırlara vesile olmasını dileriz.', 'Aşure Günü’nde sofralarımız bereketli, gönüllerimiz bir olsun.'], tags: 'aşuregünü aşure muharrem', lead: 2 },
  { id: 'cuma', cat: 'islami', name: 'Hayırlı Cumalar', tone: 'dini', sectors: '*', when: weekly(5), weekly: true, title: 'Hayırlı Cumalar', palette: ['#0b3d2e', '#d4af37'],
    msgs: ['Cumanız mübarek olsun. Dualarınızın kabul olmasını dileriz.', 'Hayırlı cumalar. Haftanın bereketi üzerinize olsun.', 'Cumanız hayırlara vesile olsun.'], tags: 'hayırlıcumalar cuma', lead: 0 },
];
// Küme: yazılmamışsa dinî günler İslami, uluslararası olanlar Dünya, diğerleri Türkiye
const DUNYA = new Set(['yilbasi', 'sevgililer', 'kadinlar', 'emek', 'fotograf', 'kahve', 'karacuma']);
for (const d of SPECIAL_DAYS) d.cat ||= d.tone === 'dini' ? 'islami' : DUNYA.has(d.id) ? 'dunya' : 'turkiye';
export const CATS = { turkiye: 'Türkiye', dunya: 'Dünya', islami: 'İslami' };
export const TONES = { kutlama: 'Kutlama', anma: 'Anma', dini: 'Dinî gün', kampanya: 'Kampanya' };

// Kullanıcının kendi günleri (ör. ilçenin kurtuluş günü): { id, name, md: 'AA-GG', tone, cat }
let CUSTOM = [];
const customEntry = c => ({ id: c.id, custom: true, cat: c.cat || 'turkiye', name: c.name, tone: c.tone || 'kutlama', sectors: '*',
  when: y => [{ date: `${y}-${c.md}`, approx: false }], title: c.title || c.name, palette: ['#e30a17', '#ffffff'],
  msgs: c.msgs?.length ? c.msgs : c.tone === 'anma' ? [`${c.name} yıl dönümünde kahramanlarımızı saygı ve rahmetle anıyoruz.`] : [`${c.name} kutlu olsun.`, `${c.name} yıl dönümü kutlu olsun. Nice yıllara!`],
  tags: c.tags || '', lead: 3 });
export function setCustomDays(list = []) { CUSTOM = list.filter(c => c && c.name && /^\d{2}-\d{2}$/.test(c.md || '')).map(customEntry); return CUSTOM.length; }
const allDays = () => [...SPECIAL_DAYS, ...CUSTOM];
export const dayById = id => allDays().find(d => d.id === id) || null;

export function relevant(day, tradeId) {
  if (day.sectors === '*') return true;
  return !tradeId || day.sectors.includes(tradeId) || (tradeId === 'genel' && day.sectors.includes('genel'));
}
// Bir yılın bütün özel günleri, tarihe göre
export function daysInYear(year) {
  const out = [];
  for (const d of allDays()) for (const w of d.when(year)) out.push({ ...d, date: w.date, approx: w.approx });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
// Bugünden itibaren gelecek günler (from dahil), meslek dalına uygun olanlar
export function upcoming({ from = new Date(), days = 60, tradeId = null, all = false, cat = null, weekly = true } = {}) {
  const start = ymdOf(from), end = ymdOf(addDays(from, days)), seen = new Set();
  const list = [...daysInYear(from.getFullYear()), ...daysInYear(from.getFullYear() + 1)]
    .filter(d => d.date >= start && d.date <= end && (all || relevant(d, tradeId)) && (!cat || d.cat === cat))
    .filter(d => !d.weekly || (weekly && !seen.has(d.id) && seen.add(d.id)));
  return list.map(d => ({ ...d, inDays: Math.round((fromYmd(d.date) - fromYmd(start)) / 86400000) }));
}
// Hazırlık hatırlatması: paylaşımdan "lead" gün önce hazırlamaya başla
export function dueSoon({ from = new Date(), tradeId = null } = {}) {
  return upcoming({ from, days: 14, tradeId, weekly: false }).filter(d => d.inDays <= d.lead);
}
// Görsel için alanlar: başlık, mesaj, tarih yazısı
const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export function dayFields(day, { msgIndex = 0, clientName = '' } = {}) {
  const dt = fromYmd(day.date);
  const msg = day.msgs[msgIndex % day.msgs.length];
  return {
    gun: day.title, mesaj: msg, tarih: `${dt.getDate()} ${MONTHS[dt.getMonth()]} ${dt.getFullYear()}`,
    gunno: String(dt.getDate()), ay: MONTHS[dt.getMonth()].toLocaleUpperCase('tr'), imza: clientName ? `${clientName} ailesi` : '',
  };
}
export const dayHashtags = day => day.tags.split(/\s+/).filter(Boolean).map(t => '#' + t).join(' ');
export { ymdOf as specialYmd };
