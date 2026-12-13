// Yayın öncesi kontrol: paylaşmadan önce gözden kaçan şeyleri listeler.
// Saf fonksiyon; okunurluk (kontrast) ölçümü dışarıdan verilir, çünkü tuval ister.
import { aabb } from './geometry.js';
import { zoneWarnings } from './deadzones.js';
import { formatText } from './numfmt.js';

const PLACEHOLDER = /(yazınızı buraya|buraya yaz|başlık buraya|metin girin|lorem|ipsum|örnek metin|xxx+|0+5xx|05xx|\(5xx\)|adınız|firma adı|telefon numarası)/i;
const MIN_TEXT_PX = 22; // 1080 genişlikte telefonda okunabilecek en küçük harf boyu (yaklaşık)

export function textIssues(text) {
  const s = String(text || '');
  const out = [];
  if (/[^\S\n]{2,}/.test(s.replace(/^\s+/gm, ''))) out.push('spaces');
  if (/[ \t]+$/m.test(s) || /^\s+|\s+$/.test(s)) out.push('trim');
  if (/\s[,.;:!?]/.test(s)) out.push('punct');
  if (formatText(s).changes) out.push('numfmt');
  return out;
}

export function cleanText(text) {
  let s = String(text || '').split('\n').map(l => l.replace(/[^\S\n]{2,}/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim()).join('\n').trim();
  s = formatText(s).text;
  return s;
}

// ctx: { client, assetDims: { [assetId]: {w,h} }, outW, cols, contrast: L => ratio|null }
export function precheck(doc, ctx = {}) {
  const items = [];
  const outW = ctx.outW || doc.w;
  const tileW = doc.w / Math.max(1, ctx.cols || 1); // telefonda bir ekran genişliği
  const push = (level, code, text, layerId = null, fix = null) => items.push({ level, code, text, layerId, fix });
  const vis = doc.layers.filter(L => L.visible !== false && !L.wm);
  const nameOf = L => (L.type === 'text' ? `“${String(L.text || '').split('\n')[0].slice(0, 24)}”` : (L.name || 'Öğe'));

  // Ölü alanlar
  const boxes = vis.filter(L => L.type === 'text' || L.type === 'logo' || L.type === 'group' || L.type === 'qr').map(L => ({ id: L.id, ...aabb(L) }));
  const seen = new Set();
  for (const w of zoneWarnings(doc, boxes)) {
    const key = w.id + w.zone; if (seen.has(key)) continue; seen.add(key);
    const L = doc.layers.find(x => x.id === w.id);
    const crop = /kırpılır/.test(w.zone);
    push(crop ? 'info' : 'warn', 'zone', `${nameOf(L)} ${w.zone.toLocaleLowerCase('tr-TR')} alanına giriyor`, w.id, crop ? null : 'move-in');
  }
  for (const L of vis) {
    const b = aabb(L);
    // Tuval dışı
    if (L.type !== 'image' || !L.slot) {
      const outX = Math.max(0, -b.x0) + Math.max(0, b.x1 - doc.w), outY = Math.max(0, -b.y0) + Math.max(0, b.y1 - doc.h);
      const ratio = (outX * b.h + outY * b.w) / Math.max(1, b.w * b.h);
      if (L.type !== 'image' && L.type !== 'shape' && ratio > 0.08) push('warn', 'outside', `${nameOf(L)} tuvalin dışına taşıyor`, L.id, 'move-in');
      if (b.x1 < 0 || b.y1 < 0 || b.x0 > doc.w || b.y0 > doc.h) push('info', 'offcanvas', `${nameOf(L)} tamamen tuvalin dışında, görünmeyecek`, L.id, 'select');
    }
    if (L.type === 'text') {
      const t = String(L.text || '');
      if (!t.trim()) push('info', 'empty-text', 'Boş bir yazı katmanı var', L.id, 'delete');
      else {
        if (PLACEHOLDER.test(t)) push('warn', 'placeholder', `${nameOf(L)} örnek yazı gibi duruyor, değiştirmeyi unutma`, L.id, 'edit');
        const iss = textIssues(t);
        if (iss.includes('spaces') || iss.includes('punct') || iss.includes('trim')) push('info', 'spaces', `${nameOf(L)} içinde fazla boşluk var`, L.id, 'clean');
        else if (iss.includes('numfmt')) push('info', 'numfmt', `${nameOf(L)} içindeki fiyat ya da ölçü biçimlenebilir`, L.id, 'clean');
        const px = L.size * 1080 / tileW;
        if (px < MIN_TEXT_PX) push('warn', 'tiny', `${nameOf(L)} telefonda çok küçük kalabilir`, L.id, 'size-up');
      }
      const c = ctx.contrast ? ctx.contrast(L) : null;
      if (c != null && c < 3) push('warn', 'contrast', `${nameOf(L)} zemin üstünde zor okunuyor (kontrast ${c}:1)`, L.id, 'shadow');
    }
    const d = (L.type === 'image' || L.type === 'logo') && L.assetId ? (ctx.assetDims?.[L.assetId] || (L.natW ? { w: L.natW, h: L.natH } : null)) : null;
    if (d && !L.vector) {
      const shownW = Math.abs(L.crop ? L.w / Math.max(0.01, L.crop.w) : L.w) * (outW / doc.w);
      const shownH = Math.abs(L.crop ? L.h / Math.max(0.01, L.crop.h) : L.h) * (outW / doc.w);
      const up = Math.max(shownW / Math.max(1, d.w), shownH / Math.max(1, d.h));
      if (up > 1.6) push(L.type === 'logo' ? 'warn' : 'info', 'lowres', `${nameOf(L)} ${Math.round(up * 10) / 10} kat büyütülmüş, bulanık görünebilir${L.type === 'logo' ? ' (vektör ya da büyük logo ekle)' : ''}`, L.id, 'select');
    }
  }
  // Müşteri logosu
  const cl = ctx.client;
  if (cl && (cl.logos || []).length && !vis.some(L => L.type === 'logo' && L.assetId)) push('info', 'nologo', `${cl.name} logosu tasarımda yok`, null, 'add-logo');
  // Boş fotoğraf alanları
  const empty = doc.layers.filter(L => L.visible !== false && !L.assetId && (L.slot || (L.type === 'logo' && !L.wm))).length;
  if (empty) push('warn', 'slots', `${empty} boş fotoğraf ya da logo alanı var`, null, 'fill');
  const order = { warn: 0, info: 1 };
  return items.sort((a, b) => order[a.level] - order[b.level]);
}

// Bir katmanı ölü alan ve tuval dışından içeri al (en az kayma)
export function moveInside(doc, L, margin = 0.05) {
  const b = aabb(L);
  const m = Math.round(Math.min(doc.w, doc.h) * margin);
  let dx = 0, dy = 0;
  if (b.w < doc.w - 2 * m) { if (b.x0 < m) dx = m - b.x0; else if (b.x1 > doc.w - m) dx = doc.w - m - b.x1; }
  if (b.h < doc.h - 2 * m) { if (b.y0 < m) dy = m - b.y0; else if (b.y1 > doc.h - m) dy = doc.h - m - b.y1; }
  let x = L.x + dx, y = L.y + dy;
  // ölü alanlardan da çıkar (story üst/alt arayüz)
  const zones = zoneWarnings(doc, [{ id: L.id, x0: b.x0 + dx, y0: b.y0 + dy, x1: b.x1 + dx, y1: b.y1 + dy }]).filter(z => !/kırpılır/.test(z.zone));
  if (zones.length) {
    const ratio = doc.w / doc.h;
    if (Math.abs(ratio - 9 / 16) < 0.01) {
      const k = doc.w / 1080, top = 250 * k + m * 0.5, bottom = doc.h - 340 * k - m * 0.5;
      const ny0 = b.y0 + dy, ny1 = b.y1 + dy;
      if (ny0 < top) y += top - ny0; else if (ny1 > bottom) y -= ny1 - bottom;
      const rightBtns = doc.w - 140 * k - m * 0.3;
      if (b.x1 + dx > rightBtns && ny1 > doc.h - 900 * k) x -= b.x1 + dx - rightBtns;
    }
  }
  return { x: Math.round(x), y: Math.round(y) };
}
