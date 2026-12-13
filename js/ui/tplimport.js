// Fotoğraftan şablon: beğenilen gönderinin ekran görüntüsünü seç → yazılar okunur, düzen çıkarılır →
// kaynakla yan yana karşılaştır, yazı rollerini düzelt → Şablonlarım'a kaydet. Hepsi cihazda.
// Kaynağın yazıları (varsayılan), fotoğrafları ve logosu şablona girmez; yalnız düzen ve istenirse renkler.
import { h, icon, btn, toast, sheet, segmented, field, pickFiles } from './dom.js';
import { SIZE_PRESETS, createDoc } from '../core/doc.js';
import { buildImported, ROLES, roleById, nearestPreset } from '../core/tplimport.js';
import { maskFeatures, compareMasks, estimateWeight, CLASS_OF_CAT, CLASS_LABEL } from '../core/fontmatch.js';
import { FONT_FEATS } from '../core/fontfeat.js';
import { makeUserTemplate, saveUserTemplate, instantiateUser } from '../core/usertpl.js';
import { listClients, getClient, clientAssetIds } from '../core/clients.js';
import { renderToCanvas, invalidateTextCache } from '../core/render.js';
import { saveProject } from '../core/store.js';
import { loadAssets, cache as assetCache, decode } from './assets.js';
import { hooks, clientFonts } from './tplhooks.js';
import { ensureFont, nearestWeight } from './fonts.js';
import { debounce } from '../core/util.js';

// seçim düğmeleri <label> içine konmaz: düğme yeniden çizilince etiket tıklamayı ilk düğmeye aktarıyor
const group = (label, el) => h('div', { class: 'field' }, h('span', { class: 'lbl' }, label), el);
const SIZES = ['post45', 'post11', 'post34', 'story'].map(id => SIZE_PRESETS.find(p => p.id === id));
const SIZE_LABEL = { post45: '4:5', post11: 'Kare', post34: '3:4', story: 'Story' };
const MAX_SRC = 1600;
let last = null; // testler ve hata ayıklama için son çözümleme
export const lastImport = () => last;

// ——— Çözümleme Worker'da (arayüz donmasın); Worker açılamazsa ana iş parçacığında ———
function analyzeInWorker(imgData, ocr, onProgress) {
  return new Promise((res, rej) => {
    let wk = null;
    try { wk = new Worker(new URL('../core/tplimport.worker.js', import.meta.url), { type: 'module' }); } catch { wk = null; }
    if (!wk) {
      import('../core/tplimport.js').then(m => res(m.analyzeImage(imgData, ocr, { onProgress }))).catch(rej);
      return;
    }
    wk.onmessage = e => {
      const d = e.data;
      if (d.progress != null) { onProgress(d.progress, d.label); return; }
      wk.terminate();
      d.error ? rej(new Error(d.error)) : res(d.out);
    };
    wk.onerror = e => { wk.terminate(); rej(new Error(e.message || 'Çözümleme çalışmadı')); };
    wk.postMessage({ id: 1, img: { width: imgData.width, height: imgData.height, data: imgData.data }, ocr }, [imgData.data.buffer]);
  });
}

