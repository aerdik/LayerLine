// Dışa aktarma ekranı: önizleme (tasarım, akış, profil, carousel), boyut, biçim, filigran,
// netleştirme, açıklama; Fotoğraflar'a kaydet, onay için düşük çözünürlüklü kopya.
import { h, icon, btn, iconBtn, toast, segmented, slider, toggle, colorField, field, pickFiles, promptBox } from './dom.js';
import { EXPORT_DEFAULTS, outputSize, splitRects, watermarkRect, WM_POSITIONS, tileGrid, fileNames, unsharp, captionTrim, proofLabelText } from '../core/exportcore.js';
import { listVersions } from '../core/versions.js';
import { splitSpec, tileCount, splitTiles, tileLabel } from '../core/split.js';
import { renderToCanvas } from '../core/render.js';
import { saveProject, kv, listProjects } from '../core/store.js';
import { clone, debounce, formatBytes, rgba } from '../core/util.js';
import { fullResAssets, cache as assetCache, importImage, loadAssets } from './assets.js';
import { shareOrDownload, copyText } from './share.js';
import { getClient } from '../core/clients.js';
import { captionFacts, writeCaption, suggestHashtags, TONES } from '../core/captionwriter.js';

const MAX_PIXELS = 16.7e6; // iPhone Safari tuval sınırı
const POS_LABEL = { tl: '↖', tc: '↑', tr: '↗', ml: '←', c: '•', mr: '→', bl: '↙', bc: '↓', br: '↘' };

