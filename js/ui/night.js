// Gece stüdyosu ekranı: gündüz fotoğrafını tek tuşla geceye çevir, pencereleri bul, her ışığı tek tek yak/söndür.
// Her zaman gündüz aslından yeniden hesaplanır: ayarlar ve ışıklar katmanda saklanır, sonradan tekrar açılıp değiştirilebilir.
import { h, btn, toast, sheet, slider, toggle, colorField, segmented } from './dom.js';
import { NIGHT_DEFAULTS, LIGHT_KINDS, kindOf, makeLight, suggestLights, addLights, applyLit, setTemp, WINDOW_STYLES } from '../core/night.js';
import { windowAt, glassMask, maskToB64 } from '../core/windows.js';
import { runAsync } from './advanced.js';
import { cache as assetCache, assetCanvas, importCanvasAsset, downscale, loadAssets } from './assets.js';
import { getAsset } from '../core/store.js';
import { clamp } from '../core/util.js';
import { aiReady, checkAI, shapeAt } from '../core/ai.js';
import { windowMask } from '../core/night.js';

const PREVIEW = 900, FULL_CAP = 3200;
const getData = c => c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
function toCanvas(img) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); const id = x.createImageData(img.width, img.height); id.data.set(img.data); x.putImageData(id, 0, 0);
  return c;
}

