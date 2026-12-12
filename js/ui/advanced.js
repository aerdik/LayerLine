// İleri araçlar ekranı: silme fırçası, kumlanma, sis, pencere dengeleme, çim, renk değiştirme, büyütme…
// Önizleme küçük kopyada anında, "Uygula" orijinal çözünürlükte çalışır ve yeni bir fotoğraf sürümü yazar.
// Orijinal dosya hiç silinmez: "Orijinale dön" her zaman mümkün.
import { h, btn, toast, sheet, slider, colorField, segmented } from './dom.js';
import { ADVANCED_TOOLS, ALTERS_REALITY, runTool, unsharp, dilate } from '../core/advanced.js';
import { cache as assetCache, assetCanvas, importCanvasAsset, downscale, decode as decodeImage } from './assets.js';
import { getAsset } from '../core/store.js';
import { clamp } from '../core/util.js';
import { fitArea } from '../core/memsafe.js';
import { getClient } from '../core/clients.js';
import { aiReady, checkAI, objectMask, selectAt, personMask, detect, alphaFromMask, growMask } from '../core/ai.js';

const PREVIEW = 900, FULL_CAP = 3200, ERASE_WORK = 720;

// ——— arka plan iş parçacığı (yoksa ana iş parçacığında çalışır) ———
let worker = null, jobN = 0; const waiting = new Map();
function getWorker() {
  if (worker !== null) return worker;
  try {
    worker = new Worker(new URL('../core/advanced.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = e => { const w = waiting.get(e.data.job); if (!w) return; waiting.delete(e.data.job); e.data.error ? w.reject(new Error(e.data.error)) : w.resolve(e.data.out); };
    worker.onerror = () => { worker = false; for (const w of waiting.values()) w.fallback(); waiting.clear(); };
  } catch { worker = false; }
  return worker;
}
export function runAsync(id, img, opts = {}) {
  const wk = typeof Worker !== 'undefined' ? getWorker() : false;
  const local = () => new Promise((res, rej) => setTimeout(() => { try { res(runTool(id, img, opts)); } catch (e) { rej(e); } }, 0));
  if (!wk) return local();
  return new Promise((resolve, reject) => {
    const job = ++jobN;
    waiting.set(job, { resolve, reject, fallback: () => local().then(resolve, reject) });
    wk.postMessage({ job, id, img: { width: img.width, height: img.height, data: img.data }, opts });
  });
}

const getData = c => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
function toCanvas(img) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); const id = x.createImageData(img.width, img.height); id.data.set(img.data); x.putImageData(id, 0, 0);
  return c;
}

