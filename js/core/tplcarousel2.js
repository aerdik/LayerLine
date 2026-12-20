// Çalışanlarımız ve aramıza katılanlar (0.48). Ahmet 2026-12-20: "Çalışanlarımız olarak yana kaydırmalı şablonda ekle
// her yana kaydırdığında bişeyler çıksın yeni birisi geldiğinde aramıza katılan diye şablonlarda oluştur".
// Kaydırmalı olanlarda her sayfada bir kişi; kesimin üstünde duran öğeler (sıradaki kişinin dairesi, dev numara,
// bayrak süsü, dalgalı bant) iki sayfaya yayılır, kaydırınca bir sonraki kişi "geliyor" gibi görünür.
// Kişi sayısı seçilebilir (sayfa sayısı ona göre değişir), kişiler müşteri kartındaki kişilerden dolar.
import { kit, SIZES, stilF, personF } from './tplkit.js';

const SERI = ['post45', 'post11', 'post34'];
const F = (key, label, def, more = {}) => ({ key, label, def, ...more });
const slot = i => (i ? 'kisi' + (i + 1) : 'kisi');
const people = n => Array.from({ length: n }, (_, i) => personF(slot(i), (i + 1) + '. kişi'));
const adetF = (def, max = 8, min = 2) => ({ key: 'adet', label: 'Kişi sayısı', type: 'choice', options: Array.from({ length: max - min + 1 }, (_, i) => String(i + min)), def: String(def) });
const cnt = (f, def, max = 8, min = 2) => Math.max(min, Math.min(max, Number(f?.adet) || def));
const notes = (n, pre, lbl, defs) => Array.from({ length: n }, (_, i) => F(pre + (i + 1), (i + 1) + '. ' + lbl, defs[i % defs.length]));
const TANITIM = ['Bölgenin her sokağını bilir', 'Pazarlıkta ustadır', 'İlk görüşmeden güven verir', 'Yatırım danışmanlığında uzman', 'Ticari gayrimenkulde deneyimli', 'Kiralamada bir numara', 'Arsa ve tarla uzmanı', 'Müşteri memnuniyeti odaklı'];
const out = (L) => ({ bg: 'dark', layers: L.flat(4).filter(Boolean) });

// kesintisiz dalgalı bant: bütün sayfalar boyunca iner çıkar (tek şekil)
function wave(k, WT, n, y, h, fill, name = 'Dalgalı bant') {
  const pts = [];
  for (let i = 0; i <= n * 2; i++) pts.push([i / (n * 2), i % 2 ? 0.0 : 0.55]);
  for (let i = n * 2; i >= 0; i--) pts.push([i / (n * 2), (i % 2 ? 0.0 : 0.55) + 0.45]);
  return k.poly(pts, [0, y, WT, h], { fill, name });
}
// bayrak süsü: bütün sayfalar boyunca ip ve iki renk üçgen (iki şekil)
function bunting(k, WT, W, y, u) {
  const fw = W * 0.08, fh = W * 0.1, n = Math.ceil(WT / fw), a = [], b = [];
  for (let i = 0; i < n; i++) { const x = i * fw; const tri = `M${Math.round(x + 4)} 0 L${Math.round(x + fw - 4)} 0 L${Math.round(x + fw / 2)} ${Math.round(fh)} Z`; (i % 2 ? b : a).push(tri); }
  return [
    k.rect([0, y - 2 * u, WT, 4 * u], { fill: 'light@0.6', name: 'Bayrak ipi' }),
    k.path(a.join(' '), [0, y, WT, fh], { fill: 'secondary', vb: [WT, fh], name: 'Bayraklar (1. renk)' }),
    k.path(b.join(' '), [0, y, WT, fh], { fill: 'light@0.85', vb: [WT, fh], name: 'Bayraklar (2. renk)' }),
  ];
}

