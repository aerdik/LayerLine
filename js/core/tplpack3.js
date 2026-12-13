// Büyük şablon paketi 3 (0.23): yemek ve kafe. Malzeme patlatma, el yazısı fiyat etiketi, mekan
// atmosferi, adım adım tarif serisi, rezervasyon, kara tahta menü, sezon ürünü, sadakat kartı,
// ürün ızgarası ve "günün her saati" serisi. Doku (kraft, tebeşir tozu) vektör noktalarla çizilir,
// yani her boyutta keskin kalır ve renkleri müşteri kartından gelir.
const P45 = ['post45', 'post11', 'post34', 'story'];
const SERI = ['post45', 'post11', 'post34'];
const TEL = '{kisi.telefon|telefon}';
const EL = 'Kalam';
const EL2 = 'Patrick Hand';
const DAR = 'Anton';
const TATLI = 'Shrikhand';
const YEMEK = ['yemek'];
const KAFE = ['kafe', 'yemek'];

// Tekrarlanabilir rastgele sayı (aynı şablon her açılışta aynı dokuyu çizer)
function rng(seed) { let s = (seed >>> 0) || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; }
// Doku: kutuya serpilmiş küçük kareler (kraft kağıt lifi, tebeşir tozu, kumlanma)
export function speckle(k, b, o = {}) {
  const w = Math.max(1, Math.round(b[2])), h = Math.max(1, Math.round(b[3])), r = rng(o.seed || 7), n = o.n || 600, sz = o.size || 3;
  const parts = [];
  for (let i = 0; i < n; i++) {
    const s = Math.max(1, Math.round(sz * (0.4 + r() * 0.9))), x = Math.round(r() * (w - s)), y = Math.round(r() * (h - s));
    parts.push(`M${x} ${y} L${x + s} ${y} L${x + s} ${y + s} L${x} ${y + s} Z`);
  }
  return k.path(parts.join(' '), b, { fill: o.color || 'light@0.08', vb: [w, h], name: o.name || 'Doku' });
}
// Noktalı ayraç: yatay sıra halinde küçük daireler yerine kareler
function dots(k, x, y, w, u, color, name = 'Noktalı ayraç') {
  const step = 18, n = Math.max(2, Math.floor(w / (step * u))), vw = n * step, parts = [];
  for (let i = 0; i < n; i++) parts.push(`M${i * step} 0 L${i * step + 6} 0 L${i * step + 6} 6 L${i * step} 6 Z`);
  return k.path(parts.join(' '), [x, y, vw * u, 6 * u], { fill: color, vb: [vw, 6], name });
}
// Gösterge çizgisi: etiketten ürüne giden ince çizgi (yalnız kontur) ve uçta nokta
function callout(k, u, ax, ay, bx, by, color, showIf, name) {
  const p = 6 * u, x0 = Math.min(ax, bx) - p, y0 = Math.min(ay, by) - p, w = Math.abs(bx - ax) + 2 * p, h = Math.abs(by - ay) + 2 * p;
  const L = (X, Y) => `${Math.round((X - x0) / u)} ${Math.round((Y - y0) / u)}`;
  return [
    k.path(`M${L(ax, ay)} L${L(bx, by)}`, [x0, y0, w, h], { stroke: color, sw: 3 * u, vb: [Math.round(w / u), Math.round(h / u)], showIf, name: name + ' çizgisi' }),
    k.ellipse([ax - 9 * u, ay - 9 * u, 18 * u, 18 * u], { fill: color, showIf, name: name + ' noktası' }),
  ];
}
const telRow = (k, u, x, y, w, color, size = 34) => [
  k.icon('ahize', [x, y + (size * 1.5 - size) * u / 2, size * u, size * u], { fill: color, showIf: TEL, name: 'Telefon ikonu' }),
  k.text(TEL, [x + size * 1.45 * u, y, w - size * 1.45 * u, size * 1.5 * u], { size, w: 800, color, maxLines: 1, name: 'Telefon' }),
];
const rot = (arr, deg) => { for (const L of arr) L.rot = deg; return arr; };
const filled = (f, keys) => keys.filter(key => String(f[key] ?? '').trim()).length;

