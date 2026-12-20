// Şablon paketi 10 (0.49): 40 yeni düzen, "Dikkat çekici" grubunda (4. parti). Emlak ofisinin yanında dükkân ve
// hizmet işletmeleri için de: açılış, indirim, paket fiyatları, ürün vitrini, hakkımızda, değerlerimiz, şube,
// tatil duyurusu, dolandırıcı uyarısı, iş birliği, basında biz, güven rozetleri, yetki belgesi…
import { kit, SIZES, stilF, personF } from './tplkit.js';
import { makeFx } from './effects.js';

const T = (id, o) => ({ id, group: 'dikkat', sizes: SIZES, sectors: ['*'], photos: 0, ...o });
const F = (key, label, def, more = {}) => ({ key, label, def, ...more });
const people = n => Array.from({ length: n }, (_, i) => personF(i ? 'kisi' + (i + 1) : 'kisi', (i + 1) + '. kişi'));
const slot = i => (i ? 'kisi' + (i + 1) : 'kisi');
const out = (...a) => ({ bg: 'dark', layers: a.flat(4).filter(Boolean) });
// küçük danışman satırı (daire + ad/unvan + logo)
const signRow = (K, k, W, H, y, d) => [K.person('kisi', [W * 0.06, y, d, d], 'circle', { ring: false }), K.plate('kisi', [W * 0.09 + d, y - d * 0.025, W * 0.5, d * 1.05], { align: 'left', size: 30 }), k.logo([W * 0.64, y + d * 0.05, W * 0.3, d * 0.85], 'photo', { align: 'r' })];

