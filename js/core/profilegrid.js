// Profil yapbozu ve ızgara planlayıcı (saf hesaplar).
// Instagram profil ızgarası (2025'ten beri) her gönderiyi 3:4 dikey kare olarak gösterir: 4:5 gönderinin
// sağından ve solundan ~34 piksel, 1:1 gönderinin her yanından 135 piksel görünmez. 3:4 gönderi tam görünür.
// Izgara en yeni gönderiyi sol üstte gösterir: yapbozun SON parçası (sağ alt) İLK paylaşılır.
import { TILE_RATIOS, GRID_ASPECT, splitSpec, splitTiles } from './split.js';
import { aabb } from './geometry.js';
import { clamp } from './util.js';
import { MAX_DOC_AREA, touch } from './doc.js';

export { GRID_ASPECT };
export const GRID_GAP_PX = 2; // telefonda kareler arası ince boşluk (yaklaşık, 390 pt genişlikte)
export const PUZZLE_SIZES = [3, 6, 9];

// Bir gönderinin profil karesinde görünen kısmı
export function gridCrop(tw, th) {
  const vw = Math.min(tw, th * GRID_ASPECT), vh = Math.min(th, tw / GRID_ASPECT);
  return { vw, vh, side: (tw - vw) / 2, top: (th - vh) / 2 };
}

// Yapboz tuvali. fit: 'visible' → profilde kesintisiz (parçalar kırpma payı kadar örtüşür), 'tiles' → yan yana parçalar
export function puzzleGeom({ count = 3, ratio = '34', fit = 'visible' } = {}) {
  const rows = clamp(Math.round(count / 3), 1, 3), cols = 3;
  const r = TILE_RATIOS[ratio] || TILE_RATIOS['34'];
  let tw = r.w, th = r.h;
  const { vw, side } = gridCrop(tw, th);
  const useFit = fit === 'visible' && side >= 0.5;
  let w = useFit ? cols * vw + 2 * side : cols * tw, h = rows * th;
  if (w * h > MAX_DOC_AREA) { const k = Math.sqrt(MAX_DOC_AREA / (w * h)); tw *= k; th *= k; w *= k; h *= k; }
  const g = gridCrop(tw, th);
  return { cols, rows, count: cols * rows, ratio, fit: useFit ? 'visible' : 'tiles', tw, th, vw: g.vw, side: g.side, w: Math.round(w), h: Math.round(h) };
}
export function puzzleSplit(g) {
  return { cols: g.cols, rows: g.rows, mode: 'grid', ratio: g.ratio, ...(g.fit === 'visible' ? { fit: 'visible' } : {}) };
}

// Paylaşım sırası: index soldan sağa, yukarıdan aşağı okuma sırası; post 1 = ilk paylaşılacak (sağ alt)
const COLN = ['sol', 'orta', 'sağ'];
export function positionName(row, col, rows, cols = 3) {
  const c = cols === 3 ? COLN[col] : `${col + 1}. sütun`;
  if (rows === 1) return c;
  const r = rows === 2 ? ['üst', 'alt'][row] : ['üst', 'orta', 'alt'][row];
  return `${r} ${c}`;
}
export function postingPlan(cols, rows) {
  const n = cols * rows, out = [];
  for (let index = 0; index < n; index++) {
    const row = Math.floor(index / cols), col = index % cols, post = n - index;
    out.push({ index, row, col, post, where: positionName(row, col, rows, cols), first: post === 1, last: post === n });
  }
  return out.sort((a, b) => a.post - b.post);
}
// Dosya adı paylaşım sırasıyla başlar: "01-ilk-paylas_sag-alt", "09-son-paylas_sol-ust"
export function postFileStem(step, n) {
  const num = String(step.post).padStart(2, '0');
  const tag = step.post === 1 ? 'ilk-paylas' : step.post === n ? 'son-paylas' : 'paylas';
  const where = step.where.replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/\s+/g, '-');
  return `${num}-${tag}_${where}`;
}
export function postingSteps(cols, rows) {
  const n = cols * rows;
  return postingPlan(cols, rows).map(s => ({ ...s, file: postFileStem(s, n), text: `${s.post}. paylaş: ${s.where}${s.post === 1 ? ' (ilk)' : s.post === n ? ' (son, profilde sol üstte durur)' : ''}` }));
}

