// Vektör dışa aktarma ekranı: PDF, SVG, EPS ve saydam PNG paketi (ZIP).
// Yazılar çizgiye çevrilir: yazı tipi verisi (outlines/) ilk kullanımda iner, sonra internetsiz çalışır.
import { h, btn, toast, sheet, segmented, toggle } from './dom.js';
import { renderDoc, textLayout } from '../core/render.js';
import { hasFx, fxPad } from '../core/effects.js';
import { isNative } from '../core/blend.js';
import { aabb } from '../core/geometry.js';
import { parseTTF, pickFace } from '../core/glyphs.js';
import { framable, cuts, fullPhotoCanvas, frameCmds } from './fullphoto.js';
import { buildDisplayList, toPDF, toSVG, toEPS, pageBox, recolorList, splitRGBA, knockoutPairs } from '../core/vexport.js';
import { makeZip } from '../core/zip.js';
import { alphaBox, solidify } from '../core/vector.js';
import { cache as assetCache, fullResAssets } from './assets.js';
import { shareOrDownload } from './share.js';
import { kv } from '../core/store.js';

const BASE = new URL('../../outlines/', import.meta.url);
let indexP = null;
const fontCache = new Map();
export function outlineIndex() {
  if (!indexP) indexP = fetch(new URL('index.json', BASE)).then(r => { if (!r.ok) throw new Error('yok'); return r.json(); }).catch(e => { indexP = null; throw e; });
  return indexP;
}
async function loadFace(file) {
  if (fontCache.has(file)) return fontCache.get(file);
  const r = await fetch(new URL(file, BASE));
  if (!r.ok) throw new Error('Yazı tipi inmedi: ' + file);
  const f = parseTTF(await r.arrayBuffer());
  fontCache.set(file, f);
  return f;
}
// Belgedeki yazılar için gereken yazı tiplerini yükle. İnternet yoksa ve önbellekte yoksa null döner.
export async function fontsFor(doc) {
  try {
    const index = await outlineIndex();
    const need = new Set();
    const texts = doc.layers.filter(L => L.type === 'text' && L.visible);
    for (const L of texts) { const f = pickFace(index, L.font, L.weight || 400); if (f) need.add(f.f); const fb = pickFace(index, 'Inter', L.weight || 400); if (fb) need.add(fb.f); }
    const fonts = new Map();
    for (const f of need) fonts.set(f, await loadFace(f));
    return { index, fonts };
  } catch (e) { console.warn('yazı tipi verisi yok', e); return null; }
}
const fallbackFor = (F, L) => { if (!F) return null; const fb = pickFace(F.index, 'Inter', L.weight || 400); return fb ? F.fonts.get(fb.f) : null; };

