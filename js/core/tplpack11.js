// Şablon paketi 11 (0.50): 40 yeni düzen, "Dikkat çekici" grubunda (5. parti). İlan çeşitleri (dergi kapağı, konum
// avantajları, oda bilgisi, fiyat düştü, acil satılık, değer grafiği, kredi hesabı), klinik, kuaför, oto servis, spor
// programı, kurs kaydı, geri sayım, özel günler, canlı yayın, video turu, ekip kutlamaları…
import { kit, SIZES, stilF, personF } from './tplkit.js';
import { makeFx } from './effects.js';

const T = (id, o) => ({ id, group: 'dikkat', sizes: SIZES, sectors: ['*'], photos: 0, ...o });
const F = (key, label, def, more = {}) => ({ key, label, def, ...more });
const people = n => Array.from({ length: n }, (_, i) => personF(i ? 'kisi' + (i + 1) : 'kisi', (i + 1) + '. kişi'));
const slot = i => (i ? 'kisi' + (i + 1) : 'kisi');
const out = (...a) => ({ bg: 'dark', layers: a.flat(5).filter(Boolean) });
const num = (v, d) => { const n = parseFloat(String(v ?? '').replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : d; };
const signRow = (K, k, W, H, y, d) => [K.person('kisi', [W * 0.06, y, d, d], 'circle', { ring: false }), K.plate('kisi', [W * 0.09 + d, y - d * 0.025, W * 0.5, d * 1.05], { align: 'left', size: 30 }), k.logo([W * 0.64, y + d * 0.05, W * 0.3, d * 0.85], 'photo', { align: 'r' })];
const rotAll = (rot, ...ls) => ls.flat(3).filter(Boolean).map(L => { L.rot = rot; return L; });

export const PACK11 = [
  // 1) Dergi kapağı
  T('ko5-dergi-kapak', {
    label: 'Dergi kapağı (ilan)', desc: 'Boydan fotoğraf, üstte dev dergi adı, solda kapak satırları, köşede fiyat', photos: 1,
    fields: [stilF('Krom'), F('dergi', 'Dergi adı', 'EVİM'), F('sayi', 'Sayı', 'Ocak 2027 · Özel sayı'), F('baslik', 'Kapak başlığı', 'Bahçeli Müstakil'), F('liste', 'Kapak satırları', '4+1 · 220 m²\nŞömineli salon\nYeni yapı', { type: 'area' }), F('fiyat', 'Fiyat', '7.250.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx;
      return out(K.bg('photo', { from: 0.5 }), k.rect([0, 0, W, H * 0.3], { fill: 'dark@0.55', fill2: 'dark@0', angle: 180, name: 'Üst geçiş' }),
        K.head('{dergi}', [W * 0.03, H * 0.01, W * 0.94, H * 0.2], { size: 300, maxLines: 1, tr: 40, key: 'dergi', name: 'Dergi adı' }),
        K.text('{sayi}', [W * 0.05, H * 0.2, W * 0.9, H * 0.035], { size: 24, upper: true, tr: 200, align: 'left', key: 'sayi', name: 'Sayı' }),
        K.lk.accent(k.rect([W * 0.05, H * 0.56, W * 0.012, H * 0.2], { fill: 'secondary', name: 'Satır çizgisi' })),
        K.head('{baslik}', [W * 0.08, H * 0.55, W * 0.6, H * 0.1], { size: 64, maxLines: 2, upper: false, align: 'left', key: 'baslik', name: 'Kapak başlığı' }),
        K.plain('{liste:satir}', [W * 0.08, H * 0.66, W * 0.5, H * 0.12], { size: 28, w: 700, maxLines: 3, lh: 1.4, align: 'left', key: 'liste', name: 'Kapak satırları' }),
        K.lk.accent(k.star([W * 0.66, H * 0.6, W * 0.3, W * 0.3], { fill: 'secondary', points: 14, name: 'Fiyat rozeti' })),
        K.plain('{fiyat}', [W * 0.68, H * 0.6 + W * 0.1, W * 0.26, W * 0.1], { font: 'heading', w: 900, size: 34, maxLines: 2, color: 'on:secondary', key: 'fiyat', name: 'Fiyat' }),
        K.foot('band', { h: 56 }));
    },
  }),

  // 2) İç içe döndürülmüş kareler, ortada fotoğraf
  T('ko5-ic-ice-kare', {
    label: 'İlan (iç içe kareler)', desc: 'Ortada kare fotoğraf, arkasında döndürülmüş iki çerçeve, altta başlık ve fiyat', photos: 1,
    fields: [stilF('Neon'), F('etiket', 'Etiket', 'SATILIK DAİRE'), F('baslik', 'Başlık', 'Site içinde 3+1'), F('fiyat', 'Fiyat', '4.100.000 ₺'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.56, H * 0.38), x = (W - d) / 2, y = H * 0.14, dd = Math.min(W * 0.13, H * 0.08);
      const f1 = K.lk.accent(k.rect([x - d * 0.08, y - d * 0.08, d * 1.16, d * 1.16], { stroke: 'secondary', sw: 5 * u, name: '1. çerçeve' })); f1.rot = 8;
      const f2 = k.rect([x - d * 0.16, y - d * 0.16, d * 1.32, d * 1.32], { stroke: 'light@0.3', sw: 3 * u, name: '2. çerçeve' }); f2.rot = -6;
      return out(K.bg('spot', { y: 0.32 }), f2, f1,
        k.photo('foto1', [x, y, d, d], { name: 'Fotoğraf' }),
        K.pill('{etiket}', [W * 0.28, y - d * 0.16 - H * 0.06, W * 0.44, H * 0.05], { key: 'etiket', size: 24 }),
        K.head('{baslik}', [W * 0.06, y + d * 1.2, W * 0.88, H * 0.08], { size: 64, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        K.head('{fiyat}', [W * 0.06, y + d * 1.2 + H * 0.08, W * 0.88, H * 0.08], { size: 70, maxLines: 1, upper: false, color: 'secondary', key: 'fiyat', name: 'Fiyat' }),
        signRow(K, k, W, H, H * 0.84, dd));
    },
  }),

  // 3) Beş neden: dev numaralı liste
  T('ko5-bes-neden', {
    label: '5 neden (numaralı liste)', desc: 'Solda dev numaralar, sağda beş kısa madde, ince ayraçlar',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'BU EVİ ALMANIZ İÇİN 5 NEDEN'), F('liste', 'Maddeler', 'Okula 3 dakika\nDoğalgaz ve asansör\nGüney cephe, bol ışık\nKapalı otopark\nTapusu hazır', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, y0 = H * 0.24, rh = H * 0.11;
      return out(K.bg('rays', { y: 0.55, n: 14 }),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.88, H * 0.17], { size: 80, maxLines: 2, align: 'center', key: 'baslik', name: 'Başlık' }),
        [0, 1, 2, 3, 4].map(i => {
          const y = y0 + i * rh;
          const R = i % 2 === 1, nx = R ? W * 0.74 : W * 0.04, tx = R ? W * 0.06 : W * 0.28;
          return [K.head(String(i + 1), [nx, y, W * 0.2, rh], { size: 140, maxLines: 1, color: 'secondary', name: (i + 1) + '. numara' }),
            K.lk.panel(k.rect([tx, y + rh * 0.12, W * 0.66, rh * 0.76], { fill: 'light@0.07', radius: rh * 0.38, name: (i + 1) + '. kutu' })),
            K.plain(`{liste:satir${i}}`, [tx + W * 0.04, y, W * 0.58, rh], { size: 32, w: 700, maxLines: 2, lh: 1.1, align: R ? 'right' : 'left', key: i ? undefined : 'liste', name: (i + 1) + '. madde' })];
        }),
        K.foot('split'));
    },
  }),

  // 4) Konum avantajları: dakika rozetleri
  T('ko5-konum-avantaj', {
    label: 'Konum avantajları (dakika)', desc: 'Ortada konum iğnesi, çevresinde dört yer: ikon ve kaç dakika', photos: 1,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'HER ŞEY YAKININIZDA'),
      F('y1', '1. yer', 'Okul'), F('d1', '1. süre', '3 dk'), F('y2', '2. yer', 'Market'), F('d2', '2. süre', '2 dk'), F('y3', '3. yer', 'Hastane'), F('d3', '3. süre', '8 dk'), F('y4', '4. yer', 'Otobüs'), F('d4', '4. süre', '1 dk')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cy = H * 0.47, R = Math.min(W * 0.33, H * 0.22), s = Math.min(W * 0.2, H * 0.12), ic = ['okul', 'market', 'hastane', 'otobus'];
      const pos = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
      return out(K.bg('photo', { from: 0 }), k.rect([0, 0, W, H], { fill: 'dark@0.6', name: 'Karartma' }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 80, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        k.ellipse([W / 2 - R, cy - R, R * 2, R * 2], { stroke: 'light@0.3', sw: 3 * u, name: 'Mesafe halkası' }),
        K.lk.accent(K.icon('konum', [W / 2 - s * 0.6, cy - s * 0.7, s * 1.2, s * 1.2], { name: 'Konum' })),
        pos.map(([px, py], i) => {
          const cx = W / 2 + px * R * 0.98, yy = cy + py * R * 0.75;
          return [K.lk.panel(k.rect([cx - s * 0.85, yy - s * 0.75, s * 1.7, s * 1.5], { fill: 'dark@0.7', radius: 22 * u, name: (i + 1) + '. kutu' })),
            K.icon(ic[i], [cx - s * 0.25, yy - s * 0.65, s * 0.5, s * 0.5], { name: (i + 1) + '. ikon' }),
            K.plain(`{d${i + 1}}`, [cx - s * 0.8, yy - s * 0.12, s * 1.6, s * 0.4], { font: 'heading', w: 900, size: 40, key: 'd' + (i + 1), name: (i + 1) + '. süre' }),
            K.plain(`{y${i + 1}}`, [cx - s * 0.8, yy + s * 0.28, s * 1.6, s * 0.3], { size: 24, w: 600, key: 'y' + (i + 1), name: (i + 1) + '. yer' })];
        }),
        K.foot('band', { h: 56 }));
    },
  }),

  // 5) Oda bilgisi ızgarası (fotoğraf üstte)
  T('ko5-oda-bilgi', {
    label: 'İlan bilgi ızgarası (6 kutu)', desc: 'Üstte fotoğraf, altta altı ikonlu bilgi kutusu, fiyat şeridi', photos: 1,
    fields: [stilF('Krom'), F('fiyat', 'Fiyat', '3.650.000 ₺'), F('b1', 'Oda', '3+1'), F('b2', 'Alan', '135 m²'), F('b3', 'Banyo', '2 banyo'), F('b4', 'Kat', '4. kat'), F('b5', 'Otopark', 'Kapalı otopark'), F('b6', 'Isınma', 'Doğalgaz')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, ph = H * 0.42, cw = W * 0.29, ch = H * 0.11, g = W * 0.025, x0 = (W - 3 * cw - 2 * g) / 2, ic = ['yatak', 'olcu', 'banyo', 'merdiven', 'otopark', 'dogalgaz'];
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        k.photo('foto1', [0, 0, W, ph], { name: 'Fotoğraf' }),
        K.lk.accent(k.rect([W * 0.3, ph - H * 0.035, W * 0.7, H * 0.07], { fill: 'secondary', name: 'Fiyat şeridi' })),
        K.plain('{fiyat}', [W * 0.32, ph - H * 0.035, W * 0.64, H * 0.07], { font: 'heading', w: 900, size: 48, align: 'right', color: 'on:secondary', key: 'fiyat', name: 'Fiyat' }),
        [1, 2, 3, 4, 5, 6].map(i => {
          const x = x0 + ((i - 1) % 3) * (cw + g), y = ph + H * 0.07 + Math.floor((i - 1) / 3) * (ch + g);
          return [K.lk.panel(k.rect([x, y, cw, ch], { fill: 'light@0.07', radius: 18 * u, name: i + '. kutu' })),
            K.icon(ic[i - 1], [x + cw * 0.08, y + ch * 0.22, ch * 0.56, ch * 0.56], { name: i + '. ikon' }),
            K.plain(`{b${i}}`, [x + cw * 0.12 + ch * 0.56, y, cw * 0.84 - ch * 0.56, ch], { size: 26, w: 700, maxLines: 2, lh: 1.05, align: 'left', key: 'b' + i, name: i + '. bilgi' })];
        }),
        K.foot('split'));
    },
  }),

  // 6) Fiyat düştü: dev aşağı ok
  T('ko5-fiyat-ok', {
    label: 'Fiyat düştü (aşağı ok)', desc: 'Eski fiyat üstü çizili, dev aşağı ok, yeni fiyat, küçük fotoğraf', photos: 1,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'FİYAT DÜŞTÜ'), F('eski', 'Eski fiyat', '5.200.000 ₺'), F('fiyat', 'Yeni fiyat', '4.750.000 ₺'), F('alt', 'Detaylar', '3+1 · 140 m² · {yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, aw = W * 0.3, ay = H * 0.33;
      return out(K.bg('split', { vertical: true, at: 0.55 }),
        k.photo('foto1', [W * 0.55, 0, W * 0.45, H], { name: 'Fotoğraf' }),
        K.head('{baslik}', [W * 0.05, H * 0.05, W * 0.48, H * 0.16], { size: 90, maxLines: 2, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.plain('{eski}', [W * 0.05, H * 0.24, W * 0.46, H * 0.06], { size: 38, w: 700, color: 'light@0.6', align: 'left', key: 'eski', name: 'Eski fiyat' }),
        k.line(W * 0.05, H * 0.27, W * 0.3, { color: 'secondary', width: 5 * u, strikeOf: 'eski', name: 'Üstü çizili' }),
        K.lk.accent(k.poly([[0.3, 0], [0.7, 0], [0.7, 0.55], [1, 0.55], [0.5, 1], [0, 0.55], [0.3, 0.55]], [W * 0.12, ay, aw, aw * 1.1], { fill: 'secondary', name: 'Aşağı ok' })),
        K.head('{fiyat}', [W * 0.04, ay + aw * 1.15, W * 0.5, H * 0.1], { size: 70, maxLines: 1, upper: false, align: 'left', key: 'fiyat', name: 'Yeni fiyat' }),
        K.text('{alt}', [W * 0.05, ay + aw * 1.15 + H * 0.1, W * 0.48, H * 0.05], { size: 26, maxLines: 2, align: 'left', key: 'alt', name: 'Detaylar' }),
        k.logo([W * 0.05, H * 0.87, W * 0.34, H * 0.08], 'photo', { align: 'l' }));
    },
  }),

  // 7) Kiralık: dev anahtar
  T('ko5-kiralik-anahtar', {
    label: 'Kiralık (dev anahtar)', desc: 'Çapraz dev anahtar ikonu, kiralık etiketi, kira bedeli ve depozito',
    fields: [stilF('Altın'), F('etiket', 'Etiket', 'KİRALIK'), F('baslik', 'Başlık', 'Eşyalı 1+1 daire'), F('kira', 'Kira', '18.000 ₺ / ay'), F('alt', 'Detaylar', '2 depozito · Aidat dahil')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, s = Math.min(W * 0.62, H * 0.4);
      const key = K.lk.accent(K.icon('anahtar', [(W - s) / 2, H * 0.06, s, s], { name: 'Anahtar' })); key.rot = -35;
      return out(K.bg('rays', { y: 0.25 }), key,
        K.head('{etiket}', [W * 0.04, H * 0.06 + s, W * 0.92, H * 0.13], { size: 170, maxLines: 1, tr: 80, key: 'etiket', name: 'Etiket' }),
        K.text('{baslik}', [W * 0.06, H * 0.2 + s, W * 0.88, H * 0.06], { size: 40, w: 700, key: 'baslik', name: 'Başlık' }),
        K.pill('{kira}', [W * 0.18, H * 0.28 + s, W * 0.64, H * 0.07], { key: 'kira', size: 40, upper: false }),
        K.text('{alt}', [W * 0.08, H * 0.37 + s, W * 0.84, H * 0.045], { size: 28, key: 'alt', name: 'Detaylar' }),
        K.foot('split'));
    },
  }),

  // 8) Acil satılık: uyarı şeritleri
  T('ko5-acil-satilik', {
    label: 'Acil satılık (uyarı şeridi)', desc: 'Üstte ve altta sarı-siyah şerit, ACİL damgası, fotoğraf, fiyat', photos: 1,
    fields: [stilF('3D'), F('damga', 'Damga', 'ACİL'), F('baslik', 'Başlık', 'SAHİBİNDEN ACİL SATILIK'), F('fiyat', 'Fiyat', '2.990.000 ₺'), F('alt', 'Detaylar', '2+1 · 90 m² · Pazarlık payı var')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, sh = H * 0.05, stripes = [];
      for (const yy of [0, H - sh]) { stripes.push(k.rect([0, yy, W, sh], { fill: '#f2c200', name: 'Şerit' })); for (let i = -1; i < 14; i++) { const r = k.rect([i * W * 0.09, yy - sh * 0.4, W * 0.04, sh * 1.8], { fill: '#111111', name: 'Şerit çizgisi' }); r.rot = 35; r.roles.fill = null; stripes.push(r); } }
      stripes.forEach(r => { if (r.roles) r.roles.fill = null; });
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        k.photo('foto1', [0, sh, W, H * 0.5], { name: 'Fotoğraf' }),
        K.stamp('{damga}', [W * 0.52, H * 0.4, W * 0.42, H * 0.12], -12),
        K.head('{baslik}', [W * 0.06, H * 0.58, W * 0.88, H * 0.12], { size: 70, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        K.head('{fiyat}', [W * 0.06, H * 0.7, W * 0.88, H * 0.09], { size: 90, maxLines: 1, upper: false, color: 'secondary', key: 'fiyat', name: 'Fiyat' }),
        K.text('{alt}', [W * 0.06, H * 0.79, W * 0.88, H * 0.04], { size: 26, key: 'alt', name: 'Detaylar' }),
        K.foot('split', { y: H - sh - H * 0.09, h: 60 }), stripes);
    },
  }),

  // 9) Değer artışı: yükselen çubuk grafik
  T('ko5-deger-grafik', {
    label: 'Değer artışı (çubuk grafik)', desc: 'Beş yıllık yükselen çubuklar, son çubukta yüzde, yatırım mesajı',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'BÖLGEDE DEĞER ARTIŞI'), F('yillar', 'Yıllar', '2022\n2023\n2024\n2025\n2026', { type: 'area' }), F('artis', 'Artış', '%180'), F('alt', 'Mesaj', 'Doğru yatırımı birlikte bulalım')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, base = H * 0.72, bw = W * 0.12, g = W * 0.05, x0 = (W - 5 * bw - 4 * g) / 2, hs = [0.18, 0.26, 0.34, 0.44, 0.58];
      return out(K.bg('grad', { angle: 200 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.12], { size: 80, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        k.rect([W * 0.06, base, W * 0.88, 3 * u], { fill: 'light@0.4', name: 'Taban çizgisi' }),
        hs.map((h, i) => {
          const x = x0 + i * (bw + g), bh = H * h * 0.72;
          return [i === 4 ? K.lk.accent(k.rect([x, base - bh, bw, bh], { fill: 'secondary', radius: 10 * u, name: (i + 1) + '. çubuk' })) : k.rect([x, base - bh, bw, bh], { fill: 'light@' + (0.15 + i * 0.08).toFixed(2), radius: 10 * u, name: (i + 1) + '. çubuk' }),
            K.plain(`{yillar:satir${i}}`, [x - g / 2, base + H * 0.01, bw + g, H * 0.04], { size: 22, w: 700, key: i ? undefined : 'yillar', name: (i + 1) + '. yıl' })];
        }),
        K.head('{artis}', [x0 + 4 * (bw + g) + bw - W * 0.4, base - H * 0.58 * 0.72 - H * 0.085, W * 0.4, H * 0.075], { size: 80, maxLines: 1, upper: false, color: 'secondary', key: 'artis', name: 'Artış' }),
        K.script('{alt}', [W * 0.06, base + H * 0.06, W * 0.88, H * 0.07], { size: 56, key: 'alt', name: 'Mesaj' }),
        K.foot('split'));
    },
  }),

  // 10) Kredi hesabı: hesap makinesi ekranı
  T('ko5-kredi-hesap', {
    label: 'Kredi ile alın (aylık taksit)', desc: 'Hesap makinesi görünümünde ekran: peşinat, vade ve aylık taksit',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'BU EV KREDİYE UYGUN'), F('pesinat', 'Peşinat', '1.200.000 ₺'), F('vade', 'Vade', '120 ay'), F('taksit', 'Aylık', '38.500 ₺'), F('not', 'Not', 'Taksit tutarı örnektir, bankaya göre değişir')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.74, ch = H * 0.56, cx = (W - cw) / 2, cy = H * 0.2, bw = (cw * 0.84 - 2 * cw * 0.04) / 3;
      return out(K.bg('spot', { y: 0.45 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.12], { size: 76, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        K.lk.panel(k.rect([cx, cy, cw, ch], { fill: 'light@0.1', radius: 36 * u, name: 'Hesap makinesi' })),
        k.rect([cx + cw * 0.08, cy + ch * 0.06, cw * 0.84, ch * 0.3], { fill: 'dark@0.75', radius: 20 * u, name: 'Ekran' }),
        K.plain('AYLIK', [cx + cw * 0.1, cy + ch * 0.08, cw * 0.8, ch * 0.07], { size: 22, w: 800, tr: 200, align: 'right', color: 'light@0.6', name: 'Ekran etiketi' }),
        K.lk.head(K.plain('{taksit}', [cx + cw * 0.1, cy + ch * 0.15, cw * 0.8, ch * 0.18], { font: 'heading', w: 900, size: 80, align: 'right', color: 'secondary^dark', key: 'taksit', name: 'Aylık taksit' })),
        [['PEŞİNAT', 'pesinat'], ['VADE', 'vade']].map(([lb, key], i) => {
          const y = cy + ch * (0.42 + i * 0.16);
          return [k.rect([cx + cw * 0.08, y, cw * 0.84, ch * 0.13], { fill: 'light@0.08', radius: 16 * u, name: lb + ' satırı' }),
            K.plain(lb, [cx + cw * 0.12, y, cw * 0.36, ch * 0.13], { size: 22, w: 800, tr: 120, align: 'left', color: 'light@0.7', name: lb }),
            K.plain(`{${key}}`, [cx + cw * 0.46, y, cw * 0.42, ch * 0.13], { font: 'heading', size: 36, w: 800, align: 'right', key, name: lb + ' değeri' })];
        }),
        [0, 1, 2].map(i => K.lk.accent(k.rect([cx + cw * 0.08 + i * (bw + cw * 0.04), cy + ch * 0.78, bw, ch * 0.14], { fill: i === 2 ? 'secondary' : 'light@0.15', radius: 14 * u, name: 'Tuş' }))),
        K.plain('=', [cx + cw * 0.08 + 2 * (bw + cw * 0.04), cy + ch * 0.78, bw, ch * 0.14], { font: 'heading', w: 900, size: 50, color: 'on:secondary', name: 'Eşittir' }),
        K.text('{not}', [W * 0.08, cy + ch + H * 0.02, W * 0.84, H * 0.04], { size: 20, w: 500, color: 'light@0.7', key: 'not', name: 'Not' }),
        K.foot('split'));
    },
  }),

  // 11) Soru-cevap balonları
  T('ko5-mesaj-balon', {
    label: 'Soru cevap (mesaj balonları)', desc: 'Sağda soru, solda cevap balonları; sohbet gibi, danışman fotoğrafıyla',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'EN ÇOK SORULAN'), F('s1', '1. soru', 'Evimin değerini nasıl öğrenirim?'), F('c1', '1. cevap', 'Ücretsiz ekspertiz için bize yazmanız yeterli.'), F('s2', '2. soru', 'Satış ne kadar sürer?'), F('c2', '2. cevap', 'Doğru fiyatla ortalama 30–45 gün.'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = W * 0.66, bh = H * 0.1, d = Math.min(W * 0.1, H * 0.065);
      const bub = (i, right, y, key) => [
        right ? K.lk.accent(k.rect([W * 0.94 - bw, y, bw, bh], { fill: 'secondary', radius: 30 * u, name: i + ' balon' })) : K.lk.panel(k.rect([W * 0.08 + d, y, bw, bh], { fill: 'light', radius: 30 * u, name: i + ' balon' })),
        K.plain(`{${key}}`, [right ? W * 0.94 - bw + bw * 0.06 : W * 0.08 + d + bw * 0.06, y, bw * 0.88, bh], { size: 28, w: 600, maxLines: 2, lh: 1.15, align: 'left', color: right ? 'on:secondary' : 'on:light', key, name: i }),
        right ? null : K.person('kisi', [W * 0.05, y + bh - d, d, d], 'circle', { ring: false })];
      return out(K.bg('grad', { angle: 160 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 90, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        bub('1. soru', true, H * 0.2, 's1'), bub('1. cevap', false, H * 0.33, 'c1'), bub('2. soru', true, H * 0.48, 's2'), bub('2. cevap', false, H * 0.61, 'c2'),
        K.foot('split'));
    },
  }),

  // 12) Kuaför: daire fotoğraf + noktalı fiyat listesi
  T('ko5-kuafor-liste', {
    label: 'Kuaför / güzellik fiyat listesi', desc: 'Üstte daire fotoğraf ve makas, altta noktalı çizgili hizmet ve fiyat listesi', photos: 1,
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'Fiyat listemiz'), F('menu', 'Hizmetler (ad - fiyat)', 'Saç kesimi - 350\nFön - 200\nBoya - 900\nManikür - 300\nKaş - 150', { type: 'area' }), F('not', 'Not', 'Randevu ile çalışıyoruz: {telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.4, H * 0.24), y0 = H * 0.12 + d + H * 0.1, rh = H * 0.075;
      return out(K.bg('spot', { y: 0.18 }),
        K.lk.accent(k.ellipse([(W - d) / 2 - 10 * u, H * 0.05 - 10 * u, d + 20 * u, d + 20 * u], { stroke: 'secondary', sw: 4 * u, name: 'Halka' })),
        k.photo('foto1', [(W - d) / 2, H * 0.05, d, d], { radius: d / 2, name: 'Fotoğraf' }),
        K.lk.accent(K.icon('makas', [(W + d) / 2 - d * 0.2, H * 0.05 + d * 0.7, d * 0.36, d * 0.36], { name: 'Makas' })),
        K.script('{baslik}', [W * 0.06, H * 0.06 + d, W * 0.88, H * 0.09], { size: 80, key: 'baslik', name: 'Başlık' }),
        [0, 1, 2, 3, 4].map(i => {
          const y = y0 + i * rh, dots = [];
          for (let j = 0; j < 14; j++) dots.push(k.ellipse([W * 0.42 + j * W * 0.018, y + rh * 0.55, 4 * u, 4 * u], { fill: 'light@0.4', name: 'Nokta' }));
          return [K.plain(`{menu:ad${i}}`, [W * 0.1, y, W * 0.4, rh], { size: 30, w: 700, align: 'left', key: i ? undefined : 'menu', name: (i + 1) + '. hizmet' }), dots,
            K.plain(`{menu:fiyat${i}}`, [W * 0.68, y, W * 0.22, rh], { font: 'heading', size: 32, w: 900, align: 'right', color: 'secondary^dark', name: (i + 1) + '. fiyat' })];
        }),
        K.text('{not}', [W * 0.08, y0 + 5 * rh + H * 0.015, W * 0.84, H * 0.04], { size: 24, key: 'not', name: 'Not' }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 13) Oto servis: araba, kontrol listesi, indirim rozeti
  T('ko5-oto-bakim', {
    label: 'Oto servis bakım kampanyası', desc: 'Araba ikonu, dönen indirim rozeti, dört kontrol maddesi', photos: 1,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'KIŞ BAKIMI'), F('indirim', 'İndirim', '%25'), F('liste', 'Kontroller', 'Antifriz kontrolü\nAkü testi\nLastik değişimi\nFren kontrolü', { type: 'area' }), F('cta', 'Çağrı', 'Randevu: {telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, r = Math.min(W * 0.3, H * 0.2);
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        k.photo('foto1', [0, 0, W, H * 0.42], { name: 'Fotoğraf' }),
        k.poly([[0, 0.6], [1, 0], [1, 1], [0, 1]], [0, H * 0.32, W, H * 0.11], { fill: 'dark', name: 'Eğik kesim' }),
        K.lk.accent(k.star([W * 0.68, H * 0.28, r, r], { fill: 'secondary', points: 18, name: 'İndirim rozeti' })),
        K.plain('{indirim}', [W * 0.68, H * 0.28 + r * 0.3, r, r * 0.4], { font: 'heading', w: 900, size: 64, color: 'on:secondary', key: 'indirim', name: 'İndirim' }),
        K.lk.accent(K.icon('araba', [W * 0.06, H * 0.45, W * 0.16, W * 0.16], { name: 'Araba' })),
        K.head('{baslik}', [W * 0.25, H * 0.45, W * 0.45, W * 0.16], { size: 84, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        [0, 1, 2, 3].map(i => [K.icon('onay', [W * 0.08, H * 0.58 + i * H * 0.06, H * 0.04, H * 0.04], { name: 'Tik' }),
          K.plain(`{liste:satir${i}}`, [W * 0.1 + H * 0.04, H * 0.575 + i * H * 0.06, W * 0.8, H * 0.05], { size: 30, w: 700, align: 'left', key: i ? undefined : 'liste', name: (i + 1) + '. kontrol' })]),
        K.pill('{cta}', [W * 0.08, H * 0.83, W * 0.56, H * 0.055], { key: 'cta', size: 24, upper: false }),
        k.logo([W * 0.66, H * 0.82, W * 0.28, H * 0.075], 'photo', { align: 'r' }));
    },
  }),

  // 14) Klinik: kemer kişi, artı işareti, çalışma saati
  T('ko5-klinik', {
    label: 'Klinik / sağlık hizmeti', desc: 'Kemer çerçevede uzman, büyük artı işareti, branş ve randevu bilgisi',
    fields: [stilF('Cam'), personF('kisi', 'Uzman'), F('brans', 'Branş', 'Diş Hekimi'), F('baslik', 'Başlık', 'Gülüşünüz bize emanet'), F('saatler', 'Saatler', 'Hafta içi 09.00 – 19.00'), F('cta', 'Çağrı', 'Randevu: {telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.44, ph = H * 0.48, px = W * 0.5, py = H * 0.12, c = W * 0.16;
      return out(K.bg('split', { vertical: true, at: 0.48, fill: 'light@0.06' }),
        K.lk.accent(k.poly([[0.35, 0], [0.65, 0], [0.65, 0.35], [1, 0.35], [1, 0.65], [0.65, 0.65], [0.65, 1], [0.35, 1], [0.35, 0.65], [0, 0.65], [0, 0.35], [0.35, 0.35]], [W * 0.06, H * 0.08, c, c], { fill: 'secondary', name: 'Artı' })),
        K.person('kisi', [px, py, pw, ph], 'arch'),
        K.text('{brans}', [W * 0.06, H * 0.1 + c, W * 0.42, H * 0.05], { size: 30, w: 800, upper: true, tr: 120, align: 'left', color: 'secondary^dark', key: 'brans', name: 'Branş' }),
        K.head('{baslik}', [W * 0.06, H * 0.17 + c, W * 0.42, H * 0.22], { size: 60, maxLines: 4, upper: false, align: 'left', lh: 1.05, key: 'baslik', name: 'Başlık' }),
        K.plate('kisi', [px - W * 0.02, py + ph + H * 0.03, pw + W * 0.04, H * 0.08], { size: 40 }),
        K.icon('saat', [W * 0.06, H * 0.72, H * 0.04, H * 0.04], { name: 'Saat ikonu' }),
        K.plain('{saatler}', [W * 0.08 + H * 0.04, H * 0.715, W * 0.6, H * 0.05], { size: 26, w: 700, align: 'left', key: 'saatler', name: 'Saatler' }),
        K.pill('{cta}', [W * 0.06, H * 0.78, W * 0.6, H * 0.055], { key: 'cta', size: 24, upper: false }),
        K.foot('logo', { y: H * 0.88 }));
    },
  }),

  // 15) Spor salonu ders programı (gün × saat ızgara)
  T('ko5-ders-programi', {
    label: 'Haftalık ders programı', desc: 'Üç günlük sütun, her günde üç ders kutusu; spor salonu ya da kurs için',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'DERS PROGRAMI'),
      F('g1', '1. gün', 'PZT'), F('l1', '1. gün dersleri', '09.00 Pilates\n18.00 Yoga\n20.00 Crossfit', { type: 'area' }),
      F('g2', '2. gün', 'ÇAR'), F('l2', '2. gün dersleri', '10.00 Zumba\n18.00 Pilates\n20.00 Boks', { type: 'area' }),
      F('g3', '3. gün', 'CUM'), F('l3', '3. gün dersleri', '09.00 Yoga\n19.00 Crossfit\n20.30 Zumba', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.28, g = W * 0.03, x0 = (W - 3 * cw - 2 * g) / 2, y0 = H * 0.2, bh = H * 0.14;
      return out(K.bg('grad', { angle: 140 }),
        K.lk.accent(K.icon('spor', [W * 0.06, H * 0.05, H * 0.1, H * 0.1], { name: 'Spor ikonu' })),
        K.head('{baslik}', [W * 0.1 + H * 0.1, H * 0.05, W * 0.84 - H * 0.1, H * 0.1], { size: 84, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        [1, 2, 3].map(i => {
          const x = x0 + (i - 1) * (cw + g);
          return [K.lk.accent(k.rect([x, y0, cw, H * 0.065], { fill: 'secondary', radius: 16 * u, name: i + '. gün başlığı' })),
            K.plain(`{g${i}}`, [x, y0, cw, H * 0.065], { font: 'heading', w: 900, size: 34, tr: 120, color: 'on:secondary', key: 'g' + i, name: i + '. gün' }),
            [0, 1, 2].map(j => [k.rect([x, y0 + H * 0.08 + j * (bh + H * 0.015), cw, bh], { fill: 'light@0.08', radius: 16 * u, name: 'Ders kutusu' }),
              K.plain(`{l${i}:satir${j}}`, [x + cw * 0.08, y0 + H * 0.08 + j * (bh + H * 0.015), cw * 0.84, bh], { size: 28, w: 700, maxLines: 2, lh: 1.15, key: j ? undefined : 'l' + i, name: 'Ders' })])];
        }),
        K.foot('split'));
    },
  }),

  // 16) Kurs kaydı: kayıtlar başladı, branş hapları
  T('ko5-kayit-basladi', {
    label: 'Kayıtlar başladı (kurs / okul)', desc: 'Okul ikonu, büyük başlık, damga tarih, dört branş hapı',
    fields: [stilF('Krom'), F('ust', 'Üst yazı', 'Yeni dönem'), F('baslik', 'Başlık', 'KAYITLAR BAŞLADI'), F('tarih', 'Başlangıç', '1 Şubat'), F('liste', 'Branşlar', 'Matematik\nİngilizce\nFen\nKodlama', { type: 'area' }), F('cta', 'Çağrı', 'Bilgi: {telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.28, H * 0.17), pw = W * 0.4, ph = H * 0.055;
      return out(K.bg('dots', { n: 30 }),
        K.lk.accent(K.icon('okul', [(W - s) / 2, H * 0.06, s, s], { name: 'Okul' })),
        K.script('{ust}', [W * 0.06, H * 0.08 + s, W * 0.88, H * 0.07], { size: 60, key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [W * 0.04, H * 0.15 + s, W * 0.92, H * 0.16], { size: 110, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        K.stamp('{tarih}', [W * 0.25, H * 0.34 + s, W * 0.5, H * 0.08], -6),
        [0, 1, 2, 3].map(i => K.pill(`{liste:satir${i}}`, [W * (i % 2 ? 0.53 : 0.07), H * 0.46 + s + Math.floor(i / 2) * (ph + H * 0.02), pw, ph], { size: 24, fill: i % 2 ? 'secondary' : 'primary', upper: false, name: (i + 1) + '. branş', key: i ? undefined : 'liste' })),
        K.text('{cta}', [W * 0.08, H * 0.62 + s, W * 0.84, H * 0.04], { size: 28, w: 700, key: 'cta', name: 'Çağrı' }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 17) Geri sayım: gün / saat / dakika kutuları
  T('ko5-geri-sayim-kutu', {
    label: 'Geri sayım (üç kutu)', desc: 'Gün, saat, dakika yazan üç kutu, etkinlik adı ve tarih',
    fields: [stilF('Neon'), F('ust', 'Üst yazı', 'Büyük indirime kalan'), F('gun', 'Gün', '03'), F('saat2', 'Saat', '12'), F('dk', 'Dakika', '45'), F('baslik', 'Etkinlik', 'KASIM İNDİRİMİ'), F('tarih', 'Tarih', '28 Kasım’da başlıyor')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = W * 0.26, g = W * 0.04, x0 = (W - 3 * bw - 2 * g) / 2, y = H * 0.36;
      return out(K.bg('spot', { y: 0.45 }),
        K.script('{ust}', [W * 0.06, H * 0.08, W * 0.88, H * 0.08], { size: 66, key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [W * 0.04, H * 0.17, W * 0.92, H * 0.13], { size: 120, maxLines: 1, key: 'baslik', name: 'Etkinlik' }),
        [['gun', 'GÜN'], ['saat2', 'SAAT'], ['dk', 'DAKİKA']].map(([key, lb], i) => {
          const x = x0 + i * (bw + g);
          return [K.lk.panel(k.rect([x, y, bw, bw * 1.1], { fill: 'light@0.1', radius: 26 * u, name: lb + ' kutusu' })),
            k.rect([x, y + bw * 0.55, bw, 2 * u], { fill: 'dark@0.5', name: 'Kutu ortası' }),
            K.head(`{${key}}`, [x, y + bw * 0.1, bw, bw * 0.75], { size: 170, maxLines: 1, upper: false, key, name: lb }),
            K.plain(lb, [x, y + bw * 1.15, bw, H * 0.04], { size: 24, w: 800, tr: 160, color: 'secondary^dark', name: lb + ' etiketi' })];
        }),
        K.pill('{tarih}', [W * 0.15, y + bw * 1.15 + H * 0.08, W * 0.7, H * 0.06], { key: 'tarih', size: 28, upper: false }),
        K.foot('split'));
    },
  }),

  // 18) Yeni yıl: dev yıl, havai fişekler
  T('ko5-yeni-yil', {
    label: 'Yeni yıl kutlaması', desc: 'Havai fişekler, kontur dev yıl rakamı, el yazısı dilek ve logo',
    fields: [stilF('Altın'), F('ust', 'Üst yazı', 'Mutlu yıllar'), F('yil', 'Yıl', '2027'), F('dilek', 'Dilek', 'Yeni yılda yeni evinizde mutluluklar dileriz')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, s = W * 0.22;
      return out(K.bg('dots', { n: 60 }),
        [[0.06, 0.06, 1], [0.7, 0.04, 1.2], [0.4, 0.14, 0.7]].map(([x, y, m], i) => K.lk.accent(K.icon('havai-fisek', [W * x, H * y, s * m, s * m], { name: (i + 1) + '. havai fişek' }))),
        K.script('{ust}', [W * 0.06, H * 0.32, W * 0.88, H * 0.1], { size: 100, key: 'ust', name: 'Üst yazı' }),
        K.head('{yil}', [W * 0.02, H * 0.42, W * 0.96, H * 0.26], { size: 340, maxLines: 1, key: 'yil', name: 'Yıl' }),
        K.text('{dilek}', [W * 0.1, H * 0.69, W * 0.8, H * 0.09], { size: 32, maxLines: 2, key: 'dilek', name: 'Dilek' }),
        K.foot('center'));
    },
  }),

  // 19) Kandil: mumlar, hilal
  T('ko5-kandil', {
    label: 'Kandil kutlaması', desc: 'Hilal ve yıldız, üç mum, el yazısı kutlama, sade alt bant',
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'Hayırlı Kandiller'), F('alt', 'Mesaj', 'Dualarınızın kabul olması dileğiyle')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H } = ctx, s = Math.min(W * 0.36, H * 0.24), m = W * 0.14;
      return out(K.bg('spot', { y: 0.3 }), K.bg('dots', { n: 30 }).slice(1),
        K.lk.accent(K.icon('hilal-yildiz', [(W - s) / 2, H * 0.06, s, s], { name: 'Hilal ve yıldız' })),
        K.script('{baslik}', [W * 0.04, H * 0.1 + s, W * 0.92, H * 0.14], { size: 130, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, H * 0.26 + s, W * 0.84, H * 0.05], { size: 30, key: 'alt', name: 'Mesaj' }),
        [[0.3, 0.8], [0.5, 1.1], [0.7, 0.8]].map(([x, k2], i) => K.lk.accent(K.icon('mum', [W * x - m * k2 / 2, H * 0.72 - m * k2, m * k2, m * k2], { name: (i + 1) + '. mum' }))),
        K.foot('center', { h: 50 }));
    },
  }),

  // 20) Anneler günü: kalp çerçeve
  T('ko5-kalp-cerceve', {
    label: 'Özel gün (kalp çerçeve)', desc: 'Kalp biçiminde fotoğraf, el yazısı başlık; anneler, sevgililer günü', photos: 1,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Anneler Günü'), F('alt', 'Mesaj', 'Evimizin kalbi annelerimizin günü kutlu olsun')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.7, H * 0.44), x = (W - d) / 2, y = H * 0.08;
      const heart = Array.from({ length: 64 }, (_, i) => { const t = i / 64 * Math.PI * 2, x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); return [+(0.5 + x / 34).toFixed(4), +(0.42 - y / 34).toFixed(4)]; });
      const P = k.photo('foto1', [x, y, d, d], { mask: 'poly', name: 'Fotoğraf' }); P.maskPoly = heart.map(p => [...p]);
      return out(K.bg('grad', { angle: 150 }),
        K.lk.accent(k.poly(heart, [x - 14 * u, y - 14 * u, d + 28 * u, d + 28 * u], { fill: 'secondary', name: 'Kalp çerçeve' })), P,
        K.script('{baslik}', [W * 0.04, y + d + H * 0.03, W * 0.92, H * 0.13], { size: 120, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.1, y + d + H * 0.17, W * 0.8, H * 0.08], { size: 30, maxLines: 2, key: 'alt', name: 'Mesaj' }),
        K.foot('center', { h: 56 }));
    },
  }),

  // 21) Video turu: oynat düğmesi
  T('ko5-video-tur', {
    label: 'Video turu yayında (oynat)', desc: 'Boydan fotoğraf, ortada büyük oynat düğmesi, süre etiketi, çağrı', photos: 1,
    fields: [stilF('Neon'), F('ust', 'Üst yazı', 'Videolu ev turu'), F('baslik', 'Başlık', 'Deniz manzaralı dubleks'), F('sure', 'Süre', '01:30'), F('cta', 'Çağrı', 'Tamamı profilimizde')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.3, H * 0.2), cy = H * 0.42;
      return out(K.bg('photo', { from: 0.4 }), k.rect([0, 0, W, H], { fill: 'dark@0.3', name: 'Karartma' }),
        K.script('{ust}', [W * 0.06, H * 0.06, W * 0.88, H * 0.08], { size: 70, key: 'ust', name: 'Üst yazı' }),
        k.ellipse([W / 2 - d * 0.75, cy - d * 0.75, d * 1.5, d * 1.5], { fill: 'light@0.15', name: 'Dış halka' }),
        K.lk.accent(k.ellipse([W / 2 - d / 2, cy - d / 2, d, d], { fill: 'secondary', name: 'Oynat dairesi' })),
        k.poly([[0, 0], [1, 0.5], [0, 1]], [W / 2 - d * 0.14, cy - d * 0.22, d * 0.38, d * 0.44], { fill: 'on:secondary', name: 'Oynat' }),
        K.pill('{sure}', [W * 0.78, H * 0.06, W * 0.16, H * 0.045], { key: 'sure', size: 22, fill: 'dark', upper: false }),
        K.head('{baslik}', [W * 0.06, H * 0.64, W * 0.88, H * 0.12], { size: 70, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{cta}', [W * 0.08, H * 0.77, W * 0.84, H * 0.045], { size: 30, w: 700, color: 'secondary^dark', key: 'cta', name: 'Çağrı' }),
        K.foot('split'));
    },
  }),

  // 22) Canlı yayın
  T('ko5-canli-yayin', {
    label: 'Canlı yayın duyurusu', desc: 'Kırmızı CANLI etiketi, büyük kişi fotoğrafı, konu, gün ve saat',
    fields: [stilF('3D'), personF(), F('etiket', 'Etiket', 'CANLI'), F('konu', 'Konu', 'Kredi faizleri ne olacak?'), F('zaman', 'Gün ve saat', 'Perşembe · 20.30'), F('hesap', 'Hesap', '{instagram|firma}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.62, ph = H * 0.5;
      return out(K.bg('rays', { y: 0.4 }),
        K.person('kisi', [(W - pw) / 2, H * 0.06, pw, ph], 'rounded', { radius: 40 * u }),
        k.rect([(W - pw) / 2 + 24 * u, H * 0.06 + 24 * u, W * 0.24, H * 0.05], { fill: '#e0303a', radius: 10 * u, name: 'Canlı etiketi' }),
        k.ellipse([(W - pw) / 2 + 40 * u, H * 0.06 + 24 * u + H * 0.018, H * 0.016, H * 0.016], { fill: '#ffffff', name: 'Canlı noktası' }),
        K.plain('{etiket}', [(W - pw) / 2 + 40 * u + H * 0.02, H * 0.06 + 24 * u, W * 0.24 - H * 0.04, H * 0.05], { font: 'heading', w: 900, size: 28, tr: 150, color: '#ffffff', key: 'etiket', name: 'Canlı yazısı' }),
        K.plate('kisi', [W * 0.1, H * 0.58, W * 0.8, H * 0.08], { size: 44 }),
        K.head('{konu}', [W * 0.06, H * 0.67, W * 0.88, H * 0.12], { size: 60, maxLines: 2, upper: false, key: 'konu', name: 'Konu' }),
        K.pill('{zaman}', [W * 0.2, H * 0.8, W * 0.6, H * 0.055], { key: 'zaman', size: 26, upper: false }),
        K.text('{hesap}', [W * 0.1, H * 0.87, W * 0.8, H * 0.04], { size: 26, key: 'hesap', name: 'Hesap' }));
    },
  }),

  // 23) Söyleşi: iki kişi, aralarında "ile"
  T('ko5-soylesi', {
    label: 'Söyleşi / iki konuşmacı', desc: 'İki daire kişi, arada konuşma ikonu, söyleşi konusu ve tarih',
    fields: [stilF('Krom'), ...people(2), F('ust', 'Üst yazı', 'Söyleşi'), F('konu', 'Konu', 'İlk evimi nasıl alırım?'), F('zaman', 'Tarih', '12 Ocak · 19.00 · Ofisimizde')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.36, H * 0.23), y = H * 0.3, s = d * 0.36;
      return out(K.bg('split', { at: 0.62 }),
        K.script('{ust}', [W * 0.06, H * 0.05, W * 0.88, H * 0.08], { size: 70, key: 'ust', name: 'Üst yazı' }),
        K.head('{konu}', [W * 0.06, H * 0.13, W * 0.88, H * 0.14], { size: 66, maxLines: 2, upper: false, key: 'konu', name: 'Konu' }),
        [0, 1].map(i => { const x = i ? W * 0.92 - d : W * 0.08; return [K.person(slot(i), [x, y, d, d], 'circle'),
          K.plate(slot(i), [x - W * 0.04, y + d + H * 0.03, d + W * 0.08, H * 0.08], { size: 32 })]; }),
        K.lk.accent(k.ellipse([(W - s * 1.4) / 2, y + d / 2 - s * 0.7, s * 1.4, s * 1.4], { fill: 'secondary', name: 'Orta daire' })),
        K.icon('mesaj', [(W - s) / 2, y + d / 2 - s / 2, s, s], { fill: 'on:secondary', name: 'Konuşma' }),
        K.pill('{zaman}', [W * 0.1, H * 0.76, W * 0.8, H * 0.06], { key: 'zaman', size: 26, upper: false }),
        K.foot('logo', { y: H * 0.86 }));
    },
  }),

  // 24) Altıgen ekip peteği (6 kişi)
  T('ko5-ekip-petek', {
    label: 'Ekibimiz (altıgen petek)', desc: 'Altı kişi bal peteği gibi dizili altıgenlerde, adlarıyla',
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'EKİBİMİZ'), ...people(6)],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.27, H * 0.17), dx = d * 1.1, rows = [[0, 1, 2], [3, 4, 5]];
      return out(K.bg('grad', { angle: 170 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 110, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        rows.map((r, ri) => r.map((i, ci) => {
          const x = W / 2 - dx * 1.5 + ci * dx + (ri ? dx * 0.5 : 0) - (ri ? dx * 0.5 : 0) + (ri ? dx * 0.5 * (ci === 2 ? 0 : 0) : 0), y = H * 0.19 + ri * (d * 1.1 + H * 0.1);
          const xx = W / 2 - dx * 1.5 + ci * dx + 0.05 * d;
          return [K.person(slot(i), [xx, y, d, d * 1.1], 'hex', { ring: true }),
            K.plain(`{${slot(i)}}`, [xx - d * 0.1, y + d * 1.15, d * 1.2, H * 0.035], { font: 'heading', w: 800, size: 22, maxLines: 1, name: (i + 1) + '. ad' }),
            K.plain(`{${slot(i)}.unvan}`, [xx - d * 0.1, y + d * 1.15 + H * 0.033, d * 1.2, H * 0.03], { size: 16, w: 500, maxLines: 1, color: 'light@0.8', name: (i + 1) + '. unvan' })];
        })),
        K.foot('split'));
    },
  }),

  // 25) Ayın çalışanı: kupa arkada, kemer taşma
  T('ko5-ayin-kupa', {
    label: 'Ayın çalışanı (kupa)', desc: 'Arkada dev kupa, önde kemerden taşan kişi, ay adı ve başarı',
    fields: [stilF('Altın'), personF(), F('ust', 'Üst yazı', 'Ayın çalışanı'), F('ay', 'Ay', 'ARALIK'), F('basari', 'Başarı', '12 satış ile ayın birincisi')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.9, H * 0.58), pw = W * 0.48, ph = H * 0.42;
      const cup = K.icon('kupa', [(W - s) / 2, H * 0.08, s, s], { fill: 'secondary@0.22', name: 'Kupa' });
      return out(K.bg('spot', { y: 0.35 }), cup,
        K.script('{ust}', [W * 0.06, H * 0.04, W * 0.88, H * 0.08], { size: 70, key: 'ust', name: 'Üst yazı' }),
        K.person('kisi', [(W - pw) / 2, H * 0.14, pw, ph], 'popArch'),
        K.ribbon('{ay}', [W * 0.22, H * 0.14 + ph - H * 0.02, W * 0.56, H * 0.07], { key: 'ay', size: 46 }),
        K.plate('kisi', [W * 0.08, H * 0.66, W * 0.84, H * 0.1], { size: 54 }),
        K.text('{basari}', [W * 0.08, H * 0.77, W * 0.84, H * 0.045], { size: 30, w: 700, color: 'secondary^dark', key: 'basari', name: 'Başarı' }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 26) Doğum günü balonları
  T('ko5-dogum-balon', {
    label: 'Doğum günü (balonlar)', desc: 'Uçan balonlar, daire kişi, el yazısı iyi ki doğdun, tarih',
    fields: [stilF('Cam'), personF(), F('baslik', 'Başlık', 'İyi ki doğdun'), F('tarih', 'Tarih', '14 Ocak'), F('alt', 'Mesaj', 'Nice mutlu yaşlara!')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.46, H * 0.3), b = W * 0.16;
      return out(K.bg('dots', { n: 50 }),
        [[0.04, 0.12, 1.1, -10], [0.18, 0.04, 0.8, 8], [0.74, 0.08, 1.2, 10], [0.84, 0.3, 0.8, -6]].map(([x, y, m, r], i) => { const L = K.lk.accent(K.icon('balon-uc', [W * x, H * y, b * m, b * m * 1.3], { fill: i % 2 ? 'secondary' : 'light@0.7', name: (i + 1) + '. balon' })); L.rot = r; return L; }),
        K.person('kisi', [(W - d) / 2, H * 0.2, d, d], 'circle'),
        K.script('{baslik}', [W * 0.04, H * 0.22 + d, W * 0.92, H * 0.12], { size: 110, key: 'baslik', name: 'Başlık' }),
        K.plate('kisi', [W * 0.1, H * 0.35 + d, W * 0.8, H * 0.09], { size: 44 }),
        K.pill('{tarih}', [W * 0.32, H * 0.46 + d, W * 0.36, H * 0.05], { key: 'tarih', size: 24, upper: false }),
        K.text('{alt}', [W * 0.08, H * 0.53 + d, W * 0.84, H * 0.04], { size: 28, key: 'alt', name: 'Mesaj' }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 27) İş yıl dönümü: kişi büyük sayı halkasında
  T('ko5-kidem-yili', {
    label: 'İş yıl dönümü (kıdem)', desc: 'Dev yıl sayısı, halkanın içinde kişi, teşekkür mesajı',
    fields: [stilF('Neon'), personF(), F('yil', 'Kaçıncı yıl', '5'), F('baslik', 'Başlık', 'YIL BİRLİKTE'), F('alt', 'Mesaj', 'Emeğin ve dostluğun için teşekkürler')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.4, H * 0.26);
      return out(K.bg('grad', { angle: 200 }),
        K.head('{yil}', [W * 0.0, H * 0.04, W * 0.62, H * 0.44], { size: 640, maxLines: 1, upper: false, color: 'secondary', key: 'yil', name: 'Yıl sayısı' }),
        K.person('kisi', [W * 0.92 - d, H * 0.12, d, d], 'circle'),
        K.head('{baslik}', [W * 0.06, H * 0.48, W * 0.88, H * 0.1], { size: 110, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.plate('kisi', [W * 0.06, H * 0.6, W * 0.88, H * 0.1], { align: 'left', size: 50 }),
        K.lk.accent(k.rect([W * 0.06, H * 0.72, W * 0.2, 6 * u], { fill: 'secondary', name: 'Çizgi' })),
        K.text('{alt}', [W * 0.06, H * 0.74, W * 0.88, H * 0.06], { size: 32, maxLines: 2, align: 'left', key: 'alt', name: 'Mesaj' }),
        K.foot('split'));
    },
  }),

  // 28) Veda: yolun açık olsun
  T('ko5-veda', {
    label: 'Veda / emeklilik', desc: 'Polaroid kişi, kâğıt uçak çizgisi, yolun açık olsun mesajı',
    fields: [stilF('Cam'), personF(), F('baslik', 'Başlık', 'Yolun açık olsun'), F('alt', 'Mesaj', 'Birlikte geçen 8 yıl için teşekkür ederiz', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.46, dots = [];
      for (let i = 0; i < 12; i++) dots.push(k.ellipse([W * (0.08 + i * 0.06), H * (0.62 - Math.sin(i / 11 * Math.PI) * 0.08), 6 * u, 6 * u], { fill: 'light@0.5', name: 'Yol noktası' }));
      return out(K.bg('spot', { y: 0.3 }),
        K.person('kisi', [(W - pw) / 2, H * 0.08, pw, pw * 1.1], 'polaroid', { rot: 5, caption: '{kisi}' }),
        dots, K.lk.accent(K.icon('kure', [W * 0.8, H * 0.5, W * 0.12, W * 0.12], { name: 'Dünya' })),
        K.script('{baslik}', [W * 0.04, H * 0.66, W * 0.92, H * 0.11], { size: 110, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.1, H * 0.77, W * 0.8, H * 0.07], { size: 28, maxLines: 2, key: 'alt', name: 'Mesaj' }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 29) Kapımız açık: kapı
  T('ko5-kapimiz-acik', {
    label: 'Kapımız açık (davet)', desc: 'Aralık kapı, içeriden ışık, çay daveti ve adres',
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'Kapımız size her zaman açık'), F('alt', 'Davet', 'Bir çayımızı için, hayalinizdeki evi konuşalım'), F('adres', 'Adres', '{adres|yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, dw = W * 0.36, dh = H * 0.42, dx = (W - dw) / 2, dy = H * 0.08;
      return out(k.rect([0, 0, W, H], { fill: 'dark', fill2: 'primary', angle: 180, name: 'Zemin' }),
        k.poly([[0.35, 0], [0.65, 0], [1, 1], [0, 1]], [dx - dw * 0.4, dy + dh, dw * 1.8, H * 0.12], { fill: 'secondary@0.25', name: 'Işık huzmesi' }),
        K.lk.accent(k.rect([dx - 12 * u, dy - 12 * u, dw + 24 * u, dh + 12 * u], { fill: 'secondary', name: 'Kapı kasası' })),
        k.rect([dx, dy, dw, dh], { fill: '#fff3cf', fill2: 'secondary', angle: 180, name: 'İçeriden ışık' }),
        k.poly([[0, 0], [0.62, 0.08], [0.62, 0.92], [0, 1]], [dx, dy, dw, dh], { fill: 'primary', name: 'Aralık kapı' }),
        k.ellipse([dx + dw * 0.48, dy + dh * 0.5, dw * 0.06, dw * 0.06], { fill: 'secondary', name: 'Kapı kolu' }),
        K.head('{baslik}', [W * 0.06, dy + dh + H * 0.1, W * 0.88, H * 0.13], { size: 66, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.1, dy + dh + H * 0.23, W * 0.8, H * 0.07], { size: 28, maxLines: 2, key: 'alt', name: 'Davet' }),
        K.text('{adres}', [W * 0.1, dy + dh + H * 0.31, W * 0.8, H * 0.04], { size: 22, color: 'secondary^dark', key: 'adres', name: 'Adres' }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 30) Puanımız: dev not ve yıldızlar
  T('ko5-puanimiz', {
    label: 'Müşteri puanımız (dev not)', desc: 'Dev 4,9 puanı, beş yıldız, yorum sayısı ve kısa alıntı',
    fields: [stilF('3D'), F('puan', 'Puan', '4,9'), F('yorum', 'Yorum sayısı', '120 yorum'), F('alinti', 'Alıntı', '“Hızlı, dürüst ve güler yüzlü.”'), F('alt', 'Mesaj', 'Güveniniz için teşekkürler')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, st = W * 0.13;
      return out(K.bg('rays', { y: 0.32 }),
        K.head('{puan}', [W * 0.04, H * 0.06, W * 0.92, H * 0.32], { size: 440, maxLines: 1, upper: false, key: 'puan', name: 'Puan' }),
        [0, 1, 2, 3, 4].map(i => K.lk.accent(k.star([W / 2 - st * 2.6 + i * st * 1.05, H * 0.4, st, st], { fill: 'secondary', name: (i + 1) + '. yıldız' }))),
        K.text('{yorum}', [W * 0.1, H * 0.4 + st + H * 0.02, W * 0.8, H * 0.05], { size: 34, w: 800, upper: true, tr: 150, key: 'yorum', name: 'Yorum sayısı' }),
        K.lk.panel(k.rect([W * 0.08, H * 0.6, W * 0.84, H * 0.12], { fill: 'light@0.08', radius: 26 * u, name: 'Alıntı kutusu' })),
        K.plain('{alinti}', [W * 0.12, H * 0.6, W * 0.76, H * 0.12], { size: 34, w: 600, maxLines: 2, key: 'alinti', name: 'Alıntı' }),
        K.script('{alt}', [W * 0.06, H * 0.74, W * 0.88, H * 0.06], { size: 54, key: 'alt', name: 'Mesaj' }),
        K.foot('split'));
    },
  }),

  // 31) Proje ilerlemesi: yüzde çubuğu
  T('ko5-insaat-ilerleme', {
    label: 'İnşaat ilerlemesi (yüzde)', desc: 'Şantiye fotoğrafı, kalın ilerleme çubuğu ve yüzde, teslim tarihi', photos: 1,
    fields: [stilF('Krom'), F('proje', 'Proje', 'Defne Evleri'), F('yuzde', 'Yüzde', '75'), F('teslim', 'Teslim', 'Teslim: Haziran 2027'), F('alt', 'Mesaj', 'Kaba inşaat tamamlandı, iç işler sürüyor')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, p = Math.max(5, Math.min(100, num(ctx.fields?.yuzde, 75))) / 100, bx = W * 0.08, bw = W * 0.84, by = H * 0.64;
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        k.photo('foto1', [0, 0, W, H * 0.5], { name: 'Şantiye fotoğrafı' }),
        k.rect([0, H * 0.35, W, H * 0.16], { fill: 'dark@0', fill2: 'dark', angle: 180, name: 'Geçiş' }),
        K.head('{proje}', [W * 0.06, H * 0.42, W * 0.88, H * 0.1], { size: 90, maxLines: 1, upper: false, align: 'left', key: 'proje', name: 'Proje' }),
        K.plain('%{yuzde}', [bx, H * 0.54, bw, H * 0.08], { font: 'heading', w: 900, size: 80, align: 'right', color: 'secondary^dark', key: 'yuzde', name: 'Yüzde' }),
        k.rect([bx, by, bw, H * 0.04], { fill: 'light@0.12', radius: H * 0.02, name: 'Çubuk zemini' }),
        K.lk.accent(k.rect([bx, by, bw * p, H * 0.04], { fill: 'secondary', radius: H * 0.02, name: 'İlerleme' })),
        K.plain('İLERLEME', [bx, H * 0.56, bw * 0.5, H * 0.05], { size: 24, w: 800, tr: 200, align: 'left', color: 'light@0.7', name: 'İlerleme etiketi' }),
        K.text('{alt}', [bx, by + H * 0.06, bw, H * 0.05], { size: 28, maxLines: 2, align: 'left', key: 'alt', name: 'Mesaj' }),
        K.pill('{teslim}', [bx, by + H * 0.13, W * 0.5, H * 0.05], { key: 'teslim', size: 24, upper: false }),
        k.logo([W * 0.62, by + H * 0.12, W * 0.3, H * 0.07], 'photo', { align: 'r' }));
    },
  }),

  // 32) Satış oranı halkası
  T('ko5-satis-halka', {
    label: 'Satış oranı (halka)', desc: 'Büyük yüzde halkası (yay), satılan daire sayısı, son fırsat çağrısı',
    fields: [stilF('Neon'), F('yuzde', 'Yüzde', '80'), F('baslik', 'Başlık', 'SATILDI'), F('alt', 'Açıklama', '40 dairenin 32’si sahibini buldu'), F('cta', 'Çağrı', 'Son 8 daire için arayın')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.66, H * 0.42), cx = W / 2, cy = H * 0.3, p = Math.max(1, Math.min(100, num(ctx.fields?.yuzde, 80))) / 100, segs = [];
      const n = 60, r = d / 2, sw = d * 0.09;
      for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i / n * Math.PI * 2, on = i / n < p; const R = k.rect([cx + Math.cos(a) * (r - sw / 2) - sw * 0.25, cy + Math.sin(a) * (r - sw / 2) - sw / 2, sw * 0.5, sw], { fill: on ? 'secondary' : 'light@0.12', radius: 3 * u, name: 'Halka parçası' }); R.rot = a * 180 / Math.PI + 90; segs.push(on ? K.lk.accent(R) : R); }
      return out(K.bg('spot', { y: 0.3 }), segs,
        K.head('%{yuzde}', [cx - r * 0.75, cy - r * 0.42, r * 1.5, r * 0.6], { size: 190, maxLines: 1, upper: false, key: 'yuzde', name: 'Yüzde' }),
        K.plain('{baslik}', [cx - r * 0.7, cy + r * 0.2, r * 1.4, r * 0.22], { font: 'heading', w: 900, size: 40, tr: 200, color: 'secondary^dark', key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, cy + r + H * 0.05, W * 0.84, H * 0.08], { size: 34, w: 700, maxLines: 2, key: 'alt', name: 'Açıklama' }),
        K.pill('{cta}', [W * 0.14, cy + r + H * 0.15, W * 0.72, H * 0.06], { key: 'cta', size: 28, upper: false }),
        K.foot('split'));
    },
  }),

  // 33) Tapu günü: kemer aile fotoğrafı
  T('ko5-tapu-gunu', {
    label: 'Tapu günü (hayırlı olsun)', desc: 'Kemer biçimli aile fotoğrafı, tapu ikonu, hayırlı olsun mesajı', photos: 1,
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'Tapunuz hayırlı olsun'), F('aile', 'Kime', 'Demir ailesi'), F('alt', 'Mesaj', 'Yeni evinizde huzurlu yıllar dileriz')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.64, ph = H * 0.48, px = (W - pw) / 2, py = H * 0.06, s = W * 0.16;
      return out(K.bg('grad', { angle: 160 }),
        K.lk.accent(k.rect([px - 12 * u, py - 12 * u, pw + 24 * u, ph + 24 * u], { stroke: 'secondary', sw: 6 * u, radius: (pw + 24 * u) / 2, name: 'Kemer çerçeve' })),
        k.photo('foto1', [px, py, pw, ph], { mask: 'arch', name: 'Aile fotoğrafı' }),
        K.lk.accent(k.ellipse([W / 2 - s * 0.7, py + ph - s * 0.6, s * 1.4, s * 1.4], { fill: 'secondary', name: 'Tapu dairesi' })),
        K.icon('tapu', [W / 2 - s * 0.4, py + ph - s * 0.3, s * 0.8, s * 0.8], { fill: 'on:secondary', name: 'Tapu' }),
        K.script('{baslik}', [W * 0.04, py + ph + s * 0.9, W * 0.92, H * 0.1], { size: 96, key: 'baslik', name: 'Başlık' }),
        K.head('{aile}', [W * 0.06, py + ph + s * 0.9 + H * 0.1, W * 0.88, H * 0.07], { size: 60, maxLines: 1, key: 'aile', name: 'Kime' }),
        K.text('{alt}', [W * 0.08, py + ph + s * 0.9 + H * 0.17, W * 0.84, H * 0.04], { size: 28, key: 'alt', name: 'Mesaj' }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 34) Beş fotoğraf mozaik: büyük + dört küçük
  T('ko5-mozaik-bes', {
    label: 'İlan (beş fotoğraf mozaik)', desc: 'Solda büyük fotoğraf, sağda dört küçük kare, altta fiyat ve bilgiler', photos: 5,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'MÜSTAKİL VİLLA'), F('fiyat', 'Fiyat', '12.500.000 ₺'), F('alt', 'Detaylar', '5+2 · 380 m² · Havuz · {yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, g = W * 0.012, mh = H * 0.62, bw = W * 0.58, sw = (W - bw - g * 2) / 2, sh = (mh - g) / 2;
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        k.photo('foto1', [0, 0, bw, mh], { name: '1. fotoğraf' }),
        [2, 3, 4, 5].map((i, j) => k.photo('foto' + i, [bw + g + (j % 2) * (sw + g), Math.floor(j / 2) * (sh + g), sw, sh], { name: i + '. fotoğraf' })),
        K.lk.accent(k.rect([0, mh, W, H * 0.012], { fill: 'secondary', name: 'Ayraç' })),
        K.head('{baslik}', [W * 0.05, mh + H * 0.04, W * 0.9, H * 0.08], { size: 80, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.head('{fiyat}', [W * 0.05, mh + H * 0.12, W * 0.9, H * 0.07], { size: 70, maxLines: 1, upper: false, align: 'left', color: 'secondary', key: 'fiyat', name: 'Fiyat' }),
        K.text('{alt}', [W * 0.05, mh + H * 0.2, W * 0.9, H * 0.04], { size: 26, align: 'left', key: 'alt', name: 'Detaylar' }),
        K.foot('split'));
    },
  }),

  // 35) Panorama şerit: ortada geniş fotoğraf
  T('ko5-panorama', {
    label: 'İlan (panorama şerit)', desc: 'Ortada geniş panorama fotoğraf şeridi, üstte başlık, altta üç ikonlu bilgi', photos: 1,
    fields: [stilF('Cam'), F('ust', 'Üst yazı', 'Doğanın içinde'), F('baslik', 'Başlık', 'SATILIK ÇİFTLİK EVİ'), F('i1', '1. bilgi', '5 dönüm arazi'), F('i2', '2. bilgi', 'Kuyu ve elektrik'), F('i3', '3. bilgi', 'Zeytinlik içinde')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, py = H * 0.28, ph = H * 0.3, ic = ['arsa', 'kuyu', 'zeytin'], cw = W * 0.28;
      return out(K.bg('grad', { angle: 180 }),
        K.script('{ust}', [W * 0.06, H * 0.06, W * 0.88, H * 0.08], { size: 70, key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [W * 0.04, H * 0.14, W * 0.92, H * 0.11], { size: 90, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([0, py - 8 * u, W, ph + 16 * u], { fill: 'secondary', name: 'Şerit çerçevesi' })),
        k.photo('foto1', [0, py, W, ph], { name: 'Panorama fotoğraf' }),
        [1, 2, 3].map(i => {
          const x = W * 0.06 + (i - 1) * (cw + W * 0.02), y = py + ph + H * 0.06;
          return [K.lk.accent(K.icon(ic[i - 1], [x + cw / 2 - H * 0.035, y, H * 0.07, H * 0.07], { name: i + '. ikon' })),
            K.plain(`{i${i}}`, [x, y + H * 0.08, cw, H * 0.07], { size: 26, w: 700, maxLines: 2, lh: 1.1, key: 'i' + i, name: i + '. bilgi' })];
        }),
        K.foot('split'));
    },
  }),

  // 36) Kart destesi: üç döndürülmüş fotoğraf kartı üst üste
  T('ko5-kart-destesi', {
    label: 'İlan (fotoğraf destesi)', desc: 'Üst üste üç eğik fotoğraf kartı, köşede fiyat rozeti, başlık', photos: 3,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Üç ayrı daire, tek bina'), F('fiyat', 'Fiyat', '2.750.000 ₺’den'), F('alt', 'Detaylar', '1+1, 2+1 ve 3+1 seçenekleri')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.6, ch = Math.min(H * 0.4, cw * 0.95), cx = (W - cw) / 2, cy = H * 0.1;
      const card = (i, rot, dx, dy) => { const pad = cw * 0.03, C = k.rect([cx + dx - pad, cy + dy - pad, cw + pad * 2, ch + pad * 2], { fill: '#ffffff', name: i + '. kart' }); C.roles.fill = null; C.rot = rot;
        C.effects = [makeFx('drop', { dx: 0, dy: Math.round(12 * u), blur: Math.round(28 * u), opacity: 50, color: '#000000' })];
        const P = k.photo('foto' + i, [cx + dx, cy + dy, cw, ch], { name: i + '. fotoğraf' }); P.rot = rot; return [C, P]; };
      return out(K.bg('spot', { y: 0.35 }),
        card(3, 10, W * 0.08, H * 0.03), card(2, -8, -W * 0.08, H * 0.02), card(1, 2, 0, 0),
        K.lk.accent(k.ellipse([cx + cw - W * 0.12, cy + ch - W * 0.1, W * 0.3, W * 0.3], { fill: 'secondary', name: 'Fiyat rozeti' })),
        K.plain('{fiyat}', [cx + cw - W * 0.1, cy + ch - W * 0.02, W * 0.26, W * 0.14], { font: 'heading', w: 900, size: 30, maxLines: 2, color: 'on:secondary', key: 'fiyat', name: 'Fiyat' }),
        K.head('{baslik}', [W * 0.06, cy + ch + H * 0.12, W * 0.88, H * 0.12], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, cy + ch + H * 0.25, W * 0.84, H * 0.04], { size: 28, key: 'alt', name: 'Detaylar' }),
        K.foot('split'));
    },
  }),

  // 37) Bölünmüş üçgen: fotoğraf sol üst, fiyat sağ alt üçgende
  T('ko5-ucgen-bolme', {
    label: 'İlan (çapraz bölünmüş)', desc: 'Çaprazdan ikiye bölünmüş alan: sol üstte fotoğraf, sağ altta fiyat ve danışman', photos: 1,
    fields: [stilF('Altın'), F('etiket', 'Etiket', 'YENİ İLAN'), F('baslik', 'Başlık', 'Merkezde 2+1'), F('fiyat', 'Fiyat', '3.300.000 ₺'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.22, H * 0.15);
      const P = k.photo('foto1', [0, 0, W, H], { mask: 'poly', name: 'Fotoğraf' }); P.maskPoly = [[0, 0], [1, 0], [1, 0.3], [0, 0.62]];
      return out(k.rect([0, 0, W, H], { fill: 'dark', fill2: 'primary', angle: 160, name: 'Zemin' }), P,
        K.lk.accent(k.poly([[0, 0.62], [1, 0.3], [1, 0.32], [0, 0.64]], [0, 0, W, H], { fill: 'secondary', name: 'Çapraz çizgi' })),
        K.pill('{etiket}', [W * 0.06, H * 0.05, W * 0.34, H * 0.05], { key: 'etiket', size: 24 }),
        K.head('{baslik}', [W * 0.3, H * 0.57, W * 0.64, H * 0.08], { size: 64, maxLines: 1, upper: false, align: 'right', key: 'baslik', name: 'Başlık' }),
        K.head('{fiyat}', [W * 0.3, H * 0.65, W * 0.64, H * 0.09], { size: 80, maxLines: 1, upper: false, align: 'right', color: 'secondary', key: 'fiyat', name: 'Fiyat' }),
        K.person('kisi', [W * 0.94 - d, H * 0.755, d, d], 'circle'),
        K.plate('kisi', [W * 0.3, H * 0.755 + d * 0.1, W * 0.6 - d, d * 0.8], { align: 'right', size: 32 }),
        k.logo([W * 0.06, H * 0.87, W * 0.32, H * 0.08], 'photo', { align: 'l' }));
    },
  }),

  // 38) Kış indirimi: kar taneleri
  T('ko5-kis-indirim', {
    label: 'Kış kampanyası (kar)', desc: 'Kar taneleri, yuvarlak cam rozet içinde indirim, kampanya adı', photos: 1,
    fields: [stilF('Cam'), F('ust', 'Üst yazı', 'Kış fırsatları'), F('indirim', 'İndirim', '%30'), F('baslik', 'Başlık', 'TÜM ÜRÜNLERDE'), F('tarih', 'Tarih', '15 Ocak’a kadar')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.56, H * 0.36), s = W * 0.1;
      return out(K.bg('photo', { from: 0.2 }), k.rect([0, 0, W, H], { fill: 'dark@0.45', name: 'Karartma' }),
        [[0.06, 0.08, 1], [0.8, 0.12, 0.7], [0.12, 0.6, 0.6], [0.84, 0.56, 1.1], [0.46, 0.05, 0.5]].map(([x, y, m], i) => K.icon('kar', [W * x, H * y, s * m, s * m], { fill: 'light@0.8', name: (i + 1) + '. kar tanesi' })),
        K.script('{ust}', [W * 0.06, H * 0.12, W * 0.88, H * 0.09], { size: 80, key: 'ust', name: 'Üst yazı' }),
        K.lk.panel(k.ellipse([(W - d) / 2, H * 0.23, d, d], { fill: 'light@0.15', stroke: 'light@0.6', sw: 3 * u, name: 'Cam rozet' })),
        K.head('{indirim}', [(W - d) / 2, H * 0.23 + d * 0.22, d, d * 0.42], { size: 220, maxLines: 1, upper: false, key: 'indirim', name: 'İndirim' }),
        K.plain('İNDİRİM', [(W - d) / 2, H * 0.23 + d * 0.66, d, d * 0.12], { font: 'heading', w: 900, size: 34, tr: 200, name: 'İndirim yazısı' }),
        K.head('{baslik}', [W * 0.06, H * 0.26 + d, W * 0.88, H * 0.08], { size: 70, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.pill('{tarih}', [W * 0.25, H * 0.35 + d, W * 0.5, H * 0.055], { key: 'tarih', size: 24, upper: false }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 39) Öğretmenler günü: kalem, tebeşir alıntı
  T('ko5-ogretmenler', {
    label: 'Öğretmenler günü', desc: 'Eğik dev kalem, tahta yeşili alan, el yazısı kutlama ve alıntı',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Öğretmenler Günü'), F('alinti', 'Alıntı', 'Bize ilk harfi öğreten bütün öğretmenlerimize teşekkürler', { type: 'area' }), F('tarih', 'Tarih', '24 Kasım')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.5, H * 0.32);
      const pen = K.lk.accent(K.icon('kalem', [W * 0.5, H * 0.04, s, s], { name: 'Kalem' })); pen.rot = 20;
      return out(k.rect([0, 0, W, H], { fill: '#1f3a30', fill2: '#14251f', angle: 160, name: 'Tahta' }),
        k.rect([W * 0.04, H * 0.03, W * 0.92, H * 0.94], { stroke: '#8a5a32', sw: 14 * u, radius: 10 * u, name: 'Tahta çerçevesi' }),
        pen,
        K.pill('{tarih}', [W * 0.08, H * 0.1, W * 0.32, H * 0.05], { key: 'tarih', size: 24, upper: false }),
        K.script('{baslik}', [W * 0.06, H * 0.08 + s, W * 0.88, H * 0.14], { size: 120, color: 'light', key: 'baslik', name: 'Başlık' }),
        k.rect([W * 0.3, H * 0.23 + s, W * 0.4, 3 * u], { fill: 'light@0.5', name: 'Tebeşir çizgi' }),
        K.text('{alinti}', [W * 0.12, H * 0.26 + s, W * 0.76, H * 0.12], { size: 34, maxLines: 3, lh: 1.3, key: 'alinti', name: 'Alıntı' }),
        K.foot('center', { h: 54, y: H * 0.83 }));
    },
  }),

  // 40) Bayrak dalgası şerit: duyuru
  T('ko5-dalga-duyuru', {
    label: 'Duyuru (dalgalı bantlar)', desc: 'Üst üste üç dalgalı renk bandı, megafon ikonu, kısa duyuru',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'DUYURU'), F('metin', 'Duyuru', 'Ofisimiz 2 Ocak’tan itibaren yeni adresinde hizmet verecektir.', { type: 'area' }), F('adres', 'Adres', '{adres|yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.26, H * 0.17);
      const wave = (y, h, fill, name) => { const pts = []; for (let i = 0; i <= 20; i++) pts.push([i / 20, 0.5 - Math.sin(i / 20 * Math.PI * 2) * 0.5]); pts.push([1, 1], [0, 1]); return k.poly(pts, [0, y, W, h], { fill, name }); };
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        wave(H * 0.62, H * 0.38, 'primary', '1. dalga'), K.lk.accent(wave(H * 0.7, H * 0.3, 'secondary', '2. dalga')), wave(H * 0.8, H * 0.2, 'dark@0.85', '3. dalga'),
        K.lk.accent(K.icon('megafon', [W * 0.06, H * 0.06, s, s], { name: 'Megafon' })),
        K.head('{baslik}', [W * 0.1 + s, H * 0.06, W * 0.84 - s, s], { size: 130, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.plain('{metin}', [W * 0.06, H * 0.1 + s, W * 0.88, H * 0.26], { font: 'heading', w: 800, size: 50, maxLines: 4, lh: 1.15, align: 'left', key: 'metin', name: 'Duyuru' }),
        K.text('{adres}', [W * 0.06, H * 0.38 + s, W * 0.88, H * 0.06], { size: 28, maxLines: 2, align: 'left', color: 'secondary^dark', key: 'adres', name: 'Adres' }),
        K.foot('split'));
    },
  }),
];
