// Şablon paketi 4 (0.32): arsa / tarla ilanı. Tam boy dron fotoğrafı marka rengine boyanır, solda konum başlığı ve
// kendini saran bilgi kutuları alt alta dizilir (boş kalan düşer, uzayan kutu alttakileri iter), ortada danışmanın
// arka planı ayrılmış fotoğrafı, sağ altta ad / unvan / telefonlar / yasal satır, sol altta logo.
// Örnek gönderinin yalnız düzeni alındı: yazılar, numaralar ve marka müşteri kartından ve alanlardan gelir.
const P45 = ['post45', 'post11', 'post34', 'story'];
const kisiF = { key: 'kisi', label: 'Emlakçı / danışman', type: 'person' };
const TEL = '{kisi.telefon|telefon}';

export const PACK4 = [
  {
    id: 'emlak-arsa-parsel', sectors: ['emlak'], group: 'ticari', label: 'Arsa / tarla ilanı', desc: 'Dron fotoğrafı, parsel bilgisi, fiyat ve danışman',
    sizes: P45, photos: 1, cutout: true,
    fields: [
      { key: 'konum', label: 'Konum başlığı (2 satır)', type: 'area', def: '{yer}\nÇamlık Mevkii' },
      { key: 'tasinmaz', label: 'Taşınmaz no', def: '1234567' },
      { key: 'ada', label: 'Ada', def: '215' },
      { key: 'parsel', label: 'Parsel', def: '18' },
      { key: 'm2', label: 'Alan (m²)', def: '8.450' },
      { key: 'tur', label: 'İlan türü', def: 'Satılık Tarla' },
      { key: 'vurgu', label: 'Öne çıkan özellik', def: 'Asfalt yola cepheli' },
      { key: 'fiyat', label: 'Fiyat', type: 'price', def: '6750000' },
      { key: 'ozellikler', label: 'Özellikler (her satır bir madde)', type: 'area', def: 'Hisse yok, tek tapu\nElektrik hattı sınırda\nSuyu mevcut\nDüz, ekime uygun toprak\nŞehir merkezine yakın' },
      { key: 'tel2', label: 'İkinci telefon (boş bırakılabilir)', def: '' },
      { key: 'yasalT', label: 'Yasal satır (boşsa müşteri kartındaki)', def: '' },
      kisiF,
    ],
    build({ W, H, u, sq }, k) {
      const s = sq ? 0.8 : 1, pad = (sq ? 150 : 64) * u, inset = 26 * u, top = (sq ? 70 : 96) * u;
      const colW = W * (sq ? 0.5 : 0.6), g = 16 * u * s;
      const pill = (tk, name, py = 10) => k.rect([pad, top, 200 * u, 60 * u], { fill: 'primary', radius: 14 * u, hug: tk, pad: [22 * u * s, py * u * s], name });
      const st = i => ({ g: 'sol', i, gap: g });
      const rx = W * (sq ? 0.6 : 0.585), rw = W - pad - rx, ry = H * (sq ? 0.7 : 0.735), rst = i => ({ g: 'sag', i, gap: 4 * u });
      const agentTop = H * (sq ? 0.5 : 0.6);
      return { bg: 'primary', layers: [
        k.photo('foto1', [0, 0, W, H], { name: 'Arsa fotoğrafı' }),
        k.rect([0, 0, W, H], { fill: 'primary@0.2', name: 'Marka rengi tonu' }),
        k.rect([0, 0, W * 0.8, H], { fill: 'primary@0.88', fill2: 'primary@0', angle: 0, name: 'Sol renk geçişi' }),
        k.rect([0, H * 0.6, W, H * 0.4], { fill: 'primary@0', fill2: 'primary@0.92', angle: 90, name: 'Alt renk geçişi' }),
        k.poly([[0.1, 0.12], [0.9, 0], [1, 0.74], [0.02, 1]], [W * 0.46, H * 0.32, W * 0.5, H * 0.34], { fill: 'secondary@0.1', stroke: 'secondary', sw: 8 * u, name: 'Parsel sınırı' }),
        k.rect([inset, inset, W - 2 * inset, H - 2 * inset], { stroke: 'light@0.55', sw: 3 * u, radius: 26 * u, name: 'İç çerçeve' }),
        k.photo('kisi', [W * 0.25, agentTop, W * 0.35, H - inset - agentTop], { cutout: true, name: 'Danışman (arka planı ayrılmış)' }),
        // Sol sütun: başlık ve saran kutular
        pill('parsel', 'Parsel kutusu'), pill('alan', 'Alan kutusu'), pill('fiyat', 'Fiyat kutusu', 8),
        k.text('{konum}', [pad, top, colW, 200 * u * s], { font: 'heading', size: 88 * s, w: 800, color: 'on:primary', maxLines: 2, minSize: 50, lh: 1.0, anchor: 't', shadow: true, key: 'baslik', stack: st(0), name: 'Konum başlığı' }),
        k.text(['Taşınmaz No: {tasinmaz}', ['Ada: {ada}', 'Parsel: {parsel}']], [pad + 22 * u * s, top, colW - 44 * u * s, 84 * u * s], { size: 34 * s, w: 500, color: 'on:primary', maxLines: 2, minSize: 22, lh: 1.08, sep: '\n', anchor: 't', key: 'parsel', stack: st(1), name: 'Taşınmaz / ada / parsel' }),
        k.text(['{m2} m²', '{tur}'], [pad + 22 * u * s, top, colW - 44 * u * s, 56 * u * s], { font: 'heading', size: 44 * s, w: 800, color: 'on:primary', maxLines: 1, minSize: 26, sep: ' ', anchor: 't', key: 'alan', stack: st(2), name: 'Alan ve ilan türü' }),
        k.text('{vurgu}', [pad, top, colW, 44 * u * s], { size: 32 * s, w: 500, color: 'on:primary', maxLines: 1, minSize: 20, anchor: 't', shadow: true, key: 'vurgu', stack: st(3), name: 'Öne çıkan özellik' }),
        k.text('{fiyat}', [pad + 22 * u * s, top, colW - 44 * u * s, 66 * u * s], { font: 'heading', size: 54 * s, w: 800, color: 'on:primary', maxLines: 1, minSize: 30, anchor: 't', key: 'fiyat', stack: st(4), name: 'Fiyat' }),
        k.text('{ozellikler}', [pad, top, W * (sq ? 0.46 : 0.52), (sq ? 140 : 220) * u], { size: 29 * s, w: 400, color: 'on:primary', maxLines: sq ? 4 : 6, minSize: 18, lh: 1.22, anchor: 't', shadow: true, key: 'ozellikler', stack: st(5), name: 'Özellikler' }),
        // Sağ alt: danışman bilgisi
        k.text('{kisi}', [rx, ry, rw, 62 * u * s], { font: 'heading', size: 50 * s, w: 800, color: 'on:primary', maxLines: 1, minSize: 26, anchor: 't', shadow: true, stack: rst(0), name: 'Danışman adı' }),
        k.text('{kisi.unvan}', [rx, ry, rw, 40 * u * s], { size: 30 * s, w: 500, color: 'on:primary', maxLines: 1, minSize: 18, anchor: 't', stack: rst(1), name: 'Unvan' }),
        k.text(TEL, [rx, ry, rw, 42 * u * s], { size: 32 * s, w: 500, color: 'on:primary', maxLines: 1, minSize: 20, anchor: 't', stack: rst(2), name: 'Telefon' }),
        k.text('{tel2}', [rx, ry, rw, 42 * u * s], { size: 32 * s, w: 500, color: 'on:primary', maxLines: 1, minSize: 20, anchor: 't', stack: rst(3), name: 'İkinci telefon' }),
        k.text('{yasalT|yasal}', [rx, ry, rw, 48 * u * s], { size: 19 * s, w: 700, color: 'on:primary', maxLines: 2, minSize: 13, anchor: 't', stack: rst(4), name: 'Yasal satır (TTBS / EİDS)' }),
        k.logo([pad, H - (sq ? 190 : 210) * u, 230 * u * s, 150 * u * s], 'primary', { align: 'l' }),
      ] };
    },
  },
];