// Tek katmanı kendi kutusunda resme çevir (efektli, fotoğraf vb.)
function rasterizer(doc, assets, scaleBase) {
  return (L, { halo = false } = {}) => {
    let b0 = aabb(L);
    // şekille birleştir: şeklin kişinin önünde kalan kısmı da bu resimde (kutusu şeklin kutusuyla birleşir)
    const F = L.type === 'image' && L.front?.on ? doc.layers.find(o => o.id === L.front.shape) : null;
    if (F) { const fb = aabb(F), fq = hasFx(F) ? fxPad(F) : 0; b0 = { x0: Math.min(b0.x0, fb.x0 - fq), y0: Math.min(b0.y0, fb.y0 - fq), x1: Math.max(b0.x1, fb.x1 + fq), y1: Math.max(b0.y1, fb.y1 + fq) }; }
    const fp = (hasFx(L) ? fxPad(L) : 0) + (L.type === 'text' ? L.size * 0.6 + (L.shadow?.on ? (L.shadow.blur || 0) * 2 + Math.abs(L.shadow.dx || 0) + Math.abs(L.shadow.dy || 0) : 0) : 0) + (L.stroke?.on ? L.stroke.width * 2 : 0);
    let x0 = Math.max(0, b0.x0 - fp), y0 = Math.max(0, b0.y0 - fp), x1 = Math.min(doc.w, b0.x1 + fp), y1 = Math.min(doc.h, b0.y1 + fp);
    const w = x1 - x0, hh = y1 - y0;
    if (w <= 0 || hh <= 0) return null;
    const s = Math.min(scaleBase, 4096 / Math.max(w, hh), Math.sqrt(16e6 / (w * hh)));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(hh * s));
    const x = c.getContext('2d', { willReadFrequently: true });
    x.setTransform(c.width / w, 0, 0, c.height / hh, -x0 * c.width / w, -y0 * c.height / hh);
    renderDoc(x, { ...doc, allLayers: doc.layers, bg: { transparent: true }, layers: [{ ...L, blend: isNative(L.blend || 'normal') ? L.blend : 'normal' }] }, assets);
    // yalnız efekt (ışıma, gölge): yazının kendisi çıkarılır, üstüne düzenlenebilir yazı gelir
    if (halo && L.type === 'text') { x.globalCompositeOperation = 'destination-out'; renderDoc(x, { ...doc, allLayers: doc.layers, bg: { transparent: true }, layers: [{ ...L, effects: [], shadow: { ...(L.shadow || {}), on: false }, blend: 'normal', opacity: 1 }] }, assets); x.globalCompositeOperation = 'source-over'; }
    // boş kenarları kırp
    const img = x.getImageData(0, 0, c.width, c.height), bb = alphaBox(img, 2);
    if (!bb) return null;
    const o = document.createElement('canvas'); o.width = bb.w; o.height = bb.h; o.getContext('2d').drawImage(c, bb.x, bb.y, bb.w, bb.h, 0, 0, bb.w, bb.h);
    const kx = w / c.width, ky = hh / c.height;
    return { canvas: o, x: x0 + bb.x * kx, y: y0 + bb.y * ky, w: bb.w * kx, h: bb.h * ky };
  };
}

// Kırpılmayan fotoğraf: tam fotoğraf + çerçeve yolu (SVG'de clipPath → Illustrator'da kırpma maskesi)
function fullRaster(doc, assets, scale, fallback) {
  return (L, o) => {
    if (framable(L) && cuts(L)) {
      try { const F = fullPhotoCanvas(doc, L, assets, scale); return { canvas: F.canvas, x: 0, y: 0, w: F.fw, h: F.fh, m: F.m, clip: frameCmds(L), full: true }; } catch (e) { console.warn('tam fotoğraf', e); }
    }
    return fallback(L, o);
  };
}
export async function displayList(doc, { filter = null, includeBg = true, rasterScale = 2, liveText = false, fullPhotos = false, liveFx = fullPhotos } = {}) {
  const d = filter ? { ...doc, layers: doc.layers.filter(filter) } : doc;
  const F = await fontsFor(d);
  const assets = await fullResAssets(d, rasterScale).catch(() => assetCache);
  const list = buildDisplayList(d, {
    fonts: F ? F.fonts : new Map(), index: F ? F.index : {}, layout: textLayout,
    liveFx,
    raster: fullPhotos ? fullRaster(d, assets, rasterScale, rasterizer(d, assets, rasterScale)) : rasterizer(d, assets, rasterScale), hasFx, isNative, includeBg, liveText,
    fallback: L => fallbackFor(F, L),
  });
  if (!F && d.layers.some(L => L.type === 'text' && L.visible)) { list.notes = list.notes.filter(n => n !== 'yazı tipi yok'); list.notes.push('çevrimdışı'); }
  list.fontsReady = !!F;
  return list;
}

const canvasOf = it => {
  if (!it.recolor) return it.canvas;
  if (!it._rc) { const x = it.canvas.getContext('2d', { willReadFrequently: true }); const im = solidify(x.getImageData(0, 0, it.canvas.width, it.canvas.height), it.recolor); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').putImageData(new ImageData(im.data, im.width, im.height), 0, 0); it._rc = c; }
  return it._rc;
};
const imagesFn = async it => { const c = canvasOf(it); const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height); return splitRGBA(d.data, c.width, c.height); };
const dataUrlFn = it => canvasOf(it).toDataURL('image/png');
const deflate = typeof CompressionStream === 'function' ? async b => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()) : null;

