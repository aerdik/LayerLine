// Şablon paketi 8 (0.47): kurumsal ofis için 40 yeni düzen, "Dikkat çekici" grubunda (2. parti). Ahmet 2026-12-20:
// "200 500 tane ... hepsi birbirinden harika olucak ve birbirine benzemiyecek hepsi profesyonel duracak".
// Bu partide: tanıtım kartı, yönetici mesajı, açık ev, randevu, fiyat düştü, müşteri yorumu, anahtar teslim,
// yönetim kadrosu, 8 kişilik ekip, terfi, iş yıl dönümü, iş ilanı, seminer, canlı yayın, bana sor, mit/gerçek,
// süreç adımları, bölge rehberi, kredi, yatırım, hizmetler, iletişim kartı… Kişi alanları ofisteki kişilerden dolar.
import { kit, SIZES, stilF, personF } from './tplkit.js';

const T = (id, o) => ({ id, group: 'dikkat', sizes: SIZES, sectors: ['*'], photos: 0, ...o });
const F = (key, label, def, more = {}) => ({ key, label, def, ...more });
const people = n => Array.from({ length: n }, (_, i) => personF(i ? 'kisi' + (i + 1) : 'kisi', (i + 1) + '. kişi'));
const slot = i => (i ? 'kisi' + (i + 1) : 'kisi');
const out = (...a) => ({ bg: 'dark', layers: a.flat(3).filter(Boolean) });

