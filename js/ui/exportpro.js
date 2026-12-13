// Dışa aktarma ekranının kalite bölümü: "Ekran için" netlik, dosya boyutu sınırı, gelişmiş JPEG ayarları,
// ZIP, %100 yakından bakış (önce / sonra) ve "Tüm Instagram boyutları" sayfası.
import { h, btn, toast, segmented, slider, toggle, sheet } from './dom.js';
import { SCREEN_PRESETS, presetForAmount } from '../core/outsharp.js';
import { SIZE_LIMITS } from '../core/sizetarget.js';
import { IG_FORMATS } from '../core/igout.js';
import { formatBytes } from '../core/util.js';

/**
 * Seçenek öğeleri. ctx: { redraw(), countOut, canSizes, onZoom(), onSizes(), persist() }
 */
export function qualityOptions(opt, ctx) {
  const out = [];
  const cur = presetForAmount(opt.sharpen.on, opt.sharpen.amount);
  out.push(h('h4', { id: 'ex-sharp-h' }, 'Netlik (ekran için)'),
    Object.assign(segmented(SCREEN_PRESETS.map(p => ({ value: p.id, label: p.label })), cur, v => {
      const p = SCREEN_PRESETS.find(x => x.id === v);
      opt.sharpen.on = p.amount > 0; if (p.amount > 0) opt.sharpen.amount = p.amount;
      ctx.persist?.(); ctx.redraw();
    }, { cls: 'full' }), { id: 'ex-sharp' }));
  if (opt.sharpen.on) out.push(slider({ label: 'İnce ayar', value: Math.round(opt.sharpen.amount * 100), min: 5, max: 100, unit: '%', onChange: v => { opt.sharpen.amount = v / 100; ctx.persist?.(); ctx.redraw(); } }));
  out.push(h('div', { class: 'tiny' }, 'Fotoğraflar Instagram genişliğine (1080) göre netleşir: ne kadar çok küçültüldüyse o kadar. Gökyüzü ve düz alanlar temiz kalır, kenarda hale oluşmaz. Yazı ve şekiller zaten tam çözünürlükte çizilir.'),
    btn('%100 yakından bak (önce / sonra)', () => ctx.onZoom(), { icon: 'zoomfit', cls: 'sm', id: 'ex-zoom' }));
  if (opt.format === 'jpeg') {
    out.push(h('h4', {}, 'Dosya boyutu'), Object.assign(segmented(SIZE_LIMITS, opt.maxBytes || 0, v => { opt.maxBytes = v; ctx.persist?.(); ctx.redraw(); }, { cls: 'full' }), { id: 'ex-maxbytes' }),
      h('div', { class: 'tiny' }, opt.maxBytes ? `Kalite, dosya ${formatBytes(opt.maxBytes)} altında kalacak en yüksek değere kendiliğinden ayarlanır.` : 'Instagram için sınır gerekmez: 1080 genişlikte dosya zaten küçüktür.'));
  }
  // Gelişmiş
  const adv = h('details', { class: 'ex-adv', id: 'ex-adv', open: !!opt._advOpen, ontoggle: e => { opt._advOpen = e.target.open; } }, h('summary', {}, 'Gelişmiş ayarlar'));
  adv.append(Object.assign(toggle('Doğrusal ışıkta küçült (gamma doğru: koyu zemindeki ince açık yazı ve çizgiler kararmaz)', !!opt.linear, v => { opt.linear = v; ctx.persist?.(); }), { id: 'ex-linear' }));
  if (opt.format === 'jpeg') {
    adv.append(Object.assign(toggle('Aşamalı JPEG (progressive: telefonda önce bulanık, hemen ardından net açılır)', opt.progressive !== false, v => { opt.progressive = v; ctx.persist?.(); }), { id: 'ex-progressive' }),
      h('div', { class: 'lbl' }, 'Renk ayrıntısı'),
      Object.assign(segmented([{ value: '444', label: 'Tam (4:4:4)' }, { value: '420', label: 'Küçük dosya (4:2:0)' }], opt.chroma || '444', v => { opt.chroma = v; ctx.persist?.(); }, { cls: 'full' }), { id: 'ex-chroma' }),
      h('div', { class: 'tiny' }, 'Tam renk ayrıntısında kırmızı, mavi gibi renkli ince yazılar bulanmaz. Dosyaya sRGB renk profili gömülür; konum ve cihaz bilgisi yazılmaz.'));
  }
  out.push(adv);
  if (ctx.countOut > 1) out.push(Object.assign(toggle(`${ctx.countOut} dosyayı tek ZIP olarak kaydet (bilgisayara aktarmak için)`, !!opt.zip, v => { opt.zip = v; ctx.persist?.(); }), { id: 'ex-zip' }),
    h('div', { class: 'tiny' }, 'Telefonda Fotoğraflar’a kaydetmek için kapalı bırak; dosyalar paylaşım sırasıyla 01, 02… diye numaralanır.'));
  if (ctx.canSizes) out.push(btn('Tüm Instagram boyutlarında kaydet', () => ctx.onSizes(), { icon: 'stack', cls: 'sm', id: 'ex-allsizes', title: '4:5, 1:1, 3:4 ve 9:16 tek seferde' }));
  return out;
}

