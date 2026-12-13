// Büyük şablon paketi 2 (0.21): emlak pazar raporu, satış karnesi, ödeme planı, liste düzeni, SSS serisi;
// herkes için not kartı, müşteri mesajı ve "bizimle çalışmak" süreç serisi. Rakamları kullanıcı girer,
// uygulama hesaplamaz. Hepsi müşteri kartından logo, renk, font ve telefonu alır.
const P45 = ['post45', 'post11', 'post34', 'story'];
const SERI = ['post45', 'post11', 'post34'];
const TEL = '{kisi.telefon|telefon}';
const kisiF = { key: 'kisi', label: 'Emlakçı / çalışan', type: 'person' };
const DAR = 'Anton';
const SERIF = 'DM Serif Display';
const ALL = ['*'];

const fadeBottom = (k, x, W, H, from, a = 0.85) => k.rect([x, H * from, W, H * (1 - from)], { fill: 'dark@0', fill2: `dark@${a}`, angle: 90, name: 'Alt karartma' });
const fadeTop = (k, x, W, h, a = 0.55) => k.rect([x, 0, W, h], { fill: `dark@${a}`, fill2: 'dark@0', angle: 90, name: 'Üst karartma' });
// Telefon satırı: ikon + numara (numara yoksa ikisi de gizlenir)
const telRow = (k, u, x, y, w, color, size = 34) => [
  k.icon('ahize', [x, y + (size * 1.5 - size) * u / 2, size * u, size * u], { fill: color, showIf: TEL, name: 'Telefon ikonu' }),
  k.text(TEL, [x + size * 1.45 * u, y, w - size * 1.45 * u, size * 1.5 * u], { size, w: 800, color, maxLines: 1, name: 'Telefon' }),
];
// Dolu soru sayısı (SSS serisinin sayfa sayısı buna göre)
const filled = (f, keys) => keys.filter(key => String(f[key] ?? '').trim()).length;

