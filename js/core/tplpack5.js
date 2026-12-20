// Şablon paketi 5 (0.38): kurumsal set. Ahmet'in çalışacağı firmanın paylaşım tarzı örnek alındı (koyu marka rengi zemin,
// ışıklı yıldız çerçeve, büyük sıra numarası, el yazısı tebrik, altta logo ve slogan bandı). Yalnız düzen alındı:
// marka, logo, renk, yazı ve kişiler müşteri kartından ve alanlardan gelir; örneklerdeki program ve marka adları kopyalanmadı.
import { makeFx } from './effects.js';
import { resolveColor } from './tplengine.js';

const P45 = ['post45', 'post11', 'post34', 'story'];
const kisiF = { key: 'kisi', label: 'Kişi (danışman, broker)', type: 'person' };
const fx = (L, list) => { L.effects = list; return L; };
// ışıklı çizgi / yıldız: dış parlama + iç parlama, marka açık tonunda
const glowOf = (ctx, k = 1) => {
  const c = resolveColor('secondary', ctx.colors).slice(0, 7);
  return [makeFx('glow', { size: Math.round(34 * ctx.u * k), opacity: 90, color: c }), makeFx('innerGlow', { size: Math.round(10 * ctx.u * k), opacity: 70, color: '#ffffff' })];
};
// arka plan: koyu marka zemini, ortada yumuşak ışık halesi ve ince yıldız tozu
function darkStage({ W, H, u }, k, { glowY = 0.5 } = {}) {
  const out = [
    k.rect([0, 0, W, H], { fill: 'primary', fill2: 'dark', angle: 90, name: 'Zemin (marka rengi)' }),
    k.ellipse([-W * 0.35, H * glowY - W * 0.85, W * 1.7, W * 1.7], { fill: 'secondary@0.42', fill2: 'secondary@0', radial: true, name: 'Işık halesi' }),
    k.ellipse([W * 0.1, H * glowY - W * 0.4, W * 0.8, W * 0.8], { fill: 'light@0.22', fill2: 'light@0', radial: true, name: 'Işık merkezi' }),
  ];
  // yıldız tozu: sabit tohumla küçük parlak noktalar
  let s = 11; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 26; i++) {
    const r = (2 + rnd() * 5) * u, x = rnd() * W, y = rnd() * H;
    const d = k.ellipse([x, y, r, r], { fill: 'light@' + (0.25 + rnd() * 0.5).toFixed(2), name: 'Yıldız tozu' }); out.push(d);
  }
  return out;
}
// üst başlık: beyaz şerit içinde bölge, kalın satır, ince satır (iki çizgi arasında)
function headerBlock({ W, u, sq }, k, top) {
  const s = sq ? 0.85 : 1, bw = W * 0.66, bx = (W - bw) / 2;
  return [
    k.rect([bx, top, bw, 42 * u * s], { fill: 'light', showIf: '{ust}', name: 'Üst şerit' }),
    k.text('{ust}', [bx, top, bw, 42 * u * s], { font: 'body', size: 30 * s, w: 500, color: 'primary', maxLines: 1, minSize: 16, align: 'center', upper: true, key: 'ust', name: 'Bölge' }),
    k.text('{baslik}', [W * 0.08, top + 46 * u * s, W * 0.84, 48 * u * s], { font: 'heading', size: 36 * s, w: 800, color: 'light', maxLines: 1, minSize: 18, align: 'center', upper: true, key: 'baslik', name: 'Başlık' }),
    k.line(W * 0.12, top + 100 * u * s, W * 0.76, { color: 'light@0.5', width: 2 * u, name: 'Çizgi' }),
    k.text('{alt}', [W * 0.08, top + 104 * u * s, W * 0.84, 50 * u * s], { font: 'body', size: 36 * s, w: 400, color: 'light', maxLines: 1, minSize: 18, align: 'center', upper: true, tr: 20, key: 'alt', name: 'Alt başlık' }),
    k.line(W * 0.12, top + 160 * u * s, W * 0.76, { color: 'light@0.5', width: 2 * u, name: 'Çizgi' }),
  ];
}
// alt bant: solda logo, ortada ince ayraç, sağda slogan (iki satır)
function footerBand({ W, H, u, sq }, k) {
  const s = sq ? 0.85 : 1, h = 110 * u * s, y = H - h - 22 * u;
  return [
    k.logo([W * 0.05, y, W * 0.36, h], 'primary', { align: 'c' }),
    k.rect([W * 0.47, y + h * 0.2, 3 * u, h * 0.6], { fill: 'light@0.7', name: 'Ayraç' }),
    k.text('{sloganT|slogan}', [W * 0.51, y, W * 0.44, h], { font: 'body', size: 25 * s, w: 600, color: 'light', maxLines: 2, minSize: 14, upper: true, lh: 1.15, key: 'slogan', name: 'Slogan' }),
  ];
}