// İlerleme kutusu (uzun işlerde)
export function progressBox(text) {
  const bar = h('i', { style: { width: '0%' } });
  const label = h('span', {}, text);
  const el = h('div', { class: 'ex-progress', id: 'ex-progress', role: 'status' }, label, h('div', { class: 'bar' }, bar));
  document.body.append(el);
  return { set(p, t) { bar.style.width = `${Math.round(Math.max(0, Math.min(1, p)) * 100)}%`; if (t) label.textContent = t; }, close() { el.remove(); } };
}

// En çok ayrıntının (yazı, kenar) olduğu bölgenin merkezi: yakın bakış oraya açılır
export function detailCenter(canvas) {
  const k = Math.min(1, 160 / Math.max(canvas.width, canvas.height));
  const w = Math.max(8, Math.round(canvas.width * k)), hh = Math.max(8, Math.round(canvas.height * k));
  const c = document.createElement('canvas'); c.width = w; c.height = hh;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(canvas, 0, 0, w, hh);
  const d = x.getImageData(0, 0, w, hh).data;
  const cell = 8; let best = -1, bx = w / 2, by = hh / 2;
  for (let y0 = 0; y0 + cell <= hh; y0 += cell / 2) for (let x0 = 0; x0 + cell <= w; x0 += cell / 2) {
    let s = 0;
    for (let y = y0 + 1; y < y0 + cell; y++) for (let xx = x0 + 1; xx < x0 + cell; xx++) { const i = (y * w + xx) * 4; s += Math.abs(d[i] - d[i - 4]) + Math.abs(d[i] - d[i - w * 4]); }
    if (s > best) { best = s; bx = x0 + cell / 2; by = y0 + cell / 2; }
  }
  return { x: bx / w, y: by / hh };
}

/**
 * %100 yakından bakış: Sonra = yeni yöntem (Lanczos + ekran netliği). Önce = netleştirmesiz ya da eski yöntem.
 * getCanvas(kind): kind 'new' | 'nosharp' | 'old' → Promise<canvas> (aynı çıkış ölçüsünde)
 */