export const EKIP_CAROUSEL = [
  // ——— 1: Çalışanlarımız: kemer fotoğraf, kesimin üstünde sıradaki kişinin dairesi ———
  {
    id: 'kay-calisanlarimiz', sectors: ['*'], group: 'carousel', label: 'Çalışanlarımız (kişi kişi)', desc: 'Kapak, her sayfada bir kişi, kesimde sıradaki kişinin dairesi, son sayfada bütün ekip', sizes: SERI, photos: 0,
    series: { pages: f => cnt(f, 4) + 2, num: 'top', arrow: false },
    fields: [stilF('Cam'), adetF(4), F('baslik', 'Kapak başlığı', 'ÇALIŞANLARIMIZ'), F('alt', 'Kapak alt yazısı', 'Kaydır, ekibimizle tanış'), ...people(8), ...notes(8, 'n', 'kişi notu', TANITIM), F('son', 'Son sayfa başlığı', 'Size en uygun danışmanı arayın')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u, WT, fields } = ctx, at = (i, a) => ctx.at(i, a.flat(6)), m = cnt(fields, 4), n = m + 2, d = Math.min(W * 0.2, H * 0.15), aw = W * 0.56, ah = Math.min(H * 0.5, aw * 1.35);
      const L = [k.rect([0, 0, WT, H], { fill: 'dark', fill2: 'primary', angle: 90, name: 'Zemin (bütün sayfalar)' }), wave(k, WT, n, H * 0.66, H * 0.12, 'secondary@0.18')];
      // kapak
      L.push(at(0, [
        K.bg('spot', { y: 0.4 }).slice(1),
        k.logo([W * 0.08, H * 0.06, W * 0.34, H * 0.08], 'photo', { align: 'l' }),
        K.head('{baslik}', [W * 0.08, H * 0.3, W * 0.7, H * 0.2], { size: 104, maxLines: 1, align: 'left', key: 'baslik', name: 'Kapak başlığı' }),
        K.script('{alt}', [W * 0.08, H * 0.56, W * 0.66, H * 0.08], { size: 60, align: 'left', key: 'alt', name: 'Kapak alt yazısı' }),
      ]));
      // kişi sayfaları
      for (let i = 0; i < m; i++) {
        L.push(at(i + 1, [
          K.plain(String(i + 1).padStart(2, '0'), [W * 0.04, H * 0.1, W * 0.4, H * 0.16], { font: 'heading', w: 900, size: 200, color: 'light@0.1', align: 'left', name: `${i + 1}. numara` }),
          K.person(slot(i), [(W - aw) / 2, H * 0.12, aw, ah], 'arch', { name: `${i + 1}. kişi fotoğrafı` }),
          K.head(`{${slot(i)}}`, [W * 0.08, H * 0.14 + ah, W * 0.84, H * 0.08], { size: 64, maxLines: 1, name: `${i + 1}. kişi adı` }),
          K.text(`{${slot(i)}.unvan}`, [W * 0.08, H * 0.22 + ah, W * 0.84, H * 0.04], { size: 28, w: 500, color: 'secondary^dark', name: `${i + 1}. unvan` }),
          K.text(`{n${i + 1}}`, [W * 0.1, H * 0.265 + ah, W * 0.8, H * 0.05], { size: 28, w: 600, maxLines: 2, key: 'n' + (i + 1), name: `${i + 1}. kişi notu` }),
          K.pill(`{${slot(i)}.telefon|telefon}`, [W * 0.25, H * 0.33 + ah, W * 0.5, H * 0.05], { size: 24, upper: false, name: `${i + 1}. telefon` }),
        ]));
      }
      // kesimin üstünde: sıradaki kişinin dairesi (yarısı bu sayfada, yarısı ötekinde)
      for (let i = 0; i < m; i++) {
        const x = (i + 1) * W;
        L.push(K.lk.accent(k.ellipse([x - d / 2 - 8 * u, H * 0.4 - d / 2 - 8 * u, d + 16 * u, d + 16 * u], { fill: 'secondary', name: `Geçiş dairesi ${i + 1}` })),
          k.photo(slot(i), [x - d / 2, H * 0.4 - d / 2, d, d], { radius: d / 2, name: `${i + 1}. kişi (geçiş)` }));
      }
      // son sayfa: bütün ekip
      const per = Math.min(4, m), rows = Math.ceil(m / per), sd = Math.min(W * 0.18, H * 0.12), gx = (W * 0.84 - per * sd) / Math.max(1, per - 1);
      L.push(at(n - 1, [
        K.head('{son}', [W * 0.08, H * 0.08, W * 0.84, H * 0.16], { size: 72, maxLines: 2, key: 'son', name: 'Son sayfa başlığı' }),
        Array.from({ length: m }, (_, i) => {
          const r = Math.floor(i / per), c = i % per, inRow = Math.min(per, m - r * per), x0 = (W - (inRow * sd + (inRow - 1) * gx)) / 2;
          const x = x0 + c * (sd + gx), y = H * 0.28 + r * (sd + H * 0.07);
          return [k.photo(slot(i), [x, y, sd, sd], { radius: sd / 2, name: `Ekip ${i + 1}` }),
            K.plain(`{${slot(i)}}`, [x - gx / 2, y + sd + H * 0.008, sd + gx, H * 0.035], { font: 'heading', w: 700, size: 18, maxLines: 1, name: `Ekip ${i + 1} adı` })];
        }),
        K.pill('{telefon}', [W * 0.2, H * 0.32 + rows * (sd + H * 0.07), W * 0.6, H * 0.06], { size: 30, upper: false, name: 'Telefon' }),
        k.logo([W * 0.3, H * 0.86, W * 0.4, H * 0.08], 'photo', { align: 'c' }),
      ]));
      return out(L);
    },
  },

  // ——— 2: Ekibin yıldızları: sahne ışığı, yıldızdan taşan kişi, kesimde dev numara ———
  {
    id: 'kay-ekip-yildizlari', sectors: ['*'], group: 'carousel', label: 'Ekibin yıldızları (sahne)', desc: 'Her sayfada yıldızdan taşan bir kişi, sıradaki numara kesimden görünür, alt bant kesintisiz', sizes: SERI, photos: 0, cutout: true,
    series: { pages: f => cnt(f, 4) + 1, num: false, arrow: false },
    fields: [stilF('Neon'), adetF(4, 8), F('baslik', 'Kapak başlığı', 'EKİBİN YILDIZLARI'), F('alt', 'Kapak alt yazısı', 'Tek tek tanıtıyoruz'), ...people(8), ...notes(8, 'n', 'kişi notu', TANITIM)],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u, WT, fields } = ctx, at = (i, a) => ctx.at(i, a.flat(6)), m = cnt(fields, 4), n = m + 1, bh = H * 0.2, by = H - bh;
      const L = [k.rect([0, 0, WT, H], { fill: 'dark', name: 'Zemin (bütün sayfalar)' })];
      for (let i = 0; i < n; i++) L.push(k.ellipse([i * W - W * 0.3, -H * 0.1, W * 1.6, W * 1.6], { fill: 'secondary@0.28', fill2: 'secondary@0', radial: true, name: `Sahne ışığı ${i + 1}` }));
      L.push(K.lk.panel(k.rect([0, by, WT, bh], { fill: 'primary', name: 'Alt bant (bütün sayfalar)' })));
      L.push(at(0, [
        K.head('{baslik}', [W * 0.08, H * 0.24, W * 0.84, H * 0.26], { size: 120, maxLines: 2, key: 'baslik', name: 'Kapak başlığı' }),
        K.script('{alt}', [W * 0.08, H * 0.52, W * 0.84, H * 0.08], { size: 66, key: 'alt', name: 'Kapak alt yazısı' }),
        k.logo([W * 0.3, by + bh * 0.25, W * 0.4, bh * 0.5], 'photo', { align: 'c' }),
      ]));
      for (let i = 0; i < m; i++) {
        L.push(at(i + 1, [
          K.person(slot(i), [W * 0.14, H * 0.08, W * 0.72, by - H * 0.08], 'popStar', { name: `${i + 1}. kişi fotoğrafı` }),
          K.head(`{${slot(i)}}`, [W * 0.06, by + bh * 0.08, W * 0.88, bh * 0.36], { size: 60, maxLines: 1, name: `${i + 1}. kişi adı` }),
          K.text(`{${slot(i)}.unvan}`, [W * 0.06, by + bh * 0.44, W * 0.88, bh * 0.2], { size: 26, w: 500, name: `${i + 1}. unvan` }),
          K.text(`{n${i + 1}}`, [W * 0.06, by + bh * 0.66, W * 0.88, bh * 0.24], { size: 26, w: 700, color: 'secondary^dark', key: 'n' + (i + 1), name: `${i + 1}. kişi notu` }),
        ]));
        // dev numara kesimin üstünde: önceki sayfada yarısı görünür
        L.push(K.head(String(i + 1).padStart(2, '0'), [(i + 1) * W - W * 0.17, H * 0.06, W * 0.34, H * 0.16], { size: 190, maxLines: 1, upper: false, name: `${i + 1}. numara (geçiş)` }));
      }
      return out(L);
    },
  },

  // ——— 3: Aramıza katılanlar: bayrak süsü bütün sayfalarda, polaroid kişiler ———
  {
    id: 'kay-aramiza-katilanlar', sectors: ['*'], group: 'carousel', label: 'Aramıza katılanlar (kaydırmalı)', desc: 'Kapakta soru işaretli siluetler, her sayfada yeni bir kişi polaroidde, kesintisiz bayrak süsü', sizes: SERI, photos: 0,
    series: { pages: f => cnt(f, 2, 6, 1) + 2, num: 'top', arrow: false },
    fields: [stilF('Altın'), adetF(2, 6, 1), F('baslik', 'Kapak başlığı', 'ARAMIZA KATILANLAR'), F('alt', 'Kapak alt yazısı', 'Kim olduklarını görmek için kaydır'), ...people(6),
      ...notes(6, 'n', 'kişi hakkında', ['Gayrimenkulde 5 yıllık deneyim', 'Konut satışında uzman', 'Bölgeyi avucunun içi gibi bilir', 'Kiralama işlemlerinde deneyimli', 'Yatırım danışmanlığı yapar', 'Ticari alanlarda uzman']),
      F('son', 'Son sayfa başlığı', 'Ekibimiz büyüyor!'), F('son_alt', 'Son sayfa alt yazısı', 'Hepsine hoş geldin diyelim')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u, WT, fields } = ctx, at = (i, a) => ctx.at(i, a.flat(6)), m = cnt(fields, 2, 6, 1), n = m + 2;
      const pw = Math.min(W * 0.52, H * 0.4), ph = pw * 1.15;
      const L = [k.rect([0, 0, WT, H], { fill: 'primary', fill2: 'dark', angle: 90, name: 'Zemin (bütün sayfalar)' }), ...bunting(k, WT, W, H * 0.05, u)];
      const sil = Math.min(W * 0.22, H * 0.15), sg = W * 0.05, sx0 = (W - Math.min(m, 3) * sil - (Math.min(m, 3) - 1) * sg) / 2;
      L.push(at(0, [
        K.head('{baslik}', [W * 0.08, H * 0.2, W * 0.84, H * 0.22], { size: 104, maxLines: 2, key: 'baslik', name: 'Kapak başlığı' }),
        Array.from({ length: Math.min(m, 3) }, (_, i) => [
          K.lk.accent(k.ellipse([sx0 + i * (sil + sg), H * 0.46, sil, sil], { fill: 'secondary', name: `${i + 1}. siluet dairesi` })),
          K.plain('?', [sx0 + i * (sil + sg), H * 0.46, sil, sil], { font: 'heading', w: 900, size: 110, color: 'on:secondary', name: `${i + 1}. soru işareti` })]),
        K.script('{alt}', [W * 0.08, H * 0.5 + sil, W * 0.84, H * 0.08], { size: 58, key: 'alt', name: 'Kapak alt yazısı' }),
        k.logo([W * 0.3, H * 0.86, W * 0.4, H * 0.08], 'photo', { align: 'c' }),
      ]));
      for (let i = 0; i < m; i++) {
        L.push(at(i + 1, [
          K.bg('dots', { n: 22 }),
          K.script('Hoş geldin', [W * 0.08, H * 0.15, W * 0.84, H * 0.07], { size: 70, name: `${i + 1}. hoş geldin` }),
          K.person(slot(i), [(W - pw) / 2, H * 0.24, pw, ph], 'polaroid', { rot: i % 2 ? 4 : -4, name: `${i + 1}. kişi fotoğrafı` }),
          K.head(`{${slot(i)}}`, [W * 0.06, H * 0.3 + ph + pw * 0.2, W * 0.88, H * 0.075], { size: 64, maxLines: 1, name: `${i + 1}. kişi adı` }),
          K.text(`{${slot(i)}.unvan}`, [W * 0.08, H * 0.375 + ph + pw * 0.2, W * 0.84, H * 0.04], { size: 28, w: 500, color: 'secondary^dark', name: `${i + 1}. unvan` }),
          K.text(`{n${i + 1}}`, [W * 0.1, H * 0.42 + ph + pw * 0.2, W * 0.8, H * 0.05], { size: 26, w: 600, maxLines: 2, key: 'n' + (i + 1), name: `${i + 1}. kişi hakkında` }),
        ]));
      }
      const sd = Math.min(W * 0.24, H * 0.16), per = Math.min(3, m), gx = W * 0.05;
      L.push(at(n - 1, [
        K.head('{son}', [W * 0.08, H * 0.18, W * 0.84, H * 0.16], { size: 96, maxLines: 2, key: 'son', name: 'Son sayfa başlığı' }),
        Array.from({ length: m }, (_, i) => {
          const r = Math.floor(i / per), c = i % per, inRow = Math.min(per, m - r * per), x0 = (W - inRow * sd - (inRow - 1) * gx) / 2;
          return K.person(slot(i), [x0 + c * (sd + gx), H * 0.38 + r * (sd + H * 0.04), sd, sd], 'circle', { name: `Yeni ${i + 1}` });
        }),
        K.script('{son_alt}', [W * 0.08, H * 0.42 + Math.ceil(m / per) * (sd + H * 0.04), W * 0.84, H * 0.07], { size: 56, key: 'son_alt', name: 'Son sayfa alt yazısı' }),
        k.logo([W * 0.3, H * 0.86, W * 0.4, H * 0.08], 'photo', { align: 'c' }),
      ]));
      return out(L);
    },
  },
];

