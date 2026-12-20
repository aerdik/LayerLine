// Şablon paketi 9 (0.48): kurumsal ofis için 40 yeni düzen, "Dikkat çekici" grubunda (3. parti). Ahmet 2026-12-20:
// "200 500 tane ... hepsi birbirinden harika olucak ve birbirine benzemiyecek hepsi profesyonel duracak".
// Bu partide: haftanın ilanı, dört fotoğraf ızgarası, polaroid dizisi, önce/sonra, konum iğnesi, fiyat etiketi,
// satılanlar, proje tanıtımı, yaka kartı, dev ad, şerit ekip, çekiliş, anket, tapu rehberi, deprem, yıl özeti…
import { kit, SIZES, stilF, personF } from './tplkit.js';
import { makeFx } from './effects.js';

const T = (id, o) => ({ id, group: 'dikkat', sizes: SIZES, sectors: ['*'], photos: 0, ...o });
const F = (key, label, def, more = {}) => ({ key, label, def, ...more });
const people = n => Array.from({ length: n }, (_, i) => personF(i ? 'kisi' + (i + 1) : 'kisi', (i + 1) + '. kişi'));
const slot = i => (i ? 'kisi' + (i + 1) : 'kisi');
const out = (...a) => ({ bg: 'dark', layers: a.flat(3).filter(Boolean) });
// döndürülmüş beyaz kartta fotoğraf (polaroid gibi)
function cardPhoto(k, u, key, b, rot, name) {
  const [x, y, w, h] = b, pad = Math.min(w, h) * 0.05;
  const card = k.rect([x - pad, y - pad, w + pad * 2, h + pad * 3.2], { fill: '#ffffff', name: name + ' kartı' });
  card.roles.fill = null; card.rot = rot; card.effects = [makeFx('drop', { dx: 0, dy: Math.round(12 * u), blur: Math.round(26 * u), opacity: 45, color: '#000000' })];
  const cx = x + w / 2, cy = y - pad + (h + pad * 3.2) / 2, a = rot * Math.PI / 180, dy = (y + h / 2) - cy;
  const P = k.photo(key, [cx - dy * Math.sin(a) - w / 2, cy + dy * Math.cos(a) - h / 2, w, h], { name }); P.rot = rot;
  return [card, P];
}

