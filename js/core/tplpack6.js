// Şablon paketi 6 (0.41): "Dikkat çekici" set. Ahmet 2026-12-20: "Daha çok ilgi dikkat çekici grafikler oluştur ama her
// anlamda özelleştirilebilsin". Her şablonda "Görünüm" seçimi var (Neon, Cam, Krom, Altın, 3D): aynı düzen beş farklı
// stile döner. Bütün parçalar ayrı katman: yazı, renk, font ve efekt (Efekt panelinden güç, renk, yön) tek tek değişir.
// Renkler ve fontlar müşteri kartından gelir; efekt renkleri de marka renginden üretilir.
import { makeFx } from './effects.js';
import { resolveColor } from './tplengine.js';

const SIZES = ['post45', 'post11', 'post34', 'story'];
export const STILLER = ['Neon', 'Cam', 'Krom', 'Altın', '3D'];
const stilF = def => ({ key: 'stil', label: 'Görünüm (efekt stili)', type: 'choice', options: STILLER, def });
const hex = (ctx, t) => resolveColor(t, ctx.colors).slice(0, 7);
const GOLD = '#d9ad4a';
const ARROW_R = 'M8 38 L60 38 L60 14 L94 50 L60 86 L60 62 L8 62 Z', ARROW_D = 'M38 6 L62 6 L62 58 L86 58 L50 94 L14 58 L38 58 Z';

// Görünüme göre efektler. Hepsi Efekt panelinde değiştirilebilir ya da kapatılabilir.
export function look(ctx) {
  const st = STILLER.includes(ctx.fields?.stil) ? ctx.fields.stil : 'Neon';
  const { u } = ctx, acc = hex(ctx, 'secondary'), dark = hex(ctx, 'dark');
  const fx = (L, list) => { L.effects = list.map(([t, o]) => makeFx(t, o)); return L; };
  return {
    st,
    dark: st === 'Neon' || st === 'Altın' || st === 'Krom',
    // büyük başlık
    head(L) {
      if (st === 'Neon') { L.fill.color = '#ffffff'; L.roles.fill = 'light'; return fx(L, [['neon', { size: Math.round(36 * u), core: 75, bloom: 65, color: acc }]]); }
      if (st === 'Cam') { L.shadow = { on: true, color: '#000000', blur: 24 * u, dx: 0, dy: 6 * u, opacity: 0.45 }; return fx(L, [['drop', { dx: 0, dy: Math.round(10 * u), blur: Math.round(26 * u), opacity: 40, color: '#000000' }]]); }
      if (st === 'Krom') return fx(L, [['longShadow', { angle: 45, length: Math.round(26 * u), opacity: 85, color: dark }], ['chrome', { edge: Math.max(3, Math.round(7 * u)), contrast: 75, light: 80, angle: -120, tint: 12, color: '#dfe7ff' }]]);
      if (st === 'Altın') return fx(L, [['drop', { dx: 0, dy: Math.round(8 * u), blur: Math.round(18 * u), opacity: 55, color: '#000000' }], ['goldFoil', { edge: Math.max(3, Math.round(6 * u)), shine: 75, grain: 25, angle: -120, color: GOLD }]]);
      L.stroke = { on: true, color: dark, width: Math.max(2, 4 * u) };
      return fx(L, [['longShadow', { angle: 45, length: Math.round(34 * u), opacity: 100, color: hex(ctx, 'primary') }], ['drop', { dx: 0, dy: Math.round(14 * u), blur: Math.round(30 * u), opacity: 35, color: '#000000' }]]);
    },
    // kart / kutu
    panel(L) {
      if (st === 'Neon') { L.fill = { ...L.fill, on: true, type: 'solid', color: '#0b0d14', color2: '#0b0d14' }; L.opacity = 0.72; L.roles.fill = null; return fx(L, [['outlineGlow', { width: Math.max(2, Math.round(4 * u)), size: Math.round(26 * u), color: acc }]]); }
      if (st === 'Cam') { L.opacity = 1; return fx(L, [['glassCard', { radius: Math.round(L.radius || 30 * u), border: 55, tint: 18, blur: 18, shadow: 35 }]]); }
      if (st === 'Krom') return fx(L, [['matteCard', { elev: Math.round(26 * u), soft: 60, light: 40, opacity: 60, color: '#000000' }], ['glossy', { opacity: 35, height: 45, curve: 40 }]]);
      if (st === 'Altın') { L.stroke = { on: true, color: GOLD, width: Math.max(2, 3 * u) }; L.roles.stroke = null; return fx(L, [['innerGlow', { size: Math.round(16 * u), opacity: 35, color: GOLD }], ['drop', { dx: 0, dy: Math.round(10 * u), blur: Math.round(24 * u), opacity: 45, color: '#000000' }]]); }
      return fx(L, [['glossy', { opacity: 45, height: 50, curve: 45 }], ['drop', { dx: Math.round(10 * u), dy: Math.round(14 * u), blur: 0, opacity: 100, color: dark }]]);
    },
    // vurgu (rozet, fiyat etiketi, çerçeve çizgisi)
    accent(L) {
      if (st === 'Neon') return fx(L, [['glow', { size: Math.round(30 * u), opacity: 85, color: acc }]]);
      if (st === 'Cam') return fx(L, [['liquidGlass', { edge: Math.max(6, Math.round(18 * u)), tint: 30, color: acc, shadow: 28 }]]);
      if (st === 'Krom') return fx(L, [['chrome', { edge: Math.max(3, Math.round(8 * u)), contrast: 70, light: 75, angle: -120, tint: 30, color: acc }], ['drop', { dx: 0, dy: Math.round(8 * u), blur: Math.round(18 * u), opacity: 45, color: '#000000' }]]);
      if (st === 'Altın') { if (L.fill) { L.fill.color = GOLD; L.roles.fill = null; } return fx(L, [['goldFoil', { edge: Math.max(3, Math.round(7 * u)), shine: 80, grain: 30, angle: -120, color: GOLD }], ['drop', { dx: 0, dy: Math.round(8 * u), blur: Math.round(18 * u), opacity: 50, color: '#000000' }]]); }
      return fx(L, [['emboss', { depth: 60, edge: Math.max(3, Math.round(8 * u)), soft: 30, angle: -135 }], ['drop', { dx: Math.round(8 * u), dy: Math.round(10 * u), blur: 0, opacity: 100, color: dark }]]);
    },
    // ince yazılar: koyu zeminde okunurluk için hafif gölge
    soft(L) { L.shadow = { on: true, color: '#000000', blur: 14 * u, dx: 0, dy: 3 * u, opacity: 0.4 }; return L; },
  };
}