// Belgede güvenli alan (profilde de, gönderi açılınca da görünen) dikdörtgenleri, belge koordinatında
export function safeRects(doc) {
  const spec = splitSpec(doc);
  if (spec.cols * spec.rows <= 1) {
    const g = gridCrop(doc.w, doc.h);
    return [{ x: g.side, y: g.top, w: g.vw, h: g.vh, index: 0 }];
  }
  return splitTiles(doc.w, doc.h, spec).map(t => { const g = gridCrop(t.w, t.h); return { x: t.x + g.side, y: t.y + g.top, w: g.vw, h: g.vh, index: t.index, post: t.post }; });
}
// Profilde kırpılan / hiç görünmeyen yerlere düşen yazı ve logolar
export function gridCropWarnings(doc, { measure = null } = {}) {
  const spec = splitSpec(doc);
  if (spec.mode !== 'grid' && spec.cols * spec.rows > 1) return [];
  const safe = safeRects(doc), out = [];
  for (const L of doc.layers) {
    if (!L.visible || L.opacity <= 0 || !(L.type === 'text' || L.type === 'logo')) continue;
    if (L.type === 'text' && !String(L.text || '').trim()) continue;
    const b = inkOf(L, measure);
    const inside = safe.some(r => b.x0 >= r.x - 0.5 && b.x1 <= r.x + r.w + 0.5 && b.y0 >= r.y - 0.5 && b.y1 <= r.y + r.h + 0.5);
    if (!inside) out.push({ id: L.id, name: L.name, msg: `${L.type === 'text' ? 'Yazı' : 'Logo'} profil karesinin dışına ya da iki kare arasına taşıyor; profilde kesik görünür` });
  }
  return out;
}
function inkOf(L, measure) {
  const b = aabb(L);
  if (L.type !== 'text' || !measure || L.rot) return b;
  const lw = Math.min(Math.abs(L.w), measure(L) || Math.abs(L.w));
  const x0 = L.align === 'left' ? L.x - Math.abs(L.w) / 2 : L.align === 'right' ? L.x + Math.abs(L.w) / 2 - lw : L.x - lw / 2;
  return { ...b, x0, x1: x0 + lw };
}

// ——— Yan yana parçalar ⇄ profilde kesintisiz ———
// Parça c'nin içeriği c·2·kenarpayı kadar sola kayar; bütün parçalara yayılan öğeler yeni genişliğe uyar.
function shiftX(L, dx) {
  L.x += dx;
  if (L.tf) L.tf.left += dx;
  if (L.logoBox) L.logoBox = { ...L.logoBox, b: [L.logoBox.b[0] + dx, L.logoBox.b[1], L.logoBox.b[2], L.logoBox.b[3]] };
  if (L.cbox) L.cbox = [L.cbox[0] + dx, L.cbox[1], L.cbox[2], L.cbox[3]];
  if (L.tplBox) L.tplBox = [L.tplBox[0] + dx, ...L.tplBox.slice(1)];
}
function spanW(L, oldW, newW) {
  const k = newW / oldW;
  if ((L.type === 'image' || L.type === 'logo') && L.crop && !L.fit && L.natW) {
    const c = L.crop, cw = Math.min(1, c.w * k);
    L.crop = { ...c, w: cw, x: clamp(c.x + c.w / 2 - cw / 2, 0, 1 - cw) };
  }
  L.x *= k; L.w *= k;
  if (L.tf) { L.tf.left *= k; L.tf.boxW *= k; }
  if (L.cbox) L.cbox = [L.cbox[0] * k, L.cbox[1], L.cbox[2] * k, L.cbox[3]];
}
function remap(doc, toFit) {
  const spec = splitSpec(doc);
  if (spec.mode !== 'grid' || !doc.split || !TILE_RATIOS[doc.split.ratio]) throw new Error('Önce profil ızgarası olmalı');
  const cols = spec.cols, th = doc.h / spec.rows;
  const r = TILE_RATIOS[doc.split.ratio], tw = th * r.w / r.h;
  const { vw, side } = gridCrop(tw, th);
  if (side < 0.5) throw new Error('3:4 gönderi profilde zaten tam görünür, kırpma payı gerekmez');
  const oldW = doc.w, newW = toFit ? cols * vw + 2 * side : cols * tw;
  const pitch = toFit ? tw : vw; // eski parça başlangıç aralığı
  for (const L of doc.layers) {
    const b = aabb(L);
    if (b.x0 <= pitch * 0.1 && b.x1 >= oldW - pitch * 0.1) { spanW(L, oldW, newW); continue; }
    const c = clamp(Math.floor((toFit ? b.cx : b.cx - side) / pitch), 0, cols - 1);
    shiftX(L, toFit ? -c * 2 * side : c * 2 * side);
  }
  doc.w = Math.round(newW);
  doc.split = { ...doc.split, cols, rows: spec.rows, mode: 'grid' };
  if (toFit) doc.split.fit = 'visible'; else delete doc.split.fit;
  touch(doc);
  return doc;
}
export const toProfileFit = doc => remap(doc, true);
export const fromProfileFit = doc => remap(doc, false);

