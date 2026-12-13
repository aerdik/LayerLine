// Materyal şablonları (0.34): materyal kütüphanesindeki rozet, kurdele, fiyat etiketi, balon ve çiplerle
// kurulan hazır şablonlar. Her şablon bir düzen (çerçeve) + bir ya da birkaç materyal + kendi örnek yazısı.
// Yazılar baştan yazıldı; materyal yazıları alanlara bağlıdır (ör. indirim rozetindeki yüzde "{yuzde}").
// Sağlık ve kurumun temel sektörü "genel" olduğundan fiyat / indirim / çekiliş şablonu herkese ('*') ya da
// 'genel'e verilmez: bunlar yalnızca ilgili meslek dallarına verilir.

const P = ['post45', 'post11', 'post34', 'story'];
const TEL = '{kisi.telefon|telefon}';

const fadeB = (k, W, y, h) => k.rect([0, y, W, h], { fill: 'dark@0', fill2: 'dark@0.86', angle: 90, name: 'Alt karartma' });
const fadeT = (k, W, h) => k.rect([0, 0, W, h], { fill: 'dark@0.55', fill2: 'dark@0', angle: 90, name: 'Üst karartma' });
const kicker = (k, b, bind, color, o = {}) => k.text(bind, b, { size: 26, w: 700, tr: 160, upper: true, color, maxLines: 1, minSize: 16, name: 'Üst etiket', ...o });
function foot(c, k, ink, bg, o = {}) {
  const { W, H, u } = c, p = o.pad ?? 60 * u, h = 96 * u, y = o.y ?? H - h - 44 * u;
  return [
    k.logo([p, y, 230 * u, h], bg, { align: 'l' }),
    k.text(TEL, [W * 0.42, y + 4 * u, W * 0.58 - p, 48 * u], { size: 32, w: 700, color: ink, align: 'right', maxLines: 1, minSize: 20, name: 'Telefon' }),
    k.text('{instagram|web}', [W * 0.42, y + 54 * u, W * 0.58 - p, 40 * u], { size: 26, w: 500, color: ink + '@0.78', align: 'right', maxLines: 1, minSize: 16, name: 'Instagram / web' }),
  ];
}
const B = (key, label, def) => ({ key, label, def });
const A = (key, label, def) => ({ key, label, type: 'area', def });
const F = (key, label, def) => ({ key, label, type: 'price', def });
const inkOf = bg => (bg === 'paper' || bg === 'light' ? 'dark' : 'on:' + bg);
const logoBg = bg => (bg === 'paper' ? 'light' : bg);