// ——— Font ince ayarı: en yakın adaylar kaynaktaki yazıyla aynı metni çizerek karşılaştırılır ———
const scratch = document.createElement('canvas');
function renderMask(text, family, weight, size, italic) {
  const x = scratch.getContext('2d', { willReadFrequently: true });
  const font = `${italic ? 'italic ' : ''}${weight} ${size}px "${family}"`;
  x.font = font;
  const w = Math.min(1400, Math.ceil(x.measureText(text).width + size)), hh = Math.ceil(size * 1.7);
  scratch.width = w; scratch.height = hh;
  x.font = font; x.fillStyle = '#fff'; x.fillRect(0, 0, w, hh); x.fillStyle = '#000'; x.textBaseline = 'alphabetic';
  x.fillText(text, size * 0.3, Math.round(size * 1.2));
  const d = x.getImageData(0, 0, w, hh).data, m = new Uint8Array(w * hh);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4] < 128 ? 1 : 0;
  return { w, h: hh, data: m };
}
async function refineFonts(an, onStep) {
  const out = {};
  const blocks = an.blocks.filter(b => b.mini && b.miniText && b.cands?.length);
  let k = 0;
  for (const b of blocks) {
    onStep?.(k++ / Math.max(1, blocks.length));
    const src = { ...b.mini, feat: maskFeatures(b.mini) };
    if (!src.feat) continue;
    const hasLower = /[a-zçğıöşü]/.test(b.miniText) && !b.upper;
    let best = null;
    for (const fam of b.cands.slice(0, 8)) {
      const F = FONT_FEATS.find(f => f.f === fam); if (!F) continue;
      for (const wk of Object.keys(F.w)) {
        const wt = Number(wk);
        await ensureFont(fam, wt, !!b.italic);
        const m = renderMask(b.miniText, fam, wt, src.feat.capH / F.capH, b.italic);
        const s = compareMasks(src, m);
        if (isFinite(s) && (!best || s < best.s)) best = { s, family: fam, F };
      }
    }
    if (!best) continue;
    const weight = estimateWeight(best.F, src.feat, hasLower);
    out[b.id] = { family: best.family, weight: nearestWeight(best.family, weight), cat: best.F.cat, cls: CLASS_OF_CAT[best.F.cat] || 'sans' };
  }
  return out;
}

// Kesiti büyüt, açık renk yazıysa tersine çevir (koyu yazı açık zemin en iyi okunur), tek satır okut
async function readLine(src, box) {
  const [bx, by, bw, bh] = box, pad = bh * 0.35;
  const x0 = Math.max(0, Math.floor(bx - pad)), y0 = Math.max(0, Math.floor(by - pad));
  const x1 = Math.min(src.width, Math.ceil(bx + bw + pad)), y1 = Math.min(src.height, Math.ceil(by + bh + pad));
  const k = Math.max(1, Math.min(4, 72 / bh));
  const c = document.createElement('canvas'); c.width = Math.round((x1 - x0) * k); c.height = Math.round((y1 - y0) * k);
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high'; x.drawImage(src, x0, y0, x1 - x0, y1 - y0, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height), u = d.data;
  const lum = i => u[i] * 0.3 + u[i + 1] * 0.59 + u[i + 2] * 0.11;
  let edge = 0, n = 0;
  for (let i = 0; i < c.width; i++) { edge += lum(i * 4) + lum(((c.height - 1) * c.width + i) * 4); n += 2; }
  const inv = edge / n < 140;
  for (let i = 0; i < u.length; i += 4) { const L = lum(i), v = inv ? 255 - L : L; u[i] = u[i + 1] = u[i + 2] = v; }
  x.putImageData(d, 0, 0);
  const { recognizeLine } = await import('./tplocr.js');
  const words = await recognizeLine(c);
  return words.filter(w => w.conf >= 45 && /[\p{L}\p{N}]/u.test(w.text))
    .map(w => ({ text: w.text, conf: w.conf, bbox: [x0 + w.bbox[0] / k, y0 + w.bbox[1] / k, x0 + w.bbox[2] / k, y0 + w.bbox[3] / k] }));
}