export async function openZoom({ getCanvas, part = 0 }) {
  let cmp = 'nosharp', zoom = 1, split = 50;
  const cache = {};
  const get = async k => (cache[k] ||= getCanvas(k));
  const stage = h('div', { class: 'ex-zoom-stage', id: 'ex-zoom-stage' });
  const info = h('div', { class: 'tiny', id: 'ex-zoom-info' }, 'Hazırlanıyor…');
  const legend = h('div', { class: 'row ez-legend' });
  const range = h('input', { type: 'range', min: 0, max: 100, value: split, id: 'ex-zoom-split', 'aria-label': 'Önce / sonra ayırıcı', oninput: () => { split = +range.value; place(); } });
  let afterEl = null, beforeEl = null;
  function place() { if (beforeEl) beforeEl.style.clipPath = `inset(0 ${100 - split}% 0 0)`; const ln = stage.querySelector('.ez-line'); if (ln) ln.style.left = split + '%'; }
  async function draw(keepScroll = false) {
    const sx = stage.scrollLeft, sy = stage.scrollTop;
    info.textContent = 'Hazırlanıyor…';
    const [a, b] = await Promise.all([get('new'), get(cmp)]);
    const dpr = window.devicePixelRatio || 1;
    const cw = (a.width / dpr) * zoom, ch = (a.height / dpr) * zoom;
    const img = (c, cls) => { const im = h('canvas', { class: cls }); im.width = c.width; im.height = c.height; im.getContext('2d').drawImage(c, 0, 0); Object.assign(im.style, { width: cw + 'px', height: ch + 'px', imageRendering: zoom > 1 ? 'pixelated' : 'auto' }); return im; };
    afterEl = img(a, 'ez-after'); beforeEl = img(b, 'ez-before');
    const box = h('div', { class: 'ez-box', style: { width: cw + 'px', height: ch + 'px' } }, afterEl, beforeEl, h('div', { class: 'ez-line' }));
    legend.replaceChildren(h('span', { class: 'ez-tag' }, '◀ Önce: ' + (cmp === 'old' ? 'eski yöntem' : 'netleştirmesiz')), h('span', { class: 'grow' }), h('span', { class: 'ez-tag' }, 'Sonra: yeni ▶'));
    stage.replaceChildren(box); place();
    if (keepScroll) { stage.scrollLeft = sx * (zoom / (stage._z || zoom)); stage.scrollTop = sy * (zoom / (stage._z || zoom)); }
    else { const c = detailCenter(a); stage.scrollLeft = c.x * cw - stage.clientWidth / 2; stage.scrollTop = c.y * ch - stage.clientHeight / 2; }
    stage._z = zoom;
    info.textContent = `${a.width}×${a.height} piksel · ${zoom === 1 ? 'telefonda Instagram’daki gerçek boyut (1 piksel = 1 ekran noktası)' : '2 kat büyütülmüş'}. Ayırıcıyı kaydırarak karşılaştır.`;
  }
  const s = sheet({
    title: '%100 yakından bak', full: true, cls: 'ex-zoom',
    body: h('div', { class: 'col' },
      h('div', { class: 'row' },
        Object.assign(segmented([{ value: 'nosharp', label: 'Netleştirmesiz' }, { value: 'old', label: 'Eski yöntem' }], cmp, v => { cmp = v; draw(true); }), { id: 'ex-zoom-cmp' }),
        Object.assign(segmented([{ value: 1, label: '%100' }, { value: 2, label: '%200' }], zoom, v => { zoom = v; draw(true); }), { id: 'ex-zoom-level' })),
      legend, stage, range, info),
  });
  void part;
  await draw();
  return s;
}

/**
 * Tüm Instagram boyutları sayfası. current: belgenin kendi biçimi (id) ya da null.
 * onRun(seçilen biçimler, { zip }) → Promise; ilerlemeyi kendisi gösterir.
 */
export function openAllSizes({ current = null, isTemplate = false, onRun }) {
  const sel = new Set(IG_FORMATS.map(f => f.id));
  let zip = false;
  const list = h('div', { class: 'col', id: 'ex-sizes-list' });
  const draw = () => list.replaceChildren(...IG_FORMATS.map(f => Object.assign(toggle(`${f.label} · ${f.w}×${f.h}${f.id === current ? ' (bu tasarım)' : ''} — ${f.note}`, sel.has(f.id), v => { if (v) sel.add(f.id); else sel.delete(f.id); }), { id: 'ex-size-' + f.id })));
  draw();
  const s = sheet({
    title: 'Tüm Instagram boyutları',
    body: h('div', { class: 'col' },
      h('div', { class: 'tiny' }, isTemplate
        ? 'Şablondan gelen tasarım her boyut için yeniden dizilir: yazılar ve fotoğraflar aynı kalır. Bu çalışma değişmez.'
        : 'Zemin fotoğrafı yeni boyutu kaplar; başlık üstte, iletişim altta kalacak şekilde öğeler yeniden yerleşir. Hikâyede Instagram düğmelerinin altı boş bırakılır. Bu çalışma değişmez.'),
      list,
      Object.assign(toggle('Tek ZIP dosyası olarak kaydet', zip, v => { zip = v; }), { id: 'ex-sizes-zip' }),
      btn('Seçilenleri kaydet', async () => {
        if (!sel.size) { toast('En az bir boyut seç'); return; }
        s.close();
        await onRun(IG_FORMATS.filter(f => sel.has(f.id)), { zip });
      }, { icon: 'download', cls: 'primary', id: 'ex-sizes-go' })),
  });
  return s;
}

// "Nerede bulurum" komutları: dışa aktarma ekranı açılınca ilgili düğmeye bas
export function afterOpen(id, tries = 40) {
  const el = document.getElementById(id);
  if (el) { el.scrollIntoView?.({ block: 'center' }); el.click(); return; }
  if (tries > 0) setTimeout(() => afterOpen(id, tries - 1), 150);
}