// Şampiyon yıldızı: kişi yıldızın içinde, başı yıldızın üstünden taşar, yıldızın alt kolları kişinin önünde kalır
// (Şekille birleştir; fotoğrafa dokun › Şekille birleştir ile kapatılabilir ya da ayarlanabilir)
function popStar(ctx, k, sz, sy, s) {
  const { W, u } = ctx;
  const fill = fx(k.star([(W - sz * 1.08) / 2, sy - sz * 0.02, sz * 1.08, sz * 1.08], { fill: 'secondary@0.16', name: 'Yıldız (dolgu)' }), [makeFx('glow', { size: Math.round(60 * u), opacity: 45, color: resolveColor('secondary', ctx.colors).slice(0, 7) })]);
  const line = fx(k.star([(W - sz) / 2, sy + sz * 0.02, sz, sz], { stroke: 'secondary', sw: 16 * u * s, name: 'Işıklı yıldız' }), glowOf(ctx));
  const kisi = k.photo('kisi', [W * 0.27, sy + sz * 0.08, W * 0.46, sz * 0.86], { cutout: true, name: 'Kişi (arka planı ayrılmış)' });
  kisi.merge = { mode: 'pop', shape: fill.id, line: 0.3, soft: 10, paint: [] };
  kisi.front = { on: true, shape: line.id, line: 0.62, soft: 6, paint: [] };
  return [fill, line, kisi];
}
const RANK_FIELDS = [
  { key: 'ust', label: 'Üst şerit (bölge; boşsa şerit gizlenir)', def: '{il|yer}' },
  { key: 'baslik', label: 'Başlık', def: '{firma} danışmanları' },
  { key: 'alt', label: 'Alt başlık', def: '40. haftanın ciro şampiyonları' },
  { key: 'sira', label: 'Sıra', def: '1.' },
  { key: 'rozet', label: 'Köşe rozeti (boş bırakılabilir)', def: 'Yıldızlar' },
  { key: 'sloganT', label: 'Slogan (boşsa müşteri kartındaki "slogan" hazır yazısı)', def: '' },
];

