// Şablon paketi 7 (0.43): kurumsal emlak ofisi için 40 ayrı düzen, "Dikkat çekici" grubunda. Ahmet 2026-12-20:
// "Bu ve bu tarzda daha çok özelleştirilebilir şablonlara ihtiyacım var ... hepsi birbirinden harika olacak ve birbirine
// benzemeyecek". Her şablon kendi kompozisyonuna sahip (tek kişi, ikili, ekip, sıralama; taşmalı şekil, kemer, altıgen,
// polaroid, kurdele, madalya, dergi kapağı…). Kişi alanları ofisteki kişilerden dolar; her şablonda Görünüm seçimi var.
import { kit, SIZES, stilF, personF } from './tplkit.js';

const T = (id, o) => ({ id, group: 'dikkat', sizes: SIZES, sectors: ['*'], photos: 0, ...o });
const F = (key, label, def, more = {}) => ({ key, label, def, ...more });
const P2 = [personF('kisi', '1. kişi'), personF('kisi2', '2. kişi')];
const people = n => Array.from({ length: n }, (_, i) => personF(i ? 'kisi' + (i + 1) : 'kisi', (i + 1) + '. kişi'));
const slot = i => (i ? 'kisi' + (i + 1) : 'kisi');
const out = (...a) => ({ bg: 'dark', layers: a.flat(3).filter(Boolean) });