export async function openAdvanced(ed, layerId, startTool = null) {
  const L0 = ed.doc.layers.find(l => l.id === layerId);
  const a = L0 && assetCache.get(L0.assetId);
  if (!a || !a.img) { toast('Önce bir fotoğraf koy'); return; }
  const baseC = downscale(a.img, a.w, a.h, PREVIEW);
  const base = getData(baseC);
  const PW = base.width, PH = base.height;
  let tool = startTool || 'denoise', opts = {}, mask = new Uint8Array(PW * PH), result = null, before = false, busy = false, picking = false, timer = 0;
  // tanıma modeli: silmede dokun-seç ve nesne bulma, arka plan kaldırmada konu seçimi
  let ai = aiReady(), objs = null, subj = null, subjMask = null, skyPhoto = null;
  const artOnly = !!(startTool && startTool.startsWith('art-'));
  const visible = ADVANCED_TOOLS.filter(t => !!t.art === artOnly);
  if (!ai) checkAI().then(st => { if (st.status === 'ready') { ai = true; opts = { ...opts, ...modelDefaults(tool) }; drawControls(); if (tool === 'cutout') soon(0); } }).catch(() => {});
  const modelDefaults = t => t === 'erase' ? { pick: ai ? 'tap' : 'brush' } : t === 'cutout' ? { engine: ai ? 'model' : 'color' } : {};
  const optsFor = t => { const T = ADVANCED_TOOLS.find(x => x.id === t) || {}, o = {}; for (const [k, , v] of (T.sliders || [])) o[k] = v; if (T.choices) o[T.choices[0]] = T.choices[2]; for (const [k, , v] of (T.colors2 || [])) o[k] = v; if (t === 'art-duotone') { const cl = brand(); if (cl?.primary) o.c1 = cl.primary; if (cl?.secondary || cl?.accent) o.c2 = cl.secondary || cl.accent; } if (t === 'sky' && skyPhoto) o.skyImg = skyPhoto; if (t === 'recolor') { o.from = o.from || null; o.to = '#2f5fd0'; } if (t === 'erase') o.brush = 28; return { ...o, ...modelDefaults(t) }; };
  const brand = () => { try { return getClient(ed.doc.clientId)?.colors || null; } catch { return null; } };
  const useModelCut = () => tool === 'cutout' && opts.engine === 'model' && ai;
  opts = optsFor(tool);

  const pv = h('canvas', { class: 'adv-canvas', id: 'adv-canvas', width: PW, height: PH });
  const ov = h('canvas', { class: 'adv-overlay', id: 'adv-overlay', width: PW, height: PH });
  const tag = h('span', { class: 'dv-tag hidden' }, 'Önce');
  const busyTag = h('span', { class: 'adv-busy hidden' }, 'Hesaplanıyor…');
  const stage = h('div', { class: 'adv-stage' }, pv, ov, tag, busyTag);
  const paint = () => {
    const x = pv.getContext('2d'); x.clearRect(0, 0, PW, PH);
    if (before || !result) x.drawImage(baseC, 0, 0); else x.drawImage(toCanvas(result), 0, 0);
    tag.classList.toggle('hidden', !before);
    const o = ov.getContext('2d'); o.clearRect(0, 0, PW, PH);
    if (tool === 'erase' && !before) {
      const id = o.createImageData(PW, PH);
      for (let i = 0; i < mask.length; i++) if (mask[i]) { id.data[i * 4] = 255; id.data[i * 4 + 1] = 60; id.data[i * 4 + 2] = 90; id.data[i * 4 + 3] = 140; }
      o.putImageData(id, 0, 0);
    }
  };
  async function preview() {
    clearTimeout(timer);
    if (tool === 'upscale') { result = null; paint(); return; }
    if (tool === 'erase' && !mask.some(v => v)) { result = null; paint(); return; }
    if (tool === 'recolor' && !opts.from) { result = null; paint(); return; }
    if (tool === 'sky' && opts.style === 'photo' && !opts.skyImg) { result = null; paint(); return; }
    busy = true; busyTag.classList.remove('hidden');
    if (useModelCut()) {
      try {
        if (!subjMask) { busyTag.textContent = 'Konu aranıyor…'; ({ subj, m: subjMask } = await findSubject(baseC, subj)); }
        result = withAlpha(base, alphaFromMask(subjMask, PW, PH, (opts.feather ?? 40) / 100));
      } catch (e) { toast('Konu seçilemedi: ' + (e.message || e), { kind: 'bad' }); result = null; }
      busy = false; busyTag.classList.add('hidden'); busyTag.textContent = 'Hesaplanıyor…'; paint(); return;
    }
    try { result = await runAsync(tool, base, { ...opts, mask: tool === 'erase' ? dilate(mask, PW, PH, 1) : null }); }
    catch (e) { toast('Önizleme yapılamadı: ' + (e.message || e), { kind: 'bad' }); result = null; }
    busy = false; busyTag.classList.add('hidden'); paint();
    if (tool === 'sky') drawControls();
  }
  const soon = (ms = 220) => { clearTimeout(timer); timer = setTimeout(preview, ms); };

  // ——— fırça ve renk seçme ———
  const posOf = e => { const r = ov.getBoundingClientRect(); const sx = PW / (r.width || PW), sy = PH / (r.height || PH); return [((e.clientX ?? 0) - r.left) * sx, ((e.clientY ?? 0) - r.top) * sy]; };
  let drawing = false, last = null;
  const dab = (x, y) => { const rr = Math.max(2, (opts.brush || 28) / 2); for (let yy = Math.max(0, Math.floor(y - rr)); yy <= Math.min(PH - 1, Math.ceil(y + rr)); yy++) for (let xx = Math.max(0, Math.floor(x - rr)); xx <= Math.min(PW - 1, Math.ceil(x + rr)); xx++) if ((xx - x) ** 2 + (yy - y) ** 2 <= rr * rr) mask[yy * PW + xx] = 1; };
  const stroke = (p) => { if (last) { const n = Math.ceil(Math.hypot(p[0] - last[0], p[1] - last[1]) / 3); for (let i = 1; i <= n; i++) dab(last[0] + (p[0] - last[0]) * i / n, last[1] + (p[1] - last[1]) * i / n); } else dab(p[0], p[1]); last = p; };
  ov.addEventListener('pointerdown', e => {
    if (tool === 'recolor' || picking) { const [x, y] = posOf(e).map(Math.floor); const p = (clamp(y, 0, PH - 1) * PW + clamp(x, 0, PW - 1)) * 4; opts.from = '#' + [base.data[p], base.data[p + 1], base.data[p + 2]].map(v => v.toString(16).padStart(2, '0')).join(''); picking = false; drawControls(); soon(0); return; }
    if (useModelCut()) { const [x, y] = posOf(e); subj = { type: 'tap', nx: x / PW, ny: y / PH }; subjMask = null; soon(0); return; }
    if (tool !== 'erase') return;
    if (opts.pick === 'tap' && ai) { const [x, y] = posOf(e); tapErase(x / PW, y / PH); return; }
    drawing = true; last = null; ov.setPointerCapture?.(e.pointerId); stroke(posOf(e)); paint();
  });
  ov.addEventListener('pointermove', e => { if (!drawing) return; stroke(posOf(e)); paint(); });
  const endStroke = () => { if (!drawing) return; drawing = false; last = null; paint(); };
  ov.addEventListener('pointerup', endStroke); ov.addEventListener('pointercancel', endStroke);

  // ——— araç seçimi ———
  const groups = [...new Set(visible.map(t => t.group))];
  const chips = h('div', { class: 'adv-tools', id: 'adv-tools' });
  const drawChips = () => {
    chips.replaceChildren(...groups.map(g => h('div', { class: 'adv-group' }, h('div', { class: 'tiny' }, g),
      h('div', { class: 'chips' }, visible.filter(t => t.group === g).map(t => h('button', { type: 'button', class: 'chip' + (t.id === tool ? ' on' : ''), 'data-tool': t.id, id: 'adv-t-' + t.id, title: t.hint,
        onclick: () => { tool = t.id; opts = optsFor(t.id); result = null; subj = null; subjMask = null; drawChips(); drawControls(); soon(0); } }, t.label))))));
  };
  const controls = h('div', { class: 'col adv-controls', id: 'adv-controls' });
  function drawControls() {
    const t = ADVANCED_TOOLS.find(x => x.id === tool);
    controls.replaceChildren(h('div', { class: 'hint' }, t.hint));
    if (tool === 'erase') {
      controls.append(...[
        ai && opts.pick === 'tap' ? null : h('div', { class: 'tiny' }, 'Silmek istediğin şeyin üstünü parmağınla boya, sonra "Sil"e dokun. Küçük ve orta boy nesnelerde en iyi sonucu verir.'),
        ai ? h('div', { class: 'chips', id: 'adv-erase-pick' },
          h('button', { type: 'button', class: 'chip' + (opts.pick === 'tap' ? ' on' : ''), id: 'adv-pick-tap', onclick: () => { opts.pick = 'tap'; drawControls(); } }, 'Dokunarak seç'),
          h('button', { type: 'button', class: 'chip' + (opts.pick !== 'tap' ? ' on' : ''), id: 'adv-pick-brush', onclick: () => { opts.pick = 'brush'; drawControls(); } }, 'Fırça')) : null,
        ai && opts.pick === 'tap' ? h('div', { class: 'tiny' }, 'Silmek istediğin şeye dokun: tanıma modeli onu kenarlarıyla seçer. Birden fazla şeye dokunabilirsin.') : null,
        opts.pick !== 'tap' || !ai ? slider({ label: 'Fırça', value: opts.brush, min: 6, max: 120, unit: 'px', onInput: v => { opts.brush = v; } }) : null,
        ai ? h('div', { class: 'btnrow' }, btn('Nesneleri bul', () => findObjects(), { icon: 'search', cls: 'sm', id: 'adv-find-objs' })) : null,
        objs ? h('div', { class: 'chips', id: 'adv-objs' }, objs.length ? objs.map((o, i) => h('button', { type: 'button', class: 'chip' + (o.done ? ' on' : ''), id: 'adv-obj-' + i, onclick: () => pickObject(o) }, `${o.label} %${Math.round(o.score * 100)}`)) : [h('span', { class: 'tiny' }, 'Tanıdık bir nesne bulunamadı; dokunarak seçebilirsin.')]) : null,
        h('div', { class: 'btnrow' },
          btn('Sil', () => preview(), { icon: 'wand', cls: 'primary sm', id: 'adv-erase-run' }),
          btn('Seçimi temizle', () => { mask.fill(0); result = null; if (objs) objs.forEach(o => o.done = false); drawControls(); paint(); }, { cls: 'sm', id: 'adv-erase-clear' }))].filter(Boolean));
    }
    if (tool === 'cutout' && ai) {
      controls.append(h('div', { class: 'chips', id: 'adv-cut-engine' },
        h('button', { type: 'button', class: 'chip' + (opts.engine === 'model' ? ' on' : ''), id: 'adv-cut-model', onclick: () => { opts.engine = 'model'; drawControls(); soon(0); } }, 'Tanıma modeli'),
        h('button', { type: 'button', class: 'chip' + (opts.engine !== 'model' ? ' on' : ''), id: 'adv-cut-color', onclick: () => { opts.engine = 'color'; drawControls(); soon(0); } }, 'Renk farkı')),
        h('div', { class: 'tiny' }, opts.engine === 'model' ? 'Konuyu kendim seçtim; başka bir şey istiyorsan fotoğrafta ona dokun. İnsan, araba, ürün, eşya hepsi olur.' : 'Sade, tek renk zeminli fotoğraflarda zemin rengini siler.'));
    }
    if (tool === 'recolor') {
      controls.append(
        h('div', { class: 'row' }, h('span', { class: 'lbl' }, 'Değişecek renk'), opts.from ? h('span', { class: 'sw', style: `background:${opts.from}`, id: 'adv-from' }) : h('span', { class: 'tiny', id: 'adv-from' }, 'Fotoğrafta değiştirmek istediğin renge dokun'),
          btn('Yeniden seç', () => { picking = true; toast('Fotoğrafta bir renge dokun', { ms: 1400 }); }, { cls: 'sm ghost' })),
        colorField('Yeni renk', opts.to, v => { opts.to = v; soon(); }, v => { opts.to = v; soon(0); }));
    }
    if (t.choices) {
      const [ck, list] = t.choices;
      controls.append(h('div', { class: 'chips', id: 'adv-choice' }, list.map(([v, lbl]) => h('button', { type: 'button', class: 'chip' + (opts[ck] === v ? ' on' : ''), id: 'adv-ch-' + v,
        onclick: () => { opts[ck] = v; drawControls(); if (tool === 'sky' && v === 'photo' && !opts.skyImg) pickSkyPhoto(); else soon(0); } }, lbl))));
    }
    if (tool === 'sky') {
      if (opts.style === 'photo') controls.append(h('div', { class: 'btnrow' }, btn(opts.skyImg ? 'Başka gökyüzü fotoğrafı' : 'Gökyüzü fotoğrafı seç', () => pickSkyPhoto(), { icon: 'image', cls: 'sm', id: 'adv-sky-photo' })));
      controls.append(h('div', { class: 'tiny' }, 'Göğü kendim buluyorum. Ağaç dalları ve çatı kenarları yumuşak geçer; ön plan yeni göğün ışığına hafifçe uyar.'));
      if (result?.note === 'nosky') controls.append(h('div', { class: 'tiny warn', id: 'adv-sky-none' }, 'Bu fotoğrafta değiştirilecek bir gökyüzü bulamadım.'));
    }
    for (const [k, label] of (t.colors2 || [])) controls.append(colorField(label, opts[k], v => { opts[k] = v; soon(); }, v => { opts[k] = v; soon(0); }));
    if (tool === 'art-duotone' && brand()?.primary) controls.append(h('div', { class: 'tiny' }, 'Renkler müşterinin marka renklerinden geldi.'));
    for (const [k, label] of (t.sliders || [])) if (!(useModelCut() && k === 'tolerance')) controls.append(slider({ label, value: opts[k], min: 0, max: 100, unit: '%', onInput: v => { opts[k] = v; soon(); }, onChange: v => { opts[k] = v; soon(0); } }));
    if (tool === 'upscale') controls.append(h('div', { class: 'tiny' }, 'Uygula\'ya dokununca fotoğraf iki katına büyütülüp keskinleştirilir. Yapay zeka gibi detay uydurmaz; yazı ve yüz gibi ince detaylar sınırlı kalır.'));
    if (ALTERS_REALITY.has(tool)) controls.append(h('div', { class: 'tiny warn' }, 'Bu araç fotoğraftaki gerçeği değiştirir. Dışa aktarmada "Temsili görseldir" yazısını eklemeyi hatırlatırım.'));
  }

  function pickSkyPhoto() {
    const inp = h('input', { type: 'file', accept: 'image/*', style: 'display:none' });
    inp.addEventListener('change', async () => {
      const f = inp.files?.[0]; inp.remove(); if (!f) return;
      try {
        const d = await decodeImage(f, { maxSide: 1600 });
        const c = downscale(d.img, d.w, d.h, 1600); d.img.close?.(); if (d.url) URL.revokeObjectURL(d.url);
        skyPhoto = getData(c); opts.skyImg = skyPhoto; opts.style = 'photo'; drawControls(); soon(0);
      } catch (e) { toast('Fotoğraf açılamadı: ' + (e.message || e), { kind: 'bad' }); }
    });
    document.body.append(inp); inp.click();
  }

  // ——— tanıma modeli yardımcıları ———
  const work = async (label, fn) => { busy = true; busyTag.textContent = label; busyTag.classList.remove('hidden'); try { return await fn(); } catch (e) { toast('Seçilemedi: ' + (e.message || e), { kind: 'bad' }); return null; } finally { busy = false; busyTag.classList.add('hidden'); busyTag.textContent = 'Hesaplanıyor…'; } };
  async function tapErase(nx, ny) {
    if (busy) return;
    const o = await work('Seçiliyor…', () => objectMask(baseC, nx, ny, { W: PW, H: PH }));
    if (!o) { toast('Orada bir nesne seçemedim; fırçayla boyayabilirsin', { ms: 1800 }); return; }
    addToMask(growMask(o.bin, PW, PH, Math.max(2, Math.round(Math.min(PW, PH) / 200))));
  }
  function addToMask(bin, clip) {
    let n = 0;
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) { const i = y * PW + x; if (bin[i] && (!clip || (x >= clip.x0 && x <= clip.x1 && y >= clip.y0 && y <= clip.y1))) { if (!mask[i]) n++; mask[i] = 1; } }
    result = null; paint();
    if (n) toast('Seçildi. Silmek için "Sil"e dokun.', { ms: 1400 });
    return n;
  }
  async function findObjects() {
    if (busy) return;
    const r = await work('Nesneler aranıyor…', () => detect(baseC));
    if (!r) return;
    objs = r.slice(0, 12); drawControls();
  }
  async function pickObject(o) {
    if (busy) return;
    const cx = o.x + o.w / 2, cy = o.y + o.h / 2, size = Math.min(1, Math.max(0.15, Math.max(o.w * PW, o.h * PH) / Math.max(PW, PH) * 1.5));
    const r = await work(o.label + ' seçiliyor…', () => objectMask(baseC, cx, cy, { W: PW, H: PH, crops: size >= 1 ? [1] : [size, 1] }));
    const pad = 0.12, clip = { x0: Math.floor((o.x - o.w * pad) * PW), y0: Math.floor((o.y - o.h * pad) * PH), x1: Math.ceil((o.x + o.w * (1 + pad)) * PW), y1: Math.ceil((o.y + o.h * (1 + pad)) * PH) };
    let n = r ? addToMask(growMask(r.bin, PW, PH, Math.max(2, Math.round(Math.min(PW, PH) / 200))), clip) : 0;
    if (!n) { // model kutunun içinden bir şey seçemediyse kutunun kendisi boyanır
      const b = new Uint8Array(PW * PH); for (let y = Math.max(0, clip.y0); y <= Math.min(PH - 1, clip.y1); y++) for (let x = Math.max(0, clip.x0); x <= Math.min(PW - 1, clip.x1); x++) b[y * PW + x] = 1;
      addToMask(b);
    }
    o.done = true; drawControls();
  }

  const L = () => ed.doc.layers.find(l => l.id === layerId);
  const holdBtn = btn('Önce', () => {}, { icon: 'eye', cls: 'sm', id: 'adv-before' });
  holdBtn.addEventListener('pointerdown', () => { before = true; paint(); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => holdBtn.addEventListener(ev, () => { if (before) { before = false; paint(); } }));
  const applyBtn = btn('Uygula', () => apply(), { icon: 'check', cls: 'primary', id: 'adv-apply' });
  const revertBtn = btn('Orijinale dön', () => revert(), { icon: 'restore', cls: 'sm ghost', id: 'adv-revert' });
  const actions = h('div', { class: 'btnrow adv-actions' }, holdBtn, L0.origAssetId ? revertBtn : null, applyBtn);

  async function apply() {
    if (busy) return;
    if (tool === 'erase' && !mask.some(v => v)) return toast(opts.pick === 'tap' && ai ? 'Önce silinecek şeye dokun' : 'Önce silinecek yeri boya');
    if (tool === 'recolor' && !opts.from) return toast('Önce fotoğrafta değişecek renge dokun');
    if (tool === 'sky' && opts.style === 'photo' && !opts.skyImg) return toast('Önce bir gökyüzü fotoğrafı seç');
    busy = true; applyBtn.disabled = true; busyTag.textContent = 'Tam çözünürlükte uygulanıyor…'; busyTag.classList.remove('hidden');
    try {
      const Lc = L(); const rec = await getAsset(Lc.assetId);
      const T = ADVANCED_TOOLS.find(x => x.id === tool);
      const cap = tool === 'upscale' ? 3000 : (T?.cap || FULL_CAP);
      const src = await assetCanvas(Lc.assetId, cap);
      if (!src) throw new Error('Fotoğrafın aslı bulunamadı');
      let out;
      if (useModelCut()) out = await cutoutFull(src, subj, subjMask, PW, PH, (opts.feather ?? 40) / 100);
      else if (tool === 'erase') out = await eraseFull(src, mask, PW, PH);
      else if (tool === 'upscale') out = upscale2x(src);
      else {
        const full = getData(src);
        const fo = { ...opts };
        const res = await runAsync(tool, full, fo);
        out = toCanvas(res);
      }
      const png = tool === 'cutout' || !!rec?.alpha;
      const name = (rec?.name || 'foto').replace(/\.[^.]+$/, '') + '-' + tool + (png ? '.png' : '.jpg');
      const na = await importCanvasAsset(out, { name, kind: 'photo', type: png ? 'image/png' : 'image/jpeg', quality: 0.95, meta: { from: Lc.assetId, tool } });
      const first = !Lc.origAssetId;
      ed.patch(layerId, {
        assetId: na.id, natW: na.w, natH: na.h,
        origAssetId: Lc.origAssetId || Lc.assetId, origNat: Lc.origNat || { w: Lc.natW || rec?.w, h: Lc.natH || rec?.h },
        edits: [...(Lc.edits || []), { tool, at: Date.now() }],
        altered: !!(Lc.altered || ALTERS_REALITY.has(tool)),
      });
      ed.commit?.();
      toast(`${ADVANCED_TOOLS.find(t => t.id === tool).label} uygulandı${first ? '. Orijinal saklı; istediğinde geri dönebilirsin.' : ''}`, { ms: 2200 });
      s.close();
    } catch (e) {
      toast('Uygulanamadı: ' + (e.message || e), { kind: 'bad' });
    } finally { busy = false; applyBtn.disabled = false; busyTag.classList.add('hidden'); busyTag.textContent = 'Hesaplanıyor…'; }
  }
  async function revert() {
    const Lc = L(); if (!Lc.origAssetId) return;
    const rec = await getAsset(Lc.origAssetId);
    if (!assetCache.has(Lc.origAssetId)) { const { loadAssets } = await import('./assets.js'); await loadAssets([Lc.origAssetId]); }
    ed.patch(layerId, { assetId: Lc.origAssetId, natW: Lc.origNat?.w || rec?.w, natH: Lc.origNat?.h || rec?.h, origAssetId: null, origNat: null, edits: [], altered: false });
    ed.commit?.(); toast('Orijinal fotoğrafa dönüldü'); s.close();
  }

  drawChips(); drawControls();
  const s = sheet({ title: artOnly ? 'Sanat modları' : 'İleri araçlar', cls: 'adv-sheet', full: true, body: h('div', { class: 'adv' }, stage, actions, controls, chips) });
  paint(); soon(0);
  return { close: () => s.close(), get state() { return { tool, opts, result, mask } } };
}