// ——— düzenler (çerçeveler): build(ctx, k, o) ———
const FRAMES = {
  // Tam fotoğraf, köşede büyük rozet
  fotoRozet: { photos: 1, build(c, k, o) {
    const { W, H, u, sq } = c, p = 70 * u, s = sq ? 0.8 : 1, d = (o.size || 340) * u * s;
    return { bg: 'dark', layers: [
      k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }), fadeT(k, W, 240 * u), fadeB(k, W, H * 0.4, H * 0.6),
      kicker(k, [p, 60 * u, W - 2 * p - d - 20 * u, 40 * u], o.kicker || '{firma}', 'light@0.9'),
      k.mat(o.mat, [W - p - d, 50 * u, d, d], { texts: o.texts, rot: o.rot ?? 10, color: o.color ?? 'secondary' }),
      k.text('{baslik}', [p, H - 480 * u * s, W - 2 * p, 220 * u * s], { font: 'heading', size: 88 * s, color: 'light', maxLines: 3, lh: 1.02, anchor: 'b', minSize: 44, shadow: true, name: 'Başlık' }),
      k.text('{alt}', [p, H - 248 * u * s, W - 2 * p, 60 * u], { size: 34 * s, color: 'light@0.88', maxLines: 2, minSize: 20, anchor: 't', name: 'Alt yazı' }),
      ...foot(c, k, 'light', 'photo'),
    ] };
  } },
  // Fotoğrafsız renkli zemin, ortada büyük materyal
  renkRozet: { photos: 0, build(c, k, o) {
    const { W, H, u, sq } = c, p = 70 * u, s = sq ? 0.72 : 1, bg = o.bg || 'primary', ink = inkOf(bg);
    const d = W * 0.5 * s, y = H * (sq ? 0.07 : 0.1);
    return { bg, layers: [
      ...(o.sus ? [k.mat(o.sus, [p * 0.5, 30 * u, W - p, d * 0.7], { color: o.susColor || 'secondary' })] : []),
      k.mat(o.mat, [(W - d) / 2, y, d, d], { texts: o.texts, rot: o.rot ?? -6, color: o.color ?? 'secondary' }),
      k.text('{baslik}', [p, y + d + 60 * u * s, W - 2 * p, 190 * u * s], { font: 'heading', size: 80 * s, color: ink, align: 'center', maxLines: 2, lh: 1.04, anchor: 't', minSize: 38, name: 'Başlık' }),
      k.text('{alt}', [p * 1.5, y + d + 260 * u * s, W - 3 * p, 110 * u * s], { size: 34 * s, color: ink + '@0.8', align: 'center', maxLines: 3, lh: 1.3, anchor: 't', minSize: 18, name: 'Alt yazı' }),
      ...foot(c, k, ink, logoBg(bg)),
    ] };
  } },
  // Üstte fotoğraf, kesişimde kurdele / bant, altta yazı
  bantFoto: { photos: 1, build(c, k, o) {
    const { W, H, u, sq } = c, p = 66 * u, s = sq ? 0.82 : 1, ph = H * (sq ? 0.52 : 0.58), bg = o.bg || 'paper', ink = inkOf(bg);
    return { bg, layers: [
      k.photo('foto1', [0, 0, W, ph], { name: 'Fotoğraf' }),
      k.mat(o.mat, [p - 20 * u, ph - 66 * u * s, W * 0.66, 132 * u * s], { texts: o.texts, align: 'l', rot: o.rot ?? -2, color: o.color ?? 'secondary' }),
      k.text('{baslik}', [p, ph + 96 * u * s, W - 2 * p, 170 * u * s], { font: 'heading', size: 76 * s, color: ink, maxLines: 2, lh: 1.04, anchor: 't', minSize: 38, name: 'Başlık' }),
      k.text('{alt}', [p, ph + 96 * u * s + 180 * u * s, W - 2 * p, 100 * u * s], { size: 32 * s, color: ink + '@0.75', maxLines: 2, lh: 1.3, anchor: 't', minSize: 18, name: 'Alt yazı' }),
      ...foot(c, k, ink, logoBg(bg)),
    ] };
  } },
  // Fotoğraf + bant, sağda fiyat materyali
  fiyatFoto: { photos: 1, build(c, k, o) {
    const { W, H, u, sq } = c, p = 64 * u, s = sq ? 0.82 : 1, ph = H * (sq ? 0.6 : 0.64), bg = o.bg || 'dark', ink = inkOf(bg);
    return { bg, layers: [
      k.photo('foto1', [0, 0, W, ph], { name: 'Fotoğraf' }),
      ...(o.badge ? [k.mat(o.badge, [p - 10 * u, 50 * u, 300 * u * s, 300 * u * s], { texts: o.badgeTexts, rot: -10, color: o.badgeColor ?? 'secondary' })] : []),
      k.mat(o.mat, [W * 0.4, ph - 100 * u * s, W * 0.6 - p, 200 * u * s], { texts: o.texts, align: 'r', color: o.color ?? 'secondary' }),
      k.text('{baslik}', [p, ph + 120 * u * s, W - 2 * p, 150 * u * s], { font: 'heading', size: 72 * s, color: ink, maxLines: 2, lh: 1.04, anchor: 't', minSize: 36, name: 'Başlık' }),
      k.text('{alt}', [p, ph + 120 * u * s + 160 * u * s, W - 2 * p, 60 * u * s], { size: 30 * s, color: ink + '@0.8', maxLines: 2, anchor: 't', minSize: 18, name: 'Alt yazı' }),
      ...foot(c, k, ink, logoBg(bg)),
    ] };
  } },
  // Fotoğraf, üstte etiket materyali, altta 4 özellik çipi
  cipFoto: { photos: 1, build(c, k, o) {
    const { W, H, u, sq } = c, p = 60 * u, s = sq ? 0.82 : 1, ph = H * (sq ? 0.4 : 0.46), bg = o.bg || 'paper', ink = inkOf(bg);
    // Çipler tek sütunda: uzun yazılı çip de okunur boyda kalır
    const ch = 80 * u * s, gap = 14 * u * s, y0 = ph + 186 * u * s;
    const chips = o.chips.map((id, i) => k.mat(id, [p, y0 + i * (ch + gap), W - 2 * p, ch], { texts: [`{ozellik:satir${i}}`], align: 'l', color: o.chipColor ?? 'primary' }));
    return { bg, layers: [
      k.photo('foto1', [0, 0, W, ph], { name: 'Fotoğraf' }),
      ...(o.mat ? [k.mat(o.mat, [p, 50 * u, W * 0.5, 110 * u * s], { texts: o.texts, align: 'l', color: o.color ?? 'secondary' })] : []),
      k.text('{baslik}', [p, ph + 40 * u * s, W - 2 * p, 130 * u * s], { font: 'heading', size: 64 * s, color: ink, maxLines: 2, lh: 1.04, anchor: 't', minSize: 34, name: 'Başlık' }),
      ...chips.flat(),
      ...foot(c, k, ink, logoBg(bg)),
    ] };
  } },
  // Konuşma balonu + büyük yazı + yuvarlak fotoğraf
  balon: { photos: 1, build(c, k, o) {
    const { W, H, u, sq } = c, p = 66 * u, s = sq ? 0.78 : 1, bg = o.bg || 'paper', ink = inkOf(bg);
    const bw = W * 0.5 * s, bh = bw / 1.5, d = W * (sq ? 0.32 : 0.42);
    return { bg, layers: [
      k.mat(o.mat, [p - 10 * u, 70 * u, bw, bh], { texts: o.texts, align: 'l', color: o.color ?? 'primary' }),
      k.text('{baslik}', [p, 70 * u + bh + 40 * u, W - 2 * p, H * 0.3], { font: 'heading', size: 64 * s, color: ink, maxLines: 5, lh: 1.12, anchor: 't', minSize: 30, name: 'Ana yazı' }),
      k.photo('foto1', [W - p - d, H - 170 * u - d, d, d], { mask: 'ellipse', name: 'Yuvarlak fotoğraf' }),
      k.text('{alt}', [p, H - 170 * u - d * 0.55, W - 3 * p - d, 120 * u], { size: 30 * s, color: ink + '@0.75', maxLines: 3, lh: 1.3, anchor: 't', minSize: 18, name: 'Alt yazı' }),
      ...foot(c, k, ink, logoBg(bg)),
    ] };
  } },
  // Çerçeveli fotoğraf, köşe kurdelesi
  kose: { photos: 1, build(c, k, o) {
    const { W, H, u, sq } = c, m = 40 * u, s = sq ? 0.8 : 1, bg = o.bg || 'primary', ink = inkOf(bg), ph = H * (sq ? 0.66 : 0.7);
    const d = 440 * u * s;
    return { bg, layers: [
      k.photo('foto1', [m, m, W - 2 * m, ph - m], { name: 'Fotoğraf' }),
      k.mat(o.mat, [W - m - d, m, d, d], { texts: o.texts, color: o.color ?? 'secondary' }),
      k.text('{baslik}', [70 * u, ph + 44 * u * s, W - 140 * u, 130 * u * s], { font: 'heading', size: 66 * s, color: ink, maxLines: 2, lh: 1.04, anchor: 't', minSize: 34, name: 'Başlık' }),
      k.text('{alt}', [70 * u, ph + 44 * u * s + 140 * u * s, W - 140 * u, 50 * u], { size: 30 * s, color: ink + '@0.8', maxLines: 1, minSize: 18, name: 'Alt yazı' }),
      ...foot(c, k, ink, logoBg(bg), { pad: 70 * u }),
    ] };
  } },
  // Özel gün / kısa duyuru: süs + büyük materyal + kısa mesaj
  ozel: { photos: 0, build(c, k, o) {
    const { W, H, u, sq } = c, p = 70 * u, s = sq ? 0.8 : 1, bg = o.bg || 'primary', ink = inkOf(bg);
    const mw = W - 2 * p, mh = mw / 2.6 * s;
    return { bg, layers: [
      k.mat(o.sus || 'sus-konfeti', [p, 40 * u, W - 2 * p, H * 0.3 - 80 * u], { color: o.susColor || 'secondary' }),
      k.mat(o.mat, [p, H * 0.3, mw, mh], { texts: o.texts, color: o.color ?? 'secondary' }),
      k.text('{mesaj}', [p * 1.4, H * 0.3 + mh + 70 * u, W - 2.8 * p, 200 * u * s], { size: 44 * s, w: 500, color: ink + '@0.9', align: 'center', maxLines: 4, lh: 1.3, anchor: 't', minSize: 20, name: 'Mesaj' }),
      k.logo([W / 2 - 130 * u, H - 190 * u, 260 * u, 110 * u], logoBg(bg)),
    ] };
  } },
  // Başlık + üç ikon rozeti (altında kısa yazı) + fotoğraf
  ikonlar: { photos: 1, build(c, k, o) {
    const { W, H, u, sq } = c, p = 60 * u, s = sq ? 0.74 : 1, bg = o.bg || 'paper', ink = inkOf(bg);
    const cw = (W - 2 * p) / 3, d = 150 * u * s, y = 250 * u * s;
    const L = [k.text('{baslik}', [p, 70 * u, W - 2 * p, 150 * u * s], { font: 'heading', size: 68 * s, color: ink, align: 'center', maxLines: 2, lh: 1.04, anchor: 't', minSize: 34, name: 'Başlık' })];
    o.icons.forEach((id, i) => {
      L.push(k.mat(id, [p + i * cw + (cw - d) / 2, y, d, d], { color: o.color ?? 'primary' }));
      L.push(k.text(`{maddeler:satir${i}}`, [p + i * cw + 10 * u, y + d + 20 * u, cw - 20 * u, 80 * u * s], { size: 28 * s, w: 700, color: ink, align: 'center', maxLines: 2, lh: 1.15, anchor: 't', minSize: 16, name: `${i + 1}. madde` }));
    });
    const py = y + d + 130 * u * s;
    L.push(k.photo('foto1', [p, py, W - 2 * p, H - py - 180 * u], { radius: 26 * u, name: 'Fotoğraf' }));
    L.push(...foot(c, k, ink, logoBg(bg)));
    return { bg, layers: L };
  } },
  // İkiye bölünmüş: solda renk ve başlık, sağda fotoğraf, ortada mühür
  ayrik: { photos: 1, build(c, k, o) {
    const { W, H, u, sq } = c, p = 60 * u, s = sq ? 0.78 : 1, bg = o.bg || 'primary', ink = inkOf(bg), d = 270 * u * s, ty = H * 0.1 + d + 30 * u;
    return { bg, layers: [
      k.photo('foto1', [W * 0.46, 0, W * 0.54, H], { name: 'Fotoğraf' }),
      k.mat(o.mat, [W * 0.46 - d / 2, H * 0.1, d, d], { texts: o.texts, rot: o.rot ?? -8, color: o.color ?? 'secondary' }),
      kicker(k, [p, ty, W * 0.46 - 1.6 * p, 36 * u], o.kicker || '{firma}', ink + '@0.8', { size: 22 }),
      k.text('{baslik}', [p, ty + 50 * u, W * 0.46 - 1.6 * p, H - ty - 50 * u - 330 * u], { font: 'heading', size: 64 * s, color: ink, maxLines: 5, lh: 1.06, anchor: 't', minSize: 30, name: 'Başlık' }),
      k.text('{alt}', [p, H - 290 * u, W * 0.46 - 1.6 * p, 110 * u], { size: 28 * s, color: ink + '@0.8', maxLines: 3, lh: 1.3, anchor: 'b', minSize: 16, name: 'Alt yazı' }),
      k.logo([p, H - 150 * u, 200 * u, 90 * u], logoBg(bg), { align: 'l' }),
    ] };
  } },
  // Ortada yazılı çerçeve materyali, tam fotoğraf
  cerceve: { photos: 1, build(c, k, o) {
    const { W, H, u, sq } = c, p = 80 * u, s = sq ? 0.82 : 1, mw = W - 2 * p, mh = mw / 2.6 * s;
    return { bg: 'dark', layers: [
      k.photo('foto1', [0, 0, W, H], { name: 'Fotoğraf' }),
      k.rect([0, 0, W, H], { fill: 'dark@0.4', name: 'Karartma' }),
      k.mat(o.mat, [p, H * 0.34, mw, mh], { texts: o.texts, color: o.color ?? 'light' }),
      k.text('{alt}', [p, H * 0.34 + mh + 50 * u, mw, 110 * u], { size: 34 * s, color: 'light', align: 'center', maxLines: 2, lh: 1.3, anchor: 't', minSize: 18, shadow: true, name: 'Alt yazı' }),
      ...foot(c, k, 'light', 'photo'),
    ] };
  } },
};

