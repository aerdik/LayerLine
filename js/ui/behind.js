// Yazıyı konunun arkasına al: fotoğraftaki konu (ev, insan, araba…) cihaz içi modelle bulunur ve
// fotoğrafın üstüne şeffaf bir kopya olarak konur. Aradaki yazılar konunun arkasında kalır.
// Kopya fotoğrafı izler: fotoğrafı taşır, kırpar ya da düzenlersen konu da onunla gider.
import { h, btn, toast, sheet } from './dom.js';
import { assetCanvas, importCanvasAsset } from './assets.js';
import { aiReady, checkAI, alphaFromMask } from '../core/ai.js';
import { findSubject, cutoutFull } from './advanced.js';
import { createTextLayer, addLayer, findLayer, layerIndex, uniqueName } from '../core/doc.js';
import { behindOrder, makeSubjectLayer } from '../core/behind.js';
import { ensureFont } from './fonts.js';
import { invalidateTextCache } from '../core/render.js';

const PREV = 900, FULL = 2600;

export async function openBehind(ed, layerId) {
  const L0 = findLayer(ed.doc, layerId);
  if (!L0 || L0.type !== 'image' || !L0.assetId) return toast('Önce bir fotoğraf seç');
  if (ed.doc.layers.some(l => l.follow === layerId && l.followAsset === L0.assetId)) return toast('Bu fotoğrafın konusu zaten önde. "Önde: konu" katmanını silerek geri alabilirsin.');
  if (!aiReady()) { const st = await checkAI().catch(() => ({})); if (st.status !== 'ready') return toast('Bunun için tanıma modeli gerekiyor: Ayarlar › Tanıma modeli › İndir (bir kez, internetsiz çalışır).', { kind: 'bad', ms: 4200 }); }
  const src0 = await assetCanvas(L0.assetId, PREV); if (!src0) return toast('Fotoğrafın aslı bulunamadı', { kind: 'bad' });
  const PW = src0.width, PH = src0.height;
  let subj = null, m = null, busy = false;
  const pv = h('canvas', { class: 'adv-canvas', id: 'bh-canvas', width: PW, height: PH, style: { width: '100%', height: 'auto', touchAction: 'none' } });
  const tag = h('div', { class: 'tiny', id: 'bh-tag' }, 'Konu aranıyor…');
  function paint() {
    const x = pv.getContext('2d'); x.clearRect(0, 0, PW, PH); x.drawImage(src0, 0, 0);
    if (!m) return;
    const a = alphaFromMask(m, PW, PH, 0), id = x.getImageData(0, 0, PW, PH), d = id.data;
    for (let i = 0; i < a.length; i++) { const k = a[i] / 255; if (k < 0.5) { d[i * 4] *= 0.45; d[i * 4 + 1] *= 0.45; d[i * 4 + 2] *= 0.5; } }
    x.putImageData(id, 0, 0);
  }
  async function find(s) {
    busy = true; tag.textContent = 'Konu aranıyor…';
    try { ({ subj, m } = await findSubject(src0, s)); tag.textContent = 'Aydınlık kalan yer öne alınacak. Yanlışsa öne çıkacak şeye dokun.'; }
    catch (e) { tag.textContent = 'Konu bulunamadı. Öne çıkacak şeye dokun.'; m = null; }
    busy = false; paint();
  }
  pv.addEventListener('pointerup', e => {
    if (busy) return; const r = pv.getBoundingClientRect();
    find({ type: 'tap', nx: (e.clientX - r.left) / r.width, ny: (e.clientY - r.top) / r.height });
  });
  async function apply() {
    if (busy || !m) return toast('Önce konuyu seç');
    busy = true; applyB.disabled = true; tag.textContent = 'Tam çözünürlükte kesiliyor…';
    try {
      const L = findLayer(ed.doc, layerId);
      const full = await assetCanvas(L.assetId, FULL);
      const out = await cutoutFull(full, subj, m, PW, PH, 0.3);
      const na = await importCanvasAsset(out, { name: 'konu-onde.png', kind: 'photo', type: 'image/png', meta: { from: L.assetId, tool: 'behind' } });
      const C = makeSubjectLayer(L, na);
      let { insertAt, hasText } = behindOrder(ed.doc.layers, layerId);
      if (!hasText) {
        // yazı yoksa fotoğrafın üstüne büyük bir başlık koy, sonra konu onun önüne gelsin
        const d = ed.doc, T = createTextLayer(d, { text: 'SATILIK', font: 'Anton', weight: 400, upper: true, size: Math.round(d.w * 0.24), x: d.w / 2, y: d.h * 0.3, w: Math.round(d.w * 0.95) });
        T.name = uniqueName(d, 'Başlık');
        await ensureFont('Anton', 400).catch(() => {}); invalidateTextCache();
        addLayer(d, T, layerIndex(d, layerId) + 1); insertAt = layerIndex(d, T.id) + 1;
      }
      addLayer(ed.doc, C, insertAt);
      ed.commit('behind'); ed.draw();
      toast(hasText ? 'Konu öne alındı, yazılar artık arkasında. Fotoğrafı taşıyınca konu da gelir.' : 'Konu öne alındı ve arkasına bir başlık kondu. Yazıya dokunup değiştirebilirsin.', { ms: 3200 });
      s.close();
    } catch (e) { toast('Yapılamadı: ' + (e.message || e), { kind: 'bad' }); }
    finally { busy = false; applyB.disabled = false; }
  }
  const applyB = btn('Konuyu öne al', apply, { icon: 'check', cls: 'primary block', id: 'bh-apply' });
  const s = sheet({ title: 'Yazıyı konunun arkasına al', cls: 'adv-sheet', full: true, body: h('div', { class: 'col' }, h('div', { class: 'adv-stage' }, pv), tag, applyB,
    h('div', { class: 'tiny' }, 'Fotoğraftaki ev, insan ya da araba ayrılıp en üste konur; arada kalan yazılar onun arkasında görünür. Geri almak için "Önde: konu" katmanını sil.')) });
  paint(); find(null);
}
