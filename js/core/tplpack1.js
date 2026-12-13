// Büyük şablon paketi 1 (0.20): durum rozeti, mimari ölçü, panorama serisi, dergi kapağı, 5 detay serisi,
// mahalle rehberi serisi, bento ızgara, yıl karnesi. Hepsi müşteri kartından logo, renk, font ve telefonu alır;
// yazılar örnek metindir. Seri şablonlar tek geniş çalışmada kurulur, dışa aktarırken sayfalara bölünür.
const P45 = ['post45', 'post11', 'post34', 'story'];
const SERI = ['post45', 'post11', 'post34'];
const TEL = '{kisi.telefon|telefon}';
const kisiF = { key: 'kisi', label: 'Emlakçı / çalışan', type: 'person' };
const DAR = 'Anton';
const SERIF = 'DM Serif Display';
const ALL = ['*'];
// Şablonların müşteri fontundan bağımsız sabit fontları: şablon kurulmadan önce yüklenir
export const TPL_FONTS = [['Anton', 400], [SERIF, 400]];

const fadeBottom = (k, x, W, H, from, a = 0.85) => k.rect([x, H * from, W, H * (1 - from)], { fill: 'dark@0', fill2: `dark@${a}`, angle: 90, name: 'Alt karartma' });
const fadeTop = (k, x, W, h, a = 0.55) => k.rect([x, 0, W, h], { fill: `dark@${a}`, fill2: 'dark@0', angle: 90, name: 'Üst karartma' });

// Durum rozeti renkleri: seçilen duruma göre rozet rengi değişir (elle renk verilirse bağ kopar)
export const DURUM_RENK = {
  'YAKINDA': 'accent', 'YENİ İLAN': 'secondary', 'AÇIK EV': 'secondary', 'FİYAT DÜŞTÜ': '#2e7d32',
  'OPSİYONLU': '#e09b14', 'KAPORA ALINDI': '#e09b14', 'SATILDI': '#c62828', 'KİRALANDI': '#c62828', '*': 'secondary',
};
const DURUMLAR = ['YENİ İLAN', 'YAKINDA', 'AÇIK EV', 'FİYAT DÜŞTÜ', 'OPSİYONLU', 'KAPORA ALINDI', 'SATILDI', 'KİRALANDI'];

// Ölçü oku: iki uçta üçgen, ortada etiket kutusu
function dimLine(k, u, x, y, w, { color = 'dark', bg = 'paper', label = '{olcu}', size = 30, name = 'Ölçü' } = {}) {
  const t = 16 * u, lw = Math.min(w * 0.56, 360 * u), lh = 50 * u;
  return [
    k.rect([x, y - 1.5 * u, w, 3 * u], { fill: color, name: name + ' çizgisi' }),
    k.poly([[0, 0.5], [1, 0], [1, 1]], [x, y - t / 2, t, t], { fill: color, name: name + ' ucu sol' }),
    k.poly([[1, 0.5], [0, 0], [0, 1]], [x + w - t, y - t / 2, t, t], { fill: color, name: name + ' ucu sağ' }),
    k.rect([x, y - 14 * u, 3 * u, 28 * u], { fill: color, name: name + ' sınır sol' }),
    k.rect([x + w - 3 * u, y - 14 * u, 3 * u, 28 * u], { fill: color, name: name + ' sınır sağ' }),
    k.rect([x + (w - lw) / 2, y - lh / 2, lw, lh], { fill: bg, name: name + ' etiket zemini' }),
    k.text(label, [x + (w - lw) / 2, y - lh / 2, lw, lh], { size, w: 700, color, align: 'center', maxLines: 1, tr: 40, name: name + ' yazısı' }),
  ];
}

// Sahte barkod: dergi kapağı süsü (çizgi kalınlıkları sabit dizi, her seferinde aynı)
const BARS = [3, 1, 2, 1, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 1, 1, 3, 1, 2];
function barcode(k, u, x, y, w, h, color) {
  const tot = BARS.reduce((a, b) => a + b + 1, 0), unit = w / tot, out = [k.rect([x - 12 * u, y - 12 * u, w + 24 * u, h + 52 * u], { fill: 'light', name: 'Barkod zemini' })];
  let cx = x;
  BARS.forEach((b, i) => { out.push(k.rect([cx, y, b * unit, h], { fill: color, name: `Barkod ${i + 1}` })); cx += (b + 1) * unit; });
  out.push(k.text('{sayi}', [x, y + h + 4 * u, w, 30 * u], { size: 20, w: 600, color, align: 'center', tr: 300, maxLines: 1, name: 'Barkod numarası' }));
  return out;
}

