// Logo stüdyosu: logo başlatıcı (ad + sektör + renkten taslaklar), ikon kütüphanesi,
// eski logoyu vektöre çevirme ve logo kiti (renkli, beyaz, siyah, profil fotoğrafı, filigran).
import { h, btn, toast, sheet, slider, toggle, colorField, field, pickFiles } from './dom.js';
import { createDoc, createTextLayer, createShapeLayer, addLayer } from '../core/doc.js';
import { saveProject } from '../core/store.js';
import { renderToCanvas, renderDoc } from '../core/render.js';
import { fontString } from '../core/text.js';
import { ICONS, ICON_SECTORS, iconsFor, logoDrafts, traceImage, emitPath, solidify, alphaBox } from '../core/vector.js';
import { listClients, getClient, saveClient, DEFAULT_COLORS } from '../core/clients.js';
import { cache as assetCache, importCanvasAsset, assetCanvas, decode, downscale, fullResAssets } from './assets.js';
import { ensureFont } from './fonts.js';
import { shareOrDownload } from './share.js';

const SECTOR_IDS = ICON_SECTORS.map(s => s.id);
const sectorFix = s => SECTOR_IDS.includes(s) ? s : 'genel';

// Tarayıcıda yazı ölçümü (taslakların yazısını kutuya sığdırmak için)
let mctx = null;
const measure = (font, weight, size, t) => {
  if (!mctx) mctx = document.createElement('canvas').getContext('2d');
  mctx.font = fontString({ font, weight, size, italic: false });
  return mctx.measureText(t).width;
};

// Taslak katmanlarını gerçek katmanlara çevirir
export function buildLayers(doc, spec) {
  return spec.layers.map(p => {
    if (p.type === 'text') {
      const { type, ...rest } = p;
      return createTextLayer(doc, { ...rest });
    }
    const { type, kind, ...rest } = p;
    return createShapeLayer(doc, kind, rest);
  });
}
export function draftDoc(spec, name) {
  const doc = createDoc({ w: spec.w, h: spec.h, name, workspace: 'logo', preset: 'logo', bg: '#ffffff' });
  doc.bg.transparent = true;
  for (const L of buildLayers(doc, spec)) addLayer(doc, L);
  return doc;
}

async function loadDraftFonts(drafts) {
  const need = new Set();
  for (const d of drafts) for (const L of d.layers) if (L.type === 'text') need.add(L.font + '|' + L.weight);
  await Promise.all([...need].map(k => { const [f, w] = k.split('|'); return ensureFont(f, +w); }));
}