// ——— Tekli "aramıza katılan" şablonları (Dikkat çekici) ———
const T = (id, o) => ({ id, group: 'dikkat', sizes: SIZES, sectors: ['*'], photos: 0, ...o });
// yapboz parçası (0..1): üstte ve sağda çıkıntı
const PUZZLE = (() => {
  const p = [], arc = (cx, cy, r, a0, a1, s = 10) => { for (let i = 0; i <= s; i++) { const a = a0 + (a1 - a0) * i / s; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } };
  p.push([0.1, 0.22], [0.38, 0.22]); arc(0.5, 0.16, 0.12, Math.PI * 0.85, Math.PI * 2.15); p.push([0.9, 0.22], [0.9, 0.42]);
  arc(0.96, 0.56, 0.1, Math.PI * 1.35, Math.PI * 2.65); p.push([0.9, 0.98], [0.1, 0.98]);
  return p.map(([x, y]) => [Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, y))]);
})();

export const EKIP_SINGLE = [
  T('ko3-aramiza-katildi', {
    label: 'Aramıza katıldı (bayraklı)', desc: 'Bayrak süsü, eğik damga, kesik kişi, üç kısa bilgi', cutout: true,
    fields: [stilF('Altın'), F('damga', 'Damga', 'ARAMIZA KATILDI'), personF(), F('b1', '1. bilgi', 'Konut satışı'), F('b2', '2. bilgi', '{yer}'), F('b3', '3. bilgi', '5 yıl deneyim')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bt = K.bandTop, ic = ['ev', 'konum', 'yildiz'];
      return out([K.bg('spot', { y: 0.4 }), bunting(k, W, W, H * 0.03, u),
        K.person('kisi', [W * 0.3, H * 0.14, W * 0.66, bt - H * 0.14]),
        K.stamp('{damga}', [W * 0.04, H * 0.2, W * 0.5, H * 0.13], -10),
        [1, 2, 3].map(i => {
          const y = H * 0.4 + (i - 1) * H * 0.085;
          return [K.lk.panel(k.rect([W * 0.05, y, W * 0.38, H * 0.07], { fill: 'dark@0.6', radius: H * 0.035, name: i + '. bilgi zemini' })),
            K.icon(ic[i - 1], [W * 0.07, y + H * 0.015, H * 0.04, H * 0.04], { name: i + '. ikon' }),
            K.plain(`{b${i}}`, [W * 0.09 + H * 0.04, y, W * 0.32 - H * 0.04, H * 0.07], { size: 26, w: 700, maxLines: 1, align: 'left', key: 'b' + i, name: i + '. bilgi' })];
        }),
        K.plate('kisi', [W * 0.05, H * 0.66, W * 0.5, H * 0.09], { align: 'left', size: 42, band: 'dark@0.8', radius: 18 * u }),
        K.foot('band')]);
    },
  }),

  T('ko3-merhaba-ben', {
    label: 'Merhaba, ben… (yaka etiketi)', desc: 'Daire fotoğraf, “Merhaba, ben” yaka etiketi, kısa not',
    fields: [stilF('Cam'), F('ust', 'Üst yazı', 'Yeni ekip arkadaşımız'), F('merhaba', 'Etiket başlığı', 'MERHABA, BEN'), personF(), F('alt', 'Kısa not', 'Sizinle tanışmak için sabırsızlanıyorum!')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.42, H * 0.28), tw = W * 0.74, th = H * 0.24, ty = H * 0.13 + d + H * 0.05, tx = (W - tw) / 2;
      const card = K.lk.panel(k.rect([tx, ty, tw, th], { fill: 'light', radius: 26 * u, name: 'Yaka etiketi' }));
      return out([K.bg('stripes'), K.bg('spot', { y: 0.25 }).slice(1),
        K.text('{ust}', [W * 0.1, H * 0.04, W * 0.8, H * 0.05], { size: 30, upper: true, tr: 200, color: 'secondary^dark', key: 'ust', name: 'Üst yazı' }),
        K.person('kisi', [(W - d) / 2, H * 0.1, d, d], 'circle'),
        card,
        K.lk.accent(k.rect([tx, ty, tw, th * 0.36], { fill: 'secondary', radius: 26 * u, name: 'Etiket üst bandı' })),
        K.plain('{merhaba}', [tx, ty, tw, th * 0.36], { font: 'heading', w: 900, size: 46, tr: 120, color: 'on:secondary', key: 'merhaba', name: 'Etiket başlığı' }),
        K.plain('{kisi}', [tx + tw * 0.05, ty + th * 0.4, tw * 0.9, th * 0.42], { font: 'script', size: 90, maxLines: 1, color: '#1b1d22', name: 'Ad (el yazısı)' }),
        K.text('{kisi.unvan}', [W * 0.1, ty + th + H * 0.025, W * 0.8, H * 0.04], { size: 28, w: 600, name: 'Unvan' }),
        K.text('{alt}', [W * 0.1, ty + th + H * 0.07, W * 0.8, H * 0.06], { size: 28, w: 500, maxLines: 2, key: 'alt', name: 'Kısa not' }),
        K.foot('split')]);
    },
  }),

  T('ko3-yapboz-parca', {
    label: 'Ekibin yeni parçası (yapboz)', desc: 'Yapboz parçası biçiminde fotoğraf, “ekibimizin yeni parçası” başlığı',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'EKİBİMİZİN YENİ PARÇASI'), personF(), F('alt', 'Kısa not', 'Aramıza hoş geldin, birlikte daha güçlüyüz')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.62, H * 0.44), x = (W - s) / 2 - s * 0.03, y = H * 0.2;
      const P = k.photo('kisi', [x, y, s, s], { mask: 'poly', name: 'Kişi fotoğrafı (yapboz)' }); P.maskPoly = PUZZLE.map(p => [...p]);
      return out([K.bg('grad', { angle: 140 }), K.bg('dots', { n: 26 }).slice(1),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.88, H * 0.14], { size: 80, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.poly(PUZZLE, [x - 12 * u, y - 12 * u, s + 24 * u, s + 24 * u], { fill: 'secondary', name: 'Yapboz çerçevesi' })),
        P,
        K.plate('kisi', [W * 0.08, y + s + H * 0.04, W * 0.84, H * 0.1], { size: 52 }),
        K.text('{alt}', [W * 0.1, y + s + H * 0.15, W * 0.8, H * 0.06], { size: 30, w: 500, maxLines: 2, key: 'alt', name: 'Kısa not' }),
        K.foot('center', { h: 56 })]);
    },
  }),
];