export const PACK1 = [
  // ——— B1: Durum rozeti ———
  {
    id: 'emlak-durum', sectors: ['emlak'], group: 'duyuru', label: 'Durum rozeti', desc: 'Yeni ilan, açık ev, opsiyonlu, satıldı: rozet rengi duruma göre değişir', sizes: P45, photos: 1,
    fields: [
      { key: 'durum', label: 'Durum', type: 'choice', options: DURUMLAR, def: 'YENİ İLAN' },
      { key: 'baslik', label: 'Başlık', def: 'Bahçeli müstakil ev' },
      { key: 'ozet', label: 'Kısa bilgi', def: '4+1 · 210 m² · Merkeze 5 dakika' },
      { key: 'not', label: 'Rozet altı not', def: 'Cumartesi 14.00 – 17.00' },
      kisiF,
    ],
    build({ W, H, u, sq }, k) {
      const pad = 56 * u, bs = (sq ? 330 : 380) * u, bx = W - pad - bs, by = (sq ? 170 : 200) * u, band = (sq ? 250 : 290) * u;
      const badge = k.ellipse([bx, by, bs, bs], { fill: 'secondary', fillBy: { key: 'durum', map: DURUM_RENK }, name: 'Durum rozeti' });
      const ring = k.ellipse([bx + 14 * u, by + 14 * u, bs - 28 * u, bs - 28 * u], { stroke: 'light@0.85', sw: 4 * u, name: 'Rozet halkası' });
      const txt = k.text('{durum}', [bx + 44 * u, by + 60 * u, bs - 88 * u, bs - 120 * u], { font: DAR, w: 400, size: 92, color: 'light', align: 'center', upper: true, maxLines: 2, lh: 0.95, name: 'Durum yazısı' });
      for (const L of [badge, ring, txt]) L.rot = -8;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), fadeTop(k, 0, W, 300 * u, 0.5), fadeBottom(k, 0, W, H, 0.45, 0.6),
        k.logo([pad, 44 * u, 280 * u, 100 * u], 'photo', { align: 'l' }),
        badge, ring, txt,
        k.text('{not}', [bx - 40 * u, by + bs + 26 * u, bs + 80 * u, 56 * u], { font: 'script', size: 50, color: 'light', align: 'center', maxLines: 1, shadow: true, name: 'Rozet notu' }),
        k.rect([0, H - band, W, band], { fill: 'light', name: 'Alt bant' }),
        k.rect([0, H - band, 14 * u, band], { fill: 'secondary', fillBy: { key: 'durum', map: DURUM_RENK }, name: 'Bant çizgisi' }),
        k.text('{baslik}', [pad, H - band + 34 * u, W - 2 * pad, 84 * u], { font: 'heading', size: 62, color: 'dark', maxLines: 1, name: 'Başlık' }),
        k.text('{ozet}', [pad, H - band + 122 * u, W - 2 * pad, 52 * u], { size: 32, color: 'dark@0.72', maxLines: 1, name: 'Kısa bilgi' }),
        k.icon('ahize', [pad, H - band + 190 * u, 40 * u, 40 * u], { fill: 'primary^light', showIf: TEL, name: 'Telefon ikonu' }),
        k.text(TEL, [pad + 56 * u, H - band + 182 * u, W * 0.5, 56 * u], { size: 36, w: 800, color: 'primary^light', maxLines: 1, name: 'Telefon' }),
        k.text('{kisi|firma}', [W * 0.5, H - band + 186 * u, W * 0.5 - pad, 50 * u], { size: 28, w: 600, color: 'dark@0.6', align: 'right', maxLines: 1, name: 'Danışman' }),
      ] };
    },
  },

  // ——— B2: Mimari ölçü ———
  {
    id: 'emlak-mimari', sectors: ['emlak'], group: 'ilan', label: 'Mimari ölçü', desc: 'Plan kâğıdı havası: ölçü okları, metrekare, oda sayısı', sizes: P45, photos: 1,
    fields: [
      { key: 'baslik', label: 'Başlık', def: 'Modern çizgide 3+1' },
      { key: 'olcu', label: 'Ölçü etiketi', def: 'NET 145 m²' },
      { key: 'oda', label: 'Oda', def: '3+1' }, { key: 'kat', label: 'Kat', def: '4. kat' }, { key: 'cephe', label: 'Cephe', def: 'Güney' },
      { key: 'fiyat', label: 'Fiyat', type: 'price', def: '4250000' }, kisiF,
    ],
    build({ W, H, u, sq }, k) {
      const pad = 60 * u, ph = H * (sq ? 0.5 : 0.56), py = ph + 70 * u, grid = [];
      for (let i = 1; ph + i * 60 * u < H - 20 * u; i++) grid.push(k.rect([0, ph + i * 60 * u, W, 1.5 * u], { fill: 'primary@0.08', name: `Kılavuz ${i}` }));
      for (let i = 1; i < 18; i++) grid.push(k.rect([i * 60 * u, ph, 1.5 * u, H - ph], { fill: 'primary@0.08', name: `Kılavuz d${i}` }));
      const cw = (W - 2 * pad - 40 * u) / 3, cy = py + (sq ? 180 : 196) * u, ch = (sq ? 104 : 130) * u;
      const cell = (i, ic, key, lab) => [
        k.rect([pad + i * (cw + 20 * u), cy, cw, ch], { stroke: 'primary@0.6', sw: 2.5 * u, name: lab + ' kutusu' }),
        k.icon(ic, [pad + i * (cw + 20 * u) + 22 * u, cy + (ch - 50 * u) / 2, 50 * u, 50 * u], { fill: 'secondary^paper', name: lab + ' ikonu' }),
        k.text(`{${key}}`, [pad + i * (cw + 20 * u) + 86 * u, cy, cw - 100 * u, ch], { size: 34, w: 700, color: 'dark', maxLines: 1, name: lab }),
      ];
      return { bg: 'paper', layers: [
        ...grid,
        k.photo('foto1', [0, 0, W, ph]),
        k.rect([W - pad - 4 * u, 40 * u, 4 * u, ph - 80 * u], { fill: 'light@0.9', name: 'Dikey ölçü' }),
        k.logo([pad, 40 * u, 260 * u, 96 * u], 'photo', { align: 'l' }),
        ...dimLine(k, u, pad, ph + 4 * u, W - 2 * pad, { color: 'primary^paper', bg: 'paper', size: 30 }),
        k.text('{baslik}', [pad, py, W - 2 * pad, 96 * u], { font: 'heading', size: 70, color: 'dark', maxLines: 1, minSize: 44, name: 'Başlık' }),
        k.text('{fiyat}', [pad, py + 92 * u, W - 2 * pad, 70 * u], { font: 'heading', size: 50, color: 'primary^paper', maxLines: 1, name: 'Fiyat' }),
        ...cell(0, 'olcu', 'oda', 'Oda'), ...cell(1, 'bina', 'kat', 'Kat'), ...cell(2, 'pusula', 'cephe', 'Cephe'),
        k.icon('ahize', [pad, H - 96 * u, 36 * u, 36 * u], { fill: 'primary^paper', showIf: TEL, name: 'Telefon ikonu' }),
        k.text(TEL, [pad + 52 * u, H - 104 * u, W * 0.5, 52 * u], { size: 32, w: 800, color: 'dark', maxLines: 1, name: 'Telefon' }),
        k.text('{kisi|firma}', [W * 0.5, H - 104 * u, W * 0.5 - pad, 52 * u], { size: 26, w: 600, color: 'dark@0.6', align: 'right', maxLines: 1, tr: 60, upper: true, name: 'Danışman' }),
      ] };
    },
  },

  // ——— B3: Panorama serisi ———
  {
    id: 'emlak-panorama', sectors: ['emlak', 'genel'], group: 'carousel', label: 'Panorama serisi', desc: 'Tek geniş fotoğraf 3-5 sayfaya yayılır, alt bant kesintisiz akar', sizes: SERI, photos: 1,
    series: { pages: f => Number(f.sayfa) || 3, num: 'top', arrowY: 0.42 },
    fields: [
      { key: 'sayfa', label: 'Sayfa sayısı', type: 'choice', options: ['3', '4', '5'], def: '3' },
      { key: 'baslik', label: 'Başlık', def: 'Göl manzaralı villa' }, { key: 'alt', label: 'Alt başlık', def: 'Kaydır, evi baştan sona gez' },
      { key: 'oz1', label: '2. sayfa yazısı', def: '320 m² yaşam alanı' }, { key: 'oz2', label: '3. sayfa yazısı', def: 'Sonsuzluk havuzu' }, { key: 'oz3', label: '4. sayfa yazısı', def: 'Özel iskele' },
      { key: 'fiyat', label: 'Fiyat', type: 'price', def: '18500000' }, kisiF,
    ],
    build({ W, H, u, n, WT, at }, k) {
      const pad = 56 * u, band = 230 * u, by = H - band, L = [
        k.photo('foto1', [0, 0, WT, H], { name: 'Panorama fotoğrafı' }),
        fadeTop(k, 0, WT, 260 * u, 0.45),
        k.rect([0, by, WT, band], { fill: 'dark@0.78', name: 'Kesintisiz bant' }),
        k.rect([0, by, WT, 6 * u], { fill: 'secondary', name: 'Bant çizgisi' }),
      ];
      // 1. sayfa: logo + başlık
      L.push(...at(0, [
        k.logo([pad, 40 * u, 280 * u, 100 * u], 'photo', { align: 'l' }),
        k.text('{baslik}', [pad, by + 30 * u, W - 2 * pad, 110 * u], { font: 'heading', size: 76, color: 'light', maxLines: 1, name: 'Başlık' }),
        k.text('{alt}', [pad, by + 140 * u, W - 2 * pad, 56 * u], { size: 32, color: 'light@0.8', maxLines: 1, name: 'Alt başlık' }),
      ]));
      // ara sayfalar: her birine bir özellik
      for (let i = 1; i < n - 1; i++) {
        const key = 'oz' + Math.min(i, 3);
        L.push(...at(i, [
          k.text(String(i + 1).padStart(2, '0'), [pad, by + 26 * u, 140 * u, band - 52 * u], { font: DAR, w: 400, size: 120, color: 'secondary^dark', maxLines: 1, hideEmpty: false, name: `Sayfa ${i + 1} numarası` }),
          k.text(`{${key}}`, [pad + 160 * u, by + 26 * u, W - 2 * pad - 160 * u, band - 52 * u], { font: 'heading', size: 60, color: 'light', maxLines: 2, lh: 1.05, name: `Sayfa ${i + 1} yazısı` }),
        ]));
      }
      // son sayfa: fiyat + telefon
      L.push(...at(n - 1, [
        k.text('{fiyat}', [pad, by + 24 * u, W - 2 * pad, 100 * u], { font: 'heading', size: 72, color: 'secondary^dark', align: 'right', maxLines: 1, name: 'Fiyat' }),
        k.text(TEL, [pad, by + 128 * u, W - 2 * pad, 60 * u], { size: 40, w: 800, color: 'light', align: 'right', maxLines: 1, name: 'Telefon' }),
        k.text('{kisi|firma}', [pad, 50 * u, W * 0.7, 50 * u], { size: 28, w: 700, color: 'light', maxLines: 1, shadow: true, tr: 80, upper: true, name: 'Danışman' }),
      ]));
      return { bg: 'dark', layers: L };
    },
  },

  // ——— B4: Dergi kapağı ———
  {
    id: 'emlak-dergi', sectors: ['emlak', 'giyim', 'genel'], group: 'tanitim', label: 'Dergi kapağı', desc: 'Dev serif başlık (konunun arkasına alınabilir), kapak yazıları, barkod', sizes: P45, photos: 1, behind: true,
    fields: [
      { key: 'dergi', label: 'Kapak adı', def: 'YUVA' }, { key: 'sayi', label: 'Sayı no', def: 'No. 014' }, { key: 'tarih', label: 'Tarih', def: 'Aralık 2026' },
      { key: 'k1', label: 'Kapak yazısı 1', def: 'Işığı bol salonlar' }, { key: 'k2', label: 'Kapak yazısı 2', def: 'Bahçede kahvaltı keyfi' }, { key: 'k3', label: 'Kapak yazısı 3', def: 'Okula yürüme mesafesi' },
      { key: 'baslik', label: 'Ana kapak yazısı', def: 'Ailenizin yeni hikâyesi burada başlıyor' }, kisiF,
    ],
    build({ W, H, u, sq }, k) {
      const pad = 52 * u, mh = (sq ? 230 : 290) * u, cl = [];
      ['k1', 'k2', 'k3'].forEach((key, i) => {
        const y = (sq ? 360 : 440) * u + i * 118 * u;
        cl.push(k.rect([pad, y, 70 * u, 5 * u], { fill: 'secondary', showIf: `{${key}}`, name: `Kapak yazısı ${i + 1} çizgisi` }),
          k.text(`{${key}}`, [pad, y + 14 * u, W * 0.42, 90 * u], { font: SERIF, w: 400, size: 40, color: 'light', maxLines: 2, lh: 1.05, shadow: true, name: `Kapak yazısı ${i + 1}` }));
      });
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), fadeTop(k, 0, W, mh + 160 * u, 0.4), fadeBottom(k, 0, W, H, 0.55, 0.8),
        k.text('{dergi}', [pad - 10 * u, 34 * u, W - 2 * pad + 20 * u, mh], { font: SERIF, w: 400, size: 300, color: 'light', align: 'center', upper: true, maxLines: 1, lh: 0.9, tr: -20, behind: true, name: 'Kapak adı' }),
        k.text('{sayi}', [pad, 34 * u + mh, W * 0.4, 40 * u], { size: 24, w: 700, color: 'light', tr: 200, upper: true, maxLines: 1, name: 'Sayı no' }),
        k.text('{tarih}', [W * 0.5, 34 * u + mh, W * 0.5 - pad, 40 * u], { size: 24, w: 700, color: 'light', tr: 200, upper: true, align: 'right', maxLines: 1, name: 'Tarih' }),
        ...cl,
        k.text('{baslik}', [pad, H - (sq ? 300 : 360) * u, W * 0.68, (sq ? 200 : 240) * u], { font: SERIF, w: 400, italic: true, size: 76, color: 'light', maxLines: 3, lh: 1.02, anchor: 'b', shadow: true, name: 'Ana kapak yazısı' }),
        k.text(TEL, [pad, H - 92 * u, W * 0.5, 44 * u], { size: 26, w: 700, color: 'light@0.9', tr: 80, maxLines: 1, name: 'Telefon' }),
        k.logo([pad + W * 0.5 - 40 * u, H - 112 * u, 200 * u, 80 * u], 'photo', { align: 'l' }),
        ...barcode(k, u, W - pad - 190 * u, H - 170 * u, 190 * u, 80 * u, 'dark'),
      ] };
    },
  },

  // ——— B5: 5 detay serisi ———
  {
    id: 'emlak-5-detay', sectors: ['emlak', 'genel'], group: 'carousel', label: '5 detay serisi', desc: 'Kapak + 5 detay sayfası + iletişim: 7 sayfalık kaydırmalı gönderi', sizes: SERI, photos: 6,
    series: { pages: 7, num: 'top', arrowColor: ['light@0.9', 'primary^paper'] },
    fields: [
      { key: 'baslik', label: 'Kapak başlığı', def: 'Bu evi farklı kılan 5 detay' }, { key: 'alt', label: 'Kapak alt yazısı', def: 'Kaydır ve keşfet' },
      { key: 'd1', label: '1. detay', def: 'Tavana kadar pencereler' }, { key: 'd2', label: '2. detay', def: 'Ada mutfak' }, { key: 'd3', label: '3. detay', def: 'Ebeveyn banyosu' },
      { key: 'd4', label: '4. detay', def: 'Kış bahçesi' }, { key: 'd5', label: '5. detay', def: 'Kapalı otopark' },
      { key: 'kapanis', label: 'Son sayfa başlığı', def: 'Görmek için hemen arayın' }, kisiF,
    ],
    build({ W, H, u, sq, at }, k) {
      const pad = 56 * u, L = [];
      L.push(...at(0, [
        k.photo('foto1', [0, 0, W, H]), k.rect([0, 0, W, H], { fill: 'dark@0.3', name: 'Karartma' }), fadeBottom(k, 0, W, H, 0.4, 0.88),
        k.logo([pad, 44 * u, 280 * u, 100 * u], 'photo', { align: 'l' }),
        k.text('5', [pad, H * 0.36, 300 * u, 320 * u], { font: DAR, w: 400, size: 330, color: 'secondary^dark', maxLines: 1, lh: 0.9, hideEmpty: false, name: 'Dev 5' }),
        k.text('{baslik}', [pad, H * 0.36 + 330 * u, W - 2 * pad, 200 * u], { font: 'heading', size: 76, color: 'light', maxLines: 2, lh: 1.02, name: 'Kapak başlığı' }),
        k.text('{alt}', [pad, H - 120 * u, W * 0.6, 50 * u], { size: 30, w: 600, color: 'light@0.85', maxLines: 1, tr: 60, name: 'Kapak alt yazısı' }),
      ]));
      for (let i = 1; i <= 5; i++) {
        const ph = H * (sq ? 0.66 : 0.7);
        L.push(...at(i, [
          k.rect([0, 0, W, H], { fill: 'paper', name: `Sayfa ${i + 1} zemini` }),
          k.photo('foto' + (i + 1), [0, 0, W, ph], { name: `${i}. detay fotoğrafı` }),
          k.rect([pad, ph - 70 * u, 170 * u, 140 * u], { fill: 'primary', name: `${i}. numara zemini` }),
          k.text(String(i).padStart(2, '0'), [pad, ph - 70 * u, 170 * u, 140 * u], { font: DAR, w: 400, size: 96, color: 'on:primary', align: 'center', maxLines: 1, hideEmpty: false, name: `${i}. numara` }),
          k.text(`{d${i}}`, [pad, ph + 100 * u, W - 2 * pad, H - ph - 160 * u], { font: 'heading', size: 70, color: 'dark', maxLines: 2, lh: 1.05, anchor: 't', name: `${i}. detay` }),
        ]));
      }
      L.push(...at(6, [
        k.rect([0, 0, W, H], { fill: 'primary', name: 'Son sayfa zemini' }),
        k.logo([W / 2 - 200 * u, H * 0.16, 400 * u, 150 * u], 'primary'),
        k.text('{kapanis}', [pad, H * 0.38, W - 2 * pad, 220 * u], { font: 'heading', size: 84, color: 'on:primary', align: 'center', maxLines: 2, lh: 1.02, name: 'Son sayfa başlığı' }),
        k.rect([W / 2 - 60 * u, H * 0.38 + 250 * u, 120 * u, 6 * u], { fill: 'secondary', name: 'Ayraç' }),
        k.text(TEL, [pad, H * 0.38 + 290 * u, W - 2 * pad, 90 * u], { font: DAR, w: 400, size: 80, color: 'secondary^primary', align: 'center', maxLines: 1, name: 'Telefon' }),
        k.text('{kisi|firma}', [pad, H * 0.38 + 400 * u, W - 2 * pad, 50 * u], { size: 30, w: 600, color: 'on:primary@0.8', align: 'center', tr: 80, upper: true, maxLines: 1, name: 'Danışman' }),
      ]));
      return { bg: 'paper', layers: L };
    },
  },

  // ——— B6: Mahalle rehberi serisi ———
  {
    id: 'emlak-mahalle', sectors: ['emlak'], group: 'carousel', label: 'Mahalle rehberi', desc: 'Kapak, yakın yerler listesi, neden burası, iletişim: 4 sayfa', sizes: SERI, photos: 2,
    series: { pages: 4, num: 'top', numColor: 'light@0.85' },
    fields: [
      { key: 'mahalle', label: 'Mahalle', def: 'Şehitler Mahallesi' }, { key: 'baslik', label: 'Kapak başlığı', def: 'Burada yaşamak nasıl?' },
      { key: 'm1', label: 'Okul', def: 'Okul · 4 dk yürüme' }, { key: 'm2', label: 'Market', def: 'Market · 2 dk' }, { key: 'm3', label: 'Ulaşım', def: 'Otobüs durağı · 1 dk' },
      { key: 'm4', label: 'Hastane', def: 'Hastane · 8 dk' }, { key: 'm5', label: 'Park', def: 'Park · 3 dk' }, { key: 'm6', label: 'Cami / diğer', def: 'Cami · 5 dk' },
      { key: 'neden', label: 'Neden burası (her satır bir madde)', type: 'area', def: 'Sessiz ve güvenli sokaklar\nYeni yapılaşma\nÇarşıya yürüme mesafesi' },
      kisiF,
    ],
    build({ W, H, u, sq, at }, k) {
      const pad = 60 * u, L = [];
      L.push(...at(0, [
        k.photo('foto1', [0, 0, W, H]), fadeBottom(k, 0, W, H, 0.3, 0.9),
        k.logo([pad, 44 * u, 280 * u, 100 * u], 'photo', { align: 'l' }),
        k.rect([pad, H * 0.56, 220 * u, 54 * u], { fill: 'secondary', radius: 27 * u, name: 'Rehber etiketi' }),
        k.text('MAHALLE REHBERİ', [pad, H * 0.56, 220 * u, 54 * u], { size: 22, w: 800, color: 'on:secondary', align: 'center', tr: 120, maxLines: 1, hideEmpty: false, name: 'Rehber yazısı' }),
        k.text('{mahalle}', [pad, H * 0.56 + 80 * u, W - 2 * pad, 120 * u], { font: 'heading', size: 92, color: 'light', maxLines: 1, name: 'Mahalle' }),
        k.text('{baslik}', [pad, H * 0.56 + 200 * u, W - 2 * pad, 70 * u], { font: 'script', size: 58, color: 'secondary^dark', maxLines: 1, name: 'Kapak başlığı' }),
      ]));
      const ICS = ['okul', 'market', 'otobus', 'hastane', 'park', 'cami'];
      const top = (sq ? 210 : 260) * u, step = (sq ? 128 : 162) * u, is = 76 * u, rows = [];
      ICS.forEach((ic, j) => {
        const y = top + j * step, key = 'm' + (j + 1);
        rows.push(k.ellipse([pad, y, is + 24 * u, is + 24 * u], { fill: 'secondary', showIf: `{${key}}`, name: `${j + 1}. ikon zemini` }),
          k.icon(ic, [pad + 12 * u + is * 0.16, y + 12 * u + is * 0.16, is * 0.68, is * 0.68], { fill: 'on:secondary', showIf: `{${key}}`, name: `${j + 1}. ikon` }),
          k.text(`{${key}}`, [pad + is + 56 * u, y, W - 2 * pad - is - 56 * u, is + 24 * u], { size: 42, w: 600, color: 'on:primary', maxLines: 1, group: 'mh', name: `${j + 1}. yer` }));
      });
      L.push(...at(1, [
        k.rect([0, 0, W, H], { fill: 'primary', name: 'Liste zemini' }),
        k.text('Her şey yakında', [pad, 70 * u, W - 2 * pad - 140 * u, 100 * u], { font: 'heading', size: 70, color: 'on:primary', maxLines: 1, hideEmpty: false, name: 'Liste başlığı' }),
        ...rows,
      ]));
      L.push(...at(2, [
        k.photo('foto2', [0, 0, W, H]), k.rect([0, 0, W, H], { fill: 'dark@0.55', name: 'Karartma' }),
        k.text('Neden burası?', [pad, H * 0.2, W - 2 * pad, 110 * u], { font: 'heading', size: 84, color: 'light', maxLines: 1, hideEmpty: false, name: 'Neden başlığı' }),
        k.rect([pad, H * 0.2 + 130 * u, 100 * u, 6 * u], { fill: 'secondary', name: 'Ayraç' }),
        k.text('{neden:madde}', [pad, H * 0.2 + 170 * u, W - 2 * pad, H * 0.5], { size: 46, w: 500, color: 'light', maxLines: 6, lh: 1.5, anchor: 't', name: 'Maddeler' }),
      ]));
      L.push(...at(3, [
        k.rect([0, 0, W, H], { fill: 'paper', name: 'Son sayfa zemini' }),
        k.icon('konum', [W / 2 - 60 * u, H * 0.18, 120 * u, 120 * u], { fill: 'secondary^paper', name: 'Konum ikonu' }),
        k.text('{mahalle}', [pad, H * 0.18 + 150 * u, W - 2 * pad, 100 * u], { font: 'heading', size: 72, color: 'dark', align: 'center', maxLines: 1, name: 'Mahalle (son)' }),
        k.text('Bu mahallede satılık ve kiralık evler için', [pad, H * 0.18 + 260 * u, W - 2 * pad, 60 * u], { size: 34, color: 'dark@0.7', align: 'center', maxLines: 2, hideEmpty: false, name: 'Son sayfa yazısı' }),
        k.text(TEL, [pad, H * 0.18 + 350 * u, W - 2 * pad, 90 * u], { font: DAR, w: 400, size: 80, color: 'primary^paper', align: 'center', maxLines: 1, name: 'Telefon' }),
        k.logo([W / 2 - 180 * u, H - 210 * u, 360 * u, 130 * u], 'paper'),
      ]));
      return { bg: 'primary', layers: L };
    },
  },

  // ——— B7: Bento ızgara ———
  {
    id: 'ortak-bento', sectors: ALL, group: 'tanitim', label: 'Bento ızgara', desc: '3 fotoğraf, başlık kutusu ve iri sayı kutusu: modern ızgara', sizes: P45, photos: 3,
    fields: [
      { key: 'baslik', label: 'Başlık', def: 'Her detayda özen' }, { key: 'alt', label: 'Alt yazı', def: 'Yeni sezon portföyümüz hazır' },
      { key: 'sayi', label: 'İri sayı', def: '120+' }, { key: 'sayiAlt', label: 'Sayının altı', def: 'mutlu aile' },
    ],
    build({ W, H, u, sq }, k) {
      const m = 36 * u, g = 18 * u, r = 28 * u, cw = (W - 2 * m - g) / 2, top = m, hh = H - 2 * m;
      const h1 = hh * 0.42, h2 = hh * 0.26, h3 = hh - h1 - h2 - 2 * g;
      const xR = m + cw + g;
      return { bg: 'paper', layers: [
        // sol sütun: başlık kutusu + uzun fotoğraf
        k.rect([m, top, cw, h1], { fill: 'primary', radius: r, name: 'Başlık kutusu' }),
        k.logo([m + 34 * u, top + 30 * u, 220 * u, 80 * u], 'primary', { align: 'l' }),
        k.text('{baslik}', [m + 34 * u, top + h1 * 0.36, cw - 68 * u, h1 * 0.42], { font: 'heading', size: 70, color: 'on:primary', maxLines: 3, lh: 1.02, anchor: 'b', name: 'Başlık' }),
        k.text('{alt}', [m + 34 * u, top + h1 - 80 * u, cw - 68 * u, 50 * u], { size: 26, color: 'on:primary@0.8', maxLines: 1, name: 'Alt yazı' }),
        k.photo('foto1', [m, top + h1 + g, cw, hh - h1 - g], { radius: r }),
        // sağ sütun: fotoğraf + sayı kutusu + fotoğraf
        k.photo('foto2', [xR, top, cw, h1 + h2 * 0.4], { radius: r }),
        k.rect([xR, top + h1 + h2 * 0.4 + g, cw, h2 + h2 * -0.4 + h3 * 0.45], { fill: 'secondary', radius: r, name: 'Sayı kutusu' }),
        k.text('{sayi}', [xR + 30 * u, top + h1 + h2 * 0.4 + g + 10 * u, cw - 60 * u, (h2 * 0.6 + h3 * 0.45) * 0.62], { font: DAR, w: 400, size: 150, color: 'on:secondary', maxLines: 1, lh: 0.95, name: 'İri sayı' }),
        k.text('{sayiAlt}', [xR + 30 * u, top + h1 + h2 * 0.4 + g + (h2 * 0.6 + h3 * 0.45) * 0.64, cw - 60 * u, 50 * u], { size: 30, w: 700, color: 'on:secondary', maxLines: 1, tr: 40, name: 'Sayının altı' }),
        k.photo('foto3', [xR, top + h1 + h2 + h3 * 0.45 + 2 * g, cw, hh - (h1 + h2 + h3 * 0.45 + 2 * g)], { radius: r }),
      ] };
    },
  },

  // ——— B8: Yıl karnesi serisi ———
  {
    id: 'ortak-yil-karnesi', sectors: ALL, group: 'carousel', label: 'Yıl karnesi', desc: 'Yılın özeti: kapak, 4 iri rakam, teşekkür sayfası', sizes: SERI, photos: 1,
    series: { pages: 3, num: 'top', numColor: 'on:primary@0.7', arrowColor: ['secondary^primary', 'primary^paper'] },
    fields: [
      { key: 'yil', label: 'Yıl', def: '2026' }, { key: 'baslik', label: 'Kapak yazısı', def: 'Yılımız böyle geçti' },
      { key: 's1', label: '1. rakam', def: '86' }, { key: 'e1', label: '1. açıklama', def: 'ev el değiştirdi' },
      { key: 's2', label: '2. rakam', def: '1.240' }, { key: 'e2', label: '2. açıklama', def: 'ev gezisi' },
      { key: 's3', label: '3. rakam', def: '%97' }, { key: 'e3', label: '3. açıklama', def: 'memnuniyet' },
      { key: 's4', label: '4. rakam', def: '14' }, { key: 'e4', label: '4. açıklama', def: 'yeni mahalle' },
      { key: 'tesekkur', label: 'Teşekkür yazısı', def: 'Bize güvendiğiniz için teşekkürler' },
      { key: 'kapanis', label: 'Kapanış satırı', def: 'Yeni yılda da yanınızdayız' },
    ],
    build({ W, H, u, sq, at }, k) {
      const pad = 64 * u, L = [];
      L.push(...at(0, [
        k.rect([0, 0, W, H], { fill: 'primary', name: 'Kapak zemini' }),
        k.text('{yil}', [pad - 20 * u, H * 0.18, W - 2 * pad + 40 * u, H * 0.42], { font: DAR, w: 400, size: 420, color: 'secondary^primary', maxLines: 1, lh: 0.9, name: 'Yıl' }),
        k.text('{baslik}', [pad, H * 0.62, W - 2 * pad, 200 * u], { font: 'heading', size: 84, color: 'on:primary', maxLines: 2, lh: 1.02, anchor: 't', name: 'Kapak yazısı' }),
        k.logo([pad, H - 150 * u, 260 * u, 90 * u], 'primary', { align: 'l' }),
      ]));
      const cw = (W - 2 * pad - 30 * u) / 2, chh = (H - 2 * pad - 30 * u - 120 * u) / 2, cards = [];
      [1, 2, 3, 4].forEach((n, j) => {
        const cx = pad + (j % 2) * (cw + 30 * u), cy = pad + 120 * u + Math.floor(j / 2) * (chh + 30 * u), bg = j === 0 || j === 3 ? 'secondary' : 'light';
        cards.push(k.rect([cx, cy, cw, chh], { fill: bg, radius: 30 * u, name: `${n}. kart` }),
          k.text(`{s${n}}`, [cx + 30 * u, cy + chh * 0.14, cw - 60 * u, chh * 0.5], { font: DAR, w: 400, size: 150, color: `on:${bg}`, maxLines: 1, lh: 0.95, name: `${n}. rakam` }),
          k.text(`{e${n}}`, [cx + 30 * u, cy + chh * 0.66, cw - 60 * u, chh * 0.22], { size: 34, w: 600, color: `on:${bg}@0.8`, maxLines: 2, anchor: 't', name: `${n}. açıklama` }));
      });
      L.push(...at(1, [
        k.rect([0, 0, W, H], { fill: 'paper', name: 'Rakam zemini' }),
        k.text('{yil} rakamlarla', [pad, pad - 10 * u, W - 2 * pad - 140 * u, 100 * u], { font: 'heading', size: 60, color: 'dark', maxLines: 1, name: 'Rakam başlığı' }),
        ...cards,
      ]));
      L.push(...at(2, [
        k.photo('foto1', [0, 0, W, H]), k.rect([0, 0, W, H], { fill: 'dark@0.5', name: 'Karartma' }),
        k.text('{tesekkur}', [pad, H * 0.3, W - 2 * pad, 300 * u], { font: 'heading', size: 90, color: 'light', align: 'center', maxLines: 3, lh: 1.02, shadow: true, name: 'Teşekkür' }),
        k.text('{kapanis}', [pad, H * 0.3 + 320 * u, W - 2 * pad, 90 * u], { font: 'script', size: 64, color: 'secondary^dark', align: 'center', maxLines: 1, name: 'Yeni yıl' }),
        k.logo([W / 2 - 180 * u, H - 200 * u, 360 * u, 120 * u], 'photo'),
      ]));
      return { bg: 'primary', layers: L };
    },
  },
];