// Biçime göre dosya verisi
export async function encodeList(list, fmt, { trim = false, title = 'Layerline', ppi = 300, layered = false } = {}) {
  const box = pageBox(list, { trim });
  if (fmt === 'svg') return { data: new TextEncoder().encode(toSVG(list, { box, title, imageData: dataUrlFn, layered })), type: 'image/svg+xml', ext: 'svg' };
  if (fmt === 'eps') { const r = await toEPS(list, { box, title, ppi, images: imagesFn }); return { data: new TextEncoder().encode(r.text), type: 'application/postscript', ext: 'eps', notes: r.notes }; }
  return { data: await toPDF(list, { box, title, ppi, images: imagesFn, deflate, layered }), type: 'application/pdf', ext: 'pdf' };
}

const toBlob = (c, type = 'image/png', q) => new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Görüntü oluşturulamadı'))), type, q));
const u8 = async b => new Uint8Array(await b.arrayBuffer());
const safe = s => String(s || 'logo').toLocaleLowerCase('tr-TR').replace(/[ğ]/g, 'g').replace(/[ü]/g, 'u').replace(/[ş]/g, 's').replace(/[ı]/g, 'i').replace(/[ö]/g, 'o').replace(/[ç]/g, 'c').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'logo';

// Yüksek çözünürlüklü PNG: belgeyi doğrudan hedef boyutta çizip kırpar (büyütme bulanıklığı olmaz)
export async function pngAt(doc, width, { filter = null, recolor = null } = {}) {
  const d = { ...doc, bg: { transparent: true }, layers: filter ? doc.layers.filter(filter) : doc.layers };
  // önce küçük çizip çizim sınırını bul
  const ps = 512 / Math.max(d.w, d.h), probe = document.createElement('canvas');
  probe.width = Math.max(1, Math.round(d.w * ps)); probe.height = Math.max(1, Math.round(d.h * ps));
  const pctx = probe.getContext('2d', { willReadFrequently: true }); pctx.setTransform(ps, 0, 0, ps, 0, 0); renderDoc(pctx, d, assetCache);
  const px = pctx.getImageData(0, 0, probe.width, probe.height), bb = alphaBox(px, 2);
  if (!bb) return null;
  const k0 = d.w / probe.width;
  const pad = Math.max(bb.w, bb.h) * 0.04 * k0 + 2 * k0;
  const bx = Math.max(0, bb.x * k0 - pad), by = Math.max(0, bb.y * k0 - pad), bw = Math.min(d.w - bx, bb.w * k0 + 2 * pad), bh = Math.min(d.h - by, bb.h * k0 + 2 * pad);
  let W = Math.round(width), H = Math.max(1, Math.round(width * bh / bw));
  if (W * H > 16e6) { const s = Math.sqrt(16e6 / (W * H)); W = Math.floor(W * s); H = Math.floor(H * s); }
  const assets = await fullResAssets(d, W / bw).catch(() => assetCache);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.setTransform(W / bw, 0, 0, H / bh, -bx * W / bw, -by * H / bh);
  if (!recolor) { renderDoc(x, d, assets); return c; }
  // tek renk: zıt renkli iç parçalar (rozetteki beyaz ikon gibi) şeklin içinden oyulur
  const pairs = knockoutPairs(d), ids = new Set(d.layers.map(L => L.id));
  const holes = new Set([...pairs].filter(([ch, pa]) => ids.has(ch) && ids.has(pa)).map(([ch]) => ch));
  renderDoc(x, { ...d, layers: d.layers.filter(L => !holes.has(L.id)) }, assets);
  x.setTransform(1, 0, 0, 1, 0, 0);
  const im = solidify(x.getImageData(0, 0, W, H), recolor); x.putImageData(new ImageData(im.data, W, H), 0, 0);
  if (holes.size) {
    const k = document.createElement('canvas'); k.width = W; k.height = H;
    const kx = k.getContext('2d'); kx.setTransform(W / bw, 0, 0, H / bh, -bx * W / bw, -by * H / bh);
    renderDoc(kx, { ...d, layers: d.layers.filter(L => holes.has(L.id)) }, assets);
    x.globalCompositeOperation = 'destination-out'; x.drawImage(k, 0, 0); x.globalCompositeOperation = 'source-over';
  }
  return c;
}

export const PNG_SIZES = [512, 1024, 2048, 4096];

