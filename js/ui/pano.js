// Panorama birleştirme ekranı: 2–10 fotoğraf seç, sırala, birleştir; sonucu çalışma olarak aç,
// kaydırmalı gönderiye böl ya da Fotoğraflar'a kaydet. Hesap arka planda (worker) yapılır.
import { h, btn, toast, sheet, pickFiles, segmented, icon } from './dom.js';
import { decode, downscale, importCanvasAsset } from './assets.js';
import { stitch, orderByName } from '../core/pano.js';
import { createDoc, createImageLayer, addLayer } from '../core/doc.js';
import { saveProject } from '../core/store.js';
import { shareOrDownload } from './share.js';

const MAX_FILES = 10;
const THUMB = 220;

function runStitch(imgs, opts, onProgress) {
  return new Promise((resolve, reject) => {
    let wk = null;
    try { wk = new Worker(new URL('../core/pano.worker.js', import.meta.url), { type: 'module' }); } catch { wk = null; }
    const local = () => {
      try { resolve(stitch(imgs, { ...opts, onProgress })); } catch (e) { reject(e); }
    };
    if (!wk) return setTimeout(local, 30);
    let started = false;
    wk.onmessage = e => {
      const d = e.data; started = true;
      if (d.progress != null) return onProgress && onProgress(d.progress);
      wk.terminate();
      d.error ? reject(new Error(d.error)) : resolve(d.out);
    };
    wk.onerror = ev => { ev.preventDefault?.(); wk.terminate(); if (!started) local(); else reject(new Error('Birleştirme yarıda kaldı (bellek yetmemiş olabilir). Daha az fotoğrafla dene.')); };
    // görüntüler kopyalanmadan aktarılır; ana tarafta tekrar gerekirse yeniden çözülür
    wk.postMessage({ job: 1, imgs, opts }, imgs.map(i => i.data.buffer));
  });
}

function toCanvas(img) {
  const c = document.createElement('canvas'); c.width = img.w; c.height = img.h;
  c.getContext('2d').putImageData(new ImageData(img.data, img.w, img.h), 0, 0);
  return c;
}

