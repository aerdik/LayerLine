// Şablon paketi 12 (0.51): 40 yeni düzen, "Dikkat çekici" grubunda (6. parti). Fotoğraf düzenleri (ipe asılı,
// telefon ekranı, pencere, galeri duvarı, iç içe daireler, dikey şeritler, köşe bandı), bilgi kartları (daire tipleri,
// oda ölçüleri, özellik hapları, enerji sınıfı, kira getirisi, aylık rapor), rehberler (taşınma listesi, belgeler,
// sözlük, doğru-yanlış, ipucu notu), takvim, açık ev, özel günler ve ofis tanıtımı.
import { kit, SIZES, stilF, personF } from './tplkit.js';
import { makeFx } from './effects.js';

const T = (id, o) => ({ id, group: 'dikkat', sizes: SIZES, sectors: ['*'], photos: 0, ...o });
const F = (key, label, def, more = {}) => ({ key, label, def, ...more });
const out = (...a) => ({ bg: 'dark', layers: a.flat(5).filter(Boolean) });
const num = (v, d) => { const n = parseFloat(String(v ?? '').replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : d; };
const shadow = (L, u, o = 45) => { L.effects = [makeFx('drop', { dx: 0, dy: Math.round(12 * u), blur: Math.round(28 * u), opacity: o, color: '#000000' })]; return L; };
const signRow = (K, k, W, H, y, d) => [K.person('kisi', [W * 0.06, y, d, d], 'circle', { ring: false }), K.plate('kisi', [W * 0.09 + d, y - d * 0.025, W * 0.5, d * 1.05], { align: 'left', size: 30 }), k.logo([W * 0.64, y + d * 0.05, W * 0.3, d * 0.85], 'photo', { align: 'r' })];
// döndürülmüş beyaz kartta fotoğraf (kartın merkezi etrafında)
function cardPhoto(k, u, key, b, rot, name, padK = 0.05, bottomK = 3.2) {
  const [x, y, w, h] = b, pad = Math.min(w, h) * padK, ch = h + pad * (1 + bottomK - 1) + pad;
  const card = k.rect([x - pad, y - pad, w + pad * 2, ch], { fill: '#ffffff', name: name + ' kartı' }); card.roles.fill = null; card.rot = rot; shadow(card, u);
  const cx = x + w / 2, cy = y - pad + ch / 2, a = rot * Math.PI / 180, dy = (y + h / 2) - cy;
  const P = k.photo(key, [cx - dy * Math.sin(a) - w / 2, cy + dy * Math.cos(a) - h / 2, w, h], { name }); P.rot = rot;
  return [card, P];
}

export const PACK12 = [
  // 1) İpe asılı fotoğraflar (mandallı)
  T('ko6-ipe-asili', {
    label: 'İpe asılı fotoğraflar', desc: 'Sarkan ip üzerinde mandallı üç fotoğraf kartı, başlık ve fiyat', photos: 3,
    fields: [stilF('Cam'), F('ust', 'El yazısı', 'Yeni ilanımız'), F('baslik', 'Başlık', 'Bahçeli 3+1 dubleks'), F('fiyat', 'Fiyat', '5.400.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.26, ph = pw * 1.05, ys = [H * 0.24, H * 0.27, H * 0.24], xs = [W * 0.06, W * 0.37, W * 0.68], rots = [-5, 3, -3];
      const rope = []; for (let i = 0; i < 30; i++) { const t = i / 29, y = H * 0.215 + Math.sin(t * Math.PI) * H * 0.04; rope.push(k.ellipse([t * W - 4 * u, y, 8 * u, 8 * u], { fill: 'light@0.7', name: 'İp' })); }
      return out(K.bg('spot', { y: 0.4 }),
        K.script('{ust}', [W * 0.06, H * 0.04, W * 0.88, H * 0.08], { size: 70, key: 'ust', name: 'El yazısı' }),
        K.head('{baslik}', [W * 0.06, H * 0.11, W * 0.88, H * 0.08], { size: 64, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        rope,
        [0, 1, 2].map(i => [cardPhoto(k, u, 'foto' + (i + 1), [xs[i], ys[i], pw, ph], rots[i], (i + 1) + '. fotoğraf'),
          K.lk.accent(k.rect([xs[i] + pw * 0.42, ys[i] - H * 0.035, pw * 0.16, H * 0.05], { fill: 'secondary', radius: 6 * u, name: (i + 1) + '. mandal' }))]),
        K.lk.panel(k.rect([W * 0.18, H * 0.66, W * 0.64, H * 0.09], { fill: 'secondary', radius: H * 0.045, name: 'Fiyat zemini' })),
        K.plain('{fiyat}', [W * 0.2, H * 0.66, W * 0.6, H * 0.09], { font: 'heading', w: 900, size: 56, color: 'on:secondary', key: 'fiyat', name: 'Fiyat' }),
        K.foot('split'));
    },
  }),

  // 2) Telefon ekranında ilan
  T('ko6-telefon-ekran', {
    label: 'Telefon ekranında ilan', desc: 'Eğik telefon çerçevesi içinde fotoğraf, yanında başlık, fiyat ve çağrı', photos: 1,
    fields: [stilF('Neon'), F('ust', 'Üst yazı', 'Cebinizdeki fırsat'), F('baslik', 'Başlık', 'Site içinde 2+1'), F('fiyat', 'Fiyat', '3.150.000 ₺'), F('cta', 'Çağrı', 'Detaylar için yazın')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = Math.min(W * 0.42, H * 0.36), ph = pw * 2, px = W * 0.52, py = (H - ph) / 2 - H * 0.03, rot = 8;
      const body = k.rect([px, py, pw, ph], { fill: '#111317', radius: pw * 0.14, name: 'Telefon gövdesi' }); body.roles.fill = null; body.rot = rot; shadow(body, u, 55);
      const scr = k.photo('foto1', [px + pw * 0.05, py + pw * 0.05, pw * 0.9, ph - pw * 0.1], { radius: pw * 0.1, name: 'Ekrandaki fotoğraf' }); scr.rot = rot;
      const notch = k.rect([px + pw * 0.35, py + pw * 0.07, pw * 0.3, pw * 0.07], { fill: '#111317', radius: pw * 0.035, name: 'Çentik' }); notch.roles.fill = null; notch.rot = rot;
      return out(K.bg('diag', { pts: [[0.45, 0], [1, 0], [1, 1], [0.6, 1]] }), body, scr, notch,
        K.script('{ust}', [W * 0.05, H * 0.2, W * 0.45, H * 0.08], { size: 56, align: 'left', key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [W * 0.05, H * 0.29, W * 0.45, H * 0.18], { size: 70, maxLines: 3, upper: false, align: 'left', lh: 1.05, key: 'baslik', name: 'Başlık' }),
        K.head('{fiyat}', [W * 0.05, H * 0.49, W * 0.45, H * 0.08], { size: 60, maxLines: 1, upper: false, align: 'left', color: 'secondary', key: 'fiyat', name: 'Fiyat' }),
        K.pill('{cta}', [W * 0.05, H * 0.6, W * 0.42, H * 0.055], { key: 'cta', size: 22, upper: false }),
        K.foot('logo', { y: H * 0.88 }));
    },
  }),

  // 3) Pencereden bakış: dört bölmeli pencere
  T('ko6-pencere', {
    label: 'Pencereden bakış', desc: 'Dört bölmeli pencere çerçevesi ardında fotoğraf, perdeler, altta başlık', photos: 1,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'Bu manzaraya her sabah uyanın'), F('alt', 'Detaylar', 'Deniz manzaralı 3+1 · {yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, ww = W * 0.72, wh = H * 0.5, wx = (W - ww) / 2, wy = H * 0.08, f = 16 * u;
      return out(k.rect([0, 0, W, H], { fill: 'primary', fill2: 'dark', angle: 180, name: 'Duvar' }),
        k.photo('foto1', [wx, wy, ww, wh], { name: 'Manzara' }),
        K.lk.panel(k.rect([wx - f, wy - f, ww + 2 * f, f * 1.5], { fill: 'light', name: 'Pencere üst' })),
        K.lk.panel(k.rect([wx - f, wy + wh - f * 0.5, ww + 2 * f, f * 2.5], { fill: 'light', name: 'Denizlik' })),
        K.lk.panel(k.rect([wx - f, wy - f, f * 1.5, wh + 2 * f], { fill: 'light', name: 'Pencere sol' })),
        K.lk.panel(k.rect([wx + ww - f * 0.5, wy - f, f * 1.5, wh + 2 * f], { fill: 'light', name: 'Pencere sağ' })),
        K.lk.panel(k.rect([wx + ww / 2 - f / 2, wy, f, wh], { fill: 'light', name: 'Orta kayıt' })),
        K.lk.panel(k.rect([wx, wy + wh * 0.45 - f / 2, ww, f], { fill: 'light', name: 'Yatay kayıt' })),
        K.lk.accent(k.poly([[0, 0], [1, 0], [0.4, 1], [0, 1]], [wx - W * 0.07, wy - f * 2, W * 0.16, wh + f * 3], { fill: 'secondary', name: 'Sol perde' })),
        K.lk.accent(k.poly([[0, 0], [1, 0], [1, 1], [0.6, 1]], [wx + ww - W * 0.09, wy - f * 2, W * 0.16, wh + f * 3], { fill: 'secondary', name: 'Sağ perde' })),
        K.head('{baslik}', [W * 0.06, wy + wh + H * 0.07, W * 0.88, H * 0.14], { size: 66, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, wy + wh + H * 0.21, W * 0.84, H * 0.045], { size: 28, key: 'alt', name: 'Detaylar' }),
        K.foot('split'));
    },
  }),

  // 4) Galeri duvarı: farklı boyda üç çerçeve
  T('ko6-galeri-duvari', {
    label: 'Galeri duvarı (üç çerçeve)', desc: 'Duvarda farklı boyda üç çerçeveli fotoğraf, altta etiket gibi başlık', photos: 3,
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'Her odası ayrı güzel'), F('alt', 'Detaylar', '4+1 · 190 m² · Yeni dekorasyon')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, fr = 14 * u;
      const frame = (i, b) => { const [x, y, w, h] = b; return [K.lk.accent(k.rect([x - fr, y - fr, w + 2 * fr, h + 2 * fr], { fill: 'secondary', name: i + '. çerçeve' })), k.rect([x - fr * 0.3, y - fr * 0.3, w + fr * 0.6, h + fr * 0.6], { fill: '#f4efe6', name: i + '. paspartu' }), k.photo('foto' + i, [x + fr * 0.6, y + fr * 0.6, w - fr * 1.2, h - fr * 1.2], { name: i + '. fotoğraf' })]; };
      return out(k.rect([0, 0, W, H], { fill: 'dark', fill2: 'primary', angle: 170, name: 'Duvar' }),
        frame(1, [W * 0.07, H * 0.08, W * 0.5, H * 0.38]),
        frame(2, [W * 0.63, H * 0.08, W * 0.3, H * 0.18]),
        frame(3, [W * 0.63, H * 0.3, W * 0.3, H * 0.24]),
        K.lk.panel(k.rect([W * 0.07, H * 0.6, W * 0.86, H * 0.17], { fill: 'light', radius: 6 * u, name: 'Müze etiketi' })),
        K.plain('{baslik}', [W * 0.1, H * 0.615, W * 0.8, H * 0.08], { font: 'heading', w: 900, size: 52, maxLines: 1, align: 'left', color: 'on:light', key: 'baslik', name: 'Başlık' }),
        K.plain('{alt}', [W * 0.1, H * 0.695, W * 0.8, H * 0.05], { size: 26, w: 600, align: 'left', color: 'primary', key: 'alt', name: 'Detaylar' }),
        K.foot('split'));
    },
  }),

  // 5) Üç iç içe geçen daire fotoğraf
  T('ko6-uc-daire', {
    label: 'Üç kesişen daire fotoğraf', desc: 'Birbirine geçen üç daire fotoğraf, ortada başlık bandı', photos: 3,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Huzur · Konfor · Doğa'), F('alt', 'Detaylar', 'Göl kenarında yeni yaşam projesi')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.46, H * 0.3), cx = W / 2, cy = H * 0.34;
      const pos = [[cx - d * 0.78, cy - d * 0.6], [cx - d * 0.22, cy - d * 0.6], [cx - d * 0.5, cy - d * 0.12]];
      return out(K.bg('spot', { y: 0.35 }),
        pos.map(([x, y], i) => [K.lk.accent(k.ellipse([x - 8 * u, y - 8 * u, d + 16 * u, d + 16 * u], { fill: 'secondary', name: (i + 1) + '. halka' })), k.photo('foto' + (i + 1), [x, y, d, d], { radius: d / 2, name: (i + 1) + '. fotoğraf' })]),
        K.head('{baslik}', [W * 0.04, cy + d * 0.98, W * 0.92, H * 0.09], { size: 70, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, cy + d * 0.98 + H * 0.09, W * 0.84, H * 0.05], { size: 30, key: 'alt', name: 'Detaylar' }),
        K.foot('split'));
    },
  }),

  // 6) Üç dikey şerit fotoğraf
  T('ko6-dikey-serit', {
    label: 'Üç dikey şerit fotoğraf', desc: 'Boydan üç dikey fotoğraf şeridi, ortadakinin üstünde başlık kartı', photos: 3,
    fields: [stilF('3D'), F('etiket', 'Etiket', 'SATILIK'), F('baslik', 'Başlık', 'Lüks Rezidans'), F('fiyat', 'Fiyat', '9.800.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, g = W * 0.01, sw = (W - 2 * g) / 3, cw = W * 0.7, ch = H * 0.22, cx = (W - cw) / 2, cy = H * 0.56;
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        [0, 1, 2].map(i => k.photo('foto' + (i + 1), [i * (sw + g), 0, sw, H], { name: (i + 1) + '. şerit' })),
        k.rect([0, H * 0.45, W, H * 0.55], { fill: 'dark@0', fill2: 'dark@0.85', angle: 180, name: 'Alt geçiş' }),
        K.lk.panel(k.rect([cx, cy, cw, ch], { fill: 'dark@0.85', radius: 26 * u, name: 'Başlık kartı' })),
        K.pill('{etiket}', [W * 0.35, cy - H * 0.028, W * 0.3, H * 0.05], { key: 'etiket', size: 24 }),
        K.head('{baslik}', [cx + cw * 0.05, cy + ch * 0.18, cw * 0.9, ch * 0.4], { size: 76, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        K.plain('{fiyat}', [cx + cw * 0.05, cy + ch * 0.58, cw * 0.9, ch * 0.3], { font: 'heading', w: 900, size: 50, color: 'secondary^dark', key: 'fiyat', name: 'Fiyat' }),
        K.foot('band', { h: 56 }));
    },
  }),

  // 7) Köşe bandı: fotoğrafın köşesinde çapraz kurdele
  T('ko6-kose-kurdele', {
    label: 'Köşe kurdelesi (fotoğraf)', desc: 'Kart içinde fotoğraf, sağ üst köşede çapraz kurdele, altta bilgiler', photos: 1,
    fields: [stilF('Altın'), F('kurdele', 'Kurdele', 'YENİ'), F('baslik', 'Başlık', 'Bahçe katı 2+1'), F('fiyat', 'Fiyat', '3.480.000 ₺'), F('alt', 'Detaylar', '105 m² · Özel bahçe · Otopark'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.86, cx = (W - cw) / 2, cy = H * 0.05, ph = H * 0.45, d = Math.min(W * 0.13, H * 0.08), rb = W * 0.36, rc = W * 0.1;
      const band = K.lk.accent(k.rect([cx + cw - rc - rb / 2, cy + rc - H * 0.0275, rb, H * 0.055], { fill: 'secondary', name: 'Köşe kurdelesi' })); band.rot = 45;
      const bt = K.plain('{kurdele}', [cx + cw - rc - rb / 2, cy + rc - H * 0.0275, rb, H * 0.055], { font: 'heading', w: 900, size: 32, tr: 150, color: 'on:secondary', key: 'kurdele', name: 'Kurdele yazısı' }); bt.rot = 45;
      return out(K.bg('grad', { angle: 150 }),
        K.lk.panel(k.rect([cx, cy, cw, H * 0.74], { fill: 'light@0.06', radius: 30 * u, name: 'Kart' })),
        k.photo('foto1', [cx, cy, cw, ph], { radius: 30 * u, name: 'Fotoğraf' }),
        band, bt,
        K.head('{baslik}', [cx + cw * 0.05, cy + ph + H * 0.03, cw * 0.9, H * 0.07], { size: 60, maxLines: 1, upper: false, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.head('{fiyat}', [cx + cw * 0.05, cy + ph + H * 0.1, cw * 0.9, H * 0.07], { size: 60, maxLines: 1, upper: false, align: 'left', color: 'secondary', key: 'fiyat', name: 'Fiyat' }),
        K.text('{alt}', [cx + cw * 0.05, cy + ph + H * 0.17, cw * 0.9, H * 0.04], { size: 24, align: 'left', key: 'alt', name: 'Detaylar' }),
        signRow(K, k, W, H, H * 0.85, d));
    },
  }),

  // 8) Daire tipleri tablosu
  T('ko6-daire-tipleri', {
    label: 'Daire tipleri ve fiyatları', desc: 'Üç satırlı tablo: tip, metrekare, fiyat; üstte proje adı', photos: 1,
    fields: [stilF('Krom'), F('proje', 'Proje', 'Çınar Konakları'), F('t1', '1. tip', '1+1'), F('m1', '1. m²', '65 m²'), F('f1', '1. fiyat', '2.150.000 ₺'), F('t2', '2. tip', '2+1'), F('m2', '2. m²', '95 m²'), F('f2', '2. fiyat', '3.200.000 ₺'), F('t3', '3. tip', '3+1'), F('m3', '3. m²', '140 m²'), F('f3', '3. fiyat', '4.600.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, tx = W * 0.06, tw = W * 0.88, y0 = H * 0.44, rh = H * 0.09;
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        k.photo('foto1', [0, 0, W, H * 0.34], { name: 'Proje görseli' }),
        k.rect([0, H * 0.2, W, H * 0.15], { fill: 'dark@0', fill2: 'dark', angle: 180, name: 'Geçiş' }),
        K.head('{proje}', [W * 0.06, H * 0.27, W * 0.88, H * 0.09], { size: 84, maxLines: 1, upper: false, key: 'proje', name: 'Proje' }),
        K.lk.accent(k.rect([tx, y0 - H * 0.055, tw, H * 0.05], { fill: 'secondary', radius: 12 * u, name: 'Tablo başlığı' })),
        [['TİP', 0.04, 'left'], ['ALAN', 0.36, 'center'], ['FİYAT', 0.64, 'right']].map(([lb, f, al]) => K.plain(lb, [tx + tw * f, y0 - H * 0.055, tw * 0.32, H * 0.05], { font: 'heading', w: 900, size: 24, tr: 150, align: al, color: 'on:secondary', name: lb })),
        [1, 2, 3].map(i => { const y = y0 + (i - 1) * rh; return [k.rect([tx, y, tw, rh * 0.9], { fill: i % 2 ? 'light@0.07' : 'light@0.03', radius: 12 * u, name: i + '. satır' }),
          K.plain(`{t${i}}`, [tx + tw * 0.04, y, tw * 0.3, rh * 0.9], { font: 'heading', w: 900, size: 44, align: 'left', key: 't' + i, name: i + '. tip' }),
          K.plain(`{m${i}}`, [tx + tw * 0.36, y, tw * 0.28, rh * 0.9], { size: 32, w: 700, key: 'm' + i, name: i + '. alan' }),
          K.plain(`{f${i}}`, [tx + tw * 0.6, y, tw * 0.36, rh * 0.9], { font: 'heading', size: 34, w: 900, align: 'right', color: 'secondary^dark', key: 'f' + i, name: i + '. fiyat' })]; }),
        K.foot('split'));
    },
  }),

  // 9) Oda ölçüleri listesi
  T('ko6-oda-olculeri', {
    label: 'Oda ölçüleri (m² listesi)', desc: 'Sol yarıda fotoğraf, sağda oda adı ve metrekare listesi, toplam alan', photos: 1,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'ODA ODA'), F('odalar', 'Odalar (oda: m²)', 'Salon: 32 m²\nMutfak: 14 m²\nYatak odası: 18 m²\nÇocuk odası: 12 m²\nBanyo: 7 m²', { type: 'area' }), F('toplam', 'Toplam', '135 m²')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, x = W * 0.46, lw = W * 0.5, y0 = H * 0.2, rh = H * 0.085;
      return out(k.rect([0, 0, W, H], { fill: 'dark', fill2: 'primary', angle: 150, name: 'Zemin' }),
        k.photo('foto1', [0, 0, W * 0.42, H], { name: 'Fotoğraf' }),
        K.lk.accent(K.icon('olcu', [x, H * 0.05, H * 0.08, H * 0.08], { name: 'Ölçü ikonu' })),
        K.head('{baslik}', [x + H * 0.1, H * 0.05, lw - H * 0.1, H * 0.08], { size: 70, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        [0, 1, 2, 3, 4].map(i => { const y = y0 + i * rh; return [k.rect([x, y + rh - 2 * u, lw, 2 * u], { fill: 'light@0.15', name: 'Ayraç' }),
          K.plain(`{odalar:sol${i}}`, [x, y, lw * 0.62, rh], { size: 28, w: 600, align: 'left', key: i ? undefined : 'odalar', name: (i + 1) + '. oda' }),
          K.plain(`{odalar:sag${i}}`, [x + lw * 0.62, y, lw * 0.38, rh], { font: 'heading', size: 32, w: 900, align: 'right', color: 'secondary^dark', name: (i + 1) + '. m²' })]; }),
        K.lk.panel(k.rect([x, y0 + 5 * rh + H * 0.03, lw, H * 0.1], { fill: 'secondary', radius: 20 * u, name: 'Toplam zemini' })),
        K.plain('TOPLAM', [x + lw * 0.06, y0 + 5 * rh + H * 0.03, lw * 0.4, H * 0.1], { font: 'heading', w: 900, size: 26, tr: 150, align: 'left', color: 'on:secondary', name: 'Toplam etiketi' }),
        K.plain('{toplam}', [x + lw * 0.4, y0 + 5 * rh + H * 0.03, lw * 0.54, H * 0.1], { font: 'heading', w: 900, size: 52, align: 'right', color: 'on:secondary', key: 'toplam', name: 'Toplam' }),
        k.logo([x, H * 0.86, lw * 0.7, H * 0.08], 'photo', { align: 'l' }));
    },
  }),

  // 10) Özellik hapları bulutu
  T('ko6-ozellik-haplari', {
    label: 'Özellik hapları (ilan)', desc: 'Üstte fotoğraf, altta sekiz özellik hapı yan yana dizili, fiyat', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Neler var?'), F('liste', 'Özellikler', 'Havuz\nSpor salonu\nGüvenlik\nOtopark\nÇocuk parkı\nJeneratör\nAkıllı ev\nDepreme dayanıklı', { type: 'area' }), F('fiyat', 'Fiyat', '4.900.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, ph = H * 0.4, pw = [0.34, 0.4, 0.3, 0.3, 0.36, 0.3, 0.32, 0.5], rows = [[0, 1], [2, 3, 6], [4, 5], [7]];
      const pills = []; let y = ph + H * 0.13;
      rows.forEach((r, ri) => { const tot = r.reduce((a, i) => a + pw[i], 0) + (r.length - 1) * 0.03; let x = (1 - tot) / 2; r.forEach(i => { pills.push(K.pill(`{liste:satir${i}}`, [W * x, y, W * pw[i], H * 0.055], { size: 24, upper: false, fill: (i + ri) % 2 ? 'secondary' : 'primary', name: (i + 1) + '. özellik', key: i ? undefined : 'liste' })); x += pw[i] + 0.03; }); y += H * 0.07; });
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        k.photo('foto1', [0, 0, W, ph], { name: 'Fotoğraf' }),
        K.lk.accent(k.rect([W * 0.55, ph - H * 0.04, W * 0.45, H * 0.08], { fill: 'secondary', name: 'Fiyat şeridi' })),
        K.plain('{fiyat}', [W * 0.57, ph - H * 0.04, W * 0.4, H * 0.08], { font: 'heading', w: 900, size: 44, color: 'on:secondary', key: 'fiyat', name: 'Fiyat' }),
        K.script('{baslik}', [W * 0.06, ph + H * 0.04, W * 0.88, H * 0.08], { size: 66, key: 'baslik', name: 'Başlık' }),
        pills, K.foot('split'));
    },
  }),

  // 11) Üç halka istatistik
  T('ko6-uc-halka', {
    label: 'Üç halka (rakamlar)', desc: 'Yan yana üç halka içinde büyük sayılar ve açıklamaları',
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'BİR YILDA'), F('s1', '1. sayı', '120'), F('a1', '1. açıklama', 'Satış'), F('s2', '2. sayı', '85'), F('a2', '2. açıklama', 'Kiralama'), F('s3', '3. sayı', '300+'), F('a3', '3. açıklama', 'Değerleme')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.28, H * 0.18), g = (W - 3 * d) / 4, y = H * 0.32;
      return out(K.bg('rays', { y: 0.4 }),
        K.head('{baslik}', [W * 0.06, H * 0.1, W * 0.88, H * 0.12], { size: 130, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        [1, 2, 3].map(i => { const x = g + (i - 1) * (d + g), yy = y + (i === 2 ? H * 0.08 : 0); return [
          K.lk.accent(k.ellipse([x, yy, d, d], { stroke: 'secondary', sw: 10 * u, name: i + '. halka' })),
          K.head(`{s${i}}`, [x + d * 0.08, yy + d * 0.28, d * 0.84, d * 0.44], { size: 90, maxLines: 1, upper: false, key: 's' + i, name: i + '. sayı' }),
          K.text(`{a${i}}`, [x - g * 0.4, yy + d + H * 0.02, d + g * 0.8, H * 0.045], { size: 28, w: 800, upper: true, tr: 100, key: 'a' + i, name: i + '. açıklama' })]; }),
        K.foot('split'));
    },
  }),

  // 12) Mutlu aile sayısı: küçük ev ikonları
  T('ko6-ev-izgara', {
    label: 'Mutlu aile sayısı (ev ızgarası)', desc: 'Dev sayı, altında küçük ev ikonlarından desen, teşekkür',
    fields: [stilF('3D'), F('sayi', 'Sayı', '1.250'), F('baslik', 'Başlık', 'AİLEYİ EVİNE KAVUŞTURDUK'), F('alt', 'Mesaj', 'Sıradaki siz olun')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = W * 0.07, cols = 10, rows = 4, x0 = (W - cols * s * 1.3) / 2 + s * 0.15, y0 = H * 0.5;
      const houses = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const on = r * cols + c < 33; const L = K.icon('ev', [x0 + c * s * 1.3, y0 + r * s * 1.25, s, s], { fill: on ? 'secondary' : 'light@0.15', name: 'Ev' }); houses.push(on ? K.lk.accent(L) : L); }
      return out(K.bg('grad', { angle: 160 }),
        K.head('{sayi}', [W * 0.04, H * 0.06, W * 0.92, H * 0.24], { size: 300, maxLines: 1, upper: false, key: 'sayi', name: 'Sayı' }),
        K.head('{baslik}', [W * 0.06, H * 0.3, W * 0.88, H * 0.14], { size: 70, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        houses,
        K.script('{alt}', [W * 0.06, y0 + rows * s * 1.25 + H * 0.01, W * 0.88, H * 0.07], { size: 60, key: 'alt', name: 'Mesaj' }),
        K.foot('split'));
    },
  }),

  // 13) Yol haritası: kıvrımlı yol, dört durak
  T('ko6-yol-haritasi', {
    label: 'Yol haritası (kıvrımlı yol)', desc: 'Kıvrılan yol üzerinde dört numaralı durak ve açıklamaları',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'EV ALMA YOLCULUĞU'), F('a1', '1. durak', 'Bütçeyi belirle'), F('a2', '2. durak', 'Evleri gez'), F('a3', '3. durak', 'Ekspertiz ve kredi'), F('a4', '4. durak', 'Tapu ve anahtar')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, dots = [], pts = [];
      for (let i = 0; i <= 60; i++) { const t = i / 60, x = W * (0.5 + Math.sin(t * Math.PI * 3) * 0.32), y = H * (0.2 + t * 0.6); pts.push([x, y]); if (i % 2 === 0) dots.push(k.ellipse([x - 9 * u, y - 9 * u, 18 * u, 18 * u], { fill: 'light@0.25', name: 'Yol' })); }
      const stops = [8, 25, 42, 58].map(i => pts[i]), d = Math.min(W * 0.11, H * 0.07);
      return out(K.bg('spot', { y: 0.5 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.12], { size: 80, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        dots,
        stops.map(([x, y], i) => { const R = x < W / 2; return [K.lk.accent(k.ellipse([x - d / 2, y - d / 2, d, d], { fill: 'secondary', name: (i + 1) + '. durak' })),
          K.plain(String(i + 1), [x - d / 2, y - d / 2, d, d], { font: 'heading', w: 900, size: 36, color: 'on:secondary', name: (i + 1) + '. numara' }),
          K.plain(`{a${i + 1}}`, R ? [x + d * 0.7, y - H * 0.03, W * 0.94 - x - d * 0.7, H * 0.06] : [W * 0.06, y - H * 0.03, x - d * 0.7 - W * 0.06, H * 0.06], { font: 'heading', w: 800, size: 30, maxLines: 2, lh: 1.05, align: R ? 'left' : 'right', key: 'a' + (i + 1), name: (i + 1) + '. açıklama' })]; }),
        K.foot('split'));
    },
  }),

  // 14) Bölge haritası: stil harita, üç iğne
  T('ko6-bolge-haritasi', {
    label: 'Bölge haritası (iğneli)', desc: 'Çizgisel harita, üç iğne ve etiketleri, mahalle adı başlıkta',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'BÖLGEDEKİ İLANLARIMIZ'), F('p1', '1. etiket', 'Merkez · 3+1'), F('p2', '2. etiket', 'Sahil · 2+1'), F('p3', '3. etiket', 'Çarşı · Dükkân')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, mx = W * 0.06, my = H * 0.18, mw = W * 0.88, mh = H * 0.58, roads = [];
      [[0.1, 0, 0.12, 1, 0.03], [0.55, 0, 0.45, 1, 0.02], [0, 0.3, 1, 0.38, 0.025], [0, 0.72, 1, 0.65, 0.02], [0.75, 0, 0.9, 1, 0.012]].forEach(([x1, y1, x2, y2, w], i) => {
        const len = Math.hypot((x2 - x1) * mw, (y2 - y1) * mh), a = Math.atan2((y2 - y1) * mh, (x2 - x1) * mw) * 180 / Math.PI;
        const R = k.rect([mx + (x1 + x2) / 2 * mw - len / 2, my + (y1 + y2) / 2 * mh - W * w / 2, len, W * w], { fill: 'light@0.18', name: 'Yol' }); R.rot = a; roads.push(R); });
      const pins = [[0.28, 0.18], [0.7, 0.5], [0.3, 0.6]], s = Math.min(W * 0.12, H * 0.08);
      return out(K.bg('grad', { angle: 180 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.11], { size: 70, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        K.lk.panel(k.rect([mx, my, mw, mh], { fill: 'light@0.05', radius: 30 * u, name: 'Harita' })),
        k.ellipse([mx + mw * 0.6, my + mh * 0.05, mw * 0.36, mh * 0.2], { fill: 'secondary@0.12', name: 'Park' }),
        roads,
        pins.map(([px, py], i) => { const x = mx + px * mw, y = my + py * mh, lx = px > 0.5 ? x - s * 0.4 - W * 0.36 : x + s * 0.4; return [K.lk.accent(K.icon('konum', [x - s / 2, y - s, s, s], { name: (i + 1) + '. iğne' })),
          K.lk.panel(k.rect([lx, y - s * 0.85, W * 0.36, s * 0.6], { fill: 'dark@0.8', radius: s * 0.3, name: (i + 1) + '. etiket zemini' })),
          K.plain(`{p${i + 1}}`, [lx + W * 0.01, y - s * 0.85, W * 0.34, s * 0.6], { size: 22, w: 700, key: 'p' + (i + 1), name: (i + 1) + '. etiket' })]; }),
        K.foot('split'));
    },
  }),

  // 15) Güneş alan cephe
  T('ko6-gunes-cephe', {
    label: 'Güneş alan ev', desc: 'Büyük güneş ve ışınları, fotoğraf yarım daire içinde, cephe bilgisi', photos: 1,
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'Gün boyu güneş'), F('cephe', 'Cephe', 'Güney ve batı cephe'), F('alt', 'Detaylar', 'Kışın ısınma gideri yarı yarıya')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = W * 0.9, cy = H * 0.58;
      const P = k.photo('foto1', [(W - d) / 2, cy - d / 2, d, d], { mask: 'poly', name: 'Fotoğraf' }); P.maskPoly = Array.from({ length: 33 }, (_, i) => { const a = Math.PI + i / 32 * Math.PI; return [0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5]; });
      return out(K.bg('rays', { y: 0.5, n: 18 }),
        K.lk.accent(K.icon('gunes', [W * 0.36, H * 0.05, W * 0.28, W * 0.28], { name: 'Güneş' })),
        P, k.rect([(W - d) / 2, cy - 3 * u, d, 6 * u], { fill: 'secondary', name: 'Ufuk çizgisi' }),
        K.script('{baslik}', [W * 0.04, cy + H * 0.03, W * 0.92, H * 0.1], { size: 100, key: 'baslik', name: 'Başlık' }),
        K.head('{cephe}', [W * 0.06, cy + H * 0.13, W * 0.88, H * 0.06], { size: 50, maxLines: 1, key: 'cephe', name: 'Cephe' }),
        K.text('{alt}', [W * 0.08, cy + H * 0.2, W * 0.84, H * 0.04], { size: 26, key: 'alt', name: 'Detaylar' }),
        K.foot('split'));
    },
  }),

  // 16) Enerji sınıfı etiketi
  T('ko6-enerji-sinifi', {
    label: 'Enerji sınıfı (A–G)', desc: 'Renkli A’dan G’ye basamak çubukları, evin sınıfı oklu işaretle',
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'ENERJİ KİMLİĞİ'), F('sinif', 'Sınıf (A–G)', 'A'), F('alt', 'Mesaj', 'Daha az fatura, daha çok konfor')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, L = 'ABCDEFG', cols = ['#1a9b48', '#4cb748', '#b5d334', '#f5e51d', '#f6b31b', '#ee7320', '#e2231a'], y0 = H * 0.2, rh = H * 0.07;
      const pick = Math.max(0, L.indexOf(String(ctx.fields?.sinif ?? 'A').trim().toUpperCase()[0] || 'A'));
      return out(K.bg('grad', { angle: 160 }),
        K.lk.accent(K.icon('simsek', [W * 0.06, H * 0.05, H * 0.09, H * 0.09], { name: 'Şimşek' })),
        K.head('{baslik}', [W * 0.08 + H * 0.09, H * 0.05, W * 0.86 - H * 0.09, H * 0.09], { size: 76, maxLines: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        [...L].map((c, i) => { const w = W * (0.3 + i * 0.07), y = y0 + i * rh; const bar = k.poly([[0, 0], [0.92, 0], [1, 0.5], [0.92, 1], [0, 1]], [W * 0.06, y, w, rh * 0.82], { fill: cols[i], name: c + ' çubuğu' }); bar.roles.fill = null;
          return [bar, K.plain(c, [W * 0.08, y, W * 0.1, rh * 0.82], { font: 'heading', w: 900, size: 40, color: '#ffffff', name: c }), i === pick ? [K.lk.accent(k.poly([[0.25, 0], [1, 0], [1, 1], [0.25, 1], [0, 0.5]], [W * 0.74, y - rh * 0.1, W * 0.2, rh], { fill: 'light', name: 'Sınıf oku' })), K.plain('{sinif}', [W * 0.78, y - rh * 0.1, W * 0.16, rh], { font: 'heading', w: 900, size: 50, color: cols[i], key: 'sinif', name: 'Sınıf' })] : null]; }),
        K.script('{alt}', [W * 0.06, y0 + 7 * rh + H * 0.03, W * 0.88, H * 0.07], { size: 56, key: 'alt', name: 'Mesaj' }),
        K.foot('split'));
    },
  }),

  // 17) Kira getirisi: madeni para yığınları
  T('ko6-kira-getirisi', {
    label: 'Kira getirisi (para yığını)', desc: 'Yükselen madeni para yığınları, yıllık getiri yüzdesi, amorti süresi',
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'YATIRIMLIK DAİRE'), F('getiri', 'Yıllık getiri', '%7'), F('amorti', 'Amorti', 'Kendini 14 yılda öder'), F('kira', 'Kira', 'Aylık kira 22.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.16, ch = H * 0.025, base = H * 0.66, coins = [];
      [3, 5, 8, 11].forEach((n, c) => { for (let i = 0; i < n; i++) { const x = W * 0.1 + c * W * 0.2, y = base - i * ch * 1.05; coins.push(K.lk.accent(k.ellipse([x, y, cw, ch * 1.6], { fill: 'secondary', stroke: 'dark@0.35', sw: 2 * u, name: 'Madeni para' }))); } });
      return out(K.bg('spot', { y: 0.5 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 84, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.head('{getiri}', [W * 0.5, H * 0.16, W * 0.46, H * 0.15], { size: 200, maxLines: 1, upper: false, align: 'right', color: 'secondary', key: 'getiri', name: 'Getiri' }),
        K.plain('YILLIK GETİRİ', [W * 0.5, H * 0.31, W * 0.46, H * 0.04], { size: 24, w: 800, tr: 150, align: 'right', name: 'Getiri etiketi' }),
        coins,
        k.rect([W * 0.06, base + ch * 1.8, W * 0.88, 3 * u], { fill: 'light@0.3', name: 'Taban' }),
        K.text('{amorti}', [W * 0.06, base + H * 0.06, W * 0.88, H * 0.05], { size: 38, w: 800, key: 'amorti', name: 'Amorti' }),
        K.text('{kira}', [W * 0.06, base + H * 0.115, W * 0.88, H * 0.04], { size: 28, key: 'kira', name: 'Kira' }),
        K.foot('split'));
    },
  }),

  // 18) Aylık rapor: dört gösterge kutusu
  T('ko6-aylik-rapor', {
    label: 'Aylık rapor (4 gösterge)', desc: 'Ay adı, dört gösterge kutusu: sayı, ad ve küçük artış oku',
    fields: [stilF('Neon'), F('ay', 'Ay', 'KASIM RAPORU'), F('s1', '1. sayı', '14'), F('a1', '1. ad', 'Satış'), F('s2', '2. sayı', '9'), F('a2', '2. ad', 'Kiralama'), F('s3', '3. sayı', '420'), F('a3', '3. ad', 'Ev gezisi'), F('s4', '4. sayı', '36'), F('a4', '4. ad', 'Değerleme')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.42, ch = H * 0.26, ic = ['anahtar', 'ev', 'goz', 'ekspertiz'];
      return out(K.bg('grad', { angle: 200 }),
        K.head('{ay}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 90, maxLines: 1, align: 'left', key: 'ay', name: 'Ay' }),
        K.lk.accent(k.rect([W * 0.06, H * 0.155, W * 0.25, 6 * u], { fill: 'secondary', name: 'Çizgi' })),
        [1, 2, 3, 4].map(i => { const x = W * 0.06 + ((i - 1) % 2) * (cw + W * 0.04), y = H * 0.2 + Math.floor((i - 1) / 2) * (ch + H * 0.03); return [
          K.lk.panel(k.rect([x, y, cw, ch], { fill: 'light@0.07', radius: 26 * u, name: i + '. kutu' })),
          K.icon(ic[i - 1], [x + cw * 0.08, y + ch * 0.1, ch * 0.22, ch * 0.22], { name: i + '. ikon' }),
          K.lk.accent(k.poly([[0.5, 0], [1, 1], [0, 1]], [x + cw * 0.78, y + ch * 0.12, cw * 0.1, ch * 0.12], { fill: 'secondary', name: 'Artış oku' })),
          K.head(`{s${i}}`, [x + cw * 0.06, y + ch * 0.36, cw * 0.88, ch * 0.38], { size: 130, maxLines: 1, upper: false, align: 'left', key: 's' + i, name: i + '. sayı' }),
          K.plain(`{a${i}}`, [x + cw * 0.08, y + ch * 0.76, cw * 0.84, ch * 0.16], { size: 26, w: 700, upper: true, tr: 100, align: 'left', color: 'light@0.8', key: 'a' + i, name: i + '. ad' })]; }),
        K.foot('split'));
    },
  }),

  // 19) Portföy kategorileri: yatay çubuklar
  T('ko6-portfoy-cubuk', {
    label: 'Portföyümüz (yatay çubuklar)', desc: 'Toplam ilan sayısı ve dört kategoride ilan sayısı yatay çubuklarla',
    fields: [stilF('Cam'), F('toplam', 'Toplam', '85'), F('baslik', 'Başlık', 'İLAN PORTFÖYÜMÜZDE'), F('liste', 'Kategoriler (ad: sayı)', 'Daire: 40\nMüstakil ev: 18\nArsa: 15\nİşyeri: 12', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, y0 = H * 0.42, rh = H * 0.1, bw = W * 0.88;
      const rows = String(ctx.fields?.liste ?? 'Daire: 40\nMüstakil ev: 18\nArsa: 15\nİşyeri: 12').split('\n').map(r => num(String(r).split(/[:\-–]/).pop(), 0)).slice(0, 4);
      const max = Math.max(1, ...rows);
      return out(K.bg('spot', { y: 0.25 }),
        K.head('{toplam}', [W * 0.04, H * 0.05, W * 0.92, H * 0.22], { size: 280, maxLines: 1, upper: false, key: 'toplam', name: 'Toplam' }),
        K.head('{baslik}', [W * 0.06, H * 0.27, W * 0.88, H * 0.08], { size: 60, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        [0, 1, 2, 3].map(i => { const y = y0 + i * rh, f = (rows[i] || 0) / max; return [
          K.plain(`{liste:sol${i}}`, [W * 0.06, y, bw * 0.6, rh * 0.4], { size: 26, w: 700, align: 'left', key: i ? undefined : 'liste', name: (i + 1) + '. kategori' }),
          K.plain(`{liste:sag${i}}`, [W * 0.06 + bw * 0.6, y, bw * 0.4, rh * 0.4], { font: 'heading', size: 28, w: 900, align: 'right', color: 'secondary^dark', name: (i + 1) + '. sayı' }),
          k.rect([W * 0.06, y + rh * 0.45, bw, rh * 0.3], { fill: 'light@0.1', radius: rh * 0.15, name: 'Çubuk zemini' }),
          K.lk.accent(k.rect([W * 0.06, y + rh * 0.45, Math.max(bw * 0.04, bw * f), rh * 0.3], { fill: 'secondary', radius: rh * 0.15, name: (i + 1) + '. çubuk' }))]; }),
        K.foot('split'));
    },
  }),

  // 20) Konuşma balonu alıntı + daire kişi altta
  T('ko6-balon-alinti', {
    label: 'Danışmandan söz (balon)', desc: 'Büyük konuşma balonu içinde söz, balonun ucunda daire kişi ve adı',
    fields: [stilF('Krom'), F('soz', 'Söz', 'Ev almak bir karar değil, bir hayalin başlangıcıdır. O hayali birlikte kuralım.', { type: 'area' }), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = W * 0.86, bh = H * 0.42, bx = (W - bw) / 2, by = H * 0.08, d = Math.min(W * 0.3, H * 0.19);
      return out(K.bg('dots', { n: 30 }),
        K.lk.panel(k.rect([bx, by, bw, bh], { fill: 'light', radius: 50 * u, name: 'Balon' })),
        K.lk.panel(k.poly([[0, 0], [1, 0], [0.3, 1]], [W * 0.4, by + bh - 2 * u, W * 0.14, H * 0.07], { fill: 'light', name: 'Balon ucu' })),
        K.head('“', [bx + bw * 0.04, by - H * 0.02, bw * 0.3, H * 0.16], { size: 300, maxLines: 1, align: 'left', color: 'secondary', name: 'Tırnak' }),
        K.plain('{soz}', [bx + bw * 0.08, by + bh * 0.22, bw * 0.84, bh * 0.66], { font: 'heading', w: 800, size: 46, maxLines: 5, lh: 1.2, color: 'on:light', key: 'soz', name: 'Söz' }),
        K.person('kisi', [W * 0.36, by + bh + H * 0.08, d, d], 'circle'),
        K.plate('kisi', [W * 0.08, by + bh + H * 0.1 + d, W * 0.84, H * 0.09], { size: 46 }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 21) Kartvizit: ön ve arka yüz
  T('ko6-kartvizit', {
    label: 'Kartvizit (ön ve arka)', desc: 'Üst üste iki kartvizit: önde ad, unvan, telefon; arkada logo',
    fields: [stilF('Krom'), personF(), F('baslik', 'Başlık', 'Bir telefon kadar yakınız'), F('eposta2', 'E-posta', '{eposta|web}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.74, ch = cw * 0.58, d = ch * 0.5;
      const back = shadow(k.rect([W * 0.2, H * 0.12, cw, ch], { fill: 'primary', fill2: 'dark', angle: 130, radius: 20 * u, name: 'Arka yüz' }), u); back.rot = 8;
      const logo = k.logo([W * 0.2 + cw * 0.2, H * 0.12 + ch * 0.3, cw * 0.6, ch * 0.4], 'dark', { align: 'c' }); logo.rot = 8;
      const fx = W * 0.06, fy = H * 0.12 + ch * 0.75;
      return out(K.bg('grad', { angle: 200 }), back, logo,
        shadow(k.rect([fx, fy, cw, ch], { fill: 'light', radius: 20 * u, name: 'Ön yüz' }), u),
        K.lk.accent(k.rect([fx, fy, cw * 0.035, ch], { fill: 'secondary', name: 'Kenar şeridi' })),
        K.person('kisi', [fx + cw * 0.07, fy + ch * 0.12, d, d], 'circle', { ring: false }),
        K.plain('{kisi}', [fx + cw * 0.1 + d, fy + ch * 0.12, cw * 0.84 - d, ch * 0.18], { font: 'heading', w: 900, size: 34, maxLines: 1, align: 'left', color: 'on:light', name: 'Ad soyad' }),
        K.plain('{kisi.unvan}', [fx + cw * 0.1 + d, fy + ch * 0.3, cw * 0.84 - d, ch * 0.12], { size: 20, w: 600, align: 'left', color: 'primary', name: 'Unvan' }),
        K.icon('telefon', [fx + cw * 0.07, fy + ch * 0.7, ch * 0.1, ch * 0.1], { name: 'Telefon ikonu' }),
        K.plain('{kisi.telefon|telefon}', [fx + cw * 0.07 + ch * 0.14, fy + ch * 0.68, cw * 0.7, ch * 0.14], { font: 'heading', w: 800, size: 28, align: 'left', color: 'on:light', name: 'Telefon' }),
        K.plain('{eposta2}', [fx + cw * 0.07, fy + ch * 0.83, cw * 0.86, ch * 0.1], { size: 18, w: 600, align: 'left', color: 'primary', key: 'eposta2', name: 'E-posta' }),
        K.script('{baslik}', [W * 0.06, fy + ch + H * 0.06, W * 0.88, H * 0.08], { size: 64, key: 'baslik', name: 'Başlık' }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 22) Bu mu, şu mu: iki fotoğraf ve VS
  T('ko6-bu-mu-su-mu', {
    label: 'Bu mu, şu mu? (iki seçenek)', desc: 'Yan yana iki fotoğraf, ortada VS dairesi, altında seçenek adları', photos: 2,
    fields: [stilF('3D'), F('baslik', 'Başlık', 'HANGİSİ SİZİN TARZINIZ?'), F('a', '1. seçenek', 'Şehir dairesi'), F('b', '2. seçenek', 'Bahçeli müstakil'), F('alt', 'Çağrı', 'Yorumlarda yazın')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, g = W * 0.02, pw = (W - g) / 2, ph = H * 0.5, py = H * 0.2, d = Math.min(W * 0.22, H * 0.14);
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.88, H * 0.13], { size: 76, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        k.photo('foto1', [0, py, pw, ph], { name: '1. fotoğraf' }), k.photo('foto2', [pw + g, py, pw, ph], { name: '2. fotoğraf' }),
        K.lk.accent(k.ellipse([(W - d) / 2, py + ph / 2 - d / 2, d, d], { fill: 'secondary', stroke: 'dark', sw: 8 * u, name: 'VS dairesi' })),
        K.plain('VS', [(W - d) / 2, py + ph / 2 - d / 2, d, d], { font: 'heading', w: 900, size: 60, color: 'on:secondary', name: 'VS' }),
        K.plain('A', [W * 0.04, py + H * 0.02, W * 0.1, H * 0.06], { font: 'heading', w: 900, size: 60, name: 'A' }),
        K.plain('B', [W * 0.86, py + H * 0.02, W * 0.1, H * 0.06], { font: 'heading', w: 900, size: 60, name: 'B' }),
        K.text('{a}', [W * 0.02, py + ph + H * 0.025, pw - W * 0.04, H * 0.06], { size: 34, w: 800, maxLines: 2, key: 'a', name: '1. seçenek' }),
        K.text('{b}', [pw + g + W * 0.02, py + ph + H * 0.025, pw - W * 0.04, H * 0.06], { size: 34, w: 800, maxLines: 2, key: 'b', name: '2. seçenek' }),
        K.script('{alt}', [W * 0.06, py + ph + H * 0.1, W * 0.88, H * 0.06], { size: 54, key: 'alt', name: 'Çağrı' }),
        K.foot('split'));
    },
  }),

  // 23) Yapışkan not: ipucu
  T('ko6-yapiskan-not', {
    label: 'İpucu (yapışkan not)', desc: 'İğneli sarı yapışkan not üzerinde numaralı ipucu, el yazısı',
    fields: [stilF('Cam'), F('no', 'Numara', 'İpucu #3'), F('ipucu', 'İpucu', 'Evi gezerken musluğu açın, su basıncını mutlaka kontrol edin.', { type: 'area' }), F('alt', 'Alt yazı', 'Her hafta bir ipucu için takipte kalın')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, nw = W * 0.74, nh = Math.min(nw, H * 0.5), nx = (W - nw) / 2, ny = H * 0.1, rot = -3;
      const note = shadow(k.rect([nx, ny, nw, nh], { fill: '#ffe680', fill2: '#ffd84d', angle: 160, name: 'Yapışkan not' }), u, 40); note.roles.fill = null; note.rot = rot;
      const fold = k.poly([[1, 0], [1, 1], [0, 1]], [nx + nw - nw * 0.14, ny + nh - nw * 0.14, nw * 0.14, nw * 0.14], { fill: '#e8c23a', name: 'Kıvrık köşe' }); fold.roles.fill = null; fold.rot = rot;
      const no = K.plain('{no}', [nx + nw * 0.08, ny + nh * 0.1, nw * 0.84, nh * 0.14], { font: 'script', size: 64, color: '#5a4300', align: 'left', key: 'no', name: 'Numara' }); no.roles.fill = null; no.rot = rot;
      const ip = K.plain('{ipucu}', [nx + nw * 0.08, ny + nh * 0.28, nw * 0.84, nh * 0.6], { font: 'heading', w: 800, size: 46, maxLines: 6, lh: 1.2, color: '#2b2310', align: 'left', key: 'ipucu', name: 'İpucu' }); ip.roles.fill = null; ip.rot = rot;
      return out(K.bg('grad', { angle: 150 }), note, fold, no, ip,
        K.lk.accent(k.ellipse([W / 2 - W * 0.03, ny - W * 0.02, W * 0.06, W * 0.06], { fill: 'secondary', name: 'İğne' })),
        K.text('{alt}', [W * 0.08, ny + nh + H * 0.06, W * 0.84, H * 0.05], { size: 30, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 24) Taşınma kontrol listesi
  T('ko6-tasinma-listesi', {
    label: 'Taşınma kontrol listesi', desc: 'Kutucuklu liste, bazıları işaretli; taşınma günü için hatırlatma',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'TAŞINMA LİSTESİ'), F('liste', 'Maddeler', 'Abonelikleri taşı\nAdres değişikliği bildir\nKoli ve bant al\nNakliyeci ayarla\nAnahtarları teslim al\nKomşulara merhaba de', { type: 'area' }), F('isaret', 'İşaretli madde sayısı', '3')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, n = Math.max(0, Math.min(6, Math.round(num(ctx.fields?.isaret, 3)))), y0 = H * 0.3, rh = H * 0.07, b = rh * 0.55, bx = W * 0.14, bw = W * 0.72;
      return out(K.bg('diag'),
        K.head('{baslik}', [W * 0.06, H * 0.04, W * 0.88, H * 0.1], { size: 76, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.lk.panel(k.rect([bx, H * 0.18, bw, rh * 6 + H * 0.17], { fill: '#8a5a32', radius: 24 * u, name: 'Pano' })),
        k.rect([bx + bw * 0.04, H * 0.2, bw * 0.92, rh * 6 + H * 0.13], { fill: '#f7f3ea', radius: 10 * u, name: 'Kâğıt' }),
        K.lk.accent(k.rect([W / 2 - bw * 0.16, H * 0.16, bw * 0.32, H * 0.06], { fill: 'secondary', radius: 12 * u, name: 'Kıskaç' })),
        K.lk.accent(K.icon('koli', [W / 2 - H * 0.022, H * 0.235, H * 0.045, H * 0.045], { fill: 'primary', name: 'Koli' })),
        [0, 1, 2, 3, 4, 5].map(i => { const y = y0 + i * rh, on = i < n; return [
          on ? k.rect([bx + bw * 0.1, y + (rh - b) / 2, b, b], { fill: 'primary', radius: 6 * u, name: 'İşaretli kutu' }) : k.rect([bx + bw * 0.1, y + (rh - b) / 2, b, b], { stroke: 'primary@0.6', sw: 3 * u, radius: 6 * u, name: 'Boş kutu' }),
          on ? K.icon('onay', [bx + bw * 0.1 + b * 0.15, y + (rh - b) / 2 + b * 0.15, b * 0.7, b * 0.7], { fill: 'on:primary', name: 'Tik' }) : null,
          K.plain(`{liste:satir${i}}`, [bx + bw * 0.14 + b, y, bw * 0.78 - b, rh], { size: 26, w: 600, align: 'left', color: on ? '#9a958c' : '#1b1d22', key: i ? undefined : 'liste', name: (i + 1) + '. madde' })]; }),
        K.foot('split'));
    },
  }),

  // 25) Gerekli belgeler ızgarası
  T('ko6-belgeler', {
    label: 'Gerekli belgeler (ızgara)', desc: 'Altı belge kartı: ikon ve belge adı, satış ya da kiralama için',
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'SATIŞ İÇİN GEREKEN BELGELER'), F('liste', 'Belgeler', 'Tapu fotokopisi\nKimlik kartı\nDeprem sigortası\nVesikalık fotoğraf\nBelediye değeri\nEnerji kimlik belgesi', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.24, H * 0.15), g = (W - 3 * d) / 4, ic = ['tapu', 'kart', 'kalkan', 'kamera', 'bina', 'simsek'];
      return out(K.bg('rays', { y: 0.5, n: 12 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.14], { size: 70, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        [0, 1, 2, 3, 4, 5].map(i => { const x = g + (i % 3) * (d + g), y = H * 0.23 + Math.floor(i / 3) * (d + H * 0.13); return [
          K.lk.accent(k.ellipse([x, y, d, d], { fill: i % 2 ? 'primary' : 'secondary', stroke: 'secondary', sw: 4 * u, name: (i + 1) + '. daire' })),
          K.icon(ic[i], [x + d * 0.28, y + d * 0.28, d * 0.44, d * 0.44], { fill: i % 2 ? 'light' : 'on:secondary', name: (i + 1) + '. ikon' }),
          K.plain(`{liste:satir${i}}`, [x - g * 0.45, y + d + H * 0.01, d + g * 0.9, H * 0.08], { size: 24, w: 700, maxLines: 2, lh: 1.1, key: i ? undefined : 'liste', name: (i + 1) + '. belge' })]; }),
        K.foot('split'));
    },
  }),

  // 26) Emlak sözlüğü
  T('ko6-sozluk', {
    label: 'Emlak sözlüğü (kelime)', desc: 'Sözlük maddesi gibi: kelime, okunuş, tür ve açıklama',
    fields: [stilF('Cam'), F('ust', 'Üst yazı', 'Emlak sözlüğü'), F('kelime', 'Kelime', 'İskân'), F('tur', 'Tür', 'isim · yapı'), F('anlam', 'Anlamı', 'Binanın projeye uygun yapıldığını ve oturulabilir olduğunu gösteren belediye belgesi.', { type: 'area' }), F('ornek', 'Örnek', '“İskânı olmayan eve kredi çıkmaz.”')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx;
      return out(k.rect([0, 0, W, H], { fill: '#f4efe6', name: 'Sayfa' }),
        k.rect([W * 0.12, 0, 3 * u, H], { fill: '#e3a5a3', name: 'Kenar çizgisi' }),
        K.lk.accent(k.rect([0, 0, W, H * 0.12], { fill: 'primary', name: 'Üst bant' })),
        K.plain('{ust}', [W * 0.06, H * 0.03, W * 0.88, H * 0.06], { font: 'heading', w: 800, size: 32, tr: 200, upper: true, align: 'left', color: 'on:primary', key: 'ust', name: 'Üst yazı' }),
        K.plain('{kelime}', [W * 0.16, H * 0.2, W * 0.78, H * 0.14], { font: 'heading', w: 900, size: 130, align: 'left', color: 'primary', key: 'kelime', name: 'Kelime' }),
        K.plain('{tur}', [W * 0.16, H * 0.34, W * 0.78, H * 0.05], { font: 'script', size: 44, align: 'left', color: '#8a6d3b', key: 'tur', name: 'Tür' }),
        k.rect([W * 0.16, H * 0.405, W * 0.7, 2 * u], { fill: '#cfc8bb', name: 'Ayraç' }),
        K.plain('{anlam}', [W * 0.16, H * 0.43, W * 0.76, H * 0.2], { size: 36, w: 500, maxLines: 5, lh: 1.35, align: 'left', color: '#1b1d22', key: 'anlam', name: 'Anlamı' }),
        K.plain('{ornek}', [W * 0.16, H * 0.65, W * 0.76, H * 0.08], { size: 30, w: 600, maxLines: 2, align: 'left', color: '#8a6d3b', key: 'ornek', name: 'Örnek' }),
        k.rect([0, H * 0.84, W, H * 0.16], { fill: 'primary', name: 'Alt bant' }),
        K.foot('split'));
    },
  }),

  // 27) Doğru sanılan yanlış (mit / gerçek)
  T('ko6-mit-gercek', {
    label: 'Doğru bilinen yanlış', desc: 'Üstte üstü çizili yanlış inanış, altta gerçek; çarpı ve tik rozetleri',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'DOĞRU BİLİNEN YANLIŞ'), F('mit', 'Yanlış', 'Kış aylarında ev satılmaz.', { type: 'area' }), F('gercek', 'Gerçek', 'Kışın alıcı az ama ciddidir; doğru fiyatla satış hızlı olur.', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.14, H * 0.09);
      return out(K.bg('split', { at: 0.5, fill: 'secondary@0.12' }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 76, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        k.ellipse([W * 0.06, H * 0.2, s, s], { fill: '#e0484f', name: 'Çarpı rozeti' }),
        K.plain('✕', [W * 0.06, H * 0.2, s, s], { font: 'heading', w: 900, size: 60, color: '#ffffff', name: 'Çarpı' }),
        K.plain('YANLIŞ', [W * 0.1 + s, H * 0.2, W * 0.5, s], { font: 'heading', w: 900, size: 34, tr: 150, align: 'left', color: '#e0484f', name: 'Yanlış etiketi' }),
        K.plain('{mit}', [W * 0.06, H * 0.22 + s, W * 0.88, H * 0.15], { font: 'heading', w: 800, size: 50, maxLines: 3, lh: 1.15, align: 'left', color: 'light@0.6', key: 'mit', name: 'Yanlış' }),
        K.lk.accent(k.ellipse([W * 0.06, H * 0.54, s, s], { fill: 'secondary', name: 'Tik rozeti' })),
        K.icon('onay', [W * 0.06 + s * 0.2, H * 0.54 + s * 0.2, s * 0.6, s * 0.6], { fill: 'on:secondary', name: 'Tik' }),
        K.plain('GERÇEK', [W * 0.1 + s, H * 0.54, W * 0.5, s], { font: 'heading', w: 900, size: 34, tr: 150, align: 'left', color: 'secondary^dark', name: 'Gerçek etiketi' }),
        K.plain('{gercek}', [W * 0.06, H * 0.56 + s, W * 0.88, H * 0.17], { font: 'heading', w: 800, size: 46, maxLines: 4, lh: 1.15, align: 'left', key: 'gercek', name: 'Gerçek' }),
        K.foot('split'));
    },
  }),

  // 28) Aylık takvim, vurgulu günler
  T('ko6-ay-takvimi', {
    label: 'Ay takvimi (vurgulu günler)', desc: 'Yedi sütunlu ay takvimi, iki gün daire içinde vurgulu, etkinlik notu',
    fields: [stilF('Neon'), F('ay', 'Ay', 'OCAK 2027'), F('bas', 'Ayın ilk günü (1 Pzt … 7 Paz)', '5'), F('gunler', 'Ayın gün sayısı', '31'), F('v1', '1. vurgulu gün', '9'), F('v2', '2. vurgulu gün', '23'), F('not', 'Not', 'Bu cumartesiler açık ev günümüz')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, f = ctx.fields || {}, st = Math.max(1, Math.min(7, Math.round(num(f.bas, 5)))) - 1, nd = Math.max(28, Math.min(31, Math.round(num(f.gunler, 31)))), hi = [num(f.v1, 9), num(f.v2, 23)];
      const cw = Math.min(W * 0.12, H * 0.074), g = W * 0.008, x0 = (W - 7 * cw - 6 * g) / 2, y0 = H * 0.26, rh = cw * 0.95, cells = [];
      'PSÇPCCP'.split('').forEach((d, i) => cells.push(K.plain(['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'][i], [x0 + i * (cw + g), y0 - H * 0.05, cw, H * 0.04], { size: 22, w: 800, color: 'light@0.6', name: 'Gün adı' })));
      for (let n = 1; n <= nd; n++) { const p = st + n - 1, c = p % 7, r = Math.floor(p / 7), x = x0 + c * (cw + g), y = y0 + r * (rh + g), on = hi.includes(n);
        if (on) cells.push(K.lk.accent(k.ellipse([x + cw * 0.08, y + rh * 0.04, cw * 0.84, cw * 0.84], { fill: 'secondary', name: 'Vurgu' })));
        cells.push(K.plain(String(n), [x, y, cw, rh * 0.92], { font: 'heading', w: on ? 900 : 600, size: 30, color: on ? 'on:secondary' : 'light', name: 'Gün ' + n })); }
      return out(K.bg('grad', { angle: 170 }),
        K.lk.accent(K.icon('takvim', [W * 0.06, H * 0.06, H * 0.09, H * 0.09], { name: 'Takvim' })),
        K.head('{ay}', [W * 0.08 + H * 0.09, H * 0.06, W * 0.86 - H * 0.09, H * 0.09], { size: 76, maxLines: 1, align: 'left', key: 'ay', name: 'Ay' }),
        K.lk.panel(k.rect([x0 - W * 0.03, y0 - H * 0.07, 7 * cw + 6 * g + W * 0.06, 6 * (rh + g) + H * 0.09], { fill: 'light@0.05', radius: 26 * u, name: 'Takvim zemini' })),
        cells,
        K.text('{not}', [W * 0.08, y0 + 6 * (rh + g) + H * 0.04, W * 0.84, H * 0.05], { size: 30, w: 700, color: 'secondary^dark', key: 'not', name: 'Not' }),
        K.foot('split'));
    },
  }),

  // 29) Açık ev: kapı tabelası
  T('ko6-acik-ev', {
    label: 'Açık ev günü', desc: 'Fotoğraf üzerinde asılı AÇIK EV tabelası, tarih ve saat, adres', photos: 1,
    fields: [stilF('Altın'), F('tabela', 'Tabela', 'AÇIK EV'), F('tarih', 'Tarih', 'Cumartesi 18 Ocak'), F('zaman', 'Saat', '11.00 – 16.00'), F('adres', 'Adres', '{adres|yer}'), F('alt', 'Not', 'Randevu gerekmez, bekleriz')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, sw = W * 0.62, sh = H * 0.16, sx = (W - sw) / 2, sy = H * 0.2;
      return out(K.bg('photo', { from: 0.35 }),
        [-1, 1].map(d => { const R = k.rect([W / 2 + d * sw * 0.3 - 2 * u, 0, 4 * u, sy], { fill: 'light@0.8', name: 'Zincir' }); return R; }),
        K.lk.accent(k.rect([sx, sy, sw, sh], { fill: 'secondary', radius: 20 * u, name: 'Tabela' })),
        k.rect([sx + 10 * u, sy + 10 * u, sw - 20 * u, sh - 20 * u], { stroke: 'on:secondary', sw: 3 * u, radius: 14 * u, name: 'Tabela çizgisi' }),
        K.plain('{tabela}', [sx, sy, sw, sh], { font: 'heading', w: 900, size: 100, tr: 60, color: 'on:secondary', key: 'tabela', name: 'Tabela yazısı' }),
        K.head('{tarih}', [W * 0.06, H * 0.58, W * 0.88, H * 0.08], { size: 64, maxLines: 1, upper: false, key: 'tarih', name: 'Tarih' }),
        K.head('{zaman}', [W * 0.06, H * 0.66, W * 0.88, H * 0.07], { size: 56, maxLines: 1, upper: false, color: 'secondary', key: 'zaman', name: 'Saat' }),
        K.text('{adres}', [W * 0.1, H * 0.74, W * 0.8, H * 0.04], { size: 26, key: 'adres', name: 'Adres' }),
        K.text('{alt}', [W * 0.1, H * 0.785, W * 0.8, H * 0.04], { size: 24, color: 'light@0.8', key: 'alt', name: 'Not' }),
        K.foot('split'));
    },
  }),

  // 30) Asılı fiyat etiketleri dizisi
  T('ko6-etiket-dizisi', {
    label: 'İndirimli ürünler (asılı etiketler)', desc: 'İpe asılı üç fiyat etiketi: ürün adı ve indirimli fiyat',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'HAFTANIN İNDİRİMLERİ'), F('menu', 'Ürünler (ad - fiyat)', 'Ceket - 899\nKazak - 449\nBot - 1290', { type: 'area' }), F('alt', 'Not', 'Stoklarla sınırlı')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, tw = W * 0.26, th = tw * 1.5, xs = [W * 0.07, W * 0.37, W * 0.67], rots = [-8, 4, -4];
      return out(K.bg('stripes'),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.12], { size: 76, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        k.rect([0, H * 0.22, W, 4 * u], { fill: 'light@0.6', name: 'İp' }),
        [0, 1, 2].map(i => { const x = xs[i], y = H * 0.27 + (i === 1 ? H * 0.04 : 0), R = L => { L.rot = rots[i]; return L; };
          const str = k.rect([x + tw / 2 - 1.5 * u, H * 0.22, 3 * u, y - H * 0.22 + tw * 0.12], { fill: 'light@0.6', name: 'Etiket ipi' });
          return [str, R(K.lk.accent(k.poly([[0.5, 0], [1, 0.18], [1, 1], [0, 1], [0, 0.18]], [x, y, tw, th], { fill: i === 1 ? 'secondary' : 'light', name: (i + 1) + '. etiket' }))),
            R(k.ellipse([x + tw * 0.42, y + th * 0.06, tw * 0.16, tw * 0.16], { fill: 'dark', name: 'Etiket deliği' })),
            R(K.plain(`{menu:ad${i}}`, [x + tw * 0.06, y + th * 0.3, tw * 0.88, th * 0.2], { font: 'heading', w: 900, size: 30, maxLines: 2, color: i === 1 ? 'on:secondary' : 'on:light', key: i ? undefined : 'menu', name: (i + 1) + '. ürün' })),
            R(K.plain(`{menu:fiyat${i}}`, [x + tw * 0.04, y + th * 0.6, tw * 0.92, th * 0.22], { font: 'heading', w: 900, size: 40, color: i === 1 ? 'on:secondary' : 'primary', name: (i + 1) + '. fiyat' }))]; }),
        K.pill('{alt}', [W * 0.3, H * 0.27 + tw * 1.5 + H * 0.08, W * 0.4, H * 0.05], { key: 'alt', size: 24, upper: false }),
        K.foot('split'));
    },
  }),

  // 31) Yaz kampanyası: şemsiye, dalga
  T('ko6-yaz-kampanya', {
    label: 'Yaz kampanyası (şemsiye)', desc: 'Kumsal şeridi, plaj şemsiyesi, güneş, yaz fırsatı ve tarih',
    fields: [stilF('3D'), F('ust', 'Üst yazı', 'Yaz geldi'), F('baslik', 'Başlık', 'YAZLIKLARDA FIRSAT'), F('alt', 'Açıklama', 'Denize sıfır daireler peşin fiyatına'), F('tarih', 'Tarih', 'Haziran sonuna kadar')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.4, H * 0.26), pts = [];
      for (let i = 0; i <= 20; i++) pts.push([i / 20, 0.2 + Math.sin(i / 20 * Math.PI * 4) * 0.2]); pts.push([1, 1], [0, 1]);
      return out(k.rect([0, 0, W, H], { fill: 'primary', fill2: 'dark', angle: 180, name: 'Gökyüzü' }),
        K.lk.accent(K.icon('gunes', [W * 0.72, H * 0.04, W * 0.22, W * 0.22], { name: 'Güneş' })),
        k.poly(pts, [0, H * 0.62, W, H * 0.1], { fill: 'light@0.25', name: 'Dalga' }),
        k.rect([0, H * 0.7, W, H * 0.3], { fill: '#e9d3a5', name: 'Kum' }),
        K.lk.accent(K.icon('semsiye', [W * 0.08, H * 0.5, s, s], { name: 'Şemsiye' })),
        K.script('{ust}', [W * 0.06, H * 0.08, W * 0.6, H * 0.08], { size: 70, align: 'left', key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [W * 0.06, H * 0.17, W * 0.88, H * 0.18], { size: 100, maxLines: 2, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.06, H * 0.36, W * 0.88, H * 0.08], { size: 32, maxLines: 2, align: 'left', key: 'alt', name: 'Açıklama' }),
        K.pill('{tarih}', [W * 0.06, H * 0.45, W * 0.5, H * 0.055], { key: 'tarih', size: 24, upper: false }),
        K.foot('band', { h: 56 }));
    },
  }),

  // 32) Şeker bayramı
  T('ko6-seker-bayrami', {
    label: 'Bayram kutlaması (şeker)', desc: 'Dağılmış şeker ikonları, ortada yuvarlak kart, bayram mesajı',
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'İyi Bayramlar'), F('alt', 'Mesaj', 'Bayramınız şeker tadında geçsin'), F('imza', 'İmza', '{firma}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.78, H * 0.5), s = W * 0.11;
      return out(K.bg('spot', { y: 0.45 }),
        [[0.04, 0.05, 20], [0.8, 0.04, -15], [0.06, 0.72, -25], [0.82, 0.7, 30], [0.44, 0.02, 10], [0.46, 0.86, -10]].map(([x, y, r], i) => { const L = K.lk.accent(K.icon('seker', [W * x, H * y, s, s], { fill: i % 2 ? 'secondary' : 'light@0.7', name: (i + 1) + '. şeker' })); L.rot = r; return L; }),
        K.lk.panel(k.ellipse([(W - d) / 2, H * 0.45 - d / 2, d, d], { fill: 'light@0.08', stroke: 'secondary', sw: 4 * u, name: 'Kart' })),
        K.lk.accent(K.icon('hilal-yildiz', [W / 2 - d * 0.1, H * 0.45 - d * 0.38, d * 0.2, d * 0.2], { name: 'Hilal' })),
        K.script('{baslik}', [(W - d) / 2 + d * 0.06, H * 0.45 - d * 0.14, d * 0.88, d * 0.24], { size: 110, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [(W - d) / 2 + d * 0.12, H * 0.45 + d * 0.12, d * 0.76, d * 0.16], { size: 28, maxLines: 2, key: 'alt', name: 'Mesaj' }),
        K.plain('{imza}', [(W - d) / 2 + d * 0.12, H * 0.45 + d * 0.3, d * 0.76, d * 0.08], { font: 'heading', w: 800, size: 22, tr: 100, upper: true, color: 'secondary^dark', key: 'imza', name: 'İmza' }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 33) Ulusal bayram: dikey kırmızı bant
  T('ko6-ulusal-bayram', {
    label: 'Ulusal bayram (dikey bant)', desc: 'Solda dikey kırmızı bant ve hilal-yıldız, sağda dev tarih ve kutlama',
    fields: [stilF('3D'), F('tarih', 'Tarih', '29 EKİM'), F('baslik', 'Bayram', 'Cumhuriyet Bayramımız kutlu olsun'), F('yil', 'Yıl yazısı', 'Nice yıllara')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = W * 0.3;
      const band = k.rect([0, 0, bw, H], { fill: '#d71920', name: 'Kırmızı bant' }); band.roles.fill = null;
      const moon = K.icon('hilal-yildiz', [bw * 0.15, H * 0.36, bw * 0.7, bw * 0.7], { fill: '#ffffff', name: 'Hilal ve yıldız' }); moon.roles.fill = null;
      return out(K.bg('grad', { angle: 160 }), band, moon,
        K.head('{tarih}', [bw + W * 0.05, H * 0.14, W * 0.62, H * 0.32], { size: 170, maxLines: 2, lh: 0.95, align: 'left', key: 'tarih', name: 'Tarih' }),
        K.lk.accent(k.rect([bw + W * 0.05, H * 0.48, W * 0.2, 6 * u], { fill: 'secondary', name: 'Çizgi' })),
        K.plain('{baslik}', [bw + W * 0.05, H * 0.5, W * 0.6, H * 0.16], { font: 'heading', w: 800, size: 44, maxLines: 3, lh: 1.15, align: 'left', key: 'baslik', name: 'Bayram' }),
        K.script('{yil}', [bw + W * 0.05, H * 0.67, W * 0.6, H * 0.07], { size: 60, align: 'left', key: 'yil', name: 'Yıl yazısı' }),
        k.logo([bw + W * 0.05, H * 0.86, W * 0.4, H * 0.08], 'photo', { align: 'l' }));
    },
  }),

  // 34) Kadınlar günü: lale demeti
  T('ko6-kadinlar-gunu', {
    label: 'Kadınlar günü (lale)', desc: 'Yelpaze gibi açılan laleler, dev 8 Mart, el yazısı mesaj',
    fields: [stilF('Cam'), F('tarih', 'Tarih', '8 Mart'), F('baslik', 'Başlık', 'Dünya Kadınlar Günü'), F('alt', 'Mesaj', 'Hayatımızdaki bütün kadınların günü kutlu olsun')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = W * 0.2;
      return out(K.bg('spot', { y: 0.3 }),
        [-40, -20, 0, 20, 40].map((r, i) => { const L = K.lk.accent(K.icon('lale', [W / 2 - s / 2 + r * W * 0.004, H * 0.08 + Math.abs(r) * H * 0.0015, s, s * 1.3], { fill: i % 2 ? 'secondary' : 'light@0.8', name: (i + 1) + '. lale' })); L.rot = r; return L; }),
        K.head('{tarih}', [W * 0.04, H * 0.38, W * 0.92, H * 0.18], { size: 220, maxLines: 1, upper: false, key: 'tarih', name: 'Tarih' }),
        K.script('{baslik}', [W * 0.04, H * 0.56, W * 0.92, H * 0.1], { size: 90, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.1, H * 0.67, W * 0.8, H * 0.08], { size: 30, maxLines: 2, key: 'alt', name: 'Mesaj' }),
        K.foot('center', { h: 54 }));
    },
  }),

  // 35) Babalar günü: kol saati
  T('ko6-babalar-gunu', {
    label: 'Babalar günü', desc: 'Büyük kol saati ikonu, kalın başlık, kısa mesaj ve imza', photos: 1,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'BABALAR GÜNÜ'), F('ust', 'Üst yazı', 'İyi ki varsın baba'), F('alt', 'Mesaj', 'Her zaman yanımızda olan babalarımıza teşekkürler')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.5, H * 0.32);
      return out(K.bg('split', { vertical: true, at: 0.5 }),
        k.photo('foto1', [W * 0.5, 0, W * 0.5, H * 0.62], { name: 'Fotoğraf' }),
        K.lk.accent(K.icon('saat-kol', [W * 0.04, H * 0.08, d * 0.9, d * 0.9], { name: 'Kol saati' })),
        K.script('{ust}', [W * 0.04, H * 0.66, W * 0.92, H * 0.08], { size: 70, key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [W * 0.04, H * 0.42, W * 0.44, H * 0.2], { size: 62, maxLines: 3, lh: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, H * 0.75, W * 0.84, H * 0.06], { size: 28, maxLines: 2, key: 'alt', name: 'Mesaj' }),
        K.foot('split'));
    },
  }),

  // 36) Sevgililer günü: iki kalp
  T('ko6-iki-kalp', {
    label: 'Sevgililer günü (iki kalp)', desc: 'Üst üste binen iki büyük kalp, ortada el yazısı, çiftlere özel fırsat',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Sevgililer Günü'), F('alt', 'Açıklama', 'Birlikte ilk evinize özel ekspertiz bizden'), F('tarih', 'Tarih', '14 Şubat')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.5, H * 0.32);
      const h1 = K.lk.accent(K.icon('kalp', [W * 0.14, H * 0.1, s, s], { fill: 'secondary', name: '1. kalp' })); h1.rot = -12;
      const h2 = K.icon('kalp', [W * 0.36, H * 0.14, s, s], { fill: 'light@0.25', name: '2. kalp' }); h2.rot = 14;
      return out(K.bg('spot', { y: 0.3 }), K.bg('dots', { n: 30 }).slice(1), h2, h1,
        K.script('{baslik}', [W * 0.04, H * 0.18 + s, W * 0.92, H * 0.12], { size: 110, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.1, H * 0.31 + s, W * 0.8, H * 0.08], { size: 30, maxLines: 2, key: 'alt', name: 'Açıklama' }),
        K.pill('{tarih}', [W * 0.34, H * 0.41 + s, W * 0.32, H * 0.05], { key: 'tarih', size: 24, upper: false }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 37) Yaz çalışma saatleri
  T('ko6-yaz-saatleri', {
    label: 'Yaz çalışma saatleri', desc: 'Güneş ve saat yan yana, hafta içi ve hafta sonu saat kartları',
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'YAZ SAATLERİMİZ'), F('h1', 'Hafta içi', '08.30 – 18.00'), F('h2', 'Cumartesi', '09.00 – 14.00'), F('h3', 'Pazar', 'Kapalı'), F('alt', 'Not', '1 Haziran – 31 Ağustos arası geçerlidir')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.26, H * 0.17), cw = W * 0.88, ch = H * 0.1;
      return out(K.bg('rays', { y: 0.15 }),
        K.lk.accent(K.icon('gunes', [W * 0.22, H * 0.05, s, s], { name: 'Güneş' })),
        K.lk.accent(K.icon('saat', [W * 0.78 - s, H * 0.05, s, s], { name: 'Saat' })),
        K.head('{baslik}', [W * 0.06, H * 0.08 + s, W * 0.88, H * 0.1], { size: 90, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        [['HAFTA İÇİ', 'h1'], ['CUMARTESİ', 'h2'], ['PAZAR', 'h3']].map(([lb, key], i) => { const y = H * 0.2 + s + i * (ch + H * 0.02); return [
          K.lk.panel(k.rect([W * 0.06, y, cw, ch], { fill: i === 0 ? 'secondary' : 'light@0.08', radius: ch / 2, name: lb + ' kartı' })),
          K.plain(lb, [W * 0.1, y, cw * 0.4, ch], { font: 'heading', w: 900, size: 28, tr: 120, align: 'left', color: i === 0 ? 'on:secondary' : 'light', name: lb }),
          K.plain(`{${key}}`, [W * 0.06 + cw * 0.45, y, cw * 0.5, ch], { font: 'heading', w: 900, size: 40, align: 'right', color: i === 0 ? 'on:secondary' : 'secondary^dark', key, name: lb + ' saati' })]; }),
        K.text('{alt}', [W * 0.08, H * 0.56 + s, W * 0.84, H * 0.04], { size: 22, color: 'light@0.8', key: 'alt', name: 'Not' }),
        K.foot('split'));
    },
  }),

  // 38) Ekip kahvaltısı: bantlı polaroid
  T('ko6-ekip-ani', {
    label: 'Ekipten bir an (bantlı fotoğraf)', desc: 'Büyük bantlı fotoğraf kartı, el yazısı not, altında kısa açıklama', photos: 1,
    fields: [stilF('Cam'), F('not', 'Fotoğraf notu', 'Cuma kahvaltısı'), F('baslik', 'Başlık', 'Haftaya enerjik başlıyoruz'), F('alt', 'Açıklama', 'Ekibimizle her cuma bir araya geliyoruz')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = Math.min(W * 0.8, H * 0.52), ph = pw * 0.72, px = (W - pw) / 2, py = H * 0.07, rot = -3;
      const [card, P] = cardPhoto(k, u, 'foto1', [px, py, pw, ph], rot, 'Fotoğraf', 0.05, 3.6);
      const tape = (x, r) => { const T2 = K.lk.accent(k.rect([x, py - H * 0.03, pw * 0.25, H * 0.045], { fill: 'secondary@0.75', name: 'Bant' })); T2.rot = r; return T2; };
      const nt = K.plain('{not}', [px, py + ph + pw * 0.03, pw, pw * 0.12], { font: 'script', size: 60, color: '#1b1d22', key: 'not', name: 'Fotoğraf notu' }); nt.roles.fill = null; nt.rot = rot;
      return out(K.bg('grad', { angle: 150 }), card, P, nt, tape(px - pw * 0.04, -25), tape(px + pw * 0.8, 20),
        K.head('{baslik}', [W * 0.06, py + ph + pw * 0.24, W * 0.88, H * 0.1], { size: 60, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, py + ph + pw * 0.24 + H * 0.1, W * 0.84, H * 0.05], { size: 28, maxLines: 2, key: 'alt', name: 'Açıklama' }),
        K.foot('split'));
    },
  }),

  // 39) Ofisimizi tanıyın: üç kemer pencere
  T('ko6-ofis-kemer', {
    label: 'Ofisimizi tanıyın (üç kemer)', desc: 'Yan yana üç kemer biçimli fotoğraf, ofis adresi ve davet', photos: 3,
    fields: [stilF('Krom'), F('ust', 'Üst yazı', 'Ofisimizi tanıyın'), F('baslik', 'Başlık', 'Sizi ağırlamaktan mutluluk duyarız'), F('adres', 'Adres', '{adres|yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, aw = W * 0.28, ah = Math.min(H * 0.42, aw * 1.7), g = (W - 3 * aw) / 4, y = H * 0.2;
      return out(K.bg('spot', { y: 0.4 }),
        K.script('{ust}', [W * 0.06, H * 0.06, W * 0.88, H * 0.09], { size: 80, key: 'ust', name: 'Üst yazı' }),
        [0, 1, 2].map(i => { const x = g + i * (aw + g), yy = y + (i === 1 ? -H * 0.03 : 0); return [K.lk.accent(k.rect([x - 8 * u, yy - 8 * u, aw + 16 * u, ah + 16 * u], { stroke: 'secondary', sw: 5 * u, radius: (aw + 16 * u) / 2, name: (i + 1) + '. kemer çerçeve' })), k.photo('foto' + (i + 1), [x, yy, aw, ah], { mask: 'arch', name: (i + 1) + '. fotoğraf' })]; }),
        K.head('{baslik}', [W * 0.06, y + ah + H * 0.05, W * 0.88, H * 0.12], { size: 60, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.icon('konum', [W * 0.47, y + ah + H * 0.18, W * 0.06, W * 0.06], { name: 'Konum' }),
        K.text('{adres}', [W * 0.1, y + ah + H * 0.18 + W * 0.065, W * 0.8, H * 0.06], { size: 26, maxLines: 2, key: 'adres', name: 'Adres' }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 40) Duvar yazısı: tuğla duvar, sprey yazı
  T('ko6-tugla-duvar', {
    label: 'Tuğla duvar (sprey yazı)', desc: 'Tuğla duvar deseni üzerinde eğik büyük yazı, köşede etiket',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'BU ŞEHİRDE EVİNİZ HAZIR'), F('alt', 'Alt yazı', 'Sadece bir telefon uzağınızda: {telefon}'), F('etiket', 'Etiket', 'DUYURU')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = W * 0.2, bh = H * 0.045, bricks = [];
      for (let r = 0; r * bh < H; r++) for (let c = -1; c * bw < W; c++) bricks.push(k.rect([c * bw + (r % 2 ? bw / 2 : 0) + 3 * u, r * bh + 3 * u, bw - 6 * u, bh - 6 * u], { fill: (r * 7 + c * 3) % 5 ? 'light@0.05' : 'light@0.09', radius: 3 * u, name: 'Tuğla' }));
      const t = K.head('{baslik}', [W * 0.04, H * 0.26, W * 0.92, H * 0.34], { size: 150, maxLines: 3, lh: 0.95, key: 'baslik', name: 'Başlık' }); t.rot = -6;
      return out(k.rect([0, 0, W, H], { fill: 'dark', fill2: 'primary', angle: 170, name: 'Zemin' }), bricks,
        K.pill('{etiket}', [W * 0.06, H * 0.06, W * 0.3, H * 0.05], { key: 'etiket', size: 24 }), t,
        K.lk.accent(k.rect([W * 0.15, H * 0.66, W * 0.7, 8 * u], { fill: 'secondary', name: 'Sprey çizgi' })),
        K.text('{alt}', [W * 0.08, H * 0.69, W * 0.84, H * 0.06], { size: 32, w: 700, maxLines: 2, key: 'alt', name: 'Alt yazı' }),
        K.foot('band', { h: 56 }));
    },
  }),
];