// ——— Logo başlatıcı ———
export async function openLogoStarter(app, { clientId = null } = {}) {
  const clients = await listClients().catch(() => []);
  const st = { name: '', slogan: '', sector: 'genel', colors: { primary: DEFAULT_COLORS.primary, secondary: DEFAULT_COLORS.secondary, dark: DEFAULT_COLORS.dark }, clientId: null, count: 24, dark: false };
  const useClient = c => {
    st.clientId = c?.id || null;
    if (c) { st.name = c.name; st.sector = sectorFix(c.sector); st.colors = { primary: c.colors.primary, secondary: c.colors.secondary || c.colors.accent, dark: c.colors.dark || DEFAULT_COLORS.dark }; const sl = (c.snippets || []).find(s => /slogan/i.test(s.label) && s.text); if (sl) st.slogan = sl.text; }
    form();
  };
  const grid = h('div', { class: 'tpl-grid logo-grid', id: 'logo-drafts' });
  const formBox = h('div', {});
  const more = btn('Daha fazla taslak', () => { st.count += 24; drawDrafts(); }, { icon: 'plus', id: 'logo-more', cls: 'hidden' });
  const s = sheet({ title: 'Logo başlat', full: true, cls: 'logo-sheet', body: h('div', {}, formBox, grid, more) });

  function form() {
    const nameIn = h('input', { class: 'inp', id: 'logo-name', value: st.name, placeholder: 'Firma adı', oninput: e => { st.name = e.target.value; } });
    const slIn = h('input', { class: 'inp', id: 'logo-slogan', value: st.slogan, placeholder: 'Slogan ya da şehir (isteğe bağlı)', oninput: e => { st.slogan = e.target.value; } });
    const secSel = h('select', { class: 'inp', id: 'logo-sector', onchange: e => { st.sector = e.target.value; } }, ICON_SECTORS.map(x => h('option', { value: x.id, selected: st.sector === x.id }, x.label)));
    formBox.replaceChildren(
      clients.length ? h('div', { class: 'chips', id: 'logo-clients' }, h('span', { class: 'tiny' }, 'Müşteriden al:'), clients.slice(0, 16).map(c => h('button', { type: 'button', class: 'chip' + (st.clientId === c.id ? ' on' : ''), onclick: () => useClient(c) }, h('i', { style: { background: c.colors.primary } }), c.name))) : null,
      field('Firma adı', nameIn), field('Slogan', slIn), field('Sektör', secSel),
      h('div', { class: 'row wrap' },
        colorField('Ana renk', st.colors.primary, v => { st.colors.primary = v; }, v => { st.colors.primary = v; }),
        colorField('İkinci renk', st.colors.secondary, v => { st.colors.secondary = v; }, v => { st.colors.secondary = v; })),
      toggle('Koyu zeminde göster', st.dark, v => { st.dark = v; grid.classList.toggle('dark', v); }),
      h('div', { class: 'row wrap' }, btn('Taslakları göster', () => { st.count = 24; drawDrafts(); }, { icon: 'sparkle', cls: 'primary', id: 'logo-go' }), btn('Boş tuvalle başla', () => blank(), { id: 'logo-blank' })),
      h('p', { class: 'tiny' }, 'Taslaklar yapay zekasız, tasarım kurallarıyla hazırlanır. Birini seçince her parçası (yazı, ikon, şekil) ayrı katman olarak düzenlenebilir; her boyutta net kalır.'));
  }

  async function drawDrafts() {
    const name = st.name.trim();
    if (!name) { toast('Önce firma adını yaz'); document.getElementById('logo-name')?.focus(); return; }
    grid.replaceChildren(h('p', { class: 'tiny' }, 'Taslaklar hazırlanıyor…'));
    const drafts = logoDrafts({ name, slogan: st.slogan.trim(), sector: st.sector, colors: st.colors, measure: () => 0, count: st.count });
    await loadDraftFonts(drafts);
    const real = logoDrafts({ name, slogan: st.slogan.trim(), sector: st.sector, colors: st.colors, measure, count: st.count });
    grid.replaceChildren(...real.map((d, i) => {
      const doc = draftDoc(d, name);
      const cv = renderToCanvas(doc, assetCache, 300, 300);
      return h('button', { type: 'button', class: 'logo-card', id: 'logo-d-' + i, title: 'Bu taslakla başla', onclick: () => pick(d) }, cv);
    }));
    grid.classList.toggle('dark', st.dark);
    more.classList.remove('hidden');
  }

  async function pick(d) {
    const name = st.name.trim() + ' · logo';
    const doc = draftDoc(d, name);
    if (st.clientId) doc.clientId = st.clientId;
    await saveProject(doc);
    s.close();
    await app.openEditor(doc);
    toast('Logo hazır. Yazıya dokunup değiştir; Logo stüdyosundan ikon ekleyip logo kitini çıkarabilirsin.', { ms: 3600 });
  }
  async function blank() {
    const doc = createDoc({ w: 2000, h: 2000, name: (st.name.trim() || 'Logo') + ' · logo', workspace: 'logo', preset: 'logo', bg: '#ffffff' });
    doc.bg.transparent = true; if (st.clientId) doc.clientId = st.clientId;
    await saveProject(doc); s.close(); await app.openEditor(doc);
  }
  form();
  if (clientId) { const c = clients.find(x => x.id === clientId); if (c) useClient(c); }
  return s;
}