export const PACK9 = [
  // 1) Haftanın ilanı: ortada büyük daire fotoğraf, altında fiyat kurdelesi
  T('ko3-haftanin-ilani', {
    label: 'Haftanın ilanı (daire fotoğraf)', desc: 'Ortada büyük daire fotoğraf, fiyat kurdelesi, köşede danışman', photos: 1,
    fields: [stilF('Altın'), F('ust', 'El yazısı', 'Haftanın ilanı'), F('baslik', 'Başlık', 'BAHÇELİ MÜSTAKİL EV'), F('fiyat', 'Fiyat', '6.300.000 ₺'), F('alt', 'Detaylar', '4+1 · 210 m² · {yer}'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.7, H * 0.44), y = H * 0.17, dd = Math.min(W * 0.14, H * 0.09);
      return out(K.bg('rays', { y: 0.4 }),
        K.script('{ust}', [W * 0.06, H * 0.025, W * 0.88, H * 0.07], { size: 66, key: 'ust', name: 'El yazısı' }),
        K.head('{baslik}', [W * 0.06, H * 0.095, W * 0.88, H * 0.065], { size: 60, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.ellipse([(W - d) / 2 - 10 * u, y - 10 * u, d + 20 * u, d + 20 * u], { stroke: 'secondary', sw: 8 * u, name: 'Halka' })),
        k.photo('foto1', [(W - d) / 2, y, d, d], { radius: d / 2, name: 'Fotoğraf' }),
        K.ribbon('{fiyat}', [W * 0.16, y + d - H * 0.04, W * 0.68, H * 0.075], { key: 'fiyat', size: 54 }),
        K.text('{alt}', [W * 0.08, y + d + H * 0.06, W * 0.84, H * 0.045], { size: 30, key: 'alt', name: 'Detaylar' }),
        K.person('kisi', [W * 0.06, H * 0.8, dd, dd], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.09 + dd, H * 0.795, W * 0.5, dd * 1.05], { align: 'left', size: 30 }),
        k.logo([W * 0.64, H * 0.805, W * 0.3, dd * 0.85], 'photo', { align: 'r' }));
    },
  }),

  // 2) Üst bant: üstte dev fiyat bandı, altta fotoğraf, sınırda daire kişi
  T('ko3-ust-bant', {
    label: 'İlan (üstte fiyat bandı)', desc: 'Üstte renkli bant ve dev fiyat, altta fotoğraf, sınırda danışman', photos: 1,
    fields: [stilF('3D'), F('etiket', 'Etiket', 'SATILIK'), F('fiyat', 'Fiyat', '3.950.000 ₺'), F('alt', 'Detaylar', '2+1 · 95 m² · Asansörlü'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bh = H * 0.34, d = Math.min(W * 0.24, H * 0.16);
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        k.photo('foto1', [0, bh, W, H - bh], { name: 'Fotoğraf' }),
        k.rect([0, H * 0.78, W, H * 0.22], { fill: 'dark@0', fill2: 'dark@0.85', angle: 180, name: 'Alt geçiş' }),
        K.lk.panel(k.rect([0, 0, W, bh], { fill: 'primary', name: 'Üst bant' })),
        K.text('{etiket}', [W * 0.06, H * 0.04, W * 0.6, H * 0.05], { size: 34, align: 'left', upper: true, tr: 250, color: 'secondary^dark', key: 'etiket', name: 'Etiket' }),
        K.head('{fiyat}', [W * 0.05, H * 0.1, W * 0.66, H * 0.13], { size: 130, maxLines: 1, align: 'left', upper: false, key: 'fiyat', name: 'Fiyat' }),
        K.text('{alt}', [W * 0.06, H * 0.24, W * 0.62, H * 0.05], { size: 30, align: 'left', key: 'alt', name: 'Detaylar' }),
        K.person('kisi', [W * 0.94 - d, bh - d * 0.6, d, d], 'circle'),
        K.plain('{kisi}', [W * 0.66, bh - d * 0.6 - H * 0.075, W * 0.3, H * 0.04], { font: 'heading', w: 800, size: 26, maxLines: 1, align: 'right', name: 'Ad soyad' }),
        K.plain('{kisi.telefon|telefon}', [W * 0.66, bh - d * 0.6 - H * 0.04, W * 0.3, H * 0.035], { size: 22, w: 600, align: 'right', name: 'Telefon' }),
        k.logo([W * 0.06, H * 0.88, W * 0.3, H * 0.07], 'photo', { align: 'l' }));
    },
  }),

  // 3) Dört fotoğraf ızgarası, ortada fiyat rozeti
  T('ko3-dort-izgara', {
    label: 'İlan (dört fotoğraf ızgarası)', desc: '2×2 fotoğraf, ortada yuvarlak fiyat rozeti, alt bant', photos: 4,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'SATILIK VİLLA'), F('fiyat', 'Fiyat', '8,9 M ₺'), F('alt', 'Detaylar', '5+1 · Havuz · {yer}'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, g = W * 0.012, gh = H * 0.72, cw = (W - g) / 2, ch = (gh - g) / 2, r = Math.min(W * 0.34, gh * 0.34);
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        [1, 2, 3, 4].map(i => k.photo('foto' + i, [((i - 1) % 2) * (cw + g), Math.floor((i - 1) / 2) * (ch + g), cw, ch], { name: i + '. fotoğraf' })),
        K.lk.accent(k.ellipse([(W - r) / 2, gh / 2 - r / 2, r, r], { fill: 'secondary', name: 'Fiyat rozeti' })),
        K.plain('{fiyat}', [(W - r) / 2 + r * 0.08, gh / 2 - r * 0.2, r * 0.84, r * 0.4], { font: 'heading', w: 900, size: 70, color: 'on:secondary', key: 'fiyat', name: 'Fiyat' }),
        K.head('{baslik}', [W * 0.05, gh + H * 0.02, W * 0.6, H * 0.07], { size: 60, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.05, gh + H * 0.09, W * 0.6, H * 0.04], { size: 26, align: 'left', key: 'alt', name: 'Detaylar' }),
        K.plate('kisi', [W * 0.05, gh + H * 0.155, W * 0.55, H * 0.07], { align: 'left', size: 30 }),
        k.logo([W * 0.64, gh + H * 0.06, W * 0.31, H * 0.1], 'photo', { align: 'r' }));
    },
  }),

  // 4) Polaroid dizisi: üç dağınık fotoğraf
  T('ko3-polaroid-dizi', {
    label: 'İlan (dağınık polaroidler)', desc: 'Masaya atılmış üç polaroid fotoğraf, el yazısı başlık', photos: 3,
    fields: [stilF('Cam'), F('baslik', 'El yazısı başlık', 'Hayalinizdeki ev'), F('alt', 'Detaylar', '3+1 · 160 m² · Bahçeli'), F('fiyat', 'Fiyat', '5.450.000 ₺'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = Math.min(W * 0.44, H * 0.26), ph = pw * 0.78;
      return out(K.bg('spot', { y: 0.4 }), K.bg('stripes').slice(1),
        K.script('{baslik}', [W * 0.06, H * 0.03, W * 0.88, H * 0.1], { size: 96, key: 'baslik', name: 'El yazısı başlık' }),
        cardPhoto(k, u, 'foto2', [W * 0.5, H * 0.16, pw, ph], 7, '2. fotoğraf'),
        cardPhoto(k, u, 'foto3', [W * 0.08, H * 0.38, pw, ph], -8, '3. fotoğraf'),
        cardPhoto(k, u, 'foto1', [W * 0.06, H * 0.15, pw * 1.05, ph * 1.05], -3, 'Fotoğraf'),
        K.head('{fiyat}', [W * 0.5, H * 0.45, W * 0.46, H * 0.08], { size: 64, maxLines: 1, upper: false, key: 'fiyat', name: 'Fiyat' }),
        K.text('{alt}', [W * 0.5, H * 0.54, W * 0.46, H * 0.08], { size: 28, maxLines: 2, key: 'alt', name: 'Detaylar' }),
        K.plate('kisi', [W * 0.06, H * 0.72, W * 0.88, H * 0.09], { size: 42 }),
        K.foot('split'));
    },
  }),

  // 5) Önce / sonra tadilat
  T('ko3-once-sonra', {
    label: 'Önce / sonra (tadilat)', desc: 'İki fotoğraf yan yana, ÖNCE ve SONRA etiketleri, danışman', photos: 2,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'DEĞİŞİME BAKIN'), F('once', '1. etiket', 'ÖNCE'), F('sonra', '2. etiket', 'SONRA'), F('alt', 'Açıklama', 'Küçük dokunuşlarla değeri %20 arttı', { type: 'area' }), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, y = H * 0.16, ph = H * 0.5, pw = W * 0.45, d = Math.min(W * 0.14, H * 0.09);
      return out(K.bg('grad', { angle: 110 }),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.88, H * 0.09], { size: 84, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        k.photo('foto1', [W * 0.04, y, pw, ph], { radius: 20 * u, name: 'Önce fotoğrafı' }),
        k.photo('foto2', [W * 0.51, y, pw, ph], { radius: 20 * u, name: 'Sonra fotoğrafı' }),
        K.lk.panel(k.rect([W * 0.04 + pw * 0.1, y + ph - H * 0.07, pw * 0.8, H * 0.055], { fill: 'dark@0.75', radius: H * 0.0275, name: 'Önce zemini' })),
        K.plain('{once}', [W * 0.04 + pw * 0.1, y + ph - H * 0.07, pw * 0.8, H * 0.055], { font: 'heading', w: 900, size: 30, tr: 150, key: 'once', name: '1. etiket' }),
        K.lk.accent(k.rect([W * 0.51 + pw * 0.1, y + ph - H * 0.07, pw * 0.8, H * 0.055], { fill: 'secondary', radius: H * 0.0275, name: 'Sonra zemini' })),
        K.plain('{sonra}', [W * 0.51 + pw * 0.1, y + ph - H * 0.07, pw * 0.8, H * 0.055], { font: 'heading', w: 900, size: 30, tr: 150, color: 'on:secondary', key: 'sonra', name: '2. etiket' }),
        K.text('{alt}', [W * 0.08, y + ph + H * 0.03, W * 0.84, H * 0.08], { size: 34, maxLines: 2, key: 'alt', name: 'Açıklama' }),
        K.person('kisi', [W * 0.06, H * 0.8, d, d], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.09 + d, H * 0.795, W * 0.5, d * 1.05], { align: 'left', size: 30 }),
        k.logo([W * 0.64, H * 0.805, W * 0.3, d * 0.85], 'photo', { align: 'r' }));
    },
  }),

  // 6) Konum iğnesi: dev iğne şeklinde fotoğraf
  T('ko3-konum-igne', {
    label: 'Konum iğnesi (fotoğraf içinde)', desc: 'Harita iğnesi biçiminde fotoğraf, konum başlığı, mesafeler', photos: 1,
    fields: [stilF('Neon'), F('etiket', 'Etiket', 'KONUM'), F('baslik', 'Yer', '{yer}'), F('m1', '1. mesafe', 'Merkeze 5 dk'), F('m2', '2. mesafe', 'Sahile 10 dk'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = Math.min(W * 0.5, H * 0.36), x = (W - pw) / 2, y = H * 0.05;
      const pin = [[0.5, 1], [0.15, 0.62], [0.03, 0.42], [0.05, 0.22], [0.18, 0.07], [0.35, 0], [0.65, 0], [0.82, 0.07], [0.95, 0.22], [0.97, 0.42], [0.85, 0.62]];
      const P = k.photo('foto1', [x, y, pw, pw * 1.3], { mask: 'poly', name: 'Fotoğraf (iğne)' }); P.maskPoly = pin.map(p => [...p]);
      return out(K.bg('grad', { angle: 170 }), K.bg('stripes').slice(1),
        K.lk.accent(k.poly(pin, [x - 12 * u, y - 12 * u, pw + 24 * u, pw * 1.3 + 30 * u], { fill: 'secondary', name: 'İğne çerçevesi' })),
        P,
        K.pill('{etiket}', [W * 0.36, y + pw * 1.3 + H * 0.04, W * 0.28, H * 0.05], { key: 'etiket', size: 24 }),
        K.head('{baslik}', [W * 0.06, y + pw * 1.3 + H * 0.1, W * 0.88, H * 0.09], { size: 76, maxLines: 2, key: 'baslik', name: 'Yer' }),
        [1, 2].map(i => K.text(`{m${i}}`, [W * (i === 1 ? 0.06 : 0.5), y + pw * 1.3 + H * 0.2, W * 0.44, H * 0.045], { size: 30, w: 700, color: 'secondary^dark', key: 'm' + i, name: i + '. mesafe' })),
        K.plate('kisi', [W * 0.1, H * 0.78, W * 0.8, H * 0.075], { size: 34 }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 7) Teslime geri sayım: fotoğraf zemin, halka içinde dev sayı
  T('ko3-teslim-sayac', {
    label: 'Teslime kalan gün (halka)', desc: 'Fotoğraf zemin, halka içinde kalan gün sayısı, proje adı', photos: 1,
    fields: [stilF('Krom'), F('ust', 'Üst yazı', 'Teslime kalan'), F('sayi', 'Gün', '30'), F('birim', 'Birim', 'GÜN'), F('baslik', 'Proje adı', 'Yeşil Vadi Konutları'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.56, H * 0.38), y = H * 0.16;
      return out(K.bg('photo', { from: 0.0 }),
        k.rect([0, 0, W, H], { fill: 'dark@0.45', name: 'Karartma' }),
        K.text('{ust}', [W * 0.1, H * 0.07, W * 0.8, H * 0.06], { size: 40, upper: true, tr: 200, key: 'ust', name: 'Üst yazı' }),
        k.ellipse([(W - d) / 2, y, d, d], { fill: 'dark@0.5', stroke: 'light@0.2', sw: 18 * u, name: 'Halka zemini' }),
        K.lk.accent(k.ellipse([(W - d) / 2, y, d, d], { stroke: 'secondary', sw: 10 * u, name: 'Halka' })),
        K.head('{sayi}', [(W - d) / 2, y + d * 0.16, d, d * 0.5], { size: 260, maxLines: 1, upper: false, key: 'sayi', name: 'Gün' }),
        K.plain('{birim}', [(W - d) / 2, y + d * 0.66, d, d * 0.14], { font: 'heading', w: 800, size: 40, tr: 300, color: 'secondary^dark', key: 'birim', name: 'Birim' }),
        K.head('{baslik}', [W * 0.06, y + d + H * 0.04, W * 0.88, H * 0.1], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Proje adı' }),
        K.plate('kisi', [W * 0.1, y + d + H * 0.16, W * 0.8, H * 0.075], { size: 34 }),
        K.foot('band', { h: 56 }));
    },
  }),

  // 8) Yatay şerit: tam fotoğraf, ortadan geçen yarı saydam şerit
  T('ko3-orta-serit', {
    label: 'İlan (ortadan geçen şerit)', desc: 'Tam fotoğraf, ortadan geçen şerit, başlık, fiyat, daire danışman', photos: 1,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'KİRALIK REZİDANS'), F('fiyat', 'Fiyat', '42.000 ₺ / ay'), F('alt', 'Detaylar', '2+1 · Eşyalı · Havuzlu site'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, y = H * 0.56, sh = H * 0.2, d = sh * 0.8;
      return out(k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }),
        k.logo([W * 0.06, H * 0.04, W * 0.3, H * 0.07], 'photo', { align: 'l' }),
        K.lk.panel(k.rect([0, y, W, sh], { fill: 'dark@0.62', name: 'Şerit' })),
        K.head('{baslik}', [W * 0.05, y + sh * 0.08, W * 0.86 - d, sh * 0.34], { size: 56, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.head('{fiyat}', [W * 0.05, y + sh * 0.42, W * 0.86 - d, sh * 0.32], { size: 54, maxLines: 1, align: 'left', upper: false, color: 'secondary', key: 'fiyat', name: 'Fiyat' }),
        K.text('{alt}', [W * 0.05, y + sh * 0.74, W * 0.86 - d, sh * 0.2], { size: 24, align: 'left', key: 'alt', name: 'Detaylar' }),
        K.person('kisi', [W * 0.95 - d, y + (sh - d) / 2, d, d], 'circle'),
        k.rect([0, H * 0.82, W, H * 0.18], { fill: 'dark@0', fill2: 'dark@0.85', angle: 180, name: 'Alt geçiş' }),
        K.plain('{kisi} · {kisi.telefon|telefon}', [W * 0.05, H * 0.9, W * 0.9, H * 0.05], { font: 'heading', w: 700, size: 30, name: 'Danışman' }));
    },
  }),

  // 9) Köşe kartı: tam fotoğraf, sol altta büyük yuvarlak köşeli kart
  T('ko3-kose-kart', {
    label: 'İlan (sol alt köşe kartı)', desc: 'Tam fotoğraf, sol altta özellik listeli kart', photos: 1,
    fields: [stilF('3D'), F('etiket', 'Etiket', 'FIRSAT'), F('baslik', 'Başlık', 'Merkezde 3+1'), F('o1', '1. özellik', '145 m² net'), F('o2', '2. özellik', 'Doğalgaz kombili'), F('o3', '3. özellik', 'Okula 2 dakika'), F('fiyat', 'Fiyat', '4.100.000 ₺'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cx = 0, cy = H * 0.42, cw = W * 0.66, ch = H * 0.58;
      return out(k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }),
        K.pill('{etiket}', [W * 0.7, H * 0.05, W * 0.24, H * 0.05], { key: 'etiket', size: 26 }),
        K.lk.panel(k.path('M0 0 L70 0 Q100 0 100 30 L100 100 L0 100 Z', [cx, cy, cw, ch], { fill: 'dark@0.85', name: 'Köşe kartı' })),
        K.head('{baslik}', [W * 0.06, cy + H * 0.04, cw - W * 0.12, H * 0.08], { size: 64, maxLines: 1, align: 'left', upper: false, key: 'baslik', name: 'Başlık' }),
        [1, 2, 3].map(i => [K.lk.accent(k.ellipse([W * 0.07, cy + H * 0.15 + (i - 1) * H * 0.055, H * 0.018, H * 0.018], { fill: 'secondary', name: i + '. nokta' })),
          K.plain(`{o${i}}`, [W * 0.07 + H * 0.03, cy + H * 0.137 + (i - 1) * H * 0.055, cw - W * 0.14, H * 0.045], { size: 28, w: 600, align: 'left', key: 'o' + i, name: i + '. özellik' })]),
        K.head('{fiyat}', [W * 0.06, cy + H * 0.32, cw - W * 0.1, H * 0.08], { size: 66, maxLines: 1, align: 'left', upper: false, color: 'secondary', key: 'fiyat', name: 'Fiyat' }),
        K.plain('{kisi}', [W * 0.06, cy + H * 0.42, cw - W * 0.1, H * 0.04], { font: 'heading', w: 800, size: 28, align: 'left', name: 'Ad soyad' }),
        K.plain('{kisi.telefon|telefon}', [W * 0.06, cy + H * 0.46, cw - W * 0.1, H * 0.035], { size: 24, align: 'left', color: 'light@0.85', name: 'Telefon' }),
        k.logo([W * 0.06, cy + H * 0.505, W * 0.3, H * 0.055], 'photo', { align: 'l' }));
    },
  }),

  // 10) Yeni proje: üç sütun sayı
  T('ko3-yeni-proje', {
    label: 'Yeni proje tanıtımı', desc: 'Fotoğraf, YENİ PROJE, üç sütunda sayılar, danışman', photos: 1,
    fields: [stilF('Krom'), F('etiket', 'Etiket', 'YENİ PROJE'), F('baslik', 'Proje adı', 'Mavi Koru Evleri'), F('s1', '1. sayı', '120'), F('s1a', '1. açıklama', 'daire'), F('s2', '2. sayı', '2027'), F('s2a', '2. açıklama', 'teslim'), F('s3', '3. sayı', '%40'), F('s3a', '3. açıklama', 'yeşil alan'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.88 / 3, y = H * 0.56, d = Math.min(W * 0.13, H * 0.08);
      return out(k.rect([0, 0, W, H], { fill: 'dark', fill2: 'primary', angle: 180, name: 'Zemin' }),
        k.photo('foto1', [0, 0, W, H * 0.42], { name: 'Fotoğraf' }),
        K.pill('{etiket}', [W * 0.06, H * 0.36, W * 0.34, H * 0.055], { key: 'etiket', size: 26 }),
        K.head('{baslik}', [W * 0.06, H * 0.43, W * 0.88, H * 0.1], { size: 76, maxLines: 2, align: 'left', upper: false, key: 'baslik', name: 'Proje adı' }),
        [1, 2, 3].map(i => {
          const x = W * 0.06 + (i - 1) * cw;
          return [i > 1 ? k.rect([x, y + H * 0.01, 2 * u, H * 0.12], { fill: 'light@0.3', name: 'Ayraç' }) : null,
            K.head(`{s${i}}`, [x, y, cw, H * 0.09], { size: 84, maxLines: 1, upper: false, key: 's' + i, name: i + '. sayı' }),
            K.text(`{s${i}a}`, [x, y + H * 0.09, cw, H * 0.04], { size: 26, upper: true, tr: 120, color: 'secondary^dark', key: `s${i}a`, name: i + '. açıklama' })];
        }),
        K.person('kisi', [W * 0.06, H * 0.78, d, d], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.09 + d, H * 0.775, W * 0.5, d * 1.05], { align: 'left', size: 30 }),
        K.foot('band', { h: 56 }));
    },
  }),

  // 11) Altı ikonlu özellik: fotoğraf üstte, 3×2 ikon
  T('ko3-alti-ozellik', {
    label: 'İlan (6 ikonlu özellik)', desc: 'Üstte fotoğraf, altta 3×2 ikonlu özellik kutuları', photos: 1,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'SATILIK DAİRE'), F('fiyat', 'Fiyat', '3.750.000 ₺'),
      F('o1', 'Oda', '3+1'), F('o2', 'Alan', '130 m²'), F('o3', 'Banyo', '2 banyo'), F('o4', 'Isınma', 'Kombi'), F('o5', 'Otopark', 'Kapalı otopark'), F('o6', 'Balkon', '2 balkon'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, ic = ['yatak', 'olcu', 'banyo', 'kombi', 'otopark-kapali', 'balkon'], cw = W * 0.28, chh = H * 0.1, y0 = H * 0.5;
      return out(k.rect([0, 0, W, H], { fill: 'dark', fill2: 'primary', angle: 200, name: 'Zemin' }),
        k.photo('foto1', [W * 0.04, H * 0.03, W * 0.92, H * 0.34], { radius: 24 * u, name: 'Fotoğraf' }),
        K.head('{baslik}', [W * 0.05, H * 0.385, W * 0.5, H * 0.08], { size: 56, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.head('{fiyat}', [W * 0.5, H * 0.385, W * 0.45, H * 0.08], { size: 56, maxLines: 1, align: 'right', upper: false, color: 'secondary', key: 'fiyat', name: 'Fiyat' }),
        [1, 2, 3, 4, 5, 6].map(i => {
          const x = W * 0.05 + ((i - 1) % 3) * (cw + W * 0.03), y = y0 + Math.floor((i - 1) / 3) * (chh + H * 0.02);
          return [K.lk.panel(k.rect([x, y, cw, chh], { fill: 'light@0.08', radius: 18 * u, name: i + '. kutu' })),
            K.icon(ic[i - 1], [x + cw / 2 - chh * 0.2, y + chh * 0.1, chh * 0.4, chh * 0.4], { name: i + '. ikon' }),
            K.plain(`{o${i}}`, [x + 4 * u, y + chh * 0.56, cw - 8 * u, chh * 0.36], { font: 'heading', w: 700, size: 22, maxLines: 1, key: 'o' + i, name: i + '. özellik' })];
        }),
        K.plate('kisi', [W * 0.05, H * 0.76, W * 0.55, H * 0.075], { align: 'left', size: 32 }),
        K.foot('logo', { y: H * 0.88 }));
    },
  }),

  // 12) Asılı fiyat etiketi
  T('ko3-fiyat-etiketi', {
    label: 'Asılı fiyat etiketi', desc: 'Fotoğraf zemin, ipten asılı dev fiyat etiketi, danışman', photos: 1,
    fields: [stilF('Altın'), F('etiket', 'Etiket üstü', 'SATILIK'), F('fiyat', 'Fiyat', '2.990.000 ₺'), F('alt', 'Detaylar', '1+1 · Yatırımlık'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, tw = W * 0.56, th = H * 0.3, tx = W * 0.38, ty = H * 0.22, d = Math.min(W * 0.14, H * 0.09);
      const tag = K.lk.accent(k.poly([[0.18, 0], [1, 0], [1, 1], [0.18, 1], [0, 0.5]], [tx, ty, tw, th], { fill: 'secondary', name: 'Fiyat etiketi' })); tag.rot = -8;
      const hole = k.ellipse([tx + tw * 0.07, ty + th / 2 - H * 0.015, H * 0.03, H * 0.03], { fill: 'dark', name: 'Etiket deliği' });
      const rope = k.line(tx - W * 0.2, ty + th * 0.36, W * 0.34, { color: 'light@0.8', width: 3 * u, name: 'İp' }); rope.rot = -38;
      const t1 = K.plain('{etiket}', [tx + tw * 0.22, ty + th * 0.1, tw * 0.72, th * 0.2], { font: 'heading', w: 800, size: 36, tr: 250, color: 'on:secondary', key: 'etiket', name: 'Etiket üstü' }); t1.rot = -8;
      const t2 = K.plain('{fiyat}', [tx + tw * 0.2, ty + th * 0.34, tw * 0.76, th * 0.36], { font: 'heading', w: 900, size: 80, color: 'on:secondary', key: 'fiyat', name: 'Fiyat' }); t2.rot = -8;
      const t3 = K.plain('{alt}', [tx + tw * 0.22, ty + th * 0.72, tw * 0.72, th * 0.16], { size: 26, w: 600, color: 'on:secondary', key: 'alt', name: 'Detaylar' }); t3.rot = -8;
      return out(K.bg('photo', { from: 0.6 }),
        k.rect([0, 0, W, H * 0.6], { fill: 'dark@0.35', name: 'Karartma' }),
        rope, tag, hole, t1, t2, t3,
        K.person('kisi', [W * 0.06, H * 0.8, d, d], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.09 + d, H * 0.795, W * 0.5, d * 1.05], { align: 'left', size: 30 }),
        k.logo([W * 0.64, H * 0.805, W * 0.3, d * 0.85], 'photo', { align: 'r' }));
    },
  }),

  // 13) Satılanlar kolajı: üç küçük fotoğraf + damga
  T('ko3-satilanlar', {
    label: 'Bu ay satılanlar (kolaj)', desc: 'Üç küçük fotoğraf, her birinde SATILDI şeridi, toplam sayı', photos: 3,
    fields: [stilF('3D'), F('sayi', 'Sayı', '12'), F('baslik', 'Başlık', 'EV BU AY SATILDI'), F('etiket', 'Fotoğraf şeridi', 'SATILDI'), F('alt', 'Teşekkür', 'Güveniniz için teşekkürler'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.29, ph = H * 0.24, y = H * 0.36, d = Math.min(W * 0.14, H * 0.09);
      return out(K.bg('spot', { y: 0.2 }),
        K.head('{sayi}', [W * 0.06, H * 0.03, W * 0.3, H * 0.16], { size: 220, maxLines: 1, align: 'left', upper: false, key: 'sayi', name: 'Sayı' }),
        K.head('{baslik}', [W * 0.38, H * 0.06, W * 0.56, H * 0.12], { size: 64, maxLines: 2, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.script('{alt}', [W * 0.06, H * 0.22, W * 0.88, H * 0.07], { size: 56, key: 'alt', name: 'Teşekkür' }),
        [1, 2, 3].map(i => {
          const x = W * 0.05 + (i - 1) * (pw + W * 0.02);
          const band = k.rect([x - W * 0.02, y + ph * 0.42, pw + W * 0.04, H * 0.045], { fill: 'secondary', name: i + '. şerit' }); band.rot = -12;
          const tx = K.plain('{etiket}', [x - W * 0.02, y + ph * 0.42, pw + W * 0.04, H * 0.045], { font: 'heading', w: 900, size: 26, tr: 200, color: 'on:secondary', key: 'etiket', name: i + '. şerit yazısı' }); tx.rot = -12;
          return [k.photo('foto' + i, [x, y, pw, ph], { radius: 16 * u, name: i + '. fotoğraf' }), K.lk.accent(band), tx];
        }),
        K.person('kisi', [W * 0.06, H * 0.72, d, d], 'circle'),
        K.plate('kisi', [W * 0.1 + d, H * 0.715, W * 0.5, d * 1.05], { align: 'left', size: 32 }),
        K.foot('split'));
    },
  }),

  // 14) Ayın satışları listesi: küçük fotoğraf + fiyat satırları
  T('ko3-satis-listesi', {
    label: 'Satış listesi (3 ilan)', desc: 'Üç satır: küçük fotoğraf, ilan adı, fiyat ve durum', photos: 3,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'BU HAFTA ÖNE ÇIKANLAR'),
      F('i1', '1. ilan', '3+1 Daire · Merkez'), F('f1', '1. fiyat', '4.200.000 ₺'), F('i2', '2. ilan', 'Bahçeli Villa · Sahil'), F('f2', '2. fiyat', '9.800.000 ₺'), F('i3', '3. ilan', 'Arsa · 1.000 m²'), F('f3', '3. fiyat', '2.100.000 ₺'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, rh = H * 0.17, d = Math.min(W * 0.14, H * 0.09);
      return out(K.bg('grad', { angle: 140 }),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.88, H * 0.12], { size: 76, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        [1, 2, 3].map(i => {
          const y = H * 0.19 + (i - 1) * (rh + H * 0.02);
          return [K.lk.panel(k.rect([W * 0.05, y, W * 0.9, rh], { fill: 'light@0.08', radius: 22 * u, name: i + '. satır' })),
            k.photo('foto' + i, [W * 0.07, y + rh * 0.1, rh * 1.25, rh * 0.8], { radius: 14 * u, name: i + '. fotoğraf' }),
            K.plain(`{i${i}}`, [W * 0.1 + rh * 1.25, y + rh * 0.14, W * 0.82 - rh * 1.25, rh * 0.36], { font: 'heading', w: 700, size: 30, maxLines: 1, align: 'left', key: 'i' + i, name: i + '. ilan' }),
            K.plain(`{f${i}}`, [W * 0.1 + rh * 1.25, y + rh * 0.52, W * 0.82 - rh * 1.25, rh * 0.36], { font: 'heading', w: 900, size: 38, maxLines: 1, align: 'left', color: 'secondary^dark', key: 'f' + i, name: i + '. fiyat' })];
        }),
        K.person('kisi', [W * 0.06, H * 0.78, d, d], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.09 + d, H * 0.775, W * 0.5, d * 1.05], { align: 'left', size: 30 }),
        k.logo([W * 0.64, H * 0.785, W * 0.3, d * 0.85], 'photo', { align: 'r' }));
    },
  }),

  // 15) Doğum günleri ayı: üç kişi tarihli
  T('ko3-dogum-gunleri', {
    label: 'Bu ayın doğum günleri (3 kişi)', desc: 'Pasta ikonu, üç kişi daire fotoğraf ve doğum tarihleri',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'İYİ Kİ DOĞDUNUZ'), F('ay', 'Ay', 'Ocak doğumlular'), ...people(3), F('t1', '1. tarih', '4 Ocak'), F('t2', '2. tarih', '17 Ocak'), F('t3', '3. tarih', '29 Ocak')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, d = Math.min(W * 0.24, H * 0.16), g = W * 0.06, x0 = (W - 3 * d - 2 * g) / 2, y = H * 0.42;
      return out(K.bg('spot', { y: 0.2 }), K.bg('dots', { n: 40 }).slice(1),
        K.lk.accent(K.icon('pasta', [W * 0.42, H * 0.04, W * 0.16, W * 0.16], { name: 'Pasta' })),
        K.head('{baslik}', [W * 0.06, H * 0.06 + W * 0.16, W * 0.88, H * 0.09], { size: 84, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.script('{ay}', [W * 0.1, H * 0.15 + W * 0.16, W * 0.8, H * 0.06], { size: 52, key: 'ay', name: 'Ay' }),
        [0, 1, 2].map(i => {
          const x = x0 + i * (d + g);
          return [K.person(slot(i), [x, y, d, d], 'circle', { name: (i + 1) + '. kişi fotoğrafı' }),
            K.plain(`{${slot(i)}}`, [x - g / 2, y + d + H * 0.02, d + g, H * 0.04], { font: 'heading', w: 800, size: 24, maxLines: 1, name: (i + 1) + '. kişi adı' }),
            K.pill(`{t${i + 1}}`, [x + d * 0.1, y + d + H * 0.065, d * 0.8, H * 0.04], { key: 't' + (i + 1), size: 20, upper: false, name: (i + 1) + '. tarih' })];
        }),
        K.foot('center', { h: 56 }));
    },
  }),

  // 16) Sosyal sorumluluk: fotoğraf, ağaç ikonu, sayı
  T('ko3-sosyal-sorumluluk', {
    label: 'Sosyal sorumluluk (fidan)', desc: 'Fotoğraf, ağaç ikonu, dev sayı, açıklama', photos: 1,
    fields: [stilF('Cam'), F('sayi', 'Sayı', '500'), F('baslik', 'Başlık', 'FİDANI TOPRAKLA BULUŞTURDUK'), F('alt', 'Açıklama', 'Her satışta bir fidan dikiyoruz', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, s = Math.min(W * 0.2, H * 0.13);
      return out(K.bg('photo', { from: 0.3 }),
        K.lk.accent(K.icon('agac', [W * 0.06, H * 0.42, s, s], { name: 'Ağaç' })),
        K.head('{sayi}', [W * 0.08 + s, H * 0.4, W * 0.86 - s, H * 0.17], { size: 200, maxLines: 1, align: 'left', upper: false, key: 'sayi', name: 'Sayı' }),
        K.head('{baslik}', [W * 0.06, H * 0.58, W * 0.88, H * 0.14], { size: 64, maxLines: 2, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.06, H * 0.73, W * 0.88, H * 0.08], { size: 32, maxLines: 2, align: 'left', key: 'alt', name: 'Açıklama' }),
        K.foot('split'));
    },
  }),

  // 17) Ofis kutlaması: eğik çerçevede ekip fotoğrafı, konfeti
  T('ko3-ofis-kutlama', {
    label: 'Ofis kutlaması (ekip fotoğrafı)', desc: 'Eğik beyaz çerçevede ekip fotoğrafı, konfeti, mesaj', photos: 1,
    fields: [stilF('Altın'), F('ust', 'El yazısı', 'Birlikte daha güçlüyüz'), F('baslik', 'Başlık', '10. YILIMIZ'), F('alt', 'Mesaj', 'Bu yolculukta yanımızda olan herkese teşekkürler', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.8, ph = Math.min(H * 0.42, pw * 0.7);
      return out(K.bg('spot', { y: 0.45 }), K.bg('dots', { n: 50 }).slice(1),
        K.script('{ust}', [W * 0.06, H * 0.03, W * 0.88, H * 0.08], { size: 70, key: 'ust', name: 'El yazısı' }),
        K.head('{baslik}', [W * 0.06, H * 0.11, W * 0.88, H * 0.11], { size: 110, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        cardPhoto(k, u, 'foto1', [(W - pw) / 2, H * 0.27, pw, ph], -3, 'Ekip fotoğrafı'),
        K.text('{alt}', [W * 0.1, H * 0.33 + ph + H * 0.04, W * 0.8, H * 0.08], { size: 32, maxLines: 2, key: 'alt', name: 'Mesaj' }),
        K.foot('center', { h: 56 }));
    },
  }),

  // 18) SSS: üç soru kartı
  T('ko3-sss', {
    label: 'Sık sorulanlar (3 kart)', desc: 'Üç soru-cevap kartı alt alta, numaralı',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'SIK SORULANLAR'),
      F('s1', '1. soru', 'Komisyon ne kadar?'), F('c1', '1. cevap', 'Yasal oran %2 + KDV, satış olmazsa ücret yok.'),
      F('s2', '2. soru', 'Ne kadar sürede satılır?'), F('c2', '2. cevap', 'Doğru fiyatla ortalama 45 gün.'),
      F('s3', '3. soru', 'Değerleme ücretli mi?'), F('c3', '3. cevap', 'Hayır, tamamen ücretsiz.'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, ch = H * 0.17, d = Math.min(W * 0.13, H * 0.08);
      return out(K.bg('diag', { pts: [[0, 0], [1, 0], [1, 0.12], [0, 0.22]], fill: 'secondary@0.25' }),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.88, H * 0.09], { size: 84, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        [1, 2, 3].map(i => {
          const y = H * 0.17 + (i - 1) * (ch + H * 0.02);
          return [K.lk.panel(k.rect([W * 0.05, y, W * 0.9, ch], { fill: 'light@0.08', radius: 22 * u, name: i + '. kart' })),
            K.lk.accent(k.rect([W * 0.05, y, W * 0.12, ch], { fill: 'secondary', radius: 22 * u, name: i + '. numara zemini' })),
            K.plain(String(i), [W * 0.05, y, W * 0.12, ch], { font: 'heading', w: 900, size: 64, color: 'on:secondary', name: i + '. numara' }),
            K.plain(`{s${i}}`, [W * 0.2, y + ch * 0.1, W * 0.72, ch * 0.34], { font: 'heading', w: 800, size: 32, maxLines: 1, align: 'left', key: 's' + i, name: i + '. soru' }),
            K.plain(`{c${i}}`, [W * 0.2, y + ch * 0.46, W * 0.72, ch * 0.44], { size: 24, w: 500, maxLines: 2, align: 'left', color: 'light@0.85', key: 'c' + i, name: i + '. cevap' })];
        }),
        K.person('kisi', [W * 0.06, H * 0.77, d, d], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.09 + d, H * 0.765, W * 0.5, d * 1.05], { align: 'left', size: 30 }),
        K.foot('band', { h: 50 }));
    },
  }),

  // 19) Yıl özeti: 2×2 renkli sayı kutuları
  T('ko3-yil-ozeti', {
    label: 'Yıl özeti (4 sayı kutusu)', desc: 'Dev yıl, 2×2 farklı tonlu sayı kutuları',
    fields: [stilF('Neon'), F('yil', 'Yıl', '2026'), F('baslik', 'Başlık', 'YILINI ÖZETLİYORUZ'),
      F('s1', '1. sayı', '148'), F('s1a', '1. açıklama', 'satış'), F('s2', '2. sayı', '96'), F('s2a', '2. açıklama', 'kiralama'),
      F('s3', '3. sayı', '2.400'), F('s3a', '3. açıklama', 'görüşme'), F('s4', '4. sayı', '%98'), F('s4a', '4. açıklama', 'memnuniyet')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.43, ch = H * 0.2, y0 = H * 0.32, fills = ['secondary', 'primary@0.9', 'light@0.12', 'secondary@0.5'];
      return out(K.bg('spot', { y: 0.15 }),
        K.head('{yil}', [W * 0.04, H * 0.02, W * 0.92, H * 0.18], { size: 240, maxLines: 1, upper: false, key: 'yil', name: 'Yıl' }),
        K.text('{baslik}', [W * 0.06, H * 0.21, W * 0.88, H * 0.06], { size: 40, upper: true, tr: 200, color: 'secondary^dark', key: 'baslik', name: 'Başlık' }),
        [1, 2, 3, 4].map(i => {
          const x = W * 0.05 + ((i - 1) % 2) * (cw + W * 0.04), y = y0 + Math.floor((i - 1) / 2) * (ch + H * 0.025);
          const box = k.rect([x, y, cw, ch], { fill: fills[i - 1], radius: 26 * u, name: i + '. kutu' });
          const on = i === 1 ? 'on:secondary' : 'light';
          return [i === 1 ? K.lk.accent(box) : K.lk.panel(box),
            K.plain(`{s${i}}`, [x, y + ch * 0.12, cw, ch * 0.5], { font: 'heading', w: 900, size: 100, color: on, key: 's' + i, name: i + '. sayı' }),
            K.plain(`{s${i}a}`, [x, y + ch * 0.64, cw, ch * 0.24], { size: 28, w: 700, upper: true, tr: 100, color: on, key: `s${i}a`, name: i + '. açıklama' })];
        }),
        K.foot('band', { h: 56 }));
    },
  }),

  // 20) Mevsim ipucu: kar ikonu, kontrol maddeleri
  T('ko3-mevsim-ipucu', {
    label: 'Mevsim ipucu (ev bakımı)', desc: 'Büyük mevsim ikonu, dört bakım maddesi, danışman',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'KIŞA HAZIR MISINIZ?'), F('m1', '1. madde', 'Kombi bakımını yaptırın'), F('m2', '2. madde', 'Pencere yalıtımını kontrol edin'), F('m3', '3. madde', 'Su borularını koruyun'), F('m4', '4. madde', 'Çatı ve oluklara bakın'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.3, H * 0.2), ic = ['kombi', 'cam', 'musluk', 'ev-cati'], d = Math.min(W * 0.13, H * 0.08);
      return out(K.bg('grad', { angle: 200 }), K.bg('dots', { n: 40 }).slice(1),
        K.lk.accent(K.icon('kar', [W * 0.94 - s, H * 0.03, s, s], { name: 'Kar tanesi' })),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.9 - s, H * 0.18], { size: 80, maxLines: 3, align: 'left', key: 'baslik', name: 'Başlık' }),
        [1, 2, 3, 4].map(i => {
          const y = H * 0.28 + (i - 1) * H * 0.105;
          return [K.lk.panel(k.rect([W * 0.06, y, W * 0.88, H * 0.085], { fill: 'light@0.1', radius: 20 * u, name: i + '. madde zemini' })),
            K.icon(ic[i - 1], [W * 0.09, y + H * 0.0175, H * 0.05, H * 0.05], { name: i + '. ikon' }),
            K.plain(`{m${i}}`, [W * 0.11 + H * 0.05, y, W * 0.8 - H * 0.05, H * 0.085], { size: 30, w: 700, maxLines: 2, align: 'left', key: 'm' + i, name: i + '. madde' })];
        }),
        K.person('kisi', [W * 0.06, H * 0.73, d, d], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.09 + d, H * 0.725, W * 0.6, d * 1.05], { align: 'left', size: 30 }),
        K.foot('split'));
    },
  }),

  // 21) Bölge karşılaştırma: yatay çubuklar
  T('ko3-bolge-cubuk', {
    label: 'Bölgelere göre artış (çubuk)', desc: 'Dört bölge, yatay çubuk ve yüzde, danışman',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'BÖLGELERE GÖRE DEĞER ARTIŞI'),
      F('b1', '1. bölge', 'Merkez'), F('y1', '1. yüzde', '%52'), F('b2', '2. bölge', 'Sahil'), F('y2', '2. yüzde', '%44'),
      F('b3', '3. bölge', 'Yeni yerleşim'), F('y3', '3. yüzde', '%38'), F('b4', '4. bölge', 'Köy evleri'), F('y4', '4. yüzde', '%27'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, lens = [0.62, 0.53, 0.45, 0.33], bh = H * 0.065, d = Math.min(W * 0.13, H * 0.08);
      return out(K.bg('grad', { angle: 120 }),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.88, H * 0.15], { size: 76, maxLines: 2, align: 'left', key: 'baslik', name: 'Başlık' }),
        [1, 2, 3, 4].map(i => {
          const y = H * 0.23 + (i - 1) * H * 0.125;
          const bar = k.rect([W * 0.06, y + H * 0.045, W * 0.7 * lens[i - 1] / 0.62, bh], { fill: i === 1 ? 'secondary' : 'light@0.25', radius: bh / 2, name: i + '. çubuk' });
          return [K.plain(`{b${i}}`, [W * 0.06, y, W * 0.6, H * 0.04], { size: 26, w: 700, align: 'left', key: 'b' + i, name: i + '. bölge' }),
            i === 1 ? K.lk.accent(bar) : bar,
            K.plain(`{y${i}}`, [W * 0.78, y + H * 0.04, W * 0.17, bh], { font: 'heading', w: 900, size: 44, align: 'right', color: i === 1 ? 'secondary^dark' : 'light', key: 'y' + i, name: i + '. yüzde' })];
        }),
        K.person('kisi', [W * 0.06, H * 0.76, d, d], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.09 + d, H * 0.755, W * 0.5, d * 1.05], { align: 'left', size: 30 }),
        K.foot('band', { h: 50 }));
    },
  }),

  // 22) Dev daire kişi: sağdan taşan büyük daire, solda metin
  T('ko3-dev-daire', {
    label: 'Danışman (taşan dev daire)', desc: 'Sağ kenardan taşan dev daire fotoğraf, solda başlık ve iletişim',
    fields: [stilF('Krom'), F('ust', 'Üst yazı', 'Güvenilir danışmanınız'), F('baslik', 'Başlık', 'DOĞRU EV, DOĞRU FİYAT'), personF(), F('alt', 'Kısa not', '15 yıllık bölge tecrübesi')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.9, H * 0.62);
      return out(K.bg('grad', { angle: 160 }),
        K.lk.accent(k.ellipse([W * 0.52 - 14 * u, H * 0.18 - 14 * u, d + 28 * u, d + 28 * u], { stroke: 'secondary', sw: 10 * u, name: 'Halka' })),
        K.person('kisi', [W * 0.52, H * 0.18, d, d], 'circle', { ring: false }),
        K.text('{ust}', [W * 0.06, H * 0.08, W * 0.5, H * 0.05], { size: 28, align: 'left', upper: true, tr: 150, color: 'secondary^dark', key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [W * 0.06, H * 0.14, W * 0.44, H * 0.3], { size: 80, maxLines: 4, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.06, H * 0.46, W * 0.42, H * 0.08], { size: 28, maxLines: 2, align: 'left', key: 'alt', name: 'Kısa not' }),
        K.plate('kisi', [W * 0.06, H * 0.58, W * 0.44, H * 0.1], { align: 'left', size: 40, phone: true }),
        K.foot('logo', { y: H * 0.88 }));
    },
  }),

  // 23) Çapraz çizgili zemin, ortada kesik kişi, üstte konturlu başlık
  T('ko3-capraz-zemin', {
    label: 'Danışman (çapraz şerit zemin)', desc: 'Çapraz renkli şeritler, ortada kesik kişi, altta ad kartı', cutout: true,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'SİZİN İÇİN BURADAYIM'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bt = H * 0.74;
      const bands = [0, 1, 2].map(i => { const b = k.rect([-W * 0.3, H * (0.18 + i * 0.16), W * 1.6, H * 0.08], { fill: i === 1 ? 'secondary@0.55' : 'light@0.07', name: (i + 1) + '. çapraz şerit' }); b.rot = -18; return b; });
      return out(K.bg('grad', { angle: 180 }), bands,
        K.head('{baslik}', [W * 0.06, H * 0.03, W * 0.88, H * 0.13], { size: 84, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        K.person('kisi', [W * 0.15, H * 0.17, W * 0.7, bt - H * 0.17]),
        K.lk.panel(k.rect([W * 0.08, bt, W * 0.84, H * 0.13], { fill: 'dark@0.88', radius: 26 * u, name: 'Ad kartı' })),
        K.plate('kisi', [W * 0.12, bt + H * 0.015, W * 0.76, H * 0.09], { size: 44 }),
        K.foot('split', { y: H * 0.9, h: 60 }));
    },
  }),

  // 24) Kişinin fotoğrafı tam ekran, üstünde alıntı
  T('ko3-tam-portre-alinti', {
    label: 'Tam ekran portre + söz', desc: 'Danışman fotoğrafı tüm sayfa, üstünde koyu geçiş ve sözü',
    fields: [stilF('Cam'), F('soz', 'Söz', 'Her anahtar teslimi benim için yeni bir hikâyenin başlangıcı.', { type: 'area' }), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx;
      return out(k.photo('kisi', [0, 0, W, H], { name: 'Kişi fotoğrafı' }),
        k.rect([0, H * 0.38, W, H * 0.62], { fill: 'dark@0', fill2: 'dark@0.92', angle: 180, name: 'Koyu geçiş' }),
        K.lk.accent(K.plain('“', [W * 0.06, H * 0.5, W * 0.2, H * 0.1], { font: 'heading', w: 900, size: 220, color: 'secondary', align: 'left', name: 'Tırnak' })),
        K.text('{soz}', [W * 0.06, H * 0.59, W * 0.88, H * 0.18], { size: 48, w: 600, maxLines: 4, lh: 1.25, align: 'left', key: 'soz', name: 'Söz' }),
        K.script('{kisi}', [W * 0.06, H * 0.78, W * 0.6, H * 0.06], { size: 56, align: 'left', name: 'İmza' }),
        K.text('{kisi.unvan}', [W * 0.06, H * 0.84, W * 0.6, H * 0.04], { size: 24, align: 'left', name: 'Unvan' }),
        k.logo([W * 0.62, H * 0.86, W * 0.32, H * 0.08], 'photo', { align: 'r' }));
    },
  }),

  // 25) Günün sözü: dev el yazısı, ince çizgiler
  T('ko3-gunun-sozu', {
    label: 'Günün sözü (yalnız yazı)', desc: 'Ortada büyük söz, ince ayraçlar, altta logo',
    fields: [stilF('Altın'), F('ust', 'Üst yazı', 'GÜNÜN SÖZÜ'), F('soz', 'Söz', 'Ev, kalbin dinlendiği yerdir.', { type: 'area' }), F('kim', 'Söyleyen', '— Atasözü')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx;
      return out(K.bg('spot', { y: 0.45 }),
        K.text('{ust}', [W * 0.1, H * 0.16, W * 0.8, H * 0.05], { size: 30, upper: true, tr: 300, color: 'secondary^dark', key: 'ust', name: 'Üst yazı' }),
        K.lk.accent(k.rect([W * 0.44, H * 0.23, W * 0.12, 3 * u], { fill: 'secondary', name: 'Üst ayraç' })),
        K.script('{soz}', [W * 0.08, H * 0.28, W * 0.84, H * 0.36], { size: 120, maxLines: 4, lh: 1.1, key: 'soz', name: 'Söz' }),
        K.lk.accent(k.rect([W * 0.44, H * 0.67, W * 0.12, 3 * u], { fill: 'secondary', name: 'Alt ayraç' })),
        K.text('{kim}', [W * 0.1, H * 0.7, W * 0.8, H * 0.05], { size: 30, w: 500, key: 'kim', name: 'Söyleyen' }),
        K.foot('center', { h: 60 }));
    },
  }),

  // 26) Haftanın açık ev programı: gün-saat-adres satırları
  T('ko3-hafta-programi', {
    label: 'Haftanın programı (3 satır)', desc: 'Takvim yaprağı gibi gün kutusu, saat ve adres satırları',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'BU HAFTA AÇIK EVLER'),
      F('g1', '1. gün', 'CMT'), F('d1', '1. bilgi', '11.00 · Merkez 3+1'), F('g2', '2. gün', 'PAZ'), F('d2', '2. bilgi', '14.00 · Sahil villa'), F('g3', '3. gün', 'PZT'), F('d3', '3. bilgi', '18.00 · Bahçeli ev'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, rh = H * 0.13, d = Math.min(W * 0.13, H * 0.08);
      return out(K.bg('grad', { angle: 150 }),
        K.lk.accent(K.icon('takvim', [W * 0.06, H * 0.04, H * 0.09, H * 0.09], { name: 'Takvim' })),
        K.head('{baslik}', [W * 0.08 + H * 0.09, H * 0.04, W * 0.86 - H * 0.09, H * 0.09], { size: 64, maxLines: 2, align: 'left', key: 'baslik', name: 'Başlık' }),
        [1, 2, 3].map(i => {
          const y = H * 0.2 + (i - 1) * (rh + H * 0.03);
          return [K.lk.panel(k.rect([W * 0.06, y, W * 0.88, rh], { fill: 'light@0.08', radius: 20 * u, name: i + '. satır' })),
            K.lk.accent(k.rect([W * 0.06, y, rh * 1.1, rh], { fill: 'secondary', radius: 20 * u, name: i + '. gün kutusu' })),
            K.plain(`{g${i}}`, [W * 0.06, y, rh * 1.1, rh], { font: 'heading', w: 900, size: 40, color: 'on:secondary', key: 'g' + i, name: i + '. gün' }),
            K.plain(`{d${i}}`, [W * 0.1 + rh * 1.1, y, W * 0.8 - rh * 1.1, rh], { size: 32, w: 700, maxLines: 2, align: 'left', key: 'd' + i, name: i + '. bilgi' })];
        }),
        K.person('kisi', [W * 0.06, H * 0.74, d, d], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.09 + d, H * 0.735, W * 0.6, d * 1.05], { align: 'left', size: 30 }),
        K.foot('split'));
    },
  }),

  // 27) Çekiliş: hediye, üç adım
  T('ko3-cekilis', {
    label: 'Çekiliş (3 adım)', desc: 'Dev hediye ikonu, katılım adımları, bitiş tarihi',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'ÇEKİLİŞ'), F('odul', 'Ödül', 'Ev temizliği hediye!'), F('a1', '1. adım', 'Sayfamızı takip et'), F('a2', '2. adım', 'Gönderiyi beğen'), F('a3', '3. adım', '2 arkadaşını etiketle'), F('tarih', 'Bitiş', 'Son katılım: 31 Ocak')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.3, H * 0.2);
      return out(K.bg('rays', { y: 0.2 }), K.bg('dots', { n: 40 }).slice(1),
        K.lk.accent(K.icon('hediye', [(W - s) / 2, H * 0.04, s, s], { name: 'Hediye' })),
        K.head('{baslik}', [W * 0.06, H * 0.06 + s, W * 0.88, H * 0.11], { size: 130, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.script('{odul}', [W * 0.06, H * 0.17 + s, W * 0.88, H * 0.07], { size: 60, key: 'odul', name: 'Ödül' }),
        [1, 2, 3].map(i => {
          const y = H * 0.27 + s + (i - 1) * H * 0.08;
          return [K.lk.accent(k.ellipse([W * 0.12, y, H * 0.06, H * 0.06], { fill: 'secondary', name: i + '. adım dairesi' })),
            K.plain(String(i), [W * 0.12, y, H * 0.06, H * 0.06], { font: 'heading', w: 900, size: 34, color: 'on:secondary', name: i + '. numara' }),
            K.plain(`{a${i}}`, [W * 0.14 + H * 0.06, y, W * 0.72 - H * 0.06, H * 0.06], { size: 32, w: 700, align: 'left', key: 'a' + i, name: i + '. adım' })];
        }),
        K.pill('{tarih}', [W * 0.2, H * 0.52 + s, W * 0.6, H * 0.055], { key: 'tarih', size: 26, upper: false }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 28) Anket: iki büyük seçenek düğmesi
  T('ko3-anket', {
    label: 'Anket (A mı B mi)', desc: 'Soru, iki büyük seçenek düğmesi, yorumlara davet',
    fields: [stilF('3D'), F('ust', 'Üst yazı', 'SİZCE?'), F('soru', 'Soru', 'Hangisinde yaşamak isterdiniz?'), F('a', 'A seçeneği', 'Şehir merkezi'), F('b', 'B seçeneği', 'Doğa içinde'), F('alt', 'Alt yazı', 'Cevabını yorumlara yaz')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = W * 0.4, bh = H * 0.24, y = H * 0.38;
      return out(K.bg('split', { vertical: true, at: 0.5, fill: 'secondary@0.18' }),
        K.text('{ust}', [W * 0.1, H * 0.06, W * 0.8, H * 0.06], { size: 40, upper: true, tr: 300, color: 'secondary^dark', key: 'ust', name: 'Üst yazı' }),
        K.head('{soru}', [W * 0.06, H * 0.13, W * 0.88, H * 0.2], { size: 80, maxLines: 3, upper: false, key: 'soru', name: 'Soru' }),
        [['a', 'A', W * 0.06, 'kure'], ['b', 'B', W * 0.54, 'agac']].map(([key, L, x, ic]) => [
          K.lk.panel(k.rect([x, y, bw, bh], { fill: key === 'a' ? 'light@0.1' : 'secondary@0.35', radius: 30 * u, name: L + ' kutusu' })),
          K.plain(L, [x, y + bh * 0.04, bw, bh * 0.36], { font: 'heading', w: 900, size: 110, color: 'secondary^dark', name: L + ' harfi' }),
          K.icon(ic, [x + bw / 2 - bh * 0.1, y + bh * 0.42, bh * 0.2, bh * 0.2], { name: L + ' ikonu' }),
          K.plain(`{${key}}`, [x + bw * 0.06, y + bh * 0.66, bw * 0.88, bh * 0.28], { font: 'heading', w: 800, size: 34, maxLines: 2, key, name: L + ' seçeneği' })]),
        K.script('{alt}', [W * 0.06, y + bh + H * 0.04, W * 0.88, H * 0.07], { size: 54, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 29) Portföy sayacı: ikon sırası
  T('ko3-portfoy-sayac', {
    label: 'Portföy sayacı (ikon sırası)', desc: 'Dev sayı, iki sıra ev ikonu, kategori yazısı',
    fields: [stilF('Krom'), F('sayi', 'Sayı', '300+'), F('baslik', 'Başlık', 'AKTİF İLAN'), F('alt', 'Açıklama', 'Satılık, kiralık, arsa ve ticari', { type: 'area' }), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, s = W * 0.12, ics = ['ev', 'villa', 'bina', 'arsa', 'ev-cati', 'fabrika', 'ev', 'villa', 'bina', 'arsa'], d = Math.min(W * 0.13, H * 0.08);
      return out(K.bg('spot', { y: 0.3 }),
        K.head('{sayi}', [W * 0.04, H * 0.05, W * 0.92, H * 0.24], { size: 300, maxLines: 1, upper: false, key: 'sayi', name: 'Sayı' }),
        K.head('{baslik}', [W * 0.06, H * 0.3, W * 0.88, H * 0.09], { size: 90, maxLines: 1, tr: 120, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.1, H * 0.4, W * 0.8, H * 0.08], { size: 32, maxLines: 2, key: 'alt', name: 'Açıklama' }),
        ics.map((ic, i) => K.icon(ic, [W * 0.07 + (i % 5) * W * 0.18, H * 0.51 + Math.floor(i / 5) * (s + H * 0.02), s, s], { fill: i % 3 ? 'light@0.6' : 'secondary', name: (i + 1) + '. ikon' })),
        K.person('kisi', [W * 0.06, H * 0.76, d, d], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.09 + d, H * 0.755, W * 0.5, d * 1.05], { align: 'left', size: 30 }),
        K.foot('band', { h: 50 }));
    },
  }),

  // 30) Dikey şerit ekip: üç uzun yuvarlak köşeli fotoğraf
  T('ko3-serit-ekip', {
    label: 'Ekip (uzun dikey şeritler)', desc: 'Üç kişi uzun dikey kartlarda, adlar kartın altında',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'UZMAN KADROMUZ'), ...people(3)],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, g = W * 0.03, cw = (W * 0.9 - 2 * g) / 3, y = H * 0.16, ch = H * 0.6;
      return out(K.bg('grad', { angle: 170 }),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.88, H * 0.09], { size: 84, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        [0, 1, 2].map(i => {
          const x = W * 0.05 + i * (cw + g), yy = y + (i === 1 ? -H * 0.02 : H * 0.02);
          return [k.photo(slot(i), [x, yy, cw, ch], { radius: cw / 2, name: (i + 1) + '. kişi fotoğrafı' }),
            K.lk.panel(k.rect([x, yy + ch - H * 0.1, cw, H * 0.1], { fill: 'dark@0.75', radius: 18 * u, name: (i + 1) + '. ad zemini' })),
            K.plain(`{${slot(i)}}`, [x + 6 * u, yy + ch - H * 0.095, cw - 12 * u, H * 0.05], { font: 'heading', w: 800, size: 24, maxLines: 2, name: (i + 1) + '. kişi adı' }),
            K.plain(`{${slot(i)}.unvan}`, [x + 6 * u, yy + ch - H * 0.045, cw - 12 * u, H * 0.035], { size: 15, maxLines: 1, color: 'secondary^dark', name: (i + 1) + '. unvan' })];
        }),
        K.foot('split', { y: H * 0.86 }));
    },
  }),

  // 31) Dev ad: kişinin adı genişliği doldurur, kişi önde
  T('ko3-dev-ad', {
    label: 'Hoş geldin (dev ad arkada)', desc: 'Kişinin adı dev yazıyla arkada, kişi önde, el yazısı', cutout: true,
    fields: [stilF('Neon'), F('ust', 'El yazısı', 'Aramıza hoş geldin'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, bt = K.bandTop;
      return out(K.bg('spot', { y: 0.4 }),
        K.script('{ust}', [W * 0.06, H * 0.03, W * 0.88, H * 0.08], { size: 76, key: 'ust', name: 'El yazısı' }),
        K.head('{kisi}', [W * 0.02, H * 0.12, W * 0.96, H * 0.3], { size: 230, maxLines: 2, lh: 0.92, name: 'Dev ad' }),
        K.person('kisi', [W * 0.18, H * 0.22, W * 0.64, bt - H * 0.22]),
        K.lk.panel(k.rect([W * 0.2, bt - H * 0.09, W * 0.6, H * 0.07], { fill: 'dark@0.85', radius: H * 0.035, name: 'Unvan zemini' })),
        K.plain('{kisi.unvan}', [W * 0.22, bt - H * 0.09, W * 0.56, H * 0.07], { size: 28, w: 700, maxLines: 1, name: 'Unvan' }),
        K.foot('band'));
    },
  }),

  // 32) Yaka kartı: iple asılı kimlik kartı
  T('ko3-yaka-karti', {
    label: 'Yaka kartı (yeni ekip üyesi)', desc: 'İple asılı kimlik kartı: fotoğraf, ad, unvan',
    fields: [stilF('Cam'), F('ust', 'Başlık', 'EKİBİMİZİN YENİ ÜYESİ'), personF(), F('alt', 'Kart altı', 'Gayrimenkul Ekibi')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = Math.min(W * 0.62, H * 0.42), ch = cw * 1.32, x = (W - cw) / 2, y = H * 0.22, d = cw * 0.52;
      return out(K.bg('spot', { y: 0.5 }),
        K.head('{ust}', [W * 0.06, H * 0.03, W * 0.88, H * 0.08], { size: 64, maxLines: 1, key: 'ust', name: 'Başlık' }),
        K.lk.accent(k.poly([[0.3, 0], [0.42, 0], [0.5, 1], [0.58, 0], [0.7, 0], [0.56, 1], [0.44, 1]], [x + cw * 0.2, H * 0.1, cw * 0.6, y - H * 0.1 + 10 * u], { fill: 'secondary', name: 'Askı ipi' })),
        K.lk.panel(k.rect([x, y, cw, ch], { fill: 'light', radius: 30 * u, name: 'Kart' })),
        k.rect([x + cw * 0.4, y + ch * 0.03, cw * 0.2, ch * 0.025], { fill: 'dark@0.25', radius: ch * 0.0125, name: 'Kart deliği' }),
        K.lk.accent(k.rect([x, y + ch * 0.86, cw, ch * 0.14], { fill: 'secondary', radius: 30 * u, name: 'Kart alt bandı' })),
        k.photo('kisi', [x + (cw - d) / 2, y + ch * 0.1, d, d], { radius: d / 2, name: 'Kişi fotoğrafı' }),
        K.plain('{kisi}', [x + cw * 0.06, y + ch * 0.1 + d + ch * 0.03, cw * 0.88, ch * 0.1], { font: 'heading', w: 900, size: 42, maxLines: 1, color: 'on:light', name: 'Ad soyad' }),
        K.plain('{kisi.unvan}', [x + cw * 0.06, y + ch * 0.1 + d + ch * 0.13, cw * 0.88, ch * 0.06], { size: 22, w: 600, maxLines: 1, color: 'primary', name: 'Unvan' }),
        K.plain('{alt}', [x, y + ch * 0.86, cw, ch * 0.14], { font: 'heading', w: 800, size: 24, tr: 100, upper: true, color: 'on:secondary', key: 'alt', name: 'Kart altı' }),
        K.foot('split'));
    },
  }),

  // 33) İlk ev tebriği: kalp + ev ikonu kompozisyonu
  T('ko3-ilk-ev', {
    label: 'İlk evinize hoş geldiniz', desc: 'Kalp içinde ev ikonu, tebrik, alıcı adları, danışman',
    fields: [stilF('Altın'), F('ust', 'El yazısı', 'İlk evinize'), F('baslik', 'Başlık', 'HOŞ GELDİNİZ'), F('aile', 'Alıcı adları', 'Elif & Kerem'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, s = Math.min(W * 0.44, H * 0.3), d = Math.min(W * 0.14, H * 0.09);
      return out(K.bg('spot', { y: 0.3 }), K.bg('dots', { n: 30 }).slice(1),
        K.lk.accent(K.icon('kalp', [(W - s) / 2, H * 0.05, s, s], { name: 'Kalp' })),
        K.icon('ev', [(W - s * 0.42) / 2, H * 0.05 + s * 0.24, s * 0.42, s * 0.42], { fill: 'on:secondary', name: 'Ev' }),
        K.script('{ust}', [W * 0.06, H * 0.08 + s, W * 0.88, H * 0.08], { size: 76, key: 'ust', name: 'El yazısı' }),
        K.head('{baslik}', [W * 0.06, H * 0.16 + s, W * 0.88, H * 0.1], { size: 110, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.pill('{aile}', [W * 0.22, H * 0.28 + s, W * 0.56, H * 0.06], { key: 'aile', size: 32, upper: false }),
        K.person('kisi', [W * 0.06, H * 0.79, d, d], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.09 + d, H * 0.785, W * 0.5, d * 1.05], { align: 'left', size: 30 }),
        k.logo([W * 0.64, H * 0.795, W * 0.3, d * 0.85], 'photo', { align: 'r' }));
    },
  }),

  // 34) Faiz/vade tablosu: başlık satırlı tablo
  T('ko3-vade-tablo', {
    label: 'Vade tablosu', desc: 'Başlık satırlı üç sütunlu tablo: vade, aylık taksit, toplam',
    fields: [stilF('Krom'), F('baslik', 'Başlık', '1.000.000 ₺ KREDİDE TAKSİTLER'), F('n', 'Not', 'Oranlar bilgi amaçlıdır, bankaya göre değişir'),
      F('r1a', '1. vade', '60 ay'), F('r1b', '1. taksit', '34.100 ₺'), F('r1c', '1. toplam', '2,04 M ₺'), F('r2a', '2. vade', '120 ay'), F('r2b', '2. taksit', '28.900 ₺'), F('r2c', '2. toplam', '3,47 M ₺'), F('r3a', '3. vade', '180 ay'), F('r3b', '3. taksit', '27.700 ₺'), F('r3c', '3. toplam', '4,98 M ₺'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, x = W * 0.05, tw = W * 0.9, rh = H * 0.09, y0 = H * 0.24, cols = [0, 0.3, 0.65], cw = [0.3, 0.35, 0.35], d = Math.min(W * 0.13, H * 0.08);
      const cell = (b, i, c, y, head) => K.plain(b, [x + tw * cols[c] + 10 * u, y, tw * cw[c] - 20 * u, rh], { font: head ? 'heading' : 'body', w: head ? 800 : 700, size: head ? 24 : 30, upper: !!head, color: head ? 'on:secondary' : c === 1 ? 'secondary^dark' : 'light', name: head ? `${i}. başlık` : `${i}. satır ${c + 1}. sütun` });
      return out(K.bg('grad', { angle: 110 }),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.88, H * 0.16], { size: 64, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([x, y0, tw, rh], { fill: 'secondary', radius: 16 * u, name: 'Başlık satırı' })),
        ['Vade', 'Aylık taksit', 'Toplam'].map((t, c) => cell(t, c + 1, c, y0, true)),
        [1, 2, 3].map(i => {
          const y = y0 + i * (rh + H * 0.01);
          return [K.lk.panel(k.rect([x, y, tw, rh], { fill: i % 2 ? 'light@0.08' : 'light@0.14', radius: 16 * u, name: i + '. satır zemini' })),
            [0, 1, 2].map(c => cell(`{r${i}${'abc'[c]}}`, i, c, y, false))];
        }),
        K.text('{n}', [W * 0.06, y0 + 4 * (rh + H * 0.01) + H * 0.01, W * 0.88, H * 0.05], { size: 22, w: 500, color: 'light@0.75', key: 'n', name: 'Not' }),
        K.person('kisi', [W * 0.06, H * 0.76, d, d], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.09 + d, H * 0.755, W * 0.5, d * 1.05], { align: 'left', size: 30 }),
        K.foot('band', { h: 50 }));
    },
  }),

  // 35) Tapu rehberi: belge listesi
  T('ko3-tapu-rehberi', {
    label: 'Tapu rehberi (gerekli belgeler)', desc: 'Tapu ikonu, beş belge maddesi, danışman', cutout: true,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'TAPUYA GİDERKEN YANINIZA ALIN'),
      F('m1', '1. belge', 'Kimlik kartı'), F('m2', '2. belge', 'Vesikalık fotoğraf'), F('m3', '3. belge', 'DASK poliçesi'), F('m4', '4. belge', 'Belediye değer yazısı'), F('m5', '5. belge', 'Harç dekontu'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bt = K.bandTop;
      return out(K.bg('diag', { pts: [[0.55, 0], [1, 0], [1, 1], [0.75, 1]], fill: 'secondary@0.18' }),
        K.lk.accent(K.icon('tapu', [W * 0.06, H * 0.04, H * 0.1, H * 0.1], { name: 'Tapu' })),
        K.head('{baslik}', [W * 0.06, H * 0.16, W * 0.56, H * 0.17], { size: 64, maxLines: 3, align: 'left', key: 'baslik', name: 'Başlık' }),
        [1, 2, 3, 4, 5].map(i => {
          const y = H * 0.35 + (i - 1) * H * 0.07;
          return [K.icon('onay', [W * 0.06, y + H * 0.005, H * 0.045, H * 0.045], { name: i + '. işaret' }),
            K.plain(`{m${i}}`, [W * 0.08 + H * 0.045, y, W * 0.48 - H * 0.045, H * 0.055], { size: 30, w: 700, align: 'left', key: 'm' + i, name: i + '. belge' })];
        }),
        K.person('kisi', [W * 0.5, H * 0.2, W * 0.52, bt - H * 0.2]),
        K.plate('kisi', [W * 0.5, bt - H * 0.1, W * 0.46, H * 0.08], { band: 'dark@0.8', radius: 16 * u, size: 30 }),
        K.foot('band'));
    },
  }),

  // 36) Deprem güvenliği: kalkan ikonu, üç madde
  T('ko3-deprem', {
    label: 'Deprem güvenliği', desc: 'Kalkan ve deprem ikonu, üç numaralı madde, danışman',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'EV ALIRKEN DEPREM GÜVENLİĞİ'), F('m1', '1. madde', 'Yapı ruhsat tarihine bakın'), F('m2', '2. madde', 'Zemin etüdünü isteyin'), F('m3', '3. madde', 'Kolon ve kirişleri kontrol ettirin'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.28, H * 0.19), d = Math.min(W * 0.13, H * 0.08);
      return out(K.bg('split', { at: 0.62, fill: 'dark@0.35' }),
        K.lk.accent(K.icon('kalkan', [W * 0.06, H * 0.05, s, s], { name: 'Kalkan' })),
        K.icon('deprem', [W * 0.06 + s * 0.25, H * 0.05 + s * 0.22, s * 0.5, s * 0.5], { fill: 'on:secondary', name: 'Deprem' }),
        K.head('{baslik}', [W * 0.1 + s, H * 0.05, W * 0.84 - s, s], { size: 64, maxLines: 4, align: 'left', key: 'baslik', name: 'Başlık' }),
        [1, 2, 3].map(i => {
          const y = H * 0.1 + s + (i - 1) * H * 0.13;
          return [K.plain(String(i).padStart(2, '0'), [W * 0.06, y, W * 0.16, H * 0.1], { font: 'heading', w: 900, size: 76, color: 'secondary^dark', align: 'left', name: i + '. numara' }),
            K.lk.accent(k.rect([W * 0.23, y + H * 0.01, 4 * u, H * 0.08], { fill: 'secondary', name: i + '. çizgi' })),
            K.plain(`{m${i}}`, [W * 0.26, y, W * 0.68, H * 0.1], { size: 32, w: 700, maxLines: 2, align: 'left', key: 'm' + i, name: i + '. madde' })];
        }),
        K.person('kisi', [W * 0.06, H * 0.77, d, d], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.09 + d, H * 0.765, W * 0.5, d * 1.05], { align: 'left', size: 30 }),
        K.foot('band', { h: 50 }));
    },
  }),

  // 37) Kiracı / ev sahibi: üst-alt iki bant
  T('ko3-kiraci-ev-sahibi', {
    label: 'Kiracı / ev sahibi (iki bant)', desc: 'Üstte kiracı, altta ev sahibi maddeleri, yatay iki bant',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'KİRA SÖZLEŞMESİNDE KİM NE YAPAR?'),
      F('a', '1. başlık', 'KİRACI'), F('a1', '1. madde', 'Aidat ve faturaları öder, evi özenle kullanır', { type: 'area' }),
      F('b', '2. başlık', 'EV SAHİBİ'), F('b1', '2. madde', 'Büyük tamiratları ve emlak vergisini üstlenir', { type: 'area' }), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bh = H * 0.24, d = Math.min(W * 0.13, H * 0.08);
      return out(K.bg('grad', { angle: 160 }),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.88, H * 0.16], { size: 72, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        [['a', 'anahtar', H * 0.23, 'light@0.08'], ['b', 'ev', H * 0.23 + bh + H * 0.025, 'secondary@0.3']].map(([key, ic, y, fill]) => [
          K.lk.panel(k.rect([W * 0.05, y, W * 0.9, bh], { fill, radius: 26 * u, name: key + ' bandı' })),
          K.lk.accent(K.icon(ic, [W * 0.09, y + bh / 2 - H * 0.05, H * 0.1, H * 0.1], { name: key + ' ikonu' })),
          K.head(`{${key}}`, [W * 0.13 + H * 0.1, y + bh * 0.08, W * 0.78 - H * 0.1, bh * 0.3], { size: 50, maxLines: 1, align: 'left', key, name: key + ' başlığı' }),
          K.text(`{${key}1}`, [W * 0.13 + H * 0.1, y + bh * 0.42, W * 0.78 - H * 0.1, bh * 0.5], { size: 30, w: 500, maxLines: 3, align: 'left', key: key + '1', name: key + ' maddesi' })]),
        K.person('kisi', [W * 0.06, H * 0.77, d, d], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.09 + d, H * 0.765, W * 0.5, d * 1.05], { align: 'left', size: 30 }),
        K.foot('band', { h: 50 }));
    },
  }),

  // 38) Bayram: lale halkası
  T('ko3-lale-bayram', {
    label: 'Bayram (lale halkası)', desc: 'Lale ikonlarından halka, ortada kutlama, altta imza',
    fields: [stilF('Altın'), F('gun', 'Kutlama', 'Kurban Bayramınız Mübarek Olsun'), F('alt', 'Mesaj', 'Sevdiklerinizle huzurlu bir bayram dileriz'), F('imza', 'İmza', '{firma}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, R = Math.min(W * 0.4, H * 0.28), cx = W / 2, cy = H * 0.38, s = R * 0.26, n = 12;
      return out(K.bg('spot', { y: 0.38 }),
        Array.from({ length: n }, (_, i) => {
          const a = i * 2 * Math.PI / n - Math.PI / 2, L = K.icon('lale', [cx + R * Math.cos(a) - s / 2, cy + R * Math.sin(a) - s / 2, s, s], { fill: i % 2 ? 'secondary' : 'light@0.7', name: (i + 1) + '. lale' });
          L.rot = (a + Math.PI / 2) * 180 / Math.PI; return i % 2 ? K.lk.accent(L) : L;
        }),
        K.script('{gun}', [cx - R * 0.78, cy - R * 0.5, R * 1.56, R], { size: 84, maxLines: 3, lh: 1.05, key: 'gun', name: 'Kutlama' }),
        K.text('{alt}', [W * 0.1, cy + R + s + H * 0.03, W * 0.8, H * 0.06], { size: 30, w: 500, maxLines: 2, key: 'alt', name: 'Mesaj' }),
        K.plain('{imza}', [W * 0.1, cy + R + s + H * 0.1, W * 0.8, H * 0.04], { font: 'heading', w: 800, size: 28, upper: true, tr: 150, key: 'imza', name: 'İmza' }),
        K.foot('center', { h: 56 }));
    },
  }),

  // 39) Anneler/sevgi günü: daire fotoğraf etrafında kalpler
  T('ko3-kalpler', {
    label: 'Sevgi günü (kalpli çerçeve)', desc: 'Daire fotoğraf etrafında kalpler, el yazısı kutlama',
    fields: [stilF('Cam'), F('gun', 'Kutlama', 'Anneler Gününüz Kutlu Olsun'), F('alt', 'Mesaj', 'Sevginin en güzel hâline'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, d = Math.min(W * 0.46, H * 0.3), cx = W / 2, cy = H * 0.3, hs = [[-0.62, -0.35, 0.2], [0.6, -0.42, 0.16], [0.68, 0.3, 0.22], [-0.66, 0.4, 0.14], [0.05, -0.68, 0.12]];
      return out(K.bg('spot', { y: 0.3 }), K.bg('dots', { n: 24 }).slice(1),
        hs.map(([dx, dy, ss], i) => { const s = d * ss * 1.6, L = K.icon('kalp', [cx + dx * d - s / 2, cy + dy * d - s / 2, s, s], { fill: i % 2 ? 'secondary' : 'light@0.8', name: (i + 1) + '. kalp' }); L.rot = dx * 30; return K.lk.accent(L); }),
        K.person('kisi', [cx - d / 2, cy - d / 2, d, d], 'circle'),
        K.script('{gun}', [W * 0.06, cy + d / 2 + H * 0.06, W * 0.88, H * 0.16], { size: 96, maxLines: 2, lh: 1.05, key: 'gun', name: 'Kutlama' }),
        K.text('{alt}', [W * 0.1, cy + d / 2 + H * 0.23, W * 0.8, H * 0.05], { size: 30, w: 500, key: 'alt', name: 'Mesaj' }),
        K.plain('{kisi}', [W * 0.1, cy + d / 2 + H * 0.29, W * 0.8, H * 0.04], { font: 'heading', w: 800, size: 28, name: 'Ad soyad' }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 40) Özel gün: tam fotoğraf, ortada el yazısı, ince çerçeve
  T('ko3-ozelgun-foto', {
    label: 'Özel gün (tam fotoğraf)', desc: 'Tam sayfa fotoğraf, ortada el yazısı kutlama, ince çerçeve', photos: 1,
    fields: [stilF('Cam'), F('gun', 'Kutlama', 'Öğretmenler Gününüz Kutlu Olsun'), F('alt', 'Mesaj', 'Geleceği inşa eden ellere teşekkürler'), F('imza', 'İmza', 'Saygılarımızla')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx;
      return out(k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }),
        k.rect([0, 0, W, H], { fill: 'dark@0.5', name: 'Karartma' }),
        k.rect([W * 0.05, H * 0.04, W * 0.9, H * 0.92], { stroke: 'light@0.85', sw: 2 * u, name: 'İnce çerçeve' }),
        k.rect([0, H * 0.45, W, H * 0.55], { fill: 'dark@0', fill2: 'dark@0.75', angle: 180, name: 'Alt geçiş' }),
        K.script('{gun}', [W * 0.1, H * 0.5, W * 0.8, H * 0.2], { size: 96, maxLines: 2, lh: 1.05, align: 'left', key: 'gun', name: 'Kutlama' }),
        K.lk.accent(k.rect([W * 0.1, H * 0.715, W * 0.16, 3 * u], { fill: 'secondary', name: 'Ayraç' })),
        K.text('{alt}', [W * 0.1, H * 0.735, W * 0.8, H * 0.07], { size: 30, w: 500, maxLines: 2, align: 'left', key: 'alt', name: 'Mesaj' }),
        K.plain('{imza}', [W * 0.1, H * 0.86, W * 0.45, H * 0.05], { font: 'heading', w: 800, size: 24, upper: true, tr: 150, align: 'left', key: 'imza', name: 'İmza' }),
        k.logo([W * 0.58, H * 0.84, W * 0.32, H * 0.08], 'photo', { align: 'r' }));
    },
  }),
];