export async function openTplImport(app, { file = null } = {}) {
  const st = { an: null, src: null, preset: null, keepText: false, colorMode: 'source', fontMode: 'match', roles: {}, fonts: {}, client: null, name: 'Fotoğraftan şablon' };
  const clients = await listClients().catch(() => []);
  const cur = app?.editor?.doc?.clientId ? await getClient(app.editor.doc.clientId) : null;
  st.client = cur || null;
  const body = h('div', { class: 'col tpi', id: 'tpi' });
  const s = sheet({ title: 'Fotoğraftan şablon', cls: 'tpi-sheet', full: true, body, onClose: () => { st.closed = true; } });

  function intro() {
    body.replaceChildren(
      h('div', { class: 'tpi-intro' },
        h('div', { class: 'tpi-hero' }, icon('image')),
        h('p', {}, 'Beğendiğin bir gönderinin ekran görüntüsünü seç. Düzeni çıkarıp senin düzenlenebilir şablonun yapalım.'),
        h('ul', { class: 'tpi-list' },
          h('li', {}, 'Yazılar okunur; yerine aynı görevde yer tutucu yazılar gelir (başlık, fiyat, telefon…).'),
          h('li', {}, 'Fotoğraflar boş fotoğraf alanı, logo senin müşterinin logosu olur.'),
          h('li', {}, 'Kutular, hap düğmeler, daireler, çizgiler ve renk geçişleri korunur; renkler istersen marka renklerine döner.'),
          h('li', {}, 'Görsel hiçbir yere gönderilmez; her şey telefonda yapılır.')),
        btn('Görsel seç', () => pick(), { icon: 'image', cls: 'primary block', id: 'tpi-pick' }),
        h('div', { class: 'tiny' }, 'İpucu: Instagram arayüzü görünmesin diye gönderiyi kırparak ekran görüntüsü al.')));
  }
  async function pick() {
    const files = await pickFiles({ accept: 'image/*' });
    if (files[0]) run(files[0]);
  }

  // ——— İlerleme ———
  const bar = h('div', { class: 'tpi-bar' }, h('i'));
  const lbl = h('div', { class: 'small', id: 'tpi-step' }, '');
  const prog = (p, text) => { bar.firstChild.style.width = Math.round(Math.max(0, Math.min(1, p)) * 100) + '%'; if (text) lbl.textContent = text; };

  async function run(f) {
    body.replaceChildren(h('div', { class: 'tpi-progress', id: 'tpi-progress' }, h('h4', {}, 'Düzen çıkarılıyor'), bar, lbl,
      h('div', { class: 'tiny' }, 'İlk seferde yazı tanıma dosyaları yüklenir (yaklaşık 13 MB). Sonraki seferlerde internetsiz ve hızlı çalışır.')));
    prog(0.02, 'Görsel açılıyor');
    try {
      const dec = await decode(f, { maxSide: MAX_SRC });
      const k = Math.min(1, MAX_SRC / Math.max(dec.w, dec.h));
      const c = document.createElement('canvas'); c.width = Math.round(dec.w * k); c.height = Math.round(dec.h * k);
      const cx = c.getContext('2d', { willReadFrequently: true }); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(dec.img, 0, 0, c.width, c.height);
      dec.img.close?.(); if (dec.url) URL.revokeObjectURL(dec.url);
      st.src = c;
      // 1) yazı tanıma
      let ocr = null, ocrErr = null;
      try {
        const { recognize } = await import('./tplocr.js');
        prog(0.05, 'Yazı tanıma hazırlanıyor');
        ocr = await recognize(c, (status, p) => {
          if (/recogniz/i.test(status)) prog(0.35 + 0.25 * (p || 0), 'Yazılar okunuyor');
          else if (/load|init/i.test(status)) prog(0.05 + 0.3 * (p || 0), 'Yazı tanıma dosyaları yükleniyor');
        });
      } catch (e) { ocrErr = e; console.warn('yazı tanıma', e); }
      if (st.closed) return;
      // 2) düzen
      prog(0.6, 'Düzen çözümleniyor');
      let an = await analyzeInWorker(cx.getImageData(0, 0, c.width, c.height), ocr, (p, t) => prog(0.6 + 0.2 * p, t));
      if (st.closed) return;
      // ilk okumada kaçan yazılar (renkli düğmedeki açık renk yazı gibi) tek tek büyütülüp yeniden okunur
      if (ocr && an.missed?.length) {
        prog(0.82, 'Kaçan yazılar okunuyor');
        let added = 0;
        for (const m of an.missed.slice(0, 6)) {
          const words = await readLine(c, m.box).catch(() => []);
          if (words.length) { ocr.lines.push({ text: words.map(w => w.text).join(' '), conf: Math.min(...words.map(w => w.conf)), bbox: [Math.min(...words.map(w => w.bbox[0])), Math.min(...words.map(w => w.bbox[1])), Math.max(...words.map(w => w.bbox[2])), Math.max(...words.map(w => w.bbox[3]))], words }); added++; }
        }
        if (added) an = await analyzeInWorker(cx.getImageData(0, 0, c.width, c.height), ocr, (p, t) => prog(0.84 + 0.06 * p, t));
        if (st.closed) return;
      }
      an.ocrError = ocrErr ? String(ocrErr.message || ocrErr) : null;
      st.an = an;
      // 3) fontlar
      if (an.textOk && an.blocks.length) { prog(0.9, 'Yazı tipleri karşılaştırılıyor'); st.fonts = await refineFonts(an, p => prog(0.9 + 0.09 * p)); }
      st.preset = nearestPreset(an.w, an.h, SIZES);
      last = st;
      prog(1, 'Hazır');
      result();
    } catch (e) {
      console.error(e);
      body.replaceChildren(h('div', { class: 'banner bad' }, icon('info'), h('span', { class: 'grow small' }, 'Bu görselden düzen çıkarılamadı: ' + (e.message || e))),
        btn('Başka görsel seç', () => pick(), { icon: 'image', cls: 'block', id: 'tpi-pick' }));
    }
  }

  // ——— Sonuç ———
  const prev = h('canvas', { class: 'tpi-prev', id: 'tpi-prev' });
  let busy = 0;
  async function buildDoc() {
    const t = buildImported(st.an, { preset: st.preset, keepText: st.keepText, colorMode: st.colorMode, fontMode: st.fontMode, roles: st.roles, fonts: st.fonts });
    const doc = createDoc({ w: t.w, h: t.h, name: st.name, workspace: st.preset.id === 'story' ? 'story' : 'post', preset: st.preset.id });
    doc.layers = t.layers; doc.fields = t.fields; doc.tplDefs = t.defs; doc.bg = t.bg; doc.bgRole = t.bgRole;
    // fontlar ölçümden önce yüklenmeli (yazı sığdırma doğru çalışsın)
    await clientFonts(st.client);
    const fams = new Map();
    for (const L of doc.layers) if (L.type === 'text' && !L.fontRole) fams.set(L.font + '|' + L.weight + '|' + !!L.italic, [L.font, nearestWeight(L.font, L.weight), !!L.italic]);
    const loaded = await Promise.all([...fams.values()].map(([f, w, i]) => ensureFont(f, w, i)));
    if (loaded.some(Boolean)) invalidateTextCache();
    return doc;
  }
  function recOf(doc, thumb = null) {
    const rec = makeUserTemplate(doc, { label: st.name, thumb, sector: st.client?.sector || null });
    rec.fromPhoto = true;
    return rec;
  }
  async function instantiate(name) {
    const doc = await buildDoc();
    const rec = recOf(doc);
    if (st.client) await loadAssets(clientAssetIds(st.client));
    return { rec, doc: instantiateUser(rec, { client: st.client, createDoc, hooks, name }) };
  }
  const redraw = debounce(async () => {
    const my = ++busy;
    try {
      const { doc } = await instantiate();
      if (my !== busy) return;
      renderToCanvas(doc, assetCache, 540, Math.round(540 * doc.h / doc.w), prev);
    } catch (e) { console.warn('şablon önizleme', e); }
  }, 120);

  function result() {
    const an = st.an;
    // kaynak + seçilebilir yazı alanları
    const srcC = h('canvas', { class: 'tpi-srcc' });
    srcC.width = Math.round(540 * Math.min(1, an.w / Math.max(an.w, an.h) * 1.25)); srcC.height = Math.round(srcC.width * an.h / an.w);
    srcC.getContext('2d').drawImage(st.src, 0, 0, srcC.width, srcC.height);
    const ov = h('div', { class: 'tpi-ov', id: 'tpi-ov' });
    const pc = (v, t) => (v / t * 100).toFixed(2) + '%';
    const box = (b, cls, label, onclick, id) => h(onclick ? 'button' : 'div', { type: onclick ? 'button' : undefined, class: 'tpi-box ' + cls, id, title: label, onclick,
      style: { left: pc(b[0], an.w), top: pc(b[1], an.h), width: pc(b[2], an.w), height: pc(b[3], an.h) } }, h('span', {}, label));
    const drawOv = () => {
      ov.replaceChildren(
        ...an.photos.map(P => box(P.box, 'ph', 'Fotoğraf')),
        ...(an.logo ? [box(an.logo.box, 'lg', 'Logo')] : []),
        ...an.shapes.filter(S => S.box[2] * S.box[3] > an.w * an.h * 0.004).map(S => box(S.box, 'sh', '')),
        ...an.blocks.map(b => { const r = st.roles[b.id] || b.role; return box(b.box, 'tx' + (r === 'yok' ? ' off' : ''), roleById(r).label, () => roleSheet(b), 'tpi-b-' + b.id); }));
    };
    drawOv();
    const counts = [
      an.blocks.length ? `${an.blocks.length} yazı alanı` : null, an.shapes.length ? `${an.shapes.length} şekil` : null,
      an.photos.length ? `${an.photos.length} fotoğraf alanı` : null, an.logo ? 'logo yeri' : null].filter(Boolean).join(' · ') || 'Belirgin bir düzen bulunamadı';
    const warn = !an.textOk ? h('div', { class: 'banner warn', id: 'tpi-noocr' }, icon('info'), h('span', { class: 'grow small' }, 'Yazı tanıma bu cihazda çalışmadı; yazı alanları yalnız görünüşlerinden bulundu ve içerikleri okunmadı. Düzen ve şekiller yine de çıkarıldı.')) : null;
    // seçenekler
    const segT = segmented([{ value: 'ph', label: 'Yer tutucu' }, { value: 'keep', label: 'Yazıları koru' }], st.keepText ? 'keep' : 'ph', v => { st.keepText = v === 'keep'; redraw(); });
    segT.id = 'tpi-text';
    const segC = segmented([{ value: 'source', label: 'Kaynak renkleri' }, { value: 'brand', label: 'Marka renkleri' }], st.colorMode, v => { st.colorMode = v; redraw(); });
    segC.id = 'tpi-colors';
    const segF = segmented([{ value: 'match', label: 'Benzer font' }, { value: 'brand', label: 'Marka fontları' }], st.fontMode, v => { st.fontMode = v; redraw(); });
    segF.id = 'tpi-fonts';
    const segS = segmented(SIZES.map(p => ({ value: p.id, label: SIZE_LABEL[p.id] })), st.preset.id, v => { st.preset = SIZES.find(p => p.id === v); redraw(); });
    segS.id = 'tpi-size';
    const csel = h('select', { class: 'inp', id: 'tpi-client', onchange: async () => { st.client = csel.value ? await getClient(csel.value) : null; redraw(); } },
      h('option', { value: '' }, 'Müşterisiz (genel renkler)'), clients.map(c => h('option', { value: c.id, selected: c.id === st.client?.id }, c.name)));
    // bulunan fontlar
    const fontRows = an.blocks.filter(b => b.font).map(b => {
      const f = st.fonts[b.id] || b.font;
      return h('div', { class: 'tpi-frow' }, h('span', { class: 'grow' }, h('b', {}, roleById(st.roles[b.id] || b.role).label), ' · ', h('span', { style: { fontFamily: `"${f.family}"`, fontWeight: f.weight } }, f.family)),
        h('small', {}, `${CLASS_LABEL[f.cls] || ''} · ${f.weight}`));
    });
    const nameIn = h('input', { class: 'inp', id: 'tpi-name', value: st.name, oninput: () => { st.name = nameIn.value.trim() || 'Fotoğraftan şablon'; } });
    body.replaceChildren(
      h('div', { class: 'banner', id: 'tpi-summary' }, icon('check'), h('span', { class: 'grow small' }, h('b', {}, 'Bulunanlar: '), counts)),
      warn,
      h('div', { class: 'tpi-pair' },
        h('figure', {}, h('div', { class: 'tpi-srcw' }, srcC, ov), h('figcaption', { class: 'tiny' }, 'Kaynak · yazı alanına dokun, görevini değiştir')),
        h('figure', {}, prev, h('figcaption', { class: 'tiny' }, 'Şablonun'))),
      h('div', { class: 'col tpi-opts' },
        group('Yazılar', segT), group('Renkler', segC), group('Yazı tipi', segF), group('Boyut', segS), field('Önizleme müşterisi', csel)),
      fontRows.length ? h('div', { class: 'tpi-fontlist', id: 'tpi-fontlist' }, h('h4', {}, 'Bulunan yazı tipleri'), ...fontRows,
        h('div', { class: 'tiny' }, 'Uygulamadaki fontlar arasında en yakını seçildi. Editörde istediğin yazıya dokunup değiştirebilirsin.')) : null,
      h('div', { class: 'col tpi-save' },
        field('Şablon adı', nameIn),
        btn('Şablonlarım’a kaydet', () => save(false), { icon: 'stack', cls: 'primary block', id: 'tpi-save' }),
        btn('Kaydet ve hemen kullan', () => save(true), { icon: 'check', cls: 'block', id: 'tpi-save-open' }),
        btn('Başka görsel seç', () => pick(), { icon: 'image', cls: 'ghost block sm', id: 'tpi-again' }),
        h('div', { class: 'tiny' }, 'Kaydedince Şablon kütüphanesi › Şablonlarım’da durur. Müşteri seçip tek dokunuşla kurarsın; telefon, Instagram ve web müşteri kartından gelir.')));
    st.redrawOv = drawOv;
    redraw(); redraw.flush?.();
  }

  function roleSheet(b) {
    const curRole = st.roles[b.id] || b.role;
    const rs = sheet({ title: 'Bu yazının görevi', cls: 'tpi-role-sheet', body: h('div', { class: 'col' },
      h('div', { class: 'tiny' }, b.text ? `Kaynakta: “${b.text.replace(/\n/g, ' ').slice(0, 80)}”` : 'Bu yazının içeriği okunamadı.'),
      h('div', { class: 'tpi-roles' }, ROLES.map(R => h('button', { type: 'button', class: 'chip' + (R.id === curRole ? ' on' : ''), id: 'tpi-role-' + R.id, onclick: () => {
        st.roles[b.id] = R.id; rs.close(); st.redrawOv?.(); redraw(); toast(R.id === 'yok' ? 'Bu yazı şablona girmeyecek' : `Görevi: ${R.label}`);
      } }, R.label)))) });
  }

  async function save(open) {
    try {
      const doc = await buildDoc();
      let thumb = null;
      try {
        const td = instantiateUser(recOf(doc), { client: null, createDoc, hooks });
        thumb = renderToCanvas(td, assetCache, 320).toDataURL('image/jpeg', 0.8);
      } catch (e) { console.warn('şablon küçük resmi', e); }
      const rec = recOf(doc, thumb);
      await saveUserTemplate(rec);
      toast(`"${rec.label}" Şablonlarım’a eklendi`, { kind: 'ok', ms: 3000 });
      if (!open) {
        s.close();
        // şablon kütüphanesi açıksa Şablonlarım yenilensin ki yeni kayıt hemen görünsün
        if (document.getElementById('tpl-grid')) app.openTemplates({ group: 'mine', size: st.preset.id });
        return rec;
      }
      if (st.client) await loadAssets(clientAssetIds(st.client));
      await clientFonts(st.client);
      const nd = instantiateUser(rec, { client: st.client, createDoc, hooks, name: [rec.label, st.client?.name].filter(Boolean).join(' · ') });
      await saveProject(nd);
      s.close();
      await app.openEditor(nd);
      return rec;
    } catch (e) { toast(e.message || 'Kaydedilemedi', { kind: 'bad' }); return null; }
  }

  if (file) run(file); else intro();
  return { close: s.close, state: st };
}