// Zemin: görünüme göre koyu sahne (ışık halesi, bokeh) ya da marka geçişi
export function stage(ctx, k, lk, { photo = false } = {}) {
  const { W, H } = ctx, out = [];
  if (photo) {
    out.push(k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }));
    out.push(k.rect([0, H * 0.35, W, H * 0.65], { fill: 'dark@0', fill2: lk.st === 'Cam' ? 'dark@0.55' : 'dark@0.88', angle: 180, name: 'Koyu geçiş (okunurluk)' }));
    return out;
  }
  if (lk.dark) {
    out.push(k.rect([0, 0, W, H], { fill: lk.st === 'Neon' ? '#07080d' : 'dark', fill2: lk.st === 'Neon' ? 'primary@0.6' : 'primary', angle: 160, name: 'Zemin' }));
    const glow = k.ellipse([-W * 0.3, H * 0.15, W * 1.6, W * 1.6], { fill: 'secondary@0.35', fill2: 'secondary@0', radial: true, name: 'Işık halesi' });
    out.push(glow);
    if (lk.st === 'Neon') { const b = k.rect([0, 0, W, H], { name: 'Bokeh ışıltı' }); b.effects = [makeFx('bokeh', { opacity: 55, count: 16, size: Math.round(60 * ctx.u), spread: 90, soft: 60, color: hex(ctx, 'secondary'), color2: hex(ctx, 'primary') })]; out.push(b); }
  } else {
    out.push(k.rect([0, 0, W, H], { fill: 'primary', fill2: 'secondary', angle: 135, name: 'Zemin (marka geçişi)' }));
    out.push(k.ellipse([W * 0.45, -W * 0.35, W * 1.1, W * 1.1], { fill: 'light@0.28', fill2: 'light@0', radial: true, name: 'Işık lekesi' }));
    out.push(k.ellipse([-W * 0.4, H * 0.55, W * 1.0, W * 1.0], { fill: 'dark@0.35', fill2: 'dark@0', radial: true, name: 'Gölge lekesi' }));
  }
  return out;
}
const onBg = lk => (lk.dark ? 'light' : 'light');
// alt bant: logo + telefon / web
export function foot(ctx, k, lk, { y = null } = {}) {
  const { W, H, u, sq } = ctx, s = sq ? 0.85 : 1, h = 86 * u * s, yy = y ?? H - h - 34 * u;
  return [
    k.logo([W * 0.06, yy, W * 0.3, h], 'photo', { align: 'l' }),
    lk.soft(k.text('{telefon}', [W * 0.4, yy, W * 0.54, h * 0.55], { font: 'body', size: 32 * s, w: 700, color: 'light', align: 'right', maxLines: 1, minSize: 16, name: 'Telefon' })),
    lk.soft(k.text('{web|instagram}', [W * 0.4, yy + h * 0.55, W * 0.54, h * 0.45], { font: 'body', size: 24 * s, w: 500, color: 'light@0.85', align: 'right', maxLines: 1, minSize: 12, name: 'Web / Instagram' })),
  ];
}

const T = (id, o) => ({ id, group: 'dikkat', sizes: SIZES, sectors: ['*'], ...o });