// ——— İkon kütüphanesi ———
function iconThumb(ic, color = '#e6e6e6', size = 64) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size * 2;
  const x = cv.getContext('2d'); x.translate(size, size); x.beginPath(); emitPath(x, ic.d, size * 1.7, size * 1.7, [100, 100]); x.fillStyle = color; x.fill();
  return cv;
}
async function brandColor(doc, role = 'primary') {
  try { const c = doc.clientId ? await getClient(doc.clientId) : null; if (c?.colors?.[role]) return c.colors[role]; } catch {}
  return role === 'primary' ? '#e8a33d' : '#1f3a5f';
}
export async function addIconLayer(ed, ic, color) {
  const doc = ed.doc, s = Math.round(Math.min(doc.w, doc.h) * 0.3);
  const L = createShapeLayer(doc, 'path', { name: 'İkon: ' + ic.label, d: ic.d, vb: [100, 100], w: s, h: s, fill: { on: true, type: 'solid', color, color2: color, angle: 90 }, stroke: { on: false, color, width: Math.max(2, Math.round(s * 0.02)) } });
  addLayer(doc, L); ed.select?.(L.id); ed.commit?.();
  return L;
}
export async function openIconPicker(ed) {
  let sector = sectorFix((await getClient(ed.doc.clientId).catch(() => null))?.sector || 'genel');
  const color = await brandColor(ed.doc);
  const grid = h('div', { class: 'icon-grid', id: 'icon-grid' });
  const tabs = h('div', { class: 'chips' });
  const draw = () => {
    tabs.replaceChildren(...ICON_SECTORS.map(x => h('button', { type: 'button', class: 'chip' + (x.id === sector ? ' on' : ''), id: 'icon-sec-' + x.id, onclick: () => { sector = x.id; draw(); } }, x.label)));
    grid.replaceChildren(...iconsFor(sector).map(ic => h('button', { type: 'button', class: 'icon-cell' + (ic.s.includes(sector) ? '' : ' other'), id: 'icon-' + ic.id, title: ic.label, onclick: () => { s.close(); addIconLayer(ed, ic, color); toast(ic.label + ' eklendi. Rengini Ayarlar › Dolgu’dan değiştir.'); } }, iconThumb(ic), h('small', {}, ic.label))));
  };
  const s = sheet({ title: 'İkon ekle', cls: 'ed-sheet', body: h('div', {}, tabs, grid, h('p', { class: 'tiny' }, `${ICONS.length} ikon, hepsi bu uygulama için çizildi: lisans derdi yok, her boyutta net.`)) });
  draw();
  return s;
}