export const PACK8 = [
  // 1) Kartvizit: ortada yatay kart, solda yuvarlak köşeli fotoğraf, sağda bilgiler
  T('ko2-kartvizit', {
    label: 'Danışman kartviziti', desc: 'Ortada kartvizit gibi yatay kart, fotoğraf ve iletişim',
    fields: [stilF('Cam'), F('ust', 'Üst yazı', 'Danışmanınız'), personF(), F('alt', 'Alt yazı', 'Evinizi değerinde satmak için arayın')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.88, ch = Math.min(H * 0.42, cw * 0.62), cx = (W - cw) / 2, cy = (H - ch) / 2, pw = ch * 0.62;
      return out(K.bg('spot', { y: 0.5 }), K.bg('stripes').slice(1),
        K.script('{ust}', [W * 0.08, cy - H * 0.13, W * 0.84, H * 0.09], { size: 84, key: 'ust', name: 'Üst yazı' }),
        K.lk.panel(k.rect([cx, cy, cw, ch], { fill: 'dark@0.55', radius: 32 * u, name: 'Kart' })),
        K.person('kisi', [cx + ch * 0.12, cy + ch * 0.12, pw, ch * 0.76], 'rounded', { radius: 24 * u, ring: false }),
        K.head('{kisi}', [cx + ch * 0.2 + pw, cy + ch * 0.12, cw - pw - ch * 0.3, ch * 0.24], { size: 54, maxLines: 2, align: 'left', name: 'Ad soyad' }),
        K.text('{kisi.unvan}', [cx + ch * 0.2 + pw, cy + ch * 0.38, cw - pw - ch * 0.3, ch * 0.1], { size: 26, w: 500, align: 'left', color: 'secondary^dark', name: 'Unvan' }),
        K.lk.accent(k.rect([cx + ch * 0.2 + pw, cy + ch * 0.52, W * 0.12, 4 * u], { fill: 'secondary', name: 'Ayraç' })),
        K.icon('ahize', [cx + ch * 0.2 + pw, cy + ch * 0.6, ch * 0.1, ch * 0.1], { name: 'Telefon ikonu' }),
        K.plain('{kisi.telefon|telefon}', [cx + ch * 0.34 + pw, cy + ch * 0.58, cw - pw - ch * 0.44, ch * 0.14], { size: 30, w: 700, align: 'left', name: 'Telefon' }),
        K.icon('kure', [cx + ch * 0.2 + pw, cy + ch * 0.76, ch * 0.1, ch * 0.1], { name: 'Web ikonu' }),
        K.plain('{web|instagram}', [cx + ch * 0.34 + pw, cy + ch * 0.74, cw - pw - ch * 0.44, ch * 0.14], { size: 24, w: 500, align: 'left', color: 'light@0.85', name: 'Web / Instagram' }),
        K.text('{alt}', [W * 0.08, cy + ch + H * 0.04, W * 0.84, H * 0.05], { size: 30, w: 500, key: 'alt', name: 'Alt yazı' }),
        K.foot('center', { h: 64 }));
    },
  }),

  // 2) Yönetici mesajı: dev tırnak, mesaj, altta küçük daire ve imza
  T('ko2-yonetici-mesaj', {
    label: 'Yöneticiden mesaj', desc: 'Dev tırnak işareti, mesaj metni, altta fotoğraf ve imza',
    fields: [stilF('Altın'), F('etiket', 'Etiket', 'KURUCUMUZDAN'), F('mesaj', 'Mesaj', 'Her ailenin hayalindeki evi bulmasını kendi işimiz gibi görüyoruz. Güveniniz için teşekkür ederiz.', { type: 'area' }), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, d = Math.min(W * 0.18, H * 0.13);
      return out(K.bg('grad', { angle: 120 }),
        K.pill('{etiket}', [W * 0.06, H * 0.06, W * 0.36, H * 0.05], { key: 'etiket', size: 24 }),
        K.lk.accent(K.plain('“', [W * 0.04, H * 0.1, W * 0.3, H * 0.22], { font: 'heading', w: 900, size: 340, color: 'secondary', align: 'left', name: 'Tırnak' })),
        K.text('{mesaj}', [W * 0.1, H * 0.3, W * 0.8, H * 0.34], { size: 50, w: 600, maxLines: 6, lh: 1.3, align: 'left', key: 'mesaj', name: 'Mesaj' }),
        K.lk.accent(k.rect([W * 0.1, H * 0.68, W * 0.8, 3 * ctx.u], { fill: 'secondary@0.6', name: 'Ayraç' })),
        K.person('kisi', [W * 0.1, H * 0.72, d, d], 'circle'),
        K.script('{kisi}', [W * 0.14 + d, H * 0.72, W * 0.72 - d, d * 0.6], { size: 56, align: 'left', name: 'İmza' }),
        K.text('{kisi.unvan}', [W * 0.14 + d, H * 0.72 + d * 0.6, W * 0.72 - d, d * 0.4], { size: 24, w: 500, align: 'left', name: 'Unvan' }),
        K.foot('logo'));
    },
  }),

  // 3) İlan: üç fotoğraf mozaiği, sağ altta kesik danışman
  T('ko2-ilan-mozaik', {
    label: 'İlan (üç fotoğraf mozaiği)', desc: 'Bir büyük iki küçük fotoğraf, fiyat şeridi, danışman', photos: 3, cutout: true,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'SATILIK DAİRE'), F('fiyat', 'Fiyat', '4.650.000 ₺'), F('alt', 'Detaylar', '3+1 · 140 m² · {yer}', { type: 'area' }), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, g = W * 0.015, top = H * 0.12, mh = H * 0.46;
      return out(k.rect([0, 0, W, H], { fill: 'dark', fill2: 'primary', angle: 200, name: 'Zemin' }),
        K.head('{baslik}', [W * 0.05, H * 0.025, W * 0.9, H * 0.08], { size: 80, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        k.photo('foto1', [W * 0.04, top, W * 0.6 - g, mh], { radius: 18 * u, name: 'Büyük fotoğraf' }),
        k.photo('foto2', [W * 0.64, top, W * 0.32, mh / 2 - g / 2], { radius: 18 * u, name: '2. fotoğraf' }),
        k.photo('foto3', [W * 0.64, top + mh / 2 + g / 2, W * 0.32, mh / 2 - g / 2], { radius: 18 * u, name: '3. fotoğraf' }),
        K.lk.panel(k.rect([W * 0.04, top + mh + H * 0.025, W * 0.56, H * 0.085], { fill: 'secondary', radius: 14 * u, name: 'Fiyat şeridi' })),
        K.head('{fiyat}', [W * 0.06, top + mh + H * 0.03, W * 0.52, H * 0.075], { size: 64, maxLines: 1, upper: false, key: 'fiyat', name: 'Fiyat' }),
        K.text('{alt}', [W * 0.05, top + mh + H * 0.13, W * 0.56, H * 0.09], { size: 30, maxLines: 2, align: 'left', key: 'alt', name: 'Detaylar' }),
        K.person('kisi', [W * 0.6, top + mh + H * 0.01, W * 0.4, H - top - mh - H * 0.01]),
        K.plate('kisi', [W * 0.05, H * 0.82, W * 0.56, H * 0.075], { align: 'left', size: 36 }),
        k.logo([W * 0.05, H * 0.91, W * 0.3, H * 0.06], 'photo', { align: 'l' }));
    },
  }),

  // 4) İlan: tam fotoğraf, ince iç çerçeve, alt kart, daire danışman
  T('ko2-ilan-ince-cerceve', {
    label: 'İlan (ince çerçeveli tam fotoğraf)', desc: 'Tam sayfa fotoğraf, ince iç çerçeve, alt bilgi kartı', photos: 1,
    fields: [stilF('Cam'), F('etiket', 'Etiket', 'YENİ İLAN'), F('baslik', 'Başlık', 'Deniz Manzaralı Villa'), F('fiyat', 'Fiyat', '12.500.000 ₺'), F('alt', 'Detaylar', '4+1 · 260 m² · Havuz', { type: 'area' }), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cy = H * 0.66, ch = H * 0.28, d = Math.min(ch * 0.55, W * 0.2);
      return out(K.bg('photo', { from: 0.5 }),
        k.rect([W * 0.03, H * 0.025, W * 0.94, H * 0.95], { stroke: 'light@0.8', sw: 3 * u, name: 'İnce çerçeve' }),
        K.pill('{etiket}', [W * 0.07, H * 0.06, W * 0.3, H * 0.05], { key: 'etiket', size: 24 }),
        k.logo([W * 0.62, H * 0.05, W * 0.3, H * 0.07], 'photo', { align: 'r' }),
        K.lk.panel(k.rect([W * 0.07, cy, W * 0.86, ch], { fill: 'dark@0.6', radius: 26 * u, name: 'Bilgi kartı' })),
        K.head('{baslik}', [W * 0.11, cy + ch * 0.08, W * 0.78 - d, ch * 0.3], { size: 50, maxLines: 2, align: 'left', upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.11, cy + ch * 0.4, W * 0.78 - d, ch * 0.16], { size: 26, align: 'left', key: 'alt', name: 'Detaylar' }),
        K.head('{fiyat}', [W * 0.11, cy + ch * 0.6, W * 0.78 - d, ch * 0.3], { size: 60, maxLines: 1, align: 'left', upper: false, color: 'secondary', key: 'fiyat', name: 'Fiyat' }),
        K.person('kisi', [W * 0.89 - d, cy + ch * 0.12, d, d], 'circle'),
        K.plain('{kisi}', [W * 0.85 - d * 1.3, cy + ch * 0.18 + d, d * 1.6, ch * 0.16], { font: 'heading', w: 800, size: 22, maxLines: 1, name: 'Ad soyad' }),
        K.plain('{kisi.telefon|telefon}', [W * 0.85 - d * 1.3, cy + ch * 0.34 + d, d * 1.6, ch * 0.12], { size: 18, w: 600, color: 'light@0.85', name: 'Telefon' }));
    },
  }),

  // 5) İlan: solda dikey fotoğraf, sağda renk şeridi ve dikey bilgiler
  T('ko2-ilan-yan-serit', {
    label: 'İlan (yan bilgi şeridi)', desc: 'Solda dikey fotoğraf, sağda renkli şerit ve ikonlu bilgiler', photos: 1,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'KİRALIK'), F('fiyat', 'Fiyat', '25.000 ₺ / ay'), F('o1', '1. özellik', '3+1'), F('o2', '2. özellik', '135 m²'), F('o3', '3. özellik', '5. kat'), F('o4', '4. özellik', 'Otopark'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, sx = W * 0.6, d = Math.min(W * 0.2, H * 0.12);
      const ic = ['yatak', 'olcu', 'merdiven', 'otopark'];
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        k.photo('foto1', [0, 0, sx, H], { name: 'Fotoğraf' }),
        K.lk.panel(k.rect([sx, 0, W - sx, H], { fill: 'primary', name: 'Bilgi şeridi' })),
        K.head('{baslik}', [sx + W * 0.03, H * 0.04, W - sx - W * 0.06, H * 0.08], { size: 64, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.head('{fiyat}', [sx + W * 0.03, H * 0.13, W - sx - W * 0.06, H * 0.1], { size: 44, maxLines: 2, upper: false, color: 'secondary^dark', key: 'fiyat', name: 'Fiyat' }),
        [1, 2, 3, 4].map(i => {
          const y = H * 0.27 + (i - 1) * H * 0.1;
          return [K.icon(ic[i - 1], [sx + W * 0.04, y, H * 0.055, H * 0.055], { name: i + '. özellik ikonu' }),
            K.plain(`{o${i}}`, [sx + W * 0.06 + H * 0.06, y, W - sx - W * 0.1 - H * 0.06, H * 0.055], { size: 30, w: 700, align: 'left', key: 'o' + i, name: i + '. özellik' })];
        }),
        K.person('kisi', [sx + (W - sx - d) / 2, H * 0.69, d, d], 'circle'),
        K.plain('{kisi}', [sx + W * 0.02, H * 0.71 + d, W - sx - W * 0.04, H * 0.04], { font: 'heading', w: 800, size: 26, maxLines: 1, name: 'Ad soyad' }),
        K.plain('{kisi.telefon|telefon}', [sx + W * 0.02, H * 0.75 + d, W - sx - W * 0.04, H * 0.035], { size: 22, w: 600, name: 'Telefon' }),
        k.logo([sx + W * 0.04, H * 0.92, W - sx - W * 0.08, H * 0.05], 'photo', { align: 'c' }));
    },
  }),

  // 6) Açık ev: büyük tarih bloğu, saat, adres
  T('ko2-acik-ev', {
    label: 'Açık ev günü', desc: 'Büyük tarih bloğu, saat ve adres, fotoğraf, danışman', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'AÇIK EV'), F('gun', 'Gün', '14'), F('ay', 'Ay', 'OCAK'), F('saat', 'Saat', '11.00 – 16.00'), F('adres', 'Adres', '{yer}'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = W * 0.3, d = Math.min(W * 0.16, H * 0.1);
      return out(k.rect([0, 0, W, H], { fill: 'dark', fill2: 'primary', angle: 180, name: 'Zemin' }),
        k.photo('foto1', [0, 0, W, H * 0.5], { name: 'Fotoğraf' }),
        k.rect([0, H * 0.3, W, H * 0.2], { fill: 'dark@0', fill2: 'dark@0.95', angle: 180, name: 'Geçiş' }),
        K.lk.accent(k.rect([W * 0.06, H * 0.4, bw, bw * 1.05], { fill: 'secondary', radius: 22 * u, name: 'Tarih kutusu' })),
        K.plain('{gun}', [W * 0.06, H * 0.4 + bw * 0.06, bw, bw * 0.6], { font: 'heading', w: 900, size: 170, color: 'on:secondary', key: 'gun', name: 'Gün' }),
        K.plain('{ay}', [W * 0.06, H * 0.4 + bw * 0.68, bw, bw * 0.26], { font: 'heading', w: 800, size: 44, upper: true, color: 'on:secondary', key: 'ay', name: 'Ay' }),
        K.head('{baslik}', [W * 0.4, H * 0.42, W * 0.56, H * 0.1], { size: 110, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.icon('saat', [W * 0.4, H * 0.54, H * 0.04, H * 0.04], { name: 'Saat ikonu' }),
        K.plain('{saat}', [W * 0.4 + H * 0.05, H * 0.535, W * 0.54 - H * 0.05, H * 0.05], { size: 36, w: 700, align: 'left', key: 'saat', name: 'Saat' }),
        K.icon('konum', [W * 0.4, H * 0.6, H * 0.04, H * 0.04], { name: 'Konum ikonu' }),
        K.plain('{adres}', [W * 0.4 + H * 0.05, H * 0.595, W * 0.54 - H * 0.05, H * 0.08], { size: 28, w: 500, maxLines: 2, align: 'left', key: 'adres', name: 'Adres' }),
        K.person('kisi', [W * 0.06, H * 0.74, d, d], 'circle'),
        K.plate('kisi', [W * 0.1 + d, H * 0.735, W * 0.8 - d, d * 1.05], { align: 'left', size: 36, phone: false }),
        K.foot('band', { h: 60 }));
    },
  }),

  // 7) Randevu çağrısı: dev telefon numarası, kesik kişi
  T('ko2-randevu', {
    label: 'Randevu alın (dev telefon)', desc: 'Soru başlığı, dev telefon numarası, kesik danışman', cutout: true,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'EVİNİZİ SATMAK İSTER MİSİNİZ?'), F('alt', 'Çağrı', 'Hemen randevu alın'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bt = H * 0.66;
      return out(K.bg('diag', { pts: [[0, 0.75], [1, 0.55], [1, 1], [0, 1]], fill: 'secondary@0.3' }),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.48, H * 0.3], { size: 64, maxLines: 5, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.person('kisi', [W * 0.5, H * 0.06, W * 0.52, bt - H * 0.06]),
        K.script('{alt}', [W * 0.06, H * 0.37, W * 0.5, H * 0.07], { size: 60, align: 'left', key: 'alt', name: 'Çağrı' }),
        K.lk.panel(k.rect([W * 0.04, bt, W * 0.92, H * 0.14], { fill: 'dark@0.8', radius: H * 0.07, name: 'Telefon kutusu' })),
        K.lk.accent(k.ellipse([W * 0.06, bt + H * 0.015, H * 0.11, H * 0.11], { fill: 'secondary', name: 'Telefon dairesi' })),
        K.icon('ahize', [W * 0.06 + H * 0.025, bt + H * 0.04, H * 0.06, H * 0.06], { fill: 'on:secondary', name: 'Telefon ikonu' }),
        K.head('{kisi.telefon|telefon}', [W * 0.1 + H * 0.11, bt + H * 0.02, W * 0.82 - H * 0.11, H * 0.1], { size: 80, maxLines: 1, align: 'left', upper: false, name: 'Telefon' }),
        K.plate('kisi', [W * 0.06, H * 0.82, W * 0.6, H * 0.08], { align: 'left', size: 38 }),
        k.logo([W * 0.66, H * 0.83, W * 0.3, H * 0.07], 'photo', { align: 'r' }));
    },
  }),

  // 8) Fiyat düştü: eski fiyat üstü çizili, ok, yeni fiyat
  T('ko2-fiyat-indi', {
    label: 'Fiyat indi (eski / yeni fiyat)', desc: 'Fotoğraf, üstü çizili eski fiyat, aşağı ok, yeni fiyat', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'FİYAT İNDİ'), F('eski', 'Eski fiyat', '5.200.000 ₺'), F('yeni', 'Yeni fiyat', '4.790.000 ₺'), F('alt', 'Detaylar', '3+1 · 150 m² · {yer}'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.14, H * 0.09);
      const old = K.plain('{eski}', [W * 0.1, H * 0.5, W * 0.8, H * 0.07], { font: 'heading', w: 700, size: 56, color: 'light@0.7', key: 'eski', name: 'Eski fiyat' });
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        k.photo('foto1', [W * 0.06, H * 0.13, W * 0.88, H * 0.34], { radius: 24 * u, name: 'Fotoğraf' }),
        K.head('{baslik}', [W * 0.06, H * 0.025, W * 0.88, H * 0.09], { size: 100, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        old, k.line(W * 0.28, H * 0.535, W * 0.44, { color: 'secondary', width: 6 * u, name: 'Üstü çizili' }),
        K.lk.accent(K.icon('yuzde', [W * 0.45, H * 0.575, W * 0.1, W * 0.1], { name: 'İndirim ikonu' })),
        K.head('{yeni}', [W * 0.04, H * 0.58 + W * 0.1, W * 0.92, H * 0.12], { size: 130, maxLines: 1, upper: false, key: 'yeni', name: 'Yeni fiyat' }),
        K.text('{alt}', [W * 0.08, H * 0.71 + W * 0.1, W * 0.84, H * 0.045], { size: 30, key: 'alt', name: 'Detaylar' }),
        K.person('kisi', [W * 0.06, H * 0.87, d, d], 'circle', { ring: false }),
        K.plain('{kisi} · {kisi.telefon|telefon}', [W * 0.08 + d, H * 0.87, W * 0.5, d], { font: 'heading', w: 700, size: 26, maxLines: 2, align: 'left', name: 'Danışman' }),
        k.logo([W * 0.64, H * 0.875, W * 0.3, d * 0.9], 'photo', { align: 'r' }));
    },
  }),

  // 9) Müşteri yorumu: beş yıldız, yorum kartı, müşteri adı, danışman
  T('ko2-musteri-yorum', {
    label: 'Müşteri yorumu (5 yıldız)', desc: 'Beş yıldız, yorum kartı, müşteri adı, danışman',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'MÜŞTERİLERİMİZ ANLATIYOR'), F('yorum', 'Yorum', 'Evimizi üç haftada, beklediğimizden yüksek fiyata sattık. Her adımda yanımızdaydılar.', { type: 'area' }), F('musteri', 'Müşteri adı', 'Ahmet ve Elif K.'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.1, H * 0.065), d = Math.min(W * 0.16, H * 0.1);
      return out(K.bg('spot', { y: 0.3 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.12], { size: 72, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        [0, 1, 2, 3, 4].map(i => K.lk.accent(k.star([W / 2 - s * 2.75 + i * s * 1.1, H * 0.2, s, s], { fill: 'secondary', name: (i + 1) + '. yıldız' }))),
        K.lk.panel(k.rect([W * 0.07, H * 0.3, W * 0.86, H * 0.36], { fill: 'light@0.1', radius: 30 * u, name: 'Yorum kartı' })),
        K.text('{yorum}', [W * 0.12, H * 0.33, W * 0.76, H * 0.24], { size: 44, w: 500, maxLines: 6, lh: 1.3, key: 'yorum', name: 'Yorum' }),
        K.script('{musteri}', [W * 0.12, H * 0.58, W * 0.76, H * 0.06], { size: 52, key: 'musteri', name: 'Müşteri adı' }),
        K.person('kisi', [W * 0.08, H * 0.71, d, d], 'circle'),
        K.plate('kisi', [W * 0.12 + d, H * 0.705, W * 0.8 - d, d * 1.05], { align: 'left', size: 36 }),
        K.foot('split'));
    },
  }),

  // 10) Anahtar teslim: dev anahtar ikonu, polaroidde danışman + not
  T('ko2-anahtar-teslim', {
    label: 'Anahtar teslim', desc: 'Dev anahtar, tebrik, eğik polaroidde danışman',
    fields: [stilF('Altın'), F('ust', 'El yazısı', 'Yeni evinizde mutluluklar'), F('baslik', 'Başlık', 'ANAHTARLAR TESLİM'), F('not', 'Polaroid notu', 'Hayırlı olsun!'), F('alt', 'Alt satır', 'Bizi tercih ettiğiniz için teşekkürler'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, pw = Math.min(W * 0.4, H * 0.3), ph = pw * 1.15, kw = Math.min(W * 0.4, H * 0.3);
      const key = K.lk.accent(K.icon('anahtar', [W * 0.06, H * 0.3, kw, kw], { name: 'Anahtar' })); key.rot = -25;
      return out(K.bg('rays', { x: 0.3, y: 0.45 }), K.bg('dots', { n: 26 }),
        K.script('{ust}', [W * 0.06, H * 0.03, W * 0.88, H * 0.08], { size: 72, key: 'ust', name: 'El yazısı' }),
        K.head('{baslik}', [W * 0.06, H * 0.11, W * 0.88, H * 0.13], { size: 92, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        key,
        K.person('kisi', [W * 0.52, H * 0.3, pw, ph], 'polaroid', { rot: 5, caption: '{not}' }),
        K.plate('kisi', [W * 0.08, H * 0.75, W * 0.84, H * 0.08], { size: 40 }),
        K.text('{alt}', [W * 0.08, H * 0.84, W * 0.84, H * 0.04], { size: 26, w: 500, key: 'alt', name: 'Alt satır' }),
        K.foot('center', { h: 56 }));
    },
  }),

  // 11) Yönetim kadrosu: iki büyük kemer, unvanlar
  T('ko2-yonetim', {
    label: 'Yönetim kadromuz (2 kişi)', desc: 'İki büyük kemer fotoğraf, unvan bantları',
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'YÖNETİM KADROMUZ'), F('alt', 'Alt satır', 'Güvenin adı, deneyimin imzası'), ...people(2)],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, pw = Math.min(W * 0.38, H * 0.4 / 1.35), ph = pw * 1.35, y = H * 0.2, g = W * 0.08, x0 = (W - 2 * pw - g) / 2;
      return out(K.bg('frame'), K.bg('spot', { y: 0.4 }).slice(1),
        K.head('{baslik}', [W * 0.08, H * 0.06, W * 0.84, H * 0.08], { size: 76, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.script('{alt}', [W * 0.1, H * 0.135, W * 0.8, H * 0.05], { size: 44, key: 'alt', name: 'Alt satır' }),
        [0, 1].map(i => {
          const x = x0 + i * (pw + g);
          return [K.person(slot(i), [x, y, pw, ph], 'arch', { name: (i + 1) + '. kişi fotoğrafı' }),
            K.plain(`{${slot(i)}}`, [x - g / 2, y + ph + H * 0.03, pw + g, H * 0.05], { font: 'heading', w: 800, size: 34, maxLines: 1, name: (i + 1) + '. kişi adı' }),
            K.plain(`{${slot(i)}.unvan}`, [x - g / 2, y + ph + H * 0.08, pw + g, H * 0.035], { size: 22, color: 'secondary^dark', upper: true, tr: 60, name: (i + 1) + '. unvan' })];
        }),
        K.foot('center', { h: 56, y: H * 0.86 }));
    },
  }),

  // 12) Sekiz kişilik ekip: 4×2 küçük daireler
  T('ko2-ekip-sekiz', {
    label: 'Ekip (8 kişi)', desc: 'Dört sütun iki satır küçük daire fotoğraf ve adlar',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'EKİBİMİZLE TANIŞIN'), F('alt', 'Alt satır', 'Size yardım etmek için buradayız'), ...people(8)],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, cw = W * 0.88 / 4, d = Math.min(cw * 0.74, H * 0.15), rh = d + H * 0.1, y0 = H * 0.26;
      return out(K.bg('grad', { angle: 140 }), K.bg('dots', { n: 18 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 84, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, H * 0.155, W * 0.84, H * 0.045], { size: 30, w: 500, key: 'alt', name: 'Alt satır' }),
        Array.from({ length: 8 }, (_, i) => {
          const c = i % 4, r = Math.floor(i / 4), x = W * 0.06 + c * cw, y = y0 + r * rh;
          return [K.person(slot(i), [x + (cw - d) / 2, y, d, d], 'circle', { name: (i + 1) + '. kişi fotoğrafı' }),
            K.plain(`{${slot(i)}}`, [x, y + d + H * 0.015, cw, H * 0.035], { font: 'heading', w: 800, size: 20, maxLines: 1, name: (i + 1) + '. kişi adı' }),
            K.plain(`{${slot(i)}.unvan}`, [x, y + d + H * 0.05, cw, H * 0.03], { size: 14, maxLines: 1, color: 'light@0.75', name: (i + 1) + '. unvan' })];
        }),
        K.foot('band', { h: 60 }));
    },
  }),

  // 13) Ekip şeridi: üst üste binen beş daire, dev sayı
  T('ko2-ekip-serit', {
    label: 'Kalabalık ekip (iç içe daireler)', desc: 'Üst üste binen beş daire fotoğraf, dev sayı',
    fields: [stilF('3D'), F('sayi', 'Sayı', '25+'), F('baslik', 'Başlık', 'UZMAN DANIŞMAN'), F('alt', 'Açıklama', 'Bölgenin en geniş gayrimenkul ekibi', { type: 'area' }), ...people(5)],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, d = Math.min(W * 0.24, H * 0.16), step = d * 0.72, x0 = (W - d - 4 * step) / 2, y = H * 0.62;
      return out(K.bg('spot', { y: 0.3 }), K.bg('rays', { y: 0.3, n: 16 }).slice(1),
        K.head('{sayi}', [W * 0.04, H * 0.06, W * 0.92, H * 0.28], { size: 340, maxLines: 1, upper: false, key: 'sayi', name: 'Sayı' }),
        K.head('{baslik}', [W * 0.06, H * 0.35, W * 0.88, H * 0.08], { size: 76, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.1, H * 0.44, W * 0.8, H * 0.1], { size: 34, w: 500, maxLines: 2, key: 'alt', name: 'Açıklama' }),
        [0, 1, 2, 3, 4].map(i => K.person(slot(i), [x0 + i * step, y, d, d], 'circle', { name: (i + 1) + '. kişi fotoğrafı' })),
        K.foot('split'));
    },
  }),

  // 14) Ayın çalışanı: dev "01" yan yazı, kesik kişi, dikey ad
  T('ko2-ayin-numara', {
    label: 'Ayın danışmanı (dev numara)', desc: 'Arkada dev numara, önde kişi, yan tarafta dikey ad', cutout: true,
    fields: [stilF('Krom'), F('no', 'Numara', '01'), F('baslik', 'Başlık', 'AYIN DANIŞMANI'), F('ay', 'Dönem', 'Aralık 2026'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bt = K.bandTop;
      const len = H * 0.6, th = W * 0.12;
      const vert = K.head('{kisi}', [W * 0.92 - len / 2, H * 0.42 - th / 2, len, th], { size: 90, maxLines: 1, name: 'Dikey ad' }); vert.rot = 90;
      return out(K.bg('split', { vertical: true, at: 0.82, fill: 'secondary@0.25' }),
        K.plain('{no}', [0, H * 0.1, W * 0.86, H * 0.5], { font: 'heading', w: 900, size: 520, color: 'light@0.12', key: 'no', name: 'Dev numara' }),
        K.person('kisi', [W * 0.04, H * 0.16, W * 0.74, bt - H * 0.16]),
        vert,
        K.pill('{ay}', [W * 0.05, H * 0.035, W * 0.3, H * 0.05], { key: 'ay', size: 22, upper: false }),
        K.lk.panel(k.rect([W * 0.04, bt - H * 0.13, W * 0.74, H * 0.1], { fill: 'dark@0.82', radius: 16 * u, name: 'Başlık bandı' })),
        K.head('{baslik}', [W * 0.06, bt - H * 0.12, W * 0.7, H * 0.08], { size: 64, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.foot('band'));
    },
  }),

  // 15) Terfi: yukarı ok, kemerde kişi, eski → yeni unvan
  T('ko2-terfi', {
    label: 'Terfi duyurusu', desc: 'Yukarı ok, kemerde kişi, eski ve yeni unvan',
    fields: [stilF('Altın'), F('ust', 'El yazısı', 'Gururla duyuruyoruz'), F('baslik', 'Başlık', 'YENİ GÖREVİNDE BAŞARILAR'), personF(), F('eski', 'Önceki unvan', 'Gayrimenkul Danışmanı'), F('yeni', 'Yeni unvan', 'Ofis Müdürü')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, pw = Math.min(W * 0.42, H * 0.36 / 1.3), ph = pw * 1.3, y = H * 0.24;
      return out(K.bg('stripes'),
        K.script('{ust}', [W * 0.06, H * 0.03, W * 0.88, H * 0.07], { size: 64, key: 'ust', name: 'El yazısı' }),
        K.head('{baslik}', [W * 0.06, H * 0.1, W * 0.88, H * 0.12], { size: 80, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        K.person('kisi', [W * 0.08, y, pw, ph], 'arch'),
        K.head('{kisi}', [W * 0.14 + pw, y + ph * 0.02, W * 0.8 - pw, H * 0.12], { size: 56, maxLines: 2, align: 'left', name: 'Ad soyad' }),
        K.text('{eski}', [W * 0.14 + pw, y + ph * 0.34, W * 0.8 - pw, H * 0.05], { size: 28, w: 500, maxLines: 2, align: 'left', color: 'light@0.7', key: 'eski', name: 'Önceki unvan' }),
        K.lk.accent(k.poly([[0.5, 0], [1, 0.5], [0.68, 0.5], [0.68, 1], [0.32, 1], [0.32, 0.5], [0, 0.5]], [W * 0.14 + pw, y + ph * 0.47, H * 0.06, H * 0.07], { fill: 'secondary', name: 'Yukarı ok' })),
        K.head('{yeni}', [W * 0.14 + pw, y + ph * 0.66, W * 0.8 - pw, H * 0.1], { size: 54, maxLines: 2, align: 'left', upper: false, color: 'secondary', key: 'yeni', name: 'Yeni unvan' }),
        K.foot('split', { y: H * 0.86 }));
    },
  }),

  // 16) İş yıl dönümü: dev yıl sayısı arkada, ortada daire kişi
  T('ko2-yil-donumu', {
    label: 'İş yıl dönümü', desc: 'Dev yıl sayısı, içinde daire fotoğraf, teşekkür',
    fields: [stilF('Neon'), F('yil', 'Yıl', '10'), F('baslik', 'Başlık', 'YILDIR BİRLİKTEYİZ'), personF(), F('alt', 'Teşekkür', 'Emeğin ve bağlılığın için teşekkürler')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, d = Math.min(W * 0.34, H * 0.22);
      return out(K.bg('spot', { y: 0.32 }), K.bg('dots', { n: 30 }).slice(1),
        K.head('{yil}', [W * 0.02, H * 0.03, W * 0.96, H * 0.3], { size: 420, maxLines: 1, upper: false, key: 'yil', name: 'Yıl' }),
        K.person('kisi', [(W - d) / 2, H * 0.5 - d, d, d], 'circle'),
        K.head('{baslik}', [W * 0.06, H * 0.52, W * 0.88, H * 0.08], { size: 72, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.plate('kisi', [W * 0.08, H * 0.62, W * 0.84, H * 0.1], { size: 50 }),
        K.script('{alt}', [W * 0.08, H * 0.74, W * 0.84, H * 0.07], { size: 50, key: 'alt', name: 'Teşekkür' }),
        K.foot('center', { h: 60 }));
    },
  }),

  // 17) İş ilanı: kişi yerine boş siluet ikonu, aranan nitelikler
  T('ko2-is-ilani', {
    label: 'Ekibimize katıl (iş ilanı)', desc: 'Siluet ikonu, aranan nitelikler, başvuru',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'EKİBİMİZE KATIL'), F('pozisyon', 'Pozisyon', 'Gayrimenkul Danışmanı'), F('m1', '1. nitelik', 'İletişimi güçlü'), F('m2', '2. nitelik', 'Ehliyet sahibi'), F('m3', '3. nitelik', 'Satışa tutkulu'), F('basvuru', 'Başvuru', 'Başvuru: {telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.34, H * 0.24);
      return out(K.bg('diag', { pts: [[0, 0], [1, 0], [1, 0.32], [0, 0.46]], fill: 'secondary@0.22' }),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.88, H * 0.1], { size: 96, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.ellipse([(W - d) / 2, H * 0.16, d, d], { fill: 'secondary', name: 'Siluet dairesi' })),
        K.icon('kisi', [(W - d * 0.6) / 2, H * 0.16 + d * 0.2, d * 0.6, d * 0.6], { fill: 'on:secondary', name: 'Siluet' }),
        K.head('{pozisyon}', [W * 0.06, H * 0.18 + d, W * 0.88, H * 0.06], { size: 46, maxLines: 1, upper: false, color: 'secondary^dark', key: 'pozisyon', name: 'Pozisyon' }),
        [1, 2, 3].map(i => {
          const y = H * 0.27 + d + (i - 1) * H * 0.07;
          return [K.icon('onay', [W * 0.18, y, H * 0.045, H * 0.045], { name: i + '. işaret' }),
            K.plain(`{m${i}}`, [W * 0.18 + H * 0.06, y - H * 0.005, W * 0.64 - H * 0.06, H * 0.055], { size: 34, w: 600, align: 'left', key: 'm' + i, name: i + '. nitelik' })];
        }),
        K.pill('{basvuru}', [W * 0.12, H * 0.5 + d, W * 0.76, H * 0.065], { key: 'basvuru', size: 30, upper: false }),
        K.foot('center', { h: 60 }));
    },
  }),

  // 18) Seminer / etkinlik: konuşmacı dairesi, tarih ve saat hapları
  T('ko2-seminer', {
    label: 'Seminer / etkinlik (konuşmacı)', desc: 'Konu başlığı, konuşmacı dairesi, tarih-saat-yer hapları',
    fields: [stilF('Cam'), F('etiket', 'Etiket', 'ÜCRETSİZ SEMİNER'), F('baslik', 'Konu', 'Gayrimenkule Yatırım 2027'), F('tarih', 'Tarih', '18 Ocak Cumartesi'), F('saat', 'Saat', '14.00'), F('yer2', 'Yer', '{firma} ofisi'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, d = Math.min(W * 0.3, H * 0.2);
      return out(K.bg('grad', { angle: 210 }), K.bg('stripes').slice(1),
        K.pill('{etiket}', [W * 0.06, H * 0.05, W * 0.44, H * 0.05], { key: 'etiket', size: 24 }),
        K.head('{baslik}', [W * 0.06, H * 0.12, W * 0.88, H * 0.2], { size: 92, maxLines: 3, align: 'left', upper: false, key: 'baslik', name: 'Konu' }),
        K.person('kisi', [W * 0.06, H * 0.36, d, d], 'circle'),
        K.text('Konuşmacı', [W * 0.1 + d, H * 0.37, W * 0.8 - d, H * 0.04], { size: 22, align: 'left', upper: true, tr: 120, color: 'secondary^dark', name: 'Konuşmacı etiketi' }),
        K.head('{kisi}', [W * 0.1 + d, H * 0.41, W * 0.8 - d, H * 0.07], { size: 48, maxLines: 2, align: 'left', name: 'Ad soyad' }),
        K.text('{kisi.unvan}', [W * 0.1 + d, H * 0.49, W * 0.8 - d, H * 0.04], { size: 24, w: 500, align: 'left', name: 'Unvan' }),
        [['takvim', '{tarih}', 'tarih'], ['saat', '{saat}', 'saat'], ['konum', '{yer2}', 'yer2']].map(([ic, b, key], i) => {
          const y = H * 0.6 + i * H * 0.075;
          return [K.lk.panel(k.rect([W * 0.06, y, W * 0.88, H * 0.06], { fill: 'light@0.1', radius: H * 0.03, name: (i + 1) + '. bilgi zemini' })),
            K.icon(ic, [W * 0.09, y + H * 0.012, H * 0.036, H * 0.036], { name: (i + 1) + '. ikon' }),
            K.plain(b, [W * 0.11 + H * 0.04, y, W * 0.8 - H * 0.04, H * 0.06], { size: 30, w: 700, align: 'left', key, name: (i + 1) + '. bilgi' })];
        }),
        K.foot('logo', { y: H * 0.86 }));
    },
  }),

  // 19) Canlı yayın: kırmızı CANLI rozeti, kesik kişi, saat
  T('ko2-canli-yayin', {
    label: 'Canlı yayın duyurusu', desc: 'CANLI rozeti, konu, kesik kişi, gün ve saat', cutout: true,
    fields: [stilF('Neon'), F('canli', 'Rozet', 'CANLI'), F('baslik', 'Konu', 'Kredi faizleri ne olacak?'), F('zaman', 'Gün ve saat', 'Bu akşam 21.00'), F('alt', 'Platform', 'Instagram canlı yayını'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bt = K.bandTop;
      return out(K.bg('spot', { x: 0.7, y: 0.45 }),
        k.rect([W * 0.06, H * 0.05, W * 0.3, H * 0.06], { fill: '#e8252b', radius: 10 * u, name: 'Canlı rozeti' }),
        k.ellipse([W * 0.085, H * 0.07, H * 0.02, H * 0.02], { fill: '#ffffff', name: 'Kayıt noktası' }),
        K.plain('{canli}', [W * 0.1 + H * 0.02, H * 0.05, W * 0.24, H * 0.06], { font: 'heading', w: 900, size: 34, color: '#ffffff', tr: 80, key: 'canli', name: 'Rozet' }),
        K.head('{baslik}', [W * 0.06, H * 0.15, W * 0.5, H * 0.3], { size: 72, maxLines: 4, align: 'left', upper: false, key: 'baslik', name: 'Konu' }),
        K.person('kisi', [W * 0.46, H * 0.1, W * 0.56, bt - H * 0.1]),
        K.lk.accent(k.rect([W * 0.06, H * 0.48, W * 0.42, H * 0.08], { fill: 'secondary', radius: 16 * u, name: 'Saat kutusu' })),
        K.plain('{zaman}', [W * 0.07, H * 0.48, W * 0.4, H * 0.08], { font: 'heading', w: 800, size: 36, color: 'on:secondary', key: 'zaman', name: 'Gün ve saat' }),
        K.text('{alt}', [W * 0.06, H * 0.58, W * 0.42, H * 0.05], { size: 26, align: 'left', key: 'alt', name: 'Platform' }),
        K.plate('kisi', [W * 0.06, H * 0.65, W * 0.42, H * 0.09], { align: 'left', size: 36 }),
        K.foot('band'));
    },
  }),

  // 20) Bana sor: konuşma balonu, yanında kesik kişi
  T('ko2-bana-sor', {
    label: 'Bana sor (konuşma balonu)', desc: 'Büyük konuşma balonunda soru, yanında danışman', cutout: true,
    fields: [stilF('Cam'), F('soru', 'Balondaki yazı', 'Evimin değeri ne kadar?'), F('alt', 'Alt yazı', 'Sorularınızı yanıtlıyorum, ücretsiz'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bt = K.bandTop, bx = W * 0.05, by = H * 0.06, bw = W * 0.62, bh = H * 0.28;
      return out(K.bg('grad', { angle: 160 }),
        K.fx(k.rect([bx, by, bw, bh], { fill: 'light', radius: 40 * u, name: 'Konuşma balonu' }), [['drop', { dx: 0, dy: Math.round(12 * u), blur: Math.round(28 * u), opacity: 40, color: '#000000' }]]),
        k.poly([[0, 0], [1, 0], [0.75, 1]], [bx + bw * 0.62, by + bh - 2 * u, bw * 0.22, H * 0.07], { fill: 'light', name: 'Balon kuyruğu' }),
        K.plain('{soru}', [bx + bw * 0.08, by + bh * 0.12, bw * 0.84, bh * 0.76], { font: 'heading', w: 900, size: 70, maxLines: 4, lh: 1.1, color: 'on:light', key: 'soru', name: 'Balondaki yazı' }),
        K.person('kisi', [W * 0.4, H * 0.3, W * 0.62, bt - H * 0.3]),
        K.head('{kisi}', [W * 0.05, H * 0.44, W * 0.4, H * 0.12], { size: 58, maxLines: 2, align: 'left', name: 'Ad soyad' }),
        K.text('{kisi.unvan}', [W * 0.05, H * 0.565, W * 0.4, H * 0.05], { size: 26, w: 500, maxLines: 2, align: 'left', color: 'secondary^dark', name: 'Unvan' }),
        K.text('{alt}', [W * 0.05, H * 0.63, W * 0.38, H * 0.1], { size: 28, maxLines: 3, align: 'left', key: 'alt', name: 'Alt yazı' }),
        K.foot('band'));
    },
  }),

  // 21) Mit / gerçek: iki sütun, çarpı ve onay
  T('ko2-mit-gercek', {
    label: 'Mit mi, gerçek mi?', desc: 'İki sütun: yanlış inanış ve doğrusu, küçük danışman',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'DOĞRU BİLİNEN YANLIŞLAR'), F('mit', 'Yanlış', 'Kışın ev satılmaz.', { type: 'area' }), F('gercek', 'Doğrusu', 'Kışın alıcı daha az ama daha kararlıdır; doğru fiyatla ev kışın da satılır.', { type: 'area' }), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.42, ch = H * 0.5, y = H * 0.2, d = Math.min(W * 0.14, H * 0.09);
      const col = (x, ic, lbl, b, key, fill) => [
        K.lk.panel(k.rect([x, y, cw, ch], { fill, radius: 26 * u, name: lbl + ' kartı' })),
        K.icon(ic, [x + cw / 2 - H * 0.04, y + H * 0.03, H * 0.08, H * 0.08], { fill: ic === 'onay' ? 'secondary' : '#e8505b', name: lbl + ' ikonu' }),
        K.plain(lbl, [x, y + H * 0.12, cw, H * 0.05], { font: 'heading', w: 900, size: 40, upper: true, tr: 60, name: lbl + ' etiketi' }),
        K.text(b, [x + cw * 0.08, y + H * 0.19, cw * 0.84, ch - H * 0.22], { size: 34, w: 500, maxLines: 7, lh: 1.3, key, name: lbl }),
      ];
      return out(K.bg('split', { vertical: true, at: 0.5, fill: 'secondary@0.12' }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.12], { size: 80, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        col(W * 0.05, 'uyari', 'Yanlış', '{mit}', 'mit', 'dark@0.55'),
        col(W * 0.53, 'onay', 'Doğrusu', '{gercek}', 'gercek', 'primary@0.7'),
        K.person('kisi', [W * 0.06, H * 0.75, d, d], 'circle'),
        K.plate('kisi', [W * 0.1 + d, H * 0.745, W * 0.5, d * 1.05], { align: 'left', size: 32 }),
        k.logo([W * 0.64, H * 0.76, W * 0.3, d * 0.8], 'photo', { align: 'r' }));
    },
  }),

  // 22) Kira mı satın alma mı: iki kart karşılaştırma, ortada VS
  T('ko2-karsilastir', {
    label: 'Karşılaştırma (VS)', desc: 'İki kart karşı karşıya, ortada VS, altta sonuç',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'KİRA MI, SATIN ALMA MI?'), F('a', '1. seçenek', 'KİRA'), F('a1', '1. seçenek notu', 'Her ay ödenir, birikim olmaz', { type: 'area' }), F('b', '2. seçenek', 'KREDİ'), F('b1', '2. seçenek notu', 'Taksit biter, ev sizin olur', { type: 'area' }), F('sonuc', 'Sonuç', 'Hesabınızı birlikte yapalım'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.4, ch = H * 0.36, y = H * 0.2, vs = Math.min(W * 0.18, H * 0.11);
      return out(K.bg('spot', { y: 0.38 }),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.88, H * 0.13], { size: 76, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        [[W * 0.06, 'a', 'ev-anahtar'], [W * 0.54, 'b', 'ev']].map(([x, key, ic], i) => [
          K.lk.panel(k.rect([x, y, cw, ch], { fill: i ? 'secondary@0.25' : 'light@0.08', radius: 28 * u, name: (i + 1) + '. kart' })),
          K.icon(ic, [x + cw / 2 - H * 0.045, y + H * 0.03, H * 0.09, H * 0.09], { name: (i + 1) + '. ikon' }),
          K.head(`{${key}}`, [x, y + H * 0.13, cw, H * 0.07], { size: 60, maxLines: 1, key, name: (i + 1) + '. seçenek' }),
          K.text(`{${key}1}`, [x + cw * 0.08, y + H * 0.21, cw * 0.84, ch - H * 0.23], { size: 30, w: 500, maxLines: 4, key: key + '1', name: (i + 1) + '. not' })]),
        K.lk.accent(k.ellipse([(W - vs) / 2, y + ch / 2 - vs / 2, vs, vs], { fill: 'secondary', name: 'VS dairesi' })),
        K.plain('VS', [(W - vs) / 2, y + ch / 2 - vs / 2, vs, vs], { font: 'heading', w: 900, size: 64, color: 'on:secondary', name: 'VS' }),
        K.script('{sonuc}', [W * 0.06, y + ch + H * 0.03, W * 0.88, H * 0.07], { size: 60, key: 'sonuc', name: 'Sonuç' }),
        K.plate('kisi', [W * 0.1, y + ch + H * 0.11, W * 0.8, H * 0.08], { size: 38 }),
        K.foot('split'));
    },
  }),

  // 23) Süreç: dört adım yatay zaman çizgisi
  T('ko2-adimlar', {
    label: 'Adım adım (4 adım)', desc: 'Yatay zaman çizgisi, numaralı dört adım, danışman',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'EVİNİZİ 4 ADIMDA SATIYORUZ'), F('a1', '1. adım', 'Ücretsiz değerleme'), F('a2', '2. adım', 'Profesyonel çekim'), F('a3', '3. adım', 'Akıllı pazarlama'), F('a4', '4. adım', 'Güvenli tapu'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.14, H * 0.09), y = H * 0.34, cw = W * 0.88 / 4, pd = Math.min(W * 0.2, H * 0.13);
      return out(K.bg('grad', { angle: 100 }),
        K.head('{baslik}', [W * 0.06, H * 0.06, W * 0.88, H * 0.18], { size: 84, maxLines: 3, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([W * 0.06 + cw / 2, y + d / 2 - 3 * u, cw * 3, 6 * u], { fill: 'secondary', name: 'Zaman çizgisi' })),
        [1, 2, 3, 4].map(i => {
          const x = W * 0.06 + (i - 1) * cw;
          return [K.lk.accent(k.ellipse([x + (cw - d) / 2, y, d, d], { fill: 'secondary', name: i + '. adım dairesi' })),
            K.plain(String(i), [x + (cw - d) / 2, y, d, d], { font: 'heading', w: 900, size: 50, color: 'on:secondary', name: i + '. numara' }),
            K.plain(`{a${i}}`, [x + 4 * u, y + d + H * 0.02, cw - 8 * u, H * 0.1], { font: 'heading', w: 700, size: 26, maxLines: 3, key: 'a' + i, name: i + '. adım' })];
        }),
        K.person('kisi', [(W - pd) / 2, H * 0.58, pd, pd], 'circle'),
        K.plate('kisi', [W * 0.1, H * 0.6 + pd, W * 0.8, H * 0.08], { size: 40 }),
        K.foot('split'));
    },
  }),

  // 24) Bölge rehberi: fotoğraf zemin, mesafe listesi
  T('ko2-bolge-rehberi', {
    label: 'Bölge rehberi (mesafeler)', desc: 'Fotoğraf zemin, okul, market, hastane, ulaşım süreleri', photos: 1,
    fields: [stilF('Cam'), F('etiket', 'Etiket', 'BÖLGE REHBERİ'), F('baslik', 'Bölge', '{yer}'), F('m1', 'Okul', 'Okul · 3 dk'), F('m2', 'Market', 'Market · 2 dk'), F('m3', 'Hastane', 'Hastane · 8 dk'), F('m4', 'Ulaşım', 'Otobüs · 1 dk'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, ic = ['okul', 'market', 'hastane', 'otobus'], gw = W * 0.42, gh = H * 0.085, d = Math.min(W * 0.13, H * 0.08);
      return out(K.bg('photo', { from: 0.25 }),
        K.pill('{etiket}', [W * 0.06, H * 0.05, W * 0.38, H * 0.05], { key: 'etiket', size: 24 }),
        K.head('{baslik}', [W * 0.06, H * 0.36, W * 0.88, H * 0.12], { size: 80, maxLines: 2, align: 'left', key: 'baslik', name: 'Bölge' }),
        [1, 2, 3, 4].map(i => {
          const x = W * 0.06 + ((i - 1) % 2) * (gw + W * 0.04), y = H * 0.5 + Math.floor((i - 1) / 2) * (gh + H * 0.02);
          return [K.lk.panel(k.rect([x, y, gw, gh], { fill: 'dark@0.55', radius: 18 * u, name: i + '. kutu' })),
            K.icon(ic[i - 1], [x + W * 0.02, y + gh * 0.2, gh * 0.6, gh * 0.6], { name: i + '. ikon' }),
            K.plain(`{m${i}}`, [x + W * 0.04 + gh * 0.6, y, gw - W * 0.06 - gh * 0.6, gh], { size: 28, w: 700, align: 'left', maxLines: 2, key: 'm' + i, name: i + '. mesafe' })];
        }),
        K.person('kisi', [W * 0.06, H * 0.74, d, d], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.1 + d, H * 0.735, W * 0.5, d * 1.05], { align: 'left', size: 32 }),
        K.foot('band', { h: 56 }));
    },
  }),

  // 25) Kredi: dev aylık taksit, vade ve peşinat kartları
  T('ko2-kredi', {
    label: 'Kredi / taksit hesabı', desc: 'Dev aylık taksit, peşinat ve vade kartları, danışman', cutout: true,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'AYLIK SADECE'), F('taksit', 'Aylık taksit', '18.900 ₺'), F('pesin', 'Peşinat', '%20 peşinat'), F('vade', 'Vade', '120 ay vade'), F('alt', 'Not', 'Size uygun krediyi birlikte bulalım'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bt = K.bandTop;
      return out(K.bg('spot', { x: 0.3, y: 0.3 }),
        K.text('{baslik}', [W * 0.06, H * 0.06, W * 0.6, H * 0.05], { size: 34, align: 'left', upper: true, tr: 150, color: 'secondary^dark', key: 'baslik', name: 'Başlık' }),
        K.head('{taksit}', [W * 0.04, H * 0.11, W * 0.62, H * 0.16], { size: 160, maxLines: 1, align: 'left', upper: false, key: 'taksit', name: 'Aylık taksit' }),
        [['{pesin}', 'pesin', 'kredi'], ['{vade}', 'vade', 'takvim']].map(([b, key, ic], i) => {
          const y = H * 0.32 + i * H * 0.11;
          return [K.lk.panel(k.rect([W * 0.06, y, W * 0.5, H * 0.09], { fill: 'light@0.08', radius: 20 * u, name: (i + 1) + '. kart' })),
            K.icon(ic, [W * 0.09, y + H * 0.02, H * 0.05, H * 0.05], { name: (i + 1) + '. ikon' }),
            K.plain(b, [W * 0.11 + H * 0.05, y, W * 0.43 - H * 0.05, H * 0.09], { size: 34, w: 800, align: 'left', key, name: (i + 1) + '. bilgi' })];
        }),
        K.text('{alt}', [W * 0.06, H * 0.55, W * 0.5, H * 0.1], { size: 28, maxLines: 2, align: 'left', key: 'alt', name: 'Not' }),
        K.person('kisi', [W * 0.5, H * 0.24, W * 0.52, bt - H * 0.24]),
        K.plate('kisi', [W * 0.06, H * 0.68, W * 0.46, H * 0.09], { align: 'left', size: 36 }),
        K.foot('band'));
    },
  }),

  // 26) Yatırım: dev yüzde, yükselen çubuklar
  T('ko2-yatirim', {
    label: 'Yatırım getirisi (grafik)', desc: 'Dev yüzde, yükselen beş çubuk, açıklama, danışman',
    fields: [stilF('3D'), F('etiket', 'Etiket', 'YATIRIM FIRSATI'), F('yuzde', 'Yüzde', '%48'), F('baslik', 'Açıklama', 'son bir yılda bölgedeki değer artışı', { type: 'area' }), F('alt', 'Not', 'Doğru yatırım için bizimle görüşün'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, base = H * 0.68, bw = W * 0.1, d = Math.min(W * 0.13, H * 0.08);
      return out(K.bg('grad', { angle: 190 }),
        K.pill('{etiket}', [W * 0.06, H * 0.05, W * 0.4, H * 0.05], { key: 'etiket', size: 24 }),
        K.head('{yuzde}', [W * 0.04, H * 0.11, W * 0.56, H * 0.2], { size: 230, maxLines: 1, align: 'left', upper: false, key: 'yuzde', name: 'Yüzde' }),
        K.text('{baslik}', [W * 0.06, H * 0.31, W * 0.5, H * 0.1], { size: 32, maxLines: 3, align: 'left', key: 'baslik', name: 'Açıklama' }),
        [0.18, 0.26, 0.33, 0.42, 0.52].map((hh, i) => {
          const b = k.rect([W * 0.42 + i * (bw + W * 0.015), base - H * hh, bw, H * hh], { fill: i === 4 ? 'secondary' : 'light@0.2', radius: 10 * u, name: (i + 1) + '. çubuk' });
          return i === 4 ? K.lk.accent(b) : b;
        }),
        k.rect([W * 0.06, base, W * 0.88, 3 * u], { fill: 'light@0.5', name: 'Taban çizgisi' }),
        K.text('{alt}', [W * 0.06, base + H * 0.02, W * 0.88, H * 0.05], { size: 28, key: 'alt', name: 'Not' }),
        K.person('kisi', [W * 0.06, H * 0.77, d, d], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.1 + d, H * 0.765, W * 0.5, d * 1.05], { align: 'left', size: 32 }),
        k.logo([W * 0.64, H * 0.775, W * 0.3, d * 0.85], 'photo', { align: 'r' }));
    },
  }),

  // 27) Halka istatistik: üç halka, yüzdeler
  T('ko2-halkalar', {
    label: 'Başarı oranları (halkalar)', desc: 'Üç halka içinde yüzde, açıklama, danışman',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'BAŞARIMIZ RAKAMLARDA'), F('r1', '1. oran', '%96'), F('r1a', '1. açıklama', 'müşteri memnuniyeti'), F('r2', '2. oran', '%87'), F('r2a', '2. açıklama', 'ilk ayda satış'), F('r3', '3. oran', '%100'), F('r3a', '3. açıklama', 'güvenli tapu'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.26, H * 0.18), g = (W - 3 * d) / 4, y = H * 0.24, pd = Math.min(W * 0.16, H * 0.1);
      return out(K.bg('spot', { y: 0.35 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.14], { size: 80, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        [1, 2, 3].map(i => {
          const x = g + (i - 1) * (d + g);
          return [k.ellipse([x, y, d, d], { stroke: 'light@0.15', sw: 14 * u, name: i + '. halka zemini' }),
            K.lk.accent(k.ellipse([x, y, d, d], { stroke: 'secondary', sw: 8 * u, name: i + '. halka' })),
            K.plain(`{r${i}}`, [x, y + d * 0.28, d, d * 0.44], { font: 'heading', w: 900, size: 60, key: 'r' + i, name: i + '. oran' }),
            K.plain(`{r${i}a}`, [x - g / 2, y + d + H * 0.02, d + g, H * 0.07], { size: 24, w: 600, maxLines: 2, key: `r${i}a`, name: i + '. açıklama' })];
        }),
        K.person('kisi', [(W - pd) / 2, H * 0.58, pd, pd], 'circle'),
        K.plate('kisi', [W * 0.1, H * 0.6 + pd, W * 0.8, H * 0.08], { size: 40 }),
        K.foot('split'));
    },
  }),

  // 28) Ramazan / bayram: hilal, fener ışığı, daire kişi
  T('ko2-hilal', {
    label: 'Ramazan / bayram (hilal)', desc: 'Büyük hilal ve yıldız, el yazısı kutlama, daire fotoğraf',
    fields: [stilF('Altın'), F('gun', 'Kutlama', 'Hayırlı Ramazanlar'), F('alt', 'Mesaj', 'Bereketli ve huzurlu bir ay dileriz'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, m = Math.min(W * 0.5, H * 0.34), d = Math.min(W * 0.2, H * 0.12);
      return out(K.bg('spot', { x: 0.65, y: 0.25 }), K.bg('dots', { n: 34 }).slice(1),
        K.lk.accent(K.icon('hilal-yildiz', [W * 0.5 - m / 2, H * 0.06, m, m], { name: 'Hilal' })),
        K.script('{gun}', [W * 0.06, H * 0.08 + m, W * 0.88, H * 0.16], { size: 110, maxLines: 2, lh: 1.05, key: 'gun', name: 'Kutlama' }),
        K.text('{alt}', [W * 0.1, H * 0.25 + m, W * 0.8, H * 0.05], { size: 30, w: 500, key: 'alt', name: 'Mesaj' }),
        K.person('kisi', [(W - d) / 2, H * 0.32 + m, d, d], 'circle'),
        K.plain('{kisi}', [W * 0.1, H * 0.34 + m + d, W * 0.8, H * 0.045], { font: 'heading', w: 800, size: 30, name: 'Ad soyad' }),
        K.foot('center', { h: 56 }));
    },
  }),

  // 29) Yeni yıl: dev konturlu yıl, üç kişi
  T('ko2-yeni-yil', {
    label: 'Yeni yıl (dev yıl + ekip)', desc: 'Dev yıl rakamı, havai fişek, üç kişilik ekip',
    fields: [stilF('Neon'), F('yil', 'Yıl', '2027'), F('gun', 'Kutlama', 'Mutlu Yıllar'), F('alt', 'Mesaj', 'Yeni yılda yeni yuvalara'), ...people(3)],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, d = Math.min(W * 0.22, H * 0.15), g = W * 0.07, x0 = (W - 3 * d - 2 * g) / 2, y = H * 0.56;
      return out(K.bg('spot', { y: 0.2 }), K.bg('dots', { n: 36 }).slice(1),
        K.lk.accent(K.icon('havai-fisek', [W * 0.04, H * 0.03, W * 0.2, W * 0.2], { name: 'Havai fişek' })),
        K.lk.accent(K.icon('havai-fisek', [W * 0.76, H * 0.06, W * 0.18, W * 0.18], { name: 'Havai fişek' })),
        K.head('{yil}', [W * 0.04, H * 0.13, W * 0.92, H * 0.22], { size: 300, maxLines: 1, upper: false, key: 'yil', name: 'Yıl' }),
        K.script('{gun}', [W * 0.06, H * 0.35, W * 0.88, H * 0.1], { size: 100, key: 'gun', name: 'Kutlama' }),
        K.text('{alt}', [W * 0.1, H * 0.46, W * 0.8, H * 0.05], { size: 30, w: 500, key: 'alt', name: 'Mesaj' }),
        [0, 1, 2].map(i => {
          const x = x0 + i * (d + g);
          return [K.person(slot(i), [x, y, d, d], 'circle', { name: (i + 1) + '. kişi fotoğrafı' }),
            K.plain(`{${slot(i)}}`, [x - g / 2, y + d + H * 0.02, d + g, H * 0.04], { font: 'heading', w: 800, size: 24, maxLines: 1, name: (i + 1) + '. kişi adı' })];
        }),
        K.foot('center', { h: 56 }));
    },
  }),

  // 30) Milli gün: dev gün sayısı, bayrak ikonu, küçük imza
  T('ko2-milli-gun', {
    label: 'Milli bayram (dev sayı)', desc: 'Dev gün sayısı, bayrak, kutlama metni, imza',
    fields: [stilF('3D'), F('sayi', 'Gün', '29'), F('ay', 'Ay', 'EKİM'), F('gun', 'Kutlama', 'Cumhuriyet Bayramımız Kutlu Olsun'), F('imza', 'İmza', '{firma}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx;
      return out(K.bg('rays', { y: 0.35 }),
        K.head('{sayi}', [W * 0.04, H * 0.06, W * 0.92, H * 0.38], { size: 470, maxLines: 1, upper: false, key: 'sayi', name: 'Gün' }),
        K.lk.accent(k.rect([W * 0.3, H * 0.45, W * 0.4, H * 0.06], { fill: 'secondary', radius: H * 0.03, name: 'Ay zemini' })),
        K.plain('{ay}', [W * 0.3, H * 0.45, W * 0.4, H * 0.06], { font: 'heading', w: 900, size: 40, tr: 300, color: 'on:secondary', key: 'ay', name: 'Ay' }),
        K.lk.accent(K.icon('hilal-yildiz', [W * 0.43, H * 0.535, W * 0.14, W * 0.14], { name: 'Ay yıldız' })),
        K.script('{gun}', [W * 0.06, H * 0.55 + W * 0.15, W * 0.88, H * 0.16], { size: 84, maxLines: 2, lh: 1.05, key: 'gun', name: 'Kutlama' }),
        K.plain('{imza}', [W * 0.1, H * 0.72 + W * 0.15, W * 0.8, H * 0.04], { font: 'heading', w: 800, size: 28, upper: true, tr: 120, key: 'imza', name: 'İmza' }));
    },
  }),

  // 31) Kilometre taşı: dev 1000, konfeti, teşekkür
  T('ko2-kilometre-tasi', {
    label: 'Kilometre taşı (1000. müşteri)', desc: 'Dev sayı, konfeti, teşekkür, ekip lideri',
    fields: [stilF('Altın'), F('sayi', 'Sayı', '1000'), F('baslik', 'Başlık', 'MUTLU AİLE'), F('alt', 'Teşekkür', 'Bize güvenen herkese teşekkürler!'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, d = Math.min(W * 0.18, H * 0.11);
      return out(K.bg('spot', { y: 0.35 }), K.bg('dots', { n: 60 }).slice(1),
        K.lk.accent(K.icon('kalp', [W * 0.43, H * 0.05, W * 0.14, W * 0.14], { name: 'Kalp' })),
        K.head('{sayi}', [W * 0.02, H * 0.08 + W * 0.14, W * 0.96, H * 0.28], { size: 380, maxLines: 1, upper: false, key: 'sayi', name: 'Sayı' }),
        K.head('{baslik}', [W * 0.06, H * 0.37 + W * 0.14, W * 0.88, H * 0.09], { size: 96, maxLines: 1, tr: 120, key: 'baslik', name: 'Başlık' }),
        K.script('{alt}', [W * 0.06, H * 0.47 + W * 0.14, W * 0.88, H * 0.08], { size: 56, key: 'alt', name: 'Teşekkür' }),
        K.person('kisi', [W * 0.08, H * 0.76, d, d], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.12 + d, H * 0.755, W * 0.44, d * 1.05], { align: 'left', size: 30 }),
        k.logo([W * 0.62, H * 0.77, W * 0.32, d * 0.8], 'photo', { align: 'r' }));
    },
  }),

  // 32) Çalışma saatleri: gün tablosu, kesik kişi
  T('ko2-calisma-saatleri', {
    label: 'Çalışma saatleri', desc: 'Gün ve saat tablosu, açık rozeti, kesik danışman', cutout: true,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'HAFTA SONU DA AÇIĞIZ'), F('s1', '1. satır', 'Pazartesi – Cuma · 09.00 – 19.00'), F('s2', '2. satır', 'Cumartesi · 10.00 – 18.00'), F('s3', '3. satır', 'Pazar · 11.00 – 16.00'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bt = K.bandTop;
      return out(K.bg('grad', { angle: 160 }),
        K.lk.accent(K.icon('saat', [W * 0.06, H * 0.05, H * 0.09, H * 0.09], { name: 'Saat ikonu' })),
        K.head('{baslik}', [W * 0.06, H * 0.15, W * 0.56, H * 0.2], { size: 76, maxLines: 3, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.person('kisi', [W * 0.56, H * 0.12, W * 0.46, bt - H * 0.12]),
        [1, 2, 3].map(i => {
          const y = H * 0.4 + (i - 1) * H * 0.1;
          return [K.lk.panel(k.rect([W * 0.06, y, W * 0.56, H * 0.085], { fill: 'light@0.1', radius: 18 * u, name: i + '. satır zemini' })),
            K.plain(`{s${i}}`, [W * 0.08, y, W * 0.52, H * 0.085], { size: 26, w: 700, align: 'left', maxLines: 2, key: 's' + i, name: i + '. satır' })];
        }),
        K.plate('kisi', [W * 0.06, H * 0.71, W * 0.5, H * 0.08], { align: 'left', size: 34 }),
        K.foot('band'));
    },
  }),

  // 33) Portföy arıyoruz: büyük soru, ev ikonları
  T('ko2-portfoy-ariyoruz', {
    label: 'Portföy arıyoruz', desc: 'Satılık evinizi arıyoruz, ev ikonları, danışman', cutout: true,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'SATILIK EVİNİZİ ARIYORUZ'), F('alt', 'Açıklama', 'Bölgenizde hazır alıcılarımız var', { type: 'area' }), F('cta', 'Çağrı', 'Hemen arayın'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bt = K.bandTop, s = W * 0.1;
      return out(K.bg('diag', { pts: [[0.45, 0], [1, 0], [1, 1], [0.7, 1]], fill: 'secondary@0.2' }),
        [['ev', 0.06], ['villa', 0.18], ['bina', 0.3], ['arsa', 0.42]].map(([ic, x], i) => K.icon(ic, [W * x, H * 0.05, s, s], { fill: i % 2 ? 'secondary' : 'light@0.8', name: (i + 1) + '. ev ikonu' })),
        K.head('{baslik}', [W * 0.06, H * 0.07 + s, W * 0.54, H * 0.3], { size: 80, maxLines: 4, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.06, H * 0.39 + s, W * 0.5, H * 0.09], { size: 30, maxLines: 3, align: 'left', key: 'alt', name: 'Açıklama' }),
        K.pill('{cta}', [W * 0.06, H * 0.5 + s, W * 0.36, H * 0.06], { key: 'cta', size: 28 }),
        K.person('kisi', [W * 0.46, H * 0.14, W * 0.56, bt - H * 0.14]),
        K.plate('kisi', [W * 0.06, H * 0.6 + s, W * 0.48, H * 0.09], { align: 'left', size: 34, phone: true }),
        K.foot('logo'));
    },
  }),

  // 34) Arsa ilanı: fotoğraf + 2×2 bilgi ızgarası
  T('ko2-arsa-izgara', {
    label: 'Arsa ilanı (bilgi ızgarası)', desc: 'Fotoğraf, ada-parsel-m²-imar 2×2 ızgara, fiyat', photos: 1,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'SATILIK ARSA'), F('b1', 'Ada / parsel', '112 / 7'), F('b2', 'Metrekare', '1.250 m²'), F('b3', 'İmar', 'Konut, 2 kat'), F('b4', 'Yol', 'Asfalt yola cephe'), F('fiyat', 'Fiyat', '3.400.000 ₺'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, gw = W * 0.43, gh = H * 0.09, y0 = H * 0.5, d = Math.min(W * 0.13, H * 0.08);
      const L = [['Ada / parsel', 'tapu'], ['Alan', 'olcu'], ['İmar', 'imar'], ['Yol', 'yol']];
      return out(k.rect([0, 0, W, H], { fill: 'dark', fill2: 'primary', angle: 190, name: 'Zemin' }),
        k.photo('foto1', [0, 0, W, H * 0.4], { name: 'Fotoğraf' }),
        k.poly([[0, 0.6], [1, 0], [1, 1], [0, 1]], [0, H * 0.32, W, H * 0.1], { fill: 'dark', name: 'Eğik kesim' }),
        K.head('{baslik}', [W * 0.06, H * 0.4, W * 0.88, H * 0.08], { size: 76, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        [1, 2, 3, 4].map(i => {
          const x = W * 0.05 + ((i - 1) % 2) * (gw + W * 0.04), y = y0 + Math.floor((i - 1) / 2) * (gh + H * 0.015);
          return [K.lk.panel(k.rect([x, y, gw, gh], { fill: 'light@0.08', radius: 16 * u, name: i + '. kutu' })),
            K.icon(L[i - 1][1], [x + W * 0.02, y + gh * 0.22, gh * 0.56, gh * 0.56], { name: i + '. ikon' }),
            K.plain(L[i - 1][0], [x + W * 0.04 + gh * 0.56, y + gh * 0.08, gw - W * 0.06 - gh * 0.56, gh * 0.36], { size: 18, align: 'left', color: 'light@0.7', upper: true, tr: 60, name: i + '. etiket' }),
            K.plain(`{b${i}}`, [x + W * 0.04 + gh * 0.56, y + gh * 0.44, gw - W * 0.06 - gh * 0.56, gh * 0.46], { font: 'heading', w: 800, size: 28, align: 'left', key: 'b' + i, name: i + '. bilgi' })];
        }),
        K.head('{fiyat}', [W * 0.05, H * 0.72, W * 0.9, H * 0.09], { size: 90, maxLines: 1, upper: false, color: 'secondary', key: 'fiyat', name: 'Fiyat' }),
        K.person('kisi', [W * 0.05, H * 0.84, d, d], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.08 + d, H * 0.835, W * 0.5, d * 1.05], { align: 'left', size: 30 }),
        k.logo([W * 0.64, H * 0.845, W * 0.31, d * 0.85], 'photo', { align: 'r' }));
    },
  }),

  // 35) Ticari: eğik maskeli fotoğraf, ikon satırı
  T('ko2-ticari', {
    label: 'Ticari / ofis ilanı', desc: 'Eğik kesimli fotoğraf, büyük başlık, dört ikonlu özellik', photos: 1,
    fields: [stilF('Krom'), F('etiket', 'Etiket', 'KİRALIK OFİS'), F('baslik', 'Başlık', 'Plaza katında 220 m²'), F('o1', '1. özellik', 'Asansör'), F('o2', '2. özellik', 'Otopark'), F('o3', '3. özellik', 'Güvenlik'), F('o4', '4. özellik', 'Klima'), F('fiyat', 'Fiyat', '85.000 ₺ / ay'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, ic = ['asansor', 'otopark-kapali', 'guvenlik', 'klima'], cw = W * 0.88 / 4, d = Math.min(W * 0.13, H * 0.08);
      const ph = k.photo('foto1', [0, 0, W, H * 0.5], { mask: 'poly', name: 'Fotoğraf' }); ph.maskPoly = [[0, 0], [1, 0], [1, 0.78], [0, 1]];
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }), ph,
        K.pill('{etiket}', [W * 0.06, H * 0.05, W * 0.34, H * 0.05], { key: 'etiket', size: 24 }),
        K.head('{baslik}', [W * 0.06, H * 0.5, W * 0.88, H * 0.1], { size: 60, maxLines: 2, align: 'left', upper: false, key: 'baslik', name: 'Başlık' }),
        [1, 2, 3, 4].map(i => {
          const x = W * 0.06 + (i - 1) * cw, y = H * 0.62;
          return [K.lk.accent(K.icon(ic[i - 1], [x + cw / 2 - H * 0.03, y, H * 0.06, H * 0.06], { name: i + '. ikon' })),
            K.plain(`{o${i}}`, [x, y + H * 0.07, cw, H * 0.04], { size: 22, w: 700, key: 'o' + i, name: i + '. özellik' })];
        }),
        K.head('{fiyat}', [W * 0.06, H * 0.74, W * 0.88, H * 0.07], { size: 60, maxLines: 1, align: 'left', upper: false, color: 'secondary', key: 'fiyat', name: 'Fiyat' }),
        K.person('kisi', [W * 0.06, H * 0.84, d, d], 'circle', { ring: false }),
        K.plate('kisi', [W * 0.09 + d, H * 0.835, W * 0.5, d * 1.05], { align: 'left', size: 30 }),
        k.logo([W * 0.64, H * 0.845, W * 0.3, d * 0.85], 'photo', { align: 'r' }));
    },
  }),

  // 36) Lüks: ince altın çizgiler, uzun kemer fotoğraf, sade yazı
  T('ko2-luks', {
    label: 'Lüks ilan (zarif kemer)', desc: 'Uzun kemer fotoğraf, ince çizgiler, sade ve zarif yazı', photos: 1,
    fields: [stilF('Altın'), F('ust', 'Üst satır', 'Özel koleksiyon'), F('baslik', 'Başlık', 'Bahçeli Taş Köşk'), F('alt', 'Detaylar', '6+2 · 540 m² · 3 dönüm bahçe', { type: 'area' }), F('fiyat', 'Fiyat', 'Fiyat için arayınız'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, aw = W * 0.46, ah = H * 0.66;
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        K.lk.accent(k.rect([W * 0.04, H * 0.03, W * 0.92, H * 0.94], { stroke: 'secondary', sw: 2 * u, name: 'İnce çerçeve' })),
        k.photo('foto1', [W * 0.08, H * 0.08, aw, ah], { mask: 'arch', name: 'Fotoğraf' }),
        K.lk.accent(k.rect([W * 0.08 - 10 * u, H * 0.08 - 10 * u, aw + 20 * u, ah + 20 * u], { stroke: 'secondary', sw: 2 * u, radius: (aw + 20 * u) / 2, name: 'Kemer çizgisi' })),
        K.text('{ust}', [W * 0.58, H * 0.12, W * 0.36, H * 0.04], { size: 22, upper: true, tr: 200, color: 'secondary^dark', align: 'left', key: 'ust', name: 'Üst satır' }),
        K.script('{baslik}', [W * 0.58, H * 0.17, W * 0.36, H * 0.2], { size: 80, maxLines: 3, lh: 1.05, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([W * 0.58, H * 0.39, W * 0.12, 2 * u], { fill: 'secondary', name: 'Ayraç' })),
        K.text('{alt}', [W * 0.58, H * 0.41, W * 0.36, H * 0.12], { size: 24, w: 500, maxLines: 4, align: 'left', key: 'alt', name: 'Detaylar' }),
        K.plain('{fiyat}', [W * 0.58, H * 0.55, W * 0.36, H * 0.08], { font: 'heading', w: 700, size: 30, maxLines: 2, align: 'left', color: 'secondary', key: 'fiyat', name: 'Fiyat' }),
        K.plain('{kisi}', [W * 0.08, H * 0.78, W * 0.5, H * 0.05], { font: 'heading', w: 700, size: 32, align: 'left', name: 'Ad soyad' }),
        K.plain('{kisi.telefon|telefon}', [W * 0.08, H * 0.83, W * 0.5, H * 0.04], { size: 24, align: 'left', color: 'light@0.8', name: 'Telefon' }),
        k.logo([W * 0.6, H * 0.78, W * 0.32, H * 0.09], 'photo', { align: 'r' }));
    },
  }),

  // 37) Tanışalım: kişi büyük, yanında üç kısa bilgi
  T('ko2-tanisalim', {
    label: 'Danışmanınızla tanışın', desc: 'Kesik kişi, üç kısa bilgi kartı, el yazısı selam', cutout: true,
    fields: [stilF('Cam'), F('ust', 'El yazısı', 'Merhaba!'), F('baslik', 'Başlık', 'TANIŞALIM'), F('b1', '1. bilgi', '12 yıllık deneyim'), F('b2', '2. bilgi', '{yer} uzmanı'), F('b3', '3. bilgi', '300+ işlem'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bt = K.bandTop, ic = ['yildiz', 'konum', 'onay'];
      return out(K.bg('spot', { x: 0.3, y: 0.45 }),
        K.script('{ust}', [W * 0.05, H * 0.03, W * 0.5, H * 0.08], { size: 80, align: 'left', key: 'ust', name: 'El yazısı' }),
        K.head('{baslik}', [W * 0.05, H * 0.1, W * 0.6, H * 0.1], { size: 110, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.person('kisi', [W * -0.04, H * 0.2, W * 0.6, bt - H * 0.2]),
        [1, 2, 3].map(i => {
          const y = H * 0.25 + (i - 1) * H * 0.13;
          return [K.lk.panel(k.rect([W * 0.56, y, W * 0.4, H * 0.11], { fill: 'light@0.12', radius: 20 * u, name: i + '. kart' })),
            K.icon(ic[i - 1], [W * 0.58, y + H * 0.03, H * 0.05, H * 0.05], { name: i + '. ikon' }),
            K.plain(`{b${i}}`, [W * 0.6 + H * 0.05, y, W * 0.34 - H * 0.05, H * 0.11], { font: 'heading', w: 700, size: 26, maxLines: 2, align: 'left', key: 'b' + i, name: i + '. bilgi' })];
        }),
        K.plate('kisi', [W * 0.56, H * 0.65, W * 0.4, H * 0.09], { align: 'left', size: 34 }),
        K.foot('band'));
    },
  }),

  // 38) İkili diyalog: iki kişi, karşılıklı konuşma balonları
  T('ko2-diyalog', {
    label: 'İkili sohbet (balonlar)', desc: 'İki daire fotoğraf, karşılıklı konuşma balonları',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'SIK SORULAN SORU'), F('soru', 'Soru', 'Tapu masrafını kim öder?', { type: 'area' }), F('cevap', 'Cevap', 'Tapu harcı kanunen alıcı ve satıcı arasında yarı yarıya paylaşılır.', { type: 'area' }), ...people(2)],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.18, H * 0.11);
      const bubble = (x, y, w, h, b, key, nm, fill, tail) => [
        K.lk.panel(k.rect([x, y, w, h], { fill, radius: 30 * u, name: nm + ' balonu' })),
        k.poly(tail === 'l' ? [[1, 0], [0, 0.5], [1, 1]] : [[0, 0], [1, 0.5], [0, 1]], [tail === 'l' ? x - W * 0.04 : x + w, y + h * 0.3, W * 0.04, h * 0.3], { fill, name: nm + ' kuyruğu' }),
        K.text(b, [x + w * 0.07, y + h * 0.1, w * 0.86, h * 0.8], { size: 36, w: 600, maxLines: 5, lh: 1.25, align: 'left', key, name: nm })];
      return out(K.bg('grad', { angle: 150 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.08], { size: 72, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.person('kisi2', [W * 0.06, H * 0.18, d, d], 'circle', { name: '2. kişi fotoğrafı' }),
        bubble(W * 0.1 + d + W * 0.04, H * 0.17, W * 0.8 - d - W * 0.04, H * 0.18, '{soru}', 'soru', 'Soru', 'light@0.14', 'l'),
        K.person('kisi', [W * 0.94 - d, H * 0.44, d, d], 'circle', { name: '1. kişi fotoğrafı' }),
        bubble(W * 0.06, H * 0.4, W * 0.84 - d - W * 0.04, H * 0.26, '{cevap}', 'cevap', 'Cevap', 'primary@0.85', 'r'),
        K.plain('{kisi2}', [W * 0.03, H * 0.19 + d, d + W * 0.06, H * 0.035], { font: 'heading', w: 700, size: 18, maxLines: 1, name: '2. kişi adı' }),
        K.plain('{kisi}', [W * 0.91 - d, H * 0.45 + d, d + W * 0.06, H * 0.035], { font: 'heading', w: 700, size: 18, maxLines: 1, name: '1. kişi adı' }),
        K.plate('kisi', [W * 0.1, H * 0.71, W * 0.8, H * 0.08], { size: 36 }),
        K.foot('split'));
    },
  }),

  // 39) Hizmetler: 2×3 ikon ızgarası, kesik kişi
  T('ko2-hizmetler', {
    label: 'Hizmetlerimiz (6 ikon)', desc: '2×3 ikonlu hizmet ızgarası, kesik danışman', cutout: true,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'HİZMETLERİMİZ'), F('h1', '1. hizmet', 'Satış'), F('h2', '2. hizmet', 'Kiralama'), F('h3', '3. hizmet', 'Değerleme'), F('h4', '4. hizmet', 'Kredi danışmanlığı'), F('h5', '5. hizmet', 'Tapu işlemleri'), F('h6', '6. hizmet', 'Yatırım'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bt = K.bandTop, ic = ['ev', 'anahtar', 'olcu', 'kredi', 'tapu', 'gosterge'], cw = W * 0.27, ch = H * 0.15;
      return out(K.bg('split', { vertical: true, at: 0.6, fill: 'secondary@0.2' }),
        K.head('{baslik}', [W * 0.05, H * 0.05, W * 0.6, H * 0.09], { size: 84, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        [1, 2, 3, 4, 5, 6].map(i => {
          const x = W * 0.05 + ((i - 1) % 2) * (cw + W * 0.02), y = H * 0.17 + Math.floor((i - 1) / 2) * (ch + H * 0.02);
          return [K.lk.panel(k.rect([x, y, cw, ch], { fill: 'light@0.08', radius: 20 * u, name: i + '. hizmet kutusu' })),
            K.lk.accent(K.icon(ic[i - 1], [x + cw / 2 - ch * 0.22, y + ch * 0.12, ch * 0.44, ch * 0.44], { name: i + '. ikon' })),
            K.plain(`{h${i}}`, [x + 6 * u, y + ch * 0.6, cw - 12 * u, ch * 0.34], { font: 'heading', w: 700, size: 24, maxLines: 2, key: 'h' + i, name: i + '. hizmet' })];
        }),
        K.person('kisi', [W * 0.56, H * 0.14, W * 0.46, bt - H * 0.14]),
        K.plate('kisi', [W * 0.58, bt - H * 0.11, W * 0.4, H * 0.09], { band: 'dark@0.8', radius: 16 * ctx.u, size: 32 }),
        K.foot('band'));
    },
  }),

  // 40) İletişim kartı: ikonlu satırlar, daire kişi, harita iğnesi
  T('ko2-iletisim', {
    label: 'İletişim kartı (ikonlu satırlar)', desc: 'Telefon, WhatsApp, Instagram, adres satırları, daire fotoğraf',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'BİZE ULAŞIN'), F('alt', 'Alt satır', 'Size bir telefon kadar yakınız'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.28, H * 0.18), rows = [['ahize', '{kisi.telefon|telefon}'], ['mesaj', '{whatsapp|telefon}'], ['kure', '{web|instagram}'], ['konum', '{adres|yer}']];
      return out(K.bg('spot', { y: 0.2 }), K.bg('stripes').slice(1),
        K.person('kisi', [(W - d) / 2, H * 0.05, d, d], 'circle'),
        K.head('{baslik}', [W * 0.06, H * 0.08 + d, W * 0.88, H * 0.08], { size: 84, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.script('{alt}', [W * 0.06, H * 0.16 + d, W * 0.88, H * 0.06], { size: 48, key: 'alt', name: 'Alt satır' }),
        rows.map(([ic, b], i) => {
          const y = H * 0.24 + d + i * H * 0.085;
          return [K.lk.panel(k.rect([W * 0.08, y, W * 0.84, H * 0.07], { fill: 'light@0.1', radius: H * 0.035, name: (i + 1) + '. satır zemini' })),
            K.lk.accent(k.ellipse([W * 0.09, y + H * 0.008, H * 0.054, H * 0.054], { fill: 'secondary', name: (i + 1) + '. ikon dairesi' })),
            K.icon(ic, [W * 0.09 + H * 0.012, y + H * 0.02, H * 0.03, H * 0.03], { fill: 'on:secondary', name: (i + 1) + '. ikon' }),
            K.plain(b, [W * 0.12 + H * 0.06, y, W * 0.78 - H * 0.06, H * 0.07], { size: 28, w: 700, maxLines: 2, align: 'left', name: (i + 1) + '. bilgi' })];
        }),
        K.foot('center', { h: 56 }));
    },
  }),
];
