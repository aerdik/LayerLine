// Kampanya seti: emlak carousel'lerinde sık görülen düzenler. Tam boy fotoğraf, iri dar başlık, el yazısı
// vurgu, renkli vurgu bandı, çerçeveli kart, sabit "HEMEN ARAYIN" alt bandı, iri sayı, köşe yazısı,
// ikiye bölünmüş kapı/anahtar düzeni, portföy kapağı ve kapanış sayfası. Hepsi müşteri kartından logo,
// telefon ve renkleri alır; yazılar örnek metindir, her biri değiştirilebilir.
const P45 = ['post45', 'post11', 'post34', 'story'];
const CAGRI = { key: 'cagri', label: 'Alt bant çağrısı', def: 'HEMEN ARAYIN!' };
const TEL = '{kisi.telefon|telefon}';
const kisiF = { key: 'kisi', label: 'Emlakçı / çalışan', type: 'person' };
const DAR = 'Anton'; // iri, dar başlık fontu (Türkçe harfli)

const fadeBottom = (k, W, H, from, a = 0.85) => k.rect([0, H * from, W, H * (1 - from)], { fill: 'dark@0', fill2: `dark@${a}`, angle: 90, name: 'Alt karartma' });
const fadeTop = (k, W, h, a = 0.55) => k.rect([0, 0, W, h], { fill: `dark@${a}`, fill2: 'dark@0', angle: 90, name: 'Üst karartma' });

// Sabit alt bant: solda çağrı + iri telefon, sağda logo. Bütün setin sayfalarında aynı yerde durur.
function callBar(k, u, W, H, { bg = 'primary', h = 150 } = {}) {
  const bh = h * u, y = H - bh, pad = 52 * u;
  return [
    k.rect([0, y, W, bh], { fill: bg, name: 'Alt bant' }),
    k.rect([0, y, W, 6 * u], { fill: 'secondary', name: 'Alt bant çizgisi' }),
    k.text('{cagri}', [pad, y + 18 * u, W * 0.6, 40 * u], { size: 26, w: 800, color: `secondary^${bg}`, tr: 160, upper: true, maxLines: 1, name: 'Çağrı' }),
    k.text(TEL, [pad, y + 56 * u, W * 0.62, bh - 72 * u], { font: DAR, w: 400, size: 64, color: `on:${bg}`, maxLines: 1, tr: 20, name: 'Telefon' }),
    k.logo([W * 0.66, y + 22 * u, W * 0.34 - pad, bh - 44 * u], bg, { align: 'r' }),
  ];
}

