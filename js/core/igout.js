// Instagram'a özel çıkış: tam ölçüler, JPEG ayarı, tüm boyutlar için yerleşim uyarlama, toplu adlandırma.
import { clone, safeFileName } from './util.js';

// Instagram'ın gösterdiği tam ölçüler (genişlik her zaman 1080)
export const IG_FORMATS = [
  { id: '45', w: 1080, h: 1350, label: 'Dikey 4:5', short: '4x5', note: 'Akışta en büyük görünen' },
  { id: '11', w: 1080, h: 1080, label: 'Kare 1:1', short: '1x1', note: 'Klasik kare' },
  { id: '34', w: 1080, h: 1440, label: 'Dikey 3:4', short: '3x4', note: 'Yeni profil ızgarası' },
  { id: '916', w: 1080, h: 1920, label: 'Hikâye 9:16', short: '9x16', note: 'Story ve Reels kapağı' },
];
export const igFormat = id => IG_FORMATS.find(f => f.id === id) || null;

/*
 * Instagram için JPEG ayarı neden kalite 90, 4:4:4 ve aşamalı?
 * - Instagram yüklenen HER fotoğrafı kendi kodlayıcısıyla yeniden sıkıştırır (yaklaşık kalite 75-85,
 *   4:2:0 renk örnekleme) ve 1080 genişliğe indirir. Bu yüzden 1080'den büyük göndermek ya da kalite
 *   95-100 kullanmak görünür kalite kazandırmaz: fazladan baytlar ince grene (gürültüye) gider, Instagram
 *   onları zaten atar; çok gürültülü dosyada kendi kodlayıcısı bitleri kenarlar yerine grene harcar.
 * - 85'in altı ise ilk sıkıştırmada 8×8 blok izleri bırakır; Instagram ikinci kez sıkıştırınca bu izler
 *   katlanır (nesil kaybı), gökyüzünde bantlaşma ve yazı çevresinde sivrisinek gürültüsü olur.
 * - 90 bu iki ucun ortası: blok izi bırakmaz, 1080×1350 bir tasarım çoğunlukla 0.4-1.2 MB olur
 *   (Instagram'ın ek küçültme yaptığı boyutların çok altında), ikinci sıkıştırmadan en temiz çıkan nokta.
 * - 4:4:4: renk bilgisi bir kez (Instagram'da) yarıya iner, iki kez değil; kırmızı/mavi ince yazı bulanmaz.
 * - Aşamalı (progressive): aynı kalitede birkaç yüzde daha küçük; telefonda hızlı açılır.
 * "En yüksek" seçeneği PNG'dir: kayıpsız gider, tek kayıplı sıkıştırmayı Instagram yapar.
 */
export const IG_JPEG = { quality: 90, subsample: '444', progressive: true };

// Oranı en yakın Instagram biçimi (log oran farkı)
export function nearestIG(w, h) {
  let best = IG_FORMATS[0], d = Infinity;
  for (const f of IG_FORMATS) { const dd = Math.abs(Math.log((w / h) / (f.w / f.h))); if (dd < d) { d = dd; best = f; } }
  return { fmt: best, diff: d };
}

// Çıkış ölçüsünü Instagram'ın tam ölçüsüne oturt: genişlik parça başı 1080 ve oran %1.5 içinde ise
// yükseklik tam 1350 / 1080 / 1440 / 1920 olur (yuvarlama yüzünden 1351 gibi ölçü çıkmaz).
export function snapIG(w, h, cols = 1, rows = 1) {
  if (w !== 1080 * cols) return { w, h, exact: false, fmt: null };
  const th = h / rows;
  for (const f of IG_FORMATS) if (Math.abs(th / f.h - 1) <= 0.015) return { w, h: f.h * rows, exact: true, fmt: f };
  return { w, h, exact: false, fmt: null };
}

// Belge zaten bu biçimde mi (oran %1 içinde)?
export const docIsFormat = (doc, f) => Math.abs((doc.w / doc.h) / (f.w / f.h) - 1) <= 0.01;

function bboxOf(L) {
  const w = Math.abs(L.w || 0), h = Math.abs(L.h || 0), r = ((L.rot || 0) * Math.PI) / 180;
  const c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r));
  const bw = w * c + h * s, bh = w * s + h * c;
  return { x0: L.x - bw / 2, y0: L.y - bh / 2, x1: L.x + bw / 2, y1: L.y + bh / 2 };
}

// Zemin sayılan katman: tuvalin neredeyse tamamını kaplayan fotoğraf ya da şekil
export function isBackdrop(doc, L) {
  if (!(L.type === 'image' || (L.type === 'shape' && L.kind !== 'line'))) return false;
  if (L.rot && Math.abs(L.rot % 360) > 0.5) return false;
  const b = bboxOf(L);
  return b.x0 <= doc.w * 0.06 && b.y0 <= doc.h * 0.06 && b.x1 >= doc.w * 0.94 && b.y1 >= doc.h * 0.94;
}

