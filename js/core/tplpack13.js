// Şablon paketi 13 (0.52): 40 yeni düzen, "Dikkat çekici" grubunda (7. parti). Göstergeler (pasta grafik, hız
// göstergesi, termometre, terazi, hedef tahtası, pusula), maskeli fotoğraflar (anahtar deliği, ev silueti, büyüteç,
// yırtık kâğıt, perde), kâğıt ve ekran görünümleri (fiş, zarf, defter, bilet, bildirim, arama çubuğu, müzik çalar,
// televizyon, çizgi roman, sinema afişi, gazete sayfası) ve ekip düzenleri.
import { kit, SIZES, stilF, personF } from './tplkit.js';
import { makeFx } from './effects.js';

const T = (id, o) => ({ id, group: 'dikkat', sizes: SIZES, sectors: ['*'], photos: 0, ...o });
const F = (key, label, def, more = {}) => ({ key, label, def, ...more });
const people = n => Array.from({ length: n }, (_, i) => personF(i ? 'kisi' + (i + 1) : 'kisi', (i + 1) + '. kişi'));
const slot = i => (i ? 'kisi' + (i + 1) : 'kisi');
const out = (...a) => ({ bg: 'dark', layers: a.flat(6).filter(Boolean) });
const num = (v, d) => { const n = parseFloat(String(v ?? '').replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : d; };
const shadow = (L, u, o = 45) => { L.effects = [makeFx('drop', { dx: 0, dy: Math.round(12 * u), blur: Math.round(28 * u), opacity: o, color: '#000000' })]; return L; };
const hexFill = L => { L.roles.fill = null; return L; };
const arc = (cx, cy, r, a0, a1, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
// mutlak noktalardan (0–1 kutu) çokgen
const polyAbs = (k, pts, o) => { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(1, Math.max(...xs) - x0), h = Math.max(1, Math.max(...ys) - y0); return k.poly(pts.map(([x, y]) => [(x - x0) / w, (y - y0) / h]), [x0, y0, w, h], o); };
const signRow = (K, k, W, H, y, d) => [K.person('kisi', [W * 0.06, y, d, d], 'circle', { ring: false }), K.plate('kisi', [W * 0.09 + d, y - d * 0.025, W * 0.5, d * 1.05], { align: 'left', size: 30 }), k.logo([W * 0.64, y + d * 0.05, W * 0.3, d * 0.85], 'photo', { align: 'r' })];

export const PACK13 = [
  // 1) Hizmet çarkı: ortada logo, çevrede altı hizmet
  T('ko7-hizmet-carki', {
    label: 'Hizmet çarkı (dairesel)', desc: 'Ortada logo dairesi, çevresinde altı hizmet balonu ve bağlantı çizgileri',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'TEK ADRESTE'), F('liste', 'Hizmetler', 'Satış\nKiralama\nDeğerleme\nKredi\nTapu\nYatırım', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cx = W / 2, cy = H * 0.5, R = Math.min(W * 0.33, H * 0.26), d = Math.min(W * 0.34, H * 0.22), s = Math.min(W * 0.22, H * 0.14), ic = ['anahtar', 'ev', 'ekspertiz', 'kredi', 'tapu', 'yuzde'];
      return out(K.bg('spot', { y: 0.5 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 100, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        k.ellipse([cx - R, cy - R, R * 2, R * 2], { stroke: 'light@0.2', sw: 3 * u, name: 'Yörünge' }),
        [0, 1, 2, 3, 4, 5].map(i => { const a = -Math.PI / 2 + i * Math.PI / 3, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R; return [
          K.lk.accent(k.ellipse([x - s / 2, y - s / 2, s, s], { fill: 'secondary', name: (i + 1) + '. balon' })),
          K.icon(ic[i], [x - s * 0.2, y - s * 0.32, s * 0.4, s * 0.4], { fill: 'on:secondary', name: (i + 1) + '. ikon' }),
          K.plain(`{liste:satir${i}}`, [x - s * 0.48, y + s * 0.08, s * 0.96, s * 0.28], { font: 'heading', w: 800, size: 20, maxLines: 1, color: 'on:secondary', key: i ? undefined : 'liste', name: (i + 1) + '. hizmet' })]; }),
        k.ellipse([cx - d / 2, cy - d / 2, d, d], { fill: 'light', name: 'Logo dairesi' }),
        k.logo([cx - d * 0.36, cy - d * 0.2, d * 0.72, d * 0.4], 'light', { align: 'c' }),
        K.foot('split'));
    },
  }),

  // 2) Merdiven basamakları
  T('ko7-merdiven', {
    label: 'Basamak basamak (merdiven)', desc: 'Soldan sağa yükselen dört basamak, her basamakta adım; en üstte bayrak',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'HEDEFE ADIM ADIM'), F('a1', '1. basamak', 'Tanışalım'), F('a2', '2. basamak', 'Değerleyelim'), F('a3', '3. basamak', 'Tanıtalım'), F('a4', '4. basamak', 'Satalım')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, sw = W * 0.21, sh = H * 0.1, x0 = W * 0.06, base = H * 0.78;
      return out(K.bg('grad', { angle: 200 }),
        K.head('{baslik}', [W * 0.06, H * 0.06, W * 0.88, H * 0.12], { size: 90, maxLines: 2, align: 'left', key: 'baslik', name: 'Başlık' }),
        [1, 2, 3, 4].map(i => { const x = x0 + (i - 1) * sw, h = sh * i, y = base - h; return [
          i === 4 ? K.lk.accent(k.rect([x, y, sw - 4 * u, h], { fill: 'secondary', name: i + '. basamak' })) : k.rect([x, y, sw - 4 * u, h], { fill: 'light@' + (0.06 + i * 0.05).toFixed(2), name: i + '. basamak' }),
          K.head(String(i), [x, y + h * 0.1, sw - 4 * u, Math.min(h * 0.6, sh * 0.9)], { size: 90, maxLines: 1, color: i === 4 ? 'on:secondary' : 'secondary', name: i + '. numara' }),
          K.plain(`{a${i}}`, [x - 4 * u, y - H * 0.06, sw + 4 * u, H * 0.05], { font: 'heading', w: 800, size: 26, maxLines: 1, key: 'a' + i, name: i + '. adım' })]; }),
        K.lk.accent(K.icon('bayrak', [x0 + 3 * sw + sw * 0.3, base - sh * 4 - H * 0.16, sw * 0.5, sw * 0.5], { name: 'Bayrak' })),
        K.foot('split'));
    },
  }),

  // 3) Terazi: kira mı kredi mi
  T('ko7-terazi', {
    label: 'Terazi (iki seçenek tartısı)', desc: 'Bir kefesi ağır basan terazi, iki seçenek ve tutarları, sonuç cümlesi',
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'KİRA MI, KREDİ Mİ?'), F('a', 'Sol kefe', 'Kira'), F('av', 'Sol tutar', '20.000 ₺ / ay'), F('b', 'Sağ kefe', 'Kredi taksiti'), F('bv', 'Sağ tutar', '24.000 ₺ / ay'), F('sonuc', 'Sonuç', 'Farkı ödeyin, ev sizin olsun')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cx = W / 2, top = H * 0.24, bw = W * 0.6, tilt = 8, pw = W * 0.3, a = tilt * Math.PI / 180;
      const beam = K.lk.accent(k.rect([cx - bw / 2, top, bw, 10 * u], { fill: 'secondary', radius: 5 * u, name: 'Kol' })); beam.rot = tilt;
      const ends = [-1, 1].map(sd => [cx + sd * bw / 2 * Math.cos(a), top + sd * bw / 2 * Math.sin(a)]);
      const pan = (sd, [ex, ey], key, vkey) => [k.rect([ex - 2 * u, ey, 4 * u, H * 0.12], { fill: 'light@0.6', name: 'İp' }),
        K.lk.accent(k.poly([[0, 0], [1, 0], [0.85, 1], [0.15, 1]], [ex - pw / 2, ey + H * 0.12, pw, H * 0.05], { fill: 'secondary', name: 'Kefe' })),
        K.plain(`{${key}}`, [ex - pw / 2, ey + H * 0.18, pw, H * 0.05], { font: 'heading', w: 900, size: 34, key, name: key === 'a' ? 'Sol kefe' : 'Sağ kefe' }),
        K.plain(`{${vkey}}`, [ex - pw / 2, ey + H * 0.23, pw, H * 0.04], { size: 24, w: 700, color: 'secondary^dark', key: vkey, name: 'Tutar' })];
      return out(K.bg('spot', { y: 0.35 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 84, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([cx - 6 * u, top, 12 * u, H * 0.42], { fill: 'secondary', name: 'Direk' })),
        K.lk.accent(k.poly([[0.5, 0], [1, 1], [0, 1]], [cx - W * 0.1, top + H * 0.4, W * 0.2, H * 0.06], { fill: 'secondary', name: 'Ayak' })),
        beam, k.ellipse([cx - 14 * u, top - 9 * u, 28 * u, 28 * u], { fill: 'light', name: 'Mil' }),
        pan(-1, ends[0], 'a', 'av'), pan(1, ends[1], 'b', 'bv'),
        K.script('{sonuc}', [W * 0.06, H * 0.71, W * 0.88, H * 0.07], { size: 58, key: 'sonuc', name: 'Sonuç' }),
        K.foot('split'));
    },
  }),

  // 4) Pasta grafik
  T('ko7-pasta-grafik', {
    label: 'Pasta grafik (yüzdeler)', desc: 'Dört dilimli pasta grafik ve renkli açıklama listesi',
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'MÜŞTERİLERİMİZ NE ARIYOR?'), F('liste', 'Dilimler (ad: yüzde)', 'Daire: 45\nMüstakil: 25\nArsa: 20\nİşyeri: 10', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, R = Math.min(W * 0.3, H * 0.2), cx = W * 0.34, cy = H * 0.45, cols = ['secondary', 'primary', 'light@0.55', 'light@0.25'];
      const vals = String(ctx.fields?.liste ?? 'Daire: 45\nMüstakil: 25\nArsa: 20\nİşyeri: 10').split('\n').filter(s => s.trim()).slice(0, 4).map(r => Math.max(0, num(String(r).split(/[:\-–]/).pop(), 0)));
      while (vals.length < 4) vals.push(0);
      const tot = vals.reduce((a, b) => a + b, 0) || 1; let a0 = -Math.PI / 2; const slices = [];
      vals.forEach((v, i) => { if (!v) return; const a1 = a0 + v / tot * Math.PI * 2; const pts = [[cx, cy], ...arc(cx, cy, R, a0, a1, Math.max(4, Math.round(40 * v / tot)))]; const L = polyAbs(k, pts, { fill: cols[i], stroke: 'dark', sw: 4 * u, name: (i + 1) + '. dilim' }); slices.push(i === 0 ? K.lk.accent(L) : L); a0 = a1; });
      return out(K.bg('grad', { angle: 170 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.14], { size: 76, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        slices, k.ellipse([cx - R * 0.42, cy - R * 0.42, R * 0.84, R * 0.84], { fill: 'dark', name: 'Orta delik' }),
        [0, 1, 2, 3].map(i => { const y = H * 0.32 + i * H * 0.065; return [k.rect([W * 0.7, y + H * 0.012, H * 0.03, H * 0.03], { fill: cols[i], radius: 6 * u, name: (i + 1) + '. renk' }),
          K.plain(`{liste:sol${i}}`, [W * 0.7 + H * 0.04, y, W * 0.26 - H * 0.04, H * 0.03], { size: 22, w: 700, align: 'left', key: i ? undefined : 'liste', name: (i + 1) + '. ad' }),
          K.plain(`%{liste:sag${i}}`, [W * 0.7 + H * 0.04, y + H * 0.03, W * 0.26 - H * 0.04, H * 0.03], { font: 'heading', size: 24, w: 900, align: 'left', color: 'secondary^dark', name: (i + 1) + '. yüzde' })]; }),
        K.foot('split'));
    },
  }),

  // 5) Hız göstergesi
  T('ko7-hiz-gostergesi', {
    label: 'Hız göstergesi (satış hızı)', desc: 'Yarım daire gösterge, renkli bölmeler, ibre; altında büyük sayı',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'SATIŞ HIZIMIZ'), F('deger', 'Değer (0–100)', '85'), F('sayi', 'Gösterilen sayı', '21 gün'), F('alt', 'Açıklama', 'Ortalama satış süremiz')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cx = W / 2, cy = H * 0.52, R = Math.min(W * 0.4, H * 0.28), v = Math.max(0, Math.min(100, num(ctx.fields?.deger, 85))) / 100, segs = [];
      for (let i = 0; i < 30; i++) { const a = Math.PI + i / 29 * Math.PI, on = i / 29 <= v; const L = k.rect([cx + Math.cos(a) * R * 0.86 - R * 0.06, cy + Math.sin(a) * R * 0.86 - R * 0.02, R * 0.12, R * 0.04], { fill: on ? 'secondary' : 'light@0.15', radius: 3 * u, name: 'Bölme' }); L.rot = a * 180 / Math.PI; segs.push(on ? K.lk.accent(L) : L); }
      const na = Math.PI + v * Math.PI, nl = R * 0.7, needle = k.rect([cx - nl / 2 + Math.cos(na) * nl / 2, cy - 4 * u + Math.sin(na) * nl / 2, nl, 8 * u], { fill: 'light', radius: 4 * u, name: 'İbre' }); needle.rot = na * 180 / Math.PI;
      return out(K.bg('spot', { y: 0.5 }),
        K.head('{baslik}', [W * 0.06, H * 0.06, W * 0.88, H * 0.1], { size: 96, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        segs, needle, K.lk.accent(k.ellipse([cx - R * 0.1, cy - R * 0.1, R * 0.2, R * 0.2], { fill: 'secondary', name: 'Göbek' })),
        K.head('{sayi}', [W * 0.06, cy + H * 0.04, W * 0.88, H * 0.12], { size: 140, maxLines: 1, upper: false, key: 'sayi', name: 'Sayı' }),
        K.text('{alt}', [W * 0.08, cy + H * 0.17, W * 0.84, H * 0.05], { size: 32, w: 700, key: 'alt', name: 'Açıklama' }),
        K.foot('split'));
    },
  }),

  // 6) Termometre: piyasa sıcaklığı
  T('ko7-termometre', {
    label: 'Termometre (piyasa ısısı)', desc: 'Dikey termometre, dolum seviyesi, yanında başlık ve üç kısa bilgi',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'PİYASA KIZIŞIYOR'), F('deger', 'Seviye (0–100)', '80'), F('liste', 'Bilgiler', 'Talep geçen yıla göre %40 fazla\nStok azalıyor\nDoğru fiyatlı evler hızlı satılıyor', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, tx = W * 0.12, tw = W * 0.1, ty = H * 0.12, th = H * 0.56, b = tw * 1.8, v = Math.max(5, Math.min(100, num(ctx.fields?.deger, 80))) / 100;
      return out(K.bg('grad', { angle: 200 }),
        k.rect([tx, ty, tw, th], { fill: 'light@0.12', radius: tw / 2, name: 'Termometre borusu' }),
        K.lk.accent(k.rect([tx + tw * 0.2, ty + th * (1 - v), tw * 0.6, th * v], { fill: '#e0484f', radius: tw * 0.3, name: 'Seviye' })),
        hexFill(k.ellipse([tx + tw / 2 - b / 2, ty + th - b * 0.3, b, b], { fill: '#e0484f', name: 'Hazne' })),
        [0, 1, 2, 3, 4].map(i => k.rect([tx + tw + 6 * u, ty + th * (0.1 + i * 0.2), tw * 0.4, 3 * u], { fill: 'light@0.4', name: 'Çizgi' })),
        K.head('{baslik}', [W * 0.34, H * 0.12, W * 0.6, H * 0.2], { size: 84, maxLines: 2, align: 'left', key: 'baslik', name: 'Başlık' }),
        [0, 1, 2].map(i => [K.lk.accent(k.rect([W * 0.34, H * 0.36 + i * H * 0.1, 6 * u, H * 0.07], { fill: 'secondary', name: 'Çizgi' })),
          K.plain(`{liste:satir${i}}`, [W * 0.36, H * 0.36 + i * H * 0.1, W * 0.58, H * 0.07], { size: 28, w: 700, maxLines: 2, lh: 1.1, align: 'left', key: i ? undefined : 'liste', name: (i + 1) + '. bilgi' })]),
        K.foot('split'));
    },
  }),

  // 7) Hedef tahtası: tam isabet
  T('ko7-hedef-tahtasi', {
    label: 'Tam isabet (hedef tahtası)', desc: 'İç içe halkalı hedef tahtası, ortasına saplanmış ok, başlık',
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'DOĞRU FİYAT, TAM İSABET'), F('alt', 'Açıklama', 'Ekspertizle belirlenen fiyat, hızlı satış demek')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, R = Math.min(W * 0.36, H * 0.22), cx = W / 2, cy = H * 0.58;
      const dart = k.rect([cx - 4 * u, cy - 4 * u, R * 1.1, 8 * u], { fill: 'light', radius: 4 * u, name: 'Ok gövdesi' }); dart.rot = -35; dart.x = cx + R * 0.45 * Math.cos(-35 * Math.PI / 180); dart.y = cy + R * 0.45 * Math.sin(-35 * Math.PI / 180);
      return out(K.bg('spot', { y: 0.58 }),
        [1, 0.78, 0.56, 0.34, 0.14].map((f, i) => { const L = k.ellipse([cx - R * f, cy - R * f, R * f * 2, R * f * 2], { fill: i % 2 ? 'light' : 'secondary', name: (i + 1) + '. halka' }); return i % 2 ? L : K.lk.accent(L); }),
        dart, K.lk.accent(k.poly([[0, 0], [1, 0.5], [0, 1], [0.3, 0.5]], [cx + R * 0.82, cy - R * 0.62, R * 0.24, R * 0.24], { fill: 'secondary', name: 'Ok tüyü' })),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.15], { size: 80, maxLines: 2, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.06, H * 0.2, W * 0.88, H * 0.07], { size: 28, maxLines: 2, align: 'left', key: 'alt', name: 'Açıklama' }),
        K.foot('split'));
    },
  }),

  // 8) Pusula
  T('ko7-pusula', {
    label: 'Doğru yön (pusula)', desc: 'Büyük pusula: yön harfleri ve ibre, ibrenin gösterdiği hedef yazısı',
    fields: [stilF('Krom'), F('ust', 'Üst yazı', 'Yatırımda doğru yön'), F('hedef', 'Hedef', 'BATI YAKASI'), F('alt', 'Açıklama', 'Yeni yol ve okul projeleriyle değeri en hızlı artan bölge')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, R = Math.min(W * 0.34, H * 0.22), cx = W / 2, cy = H * 0.38;
      const nd = K.lk.accent(k.poly([[0.5, 0], [0.62, 0.5], [0.5, 1], [0.38, 0.5]], [cx - R * 0.18, cy - R * 0.85, R * 0.36, R * 1.7], { fill: 'secondary', name: 'İbre' })); nd.rot = -50;
      return out(K.bg('grad', { angle: 160 }),
        K.script('{ust}', [W * 0.06, H * 0.04, W * 0.88, H * 0.08], { size: 66, key: 'ust', name: 'Üst yazı' }),
        K.lk.panel(k.ellipse([cx - R, cy - R, R * 2, R * 2], { fill: 'light@0.08', stroke: 'secondary', sw: 6 * u, name: 'Pusula' })),
        Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, L = k.rect([cx + Math.cos(a) * R * 0.86 - R * 0.05, cy + Math.sin(a) * R * 0.86 - 2 * u, R * 0.1, 4 * u], { fill: 'light@0.5', name: 'Çentik' }); L.rot = a * 180 / Math.PI; return L; }),
        [['K', 0, -1], ['D', 1, 0], ['G', 0, 1], ['B', -1, 0]].map(([c, dx, dy]) => K.plain(c, [cx + dx * R * 0.65 - R * 0.12, cy + dy * R * 0.65 - R * 0.12, R * 0.24, R * 0.24], { font: 'heading', w: 900, size: 34, name: c })),
        nd, k.ellipse([cx - R * 0.07, cy - R * 0.07, R * 0.14, R * 0.14], { fill: 'light', name: 'Mil' }),
        K.head('{hedef}', [W * 0.06, cy + R + H * 0.05, W * 0.88, H * 0.1], { size: 90, maxLines: 1, key: 'hedef', name: 'Hedef' }),
        K.text('{alt}', [W * 0.08, cy + R + H * 0.15, W * 0.84, H * 0.08], { size: 30, maxLines: 2, key: 'alt', name: 'Açıklama' }),
        K.foot('split'));
    },
  }),

  // 9) Yol tabelası: yönlü levhalar
  T('ko7-yol-tabelasi', {
    label: 'Yol tabelası (yönler)', desc: 'Direkte sağa sola bakan dört yön levhası: yer ve mesafe',
    fields: [stilF('3D'), F('baslik', 'Başlık', 'HER YERE YAKIN'), F('t1', '1. levha', 'Sahil 800 m'), F('t2', '2. levha', 'Okul 300 m'), F('t3', '3. levha', 'Hastane 2 km'), F('t4', '4. levha', 'Çarşı 1 km')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, px = W * 0.48, sw = W * 0.4, sh = H * 0.075;
      return out(K.bg('diag', { pts: [[0, 0.85], [1, 0.7], [1, 1], [0, 1]] }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 96, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        k.rect([px, H * 0.2, W * 0.04, H * 0.62], { fill: 'light@0.7', name: 'Direk' }),
        [1, 2, 3, 4].map(i => { const R = i % 2 === 1, y = H * 0.22 + (i - 1) * H * 0.12, x = R ? px + W * 0.02 : px + W * 0.02 - sw, rot = R ? -3 : 3;
          const sign = K.lk.accent(k.poly(R ? [[0, 0], [0.88, 0], [1, 0.5], [0.88, 1], [0, 1]] : [[0.12, 0], [1, 0], [1, 1], [0.12, 1], [0, 0.5]], [x, y, sw, sh], { fill: i % 2 ? 'secondary' : 'primary', name: i + '. levha' })); sign.rot = rot;
          const t = K.plain(`{t${i}}`, [x + (R ? sw * 0.04 : sw * 0.14), y, sw * 0.82, sh], { font: 'heading', w: 800, size: 28, maxLines: 1, color: i % 2 ? 'on:secondary' : 'on:primary', key: 't' + i, name: i + '. yazı' }); t.rot = rot;
          return [sign, t]; }),
        K.foot('split'));
    },
  }),

  // 10) Sinema afişi
  T('ko7-sinema-afisi', {
    label: 'Sinema afişi (yakında)', desc: 'Boydan fotoğraf, büyük film adı gibi proje adı, altta afiş künyesi, YAKINDA', photos: 1,
    fields: [stilF('Krom'), F('ust', 'Üst yazı', 'Bu bahar'), F('baslik', 'Proje adı', 'MAVİ KORU'), F('kunye', 'Künye', 'Mimari: Ege Tasarım · Yapı: Çınar İnşaat · Satış: {firma}', { type: 'area' }), F('etiket', 'Alt etiket', 'YAKINDA')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx;
      return out(K.bg('photo', { from: 0.3 }), k.rect([0, 0, W, H * 0.25], { fill: 'dark@0.7', fill2: 'dark@0', angle: 180, name: 'Üst geçiş' }),
        K.text('{ust}', [W * 0.1, H * 0.05, W * 0.8, H * 0.04], { size: 30, w: 800, upper: true, tr: 400, key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [W * 0.03, H * 0.56, W * 0.94, H * 0.16], { size: 200, maxLines: 1, tr: 30, key: 'baslik', name: 'Proje adı' }),
        K.plain('{kunye}', [W * 0.1, H * 0.73, W * 0.8, H * 0.08], { font: 'heading', w: 600, size: 18, maxLines: 3, lh: 1.3, upper: true, tr: 60, color: 'light@0.75', key: 'kunye', name: 'Künye' }),
        K.lk.accent(k.rect([W * 0.3, H * 0.83, W * 0.4, 3 * u], { fill: 'secondary', name: 'Çizgi' })),
        K.text('{etiket}', [W * 0.1, H * 0.845, W * 0.8, H * 0.05], { size: 40, w: 900, tr: 400, color: 'secondary^dark', key: 'etiket', name: 'Alt etiket' }),
        k.logo([W * 0.35, H * 0.91, W * 0.3, H * 0.06], 'photo', { align: 'c' }));
    },
  }),

  // 11) Gazete ön sayfası
  T('ko7-gazete-sayfa', {
    label: 'Gazete ön sayfası', desc: 'Gazete adı, tarih çizgisi, dev manşet, fotoğraf ve iki sütun yazı', photos: 1,
    fields: [stilF('Krom'), F('gazete', 'Gazete adı', 'EMLAK POSTASI'), F('tarih', 'Tarih satırı', 'Pazartesi · 15 Ocak · Sayı 1'), F('manset', 'Manşet', 'BU EV KAÇMAZ!'), F('s1', '1. sütun', 'Merkezde, metroya 2 dakika mesafede, yeni yapılmış 3+1 daire satışa çıktı.', { type: 'area' }), F('s2', '2. sütun', 'Fiyatı 4.200.000 ₺. Ayrıntılar ve randevu için bugün arayın: {telefon}', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, ink = '#16181c', P = (b, bx, o) => hexFill(K.plain(b, bx, { color: ink, ...o }));
      return out(k.rect([0, 0, W, H], { fill: '#efeae0', name: 'Kâğıt' }),
        P('{gazete}', [W * 0.04, H * 0.025, W * 0.92, H * 0.09], { font: 'heading', w: 900, size: 84, tr: 20, key: 'gazete', name: 'Gazete adı' }),
        hexFill(k.rect([W * 0.04, H * 0.12, W * 0.92, 4 * u], { fill: ink, name: 'Çizgi' })),
        P('{tarih}', [W * 0.04, H * 0.125, W * 0.92, H * 0.035], { size: 18, w: 700, upper: true, tr: 100, key: 'tarih', name: 'Tarih satırı' }),
        hexFill(k.rect([W * 0.04, H * 0.162, W * 0.92, 2 * u], { fill: ink, name: 'Çizgi' })),
        P('{manset}', [W * 0.04, H * 0.18, W * 0.92, H * 0.12], { font: 'heading', w: 900, size: 120, key: 'manset', name: 'Manşet' }),
        K.pill('SON DAKİKA', [W * 0.04, H * 0.335, W * 0.3, H * 0.04], { size: 18, name: 'Son dakika' }),
        k.photo('foto1', [W * 0.04, H * 0.31, W * 0.92, H * 0.33], { name: 'Haber fotoğrafı' }),
        P('{s1}', [W * 0.04, H * 0.66, W * 0.44, H * 0.16], { size: 22, w: 500, maxLines: 6, lh: 1.35, align: 'left', key: 's1', name: '1. sütun' }),
        hexFill(k.rect([W * 0.497, H * 0.66, 2 * u, H * 0.15], { fill: '#8f8c86', name: 'Sütun çizgisi' })),
        P('{s2}', [W * 0.52, H * 0.66, W * 0.44, H * 0.16], { size: 22, w: 500, maxLines: 6, lh: 1.35, align: 'left', key: 's2', name: '2. sütun' }),
        k.rect([0, H * 0.85, W, H * 0.15], { fill: 'dark', name: 'Alt bant' }),
        K.foot('split'));
    },
  }),

  // 12) Zarf ve davetiye
  T('ko7-zarf-davetiye', {
    label: 'Zarftan çıkan davetiye', desc: 'Açık zarftan yükselen davet kartı: etkinlik, tarih, yer',
    fields: [stilF('Altın'), F('ust', 'Üst yazı', 'Davetlisiniz'), F('etkinlik', 'Etkinlik', 'Yeni ofisimizin açılışı'), F('tarih', 'Tarih', '20 Ocak · 18.00'), F('yer', 'Yer', '{adres|yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, ew = W * 0.8, eh = ew * 0.55, ex = (W - ew) / 2, ey = H * 0.55, cw = ew * 0.86, ch = H * 0.4, cx = (W - cw) / 2, cy = ey - ch * 0.75;
      return out(K.bg('spot', { y: 0.4 }),
        K.lk.panel(k.poly([[0, 0.45], [0.5, 0], [1, 0.45], [1, 1], [0, 1]], [ex, ey - eh * 0.45, ew, eh * 1.45], { fill: 'primary', name: 'Zarf arkası' })),
        shadow(hexFill(k.rect([cx, cy, cw, ch], { fill: '#fbf7ee', name: 'Davet kartı' })), u),
        K.lk.accent(k.rect([cx + 14 * u, cy + 14 * u, cw - 28 * u, ch - 28 * u], { stroke: 'secondary', sw: 3 * u, name: 'Kart çerçevesi' })),
        hexFill(K.plain('{ust}', [cx, cy + ch * 0.08, cw, ch * 0.16], { font: 'script', size: 70, color: '#8a6d3b', key: 'ust', name: 'Üst yazı' })),
        hexFill(K.plain('{etkinlik}', [cx + cw * 0.08, cy + ch * 0.26, cw * 0.84, ch * 0.2], { font: 'heading', w: 900, size: 40, maxLines: 2, color: '#1b1d22', key: 'etkinlik', name: 'Etkinlik' })),
        K.lk.accent(k.poly([[0, 0], [1, 0], [1, 1], [0.5, 0.55], [0, 1]], [ex, ey, ew, eh], { fill: 'secondary', name: 'Zarf önü' })),
        K.lk.panel(k.poly([[0, 0], [0.5, 0.55], [1, 0], [1, 1], [0, 1]], [ex, ey, ew, eh], { fill: 'primary', name: 'Zarf cebi' })),
        K.head('{tarih}', [ex, ey + eh * 0.45, ew, eh * 0.25], { size: 56, maxLines: 1, upper: false, key: 'tarih', name: 'Tarih' }),
        K.text('{yer}', [ex + ew * 0.06, ey + eh * 0.7, ew * 0.88, eh * 0.2], { size: 22, maxLines: 2, key: 'yer', name: 'Yer' }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 13) Kuruluş rozeti
  T('ko7-kurulus-rozeti', {
    label: 'Kuruluş rozeti (amblem)', desc: 'Çift halkalı amblem: kuruluş yılı, firma adı, yıldızlar; alt yazı',
    fields: [stilF('Altın'), F('ust', 'Halka üst yazı', 'GÜVENİN ADRESİ'), F('yil', 'Kuruluş yılı', '2010'), F('firma2', 'Firma', '{firma}'), F('alt', 'Alt yazı', '15 yıldır aynı samimiyetle')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, R = Math.min(W * 0.38, H * 0.26), cx = W / 2, cy = H * 0.4;
      return out(K.bg('rays', { y: 0.4 }),
        K.lk.accent(k.star([cx - R * 1.08, cy - R * 1.08, R * 2.16, R * 2.16], { fill: 'secondary', points: 32, name: 'Dişli kenar' })),
        k.ellipse([cx - R * 0.94, cy - R * 0.94, R * 1.88, R * 1.88], { fill: 'dark', name: 'Dış halka' }),
        K.lk.accent(k.ellipse([cx - R * 0.72, cy - R * 0.72, R * 1.44, R * 1.44], { stroke: 'secondary', sw: 4 * u, name: 'İç halka' })),
        K.plain('{ust}', [cx - R * 0.8, cy - R * 0.9, R * 1.6, R * 0.2], { font: 'heading', w: 800, size: 22, tr: 250, color: 'secondary^dark', key: 'ust', name: 'Halka üst yazı' }),
        K.plain('KURULUŞ', [cx - R * 0.6, cy - R * 0.5, R * 1.2, R * 0.16], { font: 'heading', w: 800, size: 22, tr: 300, name: 'Kuruluş' }),
        K.head('{yil}', [cx - R * 0.66, cy - R * 0.34, R * 1.32, R * 0.5], { size: 150, maxLines: 1, upper: false, key: 'yil', name: 'Yıl' }),
        K.plain('{firma2}', [cx - R * 0.62, cy + R * 0.22, R * 1.24, R * 0.26], { font: 'heading', w: 900, size: 32, maxLines: 2, lh: 1, upper: true, key: 'firma2', name: 'Firma' }),
        [-1, 0, 1].map(i => K.lk.accent(k.star([cx + i * R * 0.24 - R * 0.07, cy + R * 0.56, R * 0.14, R * 0.14], { fill: 'secondary', name: 'Yıldız' }))),
        K.script('{alt}', [W * 0.06, cy + R + H * 0.06, W * 0.88, H * 0.08], { size: 60, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 14) Yırtık kâğıt: alttan fotoğraf
  T('ko7-yirtik-kagit', {
    label: 'Yırtık kâğıt (fotoğraf açılıyor)', desc: 'Üstte yırtık kenarlı kâğıt, altından fotoğraf görünür; başlık kâğıtta', photos: 1,
    fields: [stilF('Cam'), F('ust', 'El yazısı', 'Sürpriz!'), F('baslik', 'Başlık', 'Yeni projemiz görücüye çıktı'), F('alt', 'Detaylar', '24 daire · Sosyal tesis · {yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, edge = [];
      for (let i = 0; i <= 24; i++) edge.push([i / 24, i % 2 ? 0.86 : 1 - (i % 3) * 0.05]);
      const paper = k.poly([[0, 0], [1, 0], ...edge.reverse()], [0, 0, W, H * 0.48], { fill: '#f5f0e6', name: 'Yırtık kâğıt' }); hexFill(paper); shadow(paper, u, 50);
      return out(k.photo('foto1', [0, H * 0.3, W, H * 0.7], { name: 'Fotoğraf' }),
        k.rect([0, H * 0.75, W, H * 0.25], { fill: 'dark@0', fill2: 'dark@0.85', angle: 180, name: 'Alt geçiş' }),
        paper,
        hexFill(K.plain('{ust}', [W * 0.06, H * 0.05, W * 0.88, H * 0.09], { font: 'script', size: 80, color: '#8a6d3b', key: 'ust', name: 'El yazısı' })),
        hexFill(K.plain('{baslik}', [W * 0.06, H * 0.15, W * 0.88, H * 0.18], { font: 'heading', w: 900, size: 64, maxLines: 2, lh: 1.05, color: '#1b1d22', key: 'baslik', name: 'Başlık' })),
        hexFill(K.plain('{alt}', [W * 0.06, H * 0.33, W * 0.88, H * 0.05], { size: 26, w: 600, color: '#555555', key: 'alt', name: 'Detaylar' })),
        K.lk.accent(k.rect([W * 0.4, H * 0.145, W * 0.2, 6 * ctx.u], { fill: 'secondary', name: 'Vurgu çizgisi' })),
        K.foot('split'));
    },
  }),

  // 15) Perde açılıyor
  T('ko7-perde-acilis', {
    label: 'Perde açılıyor (lansman)', desc: 'İki yana toplanmış kadife perde, ortada fotoğraf ve ışık, lansman yazısı', photos: 1,
    fields: [stilF('Altın'), F('ust', 'Üst yazı', 'Perde açılıyor'), F('baslik', 'Proje', 'Gölbaşı Villaları'), F('tarih', 'Tarih', 'Lansman: 1 Şubat')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, curtain = '#7a1420';
      const c = sd => hexFill(k.poly(sd < 0 ? [[0, 0], [1, 0], [0.45, 0.55], [0.7, 1], [0, 1]] : [[0, 0], [1, 0], [1, 1], [0.3, 1], [0.55, 0.55]], [sd < 0 ? 0 : W * 0.72, 0, W * 0.28, H * 0.8], { fill: curtain, name: sd < 0 ? 'Sol perde' : 'Sağ perde' }));
      return out(k.rect([0, 0, W, H], { fill: '#1a0b0e', name: 'Sahne' }),
        k.photo('foto1', [W * 0.14, H * 0.12, W * 0.72, H * 0.5], { name: 'Proje görseli' }),
        k.ellipse([W * 0.1, H * 0.55, W * 0.8, H * 0.2], { fill: 'secondary@0.35', fill2: 'secondary@0', radial: true, name: 'Sahne ışığı' }),
        c(-1), c(1),
        hexFill(k.rect([0, 0, W, H * 0.07], { fill: curtain, name: 'Üst saçak' })),
        K.lk.accent(k.rect([0, H * 0.07, W, H * 0.012], { fill: 'secondary', name: 'Saçak şeridi' })),
        K.script('{ust}', [W * 0.06, H * 0.64, W * 0.88, H * 0.08], { size: 70, key: 'ust', name: 'Üst yazı' }),
        K.head('{baslik}', [W * 0.06, H * 0.72, W * 0.88, H * 0.1], { size: 80, maxLines: 1, upper: false, key: 'baslik', name: 'Proje' }),
        K.pill('{tarih}', [W * 0.28, H * 0.82, W * 0.44, H * 0.05], { key: 'tarih', size: 24, upper: false }),
        K.foot('center', { h: 44, y: H * 0.89 }));
    },
  }),

  // 16) Anahtar deliği
  T('ko7-anahtar-deligi', {
    label: 'Anahtar deliğinden bakış', desc: 'Koyu kapı üzerinde anahtar deliği biçiminde fotoğraf, merak uyandıran başlık', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'İçeriyi merak ediyor musunuz?'), F('alt', 'Çağrı', 'Ev gezisi için randevu alın: {telefon}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, kw = Math.min(W * 0.5, H * 0.3), kh = kw * 1.7, kx = (W - kw) / 2, ky = H * 0.08;
      const hole = [...arc(0.5, 0.3, 0.3, Math.PI * 0.62, Math.PI * 2.38, 28).map(([x, y]) => [x, y]), [0.72, 1], [0.28, 1]];
      const P = k.photo('foto1', [kx, ky, kw, kh], { mask: 'poly', name: 'Fotoğraf' }); P.maskPoly = hole.map(p => [+p[0].toFixed(4), +(p[1] * 1).toFixed(4)]);
      return out(k.rect([0, 0, W, H], { fill: 'dark', fill2: 'primary', angle: 150, name: 'Kapı' }),
        [0.06, 0.52].map(x => k.rect([W * x, H * 0.04, W * 0.42, H * 0.72], { stroke: 'light@0.08', sw: 6 * u, radius: 12 * u, name: 'Kapı paneli' })),
        K.lk.accent(k.poly(hole, [kx - kw * 0.06, ky - kh * 0.035, kw * 1.12, kh * 1.07], { fill: 'secondary', name: 'Delik çerçevesi' })), P,
        K.head('{baslik}', [W * 0.06, ky + kh + H * 0.04, W * 0.88, H * 0.13], { size: 66, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, ky + kh + H * 0.17, W * 0.84, H * 0.05], { size: 26, maxLines: 2, key: 'alt', name: 'Çağrı' }),
        K.foot('split'));
    },
  }),

  // 17) Ev silueti maske
  T('ko7-ev-silueti', {
    label: 'Ev silueti içinde fotoğraf', desc: 'Çatılı ev biçimli fotoğraf, bacası ve kapı çizgisi; fiyat ve özellikler', photos: 1,
    fields: [stilF('3D'), F('etiket', 'Etiket', 'SATILIK EV'), F('fiyat', 'Fiyat', '5.950.000 ₺'), F('alt', 'Detaylar', '4+1 · 200 m² bahçe · {yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, hw = Math.min(W * 0.8, H * 0.55), hh = hw * 0.85, hx = (W - hw) / 2, hy = H * 0.07, shape = [[0.5, 0], [1, 0.42], [0.9, 0.42], [0.9, 1], [0.1, 1], [0.1, 0.42], [0, 0.42]];
      const P = k.photo('foto1', [hx, hy, hw, hh], { mask: 'poly', name: 'Fotoğraf' }); P.maskPoly = shape.map(p => [...p]);
      return out(K.bg('spot', { y: 0.35 }),
        K.lk.accent(k.rect([hx + hw * 0.7, hy + hh * 0.05, hw * 0.1, hh * 0.25], { fill: 'secondary', name: 'Baca' })),
        K.lk.accent(k.poly(shape, [hx - 12 * u, hy - 16 * u, hw + 24 * u, hh + 24 * u], { fill: 'secondary', name: 'Ev çerçevesi' })), P,
        K.pill('{etiket}', [W * 0.3, hy + hh + H * 0.03, W * 0.4, H * 0.05], { key: 'etiket', size: 26 }),
        K.head('{fiyat}', [W * 0.06, hy + hh + H * 0.1, W * 0.88, H * 0.1], { size: 100, maxLines: 1, upper: false, key: 'fiyat', name: 'Fiyat' }),
        K.text('{alt}', [W * 0.08, hy + hh + H * 0.2, W * 0.84, H * 0.04], { size: 28, key: 'alt', name: 'Detaylar' }),
        K.foot('split'));
    },
  }),

  // 18) Büyüteç: ayrıntıya yakından bak
  T('ko7-buyutec', {
    label: 'Büyüteçle ayrıntı', desc: 'Boydan fotoğraf, büyüteç içinde yakınlaştırılmış ikinci fotoğraf, ayrıntı notu', photos: 2,
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Ayrıntılarda gizli kalite'), F('not', 'Not', 'Masif parke · Ankastre mutfak · Akıllı ev sistemi', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.46, H * 0.3), cx = W * 0.6, cy = H * 0.36;
      const handle = K.lk.accent(k.rect([cx + d * 0.32, cy + d * 0.32, d * 0.55, d * 0.12], { fill: 'secondary', radius: d * 0.06, name: 'Sap' })); handle.rot = 45;
      return out(k.photo('foto1', [0, 0, W, H * 0.7], { name: 'Fotoğraf' }), k.rect([0, H * 0.5, W, H * 0.5], { fill: 'dark@0', fill2: 'dark', angle: 180, name: 'Geçiş' }), k.rect([0, H * 0.7, W, H * 0.3], { fill: 'dark', name: 'Alt zemin' }),
        handle,
        K.lk.accent(k.ellipse([cx - d / 2 - 12 * u, cy - d / 2 - 12 * u, d + 24 * u, d + 24 * u], { fill: 'secondary', name: 'Büyüteç çerçevesi' })),
        k.photo('foto2', [cx - d / 2, cy - d / 2, d, d], { radius: d / 2, name: 'Yakın çekim' }),
        K.head('{baslik}', [W * 0.06, H * 0.72, W * 0.88, H * 0.08], { size: 62, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{not}', [W * 0.08, H * 0.8, W * 0.84, H * 0.05], { size: 26, maxLines: 2, key: 'not', name: 'Not' }),
        K.foot('split', { y: H * 0.88, h: 56 }));
    },
  }),

  // 19) Çizgi roman: üç kare
  T('ko7-cizgi-roman', {
    label: 'Çizgi roman (üç kare)', desc: 'Üç eğik çerçeveli kare, her karede fotoğraf ve konuşma balonu', photos: 3,
    fields: [stilF('3D'), F('b1', '1. balon', 'Ev arıyorum ama vaktim yok!'), F('b2', '2. balon', 'Bize bırakın, seçenekleri getirelim.'), F('b3', '3. balon', 'Bir haftada yeni evimdeyim!')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, m = W * 0.04, g = W * 0.025, ph = (H * 0.84 - 2 * g) / 3;
      const panels = [[[0, 0], [1, 0], [1, 0.9], [0, 1]], [[0, 0.1], [1, 0], [1, 1], [0, 0.9]], [[0, 0], [1, 0.1], [1, 1], [0, 1]]];
      return out(k.rect([0, 0, W, H], { fill: '#fdf6e3', name: 'Sayfa' }),
        [0, 1, 2].map(i => { const y = m + i * (ph + g), P = k.photo('foto' + (i + 1), [m, y, W - 2 * m, ph], { mask: 'poly', name: (i + 1) + '. kare' }); P.maskPoly = panels[i].map(p => [...p]);
          const bw = W * 0.5, bx = i % 2 ? m + W * 0.04 : W - m - bw - W * 0.04, by = y + ph * 0.1;
          return [hexFill(k.poly(panels[i], [m - 6 * u, y - 6 * u, W - 2 * m + 12 * u, ph + 12 * u], { fill: '#111111', name: (i + 1) + '. çerçeve' })), P,
            k.rect([bx, by, bw, ph * 0.36], { fill: '#ffffff', stroke: '#111111', sw: 4 * u, radius: ph * 0.14, name: (i + 1) + '. balon' }),
            k.poly([[0, 0], [1, 0], [0.2, 1]], [bx + bw * (i % 2 ? 0.2 : 0.6), by + ph * 0.36 - 3 * u, bw * 0.16, ph * 0.12], { fill: '#ffffff', name: 'Balon ucu' }),
            hexFill(K.plain(`{b${i + 1}}`, [bx + bw * 0.06, by, bw * 0.88, ph * 0.36], { font: 'heading', w: 800, size: 24, maxLines: 3, lh: 1.05, color: '#111111', key: 'b' + (i + 1), name: (i + 1) + '. yazı' }))]; }),
        k.rect([0, H * 0.88, W, H * 0.12], { fill: 'dark', name: 'Alt bant' }),
        K.lk.accent(k.rect([0, H * 0.875, W, H * 0.008], { fill: 'secondary', name: 'Vurgu çizgisi' })),
        K.foot('split', { y: H * 0.895, h: 60 }));
    },
  }),

  // 20) Spiralli defter
  T('ko7-spiral-defter', {
    label: 'Spiralli defter sayfası', desc: 'Spiral halkalı çizgili defter, el yazısı başlık, madde işaretli notlar',
    fields: [stilF('Cam'), F('baslik', 'Başlık', 'Ev bakarken not alın'), F('liste', 'Notlar', 'Güneş hangi odaya geliyor?\nAidat ne kadar?\nOtopark var mı?\nEn yakın okul nerede?\nTapu durumu temiz mi?', { type: 'area' })],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, px = W * 0.1, py = H * 0.06, pw = W * 0.82, ph = H * 0.72, rows = [];
      for (let i = 0; i < 11; i++) rows.push(hexFill(k.rect([px, py + ph * (0.2 + i * 0.072), pw, 2 * u], { fill: '#9cc4e4', name: 'Satır' })));
      return out(K.bg('grad', { angle: 160 }),
        shadow(hexFill(k.rect([px, py, pw, ph], { fill: '#ffffff', radius: 10 * u, name: 'Sayfa' })), u),
        rows, hexFill(k.rect([px + pw * 0.12, py, 3 * u, ph], { fill: '#e8a0a0', name: 'Kenar çizgisi' })),
        K.lk.accent(k.poly([[0, 0], [1, 0], [1, 1], [0.5, 0.8], [0, 1]], [px + pw * 0.82, py - H * 0.01, pw * 0.08, ph * 0.18], { fill: 'secondary', name: 'Ayraç kurdele' })),
        Array.from({ length: 12 }, (_, i) => [hexFill(k.ellipse([px - W * 0.03, py + ph * (0.04 + i * 0.08), W * 0.06, W * 0.035], { stroke: '#9aa0a6', sw: 4 * u, name: 'Spiral' })), k.ellipse([px + W * 0.005, py + ph * (0.045 + i * 0.08), W * 0.02, W * 0.02], { fill: 'dark', name: 'Delik' })]),
        hexFill(K.plain('{baslik}', [px + pw * 0.15, py + ph * 0.05, pw * 0.8, ph * 0.12], { font: 'script', size: 70, align: 'left', color: 'primary', key: 'baslik', name: 'Başlık' })),
        [0, 1, 2, 3, 4].map(i => hexFill(K.plain(`•  {liste:satir${i}}`, [px + pw * 0.15, py + ph * (0.2 + i * 0.144), pw * 0.8, ph * 0.072], { font: 'script', size: 40, align: 'left', color: '#22324a', key: i ? undefined : 'liste', name: (i + 1) + '. not' }))),
        K.foot('split'));
    },
  }),

  // 21) Kasa fişi: ev alırken masraflar
  T('ko7-kasa-fisi', {
    label: 'Kasa fişi (masraf dökümü)', desc: 'Tırtıklı kenarlı fiş: kalem kalem masraflar, noktalı çizgiler, toplam',
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'EV ALIRKEN MASRAFLAR'), F('menu', 'Kalemler (ad - tutar)', 'Tapu harcı - 84000\nDöner sermaye - 4500\nEkspertiz - 6000\nKredi tahsis - 12000\nDASK - 1800', { type: 'area' }), F('toplam', 'Toplam', '108.300 ₺'), F('not', 'Not', '3.000.000 ₺’lik ev için örnek hesap')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, rw = W * 0.56, rx = W * 0.4, ry = H * 0.06, rh = H * 0.74, ink = '#22242a', zig = [];
      for (let i = 0; i <= 20; i++) zig.push([i / 20, i % 2 ? 1 : 0.96]);
      const paper = hexFill(k.poly([[0, 0], [1, 0], ...zig.reverse()], [rx, ry, rw, rh], { fill: '#fbfaf6', name: 'Fiş' })); paper.rot = 2; shadow(paper, u);
      const R = L => { L.rot = 2; return hexFill(L); };
      const rows = [0, 1, 2, 3, 4].map(i => { const y = ry + rh * (0.2 + i * 0.1); return [R(K.plain(`{menu:ad${i}}`, [rx + rw * 0.08, y, rw * 0.55, rh * 0.08], { font: 'heading', w: 600, size: 24, align: 'left', color: ink, key: i ? undefined : 'menu', name: (i + 1) + '. kalem' })),
        R(K.plain(`{menu:fiyat${i}}`, [rx + rw * 0.58, y, rw * 0.34, rh * 0.08], { font: 'heading', w: 800, size: 24, align: 'right', color: ink, name: (i + 1) + '. tutar' }))]; });
      return out(K.bg('grad', { angle: 170 }),
        K.head('{baslik}', [W * 0.04, H * 0.1, W * 0.34, H * 0.4], { size: 50, maxLines: 6, lh: 1.05, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.lk.accent(k.rect([W * 0.05, H * 0.52, W * 0.14, 6 * u], { fill: 'secondary', name: 'Çizgi' })),
        paper,
        (L => { L.rot = 2; return L; })(k.logo([rx + rw * 0.25, ry + rh * 0.03, rw * 0.5, rh * 0.1], 'light', { align: 'c' })),
        R(k.rect([rx + rw * 0.08, ry + rh * 0.16, rw * 0.84, 2 * u], { fill: '#cfcac0', name: 'Kesik çizgi' })),
        rows,
        R(k.rect([rx + rw * 0.08, ry + rh * 0.72, rw * 0.84, 3 * u], { fill: ink, name: 'Toplam çizgisi' })),
        R(K.plain('TOPLAM', [rx + rw * 0.08, ry + rh * 0.75, rw * 0.4, rh * 0.1], { font: 'heading', w: 900, size: 30, align: 'left', color: ink, name: 'Toplam etiketi' })),
        R(K.plain('{toplam}', [rx + rw * 0.4, ry + rh * 0.75, rw * 0.52, rh * 0.1], { font: 'heading', w: 900, size: 36, align: 'right', color: ink, key: 'toplam', name: 'Toplam' })),
        K.text('{not}', [W * 0.05, H * 0.55, W * 0.32, H * 0.1], { size: 22, maxLines: 3, align: 'left', color: 'light@0.8', key: 'not', name: 'Not' }),
        K.foot('split'));
    },
  }),

  // 22) Flama dizisi: harf harf kelime
  T('ko7-flama-harf', {
    label: 'Flamalarda kelime', desc: 'İpe dizili üçgen flamalarda harf harf yazılan kelime, altta mesaj', photos: 1,
    fields: [stilF('Neon'), F('kelime', 'Kelime (en çok 7 harf)', 'SATILDI'), F('baslik', 'Başlık', 'Bir mutlu son daha'), F('alt', 'Mesaj', 'Güvendiğiniz için teşekkürler')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, word = [...String(ctx.fields?.kelime ?? 'SATILDI').toLocaleUpperCase('tr-TR').replace(/\s+/g, '')].slice(0, 7), n = Math.max(1, word.length), fw = W * 0.86 / n, x0 = W * 0.07, fh = fw * 1.25;
      const sag = i => H * 0.1 + Math.sin((i + 0.5) / n * Math.PI) * H * 0.04;
      const rope = []; for (let i = 0; i <= 40; i++) { const t = i / 40; rope.push(k.ellipse([W * (0.04 + t * 0.92) - 3 * u, H * 0.1 + Math.sin(t * Math.PI) * H * 0.04 - 3 * u, 6 * u, 6 * u], { fill: 'light@0.6', name: 'İp' })); }
      return out(k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }), k.rect([0, 0, W, H], { fill: 'dark@0.45', name: 'Karartma' }), rope,
        word.map((c, i) => { const x = x0 + i * fw, y = sag(i); const f = k.poly([[0, 0], [1, 0], [0.5, 1]], [x + fw * 0.04, y, fw * 0.92, fh], { fill: i % 2 ? 'primary' : 'secondary', name: (i + 1) + '. flama' });
          return [i % 2 ? f : K.lk.accent(f), K.plain(c, [x + fw * 0.04, y + fh * 0.04, fw * 0.92, fh * 0.5], { font: 'heading', w: 900, size: 54, color: i % 2 ? 'on:primary' : 'on:secondary', name: (i + 1) + '. harf' })]; }),
        K.script('{baslik}', [W * 0.06, H * 0.62, W * 0.88, H * 0.1], { size: 96, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, H * 0.73, W * 0.84, H * 0.05], { size: 30, key: 'alt', name: 'Mesaj' }),
        K.foot('split'));
    },
  }),

  // 23) Dev baş harf arkada
  T('ko7-dev-harf', {
    label: 'Dev baş harf (arka plan)', desc: 'Arkada firma adının dev baş harfi, önde kesik kişi, ad ve unvan',
    fields: [stilF('Krom'), F('harf', 'Harf', 'M'), personF(), F('ust', 'Üst yazı', 'Danışmanınız'), F('alt', 'Mesaj', 'Doğru ev için doğru kişi')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.6, ph = H * 0.56;
      return out(K.bg('grad', { angle: 150 }),
        K.lk.accent(K.plain('{harf}', [W * 0.04, H * 0.13, W * 0.92, H * 0.52], { font: 'heading', w: 900, size: 760, color: 'secondary@0.35', key: 'harf', name: 'Dev harf' })),
        K.person('kisi', [(W - pw) / 2, H * 0.12, pw, ph], 'cut'),
        k.rect([0, H * 0.6, W, H * 0.4], { fill: 'dark@0', fill2: 'dark', angle: 180, name: 'Alt geçiş' }),
        K.script('{ust}', [W * 0.06, H * 0.03, W * 0.88, H * 0.08], { size: 60, key: 'ust', name: 'Üst yazı' }),
        K.plate('kisi', [W * 0.06, H * 0.69, W * 0.88, H * 0.1], { size: 56, phone: true }),
        K.text('{alt}', [W * 0.08, H * 0.83, W * 0.84, H * 0.04], { size: 26, color: 'secondary^dark', key: 'alt', name: 'Mesaj' }),
        k.logo([W * 0.35, H * 0.88, W * 0.3, H * 0.07], 'photo', { align: 'c' }));
    },
  }),

  // 24) Uçak bileti: yeni evine yolculuk
  T('ko7-ucak-bileti', {
    label: 'Biniş kartı (yeni eve yolculuk)', desc: 'Uçuş kartı görünümünde: nereden, nereye, tarih, kapı ve koltuk',
    fields: [stilF('Cam'), F('nereden', 'Nereden', 'KİRA'), F('nereye', 'Nereye', 'EVİM'), F('yolcu', 'Yolcu', 'Yıldız ailesi'), F('tarih', 'Tarih', '15 OCA'), F('kapi', 'Kapı', 'A1'), F('baslik', 'Başlık', 'Yeni evinize yolculuk başlıyor')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.88, ch = Math.min(H * 0.5, cw * 0.72), cx = (W - cw) / 2, cy = H * 0.2, ink = '#1b1d22', sy = cy + ch * 0.68;
      const P = (b, bx, o) => hexFill(K.plain(b, bx, { color: ink, ...o }));
      return out(K.bg('spot', { y: 0.4 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.12], { size: 66, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        shadow(hexFill(k.rect([cx, cy, cw, ch], { fill: '#ffffff', radius: 28 * u, name: 'Bilet' })), u),
        K.lk.accent(k.rect([cx, cy, cw, ch * 0.18], { fill: 'secondary', radius: 28 * u, name: 'Bilet başlığı' })),
        K.plain('BİNİŞ KARTI', [cx + cw * 0.05, cy, cw * 0.6, ch * 0.18], { font: 'heading', w: 900, size: 26, tr: 200, align: 'left', color: 'on:secondary', name: 'Bilet adı' }),
        P('{nereden}', [cx + cw * 0.05, cy + ch * 0.24, cw * 0.36, ch * 0.2], { font: 'heading', w: 900, size: 64, align: 'left', key: 'nereden', name: 'Nereden' }),
        P('{nereye}', [cx + cw * 0.59, cy + ch * 0.24, cw * 0.36, ch * 0.2], { font: 'heading', w: 900, size: 64, align: 'right', key: 'nereye', name: 'Nereye' }),
        K.lk.accent(K.icon('ev', [cx + cw * 0.45, cy + ch * 0.27, cw * 0.1, cw * 0.1], { name: 'Ev ikonu' })),
        hexFill(k.rect([cx + cw * 0.05, sy - 2 * u, cw * 0.9, 2 * u], { fill: '#d6d6d6', name: 'Kesik çizgi' })),
        [['YOLCU', 'yolcu', 0.05, 0.4], ['TARİH', 'tarih', 0.5, 0.2], ['KAPI', 'kapi', 0.75, 0.2]].map(([lb, key, f, w]) => [
          P(lb, [cx + cw * f, cy + ch * 0.48, cw * w, ch * 0.07], { size: 16, w: 800, tr: 150, align: 'left', name: lb }),
          P(`{${key}}`, [cx + cw * f, cy + ch * 0.55, cw * w, ch * 0.1], { font: 'heading', w: 900, size: 30, align: 'left', key, name: lb + ' değeri' })]),
        Array.from({ length: 30 }, (_, i) => hexFill(k.rect([cx + cw * (0.05 + i * 0.03), sy + ch * 0.08, cw * (i % 3 ? 0.012 : 0.02), ch * 0.18], { fill: ink, name: 'Barkod' }))),
        K.foot('split'));
    },
  }),

  // 25) Telefon bildirimi (kilit ekranı)
  T('ko7-bildirim', {
    label: 'Telefon bildirimi', desc: 'Kilit ekranı gibi: saat, tarih ve iki bildirim kartı; fotoğraf arka planda', photos: 1,
    fields: [stilF('Cam'), F('saat3', 'Saat', '09:41'), F('gun', 'Tarih', 'Pazartesi 15 Ocak'), F('b1', '1. bildirim', 'Tapunuz hazır, imzaya bekliyoruz!'), F('b2', '2. bildirim', 'Anahtar teslimi saat 14.00’te')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, nw = W * 0.86, nh = H * 0.11, nx = (W - nw) / 2;
      const card = (i, y, key) => [K.lk.panel(k.rect([nx, y, nw, nh], { fill: 'light@0.75', radius: 30 * u, name: i + '. bildirim' })),
        k.rect([nx + nw * 0.04, y + nh * 0.2, nh * 0.6, nh * 0.6], { fill: 'primary', radius: 14 * u, name: 'Uygulama ikonu' }),
        k.logo([nx + nw * 0.04 + nh * 0.06, y + nh * 0.26, nh * 0.48, nh * 0.48], 'dark', { align: 'c' }),
        K.plain('{firma}', [nx + nw * 0.06 + nh * 0.6, y + nh * 0.12, nw * 0.6, nh * 0.3], { font: 'heading', w: 900, size: 22, align: 'left', color: 'on:light', name: 'Gönderen' }),
        K.plain('şimdi', [nx + nw * 0.7, y + nh * 0.12, nw * 0.26, nh * 0.3], { size: 18, w: 600, align: 'right', color: 'dark@0.55', name: 'Zaman' }),
        K.plain(`{${key}}`, [nx + nw * 0.06 + nh * 0.6, y + nh * 0.42, nw * 0.88 - nh * 0.6, nh * 0.48], { size: 24, w: 600, maxLines: 2, lh: 1.1, align: 'left', color: 'on:light', key, name: i + '. bildirim yazısı' })];
      return out(K.bg('photo', { from: 0.0 }), k.rect([0, 0, W, H], { fill: 'dark@0.35', name: 'Karartma' }),
        K.plain('{gun}', [W * 0.1, H * 0.08, W * 0.8, H * 0.04], { size: 28, w: 700, key: 'gun', name: 'Tarih' }),
        K.head('{saat3}', [W * 0.06, H * 0.12, W * 0.88, H * 0.17], { size: 260, maxLines: 1, upper: false, key: 'saat3', name: 'Saat' }),
        card(1, H * 0.42, 'b1'), card(2, H * 0.42 + nh + H * 0.02, 'b2'),
        K.foot('center', { h: 50 }));
    },
  }),

  // 26) Arama çubuğu
  T('ko7-arama-cubugu', {
    label: 'Arama çubuğu (aradığınız ev)', desc: 'Büyük arama kutusu, yanıp sönen imleç, altında filtre hapları ve sonuç sayısı',
    fields: [stilF('Neon'), F('ust', 'Üst yazı', 'Aradığınız ev burada'), F('arama', 'Arama', 'bahçeli 3+1 okula yakın'), F('liste', 'Filtreler', '3+1\nBahçeli\nOkula yakın\nKrediye uygun', { type: 'area' }), F('sonuc', 'Sonuç', '12 ilan bulundu')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, bw = W * 0.88, bh = H * 0.09, bx = (W - bw) / 2, by = H * 0.3;
      return out(K.bg('spot', { y: 0.35 }),
        K.head('{ust}', [W * 0.06, H * 0.1, W * 0.88, H * 0.14], { size: 80, maxLines: 2, upper: false, key: 'ust', name: 'Üst yazı' }),
        shadow(k.rect([bx, by, bw, bh], { fill: 'light', radius: bh / 2, name: 'Arama kutusu' }), u),
        K.icon('soru', [bx + bh * 0.25, by + bh * 0.25, bh * 0.5, bh * 0.5], { fill: 'primary', name: 'Arama ikonu' }),
        K.plain('{arama}', [bx + bh, by, bw * 0.62, bh], { size: 30, w: 600, align: 'left', color: 'on:light', key: 'arama', name: 'Arama' }),
        K.lk.accent(k.rect([bx + bh + bw * 0.62 + 4 * u, by + bh * 0.25, 4 * u, bh * 0.5], { fill: 'secondary', name: 'İmleç' })),
        K.lk.accent(k.rect([bx + bw - bh * 1.9, by + bh * 0.12, bh * 1.75, bh * 0.76], { fill: 'secondary', radius: bh * 0.38, name: 'Ara düğmesi' })),
        K.plain('ARA', [bx + bw - bh * 1.9, by + bh * 0.12, bh * 1.75, bh * 0.76], { font: 'heading', w: 900, size: 26, color: 'on:secondary', name: 'Ara' }),
        [0, 1, 2, 3].map(i => K.pill(`{liste:satir${i}}`, [W * (0.06 + (i % 2) * 0.45), by + bh + H * 0.04 + Math.floor(i / 2) * H * 0.07, W * 0.43, H * 0.055], { size: 24, upper: false, fill: i % 3 ? 'primary' : 'secondary', name: (i + 1) + '. filtre', key: i ? undefined : 'liste' })),
        K.text('{sonuc}', [W * 0.08, by + bh + H * 0.2, W * 0.84, H * 0.05], { size: 36, w: 800, color: 'secondary^dark', key: 'sonuc', name: 'Sonuç' }),
        K.foot('split'));
    },
  }),

  // 27) Müzik çalar: ev tatlı ev
  T('ko7-muzik-calar', {
    label: 'Müzik çalar görünümü', desc: 'Albüm kapağı gibi kare fotoğraf, şarkı adı, ilerleme çubuğu ve düğmeler', photos: 1,
    fields: [stilF('Cam'), F('sarki', 'Şarkı adı', 'Ev Tatlı Ev'), F('sanatci', 'Alt yazı', '{firma} · Yeni ilan'), F('sure1', 'Geçen süre', '1:24'), F('sure2', 'Toplam süre', '3:45')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.76, H * 0.46), x = (W - d) / 2, y = H * 0.07, py = y + d + H * 0.16, bw = W * 0.76, bx = (W - bw) / 2, bs = Math.min(W * 0.18, H * 0.11);
      return out(K.bg('grad', { angle: 180 }),
        shadow(k.rect([x, y, d, d], { fill: 'dark', radius: 30 * u, name: 'Kapak gölgesi' }), u, 55), k.photo('foto1', [x, y, d, d], { radius: 30 * u, name: 'Albüm kapağı' }),
        K.head('{sarki}', [W * 0.08, y + d + H * 0.03, W * 0.7, H * 0.07], { size: 60, maxLines: 1, upper: false, align: 'left', key: 'sarki', name: 'Şarkı adı' }),
        K.lk.accent(K.icon('kalp', [W * 0.84, y + d + H * 0.04, W * 0.08, W * 0.08], { name: 'Beğen' })),
        K.text('{sanatci}', [W * 0.08, y + d + H * 0.1, W * 0.7, H * 0.04], { size: 26, align: 'left', color: 'light@0.7', key: 'sanatci', name: 'Alt yazı' }),
        k.rect([bx, py, bw, 8 * u], { fill: 'light@0.2', radius: 4 * u, name: 'Çubuk zemini' }),
        K.lk.accent(k.rect([bx, py, bw * 0.38, 8 * u], { fill: 'secondary', radius: 4 * u, name: 'İlerleme' })),
        k.ellipse([bx + bw * 0.38 - 12 * u, py - 8 * u, 24 * u, 24 * u], { fill: 'light', name: 'Tutamak' }),
        K.plain('{sure1}', [bx, py + H * 0.015, W * 0.2, H * 0.03], { size: 18, w: 600, align: 'left', color: 'light@0.7', key: 'sure1', name: 'Geçen süre' }),
        K.plain('{sure2}', [bx + bw - W * 0.2, py + H * 0.015, W * 0.2, H * 0.03], { size: 18, w: 600, align: 'right', color: 'light@0.7', key: 'sure2', name: 'Toplam süre' }),
        k.poly([[1, 0], [0, 0.5], [1, 1]], [W / 2 - bs * 1.6, py + H * 0.06 + bs * 0.3, bs * 0.4, bs * 0.4], { fill: 'light', name: 'Geri' }),
        K.lk.accent(k.ellipse([W / 2 - bs / 2, py + H * 0.06, bs, bs], { fill: 'secondary', name: 'Oynat dairesi' })),
        k.rect([W / 2 - bs * 0.16, py + H * 0.06 + bs * 0.3, bs * 0.1, bs * 0.4], { fill: 'on:secondary', name: 'Duraklat' }), k.rect([W / 2 + bs * 0.06, py + H * 0.06 + bs * 0.3, bs * 0.1, bs * 0.4], { fill: 'on:secondary', name: 'Duraklat' }),
        k.poly([[0, 0], [1, 0.5], [0, 1]], [W / 2 + bs * 1.2, py + H * 0.06 + bs * 0.3, bs * 0.4, bs * 0.4], { fill: 'light', name: 'İleri' }),
        K.foot('logo', { y: H * 0.89 }));
    },
  }),

  // 28) Televizyon ekranı
  T('ko7-televizyon', {
    label: 'Eski televizyon ekranı', desc: 'Antenli eski televizyon kasasında fotoğraf, düğmeler, program adı', photos: 1,
    fields: [stilF('3D'), F('ust', 'Üst yazı', 'Bu akşam ekranlarda'), F('baslik', 'Başlık', 'Haftanın evi'), F('alt', 'Detaylar', 'Canlı yayında ev turu · 21.00')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, tw = W * 0.86, th = Math.min(H * 0.44, tw * 0.72), tx = (W - tw) / 2, ty = H * 0.2;
      const ant = (sd) => { const L = k.rect([W / 2 - 3 * u, ty - H * 0.085, 6 * u, H * 0.1], { fill: 'light@0.7', name: 'Anten' }); L.rot = sd * 28; L.x = W / 2 + sd * W * 0.04; return L; };
      return out(K.bg('spot', { y: 0.4 }),
        K.script('{ust}', [W * 0.06, H * 0.02, W * 0.88, H * 0.07], { size: 60, key: 'ust', name: 'Üst yazı' }),
        ant(-1), ant(1),
        K.lk.accent(k.rect([tx, ty, tw, th], { fill: 'secondary', radius: 40 * u, name: 'Kasa' })),
        k.rect([tx + tw * 0.05, ty + th * 0.08, tw * 0.68, th * 0.84], { fill: '#111111', radius: 40 * u, name: 'Ekran çerçevesi' }),
        k.photo('foto1', [tx + tw * 0.07, ty + th * 0.11, tw * 0.64, th * 0.78], { radius: 34 * u, name: 'Ekran' }),
        [0.25, 0.5].map((f, i) => k.ellipse([tx + tw * 0.8, ty + th * f - tw * 0.05, tw * 0.1, tw * 0.1], { fill: 'dark', stroke: 'light@0.5', sw: 3 * u, name: 'Düğme' })),
        [0, 1, 2, 3].map(i => k.rect([tx + tw * 0.79, ty + th * (0.68 + i * 0.05), tw * 0.12, 4 * u], { fill: 'dark@0.6', name: 'Hoparlör' })),
        K.head('{baslik}', [W * 0.06, ty + th + H * 0.05, W * 0.88, H * 0.09], { size: 84, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, ty + th + H * 0.14, W * 0.84, H * 0.05], { size: 28, key: 'alt', name: 'Detaylar' }),
        K.foot('split'));
    },
  }),

  // 29) Yatay zaman tüneli: fotoğraflı aşamalar
  T('ko7-insaat-asamalari', {
    label: 'İnşaat aşamaları (fotoğraflı)', desc: 'Yatay çizgi üzerinde üç aşama: üstte fotoğraf, altta tarih ve aşama adı', photos: 3,
    fields: [stilF('Krom'), F('baslik', 'Başlık', 'PROJE NASIL İLERLİYOR?'), F('t1', '1. tarih', 'Mart'), F('a1', '1. aşama', 'Temel atıldı'), F('t2', '2. tarih', 'Temmuz'), F('a2', '2. aşama', 'Kaba inşaat bitti'), F('t3', '3. tarih', 'Aralık'), F('a3', '3. aşama', 'İnce işler sürüyor')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, d = Math.min(W * 0.26, H * 0.17), ly = H * 0.52, xs = [0.2, 0.5, 0.8];
      return out(K.bg('grad', { angle: 180 }),
        K.head('{baslik}', [W * 0.06, H * 0.06, W * 0.88, H * 0.14], { size: 76, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        k.rect([W * 0.06, ly - 3 * u, W * 0.88, 6 * u], { fill: 'light@0.3', name: 'Zaman çizgisi' }),
        K.lk.accent(k.rect([W * 0.06, ly - 3 * u, W * 0.66, 6 * u], { fill: 'secondary', name: 'Tamamlanan' })),
        xs.map((f, i) => { const cx = W * f; return [k.photo('foto' + (i + 1), [cx - d / 2, ly - d - H * 0.05, d, d], { radius: 20 * u, name: (i + 1) + '. fotoğraf' }),
          k.rect([cx - 2 * u, ly - H * 0.05, 4 * u, H * 0.05], { fill: 'light@0.5', name: 'Bağ' }),
          K.lk.accent(k.ellipse([cx - H * 0.018, ly - H * 0.018, H * 0.036, H * 0.036], { fill: i < 2 ? 'secondary' : 'dark', stroke: 'secondary', sw: 4 * u, name: (i + 1) + '. nokta' })),
          K.plain(`{t${i + 1}}`, [cx - W * 0.15, ly + H * 0.04, W * 0.3, H * 0.05], { font: 'heading', w: 900, size: 34, color: 'secondary^dark', key: 't' + (i + 1), name: (i + 1) + '. tarih' }),
          K.plain(`{a${i + 1}}`, [cx - W * 0.15, ly + H * 0.09, W * 0.3, H * 0.07], { size: 24, w: 700, maxLines: 2, lh: 1.1, key: 'a' + (i + 1), name: (i + 1) + '. aşama' })]; }),
        K.foot('split'));
    },
  }),

  // 30) Kat planı çizimi
  T('ko7-kat-plani', {
    label: 'Kat planı (çizim)', desc: 'Çizgisel kat planı: odalar, kapı boşlukları ve oda adları, toplam alan',
    fields: [stilF('Krom'), F('baslik', 'Başlık', '3+1 KAT PLANI'), F('o1', 'Salon', 'Salon 32 m²'), F('o2', 'Mutfak', 'Mutfak 14 m²'), F('o3', '1. oda', 'Yatak 18 m²'), F('o4', '2. oda', 'Oda 12 m²'), F('o5', '3. oda', 'Oda 11 m²'), F('o6', 'Banyo', 'Banyo 7 m²'), F('toplam', 'Toplam', 'Net 125 m²')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, px = W * 0.08, py = H * 0.18, pw = W * 0.84, ph = Math.min(H * 0.56, pw * 0.9), sw = 8 * u;
      const rooms = [[0, 0, 0.58, 0.55, 'o1'], [0.58, 0, 0.42, 0.35, 'o2'], [0.58, 0.35, 0.42, 0.35, 'o3'], [0, 0.55, 0.32, 0.45, 'o4'], [0.32, 0.55, 0.26, 0.45, 'o5'], [0.58, 0.7, 0.42, 0.3, 'o6']];
      return out(K.bg('grad', { angle: 170 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.1], { size: 84, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.lk.panel(k.rect([px - W * 0.03, py - W * 0.03, pw + W * 0.06, ph + W * 0.06], { fill: 'light@0.05', radius: 20 * u, name: 'Plan zemini' })),
        rooms.map(([x, y, w, h, key], i) => [k.rect([px + x * pw, py + y * ph, w * pw, h * ph], { fill: i === 0 ? 'secondary@0.15' : 'light@0.03', stroke: 'light', sw, name: (i + 1) + '. oda' }),
          K.plain(`{${key}}`, [px + x * pw + 10 * u, py + y * ph, w * pw - 20 * u, h * ph], { font: 'heading', w: 700, size: 24, maxLines: 2, lh: 1.1, key, name: (i + 1) + '. oda adı' })]),
        [[0.2, 0.55, 0.1, 0], [0.62, 0.35, 0.1, 0], [0.12, 0.55 + 0.001, 0.08, 0], [0.4, 0.55, 0.08, 0], [0.58, 0.8, 0, 0.1]].map(([x, y, w, h]) => k.rect([px + x * pw - (h ? sw : 0), py + y * ph - (w ? sw : 0), w ? w * pw : sw * 2, h ? h * ph : sw * 2], { fill: 'dark', name: 'Kapı boşluğu' })),
        K.pill('{toplam}', [W * 0.3, py + ph + H * 0.04, W * 0.4, H * 0.05], { key: 'toplam', size: 26, upper: false }),
        K.foot('split'));
    },
  }),

  // 31) Ekip yelpazesi: üç kişi kartı açılmış
  T('ko7-ekip-yelpaze', {
    label: 'Ekip kartları (yelpaze)', desc: 'Yelpaze gibi açılmış üç kişi kartı, adları kartların altında',
    fields: [stilF('Altın'), F('baslik', 'Başlık', 'SİZİN İÇİN ÇALIŞAN EKİP'), ...people(3)],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.31, ch = cw * 1.4, cy = H * 0.26, rots = [-10, 0, 10], xs = [0.035, 0.345, 0.655];
      return out(K.bg('rays', { y: 0.5 }),
        K.head('{baslik}', [W * 0.06, H * 0.05, W * 0.88, H * 0.14], { size: 76, maxLines: 2, key: 'baslik', name: 'Başlık' }),
        [0, 2, 1].map(i => { const x = W * xs[i], y = cy + (i === 1 ? -H * 0.02 : H * 0.03), r = rots[i], c = x + cw / 2, cyy = y + ch / 2, a = r * Math.PI / 180;
          const card = shadow(K.lk.accent(k.rect([x, y, cw, ch], { fill: 'secondary', radius: 20 * u, name: (i + 1) + '. kart' })), u); card.rot = r;
          const pw = cw * 0.86, ph = ch * 0.68, dy = (y + ch * 0.06 + ph / 2) - cyy;
          const P = k.photo(slot(i), [c - dy * Math.sin(a) - pw / 2, cyy + dy * Math.cos(a) - ph / 2, pw, ph], { radius: 14 * u, name: (i + 1) + '. kişi' }); P.rot = r;
          const ty = (y + ch * 0.8) - cyy, nm = K.plain(`{${slot(i)}}`, [c - ty * Math.sin(a) - cw * 0.45, cyy + ty * Math.cos(a) - ch * 0.06, cw * 0.9, ch * 0.12], { font: 'heading', w: 900, size: 26, maxLines: 1, color: 'on:secondary', name: (i + 1) + '. ad' }); nm.rot = r;
          return [card, P, nm]; }),
        K.foot('split'));
    },
  }),

  // 32) Kapı numarası tabelası
  T('ko7-kapi-numarasi', {
    label: 'Kapı numarası tabelası', desc: 'Fotoğraf üzerinde emaye kapı numarası tabelası: sokak ve numara', photos: 1,
    fields: [stilF('Krom'), F('sokak', 'Sokak', 'Lale Sokak'), F('no', 'Numara', '12'), F('baslik', 'Başlık', 'Yeni adresiniz burası olabilir'), F('fiyat', 'Fiyat', '3.900.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, sw = W * 0.6, sh = sw * 0.62, sx = (W - sw) / 2, sy = H * 0.18, blue = '#1d4f91';
      return out(K.bg('photo', { from: 0.45 }), k.rect([0, 0, W, H], { fill: 'dark@0.25', name: 'Karartma' }),
        shadow(hexFill(k.rect([sx, sy, sw, sh], { fill: blue, radius: 26 * u, name: 'Tabela' })), u, 55),
        hexFill(k.rect([sx + 12 * u, sy + 12 * u, sw - 24 * u, sh - 24 * u], { stroke: '#ffffff', sw: 5 * u, radius: 18 * u, name: 'Tabela çizgisi' })),
        hexFill(K.plain('{sokak}', [sx + sw * 0.06, sy + sh * 0.08, sw * 0.88, sh * 0.2], { font: 'heading', w: 800, size: 34, color: '#ffffff', key: 'sokak', name: 'Sokak' })),
        hexFill(k.rect([sx + sw * 0.15, sy + sh * 0.3, sw * 0.7, 3 * u], { fill: '#ffffff', name: 'Ayraç' })),
        hexFill(K.plain('{no}', [sx, sy + sh * 0.32, sw, sh * 0.6], { font: 'heading', w: 900, size: 220, color: '#ffffff', key: 'no', name: 'Numara' })),
        K.head('{baslik}', [W * 0.06, H * 0.62, W * 0.88, H * 0.12], { size: 64, maxLines: 2, upper: false, key: 'baslik', name: 'Başlık' }),
        K.head('{fiyat}', [W * 0.06, H * 0.74, W * 0.88, H * 0.07], { size: 64, maxLines: 1, upper: false, color: 'secondary', key: 'fiyat', name: 'Fiyat' }),
        K.foot('split'));
    },
  }),

  // 33) Anahtarlık etiketi
  T('ko7-anahtarlik', {
    label: 'Anahtarlık (teslim)', desc: 'Halkaya takılı anahtar ve logolu anahtarlık etiketi, teslim mesajı',
    fields: [stilF('Altın'), F('etiket', 'Etiket yazısı', 'EVİNİZE HOŞ GELDİNİZ'), F('baslik', 'Başlık', 'Anahtarınız hazır'), F('alt', 'Mesaj', 'Yeni evinizde mutlu günler dileriz')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, rr = W * 0.14, rx = W * 0.3, ry = H * 0.1, tw = W * 0.42, th = tw * 1.3;
      const tag = shadow(K.lk.accent(k.rect([W * 0.42, H * 0.2, tw, th], { fill: 'secondary', radius: tw * 0.16, name: 'Anahtarlık' })), u); tag.rot = 12;
      const logo = k.logo([W * 0.42 + tw * 0.12, H * 0.2 + th * 0.3, tw * 0.76, th * 0.24], 'photo', { align: 'c' }); logo.rot = 12;
      const et = K.plain('{etiket}', [W * 0.42 + tw * 0.08, H * 0.2 + th * 0.6, tw * 0.84, th * 0.24], { font: 'heading', w: 900, size: 26, maxLines: 2, lh: 1.1, color: 'on:secondary', key: 'etiket', name: 'Etiket yazısı' }); et.rot = 12;
      const hole = k.ellipse([W * 0.42 + tw * 0.4, H * 0.2 + th * 0.06, tw * 0.2, tw * 0.2], { fill: 'dark', name: 'Delik' }); hole.rot = 12;
      const key = K.icon('anahtar', [rx - rr * 0.6, ry + rr * 1.4, rr * 2.2, rr * 2.2], { fill: 'light@0.85', name: 'Anahtar' }); key.rot = 110;
      return out(K.bg('spot', { y: 0.35 }),
        k.ellipse([rx, ry, rr * 2, rr * 2], { stroke: 'light@0.85', sw: 10 * u, name: 'Halka' }),
        key, tag, hole, logo, et,
        K.head('{baslik}', [W * 0.06, H * 0.66, W * 0.88, H * 0.1], { size: 80, maxLines: 1, upper: false, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.08, H * 0.76, W * 0.84, H * 0.05], { size: 30, key: 'alt', name: 'Mesaj' }),
        K.foot('split'));
    },
  }),

  // 34) Kuruluş yıl dönümü pastası
  T('ko7-yildonumu-pasta', {
    label: 'Kuruluş yıl dönümü (pasta)', desc: 'Pasta ikonu üstünde yıl sayısı mumu, konfeti, teşekkür',
    fields: [stilF('Neon'), F('yil', 'Yıl', '10'), F('baslik', 'Başlık', 'YAŞINDAYIZ!'), F('alt', 'Mesaj', '10 yıldır yanımızda olan herkese teşekkürler')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, s = Math.min(W * 0.56, H * 0.36);
      return out(K.bg('dots', { n: 70 }),
        K.lk.accent(K.icon('pasta', [(W - s) / 2, H * 0.2, s, s], { name: 'Pasta' })),
        K.head('{yil}', [W * 0.2, H * 0.03, W * 0.6, H * 0.2], { size: 260, maxLines: 1, upper: false, key: 'yil', name: 'Yıl' }),
        K.head('{baslik}', [W * 0.06, H * 0.22 + s, W * 0.88, H * 0.1], { size: 110, maxLines: 1, key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.1, H * 0.33 + s, W * 0.8, H * 0.07], { size: 30, maxLines: 2, key: 'alt', name: 'Mesaj' }),
        K.foot('center', { h: 54 }));
    },
  }),

  // 35) Etiket yağmuru: fotoğraf üzerinde çıkartmalar
  T('ko7-cikartmalar', {
    label: 'Çıkartmalı ilan', desc: 'Boydan fotoğraf üzerine dağılmış dört renkli çıkartma ve fiyat', photos: 1,
    fields: [stilF('3D'), F('c1', '1. çıkartma', 'YENİ'), F('c2', '2. çıkartma', 'KREDİYE UYGUN'), F('c3', '3. çıkartma', 'EŞYALI'), F('c4', '4. çıkartma', 'MANZARALI'), F('fiyat', 'Fiyat', '2.850.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx;
      const st = (key, b, rot, kind, fill) => { const [x, y, w, h] = b; const S = kind === 'star' ? k.star(b, { fill, points: 14, name: 'Çıkartma' }) : kind === 'circle' ? k.ellipse(b, { fill, name: 'Çıkartma' }) : k.rect(b, { fill, radius: h / 2, name: 'Çıkartma' });
        S.rot = rot; shadow(S, u, 40); const t = K.plain(`{${key}}`, kind === 'pill' ? b : [x + w * 0.15, y + h * 0.3, w * 0.7, h * 0.4], { font: 'heading', w: 900, size: kind === 'pill' ? 28 : 26, maxLines: 2, lh: 1, color: 'on:' + fill.split('@')[0], key, name: 'Çıkartma yazısı' }); t.rot = rot;
        return [fill === 'secondary' ? K.lk.accent(S) : S, t]; };
      return out(K.bg('photo', { from: 0.55 }),
        st('c1', [W * 0.06, H * 0.06, W * 0.28, W * 0.28], -12, 'star', 'secondary'),
        st('c2', [W * 0.5, H * 0.12, W * 0.44, H * 0.07], 8, 'pill', 'light'),
        st('c3', [W * 0.66, H * 0.3, W * 0.26, W * 0.26], 10, 'circle', 'primary'),
        st('c4', [W * 0.08, H * 0.44, W * 0.4, H * 0.065], -6, 'pill', 'secondary'),
        K.head('{fiyat}', [W * 0.06, H * 0.7, W * 0.88, H * 0.1], { size: 100, maxLines: 1, upper: false, key: 'fiyat', name: 'Fiyat' }),
        K.foot('split'));
    },
  }),

  // 36) Dikey yazı şeridi
  T('ko7-dikey-yazi', {
    label: 'Dikey yazı şeridi', desc: 'Solda boydan dikey dev yazı, sağda fotoğraf ve altta bilgi', photos: 1,
    fields: [stilF('Krom'), F('dikey', 'Dikey yazı', 'SATILIK'), F('baslik', 'Başlık', 'Köşe başı dükkân'), F('alt', 'Detaylar', '120 m² · Cadde cepheli · {yer}'), F('fiyat', 'Fiyat', '6.700.000 ₺')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, sw = W * 0.24;
      const v = K.head('{dikey}', [sw / 2 - H * 0.45, H * 0.45 - sw * 0.4, H * 0.9, sw * 0.8], { size: 260, maxLines: 1, tr: 60, color: 'on:secondary', key: 'dikey', name: 'Dikey yazı' }); v.rot = -90;
      return out(k.rect([0, 0, W, H], { fill: 'dark', name: 'Zemin' }),
        K.lk.accent(k.rect([0, 0, sw, H], { fill: 'secondary', name: 'Dikey şerit' })), v,
        k.photo('foto1', [sw, 0, W - sw, H * 0.6], { name: 'Fotoğraf' }),
        K.head('{baslik}', [sw + W * 0.05, H * 0.63, W - sw - W * 0.09, H * 0.09], { size: 60, maxLines: 2, upper: false, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [sw + W * 0.05, H * 0.72, W - sw - W * 0.09, H * 0.05], { size: 24, maxLines: 2, align: 'left', key: 'alt', name: 'Detaylar' }),
        K.head('{fiyat}', [sw + W * 0.05, H * 0.78, W - sw - W * 0.09, H * 0.07], { size: 60, maxLines: 1, upper: false, align: 'left', color: 'secondary', key: 'fiyat', name: 'Fiyat' }),
        k.logo([sw + W * 0.05, H * 0.88, W * 0.36, H * 0.07], 'photo', { align: 'l' }));
    },
  }),

  // 37) İkiye bölünmüş renk bloğu önünde kişi
  T('ko7-iki-renk-kisi', {
    label: 'İki renk blok önünde kişi', desc: 'Arkada çapraz iki renk blok, önde kesik kişi, çapraz şeritte ad',
    fields: [stilF('3D'), personF(), F('ust', 'Üst yazı', 'Sorularınız için'), F('cta', 'Çağrı', 'Hemen arayın')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, pw = W * 0.66, ph = H * 0.62;
      const band = K.lk.accent(k.rect([-W * 0.1, H * 0.7, W * 1.2, H * 0.1], { fill: 'secondary', name: 'Ad şeridi' })); band.rot = -6;
      const nm = K.plain('{kisi}', [-W * 0.05, H * 0.7, W * 1.1, H * 0.1], { font: 'heading', w: 900, size: 64, upper: true, color: 'on:secondary', name: 'Ad soyad' }); nm.rot = -6;
      return out(k.rect([0, 0, W, H], { fill: 'primary', name: 'Zemin' }),
        k.poly([[0.55, 0], [1, 0], [1, 1], [0.25, 1]], [0, 0, W, H], { fill: 'dark', name: 'İkinci renk' }),
        K.script('{ust}', [W * 0.06, H * 0.04, W * 0.88, H * 0.08], { size: 60, key: 'ust', name: 'Üst yazı' }),
        K.person('kisi', [(W - pw) / 2, H * 0.12, pw, ph], 'cut'),
        band, nm,
        K.text('{kisi.unvan}', [W * 0.08, H * 0.82, W * 0.84, H * 0.04], { size: 26, name: 'Unvan' }),
        K.pill('{cta}  {kisi.telefon|telefon}', [W * 0.12, H * 0.87, W * 0.76, H * 0.055], { key: 'cta', size: 24, upper: false }),
        k.logo([W * 0.7, H * 0.04, W * 0.26, H * 0.06], 'photo', { align: 'r' }));
    },
  }),

  // 38) Yöneticiden mektup: imzalı
  T('ko7-yonetici-mektup', {
    label: 'Yöneticiden mektup (imzalı)', desc: 'Kâğıt üzerinde kısa mektup, el yazısı imza, küçük daire fotoğraf',
    fields: [stilF('Cam'), F('hitap', 'Hitap', 'Değerli müşterilerimiz,'), F('metin', 'Mektup', 'Bu yıl birlikte 300 aileyi yeni evlerine kavuşturduk. Güveniniz bizim en büyük gücümüz. Yeni yılda da aynı özenle yanınızdayız.', { type: 'area' }), F('imza', 'İmza', 'Deniz Yılmaz'), personF()],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, px = W * 0.08, py = H * 0.06, pw = W * 0.84, ph = H * 0.74, d = Math.min(W * 0.16, H * 0.1), ink = '#22242a', P = (b, bx, o) => hexFill(K.plain(b, bx, { color: ink, ...o }));
      return out(K.bg('grad', { angle: 160 }),
        shadow(hexFill(k.rect([px, py, pw, ph], { fill: '#fbf8f1', radius: 8 * u, name: 'Kâğıt' })), u),
        K.lk.accent(k.rect([px, py, pw, H * 0.012], { fill: 'secondary', name: 'Üst şerit' })),
        k.logo([px + pw * 0.06, py + ph * 0.05, pw * 0.4, ph * 0.08], 'light', { align: 'l' }),
        P('{hitap}', [px + pw * 0.08, py + ph * 0.18, pw * 0.84, ph * 0.07], { font: 'heading', w: 800, size: 32, align: 'left', key: 'hitap', name: 'Hitap' }),
        P('{metin}', [px + pw * 0.08, py + ph * 0.27, pw * 0.84, ph * 0.4], { size: 30, w: 500, maxLines: 7, lh: 1.45, align: 'left', key: 'metin', name: 'Mektup' }),
        hexFill(K.plain('{imza}', [px + pw * 0.3, py + ph * 0.7, pw * 0.62, ph * 0.12], { font: 'script', size: 70, align: 'right', color: '#1d3f7a', key: 'imza', name: 'İmza' })),
        K.person('kisi', [px + pw * 0.08, py + ph * 0.72, d, d], 'circle', { ring: false }),
        P('{kisi.unvan}', [px + pw * 0.3, py + ph * 0.84, pw * 0.62, ph * 0.06], { size: 20, w: 600, align: 'right', name: 'Unvan' }),
        K.foot('center', { h: 50 }));
    },
  }),

  // 39) Hava durumu kartı
  T('ko7-hava-durumu', {
    label: 'Hava durumu kartı', desc: 'Hava durumu uygulaması gibi: güneş, derece, gün listesi; ev bakma günü mesajı',
    fields: [stilF('Cam'), F('sehir', 'Şehir', '{ilce|il|yer}'), F('derece', 'Derece', '18°'), F('mesaj', 'Mesaj', 'Ev bakmak için harika bir gün!'), F('alt', 'Alt yazı', 'Bu hafta sonu açık evdeyiz')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, cw = W * 0.86, ch = H * 0.6, cx = (W - cw) / 2, cy = H * 0.08, days = ['Cmt', 'Paz', 'Pzt', 'Sal'], ic = ['gunes', 'gunes', 'semsiye', 'gunes'];
      return out(k.rect([0, 0, W, H], { fill: '#2b6cb0', fill2: '#0f2a4a', angle: 180, name: 'Gökyüzü' }),
        K.lk.panel(k.rect([cx, cy, cw, ch], { fill: 'light@0.12', radius: 40 * u, name: 'Kart' })),
        K.plain('{sehir}', [cx + cw * 0.08, cy + ch * 0.05, cw * 0.6, ch * 0.08], { font: 'heading', w: 800, size: 34, align: 'left', key: 'sehir', name: 'Şehir' }),
        K.head('{derece}', [cx + cw * 0.05, cy + ch * 0.13, cw * 0.55, ch * 0.3], { size: 220, maxLines: 1, upper: false, align: 'left', key: 'derece', name: 'Derece' }),
        K.lk.accent(K.icon('gunes', [cx + cw * 0.6, cy + ch * 0.1, cw * 0.32, cw * 0.32], { name: 'Güneş' })),
        K.plain('{mesaj}', [cx + cw * 0.08, cy + ch * 0.46, cw * 0.84, ch * 0.14], { font: 'heading', w: 800, size: 36, maxLines: 2, lh: 1.1, align: 'left', key: 'mesaj', name: 'Mesaj' }),
        k.rect([cx + cw * 0.06, cy + ch * 0.64, cw * 0.88, 2 * u], { fill: 'light@0.3', name: 'Ayraç' }),
        days.map((dname, i) => { const x = cx + cw * (0.06 + i * 0.22); return [K.plain(dname, [x, cy + ch * 0.68, cw * 0.2, ch * 0.07], { size: 22, w: 700, name: dname }),
          K.icon(ic[i], [x + cw * 0.06, cy + ch * 0.76, cw * 0.08, cw * 0.08], { fill: 'light', name: 'Hava ikonu' }),
          K.plain(['18°', '19°', '15°', '17°'][i], [x, cy + ch * 0.88, cw * 0.2, ch * 0.07], { font: 'heading', size: 24, w: 800, name: 'Derece' })]; }),
        K.text('{alt}', [W * 0.08, cy + ch + H * 0.04, W * 0.84, H * 0.05], { size: 32, w: 700, key: 'alt', name: 'Alt yazı' }),
        K.foot('split'));
    },
  }),

  // 40) Sayfa kıvrılması: alttaki fotoğraf
  T('ko7-sayfa-kivrik', {
    label: 'Kıvrılan sayfa (sürpriz)', desc: 'Renkli sayfanın köşesi kıvrılmış, altından fotoğraf görünüyor; büyük başlık', photos: 1,
    fields: [stilF('Neon'), F('baslik', 'Başlık', 'Sayfayı çevirin, yeni ilan sizi bekliyor'), F('alt', 'Detaylar', 'Bahçeli 4+1 · {yer}')],
    build(ctx, k) {
      const K = kit(ctx, k), { W, H, u } = ctx, f = Math.min(W, H) * 0.55;
      const page = k.poly([[0, 0], [1, 0], [1, (H - f) / H], [(W - f) / W, 1], [0, 1]], [0, 0, W, H], { fill: 'primary', name: 'Sayfa' });
      return out(k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }),
        page,
        shadow(K.lk.accent(k.poly([[1, 0], [0, 1], [0.12, 0.12]], [W - f, H - f, f, f], { fill: 'secondary', name: 'Kıvrık köşe' })), u, 55),
        K.head('{baslik}', [W * 0.06, H * 0.1, W * 0.8, H * 0.3], { size: 96, maxLines: 4, lh: 1, align: 'left', key: 'baslik', name: 'Başlık' }),
        K.text('{alt}', [W * 0.06, H * 0.42, W * 0.6, H * 0.05], { size: 30, align: 'left', key: 'alt', name: 'Detaylar' }),
        k.logo([W * 0.06, H * 0.86, W * 0.32, H * 0.08], 'photo', { align: 'l' }));
    },
  }),
];