export const PACK7 = [
  // 1) Ödül: daire taşmalı kişi, ışın zemin
  T('ko-odul-merkez', {
    label: 'Ayın danışmanı (daireden taşan)', desc: 'Başı dairenin dışında, ışınlı zemin, tebrik', cutout: true,
    fields: [stilF('Altın'), F('ust', 'El yazısı üst satır', 'Tebrikler'), F('baslik', 'Başlık', 'AYIN DANIŞMANI'), personF(), F('alt', 'Kısa not', 'Bu ayın en çok satış yapan danışmanı')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, ph = H * 0.48, pw = ph / 1.3;
      return out(K.bg('rays'), K.bg('spot', { y: 0.45 }).slice(1),
        K.script('{ust}', [W * 0.1, H * 0.035, W * 0.8, H * 0.07], { size: 76, key: 'ust', name: 'Üst satır' }),
        K.head('{baslik}', [W * 0.06, H * 0.105, W * 0.88, H * 0.08], { size: 96, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.person('kisi', [(W - pw) / 2, H * 0.2, pw, ph], 'popCircle', { d: pw * 1.08 }),
        K.plate('kisi', [W * 0.08, H * 0.7, W * 0.84, H * 0.1]),
        K.text('{alt}', [W * 0.1, H * 0.805, W * 0.8, H * 0.045], { size: 28, w: 500, key: 'alt', name: 'Kısa not' }),
        K.foot('center'));
    },
  }),

  // 2) Ödül: kişi sağda tam boy, solda dev başlık ve madalya
  T('ko-odul-sol', {
    label: 'Yılın ödülü (madalyalı)', desc: 'Kişi sağda büyük, solda başlık, madalya ve sıra', cutout: true,
    fields: [stilF('3D'), F('etiket', 'Etiket', 'YILIN ÖDÜLÜ'), F('baslik', 'Başlık', 'EN ÇOK SATAN DANIŞMAN'), F('rakam', 'Madalyadaki sayı', '1'), F('alt', 'Alt satır', '2026 yılı satış birincisi'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx;
      return out(K.bg('diag', { pts: [[0, 0], [0.58, 0], [0.38, 1], [0, 1]], fill: 'dark@0.45' }),
        K.person('kisi', [W * 0.4, H * 0.12, W * 0.62, H * 0.88]),
        k.logo([W * 0.06, H * 0.04, W * 0.28, H * 0.06], 'photo', { align: 'l' }),
        K.pill('{etiket}', [W * 0.06, H * 0.155, W * 0.34, H * 0.05], { key: 'etiket', size: 26 }),
        K.head('{baslik}', [W * 0.06, H * 0.23, W * 0.44, H * 0.27], { size: 92, maxLines: 3, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.medal('{rakam}', [W * 0.08, H * 0.53, W * 0.2]),
        K.text('{alt}', [W * 0.3, H * 0.56, W * 0.2, H * 0.1], { size: 28, maxLines: 3, align: 'left', key: 'alt', name: 'Alt satır' }),
        K.plate('kisi', [W * 0.04, H * 0.8, W * 0.5, H * 0.12], { band: 'dark@0.75', radius: 24 * ctx.u, align: 'left', size: 46 }));
    },
  }),

  // 3) Ödül: yuvarlak fotoğraf, önünden geçen kurdele, çift çerçeve
  T('ko-odul-kurdele', {
    label: 'Kurdeleli tebrik', desc: 'Yuvarlak fotoğraf, önünde kurdele, çift çerçeve',
    fields: [stilF('Altın'), F('kurdele', 'Kurdele yazısı', 'TEBRİKLER'), personF(), F('alt', 'Açıklama', 'Bu ay ofisimizin en çok işlem yapan danışmanı oldu.', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, d = Math.min(W * 0.48, H * 0.36), x = (W - d) / 2, y = H * 0.1, ry = y + d * 0.84;
      return out(K.bg('frame'), K.bg('spot', { y: 0.3 }).slice(1),
        K.person('kisi', [x, y, d, d], 'circle'),
        K.ribbon('{kurdele}', [W * 0.16, ry, W * 0.68, H * 0.07], { key: 'kurdele' }),
        K.head('{kisi}', [W * 0.08, ry + H * 0.1, W * 0.84, H * 0.08], { size: 80, maxLines: 1, name: 'Ad soyad' }),
        K.script('{kisi.unvan}', [W * 0.1, ry + H * 0.18, W * 0.8, H * 0.055], { size: 46, name: 'Unvan' }),
        K.text('{alt}', [W * 0.14, ry + H * 0.245, W * 0.72, H * 0.08], { size: 28, w: 500, maxLines: 2, key: 'alt', name: 'Açıklama' }),
        K.foot('center', { h: 70 }));
    },
  }),

  // 4) Ödül: dev madalya + kemerden taşan kişi
  T('ko-odul-madalya', {
    label: 'Rekor madalyası', desc: 'Solda dev madalya ve sayı, sağda kemerden taşan kişi', cutout: true,
    fields: [stilF('Krom'), F('rakam', 'Madalya sayısı', '50'), F('rakam_alt', 'Sayının açıklaması', 'başarılı satış'), F('baslik', 'Başlık', 'YILIN REKORTMENİ'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, mw = Math.min(W * 0.3, H * 0.24);
      return out(K.bg('split', { vertical: true, at: 0.42, fill: 'dark@0.35' }),
        K.medal('{rakam}', [W * 0.22 - mw / 2, H * 0.08, mw]),
        K.text('{rakam_alt}', [W * 0.04, H * 0.08 + mw * 1.45, W * 0.36, H * 0.05], { size: 32, w: 700, key: 'rakam_alt', name: 'Sayının açıklaması' }),
        K.head('{baslik}', [W * 0.04, H * 0.58, W * 0.39, H * 0.2], { size: 54, maxLines: 3, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.person('kisi', [W * 0.46, H * 0.1, W * 0.48, H * 0.64], 'popArch'),
        K.plate('kisi', [W * 0.44, H * 0.755, W * 0.52, H * 0.1]),
        K.foot('split'));
    },
  }),

  // 5) Podyum: üç kişi, kürsü bloklarında sıra
  T('ko-podyum', {
    label: 'Podyum (ilk üç)', desc: 'Üç kişi kürsüde, 1-2-3 sıra ve adlar', cutout: true,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'AYIN ŞAMPİYONLARI'), F('ust', 'Dönem', 'Ocak 2027'), ...people(3)],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx;
      const B = [[W * 0.36, H * 0.6, W * 0.28, H * 0.24], [W * 0.07, H * 0.66, W * 0.29, H * 0.18], [W * 0.64, H * 0.7, W * 0.29, H * 0.14]];
      const PB = [[W * 0.31, H * 0.22, W * 0.38, H * 0.38], [W * 0.03, H * 0.32, W * 0.36, H * 0.34], [W * 0.61, H * 0.38, W * 0.35, H * 0.32]];
      const order = [1, 2, 0];
      return out(K.bg('spot', { y: 0.35 }),
        K.head('{baslik}', [W * 0.06, H * 0.035, W * 0.88, H * 0.09], { size: 92, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.script('{ust}', [W * 0.1, H * 0.125, W * 0.8, H * 0.06], { size: 54, key: 'ust', name: 'Dönem' }),
        order.map(i => K.person(slot(i), PB[i], 'cut', { name: (i + 1) + '. kişi fotoğrafı' })),
        order.map(i => {
          const [x, y, w, h] = B[i], blk = k.rect(B[i], { fill: i ? 'primary' : 'secondary', radius: 12 * u, name: (i + 1) + '. kürsü' });
          return [i ? K.lk.panel(blk) : K.lk.accent(blk),
            K.plain(String(i + 1), [x, y + h * 0.04, w, h * 0.5], { font: 'heading', w: 900, size: i ? 90 : 120, color: i ? 'light' : 'on:secondary', name: (i + 1) + '. sıra' }),
            K.plain(`{${slot(i)}}`, [x + 8 * u, y + h * 0.56, w - 16 * u, Math.min(h * 0.36, H * 0.05)], { font: 'heading', w: 800, size: 30, maxLines: 1, color: i ? 'light' : 'on:secondary', name: (i + 1) + '. kişi adı' })];
        }),
        K.foot('center', { h: 64 }));
    },
  }),

  // 6) Sıralama listesi: dört satır, yuvarlak fotoğraf, değer
  T('ko-sira-liste', {
    label: 'Sıralama listesi (4 kişi)', desc: 'Dört satır: sıra, fotoğraf, ad, sonuç',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'HAFTANIN EN İYİLERİ'), F('ust', 'Alt başlık', 'Satış sıralaması'), ...people(4),
      F('deger1', '1. sonuç', '18 satış'), F('deger2', '2. sonuç', '15 satış'), F('deger3', '3. sonuç', '12 satış'), F('deger4', '4. sonuç', '9 satış')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, rh = H * 0.14, d = rh * 0.8;
      return out(K.bg('grad'),
        K.head('{baslik}', [W * 0.06, H * 0.045, W * 0.88, H * 0.08], { size: 84, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.text('{ust}', [W * 0.1, H * 0.125, W * 0.8, H * 0.045], { size: 30, tr: 150, upper: true, color: 'secondary^dark', key: 'ust', name: 'Alt başlık' }),
        [0, 1, 2, 3].map(i => {
          const y = H * 0.2 + i * H * 0.165;
          return [K.lk.panel(k.rect([W * 0.06, y, W * 0.88, rh], { fill: 'light@0.08', radius: rh / 2, name: (i + 1) + '. satır' })),
            K.plain(String(i + 1), [W * 0.07, y, W * 0.1, rh], { font: 'heading', w: 900, size: 72, color: i ? 'light' : 'secondary^dark', name: (i + 1) + '. sıra' }),
            k.photo(slot(i), [W * 0.18, y + (rh - d) / 2, d, d], { radius: d / 2, name: (i + 1) + '. kişi fotoğrafı' }),
            K.plain(`{${slot(i)}}`, [W * 0.2 + d, y + rh * 0.14, W * 0.44, rh * 0.42], { font: 'heading', w: 800, size: 40, align: 'left', name: (i + 1) + '. kişi adı' }),
            K.plain(`{${slot(i)}.unvan}`, [W * 0.2 + d, y + rh * 0.56, W * 0.44, rh * 0.3], { size: 24, w: 500, align: 'left', color: 'light@0.8', name: (i + 1) + '. unvan' }),
            K.plain(`{deger${i + 1}}`, [W * 0.68, y, W * 0.23, rh], { font: 'heading', w: 900, size: 38, align: 'right', color: 'secondary^dark', key: 'deger' + (i + 1), name: (i + 1) + '. sonuç' })];
        }),
        K.foot('center', { h: 64 }));
    },
  }),

  // 7) İkili: iki yıldızdan taşan kişi
  T('ko-ikili-yildiz', {
    label: 'İkili yıldız', desc: 'İki kişi iki yıldızdan taşar, adlar altta', cutout: true,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'AYIN İKİLİSİ'), F('ust', 'El yazısı', 'Ortak başarı'), ...P2, F('alt', 'Not', 'Birlikte 24 işlem')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx;
      return out(K.bg('spot', { y: 0.45 }),
        K.head('{baslik}', [W * 0.06, H * 0.035, W * 0.88, H * 0.085], { size: 92, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.script('{ust}', [W * 0.1, H * 0.12, W * 0.8, H * 0.06], { size: 56, key: 'ust', name: 'El yazısı' }),
        K.person('kisi', [W * 0.05, H * 0.2, W * 0.42, H * 0.46], 'popStar', { name: '1. kişi fotoğrafı' }),
        K.person('kisi2', [W * 0.53, H * 0.2, W * 0.42, H * 0.46], 'popStar', { name: '2. kişi fotoğrafı' }),
        K.plate('kisi', [W * 0.03, H * 0.68, W * 0.46, H * 0.09], { size: 42 }),
        K.plate('kisi2', [W * 0.51, H * 0.68, W * 0.46, H * 0.09], { size: 42, nameLabel: '2. ad soyad' }),
        K.text('{alt}', [W * 0.1, H * 0.785, W * 0.8, H * 0.045], { size: 30, w: 700, color: 'secondary^dark', key: 'alt', name: 'Not' }),
        K.foot('split'));
    },
  }),

  // 8) İkili: eğik bölünmüş zemin, ortada "&"
  T('ko-ikili-bolunmus', {
    label: 'İkili (eğik bölünmüş)', desc: 'Eğik çizgiyle bölünmüş iki kişi, ortada &, alt bant', cutout: true,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'BAŞARININ İKİ ADI'), F('ve', 'Ortadaki işaret', '&'), ...P2],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, bt = H * 0.74;
      return out(K.bg('diag', { pts: [[0, 0], [0.6, 0], [0.4, 1], [0, 1]], fill: 'secondary@0.2' }),
        K.head('{baslik}', [W * 0.06, H * 0.035, W * 0.88, H * 0.1], { size: 88, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        K.person('kisi', [W * -0.02, H * 0.16, W * 0.54, bt - H * 0.12], 'cut', { name: '1. kişi fotoğrafı' }),
        K.person('kisi2', [W * 0.48, H * 0.16, W * 0.54, bt - H * 0.12], 'cut', { name: '2. kişi fotoğrafı' }),
        K.lk.panel(k.rect([0, bt, W, H - bt], { fill: 'dark@0.9', name: 'Alt bant' })),
        K.script('{ve}', [W * 0.42, bt - H * 0.1, W * 0.16, H * 0.12], { size: 150, color: 'secondary^dark', key: 've', name: 'Ortadaki işaret' }),
        K.plate('kisi', [W * 0.04, bt + H * 0.02, W * 0.42, H * 0.09], { size: 40 }),
        K.plate('kisi2', [W * 0.54, bt + H * 0.02, W * 0.42, H * 0.09], { size: 40, nameLabel: '2. ad soyad' }),
        K.foot('center', { h: 56 }));
    },
  }),

  // 9) Yeni danışman: polaroid, konfeti
  T('ko-yeni-polaroid', {
    label: 'Hoş geldin (polaroid)', desc: 'Eğik polaroid fotoğraf, konfeti, hoş geldin',
    fields: [stilF('Cam'), F('ust', 'El yazısı', 'Aramıza hoş geldin'), F('baslik', 'Başlık', 'YENİ EKİP ARKADAŞIMIZ'), personF(), F('not', 'Polaroid notu', 'İlk günü!')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, pw = Math.min(W * 0.46, H * 0.4 / 1.15), ph = pw * 1.15;
      return out(K.bg('dots'),
        K.script('{ust}', [W * 0.08, H * 0.035, W * 0.84, H * 0.075], { size: 76, key: 'ust', name: 'El yazısı' }),
        K.head('{baslik}', [W * 0.06, H * 0.11, W * 0.88, H * 0.075], { size: 72, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.person('kisi', [(W - pw) / 2, H * 0.22, pw, ph], 'polaroid', { rot: -4, caption: '{not}' }),
        K.plate('kisi', [W * 0.08, H * 0.72, W * 0.84, H * 0.1], { phone: false }),
        K.foot('split'));
    },
  }),

  // 10) Yeni danışman: altıgen fotoğraf
  T('ko-yeni-altigen', {
    label: 'Ekibimize katıldı (altıgen)', desc: 'Altıgen fotoğraf, etiket, büyük ad',
    fields: [stilF('Neon'), F('etiket', 'Etiket', 'EKİBİMİZE KATILDI'), personF(), F('alt', 'Kısa mesaj', 'Gayrimenkulde güvenilir yol arkadaşınız')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, hw = Math.min(W * 0.5, H * 0.44 / 1.15), hh = hw * 1.15, y = H * 0.07, b = y + hh;
      return out(K.bg('stripes'),
        K.person('kisi', [(W - hw) / 2, y, hw, hh], 'hex'),
        K.pill('{etiket}', [W * 0.24, b + H * 0.03, W * 0.52, H * 0.05], { key: 'etiket', size: 26 }),
        K.head('{kisi}', [W * 0.06, b + H * 0.095, W * 0.88, H * 0.085], { size: 88, maxLines: 1, name: 'Ad soyad' }),
        K.text('{kisi.unvan}', [W * 0.1, b + H * 0.18, W * 0.8, H * 0.045], { size: 34, w: 500, name: 'Unvan' }),
        K.text('{alt}', [W * 0.1, b + H * 0.235, W * 0.8, H * 0.045], { size: 28, w: 500, color: 'light@0.85', key: 'alt', name: 'Kısa mesaj' }),
        K.foot('split'));
    },
  }),

  // 11) Yeni danışman: solda dikey dev yazı
  T('ko-yeni-dikey', {
    label: 'Yeni (dikey dev yazı)', desc: 'Solda dikey dev kelime, sağda kişi, alt kart', cutout: true,
    fields: [stilF('3D'), F('dev', 'Dikey kelime', 'YENİ'), F('baslik', 'Başlık', 'HOŞ GELDİN'), personF(), F('alt', 'Kısa mesaj', 'Kadromuza katıldı')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bt = H * 0.64, len = H * 0.84, th = W * 0.24;
      const dev = K.plain('{dev}', [W * 0.14 - len / 2, H * 0.55 - th / 2, len, th], { font: 'heading', w: 900, size: 260, color: 'secondary@0.55', upper: true, key: 'dev', name: 'Dikey kelime' }); dev.rot = -90;
      return out(K.bg('grad', { angle: 200 }),
        k.logo([W * 0.03, H * 0.025, W * 0.24, H * 0.06], 'photo', { align: 'l' }),
        dev,
        K.person('kisi', [W * 0.3, H * 0.05, W * 0.66, bt - H * 0.02]),
        K.lk.panel(k.rect([W * 0.28, bt, W * 0.69, H - bt - H * 0.04], { fill: 'dark@0.85', radius: 24 * u, name: 'Alt kart' })),
        K.head('{baslik}', [W * 0.32, bt + H * 0.025, W * 0.6, H * 0.08], { size: 80, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.plate('kisi', [W * 0.32, bt + H * 0.12, W * 0.6, H * 0.09], { align: 'left', size: 44 }),
        K.text('{alt}', [W * 0.32, bt + H * 0.225, W * 0.6, H * 0.045], { size: 28, align: 'left', color: 'secondary^dark', key: 'alt', name: 'Kısa mesaj' }));
    },
  }),

  // 12) İki yeni kişi: iç içe geçmiş iki daire
  T('ko-yeni-ikili', {
    label: 'Ekibimiz büyüyor (iki kişi)', desc: 'İç içe iki yuvarlak fotoğraf, iki ad',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'EKİBİMİZ BÜYÜYOR'), F('ust', 'El yazısı', 'Hoş geldiniz'), ...P2, F('alt', 'Mesaj', 'Yeni danışmanlarımızla daha güçlüyüz', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, d = Math.min(W * 0.42, H * 0.32), y = H * 0.21, b = y + d;
      return out(K.bg('spot', { y: 0.35 }),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.88, H * 0.085], { size: 88, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.script('{ust}', [W * 0.1, H * 0.125, W * 0.8, H * 0.065], { size: 60, key: 'ust', name: 'El yazısı' }),
        K.person('kisi', [W * 0.5 - d * 0.92, y, d, d], 'circle', { name: '1. kişi fotoğrafı' }),
        K.person('kisi2', [W * 0.5 - d * 0.08, y, d, d], 'circle', { name: '2. kişi fotoğrafı' }),
        K.plate('kisi', [W * 0.03, b + H * 0.035, W * 0.46, H * 0.085], { size: 40 }),
        K.plate('kisi2', [W * 0.51, b + H * 0.035, W * 0.46, H * 0.085], { size: 40, nameLabel: '2. ad soyad' }),
        K.text('{alt}', [W * 0.1, b + H * 0.14, W * 0.8, H * 0.08], { size: 30, w: 500, maxLines: 2, key: 'alt', name: 'Mesaj' }),
        K.foot('split'));
    },
  }),

  // 13) Satıldı: fotoğraf + damga, altta danışman
  T('ko-satildi-damga', {
    label: 'Satıldı (damga + danışman)', desc: 'Fotoğraf üstünde damga, altta danışman ve tebrik', photos: 1,
    fields: [stilF('Krom'), F('damga', 'Damga', 'SATILDI', { type: 'choice', options: ['SATILDI', 'KİRALANDI', 'REZERVE'] }), F('baslik', 'Başlık', 'Hayırlı olsun'), personF(), F('alt', 'Mülk', '3+1 Daire · {yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, d = H * 0.17, tx = W * 0.1 + d;
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        k.photo('foto1', [0, 0, W, H * 0.6], { name: 'Fotoğraf' }),
        k.rect([0, H * 0.4, W, H * 0.2], { fill: 'dark@0', fill2: 'dark@0.8', angle: 180, name: 'Geçiş' }),
        K.stamp('{damga}', [W * 0.16, H * 0.2, W * 0.68, H * 0.15], -10),
        K.person('kisi', [W * 0.06, H * 0.53, d, d], 'circle'),
        K.script('{baslik}', [tx, H * 0.61, W * 0.92 - tx, H * 0.06], { size: 56, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.plate('kisi', [tx, H * 0.675, W * 0.92 - tx, H * 0.085], { align: 'left', size: 44 }),
        K.text('{alt}', [W * 0.06, H * 0.79, W * 0.88, H * 0.05], { size: 32, w: 700, key: 'alt', name: 'Mülk' }),
        K.foot('split'));
    },
  }),

  // 14) Kiralandı: köşeden geçen eğik şerit
  T('ko-kiralandi-serit', {
    label: 'Kiralandı (köşe şerit)', desc: 'Tam fotoğraf, köşede eğik şerit, altta danışman', photos: 1,
    fields: [stilF('3D'), F('serit', 'Şerit yazısı', 'KİRALANDI'), F('baslik', 'Başlık', 'Yeni sahibine hayırlı olsun'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, ph = H * 0.27, pw = ph * 0.82, cx = W * 0.8, cy = H * 0.13, bw = W * 0.9, bh = H * 0.075;
      const band = K.lk.accent(k.rect([cx - bw / 2, cy - bh / 2, bw, bh], { fill: 'secondary', name: 'Eğik şerit' })); band.rot = 35;
      const st = K.plain('{serit}', [cx - bw * 0.3, cy - bh / 2, bw * 0.6, bh], { font: 'heading', w: 900, size: 48, upper: true, tr: 60, color: 'on:secondary', key: 'serit', name: 'Şerit yazısı' }); st.rot = 35;
      return out(K.bg('photo', { from: 0.45 }), band, st,
        K.person('kisi', [W * 0.06, H * 0.62, pw, ph], 'rounded', { radius: 28 * u }),
        K.head('{baslik}', [W * 0.1 + pw, H * 0.63, W * 0.84 - pw, H * 0.15], { size: 60, maxLines: 2, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.plate('kisi', [W * 0.1 + pw, H * 0.79, W * 0.84 - pw, H * 0.085], { align: 'left', size: 40 }),
        k.logo([W * 0.62, H * 0.9, W * 0.32, H * 0.06], 'photo', { align: 'r' }));
    },
  }),

  // 15) Teşekkür: kemerli ev fotoğrafı + yanında kişi
  T('ko-satildi-tesekkur', {
    label: 'Teşekkürler (kemer + kişi)', desc: 'Kemer içinde ev, yanında danışman, teşekkür', photos: 1, cutout: true,
    fields: [stilF('Cam'), F('ust', 'El yazısı', 'Teşekkürler'), F('baslik', 'Başlık', 'BİR MÜLKÜ DAHA SAHİBİNE KAVUŞTURDUK'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, top = H * 0.3, bt = K.bandTop;
      return out(K.bg('grad'),
        K.script('{ust}', [W * 0.06, H * 0.03, W * 0.88, H * 0.1], { size: 110, key: 'ust', name: 'El yazısı' }),
        K.head('{baslik}', [W * 0.06, H * 0.14, W * 0.88, H * 0.13], { size: 60, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([W * 0.05, top - 10 * u, W * 0.52, bt - top - H * 0.03], { stroke: 'secondary', sw: 6 * u, radius: W * 0.26, name: 'Kemer çerçeve' })),
        k.photo('foto1', [W * 0.065, top + 4 * u, W * 0.49, bt - top - H * 0.05], { mask: 'arch', name: 'Ev fotoğrafı' }),
        K.person('kisi', [W * 0.44, top, W * 0.56, bt - top]),
        K.plate('kisi', [W * 0.52, bt - H * 0.12, W * 0.45, H * 0.1], { band: 'dark@0.75', radius: 20 * u, size: 40 }),
        K.foot('band'));
    },
  }),

  // 16) İlan kartı: üstte yuvarlak köşeli fotoğraf, kenarında danışman
  T('ko-ilan-kart', {
    label: 'İlan kartı (danışmanlı)', desc: 'Fotoğraf kartı, fiyat etiketi, ikonlu özellikler, danışman', photos: 1,
    fields: [stilF('Cam'), F('fiyat', 'Fiyat', '4.250.000 ₺'), F('baslik', 'Başlık', 'Satılık 3+1 Daire'), F('konum', 'Konum', '{yer}'), F('oda', 'Oda', '3+1'), F('m2', 'm²', '145 m²'), F('kat', 'Kat', '3. kat'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = H * 0.15, fy = H * 0.73, ic = H * 0.045;
      const feats = [['ev', '{oda}', 'oda'], ['etiket', '{m2}', 'm2'], ['anahtar', '{kat}', 'kat']];
      return out(K.bg('grad', { angle: 120 }),
        K.lk.panel(k.rect([W * 0.04, H * 0.03, W * 0.92, H * 0.52], { fill: 'light@0.1', radius: 40 * u, name: 'Kart' })),
        k.photo('foto1', [W * 0.05, H * 0.04, W * 0.9, H * 0.5], { radius: 34 * u, name: 'Fotoğraf' }),
        K.pill('{fiyat}', [W * 0.08, H * 0.465, W * 0.46, H * 0.07], { key: 'fiyat', size: 44, upper: false, tr: 0 }),
        K.person('kisi', [W * 0.72, H * 0.47, d, d], 'circle'),
        K.head('{baslik}', [W * 0.05, H * 0.575, W * 0.6, H * 0.07], { size: 56, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.icon('konum', [W * 0.05, H * 0.655, H * 0.035, H * 0.035], { name: 'İkon: konum' }),
        K.text('{konum}', [W * 0.06 + H * 0.04, H * 0.65, W * 0.5, H * 0.045], { size: 28, align: 'left', key: 'konum', name: 'Konum' }),
        K.plain('{kisi}', [W * 0.62, H * 0.475 + d + H * 0.01, W * 0.36, H * 0.04], { font: 'heading', w: 800, size: 28, name: 'Ad soyad' }),
        K.plain('{kisi.unvan}', [W * 0.62, H * 0.515 + d + H * 0.01, W * 0.36, H * 0.03], { size: 20, color: 'light@0.8', name: 'Unvan' }),
        feats.map(([id, b, key], i) => [
          K.lk.panel(k.rect([W * 0.05 + i * W * 0.31, fy, W * 0.28, H * 0.08], { fill: 'light@0.1', radius: 18 * u, name: 'Özellik kutusu' })),
          K.icon(id, [W * 0.07 + i * W * 0.31, fy + (H * 0.08 - ic) / 2, ic, ic]),
          K.plain(b, [W * 0.08 + i * W * 0.31 + ic, fy, W * 0.27 - ic - W * 0.02, H * 0.08], { font: 'heading', w: 800, size: 32, align: 'left', key, name: 'Özellik' })]),
        K.foot('split'));
    },
  }),

  // 17) İlan: tam fotoğraf, sağda dikey cam panel
  T('ko-ilan-cam-yan', {
    label: 'İlan (yan cam panel)', desc: 'Tam fotoğraf, sağda cam panel: başlık, özellikler, fiyat', photos: 1,
    fields: [stilF('Cam'), F('etiket', 'Etiket', 'SATILIK'), F('baslik', 'Başlık', 'Bahçeli Müstakil Villa'), F('ozellikler', 'Özellikler (her satır bir madde)', '4+1\n280 m²\nHavuzlu\nOtoparklı', { type: 'area' }), F('fiyat', 'Fiyat', '12.500.000 ₺'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, x = W * 0.53, w = W * 0.41, d = H * 0.12;
      return out(k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }),
        k.rect([0, H * 0.72, W, H * 0.28], { fill: 'dark@0', fill2: 'dark@0.92', angle: 180, name: 'Alt geçiş' }),
        K.lk.panel(k.rect([W * 0.5, H * 0.05, W * 0.46, H * 0.68], { fill: 'dark@0.55', radius: 30 * u, name: 'Cam panel' })),
        K.pill('{etiket}', [x, H * 0.08, W * 0.26, H * 0.05], { key: 'etiket', size: 24 }),
        K.head('{baslik}', [x, H * 0.15, w, H * 0.2], { size: 64, maxLines: 3, align: 'left', key: 'baslik', name: 'Başlık' }),
        [0, 1, 2, 3].map(i => [K.icon('onay', [x, H * 0.38 + i * H * 0.055 + H * 0.008, H * 0.03, H * 0.03]),
          K.plain(`{ozellikler:satir${i}}`, [x + H * 0.04, H * 0.38 + i * H * 0.055, w - H * 0.04, H * 0.045], { size: 30, align: 'left', key: 'ozellikler', name: 'Özellik ' + (i + 1) })]),
        K.head('{fiyat}', [x, H * 0.62, w, H * 0.08], { size: 54, maxLines: 1, align: 'left', upper: false, color: 'secondary', key: 'fiyat', name: 'Fiyat' }),
        K.person('kisi', [W * 0.05, H * 0.8, d, d], 'circle'),
        K.plate('kisi', [W * 0.08 + d, H * 0.81, W * 0.44, H * 0.08], { align: 'left', size: 36 }),
        k.logo([W * 0.62, H * 0.83, W * 0.33, H * 0.07], 'photo', { align: 'r' }));
    },
  }),

  // 18) İlan: iki fotoğraf (büyük + eğik küçük)
  T('ko-ilan-ikifoto', {
    label: 'İlan (iki fotoğraf)', desc: 'Büyük fotoğraf, üstüne eğik küçük fotoğraf, solda başlık ve fiyat', photos: 2,
    fields: [stilF('Neon'), F('etiket', 'Etiket', 'YENİ İLAN'), F('baslik', 'Başlık', 'Deniz Manzaralı 2+1 Daire'), F('fiyat', 'Fiyat', '6.900.000 ₺'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = H * 0.1;
      const fr = k.rect([W * 0.51, H * 0.41, W * 0.44, H * 0.28], { fill: '#ffffff', name: 'Küçük fotoğraf çerçevesi' }); fr.rot = 4; fr.roles.fill = null;
      fr.effects = [K.fx({}, [['drop', { dx: 0, dy: Math.round(12 * u), blur: Math.round(26 * u), opacity: 45, color: '#000000' }]]).effects[0]];
      const p2 = k.photo('foto2', [W * 0.525, H * 0.42, W * 0.41, H * 0.26], { name: 'Küçük fotoğraf' }); p2.rot = 4;
      return out(k.rect([0, 0, W, H], { fill: 'dark', fill2: 'primary', angle: 170, name: 'Zemin' }),
        k.photo('foto1', [0, 0, W, H * 0.55], { name: 'Büyük fotoğraf' }),
        fr, p2,
        K.pill('{etiket}', [W * 0.06, H * 0.6, W * 0.3, H * 0.05], { key: 'etiket', size: 24 }),
        K.head('{baslik}', [W * 0.06, H * 0.67, W * 0.42, H * 0.15], { size: 52, maxLines: 3, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.head('{fiyat}', [W * 0.06, H * 0.83, W * 0.44, H * 0.06], { size: 46, maxLines: 1, align: 'left', upper: false, color: 'secondary', key: 'fiyat', name: 'Fiyat' }),
        K.person('kisi', [W * 0.55, H * 0.73, d, d], 'circle'),
        K.plate('kisi', [W * 0.58 + d, H * 0.735, W * 0.39 - d, H * 0.075], { align: 'left', size: 32 }),
        k.logo([W * 0.56, H * 0.885, W * 0.38, H * 0.06], 'photo', { align: 'r' }));
    },
  }),

  // 19) İlan: dev fiyat tipografisi
  T('ko-ilan-dev-fiyat', {
    label: 'İlan (dev fiyat)', desc: 'Fotoğraf şeridi, dev fiyat yazısı, köşede danışman', photos: 1, cutout: true,
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'SATILIK VİLLA'), F('fiyat', 'Fiyat', '9.750.000 ₺'), F('alt', 'Detaylar', '5+1 · 320 m² · Havuz · Bahçe\n{yer}', { type: 'area' }), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx;
      return out(K.bg('spot', { y: 0.6 }),
        K.head('{baslik}', [W * 0.06, H * 0.035, W * 0.88, H * 0.075], { size: 72, maxLines: 1, tr: 80, key: 'baslik', name: 'Başlık' }),
        k.photo('foto1', [W * 0.06, H * 0.125, W * 0.88, H * 0.38], { radius: 28 * u, name: 'Fotoğraf' }),
        K.head('{fiyat}', [W * 0.04, H * 0.52, W * 0.92, H * 0.12], { size: 150, maxLines: 1, upper: false, key: 'fiyat', name: 'Fiyat' }),
        K.person('kisi', [W * 0.6, H * 0.65, W * 0.4, H * 0.35]),
        K.text('{alt}', [W * 0.06, H * 0.665, W * 0.52, H * 0.11], { size: 32, maxLines: 2, align: 'left', key: 'alt', name: 'Detaylar' }),
        K.plate('kisi', [W * 0.06, H * 0.79, W * 0.52, H * 0.08], { align: 'left', size: 38 }),
        k.logo([W * 0.06, H * 0.895, W * 0.3, H * 0.06], 'photo', { align: 'l' }));
    },
  }),

  // 20) Özel gün: kemerden taşan kişi, ışın zemin
  T('ko-ozelgun-kemer', {
    label: 'Özel gün (kemerden taşan kişi)', desc: 'Kutlama yazısı, kemerden taşan danışman', cutout: true,
    fields: [stilF('Altın'), F('gun', 'Kutlama', 'Yeni Yılınız Kutlu Olsun'), personF(), F('alt', 'Alt satır', 'Sağlık, mutluluk ve bereket dileriz')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, ph = H * 0.5, pw = ph * 0.82;
      return out(K.bg('rays', { y: 0.55 }),
        K.script('{gun}', [W * 0.06, H * 0.03, W * 0.88, H * 0.16], { size: 96, maxLines: 2, lh: 1.05, key: 'gun', name: 'Kutlama' }),
        K.person('kisi', [(W - pw) / 2, H * 0.2, pw, ph], 'popArch'),
        K.plate('kisi', [W * 0.08, H * 0.72, W * 0.84, H * 0.09], { size: 46 }),
        K.text('{alt}', [W * 0.1, H * 0.815, W * 0.8, H * 0.045], { size: 28, w: 500, key: 'alt', name: 'Alt satır' }),
        K.foot('center', { h: 64 }));
    },
  }),

  // 21) Özel gün: üç kişilik ekip satırı
  T('ko-ozelgun-ekip', {
    label: 'Özel gün (ekip)', desc: 'İkon, kutlama başlığı, üç kişilik ekip satırı',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'İYİ BAYRAMLAR'), F('alt', 'El yazısı', 'Sevdiklerinizle nice güzel bayramlar'), ...people(3)],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, d = Math.min(W * 0.25, H * 0.19), g = W * 0.06, x0 = (W - 3 * d - 2 * g) / 2, y = H * 0.47;
      return out(K.bg('spot', { y: 0.2 }), K.bg('dots', { n: 24 }),
        K.lk.accent(K.icon('hediye', [W * 0.41, H * 0.05, W * 0.18, W * 0.18], { name: 'İkon' })),
        K.head('{baslik}', [W * 0.06, H * 0.05 + W * 0.2, W * 0.88, H * 0.1], { size: 92, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        K.script('{alt}', [W * 0.06, H * 0.155 + W * 0.2, W * 0.88, H * 0.06], { size: 48, key: 'alt', name: 'El yazısı' }),
        [0, 1, 2].map(i => {
          const x = x0 + i * (d + g);
          return [K.person(slot(i), [x, y, d, d], 'circle', { name: (i + 1) + '. kişi fotoğrafı' }),
            K.plain(`{${slot(i)}}`, [x - g / 2, y + d + H * 0.025, d + g, H * 0.04], { font: 'heading', w: 800, size: 28, maxLines: 1, name: (i + 1) + '. kişi adı' }),
            K.plain(`{${slot(i)}.unvan}`, [x - g / 2, y + d + H * 0.065, d + g, H * 0.03], { size: 20, color: 'light@0.8', name: (i + 1) + '. unvan' })];
        }),
        K.foot('center', { h: 64 }));
    },
  }),

  // 22) Özel gün: çift çerçeve, zarif ortalı mesaj, küçük fotoğraf
  T('ko-ozelgun-cerceve', {
    label: 'Özel gün (zarif çerçeve)', desc: 'Çift çerçeve, ortada mesaj, altta küçük fotoğraf ve imza',
    fields: [stilF('Altın'), F('gun', 'Kutlama', 'Anneler Gününüz Kutlu Olsun'), F('alt', 'Mesaj', 'Hayatımıza dokunan bütün annelerin bu özel gününü sevgiyle kutlarız.', { type: 'area' }), personF(), F('imza', 'İmza satırı', '{kisi} ve {firma} ailesi')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = H * 0.13;
      return out(K.bg('frame'),
        k.logo([W * 0.3, H * 0.075, W * 0.4, H * 0.07], 'photo', { align: 'c' }),
        K.script('{gun}', [W * 0.1, H * 0.2, W * 0.8, H * 0.17], { size: 100, maxLines: 2, lh: 1.05, key: 'gun', name: 'Kutlama' }),
        K.lk.accent(k.rect([W * 0.4, H * 0.39, W * 0.2, 4 * u], { fill: 'secondary', name: 'Ayraç' })),
        K.text('{alt}', [W * 0.14, H * 0.42, W * 0.72, H * 0.16], { size: 34, w: 500, maxLines: 4, lh: 1.3, key: 'alt', name: 'Mesaj' }),
        K.person('kisi', [(W - d) / 2, H * 0.62, d, d], 'circle'),
        K.plain('{imza}', [W * 0.1, H * 0.64 + d, W * 0.8, H * 0.05], { font: 'heading', w: 800, size: 32, key: 'imza', name: 'İmza satırı' }),
        K.plain('{kisi.unvan}', [W * 0.1, H * 0.69 + d, W * 0.8, H * 0.035], { size: 24, color: 'light@0.8', name: 'Unvan' }));
    },
  }),

  // 23) Bilgi: ipucu listesi + köşede kişi
  T('ko-bilgi-ipucu', {
    label: 'İpucu (danışman anlatıyor)', desc: 'Numaralı üç madde, sağ altta danışman', cutout: true,
    fields: [stilF('3D'), F('etiket', 'Etiket', 'EMLAK İPUCU'), F('baslik', 'Başlık', 'Ev alırken dikkat edilecek 3 şey'),
      F('m1', '1. madde', 'Tapu ve imar durumunu sorgulayın'), F('m2', '2. madde', 'Aidat ve ortak giderleri öğrenin'), F('m3', '3. madde', 'Binanın deprem raporunu isteyin'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, n = H * 0.065, bt = K.bandTop;
      return out(K.bg('split', { vertical: true, at: 0.62, fill: 'secondary@0.14' }),
        K.pill('{etiket}', [W * 0.06, H * 0.05, W * 0.34, H * 0.05], { key: 'etiket', size: 24 }),
        K.head('{baslik}', [W * 0.06, H * 0.12, W * 0.88, H * 0.18], { size: 76, maxLines: 3, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.person('kisi', [W * 0.55, H * 0.4, W * 0.47, bt - H * 0.4]),
        [0, 1, 2].map(i => {
          const y = H * 0.34 + i * H * 0.13;
          return [K.lk.accent(k.ellipse([W * 0.06, y, n, n], { fill: 'secondary', name: (i + 1) + '. numara zemini' })),
            K.plain(String(i + 1), [W * 0.06, y, n, n], { font: 'heading', w: 900, size: 44, color: 'on:secondary', name: (i + 1) + '. numara' }),
            K.text(`{m${i + 1}}`, [W * 0.08 + n, y - H * 0.01, W * 0.44 - n, H * 0.1], { size: 32, maxLines: 3, align: 'left', key: 'm' + (i + 1), name: (i + 1) + '. madde' })];
        }),
        K.plate('kisi', [W * 0.56, bt - H * 0.105, W * 0.4, H * 0.09], { band: 'dark@0.8', radius: 18 * u, size: 34 }),
        K.foot('band'));
    },
  }),

  // 24) Bilgi: soru ve cevap
  T('ko-bilgi-soru-cevap', {
    label: 'Soru & cevap', desc: 'Büyük soru işareti, soru, cevap kartı, cevaplayan danışman',
    fields: [stilF('Neon'), F('soru', 'Soru', 'Tapu harcını kim öder?'), F('cevap_baslik', 'Cevap başlığı', 'Cevap'),
      F('cevap', 'Cevap', 'Tapu harcı satış bedelinin %4\'üdür ve kanunen alıcı ile satıcı arasında yarı yarıya paylaşılır. Taraflar aksini de kararlaştırabilir.', { type: 'area' }), personF(), F('etiket', 'Kişi etiketi', 'Cevaplayan')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, q = H * 0.12, d = H * 0.12;
      return out(K.bg('grad'),
        K.lk.accent(K.icon('soru', [W * 0.06, H * 0.05, q, q], { name: 'Soru işareti' })),
        K.head('{soru}', [W * 0.08 + q, H * 0.04, W * 0.86 - q, H * 0.15], { size: 64, maxLines: 3, align: 'left', key: 'soru', name: 'Soru' }),
        K.lk.panel(k.rect([W * 0.06, H * 0.23, W * 0.88, H * 0.43], { fill: 'light@0.1', radius: 30 * u, name: 'Cevap kartı' })),
        K.script('{cevap_baslik}', [W * 0.1, H * 0.25, W * 0.8, H * 0.065], { size: 56, align: 'left', key: 'cevap_baslik', name: 'Cevap başlığı' }),
        K.text('{cevap}', [W * 0.1, H * 0.33, W * 0.8, H * 0.31], { size: 36, w: 500, maxLines: 7, lh: 1.3, align: 'left', key: 'cevap', name: 'Cevap' }),
        K.person('kisi', [W * 0.07, H * 0.7, d, d], 'circle'),
        K.text('{etiket}', [W * 0.11 + d, H * 0.7, W * 0.5, H * 0.035], { size: 22, tr: 120, upper: true, align: 'left', color: 'secondary^dark', key: 'etiket', name: 'Kişi etiketi' }),
        K.plate('kisi', [W * 0.11 + d, H * 0.74, W * 0.6, H * 0.08], { align: 'left', size: 38 }),
        K.foot('split'));
    },
  }),

  // 25) Bilgi: kontrol listesi
  T('ko-bilgi-liste', {
    label: 'Kontrol listesi', desc: 'Beş maddelik onaylı liste, köşede danışman',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Satış öncesi kontrol listesi'),
      F('m1', '1. madde', 'Tapu bilgileri güncel mi?'), F('m2', '2. madde', 'Borç ve ipotek sorgusu yapıldı mı?'), F('m3', '3. madde', 'Fotoğraflar profesyonel çekildi mi?'), F('m4', '4. madde', 'Doğru fiyat için ekspertiz alındı mı?'), F('m5', '5. madde', 'Gerekli belgeler hazır mı?'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = H * 0.13, rh = H * 0.09, ic = H * 0.045;
      return out(K.bg('diag', { pts: [[0, 0.3], [1, 0.12], [1, 1], [0, 1]] }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.6, H * 0.17], { size: 66, maxLines: 3, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.person('kisi', [W * 0.94 - d, H * 0.04, d, d], 'circle'),
        K.plain('{kisi}', [W * 0.66, H * 0.055 + d, W * 0.32, H * 0.035], { font: 'heading', w: 800, size: 24, name: 'Ad soyad' }),
        [1, 2, 3, 4, 5].map(i => {
          const y = H * 0.25 + (i - 1) * H * 0.11;
          return [K.lk.panel(k.rect([W * 0.06, y, W * 0.88, rh], { fill: 'light@0.1', radius: 20 * u, showIf: `{m${i}}`, name: i + '. satır' })),
            K.icon('onay', [W * 0.09, y + (rh - ic) / 2, ic, ic], { name: i + '. onay' }),
            K.plain(`{m${i}}`, [W * 0.11 + ic, y, W * 0.8 - ic, rh], { size: 30, maxLines: 2, align: 'left', key: 'm' + i, name: i + '. madde' })];
        }),
        K.foot('split'));
    },
  }),

  // 26) Ekip ızgarası: altı kişi
  T('ko-ekip-izgara', {
    label: 'Ekip ızgarası (6 kişi)', desc: 'Üçe iki fotoğraf ızgarası, ad ve unvan',
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'UZMAN KADROMUZ'), F('ust', 'El yazısı', 'Sizin için buradayız'), ...people(6)],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, c = Math.min(W * 0.26, H * 0.19), ch = c * 1.1;
      return out(K.bg('grad'),
        K.head('{baslik}', [W * 0.06, H * 0.035, W * 0.88, H * 0.08], { size: 84, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.script('{ust}', [W * 0.1, H * 0.115, W * 0.8, H * 0.055], { size: 50, key: 'ust', name: 'El yazısı' }),
        [0, 1, 2, 3, 4, 5].map(i => {
          const cx = W * (0.2 + (i % 3) * 0.3), y = H * (i < 3 ? 0.19 : 0.505), x = cx - c / 2;
          return [K.lk.panel(k.rect([x - 6 * u, y - 6 * u, c + 12 * u, ch + 12 * u], { fill: 'light@0.12', radius: 26 * u, name: (i + 1) + '. çerçeve' })),
            k.photo(slot(i), [x, y, c, ch], { radius: 22 * u, name: (i + 1) + '. kişi fotoğrafı' }),
            K.plain(`{${slot(i)}}`, [cx - W * 0.145, y + ch + H * 0.015, W * 0.29, H * 0.04], { font: 'heading', w: 800, size: 28, name: (i + 1) + '. kişi adı' }),
            K.plain(`{${slot(i)}.unvan}`, [cx - W * 0.145, y + ch + H * 0.055, W * 0.29, H * 0.03], { size: 20, color: 'light@0.8', name: (i + 1) + '. unvan' })];
        }),
        K.foot('center', { h: 60 }));
    },
  }),

  // 27) Ekip sırası: dört kişi yan yana kesik
  T('ko-ekip-sira', {
    label: 'Ekip yan yana (4 kişi)', desc: 'Dört kişi yan yana, altta ad bandı', cutout: true,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'BİR EKİBİZ'), F('ust', 'El yazısı', 'Güçlü kadro, doğru adres'), ...people(4)],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bt = H * 0.72, X = [0.2, 0.44, -0.04, 0.68];
      const draw = [3, 2, 1, 0];
      return out(K.bg('spot', { y: 0.4 }),
        K.head('{baslik}', [W * 0.06, H * 0.035, W * 0.88, H * 0.1], { size: 100, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.script('{ust}', [W * 0.1, H * 0.135, W * 0.8, H * 0.06], { size: 52, key: 'ust', name: 'El yazısı' }),
        draw.map(i => K.person(slot(i), [W * X[i], H * 0.22, W * 0.36, bt - H * 0.22], 'cut', { name: (i + 1) + '. kişi fotoğrafı' })),
        K.lk.panel(k.rect([0, bt, W, H * 0.13], { fill: 'dark@0.85', name: 'Ad bandı' })),
        [2, 0, 1, 3].map((i, c) => [
          K.plain(`{${slot(i)}}`, [W * 0.02 + c * W * 0.24, bt + H * 0.02, W * 0.24, H * 0.045], { font: 'heading', w: 800, size: 26, name: (i + 1) + '. kişi adı' }),
          K.plain(`{${slot(i)}.unvan}`, [W * 0.02 + c * W * 0.24, bt + H * 0.068, W * 0.24, H * 0.035], { size: 18, color: 'light@0.8', name: (i + 1) + '. unvan' })]),
        K.foot('center', { h: 60 }));
    },
  }),

  // 28) Ekip: üç altıgen kademeli
  T('ko-ekip-altigen', {
    label: 'Ekip (üç altıgen)', desc: 'Kademeli üç altıgen fotoğraf, adlar, başlık altta',
    fields: [stilF('3D'), ...people(3), F('baslik', 'Başlık', 'UZMAN KADROMUZ'), F('alt', 'Alt satır', 'Bölgenin en deneyimli danışmanları')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, hw = Math.min(W * 0.3, H * 0.28 / 1.15), hh = hw * 1.15;
      const pos = [[(W - hw) / 2, H * 0.05], [W * 0.07, H * 0.05 + hh * 0.62], [W * 0.93 - hw, H * 0.05 + hh * 0.62]];
      const ny = pos[1][1] + hh + H * 0.02;
      return out(K.bg('stripes'),
        pos.map(([x, y], i) => K.person(slot(i), [x, y, hw, hh], 'hex', { name: (i + 1) + '. kişi fotoğrafı' })),
        K.plain('{kisi}', [W * 0.37, H * 0.07 + hh, W * 0.26, H * 0.04], { font: 'heading', w: 800, size: 28, name: '1. kişi adı' }),
        K.plain('{kisi.unvan}', [W * 0.37, H * 0.11 + hh, W * 0.26, H * 0.03], { size: 20, color: 'light@0.8', name: '1. unvan' }),
        [1, 2].map(i => [K.plain(`{${slot(i)}}`, [pos[i][0] - W * 0.03, ny, hw + W * 0.06, H * 0.04], { font: 'heading', w: 800, size: 28, name: (i + 1) + '. kişi adı' }),
          K.plain(`{${slot(i)}.unvan}`, [pos[i][0] - W * 0.03, ny + H * 0.04, hw + W * 0.06, H * 0.03], { size: 20, color: 'light@0.8', name: (i + 1) + '. unvan' })]),
        K.head('{baslik}', [W * 0.06, ny + H * 0.095, W * 0.88, H * 0.08], { size: 80, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.1, ny + H * 0.18, W * 0.8, H * 0.045], { size: 28, w: 500, key: 'alt', name: 'Alt satır' }),
        K.foot('split'));
    },
  }),

  // 29) Kampanya: kişi solda, sağda kampanya sütunu
  T('ko-kampanya-danisman', {
    label: 'Kampanya (danışman solda)', desc: 'Solda kişi, sağda başlık, açıklama ve düğme', cutout: true,
    fields: [stilF('3D'), F('etiket', 'Etiket', 'KAMPANYA'), F('baslik', 'Başlık', 'EVİNİZİ DEĞERİNDE SATALIM'), F('alt', 'Açıklama', 'Ücretsiz ekspertiz, profesyonel çekim ve güçlü tanıtım bizden.', { type: 'area' }), F('cta', 'Düğme', 'HEMEN ARAYIN'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, x = W * 0.52, w = W * 0.44;
      return out(K.bg('rays', { x: 0.2, y: 0.8 }),
        K.person('kisi', [W * -0.04, H * 0.2, W * 0.56, H * 0.8]),
        K.pill('{etiket}', [x, H * 0.07, W * 0.32, H * 0.05], { key: 'etiket', size: 24 }),
        K.head('{baslik}', [x, H * 0.14, w, H * 0.3], { size: 68, maxLines: 4, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [x, H * 0.46, w, H * 0.12], { size: 30, w: 500, maxLines: 3, align: 'left', key: 'alt', name: 'Açıklama' }),
        K.pill('{cta}', [x, H * 0.6, W * 0.4, H * 0.065], { key: 'cta', size: 28 }),
        K.plate('kisi', [x, H * 0.69, w, H * 0.09], { align: 'left', size: 40, phone: true }),
        k.logo([x, H * 0.885, W * 0.32, H * 0.065], 'photo', { align: 'l' }));
    },
  }),

  // 30) Kampanya: ücretsiz değerleme, alt kartta danışman
  T('ko-kampanya-degerleme', {
    label: 'Ücretsiz değerleme', desc: 'Büyük ev ikonu, dev başlık, onaylı maddeler, alt kartta danışman',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'EVİNİZİN DEĞERİNİ ÜCRETSİZ ÖĞRENİN'), F('alt', 'Alt satır', '24 saat içinde detaylı rapor'),
      F('m1', '1. madde', 'Bölge analizi'), F('m2', '2. madde', 'Emsal karşılaştırma'), F('m3', '3. madde', 'Satış stratejisi'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, ic = H * 0.035, d = H * 0.12, cy = H * 0.76;
      return out(K.bg('diag', { pts: [[0, 0.75], [1, 0.55], [1, 1], [0, 1]] }),
        K.lk.accent(K.icon('ev', [W * 0.06, H * 0.05, H * 0.15, H * 0.15], { name: 'Ev ikonu' })),
        k.logo([W * 0.6, H * 0.06, W * 0.34, H * 0.07], 'photo', { align: 'r' }),
        K.head('{baslik}', [W * 0.06, H * 0.23, W * 0.88, H * 0.24], { size: 96, maxLines: 3, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.06, H * 0.48, W * 0.88, H * 0.05], { size: 34, align: 'left', color: 'secondary^dark', key: 'alt', name: 'Alt satır' }),
        [1, 2, 3].map(i => [K.icon('onay', [W * 0.06, H * 0.55 + (i - 1) * H * 0.06 + H * 0.005, ic, ic]),
          K.plain(`{m${i}}`, [W * 0.08 + ic, H * 0.55 + (i - 1) * H * 0.06, W * 0.8, H * 0.045], { size: 30, align: 'left', key: 'm' + i, name: i + '. madde' })]),
        K.lk.panel(k.rect([W * 0.05, cy, W * 0.9, H * 0.19], { fill: 'dark@0.6', radius: 30 * u, name: 'Danışman kartı' })),
        K.person('kisi', [W * 0.08, cy + (H * 0.19 - d) / 2, d, d], 'circle'),
        K.plate('kisi', [W * 0.11 + d, cy + H * 0.03, W * 0.5 - d, H * 0.09], { align: 'left', size: 34 }),
        K.pill('{kisi.telefon|telefon}', [W * 0.62, cy + H * 0.065, W * 0.3, H * 0.06], { size: 24, upper: false, tr: 0, name: 'Telefon' }));
    },
  }),

  // 31) Kampanya: geri sayım, daireden taşan kişi
  T('ko-kampanya-gerisayim', {
    label: 'Geri sayım (danışmanlı)', desc: 'Dev sayı, gün kaldı, daireden taşan kişi, düğme', cutout: true,
    fields: [stilF('Neon'), F('sayi', 'Sayı', '3'), F('birim', 'Birim', 'GÜN KALDI'), F('baslik', 'Açıklama', 'Lansmana özel fiyatlar için son günler'), F('cta', 'Düğme', 'YERİNİZİ AYIRTIN'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, pw = W * 0.42, ph = H * 0.42;
      return out(K.bg('spot', { x: 0.75, y: 0.3 }),
        K.head('{sayi}', [W * 0.04, H * 0.06, W * 0.5, H * 0.32], { size: 380, maxLines: 1, lh: 0.9, key: 'sayi', name: 'Sayı' }),
        K.head('{birim}', [W * 0.04, H * 0.39, W * 0.5, H * 0.08], { size: 64, maxLines: 1, key: 'birim', name: 'Birim' }),
        K.person('kisi', [W * 0.55, H * 0.08, pw, ph], 'popCircle', { d: pw }),
        K.plain('{kisi}', [W * 0.55, H * 0.51, pw, H * 0.04], { font: 'heading', w: 800, size: 30, name: 'Ad soyad' }),
        K.text('{baslik}', [W * 0.06, H * 0.58, W * 0.88, H * 0.1], { size: 40, w: 700, maxLines: 2, key: 'baslik', name: 'Açıklama' }),
        K.pill('{cta}', [W * 0.24, H * 0.71, W * 0.52, H * 0.07], { key: 'cta', size: 30 }),
        K.foot('split'));
    },
  }),

  // 32) Ödül: ortada yıldızdan taşan, iki yanda kişiler
  T('ko-odul-yildiz-ekip', {
    label: 'Ofisin yıldızları (3 kişi)', desc: 'Ortada yıldızdan taşan kişi, iki yanında ekip, ad bandı', cutout: true,
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'OFİSİMİZİN YILDIZLARI'), F('ust', 'El yazısı', '2026 yılının en iyileri'), ...people(3)],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, bt = H * 0.7;
      return out(K.bg('rays', { y: 0.45 }),
        K.head('{baslik}', [W * 0.06, H * 0.035, W * 0.88, H * 0.09], { size: 84, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.script('{ust}', [W * 0.1, H * 0.125, W * 0.8, H * 0.06], { size: 52, key: 'ust', name: 'El yazısı' }),
        K.person('kisi2', [W * 0.0, H * 0.32, W * 0.36, bt - H * 0.32], 'cut', { name: '2. kişi fotoğrafı' }),
        K.person('kisi3', [W * 0.64, H * 0.32, W * 0.36, bt - H * 0.32], 'cut', { name: '3. kişi fotoğrafı' }),
        K.person('kisi', [W * 0.3, H * 0.21, W * 0.4, bt - H * 0.21], 'popStar', { name: '1. kişi fotoğrafı' }),
        K.lk.panel(k.rect([0, bt, W, H * 0.14], { fill: 'dark@0.85', name: 'Ad bandı' })),
        [[1, 0.02], [0, 0.345], [2, 0.67]].map(([i, x]) => [
          K.plain(`{${slot(i)}}`, [W * x, bt + H * 0.022, W * 0.31, H * 0.05], { font: 'heading', w: 800, size: i ? 28 : 34, color: i ? 'light' : 'secondary^dark', name: (i + 1) + '. kişi adı' }),
          K.plain(`{${slot(i)}.unvan}`, [W * x, bt + H * 0.075, W * 0.31, H * 0.035], { size: 20, color: 'light@0.8', name: (i + 1) + '. unvan' })]),
        K.foot('center', { h: 60 }));
    },
  }),

  // 33) Ödül: dev kupa, yanında kişi
  T('ko-odul-kupa', {
    label: 'Kupa (kişi + dev kupa)', desc: 'Solda kişi, sağda ışıklı dev kupa ve başlık', cutout: true,
    fields: [stilF('Altın'), F('ust', 'El yazısı', 'Tebrikler'), F('baslik', 'Başlık', 'YILIN KUPASI'), personF(), F('alt', 'Not', 'Müşteri memnuniyetinde birinci', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, bt = K.bandTop, kw = Math.min(W * 0.36, H * 0.3);
      return out(K.bg('spot', { x: 0.72, y: 0.3 }),
        K.script('{ust}', [W * 0.06, H * 0.03, W * 0.88, H * 0.08], { size: 80, key: 'ust', name: 'El yazısı' }),
        K.lk.accent(K.icon('kupa', [W * 0.74 - kw / 2, H * 0.13, kw, kw], { name: 'Kupa' })),
        K.person('kisi', [W * -0.02, H * 0.13, W * 0.56, bt - H * 0.13]),
        K.head('{baslik}', [W * 0.52, H * 0.15 + kw, W * 0.44, H * 0.13], { size: 76, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        K.plate('kisi', [W * 0.52, H * 0.29 + kw, W * 0.44, H * 0.09], { size: 38 }),
        K.text('{alt}', [W * 0.54, H * 0.39 + kw, W * 0.4, H * 0.08], { size: 26, maxLines: 2, key: 'alt', name: 'Not' }),
        K.foot('band'));
    },
  }),

  // 34) Dergi kapağı: dev başlık arkada, kişi önde
  T('ko-dergi-kapak', {
    label: 'Dergi kapağı', desc: 'Dev dergi adı kişinin arkasında, kapak yazıları, ad bandı', cutout: true,
    fields: [stilF('Krom'), F('dergi', 'Dergi adı', 'YILDIZ'), F('yil', 'Yıl', '2026'), F('baslik', 'Kapak başlığı', 'YILIN DANIŞMANI'), F('alt', 'Kapak yazıları', '120 mutlu aile\n15 yıllık deneyim\nBölgenin bir numarası', { type: 'area' }), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, bt = H * 0.84;
      return out(K.bg('spot', { y: 0.35 }),
        K.head('{dergi}', [W * 0.03, H * 0.015, W * 0.94, H * 0.17], { size: 240, maxLines: 1, lh: 0.9, tr: 20, key: 'dergi', name: 'Dergi adı' }),
        K.person('kisi', [W * 0.2, H * 0.1, W * 0.84, bt - H * 0.1 + H * 0.02]),
        K.head('{yil}', [W * 0.04, H * 0.24, W * 0.3, H * 0.08], { size: 80, maxLines: 1, align: 'left', upper: false, color: 'secondary', key: 'yil', name: 'Yıl' }),
        K.head('{baslik}', [W * 0.04, H * 0.33, W * 0.34, H * 0.17], { size: 46, maxLines: 3, align: 'left', key: 'baslik', name: 'Kapak başlığı' }),
        K.text('{alt}', [W * 0.04, H * 0.52, W * 0.3, H * 0.16], { size: 28, maxLines: 4, lh: 1.35, align: 'left', key: 'alt', name: 'Kapak yazıları' }),
        K.lk.panel(k.rect([0, bt, W, H - bt], { fill: 'dark@0.92', name: 'Ad bandı' })),
        K.head('{kisi}', [W * 0.05, bt + H * 0.018, W * 0.6, H * 0.07], { size: 56, maxLines: 1, align: 'left', name: 'Ad soyad' }),
        K.text('{kisi.unvan}', [W * 0.05, bt + H * 0.09, W * 0.6, H * 0.04], { size: 26, align: 'left', color: 'secondary^dark', name: 'Unvan' }),
        k.logo([W * 0.66, bt + H * 0.03, W * 0.3, H * 0.09], 'photo', { align: 'r' }));
    },
  }),

  // 35) Rakamlarla: kişi solda, sağda üç dev sayı
  T('ko-rakamlar', {
    label: 'Rakamlarla biz', desc: 'Solda kişi, sağda üç büyük sayı ve açıklamaları', cutout: true,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'RAKAMLARLA BİZ'), F('s1', '1. sayı', '120+'), F('s1a', '1. açıklama', 'mutlu aile'), F('s2', '2. sayı', '15'), F('s2a', '2. açıklama', 'yıllık deneyim'), F('s3', '3. sayı', '300'), F('s3a', '3. açıklama', 'aktif ilan'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bt = K.bandTop, x = W * 0.5, w = W * 0.45;
      return out(K.bg('grad', { angle: 210 }),
        K.head('{baslik}', [W * 0.06, H * 0.035, W * 0.88, H * 0.09], { size: 92, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.person('kisi', [W * -0.04, H * 0.16, W * 0.54, bt - H * 0.16]),
        [1, 2, 3].map(i => {
          const y = H * 0.17 + (i - 1) * H * 0.22;
          return [K.head(`{s${i}}`, [x, y, w, H * 0.12], { size: 130, maxLines: 1, align: 'left', upper: false, key: 's' + i, name: i + '. sayı' }),
            K.text(`{s${i}a}`, [x, y + H * 0.12, w, H * 0.05], { size: 34, align: 'left', color: 'secondary^dark', key: `s${i}a`, name: i + '. açıklama' }),
            i < 3 ? K.lk.accent(k.rect([x, y + H * 0.19, w * 0.5, 4 * u], { fill: 'secondary', name: 'Ayraç' })) : null];
        }),
        K.pill('{kisi}', [W * 0.06, bt - H * 0.09, W * 0.4, H * 0.06], { size: 28, upper: false, tr: 0, name: 'Ad soyad' }),
        K.foot('band'));
    },
  }),

  // 36) Alıntı: dev tırnak, söz, imza
  T('ko-alinti', {
    label: 'Alıntı / müşteri sözü', desc: 'Dev tırnak işareti, söz, yuvarlak fotoğraf ve ad',
    fields: [stilF('Cam'), F('soz', 'Söz', 'Doğru danışmanla ev almak, bir ömürlük huzur demek. Her adımda yanımızdaydılar.', { type: 'area' }), personF(), F('etiket', 'Kişi etiketi', 'Danışmanımız')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = H * 0.14;
      return out(K.bg('stripes'),
        K.plain('“', [W * 0.05, H * 0.02, W * 0.3, H * 0.22], { font: 'heading', w: 900, size: 360, color: 'secondary', align: 'left', name: 'Tırnak işareti' }),
        K.plain('{soz}', [W * 0.1, H * 0.22, W * 0.8, H * 0.36], { font: 'heading', w: 700, size: 54, maxLines: 6, lh: 1.25, align: 'left', key: 'soz', name: 'Söz' }),
        K.lk.accent(k.rect([W * 0.1, H * 0.61, W * 0.16, 5 * u], { fill: 'secondary', name: 'Ayraç' })),
        K.person('kisi', [W * 0.1, H * 0.65, d, d], 'circle'),
        K.text('{etiket}', [W * 0.14 + d, H * 0.66, W * 0.6, H * 0.035], { size: 22, tr: 120, upper: true, align: 'left', color: 'secondary^dark', key: 'etiket', name: 'Kişi etiketi' }),
        K.plate('kisi', [W * 0.14 + d, H * 0.7, W * 0.6, H * 0.08], { align: 'left', size: 38 }),
        K.foot('split'));
    },
  }),

  // 37) İkili: yan yana iki kemer, etiketli
  T('ko-ikili-kemer', {
    label: 'Öne çıkanlar (iki kemer)', desc: 'Yan yana iki kemer fotoğraf, etiketler ve adlar',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'AYIN ÖNE ÇIKANLARI'), F('ust', 'El yazısı', 'Emekleri için teşekkürler'), ...P2, F('e1', '1. etiket', 'En çok satan'), F('e2', '2. etiket', 'En çok kiralayan')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, w = W * 0.4, h = H * 0.44, y = H * 0.2;
      return out(K.bg('split', { at: 0.62, fill: 'dark@0.3' }),
        K.head('{baslik}', [W * 0.06, H * 0.035, W * 0.88, H * 0.09], { size: 84, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.script('{ust}', [W * 0.1, H * 0.125, W * 0.8, H * 0.06], { size: 52, key: 'ust', name: 'El yazısı' }),
        [0, 1].map(i => {
          const x = i ? W * 0.53 : W * 0.07;
          return [K.person(slot(i), [x, y, w, h], 'arch', { name: (i + 1) + '. kişi fotoğrafı' }),
            K.pill(`{e${i + 1}}`, [x + w * 0.1, y + h - H * 0.03, w * 0.8, H * 0.055], { key: 'e' + (i + 1), size: 24, name: (i + 1) + '. etiket' }),
            K.plate(slot(i), [x - W * 0.02, y + h + H * 0.045, w + W * 0.04, H * 0.09], { size: 38, nameLabel: (i + 1) + '. ad soyad' })];
        }),
        K.foot('split'));
    },
  }),

  // 38) Yeni ofis: fotoğraf + ekip avatarları
  T('ko-yeni-ofis', {
    label: 'Yeni ofisimiz açıldı', desc: 'Ofis fotoğrafı, büyük başlık, adres, ekip avatarları', photos: 1,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'YENİ OFİSİMİZ AÇILDI'), F('adres', 'Adres', '{adres|yer}'), F('davet', 'Davet satırı', 'Açılışımıza davetlisiniz · 15 Ocak, 18.00'), ...people(4)],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, d = H * 0.11, step = d * 0.78, x0 = (W - (d + 3 * step)) / 2, ay = H * 0.67;
      return out(K.bg('photo', { from: 0.25 }),
        K.head('{baslik}', [W * 0.06, H * 0.42, W * 0.88, H * 0.16], { size: 104, maxLines: 2, lh: 0.98, key: 'baslik', name: 'Başlık' }),
        K.icon('konum', [W * 0.5 - H * 0.02, H * 0.585, H * 0.03, H * 0.03], { name: 'İkon: konum' }),
        K.text('{adres}', [W * 0.08, H * 0.615, W * 0.84, H * 0.045], { size: 30, key: 'adres', name: 'Adres' }),
        [3, 2, 1, 0].map(i => K.person(slot(i), [x0 + i * step, ay, d, d], 'circle', { name: (i + 1) + '. kişi fotoğrafı', ringColor: 'light' })),
        K.text('{davet}', [W * 0.06, ay + d + H * 0.03, W * 0.88, H * 0.05], { size: 30, w: 700, color: 'secondary^dark', key: 'davet', name: 'Davet satırı' }),
        K.foot('split'));
    },
  }),

  // 39) Doğum günü
  T('ko-dogum-gunu', {
    label: 'Doğum günü', desc: 'Konfeti, halkalı fotoğraf, hediye ikonu, iyi ki doğdun',
    fields: [stilF('Neon'), F('ust', 'El yazısı', 'İyi ki doğdun'), personF(), F('alt', 'Mesaj', 'Nice mutlu, sağlıklı ve başarılı yıllara!', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, d = Math.min(W * 0.48, H * 0.36), x = (W - d) / 2, y = H * 0.19;
      return out(K.bg('spot', { y: 0.35 }), K.bg('dots', { n: 48 }),
        K.script('{ust}', [W * 0.06, H * 0.04, W * 0.88, H * 0.12], { size: 120, key: 'ust', name: 'El yazısı' }),
        K.person('kisi', [x, y, d, d], 'circle'),
        K.lk.accent(K.icon('hediye', [x + d * 0.78, y + d * 0.7, d * 0.3, d * 0.3], { name: 'Hediye' })),
        K.head('{kisi}', [W * 0.06, y + d + H * 0.04, W * 0.88, H * 0.09], { size: 88, maxLines: 1, name: 'Ad soyad' }),
        K.text('{alt}', [W * 0.1, y + d + H * 0.14, W * 0.8, H * 0.09], { size: 32, w: 500, maxLines: 2, key: 'alt', name: 'Mesaj' }),
        K.foot('center', { h: 64 }));
    },
  }),

  // 40) Tebrik belgesi
  T('ko-tebrik-belgesi', {
    label: 'Tebrik belgesi', desc: 'Belge düzeni: çerçeve, el yazısı ad, mühür, imza',
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'TEBRİK BELGESİ'), F('ust', 'Üst satır', 'Bu belge'), personF(), F('alt', 'Belge metni', '2026 yılında gösterdiği üstün başarı ve müşteri memnuniyeti nedeniyle verilmiştir.', { type: 'area' }),
      F('muhur', 'Mühürdeki yazı', '2026'), F('imza', 'İmza adı', 'Ofis Müdürü'), F('imza_alt', 'İmza unvanı', '{firma}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = H * 0.13, sw = W * 0.2, sy = H * 0.6;
      return out(K.bg('frame'),
        k.logo([W * 0.3, H * 0.075, W * 0.4, H * 0.07], 'photo', { align: 'c' }),
        K.head('{baslik}', [W * 0.1, H * 0.165, W * 0.8, H * 0.08], { size: 72, maxLines: 1, tr: 120, key: 'baslik', name: 'Başlık' }),
        K.text('{ust}', [W * 0.1, H * 0.255, W * 0.8, H * 0.04], { size: 26, tr: 200, upper: true, color: 'secondary^dark', key: 'ust', name: 'Üst satır' }),
        K.script('{kisi}', [W * 0.08, H * 0.3, W * 0.84, H * 0.11], { size: 104, color: 'light', name: 'Ad soyad (el yazısı)' }),
        K.text('{alt}', [W * 0.14, H * 0.42, W * 0.72, H * 0.12], { size: 30, w: 500, maxLines: 3, lh: 1.3, key: 'alt', name: 'Belge metni' }),
        K.person('kisi', [(W - d) / 2 - W * 0.14, sy, d, d], 'circle'),
        K.medal('{muhur}', [W * 0.66, sy, sw]),
        K.lk.accent(k.rect([W * 0.12, H * 0.82, W * 0.4, 3 * u], { fill: 'secondary', name: 'İmza çizgisi' })),
        K.plain('{imza}', [W * 0.12, H * 0.83, W * 0.4, H * 0.045], { font: 'heading', w: 800, size: 30, name: 'İmza adı', key: 'imza' }),
        K.plain('{imza_alt}', [W * 0.12, H * 0.875, W * 0.4, H * 0.035], { size: 22, color: 'light@0.8', name: 'İmza unvanı', key: 'imza_alt' }));
    },
  }),
];