// ——— tam çözünürlükte silme: yalnızca boyanan bölge, kenarı yumuşak dikişle ———
// Fotoğrafın konusunu bul: dokunulan nokta, yoksa insan, yoksa en belirgin nesne, yoksa orta
async function findSubject(c, subj) {
  if (subj?.type === 'tap') return { subj, m: await selectAt(c, subj.nx, subj.ny) };
  const d = await detect(c, { min: 0.4 }).catch(() => []);
  const big = d.filter(o => o.w * o.h > 0.01).sort((a, b) => b.score * Math.sqrt(b.w * b.h) - a.score * Math.sqrt(a.w * a.h));
  const top = big[0];
  if (top && top.name === 'person') return { subj: { type: 'person' }, m: await personMask(c) };
  const nx = top ? top.x + top.w / 2 : 0.5, ny = top ? top.y + top.h / 2 : 0.55;
  return { subj: { type: 'object', nx, ny }, m: await selectAt(c, nx, ny) };
}
function withAlpha(img, alpha) {
  const d = new Uint8ClampedArray(img.data); for (let i = 0; i < alpha.length; i++) d[i * 4 + 3] = Math.min(d[i * 4 + 3], alpha[i]);
  return { width: img.width, height: img.height, data: d };
}
// Tam çözünürlük: önizlemede bulunan konunun çevresine yakından yeniden bakılır, kenarlar daha net çıkar
async function cutoutFull(src, subj, pm, PW, PH, feather) {
  const W = src.width, H = src.height;
  const pa = alphaFromMask(pm, PW, PH, 0);
  let x0 = PW, y0 = PH, x1 = -1, y1 = -1;
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) if (pa[y * PW + x] > 25) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) throw new Error('Konu bulunamadı');
  const padX = (x1 - x0) * 0.08 + 4, padY = (y1 - y0) * 0.08 + 4;
  const rx0 = Math.max(0, x0 - padX) / PW, ry0 = Math.max(0, y0 - padY) / PH, rx1 = Math.min(PW, x1 + padX) / PW, ry1 = Math.min(PH, y1 + padY) / PH;
  const region = { x: rx0, y: ry0, w: rx1 - rx0, h: ry1 - ry0 };
  let m;
  if (subj?.type === 'person') m = await personMask(src, { region });
  else m = await selectAt(src, subj?.nx ?? 0.5, subj?.ny ?? 0.5, { region });
  const alpha = alphaFromMask(m, W, H, feather);
  const x = src.getContext('2d', { willReadFrequently: true }); const id = x.getImageData(0, 0, W, H);
  for (let i = 0; i < alpha.length; i++) id.data[i * 4 + 3] = Math.min(id.data[i * 4 + 3], alpha[i]);
  const out = document.createElement('canvas'); out.width = W; out.height = H; out.getContext('2d').putImageData(id, 0, 0);
  return out;
}