export const PACK10 = [
  // 1) Açılış: kesilen kurdele, makas, tarih
  T('ko4-acilis', {
    label: 'Açılışa davet (kurdele)', desc: 'Ortadan kesilen kurdele, makas, açılış tarihi ve adres',
    fields: [stilF('Altın'), F('ust', 'El yazısı', 'Sizi de bekliyoruz'), F('baslik', 'Başlık', 'BÜYÜK AÇILIŞ'), F('tarih', 'Tarih ve saat', '15 Ocak Cumartesi · 14.00'), F('adres', 'Adres', '{adres|yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, ry = H * 0.42, rh = H * 0.08, ms = Math.min(W * 0.18, H * 0.12);
      const l = K.lk.accent(k.rect([-W * 0.05, ry, W * 0.5, rh], { fill: 'secondary', name: 'Kurdele (sol)' })); l.rot = 6;
      const r = K.lk.accent(k.rect([W * 0.55, ry, W * 0.5, rh], { fill: 'secondary', name: 'Kurdele (sağ)' })); r.rot = -6;
      return out(K.bg('rays', { y: 0.45 }), K.bg('dots', { n: 40 }).slice(1),
        K.script('{ust}', [W * 0.06, H * 0.05, W * 0.88, H * 0.08], { size: 70, key: 'ust', name: 'El yazısı' }),
        K.head('{baslik}', [W * 0.04, H * 0.14, W * 0.92, H * 0.2], { size: 150, maxLines: 2, lh: 0.95, key: 'baslik', name: 'Başlık' }),
        l, r, K.lk.accent(K.icon('makas', [(W - ms) / 2, ry + rh / 2 - ms / 2, ms, ms], { fill: 'light', name: 'Makas' })),
        K.lk.panel(k.rect([W * 0.12, H * 0.58, W * 0.76, H * 0.09], { fill: 'dark@0.6', radius: H * 0.045, name: 'Tarih zemini' })),
        K.plain('{tarih}', [W * 0.14, H * 0.58, W * 0.72, H * 0.09], { font: 'heading', w: 800, size: 36, key: 'tarih', name: 'Tarih ve saat' }),
        K.icon('konum', [W * 0.47, H * 0.695, W * 0.06, W * 0.06], { name: 'Konum ikonu' }),
        K.text('{adres}', [W * 0.1, H * 0.7 + W * 0.06, W * 0.8, H * 0.08], { size: 28, maxLines: 2, key: 'adres', name: 'Adres' }),
        K.foot('center', { h: 60 }));
    },
  }),

  // 2) Dev yüzde indirim
  T('ko4-dev-indirim', {
    label: 'Dev indirim yüzdesi', desc: 'Sayfayı dolduran dev yüzde, çapraz bant, son gün', photos: 1,
    fields: [stilF('3D'), F('yuzde', 'Yüzde', '%50'), F('bant', 'Bant yazısı', 'SEZON SONU İNDİRİMİ'), F('alt', 'Açıklama', 'Seçili ürünlerde, stoklarla sınırlı'), F('tarih', 'Son gün', 'Son gün: 31 Ocak')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx;
      const band = K.lk.accent(k.rect([-W * 0.1, H * 0.5, W * 1.2, H * 0.09], { fill: 'secondary', name: 'Çapraz bant' })); band.rot = -8;
      const bt = K.plain('{bant}', [-W * 0.1, H * 0.5, W * 1.2, H * 0.09], { font: 'heading', w: 900, size: 52, tr: 120, color: 'on:secondary', key: 'bant', name: 'Bant yazısı' }); bt.rot = -8;
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        k.photo('foto1', [W * 0.5, H * 0.6, W * 0.5, H * 0.4], { radius: 0, name: 'Ürün fotoğrafı' }),
        K.head('{yuzde}', [W * 0.0, H * 0.04, W, H * 0.42], { size: 520, maxLines: 1, upper: false, key: 'yuzde', name: 'Yüzde' }),
        band, bt,
        K.text('{alt}', [W * 0.06, H * 0.66, W * 0.42, H * 0.12], { size: 30, maxLines: 3, align: 'left', key: 'alt', name: 'Açıklama' }),
        K.pill('{tarih}', [W * 0.06, H * 0.8, W * 0.4, H * 0.055], { key: 'tarih', size: 24, upper: false }),
        k.logo([W * 0.06, H * 0.89, W * 0.34, H * 0.07], 'photo', { align: 'l' }));
    },
  }),

  // 3) Üç paket fiyat tablosu
  T('ko4-paketler', {
    label: 'Hizmet paketleri (3 fiyat)', desc: 'Üç sütun paket: ad, fiyat, üç madde; ortadaki öne çıkar',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'PAKETLERİMİZ'),
      F('p1', '1. paket', 'Temel'), F('f1', '1. fiyat', '1.500 ₺'), F('m1', '1. maddeler', 'Fotoğraf çekimi\nİlan yayını\nTelefon desteği', { type: 'area' }),
      F('p2', '2. paket', 'Profesyonel'), F('f2', '2. fiyat', '3.500 ₺'), F('m2', '2. maddeler', 'Video çekimi\nSosyal medya\nÖne çıkarma', { type: 'area' }),
      F('p3', '3. paket', 'Premium'), F('f3', '3. fiyat', '6.000 ₺'), F('m3', '3. maddeler', 'Drone çekimi\nReklam yönetimi\nÖzel danışman', { type: 'area' }), F('etiket', 'Öne çıkan etiketi', 'EN ÇOK TERCİH')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.29, g = W * 0.025, x0 = (W - 3 * cw - 2 * g) / 2, y = H * 0.2, ch = H * 0.58;
      return out(K.bg('spot', { y: 0.5 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 96, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        [1, 2, 3].map(i => {
          const x = x0 + (i - 1) * (cw + g), mid = i === 2, yy = mid ? y - H * 0.03 : y, hh = mid ? ch + H * 0.06 : ch;
          const box = k.rect([x, yy, cw, hh], { fill: mid ? 'secondary' : 'light@0.08', radius: 26 * u, name: i + '. paket kartı' });
          const on = mid ? 'on:secondary' : 'light';
          return [mid ? K.lk.accent(box) : K.lk.panel(box),
            mid ? K.pill('{etiket}', [x + cw * 0.08, yy - H * 0.025, cw * 0.84, H * 0.05], { key: 'etiket', size: 18, fill: 'dark' }) : null,
            K.plain(`{p${i}}`, [x, yy + H * 0.05, cw, H * 0.05], { font: 'heading', w: 800, size: 30, upper: true, tr: 80, color: on, key: 'p' + i, name: i + '. paket' }),
            K.plain(`{f${i}}`, [x + 6 * u, yy + H * 0.11, cw - 12 * u, H * 0.09], { font: 'heading', w: 900, size: 54, color: on, key: 'f' + i, name: i + '. fiyat' }),
            k.rect([x + cw * 0.2, yy + H * 0.215, cw * 0.6, 2 * u], { fill: mid ? 'on:secondary' : 'light@0.3', name: i + '. ayraç' }),
            K.plain(`{m${i}}`, [x + 8 * u, yy + H * 0.24, cw - 16 * u, hh - H * 0.28], { size: 22, w: 600, maxLines: 6, lh: 1.6, color: on, key: 'm' + i, name: i + '. maddeler' })];
        }),
        K.foot('split'));
    },
  }),

  // 4) Tek ürün vitrini: ortada ürün, ışık halkası, fiyat rozeti
  T('ko4-urun-vitrin', {
    label: 'Ürün vitrini (tek ürün)', desc: 'Ortada yuvarlak ürün fotoğrafı, ışık halkası, köşede fiyat rozeti', photos: 1,
    fields: [stilF('Neon'), F('etiket', 'Etiket', 'YENİ SEZON'), F('urun', 'Ürün adı', 'Deri Sırt Çantası'), F('fiyat', 'Fiyat', '1.250 ₺'), F('alt', 'Açıklama', 'El yapımı · Gerçek deri · 2 yıl garanti')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.68, H * 0.46), y = H * 0.16, r = d * 0.36;
      return out(K.bg('spot', { y: 0.38 }),
        K.pill('{etiket}', [W * 0.32, H * 0.05, W * 0.36, H * 0.05], { key: 'etiket', size: 24 }),
        K.lk.accent(k.ellipse([(W - d) / 2 - 16 * u, y - 16 * u, d + 32 * u, d + 32 * u], { stroke: 'secondary', sw: 6 * u, name: 'Işık halkası' })),
        k.photo('foto1', [(W - d) / 2, y, d, d], { radius: d / 2, name: 'Ürün fotoğrafı' }),
        K.lk.accent(k.star([(W + d) / 2 - r * 0.7, y + d - r * 0.9, r, r], { fill: 'secondary', points: 12, name: 'Fiyat rozeti' })),
        K.plain('{fiyat}', [(W + d) / 2 - r * 0.6, y + d - r * 0.6, r * 0.8, r * 0.4], { font: 'heading', w: 900, size: 40, color: 'on:secondary', key: 'fiyat', name: 'Fiyat' }),
        K.head('{urun}', [W * 0.06, y + d + H * 0.05, W * 0.88, H * 0.09], { size: 76, maxLines: 1, upper: false, key: 'urun', name: 'Ürün adı' }),
        K.text('{alt}', [W * 0.08, y + d + H * 0.14, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Açıklama' }),
        K.foot('split'));
    },
  }),

  // 5) Üç ürün: kartlar basamaklı
  T('ko4-uc-urun', {
    label: 'Üç ürün (basamaklı kartlar)', desc: 'Üç ürün kartı basamak gibi yükselir, adı ve fiyatı', photos: 3,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'ÇOK SATANLAR'), F('u1', '1. ürün', 'Kahve'), F('f1', '1. fiyat', '85 ₺'), F('u2', '2. ürün', 'Cheesecake'), F('f2', '2. fiyat', '140 ₺'), F('u3', '3. ürün', 'Limonata'), F('f3', '3. fiyat', '70 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.28, g = W * 0.04, x0 = (W - 3 * cw - 2 * g) / 2, ch = H * 0.36;
      return out(K.bg('diag', { pts: [[0, 0.8], [1, 0.45], [1, 1], [0, 1]], fill: 'secondary@0.25' }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 100, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        [1, 2, 3].map(i => {
          const x = x0 + (i - 1) * (cw + g), y = H * 0.44 - (i - 1) * H * 0.08;
          return [K.lk.panel(k.rect([x, y, cw, ch], { fill: 'light@0.1', radius: 24 * u, name: i + '. kart' })),
            k.photo('foto' + i, [x + cw * 0.06, y + cw * 0.06, cw * 0.88, ch * 0.6], { radius: 18 * u, name: i + '. ürün fotoğrafı' }),
            K.plain(`{u${i}}`, [x + 6 * u, y + ch * 0.68, cw - 12 * u, ch * 0.13], { font: 'heading', w: 700, size: 26, maxLines: 1, key: 'u' + i, name: i + '. ürün' }),
            K.plain(`{f${i}}`, [x + 6 * u, y + ch * 0.82, cw - 12 * u, ch * 0.14], { font: 'heading', w: 900, size: 34, color: 'secondary^dark', key: 'f' + i, name: i + '. fiyat' })];
        }),
        K.foot('band', { h: 56 }));
    },
  }),

  // 6) Dikey zaman çizelgesi: hikâyemiz
  T('ko4-hikayemiz', {
    label: 'Hikâyemiz (dikey zaman çizgisi)', desc: 'Dikey çizgi üzerinde dört yıl ve olay, kurucu fotoğrafı',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'HİKÂYEMİZ'), F('y1', '1. yıl', '2010'), F('o1', '1. olay', 'Küçük bir ofiste başladık'), F('y2', '2. yıl', '2015'), F('o2', '2. olay', 'İlk şubemizi açtık'),
      F('y3', '3. yıl', '2020'), F('o3', '3. olay', '1000. müşterimiz'), F('y4', '4. yıl', '2026'), F('o4', '4. olay', 'Bölgenin lider ofisi'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, lx = W * 0.2, d = Math.min(W * 0.26, H * 0.17);
      return out(K.bg('grad', { angle: 190 }),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.6, H * 0.1], { size: 96, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.person('kisi', [W * 0.94 - d, H * 0.03, d, d], 'circle'),
        K.lk.accent(k.rect([lx - 3 * u, H * 0.2, 6 * u, H * 0.6], { fill: 'secondary', name: 'Zaman çizgisi' })),
        [1, 2, 3, 4].map(i => {
          const y = H * 0.22 + (i - 1) * H * 0.15, dd = H * 0.035;
          return [K.lk.accent(k.ellipse([lx - dd / 2, y + H * 0.01, dd, dd], { fill: 'secondary', name: i + '. durak' })),
            K.plain(`{y${i}}`, [W * 0.02, y, lx - W * 0.05, H * 0.05], { font: 'heading', w: 900, size: 40, align: 'right', color: 'secondary^dark', key: 'y' + i, name: i + '. yıl' }),
            K.lk.panel(k.rect([lx + W * 0.05, y - H * 0.005, W * 0.7, H * 0.11], { fill: 'light@0.08', radius: 20 * u, name: i + '. kutu' })),
            K.plain(`{o${i}}`, [lx + W * 0.08, y - H * 0.005, W * 0.64, H * 0.11], { size: 30, w: 700, maxLines: 2, align: 'left', key: 'o' + i, name: i + '. olay' })];
        }),
        K.foot('split'));
    },
  }),

  // 7) Hakkımızda: fotoğraf yarım, metin yarım
  T('ko4-hakkimizda', {
    label: 'Hakkımızda (yarım fotoğraf)', desc: 'Üst yarıda fotoğraf, altta başlık, tanıtım metni ve üç sayı', photos: 1,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'BİZ KİMİZ?'), F('metin', 'Tanıtım', '15 yıldır bölgenin güvenilir adresiyiz. Doğru fiyat, şeffaf süreç ve güler yüzlü hizmetle yanınızdayız.', { type: 'area' }),
      F('s1', '1. sayı', '15'), F('s1a', '1. açıklama', 'yıl'), F('s2', '2. sayı', '12'), F('s2a', '2. açıklama', 'kişilik ekip'), F('s3', '3. sayı', '2.000+'), F('s3a', '3. açıklama', 'müşteri')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.88 / 3;
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        k.photo('foto1', [0, 0, W, H * 0.42], { name: 'Fotoğraf' }),
        k.poly([[0, 0.7], [1, 0], [1, 1], [0, 1]], [0, H * 0.34, W, H * 0.09], { fill: 'dark', name: 'Eğik kesim' }),
        K.head('{baslik}', [W * 0.06, H * 0.44, W * 0.88, H * 0.09], { size: 84, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.text('{metin}', [W * 0.06, H * 0.54, W * 0.88, H * 0.15], { size: 32, w: 500, maxLines: 4, lh: 1.35, align: 'left', key: 'metin', name: 'Tanıtım' }),
        [1, 2, 3].map(i => {
          const x = W * 0.06 + (i - 1) * cw;
          return [K.head(`{s${i}}`, [x, H * 0.71, cw, H * 0.08], { size: 76, maxLines: 1, upper: false, color: 'secondary', key: 's' + i, name: i + '. sayı' }),
            K.text(`{s${i}a}`, [x, H * 0.79, cw, H * 0.04], { size: 24, upper: true, tr: 100, key: `s${i}a`, name: i + '. açıklama' })];
        }),
        K.foot('logo', { y: H * 0.88 }));
    },
  }),

  // 8) Misyon / vizyon: iki büyük kart, ortada logo
  T('ko4-misyon-vizyon', {
    label: 'Misyon ve vizyon', desc: 'Üstte misyon, altta vizyon kartı, ortada yuvarlak logo',
    fields: [stilF('Altın'), F('a', '1. başlık', 'MİSYONUMUZ'), F('a1', '1. metin', 'Her ailenin doğru eve, doğru fiyata ve güvenle sahip olmasını sağlamak.', { type: 'area' }),
      F('b', '2. başlık', 'VİZYONUMUZ'), F('b1', '2. metin', 'Bölgenin en güvenilir ve en çok tavsiye edilen gayrimenkul markası olmak.', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, ch = H * 0.36, d = Math.min(W * 0.26, H * 0.17);
      return out(K.bg('spot', { y: 0.5 }),
        [['a', H * 0.06, 'pusula'], ['b', H * 0.58, 'goz']].map(([key, y, ic]) => [
          K.lk.panel(k.rect([W * 0.06, y, W * 0.88, ch], { fill: 'light@0.08', radius: 30 * u, name: key + ' kartı' })),
          K.lk.accent(K.icon(ic, [W * 0.1, y + H * 0.04, H * 0.07, H * 0.07], { name: key + ' ikonu' })),
          K.head(`{${key}}`, [W * 0.12 + H * 0.07, y + H * 0.04, W * 0.7 - H * 0.07, H * 0.07], { size: 56, maxLines: 1, align: 'left', key, name: key + ' başlığı' }),
          K.text(`{${key}1}`, [W * 0.1, y + H * 0.14, W * 0.8, ch - H * 0.17], { size: 34, w: 500, maxLines: 4, lh: 1.3, align: 'left', key: key + '1', name: key + ' metni' })]),
        K.lk.accent(k.ellipse([(W - d) / 2, H * 0.5 - d / 2, d, d], { fill: 'dark', stroke: 'secondary', sw: 6 * u, name: 'Logo dairesi' })),
        k.logo([(W - d * 0.7) / 2, H * 0.5 - d * 0.35, d * 0.7, d * 0.7], 'dark', { align: 'c' }));
    },
  }),

  // 9) Değerlerimiz: 4 kart, büyük harfler
  T('ko4-degerlerimiz', {
    label: 'Değerlerimiz (4 kart)', desc: 'Dört kart: büyük baş harf, değer adı, kısa açıklama',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'DEĞERLERİMİZ'), F('d1', '1. değer', 'Güven'), F('a1', '1. açıklama', 'Söz verdiğimizi yaparız'), F('d2', '2. değer', 'Şeffaflık'), F('a2', '2. açıklama', 'Gizli masraf yok'),
      F('d3', '3. değer', 'Hız'), F('a3', '3. açıklama', 'Zamanınıza saygı duyarız'), F('d4', '4. değer', 'Samimiyet'), F('a4', '4. açıklama', 'Size aileden biri gibi bakarız')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.3, H * 0.19);
      return out(K.bg('rays', { y: 0.5, n: 10 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 96, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        [1, 2, 3, 4].map(i => {
          const cx = W * ((i - 1) % 2 ? 0.72 : 0.28) + ((i - 1) < 2 ? 0 : 0), cy = H * ((i - 1) < 2 ? 0.27 : 0.55) + ((i - 1) % 2 ? H * 0.05 : 0);
          return [K.lk.accent(k.ellipse([cx - d / 2, cy - d / 2, d, d], { fill: i % 2 ? 'secondary' : 'primary', stroke: 'secondary', sw: 4 * u, name: i + '. daire' })),
            K.plain('0' + i, [cx - d / 2, cy - d * 0.42, d, d * 0.3], { font: 'heading', w: 800, size: 30, tr: 100, color: i % 2 ? 'on:secondary' : 'light@0.7', name: i + '. numara' }),
            K.plain(`{d${i}}`, [cx - d * 0.46, cy - d * 0.12, d * 0.92, d * 0.3], { font: 'heading', w: 900, size: 40, maxLines: 1, color: i % 2 ? 'on:secondary' : 'light', key: 'd' + i, name: i + '. değer' }),
            K.plain(`{a${i}}`, [cx - W * 0.2, cy + d / 2 + H * 0.01, W * 0.4, H * 0.06], { size: 24, w: 600, maxLines: 2, lh: 1.15, color: 'light@0.9', key: 'a' + i, name: i + '. açıklama' })];
        }),
        K.foot('split'));
    },
  }),

  // 10) Yeni şube: harita deseni, iğne, adres kartı
  T('ko4-yeni-sube', {
    label: 'Yeni şubemiz açıldı', desc: 'Kare harita deseni, büyük iğne, adres ve çalışma saati kartı',
    fields: [stilF('Neon'), F('etiket', 'Etiket', 'YENİ ŞUBE'), F('baslik', 'Şube adı', '{ilce} Şubemiz Açıldı'), F('adres', 'Adres', '{adres|yer}', { type: 'area' }), F('saat', 'Saat', 'Her gün 09.00 – 19.00')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.3, H * 0.2), grid = [];
      for (let i = 1; i < 8; i++) { grid.push(k.rect([0, H * 0.55 * i / 8, W, 2 * u], { fill: 'light@0.08', name: 'Harita çizgisi' }), k.rect([W * i / 8, 0, 2 * u, H * 0.55], { fill: 'light@0.08', name: 'Harita çizgisi' })); }
      const road = k.rect([-W * 0.1, H * 0.3, W * 1.2, H * 0.05], { fill: 'light@0.15', name: 'Yol' }); road.rot = -15;
      return out(k.rect([0, 0, W, H], { fill: 'dark', fill2: 'primary', angle: 180, name: 'Zemin' }), grid, road,
        K.lk.accent(K.icon('konum', [(W - s) / 2, H * 0.12, s, s], { name: 'İğne' })),
        K.pill('{etiket}', [W * 0.32, H * 0.5, W * 0.36, H * 0.055], { key: 'etiket', size: 26 }),
        K.head('{baslik}', [W * 0.06, H * 0.57, W * 0.88, H * 0.12], { size: 72, maxLines: 2, upper: false, key: 'baslik', name: 'Şube adı' }),
        K.text('{adres}', [W * 0.1, H * 0.7, W * 0.8, H * 0.08], { size: 28, maxLines: 2, key: 'adres', name: 'Adres' }),
        K.text('{saat}', [W * 0.1, H * 0.785, W * 0.8, H * 0.04], { size: 28, w: 700, color: 'secondary^dark', key: 'saat', name: 'Saat' }),
        K.foot('band', { h: 56 }));
    },
  }),

  // 11) Tatil duyurusu: kapalıyız tabelası
  T('ko4-kapaliyiz', {
    label: 'Tatil duyurusu (kapalı tabelası)', desc: 'İpe asılı KAPALI tabelası, tarihler, açılış günü',
    fields: [stilF('Cam'), F('tabela', 'Tabela', 'KAPALIYIZ'), F('neden', 'Neden', 'Bayram tatili'), F('tarih', 'Tarihler', '9 – 12 Nisan'), F('acilis', 'Açılış', '13 Nisan Pazartesi açığız')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, tw = W * 0.7, th = H * 0.22, tx = (W - tw) / 2, ty = H * 0.22;
      const rope = (dir) => { const len = tw * 0.42, R = k.rect([W * 0.5 - len / 2 + dir * len * 0.42, H * 0.18 - 2 * u, len, 4 * u], { fill: 'light@0.7', name: 'İp' }); R.rot = dir * 30; return R; };
      const l1 = rope(-1), l2 = rope(1);
      const sign = K.lk.panel(k.rect([tx, ty, tw, th], { fill: 'light', radius: 24 * u, name: 'Tabela' })); sign.rot = -3;
      const st = K.plain('{tabela}', [tx, ty + th * 0.15, tw, th * 0.7], { font: 'heading', w: 900, size: 110, color: '#d9343a', key: 'tabela', name: 'Tabela yazısı' }); st.rot = -3; st.roles.fill = null;
      return out(K.bg('grad', { angle: 160 }),
        K.lk.accent(k.ellipse([W * 0.5 - H * 0.015, H * 0.135, H * 0.03, H * 0.03], { fill: 'secondary', name: 'Çivi' })), l1, l2, sign, st,
        K.script('{neden}', [W * 0.06, H * 0.5, W * 0.88, H * 0.08], { size: 70, key: 'neden', name: 'Neden' }),
        K.head('{tarih}', [W * 0.06, H * 0.59, W * 0.88, H * 0.1], { size: 90, maxLines: 1, upper: false, key: 'tarih', name: 'Tarihler' }),
        K.pill('{acilis}', [W * 0.14, H * 0.72, W * 0.72, H * 0.06], { key: 'acilis', size: 28, upper: false }),
        K.foot('split'));
    },
  }),

  // 12) Dolandırıcılık uyarısı
  T('ko4-dikkat-uyari', {
    label: 'Dolandırıcılık uyarısı', desc: 'Kırmızı uyarı üçgeni, dikkat başlığı, üç madde, resmi iletişim',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'DİKKAT!'), F('alt', 'Alt başlık', 'Adımızı kullanan sahte ilanlar var'),
      F('m1', '1. madde', 'Kapora için asla IBAN göndermeyiz'), F('m2', '2. madde', 'Ev görmeden ödeme istemeyiz'), F('m3', '3. madde', 'Şüphelenirseniz bizi arayın'), F('resmi', 'Resmi hat', 'Tek resmi hattımız: {telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.32, H * 0.2);
      return out(K.bg('stripes'),
        k.rect([0, 0, W, H * 0.03], { fill: '#e8a425', name: 'Uyarı şeridi' }), k.rect([0, H * 0.97, W, H * 0.03], { fill: '#e8a425', name: 'Uyarı şeridi' }),
        K.icon('uyari', [(W - s) / 2, H * 0.06, s, s], { fill: '#e8a425', name: 'Uyarı üçgeni' }),
        K.head('{baslik}', [W * 0.06, H * 0.08 + s, W * 0.88, H * 0.11], { size: 130, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, H * 0.2 + s, W * 0.84, H * 0.06], { size: 38, w: 700, maxLines: 2, key: 'alt', name: 'Alt başlık' }),
        [1, 2, 3].map(i => {
          const y = H * 0.29 + s + (i - 1) * H * 0.075;
          return [K.icon('kilit', [W * 0.1, y, H * 0.045, H * 0.045], { fill: '#e8a425', name: i + '. ikon' }),
            K.plain(`{m${i}}`, [W * 0.12 + H * 0.045, y - H * 0.005, W * 0.78 - H * 0.045, H * 0.055], { size: 30, w: 700, align: 'left', key: 'm' + i, name: i + '. madde' })];
        }),
        K.pill('{resmi}', [W * 0.1, H * 0.54 + s, W * 0.8, H * 0.06], { key: 'resmi', size: 28, upper: false }),
        K.foot('logo', { y: H * 0.87 }));
    },
  }),

  // 13) İş birliği: iki daire (logo + ortak), artı işareti
  T('ko4-is-birligi', {
    label: 'İş birliği duyurusu', desc: 'İki büyük daire arasında artı, ortak adı, iş birliği açıklaması',
    fields: [stilF('Krom'), F('ust', 'Üst yazı', 'Yeni bir güç birliği'), F('ortak', 'Ortağın adı', 'Ege Yapı'), F('baslik', 'Başlık', 'İŞ BİRLİĞİMİZ BAŞLADI'), F('alt', 'Açıklama', 'Yeni projelerde birlikteyiz', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.36, H * 0.24), y = H * 0.18, ps = d * 0.4;
      return out(K.bg('spot', { y: 0.3 }),
        K.text('{ust}', [W * 0.1, H * 0.06, W * 0.8, H * 0.05], { size: 30, upper: true, tr: 200, color: 'secondary^dark', key: 'ust', name: 'Üst yazı' }),
        k.ellipse([W * 0.08, y, d, d], { fill: 'light', name: '1. daire' }),
        k.logo([W * 0.08 + d * 0.15, y + d * 0.3, d * 0.7, d * 0.4], 'light', { align: 'c' }),
        k.ellipse([W * 0.92 - d, y, d, d], { fill: 'light', name: '2. daire' }),
        K.plain('{ortak}', [W * 0.92 - d * 0.9, y + d * 0.3, d * 0.8, d * 0.4], { font: 'heading', w: 900, size: 44, maxLines: 2, color: 'on:light', key: 'ortak', name: 'Ortağın adı' }),
        K.lk.accent(k.ellipse([(W - ps) / 2, y + (d - ps) / 2, ps, ps], { fill: 'secondary', name: 'Artı dairesi' })),
        K.plain('+', [(W - ps) / 2, y + (d - ps) / 2, ps, ps], { font: 'heading', w: 900, size: 80, color: 'on:secondary', name: 'Artı' }),
        K.head('{baslik}', [W * 0.06, y + d + H * 0.06, W * 0.88, H * 0.14], { size: 80, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.1, y + d + H * 0.21, W * 0.8, H * 0.08], { size: 32, maxLines: 2, key: 'alt', name: 'Açıklama' }),
        K.foot('split'));
    },
  }),

  // 14) Basında biz: gazete kesiği
  T('ko4-basinda-biz', {
    label: 'Basında biz (gazete kesiği)', desc: 'Eğik gazete kesiği kartı: manşet, alıntı, yayın adı', photos: 1,
    fields: [stilF('Cam'), F('etiket', 'Etiket', 'BASINDA BİZ'), F('gazete', 'Yayın adı', 'Ege Gazetesi'), F('manset', 'Manşet', 'Bölgede konut talebi rekor kırdı'), F('alinti', 'Alıntı', '“Doğru fiyat her zaman alıcısını bulur.”', { type: 'area' }), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.8, ch = H * 0.56, cx = (W - cw) / 2, cy = H * 0.14, d = Math.min(W * 0.13, H * 0.08);
      const card = k.rect([cx, cy, cw, ch], { fill: '#f3efe6', name: 'Gazete kartı' }); card.roles.fill = null; card.rot = -3;
      card.effects = [makeFx('drop', { dx: 0, dy: Math.round(14 * u), blur: Math.round(30 * u), opacity: 50, color: '#000000' })];
      const R = (L, rot = -3) => { L.rot = rot; return L; };
      const ink = { color: '#1b1d22' };
      const g = K.plain('{gazete}', [cx + cw * 0.06, cy + ch * 0.04, cw * 0.88, ch * 0.1], { font: 'heading', w: 900, size: 44, ...ink, key: 'gazete', name: 'Yayın adı' }); g.roles.fill = null;
      const m = K.plain('{manset}', [cx + cw * 0.06, cy + ch * 0.17, cw * 0.88, ch * 0.2], { font: 'heading', w: 900, size: 50, maxLines: 2, align: 'left', ...ink, key: 'manset', name: 'Manşet' }); m.roles.fill = null;
      const q = K.plain('{alinti}', [cx + cw * 0.06, cy + ch * 0.8, cw * 0.88, ch * 0.16], { size: 26, w: 600, maxLines: 2, align: 'left', ...ink, key: 'alinti', name: 'Alıntı' }); q.roles.fill = null;
      return out(K.bg('grad', { angle: 140 }),
        K.pill('{etiket}', [W * 0.06, H * 0.04, W * 0.34, H * 0.05], { key: 'etiket', size: 24 }),
        card, R(k.rect([cx + cw * 0.06, cy + ch * 0.15, cw * 0.88, 3 * u], { fill: '#1b1d22', name: 'Gazete çizgisi' })),
        R(g), R(m), R(k.photo('foto1', [cx + cw * 0.06, cy + ch * 0.39, cw * 0.88, ch * 0.38], { name: 'Haber fotoğrafı' })), R(q),
        signRow(K, k, W, H, H * 0.8, d));
    },
  }),

  // 15) Güven rozetleri: dört rozet
  T('ko4-guven-rozetleri', {
    label: 'Neden biz? (4 güven rozeti)', desc: 'Dört yuvarlak rozet: ikon ve kısa söz, danışman',
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'NEDEN BİZ?'), F('r1', '1. rozet', 'Yetki belgeli'), F('r2', '2. rozet', 'Ücretsiz ekspertiz'), F('r3', '3. rozet', 'Hukuki destek'), F('r4', '4. rozet', '7/24 ulaşım'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.34, H * 0.2), ic = ['tik-rozet', 'ekspertiz', 'kalkan', 'saat'], dd = Math.min(W * 0.13, H * 0.08);
      return out(K.bg('rays', { y: 0.45 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 110, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        [1, 2, 3, 4].map(i => {
          const cx = W * (i % 2 ? 0.3 : 0.7), cy = H * (i < 3 ? 0.33 : 0.6);
          return [K.lk.accent(k.star([cx - d / 2, cy - d / 2, d, d], { fill: 'secondary', points: 16, name: i + '. rozet' })),
            k.ellipse([cx - d * 0.36, cy - d * 0.36, d * 0.72, d * 0.72], { fill: 'dark', name: i + '. rozet içi' }),
            K.icon(ic[i - 1], [cx - d * 0.14, cy - d * 0.26, d * 0.28, d * 0.28], { name: i + '. ikon' }),
            K.plain(`{r${i}}`, [cx - d * 0.32, cy + d * 0.04, d * 0.64, d * 0.26], { font: 'heading', w: 800, size: 22, maxLines: 2, key: 'r' + i, name: i + '. rozet yazısı' })];
        }),
        signRow(K, k, W, H, H * 0.8, dd));
    },
  }),

  // 16) Yetki belgesi: belge kartı + mühür
  T('ko4-yetki-belgesi', {
    label: 'Yetki belgeli ofis', desc: 'Belge kartı, mühür, belge numarası, güven mesajı',
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'YETKİ BELGELİ OFİS'), F('belge', 'Belge adı', 'Taşınmaz Ticareti Yetki Belgesi'), F('no', 'Belge no', 'Belge No: 0000000'), F('alt', 'Mesaj', 'Güvenle alın, güvenle satın'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.76, ch = H * 0.42, cx = (W - cw) / 2, cy = H * 0.18, m = Math.min(W * 0.26, H * 0.17), dd = Math.min(W * 0.13, H * 0.08);
      return out(K.bg('spot', { y: 0.4 }),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.88, H * 0.1], { size: 90, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.lk.panel(k.rect([cx, cy, cw, ch], { fill: 'light', radius: 18 * u, name: 'Belge' })),
        k.rect([cx + cw * 0.04, cy + ch * 0.05, cw * 0.92, ch * 0.9], { stroke: 'secondary', sw: 3 * u, radius: 10 * u, name: 'Belge iç çerçevesi' }),
        K.lk.accent(K.icon('tapu', [cx + cw * 0.42, cy + ch * 0.1, cw * 0.16, cw * 0.16], { name: 'Belge ikonu' })),
        K.plain('{belge}', [cx + cw * 0.08, cy + ch * 0.4, cw * 0.84, ch * 0.2], { font: 'heading', w: 900, size: 40, maxLines: 2, color: 'on:light', key: 'belge', name: 'Belge adı' }),
        K.plain('{no}', [cx + cw * 0.08, cy + ch * 0.62, cw * 0.84, ch * 0.1], { size: 24, w: 600, color: 'primary', key: 'no', name: 'Belge no' }),
        K.lk.accent(k.star([cx + cw - m * 0.7, cy + ch - m * 0.7, m, m], { fill: 'secondary', points: 20, name: 'Mühür' })),
        K.icon('tik-rozet', [cx + cw - m * 0.45, cy + ch - m * 0.45, m * 0.5, m * 0.5], { fill: 'on:secondary', name: 'Mühür işareti' }),
        K.script('{alt}', [W * 0.06, cy + ch + H * 0.06, W * 0.88, H * 0.08], { size: 66, key: 'alt', name: 'Mesaj' }),
        signRow(K, k, W, H, H * 0.82, dd));
    },
  }),

  // 17) Sayaç kartları: takipçi teşekkürü
  T('ko4-takipci', {
    label: 'Takipçi teşekkürü (sayaç)', desc: 'Dev takipçi sayısı, kalp, teşekkür, Instagram hesabı',
    fields: [stilF('Neon'), F('sayi', 'Sayı', '10B'), F('baslik', 'Başlık', 'TAKİPÇİ'), F('alt', 'Teşekkür', 'Bu ailenin parçası olduğunuz için teşekkürler!'), F('hesap', 'Hesap', '{instagram|firma}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, s = W * 0.12;
      return out(K.bg('spot', { y: 0.35 }), K.bg('dots', { n: 50 }).slice(1),
        [[0.1, 0.08, 1.2], [0.78, 0.12, 0.9], [0.84, 0.5, 1.1], [0.06, 0.55, 0.8]].map(([x, y, k2], i) => { const L = K.icon('kalp', [W * x, H * y, s * k2, s * k2], { fill: i % 2 ? 'secondary' : 'light@0.6', name: (i + 1) + '. kalp' }); L.rot = (i % 2 ? 15 : -15); return K.lk.accent(L); }),
        K.head('{sayi}', [W * 0.04, H * 0.2, W * 0.92, H * 0.3], { size: 380, maxLines: 1, upper: false, key: 'sayi', name: 'Sayı' }),
        K.head('{baslik}', [W * 0.06, H * 0.5, W * 0.88, H * 0.1], { size: 110, maxLines: 1, tr: 200, key: 'baslik', name: 'Başlık' }),
        K.script('{alt}', [W * 0.08, H * 0.62, W * 0.84, H * 0.12], { size: 60, maxLines: 2, key: 'alt', name: 'Teşekkür' }),
        K.pill('{hesap}', [W * 0.25, H * 0.77, W * 0.5, H * 0.06], { key: 'hesap', size: 28, upper: false }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 18) Kampanya kuponu: kesik çizgili kupon
  T('ko4-kupon', {
    label: 'İndirim kuponu', desc: 'Kesik çizgili kupon kartı, kod, makas, son tarih',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'SİZE ÖZEL KUPON'), F('indirim', 'İndirim', '%20'), F('aciklama', 'Açıklama', 'Tüm hizmetlerde geçerli'), F('kod', 'Kupon kodu', 'HOSGELDIN20'), F('tarih', 'Son tarih', 'Son gün: 28 Şubat')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.84, ch = H * 0.46, cx = (W - cw) / 2, cy = H * 0.2, sx = cx + cw * 0.66;
      const dash = []; for (let i = 0; i < 12; i++) dash.push(k.rect([sx - 2 * u, cy + ch * (0.04 + i * 0.08), 4 * u, ch * 0.045], { fill: 'dark@0.35', name: 'Kesik çizgi' }));
      return out(K.bg('stripes'), K.bg('spot', { y: 0.4 }).slice(1),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 90, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([cx, cy, cw, ch], { fill: 'secondary', radius: 28 * u, name: 'Kupon' })),
        k.ellipse([sx - H * 0.03, cy - H * 0.03, H * 0.06, H * 0.06], { fill: 'dark', name: 'Kupon çentiği' }), k.ellipse([sx - H * 0.03, cy + ch - H * 0.03, H * 0.06, H * 0.06], { fill: 'dark', name: 'Kupon çentiği' }),
        dash,
        K.plain('{indirim}', [cx + cw * 0.04, cy + ch * 0.1, cw * 0.58, ch * 0.5], { font: 'heading', w: 900, size: 200, color: 'on:secondary', key: 'indirim', name: 'İndirim' }),
        K.plain('{aciklama}', [cx + cw * 0.04, cy + ch * 0.62, cw * 0.58, ch * 0.14], { size: 28, w: 700, color: 'on:secondary', key: 'aciklama', name: 'Açıklama' }),
        K.plain('KOD', [sx + cw * 0.02, cy + ch * 0.22, cw * 0.3, ch * 0.1], { font: 'heading', w: 800, size: 26, tr: 200, color: 'on:secondary', name: 'Kod etiketi' }),
        K.plain('{kod}', [sx + cw * 0.02, cy + ch * 0.34, cw * 0.3, ch * 0.3], { font: 'heading', w: 900, size: 34, maxLines: 2, color: 'on:secondary', key: 'kod', name: 'Kupon kodu' }),
        K.icon('makas', [cx - W * 0.02, cy + ch + H * 0.01, H * 0.05, H * 0.05], { fill: 'light@0.8', name: 'Makas' }),
        K.pill('{tarih}', [W * 0.25, cy + ch + H * 0.06, W * 0.5, H * 0.055], { key: 'tarih', size: 26, upper: false }),
        K.foot('split'));
    },
  }),

  // 19) Haftanın fırsatı: büyük saat kumu
  T('ko4-son-saatler', {
    label: 'Son saatler (kum saati)', desc: 'Dev kum saati, kalan saat, fırsat ve çağrı', photos: 1,
    fields: [stilF('Neon'), F('ust', 'Üst yazı', 'Kaçırmayın'), F('kalan', 'Kalan süre', 'SON 24 SAAT'), F('firsat', 'Fırsat', 'Peşin alımda %10 indirim', { type: 'area' }), F('cta', 'Çağrı', 'Hemen arayın: {telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, s = Math.min(W * 0.36, H * 0.26);
      return out(K.bg('photo', { from: 0.0 }), k.rect([0, 0, W, H], { fill: 'dark@0.55', name: 'Karartma' }),
        K.script('{ust}', [W * 0.06, H * 0.05, W * 0.88, H * 0.08], { size: 70, key: 'ust', name: 'Üst yazı' }),
        K.lk.accent(K.icon('kum-saati', [(W - s) / 2, H * 0.15, s, s], { name: 'Kum saati' })),
        K.head('{kalan}', [W * 0.04, H * 0.17 + s, W * 0.92, H * 0.12], { size: 130, maxLines: 1, key: 'kalan', name: 'Kalan süre' }),
        K.text('{firsat}', [W * 0.08, H * 0.3 + s, W * 0.84, H * 0.1], { size: 40, w: 700, maxLines: 2, key: 'firsat', name: 'Fırsat' }),
        K.pill('{cta}', [W * 0.12, H * 0.42 + s, W * 0.76, H * 0.065], { key: 'cta', size: 30, upper: false }),
        K.foot('center', { h: 56 }));
    },
  }),

  // 20) Müşteri fotoğrafı: mutlu aile anahtarla (fotoğraf) + teşekkür kartı
  T('ko4-mutlu-musteri', {
    label: 'Mutlu müşterimiz (fotoğraf)', desc: 'Müşteri fotoğrafı köşeli çerçevede, teşekkür, danışman', photos: 1,
    fields: [stilF('Cam'), F('etiket', 'Etiket', 'MUTLU SON'), F('baslik', 'Başlık', 'Yılmaz ailesi yeni evine kavuştu'), F('alt', 'Teşekkür', 'Bize güvendiğiniz için teşekkürler'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.8, ph = Math.min(H * 0.46, pw * 0.85), px = (W - pw) / 2, py = H * 0.12, c = W * 0.1, d = Math.min(W * 0.13, H * 0.08);
      const corner = (x, y, rot, n) => { const L = K.lk.accent(k.poly([[0, 0], [1, 0], [1, 0.22], [0.22, 0.22], [0.22, 1], [0, 1]], [x, y, c, c], { fill: 'secondary', name: n })); L.rot = rot; return L; };
      return out(K.bg('spot', { y: 0.3 }),
        K.pill('{etiket}', [W * 0.34, H * 0.04, W * 0.32, H * 0.05], { key: 'etiket', size: 24 }),
        k.photo('foto1', [px, py, pw, ph], { name: 'Müşteri fotoğrafı' }),
        corner(px - c * 0.25, py - c * 0.25, 0, 'Köşe'), corner(px + pw - c * 0.75, py - c * 0.25, 90, 'Köşe'), corner(px + pw - c * 0.75, py + ph - c * 0.75, 180, 'Köşe'), corner(px - c * 0.25, py + ph - c * 0.75, 270, 'Köşe'),
        K.head('{baslik}', [W * 0.06, py + ph + H * 0.04, W * 0.88, H * 0.12], { size: 60, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.script('{alt}', [W * 0.06, py + ph + H * 0.16, W * 0.88, H * 0.06], { size: 50, key: 'alt', name: 'Teşekkür' }),
        signRow(K, k, W, H, H * 0.82, d));
    },
  }),

  // 21) Kara tahta menü: ahşap çerçeve, tebeşir yazı, ad / fiyat sütunu
  T('ko4-tahta-menu', {
    label: 'Kara tahta menü', desc: 'Ahşap çerçeveli kara tahta, el yazısı başlık, ürün ve fiyat sütunları',
    fields: [stilF('Cam'), F('ust', 'El yazısı', 'Günün menüsü'), F('menu', 'Menü (ad - fiyat)', 'Filtre kahve - 85\nLatte - 110\nCheesecake - 140\nSufle - 150\nEv limonatası - 70\nTost - 120', { type: 'area' }), F('not', 'Alt not', 'Paket servisimiz vardır')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, fx = W * 0.06, fy = H * 0.05, fw = W * 0.88, fh = H * 0.78, b = 26 * u;
      return out(k.rect([0, 0, W, H], { fill: '#3a2a1e', fill2: '#1d140d', angle: 160, name: 'Zemin' }),
        K.lk.panel(k.rect([fx, fy, fw, fh], { fill: '#8a5a32', radius: 18 * u, name: 'Ahşap çerçeve' })),
        k.rect([fx + b, fy + b, fw - 2 * b, fh - 2 * b], { fill: '#23302a', fill2: '#18211c', angle: 140, radius: 8 * u, name: 'Kara tahta' }),
        K.script('{ust}', [fx + b, fy + b + H * 0.02, fw - 2 * b, H * 0.1], { size: 90, color: 'light', key: 'ust', name: 'El yazısı' }),
        k.rect([W * 0.3, fy + b + H * 0.125, W * 0.4, 3 * u], { fill: 'light@0.5', name: 'Tebeşir çizgi' }),
        Array.from({ length: 6 }, (_, i) => { const rh = (fh - H * 0.24) / 6, y = fy + H * 0.19 + i * rh;
          return [K.plain(`{menu:ad${i}}`, [fx + b * 2, y, fw * 0.6, rh], { size: 34, w: 600, align: 'left', key: i ? undefined : 'menu', name: (i + 1) + '. ürün' }),
            k.rect([fx + b * 2, y + rh - 2 * u, fw - b * 4, 2 * u], { fill: 'light@0.12', name: 'Tebeşir ayraç' }),
            K.plain(`{menu:fiyat${i}}`, [fx + fw * 0.62, y, fw * 0.38 - b * 2, rh], { font: 'heading', size: 34, w: 800, align: 'right', color: 'secondary^dark', name: (i + 1) + '. fiyat' })]; }),
        K.text('{not}', [W * 0.06, fy + fh + H * 0.015, W * 0.5, H * 0.05], { size: 26, align: 'left', key: 'not', name: 'Alt not' }),
        k.logo([W * 0.6, fy + fh + H * 0.02, W * 0.34, H * 0.08], 'photo', { align: 'r' }));
    },
  }),

  // 22) Çalışma saatleri tablosu
  T('ko4-calisma-saatleri', {
    label: 'Çalışma saatleri (haftalık)', desc: 'Yedi günün saatleri, bugünü vurgulayan şerit, saat ikonu',
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'ÇALIŞMA SAATLERİMİZ'), F('saatler', 'Günler (gün: saat)', 'Pazartesi: 09.00 – 19.00\nSalı: 09.00 – 19.00\nÇarşamba: 09.00 – 19.00\nPerşembe: 09.00 – 19.00\nCuma: 09.00 – 19.00\nCumartesi: 10.00 – 17.00\nPazar: Kapalı', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.2, H * 0.12), y0 = H * 0.27, rh = H * 0.068;
      return out(K.bg('split', { vertical: true, at: 0.62 }),
        K.lk.accent(K.icon('saat', [W * 0.06, H * 0.05, s, s], { name: 'Saat ikonu' })),
        K.head('{baslik}', [W * 0.1 + s, H * 0.05, W * 0.84 - s, s], { size: 70, maxLines: 2, align: 'left', key: 'baslik', name: 'Başlık' }),
        Array.from({ length: 7 }, (_, i) => k.rect([W * 0.06, y0 + i * rh, W * 0.88, rh * 0.86], { fill: i % 2 ? 'light@0.04' : 'light@0.09', radius: 12 * u, name: (i + 1) + '. satır' })),
        Array.from({ length: 7 }, (_, i) => [
          K.plain(`{saatler:sol${i}}`, [W * 0.1, y0 + i * rh, W * 0.4, rh * 0.86], { font: 'heading', w: 800, size: 32, align: 'left', key: i ? undefined : 'saatler', name: (i + 1) + '. gün' }),
          K.plain(`{saatler:sag${i}}`, [W * 0.5, y0 + i * rh, W * 0.4, rh * 0.86], { size: 32, w: 600, align: 'right', name: (i + 1) + '. saat' })]),
        K.foot('split'));
    },
  }),

  // 23) Randevu: yırtılan takvim yaprağı
  T('ko4-randevu-takvim', {
    label: 'Randevu (takvim yaprağı)', desc: 'Büyük takvim yaprağı, gün sayısı, randevu çağrısı ve telefon',
    fields: [stilF('3D'), F('ay', 'Ay', 'OCAK'), F('gun', 'Gün', '15'), F('baslik', 'Başlık', 'Randevunuzu şimdiden alın'), F('alt', 'Açıklama', 'Hafta içi her gün, 09.00 – 18.00'), F('cta', 'Çağrı', 'Randevu: {telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = Math.min(W * 0.6, H * 0.4), ch = cw * 1.05, cx = (W - cw) / 2, cy = H * 0.07;
      const page = K.lk.panel(k.rect([cx, cy, cw, ch], { fill: 'light', radius: 26 * u, name: 'Takvim yaprağı' })); page.rot = -4;
      const top = K.lk.accent(k.rect([cx, cy, cw, ch * 0.26], { fill: 'secondary', radius: 26 * u, name: 'Takvim başı' })); top.rot = -4;
      const ay = K.plain('{ay}', [cx, cy + ch * 0.04, cw, ch * 0.18], { font: 'heading', w: 900, size: 60, tr: 200, color: 'on:secondary', key: 'ay', name: 'Ay' }); ay.rot = -4;
      const gun = K.plain('{gun}', [cx, cy + ch * 0.3, cw, ch * 0.62], { font: 'heading', w: 900, size: 300, color: 'on:light', key: 'gun', name: 'Gün' }); gun.rot = -4;
      const rings = [0.25, 0.75].map(f => { const R = k.rect([cx + cw * f - 10 * u, cy - 26 * u, 20 * u, 52 * u], { fill: 'dark', radius: 10 * u, name: 'Halka' }); R.rot = -4; return R; });
      return out(K.bg('spot', { y: 0.3 }), page, top, ay, gun, rings,
        K.head('{baslik}', [W * 0.06, cy + ch + H * 0.05, W * 0.88, H * 0.13], { size: 70, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, cy + ch + H * 0.185, W * 0.84, H * 0.045], { size: 28, key: 'alt', name: 'Açıklama' }),
        K.pill('{cta}', [W * 0.16, cy + ch + H * 0.245, W * 0.68, H * 0.06], { key: 'cta', size: 28, upper: false }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 24) Hizmet listesi: solda dikey fotoğraf şeridi, sağda tikli liste
  T('ko4-hizmet-listesi', {
    label: 'Hizmetlerimiz (tikli liste)', desc: 'Solda boydan fotoğraf şeridi, sağda altı tikli hizmet', photos: 1,
    fields: [stilF('Neon'), F('ust', 'Üst yazı', 'Neler yapıyoruz?'), F('baslik', 'Başlık', 'HİZMETLERİMİZ'), F('liste', 'Hizmetler', 'Satılık ve kiralık ilan\nÜcretsiz değerleme\nTapu işlemleri\nKredi danışmanlığı\nProfesyonel çekim\nYatırım danışmanlığı', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.36, x = pw + W * 0.06, lw = W - x - W * 0.05, rh = H * 0.085, ic = Math.min(rh * 0.6, W * 0.07);
      return out(k.rect([0, 0, W, H], { fill: 'dark', fill2: 'primary', angle: 160, name: 'Zemin' }),
        k.photo('foto1', [0, 0, pw, H], { name: 'Fotoğraf' }),
        K.lk.accent(k.rect([pw - 4 * u, 0, 8 * u, H], { fill: 'secondary', name: 'Ayraç' })),
        K.script('{ust}', [x, H * 0.06, lw, H * 0.07], { size: 54, align: 'left', key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [x, H * 0.13, lw, H * 0.09], { size: 70, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        [0, 1, 2, 3, 4, 5].map(i => {
          const y = H * 0.27 + i * rh;
          return [K.lk.accent(K.icon('onay', [x, y + (rh - ic) / 2 - rh * 0.1, ic, ic], { name: (i + 1) + '. tik' })),
            K.plain(`{liste:satir${i}}`, [x + ic * 1.35, y - rh * 0.1, lw - ic * 1.35, rh], { size: 30, w: 700, maxLines: 2, lh: 1.1, align: 'left', name: (i + 1) + '. hizmet', key: i ? undefined : 'liste' })];
        }),
        k.logo([x, H * 0.86, lw * 0.7, H * 0.08], 'photo', { align: 'l' }));
    },
  }),

  // 25) Uzman tanıtımı: altıgen fotoğraf, yetenek çubukları
  T('ko4-uzman-cubuk', {
    label: 'Uzmanımız (yetenek çubukları)', desc: 'Altıgen kişi fotoğrafı, ad, üç uzmanlık alanı yüzde çubuğuyla',
    fields: [stilF('Neon'), personF(), F('ust', 'Üst yazı', 'Uzmanımızla tanışın'),
      F('a1', '1. alan', 'Konut satışı'), F('y1', '1. yüzde', '95'), F('a2', '2. alan', 'Kiralama'), F('y2', '2. yüzde', '85'), F('a3', '3. alan', 'Arsa ve tarla'), F('y3', '3. yüzde', '75')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.5, H * 0.32), bw = W * 0.8, bx = W * 0.1;
      const pct = i => Math.max(5, Math.min(100, parseFloat(String(ctx.fields?.['y' + i] ?? [95, 85, 75][i - 1]).replace(',', '.')) || 0)) / 100;
      return out(K.bg('spot', { y: 0.25 }),
        K.script('{ust}', [W * 0.06, H * 0.03, W * 0.88, H * 0.07], { size: 60, key: 'ust', name: 'Üst yazı' }),
        K.person('kisi', [(W - d) / 2, H * 0.11, d, d * 1.1], 'hex'),
        K.plate('kisi', [W * 0.06, H * 0.11 + d * 1.1 + H * 0.03, W * 0.88, H * 0.1], { size: 52 }),
        [1, 2, 3].map(i => {
          const y = H * 0.61 + (i - 1) * H * 0.085;
          return [K.plain(`{a${i}}`, [bx, y, bw * 0.7, H * 0.035], { size: 26, w: 700, align: 'left', key: 'a' + i, name: i + '. alan' }),
            K.plain(`%{y${i}}`, [bx + bw * 0.7, y, bw * 0.3, H * 0.035], { font: 'heading', size: 26, w: 900, align: 'right', color: 'secondary^dark', key: 'y' + i, name: i + '. yüzde' }),
            k.rect([bx, y + H * 0.042, bw, H * 0.018], { fill: 'light@0.15', radius: H * 0.009, name: i + '. çubuk zemini' }),
            K.lk.accent(k.rect([bx, y + H * 0.042, bw * pct(i), H * 0.018], { fill: 'secondary', radius: H * 0.009, name: i + '. çubuk' }))];
        }),
        K.foot('split'));
    },
  }),

  // 26) İki yorum kartı üst üste, büyük tırnak
  T('ko4-iki-yorum', {
    label: 'Müşteri yorumları (iki kart)', desc: 'Kaydırılmış iki yorum kartı, beşer yıldız, büyük tırnak işareti',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'SİZDEN GELENLER'), F('y1', '1. yorum', 'Evimizi bir haftada sattılar, her adımda yanımızdaydılar.', { type: 'area' }), F('k1', '1. kişi', 'Ayşe K.'),
      F('y2', '2. yorum', 'Doğru fiyat, hızlı ve dürüst hizmet. Herkese tavsiye ederim.', { type: 'area' }), F('k2', '2. kişi', 'Mehmet T.')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.8, ch = H * 0.25, st = H * 0.028;
      const card = (i, x, y) => [K.lk.panel(k.rect([x, y, cw, ch], { fill: 'light', radius: 28 * u, name: i + '. yorum kartı' })),
        [0, 1, 2, 3, 4].map(j => k.star([x + cw * 0.07 + j * st * 1.25, y + ch * 0.1, st, st], { fill: '#f2b705', name: 'Yıldız' })),
        K.plain(`{y${i}}`, [x + cw * 0.07, y + ch * 0.27, cw * 0.86, ch * 0.48], { size: 30, w: 600, maxLines: 3, lh: 1.3, align: 'left', color: 'on:light', key: 'y' + i, name: i + '. yorum' }),
        K.plain(`— {k${i}}`, [x + cw * 0.07, y + ch * 0.78, cw * 0.86, ch * 0.14], { font: 'heading', size: 26, w: 800, align: 'left', color: 'primary', key: 'k' + i, name: i + '. kişi' })];
      return out(K.bg('diag'),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 90, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(K.head('“', [W * 0.04, H * 0.12, W * 0.3, H * 0.2], { size: 400, maxLines: 1, align: 'left', color: 'secondary', name: 'Tırnak' })),
        card(1, W * 0.05, H * 0.2), card(2, W * 0.15, H * 0.2 + ch + H * 0.04),
        K.foot('split'));
    },
  }),

  // 27) Üç adım: yatay numaralı daireler, kesikli bağlantı
  T('ko4-uc-adim', {
    label: 'Üç adımda (yatay süreç)', desc: 'Kesikli çizgiyle bağlı üç numaralı daire, ikon ve açıklama',
    fields: [stilF('3D'), F('baslik', 'Başlık', '3 ADIMDA EVİNİZİ SATIN'), F('a1', '1. adım', 'Bizi arayın'), F('a2', '2. adım', 'Ücretsiz değerleme'), F('a3', '3. adım', 'Satışı biz yapalım'), F('cta', 'Çağrı', 'Hemen başlayalım: {telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.24, H * 0.16), y = H * 0.33, ic = ['ahize', 'ekspertiz', 'anahtar'];
      const dash = []; for (let i = 0; i < 14; i++) dash.push(k.rect([W * 0.2 + i * W * 0.045, y + d / 2 - 2 * u, W * 0.025, 4 * u], { fill: 'secondary@0.7', name: 'Kesikli çizgi' }));
      return out(K.bg('grad', { angle: 200 }),
        K.head('{baslik}', [W * 0.06, H * 0.07, W * 0.88, H * 0.18], { size: 90, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        dash,
        [1, 2, 3].map(i => {
          const cx = W * (0.2 + (i - 1) * 0.3);
          return [K.lk.accent(k.ellipse([cx - d / 2, y, d, d], { fill: 'secondary', name: i + '. daire' })),
            K.icon(ic[i - 1], [cx - d * 0.25, y + d * 0.25, d * 0.5, d * 0.5], { fill: 'on:secondary', name: i + '. ikon' }),
            k.ellipse([cx + d * 0.18, y - d * 0.08, d * 0.38, d * 0.38], { fill: 'dark', stroke: 'secondary', sw: 3 * u, name: i + '. numara dairesi' }),
            K.plain(String(i), [cx + d * 0.18, y - d * 0.08, d * 0.38, d * 0.38], { font: 'heading', w: 900, size: 34, name: i + '. numara' }),
            K.plain(`{a${i}}`, [cx - W * 0.14, y + d + H * 0.025, W * 0.28, H * 0.09], { font: 'heading', w: 800, size: 30, maxLines: 2, lh: 1.1, key: 'a' + i, name: i + '. adım' })];
        }),
        K.pill('{cta}', [W * 0.1, H * 0.66, W * 0.8, H * 0.065], { key: 'cta', size: 30, upper: false }),
        K.foot('split'));
    },
  }),

  // 28) Biliyor muydunuz: dev ampul, bilgi
  T('ko4-biliyor-muydunuz', {
    label: 'Biliyor muydunuz? (bilgi)', desc: 'Dev ampul ikonu, ışık halkası, tek bilgi ve kaynak notu',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'BİLİYOR MUYDUNUZ?'), F('bilgi', 'Bilgi', 'Evini satan kişi, satış bedelinin yüzde 2’si kadar emlak vergisi değil, tapu harcı öder.', { type: 'area' }), F('not', 'Not', 'Sorularınız için bize yazın')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, s = Math.min(W * 0.34, H * 0.22);
      return out(K.bg('spot', { y: 0.22 }), K.bg('rays', { y: 0.22, n: 16 }).slice(1),
        K.lk.accent(K.icon('ampul', [(W - s) / 2, H * 0.08, s, s], { name: 'Ampul' })),
        K.head('{baslik}', [W * 0.06, H * 0.1 + s, W * 0.88, H * 0.1], { size: 96, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.lk.panel(k.rect([W * 0.08, H * 0.22 + s, W * 0.84, H * 0.26], { fill: 'light@0.08', radius: 30 * ctx.u, name: 'Bilgi kutusu' })),
        K.plain('{bilgi}', [W * 0.12, H * 0.23 + s, W * 0.76, H * 0.24], { size: 38, w: 600, maxLines: 5, lh: 1.3, key: 'bilgi', name: 'Bilgi' }),
        K.script('{not}', [W * 0.06, H * 0.5 + s, W * 0.88, H * 0.06], { size: 50, key: 'not', name: 'Not' }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 29) Biz / diğerleri karşılaştırma
  T('ko4-biz-digerleri', {
    label: 'Biz ve diğerleri (karşılaştırma)', desc: 'İki sütun: bizde tik, diğerlerinde çarpı; dört madde',
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'FARKIMIZ NE?'), F('b', 'Bizim sütun', 'BİZ'), F('d', 'Diğer sütun', 'DİĞERLERİ'),
      F('liste', 'Maddeler', 'Ücretsiz değerleme\nProfesyonel çekim\nTapuya kadar takip\nSatış sonrası destek', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, lx = W * 0.05, lw = W * 0.5, c1 = W * 0.58, c2 = W * 0.78, cw = W * 0.18, y0 = H * 0.27, rh = H * 0.11, ic = rh * 0.42;
      return out(K.bg('grad'),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 96, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([c1, H * 0.17, cw, rh * 4 + H * 0.12], { fill: 'secondary', radius: 24 * u, name: 'Bizim sütun' })),
        k.rect([c2, H * 0.17, cw, rh * 4 + H * 0.12], { fill: 'light@0.06', radius: 24 * u, name: 'Diğer sütun' }),
        K.plain('{b}', [c1, H * 0.185, cw, H * 0.06], { font: 'heading', w: 900, size: 34, color: 'on:secondary', key: 'b', name: 'Bizim başlık' }),
        K.plain('{d}', [c2, H * 0.185, cw, H * 0.06], { font: 'heading', w: 900, size: 22, color: 'light@0.6', key: 'd', name: 'Diğer başlık' }),
        [0, 1, 2, 3].map(i => {
          const y = y0 + i * rh;
          return [k.rect([lx, y + rh - 2 * u, W * 0.9, 2 * u], { fill: 'light@0.12', name: 'Ayraç' }),
            K.plain(`{liste:satir${i}}`, [lx, y, lw, rh], { size: 30, w: 700, maxLines: 2, lh: 1.1, align: 'left', key: i ? undefined : 'liste', name: (i + 1) + '. madde' }),
            K.icon('onay', [c1 + (cw - ic) / 2, y + (rh - ic) / 2, ic, ic], { fill: 'on:secondary', name: 'Tik' }),
            K.plain('✕', [c2, y, cw, rh], { font: 'heading', w: 900, size: 44, color: '#e05a5a', name: 'Çarpı' })];
        }),
        K.foot('split'));
    },
  }),

  // 30) Yeni ürün: açılan hediye kutusu, ürün fotoğrafı yükselir
  T('ko4-kutu-acilis', {
    label: 'Yeni ürün (açılan kutu)', desc: 'Kapağı havada kutu, içinden yükselen yuvarlak ürün fotoğrafı', photos: 1,
    fields: [stilF('Altın'), F('etiket', 'Etiket', 'YENİ GELDİ'), F('urun', 'Ürün adı', 'Kış koleksiyonu'), F('alt', 'Açıklama', 'Mağazamızda ve sitemizde')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = W * 0.56, bh = H * 0.2, bx = (W - bw) / 2, by = H * 0.52, d = Math.min(W * 0.46, H * 0.3);
      const lid = K.lk.accent(k.rect([bx - bw * 0.05, by - d * 0.85 - H * 0.075, bw * 1.1, H * 0.05], { fill: 'secondary', radius: 8 * u, name: 'Kutu kapağı' })); lid.rot = -10;
      return out(K.bg('rays', { y: 0.4 }), K.bg('dots', { n: 30 }).slice(1),
        K.pill('{etiket}', [W * 0.3, H * 0.04, W * 0.4, H * 0.055], { key: 'etiket', size: 26 }),
        k.photo('foto1', [(W - d) / 2, by - d * 0.85, d, d], { radius: d / 2, name: 'Ürün fotoğrafı' }),
        lid,
        K.lk.panel(k.rect([bx, by, bw, bh], { fill: 'primary', radius: 10 * u, name: 'Kutu' })),
        K.lk.accent(k.rect([W / 2 - bw * 0.06, by, bw * 0.12, bh], { fill: 'secondary', name: 'Kurdele' })),
        K.head('{urun}', [W * 0.06, by + bh + H * 0.04, W * 0.88, H * 0.1], { size: 84, maxLines: 1, upper: false, key: 'urun', name: 'Ürün adı' }),
        K.text('{alt}', [W * 0.08, by + bh + H * 0.14, W * 0.84, H * 0.045], { size: 30, key: 'alt', name: 'Açıklama' }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 31) Ücretsiz kargo: kamyon, hız çizgileri
  T('ko4-ucretsiz-kargo', {
    label: 'Ücretsiz kargo', desc: 'Hız çizgili kamyon ikonu, büyük başlık, alt sınır ve teslim süresi',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'KARGO BEDAVA'), F('sinir', 'Koşul', '500 ₺ ve üzeri alışverişlerde'), F('sure', 'Teslim', '1–3 iş gününde kapınızda'), F('web', 'Site', '{web|instagram}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.46, H * 0.28), y = H * 0.1;
      const lines = [0.3, 0.5, 0.7].map((f, i) => K.lk.accent(k.rect([W * 0.06, y + s * f, W * (0.18 - i * 0.03), 8 * u], { fill: 'secondary', radius: 4 * u, name: 'Hız çizgisi' })));
      return out(K.bg('diag', { pts: [[0, 0.5], [1, 0.3], [1, 1], [0, 1]] }), lines,
        K.lk.accent(K.icon('kamyon', [W * 0.28, y, s, s], { name: 'Kamyon' })),
        K.head('{baslik}', [W * 0.04, y + s + H * 0.03, W * 0.92, H * 0.14], { size: 150, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.text('{sinir}', [W * 0.08, y + s + H * 0.18, W * 0.84, H * 0.05], { size: 36, w: 700, key: 'sinir', name: 'Koşul' }),
        K.pill('{sure}', [W * 0.14, y + s + H * 0.26, W * 0.72, H * 0.06], { key: 'sure', size: 28, upper: false }),
        K.text('{web}', [W * 0.1, y + s + H * 0.35, W * 0.8, H * 0.04], { size: 26, key: 'web', name: 'Site' }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 32) Sadakat kartı: on daire, dokuzu damgalı
  T('ko4-sadakat-karti', {
    label: 'Sadakat kartı (damga)', desc: 'Kart üzerinde 10 daire, damgalı olanlar ikonla, son daire hediye',
    fields: [stilF('Cam'), F('baslik', 'Başlık', '10. KAHVE BİZDEN'), F('alt', 'Açıklama', 'Her alışverişte kartınıza bir damga'), F('dolu', 'Damgalı sayısı', '9')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.86, ch = Math.min(H * 0.36, cw * 0.62), cx = (W - cw) / 2, cy = H * 0.3, d = Math.min(cw * 0.14, ch * 0.3);
      const n = Math.max(0, Math.min(9, parseInt(ctx.fields?.dolu ?? 9) || 0));
      return out(K.bg('spot', { y: 0.45 }),
        K.head('{baslik}', [W * 0.06, H * 0.07, W * 0.88, H * 0.14], { size: 100, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        k.rect([cx, cy, cw, ch], { fill: 'light', radius: 30 * u, name: 'Kart' }),
        k.logo([cx + cw * 0.06, cy + ch * 0.06, cw * 0.4, ch * 0.16], 'light', { align: 'l' }),
        Array.from({ length: 10 }, (_, i) => {
          const col = i % 5, row = Math.floor(i / 5), x = cx + cw * 0.08 + col * (cw * 0.84 - d) / 4, y = cy + ch * 0.3 + row * (d + ch * 0.08), last = i === 9;
          return [k.ellipse([x, y, d, d], { fill: last ? 'secondary' : (i < n ? 'primary' : 'dark@0.08'), stroke: 'primary@0.4', sw: 3 * u, name: (i + 1) + '. damga' }),
            last ? K.icon('hediye', [x + d * 0.2, y + d * 0.2, d * 0.6, d * 0.6], { fill: 'on:secondary', name: 'Hediye' })
              : i < n ? K.icon('kahve', [x + d * 0.22, y + d * 0.22, d * 0.56, d * 0.56], { fill: 'on:primary', name: 'Damga ikonu' }) : null];
        }),
        K.text('{alt}', [W * 0.08, cy + ch + H * 0.04, W * 0.84, H * 0.05], { size: 32, key: 'alt', name: 'Açıklama' }),
        K.foot('split'));
    },
  }),

  // 33) AÇIĞIZ tabelası (ışıklı)
  T('ko4-aciyiz', {
    label: 'Açığız (ışıklı tabela)', desc: 'Işıklı çerçeveli AÇIĞIZ tabelası, gün ve saat, adres',
    fields: [stilF('Neon'), F('ust', 'Üst yazı', 'Bu pazar da'), F('tabela', 'Tabela', 'AÇIĞIZ'), F('saat', 'Saat', '10.00 – 20.00'), F('adres', 'Adres', '{adres|yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, tw = W * 0.78, th = H * 0.22, tx = (W - tw) / 2, ty = H * 0.22;
      return out(k.rect([0, 0, W, H], { fill: '#0d0f14', fill2: 'dark', angle: 180, name: 'Zemin' }),
        k.rect([0, ty - H * 0.02, W, th + H * 0.04], { fill: 'light@0.03', name: 'Duvar şeridi' }),
        K.script('{ust}', [W * 0.06, H * 0.08, W * 0.88, H * 0.09], { size: 80, key: 'ust', name: 'Üst yazı' }),
        K.lk.accent(K.fx(k.rect([tx, ty, tw, th], { stroke: 'secondary', sw: 10 * u, radius: th / 2, name: 'Işıklı çerçeve' }), [['glow', { size: Math.round(40 * u), opacity: 70, color: K.hex('secondary') }]])),
        K.fx(K.plain('{tabela}', [tx, ty, tw, th], { font: 'heading', w: 900, size: 170, tr: 80, color: 'secondary^dark', key: 'tabela', name: 'Tabela' }), [['glow', { size: Math.round(30 * u), opacity: 70, color: K.hex('secondary') }]]),
        K.head('{saat}', [W * 0.06, ty + th + H * 0.07, W * 0.88, H * 0.1], { size: 100, maxLines: 1, upper: false, key: 'saat', name: 'Saat' }),
        K.icon('konum', [W * 0.47, ty + th + H * 0.2, W * 0.06, W * 0.06], { name: 'Konum' }),
        K.text('{adres}', [W * 0.1, ty + th + H * 0.2 + W * 0.065, W * 0.8, H * 0.08], { size: 28, maxLines: 2, key: 'adres', name: 'Adres' }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 34) İş ilanı: ekibimize katıl
  T('ko4-is-ilani', {
    label: 'İş ilanı (ekibimize katıl)', desc: 'Boş kişi silueti ve artı, pozisyon, üç aranan özellik, başvuru',
    fields: [stilF('Krom'), F('ust', 'Üst yazı', 'Ekibimize katıl'), F('pozisyon', 'Pozisyon', 'GAYRİMENKUL DANIŞMANI'), F('liste', 'Aranan özellikler', 'Ehliyet sahibi\nİletişimi güçlü\nTercihen deneyimli', { type: 'area' }), F('basvuru', 'Başvuru', 'CV: {eposta|telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.34, H * 0.22), y = H * 0.12, p = d * 0.34;
      return out(K.bg('split', { at: 0.5 }),
        K.script('{ust}', [W * 0.06, H * 0.03, W * 0.88, H * 0.08], { size: 70, key: 'ust', name: 'Üst yazı' }),
        k.ellipse([(W - d) / 2, y, d, d], { fill: 'light@0.08', stroke: 'light@0.4', sw: 4 * u, name: 'Boş daire' }),
        K.icon('kisi', [(W - d * 0.6) / 2, y + d * 0.18, d * 0.6, d * 0.6], { fill: 'light@0.35', name: 'Kişi silueti' }),
        K.lk.accent(k.ellipse([(W + d) / 2 - p * 0.8, y + d - p * 0.9, p, p], { fill: 'secondary', name: 'Artı dairesi' })),
        K.plain('+', [(W + d) / 2 - p * 0.8, y + d - p * 0.9, p, p], { font: 'heading', w: 900, size: 64, color: 'on:secondary', name: 'Artı' }),
        K.head('{pozisyon}', [W * 0.06, y + d + H * 0.04, W * 0.88, H * 0.13], { size: 66, maxLines: 2, key: 'pozisyon', name: 'Pozisyon' }),
        K.plain('{liste:madde}', [W * 0.18, y + d + H * 0.19, W * 0.64, H * 0.16], { size: 32, w: 600, maxLines: 4, lh: 1.5, align: 'left', key: 'liste', name: 'Aranan özellikler' }),
        K.pill('{basvuru}', [W * 0.1, y + d + H * 0.37, W * 0.8, H * 0.06], { key: 'basvuru', size: 26, upper: false }),
        K.foot('logo', { y: H * 0.89 }));
    },
  }),

  // 35) Etkinlik bileti: koçanlı bilet
  T('ko4-etkinlik-bilet', {
    label: 'Etkinlik daveti (bilet)', desc: 'Koçanlı bilet kartı: etkinlik adı, tarih, saat, yer, davetiye no',
    fields: [stilF('Altın'), F('ust', 'Üst yazı', 'Davetlisiniz'), F('etkinlik', 'Etkinlik', 'Yatırım Semineri'), F('tarih', 'Tarih', '25 Ocak'), F('saat', 'Saat', '19.30'), F('yer', 'Yer', '{adres|yer}'), F('no', 'Koçan yazısı', 'ÜCRETSİZ')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, tw = W * 0.9, th = Math.min(H * 0.34, tw * 0.5), tx = (W - tw) / 2, ty = H * 0.3, sx = tx + tw * 0.74, hole = H * 0.05;
      const dash = []; for (let i = 0; i < 9; i++) dash.push(k.rect([sx - 2 * u, ty + th * (0.08 + i * 0.1), 4 * u, th * 0.05], { fill: 'on:secondary', name: 'Koçan çizgisi' }));
      const v = K.plain('{no}', [sx, ty, tw * 0.26, th], { font: 'heading', w: 900, size: 34, tr: 120, color: 'on:secondary', key: 'no', name: 'Koçan yazısı' }); v.rot = 90;
      return out(K.bg('spot', { y: 0.45 }),
        K.script('{ust}', [W * 0.06, H * 0.08, W * 0.88, H * 0.1], { size: 90, key: 'ust', name: 'Üst yazı' }),
        K.head('{etkinlik}', [W * 0.06, H * 0.18, W * 0.88, H * 0.1], { size: 80, maxLines: 1, upper: false, key: 'etkinlik', name: 'Etkinlik' }),
        K.lk.accent(k.rect([tx, ty, tw, th], { fill: 'secondary', radius: 24 * u, name: 'Bilet' })),
        k.ellipse([sx - hole / 2, ty - hole / 2, hole, hole], { fill: 'dark', name: 'Çentik' }), k.ellipse([sx - hole / 2, ty + th - hole / 2, hole, hole], { fill: 'dark', name: 'Çentik' }),
        dash, v,
        K.plain('TARİH', [tx + tw * 0.06, ty + th * 0.12, tw * 0.3, th * 0.1], { size: 20, w: 800, tr: 150, align: 'left', color: 'on:secondary', name: 'Tarih etiketi' }),
        K.plain('{tarih}', [tx + tw * 0.06, ty + th * 0.22, tw * 0.36, th * 0.22], { font: 'heading', w: 900, size: 54, align: 'left', color: 'on:secondary', key: 'tarih', name: 'Tarih' }),
        K.plain('SAAT', [tx + tw * 0.44, ty + th * 0.12, tw * 0.26, th * 0.1], { size: 20, w: 800, tr: 150, align: 'left', color: 'on:secondary', name: 'Saat etiketi' }),
        K.plain('{saat}', [tx + tw * 0.44, ty + th * 0.22, tw * 0.26, th * 0.22], { font: 'heading', w: 900, size: 54, align: 'left', color: 'on:secondary', key: 'saat', name: 'Saat' }),
        k.rect([tx + tw * 0.06, ty + th * 0.52, tw * 0.62, 2 * u], { fill: 'on:secondary', name: 'Ayraç' }),
        K.plain('{yer}', [tx + tw * 0.06, ty + th * 0.58, tw * 0.62, th * 0.32], { size: 26, w: 700, maxLines: 2, align: 'left', color: 'on:secondary', key: 'yer', name: 'Yer' }),
        K.foot('split'));
    },
  }),

  // 36) Paket servis: eğik telefon, numara
  T('ko4-paket-servis', {
    label: 'Paket servis (telefon)', desc: 'Eğik büyük telefon ikonu, sipariş numarası, en az sipariş ve süre',
    fields: [stilF('3D'), F('ust', 'Üst yazı', 'Bir telefon uzağınızdayız'), F('baslik', 'Başlık', 'PAKET SERVİS'), F('tel', 'Numara', '{telefon}'), F('alt', 'Koşul', 'En az sipariş 150 ₺ · 30 dakikada kapınızda')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.4, H * 0.26);
      const ph = K.lk.accent(K.icon('telefon', [W * 0.3, H * 0.13, s, s], { name: 'Telefon' })); ph.rot = -15;
      const waves = [1, 2, 3].map(i => K.lk.accent(k.ellipse([W * 0.3 + s * 0.5 - s * 0.35 * i, H * 0.13 + s * 0.5 - s * 0.35 * i, s * 0.7 * i, s * 0.7 * i], { stroke: 'secondary@' + (0.5 - i * 0.12).toFixed(2), sw: 4 * u, name: 'Çağrı halkası' })));
      return out(K.bg('grad', { angle: 120 }), waves, ph,
        K.script('{ust}', [W * 0.06, H * 0.03, W * 0.88, H * 0.08], { size: 62, key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [W * 0.04, H * 0.16 + s, W * 0.92, H * 0.13], { size: 140, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.lk.panel(k.rect([W * 0.1, H * 0.3 + s, W * 0.8, H * 0.1], { fill: 'secondary', radius: H * 0.05, name: 'Numara zemini' })),
        K.plain('{tel}', [W * 0.12, H * 0.3 + s, W * 0.76, H * 0.1], { font: 'heading', w: 900, size: 64, color: 'on:secondary', key: 'tel', name: 'Numara' }),
        K.text('{alt}', [W * 0.08, H * 0.42 + s, W * 0.84, H * 0.08], { size: 28, maxLines: 2, key: 'alt', name: 'Koşul' }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 37) Film şeridi: üç kare, kamera arkası
  T('ko4-film-seridi', {
    label: 'Kamera arkası (film şeridi)', desc: 'Eğik film şeridinde üç fotoğraf, delikli kenarlar, el yazısı başlık', photos: 3,
    fields: [stilF('Krom'), F('ust', 'El yazısı', 'Kamera arkası'), F('baslik', 'Başlık', 'BİR GÜNÜMÜZ'), F('alt', 'Açıklama', 'Çekimden teslime kadar her şey ekipte')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, g = W * 0.025, fw = (W * 0.9 - 2 * g) / 3, sh = Math.min(H * 0.3, fw * 1.2), sy = H * 0.3, x0 = (W - 3 * fw - 2 * g) / 2, rot = -6;
      const strip = k.rect([-W * 0.1, sy, W * 1.2, sh + H * 0.08], { fill: '#111111', name: 'Film şeridi' }); strip.roles.fill = null; strip.rot = rot;
      const holes = []; for (let i = 0; i < 14; i++) for (const yy of [sy + H * 0.012, sy + sh + H * 0.052]) { const R = k.rect([-W * 0.05 + i * W * 0.085, yy, W * 0.04, H * 0.016], { fill: 'light@0.85', radius: 3 * u, name: 'Delik' }); R.rot = rot; holes.push(R); }
      // fotoğraflar şeridin dönme merkezi etrafında döndürülür
      const cxS = W / 2, cyS = sy + (sh + H * 0.08) / 2, a = rot * Math.PI / 180;
      const photos = [1, 2, 3].map(i => { const px = x0 + (i - 1) * (fw + g) + fw / 2 - cxS, py = sy + H * 0.04 + sh / 2 - cyS;
        const P = k.photo('foto' + i, [cxS + px * Math.cos(a) - py * Math.sin(a) - fw / 2, cyS + px * Math.sin(a) + py * Math.cos(a) - sh / 2, fw, sh], { name: i + '. kare' }); P.rot = rot; return P; });
      return out(K.bg('grad', { angle: 180 }),
        K.script('{ust}', [W * 0.06, H * 0.05, W * 0.88, H * 0.09], { size: 80, key: 'ust', name: 'El yazısı' }),
        K.head('{baslik}', [W * 0.06, H * 0.14, W * 0.88, H * 0.1], { size: 100, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        strip, holes, photos,
        K.text('{alt}', [W * 0.08, sy + sh + H * 0.17, W * 0.84, H * 0.09], { size: 32, maxLines: 2, key: 'alt', name: 'Açıklama' }),
        K.foot('split'));
    },
  }),

  // 38) Askı etiketi: fotoğraf zemin, ipli etiket
  T('ko4-aski-etiket', {
    label: 'Ürün etiketi (askılı)', desc: 'Boydan fotoğraf, ipe asılı ürün etiketi: ad, eski ve yeni fiyat', photos: 1,
    fields: [stilF('Cam'), F('ust', 'Üst yazı', 'Yeni sezon'), F('urun', 'Ürün', 'Yün Kaban'), F('eski', 'Eski fiyat', '2.400 ₺'), F('fiyat', 'Yeni fiyat', '1.790 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, tw = W * 0.42, th = tw * 1.35, tx = W * 0.52, ty = H * 0.16, rot = 8;
      const R = L => { L.rot = rot; return L; };
      const tag = R(K.lk.panel(k.poly([[0.5, 0], [1, 0.14], [1, 1], [0, 1], [0, 0.14]], [tx, ty, tw, th], { fill: 'light', name: 'Etiket' })));
      const hole = R(k.ellipse([tx + tw * 0.44, ty + th * 0.06, tw * 0.12, tw * 0.12], { fill: 'dark', name: 'Etiket deliği' }));
      const str = k.rect([tx + tw * 0.48, ty - H * 0.16, 3 * u, H * 0.2], { fill: 'light@0.8', name: 'İp' }); str.rot = rot;
      const ust = R(K.plain('{ust}', [tx, ty + th * 0.2, tw, th * 0.1], { font: 'script', size: 44, color: 'primary', key: 'ust', name: 'Üst yazı' }));
      const ur = R(K.plain('{urun}', [tx + tw * 0.06, ty + th * 0.32, tw * 0.88, th * 0.2], { font: 'heading', w: 900, size: 44, maxLines: 2, upper: true, color: 'on:light', key: 'urun', name: 'Ürün' }));
      const es = R(K.plain('{eski}', [tx, ty + th * 0.56, tw, th * 0.1], { size: 28, w: 600, color: 'dark@0.5', key: 'eski', name: 'Eski fiyat' }));
      const sk = R(k.line(tx, ty + th * 0.61, tw * 0.4, { color: 'primary', width: 4 * u, strikeOf: 'eski', name: 'Üstü çizili' }));
      const fi = R(K.plain('{fiyat}', [tx, ty + th * 0.68, tw, th * 0.18], { font: 'heading', w: 900, size: 64, color: 'primary', key: 'fiyat', name: 'Yeni fiyat' }));
      return out(k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }), k.rect([0, 0, W, H], { fill: 'dark@0.15', name: 'Hafif karartma' }),
        str, tag, hole, ust, ur, es, sk, fi,
        k.rect([0, H * 0.84, W, H * 0.16], { fill: 'dark@0', fill2: 'dark@0.85', angle: 180, name: 'Alt geçiş' }),
        K.foot('split'));
    },
  }),

  // 39) Hediye çeki
  T('ko4-hediye-ceki', {
    label: 'Hediye çeki', desc: 'Kurdeleli çek kartı: tutar, kime, son tarih; yanında hediye ikonu',
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'HEDİYE ÇEKİ'), F('tutar', 'Tutar', '500 ₺'), F('alt', 'Açıklama', 'Sevdiklerinize en güzel hediye'), F('tarih', 'Geçerlilik', '31 Aralık’a kadar geçerli')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, ch = H * 0.6, cw = Math.min(W * 0.62, ch * 0.72), cx = (W - cw) / 2, cy = H * 0.12, s = cw * 0.34, ry = cy + ch * 0.22;
      const card = K.lk.panel(k.rect([cx, cy, cw, ch], { fill: 'primary', fill2: 'dark', angle: 160, radius: 28 * u, name: 'Çek kartı' })); card.rot = 3;
      const R = L => { L.rot = 3; return L; };
      return out(K.bg('spot', { y: 0.4 }), K.bg('dots', { n: 24 }).slice(1),
        K.text('{alt}', [W * 0.08, H * 0.04, W * 0.84, H * 0.06], { size: 34, w: 700, key: 'alt', name: 'Açıklama' }),
        card, R(k.rect([cx + 14 * u, cy + 14 * u, cw - 28 * u, ch - 28 * u], { stroke: 'secondary', sw: 3 * u, radius: 20 * u, name: 'Kart çerçevesi' })),
        R(K.lk.accent(k.rect([cx + cw * 0.12, cy, cw * 0.08, ch], { fill: 'secondary', name: 'Kurdele (dikey)' }))),
        R(K.lk.accent(k.rect([cx, ry, cw, ch * 0.06], { fill: 'secondary', name: 'Kurdele (yatay)' }))),
        R(K.lk.accent(K.icon('hediye', [cx + cw * 0.16 - s / 2, ry + ch * 0.03 - s / 2, s, s], { name: 'Fiyonk' }))),
        R(K.plain('{baslik}', [cx + cw * 0.24, cy + ch * 0.36, cw * 0.72, ch * 0.08], { font: 'heading', w: 800, size: 30, tr: 200, key: 'baslik', name: 'Başlık' })),
        R(K.head('{tutar}', [cx + cw * 0.24, cy + ch * 0.45, cw * 0.72, ch * 0.22], { size: 150, maxLines: 1, upper: false, key: 'tutar', name: 'Tutar' })),
        R(k.logo([cx + cw * 0.3, cy + ch * 0.75, cw * 0.6, ch * 0.13], 'dark', { align: 'c' })),
        K.pill('{tarih}', [W * 0.15, cy + ch + H * 0.05, W * 0.7, H * 0.055], { key: 'tarih', size: 26, upper: false }),
        K.foot('split'));
    },
  }),

  // 40) Teşekkür notu: bantlı kâğıt, el yazısı
  T('ko4-tesekkur-notu', {
    label: 'Teşekkür notu (bantlı kâğıt)', desc: 'Köşelerinden bantlı not kâğıdı, el yazısı teşekkür, imza ve logo',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Teşekkürler!'), F('metin', 'Not', 'Bu yıl bize güvenen 1.250 aileye yürekten teşekkür ederiz. Yeni yılda da yanınızdayız.', { type: 'area' }), F('imza', 'İmza', '{firma} ailesi')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.82, ph = H * 0.66, px = (W - pw) / 2, py = H * 0.08, rot = 2;
      const R = L => { L.rot = rot; return L; };
      const paper = R(k.rect([px, py, pw, ph], { fill: '#fbf6ea', name: 'Not kâğıdı' })); paper.roles.fill = null;
      paper.effects = [makeFx('drop', { dx: 0, dy: Math.round(16 * u), blur: Math.round(34 * u), opacity: 45, color: '#000000' })];
      const lines = Array.from({ length: 8 }, (_, i) => R(k.rect([px + pw * 0.08, py + ph * (0.34 + i * 0.07), pw * 0.84, 2 * u], { fill: 'primary@0.12', name: 'Satır çizgisi' })));
      const tape = (x, y, r) => { const T2 = K.lk.accent(k.rect([x, y, pw * 0.26, H * 0.04], { fill: 'secondary@0.75', name: 'Bant' })); T2.rot = r; return T2; };
      const b = R(K.plain('{baslik}', [px + pw * 0.06, py + ph * 0.08, pw * 0.88, ph * 0.18], { font: 'script', size: 120, color: 'primary', key: 'baslik', name: 'Başlık' }));
      const m = R(K.plain('{metin}', [px + pw * 0.1, py + ph * 0.3, pw * 0.8, ph * 0.48], { size: 34, w: 500, maxLines: 6, lh: 1.45, color: '#2a2a2a', key: 'metin', name: 'Not' })); m.roles.fill = null;
      const im = R(K.plain('{imza}', [px + pw * 0.3, py + ph * 0.82, pw * 0.62, ph * 0.1], { font: 'script', size: 56, align: 'right', color: 'primary', key: 'imza', name: 'İmza' }));
      return out(K.bg('grad', { angle: 150 }), paper, lines,
        tape(px - pw * 0.06, py - H * 0.005, -30), tape(px + pw * 0.8, py - H * 0.005, 30),
        b, m, im,
        K.foot('center', { y: py + ph + H * 0.07, h: 60 }));
    },
  }),
];