export async function openPanorama(app, { files: initial = null } = {}) {
  const S = { items: [], projection: 'auto', crop: true, busy: false, result: null, canvas: null };
  const body = h('div', { class: 'col', id: 'pano' });
  let s = null;

  async function addFiles(files) {
    files = orderByName(files.filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|heic|webp)$/i.test(f.name)));
    const room = MAX_FILES - S.items.length;
    if (files.length > room) toast(`En fazla ${MAX_FILES} fotoğraf birleşir; ilk ${room} tanesini aldım.`, { ms: 2600 });
    for (const f of files.slice(0, room)) {
      try {
        const d = await decode(f, { maxSide: THUMB * 2 });
        const c = downscale(d.img, d.w, d.h, THUMB); d.img.close?.(); if (d.url) URL.revokeObjectURL(d.url);
        S.items.push({ file: f, thumb: c.toDataURL('image/jpeg', 0.7), w: d.natW || d.w, h: d.natH || d.h });
      } catch (e) { toast(`${f.name} açılamadı`, { kind: 'bad' }); }
    }
    S.result = null; draw();
  }
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= S.items.length) return; [S.items[i], S.items[j]] = [S.items[j], S.items[i]]; S.result = null; draw(); };

  async function run() {
    if (S.items.length < 2) return toast('En az 2 fotoğraf seç');
    if (S.busy) return;
    S.busy = true; S.result = null; draw();
    const bar = body.querySelector('#pano-bar i'), lbl = body.querySelector('#pano-step');
    const setP = (p, t) => { if (bar) bar.style.width = Math.round(p * 100) + '%'; if (t && lbl) lbl.textContent = t; };
    try {
      // bellek: iPhone için toplam piksel sınırı
      const per = Math.max(2e6, Math.min(8e6, 40e6 / S.items.length));
      const imgs = [];
      for (let i = 0; i < S.items.length; i++) {
        setP(0.1 * i / S.items.length, `Fotoğraflar hazırlanıyor (${i + 1}/${S.items.length})…`);
        const d = await decode(S.items[i].file, { maxPx: per });
        const side = Math.sqrt(per * Math.max(d.w, d.h) / Math.min(d.w, d.h));
        const c = downscale(d.img, d.w, d.h, Math.round(side)); d.img.close?.(); if (d.url) URL.revokeObjectURL(d.url);
        const id = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
        imgs.push({ w: id.width, h: id.height, data: id.data });
        c.width = c.height = 1;
      }
      setP(0.1, 'Fotoğraflar eşleştiriliyor…');
      const out = await runStitch(imgs, { projection: S.projection, crop: S.crop, maxPx: 14e6, maxH: 3000 }, p => setP(p, p < 0.5 ? 'Fotoğraflar eşleştiriliyor…' : p < 0.95 ? 'Dikişler birleştiriliyor…' : 'Kenarlar kırpılıyor…'));
      S.canvas = toCanvas(out);
      S.result = { w: out.w, h: out.h, weak: out.weak || [], projection: out.projection };
    } catch (e) {
      toast(e.message || 'Birleştirilemedi', { kind: 'bad', ms: 4000 });
    }
    S.busy = false; draw();
  }

  async function toAsset() {
    if (S._asset) return S._asset;
    const name = 'panorama-' + new Date().toISOString().slice(0, 10) + (S.crop ? '.jpg' : '.png');
    S._asset = await importCanvasAsset(S.canvas, { name, kind: 'photo', type: S.crop ? 'image/jpeg' : 'image/png', quality: 0.92 });
    return S._asset;
  }
  async function openAsWork() {
    try {
      const a = await toAsset();
      const doc = createDoc({ w: a.w, h: a.h, name: 'Panorama · ' + new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }), workspace: 'photo' });
      const L = createImageLayer(doc, { assetId: a.id, natW: a.w, natH: a.h, name: 'Panorama' });
      L.locked = true; addLayer(doc, L);
      await saveProject(doc);
      s.close(); app.openEditor(doc);
    } catch (e) { toast(e.message || 'Açılamadı', { kind: 'bad' }); }
  }
  async function toCarousel() {
    try {
      const a = await toAsset();
      s.close();
      const { openSplitSetup } = await import('./start.js');
      openSplitSetup(app, 'swipe', { asset: a });
    } catch (e) { toast(e.message || 'Açılamadı', { kind: 'bad' }); }
  }
  async function saveJpg() {
    const type = S.crop ? 'image/jpeg' : 'image/png';
    const blob = await new Promise(r => S.canvas.toBlob(r, type, 0.92));
    if (!blob) return toast('Kaydedilemedi', { kind: 'bad' });
    await shareOrDownload([new File([blob], 'panorama.' + (S.crop ? 'jpg' : 'png'), { type })], { title: 'Panorama' });
  }

  function draw() {
    const list = h('div', { class: 'pano-list', id: 'pano-list' }, S.items.map((it, i) => h('div', { class: 'pano-item', id: 'pano-it-' + i },
      h('img', { src: it.thumb, alt: '' }), h('span', { class: 'pano-n' }, String(i + 1)),
      h('div', { class: 'pano-acts' },
        h('button', { type: 'button', class: 'mini', 'aria-label': 'Sola al', disabled: i === 0, onclick: () => move(i, -1) }, icon('back')),
        h('button', { type: 'button', class: 'mini', 'aria-label': 'Çıkar', onclick: () => { S.items.splice(i, 1); S.result = null; draw(); } }, icon('x')),
        h('button', { type: 'button', class: 'mini', 'aria-label': 'Sağa al', disabled: i === S.items.length - 1, onclick: () => move(i, 1) }, icon('right'))))));
    const kids = [
      h('div', { class: 'tiny' }, 'Aynı yerden, makineyi döndürerek soldan sağa çektiğin fotoğrafları seç. Her kare bir öncekiyle üçte bir kadar örtüşsün. Sıra dosya adına göre gelir; okla değiştirebilirsin.'),
      h('div', { class: 'btnrow' },
        btn(S.items.length ? 'Fotoğraf ekle' : 'Fotoğrafları seç', async () => { const f = await pickFiles({ accept: 'image/*', multiple: true }); if (f.length) addFiles(f); }, { icon: 'image', cls: S.items.length ? '' : 'primary', id: 'pano-pick' }),
        S.items.length > 1 ? btn('Sırayı ters çevir', () => { S.items.reverse(); S.result = null; draw(); }, { cls: 'ghost', id: 'pano-rev' }) : null,
        S.items.length ? btn('Temizle', () => { S.items = []; S.result = null; draw(); }, { cls: 'ghost', id: 'pano-clear' }) : null),
      S.items.length ? list : null,
    ];
    if (S.items.length >= 2) kids.push(
      h('b', {}, 'Çekim şekli'),
      segmented([{ value: 'auto', label: 'Otomatik' }, { value: 'cyl', label: 'Döndürerek çektim' }, { value: 'flat', label: 'Yana kayarak çektim' }], S.projection, v => { S.projection = v; S.result = null; draw(); }, { cls: 'scroll' }),
      h('label', { class: 'row check' }, h('input', { type: 'checkbox', id: 'pano-crop', checked: S.crop, onchange: e => { S.crop = e.target.checked; S.result = null; draw(); } }), h('span', {}, 'Kenarlardaki boşlukları kırp')),
      S.busy ? h('div', { class: 'col' }, h('div', { class: 'meter', id: 'pano-bar' }, h('i', { style: { width: '0%' } })), h('div', { class: 'tiny', id: 'pano-step' }, 'Başlıyor…'))
        : btn(S.result ? 'Yeniden birleştir' : 'Birleştir', run, { icon: 'pano', cls: S.result ? 'ghost' : 'primary block', id: 'pano-run' }));
    if (S.result && S.canvas) {
      const prev = S.canvas.toDataURL('image/jpeg', 0.6);
      kids.push(h('img', { class: 'pano-prev', id: 'pano-prev', src: prev, alt: 'Panorama önizleme' }),
        h('div', { class: 'tiny', id: 'pano-info' }, `${S.result.w}×${S.result.h} piksel · ${S.result.projection === 'flat' ? 'yana kayarak çekim' : 'döndürerek çekim'} olarak birleştirildi.`),
        S.result.weak.length ? h('div', { class: 'tiny warn', id: 'pano-weak' }, `${S.result.weak.map(i => `${i + 1}. ile ${i + 2}.`).join(', ')} fotoğraf arasında yeterli ortak alan bulamadım. Sırayı kontrol et ya da örtüşen bir kare ekle.`) : null,
        btn('Kaydırmalı gönderiye böl', toCarousel, { icon: 'carousel', cls: 'primary block', id: 'pano-split' }),
        h('div', { class: 'btnrow' }, btn('Çalışma olarak aç', openAsWork, { icon: 'image', id: 'pano-open' }), btn('Fotoğraflar\'a kaydet', saveJpg, { icon: 'download', cls: 'ghost', id: 'pano-save' })));
    }
    body.replaceChildren(...kids.filter(Boolean));
  }

  s = sheet({ title: 'Panorama birleştirme', body, cls: 'pano-sheet' });
  draw();
  if (initial && initial.length) addFiles(initial);
  return s;
}