async function eraseFull(src, mask, PW, PH) {
  const W = src.width, H = src.height, sx = W / PW, sy = H / PH;
  let x0 = PW, y0 = PH, x1 = -1, y1 = -1;
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) if (mask[y * PW + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, m = Math.max(12, Math.round(Math.max(bw, bh) * 1.2));
  const rx0 = clamp(x0 - m, 0, PW - 1), ry0 = clamp(y0 - m, 0, PH - 1), rx1 = clamp(x1 + m, 0, PW - 1), ry1 = clamp(y1 + m, 0, PH - 1);
  // tam çözünürlükteki bölge
  const FX = Math.floor(rx0 * sx), FY = Math.floor(ry0 * sy), FW = Math.min(W - FX, Math.ceil((rx1 - rx0 + 1) * sx)), FH = Math.min(H - FY, Math.ceil((ry1 - ry0 + 1) * sy));
  const k = Math.min(1, ERASE_WORK / Math.max(FW, FH));
  const ww = Math.max(8, Math.round(FW * k)), wh = Math.max(8, Math.round(FH * k));
  const work = document.createElement('canvas'); work.width = ww; work.height = wh;
  const wx = work.getContext('2d', { willReadFrequently: true }); wx.imageSmoothingQuality = 'high'; wx.drawImage(src, FX, FY, FW, FH, 0, 0, ww, wh);
  const wm = new Uint8Array(ww * wh);
  for (let y = 0; y < wh; y++) for (let x = 0; x < ww; x++) {
    const px = Math.floor(rx0 + (x + 0.5) / ww * (rx1 - rx0 + 1)), py = Math.floor(ry0 + (y + 0.5) / wh * (ry1 - ry0 + 1));
    if (mask[clamp(py, 0, PH - 1) * PW + clamp(px, 0, PW - 1)]) wm[y * ww + x] = 1;
  }
  const dm = dilate(wm, ww, wh, Math.max(1, Math.round(2 * k * sx)));
  const filled = await runAsync('erase', wx.getImageData(0, 0, ww, wh), { mask: dm });
  // büyütüp maskeyle (yumuşak kenar) aslının üstüne koy
  const fc = toCanvas(filled);
  const mc = document.createElement('canvas'); mc.width = ww; mc.height = wh;
  const mx = mc.getContext('2d'); const mid = mx.createImageData(ww, wh); for (let i = 0; i < dm.length; i++) if (dm[i]) { mid.data[i * 4 + 3] = 255; } mx.putImageData(mid, 0, 0);
  const patch = document.createElement('canvas'); patch.width = FW; patch.height = FH;
  const px = patch.getContext('2d'); px.imageSmoothingQuality = 'high';
  px.drawImage(fc, 0, 0, FW, FH);
  px.globalCompositeOperation = 'destination-in';
  px.filter = `blur(${Math.max(1, Math.round(1.5 / k))}px)`; px.drawImage(mc, 0, 0, FW, FH); px.filter = 'none';
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const ox = out.getContext('2d'); ox.drawImage(src, 0, 0); ox.drawImage(patch, FX, FY);
  return out;
}

function upscale2x(src) {
  const { w: W, h: H } = fitArea(Math.min(6000, src.width * 2), Math.round(src.height * (Math.min(6000, src.width * 2) / src.width)), { maxPx: 12000000 }); // iPhone tuval sınırı
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, W, H);
  const id = x.getImageData(0, 0, W, H); const sh = unsharp(id, 0.55, 1.4);
  id.data.set(sh.data); x.putImageData(id, 0, 0);
  return c;
}