export async function openNight(ed, layerId) {
  const L0 = ed.doc.layers.find(l => l.id === layerId);
  if (!L0 || L0.type !== 'image') { toast('Önce bir fotoğraf seç'); return; }
  // gündüz aslı: daha önce gece yapıldıysa onun kaynağı
  const srcId = L0.night?.srcAssetId || L0.assetId;
  if (!assetCache.has(srcId)) await loadAssets([srcId]).catch(() => {});
  const a = assetCache.get(srcId);
  if (!a || !a.img) { toast('Fotoğrafın aslı bulunamadı', { kind: 'bad' }); return; }
  const dayC = downscale(a.img, a.w, a.h, PREVIEW); const day = getData(dayC);
  const PW = day.width, PH = day.height;
  const grade = { ...NIGHT_DEFAULTS, ...(L0.night?.grade || {}) };
  let lights = (L0.night?.lights || []).map(l => ({ ...l }));
  let nightBase = null, kind = 'window', sel = null, before = false, busy = false, gtimer = 0;

  const pv = h('canvas', { class: 'adv-canvas', id: 'night-canvas', width: PW, height: PH });
  const ov = h('canvas', { class: 'adv-overlay', id: 'night-overlay', width: PW, height: PH });
  const tag = h('span', { class: 'dv-tag hidden' }, 'Gündüz');
  const busyTag = h('span', { class: 'adv-busy hidden' }, 'Hesaplanıyor…');
  const stage = h('div', { class: 'adv-stage' }, pv, ov, tag, busyTag);

  const paint = () => {
    const x = pv.getContext('2d');
    if (before || !nightBase) x.drawImage(dayC, 0, 0);
    else x.drawImage(toCanvas(addLights(nightBase, day, lights, grade)), 0, 0);
    tag.classList.toggle('hidden', !before);
    const o = ov.getContext('2d'); o.clearRect(0, 0, PW, PH);
    if (before) return;
    for (const l of lights) {
      const on = l.id === sel; o.lineWidth = on ? 2.5 : 1.2; o.strokeStyle = on ? '#4da3ff' : l.on ? 'rgba(255,220,150,.75)' : 'rgba(255,255,255,.45)';
      o.setLineDash(l.on ? [] : [4, 3]);
      if (l.kind === 'window') {
        const rx = (l.x - l.w / 2) * PW, ry = (l.y - l.h / 2) * PH, rw = l.w * PW, rh = l.h * PH;
        const mc = l.m && shapeCanvas(l, on);
        if (mc) { o.globalAlpha = on ? 0.28 : 0.16; o.drawImage(mc, rx, ry, rw, rh); o.globalAlpha = 1; if (on) o.strokeRect(rx, ry, rw, rh); }
        else o.strokeRect(rx, ry, rw, rh);
      }
      else { o.beginPath(); o.arc(l.x * PW, l.y * PH, on ? 11 : 8, 0, Math.PI * 2); o.stroke(); }
    }
    o.setLineDash([]);
  };
  // modelle bulunan pencere şeklini üstte renkli göster
  const shapeCache = new Map();
  function shapeCanvas(l, on) {
    const key = l.m.b64.length + ':' + l.m.b64.slice(0, 40) + ':' + l.m.b64.slice(-40) + (on ? 1 : 0);
    let c = shapeCache.get(key); if (c) return c;
    const dm = windowMask(l); if (!dm) return null;
    c = document.createElement('canvas'); c.width = dm.w; c.height = dm.h;
    const x = c.getContext('2d'), id = x.createImageData(dm.w, dm.h), [r, g, b] = on ? [77, 163, 255] : [255, 210, 140];
    for (let i = 0; i < dm.v.length; i++) { id.data[i * 4] = r; id.data[i * 4 + 1] = g; id.data[i * 4 + 2] = b; id.data[i * 4 + 3] = dm.v[i]; }
    x.putImageData(id, 0, 0); shapeCache.set(key, c); return c;
  }
  // dokunulan pencerenin gerçek şeklini tanıma modeliyle bul
  async function fitShape(l) {
    if (!aiReady()) return false;
    try {
      const p = await shapeAt(dayC, l.x, l.y, { W: PW, H: PH });
      if (!p || !lights.includes(l)) return false;
      Object.assign(l, { x: p.box.x, y: p.box.y, w: p.box.w * 1.02, h: p.box.h * 1.02, m: p.m });
      return true;
    } catch (e) { console.warn('pencere şekli', e); return false; }
  }
  // modelsiz: dokunulan pencereyi renkten büyütüp kenarlara oturt, kayıtları (çıtaları) çıkar
  function localFit(l, x, y) {
    try {
      const r = windowAt(day, x, y); if (!r) return false;
      Object.assign(l, { x: r.x, y: r.y, w: r.w, h: r.h, glass: r.glass });
      const box = { x0: Math.round((r.x - r.w / 2) * PW), y0: Math.round((r.y - r.h / 2) * PH), x1: Math.round((r.x + r.w / 2) * PW) - 1, y1: Math.round((r.y + r.h / 2) * PH) - 1 };
      l.m = maskToB64(glassMask(day, box));
      return true;
    } catch (e) { console.warn('pencere oturtma', e); return false; }
  }
  async function regrade() {
    clearTimeout(gtimer); busy = true; busyTag.classList.remove('hidden');
    try { nightBase = await runAsync('nightgrade', day, grade); }
    catch (e) { toast('Gece hesaplanamadı: ' + (e.message || e), { kind: 'bad' }); }
    busy = false; busyTag.classList.add('hidden'); paint();
  }
  const soon = (ms = 200) => { clearTimeout(gtimer); gtimer = setTimeout(regrade, ms); };

  // ——— dokun: ışık seç ya da yeni ışık ekle ———
  const posOf = e => { const r = ov.getBoundingClientRect(); return [((e.clientX ?? 0) - r.left) / (r.width || PW), ((e.clientY ?? 0) - r.top) / (r.height || PH)]; };
  const hitTest = (x, y) => {
    for (let i = lights.length - 1; i >= 0; i--) {
      const l = lights[i];
      if (l.kind === 'window' ? Math.abs(x - l.x) <= l.w / 2 + 0.01 && Math.abs(y - l.y) <= l.h / 2 + 0.01 : Math.hypot((x - l.x) * PW, (y - l.y) * PH) < 16) return l;
    }
    return null;
  };
  let drag = null;
  ov.addEventListener('pointerdown', e => {
    if (before) return;
    const [x, y] = posOf(e); const hit = hitTest(x, y);
    if (hit) { sel = hit.id; drag = { id: hit.id, dx: x - hit.x, dy: y - hit.y, moved: false }; ov.setPointerCapture?.(e.pointerId); }
    else {
      const l = makeLight(kind, clamp(x, 0, 1), clamp(y, 0, 1)); lights.push(l); sel = l.id;
      if (l.kind === 'window') { setTemp(l, grade.temp); localFit(l, x, y); }
      if (l.kind === 'window' && aiReady()) { busyTag.textContent = 'Pencere şekli bulunuyor…'; busyTag.classList.remove('hidden');
        fitShape(l).then(ok => { busyTag.classList.add('hidden'); busyTag.textContent = 'Hesaplanıyor…'; if (ok) { drawList(); paint(); } }); }
    }
    drawList(); paint();
  });
  ov.addEventListener('pointermove', e => {
    if (!drag) return; const [x, y] = posOf(e); const l = lights.find(q => q.id === drag.id); if (!l) return;
    l.x = clamp(x - drag.dx, 0, 1); l.y = clamp(y - drag.dy, 0, 1); drag.moved = true; paint();
  });
  const endDrag = () => {
    if (!drag) return;
    const l = lights.find(q => q.id === drag.id);
    if (l && !drag.moved) { l.on = !l.on; drawList(); } // dokununca yak/söndür
    drag = null; paint();
  };
  ov.addEventListener('pointerup', endDrag); ov.addEventListener('pointercancel', endDrag);

  // ——— kontroller ———
  const kinds = h('div', { class: 'chips', id: 'night-kinds' });
  const drawKinds = () => kinds.replaceChildren(...LIGHT_KINDS.map(k => h('button', { type: 'button', class: 'chip' + (k.id === kind ? ' on' : ''), id: 'night-k-' + k.id, title: k.hint, onclick: () => { kind = k.id; drawKinds(); toast(`${k.label}: fotoğrafta yakmak istediğin yere dokun`, { ms: 1500 }); } }, k.label)));
  const list = h('div', { class: 'col night-list', id: 'night-lights' });
  function drawList() {
    const rows = lights.map((l, i) => {
      const k = kindOf(l.kind), open = l.id === sel;
      const row = h('div', { class: 'night-row' + (open ? ' open' : ''), 'data-light': l.id },
        h('div', { class: 'row' },
          h('button', { type: 'button', class: 'lbl linkish', onclick: () => { sel = open ? null : l.id; drawList(); paint(); } }, `${k.label} ${i + 1}`),
          toggle('', l.on, v => { l.on = v; paint(); }),
          btn('', () => { lights = lights.filter(q => q.id !== l.id); if (sel === l.id) sel = null; drawList(); paint(); }, { icon: 'trash', cls: 'sm ghost', title: 'Işığı kaldır' })));
      if (open) row.append(
        slider({ label: 'Parlaklık', value: l.intensity, min: 0, max: 100, unit: '%', onInput: v => { l.intensity = v; paint(); } }),
        slider({ label: 'Yayılma', value: l.size, min: 0, max: 100, unit: '%', onInput: v => { l.size = v; paint(); } }),
        l.kind === 'window' ? slider({ label: 'Genişlik', value: Math.round(l.w * 100), min: 1, max: 60, unit: '%', onInput: v => { l.w = v / 100; paint(); } }) : null,
        l.kind === 'window' ? slider({ label: 'Yükseklik', value: Math.round(l.h * 100), min: 1, max: 60, unit: '%', onInput: v => { l.h = v / 100; paint(); } }) : null,
        l.kind === 'window' ? slider({ label: 'Sıcaklık', value: l.temp || grade.temp, min: 2200, max: 6500, step: 100, unit: 'K', onInput: v => { setTemp(l, v); paint(); }, onChange: () => drawList() }) : null,
        l.kind === 'window' ? h('div', { class: 'tiny' }, 'İçerisi:') : null,
        l.kind === 'window' ? segmented(WINDOW_STYLES.map(st => ({ value: st.id, label: st.label })), l.style || 'auto', v => { l.style = v; paint(); }, { cls: 'night-style' }) : null,
        colorField('Işık rengi', l.color, v => { l.color = v; paint(); }, v => { l.color = v; paint(); }),
        l.kind === 'window' ? h('div', { class: 'btnrow' },
          aiReady() ? btn(l.m ? 'Şekli yeniden bul' : 'Şeklini bul', async () => { const ok = await fitShape(l); toast(ok ? 'Pencerenin şekli bulundu' : 'Şekil bulunamadı, dikdörtgen kaldı', { ms: 1600 }); drawList(); paint(); }, { icon: 'wand', cls: 'sm', id: 'night-fit' }) : null,
          l.m ? btn('Dikdörtgen yap', () => { delete l.m; drawList(); paint(); }, { cls: 'sm ghost', id: 'night-rect' }) : null) : null);
      return row;
    });
    const on = lights.filter(l => l.on).length;
    list.replaceChildren(
      h('div', { class: 'row' }, h('b', {}, `Işıklar (${on}/${lights.length} yanıyor)`),
        btn('Hepsini yak', () => { lights.forEach(l => l.on = true); drawList(); paint(); }, { cls: 'sm', id: 'night-all-on' }),
        btn('Söndür', () => { lights.forEach(l => l.on = false); drawList(); paint(); }, { cls: 'sm', id: 'night-all-off' })),
      ...(rows.length ? rows : [h('div', { class: 'tiny' }, '"Pencereleri bul"a dokun ya da aşağıdan ışık türünü seçip fotoğrafta yakmak istediğin yere dokun.')]));
  }
  const findBtn = btn('Pencereleri bul', async () => {
    if (busy) return;
    const found = suggestLights(day, { lit: grade.lit, temp: grade.temp }).filter(n => !lights.some(l => l.kind === 'window' && Math.abs(l.x - n.x) < 0.02 && Math.abs(l.y - n.y) < 0.02));
    lights.push(...found); drawList(); paint();
    // tanıma modeli varsa her pencerenin gerçek şeklini çıkar (kemer, çerçeve, yamuk açı)
    let shaped = 0;
    if (found.length && aiReady()) {
      busy = true; busyTag.classList.remove('hidden');
      for (let i = 0; i < found.length; i++) {
        const l = found[i], before = { x: l.x, y: l.y, w: l.w, h: l.h };
        busyTag.textContent = `Pencere şekilleri: ${i + 1}/${found.length}`;
        if (await fitShape(l)) {
          const r = (l.w * l.h) / (before.w * before.h), off = Math.abs(l.x - before.x) < before.w * 0.6 && Math.abs(l.y - before.y) < before.h * 0.6;
          if (r > 0.35 && r < 2.6 && off) shaped++; else { Object.assign(l, before); delete l.m; } // model başka bir şeyi seçtiyse dikdörtgen kalsın
          paint();
        }
      }
      busy = false; busyTag.classList.add('hidden'); busyTag.textContent = 'Hesaplanıyor…'; drawList(); paint();
    }
    toast(found.length ? `${found.length} pencere bulundu ve yakıldı${shaped ? `, ${shaped} tanesinin tam şekli çıkarıldı` : ''}. Yanlış olanlara dokunup söndürebilirsin.` : 'Yeni pencere bulunamadı; pencerelere dokunarak kendin ekleyebilirsin.', { ms: 2800 });
  }, { icon: 'wand', cls: 'sm', id: 'night-find' });
  const aiHint = h('div', { class: 'tiny', id: 'night-ai-hint' });
  checkAI().then(st => { aiHint.textContent = st.base ? 'Tanıma modeli hazır: dokunduğun pencere tam şekliyle yanar.' : 'Dokunduğun pencere kenarlarına oturur. Tanıma modeli inince kemerli ve yamuk pencereler de tam şekliyle seçilir.'; }).catch(() => {});

  const gradeBox = h('div', { class: 'col' },
    slider({ label: 'Gece', value: grade.strength, min: 0, max: 100, unit: '%', onInput: v => { grade.strength = v; soon(); }, onChange: v => { grade.strength = v; soon(0); } }),
    slider({ label: 'Gökyüzü', value: grade.sky, min: 0, max: 100, unit: '%', onInput: v => { grade.sky = v; soon(); }, onChange: v => { grade.sky = v; soon(0); } }),
    slider({ label: 'Akşam tonu', value: grade.dusk, min: 0, max: 100, unit: '%', onInput: v => { grade.dusk = v; soon(); }, onChange: v => { grade.dusk = v; soon(0); } }),
    slider({ label: 'Yıldız', value: grade.stars, min: 0, max: 100, unit: '%', onInput: v => { grade.stars = v; soon(); }, onChange: v => { grade.stars = v; soon(0); } }),
    slider({ label: 'Işık taşması', value: grade.glow, min: 0, max: 100, unit: '%', onInput: v => { grade.glow = v; paint(); } }));

  const winBox = h('div', { class: 'col', id: 'night-winbox' },
    h('b', {}, 'Pencere ışıkları'),
    slider({ label: 'Yanan pencere oranı', value: grade.lit, min: 0, max: 100, unit: '%', onInput: v => { grade.lit = v; applyLit(lights, v); paint(); }, onChange: () => drawList() }),
    slider({ label: 'Işık sıcaklığı', value: grade.temp, min: 2200, max: 6500, step: 100, unit: 'K', onInput: v => { grade.temp = v; lights.forEach(l => l.kind === 'window' && setTemp(l, v)); paint(); }, onChange: () => drawList() }),
    slider({ label: 'Çeşitlilik', value: grade.variety, min: 0, max: 100, unit: '%', onInput: v => { grade.variety = v; paint(); } }),
    slider({ label: 'Perde ve jaluzi', value: grade.curtains, min: 0, max: 100, unit: '%', onInput: v => { grade.curtains = v; paint(); } }),
    h('div', { class: 'tiny' }, 'Düşük sıcaklık (2700 K) ev lambası gibi sarı, yüksek sıcaklık (5000 K üstü) ofis ışığı gibi beyazdır.'));

  const holdBtn = btn('Gündüz', () => {}, { icon: 'eye', cls: 'sm', id: 'night-before' });
  holdBtn.addEventListener('pointerdown', () => { before = true; paint(); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => holdBtn.addEventListener(ev, () => { if (before) { before = false; paint(); } }));
  const applyBtn = btn('Uygula', () => apply(), { icon: 'check', cls: 'primary', id: 'night-apply' });
  const backBtn = L0.night ? btn('Gündüze dön', () => revert(), { icon: 'restore', cls: 'sm ghost', id: 'night-revert' }) : null;

  async function apply() {
    if (busy) return;
    busy = true; applyBtn.disabled = true; busyTag.textContent = 'Tam çözünürlükte hesaplanıyor…'; busyTag.classList.remove('hidden');
    try {
      const Lc = ed.doc.layers.find(l => l.id === layerId); const rec = await getAsset(srcId);
      const src = await assetCanvas(srcId, FULL_CAP); if (!src) throw new Error('Fotoğrafın aslı bulunamadı');
      const res = await runAsync('night', getData(src), { grade, lights });
      const name = (rec?.name || 'foto').replace(/\.[^.]+$/, '').replace(/-gece$/, '') + '-gece.jpg';
      const na = await importCanvasAsset(toCanvas(res), { name, kind: 'photo', type: 'image/jpeg', quality: 0.95, meta: { from: srcId, tool: 'night' } });
      ed.patch(layerId, {
        assetId: na.id, natW: na.w, natH: na.h,
        origAssetId: Lc.origAssetId || srcId, origNat: Lc.origNat || { w: a.w, h: a.h },
        night: { srcAssetId: srcId, grade: { ...grade }, lights: lights.map(l => ({ ...l })) },
        edits: [...(Lc.edits || []).filter(e => e.tool !== 'night'), { tool: 'night', at: Date.now() }],
        altered: true,
      });
      ed.commit?.(); ed.refresh?.();
      toast('Gece hali uygulandı. Tekrar açıp ışıkları değiştirebilirsin.', { ms: 2400 }); s.close();
    } catch (e) { toast('Uygulanamadı: ' + (e.message || e), { kind: 'bad' }); }
    finally { busy = false; applyBtn.disabled = false; busyTag.classList.add('hidden'); busyTag.textContent = 'Hesaplanıyor…'; }
  }
  async function revert() {
    const Lc = ed.doc.layers.find(l => l.id === layerId); if (!Lc.night) return;
    const edits = (Lc.edits || []).filter(e => e.tool !== 'night');
    const backToOrig = srcId === Lc.origAssetId;
    ed.patch(layerId, { assetId: srcId, natW: a.w, natH: a.h, night: null, edits, ...(backToOrig ? { origAssetId: null, origNat: null, altered: false, edits: [] } : {}) });
    ed.commit?.(); ed.refresh?.(); toast('Gündüz haline dönüldü'); s.close();
  }

  drawKinds(); drawList();
  const body = h('div', { class: 'adv night' }, stage,
    h('div', { class: 'btnrow adv-actions' }, holdBtn, backBtn, applyBtn),
    h('div', { class: 'col adv-controls' },
      h('div', { class: 'hint' }, 'Gündüz fotoğrafını geceye çevirir. Işığa dokununca yanar ya da söner, sürükleyince yeri değişir.'),
      gradeBox, h('div', { class: 'btnrow' }, findBtn), winBox, aiHint, h('div', { class: 'tiny' }, 'Yeni ışık türü (seçip fotoğrafa dokun):'), kinds, list,
      h('div', { class: 'tiny warn' }, 'Bu fotoğraftaki gerçeği değiştirir. Dışa aktarmada "Temsili görseldir" yazısını eklemeyi hatırlatırım.')));
  const s = sheet({ title: 'Gece stüdyosu', cls: 'adv-sheet', full: true, body });
  paint(); regrade();
  return { close: () => s.close(), get state() { return { grade, lights, nightBase } } };
}