// ——— şablonlar ——— s: meslek dalları ('*' herkese), g: grup, f: düzen, o: düzen ayarı
const SPEC = [
  // İndirim / kampanya (sağlık ve kurum dışındaki dallar)
  { id: 'indirim-rozet', s: ['magaza', 'giyim', 'ev'], g: 'kampanya', label: 'İndirim rozetli fotoğraf', desc: 'Köşede yüzdeli indirim patlaması', f: 'fotoRozet',
    o: { mat: 'indirim-30-indirim-patlama-sivri', texts: ['İNDİRİM', '{yuzde}'] },
    fields: [B('yuzde', 'İndirim (%)', '%30'), B('baslik', 'Başlık', 'Seçili ürünlerde büyük fırsat'), B('alt', 'Alt yazı', 'Kampanya stoklarla sınırlıdır')] },
  { id: 'sezon-sonu', s: ['giyim', 'taki'], g: 'kampanya', label: 'Sezon sonu indirimi', desc: 'Renkli zemin, büyük indirim patlaması', f: 'renkRozet',
    o: { mat: 'indirim-50-indirim-patlama-bagir', texts: ['İNDİRİM', '{yuzde}'], sus: 'sus-isiltilar' },
    fields: [B('yuzde', 'İndirim (%)', '%50'), B('baslik', 'Başlık', 'Sezon sonu indirimi başladı'), A('alt', 'Alt yazı', 'Mağazamızda ve online siparişte geçerli')] },
  { id: '2al1ode', s: ['yemek', 'kafe'], g: 'kampanya', label: '2 al 1 öde', desc: 'Fotoğraf ve "2 al 1 öde" rozeti', f: 'fotoRozet',
    o: { mat: 'indirim-2-al-1-ode-patlama-sivri', texts: ['{rozet}'], rot: -8 },
    fields: [A('rozet', 'Rozet yazısı', '2 AL\n1 ÖDE'), B('baslik', 'Başlık', 'Hafta içi tatlılarda'), B('alt', 'Alt yazı', 'Her gün 14.00 - 17.00 arası')] },
  { id: 'kupon', s: ['magaza', 'teknoloji', 'giyim'], g: 'kampanya', label: 'İndirim kuponu', desc: 'Bilet şeklinde kupon kodu', f: 'bantFoto',
    o: { mat: 'indirim-kupon-bilet', texts: ['{kod}'], rot: 0 },
    fields: [B('kod', 'Kupon kodu', 'HOSGELDIN10'), B('baslik', 'Başlık', 'İlk siparişe özel indirim'), B('alt', 'Alt yazı', 'Kodu sepette yazmanız yeterli')] },
  { id: 'hediyeli', s: ['magaza', 'ev', 'taki', 'evcil'], g: 'kampanya', label: 'Hediyeli kampanya', desc: 'İkiye bölünmüş, ortada hediye rozeti', f: 'ayrik',
    o: { mat: 'indirim-hediyeli-cark', texts: ['HEDİYELİ'] },
    fields: [B('baslik', 'Başlık', 'Her alışverişe küçük bir sürpriz'), B('alt', 'Alt yazı', 'Kampanya ay sonuna kadar geçerli')] },
  { id: 'eski-yeni', s: ['magaza', 'ev', 'teknoloji'], g: 'kampanya', label: 'Eski / yeni fiyat', desc: 'Üstü çizili eski fiyat ve yeni fiyat', f: 'fiyatFoto',
    o: { mat: 'fiyat-eski-yeni-fiyat', texts: ['{eski}', '{fiyat}'] },
    fields: [B('baslik', 'Ürün adı', 'Seramik kahve fincanı seti'), B('alt', 'Alt yazı', '6 kişilik, el boyaması'), F('eski', 'Eski fiyat', '1200'), F('fiyat', 'Yeni fiyat', '899')] },
  { id: 'cekilis', s: ['magaza', 'giyim', 'taki', 'kafe', 'yemek', 'guzellik', 'spor', 'evcil', 'ev'], g: 'kampanya', label: 'Çekiliş rozeti', desc: 'Renkli zemin, büyük çekiliş patlaması', f: 'renkRozet',
    o: { mat: 'iletisim-cekilis-patlama-bagir', texts: ['ÇEKİLİŞ'], sus: 'sus-konfeti' },
    fields: [B('baslik', 'Ödül', 'Takipçilerimize özel hediye'), A('alt', 'Katılım', 'Hesabımızı takip et, gönderiyi beğen, iki arkadaşını etiketle')] },

  // Fiyat / ürün
  { id: 'ilan-fiyat', s: ['emlak'], g: 'ilan', label: 'Fiyatlı ilan', desc: 'Fotoğraf, ilan başlığı ve fiyat kutusu', f: 'fiyatFoto',
    o: { mat: 'fiyat-fiyat-kutu', texts: ['FİYAT', '{fiyat}'], badge: 'satis-satilik-patlama', badgeTexts: ['{durum}'] },
    fields: [B('durum', 'Durum', 'SATILIK'), B('baslik', 'İlan başlığı', '3+1 bahçeli müstakil ev'), B('alt', 'Alt yazı', '160 m² · doğalgazlı · otoparklı'), F('fiyat', 'Fiyat', '4250000')] },
  { id: 'arac-fiyat', s: ['otomotiv'], g: 'ilan', label: 'Araç fiyatı', desc: 'Eğik fiyat etiketi ve ekspertiz rozeti', f: 'fiyatFoto',
    o: { mat: 'fiyat-arac-fiyati-egik', texts: ['FİYAT', '{fiyat}'], badge: 'arac-ekspertiz-raporlu-kalkan', badgeTexts: ['EKSPERTİZ\nRAPORLU'] },
    fields: [B('baslik', 'Araç', '2021 model sedan, otomatik'), B('alt', 'Alt yazı', '62.000 km · dizel · tek el'), F('fiyat', 'Fiyat', '1290000')] },
  { id: 'menu-fiyat', s: ['yemek'], g: 'urun', label: 'Menü fiyatı', desc: 'Yemek fotoğrafı ve menü fiyat etiketi', f: 'fiyatFoto',
    o: { mat: 'fiyat-menu-fiyati-fiyat-etiketi', texts: ['MENÜ', '{fiyat}'], badge: 'yemek-sefin-onerisi-muhur', badgeTexts: ['ŞEFİN\nÖNERİSİ'] },
    fields: [B('baslik', 'Menü adı', 'Izgara köfte menü'), B('alt', 'Alt yazı', 'Pilav, salata ve ayran ile'), F('fiyat', 'Fiyat', '290')] },
  { id: 'seans-fiyat', s: ['guzellik', 'spor'], g: 'urun', label: 'Seans fiyatı', desc: 'Hizmet fotoğrafı ve seans fiyatı', f: 'fiyatFoto',
    o: { mat: 'fiyat-seans-pill', texts: ['SEANS', '{fiyat}'], bg: 'primary' },
    fields: [B('baslik', 'Hizmet', 'Profesyonel cilt bakımı'), B('alt', 'Alt yazı', 'Yaklaşık 60 dakika'), F('fiyat', 'Fiyat', '750')] },
  { id: 'gecelik', s: ['turizm'], g: 'urun', label: 'Gecelik fiyat', desc: 'Oda fotoğrafı ve gecelik fiyat', f: 'fiyatFoto',
    o: { mat: 'fiyat-gecelik-pill', texts: ['GECELİK', '{fiyat}'], bg: 'primary' },
    fields: [B('baslik', 'Oda / konaklama', 'Deniz manzaralı aile odası'), B('alt', 'Alt yazı', 'Kahvaltı dahil · 4 kişilik'), F('fiyat', 'Fiyat', '3200')] },
  { id: 'kisibasi', s: ['etkinlik', 'turizm', 'yemek'], g: 'urun', label: 'Kişi başı fiyat', desc: 'Etkinlik fotoğrafı ve kişi başı fiyat', f: 'fiyatFoto',
    o: { mat: 'fiyat-kisi-basi-fiyat-etiketi-yuvarlak', texts: ['KİŞİ BAŞI', '{fiyat}'] },
    fields: [B('baslik', 'Etkinlik / menü', 'Cumartesi akşam yemeği ve canlı müzik'), B('alt', 'Alt yazı', 'Rezervasyon gereklidir'), F('fiyat', 'Fiyat', '450')] },
  { id: 'saatlik', s: ['egitim', 'hizmet', 'medya'], g: 'urun', label: 'Saatlik ücret', desc: 'Hizmet fotoğrafı ve saatlik ücret', f: 'fiyatFoto',
    o: { mat: 'fiyat-saatlik-kutu', texts: ['SAATLİK', '{fiyat}'], bg: 'primary' },
    fields: [B('baslik', 'Hizmet', 'Birebir özel ders'), B('alt', 'Alt yazı', 'Yüz yüze ya da çevrim içi'), F('fiyat', 'Fiyat', '600')] },
  { id: 'baslayan', s: ['insaat', 'emlak'], g: 'ilan', label: 'Başlayan fiyat', desc: 'Proje fotoğrafı ve başlangıç fiyatı', f: 'fiyatFoto',
    o: { mat: 'fiyat-baslangic-kutu', texts: ['BAŞLAYAN', '{fiyat}'], bg: 'primary' },
    fields: [B('baslik', 'Proje', 'Yeni konut projemizde satışlar başladı'), B('alt', 'Alt yazı', '2+1 ve 3+1 daire seçenekleri'), F('fiyat', 'Fiyat', '2400000')] },

  // İlan / satış
  { id: 'satilik-cip', s: ['emlak'], g: 'ilan', label: 'Özellik çipli ilan', desc: 'Satılık etiketi ve 4 özellik çipi', f: 'cipFoto',
    o: { mat: 'satis-satilik-pill', texts: ['{durum}'], chips: ['emlak-3-1', 'emlak-145-m', 'emlak-kapali-otopark', 'emlak-asansor'] },
    fields: [B('durum', 'Durum', 'SATILIK'), B('baslik', 'İlan başlığı', 'Merkezde ferah aile dairesi'), A('ozellik', 'Özellikler (4 satır)', '3+1\n145 m²\nKapalı otopark\nAsansörlü')] },
  { id: 'kiralik-bant', s: ['emlak'], g: 'ilan', label: 'Kiralık bantlı', desc: 'Fotoğraf ve ok şeklinde kiralık bandı', f: 'bantFoto',
    o: { mat: 'satis-kiralik-ok-bant', texts: ['{durum}'], color: 'primary' },
    fields: [B('durum', 'Durum', 'KİRALIK'), B('baslik', 'İlan başlığı', 'Eşyalı 1+1 stüdyo daire'), B('alt', 'Alt yazı', 'Üniversiteye yürüme mesafesinde')] },
  { id: 'satildi-kose', s: ['emlak', 'otomotiv'], g: 'duyuru', label: 'Satıldı köşesi', desc: 'Çerçeveli fotoğraf, köşede satıldı kurdelesi', f: 'kose',
    o: { mat: 'kose-kose-satildi', texts: ['{durum}'] },
    fields: [B('durum', 'Köşe yazısı', 'SATILDI'), B('baslik', 'Başlık', 'Bir mutlu son daha'), B('alt', 'Alt yazı', 'Güveniniz için teşekkür ederiz')] },
  { id: 'acil-satilik', s: ['emlak'], g: 'ilan', label: 'Acil satılık mühürlü', desc: 'İkiye bölünmüş, acil satılık mührü', f: 'ayrik',
    o: { mat: 'satis-acil-satilik-muhur', texts: ['{durum}'] },
    fields: [A('durum', 'Mühür yazısı', 'ACİL\nSATILIK'), B('baslik', 'Başlık', 'Yatırımlık arsa, yola cepheli'), B('alt', 'Alt yazı', 'İmarlı, tapusu hazır')] },
  { id: 'konum-cip', s: ['emlak', 'turizm'], g: 'ilan', label: 'Konum avantajı', desc: 'Fotoğraf ve 4 mesafe çipi', f: 'cipFoto',
    o: { chips: ['konum-konum-merkeze-5-dk', 'konum-konum-okula-yurume-mesafesi', 'konum-konum-metroya-2-dk', 'konum-konum-avm-ye-5-dk'], chipColor: 'secondary' },
    fields: [B('baslik', 'Başlık', 'Her yere yakın, şehrin içinde'), A('ozellik', 'Mesafeler (4 satır)', 'Merkeze 5 dk\nOkula 3 dk\nDurağa 2 dk\nÇarşıya 5 dk')] },
  { id: 'anahtar-teslim', s: ['insaat'], g: 'tanitim', label: 'İkonlu proje tanıtımı', desc: 'Üç ikon rozeti ve proje fotoğrafı', f: 'ikonlar',
    o: { icons: ['emlak-ikon-anahtar-daire', 'emlak-ikon-tapu-daire', 'emlak-ikon-bina-daire'] },
    fields: [B('baslik', 'Başlık', 'Anahtar teslim projeler'), A('maddeler', 'Üç madde', 'Zamanında teslim\nTapu hazır\nDepreme dayanıklı')] },
  { id: 'arac-cip', s: ['otomotiv'], g: 'ilan', label: 'Özellik çipli araç', desc: 'Araç fotoğrafı ve 4 özellik çipi', f: 'cipFoto',
    o: { mat: 'arac-yeni-geldi-arac-ok-bant', texts: ['YENİ GELDİ'], chips: ['arac-otomatik-vites', 'arac-dizel', 'arac-45-000-km', 'arac-tek-el'] },
    fields: [B('baslik', 'Araç', '2022 model hatchback'), A('ozellik', 'Özellikler (4 satır)', 'Otomatik vites\nDizel\n45.000 km\nTek el')] },
  { id: 'sifir-km', s: ['otomotiv'], g: 'tanitim', label: 'Sıfır km mühürlü', desc: 'Tam fotoğraf, sıfır km mührü', f: 'fotoRozet',
    o: { mat: 'arac-sifir-km-muhur', texts: ['SIFIR\nKM'] },
    fields: [B('baslik', 'Başlık', 'Yeni modeller showroomda'), B('alt', 'Alt yazı', 'Test sürüşü için randevu alın')] },

  // Ürün / tanıtım
  { id: 'yeni-sezon', s: ['giyim', 'taki', 'magaza'], g: 'tanitim', label: 'Yeni sezon kurdelesi', desc: 'Fotoğraf ve yeni sezon kurdelesi', f: 'bantFoto',
    o: { mat: 'kurdele-kurdele-yeni-sezon-kurdele-bant', texts: ['{etiket}'] },
    fields: [B('etiket', 'Kurdele yazısı', 'YENİ SEZON'), B('baslik', 'Başlık', 'İlkbahar koleksiyonu raflarda'), B('alt', 'Alt yazı', 'Yeni renkler, yeni kesimler')] },
  { id: 'el-yapimi', s: ['taki', 'giyim', 'ev'], g: 'tanitim', label: 'El yapımı damgalı', desc: 'İkiye bölünmüş, el yapımı damgası', f: 'ayrik',
    o: { mat: 'rozet-el-yapimi-damga', texts: ['EL\nYAPIMI'], bg: 'dark' },
    fields: [B('baslik', 'Başlık', 'Her parça tek ve özel'), B('alt', 'Alt yazı', 'Atölyemizde özenle hazırlanır')] },
  { id: 'magaza-cip', s: ['magaza', 'giyim', 'ev'], g: 'tanitim', label: 'Alışveriş avantajları', desc: 'Ürün fotoğrafı ve 4 avantaj çipi', f: 'cipFoto',
    o: { mat: 'magaza-online-siparis-pill', texts: ['ONLINE SİPARİŞ'], chips: ['magaza-ucretsiz-kargo', 'magaza-kapida-odeme', 'magaza-hediye-paketi', 'magaza-ayni-gun-kargo'] },
    fields: [B('baslik', 'Başlık', 'Kapınıza kadar getiriyoruz'), A('ozellik', 'Avantajlar (4 satır)', 'Ücretsiz kargo\nKapıda ödeme\nHediye paketi\nAynı gün kargo')] },
  { id: 'iade', s: ['magaza', 'giyim', 'teknoloji'], g: 'yorum', label: 'İade garantisi', desc: 'Renkli zemin, iade garantisi kalkanı', f: 'renkRozet',
    o: { mat: 'magaza-iade-garantisi-kalkan', texts: ['İADE\nGARANTİLİ'], rot: 0 },
    fields: [B('baslik', 'Başlık', 'Gönül rahatlığıyla alışveriş'), A('alt', 'Alt yazı', '14 gün içinde koşulsuz iade ve değişim')] },
  { id: 'gunun-menusu', s: ['yemek'], g: 'urun', label: 'Günün menüsü kurdelesi', desc: 'Yemek fotoğrafı ve günün menüsü kurdelesi', f: 'bantFoto',
    o: { mat: 'yemek-gunun-menusu-kurdele-bant', texts: ['{etiket}'] },
    fields: [B('etiket', 'Kurdele yazısı', 'GÜNÜN MENÜSÜ'), B('baslik', 'Başlık', 'Mercimek çorbası, etli kuru fasulye, pilav'), B('alt', 'Alt yazı', 'Öğle saatlerinde sıcak servis')] },
  { id: 'yeni-lezzet', s: ['yemek', 'kafe'], g: 'urun', label: 'Yeni lezzet rozeti', desc: 'Tam fotoğraf, yeni lezzet patlaması', f: 'fotoRozet',
    o: { mat: 'yemek-yeni-lezzet-patlama-sivri', texts: ['YENİ\nLEZZET'] },
    fields: [B('baslik', 'Ürün', 'Fıstıklı soğuk kahve'), B('alt', 'Alt yazı', 'Bu hafta menümüzde')] },
  { id: 'ikinci-kahve', s: ['kafe'], g: 'kampanya', label: 'İkinci kahve bizden', desc: 'Açık zemin, büyük mühür', f: 'renkRozet',
    o: { mat: 'yemek-2-kahve-bizden-muhur', texts: ['{rozet}'], bg: 'paper', color: 'primary' },
    fields: [A('rozet', 'Mühür yazısı', '2. KAHVE\nBİZDEN'), B('baslik', 'Başlık', 'Sabah 08.00 - 10.00 arası'), A('alt', 'Alt yazı', 'Arkadaşını getir, kahven bizden olsun')] },
  { id: 'kafe-cip', s: ['kafe'], g: 'tanitim', label: 'Kafe olanakları', desc: 'Mekân fotoğrafı ve 4 olanak çipi', f: 'cipFoto',
    o: { mat: 'yemek-bugun-acigiz-pill', texts: ['BUGÜN AÇIĞIZ'], chips: ['yemek-taze-kahve', 'yemek-ucretsiz-wi-fi', 'yemek-firindan-taze', 'yemek-paket-servis'] },
    fields: [B('baslik', 'Başlık', 'Çalışmak ve sohbet için ideal'), A('ozellik', 'Olanaklar (4 satır)', 'Taze kahve\nÜcretsiz Wi-Fi\nFırından taze\nPaket servis')] },
  { id: 'randevulu', s: ['guzellik'], g: 'tanitim', label: 'Randevulu çalışıyoruz', desc: 'Fotoğraf ve randevu bileti', f: 'bantFoto',
    o: { mat: 'guzellik-randevulu-bilet', texts: ['RANDEVULU'], rot: 0 },
    fields: [B('baslik', 'Başlık', 'Size ayrılmış zaman'), B('alt', 'Alt yazı', 'Randevunuzu telefonla ya da mesajla alın')] },
  { id: 'guzellik-cip', s: ['guzellik'], g: 'tanitim', label: 'Hizmet çipleri', desc: 'Fotoğraf ve 4 hizmet çipi', f: 'cipFoto',
    o: { mat: 'guzellik-uzman-kadro-pill', texts: ['UZMAN KADRO'], chips: ['guzellik-cilt-bakimi', 'guzellik-manikur', 'guzellik-kalici-oje', 'guzellik-makyaj'] },
    fields: [B('baslik', 'Başlık', 'Bakımın her adımı burada'), A('ozellik', 'Hizmetler (4 satır)', 'Cilt bakımı\nManikür\nKalıcı oje\nMakyaj')] },
  { id: 'dogal', s: ['tarim', 'yemek'], g: 'urun', label: 'Doğal ürün rozeti', desc: 'İkiye bölünmüş, doğal rozeti', f: 'ayrik',
    o: { mat: 'rozet-dogal-blob', texts: ['DOĞAL'] },
    fields: [B('baslik', 'Başlık', 'Tarladan sofranıza'), B('alt', 'Alt yazı', 'Hasat edildiği gün yola çıkar')] },
  { id: 'organik', s: ['tarim'], g: 'tanitim', label: 'Organik mühürlü', desc: 'Tam fotoğraf, organik mührü', f: 'fotoRozet',
    o: { mat: 'rozet-organik-cark', texts: ['ORGANİK'] },
    fields: [B('baslik', 'Başlık', 'Bu sezonun ilk ürünleri'), B('alt', 'Alt yazı', 'Toptan ve perakende siparişe açık')] },
  { id: 'garantili', s: ['teknoloji', 'ev', 'enerji', 'hizmet'], g: 'yorum', label: 'Garantili hizmet', desc: 'Tam fotoğraf, garanti rozeti', f: 'fotoRozet',
    o: { mat: 'rozet-garantili-cark', texts: ['GARANTİLİ'] },
    fields: [B('baslik', 'Başlık', 'Yaptığımız işin arkasındayız'), B('alt', 'Alt yazı', 'Tüm işçiliklerde 2 yıl garanti')] },
  { id: 'hizli-teslim', s: ['lojistik', 'magaza'], g: 'tanitim', label: 'Hızlı teslimat', desc: 'İkiye bölünmüş, hızlı teslim rozeti', f: 'ayrik',
    o: { mat: 'rozet-hizli-teslim-altigen', texts: ['HIZLI\nTESLİM'] },
    fields: [B('baslik', 'Başlık', 'Bugün çıkan gönderi yarın kapınızda'), B('alt', 'Alt yazı', 'Şehir içi ve şehirler arası')] },
  { id: 'yil-muhur', s: ['sanayi', 'insaat', 'danismanlik', 'hizmet', 'lojistik'], g: 'tanitim', label: 'Yıl dönümü mührü', desc: 'Renkli zemin, kuruluş yılı mührü', f: 'renkRozet',
    o: { mat: 'rozet-10-yil-muhur', texts: ['{yil}'], sus: 'sus-isinlar' },
    fields: [A('yil', 'Mühür yazısı', '10.\nYIL'), B('baslik', 'Başlık', 'On yıldır aynı özenle'), A('alt', 'Alt yazı', 'Bizi tercih eden herkese teşekkür ederiz')] },
  { id: 'uzman', s: ['danismanlik', 'egitim', 'teknoloji'], g: 'tanitim', label: 'Uzman kalkanı', desc: 'İkiye bölünmüş, uzman rozeti', f: 'ayrik',
    o: { mat: 'rozet-uzman-kalkan', texts: ['UZMAN'], rot: 0 },
    fields: [B('baslik', 'Başlık', 'Doğru adım için doğru danışman'), B('alt', 'Alt yazı', 'İlk görüşme için bize ulaşın')] },
  { id: 'patili', s: ['evcil'], g: 'tanitim', label: 'Patili dostlar', desc: 'Üç ikon rozeti ve fotoğraf', f: 'ikonlar',
    o: { icons: ['rozet-ikon-kalp-daire', 'rozet-ikon-onay-daire', 'rozet-ikon-yildiz-daire'], color: 'secondary' },
    fields: [B('baslik', 'Başlık', 'Patili dostlarınız emin ellerde'), A('maddeler', 'Üç madde', 'Sevgiyle bakım\nDüzenli kontrol\nGüler yüzlü ekip')] },
  { id: 'hedef', s: ['spor', 'egitim'], g: 'tanitim', label: 'Hedef ikonları', desc: 'Üç ikon rozeti ve fotoğraf', f: 'ikonlar',
    o: { icons: ['rozet-ikon-kupa-daire', 'rozet-ikon-simsek-daire', 'rozet-ikon-yildiz-daire'], color: 'secondary', bg: 'dark' },
    fields: [B('baslik', 'Başlık', 'Hedefine birlikte yürüyelim'), A('maddeler', 'Üç madde', 'Kişisel program\nDüzenli takip\nGüçlü motivasyon')] },

  // Herkese: bilgi, duyuru, özel gün (fiyatsız, indirimsiz)
  { id: 'biliyor', s: ['*'], g: 'bilgi', label: 'Biliyor muydunuz balonu', desc: 'Düşünce balonu, kısa bilgi, yuvarlak fotoğraf', f: 'balon',
    o: { mat: 'balon-balon-biliyor-muydunuz-balon-dusunce', texts: ['Biliyor\nmuydunuz?'] },
    fields: [A('baslik', 'Bilgi', 'Düzenli bakım, sorunların çoğunu daha başlamadan önler.'), B('alt', 'Alt yazı', '{firma} önerir')] },
  { id: 'ipucu', s: ['*'], g: 'bilgi', label: 'İpucu balonu', desc: 'Renkli zemin, ipucu balonu ve fotoğraf', f: 'balon',
    o: { mat: 'balon-balon-ipucu-balon', texts: ['İpucu'], bg: 'primary', color: 'secondary' },
    fields: [A('baslik', 'İpucu', 'Sorularınızı önceden not alın, görüşmede hepsine birlikte bakalım.'), B('alt', 'Alt yazı', 'Daha fazlası için bizi takip edin')] },
  { id: 'hangisi', s: ['*'], g: 'bilgi', label: 'Sence hangisi?', desc: 'Soru balonu, takipçiye soru', f: 'balon',
    o: { mat: 'balon-balon-sence-hangisi-balon-dusunce', texts: ['Sence\nhangisi?'], color: 'secondary' },
    fields: [A('baslik', 'Soru', 'Sabah mı akşam mı? Cevabını yorumlara yaz.'), B('alt', 'Alt yazı', 'En çok gelen cevabı paylaşacağız')] },
  { id: 'yakinda', s: ['*'], g: 'duyuru', label: 'Çok yakında', desc: 'Renkli zemin, yakında patlaması', f: 'renkRozet',
    o: { mat: 'iletisim-yakinda-patlama', texts: ['YAKINDA'], sus: 'sus-isiltilar' },
    fields: [B('baslik', 'Başlık', 'Yeni bir şey hazırlıyoruz'), A('alt', 'Alt yazı', 'Ayrıntılar için bizi takipte kalın')] },
  { id: 'acilis', s: ['*'], g: 'duyuru', label: 'Açılış kurdelesi', desc: 'Fotoğraf ve açılış kurdelesi', f: 'bantFoto',
    o: { mat: 'kurdele-kurdele-acilis-kurdele-bant', texts: ['{etiket}'], bg: 'primary' },
    fields: [B('etiket', 'Kurdele yazısı', 'AÇILIŞ'), B('baslik', 'Başlık', 'Yeni adresimizde sizi bekliyoruz'), B('alt', 'Alt yazı', '{adres}')] },
  { id: 'hosgeldin', s: ['*'], g: 'duyuru', label: 'Hoş geldin kurdelesi', desc: 'Fotoğraf ve hoş geldiniz kurdelesi', f: 'bantFoto',
    o: { mat: 'kurdele-kurdele-hos-geldiniz-kurdele-bant', texts: ['HOŞ GELDİNİZ'] },
    fields: [B('baslik', 'Başlık', 'Ekibimize yeni bir isim katıldı'), B('alt', 'Alt yazı', 'Aramıza hoş geldin')] },
  { id: 'kapaliyiz', s: ['*'], g: 'duyuru', label: 'Bugün kapalıyız', desc: 'Koyu zemin, kapalıyız etiketi', f: 'ozel',
    o: { mat: 'iletisim-kapaliyiz-pill', texts: ['{etiket}'], sus: 'sus-nokta-izgara', bg: 'dark', color: 'secondary' },
    fields: [B('etiket', 'Etiket', 'BUGÜN KAPALIYIZ'), A('mesaj', 'Mesaj', 'Yarın her zamanki saatlerimizde hizmetinizdeyiz.')] },
  { id: 'duyuru-bayrak', s: ['*'], g: 'duyuru', label: 'Duyuru bayrağı', desc: 'Fotoğraf ve bayrak şeklinde duyuru bandı', f: 'bantFoto',
    o: { mat: 'kurdele-bant-duyuru-bayrak-kuyruk', texts: ['DUYURU'], color: 'primary' },
    fields: [B('baslik', 'Başlık', 'Çalışma saatlerimiz değişti'), B('alt', 'Alt yazı', '{saat}')] },
  { id: 'bilgilendirme', s: ['*'], g: 'bilgi', label: 'Bilgilendirme kutusu', desc: 'Fotoğraf üstünde yazılı bilgi kutusu', f: 'cerceve',
    o: { mat: 'iletisim-bilgilendirme-kutu', texts: ['{etiket}'], color: 'primary' },
    fields: [B('etiket', 'Kutu yazısı', 'BİLGİLENDİRME'), A('alt', 'Bilgi', 'Başvurular hafta içi her gün yüz yüze alınmaktadır.')] },
  { id: 'cerceve-yazi', s: ['*'], g: 'tanitim', label: 'Çift çerçeveli başlık', desc: 'Tam fotoğraf, ortada çerçeveli başlık', f: 'cerceve',
    o: { mat: 'cerceve-cift-cerceve-yazi', texts: ['{baslik}'] },
    fields: [B('baslik', 'Başlık', 'BİZE UĞRAYIN'), A('alt', 'Alt yazı', '{adres}')] },
  { id: 'hijyen', s: ['saglik', 'guzellik', 'yemek', 'kafe'], g: 'bilgi', label: 'Hijyen kalkanı', desc: 'İkiye bölünmüş, hijyen rozeti', f: 'ayrik',
    o: { mat: 'rozet-hijyen-kalkan', texts: ['HİJYEN'], rot: 0 },
    fields: [B('baslik', 'Başlık', 'Temizlik ve hijyen önceliğimiz'), B('alt', 'Alt yazı', 'Her kullanımın ardından özenle temizlenir')] },
  { id: 'hemen-ara', s: ['*'], g: 'tanitim', label: 'Hemen ara bandı', desc: 'Fotoğraf ve hemen ara bandı', f: 'bantFoto',
    o: { mat: 'iletisim-hemen-ara-bant-pill', texts: ['HEMEN ARA'], rot: 0 },
    fields: [B('baslik', 'Başlık', 'Sorularınız için buradayız'), B('alt', 'Alt yazı', '{telefon}')] },
  { id: 'bayram', s: ['*'], g: 'ozelgun', label: 'Ramazan Bayramı', desc: 'Süslü zemin, bayram kutlaması', f: 'ozel',
    o: { mat: 'ozel-ramazan-bayrami-kutu', texts: ['RAMAZAN BAYRAMINIZ', 'Mübarek olsun'] },
    fields: [A('mesaj', 'Mesaj', 'Sevdiklerinizle birlikte huzurlu bir bayram dileriz.')] },
  { id: 'yeni-yil', s: ['*'], g: 'ozelgun', label: 'Yeni yıl kutlaması', desc: 'Konfetili zemin, yeni yıl kutusu', f: 'ozel',
    o: { mat: 'ozel-yeni-yil-kutu', texts: ['YENİ YILINIZ', 'Kutlu olsun'], bg: 'dark' },
    fields: [A('mesaj', 'Mesaj', 'Sağlık, huzur ve bereket dolu bir yıl dileriz.')] },
  { id: 'anneler', s: ['*'], g: 'ozelgun', label: 'Anneler Günü', desc: 'Işıltılı zemin, Anneler Günü etiketi', f: 'ozel',
    o: { mat: 'ozel-anneler-gunu-pill', texts: ['ANNELER GÜNÜ', 'Kutlu olsun'], sus: 'sus-isiltilar' },
    fields: [A('mesaj', 'Mesaj', 'Emeği, sabrı ve sevgisi için bütün annelere teşekkürler.')] },
  { id: 'cumhuriyet', s: ['*'], g: 'ozelgun', label: '29 Ekim', desc: 'Yıldızlı zemin, Cumhuriyet Bayramı', f: 'ozel',
    o: { mat: 'ozel-cumhuriyet-bayrami-pill', texts: ['29 EKİM', 'Cumhuriyet\nBayramı'], sus: 'sus-yildizlar', color: '#e3342f', susColor: '#ffffff', bg: 'dark' },
    fields: [A('mesaj', 'Mesaj', 'Cumhuriyetimizin yeni yaşı kutlu olsun.')] },
];

export const MAT_TPLS = SPEC.map(t => {
  const Fr = FRAMES[t.f];
  return {
    id: 'm-' + t.id, sectors: t.s, group: t.g, pack: 'materyal', label: t.label, desc: t.desc,
    sizes: P, photos: Fr.photos, fields: t.fields, build: (ctx, k) => Fr.build(ctx, k, t.o),
  };
});
// Meslek dalı başına materyal şablonu sayısı ('*' herkese sayılır)
export const matCounts = ids => Object.fromEntries(ids.map(id => [id, MAT_TPLS.filter(t => t.sectors.includes('*') || t.sectors.includes(id)).length]));