/**
 * Şablonsuz tasarımı başka bir Instagram boyutuna uyarla (yeni belge döner, asıl belge değişmez).
 * - Zemin fotoğrafları/şekilleri yeni tuvali kaplar (fotoğraf oranı bozulmaz, kırpma merkezden ayarlanır).
 * - Diğer katmanlar sığacak ölçüde aynı oranda küçülür/büyür; üst üçte birdekiler üste, alt üçte
 *   birdekiler alta, ortadakiler ortaya yaslanır (başlık üstte, iletişim altta kalır).
 * - Hikâye (9:16) için üst ve alttaki Instagram düğme alanları boş bırakılır.
 * - Birbirine bağlı katmanlar (aynı link) birlikte taşınır.
 */
export function adaptDoc(doc, W, H, { story = H / W > 1.7 } = {}) {
  const d = clone(doc);
  d.w = W; d.h = H;
  if (d.split) d.split = null;
  const w0 = doc.w, h0 = doc.h;
  const k = Math.min(W / w0, H / h0);
  const slackX = W - w0 * k, slackY = H - h0 * k;
  // hikâyede üst ~%11, alt ~%17 Instagram arayüzünün altında kalır
  const topPad = story ? Math.min(slackY / 2, H * 0.11) : 0, botPad = story ? Math.min(slackY / 2, H * 0.17) : 0;
  // bağlı gruplar: ortak yaslama kararı için grup kutusu
  const groups = new Map();
  for (const L of d.layers) if (L.link) { const b = bboxOf(L), g = groups.get(L.link); groups.set(L.link, g ? { x0: Math.min(g.x0, b.x0), y0: Math.min(g.y0, b.y0), x1: Math.max(g.x1, b.x1), y1: Math.max(g.y1, b.y1) } : b); }
  const zone = (c, len) => (c < len / 3 ? 0 : c > (len * 2) / 3 ? 2 : 1);
  for (const L of d.layers) {
    if (isBackdrop(doc, L)) { coverBackdrop(L, w0, h0, W, H); continue; }
    const b = L.link && groups.get(L.link) ? groups.get(L.link) : bboxOf(L);
    const zx = zone((b.x0 + b.x1) / 2, w0), zy = zone((b.y0 + b.y1) / 2, h0);
    const ox = zx === 0 ? 0 : zx === 2 ? slackX : slackX / 2;
    const oy = zy === 0 ? topPad : zy === 2 ? slackY - botPad : slackY / 2;
    L.x = L.x * k + ox; L.y = L.y * k + oy;
    L.w *= k; L.h *= k;
    if (L.type === 'text') { L.size *= k; if (L.stroke && L.stroke.width) L.stroke.width *= k; if (L.shadow) { if (L.shadow.blur) L.shadow.blur *= k; if (L.shadow.dx) L.shadow.dx *= k; if (L.shadow.dy) L.shadow.dy *= k; } if (L.letter != null && typeof L.letter === 'number' && Math.abs(L.letter) > 2) L.letter *= k; }
    else if (L.stroke && L.stroke.width) L.stroke.width *= k;
    if (L.radius) L.radius *= k;
  }
  return d;
}

// Zemin katmanını yeni tuvale yay; fotoğrafta görüntü oranı korunur (kırpma ortadan ayarlanır)
function coverBackdrop(L, w0, h0, W, H) {
  const sx = W / w0, sy = H / h0;
  const nw = Math.abs(L.w) * sx, nh = Math.abs(L.h) * sy;
  if (L.type === 'image' && L.crop) {
    // eski kutu oranı → yeni kutu oranı: görünen fotoğraf alanını ortadan daralt/genişlet
    const oldAR = Math.abs(L.w) / Math.abs(L.h), newAR = nw / nh, c = L.crop;
    const cx = c.x + c.w / 2, cy = c.y + c.h / 2;
    let cw = c.w, ch = c.h;
    if (newAR > oldAR) ch = c.h * (oldAR / newAR); else cw = c.w * (newAR / oldAR);
    L.crop = { x: cx - cw / 2, y: cy - ch / 2, w: cw, h: ch };
  }
  L.x *= sx; L.y *= sy; L.w = Math.sign(L.w || 1) * nw; L.h = Math.sign(L.h || 1) * nh;
}

// Toplu çıkış dosya adları: "Ilan_4x5.jpg", carousel parçaları "Ilan_01.jpg" (paylaşım sırası)
export function batchName(name, fmt, ext) { return `${safeFileName(name) || 'tasarim'}_${fmt.short}.${ext}`; }
export function zipNameFor(name, suffix = '') { return `${(safeFileName(name) || 'tasarim') + (suffix ? '_' + suffix : '')}.zip`; }
