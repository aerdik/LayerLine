// Yazıyı arkaya al: fotoğraf iki şekilde otomatik ayrılır ve öndeki parça fotoğrafın üstüne şeffaf kopya olarak konur.
//  • Nesne: öndeki araba, eşya, ev ya da insan bulunur; yazı onun arkasında, duvarın / arka planın önünde kalır.
//  • Gökyüzü: gök binadan ayrılır; yazı gökyüzünde ama binanın, ağaçların arkasında kalır (tanıma modeli gerekmez).
// Uygulama uygun olanı önerir, tek dokunuşla değişir. Seçim elle "Öne al" / "Arkaya at" fırçasıyla düzeltilir.
// Kopya fotoğrafı izler: fotoğrafı taşır, kırpar ya da düzenlersen öndeki parça da onunla gider.
import { h, icon, btn, toast, sheet, slider } from './dom.js';
import { assetCanvas, importCanvasAsset } from './assets.js';
import { aiReady, checkAI, detect } from '../core/ai.js';
import { findSubject, subjectAlphaFull, alphaCanvas, matte } from './advanced.js';
import { checkSeg } from '../core/seg.js';
import { decontaminate } from '../core/guided.js';
import { createTextLayer, addLayer, findLayer, layerIndex, uniqueName } from '../core/doc.js';
import { behindOrder, makeSubjectLayer, suggestMode, skyline, alphaBox, titlePlacement, makeEdit, paintLine, blendEdit, skyFront } from '../core/behind.js';
import { findSky } from '../core/sky.js';
import { ensureFont } from './fonts.js';
import { invalidateTextCache } from '../core/render.js';

const PREV = 900, FULL = 2600;
const MODES = {
  object: { label: 'Nesnenin arkası', hint: 'Yazı öndeki nesnenin arkasında, duvarın önünde', layer: 'Önde: konu' },
  sky: { label: 'Gökyüzüne', hint: 'Yazı gökyüzünde, binanın arkasında', layer: 'Önde: bina' },
};

