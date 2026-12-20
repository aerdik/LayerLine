// Photoshop (PSD) dışa aktarma: uygulamadaki katmanlar aynı ad ve sırayla, bağlı öğeler klasör, yazılar düzenlenebilir.
// Her katman kendi başına çizilir (efektleri ve rengiyle birebir); cam / gizleme gibi arkasını görenler alttakilerle
// birlikte çizilip kendi şekliyle kırpılır. Bileşik (önizleme) görüntü de eklenir.
import { renderDoc, textLayout } from '../core/render.js';
import { psdTree, psdText, psdTextEffects, psdBlend, textRasterReason, rasterKind, layerName } from '../core/psdplan.js';
import { spansOf } from '../core/richtext.js';
import { fullResAssets } from './assets.js';
import { framable, cuts, framePixels, fullPhotoPixels } from './fullphoto.js';

let lib = null;
const loadLib = async () => (lib ||= await import('../../vendor/agpsd/ag-psd.min.js'));

function canvasOf(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
// belgeyi s ölçeğinde, yalnız verilen katmanlarla çiz
function drawDoc(doc, layers, assets, s, { bg = false, noFront = true, onlyFront = false } = {}) {
  const W = Math.round(doc.w * s), H = Math.round(doc.h * s);
  const c = canvasOf(W, H), x = c.getContext('2d', { willReadFrequently: true });
  x.setTransform(s, 0, 0, s, 0, 0);
  // allLayers: şekille birleştirilmiş fotoğraf tek başına çizilirken de şeklini bulsun; şeklin önde kalan kısmı ayrı katman olur
  renderDoc(x, { ...doc, allLayers: doc.layers, bg: bg ? doc.bg : { ...doc.bg, transparent: true }, layers }, assets, { noFront, onlyFront });
  return c;
}
// saydam olmayan kısmın sınırı → { left, top, imageData } (boşsa null)
function trimmed(c) {
  const W = c.width, H = c.height, d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H);
  let x0 = W, y0 = H, x1 = -1, y1 = -1; const a = d.data;
  for (let y = 0; y < H; y++) { const row = y * W * 4; for (let x = 0; x < W; x++) if (a[row + x * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 < 0) return null;
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  return { left: x0, top: y0, imageData: c.getContext('2d').getImageData(x0, y0, w, h) };
}

// Dönüş: { bytes: Uint8Array, notes: Set<string>, count }
export async function buildPsd(doc, { scale = 1, onProgress = () => {}, fullPhotos = true } = {}) {
  const { writePsd } = await loadLib();
  const s = scale;
  const assets = await fullResAssets(doc, s);
  const W = Math.round(doc.w * s), H = Math.round(doc.h * s);
  const notes = new Set();
  const tree = psdTree(doc);
  const order = doc.layers;
  const total = order.length + 1; let done = 0;
  const step = () => onProgress(++done / total);

  const makeLayer = async L => {
    const editable = L.type === 'text' && String(L.text || '').trim() && !textRasterReason(L);
    const fxText = editable ? psdTextEffects(L, s) : null;
    // gölge ve kontur Photoshop efekti olarak eklenir: resimde bir daha çizilmez (iki kat görünmesin)
    const solo = { ...L, opacity: 1, blend: 'normal', visible: true, ...(fxText ? { shadow: { ...(L.shadow || {}), on: false }, stroke: { ...(L.stroke || {}), on: false } } : {}) };
    const kind = rasterKind(L);
    let px;
    if (kind === 'stack') {
      // alttakilerle birlikte çiz, katmanın kendi şekliyle kırp (cam, gizleme alanı)
      const i = order.indexOf(L);
      const under = order.slice(0, i).filter(o => o.visible !== false);
      const c = drawDoc(doc, [...under, solo], assets, s, { bg: true });
      const shape = L.type === 'shape' ? { hide: null, fill: { ...(L.fill || {}), on: true, type: 'solid', color: '#000000', alpha: 1 } } : {};
      const m = drawDoc(doc, [{ ...solo, effects: [], ...shape }], assets, s);
      const x = c.getContext('2d'); x.globalCompositeOperation = 'destination-in'; x.drawImage(m, 0, 0);
      px = trimmed(c); notes.add(L.hide ? 'gizleme alanı resim olarak' : 'cam efekti resim olarak');
    } else px = trimmed(drawDoc(doc, [solo], assets, s));
    const out = { name: layerName(L), hidden: L.visible === false, opacity: Math.max(0, Math.min(1, L.opacity ?? 1)), blendMode: psdBlend(L.blend) };
    if (px) Object.assign(out, px); else Object.assign(out, { left: 0, top: 0, imageData: new ImageData(1, 1) });
    if (L.type === 'text' && String(L.text || '').trim()) {
      const why = textRasterReason(L);
      if (why) { notes.add(why + ' resim olarak'); out.name += ' (resim)'; }
      else {
        out.text = psdText(L, textLayout(L), { scale: s, spans: spansOf(L) });
        if (fxText) out.effects = fxText;
        if (L.fill && L.fill.type && L.fill.type !== 'solid') notes.add('geçişli yazı rengi düz renk olarak');
      }
    }
    if (L.type === 'obj3d') notes.add('3D nesne resim olarak');
    if (L.warp) notes.add('perspektifli katman resim olarak');
    step();
    return out;
  };

  // şekille birleştir: fotoğraf şekle kırpılmış hâliyle; şeklin kişinin önünde kalan kısmı fotoğrafın üstünde ayrı katman
  const makeLayers = async L => {
    // fotoğraf kırpılmadan: çerçeve katmanı (dolgu %0) + kırpma maskeli tam fotoğraf; Photoshop'ta fotoğraf elle kaydırılır
    if (fullPhotos && framable(L) && cuts(L)) {
      const fr = framePixels(doc, L, s), ph = fr && fullPhotoPixels(doc, L, assets, s);
      if (fr && ph) {
        step(); notes.add('fotoğraflar tam hâliyle, çerçeve kırpma maskesi (Clipping Mask)');
        const hidden = L.visible === false;
        return [
          { name: layerName(L) + ' (çerçeve)', hidden, opacity: Math.max(0, Math.min(1, L.opacity ?? 1)), fillOpacity: 0, blendMode: 'normal', ...fr },
          { name: layerName(L), hidden, opacity: 1, blendMode: psdBlend(L.blend), clipping: true, left: ph.left, top: ph.top, imageData: ph.imageData },
        ];
      }
    }
    const out = [await makeLayer(L)];
    if (L.type === 'image' && L.front?.on) {
      const F = order.find(o => o.id === L.front.shape);
      const px = F && trimmed(drawDoc(doc, [{ ...L, opacity: 1, blend: 'normal', visible: true }], assets, s, { noFront: false, onlyFront: true }));
      if (px) { out.push({ name: layerName(F) + ' (önde kalan kısım)', opacity: Math.max(0, Math.min(1, F.opacity ?? 1)), blendMode: psdBlend(F.blend), ...px }); notes.add('şeklin önde kalan kısmı ayrı katman'); }
    }
    if (L.type === 'image' && L.merge?.mode) notes.add('şekle kırpılmış fotoğraf kırpılmış hâliyle');
    return out;
  };
  const children = [];
  // arka plan katmanı
  if (!doc.bg.transparent) {
    const c = drawDoc(doc, [], assets, s, { bg: true });
    children.push({ name: 'Arka plan', left: 0, top: 0, imageData: c.getContext('2d').getImageData(0, 0, W, H) });
  }
  for (const it of tree) {
    if (it.kind === 'layer') children.push(...await makeLayers(it.L));
    else {
      const kids = []; for (const g of it.items) kids.push(...await makeLayers(g.L));
      children.push({ name: it.name, opened: true, children: kids });
    }
  }
  // bileşik görüntü (Photoshop dışındaki önizlemeler ve "uyumluluk" için)
  const comp = drawDoc(doc, doc.layers, assets, s, { bg: true, noFront: false });
  step();
  const psd = { width: W, height: H, imageData: comp.getContext('2d').getImageData(0, 0, W, H), children };
  const bytes = new Uint8Array(writePsd(psd, { generateThumbnail: false, invalidateTextLayers: true, noBackground: true }));
  return { bytes, notes, count: order.length };
}

export const psdNoteText = n => n;
