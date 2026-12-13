// Özel gün paketi: bayram, kandil, millî gün, anma ve ticari günler için düzenler. Yazılar Özel günler ekranından
// (core/specialdays.js) dolu gelir; logo ve renkler müşteri kartından. Anma düzeni sade ve süssüzdür.
const P = ['post45', 'post11', 'story', 'post34'];
const RED = '#e30a17', WHITE = '#ffffff', GOLD = '#d4af37', NIGHT = '#0d1b2a';
const GUN = { key: 'gun', label: 'Gün başlığı', def: '29 Ekim' };
const MESAJ = { key: 'mesaj', label: 'Mesaj', type: 'area', def: 'Cumhuriyetimizin yeni yaşı kutlu olsun. Nice yıllara!' };
const TARIH = { key: 'tarih', label: 'Tarih yazısı', def: '29 Ekim 2027' };
const IMZA = { key: 'imza', label: 'İmza (boşsa firma adı)', def: '' };
const SIGN = ['{imza|firma}'];
// Hilal (100×100 kutuda); yıldızla birlikte stilize ay-yıldız
// Hilal: bayraktaki oranlarla dış daire (r 50, merkez 50,50) ile iç dairenin (r 40, merkez 62.5,50) farkı, çokgen olarak
const CRESCENT = (() => {
  const R = 50, r = 40, cx = 50, ci = 62.5, cy = 50, d = ci - cx;
  const xi = (R * R - r * r + d * d) / (2 * d), yi = Math.sqrt(R * R - xi * xi); // kesişme (dış merkeze göre)
  const a0 = Math.atan2(yi, xi), b0 = Math.atan2(yi, xi - d);
  const pts = [], N = 64;
  for (let i = 0; i <= N; i++) { const a = a0 + (2 * Math.PI - 2 * a0) * i / N; pts.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); }
  for (let i = 1; i < N; i++) { const a = (2 * Math.PI - b0) - (2 * Math.PI - 2 * b0) * i / N; pts.push([ci + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return 'M' + pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join(' L') + ' Z';
})();
const ayYildiz = (k, x, y, s, color = WHITE) => [
  k.path(CRESCENT, [x, y, s, s], { fill: color, name: 'Hilal' }),
  k.star([x + s * 0.74, y + s * 0.33, s * 0.34, s * 0.34], { fill: color, name: 'Yıldız' }),
];
// Kandil/bayram süsü: ince altın çerçeve + köşe süsleri
const ornament = (k, W, H, u, color = GOLD, m = 46) => {
  const mm = m * u, s = 70 * u;
  return [
    k.rect([mm, mm, W - 2 * mm, H - 2 * mm], { stroke: color, sw: 3 * u, name: 'Süs çerçevesi' }),
    k.rect([mm + 14 * u, mm + 14 * u, W - 2 * mm - 28 * u, H - 2 * mm - 28 * u], { stroke: color + '@0.6', sw: 1.5 * u, name: 'İç çerçeve' }),
    ...[[mm, mm], [W - mm - s, mm], [mm, H - mm - s], [W - mm - s, H - mm - s]].map(([x, y], i) =>
      k.rect([x + s / 2 - 16 * u, y + s / 2 - 16 * u, 32 * u, 32 * u], { kind: 'star', fill: color, name: 'Köşe süsü ' + (i + 1) })),
  ];
};

export const SPECIAL_TPLS = [
  {
    id: 'og-fotolu', sectors: ['*'], group: 'ozelgun', label: 'Fotoğraflı kutlama', desc: 'Tam fotoğraf, el yazısı başlık, mesaj ve logo', sizes: P, photos: 1,
    fields: [GUN, MESAJ, IMZA],
    build({ W, H, u }, k) {
      const pad = 80 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), k.rect([0, 0, W, H], { fill: 'dark@0.1', fill2: 'dark@0.82', angle: 90, name: 'Karartma' }),
        k.text('{gun}', [pad, H * 0.44, W - 2 * pad, 300 * u], { font: 'script', size: 140, color: 'light', align: 'center', maxLines: 2, lh: 1.05, shadow: true, name: 'Gün başlığı' }),
        k.line(W / 2 - 90 * u, H * 0.44 + 320 * u, 180 * u, { color: 'secondary', width: 4 * u, name: 'Çizgi' }),
        k.text('{mesaj}', [pad + 30 * u, H * 0.44 + 350 * u, W - 2 * pad - 60 * u, 150 * u], { size: 32, color: 'light@0.92', align: 'center', maxLines: 3, lh: 1.4, shadow: true, name: 'Mesaj' }),
        k.logo([W / 2 - 150 * u, H - 190 * u, 300 * u, 120 * u], 'photo'),
      ] };
    },
  },
  {
    id: 'og-milli', sectors: ['*'], group: 'ozelgun', label: 'Millî gün (kırmızı-beyaz)', desc: '23 Nisan, 19 Mayıs, 30 Ağustos, 29 Ekim için; ay-yıldız, iri tarih', sizes: P, photos: 0,
    fields: [{ key: 'gunno', label: 'Gün (sayı)', def: '29' }, { key: 'ay', label: 'Ay', def: 'EKİM' }, { key: 'alt', label: 'Bayram adı', def: 'Cumhuriyet Bayramı' }, MESAJ, IMZA],
    build({ W, H, u }, k) {
      const pad = 80 * u, s = 220 * u, cy = H * 0.3;
      return { bg: RED, layers: [
        k.rect([0, 0, W, H], { fill: RED, fill2: '#b00610', angle: 90, name: 'Zemin' }),
        ...ayYildiz(k, W / 2 - s * 0.62, cy - s - 30 * u, s),
        k.text('{gunno}', [pad, cy, W - 2 * pad, 300 * u], { font: 'Anton', w: 400, size: 300, color: WHITE, align: 'center', maxLines: 1, lh: 0.95, name: 'Gün' }),
        k.text('{ay}', [pad, cy + 290 * u, W - 2 * pad, 130 * u], { font: 'Anton', w: 400, size: 120, color: WHITE, align: 'center', upper: true, tr: 160, maxLines: 1, name: 'Ay' }),
        k.text('{alt}', [pad, cy + 440 * u, W - 2 * pad, 70 * u], { font: 'heading', size: 50, color: WHITE, align: 'center', maxLines: 1, name: 'Bayram adı' }),
        k.text('{mesaj}', [pad + 40 * u, cy + 530 * u, W - 2 * pad - 80 * u, 120 * u], { size: 30, color: WHITE + '@0.9', align: 'center', maxLines: 3, lh: 1.4, name: 'Mesaj' }),
        k.rect([0, H - 170 * u, W, 170 * u], { fill: WHITE, name: 'Alt bant' }),
        k.logo([W / 2 - 160 * u, H - 150 * u, 320 * u, 130 * u], 'light'),
      ] };
    },
  },
  {
    id: 'og-anma', sectors: ['*'], group: 'ozelgun', label: 'Anma (sade)', desc: '10 Kasım, 18 Mart, 15 Temmuz için; süssüz, siyah zemin', sizes: P, photos: 0,
    fields: [{ key: 'gun', label: 'Başlık', def: '10 Kasım' }, { key: 'mesaj', label: 'Anma metni', type: 'area', def: 'Cumhuriyetimizin kurucusu Gazi Mustafa Kemal Atatürk’ü saygı, sevgi ve özlemle anıyoruz.' }, IMZA],
    build({ W, H, u }, k) {
      const pad = 110 * u;
      return { bg: '#0b0b0c', layers: [
        k.rect([0, 0, W, H], { fill: '#141416', fill2: '#050506', angle: 90, name: 'Zemin' }),
        k.text('{gun}', [pad, H * 0.32, W - 2 * pad, 170 * u], { font: 'heading', size: 130, color: WHITE, align: 'center', maxLines: 1, tr: 40, name: 'Başlık' }),
        k.line(W / 2 - 60 * u, H * 0.32 + 200 * u, 120 * u, { color: '#8a8a8a', width: 2 * u, name: 'Çizgi' }),
        k.text('{mesaj}', [pad, H * 0.32 + 240 * u, W - 2 * pad, 220 * u], { size: 36, color: '#d8d8d8', align: 'center', maxLines: 4, lh: 1.5, anchor: 't', name: 'Anma metni' }),
        k.text(SIGN, [pad, H - 220 * u, W - 2 * pad, 50 * u], { size: 28, color: '#9a9a9a', align: 'center', maxLines: 1, tr: 120, upper: true, name: 'İmza' }),
      ] };
    },
  },
  {
    id: 'og-kandil', sectors: ['*'], group: 'ozelgun', label: 'Kandil / bayram (gece mavisi)', desc: 'Altın çerçeve ve süsler, hilal; kandil ve dinî bayramlar için', sizes: P, photos: 0,
    fields: [{ key: 'gun', label: 'Başlık', def: 'Kandiliniz Mübarek Olsun' }, { key: 'mesaj', label: 'Mesaj', type: 'area', def: 'Bu mübarek gecenin hayırlara vesile olmasını dileriz.' }, IMZA],
    build({ W, H, u }, k) {
      const pad = 120 * u, s = 150 * u;
      return { bg: NIGHT, layers: [
        k.rect([0, 0, W, H], { fill: '#13294b', fill2: NIGHT, angle: 90, name: 'Zemin' }),
        ...ornament(k, W, H, u),
        k.path(CRESCENT, [W / 2 - s / 2, H * 0.17, s, s], { fill: GOLD, name: 'Hilal' }),
        k.text('{gun}', [pad, H * 0.36, W - 2 * pad, 300 * u], { font: 'script', size: 120, color: GOLD, align: 'center', maxLines: 2, lh: 1.1, name: 'Başlık' }),
        k.text('{mesaj}', [pad, H * 0.36 + 320 * u, W - 2 * pad, 150 * u], { size: 32, color: '#f2ead3', align: 'center', maxLines: 3, lh: 1.45, name: 'Mesaj' }),
        k.logo([W / 2 - 150 * u, H - 250 * u, 300 * u, 120 * u], 'dark'),
      ] };
    },
  },
  {
    id: 'og-tipografik', sectors: ['*'], group: 'ozelgun', label: 'İri tarih (marka rengi)', desc: 'Fotoğrafsız, dev gün sayısı ve ay, marka renginde', sizes: P, photos: 0,
    fields: [{ key: 'gunno', label: 'Gün (sayı)', def: '14' }, { key: 'ay', label: 'Ay', def: 'ŞUBAT' }, { ...GUN, def: 'Sevgililer Günü' }, { ...MESAJ, def: 'Sevdiklerinize özel anlar için buradayız.' }],
    build({ W, H, u }, k) {
      const pad = 80 * u;
      return { bg: 'primary', layers: [
        k.rect([0, 0, W, H], { fill: 'primary', name: 'Zemin' }),
        k.text('{gunno}', [pad - 20 * u, 90 * u, W * 0.7, 520 * u], { font: 'Anton', w: 400, size: 520, color: 'on:primary@0.95', maxLines: 1, lh: 0.9, name: 'Gün' }),
        k.text('{ay}', [pad, 600 * u, W - 2 * pad, 140 * u], { font: 'Anton', w: 400, size: 130, color: 'secondary^primary', upper: true, maxLines: 1, tr: 40, name: 'Ay' }),
        k.rect([pad, 770 * u, 120 * u, 10 * u], { fill: 'secondary', name: 'Çizgi' }),
        k.text('{gun}', [pad, 810 * u, W - 2 * pad, 120 * u], { font: 'heading', size: 72, color: 'on:primary', maxLines: 2, lh: 1.05, anchor: 't', name: 'Gün başlığı' }),
        k.text('{mesaj}', [pad, H - 330 * u, W * 0.62, 180 * u], { size: 30, color: 'on:primary@0.85', maxLines: 4, lh: 1.4, anchor: 't', name: 'Mesaj' }),
        k.logo([W - pad - 260 * u, H - 210 * u, 260 * u, 120 * u], 'primary', { align: 'r' }),
      ] };
    },
  },
  {
    id: 'og-cerceve', sectors: ['*'], group: 'ozelgun', label: 'Çerçeveli fotoğraf', desc: 'Açık zemin, oval fotoğraf, altında kutlama yazısı', sizes: P, photos: 1,
    fields: [GUN, MESAJ, IMZA],
    build({ W, H, u }, k) {
      const m = 110 * u, ph = H * 0.5;
      return { bg: 'light', layers: [
        k.rect([0, 0, W, H], { fill: '#fbf8f2', name: 'Zemin' }),
        k.photo('foto1', [m, 120 * u, W - 2 * m, ph], { radius: (W - 2 * m) / 2 }),
        k.rect([m - 16 * u, 104 * u, W - 2 * m + 32 * u, ph + 32 * u], { stroke: 'secondary', sw: 3 * u, radius: (W - 2 * m + 32 * u) / 2, name: 'Oval çizgi' }),
        k.text('{gun}', [80 * u, 120 * u + ph + 50 * u, W - 160 * u, 200 * u], { font: 'script', size: 110, color: 'primary^light', align: 'center', maxLines: 2, lh: 1.05, name: 'Gün başlığı' }),
        k.text('{mesaj}', [130 * u, 120 * u + ph + 260 * u, W - 260 * u, 120 * u], { size: 30, color: '#3b3b3b', align: 'center', maxLines: 3, lh: 1.4, name: 'Mesaj' }),
        k.logo([W / 2 - 130 * u, H - 170 * u, 260 * u, 110 * u], 'light'),
      ] };
    },
  },
  {
    id: 'og-kampanya', sectors: ['*'], group: 'ozelgun', label: 'Özel gün indirimi', desc: 'Anneler, Babalar, Sevgililer Günü, Efsane Cuma için oran ve tarih', sizes: P, photos: 1,
    fields: [GUN, { key: 'oran', label: 'Oran / fırsat', def: '%20' }, { key: 'detay', label: 'Detay', def: 'Seçili ürünlerde, stoklarla sınırlı' }, TARIH],
    build({ W, H, u }, k) {
      const pad = 70 * u, d = 380 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), k.rect([0, 0, W, H], { fill: 'dark@0.25', fill2: 'dark@0.85', angle: 90, name: 'Karartma' }),
        k.logo([pad, 56 * u, 260 * u, 100 * u], 'photo', { align: 'l' }),
        k.text('{gun}', [pad, H * 0.36, W - 2 * pad, 200 * u], { font: 'script', size: 120, color: 'light', maxLines: 2, lh: 1.05, shadow: true, name: 'Gün başlığı' }),
        k.ellipse([W - pad - d, H * 0.36 + 200 * u, d, d], { fill: 'secondary', name: 'Oran dairesi' }),
        k.text('{oran}', [W - pad - d + 30 * u, H * 0.36 + 200 * u, d - 60 * u, d * 0.7], { font: 'Anton', w: 400, size: 170, color: 'on:secondary', align: 'center', maxLines: 1, lh: 1, name: 'Oran' }),
        k.text('İNDİRİM', [W - pad - d + 30 * u, H * 0.36 + 200 * u + d * 0.6, d - 60 * u, 60 * u], { size: 40, w: 800, color: 'on:secondary', align: 'center', tr: 120, maxLines: 1, name: 'İndirim yazısı' }),
        k.text('{detay}', [pad, H - 230 * u, W - 2 * pad, 56 * u], { size: 32, w: 600, color: 'light@0.92', maxLines: 1, name: 'Detay' }),
        k.text('{tarih}', [pad, H - 160 * u, W - 2 * pad, 50 * u], { size: 28, color: 'secondary^dark', w: 700, maxLines: 1, tr: 60, upper: true, name: 'Tarih' }),
      ] };
    },
  },
  {
    id: 'og-minimal', sectors: ['*'], group: 'ozelgun', label: 'Sade logo kutlaması', desc: 'Ortada logo, altında tek satır kutlama; her güne uyar', sizes: P, photos: 0,
    fields: [{ ...GUN, def: 'İyi Bayramlar' }, TARIH],
    build({ W, H, u }, k) {
      const pad = 90 * u;
      return { bg: 'light', layers: [
        k.rect([0, 0, W, H], { fill: 'light', name: 'Zemin' }),
        k.rect([0, H - 24 * u, W, 24 * u], { fill: 'primary', name: 'Alt çizgi' }),
        k.logo([W / 2 - 230 * u, H * 0.26, 460 * u, 200 * u], 'light'),
        k.text('{gun}', [pad, H * 0.26 + 260 * u, W - 2 * pad, 220 * u], { font: 'heading', size: 84, color: 'primary^light', align: 'center', maxLines: 2, lh: 1.1, name: 'Gün başlığı' }),
        k.text('{tarih}', [pad, H * 0.26 + 500 * u, W - 2 * pad, 50 * u], { size: 28, color: '#6b6b6b', align: 'center', tr: 160, upper: true, maxLines: 1, name: 'Tarih' }),
      ] };
    },
  },
];
