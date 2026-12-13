// Hava stüdyosu ekranı: fotoğrafın havasını tek dokunuşla değiştir (açık, parçalı bulutlu, kapalı, gün batımı,
// mavi saat, sisli, yağmurlu, karlı). Bulut türü, miktarı, boyu ve yeri; güneşin yeri; sis, yağmur, kar katmanları.
// Bulutları önizlemede parmakla sürükleyerek kaydırırsın. Her zaman fotoğrafın aslından yeniden hesaplanır,
// ayarlar katmanda saklanır: sonradan tekrar açılıp değiştirilebilir ya da eski haline dönülür.
import { h, btn, toast, sheet, slider, segmented } from './dom.js';
import { WEATHERS, CLOUDS, weatherDefaults } from '../core/weather.js';
import { runAsync } from './advanced.js';
import { cache as assetCache, assetCanvas, importCanvasAsset, downscale, loadAssets } from './assets.js';
import { getAsset } from '../core/store.js';

const PREVIEW = 900, FULL_CAP = 3200;
const getData = c => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
function toCanvas(img) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); const id = x.createImageData(img.width, img.height); id.data.set(img.data); x.putImageData(id, 0, 0);
  return c;
}

export async function openWeather(ed, layerId) {
  const L0 = ed.doc.layers.find(l => l.id === layerId);
  if (!L0 || L0.type !== 'image') { toast('Önce bir fotoğraf seç'); return; }
  const srcId = L0.weather?.srcAssetId || L0.assetId;
  if (!assetCache.has(srcId)) await loadAssets([srcId]).catch(() => {});
  const a = assetCache.get(srcId);
  if (!a || !a.img) { toast('Fotoğrafın aslı bulunamadı', { kind: 'bad' }); return; }
  const srcC = downscale(a.img, a.w, a.h, PREVIEW); const src = getData(srcC);
  const PW = src.width, PH = src.height, unit = Math.max(PW, PH) / 1000;
  const o = { ...weatherDefaults(L0.weather?.o?.preset || 'partly'), ...(L0.weather?.o || {}) };
  let result = null, before = false, busy = false, timer = 0, running = false, again = false;

  const pv = h('canvas', { class: 'adv-canvas', id: 'weather-canvas', width: PW, height: PH });
  const ov = h('canvas', { class: 'adv-overlay', id: 'weather-overlay', width: PW, height: PH, style: 'cursor:grab' });
  const tag = h('span', { class: 'dv-tag hidden' }, 'Önce');
  const busyTag = h('span', { class: 'adv-busy hidden' }, 'Hesaplanıyor…');
  const stage = h('div', { class: 'adv-stage' }, pv, ov, tag, busyTag);
  const warn = h('div', { class: 'tiny warn hidden', id: 'weather-nosky' }, 'Bu fotoğrafta gökyüzü bulamadım; yalnızca sis, yağmur, kar ve ışık değişir.');

  const paint = () => {
    const x = pv.getContext('2d');
    x.drawImage(before || !result ? srcC : toCanvas(result), 0, 0);
    tag.classList.toggle('hidden', !before);
  };
  async function render() {
    if (running) { again = true; return; }
    running = true; busyTag.classList.remove('hidden');
    try {
      do { again = false; result = await runAsync('weather', src, { ...o }); } while (again);
      warn.classList.toggle('hidden', result.note !== 'nosky');
      paint();
    } catch (e) { toast('Hava değiştirilemedi: ' + (e.message || e), { kind: 'bad' }); }
    finally { running = false; busyTag.classList.add('hidden'); }
  }
  const soon = (ms = 180) => { clearTimeout(timer); timer = setTimeout(render, ms); };

  // bulutları parmakla kaydır
  let drag = null;
  ov.addEventListener('pointerdown', e => { ov.setPointerCapture(e.pointerId); const r = ov.getBoundingClientRect(); drag = { x: e.clientX, y: e.clientY, sx: PW / r.width, sy: PH / r.height, mx: o.moveX, my: o.moveY }; ov.style.cursor = 'grabbing'; });
  ov.addEventListener('pointermove', e => {
    if (!drag) return;
    const sz = Math.pow(2, (o.size - 50) / 35);
    o.moveX = drag.mx - ((e.clientX - drag.x) * drag.sx / unit) / sz / 6;
    o.moveY = drag.my - ((e.clientY - drag.y) * drag.sy / unit) / sz / 4;
    soon(60);
  });
  const end = () => { if (drag) { drag = null; ov.style.cursor = 'grab'; soon(0); } };
  ['pointerup', 'pointercancel'].forEach(ev => ov.addEventListener(ev, end));

  const S = (label, key, min = 0, max = 100, unit = '%') => slider({ label, value: Math.round(o[key]), min, max, unit, onInput: v => { o[key] = v; soon(); }, onChange: v => { o[key] = v; soon(0); } });
  const box = h('div', { class: 'col', id: 'weather-controls' });
  function drawControls() {
    box.replaceChildren(
      h('b', {}, 'Hava'),
      segmented(WEATHERS.map(w => ({ value: w.id, label: w.label })), o.preset, v => {
        // yeni havanın kendi bulut, güneş ve katman ayarları gelir; senin kaydırdığın yer, boy ve güç kalır
        const keep = { amount: o.amount, match: o.match, size: o.size, moveX: o.moveX, moveY: o.moveY, seed: o.seed };
        Object.assign(o, weatherDefaults(v), keep); drawControls(); soon(0);
      }, { cls: 'weather-presets wrap' }),
      S('Güç', 'amount'),
      h('b', {}, 'Bulutlar'),
      segmented(CLOUDS.map(c => ({ value: c.id, label: c.label, title: c.hint })), o.cloud, v => { o.cloud = v; soon(0); }, { cls: 'weather-clouds wrap' }),
      S('Bulut miktarı', 'cover'),
      S('Bulut boyu', 'size'),
      h('div', { class: 'btnrow' },
        btn('Bulutları değiştir', () => { o.seed = 1 + Math.floor(Math.random() * 9999); soon(0); }, { icon: 'shuffle', cls: 'sm', id: 'weather-seed' }),
        btn('Yerine koy', () => { o.moveX = 0; o.moveY = 0; soon(0); }, { cls: 'sm ghost', id: 'weather-center' })),
      h('div', { class: 'tiny' }, 'Bulutları kaydırmak için fotoğrafın üstünde parmağını sürükle.'),
      h('b', {}, 'Güneş ve ışık'),
      S('Güneşin yeri (soldan sağa)', 'sunX'),
      S('Güneşin yüksekliği', 'sunY'),
      S('Güneş parlaması', 'sunGlow'),
      S('Işığı havaya uydur', 'match'),
      S('Camlarda gök yansıması', 'reflect'),
      h('div', { class: 'tiny' }, '"Işığı havaya uydur" binanın ve çevrenin rengini yeni havaya göre ayarlar: gün batımında sıcak, kapalı havada yumuşak ve gölgesiz.'),
      h('b', {}, 'Sis, yağmur, kar'),
      S('Sis', 'fog'),
      S('Yağmur', 'rain'),
      S('Islak zemin', 'wet'),
      S('Kar yağışı', 'snow'),
      S('Yerde kar', 'ground'));
  }

  const holdBtn = btn('Önce', () => {}, { icon: 'eye', cls: 'sm', id: 'weather-before' });
  holdBtn.addEventListener('pointerdown', () => { before = true; paint(); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => holdBtn.addEventListener(ev, () => { if (before) { before = false; paint(); } }));
  const applyBtn = btn('Uygula', () => apply(), { icon: 'check', cls: 'primary', id: 'weather-apply' });
  const backBtn = L0.weather ? btn('Eski havaya dön', () => revert(), { icon: 'restore', cls: 'sm ghost', id: 'weather-revert' }) : null;

  async function apply() {
    if (busy) return;
    busy = true; applyBtn.disabled = true; busyTag.textContent = 'Tam çözünürlükte hesaplanıyor…'; busyTag.classList.remove('hidden');
    try {
      const Lc = ed.doc.layers.find(l => l.id === layerId); const rec = await getAsset(srcId);
      const full = await assetCanvas(srcId, FULL_CAP); if (!full) throw new Error('Fotoğrafın aslı bulunamadı');
      const res = await runAsync('weather', getData(full), { ...o });
      const name = (rec?.name || 'foto').replace(/\.[^.]+$/, '').replace(/-hava$/, '') + '-hava.jpg';
      const na = await importCanvasAsset(toCanvas(res), { name, kind: 'photo', type: 'image/jpeg', quality: 0.95, meta: { from: srcId, tool: 'weather' } });
      ed.patch(layerId, {
        assetId: na.id, natW: na.w, natH: na.h,
        origAssetId: Lc.origAssetId || srcId, origNat: Lc.origNat || { w: a.w, h: a.h },
        weather: { srcAssetId: srcId, o: { ...o } },
        edits: [...(Lc.edits || []).filter(e => e.tool !== 'weather'), { tool: 'weather', at: Date.now() }],
        altered: true,
      });
      ed.commit?.(); ed.refresh?.();
      toast('Yeni hava uygulandı. Tekrar açıp değiştirebilirsin.', { ms: 2400 }); s.close();
    } catch (e) { toast('Uygulanamadı: ' + (e.message || e), { kind: 'bad' }); }
    finally { busy = false; applyBtn.disabled = false; busyTag.classList.add('hidden'); busyTag.textContent = 'Hesaplanıyor…'; }
  }
  async function revert() {
    const Lc = ed.doc.layers.find(l => l.id === layerId); if (!Lc.weather) return;
    const edits = (Lc.edits || []).filter(e => e.tool !== 'weather');
    const backToOrig = srcId === Lc.origAssetId;
    ed.patch(layerId, { assetId: srcId, natW: a.w, natH: a.h, weather: null, edits, ...(backToOrig ? { origAssetId: null, origNat: null, altered: false, edits: [] } : {}) });
    ed.commit?.(); ed.refresh?.(); toast('Eski havaya dönüldü'); s.close();
  }

  drawControls();
  const body = h('div', { class: 'adv weather' }, stage,
    h('div', { class: 'btnrow adv-actions' }, holdBtn, backBtn, applyBtn),
    h('div', { class: 'col adv-controls' },
      h('div', { class: 'hint' }, 'Bir hava seç; bulutları, güneşi ve sis, yağmur, kar katmanlarını istediğin gibi ayarla. "Önce"ye basılı tutunca aslını görürsün.'),
      warn, box,
      h('div', { class: 'tiny warn' }, 'Bu fotoğraftaki gerçeği değiştirir. Dışa aktarmada "Temsili görseldir" yazısını eklemeyi hatırlatırım.')));
  const s = sheet({ title: 'Hava stüdyosu', cls: 'adv-sheet', full: true, body });
  paint(); render();
  return { close: () => s.close(), get state() { return { o, result } } };
}
