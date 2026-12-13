// Özel günler (Türkiye): resmî ve millî günler, anma günleri, dinî bayram ve kandiller, ticari günler, meslek günleri.
// Dinî günler Diyanet takviminden (2026–2027 doğrulandı); sonraki yıllar ay yılıyla hesaplanır ve "yaklaşık" işaretlenir.
// tone: kutlama | anma | dini | kampanya. sectors: '*' herkes; yoksa meslek dalı (trades.js) id'leri.
const RELIGIOUS = {
  2026: { regaip: '2026-12-10', mirac: '2026-01-15', berat: '2026-02-02', ramazan: '2026-02-19', kadir: '2026-03-16', ramazanbayrami: '2026-03-20', kurbanbayrami: '2026-05-27', hicri: '2026-06-16', asure: '2026-06-25', mevlid: '2026-08-24' },
  2027: { regaip: '2027-12-02', mirac: '2027-01-04', berat: '2027-01-22', ramazan: '2027-02-08', kadir: '2027-03-05', ramazanbayrami: '2027-03-09', kurbanbayrami: '2027-05-16', hicri: '2027-06-06', asure: '2027-06-15', mevlid: '2027-08-13' },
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
const rel = key => y => religious(key, y);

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
];
export const TONES = { kutlama: 'Kutlama', anma: 'Anma', dini: 'Dinî gün', kampanya: 'Kampanya' };
export const dayById = id => SPECIAL_DAYS.find(d => d.id === id) || null;

export function relevant(day, tradeId) {
  if (day.sectors === '*') return true;
  return !tradeId || day.sectors.includes(tradeId) || (tradeId === 'genel' && day.sectors.includes('genel'));
}
// Bir yılın bütün özel günleri, tarihe göre
export function daysInYear(year) {
  const out = [];
  for (const d of SPECIAL_DAYS) for (const w of d.when(year)) out.push({ ...d, date: w.date, approx: w.approx });
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
// Bugünden itibaren gelecek günler (from dahil), meslek dalına uygun olanlar
export function upcoming({ from = new Date(), days = 60, tradeId = null, all = false } = {}) {
  const start = ymdOf(from), end = ymdOf(addDays(from, days));
  const list = [...daysInYear(from.getFullYear()), ...daysInYear(from.getFullYear() + 1)]
    .filter(d => d.date >= start && d.date <= end && (all || relevant(d, tradeId)));
  return list.map(d => ({ ...d, inDays: Math.round((fromYmd(d.date) - fromYmd(start)) / 86400000) }));
}
// Hazırlık hatırlatması: paylaşımdan "lead" gün önce hazırlamaya başla
export function dueSoon({ from = new Date(), tradeId = null } = {}) {
  return upcoming({ from, days: 14, tradeId }).filter(d => d.inDays <= d.lead);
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
