// Hazır kaydırmalı başlangıçlar (kaydırmalı gönderi stüdyosu): sayfalar tek uzun tuvalde, bazı öğeler
// bilerek kesimden geçer (kaydırınca devam eden bant, çizgi, daire) ki gönderi tek parça gibi aksın.
// Ayrıca profil yapbozu: 3 gönderi profilde yan yana tek resim olur (sol firma bilgisi, orta logo, sağ danışman).
// Yazılar ve sayfa içerikleri her sayfanın içinde, kenarlardan uzak durur (kesim ve profil kırpması güvenli).
const SERI = ['post45', 'post11', 'post34'];
const SERIF = 'DM Serif Display';
const DAR = 'Anton';
const kisiF = { key: 'kisi', label: 'Emlakçı / danışman', type: 'person' };
const TEL = '{kisi.telefon|telefon}';

const fadeBottom = (k, x, W, H, from, a = 0.85) => k.rect([x, H * from, W, H * (1 - from)], { fill: 'dark@0', fill2: `dark@${a}`, angle: 90, name: 'Alt karartma' });
const CHEV = 'M20 10 L62 50 L20 90 L8 78 L38 50 L8 22 Z M52 10 L94 50 L52 90 L40 78 L70 50 L40 22 Z';

export const CAROUSEL_PACK = [
  // ——— 1: İlan turu (emlak) ———
  {
    id: 'kay-ilan-turu', sectors: ['emlak'], group: 'carousel', label: 'İlan turu (oda oda)', desc: 'Kapak + 4 oda + iletişim; altta odaları bağlayan kesintisiz yol çizgisi', sizes: SERI, photos: 5, cutout: true,
    series: { pages: 6, num: 'top', arrowY: 0.44 },
    fields: [
      { key: 'baslik', label: 'Kapak başlığı', def: 'Bahçeli 3+1 dubleks' }, { key: 'alt', label: 'Kapak alt yazısı', def: 'Kaydır, evi oda oda gez' },
      { key: 'fiyat', label: 'Fiyat', type: 'price', def: '5750000' },
      { key: 'o1', label: '2. sayfa odası', def: 'Salon' }, { key: 'd1', label: '2. sayfa notu', def: 'Güney cephe, gün boyu ışık' },
      { key: 'o2', label: '3. sayfa odası', def: 'Mutfak' }, { key: 'd2', label: '3. sayfa notu', def: 'Ankastre, ada tezgâh' },
      { key: 'o3', label: '4. sayfa odası', def: 'Yatak odası' }, { key: 'd3', label: '4. sayfa notu', def: 'Giyinme odalı, balkonlu' },
      { key: 'o4', label: '5. sayfa odası', def: 'Banyo' }, { key: 'd4', label: '5. sayfa notu', def: 'Duşakabin ve küvet' },
      { key: 'kapanis', label: 'Son sayfa başlığı', def: 'Yerinde görmek için arayın' }, kisiF,
    ],
    build({ W, H, u, sq, n, WT, at }, k) {
      const pad = 64 * u, band = (sq ? 210 : 250) * u, by = H - band, L = [];
      L.push(k.rect([0, 0, WT, H], { fill: 'paper', name: 'Zemin' }));
      // sayfa 1: kapak
      L.push(...at(0, [
        k.photo('foto1', [0, 0, W, by]), fadeBottom(k, 0, W, by, 0.55, 0.7),
        k.logo([pad, 44 * u, 260 * u, 96 * u], 'photo', { align: 'l' }),
        k.text('{baslik}', [pad, by - 250 * u, W - 2 * pad, 150 * u], { font: SERIF, w: 400, size: 74, color: 'light', maxLines: 2, lh: 1.02, anchor: 'b', shadow: true, name: 'Başlık' }),
        k.text('{alt}', [pad, by - 92 * u, W - 2 * pad, 56 * u], { size: 32, color: 'light@0.85', maxLines: 1, name: 'Alt başlık' }),
        k.text('{fiyat}', [pad, by + 40 * u, W - 2 * pad, 90 * u], { font: 'heading', size: 66, color: 'primary^paper', maxLines: 1, name: 'Fiyat' }),
      ]));
      // sayfa 2-5: oda fotoğrafı, oda adı, not
      for (let i = 1; i <= 4; i++) {
        L.push(...at(i, [
          k.photo('foto' + (i + 1), [pad, pad + 40 * u, W - 2 * pad, by - pad - 90 * u], { radius: 22 * u, name: `${i + 1}. sayfa fotoğrafı` }),
          k.text(`{o${i}}`, [pad, by + 30 * u, W * 0.6, 80 * u], { font: SERIF, w: 400, size: 60, color: 'dark', maxLines: 1, name: `${i + 1}. sayfa odası` }),
          k.text(`{d${i}}`, [pad, by + 112 * u, W - 2 * pad, 50 * u], { size: 30, color: 'dark@0.65', maxLines: 1, name: `${i + 1}. sayfa notu` }),
        ]));
      }
      // kesintisiz yol çizgisi: 2. sayfadan son sayfaya; her odada bir durak
      const ly = by + 6 * u;
      L.push(k.rect([W * 0.5, ly - 3 * u, WT - W, 6 * u], { fill: 'secondary', name: 'Kesintisiz yol çizgisi' }));
      for (let i = 1; i < n; i++) L.push(k.ellipse([i * W + W - pad - 26 * u, ly - 13 * u, 26 * u, 26 * u], { fill: 'secondary', name: `Durak ${i}` }));
      // son sayfa: iletişim + danışman
      L.push(...at(n - 1, [
        k.rect([0, 0, W, H], { fill: 'primary', name: 'Son sayfa zemini' }),
        k.photo('kisi', [W * 0.42, H * 0.18, W * 0.58, H * 0.82 - band], { cutout: true, name: 'Danışman fotoğrafı' }),
        k.text('{kapanis}', [pad, 120 * u, W * 0.56, 260 * u], { font: SERIF, w: 400, size: 64, color: 'on:primary', maxLines: 3, lh: 1.04, name: 'Kapanış başlığı' }),
        k.text('{kisi|firma}', [pad, by - 150 * u, W * 0.5, 56 * u], { size: 34, w: 700, color: 'on:primary', maxLines: 1, name: 'Danışman' }),
        k.text(TEL, [pad, by - 92 * u, W * 0.6, 60 * u], { font: 'heading', size: 44, color: 'secondary^primary', maxLines: 1, name: 'Telefon' }),
        k.rect([0, by, W, band], { fill: 'paper', name: 'Alt bant' }),
        k.logo([pad, by + 40 * u, 280 * u, band - 80 * u], 'paper', { align: 'l' }),
      ]));
      return { bg: 'paper', layers: L };
    },
  },

  // ——— 2: Önce / sonra hikâyesi ———
  {
    id: 'kay-once-sonra', sectors: ['*'], group: 'carousel', label: 'Önce / sonra hikâyesi', desc: 'Kapak, önce, sonra, sonuç: iki sayfayı ortadan bağlayan dev ok kesimden geçer', sizes: SERI, photos: 2,
    series: { pages: 4, num: 'top', numColor: 'light@0.85', arrowY: 0.46 },
    fields: [
      { key: 'baslik', label: 'Kapak başlığı', def: 'Bu dönüşüme inanamayacaksınız' }, { key: 'alt', label: 'Kapak alt yazısı', def: '3 haftada baştan sona yenilendi' },
      { key: 'once', label: 'Önce etiketi', def: 'ÖNCE' }, { key: 'sonra', label: 'Sonra etiketi', def: 'SONRA' },
      { key: 'sonuc', label: 'Sonuç başlığı', def: 'Sıradaki dönüşüm sizin eviniz olsun' }, { key: 'cagri', label: 'Çağrı', def: 'Ücretsiz keşif için mesaj atın' },
    ],
    build({ W, H, u, sq, WT, at }, k) {
      const pad = 64 * u, L = [k.rect([0, 0, WT, H], { fill: 'dark', name: 'Zemin' })];
      L.push(...at(0, [
        k.rect([0, 0, W, H], { fill: 'primary', fill2: 'dark', angle: 120, name: 'Kapak zemini' }),
        k.text('{baslik}', [pad, H * 0.3, W - 2 * pad, H * 0.32], { font: SERIF, w: 400, size: sq ? 80 : 92, color: 'light', maxLines: 3, lh: 1.02, name: 'Başlık' }),
        k.text('{alt}', [pad, H * 0.66, W - 2 * pad, 60 * u], { size: 34, color: 'light@0.8', maxLines: 1, name: 'Alt başlık' }),
        k.logo([pad, H - 150 * u, 240 * u, 90 * u], 'dark', { align: 'l' }),
      ]));
      const lbl = (i, key, col) => at(i, [
        k.photo(i === 1 ? 'foto1' : 'foto2', [0, 0, W, H], { name: i === 1 ? 'Önce fotoğrafı' : 'Sonra fotoğrafı' }),
        k.rect([pad, H - 170 * u, 300 * u, 92 * u], { fill: col, radius: 46 * u, name: `${key} zemini` }),
        k.text(`{${key}}`, [pad, H - 170 * u, 300 * u, 92 * u], { font: DAR, w: 400, size: 52, color: 'on:' + col, align: 'center', maxLines: 1, tr: 60, name: `${key} etiketi` }),
      ]);
      L.push(...lbl(1, 'once', 'dark'), ...lbl(2, 'sonra', 'secondary'));
      // 2. ve 3. sayfayı bağlayan ok: kesimin tam üstünde (kaydırınca yarısı bir sayfada, yarısı ötekinde)
      const az = 170 * u;
      L.push(k.ellipse([2 * W - az / 2, H * 0.46 - az / 2, az, az], { fill: 'secondary', name: 'Geçiş dairesi (kesimden geçer)' }));
      L.push(k.path(CHEV, [2 * W - az * 0.27, H * 0.46 - az * 0.27, az * 0.54, az * 0.54], { fill: 'on:secondary', name: 'Geçiş oku' }));
      L.push(...at(3, [
        k.rect([0, 0, W, H], { fill: 'paper', name: 'Sonuç zemini' }),
        k.text('{sonuc}', [pad, H * 0.26, W - 2 * pad, H * 0.34], { font: SERIF, w: 400, size: 78, color: 'dark', maxLines: 3, lh: 1.04, name: 'Sonuç' }),
        k.rect([pad, H * 0.66, 120 * u, 8 * u], { fill: 'secondary', name: 'Ayraç' }),
        k.text('{cagri}', [pad, H * 0.69, W - 2 * pad, 60 * u], { size: 34, w: 600, color: 'dark@0.75', maxLines: 2, name: 'Çağrı' }),
        k.text('{telefon|instagram}', [pad, H - 150 * u, W - 2 * pad, 56 * u], { font: 'heading', size: 40, color: 'primary^paper', maxLines: 1, name: 'İletişim' }),
      ]));
      return { bg: 'dark', layers: L };
    },
  },

  // ——— 3: Ürün turu ———
  {
    id: 'kay-urun-turu', sectors: ['*'], group: 'carousel', label: 'Ürün turu', desc: 'Kapakta ürün iki sayfaya taşar, sonra 3 özellik ve fiyat sayfası', sizes: SERI, photos: 4,
    series: { pages: 5, num: 'top', numColor: 'dark@0.45', arrowColor: ['primary^paper'] },
    fields: [
      { key: 'urun', label: 'Ürün adı', def: 'Yeni sezon koleksiyonu' }, { key: 'alt', label: 'Kapak alt yazısı', def: 'Kaydır, yakından bak' },
      { key: 'oz1', label: '1. özellik', def: 'El işçiliği' }, { key: 'oz2', label: '2. özellik', def: 'Doğal malzeme' }, { key: 'oz3', label: '3. özellik', def: 'Ömür boyu garanti' },
      { key: 'fiyat', label: 'Fiyat', type: 'price', def: '1450' }, { key: 'cagri', label: 'Çağrı', def: 'Sipariş için DM' },
    ],
    build({ W, H, u, sq, WT, at }, k) {
      const pad = 64 * u, L = [k.rect([0, 0, WT, H], { fill: 'paper', name: 'Zemin' })];
      // kapak fotoğrafı 1. sayfadan 2. sayfanın ortasına uzanır (kaydırınca ürün devam eder)
      L.push(k.photo('foto1', [W * 0.42, H * 0.1, W * 1.08, H * 0.8], { radius: 28 * u, name: 'Kapak fotoğrafı (iki sayfaya taşar)' }));
      L.push(k.ellipse([W * 0.92, H * 0.06, W * 0.36, W * 0.36], { fill: 'secondary@0.9', name: 'Süs dairesi (kesimden geçer)' }));
      L.push(...at(0, [
        k.text('{urun}', [pad, H * 0.18, W * 0.36, H * 0.42], { font: SERIF, w: 400, size: 78, color: 'dark', maxLines: 4, lh: 1.0, name: 'Ürün adı' }),
        k.text('{alt}', [pad, H * 0.66, W * 0.33, 120 * u], { size: 30, color: 'dark@0.6', maxLines: 3, name: 'Alt başlık' }),
        k.logo([pad, H - 140 * u, 230 * u, 84 * u], 'paper', { align: 'l' }),
      ]));
      L.push(...at(1, [k.text('{oz1}', [W * 0.56, H - 150 * u, W * 0.38, 60 * u], { size: 30, w: 700, color: 'dark', align: 'right', maxLines: 1, name: 'Kapak notu' })]));
      for (let i = 2; i <= 3; i++) L.push(...at(i, [
        k.photo('foto' + i, [pad, pad + 40 * u, W - 2 * pad, H * 0.62], { radius: 24 * u, name: `${i + 1}. sayfa fotoğrafı` }),
        k.text(String(i).padStart(2, '0'), [pad, H * 0.72, 160 * u, 110 * u], { font: DAR, w: 400, size: 96, color: 'secondary^paper', maxLines: 1, hideEmpty: false, name: `${i + 1}. sayfa numarası` }),
        k.text(`{oz${i}}`, [pad + 170 * u, H * 0.735, W - 2 * pad - 170 * u, 100 * u], { font: SERIF, w: 400, size: 56, color: 'dark', maxLines: 2, lh: 1.02, name: `${i}. özellik` }),
      ]));
      L.push(...at(4, [
        k.rect([0, 0, W, H], { fill: 'primary', name: 'Son sayfa zemini' }),
        k.photo('foto4', [W * 0.18, H * 0.1, W * 0.64, H * 0.44], { radius: 24 * u, name: 'Son sayfa fotoğrafı' }),
        k.text('{fiyat}', [pad, H * 0.6, W - 2 * pad, 120 * u], { font: 'heading', size: 96, color: 'on:primary', align: 'center', maxLines: 1, name: 'Fiyat' }),
        k.text('{cagri}', [pad, H * 0.6 + 130 * u, W - 2 * pad, 60 * u], { size: 34, w: 600, color: 'secondary^primary', align: 'center', maxLines: 1, name: 'Çağrı' }),
        k.text('{instagram|telefon}', [pad, H - 130 * u, W - 2 * pad, 50 * u], { size: 28, color: 'on:primary@0.8', align: 'center', maxLines: 1, name: 'İletişim' }),
      ]));
      return { bg: 'paper', layers: L };
    },
  },

  // ——— 4: İpuçları ———
  {
    id: 'kay-ipuclari', sectors: ['*'], group: 'carousel', label: 'İpuçları (kaydet-paylaş)', desc: 'Büyük numaralı 4 ipucu, kesimden geçen yarım daireler sayfaları bağlar', sizes: SERI, photos: 0,
    series: { pages: 6, num: 'top', numColor: 'dark@0.4', arrowColor: ['light@0.9', 'primary^paper'] },
    fields: [
      { key: 'baslik', label: 'Kapak başlığı', def: 'Ev alırken bilmeniz gereken 4 şey' }, { key: 'alt', label: 'Kapak alt yazısı', def: 'Kaydet, sonra lazım olur' },
      { key: 'i1', label: '1. ipucu', def: 'Tapuda ipotek ve şerh var mı, mutlaka sorgulayın' },
      { key: 'i2', label: '2. ipucu', def: 'Yapı kullanma izni (iskân) olup olmadığına bakın' },
      { key: 'i3', label: '3. ipucu', def: 'Aidat ve ortak giderleri önceden öğrenin' },
      { key: 'i4', label: '4. ipucu', def: 'Binanın deprem raporunu isteyin' },
      { key: 'son', label: 'Son sayfa', def: 'Daha fazlası için takip edin' },
    ],
    build({ W, H, u, sq, n, WT, at }, k) {
      const pad = 72 * u, L = [k.rect([0, 0, WT, H], { fill: 'paper', name: 'Zemin' })];
      // sayfaları bağlayan yarım daireler (her kesimde bir daire: yarısı bir sayfada, yarısı ötekinde)
      for (let i = 1; i < n; i++) {
        const d = 150 * u, y = i % 2 ? H * 0.82 : H * 0.12;
        L.push(k.ellipse([i * W - d / 2, y, d, d], { fill: i % 2 ? 'secondary' : 'primary@0.18', name: `Bağlantı dairesi ${i}` }));
      }
      L.push(...at(0, [
        k.rect([0, 0, W, H], { fill: 'primary', name: 'Kapak zemini' }),
        k.text('{baslik}', [pad, H * 0.22, W - 2 * pad, H * 0.42], { font: SERIF, w: 400, size: sq ? 84 : 96, color: 'on:primary', maxLines: 4, lh: 1.0, name: 'Başlık' }),
        k.text('{alt}', [pad, H * 0.7, W - 2 * pad, 56 * u], { size: 32, w: 600, color: 'secondary^primary', maxLines: 1, name: 'Alt başlık' }),
        k.logo([pad, H - 150 * u, 230 * u, 84 * u], 'primary', { align: 'l' }),
      ]));
      for (let i = 1; i <= 4; i++) L.push(...at(i, [
        k.text(String(i), [pad, H * 0.14, 300 * u, H * 0.3], { font: DAR, w: 400, size: sq ? 230 : 280, color: 'secondary^paper', maxLines: 1, hideEmpty: false, name: `${i}. ipucu numarası` }),
        k.text(`{i${i}}`, [pad, H * 0.47, W - 2 * pad, H * 0.32], { font: SERIF, w: 400, size: 62, color: 'dark', maxLines: 4, lh: 1.08, name: `${i}. ipucu` }),
      ]));
      L.push(...at(n - 1, [
        k.text('{son}', [pad, H * 0.3, W - 2 * pad, H * 0.24], { font: SERIF, w: 400, size: 76, color: 'dark', align: 'center', maxLines: 3, lh: 1.04, name: 'Son sayfa' }),
        k.text('{instagram|firma}', [pad, H * 0.58, W - 2 * pad, 60 * u], { size: 36, w: 700, color: 'primary^paper', align: 'center', maxLines: 1, name: 'Hesap' }),
        k.logo([W / 2 - 140 * u, H - 200 * u, 280 * u, 100 * u], 'paper'),
      ]));
      return { bg: 'paper', layers: L };
    },
  },

  // ——— 5: Menü ———
  {
    id: 'kay-menu', sectors: ['yemek', 'genel'], group: 'carousel', label: 'Menü (kaydırmalı)', desc: 'Kapak fotoğrafı, iki menü sayfası, adres ve sipariş; sayfaları geçen ince çerçeve', sizes: SERI, photos: 2,
    series: { pages: 4, num: 'top', numColor: 'light@0.7', arrowColor: ['light@0.9'] },
    fields: [
      { key: 'baslik', label: 'Kapak başlığı', def: 'Yeni menümüz' }, { key: 'alt', label: 'Kapak alt yazısı', def: 'Her gün taze, her gün sıcak' },
      { key: 'k1', label: '1. menü başlığı', def: 'Ana yemekler' }, { key: 'm1', label: '1. menü (her satır: ad - fiyat)', type: 'area', def: 'Adana kebap - 320\nUrfa kebap - 320\nKarışık ızgara - 450\nTavuk şiş - 260' },
      { key: 'k2', label: '2. menü başlığı', def: 'Tatlılar ve içecekler' }, { key: 'm2', label: '2. menü (her satır: ad - fiyat)', type: 'area', def: 'Künefe - 180\nSütlaç - 110\nAyran - 40\nŞalgam - 45' },
      { key: 'son', label: 'Son sayfa başlığı', def: 'Paket servis var' },
    ],
    build({ W, H, u, sq, WT, at }, k) {
      const pad = 72 * u, L = [k.rect([0, 0, WT, H], { fill: 'dark', name: 'Zemin' })];
      // bütün sayfaları dolaşan ince çerçeve (kesintisiz)
      const fi = 34 * u;
      L.push(k.rect([fi, fi, WT - 2 * fi, 3 * u], { fill: 'secondary', name: 'Üst çerçeve (kesintisiz)' }), k.rect([fi, H - fi - 3 * u, WT - 2 * fi, 3 * u], { fill: 'secondary', name: 'Alt çerçeve (kesintisiz)' }));
      L.push(...at(0, [
        k.photo('foto1', [0, 0, W, H]), fadeBottom(k, 0, W, H, 0.35, 0.9),
        k.text('{baslik}', [pad, H * 0.56, W - 2 * pad, 150 * u], { font: SERIF, w: 400, size: 96, color: 'light', maxLines: 2, lh: 1.0, name: 'Başlık' }),
        k.text('{alt}', [pad, H * 0.56 + 160 * u, W - 2 * pad, 56 * u], { size: 34, color: 'secondary^dark', maxLines: 1, name: 'Alt başlık' }),
        k.logo([pad, 70 * u, 240 * u, 90 * u], 'photo', { align: 'l' }),
      ]));
      for (let i = 1; i <= 2; i++) L.push(...at(i, [
        k.text(`{k${i}}`, [pad, 120 * u, W - 2 * pad, 90 * u], { font: SERIF, w: 400, size: 70, color: 'secondary^dark', maxLines: 1, name: `${i}. menü başlığı` }),
        k.rect([pad, 222 * u, 110 * u, 5 * u], { fill: 'secondary', name: 'Ayraç' }),
        k.text(`{m${i}:ad}`, [pad, 270 * u, W * 0.6, H - 460 * u], { size: 40, w: 600, color: 'light', lh: 1.9, maxLines: 7, anchor: 't', name: `${i}. menü adları` }),
        k.text(`{m${i}:fiyat}`, [W * 0.62, 270 * u, W * 0.38 - pad, H - 460 * u], { font: 'heading', size: 40, color: 'secondary^dark', align: 'right', lh: 1.9, maxLines: 7, anchor: 't', name: `${i}. menü fiyatları` }),
      ]));
      L.push(...at(3, [
        k.photo('foto2', [pad, 110 * u, W - 2 * pad, H * 0.46], { radius: 20 * u, name: 'Son sayfa fotoğrafı' }),
        k.text('{son}', [pad, H * 0.58, W - 2 * pad, 100 * u], { font: SERIF, w: 400, size: 70, color: 'light', align: 'center', maxLines: 1, name: 'Son sayfa' }),
        k.text('{telefon}', [pad, H * 0.58 + 110 * u, W - 2 * pad, 64 * u], { font: 'heading', size: 50, color: 'secondary^dark', align: 'center', maxLines: 1, name: 'Telefon' }),
        k.text('{adres|yer}', [pad, H - 190 * u, W - 2 * pad, 90 * u], { size: 28, color: 'light@0.75', align: 'center', maxLines: 2, name: 'Adres' }),
      ]));
      return { bg: 'dark', layers: L };
    },
  },

  // ——— 6: Kampanya ———
  {
    id: 'kay-kampanya', sectors: ['*'], group: 'carousel', label: 'Kampanya (3 sayfa)', desc: 'Dev indirim, ürünler, son gün; kesintisiz eğik bant üç sayfayı birleştirir', sizes: SERI, photos: 2,
    series: { pages: 3, num: 'top', numColor: 'on:primary@0.7', arrowColor: ['secondary^primary'] },
    fields: [
      { key: 'oran', label: 'İndirim', def: '%40' }, { key: 'baslik', label: 'Başlık', def: 'Yılsonu indirimi başladı' },
      { key: 'detay', label: 'Kampanya detayı', type: 'area', def: 'Bütün ürünlerde geçerli\nKargo ücretsiz\nTaksit imkânı' },
      { key: 'tarih', label: 'Son gün', def: '31 Aralık’a kadar' }, { key: 'cagri', label: 'Çağrı', def: 'Hemen DM atın' },
    ],
    build({ W, H, u, sq, WT, at }, k) {
      const pad = 72 * u, L = [k.rect([0, 0, WT, H], { fill: 'primary', name: 'Zemin' })];
      // kesintisiz eğik bant: soldan sağa üç sayfayı geçer
      L.push(k.poly([[0, 0.62], [1, 0.08], [1, 0.38], [0, 0.92]], [0, H * 0.48, WT, H * 0.4], { fill: 'secondary', name: 'Eğik bant (kesintisiz)' }));
      L.push(...at(0, [
        k.text('{oran}', [pad, H * 0.08, W - 2 * pad, H * 0.34], { font: DAR, w: 400, size: sq ? 250 : 300, color: 'on:primary', maxLines: 1, name: 'İndirim' }),
        k.text('{baslik}', [pad, H * 0.42, W * 0.8, 150 * u], { font: SERIF, w: 400, size: 64, color: 'on:primary', maxLines: 2, lh: 1.02, name: 'Başlık' }),
        k.logo([pad, H - 150 * u, 230 * u, 84 * u], 'secondary', { align: 'l' }),
      ]));
      L.push(...at(1, [
        k.photo('foto1', [pad, pad + 40 * u, W * 0.5 - pad - 12 * u, H * 0.5], { radius: 22 * u, name: '1. ürün' }),
        k.photo('foto2', [W * 0.5 + 12 * u, pad + 40 * u, W * 0.5 - pad - 12 * u, H * 0.5], { radius: 22 * u, name: '2. ürün' }),
        k.text('{detay:satir}', [pad, H * 0.62, W - 2 * pad, H * 0.3], { size: 40, w: 700, color: 'on:secondary', lh: 1.4, maxLines: 4, anchor: 't', name: 'Detay' }),
      ]));
      L.push(...at(2, [
        k.text('SON GÜN', [pad, H * 0.16, W - 2 * pad, 80 * u], { size: 40, w: 800, color: 'secondary^primary', align: 'center', tr: 200, maxLines: 1, hideEmpty: false, name: 'Son gün etiketi' }),
        k.text('{tarih}', [pad, H * 0.24, W - 2 * pad, 160 * u], { font: SERIF, w: 400, size: 86, color: 'on:primary', align: 'center', maxLines: 2, lh: 1.0, name: 'Tarih' }),
        k.text('{cagri}', [pad, H * 0.78, W - 2 * pad, 64 * u], { size: 38, w: 700, color: 'on:secondary', align: 'center', maxLines: 1, name: 'Çağrı' }),
        k.text('{telefon|instagram}', [pad, H - 120 * u, W - 2 * pad, 50 * u], { size: 28, color: 'on:primary@0.8', align: 'center', maxLines: 1, name: 'İletişim' }),
      ]));
      return { bg: 'primary', layers: L };
    },
  },

  // ——— 7: Adım adım süreç ———
  {
    id: 'kay-surec', sectors: ['*'], group: 'carousel', label: 'Adım adım süreç', desc: 'Nasıl çalışıyoruz: 3 adım, sayfaları kesintisiz bağlayan ok çizgisi', sizes: SERI, photos: 0,
    series: { pages: 5, num: 'top', numColor: 'dark@0.4', arrowColor: ['light@0.9', 'primary^paper'] },
    fields: [
      { key: 'baslik', label: 'Kapak başlığı', def: 'Evinizi 3 adımda satıyoruz' },
      { key: 'a1', label: '1. adım', def: 'Ücretsiz değerleme' }, { key: 'n1', label: '1. adım notu', def: 'Bölge verileriyle gerçek fiyatı birlikte belirleriz' },
      { key: 'a2', label: '2. adım', def: 'Profesyonel çekim' }, { key: 'n2', label: '2. adım notu', def: 'Fotoğraf, dron ve video ile ilanı hazırlarız' },
      { key: 'a3', label: '3. adım', def: 'Hızlı satış' }, { key: 'n3', label: '3. adım notu', def: 'Hazır alıcı listemizle süreci kısaltırız' },
      { key: 'son', label: 'Son sayfa', def: 'İlk adımı bugün atalım' },
    ],
    build({ W, H, u, sq, n, WT, at }, k) {
      const pad = 72 * u, L = [k.rect([0, 0, WT, H], { fill: 'paper', name: 'Zemin' })];
      const ly = H * 0.36;
      L.push(k.rect([W * 0.62, ly - 4 * u, WT - W * 0.62 - W * 0.5, 8 * u], { fill: 'primary', name: 'Süreç çizgisi (kesintisiz)' }));
      L.push(k.path(CHEV, [WT - W * 0.5 - 30 * u, ly - 30 * u, 60 * u, 60 * u], { fill: 'primary', name: 'Süreç oku' }));
      L.push(...at(0, [
        k.rect([0, 0, W * 0.62, H], { fill: 'primary', name: 'Kapak paneli' }),
        k.text('{baslik}', [pad, H * 0.2, W * 0.62 - 2 * pad, H * 0.5], { font: SERIF, w: 400, size: 80, color: 'on:primary', maxLines: 5, lh: 1.02, name: 'Başlık' }),
        k.logo([pad, H - 150 * u, 230 * u, 84 * u], 'primary', { align: 'l' }),
      ]));
      for (let i = 1; i <= 3; i++) L.push(...at(i, [
        k.ellipse([W / 2 - 80 * u, ly - 80 * u, 160 * u, 160 * u], { fill: 'secondary', name: `${i}. adım dairesi` }),
        k.text(String(i), [W / 2 - 80 * u, ly - 80 * u, 160 * u, 160 * u], { font: DAR, w: 400, size: 100, color: 'on:secondary', align: 'center', maxLines: 1, hideEmpty: false, name: `${i}. adım numarası` }),
        k.text(`{a${i}}`, [pad, H * 0.55, W - 2 * pad, 100 * u], { font: SERIF, w: 400, size: 66, color: 'dark', align: 'center', maxLines: 1, name: `${i}. adım` }),
        k.text(`{n${i}}`, [pad + 40 * u, H * 0.55 + 110 * u, W - 2 * pad - 80 * u, 120 * u], { size: 32, color: 'dark@0.65', align: 'center', maxLines: 3, name: `${i}. adım notu` }),
      ]));
      L.push(...at(n - 1, [
        k.text('{son}', [pad, H * 0.5, W - 2 * pad, 120 * u], { font: SERIF, w: 400, size: 72, color: 'dark', align: 'center', maxLines: 2, name: 'Son sayfa' }),
        k.text(TEL, [pad, H * 0.5 + 140 * u, W - 2 * pad, 64 * u], { font: 'heading', size: 48, color: 'primary^paper', align: 'center', maxLines: 1, name: 'Telefon' }),
        k.logo([W / 2 - 140 * u, H - 190 * u, 280 * u, 100 * u], 'paper'),
      ]));
      return { bg: 'paper', layers: L };
    },
  },

  // ——— 8: Profil yapbozu: firma · logo · danışman (3 gönderi) ———
  {
    id: 'profil-firma-logo-danisman', sectors: ['emlak', 'genel'], group: 'profil', label: 'Profil yapbozu: firma · logo · danışman', desc: '3 gönderi profilde tek resim olur: solda firma bilgisi, ortada logo, sağda danışman',
    sizes: ['post34', 'post45'], photos: 0, cutout: true,
    series: { pages: 3, num: false, arrow: false, grid: true },
    fields: [
      { key: 'baslik', label: 'Sol üst başlık', def: 'Güvenle\nyuva kuruyoruz' },
      { key: 'hizmet', label: 'Hizmetler (her satır bir madde)', type: 'area', def: 'Satılık ve kiralık\nÜcretsiz değerleme\nTapu ve kredi danışmanlığı' },
      { key: 'slogan2', label: 'Logonun altındaki yazı', def: '{yer}' }, kisiF,
    ],
    build({ W, H, u, WT, at }, k) {
      // kenar payı: 4:5 gönderi profilde yanlardan ~34 px kırpılır; bütün yazılar 90 px içeride
      const pad = 96 * u, L = [];
      L.push(k.rect([0, 0, WT, H], { fill: 'primary', fill2: 'dark', angle: 90, name: 'Kesintisiz zemin' }));
      // üç gönderiyi birleştiren eğik ışık bandı ve ince çizgi (profilde tek parça görünür)
      L.push(k.poly([[0, 1], [0.62, 0], [1, 0], [0.38, 1]], [W * 0.55, 0, W * 1.9, H], { fill: 'light@0.06', name: 'Işık bandı (kesintisiz)' }));
      L.push(k.rect([pad, H - 150 * u, WT - 2 * pad, 3 * u], { fill: 'secondary', name: 'Alt çizgi (kesintisiz)' }));
      // sol: firma bilgisi
      L.push(...at(0, [
        k.text('{baslik}', [pad, H * 0.12, W - 2 * pad, H * 0.3], { font: SERIF, w: 400, size: 82, color: 'on:primary', maxLines: 3, lh: 1.0, name: 'Başlık' }),
        k.rect([pad, H * 0.44, 110 * u, 6 * u], { fill: 'secondary', name: 'Ayraç' }),
        k.text('{hizmet:satir}', [pad, H * 0.48, W - 2 * pad, H * 0.24], { size: 34, w: 600, color: 'on:primary@0.9', lh: 1.45, maxLines: 4, anchor: 't', name: 'Hizmetler' }),
        k.text('{telefon}', [pad, H - 300 * u, W - 2 * pad, 64 * u], { font: 'heading', size: 46, color: 'secondary^primary', maxLines: 1, name: 'Telefon' }),
        k.text('{instagram|web}', [pad, H - 228 * u, W - 2 * pad, 50 * u], { size: 30, color: 'on:primary@0.8', maxLines: 1, name: 'Hesap' }),
        k.text('{adres|yer}', [pad, H - 120 * u, W - 2 * pad, 50 * u], { size: 24, color: 'on:primary@0.65', maxLines: 1, name: 'Adres' }),
      ]));
      // orta: logo
      L.push(...at(1, [
        k.ellipse([W / 2 - W * 0.34, H / 2 - W * 0.34 - 40 * u, W * 0.68, W * 0.68], { fill: 'light@0.08', name: 'Logo halkası' }),
        k.logo([pad + 20 * u, H / 2 - 170 * u, W - 2 * pad - 40 * u, 260 * u], 'dark'),
        k.text('{firma}', [pad, H / 2 + 130 * u, W - 2 * pad, 60 * u], { size: 34, w: 700, color: 'on:primary', align: 'center', upper: true, tr: 160, maxLines: 1, name: 'Firma adı' }),
        k.text('{slogan2}', [pad, H / 2 + 196 * u, W - 2 * pad, 50 * u], { size: 28, color: 'secondary^primary', align: 'center', maxLines: 1, name: 'Logo altı' }),
      ]));
      // sağ: danışman (arka planı ayrılmış fotoğraf; ayakları alt çizgiye basar)
      L.push(...at(2, [
        k.photo('kisi', [pad - 40 * u, H * 0.1, W - 2 * pad + 80 * u, H * 0.9 - 150 * u], { cutout: true, name: 'Danışman fotoğrafı' }),
        k.rect([pad, H - 136 * u, W - 2 * pad, 120 * u], { fill: 'dark@0.55', radius: 18 * u, name: 'Danışman bandı' }),
        k.text('{kisi|firma}', [pad + 24 * u, H - 130 * u, W - 2 * pad - 48 * u, 56 * u], { size: 36, w: 700, color: 'light', maxLines: 1, name: 'Danışman adı' }),
        k.text('{kisi.unvan|kisi.telefon}', [pad + 24 * u, H - 76 * u, W - 2 * pad - 48 * u, 46 * u], { size: 26, color: 'secondary^dark', maxLines: 1, name: 'Unvan' }),
      ]));
      return { bg: 'primary', layers: L };
    },
  },
];