export const PACK2 = [
  // ——— B9: Pazar raporu ———
  {
    id: 'emlak-pazar-raporu', sectors: ['emlak'], group: 'tanitim', label: 'Pazar raporu', desc: 'Ayın 3 iri rakamı: ortalama m² fiyatı, satılan ilan, satış süresi', sizes: P45, photos: 0,
    fields: [
      { key: 'baslik', label: 'Başlık', def: 'Konut piyasası · {yer}' }, { key: 'ay', label: 'Dönem', def: 'Aralık 2026' },
      { key: 's1', label: '1. rakam', def: '38.500 ₺' }, { key: 'e1', label: '1. açıklama', def: 'ortalama m² satış fiyatı' }, { key: 'd1', label: '1. değişim', def: '+%4' },
      { key: 's2', label: '2. rakam', def: '42' }, { key: 'e2', label: '2. açıklama', def: 'ofisimizde satılan konut' }, { key: 'd2', label: '2. değişim', def: '+6' },
      { key: 's3', label: '3. rakam', def: '27 gün' }, { key: 'e3', label: '3. açıklama', def: 'ortalama satış süresi' }, { key: 'd3', label: '3. değişim', def: '-3 gün' },
      { key: 'not', label: 'Alt not', def: 'Rakamlar ofisimizin kendi satış verileridir.' }, kisiF,
    ],
    build({ W, H, u, sq }, k) {
      const pad = 64 * u, top = (sq ? 300 : 320) * u, bot = (sq ? 130 : 150) * u, ty = (sq ? 120 : 170) * u, rh = (H - top - bot) / 3, rows = [];
      [1, 2, 3].forEach((n, j) => {
        const y = top + j * rh;
        rows.push(
          k.rect([pad, y, W - 2 * pad, 2 * u], { fill: 'dark@0.15', name: `${n}. ayraç` }),
          k.text(`{s${n}}`, [pad, y + rh * 0.08, W * 0.62, rh * 0.6], { font: DAR, w: 400, size: sq ? 130 : 150, color: j === 0 ? 'primary^paper' : 'dark', maxLines: 1, lh: 0.95, anchor: 'b', name: `${n}. rakam` }),
          k.text(`{e${n}}`, [pad, y + rh * 0.7, W * 0.62, rh * 0.22], { size: 30, w: 600, color: 'dark@0.65', maxLines: 1, anchor: 't', tr: 20, name: `${n}. açıklama` }),
          k.rect([W - pad - 210 * u, y + rh / 2 - 36 * u, 210 * u, 72 * u], { fill: 'secondary', radius: 36 * u, showIf: `{d${n}}`, name: `${n}. değişim zemini` }),
          k.text(`{d${n}}`, [W - pad - 210 * u, y + rh / 2 - 36 * u, 210 * u, 72 * u], { size: 34, w: 800, color: 'on:secondary', align: 'center', maxLines: 1, name: `${n}. değişim` }),
        );
      });
      return { bg: 'paper', layers: [
        k.rect([0, 0, W, 14 * u], { fill: 'primary', name: 'Üst çizgi' }),
        k.logo([pad, 50 * u, 240 * u, 90 * u], 'paper', { align: 'l' }),
        k.text('PİYASA RAPORU', [W * 0.45, 64 * u, W * 0.55 - pad, 50 * u], { size: 26, w: 800, color: 'secondary^paper', align: 'right', tr: 220, maxLines: 1, hideEmpty: false, name: 'Rapor etiketi' }),
        k.text('{baslik}', [pad, ty, W - 2 * pad, 90 * u], { font: 'heading', size: sq ? 58 : 64, color: 'dark', maxLines: 1, minSize: 40, name: 'Başlık' }),
        k.text('{ay}', [pad, ty + 88 * u, W - 2 * pad, 50 * u], { size: 30, w: 600, color: 'dark@0.6', maxLines: 1, tr: 60, upper: true, name: 'Dönem' }),
        ...rows,
        k.rect([0, H - bot, W, bot], { fill: 'primary', name: 'Alt bant' }),
        k.text('{not}', [pad, H - bot + 20 * u, W * 0.55, bot - 40 * u], { size: 22, color: 'on:primary@0.75', maxLines: 2, name: 'Alt not' }),
        ...telRow(k, u, W * 0.58, H - bot + (bot - 51 * u) / 2, W * 0.42 - pad, 'on:primary', 34),
      ] };
    },
  },

  // ——— B10: Satış karnesi ———
  {
    id: 'emlak-satis-karnesi', sectors: ['emlak', 'galeri'], group: 'duyuru', label: 'Satış karnesi', desc: 'Satılan iş ve başarısı rakamla: ilan fiyatı, kaç günde, kaç teklif', sizes: P45, photos: 1,
    fields: [
      { key: 'baslik', label: 'Başlık', def: 'Bir ailemizi daha yuvasına kavuşturduk' },
      { key: 'ilan', label: 'İlan', def: '3+1 Bahçeli Müstakil · {yer}' },
      { key: 'fiyat', label: 'Satış fiyatı', type: 'price', def: '4250000' }, { key: 'gun', label: 'Satış süresi', def: '18 gün' }, { key: 'teklif', label: 'Gelen teklif', def: '6 teklif' },
      { key: 'cagri', label: 'Alt çağrı', def: 'Evinizi değerinde satalım' }, kisiF,
    ],
    build({ W, H, u, sq }, k) {
      const pad = 52 * u, ph = H * (sq ? 0.55 : 0.6), bw = (W - 2 * pad - 40 * u) / 3, bh = (sq ? 170 : 190) * u, by = ph - bh * 0.55;
      const box = (i, key, lab, ic) => {
        const x = pad + i * (bw + 20 * u), bg = i === 0 ? 'primary' : 'light';
        return [
          k.rect([x, by, bw, bh], { fill: bg, radius: 24 * u, name: lab + ' kutusu' }),
          k.icon(ic, [x + 24 * u, by + 22 * u, 40 * u, 40 * u], { fill: i === 0 ? 'secondary^primary' : 'secondary^light', name: lab + ' ikonu' }),
          k.text(lab, [x + 74 * u, by + 22 * u, bw - 90 * u, 40 * u], { size: 20, w: 700, color: `on:${bg}@0.7`, maxLines: 1, tr: 80, upper: true, hideEmpty: false, name: lab + ' etiketi' }),
          k.text(`{${key}}`, [x + 22 * u, by + 74 * u, bw - 44 * u, bh - 96 * u], { font: 'heading', size: 50, color: `on:${bg}`, maxLines: 1, minSize: 26, name: lab }),
        ];
      };
      return { bg: 'paper', layers: [
        k.photo('foto1', [0, 0, W, ph]), fadeTop(k, 0, W, 240 * u, 0.5),
        k.logo([pad, 40 * u, 260 * u, 96 * u], 'photo', { align: 'l' }),
        k.poly([[0.18, 0], [1, 0], [1, 1], [0, 1]], [W - 360 * u, 56 * u, 360 * u, 96 * u], { fill: 'secondary', name: 'Satıldı şeridi' }),
        k.text('SATILDI', [W - 300 * u, 56 * u, 280 * u, 96 * u], { font: DAR, w: 400, size: 60, color: 'on:secondary', align: 'center', tr: 60, maxLines: 1, hideEmpty: false, name: 'Satıldı' }),
        ...box(0, 'fiyat', 'Fiyat', 'etiket'), ...box(1, 'gun', 'Süre', 'saat'), ...box(2, 'teklif', 'Teklif', 'megafon'),
        k.text('{baslik}', [pad, by + bh + 40 * u, W - 2 * pad, (sq ? 120 : 160) * u], { font: 'heading', size: 60, color: 'dark', maxLines: 2, lh: 1.05, anchor: 't', name: 'Başlık' }),
        k.text('{ilan}', [pad, H - 200 * u, W - 2 * pad, 50 * u], { size: 30, color: 'dark@0.65', maxLines: 1, name: 'İlan' }),
        k.rect([0, H - 120 * u, W, 120 * u], { fill: 'primary', name: 'Alt bant' }),
        k.text('{cagri}', [pad, H - 120 * u, W * 0.5, 120 * u], { font: 'script', size: 44, color: 'secondary^primary', maxLines: 1, name: 'Alt çağrı' }),
        k.text(TEL, [W * 0.5, H - 120 * u, W * 0.5 - pad, 120 * u], { size: 36, w: 800, color: 'on:primary', align: 'right', maxLines: 1, name: 'Telefon' }),
      ] };
    },
  },

  // ——— B11: Ödeme planı ———
  {
    id: 'emlak-odeme-plani', sectors: ['emlak', 'galeri'], group: 'ilan', label: 'Ödeme planı', desc: 'Peşinat, vade, aylık taksit tablosu ve krediye uygun rozeti', sizes: P45, photos: 1,
    fields: [
      { key: 'baslik', label: 'Başlık', def: 'Aylık taksitle ev sahibi olun' },
      { key: 'pesinat', label: 'Peşinat', def: '850.000 ₺' }, { key: 'vade', label: 'Vade', def: '120 ay' }, { key: 'taksit', label: 'Aylık taksit', def: '28.400 ₺' }, { key: 'toplam', label: 'Fiyat', type: 'price', def: '3400000' },
      { key: 'rozet', label: 'Rozet', type: 'choice', options: ['KREDİYE UYGUN', 'TAKASA UYGUN', 'SENETLE ÖDEME', ''], def: 'KREDİYE UYGUN' },
      { key: 'not', label: 'Alt not', def: 'Ödeme planı örnektir, bankanıza göre değişebilir.' }, kisiF,
    ],
    build({ W, H, u, sq }, k) {
      const pad = 60 * u, ph = H * (sq ? 0.4 : 0.44), ty = ph + (sq ? 150 : 180) * u, rows = [['Peşinat', 'pesinat'], ['Vade', 'vade'], ['Aylık taksit', 'taksit'], ['Fiyat', 'toplam']];
      const rh = (H - ty - 190 * u) / 4, L = [];
      rows.forEach(([lab, key], j) => {
        const y = ty + j * rh, hi = key === 'taksit';
        if (hi) L.push(k.rect([pad - 20 * u, y, W - 2 * pad + 40 * u, rh], { fill: 'primary', radius: 18 * u, name: 'Taksit vurgusu' }));
        else L.push(k.rect([pad, y + rh - 2 * u, W - 2 * pad, 2 * u], { fill: 'dark@0.12', name: `${lab} çizgisi` }));
        L.push(
          k.text(lab, [pad, y, W * 0.45, rh], { size: 32, w: 600, color: hi ? 'on:primary@0.85' : 'dark@0.65', maxLines: 1, hideEmpty: false, name: lab + ' etiketi' }),
          k.text(`{${key}}`, [W * 0.4, y, W * 0.6 - pad, rh], { font: 'heading', size: hi ? 58 : 44, color: hi ? 'on:primary' : 'dark', align: 'right', maxLines: 1, name: lab }),
        );
      });
      return { bg: 'paper', layers: [
        k.photo('foto1', [0, 0, W, ph]), fadeTop(k, 0, W, 220 * u, 0.45),
        k.logo([pad, 36 * u, 260 * u, 96 * u], 'photo', { align: 'l' }),
        k.star([W - pad - 230 * u, ph - 150 * u, 230 * u, 230 * u], { fill: 'secondary', points: 14, showIf: '{rozet}', name: 'Rozet' }),
        k.text('{rozet}', [W - pad - 200 * u, ph - 100 * u, 170 * u, 130 * u], { font: DAR, w: 400, size: 36, color: 'on:secondary', align: 'center', maxLines: 2, lh: 1, name: 'Rozet yazısı' }),
        k.text('{baslik}', [pad, ph + 40 * u, W - 2 * pad - 270 * u, (sq ? 100 : 120) * u], { font: 'heading', size: 56, color: 'dark', maxLines: 2, lh: 1.02, name: 'Başlık' }),
        ...L,
        k.text('{not}', [pad, H - 180 * u, W - 2 * pad, 50 * u], { size: 22, color: 'dark@0.55', maxLines: 1, name: 'Alt not' }),
        ...telRow(k, u, pad, H - 110 * u, W * 0.6, 'primary^paper', 34),
        k.text('{kisi|firma}', [W * 0.55, H - 110 * u, W * 0.45 - pad, 51 * u], { size: 26, w: 600, color: 'dark@0.6', align: 'right', maxLines: 1, name: 'Danışman' }),
      ] };
    },
  },

  // ——— B12: Liste düzeni ———
  {
    id: 'emlak-liste', sectors: ['emlak', 'galeri'], group: 'carousel', label: 'İlan listesi', desc: '4 ilan alt alta: küçük fotoğraf, büyük fiyat, tek satır özellik', sizes: P45, photos: 4,
    fields: [
      { key: 'baslik', label: 'Başlık', def: 'Bu haftanın fırsatları' },
      { key: 'f1', label: '1. fiyat', def: '3.950.000 ₺' }, { key: 'o1', label: '1. özellik', def: '3+1 · 140 m² · Site içi' },
      { key: 'f2', label: '2. fiyat', def: '2.750.000 ₺' }, { key: 'o2', label: '2. özellik', def: '2+1 · 95 m² · Yeni bina' },
      { key: 'f3', label: '3. fiyat', def: '5.400.000 ₺' }, { key: 'o3', label: '3. özellik', def: '4+1 · 210 m² · Müstakil' },
      { key: 'f4', label: '4. fiyat', def: '18.000 ₺ / ay' }, { key: 'o4', label: '4. özellik', def: 'Kiralık · 2+1 · Eşyalı' },
      kisiF,
    ],
    build({ W, H, u, sq }, k) {
      const pad = 52 * u, top = (sq ? 200 : 240) * u, bot = 130 * u, gap = 18 * u, rh = (H - top - bot - 3 * gap) / 4, L = [];
      for (let i = 1; i <= 4; i++) {
        const y = top + (i - 1) * (rh + gap), s = rh;
        L.push(
          k.photo('foto' + i, [pad, y, s * 1.15, s], { radius: 18 * u, showIf: `{f${i}}`, name: `${i}. ilan fotoğrafı` }),
          k.text(String(i).padStart(2, '0'), [pad + s * 1.15 + 34 * u, y + 6 * u, 90 * u, 40 * u], { size: 24, w: 800, color: 'primary^paper', tr: 100, maxLines: 1, hideEmpty: false, showIf: `{f${i}}`, name: `${i}. numara` }),
          k.text(`{f${i}}`, [pad + s * 1.15 + 34 * u, y + rh * 0.2, W - 2 * pad - s * 1.15 - 34 * u, rh * 0.46], { font: 'heading', size: 60, color: 'dark', maxLines: 1, minSize: 30, name: `${i}. fiyat` }),
          k.text(`{o${i}}`, [pad + s * 1.15 + 34 * u, y + rh * 0.64, W - 2 * pad - s * 1.15 - 34 * u, rh * 0.28], { size: 28, color: 'dark@0.65', maxLines: 1, anchor: 't', name: `${i}. özellik` }),
        );
        if (i < 4) L.push(k.rect([pad + s * 1.15 + 34 * u, y + rh + gap / 2, W - 2 * pad - s * 1.15 - 34 * u, 2 * u], { fill: 'dark@0.12', showIf: `{f${i + 1}}`, name: `${i}. ayraç` }));
      }
      return { bg: 'paper', layers: [
        k.text('{baslik}', [pad, 50 * u, W * 0.62, (sq ? 120 : 150) * u], { font: 'heading', size: 62, color: 'dark', maxLines: 2, lh: 1.02, anchor: 'c', name: 'Başlık' }),
        k.logo([W - pad - 240 * u, 60 * u, 240 * u, 90 * u], 'paper', { align: 'r' }),
        ...L,
        k.rect([0, H - bot + 20 * u, W, bot - 20 * u], { fill: 'primary', name: 'Alt bant' }),
        k.text(TEL, [pad, H - bot + 20 * u, W * 0.55, bot - 20 * u], { size: 36, w: 800, color: 'on:primary', maxLines: 1, name: 'Telefon' }),
        k.text('{kisi|firma}', [W * 0.5, H - bot + 20 * u, W * 0.5 - pad, bot - 20 * u], { size: 26, w: 600, color: 'on:primary@0.8', align: 'right', maxLines: 1, tr: 60, upper: true, name: 'Danışman' }),
      ] };
    },
  },

  // ——— B13: SSS serisi ———
  {
    id: 'emlak-sss', sectors: ['emlak', 'genel'], group: 'carousel', label: 'Sık sorulanlar', desc: 'Kapak, 1-4 soru sayfası ve danışman kartı: metin ağırlıklı seri', sizes: SERI, photos: 0,
    series: { pages: f => 2 + Math.max(1, filled(f, ['q1', 'q2', 'q3', 'q4'])), num: 'top', numColor: 'dark@0.45', arrowColor: ['secondary^primary', 'primary^paper'] },
    fields: [
      { key: 'baslik', label: 'Kapak başlığı', def: 'Ev alırken en çok sorulanlar' }, { key: 'alt', label: 'Kapak alt yazısı', def: 'Kaydır, cevapları gör' },
      { key: 'q1', label: '1. soru', def: 'Tapu masrafını kim öder?' }, { key: 'a1', label: '1. cevap', type: 'area', def: 'Tapu harcı alıcı ve satıcı arasında yarı yarıya paylaşılır; taraflar başka türlü de anlaşabilir.' },
      { key: 'q2', label: '2. soru', def: 'Kredi onayı ne kadar sürer?' }, { key: 'a2', label: '2. cevap', type: 'area', def: 'Bankaya ve eksper raporuna göre değişir; genellikle birkaç gün ile iki hafta arasındadır.' },
      { key: 'q3', label: '3. soru', def: 'Kapora vermeli miyim?' }, { key: 'a3', label: '3. cevap', type: 'area', def: 'Kapora verirken mutlaka yazılı bir sözleşme yapın ve şartları birlikte okuyun.' },
      { key: 'q4', label: '4. soru (boş bırakılabilir)', def: '' }, { key: 'a4', label: '4. cevap', type: 'area', def: '' },
      { key: 'kapanis', label: 'Son sayfa başlığı', def: 'Aklınızdaki soruyu bize sorun' }, kisiF,
    ],
    build({ W, H, u, n, at }, k) {
      const pad = 64 * u, L = [], qs = ['q1', 'q2', 'q3', 'q4'].map((q, i) => ({ q, a: 'a' + (i + 1), i }));
      L.push(...at(0, [
        k.rect([0, 0, W, H], { fill: 'primary', name: 'Kapak zemini' }),
        k.text('?', [W - pad - 420 * u, H * 0.08, 460 * u, H * 0.6], { font: SERIF, w: 400, size: 640, color: 'secondary^primary', align: 'right', maxLines: 1, lh: 0.9, hideEmpty: false, name: 'Dev soru işareti' }),
        k.logo([pad, 56 * u, 260 * u, 96 * u], 'primary', { align: 'l' }),
        k.text('S.S.S.', [pad, H * 0.5, 400 * u, 60 * u], { size: 30, w: 800, color: 'on:primary@0.7', tr: 300, maxLines: 1, hideEmpty: false, name: 'SSS etiketi' }),
        k.text('{baslik}', [pad, H * 0.5 + 70 * u, W - 2 * pad, 260 * u], { font: 'heading', size: 84, color: 'on:primary', maxLines: 3, lh: 1.02, anchor: 't', name: 'Kapak başlığı' }),
        k.text('{alt}', [pad, H - 130 * u, W * 0.6, 50 * u], { size: 28, w: 600, color: 'on:primary@0.75', maxLines: 1, tr: 60, name: 'Kapak alt yazısı' }),
      ]));
      // Dolu sorular sırayla sayfalara dağılır (boş soru sayfa almaz)
      // Sorular sırayla doldurulur; dolu soru kadar sayfa açılır
      qs.slice(0, Math.max(1, n - 2)).forEach((_, p) => {
        const q = `{q${p + 1}}`, a = `{a${p + 1}}`;
        L.push(...at(p + 1, [
          k.rect([0, 0, W, H], { fill: 'paper', name: `Sayfa ${p + 2} zemini` }),
          k.text(String(p + 1).padStart(2, '0'), [pad - 10 * u, 90 * u, 420 * u, 300 * u], { font: DAR, w: 400, size: 300, color: 'primary^paper', maxLines: 1, lh: 0.9, hideEmpty: false, name: `${p + 1}. soru numarası` }),
          k.text('?', [W - pad - 520 * u, H - 640 * u, 560 * u, 640 * u], { font: SERIF, w: 400, size: 700, color: 'primary@0.06', align: 'right', maxLines: 1, lh: 0.9, hideEmpty: false, name: `${p + 1}. soru filigranı` }),
          k.text(q, [pad, 410 * u, W - 2 * pad, 220 * u], { font: SERIF, w: 400, size: 72, color: 'dark', maxLines: 3, lh: 1.05, anchor: 't', name: `${p + 1}. soru` }),
          k.rect([pad, 660 * u, 90 * u, 6 * u], { fill: 'primary', name: `${p + 1}. ayraç` }),
          k.text(a, [pad, 700 * u, W - 2 * pad, H - 820 * u], { size: 40, color: 'dark@0.8', maxLines: 8, lh: 1.35, anchor: 't', name: `${p + 1}. cevap` }),
        ]));
      });
      L.push(...at(n - 1, [
        k.rect([0, 0, W, H], { fill: 'primary', name: 'Son sayfa zemini' }),
        k.photo('kisi', [W / 2 - 150 * u, H * 0.14, 300 * u, 300 * u], { radius: 150 * u, name: 'Danışman fotoğrafı' }),
        k.text('{kisi|firma}', [pad, H * 0.14 + 330 * u, W - 2 * pad, 70 * u], { font: 'heading', size: 54, color: 'on:primary', align: 'center', maxLines: 1, name: 'Danışman' }),
        k.text('{kisi.unvan}', [pad, H * 0.14 + 400 * u, W - 2 * pad, 50 * u], { size: 28, w: 600, color: 'on:primary@0.75', align: 'center', tr: 80, upper: true, maxLines: 1, name: 'Unvan' }),
        k.text('{kapanis}', [pad, H * 0.14 + 480 * u, W - 2 * pad, 150 * u], { font: 'script', size: 62, color: 'secondary^primary', align: 'center', maxLines: 2, name: 'Son sayfa başlığı' }),
        k.text(TEL, [pad, H - 260 * u, W - 2 * pad, 90 * u], { font: DAR, w: 400, size: 76, color: 'on:primary', align: 'center', maxLines: 1, name: 'Telefon' }),
        k.logo([W / 2 - 160 * u, H - 160 * u, 320 * u, 110 * u], 'primary'),
      ]));
      return { bg: 'paper', layers: L };
    },
  },

  // ——— B14: Not kartı ———
  {
    id: 'ortak-not-karti', sectors: ALL, group: 'tanitim', label: 'Not kartı', desc: 'Sosyal medya gönderisi görünümünde kısa görüş, ipucu ya da söz', sizes: P45, photos: 0,
    fields: [
      { key: 'metin', label: 'Metin', type: 'area', def: 'Ev bakarken sadece salona değil, güneşin hangi saatte hangi odaya girdiğine de bakın. Işık, bir evin en değerli ama en az konuşulan özelliğidir.' },
      { key: 'tarih', label: 'Alt satır', def: '13 Aralık 2026 · İpucu' }, kisiF,
    ],
    build({ W, H, u, sq }, k) {
      const m = 70 * u, cw = W - 2 * m, ch = H * (sq ? 0.74 : 0.7), cy = (H - ch) / 2, ip = 56 * u, av = 120 * u;
      return { bg: 'secondary', layers: [
        k.rect([m + 18 * u, cy + 22 * u, cw, ch], { fill: 'dark@0.18', radius: 40 * u, name: 'Kart gölgesi' }),
        k.rect([m, cy, cw, ch], { fill: 'light', radius: 40 * u, name: 'Kart' }),
        k.photo('kisi', [m + ip, cy + ip, av, av], { radius: av / 2, name: 'Profil fotoğrafı' }),
        k.text('{kisi|firma}', [m + ip + av + 28 * u, cy + ip + 10 * u, cw - 2 * ip - av - 28 * u, 56 * u], { size: 38, w: 800, color: '#111111', maxLines: 1, name: 'İsim' }),
        k.text('{instagram|kisi.unvan}', [m + ip + av + 28 * u, cy + ip + 66 * u, cw - 2 * ip - av - 28 * u, 46 * u], { size: 28, color: '#111111@0.55', maxLines: 1, name: 'Kullanıcı adı' }),
        k.icon('onay', [m + cw - ip - 52 * u, cy + ip + 34 * u, 52 * u, 52 * u], { fill: 'primary^light', name: 'Onay işareti' }),
        k.text('{metin}', [m + ip, cy + ip + av + 40 * u, cw - 2 * ip, ch - 2 * ip - av - 140 * u], { size: sq ? 46 : 52, w: 500, color: '#111111', maxLines: 9, lh: 1.3, anchor: 't', name: 'Metin' }),
        k.rect([m + ip, cy + ch - ip - 60 * u, cw - 2 * ip, 2 * u], { fill: '#111111@0.12', name: 'Ayraç' }),
        k.text('{tarih}', [m + ip, cy + ch - ip - 48 * u, cw * 0.6, 48 * u], { size: 26, color: '#111111@0.5', maxLines: 1, name: 'Alt satır' }),
        k.icon('kalp', [m + cw - ip - 44 * u, cy + ch - ip - 46 * u, 44 * u, 44 * u], { fill: 'secondary^light', name: 'Kalp' }),
        k.logo([W / 2 - 140 * u, H - cy / 2 - 40 * u, 280 * u, 80 * u], 'secondary'),
      ] };
    },
  },

  // ——— B15: Müşteri mesajı ———
  {
    id: 'ortak-mesaj', sectors: ALL, group: 'tanitim', label: 'Müşteri mesajı', desc: 'Mesajlaşma görünümünde müşteri teşekkürü; isim gizli kalır', sizes: P45, photos: 0,
    fields: [
      { key: 'baslik', label: 'Başlık', def: 'Sizden gelen mesajlar' },
      { key: 'mesaj1', label: 'Müşteri mesajı', type: 'area', def: 'Her şey için çok teşekkür ederiz, süreç boyunca hep yanımızdaydınız.' },
      { key: 'mesaj2', label: 'İkinci mesaj', type: 'area', def: 'Evi gören herkes çok beğendi, iyi ki sizinle çalışmışız!' },
      { key: 'cevap', label: 'Sizin cevabınız', type: 'area', def: 'Biz teşekkür ederiz, yeni evinizde mutlu günler dileriz.' },
      { key: 'gizli', label: 'Müşteri adı yerine', def: 'Müşterimiz' },
    ],
    build({ W, H, u, sq }, k) {
      const pad = 60 * u, top = (sq ? 230 : 300) * u, bw = W * 0.74, bh = (sq ? 190 : 250) * u, g = (sq ? 30 : 44) * u;
      const bubble = (y, key, right) => {
        const x = right ? W - pad - bw : pad, bg = right ? 'primary' : 'light';
        return [
          k.rect([x, y, bw, bh], { fill: bg, radius: 40 * u, showIf: `{${key}}`, name: right ? 'Cevap balonu' : 'Mesaj balonu' }),
          k.poly(right ? [[0, 0], [1, 1], [0, 1]] : [[1, 0], [1, 1], [0, 1]], [right ? x + bw - 30 * u : x, y + bh - 34 * u, 34 * u, 34 * u], { fill: bg, showIf: `{${key}}`, name: 'Balon ucu' }),
          k.text(`{${key}}`, [x + 36 * u, y + 26 * u, bw - 72 * u, bh - 52 * u], { size: 34, w: 500, color: `on:${bg}`, maxLines: 4, lh: 1.25, name: right ? 'Cevap' : 'Mesaj' }),
        ];
      };
      return { bg: 'secondary', layers: [
        k.text('{baslik}', [pad, 50 * u, W - 2 * pad, 100 * u], { font: 'heading', size: 64, color: 'on:secondary', align: 'center', maxLines: 1, name: 'Başlık' }),
        k.rect([pad, 160 * u, W - 2 * pad, 76 * u], { fill: 'dark@0.18', radius: 38 * u, name: 'Sohbet başlığı zemini' }),
        k.ellipse([pad + 14 * u, 168 * u, 60 * u, 60 * u], { fill: 'light@0.8', name: 'Profil dairesi' }),
        k.text('{gizli}', [pad + 92 * u, 160 * u, W * 0.6, 76 * u], { size: 30, w: 700, color: 'on:secondary', maxLines: 1, name: 'Gizli isim' }),
        ...bubble(top + 40 * u, 'mesaj1', false),
        ...bubble(top + 40 * u + bh + g, 'mesaj2', false),
        ...bubble(top + 40 * u + 2 * (bh + g), 'cevap', true),
        k.logo([W / 2 - 150 * u, H - 140 * u, 300 * u, 100 * u], 'secondary'),
      ] };
    },
  },

  // ——— B16: Süreç serisi ———
  {
    id: 'ortak-surec', sectors: ALL, group: 'carousel', label: 'Bizimle çalışmak', desc: 'İlk görüşmeden teslime 4 adım: sayfalar boyunca akan adım çizgisi', sizes: SERI, photos: 1,
    series: { pages: 6, num: 'top', numColor: (i, n) => i === 0 ? null : i === n - 1 ? 'on:primary@0.7' : 'dark@0.4', arrowColor: ['light@0.9', 'primary^paper'] },
    fields: [
      { key: 'baslik', label: 'Kapak başlığı', def: 'Bizimle çalışmak nasıl?' }, { key: 'alt', label: 'Kapak alt yazısı', def: '4 adımda, sürprizsiz' },
      { key: 'a1', label: '1. adım', def: 'Tanışalım' }, { key: 'b1', label: '1. açıklama', type: 'area', def: 'Ne aradığınızı, bütçenizi ve önceliklerinizi dinliyoruz.' },
      { key: 'a2', label: '2. adım', def: 'Seçenekleri görelim' }, { key: 'b2', label: '2. açıklama', type: 'area', def: 'Size uyan seçenekleri birlikte geziyor, artı ve eksilerini konuşuyoruz.' },
      { key: 'a3', label: '3. adım', def: 'Anlaşalım' }, { key: 'b3', label: '3. açıklama', type: 'area', def: 'Fiyat, ödeme ve evrak işlerini sizin adınıza takip ediyoruz.' },
      { key: 'a4', label: '4. adım', def: 'Teslim' }, { key: 'b4', label: '4. açıklama', type: 'area', def: 'Anahtar elinize geçene kadar, sonrasında da yanınızdayız.' },
      { key: 'kapanis', label: 'Son sayfa başlığı', def: 'İlk adımı birlikte atalım' }, kisiF,
    ],
    build({ W, H, u, WT, at }, k) {
      const pad = 64 * u, ly = H * 0.36, L = [
        k.rect([0, 0, WT, H], { fill: 'paper', name: 'Zemin' }),
        k.rect([W * 0.5, ly - 3 * u, WT - W, 6 * u], { fill: 'primary@0.35', name: 'Adım çizgisi' }),
      ];
      L.push(...at(0, [
        k.photo('foto1', [0, 0, W, H]), k.rect([0, 0, W, H], { fill: 'dark@0.35', name: 'Karartma' }), fadeBottom(k, 0, W, H, 0.35, 0.9),
        k.logo([pad, 50 * u, 260 * u, 96 * u], 'photo', { align: 'l' }),
        k.text('{baslik}', [pad, H * 0.5, W - 2 * pad, 300 * u], { font: 'heading', size: 92, color: 'light', maxLines: 3, lh: 1.02, anchor: 't', name: 'Kapak başlığı' }),
        k.text('{alt}', [pad, H - 140 * u, W * 0.7, 60 * u], { font: 'script', size: 50, color: 'secondary^dark', maxLines: 1, name: 'Kapak alt yazısı' }),
      ]));
      for (let i = 1; i <= 4; i++) {
        const d = 200 * u;
        L.push(...at(i, [
          k.ellipse([W / 2 - d / 2, ly - d / 2, d, d], { fill: 'primary', name: `${i}. adım dairesi` }),
          k.text(String(i), [W / 2 - d / 2, ly - d / 2, d, d], { font: DAR, w: 400, size: 120, color: 'on:primary', align: 'center', maxLines: 1, hideEmpty: false, name: `${i}. adım numarası` }),
          k.text(`{a${i}}`, [pad, ly + d / 2 + 60 * u, W - 2 * pad, 120 * u], { font: 'heading', size: 84, color: 'dark', align: 'center', maxLines: 1, minSize: 50, name: `${i}. adım` }),
          k.text(String(i), [W - pad - 380 * u, H - 470 * u, 420 * u, 470 * u], { font: DAR, w: 400, size: 460, color: 'primary@0.06', align: 'right', maxLines: 1, lh: 0.9, hideEmpty: false, name: `${i}. adım filigranı` }),
          k.text(`{b${i}}`, [pad + 20 * u, ly + d / 2 + 200 * u, W - 2 * pad - 40 * u, H - ly - d / 2 - 280 * u], { size: 46, color: 'dark@0.72', align: 'center', maxLines: 5, lh: 1.35, anchor: 't', name: `${i}. açıklama` }),
        ]));
      }
      L.push(...at(5, [
        k.rect([0, 0, W, H], { fill: 'primary', name: 'Son sayfa zemini' }),
        k.icon('onay', [W / 2 - 70 * u, H * 0.2, 140 * u, 140 * u], { fill: 'secondary^primary', name: 'Onay ikonu' }),
        k.text('{kapanis}', [pad, H * 0.2 + 190 * u, W - 2 * pad, 240 * u], { font: 'heading', size: 84, color: 'on:primary', align: 'center', maxLines: 2, lh: 1.02, name: 'Son sayfa başlığı' }),
        k.text(TEL, [pad, H * 0.2 + 460 * u, W - 2 * pad, 90 * u], { font: DAR, w: 400, size: 78, color: 'secondary^primary', align: 'center', maxLines: 1, name: 'Telefon' }),
        k.text('{kisi|firma}', [pad, H * 0.2 + 560 * u, W - 2 * pad, 50 * u], { size: 30, w: 600, color: 'on:primary@0.8', align: 'center', tr: 80, upper: true, maxLines: 1, name: 'Danışman' }),
        k.logo([W / 2 - 160 * u, H - 180 * u, 320 * u, 110 * u], 'primary'),
      ]));
      return { bg: 'paper', layers: L };
    },
  },
];