export const CAMPAIGN = [
  {
    id: 'kmp-iri-baslik', sectors: ['emlak', 'genel'], group: 'kampanyaseti', label: 'İri başlık', desc: 'Tam fotoğraf, iki satır iri başlık, el yazısı vurgu, telefon bandı', sizes: P45, photos: 1,
    fields: [
      { key: 'satir1', label: 'Başlık 1. satır', def: 'HAYALİNİZDEKİ' }, { key: 'satir2', label: 'Başlık 2. satır', def: 'EV BURADA' },
      { key: 'vurgu', label: 'El yazısı vurgu', def: 'yeni bir başlangıç' }, CAGRI, kisiF,
    ],
    build({ W, H, u }, k) {
      const pad = 56 * u, by = H - 150 * u, t2 = by - 70 * u - 170 * u, t1 = t2 - 160 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), fadeTop(k, W, 260 * u, 0.45), fadeBottom(k, W, H, 0.42, 0.88),
        k.text('{vurgu}', [pad, t1 - 118 * u, W - 2 * pad, 120 * u], { font: 'script', size: 72, color: 'secondary^dark', maxLines: 1, name: 'El yazısı vurgu' }),
        k.text('{satir1}', [pad, t1, W - 2 * pad, 170 * u], { font: DAR, w: 400, size: 168, color: 'light', upper: true, maxLines: 1, lh: 1, group: 'iri', name: 'Başlık 1' }),
        k.text('{satir2}', [pad, t2, W - 2 * pad, 170 * u], { font: DAR, w: 400, size: 168, color: 'light', upper: true, maxLines: 1, lh: 1, group: 'iri', name: 'Başlık 2' }),
        ...callBar(k, u, W, H),
      ] };
    },
  },
  {
    id: 'kmp-arkada-yazi', sectors: ['emlak', 'genel', 'galeri'], group: 'kampanyaseti', label: 'Konunun arkasında yazı', desc: 'Dev yazı, ev önüne geçer: fotoğrafı koy, sonra Arkaya yazı', sizes: P45, photos: 1, behind: true,
    fields: [
      { key: 'dev', label: 'Dev yazı', def: 'SATILIK' }, { key: 'alt', label: 'Alt yazı', def: 'Bahçeli müstakil villa · 4+1' }, CAGRI, kisiF,
    ],
    build({ W, H, u }, k) {
      const pad = 40 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), fadeTop(k, W, H * 0.42, 0.35),
        k.text('{dev}', [pad, H * 0.07, W - 2 * pad, 300 * u], { font: DAR, w: 400, size: 300, color: 'light', upper: true, maxLines: 1, lh: 0.95, behind: true, name: 'Dev yazı' }),
        fadeBottom(k, W, H, 0.6, 0.8),
        k.text('{alt}', [pad, H - 150 * u - 96 * u, W - 2 * pad, 70 * u], { size: 40, w: 700, color: 'light', align: 'center', maxLines: 1, shadow: true, name: 'Alt yazı' }),
        ...callBar(k, u, W, H),
      ] };
    },
  },
  {
    id: 'kmp-vurgu-bandi', sectors: ['emlak', 'genel'], group: 'kampanyaseti', label: 'Vurgu bandı', desc: 'Başlığın ikinci satırı renkli bant üstünde, kısa özellikler', sizes: P45, photos: 1,
    fields: [
      { key: 'satir1', label: 'Başlık', def: 'DOĞAYLA İÇ İÇE' }, { key: 'bant', label: 'Bant yazısı', def: 'SATILIK VİLLA' },
      { key: 'ozet', label: 'Kısa özellikler', def: '4+1 · 220 m² · Havuzlu · Bahçeli' }, CAGRI, kisiF,
    ],
    build({ W, H, u }, k) {
      const pad = 56 * u, y1 = H * 0.5, bandY = y1 + 140 * u, bandH = 120 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), fadeBottom(k, W, H, 0.3, 0.9),
        k.logo([pad, 44 * u, 260 * u, 96 * u], 'photo', { align: 'l' }),
        k.text('{satir1}', [pad, y1, W - 2 * pad, 136 * u], { font: DAR, w: 400, size: 120, color: 'light', upper: true, maxLines: 1, lh: 1, name: 'Başlık' }),
        k.rect([pad - 14 * u, bandY, W * 0.8, bandH], { fill: 'secondary', name: 'Vurgu bandı' }),
        k.text('{bant}', [pad, bandY, W * 0.8 - 28 * u, bandH], { font: DAR, w: 400, size: 96, color: 'on:secondary', upper: true, maxLines: 1, lh: 1, name: 'Bant yazısı' }),
        k.text('{ozet}', [pad, bandY + bandH + 26 * u, W - 2 * pad, 56 * u], { size: 34, w: 600, color: 'light@0.92', maxLines: 1, name: 'Kısa özellikler' }),
        ...callBar(k, u, W, H),
      ] };
    },
  },
  {
    id: 'kmp-cerceve-kart', sectors: ['emlak', 'genel', 'giyim', 'yemek'], group: 'kampanyaseti', label: 'Çerçeveli kart', desc: 'İnce beyaz çerçeveli fotoğraf, altında yazı şeridi', sizes: P45, photos: 1,
    fields: [
      { key: 'ust', label: 'Üst yazı', def: 'YENİ PORTFÖY' }, { key: 'baslik', label: 'Şerit başlığı', def: 'Deniz manzaralı 3+1 daire' },
      { key: 'konum', label: 'Konum', def: 'Merkez · Okula 5 dakika' }, kisiF,
    ],
    build({ W, H, u }, k) {
      const m = 64 * u, top = 150 * u, stripH = 190 * u, ph = H - top - stripH - m - 30 * u;
      return { bg: 'primary', layers: [
        k.text('{ust}', [m, 50 * u, W * 0.6, 70 * u], { font: DAR, w: 400, size: 56, color: 'on:primary', upper: true, tr: 60, maxLines: 1, name: 'Üst yazı' }),
        k.logo([W - m - 240 * u, 40 * u, 240 * u, 90 * u], 'primary', { align: 'r' }),
        k.photo('foto1', [m, top, W - 2 * m, ph]),
        k.rect([m + 18 * u, top + 18 * u, W - 2 * m - 36 * u, ph - 36 * u], { stroke: 'light', sw: 4 * u, name: 'İnce çerçeve' }),
        k.rect([m, top + ph, W - 2 * m, stripH], { fill: 'light', name: 'Yazı şeridi' }),
        k.text('{baslik}', [m + 36 * u, top + ph + 26 * u, W - 2 * m - 72 * u, 76 * u], { font: 'heading', size: 52, color: 'dark', maxLines: 1, name: 'Şerit başlığı' }),
        k.icon('konum', [m + 36 * u, top + ph + 118 * u, 36 * u, 36 * u], { fill: 'primary^light', showIf: '{konum}', name: 'Konum ikonu' }),
        k.text('{konum}', [m + 84 * u, top + ph + 110 * u, W * 0.5, 52 * u], { size: 30, color: 'dark@0.75', maxLines: 1, name: 'Konum' }),
        k.text(TEL, [W * 0.55, top + ph + 110 * u, W * 0.45 - m - 36 * u, 52 * u], { size: 32, w: 800, color: 'primary^light', align: 'right', maxLines: 1, name: 'Telefon' }),
      ] };
    },
  },
  {
    id: 'kmp-iri-sayi', sectors: ['emlak', 'genel', 'galeri'], group: 'kampanyaseti', label: 'İri sayı', desc: 'Dev sayı ve yanında üst üste başlık', sizes: P45, photos: 1,
    fields: [
      { key: 'sayi', label: 'Sayı', def: '3+1' }, { key: 'b1', label: 'Başlık 1', def: 'GENİŞ' }, { key: 'b2', label: 'Başlık 2', def: 'AİLE' }, { key: 'b3', label: 'Başlık 3', def: 'DAİRESİ' },
      { key: 'not', label: 'Alt not', def: 'Asansörlü · Otoparklı · Site içinde' }, CAGRI, kisiF,
    ],
    build({ W, H, u }, k) {
      const pad = 56 * u, y = H * 0.44, nw = W * 0.5;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), k.rect([0, 0, W, H], { fill: 'dark@0.35', name: 'Karartma' }), fadeBottom(k, W, H, 0.35, 0.85),
        k.logo([pad, 44 * u, 260 * u, 96 * u], 'photo', { align: 'l' }),
        k.text('{sayi}', [pad, y, nw, 360 * u], { font: DAR, w: 400, size: 360, color: 'secondary^dark', maxLines: 1, lh: 0.9, name: 'Sayı' }),
        k.text('{b1}', [pad + nw + 10 * u, y + 20 * u, W - nw - 2 * pad, 104 * u], { font: DAR, w: 400, size: 96, color: 'light', upper: true, maxLines: 1, lh: 1, group: 'yigin', name: 'Başlık 1' }),
        k.text('{b2}', [pad + nw + 10 * u, y + 128 * u, W - nw - 2 * pad, 104 * u], { font: DAR, w: 400, size: 96, color: 'light', upper: true, maxLines: 1, lh: 1, group: 'yigin', name: 'Başlık 2' }),
        k.text('{b3}', [pad + nw + 10 * u, y + 236 * u, W - nw - 2 * pad, 104 * u], { font: DAR, w: 400, size: 96, color: 'light', upper: true, maxLines: 1, lh: 1, group: 'yigin', name: 'Başlık 3' }),
        k.text('{not}', [pad, y + 390 * u, W - 2 * pad, 52 * u], { size: 32, w: 600, color: 'light@0.9', maxLines: 1, name: 'Alt not' }),
        ...callBar(k, u, W, H),
      ] };
    },
  },
  {
    id: 'kmp-kose-yazi', sectors: ['emlak', 'genel', 'yemek', 'giyim'], group: 'kampanyaseti', label: 'Köşe yazısı', desc: 'Fotoğraf rahat görünür, köşede küçük yazı bloğu', sizes: P45, photos: 1,
    fields: [
      { key: 'ust', label: 'Küçük üst yazı', def: 'ÖNE ÇIKANLAR' }, { key: 'baslik', label: 'Başlık', def: 'Gün ışığı alan salon' },
      { key: 'metin', label: 'Kısa metin', type: 'area', def: 'Geniş pencereler, açık mutfak ve\nbalkona açılan 40 m² salon.' }, kisiF,
    ],
    build({ W, H, u }, k) {
      const m = 48 * u, bw = W * 0.62, bh = 330 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]),
        k.rect([m, m, bw, bh], { fill: 'dark@0.72', radius: 8 * u, name: 'Köşe paneli' }),
        k.rect([m, m, 10 * u, bh], { fill: 'secondary', name: 'Köşe çizgisi' }),
        k.text('{ust}', [m + 44 * u, m + 30 * u, bw - 80 * u, 40 * u], { size: 24, w: 800, color: 'secondary^dark', tr: 220, upper: true, maxLines: 1, name: 'Üst yazı' }),
        k.text('{baslik}', [m + 44 * u, m + 74 * u, bw - 80 * u, 120 * u], { font: DAR, w: 400, size: 64, color: 'light', maxLines: 2, lh: 1, name: 'Başlık' }),
        k.text('{metin}', [m + 44 * u, m + 200 * u, bw - 80 * u, 110 * u], { size: 28, color: 'light@0.85', maxLines: 3, lh: 1.25, anchor: 't', name: 'Metin' }),
        k.logo([W - m - 220 * u, H - m - 84 * u, 220 * u, 84 * u], 'photo', { align: 'r' }),
      ] };
    },
  },
  {
    id: 'kmp-kapi-anahtar', sectors: ['emlak'], group: 'kampanyaseti', label: 'İkiye bölünmüş', desc: 'Solda fotoğraf, sağda renkli zemin ve anahtar; teslim, kampanya', sizes: P45, photos: 1,
    fields: [
      { key: 'ust', label: 'Üst yazı', def: 'ANAHTAR' }, { key: 'alt', label: 'Alt yazı', def: 'TESLİM' },
      { key: 'vurgu', label: 'El yazısı', def: 'hemen taşının' }, { key: 'not', label: 'Not', def: 'Krediye uygun · Tapulu' }, CAGRI, kisiF,
    ],
    build({ W, H, u }, k) {
      const half = W * 0.5, pad = 44 * u, by = H - 150 * u, ic = 150 * u;
      return { bg: 'primary', layers: [
        k.photo('foto1', [0, 0, half, by]),
        k.rect([half, 0, half, by], { fill: 'primary', name: 'Sağ zemin' }),
        k.rect([half - 4 * u, 0, 8 * u, by], { fill: 'secondary', name: 'Bölme çizgisi' }),
        k.icon('anahtar', [half + half / 2 - ic / 2, by * 0.16, ic, ic], { fill: 'secondary^primary', name: 'Anahtar' }),
        k.text('{ust}', [half + pad, by * 0.16 + ic + 30 * u, half - 2 * pad, 130 * u], { font: DAR, w: 400, size: 120, color: 'on:primary', align: 'center', upper: true, maxLines: 1, lh: 1, group: 'ka', name: 'Üst yazı' }),
        k.text('{alt}', [half + pad, by * 0.16 + ic + 160 * u, half - 2 * pad, 130 * u], { font: DAR, w: 400, size: 120, color: 'secondary^primary', align: 'center', upper: true, maxLines: 1, lh: 1, group: 'ka', name: 'Alt yazı' }),
        k.text('{vurgu}', [half + pad, by * 0.16 + ic + 300 * u, half - 2 * pad, 90 * u], { font: 'script', size: 66, color: 'on:primary', align: 'center', maxLines: 1, name: 'El yazısı' }),
        k.text('{not}', [half + pad, by - 90 * u, half - 2 * pad, 50 * u], { size: 26, w: 600, color: 'on:primary@0.8', align: 'center', maxLines: 1, name: 'Not' }),
        ...callBar(k, u, W, H, { bg: 'dark' }),
      ] };
    },
  },
  {
    id: 'kmp-telefon-bandi', sectors: ['emlak', 'genel', 'galeri'], group: 'kampanyaseti', label: 'Telefon bantlı', desc: 'Setin iç sayfası: fotoğraf, kısa başlık, sabit alt bant', sizes: P45, photos: 1,
    fields: [{ key: 'baslik', label: 'Başlık', def: 'Ferah mutfak' }, { key: 'etiket', label: 'Köşe etiketi', def: 'SATILIK' }, CAGRI, kisiF],
    build({ W, H, u }, k) {
      const pad = 52 * u, by = H - 150 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, by]), fadeBottom(k, W, by, 0.7, 0.75),
        k.rect([W - 300 * u, 52 * u, 300 * u, 76 * u], { fill: 'secondary', name: 'Köşe etiketi zemini' }),
        k.text('{etiket}', [W - 286 * u, 52 * u, 260 * u, 76 * u], { font: DAR, w: 400, size: 46, color: 'on:secondary', align: 'center', upper: true, tr: 60, maxLines: 1, name: 'Köşe etiketi' }),
        k.text('{baslik}', [pad, by - 140 * u, W - 2 * pad, 110 * u], { font: DAR, w: 400, size: 96, color: 'light', upper: true, maxLines: 1, lh: 1, name: 'Başlık' }),
        ...callBar(k, u, W, H),
      ] };
    },
  },
  {
    id: 'kmp-portfoy-kapak', sectors: ['emlak', 'genel'], group: 'kampanyaseti', label: 'Portföy kapağı', desc: 'Setin ilk sayfası: iri başlık, el yazısı, kaydır oku', sizes: P45, photos: 1,
    fields: [
      { key: 'ust', label: 'Üst yazı', def: 'BU HAFTANIN' }, { key: 'baslik', label: 'Başlık', def: 'PORTFÖYÜ' },
      { key: 'vurgu', label: 'El yazısı', def: 'size özel seçtik' }, { key: 'kaydir', label: 'Kaydır yazısı', def: 'Kaydır' }, kisiF,
    ],
    build({ W, H, u }, k) {
      const pad = 60 * u, cy = H * 0.42;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]), k.rect([0, 0, W, H], { fill: 'dark@0.5', name: 'Karartma' }),
        k.logo([W / 2 - 170 * u, 60 * u, 340 * u, 120 * u], 'photo'),
        k.text('{ust}', [pad, cy - 120 * u, W - 2 * pad, 90 * u], { font: DAR, w: 400, size: 76, color: 'light', align: 'center', upper: true, tr: 80, maxLines: 1, name: 'Üst yazı' }),
        k.text('{baslik}', [pad, cy, W - 2 * pad, 230 * u], { font: DAR, w: 400, size: 230, color: 'light', align: 'center', upper: true, maxLines: 1, lh: 0.95, name: 'Başlık' }),
        k.text('{vurgu}', [pad, cy + 200 * u, W - 2 * pad, 120 * u], { font: 'script', size: 96, color: 'secondary^dark', align: 'center', maxLines: 1, name: 'El yazısı' }),
        k.line(W / 2 - 120 * u, H - 210 * u, 240 * u, { color: 'light@0.6', width: 3 * u, name: 'Çizgi' }),
        k.text('{kaydir}', [W / 2 - 200 * u, H - 180 * u, 300 * u, 70 * u], { size: 32, w: 700, color: 'light', align: 'right', upper: true, tr: 200, maxLines: 1, name: 'Kaydır' }),
        k.rect([W / 2 + 116 * u, H - 168 * u, 70 * u, 46 * u], { kind: 'arrow', fill: 'secondary', showIf: '{kaydir}', name: 'Ok' }),
      ] };
    },
  },
  {
    id: 'kmp-kapanis', sectors: ['emlak', 'genel', 'galeri', 'yemek', 'giyim', 'sanayi'], group: 'kampanyaseti', label: 'Kapanış sayfası', desc: 'Setin son sayfası: logo, iri telefon, iletişim', sizes: P45, photos: 0,
    fields: [
      { key: 'vurgu', label: 'El yazısı', def: 'görüşmek üzere' }, { key: 'baslik', label: 'Başlık', def: 'BİZE ULAŞIN' }, CAGRI, kisiF,
    ],
    build({ W, H, u }, k) {
      const pad = 70 * u, cy = H * 0.36;
      return { bg: 'primary', layers: [
        k.rect([0, 0, W, H], { fill: 'primary', fill2: 'dark', angle: 90, name: 'Zemin' }),
        k.logo([W / 2 - 220 * u, H * 0.1, 440 * u, 170 * u], 'primary'),
        k.text('{vurgu}', [pad, cy - 30 * u, W - 2 * pad, 110 * u], { font: 'script', size: 84, color: 'secondary^primary', align: 'center', maxLines: 1, name: 'El yazısı' }),
        k.text('{baslik}', [pad, cy + 100 * u, W - 2 * pad, 170 * u], { font: DAR, w: 400, size: 160, color: 'on:primary', align: 'center', upper: true, maxLines: 1, lh: 1, name: 'Başlık' }),
        k.text('{cagri}', [pad, cy + 300 * u, W - 2 * pad, 46 * u], { size: 30, w: 800, color: 'secondary^dark', align: 'center', tr: 200, upper: true, maxLines: 1, name: 'Çağrı' }),
        k.text(TEL, [pad, cy + 350 * u, W - 2 * pad, 130 * u], { font: DAR, w: 400, size: 120, color: 'light', align: 'center', maxLines: 1, name: 'Telefon' }),
        k.text(['{instagram}', '{web}'], [pad, H - 200 * u, W - 2 * pad, 50 * u], { size: 30, w: 600, color: 'light@0.85', align: 'center', maxLines: 1, sep: '   ·   ', name: 'Sosyal' }),
        k.text('{adres}', [pad, H - 140 * u, W - 2 * pad, 50 * u], { size: 26, color: 'light@0.7', align: 'center', maxLines: 1, name: 'Adres' }),
      ] };
    },
  },
];