export async function openExport(app, docIn) {
  // Boş şablon alanları (fotoğraf konmamış yer tutucular) dışa aktarmaya girmez
  const emptyN = docIn.layers.filter(L => L.visible && !L.assetId && (L.slot || (L.type === 'logo' && !L.wm))).length;
  const doc = { ...docIn, layers: docIn.layers.filter(L => !(!L.assetId && (L.slot || (L.type === 'logo' && !L.wm)))) };
  const client = docIn.clientId ? await getClient(docIn.clientId).catch(() => null) : null;
  const vars = { musteri: client?.name || '' };
  const cw = { tone: 'detayli', emoji: true, variant: -1, ...((await kv.get('captionWriter').catch(() => null)) || {}) }; cw.variant = -1;
  const saved = (await kv.get('exportLast').catch(() => null)) || {};
  const opt = { ...clone(EXPORT_DEFAULTS), ...clone(saved), watermark: { ...EXPORT_DEFAULTS.watermark, ...(saved.watermark || {}) }, sharpen: { ...EXPORT_DEFAULTS.sharpen, ...(saved.sharpen || {}) } };
  opt.caption = doc.caption || '';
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

  const logos = doc.layers.filter(l => l.type === 'logo' && l.assetId);
  if (opt.watermark.kind === 'logo' && !opt.watermark.assetId && logos[0]) opt.watermark.assetId = logos[0].assetId;

  // --- düzen ---
  const prevBox = h('div', { class: 'ex-canvas' });
  const modes = [{ value: 'design', label: 'Tasarım' }, { value: 'feed', label: 'Akışta' }, { value: 'grid', label: 'Profilde' }];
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
  function persistOpts() { const o = clone(opt); delete o.caption; o.proofLabel = { on: proofL.on, note: proofL.note }; kv.set('exportLast', o).catch(() => {}); if ((docIn.caption || '') !== opt.caption) { docIn.caption = opt.caption; doc.caption = opt.caption; saveProject(docIn).catch(() => {}); } }

  // --- seçenekler ---
  function drawOpts() {
    const sc = opts.scrollTop;
    opts.replaceChildren();
    if (emptyN) opts.append(h('div', { class: 'warn-box' }, `${emptyN} fotoğraf alanı boş. Boş alanlar dışa aktarılan görsele girmez.`));
    // Boyut
    const sizes = parts > 1
      ? [{ value: Math.min(doc.w, 1080 * spec.cols), label: `Instagram (${spec.cols}×1080)` }, { value: doc.w, label: 'Orijinal' }]
      : [{ value: Math.min(1080, doc.w), label: 'Instagram 1080' }, { value: doc.w, label: `Orijinal ${doc.w}` }, { value: Math.round(doc.w / 2), label: 'Yarı boyut' }];
    const uniq = sizes.filter((s, i) => sizes.findIndex(x => x.value === s.value) === i);
    opts.append(h('h4', {}, 'Boyut'), segmented(uniq, opt.width, v => { opt.width = v; drawOpts(); estimate(); }, { cls: 'full' }), sizeInfo);
    // Carousel
    if (parts > 1) opts.append(toggle(isGrid ? `${parts} ayrı gönderiye böl` : `Carousel için ${parts} parçaya böl`, opt.split, v => { opt.split = v; refreshPreview(); estimate(); drawOpts(); }),
      h('div', { class: 'tiny' }, isGrid ? 'Dosyalar paylaşım sırasıyla adlandırılır: önce 1-paylas, sonra 2-paylas… Profilde en son paylaşılan sol üstte durur, böylece resim doğru dizilir.' : 'Parçalar sıra numarasıyla kaydedilir; Instagram’da aynı sırayla seç.'));
    // Biçim
    opts.append(h('h4', {}, 'Biçim'), segmented([{ value: 'jpeg', label: 'JPG' }, { value: 'png', label: 'PNG' }], opt.format, v => { opt.format = v; drawOpts(); estimate(); }, { cls: 'full' }));
    opts.append(btn('Vektör olarak kaydet (PDF, SVG, EPS)', () => import('./vexportui.js').then(m => m.openVectorExport(null, { doc })), { icon: 'download', cls: 'sm ghost', id: 'exp-vector' }));
    if (opt.format === 'jpeg') opts.append(slider({ label: 'Kalite', value: Math.round(opt.quality * 100), min: 50, max: 100, unit: '%', onChange: v => { opt.quality = v / 100; estimate(); } }));
    else if (!doc.bg.transparent) opts.append(h('div', { class: 'tiny' }, 'PNG kayıpsızdır ama dosya büyük olur. Saydam arka plan istersen Tuval › Saydam arka plan.'));
    opts.append(toggle('Instagram sıkıştırmasına karşı netleştir', opt.sharpen.on, v => { opt.sharpen.on = v; drawOpts(); }));
    if (opt.sharpen.on) opts.append(slider({ label: 'Netlik', value: Math.round(opt.sharpen.amount * 100), min: 5, max: 100, unit: '%', onChange: v => { opt.sharpen.amount = v / 100; } }));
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
    const nm = h('input', { class: 'inp', value: opt.nameTemplate, onchange: () => { opt.nameTemplate = nm.value || '{ad}_{sira}'; drawNames(); } });
    const names = h('div', { class: 'tiny' });
    const drawNames = () => { names.textContent = 'Örnek: ' + fileNames(opt.nameTemplate, doc.name, countOut(), ext(), new Date(), vars).slice(0, 3).join(', '); };
    opts.append(h('h4', {}, 'Dosya adı'), nm, h('div', { class: 'tiny' }, '{ad} çalışma adı, {musteri} müşteri adı, {sira} parça numarası, {tarih} bugünün tarihi'), names); drawNames();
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
        btn('Sadece etiket ekle', () => { const tags = suggestHashtags({ facts: facts(), client, max: 20 }).filter(t => !opt.caption.toLocaleLowerCase('tr-TR').split(/\s+/).includes(t)); if (!tags.length) { toast('Eklenecek yeni etiket yok'); return; } setCap((opt.caption ? opt.caption.trimEnd() + '\n\n' : '') + tags.join(' ')); }, { icon: 'hash', cls: 'sm', id: 'ex-cap-tags' })));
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
    list.push({ name: n, opt: o }); await kv.set('exportPresets', list); persistOpts(); toast('Dışa aktarma ayarı kaydedildi');
  }

  // --- işleme ---
  async function renderFinal({ proof = false, preview = false } = {}) {
    let W = proof ? Math.min(opt.width, parts > 1 && opt.split ? 720 * spec.cols : 720) : opt.width;
    if (preview) W = Math.min(W, parts > 1 ? 1600 : 900);
    let { w, h: H } = outputSize(doc, W);
    if (w * H > MAX_PIXELS) { const k = Math.sqrt(MAX_PIXELS / (w * H)); w = Math.floor(w * k); H = Math.floor(H * k); if (!preview) toast(`Cihaz sınırı nedeniyle ${w}×${H} olarak kaydediliyor`); }
    const assets = preview ? assetCache : await fullResAssets(doc, w / doc.w);
    const c = renderToCanvas(doc, assets, w, H);
    const x = c.getContext('2d', { willReadFrequently: true });
    if (opt.format === 'jpeg' && doc.bg.transparent) { x.save(); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, H); x.restore(); }
    if (!preview && !proof && opt.sharpen.on) { const id = x.getImageData(0, 0, w, H); unsharp(id.data, w, H, opt.sharpen.amount); x.putImageData(id, 0, 0); }
    const rects = parts > 1 && opt.split ? splitTiles(w, H, spec) : [{ x: 0, y: 0, w, h: H, index: 0, post: 1 }];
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
  async function drawWatermark(x, X, Y, W, H, wm) {
    const op = Math.max(0.02, Math.min(1, Number(wm.opacity) || 0));
    const lay = document.createElement('canvas'); lay.width = Math.max(1, Math.round(W)); lay.height = Math.max(1, Math.round(H));
    const g = lay.getContext('2d');
    let draw, aspect;
    if (wm.kind === 'logo' && wm.assetId) {
      await loadAssets([wm.assetId]);
      const a = assetCache.get(wm.assetId);
      if (!a) return;
      aspect = a.w / a.h; draw = r => g.drawImage(a.img, r.x, r.y, r.w, r.h);
    } else {
      const text = (wm.text || 'ÖNİZLEME').toLocaleUpperCase('tr-TR');
      g.font = `800 100px Montserrat, "UI", sans-serif`;
      const tw = g.measureText(text).width; aspect = tw / 100;
      draw = r => { const fs = r.h; g.font = `800 ${fs}px Montserrat, "UI", sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = wm.color || '#fff'; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = fs * 0.15; g.fillText(text, r.x + r.w / 2, r.y + r.h / 2, r.w); };
    }
    if (wm.pos === 'tile') {
      const r0 = watermarkRect(W, H, 'c', wm.size * 0.7, aspect);
      g.translate(W / 2, H / 2); g.rotate(-Math.PI / 9); g.translate(-W / 2, -H / 2);
      for (const r of tileGrid(W * 1.4, H * 1.4, r0.w, r0.h)) draw({ ...r, x: r.x - W * 0.2, y: r.y - H * 0.2 });
    } else draw(watermarkRect(W, H, wm.pos, wm.size, aspect));
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = op; x.globalCompositeOperation = 'source-over'; x.shadowColor = 'transparent';
    x.drawImage(lay, X || 0, Y || 0); x.restore();
    lay.width = lay.height = 0;
    void rgba;
  }
  const toBlob = (c, type, q) => new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Görüntü oluşturulamadı'))), type, q));
  let busy = false;
  async function doExport({ proof = false } = {}) {
    if (busy) return; busy = true;
    const b = document.getElementById('ex-save'); b && (b.disabled = true);
    try {
      toast(proof ? 'Onay kopyası hazırlanıyor…' : 'Tam kalitede hazırlanıyor…', { ms: 1500 });
      let outs = await renderFinal({ proof });
      // Profil ızgarası: paylaşım sırasına diz (1-paylas önce)
      if (isGrid && outs.length > 1) outs = outs.slice().sort((a, b) => a._tile.post - b._tile.post);
      const type = proof || opt.format === 'jpeg' ? 'image/jpeg' : 'image/png';
      const e = proof ? 'jpg' : ext();
      const names = fileNames(proof ? '{ad}_onay_{sira}' : (isGrid && outs.length > 1 ? (opt.nameTemplate || '{ad}_{sira}') + '-paylas' : opt.nameTemplate), doc.name, outs.length, e, new Date(), vars);
      const files = [];
      for (let i = 0; i < outs.length; i++) files.push(new File([await toBlob(outs[i], type, proof ? 0.8 : opt.quality)], names[i], { type }));
      persistOpts();
      if (opt.caption && !proof) { await copyText(opt.caption); }
      const r = await shareOrDownload(files, { title: doc.name, text: opt.caption && !proof ? 'Açıklama panoya kopyalandı.' : '' });
      if (r === 'shared') toast(opt.caption && !proof ? 'Kaydedildi. Açıklama panoda, Instagram’da yapıştırabilirsin.' : 'Tamam', { kind: 'ok', ms: 3500 });
      await kv.set('lastExport', { id: doc.id, at: Date.now() }).catch(() => {});
    } catch (err) { console.error(err); toast('Dışa aktarılamadı: ' + (err.message || err), { kind: 'bad' }); }
    finally { busy = false; b && (b.disabled = false); }
  }
  const estimate = debounce(async () => {
    try {
      const { w, h: H } = outputSize(doc, opt.width);
      const n = countOut();
      sizeInfo.textContent = `${n > 1 ? `${n} parça, her biri ${Math.round(w / spec.cols)}×${Math.round(H / spec.rows)}` : `${w}×${H} piksel`} · boyut hesaplanıyor…`;
      // küçük bir örnekten tahmin: alan oranıyla ölçekle
      const k = Math.min(1, 600 / Math.max(w, H));
      const c = renderToCanvas(doc, assetCache, Math.max(16, Math.round(w * k)), Math.max(16, Math.round(H * k)));
      const blob = await toBlob(c, opt.format === 'png' ? 'image/png' : 'image/jpeg', opt.quality);
      const est = blob.size / (k * k) * (opt.format === 'png' ? 0.9 : 0.75);
      sizeInfo.textContent = `${n > 1 ? `${n} parça, her biri ${Math.round(w / spec.cols)}×${Math.round(H / spec.rows)}` : `${w}×${H} piksel`} · yaklaşık ${formatBytes(est)}${n > 1 ? ' toplam' : ''}`;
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
      prevBox.append(h('div', { class: 'feed' }, h('div', { class: 'fh' }, h('i'), h('b', {}, 'hesabin'), h('span', { class: 'grow' })), img, dots, h('div', { class: 'ff' }, h('b', {}, 'hesabin '), opt.caption || 'Açıklama burada görünür.')));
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
  drawOpts(); estimate(); refreshPreview();
}