// Logo paketi: renkli/beyaz/siyah (ve ikon) × PDF, SVG, EPS, PNG boyutları → ZIP
export async function logoPackage(doc, { formats = ['pdf', 'svg', 'eps', 'png'], sizes = PNG_SIZES, variants = null, name = doc.name, onProgress = () => {} } = {}) {
  const base = await displayList(doc, { includeBg: false });
  const pairs = knockoutPairs(doc);
  const isIcon = L => /^İkon/.test(L.name || '');
  const iconOnly = doc.layers.some(isIcon) && doc.layers.some(L => !isIcon(L) && L.visible);
  const vars = variants || [
    { id: 'renkli', list: base }, { id: 'beyaz', list: recolorList(base, '#ffffff', pairs), color: '#ffffff' }, { id: 'siyah', list: recolorList(base, '#111111', pairs), color: '#111111' },
  ];
  if (!variants && iconOnly) { const f = L => isIcon(L) || /^(Rozet|Amblem|Çerçeve|Halka|Dış halka)/.test(L.name || ''); vars.push({ id: 'ikon', list: await displayList(doc, { includeBg: false, filter: f }), filter: f }); }
  const files = [], nm = safe(name);
  let step = 0; const total = vars.length * formats.length;
  for (const v of vars) {
    for (const fmt of formats) {
      onProgress(++step / total);
      if (fmt === 'png') {
        for (const s of sizes) { const c = await pngAt(doc, s, { filter: v.filter, recolor: v.color }); if (c) files.push({ name: `PNG/${nm}-${v.id}-${s}.png`, data: await u8(await toBlob(c)) }); }
        continue;
      }
      const r = await encodeList(v.list, fmt, { trim: true, title: `${name} (${v.id})` });
      files.push({ name: `${fmt.toUpperCase()}/${nm}-${v.id}.${r.ext}`, data: r.data });
    }
  }
  files.push({ name: 'OKU.txt', data: new TextEncoder().encode(readme(name, base.notes)) });
  return { zip: makeZip(files), files, notes: base.notes };
}
function readme(name, notes) {
  return [`${name} logo paketi (Layerline)`, '',
    'PDF: matbaa, tabela, kaşe ve her yerde kullanılır. Vektördür, sonsuz büyür.',
    'SVG: web sitesi ve tasarım programları (Illustrator, Figma, Canva) için vektör.',
    'EPS: eski tasarım programları ve bazı tabelacılar için vektör.',
    'PNG: saydam arka planlı resim. Sosyal medya, sunum, video için. Boyut dosya adında yazar.',
    '', 'renkli: asıl renkler · beyaz: koyu zeminler için · siyah: açık zeminler, tek renk baskı için',
    notes.length ? `\nNot: ${notes.join(', ')} içeren katmanlar resim olarak gömüldü.` : '', ''].join('\r\n');
}

const NOTE_TEXT = {
  'fotoğraf': 'Fotoğraflar resim olarak gömülür.', 'resim logo': 'Resim logo vektör değil; vektöre çevirmek için Logo stüdyosu › Vektöre çevir.',
  'efekt': 'Efektli katmanlar (gölge, parlama) resim olarak gömülür.', 'karışım modu': 'Karışım modlu katmanlar normal olarak gömülür.',
  'yazı gölgesi': 'Gölgeli yazılar resim olarak gömülür.', 'gizleme': 'Gizleme alanları resim olarak gömülür.', 'yazı logo': 'Yazı logo resim olarak gömülür.',
  'çevrimdışı': 'İnternet yok ve yazı tipi verisi henüz inmedi: yazılar resim olarak gömülecek. İnternete bağlanınca bir kere iner.',
  'yazı tipi yok': 'Bir yazı tipinin verisi bulunamadı; o yazı resim olarak gömülür.',
};
export const noteText = n => NOTE_TEXT[n] || n;