export const PACK3 = [
  // ——— B17: Malzeme patlatma ———
  {
    id: 'yemek-patlatma', sectors: YEMEK, group: 'urun', label: 'Malzeme patlatma', desc: 'Ortada ürün, çevresinde çizgilerle malzemeleri; fiyat rozeti', sizes: P45, photos: 1,
    fields: [
      { key: 'baslik', label: 'Başlık', def: 'Ev yapımı burger' }, { key: 'alt', label: 'Alt yazı', def: 'İçinde neler var?' },
      { key: 'm1', label: '1. malzeme', def: 'Tereyağlı brioche' }, { key: 'm2', label: '2. malzeme', def: '150 g dana köfte' }, { key: 'm3', label: '3. malzeme', def: 'Cheddar peyniri' },
      { key: 'm4', label: '4. malzeme', def: 'Karamelize soğan' }, { key: 'm5', label: '5. malzeme', def: 'Turşu ve marul' }, { key: 'm6', label: '6. malzeme', def: 'Özel sos' },
      { key: 'fiyat', label: 'Fiyat', type: 'price', def: '320' },
    ],
    build({ W, H, u, sq }, k) {
      const pad = 48 * u, top = (sq ? 210 : 250) * u, bot = 120 * u, D = Math.min(W * 0.4, (H - top - bot) * 0.78), R = D / 2;
      const cx = W / 2, cy = top + (H - top - bot) / 2, lw = cx - R - pad - 30 * u, L = [];
      for (let i = 0; i < 6; i++) {
        const left = i < 3, j = i % 3, ly = cy + (j - 1) * R * 0.78, dy = ly - cy, ex = Math.sqrt(Math.max(0, R * R - dy * dy)) * 0.92;
        const key = `{m${i + 1}}`, lx = left ? pad : W - pad - lw;
        L.push(...callout(k, u, left ? cx - ex : cx + ex, ly, left ? lx + lw + 8 * u : lx - 8 * u, ly, 'dark@0.55', key, `${i + 1}. malzeme`));
        L.push(k.text(key, [lx, ly - 46 * u, lw, 92 * u], { size: 30, w: 700, color: 'dark', align: left ? 'right' : 'left', maxLines: 2, lh: 1.05, name: `${i + 1}. malzeme` }));
      }
      return { bg: 'paper', layers: [
        k.text('{alt}', [pad, 40 * u, W - 2 * pad, 50 * u], { font: 'script', size: 40, color: 'secondary^paper', align: 'center', maxLines: 1, name: 'Alt yazı' }),
        k.text('{baslik}', [pad, 90 * u, W - 2 * pad, top - 110 * u], { font: 'heading', size: sq ? 76 : 88, color: 'primary^paper', align: 'center', maxLines: 1, minSize: 44, upper: true, name: 'Başlık' }),
        k.ellipse([cx - R - 26 * u, cy - R - 26 * u, D + 52 * u, D + 52 * u], { fill: 'secondary@0.25', name: 'Ürün halkası' }),
        k.photo('foto1', [cx - R, cy - R, D, D], { mask: 'ellipse', name: 'Ürün fotoğrafı' }),
        ...L,
        k.star([cx + R * 0.42, cy + R * 0.42, 200 * u, 200 * u], { fill: 'primary', points: 16, showIf: '{fiyat}', name: 'Fiyat rozeti' }),
        k.text('{fiyat}', [cx + R * 0.42 + 24 * u, cy + R * 0.42 + 50 * u, 152 * u, 100 * u], { font: DAR, w: 400, size: 46, color: 'on:primary', align: 'center', maxLines: 1, minSize: 24, name: 'Fiyat' }),
        k.rect([0, H - bot, W, bot], { fill: 'primary', name: 'Alt bant' }),
        k.logo([pad, H - bot + 14 * u, 240 * u, bot - 28 * u], 'primary', { align: 'l' }),
        ...telRow(k, u, W * 0.5, H - bot + (bot - 51 * u) / 2, W * 0.5 - pad, 'on:primary', 34),
      ] };
    },
  },

  // ——— B18: El yazısı fiyat etiketi ———
  {
    id: 'yemek-el-yazisi', sectors: YEMEK, group: 'urun', label: 'Kraft etiket', desc: 'Tam fotoğraf, eğik kraft kağıt etikette el yazısı fiyat ve ok', sizes: P45, photos: 1,
    fields: [
      { key: 'ust', label: 'Etiket üst yazısı', def: 'bugün sadece' }, { key: 'fiyat', label: 'Fiyat', type: 'price', def: '185' },
      { key: 'baslik', label: 'Ürün adı', def: 'Fırından yeni çıktı' }, { key: 'alt', label: 'Alt yazı', def: 'Tereyağlı tarçınlı çörek, sıcak servis' },
    ],
    build({ W, H, u, sq }, k) {
      const pad = 56 * u, tw = 380 * u, th = 230 * u, tx = W - pad - tw, ty = (sq ? 110 : 150) * u;
      const tag = rot([
        k.rect([tx + 10 * u, ty + 14 * u, tw, th], { fill: 'dark@0.35', radius: 14 * u, name: 'Etiket gölgesi' }),
        k.rect([tx, ty, tw, th], { fill: '#c9a36b', radius: 14 * u, name: 'Kraft etiket' }),
        speckle(k, [tx, ty, tw, th], { n: 420, size: 3 * u, color: '#7a5a32@0.35', seed: 11, name: 'Kraft dokusu' }),
        k.ellipse([tx + 26 * u, ty + th / 2 - 14 * u, 28 * u, 28 * u], { fill: 'dark@0.55', name: 'Etiket deliği' }),
        k.text('{ust}', [tx + 64 * u, ty + 20 * u, tw - 84 * u, 56 * u], { font: EL2, w: 400, size: 36, color: '#3b2a1a', align: 'center', maxLines: 1, name: 'Etiket üst yazısı' }),
        k.text('{fiyat}', [tx + 64 * u, ty + 72 * u, tw - 84 * u, th - 92 * u], { font: EL, w: 700, size: 96, color: '#3b2a1a', align: 'center', maxLines: 1, minSize: 40, name: 'Fiyat' }),
      ], -7);
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H]),
        k.rect([0, H * 0.5, W, H * 0.5], { fill: 'dark@0', fill2: 'dark@0.85', angle: 90, name: 'Alt karartma' }),
        k.logo([pad, 44 * u, 240 * u, 90 * u], 'photo', { align: 'l' }),
        ...tag,
        k.path('M280 10 C220 30 130 40 70 166 M70 166 L52 114 M70 166 L118 140', [tx - 260 * u, ty + th + 10 * u, 300 * u, 220 * u], { stroke: 'light', sw: 7 * u, vb: [300, 220], name: 'El çizimi ok' }),
        k.text('{baslik}', [pad, H - 330 * u, W - 2 * pad, 170 * u], { font: 'Caveat', w: 700, size: 112, color: 'light', maxLines: 2, lh: 0.95, anchor: 'b', name: 'Ürün adı' }),
        k.text('{alt}', [pad, H - 150 * u, W - 2 * pad, 60 * u], { size: 32, color: 'light@0.85', maxLines: 1, name: 'Alt yazı' }),
        k.text(['{instagram}', TEL], [pad, H - 86 * u, W - 2 * pad, 50 * u], { size: 26, w: 700, color: 'secondary^dark', maxLines: 1, sep: '   ·   ', name: 'İletişim' }),
      ] };
    },
  },

  // ——— B19: Mekan atmosferi ———
  {
    id: 'yemek-atmosfer', sectors: YEMEK, group: 'tanitim', label: 'Mekan atmosferi', desc: 'Üç fotoğraflı düzen, çalışma saati ve adres', sizes: P45, photos: 3,
    fields: [
      { key: 'ust', label: 'Üst yazı', def: 'Sizi bekliyoruz' }, { key: 'baslik', label: 'Başlık', def: 'Akşamları burası başka güzel' },
      { key: 'saat', label: 'Çalışma saati (müşteri kartında yoksa)', def: 'Her gün 08:00 – 23:00' }, { key: 'konum', label: 'Adres satırı', def: '{adres|yer}' },
    ],
    build({ W, H, u, sq }, k) {
      const g = 10 * u, ph = H * (sq ? 0.6 : 0.64), lw = W * 0.6, pad = 56 * u, by = ph + (sq ? 34 : 50) * u;
      return { bg: 'paper', layers: [
        k.photo('foto1', [0, 0, lw - g / 2, ph], { name: 'Büyük fotoğraf' }),
        k.photo('foto2', [lw + g / 2, 0, W - lw - g / 2, ph / 2 - g / 2], { name: 'Sağ üst fotoğraf' }),
        k.photo('foto3', [lw + g / 2, ph / 2 + g / 2, W - lw - g / 2, ph / 2 - g / 2], { name: 'Sağ alt fotoğraf' }),
        k.rect([0, 0, lw - g / 2, 170 * u], { fill: 'dark@0.45', fill2: 'dark@0', angle: 90, name: 'Üst karartma' }),
        k.logo([pad, 36 * u, 240 * u, 90 * u], 'photo', { align: 'l' }),
        k.text('{ust}', [pad, by, W * 0.62, 56 * u], { font: 'script', size: 46, color: 'secondary^paper', maxLines: 1, name: 'Üst yazı' }),
        k.text('{baslik}', [pad, by + 56 * u, W * 0.62, H - by - 90 * u], { font: 'heading', size: sq ? 58 : 66, color: 'dark', maxLines: 3, lh: 1.02, anchor: 't', name: 'Başlık' }),
        k.rect([W * 0.68, by + 8 * u, 3 * u, H - by - 70 * u], { fill: 'primary', name: 'Ayraç' }),
        k.icon('saat', [W * 0.7 + 10 * u, by + 14 * u, 40 * u, 40 * u], { fill: 'primary^paper', showIf: '{saat}', name: 'Saat ikonu' }),
        k.text('{saat}', [W * 0.7 + 10 * u, by + 62 * u, W * 0.3 - pad - 10 * u, 110 * u], { size: 28, w: 700, color: 'dark', maxLines: 3, lh: 1.15, anchor: 't', name: 'Çalışma saati' }),
        k.icon('konum', [W * 0.7 + 10 * u, by + 190 * u, 40 * u, 40 * u], { fill: 'primary^paper', showIf: '{konum}', name: 'Konum ikonu' }),
        k.text('{konum}', [W * 0.7 + 10 * u, by + 238 * u, W * 0.3 - pad - 10 * u, Math.max(60 * u, H - by - 280 * u)], { size: 26, color: 'dark@0.75', maxLines: 3, lh: 1.15, anchor: 't', name: 'Adres' }),
      ] };
    },
  },

  // ——— B20: Adım adım tarif serisi ———
  {
    id: 'yemek-adimlar', sectors: YEMEK, group: 'carousel', label: 'Adım adım', desc: 'Kapak, 1-5 adım sayfası ve sipariş sayfası: tarif ya da hazırlanış', sizes: SERI, photos: 6,
    series: { pages: f => 2 + Math.max(1, filled(f, ['a1', 'a2', 'a3', 'a4', 'a5'])), num: 'top', numColor: null, arrowColor: ['light@0.9', 'primary^paper', 'primary^paper', 'primary^paper', 'primary^paper', 'primary^paper', 'light@0.9'] },
    fields: [
      { key: 'baslik', label: 'Kapak başlığı', def: 'Evde menemen nasıl yapılır?' }, { key: 'alt', label: 'Kapak alt yazısı', def: 'Şefimizden 4 adım' },
      { key: 'a1', label: '1. adım', type: 'area', def: 'Biberleri ince doğrayıp tereyağında yumuşayana kadar kavurun.' },
      { key: 'a2', label: '2. adım', type: 'area', def: 'Rendelenmiş domatesi ekleyin, suyunu çekene kadar pişirin.' },
      { key: 'a3', label: '3. adım', type: 'area', def: 'Yumurtaları kırın, yavaşça karıştırın; fazla pişirmeyin.' },
      { key: 'a4', label: '4. adım', type: 'area', def: 'Pul biber ve tuzla tamamlayın, sıcak servis edin.' },
      { key: 'a5', label: '5. adım (boş bırakılabilir)', type: 'area', def: '' },
      { key: 'kapanis', label: 'Son sayfa yazısı', def: 'Uğraşmak istemezseniz biz yaparız' },
    ],
    build({ W, H, u, n, at }, k) {
      const pad = 64 * u, L = [], ph = H * 0.56;
      L.push(...at(0, [
        k.photo('foto1', [0, 0, W, H], { name: 'Kapak fotoğrafı' }),
        k.rect([0, H * 0.35, W, H * 0.65], { fill: 'dark@0', fill2: 'dark@0.88', angle: 90, name: 'Kapak karartma' }),
        k.logo([pad, 48 * u, 240 * u, 90 * u], 'photo', { align: 'l' }),
        k.text('{alt}', [pad, H * 0.56, W - 2 * pad, 60 * u], { font: 'script', size: 52, color: 'secondary^dark', maxLines: 1, name: 'Kapak alt yazısı' }),
        k.text('{baslik}', [pad, H * 0.56 + 70 * u, W - 2 * pad, H * 0.44 - 150 * u], { font: 'heading', size: 92, color: 'light', maxLines: 3, lh: 1.0, anchor: 't', name: 'Kapak başlığı' }),
      ]));
      for (let p = 0; p < Math.max(1, n - 2); p++) {
        const C = 150 * u;
        L.push(...at(p + 1, [
          k.rect([0, 0, W, H], { fill: 'paper', name: `Sayfa ${p + 2} zemini` }),
          k.photo(`foto${p + 2}`, [0, 0, W, ph], { name: `${p + 1}. adım fotoğrafı` }),
          k.ellipse([pad, ph - C / 2, C, C], { fill: 'primary', name: `${p + 1}. adım dairesi` }),
          k.text(String(p + 1), [pad, ph - C / 2, C, C], { font: DAR, w: 400, size: 86, color: 'on:primary', align: 'center', maxLines: 1, hideEmpty: false, name: `${p + 1}. adım numarası` }),
          k.text(`ADIM ${p + 1}`, [pad + C + 24 * u, ph + 14 * u, 400 * u, 50 * u], { size: 26, w: 800, color: 'secondary^paper', tr: 240, maxLines: 1, hideEmpty: false, name: `${p + 1}. adım etiketi` }),
          k.text(`{a${p + 1}}`, [pad, ph + C / 2 + 50 * u, W - 2 * pad, H - ph - C / 2 - 120 * u], { size: 44, w: 600, color: 'dark', maxLines: 6, lh: 1.3, anchor: 't', name: `${p + 1}. adım` }),
        ]));
      }
      L.push(...at(n - 1, [
        k.rect([0, 0, W, H], { fill: 'primary', name: 'Son sayfa zemini' }),
        k.icon('sef', [W / 2 - 90 * u, H * 0.16, 180 * u, 180 * u], { fill: 'secondary^primary', name: 'Şef ikonu' }),
        k.text('{kapanis}', [pad, H * 0.16 + 220 * u, W - 2 * pad, 260 * u], { font: 'script', size: 74, color: 'on:primary', align: 'center', maxLines: 3, lh: 1.05, name: 'Son sayfa yazısı' }),
        k.text('SİPARİŞ İÇİN', [pad, H - 330 * u, W - 2 * pad, 50 * u], { size: 28, w: 800, color: 'on:primary@0.75', align: 'center', tr: 260, maxLines: 1, hideEmpty: false, name: 'Sipariş etiketi' }),
        k.text(TEL, [pad, H - 280 * u, W - 2 * pad, 100 * u], { font: DAR, w: 400, size: 84, color: 'on:primary', align: 'center', maxLines: 1, name: 'Telefon' }),
        k.logo([W / 2 - 150 * u, H - 160 * u, 300 * u, 100 * u], 'primary'),
      ]));
      return { bg: 'paper', layers: L };
    },
  },

  // ——— B21: Rezervasyon ———
  {
    id: 'yemek-rezervasyon', sectors: YEMEK, group: 'duyuru', label: 'Rezervasyon', desc: 'Dev tarih, özel menü maddeleri, kişi başı fiyat ve "yer ayırtın" bandı', sizes: P45, photos: 1,
    fields: [
      { key: 'gun', label: 'Gün', def: '31' }, { key: 'ay', label: 'Ay', def: 'Aralık' }, { key: 'haftagun', label: 'Gün adı / saat', def: 'Perşembe · 20:00' },
      { key: 'baslik', label: 'Başlık', def: 'Yılbaşı gecesi özel menü' },
      { key: 'menu', label: 'Menü (her satır bir madde)', type: 'area', def: 'Karşılama kokteyli\nSoğuk başlangıç tabağı\nIzgara levrek\nTatlı ve meyve' },
      { key: 'fiyat', label: 'Kişi başı', def: 'Kişi başı 2.400 ₺' }, { key: 'cagri', label: 'Band yazısı', def: 'YER AYIRTIN' },
    ],
    build({ W, H, u, sq }, k) {
      const pad = 60 * u, ph = H * (sq ? 0.4 : 0.44), dy = ph - 150 * u, band = 120 * u;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, ph]),
        k.rect([0, ph * 0.45, W, ph * 0.55 + 2 * u], { fill: 'dark@0', fill2: 'dark@1', angle: 90, name: 'Fotoğraf geçişi' }),
        k.logo([pad, 40 * u, 240 * u, 90 * u], 'photo', { align: 'l' }),
        k.text('{gun}', [pad - 8 * u, dy, 380 * u, 300 * u], { font: DAR, w: 400, size: 300, color: 'secondary^dark', maxLines: 1, lh: 0.9, anchor: 'b', name: 'Gün' }),
        k.text('{ay}', [pad + 340 * u, dy + 150 * u, W - 2 * pad - 340 * u, 80 * u], { font: 'heading', size: 72, color: 'light', maxLines: 1, upper: true, tr: 40, name: 'Ay' }),
        k.text('{haftagun}', [pad + 340 * u, dy + 232 * u, W - 2 * pad - 340 * u, 54 * u], { size: 32, w: 600, color: 'light@0.75', maxLines: 1, name: 'Gün adı' }),
        k.rect([pad, dy + 320 * u, W - 2 * pad, 2 * u], { fill: 'light@0.25', name: 'Ayraç' }),
        k.text('{baslik}', [pad, dy + 350 * u, W - 2 * pad, 90 * u], { font: 'script', size: 64, color: 'secondary^dark', maxLines: 1, name: 'Başlık' }),
        k.text('{menu:madde}', [pad, dy + 450 * u, W * 0.62, H - band - dy - 480 * u], { size: 34, color: 'light', maxLines: 6, lh: 1.45, anchor: 't', name: 'Menü' }),
        k.text('{fiyat}', [W * 0.6, H - band - 150 * u, W * 0.4 - pad, 120 * u], { font: 'heading', size: 46, color: 'light', align: 'right', maxLines: 2, lh: 1.05, anchor: 'b', name: 'Kişi başı' }),
        k.rect([0, H - band, W, band], { fill: 'secondary', name: 'Alt bant' }),
        k.text('{cagri}', [pad, H - band, W * 0.5, band], { font: DAR, w: 400, size: 52, color: 'on:secondary', tr: 60, maxLines: 1, name: 'Band yazısı' }),
        ...telRow(k, u, W * 0.5, H - band + (band - 51 * u) / 2, W * 0.5 - pad, 'on:secondary', 34),
      ] };
    },
  },

  // ——— B22: Kara tahta menü ———
  {
    id: 'kafe-tahta', sectors: KAFE, group: 'urun', label: 'Kara tahta menü', desc: 'Ahşap çerçeveli tahta, tebeşir dokusu ve el yazısı fiyat listesi', sizes: P45, photos: 0,
    fields: [
      { key: 'baslik', label: 'Başlık', def: 'Bugün tahtada' }, { key: 'alt', label: 'Alt başlık', def: 'demleme & tatlı' },
      { key: 'menu', label: 'Ürünler (her satır: ad - fiyat)', type: 'area', def: 'Filtre kahve - 95\nFlat white - 120\nCortado - 110\nChai latte - 125\nCheesecake - 160\nTarçınlı çörek - 85' },
      { key: 'not', label: 'Alt not', def: 'Tüm sütlü içecekler yulaf sütüyle de olur' },
    ],
    build({ W, H, u, sq }, k) {
      const m = 34 * u, pad = m + 60 * u, top = (sq ? 300 : 340) * u, bottom = H - (sq ? 220 : 250) * u;
      return { bg: 'secondary', layers: [
        k.rect([0, 0, W, H], { fill: 'secondary', name: 'Ahşap çerçeve' }),
        speckle(k, [0, 0, W, H], { n: 260, size: 5 * u, color: 'dark@0.18', seed: 3, name: 'Ahşap dokusu' }),
        k.rect([m, m, W - 2 * m, H - 2 * m], { fill: 'dark', radius: 8 * u, name: 'Tahta' }),
        speckle(k, [m, m, W - 2 * m, H - 2 * m], { n: 900, size: 3 * u, color: 'light@0.07', seed: 21, name: 'Tebeşir tozu' }),
        k.ellipse([W * 0.08, H * 0.12, W * 0.5, H * 0.22], { fill: 'light@0.03', name: 'Silinmiş leke' }),
        k.icon('kahve', [W - pad - 90 * u, m + 46 * u, 90 * u, 90 * u], { fill: 'light@0.85', name: 'Kahve çizimi' }),
        k.text('{baslik}', [pad, m + 50 * u, W - 2 * pad - 100 * u, 130 * u], { font: EL, w: 700, size: 96, color: 'light', maxLines: 1, minSize: 50, name: 'Başlık' }),
        k.text('{alt}', [pad, m + 175 * u, W - 2 * pad, 60 * u], { font: EL2, w: 400, size: 44, color: 'secondary^dark', maxLines: 1, name: 'Alt başlık' }),
        dots(k, pad, top - 30 * u, W - 2 * pad, u, 'light@0.5'),
        k.text('{menu:ad}', [pad, top, W * 0.62 - pad, bottom - top], { font: EL, w: 400, size: 46, color: 'light', lh: 1.6, anchor: 't', group: 'menu', name: 'Ürünler' }),
        k.text('{menu:fiyat}', [W * 0.62, top, W * 0.38 - pad, bottom - top], { font: EL, w: 700, size: 46, color: 'secondary^dark', align: 'right', lh: 1.6, anchor: 't', group: 'menu', name: 'Fiyatlar' }),
        dots(k, pad, bottom + 10 * u, W - 2 * pad, u, 'light@0.5', 'Alt noktalı ayraç'),
        k.text('{not}', [pad, bottom + 34 * u, W - 2 * pad - 260 * u, H - m - bottom - 60 * u], { font: EL2, w: 400, size: 32, color: 'light@0.8', maxLines: 2, lh: 1.15, name: 'Alt not' }),
        k.logo([W - pad - 230 * u, bottom + 40 * u, 230 * u, H - m - bottom - 70 * u], 'dark', { align: 'r' }),
      ] };
    },
  },

  // ——— B23: Sezon ürünü ———
  {
    id: 'kafe-sezon', sectors: KAFE, group: 'kampanya', label: 'Sezon ürünü', desc: 'Pastel zemin, dekupe ürün, yuvarlak tatlı başlık ve YENİ rozeti', sizes: P45, photos: 1,
    fields: [
      { key: 'rozet', label: 'Rozet', type: 'choice', options: ['YENİ', 'SINIRLI', 'SEZONUN TADI', ''], def: 'YENİ' },
      { key: 'baslik', label: 'Ürün adı', def: 'Balkabaklı latte' }, { key: 'alt', label: 'Alt yazı', def: 'Sadece sonbahar boyunca' },
      { key: 'fiyat', label: 'Fiyat', type: 'price', def: '145' },
    ],
    build({ W, H, u, sq }, k) {
      const pad = 60 * u, D = Math.min(W * 0.72, H * (sq ? 0.56 : 0.54)), cx = W / 2, cy = H * (sq ? 0.42 : 0.44);
      return { bg: 'paper', layers: [
        k.ellipse([cx - D * 0.62, cy - D * 0.58, D * 1.24, D * 1.16], { fill: 'secondary@0.55', name: 'Pastel leke' }),
        k.ellipse([W - 200 * u, -80 * u, 300 * u, 300 * u], { fill: 'primary@0.15', name: 'Süs dairesi' }),
        k.ellipse([-90 * u, H * 0.62, 240 * u, 240 * u], { fill: 'secondary@0.35', name: 'Süs dairesi 2' }),
        k.photo('foto1', [cx - D / 2, cy - D / 2, D, D], { mask: 'ellipse', name: 'Ürün fotoğrafı' }),
        k.logo([pad, 40 * u, 220 * u, 84 * u], 'paper', { align: 'l' }),
        k.star([cx + D * 0.22, cy - D * 0.56, 210 * u, 210 * u], { fill: 'primary', points: 12, showIf: '{rozet}', name: 'Rozet' }),
        k.text('{rozet}', [cx + D * 0.22 + 30 * u, cy - D * 0.56 + 50 * u, 150 * u, 110 * u], { font: DAR, w: 400, size: 40, color: 'on:primary', align: 'center', maxLines: 2, lh: 1, minSize: 20, name: 'Rozet yazısı' }),
        k.text('{baslik}', [pad, cy + D / 2 + 30 * u, W - 2 * pad, (sq ? 110 : 140) * u], { font: TATLI, w: 400, size: sq ? 84 : 96, color: 'primary^paper', align: 'center', maxLines: 1, minSize: 44, name: 'Ürün adı' }),
        k.text('{alt}', [pad, H - (sq ? 140 : 190) * u, W - 2 * pad, 56 * u], { font: 'script', size: 44, color: 'dark@0.75', align: 'center', maxLines: 1, name: 'Alt yazı' }),
        k.rect([W / 2 - 130 * u, H - (sq ? 84 : 120) * u, 260 * u, 70 * u], { fill: 'dark', radius: 35 * u, showIf: '{fiyat}', name: 'Fiyat zemini' }),
        k.text('{fiyat}', [W / 2 - 130 * u, H - (sq ? 84 : 120) * u, 260 * u, 70 * u], { size: 36, w: 800, color: 'on:dark', align: 'center', maxLines: 1, name: 'Fiyat' }),
      ] };
    },
  },

  // ——— B24: Sadakat kartı ———
  {
    id: 'kafe-sadakat', sectors: KAFE, group: 'kampanya', label: 'Sadakat kartı', desc: '10 damgalık kart: her kahvede bir damga, onuncusu hediye', sizes: P45, photos: 0,
    fields: [
      { key: 'baslik', label: 'Başlık', def: '10. kahve bizden' }, { key: 'alt', label: 'Açıklama', def: 'Her kahvede kartınıza bir damga. Dokuz damga, onuncu kahve hediye.' },
      { key: 'hediye', label: 'Son damga yazısı', def: 'HEDİYE' }, { key: 'not', label: 'Alt not', def: 'Kartınızı kasadan isteyin' },
    ],
    build({ W, H, u, sq }, k) {
      const m = 60 * u, cw = W - 2 * m, ch = H * (sq ? 0.56 : 0.5), cy = H * (sq ? 0.34 : 0.36), ip = 46 * u, gap = 22 * u;
      const D = Math.min((cw - 2 * ip - 4 * gap) / 5, (ch - 2 * ip - 120 * u - gap) / 2), gx = m + (cw - 5 * D - 4 * gap) / 2, gy = cy + ip + 100 * u, L = [];
      for (let i = 0; i < 10; i++) {
        const x = gx + (i % 5) * (D + gap), y = gy + Math.floor(i / 5) * (D + gap), last = i === 9;
        L.push(last
          ? k.ellipse([x, y, D, D], { fill: 'secondary', name: '10. damga' })
          : k.ellipse([x, y, D, D], { stroke: 'primary^light', sw: 4 * u, name: `${i + 1}. damga` }));
        if (last) L.push(k.text('{hediye}', [x + 6 * u, y, D - 12 * u, D], { font: DAR, w: 400, size: 30, color: 'on:secondary', align: 'center', maxLines: 1, minSize: 14, name: 'Hediye yazısı' }));
        else L.push(k.icon('kahve', [x + D * 0.28, y + D * 0.28, D * 0.44, D * 0.44], { fill: 'primary^light', opacity: 0.3, name: `${i + 1}. damga ikonu` }));
      }
      return { bg: 'primary', layers: [
        k.logo([m, 40 * u, 240 * u, 90 * u], 'primary', { align: 'l' }),
        k.text('{baslik}', [m, cy - (sq ? 170 : 220) * u, cw, (sq ? 130 : 170) * u], { font: TATLI, w: 400, size: sq ? 78 : 96, color: 'on:primary', maxLines: 1, minSize: 44, anchor: 'b', name: 'Başlık' }),
        k.rect([m + 14 * u, cy + 18 * u, cw, ch], { fill: 'dark@0.25', radius: 36 * u, name: 'Kart gölgesi' }),
        k.rect([m, cy, cw, ch], { fill: 'light', radius: 36 * u, name: 'Kart' }),
        k.text('SADAKAT KARTI', [m + ip, cy + ip - 6 * u, cw * 0.6, 50 * u], { size: 26, w: 800, color: 'primary^light', tr: 240, maxLines: 1, hideEmpty: false, name: 'Kart etiketi' }),
        k.text('{firma}', [m + cw * 0.5, cy + ip - 6 * u, cw * 0.5 - ip, 50 * u], { size: 26, w: 600, color: 'on:light@0.6', align: 'right', maxLines: 1, name: 'Firma' }),
        ...L,
        k.text('{alt}', [m, cy + ch + 40 * u, cw, H - cy - ch - 150 * u], { size: 34, color: 'on:primary@0.9', maxLines: 3, lh: 1.25, anchor: 't', name: 'Açıklama' }),
        k.text(['{not}', '{instagram}'], [m, H - 90 * u, cw, 50 * u], { size: 26, w: 700, color: 'secondary^primary', maxLines: 1, sep: '   ·   ', name: 'Alt not' }),
      ] };
    },
  },

  // ——— B25: Ürün ızgarası ———
  {
    id: 'kafe-izgara', sectors: KAFE, group: 'urun', label: 'Ürün ızgarası', desc: 'Dört ürün kartı: fotoğraf, ad ve fiyat, yumuşak gölge', sizes: P45, photos: 4,
    fields: [
      { key: 'baslik', label: 'Başlık', def: 'Vitrinde bugün' },
      { key: 'u1', label: '1. ürün', def: 'San Sebastian' }, { key: 'p1', label: '1. fiyat', type: 'price', def: '165' },
      { key: 'u2', label: '2. ürün', def: 'Fıstıklı kruvasan' }, { key: 'p2', label: '2. fiyat', type: 'price', def: '140' },
      { key: 'u3', label: '3. ürün', def: 'Limonlu tart' }, { key: 'p3', label: '3. fiyat', type: 'price', def: '120' },
      { key: 'u4', label: '4. ürün', def: 'Soğuk demleme' }, { key: 'p4', label: '4. fiyat', type: 'price', def: '110' },
    ],
    build({ W, H, u, sq }, k) {
      const pad = 52 * u, gap = 28 * u, top = (sq ? 150 : 190) * u, bot = 90 * u, cw = (W - 2 * pad - gap) / 2, chh = (H - top - bot - gap) / 2, phh = chh - 104 * u, L = [];
      for (let i = 0; i < 4; i++) {
        const x = pad + (i % 2) * (cw + gap), y = top + Math.floor(i / 2) * (chh + gap), n = i + 1;
        L.push(
          k.rect([x + 8 * u, y + 12 * u, cw, chh], { fill: 'dark@0.1', radius: 26 * u, showIf: `{u${n}}`, name: `${n}. kart gölgesi` }),
          k.rect([x, y, cw, chh], { fill: 'light', radius: 26 * u, showIf: `{u${n}}`, name: `${n}. kart` }),
          k.photo(`foto${n}`, [x + 12 * u, y + 12 * u, cw - 24 * u, phh - 12 * u], { radius: 18 * u, showIf: `{u${n}}`, name: `${n}. ürün fotoğrafı` }),
          k.text(`{u${n}}`, [x + 22 * u, y + phh + 8 * u, cw * 0.62, 84 * u], { size: 30, w: 700, color: 'on:light', maxLines: 2, lh: 1.05, name: `${n}. ürün` }),
          k.text(`{p${n}}`, [x + cw * 0.62, y + phh + 8 * u, cw * 0.38 - 22 * u, 84 * u], { font: 'heading', size: 36, color: 'primary^light', align: 'right', maxLines: 1, minSize: 20, name: `${n}. fiyat` }),
        );
      }
      return { bg: 'paper', layers: [
        k.text('{baslik}', [pad, 40 * u, W * 0.62, top - 70 * u], { font: 'heading', size: sq ? 60 : 70, color: 'dark', maxLines: 1, minSize: 36, name: 'Başlık' }),
        k.logo([W - pad - 220 * u, 44 * u, 220 * u, top - 90 * u], 'paper', { align: 'r' }),
        ...L,
        k.text(['{instagram}', TEL], [pad, H - bot + 14 * u, W - 2 * pad, bot - 28 * u], { size: 26, w: 700, color: 'dark@0.6', align: 'center', maxLines: 1, sep: '   ·   ', name: 'İletişim' }),
      ] };
    },
  },

  // ——— B26: Günün her saati serisi ———
  {
    id: 'kafe-gun-boyu', sectors: KAFE, group: 'carousel', label: 'Günün her saati', desc: 'Sabah, öğle ve akşam için üç sayfa; her sayfa kendi tonunda', sizes: SERI, photos: 3,
    series: { pages: 3, num: 'top', numColor: null, arrowColor: ['on:secondary', 'on:paper'] },
    fields: [
      { key: 'b1', label: '1. sayfa başlığı', def: 'Sabah' }, { key: 's1', label: '1. saat', def: '08:00 – 11:00' }, { key: 'u1', label: '1. öneri', def: 'Filtre kahve ve sıcak kruvasan' },
      { key: 'b2', label: '2. sayfa başlığı', def: 'Öğle' }, { key: 's2', label: '2. saat', def: '12:00 – 16:00' }, { key: 'u2', label: '2. öneri', def: 'Soğuk demleme ve günün salatası' },
      { key: 'b3', label: '3. sayfa başlığı', def: 'Akşam' }, { key: 's3', label: '3. saat', def: '17:00 – 22:00' }, { key: 'u3', label: '3. öneri', def: 'Sıcak çikolata ve cheesecake' },
    ],
    build({ W, H, u, at }, k) {
      const pad = 64 * u, ph = H * 0.56, L = [], tones = ['secondary', 'paper', 'dark'], ic = ['gunes', 'kahve', 'yildiz'];
      for (let i = 0; i < 3; i++) {
        const bg = tones[i], n = i + 1;
        L.push(...at(i, [
          k.rect([0, 0, W, H], { fill: bg, name: `${n}. sayfa zemini` }),
          k.photo(`foto${n}`, [0, 0, W, ph], { name: `${n}. fotoğraf` }),
          k.ellipse([W - pad - 130 * u, ph - 65 * u, 130 * u, 130 * u], { fill: i === 2 ? 'secondary' : 'primary', name: `${n}. ikon dairesi` }),
          k.icon(ic[i], [W - pad - 100 * u, ph - 35 * u, 70 * u, 70 * u], { fill: i === 2 ? 'on:secondary' : 'on:primary', name: `${n}. ikon` }),
          k.text(`{s${n}}`, [pad, ph + 50 * u, W - 2 * pad - 160 * u, 50 * u], { size: 30, w: 800, color: `on:${bg}@0.7`, tr: 120, maxLines: 1, name: `${n}. saat` }),
          k.text(`{b${n}}`, [pad, ph + 100 * u, W - 2 * pad, 170 * u], { font: 'script', size: 130, color: `on:${bg}`, maxLines: 1, minSize: 60, name: `${n}. sayfa başlığı` }),
          k.text(`{u${n}}`, [pad, ph + 280 * u, W - 2 * pad, H - ph - 330 * u], { font: 'heading', size: 50, color: `on:${bg}`, maxLines: 3, lh: 1.08, anchor: 't', name: `${n}. öneri` }),
        ]));
      }
      L.push(k.logo([pad, 44 * u, 220 * u, 84 * u], 'photo', { align: 'l' }));
      return { bg: 'paper', layers: L };
    },
  },
];
