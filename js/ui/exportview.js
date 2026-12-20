// Dışa aktarma ekranı: önizleme (tasarım, akış, profil, carousel), boyut, biçim, filigran,
// netleştirme, açıklama; Fotoğraflar'a kaydet, onay için düşük çözünürlüklü kopya.
import { phraseSector } from '../core/trades.js';
import { h, icon, btn, iconBtn, toast, segmented, slider, toggle, colorField, field, pickFiles, promptBox } from './dom.js';
import { EXPORT_DEFAULTS, BUILTIN_PRESETS, applyPreset, presetMatches, outputSize, splitRects, WM_POSITIONS, fileNames, captionTrim, proofLabelText, nameTemplateFor } from '../core/exportcore.js';
import { listVersions } from '../core/versions.js';
import { drawWatermark as drawWm } from './watermark.js';
import { splitSpec, tileCount, splitTiles, tileLabel } from '../core/split.js';
import { postingSteps } from '../core/profilegrid.js'; // yapboz dosya adları
import { saveProject, kv, listProjects } from '../core/store.js';
import { clone, debounce, formatBytes } from '../core/util.js';
import { cache as assetCache, importImage, loadAssets } from './assets.js';
import { shareOrDownload, copyText } from './share.js';
import { getClient, igHandle } from '../core/clients.js';
import { overlaysFor } from '../core/deadzones.js';
import { captionFacts, writeCaption, suggestHashtags, TONES } from '../core/captionwriter.js';
import { precheck, moveInside, cleanText } from '../core/precheck.js';
import { legibility, bgStats } from '../core/legible.js';
import { textLayout, invalidateTextCache, renderToCanvas } from '../core/render.js';
import { renderHQ, renderLegacy, encodeCanvas, zipFiles } from './exportpipe.js';
import { qualityOptions, openZoom, openAllSizes, progressBox } from './exportpro.js';
import { snapIG, adaptDoc, docIsFormat, batchName, zipNameFor, nearestIG } from '../core/igout.js';

const MAX_PIXELS = 16.7e6; // iPhone Safari tuval sınırı
const POS_LABEL = { tl: '↖', tc: '↑', tr: '↗', ml: '←', c: '•', mr: '→', bl: '↙', bc: '↓', br: '↘' };