// Ekran: biçim seç, kırp, kaydet
export async function openVectorExport(ed, { doc = ed.doc } = {}) {
  const saved = (await kv.get('vexLast').catch(() => null)) || {};
  const st = { fmt: saved.fmt || 'pdf', trim: saved.trim ?? (doc.workspace === 'logo' || !!doc.bg.transparent), bg: saved.bg ?? !doc.bg.transparent };
  const info = h('div', { class: 'tiny', id: 'vex-info' }, 'Hazırlanıyor…');
  const notes = h('div', { id: 'vex-notes' });
  const opts = h('div', {});
  let list = null;
  const prep = async () => {
    list = await displayList(doc, { includeBg: st.bg });
    const v = list.items.filter(i => i.kind === 'path').length, r = list.items.filter(i => i.kind === 'image').length;
    info.textContent = `${v} vektör parça${r ? `, ${r} resim olarak gömülü` : ''}`;
    notes.replaceChildren(...list.notes.map(n => h('div', { class: 'tiny warn' }, noteText(n))));
  };
  const draw = () => {
    opts.replaceChildren(
      h('h4', {}, 'Biçim'),
      segmented([{ value: 'pdf', label: 'PDF' }, { value: 'svg', label: 'SVG' }, { value: 'eps', label: 'EPS' }, { value: 'png', label: 'PNG paketi' }, { value: 'zip', label: 'Hepsi (ZIP)' }], st.fmt, v => { st.fmt = v; draw(); }, { cls: 'full' }),
      h('div', { class: 'tiny' }, {
        pdf: 'Matbaa, tabelacı ve kaşe için en güvenli dosya. Vektördür, ne kadar büyütülse de bozulmaz.',
        svg: 'Web sitesi, Canva, Figma ve Illustrator için vektör.',
        eps: 'Eski programlar ve bazı tabelacılar ister. Saydamlık desteklemez.',
        png: 'Saydam arka planlı PNG: 512, 1024, 2048 ve 4096 piksel, tek ZIP içinde.',
        zip: 'Renkli, beyaz ve siyah logo; PDF, SVG, EPS ve PNG boyutlarıyla tek ZIP. Müşteriye ya da matbaaya gönderilecek tam paket.',
      }[st.fmt]),
      st.fmt === 'png' || st.fmt === 'zip' ? h('span') : toggle('Logo sınırına kırp (boş kenarları at)', st.trim, v => { st.trim = v; }),
      st.fmt === 'png' || st.fmt === 'zip' || doc.bg.transparent ? h('span') : toggle('Arka plan rengini ekle', st.bg, async v => { st.bg = v; await prep(); }),
      h('div', { class: 'actions' }, btn('Kaydet / paylaş', go, { icon: 'download', cls: 'primary', id: 'vex-go' })));
  };
  let busy = false;
  async function go() {
    if (busy) return; busy = true;
    const b = document.getElementById('vex-go'); b && (b.disabled = true);
    try {
      kv.set('vexLast', st).catch(() => {});
      const nm = safe(doc.name);
      let file;
      if (st.fmt === 'png' || st.fmt === 'zip') {
        toast('Paket hazırlanıyor…', { ms: 1500 });
        const r = await logoPackage(doc, st.fmt === 'png' ? { formats: ['png'], variants: [{ id: 'renkli' }] } : { onProgress: p => { info.textContent = `Hazırlanıyor… %${Math.round(p * 100)}`; } });
        file = new File([r.zip], `${nm}-${st.fmt === 'png' ? 'png' : 'logo-paketi'}.zip`, { type: 'application/zip' });
      } else {
        if (!list) await prep();
        const r = await encodeList(list, st.fmt, { trim: st.trim, title: doc.name });
        file = new File([r.data], `${nm}.${r.ext}`, { type: r.type });
        if (r.notes && r.notes.length) toast('EPS saydamlığı desteklemez; yarı saydam parçalar tam renkli çıkar.', { ms: 3200 });
      }
      info.textContent = `${file.name} · ${(file.size / 1024).toFixed(0)} KB`;
      await shareOrDownload([file], { title: doc.name, text: 'Dosyalar uygulamasına kaydedebilirsin.' });
    } catch (e) { console.error(e); toast('Dışa aktarılamadı: ' + (e.message || e), { kind: 'bad' }); }
    finally { busy = false; b && (b.disabled = false); }
  }
  draw();
  const s = sheet({ title: 'Vektör olarak dışa aktar', cls: 'ed-sheet', body: h('div', { id: 'vex' }, opts, info, notes) });
  prep().catch(e => { info.textContent = 'Hazırlanamadı: ' + e.message; });
  return s;
}