export const PACK5 = [
  // 1) Kulüp / ödül duyurusu: solda amblem ve yazılar, sağda kişinin arka planı ayrılmış fotoğrafı, el yazısıyla tebrik
  {
    id: 'kurum-kulup', sectors: ['*'], group: 'kurumsal', label: 'Kulüp / ödül duyurusu', desc: 'Başarı kulübü, kişi fotoğrafı, el yazısı tebrik',
    sizes: P45, photos: 0, cutout: true,
    fields: [
      { key: 'bolge', label: 'Amblem üstü (bölge)', def: 'Türkiye' },
      { key: 'kulup', label: 'Kulüp / ödül adı', def: 'Elite' },
      { key: 'kulup2', label: 'Alt satır', def: 'Club' },
      { key: 'yil', label: 'Yıl', def: '2026' },
      { key: 'aciklama', label: 'Açıklama', type: 'area', def: 'Gayrimenkul danışmanımız, gösterdiği üstün satış performansıyla kulübümüze katılmıştır.' },
      { key: 'tebrik', label: 'Tebrik yazısı (el yazısı)', def: 'Tebrik Ederiz' },
      kisiF,
    ],
    build(ctx, k) {
      const { W, H, u, sq } = ctx, s = sq ? 0.82 : 1, lx = W * 0.05, lw = W * 0.56;
      const ey = H * (sq ? 0.07 : 0.1);
      const star = fx(k.star([lx + lw / 2 - 38 * u * s, ey, 76 * u * s, 76 * u * s], { fill: 'light', name: 'Amblem yıldızı' }), [makeFx('glow', { size: Math.round(18 * u), opacity: 60, color: '#ffffff' })]);
      const wing = (side, i) => k.rect([side < 0 ? lx + lw / 2 - 60 * u * s - (150 - i * 28) * u * s : lx + lw / 2 + 60 * u * s, ey + (22 + i * 12) * u * s, (150 - i * 28) * u * s, 5 * u * s], { fill: 'light@' + (0.9 - i * 0.2).toFixed(1), name: 'Amblem kanadı' });
      return { bg: 'primary', layers: [
        ...darkStage(ctx, k, { glowY: 0.42 }),
        k.photo('kisi', [W * 0.5, H * 0.16, W * 0.5, H * 0.84], { cutout: true, name: 'Kişi (arka planı ayrılmış)' }),
        k.rect([0, H * 0.55, W, H * 0.45], { fill: 'dark@0', fill2: 'dark@0.55', angle: 90, name: 'Alt karartma' }),
        star, wing(-1, 0), wing(-1, 1), wing(-1, 2), wing(1, 0), wing(1, 1), wing(1, 2),
        k.text('{bolge}', [lx, ey + 84 * u * s, lw, 44 * u * s], { font: 'body', size: 34 * s, w: 600, color: 'light', maxLines: 1, minSize: 16, align: 'center', upper: true, tr: 30, key: 'bolge', name: 'Bölge' }),
        k.text('{kulup}', [lx, ey + 126 * u * s, lw, 96 * u * s], { font: 'heading', size: 92 * s, w: 800, color: 'light', maxLines: 1, minSize: 40, align: 'center', upper: true, lh: 1, key: 'kulup', name: 'Kulüp adı' }),
        k.text('{kulup2}', [lx, ey + 218 * u * s, lw, 44 * u * s], { font: 'body', size: 40 * s, w: 400, color: 'light', maxLines: 1, minSize: 18, align: 'center', upper: true, tr: 40, key: 'kulup2', name: 'Alt satır' }),
        k.rect([lx + lw / 2 - 52 * u * s, ey + 268 * u * s, 104 * u * s, 36 * u * s], { fill: 'light', radius: 6 * u, name: 'Yıl kutusu' }),
        k.text('{yil}', [lx + lw / 2 - 52 * u * s, ey + 268 * u * s, 104 * u * s, 36 * u * s], { font: 'heading', size: 26 * s, w: 800, color: 'primary', maxLines: 1, minSize: 14, align: 'center', key: 'yil', name: 'Yıl' }),
        k.text('{aciklama}', [lx, H * 0.47, lw, 100 * u * s], { font: 'body', size: 26 * s, w: 600, color: 'light', maxLines: 3, minSize: 15, upper: true, lh: 1.25, anchor: 'b', key: 'aciklama', name: 'Açıklama' }),
        k.text('{kisi}', [lx, H * 0.55, W * 0.62, 200 * u * s], { font: 'heading', size: 92 * s, w: 800, color: 'light', maxLines: 2, minSize: 40, upper: true, lh: 0.98, anchor: 't', shadow: true, key: 'ad', name: 'Ad soyad' }),
        k.text('{tebrik}', [lx, H * 0.7, W * 0.7, 140 * u * s], { font: 'script', size: 104 * s, w: 400, color: 'light', maxLines: 1, minSize: 40, shadow: true, key: 'tebrik', name: 'Tebrik (el yazısı)' }),
        k.logo([W * 0.25, H - 150 * u * s, W * 0.4, 110 * u * s], 'primary', { align: 'c' }),
      ] };
    },
  },
  // 2) Haftanın / ayın şampiyonları: üst şerit, büyük sıra numarası, ışıklı yıldız içinde kişi, ad / firma / unvan, alt bant
  {
    id: 'kurum-sampiyon', sectors: ['*'], group: 'kurumsal', label: 'Şampiyonlar (sıra + yıldız)', desc: 'Haftanın, ayın en iyileri; ışıklı yıldız çerçevede kişi',
    sizes: P45, photos: 0, cutout: true,
    fields: [...RANK_FIELDS, { key: 'unvanT', label: 'Unvan (boşsa kişinin unvanı)', def: '' }, kisiF],
    build(ctx, k) {
      const { W, H, u, sq } = ctx, s = sq ? 0.82 : 1, top = H * 0.06;
      const sy = H * (sq ? 0.25 : 0.27), sz = Math.min(W * 0.78, H * (sq ? 0.4 : 0.5));
      return { bg: 'primary', layers: [
        ...darkStage(ctx, k, { glowY: 0.48 }),
        ...headerBlock(ctx, k, top),
        k.text('{rozet}', [W * 0.03, sy, W * 0.2, 90 * u * s], { font: 'script', size: 56 * s, w: 400, color: 'light', maxLines: 2, minSize: 22, lh: 0.9, shadow: true, key: 'rozet', name: 'Köşe rozeti' }),
        k.text('{sira}', [W * 0.12, sy + 60 * u * s, W * 0.3, 190 * u * s], { font: 'heading', size: 170 * s, w: 800, color: 'light', maxLines: 1, minSize: 70, lh: 1, shadow: true, key: 'sira', name: 'Sıra' }),
        ...popStar(ctx, k, sz, sy, s),
        k.text('{kisi}', [W * 0.06, sy + sz + 18 * u, W * 0.88, 70 * u * s], { font: 'heading', size: 58 * s, w: 800, color: 'light', maxLines: 1, minSize: 26, align: 'center', upper: true, shadow: true, key: 'ad', name: 'Ad soyad' }),
        k.text('{firma}', [W * 0.1, sy + sz + 88 * u * s, W * 0.8, 40 * u * s], { font: 'body', size: 28 * s, w: 600, color: 'light', maxLines: 1, minSize: 14, align: 'center', upper: true, key: 'firma', name: 'Firma' }),
        k.line(W * 0.3, sy + sz + 132 * u * s, W * 0.4, { color: 'light@0.45', width: 2 * u, name: 'Çizgi' }),
        k.text('{unvanT|kisi.unvan}', [W * 0.1, sy + sz + 138 * u * s, W * 0.8, 40 * u * s], { font: 'body', size: 26 * s, w: 600, color: 'light', maxLines: 1, minSize: 14, align: 'center', upper: true, key: 'unvan', name: 'Unvan' }),
        ...footerBand(ctx, k),
      ] };
    },
  },
  // 3) Şampiyon ofis: aynı düzen, yıldızın içinde logo ve ofis adı
  {
    id: 'kurum-sampiyon-ofis', sectors: ['*'], group: 'kurumsal', label: 'Şampiyon ofis (yıldızda logo)', desc: 'Ofis sıralaması; yıldızın içinde logo ve şube',
    sizes: P45, photos: 0,
    fields: [...RANK_FIELDS.map(f => f.key === 'baslik' ? { ...f, def: '{firma} ofisleri' } : f), { key: 'sube', label: 'Şube / şehir (boş bırakılabilir)', def: '{il|yer}' }],
    build(ctx, k) {
      const { W, H, u, sq } = ctx, s = sq ? 0.82 : 1, top = H * 0.06;
      const sy = H * (sq ? 0.25 : 0.27), sz = Math.min(W * 0.78, H * (sq ? 0.4 : 0.5)), cx = W / 2;
      return { bg: 'primary', layers: [
        ...darkStage(ctx, k, { glowY: 0.48 }),
        ...headerBlock(ctx, k, top),
        k.text('{rozet}', [W * 0.03, sy, W * 0.2, 90 * u * s], { font: 'script', size: 56 * s, w: 400, color: 'light', maxLines: 2, minSize: 22, lh: 0.9, shadow: true, key: 'rozet', name: 'Köşe rozeti' }),
        k.text('{sira}', [W * 0.12, sy + 60 * u * s, W * 0.3, 190 * u * s], { font: 'heading', size: 170 * s, w: 800, color: 'light', maxLines: 1, minSize: 70, lh: 1, shadow: true, key: 'sira', name: 'Sıra' }),
        fx(k.star([(W - sz * 1.08) / 2, sy - sz * 0.02, sz * 1.08, sz * 1.08], { fill: 'dark@0.55', name: 'Yıldız (dolgu)' }), [makeFx('glow', { size: Math.round(60 * u), opacity: 45, color: resolveColor('secondary', ctx.colors).slice(0, 7) })]),
        fx(k.star([(W - sz) / 2, sy + sz * 0.02, sz, sz], { stroke: 'secondary', sw: 16 * u * s, name: 'Işıklı yıldız' }), glowOf(ctx)),
        k.logo([cx - sz * 0.24, sy + sz * 0.36, sz * 0.48, sz * 0.26], 'dark', { align: 'c' }),
        k.rect([cx - sz * 0.14, sy + sz * 0.66, sz * 0.28, 44 * u * s], { stroke: 'light@0.8', sw: 2 * u, showIf: '{sube}', name: 'Şube kutusu' }),
        k.text('{sube}', [cx - sz * 0.14, sy + sz * 0.66, sz * 0.28, 44 * u * s], { font: 'body', size: 26 * s, w: 600, color: 'light', maxLines: 1, minSize: 12, align: 'center', upper: true, key: 'sube', name: 'Şube' }),
        ...footerBand(ctx, k),
      ] };
    },
  },
  // 4) Kurumsal özel gün: üstte söz, büyük başlık, el yazısıyla "Kutlu Olsun", altta fotoğraf, en altta logo
  {
    id: 'kurum-ozelgun', sectors: ['*'], group: 'kurumsal', label: 'Kurumsal özel gün', desc: 'Söz, büyük başlık, el yazısı, fotoğraf ve logo',
    sizes: P45, photos: 1,
    fields: [
      { key: 'soz', label: 'Üstteki söz (boş bırakılabilir)', type: 'area', def: '' },
      { key: 'tarih', label: 'Tarih', def: '29 Ekim' },
      { key: 'gun', label: 'Gün adı', type: 'area', def: 'Cumhuriyet\nBayramımız' },
      { key: 'kutlu', label: 'El yazısı', def: 'Kutlu Olsun!' },
      { key: 'mesaj', label: 'Kısa mesaj', type: 'area', def: '' },
    ],
    build(ctx, k) {
      const { W, H, u, sq } = ctx, s = sq ? 0.8 : 1;
      return { bg: 'paper', layers: [
        k.rect([0, 0, W, H], { fill: 'paper', name: 'Zemin' }),
        k.photo('foto1', [0, H * 0.42, W, H * 0.58], { name: 'Fotoğraf' }),
        k.rect([0, H * 0.4, W, H * 0.2], { fill: 'paper', fill2: 'paper@0', angle: 90, name: 'Fotoğraf geçişi' }),
        k.rect([0, H * 0.86, W, H * 0.14], { fill: 'paper@0', fill2: 'paper@0.95', angle: 90, name: 'Alt geçiş' }),
        k.text('{soz}', [W * 0.08, H * 0.04, W * 0.84, 70 * u * s], { font: 'body', size: 26 * s, w: 500, italic: true, color: 'dark', maxLines: 2, minSize: 14, align: 'center', key: 'soz', name: 'Söz' }),
        k.text('{tarih}', [W * 0.1, H * 0.1, W * 0.8, 56 * u * s], { font: 'heading', size: 46 * s, w: 500, color: 'primary', maxLines: 1, minSize: 20, align: 'center', upper: true, tr: 30, key: 'tarih', name: 'Tarih' }),
        k.text('{gun}', [W * 0.06, H * 0.15, W * 0.88, 210 * u * s], { font: 'heading', size: 104 * s, w: 800, color: 'primary', maxLines: 2, minSize: 44, align: 'center', upper: true, lh: 0.98, key: 'gun', name: 'Gün adı' }),
        k.line(W * 0.2, H * 0.35, W * 0.14, { color: 'primary@0.6', width: 3 * u, name: 'Süs çizgisi' }),
        k.line(W * 0.66, H * 0.35, W * 0.14, { color: 'primary@0.6', width: 3 * u, name: 'Süs çizgisi' }),
        k.text('{kutlu}', [W * 0.2, H * 0.3, W * 0.6, 110 * u * s], { font: 'script', size: 92 * s, w: 400, color: 'secondary^paper', maxLines: 1, minSize: 36, align: 'center', key: 'kutlu', name: 'El yazısı' }),
        k.text('{mesaj}', [W * 0.1, H * 0.385, W * 0.8, 60 * u * s], { font: 'body', size: 24 * s, w: 500, color: 'dark', maxLines: 2, minSize: 13, align: 'center', key: 'mesaj', name: 'Mesaj' }),
        k.logo([W * 0.3, H - 120 * u * s, W * 0.4, 90 * u * s], 'paper', { align: 'c' }),
      ] };
    },
  },
  // 5) Bilgi / oran duyurusu: kalın başlık, dev rakam, açıklama; altta fotoğraf ve beyaz iletişim bandı
  {
    id: 'kurum-oran', sectors: ['emlak', 'danismanlik', 'kurum'], group: 'kurumsal', label: 'Oran / bilgi duyurusu', desc: 'Kira artış oranı, faiz, endeks gibi tek rakam',
    sizes: P45, photos: 1,
    fields: [
      { key: 'baslik', label: 'Başlık', type: 'area', def: '2026 Kasım ayı\nkira artış oranı' },
      { key: 'rakam', label: 'Rakam', def: '%31,23' },
      { key: 'altyazi', label: 'Rakamın altı', def: 'olarak belirlendi' },
      { key: 'not', label: 'Kısa açıklama (boş bırakılabilir)', def: '12 aylık TÜFE ortalamasına göre' },
    ],
    build(ctx, k) {
      const { W, H, u, sq } = ctx, s = sq ? 0.8 : 1, fh = 120 * u * s;
      const arrow = 'M5 92 L30 64 L44 74 L74 38 L66 32 L95 22 L90 52 L82 46 L46 86 L32 76 L14 96 Z';
      return { bg: 'primary', layers: [
        k.rect([0, 0, W, H], { fill: 'primary', fill2: 'dark', angle: 90, name: 'Zemin' }),
        k.photo('foto1', [0, H * 0.48, W, H * 0.52 - fh], { name: 'Fotoğraf (şehir, binalar)' }),
        k.rect([0, H * 0.48, W, H * 0.52 - fh], { fill: 'primary@0.35', name: 'Marka tonu' }),
        k.rect([0, H * 0.44, W, H * 0.2], { fill: 'primary', fill2: 'primary@0', angle: 90, name: 'Fotoğraf geçişi' }),
        fx(k.path(arrow, [W * 0.52, H * 0.46, W * 0.4, H * 0.3], { fill: 'secondary', name: 'Yükseliş oku' }), glowOf(ctx, 0.7)),
        k.text('{baslik}', [W * 0.06, H * 0.05, W * 0.88, 200 * u * s], { font: 'heading', size: 80 * s, w: 800, color: 'light', maxLines: 2, minSize: 34, align: 'center', upper: true, lh: 1.02, key: 'baslik', name: 'Başlık' }),
        k.text('{rakam}', [W * 0.06, H * 0.205, W * 0.88, 190 * u * s], { font: 'heading', size: 190 * s, w: 800, color: 'light', maxLines: 1, minSize: 70, align: 'center', lh: 1, shadow: true, key: 'rakam', name: 'Rakam' }),
        k.text('{altyazi}', [W * 0.06, H * 0.35, W * 0.88, 60 * u * s], { font: 'body', size: 44 * s, w: 500, color: 'light', maxLines: 1, minSize: 20, align: 'center', upper: true, tr: 60, key: 'altyazi', name: 'Rakamın altı' }),
        k.text('{not}', [W * 0.1, H * 0.405, W * 0.8, 40 * u * s], { font: 'body', size: 26 * s, w: 500, color: 'light@0.85', maxLines: 1, minSize: 14, align: 'center', key: 'not', name: 'Açıklama' }),
        k.rect([0, H - fh, W, fh], { fill: 'light', name: 'İletişim bandı' }),
        k.logo([W * 0.03, H - fh + 14 * u, W * 0.27, fh - 28 * u], 'light', { align: 'l' }),
        k.text(['{web}', '{telefon}'], [W * 0.32, H - fh, W * 0.28, fh], { font: 'body', size: 26 * s, w: 700, color: 'primary', maxLines: 2, minSize: 13, sep: '\n', lh: 1.25, name: 'Web ve telefon' }),
        k.text('{adres}', [W * 0.62, H - fh, W * 0.35, fh], { font: 'body', size: 21 * s, w: 500, color: 'dark', maxLines: 3, minSize: 11, lh: 1.15, name: 'Adres' }),
      ] };
    },
  },
  // 6) Ekip / ofis etkinliği: tam boy grup fotoğrafı, üstte iki satır başlık, altta logo
  {
    id: 'kurum-ekip', sectors: ['*'], group: 'kurumsal', label: 'Ekip / ofis etkinliği', desc: 'Grup fotoğrafı, üstte başlık, altta logo',
    sizes: P45, photos: 1,
    fields: [
      { key: 'baslik', label: 'Başlık', type: 'area', def: 'Ofis toplantısı\nve portföy paylaşımı' },
      { key: 'tarih', label: 'Tarih / not (boş bırakılabilir)', def: '' },
    ],
    build(ctx, k) {
      const { W, H, u, sq } = ctx, s = sq ? 0.82 : 1;
      return { bg: 'primary', layers: [
        k.photo('foto1', [0, 0, W, H], { name: 'Ekip fotoğrafı' }),
        k.rect([0, 0, W, H * 0.34], { fill: 'primary@0.92', fill2: 'primary@0', angle: 90, name: 'Üst geçiş' }),
        k.rect([0, H * 0.78, W, H * 0.22], { fill: 'primary@0', fill2: 'primary@0.9', angle: 90, name: 'Alt geçiş' }),
        k.text('{baslik}', [W * 0.06, H * 0.04, W * 0.88, 170 * u * s], { font: 'heading', size: 70 * s, w: 800, color: 'light', maxLines: 2, minSize: 30, align: 'center', upper: true, lh: 1.02, shadow: true, key: 'baslik', name: 'Başlık' }),
        k.text('{tarih}', [W * 0.1, H * 0.04 + 172 * u * s, W * 0.8, 44 * u * s], { font: 'body', size: 30 * s, w: 500, color: 'light', maxLines: 1, minSize: 14, align: 'center', shadow: true, key: 'tarih', name: 'Tarih' }),
        k.logo([W * 0.3, H - 130 * u * s, W * 0.4, 100 * u * s], 'primary', { align: 'c' }),
      ] };
    },
  },
];