// ——— Izgara planlayıcı ———
// Liste profil sırasındadır (0 = sol üst = en yeni). Paylaşılmış olanlar yerinden oynamaz.
export function movePlanItem(list, from, to) {
  const out = list.slice();
  if (from === to || !out[from] || out[from].locked) return out;
  to = clamp(to, 0, out.length - 1);
  // kilitli (paylaşılmış) gönderiler sabit: yalnız kilitsizlerin sırası değişir
  const free = out.map((x, i) => (x.locked ? -1 : i)).filter(i => i >= 0);
  if (out[to].locked) { const cand = free.reduce((a, i) => (Math.abs(i - to) < Math.abs(a - to) ? i : a), free[0]); to = cand; }
  const fi = free.indexOf(from), ti = free.indexOf(to);
  const items = free.map(i => out[i]);
  const [x] = items.splice(fi, 1); items.splice(ti, 0, x);
  free.forEach((pos, k) => { out[pos] = items[k]; });
  return out;
}
// Planlanmış tarih/saat yuvaları aynı kalır, sırası değişen gönderilere yeniden dağıtılır.
// Profil sırası: üstteki daha geç paylaşılır. Dönen dizi: değişen { id, date, time }.
export function reslot(list) {
  const free = list.filter(x => !x.locked && x.date);
  const slots = free.map(x => x.date + ' ' + (x.time || '19:00')).sort().reverse(); // en geç tarih en üste
  const changes = [];
  free.forEach((x, k) => {
    const [date, time] = slots[k].split(' ');
    if (x.date !== date || (x.time || '19:00') !== time) changes.push({ id: x.id, date, time });
  });
  return changes;
}
// Yeni parçalar için sıradaki günler: son planlı günden sonra, her gün bir gönderi (yapboz aynı gün, ardışık saatler)
export function nextSlots(lastDate, count, { sameDay = false, time = '19:00' } = {}) {
  const d = lastDate ? new Date(lastDate + 'T00:00:00') : new Date();
  const pad = n => String(n).padStart(2, '0');
  const ymd = x => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
  const out = [];
  const [hh, mm] = time.split(':').map(Number);
  for (let i = 0; i < count; i++) {
    if (sameDay) { const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); out.push({ date: ymd(day), time: `${pad(clamp(hh, 0, 23))}:${pad(clamp(mm + i * 2, 0, 59))}` }); }
    else { const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1 + i); out.push({ date: ymd(day), time }); }
  }
  return out;
}
// Tasarım parçasının küçük resimdeki yeri (0..1): kaydırmalının kapağı ilk sayfa, yapbozun parçası kendi karesi
export function coverFrac(doc, index = 0) {
  const spec = splitSpec(doc);
  if (spec.cols * spec.rows <= 1) return { x: 0, y: 0, w: 1, h: 1 };
  if (spec.mode !== 'grid') return { x: 0, y: 0, w: 1 / spec.cols, h: 1 };
  const ts = splitTiles(doc.w, doc.h, spec), t = ts[index] || ts[0];
  return { x: t.x / doc.w, y: t.y / doc.h, w: t.w / doc.w, h: t.h / doc.h };
}