export const PACK6 = [
  // 1) Büyük fırsat: tam fotoğraf, dev 3D başlık, dönük fiyat yıldızı, harekete çağıran hap
  T('dk-firsat', {
    label: 'Büyük fırsat', desc: 'Dev başlık, dönük fiyat yıldızı, harekete çağıran düğme', photos: 1,
    fields: [stilF('3D'),
      { key: 'ust', label: 'Üst satır', def: 'Kaçırma', bySector: { emlak: 'Kaçırılmayacak' } },
      { key: 'baslik', label: 'Dev başlık', def: 'BÜYÜK FIRSAT', bySector: { emlak: 'FIRSAT DAİRE' } },
      { key: 'alt', label: 'Açıklama', def: 'Sınırlı sayıda, hemen ara', bySector: { emlak: '3+1 · 145 m² · {yer}' } },
      { key: 'fiyat', label: 'Fiyat / indirim', def: '%30', bySector: { emlak: '4.250.000 ₺' } },
      { key: 'cta', label: 'Düğme yazısı', def: 'HEMEN ARA' }],
    build(ctx, k) {
      const lk = look(ctx), { W, H, u, sq } = ctx, s = sq ? 0.84 : 1;
      const star = lk.accent(k.star([W * 0.62, H * 0.08, W * 0.34, W * 0.34], { fill: 'secondary', points: 12, name: 'Fiyat yıldızı' })); star.rot = 12;
      const price = k.text('{fiyat}', [W * 0.68, H * 0.08 + W * 0.115, W * 0.22, W * 0.11], { font: 'heading', size: 64 * s, w: 900, color: 'on:secondary', align: 'center', maxLines: 1, minSize: 20, key: 'fiyat', name: 'Fiyat' }); price.rot = 12;
      return { bg: 'dark', layers: [
        ...stage(ctx, k, lk, { photo: true }),
        star, price,
        lk.soft(k.text('{ust}', [W * 0.07, H * 0.56, W * 0.86, 60 * u * s], { font: 'script', size: 64 * s, color: 'secondary', maxLines: 1, minSize: 24, key: 'ust', name: 'Üst satır' })),
        lk.head(k.text('{baslik}', [W * 0.07, H * 0.56 + 62 * u * s, W * 0.86, 210 * u * s], { font: 'heading', size: 128 * s, w: 900, color: 'light', maxLines: 2, minSize: 44, lh: 0.95, upper: true, key: 'baslik', name: 'Dev başlık' })),
        lk.soft(k.text('{alt}', [W * 0.07, H * 0.56 + 282 * u * s, W * 0.86, 50 * u * s], { font: 'body', size: 36 * s, w: 600, color: 'light', maxLines: 1, minSize: 16, key: 'alt', name: 'Açıklama' })),
        lk.accent(k.rect([W * 0.07, H * 0.56 + 350 * u * s, W * 0.46, 84 * u * s], { fill: 'secondary', radius: 42 * u * s, showIf: '{cta}', name: 'Düğme' })),
        k.text('{cta}', [W * 0.07, H * 0.56 + 350 * u * s, W * 0.46, 84 * u * s], { font: 'heading', size: 34 * s, w: 800, color: 'on:secondary', align: 'center', maxLines: 1, minSize: 14, tr: 60, upper: true, key: 'cta', name: 'Düğme yazısı' }),
        ...foot(ctx, k, lk),
      ] };
    },
  }),

  // 2) Neon duyuru: koyu sahne, ışıklı çerçeve, ışıklı başlık
  T('dk-duyuru', {
    label: 'Işıklı duyuru', desc: 'Işıklı çerçeve içinde büyük duyuru', photos: 0,
    fields: [stilF('Neon'),
      { key: 'ust', label: 'Küçük üst yazı', def: 'Duyuru' },
      { key: 'baslik', label: 'Başlık', def: 'YENİ ŞUBEMİZ AÇILDI', bySector: { emlak: 'YENİ PROJE SATIŞTA' } },
      { key: 'alt', label: 'Açıklama', type: 'area', def: 'Sizi de aramızda görmekten mutluluk duyarız.' },
      { key: 'tarih', label: 'Tarih / saat (boş bırakılabilir)', def: '' }],
    build(ctx, k) {
      const lk = look(ctx), { W, H, u, sq } = ctx, s = sq ? 0.84 : 1, fx0 = W * 0.08, fy0 = H * 0.12, fw = W * 0.84, fh = H * 0.62;
      const frame = lk.accent(k.rect([fx0, fy0, fw, fh], { stroke: 'secondary', sw: 6 * u, radius: 36 * u, name: 'Işıklı çerçeve' }));
      return { bg: 'dark', layers: [
        ...stage(ctx, k, lk),
        frame,
        lk.soft(k.text('{ust}', [fx0, fy0 + 50 * u * s, fw, 50 * u * s], { font: 'body', size: 30 * s, w: 600, color: 'secondary^dark', align: 'center', maxLines: 1, tr: 300, upper: true, key: 'ust', name: 'Üst yazı' })),
        lk.head(k.text('{baslik}', [fx0 + 40 * u, fy0 + 120 * u * s, fw - 80 * u, fh * 0.5], { font: 'heading', size: 104 * s, w: 900, color: 'light', align: 'center', maxLines: 3, minSize: 40, lh: 1.0, upper: true, key: 'baslik', name: 'Başlık' })),
        lk.soft(k.text('{alt}', [fx0 + 60 * u, fy0 + fh * 0.66, fw - 120 * u, fh * 0.2], { font: 'body', size: 34 * s, w: 500, color: 'light@0.9', align: 'center', maxLines: 3, minSize: 16, key: 'alt', name: 'Açıklama' })),
        lk.accent(k.rect([W * 0.27, fy0 + fh - 38 * u, W * 0.46, 76 * u], { fill: 'secondary', radius: 38 * u, showIf: '{tarih}', name: 'Tarih zemini' })),
        k.text('{tarih}', [W * 0.27, fy0 + fh - 38 * u, W * 0.46, 76 * u], { font: 'heading', size: 30 * s, w: 800, color: 'on:secondary', align: 'center', maxLines: 1, minSize: 14, key: 'tarih', name: 'Tarih' }),
        ...foot(ctx, k, lk),
      ] };
    },
  }),

  // 3) Cam kart: fotoğraf üstünde cam kart, ikonlu bilgi satırları, fiyat
  T('dk-camkart', {
    label: 'Cam kart ilan', desc: 'Fotoğraf üstünde cam kart, ikonlu bilgiler, fiyat', photos: 1,
    fields: [stilF('Cam'),
      { key: 'baslik', label: 'Başlık', def: 'Yeni ürün', bySector: { emlak: 'Satılık Daire' } },
      { key: 'b1', label: '1. bilgi', def: 'Ücretsiz kargo', bySector: { emlak: '3+1 · 145 m²' } },
      { key: 'b2', label: '2. bilgi', def: 'Aynı gün teslim', bySector: { emlak: '{yer}' } },
      { key: 'b3', label: '3. bilgi', def: '2 yıl garanti', bySector: { emlak: 'Asansör · Otopark' } },
      { key: 'fiyat', label: 'Fiyat', def: '1.299 ₺', bySector: { emlak: '4.250.000 ₺' } }],
    build(ctx, k) {
      const lk = look(ctx), { W, H, u, sq } = ctx, s = sq ? 0.84 : 1;
      const cx = W * 0.07, cw = W * 0.86, ch = (sq ? 0.5 : 0.44) * H, cy = H - ch - (sq ? 150 : 170) * u;
      const row = (i, key, ic) => [
        k.icon(ic, [cx + 44 * u, cy + (150 + i * 64) * u * s, 42 * u * s, 42 * u * s], { fill: 'secondary', showIf: `{${key}}`, name: `${i + 1}. bilgi ikonu` }),
        lk.soft(k.text(`{${key}}`, [cx + 104 * u, cy + (146 + i * 64) * u * s, cw - 150 * u, 50 * u * s], { font: 'body', size: 34 * s, w: 600, color: 'light', maxLines: 1, minSize: 16, key, name: `${i + 1}. bilgi` })),
      ];
      return { bg: 'dark', layers: [
        ...stage(ctx, k, lk, { photo: true }),
        lk.panel(k.rect([cx, cy, cw, ch], { fill: 'light@0.12', radius: 36 * u, name: 'Cam kart' })),
        lk.head(k.text('{baslik}', [cx + 44 * u, cy + 40 * u * s, cw - 88 * u, 90 * u * s], { font: 'heading', size: 72 * s, w: 800, color: 'light', maxLines: 1, minSize: 28, key: 'baslik', name: 'Başlık' })),
        ...row(0, 'b1', 'onay'), ...row(1, 'b2', 'konum'), ...row(2, 'b3', 'yildiz'),
        lk.accent(k.rect([cx + cw - 380 * u * s - 30 * u, cy + ch - 120 * u * s, 380 * u * s, 92 * u * s], { fill: 'secondary', radius: 46 * u * s, showIf: '{fiyat}', name: 'Fiyat zemini' })),
        k.text('{fiyat}', [cx + cw - 380 * u * s - 30 * u, cy + ch - 120 * u * s, 380 * u * s, 92 * u * s], { font: 'heading', size: 44 * s, w: 900, color: 'on:secondary', align: 'center', maxLines: 1, minSize: 18, key: 'fiyat', name: 'Fiyat' }),
        ...foot(ctx, k, lk),
      ] };
    },
  }),

  // 4) Çapraz kesim: fotoğrafı kesen eğik marka bandı ve ikinci renk çizgi
  T('dk-capraz', {
    label: 'Çapraz bant', desc: 'Fotoğrafı kesen eğik bant üstünde büyük yazı', photos: 1,
    fields: [stilF('3D'),
      { key: 'baslik', label: 'Bant yazısı', def: 'SEZON İNDİRİMİ', bySector: { emlak: 'SATILIK VİLLA' } },
      { key: 'alt', label: 'Bant altı', def: 'Tüm ürünlerde geçerli', bySector: { emlak: 'Havuzlu · 5+1 · {yer}' } },
      { key: 'kose', label: 'Köşe rozeti', def: 'YENİ' }],
    build(ctx, k) {
      const lk = look(ctx), { W, H, u, sq } = ctx, s = sq ? 0.84 : 1, by = H * 0.52, bh = 260 * u * s;
      const band = lk.panel(k.poly([[0, 0.28], [1, 0], [1, 0.72], [0, 1]], [0, by - bh / 2, W, bh], { fill: 'primary', name: 'Eğik bant' }));
      const stripe = lk.accent(k.poly([[0, 0.7], [1, 0.42], [1, 0.6], [0, 0.88]], [0, by - bh / 2 + bh * 0.62, W, bh * 0.55], { fill: 'secondary', name: 'İkinci renk çizgi' }));
      const head = lk.head(k.text('{baslik}', [W * 0.06, by - bh * 0.36, W * 0.88, bh * 0.52], { font: 'heading', size: 96 * s, w: 900, color: 'light', align: 'center', maxLines: 1, minSize: 36, upper: true, key: 'baslik', name: 'Bant yazısı' })); head.rot = -6;
      const sub = lk.soft(k.text('{alt}', [W * 0.1, by + bh * 0.1, W * 0.8, bh * 0.22], { font: 'body', size: 34 * s, w: 600, color: 'light', align: 'center', maxLines: 1, minSize: 14, key: 'alt', name: 'Bant altı' })); sub.rot = -6;
      const badge = lk.accent(k.ellipse([W * 0.72, H * 0.06, W * 0.22, W * 0.22], { fill: 'secondary', showIf: '{kose}', name: 'Köşe rozeti' }));
      const bt = k.text('{kose}', [W * 0.72, H * 0.06, W * 0.22, W * 0.22], { font: 'heading', size: 46 * s, w: 900, color: 'on:secondary', align: 'center', maxLines: 1, minSize: 16, upper: true, key: 'kose', name: 'Rozet yazısı' }); bt.rot = -12;
      return { bg: 'dark', layers: [k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }), k.rect([0, H * 0.7, W, H * 0.3], { fill: 'dark@0', fill2: 'dark@0.75', angle: 180, name: 'Alt koyu geçiş' }), stripe, band, head, sub, badge, bt, ...foot(ctx, k, lk)] };
    },
  }),

  // 5) Dev rakam: tek büyük sayı (indirim, oda sayısı, fiyat) krom / altın / neon
  T('dk-rakam', {
    label: 'Dev rakam', desc: 'Tek büyük sayı: indirim, oran, fiyat ya da sayı', photos: 0,
    fields: [stilF('Krom'),
      { key: 'ust', label: 'Üst yazı', def: 'Tüm ürünlerde', bySector: { emlak: 'Bu ay satılan' } },
      { key: 'rakam', label: 'Dev rakam', def: '%50', bySector: { emlak: '25' } },
      { key: 'alt', label: 'Alt yazı', def: 'İNDİRİM', bySector: { emlak: 'MUTLU AİLE' } },
      { key: 'not', label: 'Küçük not', def: 'Stoklarla sınırlıdır.', bySector: { emlak: 'Teşekkürler {yer}!' } }],
    build(ctx, k) {
      const lk = look(ctx), { W, H, u, sq } = ctx, s = sq ? 0.84 : 1;
      return { bg: 'dark', layers: [
        ...stage(ctx, k, lk),
        lk.soft(k.text('{ust}', [W * 0.08, H * 0.12, W * 0.84, 70 * u * s], { font: 'script', size: 70 * s, color: 'secondary^dark', align: 'center', maxLines: 1, minSize: 24, key: 'ust', name: 'Üst yazı' })),
        lk.head(k.text('{rakam}', [W * 0.04, H * 0.2, W * 0.92, H * 0.42], { font: 'heading', size: 420 * s, w: 900, color: 'light', align: 'center', maxLines: 1, minSize: 120, lh: 0.9, key: 'rakam', name: 'Dev rakam' })),
        lk.accent(k.rect([W * 0.16, H * 0.64, W * 0.68, 110 * u * s], { fill: 'secondary', radius: 18 * u, showIf: '{alt}', name: 'Alt yazı zemini' })),
        k.text('{alt}', [W * 0.16, H * 0.64, W * 0.68, 110 * u * s], { font: 'heading', size: 68 * s, w: 900, color: 'on:secondary', align: 'center', maxLines: 1, minSize: 24, tr: 80, upper: true, key: 'alt', name: 'Alt yazı' }),
        lk.soft(k.text('{not}', [W * 0.1, H * 0.64 + 130 * u * s, W * 0.8, 50 * u * s], { font: 'body', size: 28 * s, w: 500, color: 'light@0.85', align: 'center', maxLines: 2, minSize: 14, key: 'not', name: 'Küçük not' })),
        ...foot(ctx, k, lk),
      ] };
    },
  }),

  // 6) Damga: Satıldı / Kiralandı / Tükendi, dönük damga ve parlayan kenar
  T('dk-damga', {
    label: 'Damga (Satıldı, Tükendi)', desc: 'Fotoğrafın üstünde dönük, parlayan damga', photos: 1,
    fields: [stilF('Neon'),
      { key: 'damga', label: 'Damga', type: 'choice', options: ['SATILDI', 'KİRALANDI', 'TÜKENDİ', 'REZERVE', 'YENİ'], def: 'SATILDI' },
      { key: 'alt', label: 'Alt yazı', def: 'Bizi tercih ettiğiniz için teşekkürler', bySector: { emlak: '{yer} · Hayırlı olsun' } },
      kisiOpt()],
    build(ctx, k) {
      const lk = look(ctx), { W, H, u, sq } = ctx, s = sq ? 0.84 : 1, sw = W * 0.74, sh = 200 * u * s, sx = (W - sw) / 2, sy = H * 0.38;
      const box = lk.accent(k.rect([sx, sy, sw, sh], { stroke: 'secondary', sw: 12 * u, radius: 24 * u, name: 'Damga çerçevesi' })); box.rot = -10;
      const t = lk.head(k.text('{damga}', [sx, sy, sw, sh], { font: 'heading', size: 150 * s, w: 900, color: 'light', align: 'center', maxLines: 1, minSize: 40, tr: 60, key: 'damga', name: 'Damga yazısı' })); t.rot = -10;
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }),
        k.rect([0, 0, W, H], { fill: 'dark@0.45', name: 'Koyulaştırma' }),
        box, t,
        lk.soft(k.text('{alt}', [W * 0.08, sy + sh + 90 * u, W * 0.84, 60 * u * s], { font: 'body', size: 38 * s, w: 600, color: 'light', align: 'center', maxLines: 2, minSize: 16, key: 'alt', name: 'Alt yazı' })),
        lk.soft(k.text('{kisi}', [W * 0.08, sy + sh + 170 * u * s, W * 0.84, 50 * u * s], { font: 'script', size: 50 * s, color: 'secondary', align: 'center', maxLines: 1, minSize: 18, name: 'Danışman adı' })),
        ...foot(ctx, k, lk),
      ] };
    },
  }),

  // 7) Yeni: bölünmüş ekran, dikey dev "YENİ" kontur yazısı, özellik çipleri
  T('dk-yeni', {
    label: 'Yeni geldi (bölünmüş)', desc: 'Yarısı fotoğraf, yarısı renk; dikey dev yazı ve çipler', photos: 1,
    fields: [stilF('Altın'),
      { key: 'dikey', label: 'Dikey dev yazı', def: 'YENİ' },
      { key: 'baslik', label: 'Başlık', def: 'Koleksiyon geldi', bySector: { emlak: 'Yeni portföy' } },
      { key: 'c1', label: '1. çip', def: 'Yeni sezon', bySector: { emlak: '3+1' } },
      { key: 'c2', label: '2. çip', def: 'Sınırlı stok', bySector: { emlak: '145 m²' } },
      { key: 'c3', label: '3. çip', def: '%20 indirim', bySector: { emlak: 'Site içi' } }],
    build(ctx, k) {
      const lk = look(ctx), { W, H, u, sq } = ctx, s = sq ? 0.84 : 1, px = W * 0.42;
      const vert = lk.head(k.text('{dikey}', [-H * 0.5 + px * 0.25, H * 0.5 - px * 0.2, H, px * 0.42], { font: 'heading', size: 230 * s, w: 900, color: 'light', align: 'center', maxLines: 1, minSize: 60, tr: 40, upper: true, key: 'dikey', name: 'Dikey dev yazı' })); vert.rot = -90;
      const chip = (i, key) => [
        lk.panel(k.rect([px + 50 * u, H * 0.5 + i * 100 * u * s, W - px - 100 * u, 78 * u * s], { fill: 'light@0.14', radius: 39 * u * s, showIf: `{${key}}`, name: `${i + 1}. çip` })),
        lk.soft(k.text(`{${key}}`, [px + 50 * u, H * 0.5 + i * 100 * u * s, W - px - 100 * u, 78 * u * s], { font: 'body', size: 32 * s, w: 700, color: 'light', align: 'center', maxLines: 1, minSize: 14, key, name: `${i + 1}. çip yazısı` })),
      ];
      return { bg: 'dark', layers: [
        ...stage(ctx, k, lk),
        k.photo('foto1', [px, 0, W - px, H * 0.42], { name: 'Fotoğraf' }),
        k.rect([0, 0, px, H], { fill: 'primary', fill2: 'dark', angle: 180, name: 'Sol renk blok' }),
        vert,
        lk.head(k.text('{baslik}', [px + 50 * u, H * 0.44, W - px - 100 * u, 90 * u * s], { font: 'heading', size: 60 * s, w: 800, color: 'light', maxLines: 2, minSize: 24, key: 'baslik', name: 'Başlık' })),
        ...chip(0, 'c1'), ...chip(1, 'c2'), ...chip(2, 'c3'),
        ...foot(ctx, k, lk),
      ] };
    },
  }),

  // 8) Geri sayım: ışıklı halka içinde kalan gün
  T('dk-gerisayim', {
    label: 'Geri sayım', desc: 'Işıklı halka içinde kalan gün ve tarih', photos: 0,
    fields: [stilF('Neon'),
      { key: 'ust', label: 'Üst yazı', def: 'Son', bySector: { emlak: 'Teslime' } },
      { key: 'gun', label: 'Sayı', def: '3' },
      { key: 'birim', label: 'Birim', def: 'GÜN' },
      { key: 'alt', label: 'Açıklama', def: 'Kampanya bitmeden yerini ayırt', bySector: { emlak: 'Son daireler için hemen arayın' } },
      { key: 'tarih', label: 'Tarih', def: '31 Aralık' }],
    build(ctx, k) {
      const lk = look(ctx), { W, H, u, sq } = ctx, s = sq ? 0.84 : 1, d = W * 0.58, rx = (W - d) / 2, ry = H * (sq ? 0.17 : 0.2);
      return { bg: 'dark', layers: [
        ...stage(ctx, k, lk),
        lk.soft(k.text('{ust}', [W * 0.1, ry - 100 * u * s, W * 0.8, 80 * u * s], { font: 'script', size: 76 * s, color: 'secondary^dark', align: 'center', maxLines: 1, minSize: 24, key: 'ust', name: 'Üst yazı' })),
        lk.accent(k.ellipse([rx, ry, d, d], { stroke: 'secondary', sw: 16 * u, name: 'Işıklı halka' })),
        lk.panel(k.ellipse([rx + 34 * u, ry + 34 * u, d - 68 * u, d - 68 * u], { fill: 'light@0.08', name: 'Halka içi' })),
        lk.head(k.text('{gun}', [rx, ry + d * 0.1, d, d * 0.62], { font: 'heading', size: 300 * s, w: 900, color: 'light', align: 'center', maxLines: 1, minSize: 80, lh: 0.9, key: 'gun', name: 'Sayı' })),
        lk.soft(k.text('{birim}', [rx, ry + d * 0.7, d, d * 0.14], { font: 'heading', size: 54 * s, w: 800, color: 'light', align: 'center', maxLines: 1, minSize: 18, tr: 200, upper: true, key: 'birim', name: 'Birim' })),
        lk.soft(k.text('{alt}', [W * 0.08, ry + d + 50 * u, W * 0.84, 100 * u * s], { font: 'body', size: 38 * s, w: 600, color: 'light', align: 'center', maxLines: 2, minSize: 16, key: 'alt', name: 'Açıklama' })),
        lk.accent(k.rect([W * 0.3, ry + d + 170 * u * s, W * 0.4, 70 * u * s], { fill: 'secondary', radius: 35 * u * s, showIf: '{tarih}', name: 'Tarih zemini' })),
        k.text('{tarih}', [W * 0.3, ry + d + 170 * u * s, W * 0.4, 70 * u * s], { font: 'heading', size: 30 * s, w: 800, color: 'on:secondary', align: 'center', maxLines: 1, minSize: 12, key: 'tarih', name: 'Tarih' }),
        ...foot(ctx, k, lk),
      ] };
    },
  }),

  // 9) Merak uyandıran soru: büyük soru, cevap ipucu, kaydır oku
  T('dk-soru', {
    label: 'Merak uyandıran soru', desc: 'Büyük soru, ipucu ve "kaydır" oku', photos: 0,
    fields: [stilF('Cam'),
      { key: 'soru', label: 'Soru', def: 'Bunu biliyor muydunuz?', bySector: { emlak: 'Ev alırken en çok yapılan 3 hata?' } },
      { key: 'ipucu', label: 'İpucu', def: 'Cevabı bir sonraki sayfada', bySector: { emlak: 'Kaydır, öğren, hataya düşme' } },
      { key: 'etiket', label: 'Köşe etiketi', def: 'İPUCU' }],
    build(ctx, k) {
      const lk = look(ctx), { W, H, u, sq } = ctx, s = sq ? 0.84 : 1, cx = W * 0.07, cw = W * 0.86, cy = H * 0.2, ch = H * 0.5;
      const qm = k.text('?', [W * 0.5, H * 0.02, W * 0.5, H * 0.5], { font: 'heading', size: 620 * s, w: 900, color: 'light@0.12', align: 'right', maxLines: 1, hideEmpty: false, name: 'Soru işareti süsü' });
      const arrow = k.path(ARROW_R, [W - 170 * u, cy + ch + 60 * u, 110 * u, 110 * u], { fill: 'secondary', name: 'Kaydır oku' }); arrow.effects = [makeFx('drop', { dx: 0, dy: Math.round(8 * u), blur: Math.round(18 * u), opacity: 45, color: '#000000' })];
      return { bg: 'dark', layers: [
        ...stage(ctx, k, lk), qm,
        lk.panel(k.rect([cx, cy, cw, ch], { fill: 'light@0.12', radius: 40 * u, name: 'Soru kartı' })),
        lk.accent(k.rect([cx + 40 * u, cy - 36 * u, 220 * u * s, 72 * u * s], { fill: 'secondary', radius: 36 * u * s, showIf: '{etiket}', name: 'Etiket zemini' })),
        k.text('{etiket}', [cx + 40 * u, cy - 36 * u, 220 * u * s, 72 * u * s], { font: 'heading', size: 30 * s, w: 800, color: 'on:secondary', align: 'center', maxLines: 1, minSize: 12, tr: 100, upper: true, key: 'etiket', name: 'Etiket' }),
        lk.head(k.text('{soru}', [cx + 50 * u, cy + 70 * u, cw - 100 * u, ch - 160 * u], { font: 'heading', size: 92 * s, w: 900, color: 'light', maxLines: 4, minSize: 36, lh: 1.02, key: 'soru', name: 'Soru' })),
        lk.soft(k.text('{ipucu}', [cx + 50 * u, cy + ch - 90 * u, cw - 100 * u, 60 * u], { font: 'body', size: 32 * s, w: 600, color: 'light@0.9', maxLines: 1, minSize: 14, key: 'ipucu', name: 'İpucu' })),
        arrow,
        ...foot(ctx, k, lk),
      ] };
    },
  }),

  // 10) Fiyat düştü: eski fiyat çizili, yeni fiyat parlayan, aşağı ok
  T('dk-fiyatdustu', {
    label: 'Fiyat düştü', desc: 'Eski fiyat çizili, yeni fiyat parlıyor', photos: 1,
    fields: [stilF('Neon'),
      { key: 'baslik', label: 'Başlık', def: 'FİYAT DÜŞTÜ' },
      { key: 'eski', label: 'Eski fiyat', def: '1.999 ₺', bySector: { emlak: '4.750.000 ₺' } },
      { key: 'yeni', label: 'Yeni fiyat', def: '1.499 ₺', bySector: { emlak: '4.250.000 ₺' } },
      { key: 'alt', label: 'Açıklama', def: 'Bu fiyat bir daha gelmez', bySector: { emlak: '3+1 · {yer}' } }],
    build(ctx, k) {
      const lk = look(ctx), { W, H, u, sq } = ctx, s = sq ? 0.84 : 1, ph = H * (sq ? 0.46 : 0.5);
      const oy = ph + 150 * u * s;
      return { bg: 'dark', layers: [
        ...stage(ctx, k, lk),
        k.photo('foto1', [0, 0, W, ph], { name: 'Fotoğraf' }),
        k.rect([0, ph - 160 * u, W, 160 * u], { fill: 'dark@0', fill2: 'dark@0.85', angle: 180, name: 'Fotoğraf alt geçiş' }),
        lk.head(k.text('{baslik}', [W * 0.06, ph - 110 * u * s, W * 0.88, 130 * u * s], { font: 'heading', size: 108 * s, w: 900, color: 'light', maxLines: 1, minSize: 40, upper: true, key: 'baslik', name: 'Başlık' })),
        lk.accent(k.path(ARROW_D, [W * 0.06, oy, 110 * u * s, 110 * u * s], { fill: 'secondary', name: 'Aşağı ok' })),
        lk.soft(k.text('{eski}', [W * 0.2, oy - 6 * u, W * 0.7, 60 * u * s], { font: 'body', size: 44 * s, w: 600, color: 'light@0.65', maxLines: 1, minSize: 16, key: 'eski', name: 'Eski fiyat' })),
        k.rect([W * 0.2, oy + 26 * u * s, W * 0.36, 6 * u], { fill: 'secondary', showIf: '{eski}', name: 'Çizik' }),
        lk.head(k.text('{yeni}', [W * 0.2, oy + 56 * u * s, W * 0.74, 120 * u * s], { font: 'heading', size: 104 * s, w: 900, color: 'secondary^dark', maxLines: 1, minSize: 36, key: 'yeni', name: 'Yeni fiyat' })),
        lk.soft(k.text('{alt}', [W * 0.2, oy + 186 * u * s, W * 0.74, 50 * u * s], { font: 'body', size: 32 * s, w: 500, color: 'light', maxLines: 1, minSize: 14, key: 'alt', name: 'Açıklama' })),
        ...foot(ctx, k, lk),
      ] };
    },
  }),

  // 11) Şerit yığını: üst üste eğik şeritlerde kısa vurucu cümleler (hikâye için de uygun)
  T('dk-seritler', {
    label: 'Eğik şeritler', desc: 'Üst üste eğik şeritlerde kısa vurucu cümleler', photos: 1,
    fields: [stilF('3D'),
      { key: 's1', label: '1. şerit', def: 'Kaliteli', bySector: { emlak: 'Merkezi konum' } },
      { key: 's2', label: '2. şerit', def: 'Hızlı', bySector: { emlak: 'Geniş bahçe' } },
      { key: 's3', label: '3. şerit', def: 'Uygun fiyat', bySector: { emlak: 'Uygun fiyat' } },
      { key: 'alt', label: 'Alt yazı', def: 'Hepsi bir arada {firma}' }],
    build(ctx, k) {
      const lk = look(ctx), { W, H, u, sq } = ctx, s = sq ? 0.84 : 1, top = H * (sq ? 0.24 : 0.3), sh = 120 * u * s;
      const strip = (i, key) => {
        const y = top + i * (sh + 34 * u * s), x = i % 2 ? W * 0.12 : W * 0.05, w = W * 0.8, rot = i % 2 ? 4 : -4;
        const b = lk.panel(k.rect([x, y, w, sh], { fill: i === 1 ? 'secondary' : 'primary', showIf: `{${key}}`, name: `${i + 1}. şerit` })); b.rot = rot;
        const tt = k.text(`{${key}}`, [x + 30 * u, y, w - 60 * u, sh], { font: 'heading', size: 76 * s, w: 900, color: i === 1 ? 'on:secondary' : 'light', align: 'center', maxLines: 1, minSize: 28, upper: true, key, name: `${i + 1}. şerit yazısı` }); const t = i === 1 ? tt : lk.head(tt); t.rot = rot;
        return [b, t];
      };
      return { bg: 'dark', layers: [
        k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }),
        k.rect([0, 0, W, H], { fill: 'dark@0.35', name: 'Koyulaştırma' }),
        ...strip(0, 's1'), ...strip(1, 's2'), ...strip(2, 's3'),
        lk.soft(k.text('{alt}', [W * 0.08, top + 3 * (sh + 34 * u * s) + 40 * u, W * 0.84, 60 * u * s], { font: 'script', size: 60 * s, color: 'light', align: 'center', maxLines: 1, minSize: 20, key: 'alt', name: 'Alt yazı' })),
        ...foot(ctx, k, lk),
      ] };
    },
  }),

  // 12) Danışman tanıtım: kişi büyük, ışıklı çerçeve, ad ve unvan, telefon düğmesi
  T('dk-danisman', {
    label: 'Danışman tanıtım', desc: 'Kişi büyük, ışıklı çerçeve, ad, unvan, telefon', photos: 0, cutout: true,
    fields: [stilF('Altın'),
      { key: 'ust', label: 'Üst yazı', def: 'Danışmanınız', bySector: { emlak: 'Gayrimenkul danışmanınız' } },
      kisiOpt(),
      { key: 'mesaj', label: 'Kısa mesaj', def: 'Hayalinizdeki eve birlikte ulaşalım.' }],
    build(ctx, k) {
      const lk = look(ctx), { W, H, u, sq } = ctx, s = sq ? 0.84 : 1, fx0 = W * 0.18, fy0 = H * 0.1, fw = W * 0.64, fh = H * (sq ? 0.42 : 0.47);
      return { bg: 'dark', layers: [
        ...stage(ctx, k, lk),
        lk.accent(k.rect([fx0, fy0, fw, fh], { stroke: 'secondary', sw: 8 * u, radius: fw / 2, name: 'Işıklı kemer' })),
        k.photo('kisi', [fx0 + 20 * u, fy0 + 20 * u, fw - 40 * u, fh - 20 * u], { cutout: true, name: 'Danışman fotoğrafı' }),
        lk.soft(k.text('{ust}', [W * 0.08, fy0 + fh + 30 * u, W * 0.84, 50 * u * s], { font: 'body', size: 30 * s, w: 600, color: 'secondary^dark', align: 'center', maxLines: 1, minSize: 14, tr: 150, upper: true, key: 'ust', name: 'Üst yazı' })),
        lk.head(k.text('{kisi}', [W * 0.06, fy0 + fh + 80 * u * s, W * 0.88, 110 * u * s], { font: 'heading', size: 88 * s, w: 900, color: 'light', align: 'center', maxLines: 1, minSize: 30, upper: true, name: 'Ad soyad' })),
        lk.soft(k.text('{kisi.unvan}', [W * 0.08, fy0 + fh + 190 * u * s, W * 0.84, 50 * u * s], { font: 'script', size: 50 * s, color: 'light', align: 'center', maxLines: 1, minSize: 18, name: 'Unvan' })),
        lk.soft(k.text('{mesaj}', [W * 0.1, fy0 + fh + 250 * u * s, W * 0.8, 50 * u * s], { font: 'body', size: 28 * s, w: 500, color: 'light@0.85', align: 'center', maxLines: 2, minSize: 12, key: 'mesaj', name: 'Kısa mesaj' })),
        lk.accent(k.rect([W * 0.28, H - 220 * u * s, W * 0.44, 76 * u * s], { fill: 'secondary', radius: 38 * u * s, showIf: '{kisi.telefon|telefon}', name: 'Telefon düğmesi' })),
        k.text('{kisi.telefon|telefon}', [W * 0.28, H - 220 * u * s, W * 0.44, 76 * u * s], { font: 'heading', size: 32 * s, w: 800, color: 'on:secondary', align: 'center', maxLines: 1, minSize: 12, name: 'Telefon' }),
        k.logo([W * 0.35, H - 130 * u * s, W * 0.3, 90 * u * s], 'photo', { align: 'c' }),
      ] };
    },
  }),
];

function kisiOpt() { return { key: 'kisi', label: 'Kişi (danışman)', type: 'person' }; }