export async function openBehind(ed, layerId) {
  const L0 = findLayer(ed.doc, layerId);
  if (!L0 || L0.type !== 'image' || !L0.assetId) return toast('Önce bir fotoğraf seç');
  if (ed.doc.layers.some(l => l.follow === layerId && l.followAsset === L0.assetId)) return toast('Bu fotoğrafın önü zaten ayrıldı. "Önde" katmanını silerek geri alabilirsin.');
  const src0 = await assetCanvas(L0.assetId, PREV); if (!src0) return toast('Fotoğrafın aslı bulunamadı', { kind: 'bad' });
  const PW = src0.width, PH = src0.height;
  const pimg = src0.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, PW, PH);

  // Gökyüzü: model gerekmeden hemen bulunur
  const sky = findSky(pimg);
  const skyOk = sky.ratio >= 0.02;
  let ai = aiReady();
  if (!ai) { const st = await checkAI().catch(() => ({})); ai = !!st.base; }
  if (!ai) ai = await checkSeg().catch(() => false);
  if (!ai && !skyOk) return toast('Nesneyi ayırmak için tanıma modeli gerekiyor: Ayarlar › Tanıma modeli › İndir (bir kez, internetsiz çalışır).', { kind: 'bad', ms: 4200 });
  const dets = ai ? await detect(src0, { min: 0.4 }).catch(() => []) : [];
  const sug = suggestMode({ skyRatio: skyOk ? sky.ratio : 0, dets });
  const suggested = !ai ? 'sky' : (sug.mode === 'sky' && !skyOk ? 'object' : sug.mode);

  let mode = suggested, tool = mode === 'object' ? 'tap' : 'add', view = 'sel', soft = 30, brush = 30, busy = false;
  let subj = null, m = null;           // nesne modu: modelin maskesi
  const edits = { object: makeEdit(PW, PH), sky: makeEdit(PW, PH) };
  let base = { object: null, sky: null }; // fırçasız saydamlık (önizleme)

  const pv = h('canvas', { class: 'adv-canvas', id: 'bh-canvas', width: PW, height: PH, style: { width: '100%', height: 'auto', touchAction: 'none' } });
  const tag = h('div', { class: 'tiny', id: 'bh-tag' }, '');
  const hint = h('div', { class: 'tiny', id: 'bh-hint' });
  const modeRow = h('div', { class: 'seg full', id: 'bh-modes', role: 'radiogroup' });
  const toolRow = h('div', { class: 'seg full', id: 'bh-tools', role: 'radiogroup' });
  const viewBtn = btn('Sonucu gör', () => { view = view === 'sel' ? 'res' : 'sel'; viewBtn.querySelector('span').textContent = view === 'sel' ? 'Sonucu gör' : 'Seçimi gör'; paint(); }, { icon: 'eye', cls: 'sm', id: 'bh-view' });
  const resetBtn = btn('Düzeltmeleri sil', () => { edits[mode] = makeEdit(PW, PH); paint(); }, { icon: 'undo', cls: 'sm', id: 'bh-reset' });

  function skyBase() {
    if (!base.sky) base.sky = skyFront(pimg, sky.mask, sky.small, soft / 100);
    return base.sky;
  }
  function objBase() {
    if (!m) return null;
    if (!base.object) base.object = { alpha: matte(pimg, m, soft / 100 * 0.6, 900), data: pimg.data };
    return base.object;
  }
  const curBase = () => (mode === 'sky' ? skyBase() : objBase());
  const curAlpha = () => { const b = curBase(); return b ? blendEdit(b.alpha, PW, PH, edits[mode]) : null; };

  let raf = 0;
  function paint() { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; draw(); }); }
  function draw() {
    const x = pv.getContext('2d'); x.clearRect(0, 0, PW, PH); x.drawImage(src0, 0, 0);
    const b = curBase(), a = curAlpha(); if (!a) return;
    if (view === 'res') {
      // fotoğraf › örnek yazı › öndeki parça
      const box = alphaBox(a, PW, PH), sv = mode === 'sky' ? skyline(sky.mask, PW, PH) : null;
      const fake = { x: PW / 2, y: PH / 2, w: PW, h: PH, crop: { x: 0, y: 0, w: 1, h: 1 } };
      const tp = titlePlacement({ mode, doc: { w: PW, h: PH }, L: fake, box, skyV: sv });
      x.save(); x.font = `900 ${tp.size}px Anton, Impact, "Arial Black", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffffff';
      x.shadowColor = '#0006'; x.shadowBlur = tp.size * 0.05; x.fillText('SATILIK', tp.x, tp.y, PW * 0.95); x.restore();
      const id = new ImageData(new Uint8ClampedArray(b.data), PW, PH);
      for (let i = 0; i < a.length; i++) id.data[i * 4 + 3] = a[i];
      const c = document.createElement('canvas'); c.width = PW; c.height = PH; c.getContext('2d').putImageData(id, 0, 0);
      x.drawImage(c, 0, 0);
      return;
    }
    // seçim görünümü: arkada kalacak yer karartılır, önde kalan aydınlık
    const id = x.getImageData(0, 0, PW, PH), d = id.data;
    for (let i = 0; i < a.length; i++) { const k = 1 - (1 - a[i] / 255) * 0.62; d[i * 4] *= k; d[i * 4 + 1] *= k; d[i * 4 + 2] *= k * 1.05; }
    x.putImageData(id, 0, 0);
  }

  function setTag() {
    if (busy) return;
    if (mode === 'object' && !m) { tag.textContent = 'Nesne bulunamadı. Öne çıkacak şeye dokun.'; return; }
    const t = tool === 'tap' ? 'Yanlışsa öne çıkacak nesneye dokun.' : tool === 'add' ? 'Parmağınla öne alınacak yeri boya.' : 'Parmağınla arkaya atılacak (yazının altında kalacak) yeri boya.';
    tag.textContent = `Aydınlık kalan yer önde, karartılan yer arkada kalır. ${t}`;
  }
  async function find(s) {
    if (!ai) return;
    busy = true; tag.textContent = 'Nesne aranıyor…';
    try { ({ subj, m } = await findSubject(src0, s)); }
    catch (e) { m = null; }
    base.object = null; busy = false; setTag(); paint();
  }

  function drawModes() {
    modeRow.replaceChildren(...Object.entries(MODES).map(([k, M]) => {
      const off = (k === 'object' && !ai) || (k === 'sky' && !skyOk);
      const b = h('button', { type: 'button', id: 'bh-mode-' + k, class: (mode === k ? 'on' : '') + (off ? ' dim' : ''), role: 'radio', 'aria-checked': String(mode === k), title: M.hint },
        h('span', {}, M.label), k === suggested ? h('small', { class: 'bh-sug' }, 'önerilen') : null);
      b.addEventListener('click', () => {
        if (k === 'object' && !ai) return toast('Nesneyi ayırmak için tanıma modeli gerekiyor: Ayarlar › Tanıma modeli › İndir.', { kind: 'bad', ms: 3600 });
        if (k === 'sky' && !skyOk) return toast('Bu fotoğrafta gökyüzü bulunamadı. Nesnenin arkası seçeneğini kullan.', { ms: 3000 });
        if (mode === k) return;
        mode = k; tool = k === 'object' ? 'tap' : (tool === 'tap' ? 'add' : tool);
        drawModes(); drawTools(); setTag(); paint();
        if (k === 'object' && !m && !busy) find(null);
      });
      return b;
    }));
    hint.textContent = MODES[mode].hint + '.';
  }
  function drawTools() {
    const list = [...(mode === 'object' ? [['tap', 'Dokun, seç', 'cursor']] : []), ['add', 'Öne al', 'plus'], ['del', 'Arkaya at', 'minus']];
    toolRow.replaceChildren(...list.map(([k, label, ic]) => {
      const b = h('button', { type: 'button', id: 'bh-tool-' + k, class: tool === k ? 'on' : '', role: 'radio', 'aria-checked': String(tool === k) }, icon(ic), h('span', {}, label));
      b.addEventListener('click', () => { tool = k; drawTools(); setTag(); });
      return b;
    }));
  }

  // fırça ve dokunma
  let down = null;
  const pt = e => { const r = pv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * PW, y: (e.clientY - r.top) / r.height * PH, nx: (e.clientX - r.left) / r.width, ny: (e.clientY - r.top) / r.height }; };
  const rad = () => Math.max(3, PW * (0.008 + brush / 100 * 0.07));
  pv.addEventListener('pointerdown', e => {
    if (busy) return; const p = pt(e); down = p;
    if (tool === 'tap' || !curBase()) return;
    pv.setPointerCapture?.(e.pointerId);
    paintLine(edits[mode], p.x, p.y, p.x, p.y, rad(), tool === 'add'); paint();
  });
  pv.addEventListener('pointermove', e => {
    if (!down || tool === 'tap' || busy || !curBase()) return; const p = pt(e);
    paintLine(edits[mode], down.x, down.y, p.x, p.y, rad(), tool === 'add'); down = p; paint();
  });
  pv.addEventListener('pointerup', e => {
    if (!down) return; const p = pt(e), was = down; down = null;
    if (tool === 'tap' && mode === 'object' && !busy && Math.hypot(p.x - was.x, p.y - was.y) < PW * 0.03) { edits.object = makeEdit(PW, PH); find({ type: 'tap', nx: p.nx, ny: p.ny }); }
  });
  pv.addEventListener('pointercancel', () => { down = null; });

  async function apply() {
    if (busy) return;
    if (!curBase()) return toast('Önce öne çıkacak şeyi seç');
    busy = true; applyB.disabled = true; tag.textContent = 'Tam çözünürlükte ayrılıyor…';
    try {
      const L = findLayer(ed.doc, layerId);
      const full = await assetCanvas(L.assetId, FULL);
      const W = full.width, H = full.height;
      let alpha, img;
      if (mode === 'sky') {
        const fimg = full.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H);
        const fs = findSky(fimg); const r = skyFront(fimg, fs.mask, fs.small, soft / 100);
        alpha = r.alpha; img = { width: W, height: H, data: r.data };
      } else {
        ({ alpha, img } = await subjectAlphaFull(full, subj, m, PW, PH, soft / 100 * 0.6));
      }
      alpha = blendEdit(alpha, W, H, edits[mode]);
      if (mode !== 'sky') { try { img = { width: W, height: H, data: decontaminate(img, alpha) }; } catch { /* olduğu gibi */ } }
      const box = alphaBox(alpha, W, H);
      if (!box) throw new Error('Öne alınacak bir yer kalmadı');
      const out = alphaCanvas(img, alpha);
      const na = await importCanvasAsset(out, { name: mode === 'sky' ? 'bina-onde.png' : 'konu-onde.png', kind: 'photo', type: 'image/png', meta: { from: L.assetId, tool: 'behind', mode } });
      const C = makeSubjectLayer(L, na, uniqueName(ed.doc, MODES[mode].layer));
      let { insertAt, hasText } = behindOrder(ed.doc.layers, layerId);
      if (!hasText) {
        // yazı yoksa büyük bir başlık koy: alt kısmı binanın / nesnenin arkasına girsin
        const d = ed.doc, tp = titlePlacement({ mode, doc: d, L, box, skyV: mode === 'sky' ? skyline(sky.mask, PW, PH) : null });
        const T = createTextLayer(d, { text: 'SATILIK', font: 'Anton', weight: 400, upper: true, size: tp.size, x: tp.x, y: tp.y, w: Math.round(d.w * 0.95) });
        T.name = uniqueName(d, 'Başlık');
        await ensureFont('Anton', 400).catch(() => {}); invalidateTextCache();
        addLayer(d, T, layerIndex(d, layerId) + 1); insertAt = layerIndex(d, T.id) + 1;
      }
      addLayer(ed.doc, C, insertAt);
      ed.commit('behind'); ed.draw();
      const what = mode === 'sky' ? 'Bina öne alındı, yazı gökyüzünde ve binanın arkasında.' : 'Nesne öne alındı, yazı onun arkasında.';
      toast(hasText ? `${what} Fotoğrafı taşıyınca öndeki parça da gelir.` : `${what} Başlığa dokunup değiştirebilirsin.`, { ms: 3400 });
      s.close();
    } catch (e) { toast('Yapılamadı: ' + (e.message || e), { kind: 'bad' }); }
    finally { busy = false; applyB.disabled = false; setTag(); }
  }

  const applyB = btn('Yazıyı arkaya al', apply, { icon: 'check', cls: 'primary block', id: 'bh-apply' });
  const softS = slider({ label: 'Kenar yumuşaklığı', value: soft, min: 0, max: 100, onChange: v => { soft = v; base = { object: null, sky: null }; paint(); } });
  const brushS = slider({ label: 'Fırça boyu', value: brush, min: 1, max: 100, onInput: v => { brush = v; } });
  const s = sheet({ title: 'Yazıyı arkaya al', cls: 'adv-sheet', full: true, body: h('div', { class: 'col' },
    h('div', { class: 'adv-stage' }, pv), modeRow, hint, tag, toolRow, brushS, softS,
    h('div', { class: 'row wrap' }, viewBtn, resetBtn), applyB,
    h('div', { class: 'tiny' }, 'Öne alınan parça fotoğrafın üstüne şeffaf kopya olarak konur; aradaki yazılar arkasında görünür. Geri almak için "Önde" katmanını sil.')) });
  drawModes(); drawTools();
  if (mode === 'object') find(null); else { setTag(); paint(); }
  return { close: () => s.close(), get state() { return { mode, suggested, tool, skyRatio: sky.ratio, dets: dets.length, edits: { object: edits.object.n, sky: edits.sky.n }, hasMask: !!m }; } };
}

// Çalışma masası kısayolu: fotoğraf seçildikten sonra yeni bir gönderi açılır ve araç başlar.
// (Dosya seçimi dokunuşun hemen ardından yapılmalı; o yüzden dosyalar dışarıda seçilip buraya verilir.)
export async function behindFromStart(app, files) {
  if (!files || !files.length) return;
  const { newFromPreset } = await import('./start.js');
  await newFromPreset(app, 'post45');
  const E = app.editor; if (!E) return;
  const L = await E.api.addPhotoFiles([files[0]]);
  if (L) return openBehind(E.api, L.id);
}
