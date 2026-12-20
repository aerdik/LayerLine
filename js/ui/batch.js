// Toplu akıllı düzenleme: 20 fotoğrafı tek tuşla, her birini kendi ihtiyacına göre düzeltir.
// Neyin düzeltileceğini kullanıcı seçer; seri eşitleme, atmosfer paketi, kayıtlı ön ayar, önce/sonra ızgarası,
// tek tek ince ayar ve hepsini tam kalitede dışa aktarma.
import { h, btn, iconBtn, toast, toggle, slider, pickFiles, icon, confirmBox } from './dom.js';
import { registerCommands } from './commands.js';
import { AUTO_PARTS, analyze, seriesMatch, normAdjust } from '../core/develop.js';
import { allPacks } from '../core/luts.js';
import { developImage } from '../core/devcache.js';
import { importImage, loadAssets, cache as assetCache, assetCanvas } from './assets.js';
import { getAsset, kv } from '../core/store.js';
import { openDevelop, compactAdjust, autoParts, autoFor, listPresets, loadCustomLuts } from './develop.js';
import { shareOrDownload } from './share.js';
import { safeFileName } from '../core/util.js';
import { coverScore, quietCorner, LABEL_COLORS, nextColor, setStars, filterItems, cullCounts, applyFlag } from '../core/cull.js';
import { listClients } from '../core/clients.js';
import { EXPORT_DEFAULTS, WM_POSITIONS } from '../core/exportcore.js';
import { drawWatermark } from './watermark.js';

const SESSION = 'batchSession';
export async function loadSession() { return (await kv.get(SESSION)) || { items: [], opts: {} }; }
async function saveSession(s) { await kv.set(SESSION, { items: s.items.map(i => ({ assetId: i.assetId, adjust: i.adjust || {}, skip: !!i.skip, name: i.name || '', stars: i.stars || 0, color: i.color || '', flag: i.flag || '' })), opts: s.opts, filter: s.filter }); }

// Bütün dizi için otomatik ayarları hesapla (UI'dan bağımsız; test edilebilir)
export function computeBatch(items, imgs, opts) {
  const parts = opts.parts;
  const base = items.map((it, k) => {
    const im = imgs[k];
    let a = autoFor(im.img, im.w, im.h, parts, {});
    if (opts.preset) a = { ...a, ...opts.preset };
    if (opts.lut) a.lut = { id: opts.lut, strength: opts.lutStrength ?? 80 };
    return normAdjust(a);
  });
  if (!opts.match || items.length < 2) return base.map(compactAdjust);
  // seri eşitleme: otomatik düzeltilmiş hallerin renk ve ışığını birbirine yaklaştır
  const stats = base.map((a, k) => { const c = developImage(imgs[k].img, imgs[k].w, imgs[k].h, { ...a, lut: null, sharpen: 0, noise: 0 }, 260); return analyze(c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height)); });
  const matched = seriesMatch(base.map((a, k) => ({ stats: stats[k], adjust: a })), (opts.matchStrength ?? 70) / 100);
  return matched.map(compactAdjust);
}