// ——— Eski logoyu vektöre çevirme ———
const TRACE_MAX = 900;
export async function openVectorize(ed, { file = null } = {}) {
  let src = null; // { canvas, name }
  const sel = ed.selected?.();
  const st = { colors: 2, smooth: 50, detail: 55, removeBg: true, hideSrc: true, result: null };
  const prev = h('canvas', { class: 'vec-preview', id: 'vec-preview', width: 600, height: 600 });
  const info = h('div', { class: 'tiny', id: 'vec-info' });
  const srcRow = h('div', { class: 'row wrap' });
  const run = () => {
    if (!src) return;
    const x = src.canvas.getContext('2d', { willReadFrequently: true });
    const img = x.getImageData(0, 0, src.canvas.width, src.canvas.height);
    const t = performance.now();
    st.result = traceImage(img, { colors: st.colors, smooth: st.smooth / 100, detail: st.detail, removeBg: st.removeBg });
    drawPreview();
    const pts = st.result.layers.reduce((a, l) => a + (l.d.match(/[LQC]/g) || []).length, 0);
    info.textContent = st.result.layers.length ? `${st.result.layers.length} renk, ${pts} nokta · ${Math.round(performance.now() - t)} ms` : 'Bir şey bulunamadı. Renk sayısını artır ya da zemini silmeyi kapat.';
  };
  const drawPreview = () => {
    const r = st.result, x = prev.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, prev.width, prev.height);
    if (!r) return;
    const k = Math.min(prev.width / r.w, prev.height / r.h) * 0.92, w = r.w * k, hh = r.h * k;
    x.translate(prev.width / 2, prev.height / 2);
    for (const l of r.layers) { x.beginPath(); emitPath(x, l.d, w, hh, [r.w, r.h]); x.fillStyle = l.color; x.fill(); }
  };
  const setSrc = (canvas, name) => {
    const k = Math.min(1, TRACE_MAX / Math.max(canvas.width, canvas.height));
    const c = k < 1 ? downscale(canvas, canvas.width, canvas.height, TRACE_MAX) : canvas;
    src = { canvas: c, name };
    srcRow.replaceChildren(h('span', { class: 'tiny grow' }, 'Kaynak: ' + name), btn('Başka dosya', () => pickFile(), { cls: 'sm', id: 'vec-file' }));
    run();
  };
  const pickFile = async (f) => {
    if (!f) [f] = await pickFiles({ accept: 'image/*' });
    if (!f) return;
    try { const d = await decode(f, { maxSide: 1600 }); const c = downscale(d.img, d.w, d.h, 1600); d.img.close?.(); if (d.url) URL.revokeObjectURL(d.url); setSrc(c, f.name); } catch (e) { toast(e.message || 'Dosya açılamadı', { kind: 'bad' }); }
  };
  const add = () => {
    const r = st.result; if (!r || !r.layers.length) return toast('Önce bir logo seç');
    const doc = ed.doc, k = Math.min(doc.w * 0.8 / r.w, doc.h * 0.8 / r.h), w = Math.round(r.w * k), hh = Math.round(r.h * k);
    const cx = sel && (sel.type === 'image' || sel.type === 'logo') ? sel.x : doc.w / 2, cy = sel && (sel.type === 'image' || sel.type === 'logo') ? sel.y : doc.h / 2;
    const ww = sel && st.fromSel ? Math.abs(sel.w) : w, hw = sel && st.fromSel ? Math.abs(sel.h) : hh;
    let last = null;
    r.layers.forEach((l, i) => {
      // ince aynı renk kenar: renkler arasında saç teli boşluk kalmasın
      const seam = Math.max(0.6, (ww / r.w) * 0.7);
      const L = createShapeLayer(doc, 'path', { name: `Vektör ${i + 1} (${l.color})`, d: l.d, vb: [r.w, r.h], x: cx, y: cy, w: ww, h: hw, rot: st.fromSel ? sel.rot || 0 : 0, fill: { on: true, type: 'solid', color: l.color, color2: l.color, angle: 90 }, stroke: { on: true, color: l.color, width: +seam.toFixed(2) } });
      addLayer(doc, L); last = L;
    });
    if (st.fromSel && st.hideSrc) { const o = doc.layers.find(x => x.id === sel.id); if (o) o.visible = false; }
    ed.select?.(last?.id); ed.commit?.();
    s.close();
    toast(`${r.layers.length} renkli vektör katman eklendi. Her rengi Ayarlar › Dolgu’dan değiştirebilirsin.`, { ms: 3200 });
  };
  const s = sheet({ title: 'Logoyu vektöre çevir', cls: 'ed-sheet', full: true, body: h('div', {},
    srcRow, prev, info,
    slider({ label: 'Renk sayısı', value: st.colors, min: 1, max: 8, onInput: v => { st.colors = v; }, onChange: v => { st.colors = v; run(); } }),
    slider({ label: 'Yumuşaklık', value: st.smooth, min: 0, max: 100, unit: '%', onInput: v => { st.smooth = v; }, onChange: v => { st.smooth = v; run(); } }),
    slider({ label: 'Ayrıntı', value: st.detail, min: 0, max: 100, unit: '%', onInput: v => { st.detail = v; }, onChange: v => { st.detail = v; run(); } }),
    toggle('Düz zemini sil', st.removeBg, v => { st.removeBg = v; run(); }),
    sel && (sel.type === 'image' || sel.type === 'logo') && sel.assetId ? toggle('Eski logoyu gizle', st.hideSrc, v => { st.hideSrc = v; }) : null,
    h('div', { class: 'row' }, btn('Tuvale ekle', add, { icon: 'check', cls: 'primary', id: 'vec-add' })),
    h('p', { class: 'tiny' }, 'Bulanık, küçük ya da fotoğrafı çekilmiş logolar da düzelir: renkleri sadeleştirir, kenarları pürüzsüz eğrilere çevirir. Sonuç her boyutta net basılır.')) });
  if (file) await pickFile(file);
  else if (sel && (sel.type === 'image' || sel.type === 'logo') && sel.assetId) {
    st.fromSel = true;
    const c = await assetCanvas(sel.assetId, 1600).catch(() => null);
    if (c) {
      const cr = sel.crop || { x: 0, y: 0, w: 1, h: 1 };
      if (cr.w < 1 || cr.h < 1 || cr.x > 0 || cr.y > 0) { const o = document.createElement('canvas'); o.width = Math.max(1, Math.round(c.width * cr.w)); o.height = Math.max(1, Math.round(c.height * cr.h)); o.getContext('2d').drawImage(c, c.width * cr.x, c.height * cr.y, o.width, o.height, 0, 0, o.width, o.height); setSrc(o, sel.name || 'Seçili logo'); }
      else setSrc(c, sel.name || 'Seçili logo');
    } else srcRow.replaceChildren(btn('Logo dosyası seç', () => pickFile(), { cls: 'primary', id: 'vec-file' }));
  } else srcRow.replaceChildren(h('span', { class: 'tiny grow' }, 'Eski logonun fotoğrafını ya da dosyasını seç.'), btn('Logo dosyası seç', () => pickFile(), { cls: 'primary', id: 'vec-file' }));
  return { sheet: s, state: st, run, setSrc };
}

