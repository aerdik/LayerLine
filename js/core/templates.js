// Sektöre göre hazır şablonlar. Her şablon müşteri kartından renk, font, logo ve bilgileri alır;
// sonra her şey serbestçe düzenlenebilen katmanlara dönüşür. Ölçüler 1080 genişliğe göre yazılır (u).
export const KINDS = { gonderi: 'Gönderi', story: 'Story', profil: 'Profil' };

const DURUM = ['SATILIK', 'KİRALIK', 'DEVREN SATILIK', 'DEVREN KİRALIK', 'SATILIK ARSA'];
const P45 = ['post45', 'post11', 'post34', 'story'];
const kisiF = { key: 'kisi', label: 'Emlakçı / çalışan', type: 'person' };

// Fotoğraf üstüne yazı için yumuşak karartma
const fadeDown = (k, W, y, h) => k.rect([0, y, W, h], { fill: 'dark@0', fill2: 'dark@0.82', angle: 90, name: 'Karartma' });
const fadeTop = (k, W, h) => k.rect([0, 0, W, h], { fill: 'dark@0.55', fill2: 'dark@0', angle: 90, name: 'Üst karartma' });

export const TEMPLATES = [
  // ———————————— EMLAK ————————————
  {
    id: 'emlak-yeni-ilan', sectors: ['emlak'], label: 'Yeni ilan', desc: 'Fotoğraf, fiyat ve ilan bilgileri', sizes: P45, photos: 1,
    fields: [
      { key: 'durum', label: 'Durum', type: 'choice', options: DURUM, def: 'SATILIK' },
      { key: 'baslik', label: 'Başlık', def: '3+1 Bahçeli Müstakil Ev' },
      { key: 'konum', label: 'Konum', def: 'Turgutlu · Şehitler Mah.' },
      { key: 'oda', label: 'Oda', def: '3+1' }, { key: 'm2', label: 'm²', def: '145' }, { key: 'kat', label: 'Kat / yaş', def: 'Bahçe katı' },
      { key: 'fiyat', label: 'Fiyat', type: 'price', def: '4250000' }, kisiF,
    ],
    build({ W, H, u, story, sq }, k) {
      const ph = Math.round(H * (story ? 0.6 : sq ? 0.56 : 0.63)), P = ph, pad = 60 * u;
      return { bg: 'primary', layers: [
        k.photo('foto1', [0, 0, W, ph]), fadeTop(k, W, 300 * u),
        k.rect([0, ph, W, H - ph], { fill: 'primary', name: 'Bilgi paneli' }),
        k.logo([56 * u, 50 * u, 280 * u, 110 * u], 'photo', { align: 'l' }),
        k.rect([pad, P - 46 * u, 300 * u, 92 * u], { fill: 'secondary', radius: 46 * u, name: 'Durum etiketi' }),
        k.text('{durum}', [pad + 20 * u, P - 46 * u, 260 * u, 92 * u], { font: 'heading', size: 36, color: 'on:secondary', align: 'center', tr: 120, upper: true, maxLines: 1, name: 'Durum' }),
        k.text('{baslik}', [pad, P + 74 * u, W - 2 * pad, (sq ? 76 : 150) * u], { font: 'heading', size: 62, color: 'on:primary', anchor: 't', maxLines: sq ? 1 : 2, lh: 1.08, name: 'Başlık' }),
        k.text('{konum}', [pad, P + (sq ? 156 : 232) * u, W - 2 * pad, 44 * u], { size: 32, color: 'on:primary@0.82', maxLines: 1, name: 'Konum' }),
        k.text(['{oda}', '{m2} m²', '{kat}'], [pad, P + (sq ? 202 : 282) * u, W - 2 * pad, 44 * u], { size: 30, w: 600, color: 'on:primary', maxLines: 1, name: 'Özellikler' }),
        k.text('{fiyat}', [pad, H - (sq ? 152 : 168) * u, W * 0.52, 96 * u], { font: 'heading', size: 72, color: 'secondary^primary', maxLines: 1, name: 'Fiyat' }),
        k.text('{kisi|firma}', [W * 0.55, H - 160 * u, W * 0.45 - pad, 40 * u], { size: 28, w: 700, color: 'on:primary', align: 'right', maxLines: 1, name: 'Emlakçı' }),
        k.text('{kisi.telefon|telefon}', [W * 0.55, H - 116 * u, W * 0.45 - pad, 40 * u], { size: 30, color: 'on:primary@0.9', align: 'right', maxLines: 1, name: 'Telefon' }),
        k.text('{yasal}', [pad, H - 52 * u, W - 2 * pad, 30 * u], { size: 20, color: 'on:primary@0.6', maxLines: 1, name: 'Yasal bilgi' }),
      ] };
    },
  },
  {
    id: 'emlak-satildi', sectors: ['emlak', 'galeri'], label: 'Satıldı / kiralandı', desc: 'Satılan işi duyur', sizes: P45, photos: 1,
    fields: [
      { key: 'durum2', label: 'Yazı', type: 'choice', options: ['SATILDI', 'KİRALANDI', 'TESLİM EDİLDİ'], def: 'SATILDI' },
      { key: 'baslik', label: 'Alt başlık', def: '3+1 Bahçeli Müstakil Ev · Turgutlu', bySector: { galeri: '2019 Volkswagen Passat 1.6 TDI' } },
      { key: 'tesekkur', label: 'Teşekkür', type: 'area', def: 'Bizi tercih ettiğiniz için teşekkür ederiz. Yeni evinizde mutluluklar!', bySector: { galeri: 'Yeni aracınız hayırlı olsun! Bizi tercih ettiğiniz için teşekkürler.' } },
    ],
    build({ W, H, u }, k) {
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), k.rect([0, 0, W, H], { fill: 'dark@0.35', name: 'Karartma' }),
        k.rect([0, H * 0.38, W, H * 0.2], { fill: 'primary@0.94', name: 'Bant' }),
        k.text('{durum2}', [60 * u, H * 0.38, W - 120 * u, H * 0.2], { font: 'heading', size: 150, color: 'on:primary', align: 'center', tr: 80, upper: true, maxLines: 1, name: 'Satıldı' }),
        k.text('{baslik}', [80 * u, H * 0.6, W - 160 * u, 56 * u], { size: 36, w: 700, color: 'light', align: 'center', maxLines: 1, shadow: true, name: 'Alt başlık' }),
        k.text('{tesekkur}', [100 * u, H * 0.6 + 70 * u, W - 200 * u, 100 * u], { size: 30, color: 'light@0.9', align: 'center', maxLines: 2, lh: 1.35, shadow: true, name: 'Teşekkür' }),
        k.logo([W / 2 - 160 * u, H - 210 * u, 320 * u, 130 * u], 'photo'),
      ] };
    },
  },
  {
    id: 'emlak-fiyat-dustu', sectors: ['emlak', 'galeri'], label: 'Fiyat düştü', desc: 'Eski ve yeni fiyat', sizes: P45, photos: 1,
    fields: [
      { key: 'baslik', label: 'Başlık', def: '2+1 Site İçi Daire · Merkez', bySector: { galeri: '2020 Renault Clio 1.0 TCe Touch' } },
      { key: 'eskifiyat', label: 'Eski fiyat', type: 'price', def: '3150000', bySector: { galeri: '985000' } },
      { key: 'fiyat', label: 'Yeni fiyat', type: 'price', def: '2890000', bySector: { galeri: '925000' } }, kisiF,
    ],
    build({ W, H, u, story }, k) {
      const P = Math.round(H * (story ? 0.64 : 0.66)), pad = 60 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, P]), fadeTop(k, W, 260 * u),
        k.rect([0, P, W, H - P], { fill: 'dark', name: 'Panel' }),
        k.rect([pad, 60 * u, 400 * u, 96 * u], { fill: 'secondary', radius: 12 * u, name: 'Etiket' }),
        k.text('FİYAT DÜŞTÜ', [pad + 16 * u, 60 * u, 368 * u, 96 * u], { font: 'heading', size: 46, color: 'on:secondary', align: 'center', tr: 60, maxLines: 1, name: 'Fiyat düştü' }),
        k.logo([W - 320 * u, 60 * u, 260 * u, 96 * u], 'photo', { align: 'r' }),
        k.text('{baslik}', [pad, P + 40 * u, W - 2 * pad, 52 * u], { size: 34, w: 600, color: 'light', maxLines: 1, name: 'Başlık' }),
        k.text('{eskifiyat}', [pad, P + 106 * u, W * 0.6, 60 * u], { font: 'heading', size: 46, color: 'light@0.55', maxLines: 1, key: 'old', name: 'Eski fiyat' }),
        k.line(pad, P + 136 * u, 300 * u, { color: 'secondary^dark', width: 6 * u, strikeOf: 'old', name: 'Üstü çizili' }),
        k.text('{fiyat}', [pad, P + 172 * u, W * 0.62, 110 * u], { font: 'heading', size: 96, color: 'secondary^dark', maxLines: 1, name: 'Yeni fiyat' }),
        k.text('{kisi|firma}', [W * 0.6, H - 150 * u, W * 0.4 - pad, 40 * u], { size: 26, w: 700, color: 'light', align: 'right', maxLines: 1, name: 'Emlakçı' }),
        k.text('{kisi.telefon|telefon}', [W * 0.6, H - 106 * u, W * 0.4 - pad, 40 * u], { size: 28, color: 'light@0.85', align: 'right', maxLines: 1, name: 'Telefon' }),
      ] };
    },
  },
  {
    id: 'emlak-acik-ev', sectors: ['emlak'], label: 'Açık ev', desc: 'Gezme günü duyurusu', sizes: P45, photos: 1,
    fields: [
      { key: 'tarih', label: 'Tarih', def: '14 Aralık Cumartesi' }, { key: 'saat2', label: 'Saat', def: '11.00 - 16.00' },
      { key: 'adres2', label: 'Adres', type: 'area', def: 'Yeni Mah. Gül Sok. No: 12, Turgutlu' }, kisiF,
    ],
    build({ W, H, u }, k) {
      const pad = 60 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), fadeDown(k, W, H * 0.38, H * 0.62), fadeTop(k, W, 260 * u),
        k.logo([56 * u, 50 * u, 280 * u, 110 * u], 'photo', { align: 'l' }),
        k.text('AÇIK EV', [pad, H - 580 * u, W - 2 * pad, 140 * u], { font: 'heading', size: 130, color: 'light', tr: 40, maxLines: 1, name: 'Açık ev' }),
        k.text('{tarih}', [pad, H - 430 * u, W - 2 * pad, 60 * u], { size: 44, w: 700, color: 'secondary^dark', maxLines: 1, name: 'Tarih' }),
        k.text('{saat2}', [pad, H - 364 * u, W - 2 * pad, 50 * u], { size: 38, color: 'light', maxLines: 1, name: 'Saat' }),
        k.text('{adres2}', [pad, H - 300 * u, W - 2 * pad, 84 * u], { size: 30, color: 'light@0.82', maxLines: 2, anchor: 't', name: 'Adres' }),
        k.rect([0, H - 110 * u, W, 110 * u], { fill: 'primary', name: 'Alt bant' }),
        k.text(['{kisi|firma}', '{kisi.telefon|telefon}'], [pad, H - 110 * u, W - 2 * pad, 110 * u], { size: 32, w: 600, color: 'on:primary', align: 'center', maxLines: 1, sep: '   ·   ', name: 'İletişim' }),
      ] };
    },
  },
  {
    id: 'emlak-emlakci', sectors: ['emlak', 'galeri', 'genel'], label: 'Ekipten biri', desc: 'Emlakçı / çalışan tanıtımı', sizes: P45, photos: 0,
    fields: [kisiF, { key: 'soz', label: 'Kısa söz', type: 'area', def: 'Hayalinizdeki eve giden yolda yanınızdayım.' }],
    build({ W, H, u, sq, story }, k) {
      const ps = (sq ? 360 : 460) * u, y0 = sq ? 80 * u : H * (story ? 0.17 : 0.13);
      let y = y0 + ps + 44 * u;
      const L = [
        k.ellipse([W * 0.62, -W * 0.2, W * 0.75, W * 0.75], { fill: 'primary@0.5', name: 'Süs daire' }),
        k.ellipse([W / 2 - ps / 2 - 16 * u, y0 - 16 * u, ps + 32 * u, ps + 32 * u], { stroke: 'secondary', sw: 6 * u, name: 'Halka' }),
        k.photo('kisi', [W / 2 - ps / 2, y0, ps, ps], { mask: 'ellipse', name: 'Kişi fotoğrafı' }),
        k.text('{kisi}', [60 * u, y, W - 120 * u, 80 * u], { font: 'heading', size: 64, color: 'light', align: 'center', maxLines: 1, name: 'Ad' }),
        k.text('{kisi.unvan}', [60 * u, y += 86 * u, W - 120 * u, 40 * u], { size: 28, w: 700, color: 'secondary^dark', align: 'center', tr: 180, upper: true, maxLines: 1, name: 'Unvan' }),
        k.text('“{soz}”', [110 * u, y += 64 * u, W - 220 * u, (sq ? 100 : 140) * u], { size: 32, color: 'light@0.85', align: 'center', italic: true, maxLines: 3, lh: 1.35, name: 'Söz' }),
        k.text('{kisi.telefon|telefon}', [60 * u, y += (sq ? 118 : 160) * u, W - 120 * u, 52 * u], { size: 38, w: 700, color: 'light', align: 'center', maxLines: 1, name: 'Telefon' }),
        k.logo([W / 2 - 140 * u, H - 170 * u, 280 * u, 100 * u], 'dark'),
      ];
      return { bg: 'dark', layers: L };
    },
  },
  {
    id: 'emlak-haftanin', sectors: ['emlak', 'galeri'], label: 'Haftanın ilanları', desc: '4 ilan tek gönderide', sizes: ['post45', 'post11', 'story'], photos: 4,
    fields: [
      { key: 'baslik', label: 'Başlık', def: 'HAFTANIN İLANLARI', bySector: { galeri: 'HAFTANIN ARAÇLARI' } },
      { key: 'ilan1', label: '1. ilan', def: 'Merkez · 3+1 · 3.450.000 ₺', bySector: { galeri: 'Passat 2019 · 1.290.000 ₺' } },
      { key: 'ilan2', label: '2. ilan', def: 'Urganlı · Arsa · 1.200.000 ₺', bySector: { galeri: 'Clio 2021 · 795.000 ₺' } },
      { key: 'ilan3', label: '3. ilan', def: 'Yeni Mah. · 2+1 · 2.350.000 ₺', bySector: { galeri: 'Egea 2020 · 720.000 ₺' } },
      { key: 'ilan4', label: '4. ilan', def: 'Derbent · Villa · 8.900.000 ₺', bySector: { galeri: 'Corolla 2022 · 1.150.000 ₺' } },
    ],
    build({ W, H, u }, k) {
      const top = 200 * u, g = 16 * u, m = 60 * u;
      const cw = (W - 2 * m - g) / 2, ch = (H - top - m - g) / 2;
      const L = [
        k.text('{baslik}', [m, 58 * u, W - 330 * u, 82 * u], { font: 'heading', size: 64, color: 'dark', maxLines: 1, name: 'Başlık' }),
        k.text('{firma}', [m, 138 * u, W - 330 * u, 36 * u], { size: 26, w: 600, color: 'primary^paper', maxLines: 1, tr: 80, name: 'Firma' }),
        k.logo([W - 270 * u, 60 * u, 210 * u, 100 * u], 'paper', { align: 'r' }),
      ];
      for (let i = 0; i < 4; i++) {
        const x = m + (i % 2) * (cw + g), y = top + Math.floor(i / 2) * (ch + g);
        L.push(k.photo('foto' + (i + 1), [x, y, cw, ch], { name: `${i + 1}. fotoğraf` }));
        L.push(k.rect([x, y + ch - 70 * u, cw, 70 * u], { fill: 'primary@0.92', name: 'Etiket zemini' }));
        L.push(k.text(`{ilan${i + 1}}`, [x + 18 * u, y + ch - 70 * u, cw - 36 * u, 70 * u], { size: 24, w: 600, color: 'on:primary', maxLines: 1, name: `${i + 1}. ilan` }));
      }
      return { bg: 'paper', layers: L };
    },
  },
  {
    id: 'emlak-bolge', sectors: ['emlak'], label: 'Bölge tanıtımı', desc: 'Mahalle ve çevre bilgisi', sizes: P45, photos: 1,
    fields: [
      { key: 'bolge', label: 'Bölge', def: 'Turgutlu Merkez' },
      { key: 'maddeler', label: 'Öne çıkanlar (her satır bir madde)', type: 'area', def: 'Okullara 5 dakika yürüme\nÇarşı ve pazar yeri yakın\nToplu taşımaya kolay erişim' },
    ],
    build({ W, H, u }, k) {
      const pad = 60 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), fadeDown(k, W, H * 0.3, H * 0.7), fadeTop(k, W, 240 * u),
        k.logo([56 * u, 50 * u, 280 * u, 110 * u], 'photo', { align: 'l' }),
        k.text('BÖLGE REHBERİ', [pad, H - 600 * u, W - 2 * pad, 40 * u], { size: 28, w: 700, color: 'secondary^dark', tr: 220, maxLines: 1, name: 'Etiket' }),
        k.text('{bolge}', [pad, H - 550 * u, W - 2 * pad, 220 * u], { font: 'heading', size: 96, color: 'light', maxLines: 2, lh: 1.02, anchor: 'b', name: 'Bölge' }),
        k.text('{maddeler:madde}', [pad, H - 300 * u, W - 2 * pad, 240 * u], { size: 32, color: 'light@0.92', lh: 1.55, maxLines: 5, anchor: 't', name: 'Maddeler' }),
      ] };
    },
  },
  // ———————————— YEMEK ————————————
  {
    id: 'yemek-menu', sectors: ['yemek'], label: 'Menü / fiyat listesi', desc: 'Satır satır ürün ve fiyat', sizes: P45, photos: 0,
    fields: [
      { key: 'baslik', label: 'Başlık', def: 'MENÜ' }, { key: 'altbaslik', label: 'Alt başlık', def: 'Ev yapımı lezzetler' },
      { key: 'menu', label: 'Ürünler (her satır: ad - fiyat)', type: 'area', def: 'Adana kebap - 320\nUrfa kebap - 320\nKarışık ızgara - 450\nTavuk şiş - 260\nLahmacun - 90\nKünefe - 140\nAyran - 30' },
    ],
    build({ W, H, u }, k) {
      const top = 320 * u, bottom = H - 210 * u;
      return { bg: 'dark', layers: [
        k.text('{baslik}', [60 * u, 60 * u, W - 120 * u, 130 * u], { font: 'heading', size: 120, color: 'secondary^dark', align: 'center', tr: 60, maxLines: 1, name: 'Başlık' }),
        k.text('{altbaslik}', [60 * u, 190 * u, W - 120 * u, 70 * u], { font: 'script', size: 48, color: 'light', align: 'center', maxLines: 1, name: 'Alt başlık' }),
        k.line(W / 2 - 80 * u, 286 * u, 160 * u, { color: 'secondary^dark', width: 4 * u }),
        k.text('{menu:ad}', [100 * u, top, W * 0.58, bottom - top], { size: 38, color: 'light', lh: 1.75, anchor: 't', group: 'menu', name: 'Ürünler' }),
        k.text('{menu:fiyat}', [W * 0.62, top, W * 0.38 - 100 * u, bottom - top], { size: 38, w: 700, color: 'secondary^dark', align: 'right', lh: 1.75, anchor: 't', group: 'menu', name: 'Fiyatlar' }),
        k.text(['{telefon}', '{instagram}'], [60 * u, H - 190 * u, W - 120 * u, 44 * u], { size: 28, color: 'light@0.8', align: 'center', maxLines: 1, sep: '   ·   ', name: 'İletişim' }),
        k.logo([W / 2 - 120 * u, H - 130 * u, 240 * u, 90 * u], 'dark'),
      ] };
    },
  },
  {
    id: 'yemek-gunun', sectors: ['yemek'], label: 'Günün yemeği', desc: 'Fotoğraf, ad ve fiyat', sizes: P45, photos: 1,
    fields: [
      { key: 'ust', label: 'Üst yazı', def: 'Günün yemeği' }, { key: 'yemek', label: 'Yemek adı', def: 'Fırında Kuzu Tandır' },
      { key: 'aciklama', label: 'Açıklama', type: 'area', def: 'Pilav ve közlenmiş biber ile' }, { key: 'fiyat', label: 'Fiyat', type: 'price', def: '380' },
    ],
    build({ W, H, u }, k) {
      const pad = 60 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), fadeDown(k, W, H * 0.42, H * 0.58), fadeTop(k, W, 240 * u),
        k.logo([56 * u, 50 * u, 260 * u, 100 * u], 'photo', { align: 'l' }),
        k.text('{ust}', [pad, H - 450 * u, W - 420 * u, 90 * u], { font: 'script', size: 72, color: 'secondary^dark', maxLines: 1, name: 'Üst yazı' }),
        k.text('{yemek}', [pad, H - 360 * u, W - 420 * u, 210 * u], { font: 'heading', size: 104, color: 'light', maxLines: 2, lh: 1.0, anchor: 't', name: 'Yemek' }),
        k.text('{aciklama}', [pad, H - 140 * u, W - 2 * pad, 80 * u], { size: 30, color: 'light@0.85', maxLines: 2, name: 'Açıklama' }),
        k.ellipse([W - 300 * u, H - 420 * u, 240 * u, 240 * u], { fill: 'secondary', name: 'Fiyat dairesi' }),
        k.text('{fiyat}', [W - 290 * u, H - 420 * u, 220 * u, 240 * u], { font: 'heading', size: 60, color: 'on:secondary', align: 'center', maxLines: 1, name: 'Fiyat' }),
      ] };
    },
  },
  {
    id: 'yemek-paket', sectors: ['yemek'], label: 'Paket servis', desc: 'Sipariş hattı', sizes: P45, photos: 1,
    fields: [{ key: 'baslik', label: 'Başlık', def: 'PAKET SERVİS' }, { key: 'not', label: 'Kısa not', def: 'Sıcacık kapınızda' }, { key: 'saat', label: 'Çalışma saati', def: 'Her gün 11.00 - 23.00' }],
    build({ W, H, u, sq, story }, k) {
      const d = (sq ? 440 : 600) * u, y0 = (sq ? 60 : 90) * u + (story ? (H - 1350 * u) / 2 : 0);
      let y = y0 + d + 40 * u;
      return { bg: 'primary', layers: [
        k.ellipse([W / 2 - d / 2 - 18 * u, y0 - 18 * u, d + 36 * u, d + 36 * u], { stroke: 'on:primary@0.4', sw: 6 * u, name: 'Halka' }),
        k.photo('foto1', [W / 2 - d / 2, y0, d, d], { mask: 'ellipse' }),
        k.text('{baslik}', [60 * u, y, W - 120 * u, 120 * u], { font: 'heading', size: 110, color: 'on:primary', align: 'center', maxLines: 1, name: 'Başlık' }),
        k.text('{not}', [60 * u, y += 128 * u, W - 120 * u, 50 * u], { size: 34, color: 'on:primary@0.85', align: 'center', maxLines: 1, name: 'Not' }),
        k.text('{telefon}', [60 * u, y += 72 * u, W - 120 * u, 110 * u], { font: 'heading', size: 92, color: 'secondary^primary', align: 'center', maxLines: 1, name: 'Telefon' }),
        k.text('{saat}', [60 * u, y += 118 * u, W - 120 * u, 40 * u], { size: 28, color: 'on:primary@0.8', align: 'center', maxLines: 1, name: 'Saat' }),
        k.logo([W / 2 - 120 * u, H - 130 * u, 240 * u, 90 * u], 'primary'),
      ] };
    },
  },
  {
    id: 'yemek-yeni-lezzet', sectors: ['yemek'], label: 'Yeni lezzet', desc: 'Yeni ürün tanıtımı', sizes: P45, photos: 1,
    fields: [{ key: 'ust', label: 'Üst yazı', def: 'Yeni lezzetimiz' }, { key: 'yemek', label: 'Ürün', def: 'Fıstıklı Katmer' }, { key: 'aciklama', label: 'Açıklama', type: 'area', def: 'Antep fıstığı ve kaymak ile, sıcak servis' }],
    build({ W, H, u }, k) {
      const pad = 60 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), fadeDown(k, W, H * 0.42, H * 0.58), fadeTop(k, W, 240 * u),
        k.rect([pad, 60 * u, 180 * u, 80 * u], { fill: 'secondary', radius: 40 * u, name: 'Yeni etiketi' }),
        k.text('YENİ', [pad, 60 * u, 180 * u, 80 * u], { font: 'heading', size: 40, color: 'on:secondary', align: 'center', tr: 150, maxLines: 1, name: 'Yeni' }),
        k.logo([W - 320 * u, 50 * u, 260 * u, 100 * u], 'photo', { align: 'r' }),
        k.text('{ust}', [pad, H - 430 * u, W - 2 * pad, 90 * u], { font: 'script', size: 68, color: 'light', maxLines: 1, name: 'Üst yazı' }),
        k.text('{yemek}', [pad, H - 345 * u, W - 2 * pad, 210 * u], { font: 'heading', size: 112, color: 'light', maxLines: 2, lh: 1.0, anchor: 't', name: 'Ürün' }),
        k.text('{aciklama}', [pad, H - 130 * u, W - 2 * pad, 80 * u], { size: 30, color: 'light@0.85', maxLines: 2, name: 'Açıklama' }),
      ] };
    },
  },
  // ———————————— SANAYİ ————————————
  {
    id: 'sanayi-hizmetler', sectors: ['sanayi'], label: 'Hizmet listesi', desc: 'Yaptığınız işler madde madde', sizes: P45, photos: 0,
    fields: [{ key: 'baslik', label: 'Başlık', def: 'HİZMETLERİMİZ' }, { key: 'hizmetler', label: 'Hizmetler (her satır bir madde)', type: 'area', def: 'Motor bakım ve onarım\nFren ve balata değişimi\nAğır bakım\nKlima gazı dolumu\nAkü ve elektrik arızaları\nOto ekspertiz' }],
    build({ W, H, u }, k) {
      const x = 80 * u;
      return { bg: 'dark', layers: [
        k.rect([0, 0, 24 * u, H], { fill: 'primary', name: 'Kenar çizgisi' }),
        k.text('{firma}', [x, 80 * u, W - 2 * x, 40 * u], { size: 28, w: 700, color: 'secondary^dark', tr: 200, upper: true, maxLines: 1, name: 'Firma' }),
        k.text('{baslik}', [x, 130 * u, W - 2 * x, 130 * u], { font: 'heading', size: 110, color: 'light', maxLines: 1, name: 'Başlık' }),
        k.text('{hizmetler:madde}', [x, 310 * u, W - 2 * x, H - 310 * u - 230 * u], { size: 38, color: 'light', lh: 1.62, anchor: 't', name: 'Hizmetler' }),
        k.rect([0, H - 180 * u, W, 180 * u], { fill: 'primary', name: 'Alt bant' }),
        k.text('{telefon}', [x, H - 160 * u, W * 0.6, 84 * u], { font: 'heading', size: 66, color: 'on:primary', maxLines: 1, name: 'Telefon' }),
        k.text('{adres}', [x, H - 74 * u, W * 0.6, 40 * u], { size: 24, color: 'on:primary@0.85', maxLines: 1, name: 'Adres' }),
        k.logo([W - 330 * u, H - 160 * u, 250 * u, 140 * u], 'primary', { align: 'r' }),
      ] };
    },
  },
  {
    id: 'sanayi-bakim', sectors: ['sanayi', 'galeri'], label: 'Kampanyalı bakım', desc: 'Paket fiyatı ve içerik', sizes: P45, photos: 1,
    fields: [
      { key: 'etiket', label: 'Etiket', def: 'KAMPANYA' }, { key: 'baslik', label: 'Başlık', def: 'Kış Bakım Paketi' },
      { key: 'dahil', label: 'Pakete dahil (her satır)', type: 'area', def: 'Yağ ve filtre değişimi\nAntifriz kontrolü\nAkü testi\nLastik kontrolü' },
      { key: 'fiyat', label: 'Fiyat', type: 'price', def: '2490' }, { key: 'tarih', label: 'Geçerlilik', def: 'Kampanya 31 Aralık’a kadar geçerlidir.' },
    ],
    build({ W, H, u }, k) {
      const P = H * 0.5, pad = 60 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, P]), fadeTop(k, W, 220 * u), k.rect([0, P, W, H - P], { fill: 'dark', name: 'Panel' }),
        k.logo([W - 300 * u, 50 * u, 240 * u, 90 * u], 'photo', { align: 'r' }),
        k.rect([pad, P - 50 * u, 360 * u, 100 * u], { fill: 'secondary', radius: 10 * u, name: 'Etiket zemini' }),
        k.text('{etiket}', [pad + 14 * u, P - 50 * u, 332 * u, 100 * u], { font: 'heading', size: 50, color: 'on:secondary', align: 'center', tr: 80, maxLines: 1, name: 'Etiket' }),
        k.text('{baslik}', [pad, P + 84 * u, W - 2 * pad, 90 * u], { font: 'heading', size: 68, color: 'light', maxLines: 1, name: 'Başlık' }),
        k.text('{dahil:madde}', [pad, P + 190 * u, W * 0.56, 240 * u], { size: 30, color: 'light@0.9', lh: 1.55, anchor: 't', name: 'İçerik' }),
        k.ellipse([W - 360 * u, P + 180 * u, 290 * u, 290 * u], { fill: 'primary', name: 'Fiyat dairesi' }),
        k.text('{fiyat}', [W - 350 * u, P + 180 * u, 270 * u, 290 * u], { font: 'heading', size: 68, color: 'on:primary', align: 'center', maxLines: 1, name: 'Fiyat' }),
        k.text('{tarih}', [pad, H - 110 * u, W - 2 * pad, 40 * u], { size: 24, color: 'light@0.7', maxLines: 1, name: 'Geçerlilik' }),
      ] };
    },
  },
  // ———————————— GİYİM ————————————
  {
    id: 'giyim-yeni-sezon', sectors: ['giyim'], label: 'Yeni sezon', desc: 'Çerçeveli zarif tanıtım', sizes: P45, photos: 1,
    fields: [{ key: 'ust', label: 'Başlık', def: 'Yeni Sezon' }, { key: 'sezon', label: 'Alt yazı', def: 'İlkbahar / Yaz 2027' }],
    build({ W, H, u }, k) {
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), fadeDown(k, W, H * 0.45, H * 0.55),
        k.rect([40 * u, 40 * u, W - 80 * u, H - 80 * u], { stroke: 'light@0.9', sw: 3 * u, name: 'Çerçeve' }),
        k.logo([W / 2 - 150 * u, 90 * u, 300 * u, 110 * u], 'photo'),
        k.text('{ust}', [80 * u, H - 470 * u, W - 160 * u, 170 * u], { font: 'script', size: 140, color: 'light', align: 'center', maxLines: 1, name: 'Başlık' }),
        k.text('{sezon}', [80 * u, H - 290 * u, W - 160 * u, 44 * u], { size: 30, w: 500, color: 'light', align: 'center', tr: 300, upper: true, maxLines: 1, name: 'Alt yazı' }),
        k.text('{instagram}', [80 * u, H - 200 * u, W - 160 * u, 40 * u], { size: 26, color: 'light@0.8', align: 'center', maxLines: 1, name: 'Instagram' }),
      ] };
    },
  },
  {
    id: 'giyim-urun', sectors: ['giyim'], label: 'Ürün kartı', desc: 'Ürün, fiyat ve beden', sizes: P45, photos: 1,
    fields: [{ key: 'etiket', label: 'Etiket', def: 'YENİ' }, { key: 'urun', label: 'Ürün adı', def: 'Keten Gömlek Elbise' }, { key: 'fiyat', label: 'Fiyat', type: 'price', def: '1290' }, { key: 'beden', label: 'Bedenler', def: 'S · M · L · XL' }],
    build({ W, H, u }, k) {
      const m = 60 * u, ph = H * 0.66, Y = m + ph;
      return { bg: 'paper', layers: [
        k.photo('foto1', [m, m, W - 2 * m, ph], { radius: 24 * u }),
        k.rect([m + 30 * u, m + 30 * u, 170 * u, 64 * u], { fill: 'secondary', radius: 32 * u, name: 'Etiket zemini' }),
        k.text('{etiket}', [m + 30 * u, m + 30 * u, 170 * u, 64 * u], { size: 26, w: 700, color: 'on:secondary', align: 'center', tr: 150, upper: true, maxLines: 1, name: 'Etiket' }),
        k.text('{urun}', [m, Y + 34 * u, W * 0.58, 74 * u], { font: 'heading', size: 54, color: 'dark', maxLines: 1, name: 'Ürün' }),
        k.text('{fiyat}', [W * 0.6, Y + 34 * u, W * 0.4 - m, 74 * u], { font: 'heading', size: 60, color: 'primary^paper', align: 'right', maxLines: 1, name: 'Fiyat' }),
        k.text('{beden}', [m, Y + 116 * u, W * 0.6, 40 * u], { size: 28, color: 'dark@0.7', tr: 100, maxLines: 1, name: 'Bedenler' }),
        k.text('{instagram}', [m, H - 112 * u, W * 0.6, 40 * u], { size: 26, w: 600, color: 'dark@0.75', maxLines: 1, name: 'Instagram' }),
        k.logo([W - 290 * u, H - 130 * u, 230 * u, 80 * u], 'paper', { align: 'r' }),
      ] };
    },
  },
  {
    id: 'giyim-kombin', sectors: ['giyim'], label: 'Kombin', desc: 'Bir büyük, iki küçük fotoğraf', sizes: ['post45', 'post11'], photos: 3,
    fields: [{ key: 'baslik', label: 'Başlık', def: 'Günün kombini' }, { key: 'detay', label: 'Detay', def: 'Ceket 1.890 ₺ · Pantolon 990 ₺' }],
    build({ W, H, u }, k) {
      const m = 40 * u, g = 16 * u, bw = W * 0.58, bh = H - 200 * u, sx = m + bw + g, sw = W - sx - m, sh = (bh - g) / 2;
      return { bg: 'paper', layers: [
        k.photo('foto1', [m, m, bw, bh - m + 40 * u]), k.photo('foto2', [sx, m, sw, sh]), k.photo('foto3', [sx, m + sh + g, sw, sh]),
        k.text('{baslik}', [50 * u, H - 156 * u, W * 0.62, 90 * u], { font: 'script', size: 74, color: 'dark', maxLines: 1, name: 'Başlık' }),
        k.text('{detay}', [56 * u, H - 72 * u, W * 0.62, 40 * u], { size: 26, color: 'dark@0.7', maxLines: 1, name: 'Detay' }),
        k.logo([W - 280 * u, H - 140 * u, 230 * u, 90 * u], 'paper', { align: 'r' }),
      ] };
    },
  },
  {
    id: 'giyim-indirim', sectors: ['giyim', 'yemek', 'genel'], label: 'İndirim (fotoğraflı)', desc: 'Büyük oran, fotoğraf zemin', sizes: P45, photos: 1,
    fields: [{ key: 'oran', label: 'Oran', def: '%50' }, { key: 'baslik', label: 'Başlık', def: 'SEZON SONU İNDİRİMİ' }, { key: 'tarih', label: 'Tarih', def: '15 - 31 Aralık' }],
    build({ W, H, u }, k) {
      const y = H * 0.24;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), k.rect([0, 0, W, H], { fill: 'dark@0.48', name: 'Karartma' }),
        k.text('{oran}', [60 * u, y, W - 120 * u, 330 * u], { font: 'heading', size: 320, color: 'light', align: 'center', maxLines: 1, lh: 1, name: 'Oran' }),
        k.text('{baslik}', [60 * u, y + 340 * u, W - 120 * u, 70 * u], { size: 48, w: 700, color: 'light', align: 'center', tr: 140, maxLines: 1, name: 'Başlık' }),
        k.rect([W / 2 - 90 * u, y + 434 * u, 180 * u, 8 * u], { fill: 'secondary', name: 'Çizgi' }),
        k.text('{tarih}', [60 * u, y + 466 * u, W - 120 * u, 50 * u], { size: 34, color: 'light@0.9', align: 'center', maxLines: 1, name: 'Tarih' }),
        k.logo([W / 2 - 150 * u, H - 190 * u, 300 * u, 120 * u], 'photo'),
      ] };
    },
  },
  // ———————————— OTO GALERİ ————————————
  {
    id: 'galeri-arac', sectors: ['galeri'], label: 'Satılık araç', desc: 'Yıl, km, yakıt, vites, fiyat', sizes: P45, photos: 1,
    fields: [
      { key: 'marka', label: 'Araç', def: '2021 Volkswagen Golf 1.5 eTSI' }, { key: 'yil', label: 'Yıl', def: '2021' }, { key: 'km', label: 'Km', def: '48.000' },
      { key: 'yakit', label: 'Yakıt', def: 'Benzin' }, { key: 'vites', label: 'Vites', def: 'Otomatik' }, { key: 'fiyat', label: 'Fiyat', type: 'price', def: '1385000' }, kisiF,
    ],
    build({ W, H, u }, k) {
      const P = H * 0.58, pad = 60 * u, g = 16 * u, bw = (W - 2 * pad - 3 * g) / 4, by = P + 150 * u;
      const L = [
        k.photo('foto1', [0, 0, W, P]), fadeTop(k, W, 240 * u), k.rect([0, P, W, H - P], { fill: 'dark', name: 'Panel' }),
        k.rect([0, P - 8 * u, W, 8 * u], { fill: 'primary', name: 'Çizgi' }),
        k.logo([56 * u, 50 * u, 260 * u, 100 * u], 'photo', { align: 'l' }),
        k.text('{marka}', [pad, P + 40 * u, W - 2 * pad, 90 * u], { font: 'heading', size: 68, color: 'light', maxLines: 1, name: 'Araç' }),
      ];
      [['YIL', '{yil}'], ['KM', '{km}'], ['YAKIT', '{yakit}'], ['VİTES', '{vites}']].forEach(([lbl, b], i) => {
        const x = pad + i * (bw + g);
        L.push(k.rect([x, by, bw, 126 * u], { fill: 'light@0.08', radius: 14 * u, name: 'Kutu' }));
        L.push(k.text(lbl, [x + 18 * u, by + 16 * u, bw - 36 * u, 32 * u], { size: 22, w: 700, color: 'light@0.6', tr: 140, maxLines: 1, align: 'center', hideEmpty: false, name: lbl }));
        L.push(k.text(b, [x + 12 * u, by + 54 * u, bw - 24 * u, 56 * u], { size: 36, w: 700, color: 'light', maxLines: 1, align: 'center', name: lbl + ' değeri' }));
      });
      L.push(k.text('{fiyat}', [pad, H - 176 * u, W * 0.56, 104 * u], { font: 'heading', size: 84, color: 'secondary^dark', maxLines: 1, name: 'Fiyat' }));
      L.push(k.text('{kisi.telefon|telefon}', [W * 0.56, H - 160 * u, W * 0.44 - pad, 46 * u], { size: 32, w: 700, color: 'light', align: 'right', maxLines: 1, name: 'Telefon' }));
      L.push(k.text('{kisi|firma}', [W * 0.56, H - 108 * u, W * 0.44 - pad, 36 * u], { size: 24, color: 'light@0.7', align: 'right', maxLines: 1, name: 'Ad' }));
      return { bg: 'dark', layers: L };
    },
  },
  {
    id: 'galeri-yeni-gelenler', sectors: ['galeri'], label: 'Yeni gelenler', desc: '3 araç tek gönderide', sizes: ['post45', 'post11', 'story'], photos: 3,
    fields: [{ key: 'baslik', label: 'Başlık', def: 'YENİ GELENLER' }, { key: 'arac1', label: '1. araç', def: '2022 Toyota Corolla · Hybrid' }, { key: 'arac2', label: '2. araç', def: '2020 Fiat Egea · Dizel' }, { key: 'arac3', label: '3. araç', def: '2019 Ford Focus · Benzin' }],
    build({ W, H, u }, k) {
      const m = 60 * u, g = 16 * u, top = 200 * u, avail = H - top - m, bh = (avail - g) * 0.56, sh = avail - g - bh, sw = (W - 2 * m - g) / 2;
      const cells = [[m, top, W - 2 * m, bh], [m, top + bh + g, sw, sh], [m + sw + g, top + bh + g, sw, sh]];
      const L = [
        k.text('{baslik}', [m, 60 * u, W - 330 * u, 110 * u], { font: 'heading', size: 92, color: 'light', maxLines: 1, name: 'Başlık' }),
        k.logo([W - 270 * u, 64 * u, 210 * u, 100 * u], 'dark', { align: 'r' }),
      ];
      cells.forEach((c, i) => {
        L.push(k.photo('foto' + (i + 1), c, { name: `${i + 1}. fotoğraf` }));
        L.push(k.rect([c[0], c[1] + c[3] - 64 * u, c[2], 64 * u], { fill: 'primary@0.92', name: 'Etiket zemini' }));
        L.push(k.text(`{arac${i + 1}}`, [c[0] + 18 * u, c[1] + c[3] - 64 * u, c[2] - 36 * u, 64 * u], { size: 24, w: 600, color: 'on:primary', maxLines: 1, name: `${i + 1}. araç` }));
      });
      return { bg: 'dark', layers: L };
    },
  },
  // ———————————— HER SEKTÖR ————————————
  {
    id: 'ortak-duyuru', sectors: ['*'], label: 'Duyuru', desc: 'Başlık ve kısa metin', sizes: P45, photos: 0,
    fields: [{ key: 'etiket', label: 'Etiket', def: 'DUYURU' }, { key: 'baslik', label: 'Başlık', def: 'Yeni ofisimizde sizleri bekliyoruz' }, { key: 'metin', label: 'Metin', type: 'area', def: 'Pazartesi gününden itibaren Atatürk Caddesi’ndeki yeni adresimizde hizmet vermeye başlıyoruz.' }],
    build({ W, H, u, sq }, k) {
      const x = 70 * u, y = H * (sq ? 0.28 : 0.32);
      return { bg: 'primary', layers: [
        k.ellipse([W * 0.5, -W * 0.25, W * 0.9, W * 0.9], { fill: 'on:primary@0.06', name: 'Süs daire' }),
        k.logo([x, 70 * u, 280 * u, 110 * u], 'primary', { align: 'l' }),
        k.text('{etiket}', [x, y, W - 2 * x, 40 * u], { size: 28, w: 700, color: 'secondary^primary', tr: 300, upper: true, maxLines: 1, name: 'Etiket' }),
        k.text('{baslik}', [x, y + 62 * u, W - 2 * x, 270 * u], { font: 'heading', size: 92, color: 'on:primary', anchor: 't', maxLines: 3, lh: 1.05, name: 'Başlık' }),
        k.text('{metin}', [x, y + 350 * u, W - 2 * x, (sq ? 210 : 260) * u], { size: 34, color: 'on:primary@0.86', anchor: 't', lh: 1.45, name: 'Metin' }),
        k.text(['{telefon}', '{instagram}', '{web}'], [x, H - 130 * u, W - 2 * x, 40 * u], { size: 26, color: 'on:primary@0.8', maxLines: 1, sep: '   ·   ', name: 'İletişim' }),
      ] };
    },
  },
  {
    id: 'ortak-ozelgun', sectors: ['*'], label: 'Özel gün', desc: 'Bayram, yılbaşı, anneler günü', sizes: P45, photos: 1,
    fields: [{ key: 'kutlama', label: 'Kutlama', def: 'Mutlu Yıllar', bySector: {} }, { key: 'alt', label: 'Alt yazı', type: 'area', def: 'Yeni yılın sevdiklerinizle birlikte sağlık ve huzur getirmesini dileriz.' }],
    build({ W, H, u }, k) {
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), k.rect([0, 0, W, H], { fill: 'dark@0.15', fill2: 'dark@0.78', angle: 90, name: 'Karartma' }),
        k.text('{kutlama}', [80 * u, H * 0.4, W - 160 * u, 280 * u], { font: 'script', size: 150, color: 'light', align: 'center', maxLines: 2, lh: 1.05, shadow: true, name: 'Kutlama' }),
        k.text('{alt}', [110 * u, H * 0.4 + 300 * u, W - 220 * u, 110 * u], { size: 32, color: 'light@0.92', align: 'center', maxLines: 3, lh: 1.4, shadow: true, name: 'Alt yazı' }),
        k.logo([W / 2 - 160 * u, H - 210 * u, 320 * u, 130 * u], 'photo'),
      ] };
    },
  },
  {
    id: 'ortak-kampanya', sectors: ['*'], label: 'Kampanya', desc: 'Büyük oran, marka renkleri', sizes: P45, photos: 0,
    fields: [{ key: 'oran', label: 'Oran / fiyat', def: '%30' }, { key: 'baslik', label: 'Başlık', def: 'İNDİRİM' }, { key: 'detay', label: 'Detay', type: 'area', def: 'Tüm ürünlerde geçerli, stoklarla sınırlıdır.' }, { key: 'tarih', label: 'Tarih', def: '1 - 15 Ocak' }],
    build({ W, H, u, sq }, k) {
      const d = sq ? W * 0.5 : W * 0.64, y0 = sq ? 60 * u : H * 0.12;
      let y = y0 + d + 40 * u;
      return { bg: 'dark', layers: [
        k.ellipse([W / 2 - d / 2, y0, d, d], { fill: 'primary', name: 'Daire' }),
        k.ellipse([W / 2 - d / 2 - 22 * u, y0 - 22 * u, d + 44 * u, d + 44 * u], { stroke: 'secondary', sw: 4 * u, name: 'Halka' }),
        k.text('{oran}', [W / 2 - d / 2 + 40 * u, y0, d - 80 * u, d], { font: 'heading', size: 260, color: 'on:primary', align: 'center', maxLines: 1, lh: 1, name: 'Oran' }),
        k.text('{baslik}', [60 * u, y, W - 120 * u, 100 * u], { font: 'heading', size: 84, color: 'light', align: 'center', maxLines: 1, tr: 60, name: 'Başlık' }),
        k.text('{detay}', [100 * u, y += 108 * u, W - 200 * u, 96 * u], { size: 30, color: 'light@0.8', align: 'center', maxLines: 2, lh: 1.35, name: 'Detay' }),
        k.text('{tarih}', [60 * u, y += 106 * u, W - 120 * u, 46 * u], { size: 32, w: 700, color: 'secondary^dark', align: 'center', maxLines: 1, name: 'Tarih' }),
        k.logo([W / 2 - 130 * u, H - 150 * u, 260 * u, 100 * u], 'dark'),
      ] };
    },
  },
  {
    id: 'ortak-yorum', sectors: ['*'], label: 'Müşteri yorumu', desc: 'Yorum, yıldızlar ve isim', sizes: P45, photos: 0,
    fields: [{ key: 'yorum', label: 'Yorum', type: 'area', def: 'Evimizi çok kısa sürede ve tam istediğimiz fiyata sattılar. Her adımda bilgi verdiler, gönül rahatlığıyla tavsiye ederim.' }, { key: 'musteri', label: 'Müşteri adı', def: 'Ayşe K.' }, { key: 'musteri2', label: 'Alt bilgi', def: 'Ev sahibi · Turgutlu' }],
    build({ W, H, u, sq }, k) {
      const ty = sq ? 190 * u : H * 0.24, th = sq ? 400 * u : H * 0.42;
      let y = ty + th + 40 * u;
      const L = [
        k.text('“', [60 * u, 30 * u, 320 * u, 330 * u], { font: 'Playfair Display', w: 700, size: 420, color: 'primary^paper', anchor: 't', hideEmpty: false, name: 'Tırnak' }),
        k.logo([W - 300 * u, 70 * u, 230 * u, 90 * u], 'paper', { align: 'r' }),
        k.text('{yorum}', [110 * u, ty, W - 220 * u, th], { size: 42, color: 'dark', align: 'center', lh: 1.45, name: 'Yorum' }),
      ];
      const s = 54 * u, gap = 14 * u, sx = W / 2 - (5 * s + 4 * gap) / 2;
      for (let i = 0; i < 5; i++) L.push(k.star([sx + i * (s + gap), y, s, s], { fill: 'secondary', name: 'Yıldız' }));
      L.push(k.text('{musteri}', [60 * u, y += s + 40 * u, W - 120 * u, 50 * u], { size: 34, w: 700, color: 'dark', align: 'center', maxLines: 1, name: 'Müşteri' }));
      L.push(k.text('{musteri2}', [60 * u, y + 54 * u, W - 120 * u, 40 * u], { size: 26, color: 'dark@0.6', align: 'center', maxLines: 1, name: 'Alt bilgi' }));
      return { bg: 'paper', layers: L };
    },
  },
  {
    id: 'ortak-oncesonra', sectors: ['*'], label: 'Öncesi / sonrası', desc: 'İki fotoğraf yan yana', sizes: P45, photos: 2,
    fields: [{ key: 'baslik', label: 'Başlık', def: 'Boya ve tadilat sonrası', bySector: { sanayi: 'Kaporta ve boya işlemi', galeri: 'Detaylı temizlik ve pasta cila', yemek: 'Yenilenen salonumuz' } }],
    build({ W, H, u, story }, k) {
      const bh = 140 * u, A = H - bh, g = 8 * u;
      const c1 = story ? [0, 0, W, A / 2 - g / 2] : [0, 0, W / 2 - g / 2, A];
      const c2 = story ? [0, A / 2 + g / 2, W, A / 2 - g / 2] : [W / 2 + g / 2, 0, W / 2 - g / 2, A];
      const tag = (c, t) => [k.rect([c[0] + 30 * u, c[1] + 30 * u, 230 * u, 62 * u], { fill: 'dark@0.72', radius: 31 * u, name: 'Etiket zemini' }),
        k.text(t, [c[0] + 30 * u, c[1] + 30 * u, 230 * u, 62 * u], { size: 26, w: 700, color: 'light', align: 'center', tr: 150, maxLines: 1, name: t })];
      return { bg: 'dark', layers: [
        k.photo('once', c1, { name: 'Öncesi' }), k.photo('sonra', c2, { name: 'Sonrası' }), ...tag(c1, 'ÖNCESİ'), ...tag(c2, 'SONRASI'),
        k.rect([0, A, W, bh], { fill: 'primary', name: 'Alt bant' }),
        k.text('{baslik}', [60 * u, A, W * 0.64, bh], { font: 'heading', size: 50, color: 'on:primary', maxLines: 1, name: 'Başlık' }),
        k.logo([W - 300 * u, A + 22 * u, 240 * u, bh - 44 * u], 'primary', { align: 'r' }),
      ] };
    },
  },
  {
    id: 'ortak-eleman', sectors: ['*'], label: 'Eleman ilanı', desc: 'Pozisyon ve nitelikler', sizes: P45, photos: 0,
    fields: [{ key: 'pozisyon', label: 'Pozisyon', def: 'Gayrimenkul Danışmanı', bySector: { yemek: 'Servis Elemanı', sanayi: 'Oto Elektrik Ustası', giyim: 'Satış Danışmanı', galeri: 'Satış Temsilcisi' } }, { key: 'nitelikler', label: 'Nitelikler (her satır)', type: 'area', def: 'İletişimi güçlü\nEhliyet sahibi\nTercihen sektör deneyimi olan' }, { key: 'basvuru', label: 'Başvuru', def: 'Özgeçmişinizi bekliyoruz' }],
    build({ W, H, u, sq }, k) {
      const x = 70 * u, T = H * (sq ? 0.5 : 0.42);
      return { bg: 'paper', layers: [
        k.rect([0, 0, W, T], { fill: 'primary', name: 'Üst blok' }),
        k.logo([x, 64 * u, 260 * u, 96 * u], 'primary', { align: 'l' }),
        k.text('EKİBİMİZE KATIL', [x, T - 290 * u, W - 2 * x, 40 * u], { size: 28, w: 700, color: 'secondary^primary', tr: 250, maxLines: 1, name: 'Etiket' }),
        k.text('{pozisyon}', [x, T - 236 * u, W - 2 * x, 196 * u], { font: 'heading', size: 88, color: 'on:primary', maxLines: 2, lh: 1.04, anchor: 'b', name: 'Pozisyon' }),
        k.text('ARANAN NİTELİKLER', [x, T + 60 * u, W - 2 * x, 40 * u], { size: 26, w: 700, color: 'primary^paper', tr: 200, maxLines: 1, name: 'Alt başlık' }),
        k.text('{nitelikler:madde}', [x, T + 116 * u, W - 2 * x, H - T - 116 * u - 230 * u], { size: 34, color: 'dark', lh: 1.55, anchor: 't', name: 'Nitelikler' }),
        k.text(['{basvuru}', '{telefon}'], [x, H - 180 * u, W - 2 * x, 50 * u], { size: 30, w: 700, color: 'dark', maxLines: 1, sep: ': ', name: 'Başvuru' }),
        k.text('{adres}', [x, H - 116 * u, W - 2 * x, 40 * u], { size: 24, color: 'dark@0.6', maxLines: 1, name: 'Adres' }),
      ] };
    },
  },
  {
    id: 'ortak-bilgi', sectors: ['*'], label: 'Bilgi / ipucu', desc: 'Numaralı bilgi gönderisi', sizes: P45, photos: 0,
    fields: [{ key: 'no', label: 'Numara', def: '01' }, { key: 'baslik', label: 'Başlık', def: 'Ev alırken tapuda nelere dikkat etmeli?', bySector: { yemek: 'Kebabın lezzet sırrı: odun ateşi', sanayi: 'Kışa girmeden aracınızda kontrol edilmesi gerekenler', giyim: 'Keten kumaş nasıl yıkanır?', galeri: 'İkinci el araç alırken ekspertiz neden önemli?' } }, { key: 'metin', label: 'Metin', type: 'area', def: 'Tapudaki ada ve parsel bilgilerinin belediye kayıtlarıyla aynı olduğundan emin olun. İpotek ve şerh durumunu satıştan önce mutlaka sorgulayın.' }],
    build({ W, H, u }, k) {
      const x = 70 * u;
      return { bg: 'paper', layers: [
        k.text('{no}', [x, 60 * u, 320 * u, 190 * u], { font: 'heading', size: 170, color: 'primary^paper', maxLines: 1, name: 'Numara' }),
        k.logo([W - 300 * u, 80 * u, 230 * u, 90 * u], 'paper', { align: 'r' }),
        k.text('{baslik}', [x, 280 * u, W - 2 * x, 230 * u], { font: 'heading', size: 70, color: 'dark', anchor: 't', maxLines: 3, lh: 1.08, name: 'Başlık' }),
        k.rect([x, 530 * u, 120 * u, 8 * u], { fill: 'primary', name: 'Çizgi' }),
        k.text('{metin}', [x, 570 * u, W - 2 * x, H - 570 * u - 180 * u], { size: 34, color: 'dark@0.85', anchor: 't', lh: 1.5, name: 'Metin' }),
        k.text('{instagram}', [x, H - 120 * u, W - 2 * x, 40 * u], { size: 28, w: 600, color: 'primary^paper', maxLines: 1, name: 'Instagram' }),
      ] };
    },
  },
  {
    id: 'ortak-iletisim', sectors: ['*'], label: 'İletişim kartı', desc: 'Telefon, adres, Instagram', sizes: P45, photos: 0,
    fields: [{ key: 'baslik', label: 'Üst yazı', def: 'BİZE ULAŞIN' }],
    build({ W, H, u, sq }, k) {
      let y = H * (sq ? 0.1 : 0.14);
      return { bg: 'dark', layers: [
        k.logo([W / 2 - 230 * u, y, 460 * u, 200 * u], 'dark'),
        k.text('{baslik}', [60 * u, y += 250 * u, W - 120 * u, 40 * u], { size: 28, w: 700, color: 'secondary^dark', align: 'center', tr: 300, maxLines: 1, name: 'Üst yazı' }),
        k.text('{telefon}', [60 * u, y += 70 * u, W - 120 * u, 96 * u], { font: 'heading', size: 80, color: 'light', align: 'center', maxLines: 1, name: 'Telefon' }),
        k.text('{adres}', [120 * u, y += 120 * u, W - 240 * u, 96 * u], { size: 30, color: 'light@0.85', align: 'center', maxLines: 2, lh: 1.35, name: 'Adres' }),
        k.text('{instagram}', [60 * u, y += 116 * u, W - 120 * u, 46 * u], { size: 32, w: 600, color: 'light', align: 'center', maxLines: 1, name: 'Instagram' }),
        k.text('{web}', [60 * u, y += 56 * u, W - 120 * u, 42 * u], { size: 30, color: 'light@0.85', align: 'center', maxLines: 1, name: 'Web' }),
        k.text('{saat}', [60 * u, y += 56 * u, W - 120 * u, 40 * u], { size: 26, color: 'light@0.7', align: 'center', maxLines: 1, name: 'Saat' }),
        k.rect([0, H - 24 * u, W, 24 * u], { fill: 'primary', name: 'Alt çizgi' }),
      ] };
    },
  },
  {
    id: 'ortak-highlight', sectors: ['*'], label: 'Öne çıkan kapağı', desc: 'Profildeki yuvarlak kapaklar', sizes: ['highlight'], photos: 0, kind: 'profil',
    fields: [{ key: 'etiket', label: 'Kapak yazısı', def: 'İLANLAR', bySector: { yemek: 'MENÜ', sanayi: 'HİZMETLER', giyim: 'YENİ', galeri: 'ARAÇLAR' } }],
    build({ W, H, u }, k) {
      const d = 760 * u;
      return { bg: 'primary', layers: [
        k.ellipse([W / 2 - d / 2, H / 2 - d / 2, d, d], { stroke: 'on:primary@0.5', sw: 6 * u, name: 'Halka' }),
        k.text('{etiket}', [W / 2 - d / 2 + 70 * u, H / 2 - 120 * u, d - 140 * u, 240 * u], { font: 'heading', size: 150, color: 'on:primary', align: 'center', maxLines: 1, tr: 40, name: 'Yazı' }),
      ] };
    },
  },
  {
    id: 'ortak-profil', sectors: ['*'], label: 'Profil fotoğrafı', desc: 'Logo, marka renginde', sizes: ['profile'], photos: 0, kind: 'profil', fields: [],
    build({ W, H }, k) {
      return { bg: 'primary', layers: [k.logo([W * 0.17, H * 0.3, W * 0.66, H * 0.4], 'primary')] };
    },
  },
];

export const tplById = id => TEMPLATES.find(t => t.id === id) || null;
export function templatesFor(sector) {
  return TEMPLATES.filter(t => t.sectors.includes('*') || !sector || t.sectors.includes(sector))
    .sort((a, b) => (a.sectors.includes('*') ? 1 : 0) - (b.sectors.includes('*') ? 1 : 0));
}