export async function openExport(app, docIn, hooks = null) {
  // Boş şablon alanları (fotoğraf konmamış yer tutucular) dışa aktarmaya girmez
  const emptyN = docIn.layers.filter(L => L.visible && !L.assetId && (L.slot || (L.type === 'logo' && !L.wm))).length;
  const doc = { ...docIn, layers: docIn.layers.filter(L => !(!L.assetId && (L.slot || (L.type === 'logo' && !L.wm)))) };
  const client = docIn.clientId ? await getClient(docIn.clientId).catch(() => null) : null;
  const vars = { musteri: client?.name || '' };
  const cw = { tone: 'detayli', emoji: true, variant: -1, ...((await kv.get('captionWriter').catch(() => null)) || {}) }; cw.variant = -1;
  const saved = (await kv.get('exportLast').catch(() => null)) || {};
  const opt = { ...clone(EXPORT_DEFAULTS), ...clone(saved), watermark: { ...EXPORT_DEFAULTS.watermark, ...(saved.watermark || {}) }, sharpen: { ...EXPORT_DEFAULTS.sharpen, ...(saved.sharpen || {}) } };
  opt.caption = doc.caption || '';
  opt.nameTemplate = nameTemplateFor(opt, !!client);
  const altered = doc.layers.some(l => l.altered && l.visible !== false);
  opt.repLabel = altered && saved.repLabel !== false;
  const spec = splitSpec(doc), parts = tileCount(spec), isGrid = spec.mode === 'grid';
  opt.split = parts > 1 ? (saved.split ?? true) : false;
  if (!opt.width || opt.width > doc.w || (parts > 1 && opt.width !== doc.w && opt.width !== 1080 * spec.cols)) opt.width = defaultWidth();
  function defaultWidth() { return parts > 1 ? Math.min(doc.w, 1080 * spec.cols) : Math.min(doc.w, 1080 * Math.max(1, Math.round(doc.w / 1080)) || doc.w); }
  // müşterinin geçmiş işleri (profil önizlemesi için)
  const pastThumbs = docIn.clientId ? listProjects().then(ps => ps.filter(p => p.clientId === docIn.clientId && p.id !== docIn.id && p.thumb).slice(0, 12).map(p => p.thumb)).catch(() => []) : Promise.resolve([]);
  let previewMode = 'design';
  // Onay etiketi: son elle kaydedilen sürümün adı (v1, v2…) ve tarih, onay görselinin altına yazılır
  const lastVer = docIn.id ? (await listVersions(docIn.id).catch(() => [])).find(v => !v.auto && v.label) : null;
  const proofL = { on: saved.proofLabel?.on !== false, version: lastVer?.label || '', note: saved.proofLabel?.note ?? 'Onay bekliyor' };

  let ownPresets = ((await kv.get('exportPresets').catch(() => null)) || []).filter(p => p && p.name && p.opt);
  const checkBox = h('div', { class: 'precheck', id: 'ex-precheck' });
  const logos = doc.layers.filter(l => l.type === 'logo' && l.assetId);
  if (opt.watermark.kind === 'logo' && !opt.watermark.assetId && logos[0]) opt.watermark.assetId = logos[0].assetId;

  // --- düzen ---
  const prevBox = h('div', { class: 'ex-canvas' });
  const modes = [{ value: 'design', label: 'Tasarım' }, { value: 'feed', label: 'Akışta' }, { value: 'story', label: 'Hikâyede' }, { value: 'grid', label: 'Profilde' }];
  const handle = (igHandle(client?.office?.instagram) || (client?.name ? client.name.toLocaleLowerCase('tr-TR').replace(/[^a-z0-9çğıöşü]+/g, '') : 'hesabin')).replace(/^@/, '');
  const initials = (client?.name || 'L').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toLocaleUpperCase('tr-TR');
  let capOpen = false;
  function capEl() {
    const t = opt.caption || 'Açıklama burada görünür.';
    const cut = !capOpen && t.length > 125 ? t.slice(0, 125).replace(/\s+\S*$/, '') : null;
    return h('div', { class: 'ff' + (capOpen ? ' open' : ''), id: 'ex-feed-cap' }, h('b', {}, handle + ' '), cut != null ? [cut, h('button', { type: 'button', class: 'more', onclick: () => { capOpen = true; refreshPreview(); } }, '… devamı')] : t);
  }
  const prev = h('div', { class: 'ex-prev' }, segmented(modes, previewMode, v => { previewMode = v; refreshPreview(); }), prevBox);
  const opts = h('div', { class: 'ex-opts' });
  const sizeInfo = h('div', { class: 'tiny' });
  const root = h('div', { class: 'view ex', style: { zIndex: 40, background: 'var(--bg)' }, role: 'dialog', 'aria-label': 'Dışa aktar' },
    h('header', { class: 'top' }, iconBtn('back', 'Editöre dön', () => close()), h('h1', { class: 'title' }, 'Dışa aktar'), h('span', { class: 'tiny' }, doc.name)),
    h('div', { class: 'ex-body' }, prev, opts));
  document.body.append(root);
  import('./hints.js').then(m => m.showHint(app, 'export', { parent: root, before: root.querySelector('.ex-body'), title: 'Paylaşmadan önce', text: '“Akışta” ve “Profilde” ile Instagram’da nasıl duracağına bak. “Fotoğraflar’a kaydet” en altta durur; açıklama yazısı panoya kopyalanır.' })).catch(() => {});
  const onKey = e => { if (e.key === 'Escape' && !document.querySelector('.sheet-wrap,.modal-wrap,.savebox')) close(); };
  document.addEventListener('keydown', onKey);
  function close() { persistOpts(); document.removeEventListener('keydown', onKey); root.remove(); }
  function persistOpts() { const o = clone(opt); delete o.caption; if (parts <= 1) o.split = saved.split; /* tek görselde 'bölme kapalı' kaydedilmesin: sonraki carousel bölünmeden açılıyordu */ o.proofLabel = { on: proofL.on, note: proofL.note }; kv.set('exportLast', o).catch(() => {}); if ((docIn.caption || '') !== opt.caption) { docIn.caption = opt.caption; doc.caption = opt.caption; saveProject(docIn).catch(() => {}); } }

  // --- seçenekler ---
  function drawOpts() {
    const sc = opts.scrollTop;
    opts.replaceChildren();
    if (emptyN) opts.append(h('div', { class: 'warn-box' }, `${emptyN} fotoğraf alanı boş. Boş alanlar dışa aktarılan görsele girmez.`));
    // Yayın öncesi kontrol
    opts.append(checkBox);
    // Hazır ayarlar
    const ctx = { docW: doc.w, cols: spec.cols, split: opt.split && parts > 1 };
    const usePreset = p => { Object.assign(opt, applyPreset(opt, p, ctx)); drawOpts(); refreshPreview(); estimate(); persistOpts(); toast(`${p.name} ayarı uygulandı`, { ms: 1400 }); };
    const chip = (p, own) => h('span', { class: 'preset-chip' + (presetMatches(opt, p, ctx) ? ' on' : '') },
      h('button', { type: 'button', class: 'pc-main', 'data-preset': p.id || p.name, onclick: () => usePreset(p) }, icon(p.icon || 'check'), p.name),
      own ? h('button', { type: 'button', class: 'pc-del', 'aria-label': `${p.name} ayarını sil`, onclick: async () => { const list = ((await kv.get('exportPresets')) || []).filter(x => x.name !== p.name); await kv.set('exportPresets', list); ownPresets = list; drawOpts(); } }, icon('x')) : null);
    opts.append(h('h4', {}, 'Hazır ayarlar'), h('div', { class: 'preset-row', id: 'ex-presets' }, BUILTIN_PRESETS.map(p => chip(p, false)), ownPresets.map(p => chip({ ...p, icon: 'pin' }, true))));
    // Boyut
    const sizes = parts > 1
      ? [{ value: Math.min(doc.w, 1080 * spec.cols), label: `Instagram (${spec.cols}×1080)` }, { value: doc.w, label: 'Orijinal' }]
      : [{ value: Math.min(1080, doc.w), label: 'Instagram 1080' }, { value: doc.w, label: `Orijinal ${doc.w}` }, { value: Math.round(doc.w / 2), label: 'Yarı boyut' }];
    const uniq = sizes.filter((s, i) => sizes.findIndex(x => x.value === s.value) === i);
    opts.append(h('h4', {}, 'Boyut'), segmented(uniq, opt.width, v => { opt.width = v; drawOpts(); estimate(); }, { cls: 'full' }), sizeInfo);
    // Carousel
    if (parts > 1) opts.append(toggle(isGrid ? `${parts} ayrı gönderiye böl` : `Carousel için ${parts} parçaya böl`, opt.split, v => { opt.split = v; refreshPreview(); estimate(); drawOpts(); }),
      h('div', { class: 'tiny' }, isGrid ? 'Dosyalar paylaşım sırasıyla adlandırılır: önce 01-ilk-paylas (sağ alt), sonra 02-paylas… Profilde en son paylaşılan sol üstte durur, böylece resim doğru dizilir.' : 'Parçalar sıra numarasıyla kaydedilir; Instagram’da aynı sırayla seç.'));
    // Biçim
    opts.append(h('h4', {}, 'Biçim'), segmented([{ value: 'jpeg', label: 'JPG' }, { value: 'png', label: 'PNG' }], opt.format, v => { opt.format = v; drawOpts(); estimate(); }, { cls: 'full' }));
    opts.append(h('div', { class: 'btnrow' },
      btn('Photoshop’a gönder', () => import('./handoff.js').then(m => m.openHandoff(null, 'ps', { doc })), { icon: 'cloud', cls: 'sm', id: 'exp-send-ps' }),
      btn('Illustrator’a gönder', () => import('./handoff.js').then(m => m.openHandoff(null, 'ai', { doc })), { icon: 'cloud', cls: 'sm', id: 'exp-send-ai' })));
    opts.append(btn('Projeyi gönder (Photoshop, Illustrator)', () => import('./projectexport.js').then(m => m.openProjectExport(null, { doc })), { icon: 'share', cls: 'sm ghost', id: 'exp-project' }));
    opts.append(btn('Vektör olarak kaydet (PDF, SVG, EPS)', () => import('./vexportui.js').then(m => m.openVectorExport(null, { doc })), { icon: 'download', cls: 'sm ghost', id: 'exp-vector' }));
    if (opt.format === 'jpeg') {
      opts.append(slider({ label: 'Kalite', value: Math.round(opt.quality * 100), min: 50, max: 100, unit: '%', onChange: v => { opt.quality = v / 100; estimate(); } }));
      opts.append(Object.assign(toggle('Dosyaya telif bilgisi yaz (© ad, yıl)', !!opt.copyright, v => { opt.copyright = v; drawOpts(); persistOpts(); }), { id: 'ex-copyright' }));
      if (opt.copyright) {
        const cn = h('input', { class: 'inp', id: 'ex-copyright-name', value: app.settings?.copyrightName || '', placeholder: 'Adın ya da stüdyo adın', onchange: () => app.setSetting && app.setSetting('copyrightName', cn.value.trim()) });
        opts.append(field('Telif sahibi', cn), h('div', { class: 'tiny' }, 'Konum ve cihaz bilgisi yine yazılmaz; sadece telif sahibi, yıl ve “Layerline” yazılır.'));
      }
    }
    else if (!doc.bg.transparent) opts.append(h('div', { class: 'tiny' }, 'PNG kayıpsızdır ama dosya büyük olur. Saydam arka plan istersen Tuval › Saydam arka plan.'));
    // Netlik, dosya boyutu, gelişmiş JPEG, ZIP, %100 bakış, tüm boyutlar (exportpro.js)
    opts.append(...qualityOptions(opt, { redraw: () => { drawOpts(); estimate(); }, persist: persistOpts, countOut: countOut(), canSizes: parts <= 1, onZoom: () => zoomView(), onSizes: () => allSizes() }));
    // Filigran
    if (altered) opts.append(h('h4', { id: 'set-replabel' }, 'Temsili görsel'),
      h('div', { class: 'tiny warn' }, 'Bu tasarımdaki bir fotoğrafta gerçeği değiştiren düzenleme var (silme, renk değiştirme, gece gibi). İlan ve satış gönderilerinde belirtmek iyi olur.'),
      toggle('"Temsili görseldir" yazısı ekle', opt.repLabel, v => { opt.repLabel = v; refreshPreview(); }));
    const wm = opt.watermark;
    opts.append(h('h4', { id: 'set-watermark' }, 'Filigran'), toggle('Filigran ekle', wm.on, v => { wm.on = v; drawOpts(); refreshPreview(); }));
    if (wm.on) {
      opts.append(segmented([{ value: 'text', label: 'Yazı' }, { value: 'logo', label: 'Logo' }], wm.kind, async v => { wm.kind = v; if (v === 'logo' && !wm.assetId) await chooseLogo(); drawOpts(); refreshPreview(); }, { cls: 'full' }));
      if (wm.kind === 'text') {
        const ti = h('input', { class: 'inp', value: wm.text, maxlength: 40, oninput: () => { wm.text = ti.value; refreshPreviewSoon(); } });
        opts.append(field('Filigran yazısı', ti), colorField('Renk', wm.color, v => { wm.color = v; refreshPreviewSoon(); }, null, { swatches: ['#ffffff', '#000000'] }));
      } else {
        opts.append(h('div', { class: 'row' }, h('span', { class: 'grow small' }, wm.assetId ? 'Logo seçildi' : 'Logo seçilmedi'), btn('Logo seç', async () => { await chooseLogo(); drawOpts(); refreshPreview(); }, { cls: 'sm' })));
      }
      const posGrid = h('div', { class: 'grid3' }, WM_POSITIONS.map(p => btn(POS_LABEL[p], () => { wm.pos = p; drawOpts(); refreshPreview(); }, { cls: 'sm' + (wm.pos === p ? ' on' : ''), title: p })));
      opts.append(h('div', { class: 'lbl' }, 'Konum'), posGrid, btn('Döşe (her yere tekrar et)', () => { wm.pos = 'tile'; drawOpts(); refreshPreview(); }, { cls: 'sm block' + (wm.pos === 'tile' ? ' on' : '') }),
        slider({ label: 'Boyut', value: Math.round(wm.size * 100), min: 5, max: 80, unit: '%', onInput: v => { wm.size = v / 100; refreshPreviewSoon(); } }),
        slider({ label: 'Görünürlük', value: Math.round(wm.opacity * 100), min: 5, max: 100, unit: '%', onInput: v => { wm.opacity = v / 100; refreshPreviewSoon(); }, onChange: v => { wm.opacity = v / 100; refreshPreview(); persistOpts(); } }),
        h('div', { class: 'tiny' }, 'Görünürlük azaldıkça filigran silikleşir; %100 tam görünür.'));
    }
    // Dosya adı
    const nm = h('input', { class: 'inp', value: opt.nameTemplate, id: 'ex-name', onchange: () => { opt.nameTemplate = nm.value || '{ad}_{sira}'; opt.nameTouched = true; drawNames(); persistOpts(); } });
    const names = h('div', { class: 'tiny' });
    const drawNames = () => { names.textContent = 'Örnek: ' + fileNames(opt.nameTemplate, doc.name, countOut(), ext(), new Date(), vars).slice(0, 3).join(', '); };
    opts.append(h('h4', {}, 'Dosya adı'), nm, h('div', { class: 'tiny' }, '{ad} çalışma adı, {musteri} müşteri adı, {sira} parça numarası, {tarih} bugünün tarihi'), names); drawNames();
    opts.append(Object.assign(toggle('Drive’a da yükle (Layerline › ' + (client?.name || 'Genel') + ' › ay klasörü)', !!opt.toDrive, async v => { opt.toDrive = v; persistOpts(); if (v && !(await driveMod().then(m => m.driveConnected()).catch(() => false))) toast('Önce Ayarlar › Hesap’tan Google Drive’ı bağla. Bağlanınca dosyalar müşteri klasörüne gider.', { ms: 4500 }); }), { id: 'ex-todrive' }));
    // Açıklama
    const cap = h('textarea', { class: 'inp', rows: 4, placeholder: 'Gönderi açıklaması ve etiketler (isteğe bağlı)', oninput: () => { opt.caption = captionTrim(cap.value); capInfo.textContent = `${opt.caption.length} / 2200`; refreshPreviewSoon(); } });
    cap.value = opt.caption;
    const capInfo = h('span', { class: 'tiny grow' }, `${opt.caption.length} / 2200`);
    const setCap = v => { opt.caption = captionTrim(v); cap.value = opt.caption; capInfo.textContent = `${opt.caption.length} / 2200`; refreshPreviewSoon(); persistOpts(); };
    const facts = () => captionFacts(docIn);
    const writeNow = () => { cw.variant++; kv.set('captionWriter', { tone: cw.tone, emoji: cw.emoji }).catch(() => {}); setCap(writeCaption({ facts: facts(), client, tone: cw.tone, emoji: cw.emoji, variant: cw.variant })); };
    const writer = h('div', { class: 'capwriter', id: 'ex-capwriter' },
      h('div', { class: 'tiny' }, 'Tasarımdaki başlık, fiyat, konum ve özelliklerden; müşteri kartındaki telefon, adres, kapanış yazısı ve etiketlerden açıklama yazar. Her basışta başka bir cümle dener.'),
      Object.assign(segmented(TONES, cw.tone, v => { cw.tone = v; }), { id: 'ex-cap-tone' }),
      Object.assign(toggle('Emoji kullan', cw.emoji, v => { cw.emoji = v; }), { id: 'ex-cap-emoji' }),
      h('div', { class: 'row' },
        btn(opt.caption ? 'Yeniden yaz' : 'Açıklama yaz', () => writeNow(), { icon: 'sparkle', cls: 'sm primary', id: 'ex-cap-write' }),
        btn('Sadece etiket ekle', () => { const tags = suggestHashtags({ facts: facts(), client, max: 20 }).filter(t => !opt.caption.toLocaleLowerCase('tr-TR').split(/\s+/).includes(t)); if (!tags.length) { toast('Eklenecek yeni etiket yok'); return; } setCap((opt.caption ? opt.caption.trimEnd() + '\n\n' : '') + tags.join(' ')); }, { icon: 'hash', cls: 'sm', id: 'ex-cap-tags' }),
        btn('Cümle bankası', () => import('./phrasebank.js').then(m => m.openPhraseBank({ sector: phraseSector(client), target: cap })), { icon: 'text', cls: 'sm', id: 'ex-cap-phrases' })));
    opts.append(h('h4', {}, 'Açıklama'), writer, cap, h('div', { class: 'row' }, capInfo, btn('Panoya kopyala', async () => { toast((await copyText(opt.caption)) ? 'Açıklama kopyalandı' : 'Kopyalanamadı', { kind: 'ok' }); }, { icon: 'clipboard', cls: 'sm' })));
    opts.append(h('div', { class: 'tiny' }, 'Kaydedilen dosyalara konum ve cihaz bilgisi (EXIF) eklenmez. Renkler sRGB olarak kaydedilir; Instagram’da renk kayması olmaz.'));
    // Düğmeler
    // Onay etiketi
    const pv = h('input', { class: 'inp', id: 'ex-proof-ver', value: proofL.version, placeholder: 'Sürüm (ör. v2)', oninput: () => { proofL.version = pv.value; pInfo.textContent = proofLabelText({ ...proofL, client: vars.musteri }); } });
    const pn = h('input', { class: 'inp', id: 'ex-proof-note', value: proofL.note, placeholder: 'Not (ör. Onay bekliyor)', oninput: () => { proofL.note = pn.value; pInfo.textContent = proofLabelText({ ...proofL, client: vars.musteri }); } });
    const pInfo = h('div', { class: 'tiny', id: 'ex-proof-text' }, proofLabelText({ ...proofL, client: vars.musteri }));
    opts.append(h('h4', {}, 'Onay görseli'), Object.assign(toggle('Altına sürüm, tarih ve not yaz', proofL.on, v => { proofL.on = v; }), { id: 'ex-proof-on' }), h('div', { class: 'row' }, pv, pn), pInfo,
      h('div', { class: 'tiny' }, lastVer ? `Son kayıtlı sürüm: ${lastVer.label}.` : 'Sürüm geçmişinde kayıtlı sürüm yok; istersen buraya kendin yaz.'));
    opts.append(h('div', { class: 'actions' },
      btn(parts > 1 && opt.split ? `Fotoğraflar’a kaydet (${parts} parça)` : 'Fotoğraflar’a kaydet / paylaş', () => doExport(), { icon: 'download', cls: 'primary', id: 'ex-save' }),
      btn('Onay için gönder', () => doExport({ proof: true }), { icon: 'share', title: 'Müşteriye düşük çözünürlüklü, filigranlı kopya' }),
      btn('Onay linki', async () => { await saveProject(docIn).catch(() => {}); (await import('./approval.js')).openApproval(app, { projectIds: [docIn.id], clientId: docIn.clientId || null }); }, { icon: 'share', id: 'ex-approval', title: 'Müşteri hesap açmadan onaylasın ya da düzeltme istesin' }),
      btn('Ayarları kaydet', () => savePreset(), { icon: 'check' })));
    opts.scrollTop = sc;
  }
  const ext = () => (opt.format === 'png' ? 'png' : 'jpg');
  const countOut = () => (parts > 1 && opt.split ? parts : 1);

  async function chooseLogo() {
    const options = logos.map(l => l.assetId);
    if (options.length) { opt.watermark.assetId = options[0]; return; }
    const [f] = await pickFiles({ accept: 'image/png,image/svg+xml,image/*' });
    if (!f) return;
    const a = await importImage(f, { kind: 'logo' });
    const pinned = (await kv.get('pinnedAssets')) || []; pinned.push(a.id); await kv.set('pinnedAssets', pinned);
    opt.watermark.assetId = a.id;
  }
  async function savePreset() {
    const n = await promptBox('Ayar adı', 'Instagram gönderi'); if (!n) return;
    const list = (await kv.get('exportPresets')) || []; const o = clone(opt); delete o.caption;
    const keep = list.filter(x => x.name !== n); keep.push({ name: n, opt: o }); await kv.set('exportPresets', keep); ownPresets = keep; persistOpts(); drawOpts(); toast('Dışa aktarma ayarı kaydedildi');
  }

  // --- yayın öncesi kontrol ---
  function contrastOf(L) {
    try {
      const k = Math.min(1, 360 / Math.max(doc.w, doc.h));
      const c = renderToCanvas({ ...doc, layers: doc.layers.filter(x => x.id !== L.id && !x.wm) }, assetCache, Math.max(1, Math.round(doc.w * k)), Math.max(1, Math.round(doc.h * k)));
      const lay = textLayout(L), bw = Math.max(1, ...lay.lines.map(l => l.width)), bh = Math.max(lay.height || L.size, 1);
      const x0 = Math.max(0, Math.min(c.width - 1, Math.round((L.x - bw / 2) * k))), y0 = Math.max(0, Math.min(c.height - 1, Math.round((L.y - bh / 2) * k)));
      const w = Math.max(1, Math.min(c.width - x0, Math.round(bw * k))), hh = Math.max(1, Math.min(c.height - y0, Math.round(bh * k)));
      const col = L.fill?.color || '#ffffff';
      if (L.shadow?.on || L.stroke?.on || L.bgBox?.on) return null; // gölge, kontur ya da kutu varsa okunur kabul
      return legibility(col, bgStats(c.getContext('2d').getImageData(x0, y0, w, hh))).ratio;
    } catch { return null; }
  }
  const FIX_LABEL = { 'move-in': 'İçeri al', clean: 'Düzelt', 'size-up': 'Büyüt', shadow: 'Gölge ekle', edit: 'Düzenle', select: 'Göster', delete: 'Sil', fill: 'Doldur', 'add-logo': 'Logo ekle' };
  const EDITOR_FIX = new Set(['edit', 'select', 'delete', 'fill', 'add-logo']);
  let checkOpen = false;
  function runCheck() {
    let items = [];
    try { items = precheck(docIn, { client, outW: opt.width, cols: spec.cols, contrast: docIn.layers.filter(l => l.type === 'text').length <= 10 ? contrastOf : null }); } catch (e) { console.warn('kontrol', e); }
    const warns = items.filter(i => i.level === 'warn').length;
    const head = h('button', { type: 'button', class: 'pc-head' + (warns ? ' warn' : items.length ? '' : ' ok'), id: 'ex-precheck-head', onclick: () => { checkOpen = !checkOpen; runCheck(); } },
      icon(warns ? 'info' : 'check2'), h('b', {}, items.length ? `Yayın öncesi kontrol: ${warns ? `${warns} uyarı` : ''}${warns && items.length - warns ? ', ' : ''}${items.length - warns ? `${items.length - warns} öneri` : ''}` : 'Yayın öncesi kontrol: her şey yolunda'), items.length ? icon(checkOpen ? 'up' : 'down') : null);
    const list = checkOpen || (warns && checkOpen !== false && !checkBox.dataset.seen) ? h('div', { class: 'pc-list', id: 'ex-precheck-list' }, items.map(it => h('div', { class: 'pc-item ' + it.level, 'data-code': it.code },
      h('span', { class: 'grow' }, it.text),
      it.fix && (hooks || !EDITOR_FIX.has(it.fix)) ? btn(FIX_LABEL[it.fix] || 'Düzelt', () => applyFix(it), { cls: 'sm', 'data-fix': it.fix }) : null)),
      items.some(i => i.fix && !EDITOR_FIX.has(i.fix)) ? btn('Hepsini düzelt', () => { for (const it of items) if (it.fix && !EDITOR_FIX.has(it.fix)) applyFix(it, true); afterFix(); }, { cls: 'sm primary', id: 'ex-precheck-all' }) : null) : null;
    if (list) { checkOpen = true; checkBox.dataset.seen = '1'; }
    checkBox.replaceChildren(head, list || '');
  }
  function patchLayer(L, p) { if (hooks?.patch) hooks.patch(L.id, p); else Object.assign(L, p); }
  function applyFix(it, batch = false) {
    const L = it.layerId ? docIn.layers.find(x => x.id === it.layerId) : null;
    if (EDITOR_FIX.has(it.fix)) {
      if (!hooks) return; close();
      if (it.fix === 'edit') hooks.edit(it.layerId); else if (it.fix === 'select') hooks.select(it.layerId); else if (it.fix === 'delete') hooks.del(it.layerId); else if (it.fix === 'fill') hooks.fill(); else if (it.fix === 'add-logo') hooks.addLogo();
      return;
    }
    if (!L) return;
    if (it.fix === 'move-in') patchLayer(L, moveInside(docIn, L));
    else if (it.fix === 'clean') { invalidateTextCache(); patchLayer(L, { text: cleanText(L.text) }); }
    else if (it.fix === 'size-up') { invalidateTextCache(); patchLayer(L, { size: Math.ceil(24 * (doc.w / Math.max(1, spec.cols)) / 1080) }); }
    else if (it.fix === 'shadow') patchLayer(L, { shadow: { on: true, color: '#000000', blur: Math.round(L.size * 0.35), opacity: 0.6, dx: 0, dy: Math.round(L.size * 0.05) } });
    if (!batch) afterFix();
  }
  function afterFix() {
    if (!hooks) saveProject(docIn).catch(() => {});
    doc.layers = docIn.layers.filter(L => !(!L.assetId && (L.slot || (L.type === 'logo' && !L.wm))));
    invalidateTextCache(); refreshPreview(); runCheck(); toast('Düzeltildi', { kind: 'ok', ms: 1200 });
  }

  // --- işleme ---
  // src: başka boyuta uyarlanmış belge (tüm boyutlar). kind: 'new' yüksek kalite, 'nosharp' netliksiz, 'old' eski yöntem
  async function renderFinal({ proof = false, preview = false, src = doc, kind = 'new', onProgress = null } = {}) {
    const whole = src === doc, splitOn = whole && parts > 1 && opt.split;
    let W = !whole ? src.w : proof ? Math.min(opt.width, splitOn ? 720 * spec.cols : 720) : opt.width;
    if (preview) W = Math.min(W, parts > 1 ? 1600 : 900);
    let { w, h: H } = outputSize(src, W);
    if (!preview) ({ w, h: H } = snapIG(w, H, splitOn ? spec.cols : 1, splitOn ? spec.rows : 1)); // tam 1080×1350 / 1080 / 1440 / 1920
    if (w * H > MAX_PIXELS) { const k = Math.sqrt(MAX_PIXELS / (w * H)); w = Math.floor(w * k); H = Math.floor(H * k); if (!preview) toast(`Cihaz sınırı nedeniyle ${w}×${H} olarak kaydediliyor`); }
    let c;
    if (preview) c = renderToCanvas(src, assetCache, w, H);
    else if (kind === 'old') c = await renderLegacy(src, w, H, { sharpen: proof ? { on: false } : opt.sharpen });
    else c = await renderHQ(src, w, H, { sharpen: proof || kind === 'nosharp' ? { on: false } : opt.sharpen, linear: !!opt.linear, onProgress });
    const x = c.getContext('2d', { willReadFrequently: true });
    if (opt.format === 'jpeg' && src.bg.transparent) { x.save(); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, H); x.restore(); }
    const rects = splitOn ? splitTiles(w, H, spec) : [{ x: 0, y: 0, w, h: H, index: 0, post: 1 }];
    const wm = proof ? { ...opt.watermark, on: true, kind: opt.watermark.on ? opt.watermark.kind : 'text', pos: opt.watermark.on ? opt.watermark.pos : 'tile' } : opt.watermark;
    if (wm.on && (wm.pos === 'tile' || rects.length === 1)) await drawWatermark(x, 0, 0, w, H, wm);
    const outs = rects.map(r => {
      if (rects.length === 1) return c;
      const pc = document.createElement('canvas'); pc.width = r.w; pc.height = r.h;
      pc.getContext('2d').drawImage(c, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
      pc._tile = r;
      return pc;
    });
    if (wm.on && wm.pos !== 'tile' && rects.length > 1) for (const pc of outs) await drawWatermark(pc.getContext('2d'), 0, 0, pc.width, pc.height, wm);
    if (altered && opt.repLabel) for (const pc of outs) drawRepLabel(pc.getContext('2d'), pc.width, pc.height);
    if (proof && proofL.on) { const t = proofLabelText({ ...proofL, client: vars.musteri }); if (t) for (const pc of outs) drawProofBand(pc.getContext('2d'), pc.width, pc.height, t); }
    return outs;
  }
  function drawProofBand(x, W, H, text) {
    const fs = Math.max(12, Math.round(Math.min(W, H) * 0.028)), bh = Math.round(fs * 2.1);
    x.save(); x.fillStyle = 'rgba(0,0,0,.72)'; x.fillRect(0, H - bh, W, bh);
    x.font = `600 ${fs}px Inter, system-ui, sans-serif`; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillStyle = '#fff';
    x.fillText(text, W / 2, H - bh / 2, W - fs * 2); x.restore();
  }
  function drawRepLabel(x, W, H) {
    const fs = Math.max(11, Math.round(Math.min(W, H) * 0.022)), pad = Math.round(fs * 0.8);
    x.save(); x.font = `600 ${fs}px Inter, system-ui, sans-serif`; x.textBaseline = 'bottom'; x.textAlign = 'left';
    x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = fs * 0.5; x.fillStyle = 'rgba(255,255,255,.92)';
    x.fillText('Temsili görseldir', pad, H - pad); x.restore();
  }
  // Filigran önce ayrı bir katmana tam görünür çizilir, sonra seçilen görünürlükle tek seferde basılır.
  // (Safari'de gölgeli yazıda globalAlpha bazen yok sayılıyordu; böylece her tarayıcıda aynı sonuç çıkar.)
  const drawWatermark = drawWm;
  const toBlob = (c, type, q) => new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Görüntü oluşturulamadı'))), type, q));
  const driveMod = () => import('../cloud/drive.js');
  async function sendToDrive(files) {
    try {
      const m = await driveMod();
      if (!(await m.driveConnected())) { toast('Drive bağlı değil, dosyalar yalnızca cihaza kaydedildi.', { ms: 3500 }); return; }
      toast('Drive’a yükleniyor…', { ms: 1500 });
      const where = await m.driveUploadExports(files, client?.name || '');
      toast(`Drive’a yüklendi: Layerline / ${where}`, { kind: 'ok', ms: 3500 });
    } catch (err) { console.warn(err); toast('Drive’a yüklenemedi: ' + (err.message || err), { kind: 'bad', ms: 5000 }); }
  }
  let busy = false;
  // Tuvalleri dosyaya çevir: kendi JPEG kodlayıcımız (aşamalı, 4:4:4, sRGB, boyut sınırı) ya da sRGB etiketli PNG
  async function encodeOuts(outs, names, { proof = false, pb = null, from = 0.7 } = {}) {
    const type = proof || opt.format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const meta = !proof && type === 'image/jpeg' && opt.copyright ? await import('./metaclean.js').then(m => m.copyrightFields(app.settings || {})) : null;
    const stamp = meta ? (await import('../core/exif.js')).stripMeta : null;
    const files = []; let over = 0, minQ = 100;
    for (let i = 0; i < outs.length; i++) {
      pb?.set(from + ((1 - from) * i) / outs.length, outs.length > 1 ? `Dosyalar yazılıyor (${i + 1}/${outs.length})…` : 'Dosya yazılıyor…');
      const enc = await encodeCanvas(outs[i], { format: type === 'image/png' ? 'png' : 'jpeg', quality: proof ? 0.8 : opt.quality, progressive: opt.progressive !== false, subsample: proof ? '420' : opt.chroma || '444', maxBytes: proof ? 0 : opt.maxBytes || 0 });
      let blob = enc.blob; if (!enc.ok) over++; minQ = Math.min(minQ, enc.q);
      if (stamp) { try { blob = new Blob([stamp(new Uint8Array(await blob.arrayBuffer()), meta)], { type }); } catch (e) { console.warn('telif yazılamadı', e); } }
      files.push(new File([blob], names[i], { type }));
    }
    if (!proof && opt.maxBytes && type === 'image/jpeg') toast(over ? `${over} dosya ${formatBytes(opt.maxBytes)} altına inemedi; en küçük hâli kaydedildi.` : `Boyut sınırı için kalite %${minQ} oldu`, { ms: 2600 });
    return files;
  }
  async function deliver(files, { proof = false, zipName = null } = {}) {
    const shareFiles = zipName && files.length > 1 ? [await zipFiles(files, zipName)] : files;
    if (opt.caption && !proof) { await copyText(opt.caption); }
    const r = await shareOrDownload(shareFiles, { title: doc.name, text: opt.caption && !proof ? 'Açıklama panoya kopyalandı.' : '' });
    if (r === 'shared') toast(opt.caption && !proof ? 'Kaydedildi. Açıklama panoda, Instagram’da yapıştırabilirsin.' : 'Tamam', { kind: 'ok', ms: 3500 });
    if (!proof) { try { const { logExport } = await import('../core/report.js'); await kv.set('exportLog', logExport(await kv.get('exportLog').catch(() => []), { docId: doc.id, clientId: docIn.clientId || null, n: files.length, name: doc.name })); } catch (e) { console.warn(e); } }
    if (opt.toDrive && !proof) await sendToDrive(files);
    await kv.set('lastExport', { id: doc.id, at: Date.now() }).catch(() => {});
  }
  async function doExport({ proof = false } = {}) {
    if (busy) return; busy = true;
    const b = document.getElementById('ex-save'); b && (b.disabled = true);
    const pb = progressBox(proof ? 'Onay kopyası hazırlanıyor…' : 'Tam kalitede hazırlanıyor…');
    try {
      let outs = await renderFinal({ proof, onProgress: p => pb.set(p * 0.7) });
      // Profil ızgarası: paylaşım sırasına diz (1-paylas önce)
      if (isGrid && outs.length > 1) outs = outs.slice().sort((a, b) => a._tile.post - b._tile.post);
      const e = proof ? 'jpg' : ext();
      let names = fileNames(proof ? '{ad}_onay_{sira}' : (isGrid && outs.length > 1 ? (opt.nameTemplate || '{ad}_{sira}') + '-paylas' : opt.nameTemplate), doc.name, outs.length, e, new Date(), vars);
      // profil yapbozu: dosya adı paylaşım sırası ve yeriyle başlar (01-ilk-paylas_sag_…)
      if (isGrid && outs.length > 1 && !proof) { const ps = postingSteps(spec.cols, spec.rows); names = names.map((nm, i) => { const st = ps.find(x => x.post === outs[i]._tile?.post); return st ? `${st.file}_${nm.replace(/_?\d+-paylas(?=\.)/, '')}` : nm; }); }
      const files = await encodeOuts(outs, names, { proof, pb });
      persistOpts();
      pb.close();
      await deliver(files, { proof, zipName: !proof && opt.zip ? zipNameFor(doc.name, isGrid ? 'profil' : 'carousel') : null });
    } catch (err) { console.error(err); toast('Dışa aktarılamadı: ' + (err.message || err), { kind: 'bad' }); }
    finally { pb.close(); busy = false; b && (b.disabled = false); }
  }
  // Tüm Instagram boyutları: şablonlu tasarım şablondan yeniden dizilir, diğerleri akıllı yerleşimle uyarlanır
  async function variantDoc(f) {
    if (docIsFormat(doc, f)) return doc;
    if (docIn.templateId) {
      try {
        const [{ tplById }, { instantiate, slotFillOf }, { hooks: th }, { SIZE_PRESETS, createDoc }] = await Promise.all([import('../core/templates.js'), import('../core/tplengine.js'), import('./tplhooks.js'), import('../core/doc.js')]);
        const tpl = tplById(docIn.templateId);
        const preset = tpl && SIZE_PRESETS.find(p => p.w === f.w && p.h === f.h && (tpl.sizes || []).includes(p.id));
        if (preset) {
          const nd = instantiate(tpl, { preset, client, fields: { ...(docIn.fields || {}) }, slotFill: slotFillOf(docIn), hooks: th, createDoc, look: docIn.look, name: doc.name });
          return { ...nd, layers: nd.layers.filter(L => !(!L.assetId && (L.slot || (L.type === 'logo' && !L.wm)))) };
        }
      } catch (e) { console.warn('şablondan boyut kurulamadı', e); }
    }
    return adaptDoc(doc, f.w, f.h);
  }
  function allSizes() {
    const cur = nearestIG(doc.w, doc.h);
    openAllSizes({ current: cur.diff < 0.01 ? cur.fmt.id : null, isTemplate: !!docIn.templateId, onRun: async (fmts, { zip }) => {
      if (busy) return; busy = true;
      const pb = progressBox('Boyutlar hazırlanıyor…');
      try {
        const files = [];
        for (let i = 0; i < fmts.length; i++) {
          const f = fmts[i], span = 1 / fmts.length;
          pb.set(i * span, `${f.label} hazırlanıyor (${i + 1}/${fmts.length})…`);
          const src = await variantDoc(f);
          const outs = await renderFinal({ src, onProgress: p => pb.set((i + p * 0.8) * span) });
          files.push(...(await encodeOuts(outs, [batchName(doc.name, f, ext())], { from: 1 })));
        }
        persistOpts(); pb.close();
        await deliver(files, { zipName: zip ? zipNameFor(doc.name, 'boyutlar') : null });
      } catch (err) { console.error(err); toast('Dışa aktarılamadı: ' + (err.message || err), { kind: 'bad' }); }
      finally { pb.close(); busy = false; }
    } });
  }
  // %100 yakından bakış: yeni yöntem ile netleştirmesiz ya da eski yöntem yan yana (ilk parça)
  function zoomView() {
    const first = outs => (isGrid && outs.length > 1 ? outs.slice().sort((a, b) => a._tile.post - b._tile.post)[0] : outs[0]);
    openZoom({ getCanvas: async kind => { const pb = progressBox('Tam boyutta hazırlanıyor…'); try { return first(await renderFinal({ kind, onProgress: p => pb.set(p) })); } finally { pb.close(); } } }).catch(err => { console.error(err); toast('Önizleme hazırlanamadı: ' + (err.message || err), { kind: 'bad' }); });
  }
  const estimate = debounce(async () => {
    try {
      let { w, h: H } = outputSize(doc, opt.width);
      ({ w, h: H } = snapIG(w, H, countOut() > 1 ? spec.cols : 1, countOut() > 1 ? spec.rows : 1));
      const n = countOut();
      sizeInfo.textContent = `${n > 1 ? `${n} parça, her biri ${Math.round(w / spec.cols)}×${Math.round(H / spec.rows)}` : `${w}×${H} piksel`} · boyut hesaplanıyor…`;
      // küçük bir örnekten tahmin: alan oranıyla ölçekle
      const k = Math.min(1, 600 / Math.max(w, H));
      const c = renderToCanvas(doc, assetCache, Math.max(16, Math.round(w * k)), Math.max(16, Math.round(H * k)));
      const blob = await toBlob(c, opt.format === 'png' ? 'image/png' : 'image/jpeg', opt.quality);
      // tam renk (4:4:4) JPEG, tarayıcının 4:2:0 çıktısından ~%20 büyük olur
      let est = blob.size / (k * k) * (opt.format === 'png' ? 0.9 : 0.75 * (opt.chroma === '420' ? 1 : 1.2));
      if (opt.format === 'jpeg' && opt.maxBytes) est = Math.min(est, opt.maxBytes * n);
      sizeInfo.textContent = `${n > 1 ? `${n} parça, her biri ${Math.round(w / spec.cols)}×${Math.round(H / spec.rows)}` : `${w}×${H} piksel`} · yaklaşık ${formatBytes(est)}${n > 1 ? ' toplam' : ''}${opt.format === 'jpeg' && opt.maxBytes ? ` (dosya başı en fazla ${formatBytes(opt.maxBytes)})` : ''}`;
    } catch { sizeInfo.textContent = ''; }
  }, 250);

  // --- önizleme ---
  async function refreshPreview() {
    const outs = await renderFinal({ preview: true });
    prevBox.replaceChildren();
    if (previewMode === 'design') {
      if (outs.length === 1) prevBox.append(outs[0]);
      else prevBox.append(h('div', { class: 'ex-tiles', style: { display: 'grid', gridTemplateColumns: `repeat(${spec.cols}, 1fr)`, gap: '6px', maxWidth: '100%', maxHeight: '100%' } }, outs.map(o => h('div', { class: 'ex-tile' }, (o.style.width = '100%', o.style.height = 'auto', o), h('span', { class: 'ex-tl' }, tileLabel(o._tile, spec))))));
    } else if (previewMode === 'feed') {
      let i = 0;
      const img = h('div', { class: 'fi' }, outs[0]);
      const dots = outs.length > 1 ? h('div', { class: 'dots' }, outs.map((_, j) => h('i', { class: j === 0 ? 'on' : '' }))) : null;
      const go = d => { i = (i + d + outs.length) % outs.length; img.replaceChildren(outs[i]); [...dots.children].forEach((x, j) => x.classList.toggle('on', j === i)); };
      if (outs.length > 1) { let sx = null; img.addEventListener('pointerdown', e => { sx = e.clientX; }); img.addEventListener('pointerup', e => { if (sx != null && Math.abs(e.clientX - sx) > 30) go(e.clientX < sx ? 1 : -1); else if (sx != null) go(1); sx = null; }); }
      prevBox.append(h('div', { class: 'feed' }, h('div', { class: 'fh' }, h('i', {}, initials), h('b', {}, handle), h('span', { class: 'grow' }), h('span', { class: 'tiny' }, '•••')), img, dots,
        h('div', { class: 'fa' }, '♡', h('span', {}, '💬'), h('span', {}, '↗'), h('span', { class: 'grow' }), '⌑'), capEl(),
        opt.caption.length > 125 ? h('div', { class: 'tiny fnote' }, `İlk ${Math.min(125, opt.caption.length)} karakter “devamı”na basmadan görünür. Önemli bilgiyi başa yaz.`) : null));
    } else if (previewMode === 'story') {
      // Telefon çerçevesinde hikâye: 9:16 tasarım tam ekran, diğerleri bulanık zemin üstünde kart olarak
      const ph = h('div', { class: 'phone-story', id: 'ex-story' });
      const isStory = Math.abs(doc.w / doc.h - 9 / 16) < 0.01;
      const src = outs[0];
      if (isStory) {
        ph.append((src.style.width = '100%', src.style.height = '100%', src));
        const ov = overlaysFor(doc);
        for (const r of ov.rects.filter(r => r.kind !== 'crop')) ph.append(h('div', { class: 'ps-zone', title: r.label, style: { left: `${r.x / doc.w * 100}%`, top: `${r.y / doc.h * 100}%`, width: `${r.w / doc.w * 100}%`, height: `${r.h / doc.h * 100}%` } }, h('span', {}, r.label)));
      } else {
        const bg = document.createElement('canvas'); bg.width = 90; bg.height = 160; const bx = bg.getContext('2d');
        bx.filter = 'blur(8px) brightness(.6)'; const kk = Math.max(90 / src.width, 160 / src.height); bx.drawImage(src, (90 - src.width * kk) / 2, (160 - src.height * kk) / 2, src.width * kk, src.height * kk);
        bg.className = 'ps-bg'; ph.append(bg, h('div', { class: 'ps-card' }, (src.style.width = '100%', src.style.height = 'auto', src)));
      }
      ph.append(h('div', { class: 'ps-top' }, h('div', { class: 'ps-bars' }, outs.slice(0, 1).map(() => h('i'))), h('div', { class: 'ps-user' }, h('i', {}, initials), h('b', {}, handle), h('span', {}, '2 sa'))),
        h('div', { class: 'ps-bottom' }, h('span', { class: 'ps-reply' }, 'Mesaj gönder'), '♡ ↗'));
      prevBox.append(h('div', { class: 'col', style: { alignItems: 'center' } }, ph, h('div', { class: 'tiny' }, isStory ? 'Taralı alanlar Instagram düğmelerinin altında kalır; yazı ve logoyu oradan uzak tut.' : 'Bu tasarım hikâyede kart olarak görünür. Tam ekran için Tuval › Boyut › Hikâye (9:16) ya da Marka › Diğer boyutlar.')));
    } else {
      // Profil ızgarası 3:4 gösterir: her kare ortadan kırpılır
      const cell34 = src => { const me = document.createElement('canvas'); const ch = 400, cw = 300; me.width = cw; me.height = ch; const cx = me.getContext('2d'); const k = Math.max(cw / src.width, ch / src.height); cx.drawImage(src, (cw - src.width * k) / 2, (ch - src.height * k) / 2, src.width * k, src.height * k); return h('div', {}, me); };
      const cells = isGrid && opt.split && outs.length > 1 ? outs.map(cell34) : [cell34(outs[0])];
      const past = await pastThumbs;
      const fill = Math.max(0, (isGrid ? Math.ceil(cells.length / 3) * 3 + 6 : 9) - cells.length);
      for (let j = 0; j < fill; j++) cells.push(past[j] ? h('div', { style: { backgroundImage: `url("${past[j]}")`, backgroundSize: 'cover', backgroundPosition: 'center' } }) : h('div', { style: { background: `hsl(${200 + j * 17} 8% ${16 + (j % 3) * 4}%)` } }));
      const note = isGrid ? `Paylaşınca böyle dizilir. ${past.length ? 'Alttakiler müşterinin önceki işleri.' : 'Alttaki kareler örnektir.'}` : `Profilde 3:4 görünür; kenarlar kırpılabilir. ${past.length ? 'Diğerleri müşterinin önceki işleri.' : 'Diğer kareler örnektir.'}`;
      prevBox.append(h('div', { class: 'col', style: { alignItems: 'center' } }, h('div', { class: 'pgrid' }, cells), h('div', { class: 'tiny' }, note)));
    }
  }
  const refreshPreviewSoon = debounce(refreshPreview, 200);
  drawOpts(); estimate(); refreshPreview(); setTimeout(runCheck, 60);
}