// ——— Logo kiti ———
const KIT_SIDE = 2000;
function canvasFrom(img) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').putImageData(img instanceof ImageData ? img : new ImageData(img.data, img.width, img.height), 0, 0); return c; }
async function renderTight(doc, filter = null) {
  const scale = KIT_SIDE / Math.max(doc.w, doc.h);
  const assets = await fullResAssets(doc, scale).catch(() => assetCache);
  const W = Math.round(doc.w * scale), H = Math.round(doc.h * scale);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.setTransform(scale, 0, 0, scale, 0, 0);
  renderDoc(x, { ...doc, bg: { ...doc.bg, transparent: true }, layers: filter ? doc.layers.filter(filter) : doc.layers }, assets);
  x.setTransform(1, 0, 0, 1, 0, 0);
  const img = x.getImageData(0, 0, W, H), b = alphaBox(img);
  if (!b) return null;
  const pad = Math.round(Math.max(b.w, b.h) * 0.04), bx = Math.max(0, b.x - pad), by = Math.max(0, b.y - pad), bw = Math.min(W - bx, b.w + pad * 2), bh = Math.min(H - by, b.h + pad * 2);
  const o = document.createElement('canvas'); o.width = bw; o.height = bh; o.getContext('2d').drawImage(c, bx, by, bw, bh, 0, 0, bw, bh);
  return o;
}
const solidCanvas = (cv, color, a = 1) => canvasFrom(solidify(cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, cv.width, cv.height), color, a));
function squareOn(cv, bg, size = 1080, fill = 0.7) {
  const o = document.createElement('canvas'); o.width = o.height = size;
  const x = o.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, size, size);
  const k = Math.min(size * fill / cv.width, size * fill / cv.height);
  x.imageSmoothingQuality = 'high'; x.drawImage(cv, (size - cv.width * k) / 2, (size - cv.height * k) / 2, cv.width * k, cv.height * k);
  return o;
}
const blobOf = (cv) => new Promise(r => cv.toBlob(r, 'image/png'));
// Logonun en baskın dolgu rengi (profil fotoğrafının zemini için)
function mainColor(doc) {
  const cnt = new Map();
  for (const L of doc.layers) { if (!L.visible) continue; const c = L.fill?.color; if (!c || /^#(f{3}|f{6})$/i.test(c)) continue; const a = (L.w * L.h) * (L.type === 'text' ? 0.3 : 1); cnt.set(c, (cnt.get(c) || 0) + a); }
  return [...cnt.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || '#1f3a5f';
}

export async function buildKit(doc) {
  const color = await renderTight(doc);
  if (!color) return null;
  const isIcon = L => /^İkon/.test(L.name || '');
  const iconOnly = doc.layers.some(isIcon) && doc.layers.some(L => !isIcon(L) && L.visible) ? await renderTight(doc, L => isIcon(L) || /^(Rozet|Amblem|Çerçeve|Halka|Dış halka)/.test(L.name || '')) : null;
  const client = doc.clientId ? await getClient(doc.clientId).catch(() => null) : null;
  const bg = client?.colors?.primary || mainColor(doc);
  // tek renkliler: rozetin içindeki zıt renkli ikon/harfler kaybolmasın diye oyularak çizilir
  const { pngAt } = await import('./vexportui.js');
  const mono = async (c, f) => (await pngAt(doc, color.width, { filter: f, recolor: c }).catch(() => null)) || solidCanvas(color, c);
  const white = await mono('#ffffff'), black = await mono('#111111');
  const iconWhite = iconOnly ? ((await pngAt(doc, iconOnly.width, { filter: L => isIcon(L) || /^(Rozet|Amblem|Çerçeve|Halka|Dış halka)/.test(L.name || ''), recolor: '#ffffff' }).catch(() => null)) || solidCanvas(iconOnly, '#ffffff')) : null;
  const items = [
    { id: 'color', label: 'Renkli', file: 'logo-renkli.png', cv: color },
    { id: 'white', label: 'Beyaz', file: 'logo-beyaz.png', cv: white, dark: true },
    { id: 'black', label: 'Siyah', file: 'logo-siyah.png', cv: black },
    { id: 'profile', label: 'Profil fotoğrafı', file: 'profil-1080.png', cv: squareOn(iconOnly ? iconWhite : white, bg, 1080, iconOnly ? 0.56 : 0.72) },
    { id: 'profile-light', label: 'Profil (açık)', file: 'profil-acik-1080.png', cv: squareOn(iconOnly || color, '#ffffff', 1080, iconOnly ? 0.56 : 0.72) },
    { id: 'watermark', label: 'Filigran', file: 'filigran.png', cv: solidCanvas(white, '#ffffff', 0.35), dark: true },
  ];
  if (iconOnly) items.push({ id: 'icon', label: 'Sadece ikon', file: 'logo-ikon.png', cv: iconOnly });
  return { items, bg, client };
}

export async function openLogoKit(ed) {
  const doc = ed.doc;
  toast('Logo kiti hazırlanıyor…', { ms: 1200 });
  const kit = await buildKit(doc);
  if (!kit) return toast('Tuvalde logo yok', { kind: 'bad' });
  const clients = await listClients().catch(() => []);
  let target = kit.client?.id || doc.clientId || null;
  const grid = h('div', { class: 'tpl-grid kit-grid', id: 'kit-grid' }, kit.items.map(it => {
    const prev = document.createElement('canvas'); const k = Math.min(260 / it.cv.width, 200 / it.cv.height, 1);
    prev.width = Math.max(1, Math.round(it.cv.width * k)); prev.height = Math.max(1, Math.round(it.cv.height * k));
    prev.getContext('2d').drawImage(it.cv, 0, 0, prev.width, prev.height);
    return h('figure', { class: 'kit-item' + (it.dark ? ' dark' : ''), id: 'kit-' + it.id }, prev, h('figcaption', { class: 'tiny' }, `${it.label} · ${it.cv.width}×${it.cv.height}`));
  }));
  const share = async () => {
    const files = await Promise.all(kit.items.map(async it => new File([await blobOf(it.cv)], it.file, { type: 'image/png' })));
    await shareOrDownload(files, { title: 'Logo kiti', text: 'Logo kiti' });
  };
  const zipAll = async () => {
    const b = document.getElementById('kit-zip'); if (b) b.disabled = true;
    try {
      const m = await import('./vexportui.js');
      toast('Paket hazırlanıyor…', { ms: 1500 });
      const r = await m.logoPackage(doc);
      const nm = (doc.name || 'logo').toLocaleLowerCase('tr-TR').replace(/[^a-z0-9ğüşıöç]+/g, '-').replace(/^-|-$/g, '') || 'logo';
      await shareOrDownload([new File([r.zip], `${nm}-logo-paketi.zip`, { type: 'application/zip' })], { title: 'Logo paketi', text: 'Logo paketi' });
      if (r.notes.length) toast(r.notes.map(m.noteText).join(' '), { ms: 3600 });
    } catch (e) { console.error(e); toast('Paket hazırlanamadı: ' + (e.message || e), { kind: 'bad' }); }
    finally { if (b) b.disabled = false; }
  };
  const sel = h('select', { class: 'inp', id: 'kit-client', onchange: e => { target = e.target.value || null; } }, h('option', { value: '' }, 'Müşteri seç'), clients.map(c => h('option', { value: c.id, selected: c.id === target }, c.name)));
  const save = async () => {
    if (!target) return toast('Önce müşteriyi seç');
    const c = await getClient(target); if (!c) return toast('Müşteri bulunamadı', { kind: 'bad' });
    const put = async (it, avg) => { const a = await importCanvasAsset(it.cv, { name: it.file }); return { assetId: a.id, w: a.w, h: a.h, avg }; };
    const byId = id => kit.items.find(i => i.id === id);
    c.logos = { ...c.logos, color: await put(byId('color'), mainColor(doc)), white: await put(byId('white'), '#ffffff'), black: await put(byId('black'), '#111111') };
    if (!c.logos.original) c.logos.original = c.logos.color;
    await saveClient(c);
    if (!doc.clientId) { doc.clientId = c.id; ed.commit?.(); }
    toast(`${c.name} kartına kaydedildi: renkli, beyaz ve siyah logo. Şablonlar artık bu logoyu kullanır.`, { ms: 3400 });
  };
  return sheet({ title: 'Logo kiti', cls: 'ed-sheet', full: true, body: h('div', {}, grid,
    h('div', { class: 'row wrap' }, btn('Hepsini kaydet / paylaş', share, { icon: 'share', cls: 'primary', id: 'kit-share' }),
      btn('Tam paket (PDF, SVG, EPS, PNG)', zipAll, { icon: 'download', id: 'kit-zip' })),
    h('div', { class: 'tiny' }, 'Tam paket tek ZIP dosyasıdır: renkli, beyaz ve siyah logo; matbaa ve tabelacı için PDF, EPS ve SVG; her boyutta saydam PNG.'),
    h('h4', {}, 'Müşteri kartına kaydet'),
    h('div', { class: 'row wrap' }, sel, btn('Karta kaydet', save, { icon: 'check', id: 'kit-save' })),
    h('p', { class: 'tiny' }, 'Saydam PNG’ler sıkı kırpılır. Profil fotoğrafı Instagram için 1080×1080; ikon katmanların adı “İkon” ile başlıyorsa sadece ikonla da hazırlanır.')) });
}

// ——— Logo stüdyosu menüsü (editörde) ———
export function openLogoStudio(app, ed) {
  const tile = (id, ic, label, small, fn) => h('button', { class: 'tile', type: 'button', id, onclick: () => { s.close(); fn(); } }, h('b', {}, label), h('small', {}, small));
  const s = sheet({ title: 'Logo stüdyosu', cls: 'ed-sheet', body: h('div', { class: 'grid' },
    tile('ls-icon', 'shape', 'İkon ekle', 'Sektöre göre hazır ikonlar', () => openIconPicker(ed)),
    tile('ls-vector', 'pen', 'Vektöre çevir', 'Eski ya da bulanık logoyu netleştir', () => openVectorize(ed)),
    tile('ls-kit', 'logo', 'Logo kiti çıkar', 'Renkli, beyaz, siyah, profil, filigran', () => openLogoKit(ed)),
    tile('ls-export', 'download', 'PDF / SVG / EPS', 'Matbaa ve tabelacı için vektör dosya', () => import('./vexportui.js').then(m => m.openVectorExport(ed))),
    tile('ls-mock', 'image', 'Maketler', 'Tabela, duvar, tişört, kupa, profil', () => import('./mockups.js').then(m => m.openMockups(ed))),
    tile('ls-pen', 'pen', 'Kalem', 'Noktalarla kendi şeklini çiz', () => import('./vectortools.js').then(m => m.openPen(ed))),
    tile('ls-combine', 'shape', 'Şekilleri birleştir', 'Birleştir, çıkar, kesiştir, ayır', () => import('./vectortools.js').then(m => m.openCombine(ed))),
    tile('ls-outline', 'text', 'Yazıyı şekle çevir', 'Harfleri tek tek düzenlemek için', () => import('./vectortools.js').then(m => m.textToShape(ed))),
    tile('ls-new', 'sparkle', 'Yeni taslaklar', 'Ad ve sektörden logo fikirleri', () => openLogoStarter(app, { clientId: ed.doc.clientId }))) });
  return s;
}

// Seçili logonun / görselin düz zeminini sil (harf içleri dahil, rozet içindeki beyaz korunur). Geri alınabilir.
export async function removeLayerBg(api) {
  const L = api.selected();
  if (!L || !(L.type === 'logo' || L.type === 'image') || !L.assetId) return toast('Önce logoya ya da görsele dokun');
  const [{ removeLogoBackground }, { hasTransparency }] = await Promise.all([import('../core/logomatte.js'), import('../core/brand.js')]);
  const cv = await assetCanvas(L.assetId, 2400); if (!cv) return toast('Görsel açılamadı', { kind: 'bad' });
  const x = cv.getContext('2d', { willReadFrequently: true });
  const img = x.getImageData(0, 0, cv.width, cv.height);
  if (hasTransparency(img)) return toast('Bu görselin arka planı zaten saydam');
  const r = removeLogoBackground(img);
  if (!r.ok) {
    if (L.type === 'image') return toast('Zemin düz değil. Fotoğraflarda İleri › Arka planı kaldır daha iyi sonuç verir.', { ms: 4200, action: { label: 'Aç', fn: () => import('./commands.js').then(m => m.runCommand('remove-bg')) } });
    return toast('Logonun zemini düz değil, otomatik silinemedi. Logoyu beyaz ya da düz renkli zeminle yükle.', { kind: 'bad', ms: 4200 });
  }
  x.putImageData(img, 0, 0);
  const a = await importCanvasAsset(cv, { name: (L.name || 'logo') + '-saydam.png', kind: L.type === 'logo' ? 'logo' : 'photo' });
  api.patch(L.id, { assetId: a.id, natW: a.w, natH: a.h });
  toast(`Arka plan silindi${r.holes ? `; harflerin içindeki ${r.holes} boşluk da saydam oldu` : ''}`, { ms: 2600, action: { label: 'Geri al', fn: () => api.undo() } });
  return r;
}