export async function openBatch(app, { assetIds = null } = {}) {
  app.editor = null;
  await loadCustomLuts();
  const S = await loadSession();
  S.opts = { parts: await autoParts(), match: true, matchStrength: 70, lut: '', lutStrength: 80, presetId: '', size: 'orig', logo: false, logoClient: '', logoSize: 14, logoOpacity: 90, ...S.opts };
  S.opts.wm = { ...EXPORT_DEFAULTS.watermark, pos: 'br', size: 0.18, opacity: 0.5, ...(S.opts.wm || {}) };
  const clients = (await listClients().catch(() => [])).filter(c => ['white', 'black', 'color', 'original'].some(k => c.logos?.[k]?.assetId));
  if (assetIds && assetIds.length) {
    // Karttan seçilenler yeni bir toplu iş başlatır; aynı fotoğrafın önceki ayarı korunur
    const prev = new Map(S.items.map(i => [i.assetId, i]));
    S.items = assetIds.map(id => prev.get(id) || { assetId: id, adjust: {}, skip: false });
  }
  await loadAssets(S.items.map(i => i.assetId));
  S.items = S.items.filter(i => assetCache.has(i.assetId));
  const presets = await listPresets();
  let showBefore = false, busy = false;

  const grid = h('div', { class: 'bt-grid', id: 'bt-grid' });
  // Elle eleme: süzgeç (kabul / ret / yıldız / renk / ad)
  S.filter = { flag: 'all', minStars: 0, color: '', q: '', ...(S.filter || {}) };
  const F = S.filter;
  const cullBar = h('div', { class: 'cull-bar', id: 'bt-cull' });
  const searchInp = h('input', { class: 'inp cull-q', id: 'bt-q', type: 'search', placeholder: 'Adına göre ara', value: F.q, oninput: () => { F.q = searchInp.value; saveSession(S); drawGrid(); } });
  function drawCullBar() {
    const c = cullCounts(S.items);
    const chip = (id, label, n) => h('button', { class: 'chip' + (F.flag === id ? ' on' : ''), id: 'bt-f-' + id, onclick: () => { F.flag = id; saveSession(S); drawGrid(); } }, `${label} ${n}`);
    const starSel = h('select', { class: 'inp cull-stars', id: 'bt-minstars', onchange: () => { F.minStars = +starSel.value; saveSession(S); drawGrid(); } },
      [0, 1, 2, 3, 4, 5].map(n => h('option', { value: n, selected: F.minStars === n }, n ? '★'.repeat(n) + ' ve üstü' : 'Her yıldız')));
    const dots = LABEL_COLORS.map(col => h('button', { class: 'cull-dot' + (F.color === col.id ? ' on' : ''), id: 'bt-fc-' + col.id, title: col.label + ' etiketliler', style: { background: col.hex }, onclick: () => { F.color = F.color === col.id ? '' : col.id; saveSession(S); drawGrid(); } }, c.colors[col.id] ? String(c.colors[col.id]) : ''));
    cullBar.replaceChildren(...[
      h('div', { class: 'chips' }, chip('all', 'Hepsi', c.all), chip('pick', 'Seçilen', c.pick), chip('reject', 'Reddedilen', c.reject), chip('none', 'İşaretsiz', c.none)),
      h('div', { class: 'cull-row' }, starSel, h('div', { class: 'cull-dots' }, dots), searchInp),
      c.reject ? btn(`Reddedilenleri kaldır (${c.reject})`, async () => {
        if (!(await confirmBox('Reddedilenleri kaldır', `${c.reject} fotoğraf listeden çıkarılsın mı? Fotoğrafların kendisi silinmez.`, { ok: 'Kaldır' }))) return;
        S.items = S.items.filter(i => i.flag !== 'reject'); await saveSession(S); drawGrid();
      }, { icon: 'trash', cls: 'sm ghost', id: 'bt-drop-rejects' }) : null,
      h('div', { class: 'tiny' }, 'Yıldız ver, renkle işaretle, kabul ya da ret et. Reddedilenler dizide yer almaz.')].filter(Boolean));
  }
  const countEl = h('span', { class: 'badge' });
  const thumbs = new Map();
  function thumbFor(it, before) {
    const a = assetCache.get(it.assetId);
    const key = it.assetId + (before ? '|0' : '|' + JSON.stringify(it.adjust || {}));
    if (!thumbs.has(key)) { const c = developImage(a.img, a.w, a.h, before ? {} : it.adjust || {}, 420); thumbs.set(key, c.toDataURL('image/jpeg', 0.82)); }
    return thumbs.get(key);
  }
  // Kapak önerisi: düzenlenmiş küçük önizlemeden puan (net, dengeli, renkli)
  const scores = new Map();
  function scoreOf(it) {
    const key = it.assetId + JSON.stringify(it.adjust || {});
    if (!scores.has(key)) {
      const a = assetCache.get(it.assetId); const c = developImage(a.img, a.w, a.h, it.adjust || {}, 240);
      const t = document.createElement('canvas'); t.width = c.width; t.height = c.height; const x = t.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0);
      try { scores.set(key, coverScore(x.getImageData(0, 0, t.width, t.height))); } catch { scores.set(key, 0); }
    }
    return scores.get(key);
  }
  function coverIndex() {
    const act = S.items.map((it, k) => [it, k]).filter(([it]) => !it.skip);
    if (act.length < 2) return -1;
    let best = -1, bs = -1; for (const [it, k] of act) { const sc = scoreOf(it); if (sc > bs) { bs = sc; best = k; } }
    return best;
  }
  function drawGrid() {
    const cover = coverIndex();
    countEl.textContent = `${S.items.filter(i => !i.skip).length}/${S.items.length}`;
    drawCullBar();
    if (!S.items.length) { grid.replaceChildren(h('div', { class: 'empty', style: { gridColumn: '1/-1' } }, 'Fotoğraf ekle. 20 fotoğrafı tek tuşla, her birini kendine göre düzelteceğim.')); return; }
    const shown = filterItems(S.items, F);
    if (!shown.length) { grid.replaceChildren(h('div', { class: 'empty', style: { gridColumn: '1/-1' } }, 'Bu süzgece uyan fotoğraf yok.', h('br'), btn('Süzgeci temizle', () => { Object.assign(F, { flag: 'all', minStars: 0, color: '', q: '' }); searchInp.value = ''; saveSession(S); drawGrid(); }, { cls: 'sm', id: 'bt-f-clear' }))); return; }
    grid.replaceChildren(...shown.map(k => {
      const it = S.items[k];
      const img = h('img', { src: thumbFor(it, showBefore), alt: '' });
      const hold = v => () => { img.src = thumbFor(it, v || showBefore); };
      img.addEventListener('pointerdown', hold(true)); ['pointerup', 'pointerleave', 'pointercancel'].forEach(e => img.addEventListener(e, hold(false)));
      return h('div', { class: 'bt-card' + (it.skip ? ' skip' : ''), id: 'bt-card-' + k },
        h('div', { class: 'bt-img' }, img, it.skip ? h('span', { class: 'bt-tag' }, it.flag === 'reject' ? 'Reddedildi' : 'Dışarıda') : k === cover ? h('span', { class: 'bt-tag cover', title: 'En net, dengeli ve renkli kare' }, k === 0 ? 'Kapak' : 'Kapak önerisi') : null),
        h('div', { class: 'bt-cull' },
          h('div', { class: 'bt-stars', role: 'group', 'aria-label': 'Yıldız' }, [1, 2, 3, 4, 5].map(n => h('button', { class: 'bt-star' + ((it.stars || 0) >= n ? ' on' : ''), id: `bt-star-${k}-${n}`, 'aria-label': n + ' yıldız', onclick: () => { it.stars = setStars(it.stars || 0, n); saveSession(S); drawGrid(); } }, '★'))),
          h('button', { class: 'bt-color', id: 'bt-color-' + k, title: 'Renk etiketi', style: { background: (LABEL_COLORS.find(x => x.id === it.color) || {}).hex || 'transparent' }, onclick: () => { it.color = nextColor(it.color || ''); saveSession(S); drawGrid(); } }),
          h('button', { class: 'bt-flag pick' + (it.flag === 'pick' ? ' on' : ''), id: 'bt-pick-' + k, title: 'Kabul', onclick: () => { applyFlag(it, 'pick'); saveSession(S); drawGrid(); } }, '✓'),
          h('button', { class: 'bt-flag reject' + (it.flag === 'reject' ? ' on' : ''), id: 'bt-reject-' + k, title: 'Ret', onclick: () => { applyFlag(it, 'reject'); saveSession(S); drawGrid(); } }, '✕')),
        h('div', { class: 'bt-act' },
          iconBtn('sun', 'Tek başına ince ayar', () => tune(k), 'sm'),
          iconBtn(it.skip ? 'eye' : 'eyeoff', it.skip ? 'Diziye geri al' : 'Diziden çıkar', () => { it.skip = !it.skip; if (!it.skip && it.flag === 'reject') it.flag = ''; saveSession(S); drawGrid(); }, 'sm'),
          k === cover && k > 0 ? iconBtn('up', 'Başa al (kapak yap)', () => { const [x] = S.items.splice(k, 1); S.items.unshift(x); saveSession(S); drawGrid(); toast('Kapak başa alındı; dışa aktarmada ilk sırada olur', { ms: 1600 }); }, 'sm cover-up') : null,
          iconBtn('trash', 'Listeden kaldır', () => { S.items.splice(k, 1); saveSession(S); drawGrid(); }, 'sm')));
    }));
  }
  // Tek fotoğrafı düzenleme ekranında aç (editörsüz küçük bir bağlantı)
  function tune(k) {
    const it = S.items[k];
    const L = { id: 'bt' + k, type: 'image', assetId: it.assetId, crop: { x: 0, y: 0, w: 1, h: 1 }, adjust: it.adjust || {} };
    const ed = { doc: { layers: [L] }, patch: (id, p) => { Object.assign(L, p); it.adjust = L.adjust; saveSession(S); }, draw: () => drawGrid() };
    openDevelop(ed, L.id);
  }

  async function addPhotos() {
    const files = await pickFiles({ accept: 'image/*', multiple: true });
    if (!files || !files.length) return;
    toast(`${files.length} fotoğraf alınıyor…`, { ms: 1500 });
    for (const f of files) { try { const r = await importImage(f); S.items.push({ assetId: r.id, adjust: {}, skip: false, name: f.name }); } catch (e) { toast(`${f.name} açılamadı`, { kind: 'bad' }); } }
    await saveSession(S); drawGrid();
  }

  async function runAll() {
    if (busy) return; const act = S.items.filter(i => !i.skip);
    if (!act.length) { toast('Önce fotoğraf ekle'); return; }
    busy = true; runBtn.disabled = true; runBtn.querySelector('span') && (runBtn.querySelector('span').textContent = 'Düzenleniyor…');
    await new Promise(r => setTimeout(r, 30));
    const preset = presets.find(p => p.id === S.opts.presetId);
    const res = computeBatch(act, act.map(i => assetCache.get(i.assetId)), { ...S.opts, preset: preset ? preset.adjust : null });
    act.forEach((it, k) => { it.adjust = res[k]; });
    busy = false; runBtn.disabled = false; runBtn.querySelector('span') && (runBtn.querySelector('span').textContent = 'Hepsini düzenle');
    await saveSession(S); drawGrid();
    toast(`${act.length} fotoğraf düzenlendi. Basılı tutunca önceki hali görünür.`, { ms: 2600 });
  }

  // Toplu logo: her fotoğrafta en sakin köşeyi bulur, zemine göre beyaz ya da siyah logoyu seçer
  async function stampLogo(src, client) {
    const t = document.createElement('canvas'); const k = 160 / Math.max(src.width, src.height);
    t.width = Math.max(2, Math.round(src.width * k)); t.height = Math.max(2, Math.round(src.height * k));
    const tx = t.getContext('2d', { willReadFrequently: true }); tx.drawImage(src, 0, 0, t.width, t.height);
    const q = quietCorner(tx.getImageData(0, 0, t.width, t.height));
    const L = client.logos; const pick = q.bright > 0.6 ? (L.black || L.color || L.original) : (L.white || L.color || L.original) || L.black;
    if (!pick || !pick.assetId) return src;
    const logo = await assetCanvas(pick.assetId, 2048); if (!logo) return src;
    const out = document.createElement('canvas'); out.width = src.width; out.height = src.height;
    const o = out.getContext('2d'); o.drawImage(src, 0, 0);
    const lw = Math.round(src.width * S.opts.logoSize / 100), lh = Math.round(lw * logo.height / logo.width);
    const m = Math.round(Math.min(src.width, src.height) * 0.04);
    const x = q.corner[1] === 'l' ? m : src.width - lw - m, y = q.corner[0] === 't' ? m : src.height - lh - m;
    o.globalAlpha = S.opts.logoOpacity / 100; o.drawImage(logo, x, y, lw, lh);
    return out;
  }
  // Toplu filigran: hepsine aynı yazı ya da logo, aynı yer ve görünürlük
  const wmOn = () => S.opts.wm.on && (S.opts.wm.kind !== 'logo' || !!wmLogoId());
  const wmLogoId = () => { const c = clients.find(c => c.id === S.opts.wm.client) || clients[0]; const L = c?.logos || {}; return (L.white || L.color || L.original || L.black)?.assetId || null; };
  async function stampWm(src) {
    const out = document.createElement('canvas'); out.width = src.width; out.height = src.height;
    const o = out.getContext('2d'); o.drawImage(src, 0, 0);
    const wm = { ...S.opts.wm, assetId: S.opts.wm.kind === 'logo' ? wmLogoId() : null };
    await drawWatermark(o, 0, 0, out.width, out.height, wm);
    return out;
  }
  let logoClient = null;
  async function exportAll() {
    const act = S.items.filter(i => !i.skip);
    if (!act.length) return;
    logoClient = S.opts.logo ? clients.find(c => c.id === S.opts.logoClient) || clients[0] || null : null;
    if (S.opts.logo && !logoClient) toast('Logosu yüklü müşteri kartı yok; logosuz aktarılıyor', { kind: 'bad' });
    const maxSide = { orig: 8192, '2048': 2048, '1440': 1440 }[S.opts.size] || 8192;
    toast(`${act.length} fotoğraf hazırlanıyor…`, { ms: 2000 });
    const files = [];
    for (let k = 0; k < act.length; k++) {
      const it = act[k];
      const rec = await getAsset(it.assetId);
      const src = await assetCanvas(it.assetId, maxSide);
      if (!src) continue;
      let out = developImage(src, src.width, src.height, it.adjust || {});
      if (S.opts.logo && logoClient) out = await stampLogo(out, logoClient);
      if (wmOn()) out = await stampWm(out);
      const blob = await new Promise(r => out.toBlob(r, 'image/jpeg', 0.92));
      const base = safeFileName((rec && rec.name ? rec.name.replace(/\.[^.]+$/, '') : 'foto') + '-duzenli');
      files.push(new File([blob], `${base}_${String(k + 1).padStart(2, '0')}.jpg`, { type: 'image/jpeg' }));
    }
    if (S.opts.wm.on && !wmOn()) toast('Filigran için müşteri kartında logo yok; filigransız aktarıldı', { kind: 'bad' });
    await shareOrDownload(files, { title: 'Düzenlenen fotoğraflar' });
  }

  // ——— Seçenekler ———
  const partsBox = h('div', { class: 'col', id: 'bt-parts' }, AUTO_PARTS.map(p => toggle(p.label, S.opts.parts[p.id], v => { S.opts.parts[p.id] = v; kv.set('autoParts', S.opts.parts); saveSession(S); })));
  const lutSel = h('select', { class: 'inp', id: 'bt-lut', onchange: () => { S.opts.lut = lutSel.value; saveSession(S); } }, h('option', { value: '' }, 'Atmosfer paketi yok'), allPacks().map(p => h('option', { value: p.id, selected: S.opts.lut === p.id }, p.label)));
  const presetSel = h('select', { class: 'inp', id: 'bt-preset', onchange: () => { S.opts.presetId = presetSel.value; saveSession(S); } }, h('option', { value: '' }, presets.length ? 'Kayıtlı ön ayar yok' : 'Henüz kayıtlı ön ayarın yok'), presets.map(p => h('option', { value: p.id, selected: S.opts.presetId === p.id }, p.name)));
  const sizeSel = h('select', { class: 'inp', id: 'bt-size', onchange: () => { S.opts.size = sizeSel.value; saveSession(S); } },
    [['orig', 'Orijinal boyut'], ['2048', 'Uzun kenar 2048 px'], ['1440', 'Uzun kenar 1440 px']].map(([v, l]) => h('option', { value: v, selected: S.opts.size === v }, l)));
  const WM_POS_LABEL = { tile: 'Her yere tekrar', tl: 'Sol üst', tc: 'Üst orta', tr: 'Sağ üst', ml: 'Sol orta', c: 'Orta', mr: 'Sağ orta', bl: 'Sol alt', bc: 'Alt orta', br: 'Sağ alt' };
  const wmBox = h('div', { class: 'col', id: 'bt-wm' });
  function drawWmBox() {
    const W = S.opts.wm; const save = () => saveSession(S);
    wmBox.replaceChildren(Object.assign(toggle('Filigran bas (hepsine aynı)', W.on, v => { W.on = v; save(); drawWmBox(); }), { id: 'bt-wm-on' }));
    if (!W.on) return;
    const kind = h('select', { class: 'inp', id: 'bt-wm-kind', onchange: () => { W.kind = kind.value; save(); drawWmBox(); } },
      h('option', { value: 'text', selected: W.kind !== 'logo' }, 'Yazı filigranı'), h('option', { value: 'logo', selected: W.kind === 'logo', disabled: !clients.length }, clients.length ? 'Logo filigranı' : 'Logo filigranı (önce karta logo ekle)'));
    wmBox.append(kind);
    if (W.kind === 'logo') wmBox.append(h('select', { class: 'inp', id: 'bt-wm-client', onchange: e => { W.client = e.target.value; save(); } }, clients.map(c => h('option', { value: c.id, selected: W.client === c.id }, c.name))));
    else wmBox.append(h('input', { class: 'inp', id: 'bt-wm-text', value: W.text || '', placeholder: 'Örn. stüdyo adın ya da ÖNİZLEME', onchange: e => { W.text = e.target.value.trim() || 'ÖNİZLEME'; save(); } }));
    wmBox.append(h('select', { class: 'inp', id: 'bt-wm-pos', onchange: e => { W.pos = e.target.value; save(); } }, ['tile', ...WM_POSITIONS].map(p => h('option', { value: p, selected: W.pos === p }, WM_POS_LABEL[p]))),
      slider({ label: 'Filigran boyutu', value: Math.round(W.size * 100), min: 5, max: 60, unit: '%', onChange: v => { W.size = v / 100; save(); } }),
      slider({ label: 'Filigran görünürlüğü', value: Math.round(W.opacity * 100), min: 5, max: 100, unit: '%', onChange: v => { W.opacity = v / 100; save(); } }));
  }
  drawWmBox();
  const runBtn = btn('Hepsini düzenle', runAll, { icon: 'wand', cls: 'primary block', id: 'bt-run' });

  const opts = h('div', { class: 'bt-opts' },
    h('details', { class: 'dv-sec', open: !S.items.length }, h('summary', {}, 'Neler düzeltilsin'), partsBox),
    h('details', { class: 'dv-sec' }, h('summary', {}, 'Seri ve görünüm'),
      h('div', { class: 'col' },
        toggle('Seriyi eşitle (renk ve ışık birbirini tutsun)', S.opts.match, v => { S.opts.match = v; saveSession(S); }),
        slider({ label: 'Eşitleme gücü', value: S.opts.matchStrength, min: 0, max: 100, unit: '%', onChange: v => { S.opts.matchStrength = v; saveSession(S); } }),
        lutSel,
        slider({ label: 'Paket gücü', value: S.opts.lutStrength, min: 0, max: 100, unit: '%', onChange: v => { S.opts.lutStrength = v; saveSession(S); } }),
        presetSel)),
    h('details', { class: 'dv-sec' }, h('summary', {}, 'Dışa aktarma'), h('div', { class: 'col' }, sizeSel,
      toggle('Logo bas (boş köşeyi kendisi bulur)', S.opts.logo, v => { S.opts.logo = v; saveSession(S); }),
      clients.length ? h('select', { class: 'inp', id: 'bt-logo-client', onchange: e => { S.opts.logoClient = e.target.value; saveSession(S); } }, clients.map(c => h('option', { value: c.id, selected: S.opts.logoClient === c.id }, c.name))) : h('div', { class: 'tiny' }, 'Logo için önce müşteri kartına logo ekle.'),
      slider({ label: 'Logo genişliği', value: S.opts.logoSize, min: 5, max: 40, unit: '%', onChange: v => { S.opts.logoSize = v; saveSession(S); } }),
      slider({ label: 'Logo opaklığı', value: S.opts.logoOpacity, min: 20, max: 100, unit: '%', onChange: v => { S.opts.logoOpacity = v; saveSession(S); } }),
      wmBox, h('div', { class: 'hint' }, 'Orijinal dosyadan tam kalitede hazırlanır. iPhone’da paylaş menüsünden Fotoğraflar’a kaydedebilirsin.'))),
    runBtn,
    h('div', { class: 'btnrow' },
      btn('Önce / sonra', () => { showBefore = !showBefore; drawGrid(); }, { icon: 'eye', cls: 'sm', id: 'bt-before' }),
      btn('Hepsini dışa aktar', exportAll, { icon: 'share', cls: 'sm', id: 'bt-export' }),
      btn('Listeyi temizle', async () => { if (!S.items.length) return; if (await confirmBox('Listeyi temizle', 'Liste boşaltılsın mı? Fotoğrafların kendisi silinmez.', { ok: 'Temizle' })) { S.items = []; await saveSession(S); drawGrid(); } }, { icon: 'trash', cls: 'sm ghost' })));

  const top = h('header', { class: 'top' },
    iconBtn('home', 'Başlangıç ekranı', () => app.openStart()),
    h('h1', { class: 'title' }, 'Toplu akıllı düzenleme ', countEl),
    iconBtn('sparkle', 'Layer AI: yaz, yapsın', () => app.openFinder(), 'finder-btn'),
    iconBtn('gear', 'Ayarlar', () => app.openSettings()));
  const body = h('main', { class: 'start-b bt' },
    h('div', { class: 'row' }, btn('Fotoğraf ekle', addPhotos, { icon: 'plus', id: 'bt-add' }), btn('Karttan aktar', () => app.openImport(), { icon: 'sd', cls: 'ghost', id: 'bt-sd' })),
    h('div', { class: 'bt-wrap' }, opts, h('div', { class: 'bt-main' }, cullBar, grid)));
  registerCommands('batch', {});
  app.mount(h('div', { class: 'view' }, top, body));
  drawGrid();
  return { session: S, runAll, exportAll, drawGrid };
}
