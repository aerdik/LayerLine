// Gelişmiş yazı paneli: renkli kelime (zengin yazı), yola yazı, satır şeridi, çoklu kontur,
// fotoğraflı yazı, kutuya sığdırma, dikey yazı, büyük/küçük harf, hassas harf ve satır aralığı.
// Bütün ayarlar yazı katmanının kendi alanlarında durur (JSON), geri al / yinele editör geçmişiyle çalışır.
import { h, btn, toast, sheet, slider, toggle, segmented, colorField, pickFiles } from './dom.js';
import { findLayer, createImageLayer, addLayer, layerIndex } from '../core/doc.js';
import { renderToCanvas, textLayout } from '../core/render.js';
import { cache as assetCache, importImage } from './assets.js';
import { setStyle, clearStyles, spansOf, styleAt, wordRanges, priceRanges, remapSpans, CASES } from '../core/richtext.js';
import { shapeOutlineCmds, shiftCmds, cmdsBox, presetPath } from '../core/pathtext.js';
import { fitAnchors, stabilize } from '../core/brushengine.js';
import { anchorsToCmds } from '../core/pathops.js';

const SW = ['#ffffff', '#111111', '#e8a33d', '#d9482b', '#2f6fde', '#2bb673', '#f5d547', '#ff4fa3'];
const TABS = [
  { id: 'rich', label: 'Renkli kelime' },
  { id: 'path', label: 'Yola yazı' },
  { id: 'look', label: 'Şerit, kontur, fotoğraf' },
  { id: 'layout', label: 'Aralık ve düzen' },
];
const cp = (s, i) => Array.from(String(s).slice(0, i)).length;           // UTF-16 sırası → harf sırası
const u16 = (s, i) => Array.from(String(s)).slice(0, i).join('').length;  // harf sırası → UTF-16 sırası

export function openTextPro(ed, L0, tab = 'rich') {
  const id = L0.id;
  const cur = () => findLayer(ed.doc, id);
  if (!cur() || cur().type !== 'text') return toast('Önce bir yazı seç');
  let active = TABS.some(t => t.id === tab) ? tab : 'rich';
  const live = (p) => ed.livePatch(id, p);
  const put = (p, key) => ed.patch(id, p, key);
  const pane = h('div', { class: 'col tp-pane', id: 'tp-pane' });
  const tabs = h('div', { class: 'chips tp-tabs', id: 'tp-tabs' });
  const drawTabs = () => tabs.replaceChildren(...TABS.map(t => h('button', { type: 'button', class: 'chip' + (t.id === active ? ' on' : ''), id: 'tp-tab-' + t.id, onclick: () => { active = t.id; drawTabs(); build(); } }, t.label)));
  function build() {
    if (!cur()) return s.close();
    pane.replaceChildren(...({ rich: richPane, path: pathPane, look: lookPane, layout: layoutPane }[active])());
  }

  // ——— 1) Renkli kelime ———
  let sel = { a: 0, b: 0 };
  function richPane() {
    const L = cur(), text = String(L.text ?? '');
    const ta = h('textarea', { class: 'inp tp-text', id: 'tp-text', rows: 3, 'aria-label': 'Yazı' });
    ta.value = text;
    const remember = () => { const t = ta.value; sel = { a: cp(t, ta.selectionStart), b: cp(t, ta.selectionEnd) }; info.textContent = selInfo(); };
    ta.addEventListener('select', remember); ta.addEventListener('keyup', remember); ta.addEventListener('pointerup', remember); ta.addEventListener('focus', remember);
    ta.addEventListener('input', () => {
      const M = cur(), old = String(M.spanText ?? M.text ?? ''), t = ta.value;
      const spans = M.spans && M.spans.length ? remapSpans(M.spans, old, t) : M.spans;
      put({ text: t, ...(spans && spans.length ? { spans, spanText: t } : {}) }, 'tp-text');
      remember(); drawWords();
    });
    const info = h('div', { class: 'hint', id: 'tp-selinfo' });
    const selInfo = () => { const t = Array.from(ta.value); return sel.b > sel.a ? `Seçili: “${t.slice(sel.a, sel.b).join('')}”` : 'Yazıdan bir parça seç ya da aşağıdaki kelimelere dokun.'; };
    info.textContent = selInfo();
    const words = h('div', { class: 'chips tp-words', id: 'tp-words' });
    const drawWords = () => words.replaceChildren(...wordRanges(ta.value).slice(0, 60).map((w, i) => h('button', { type: 'button', class: 'chip' + (w.a === sel.a && w.b === sel.b ? ' on' : ''), id: 'tp-w-' + i, onclick: () => { sel = { a: w.a, b: w.b }; ta.setSelectionRange(u16(ta.value, w.a), u16(ta.value, w.b)); info.textContent = selInfo(); drawWords(); } }, w.text)));
    drawWords();
    const range = () => { if (sel.b > sel.a) return sel; toast('Önce bir kelime ya da parça seç'); return null; };
    const style = (st, key) => { const r = range(); if (!r) return; const M = cur(); const t = String(M.text ?? ''); put({ spans: setStyle(spansOf(M), r.a, r.b, st), spanText: t }, key); };
    const now = () => styleAt(spansOf(cur()), sel.a) || {};
    return [
      h('div', { class: 'hint' }, 'Tek yazının içinde kelime kelime renk, kalınlık ve boyut. Örneğin fiyatı büyük ve renkli yap.'),
      ta, info, words,
      colorField('Seçilenin rengi', now().color || cur().fill?.color || '#ffffff', v => style({ color: v }, 'tp-color'), null, { swatches: SW }),
      h('div', { class: 'btnrow tp-quick' },
        btn('Kalın', () => style({ weight: (now().weight || 0) >= 700 ? null : 800 }), { cls: 'sm', id: 'tp-bold', icon: 'bold' }),
        btn('Eğik', () => style({ italic: now().italic ? null : true }), { cls: 'sm', id: 'tp-italic', icon: 'italic' }),
        btn('Altı çizili', () => style({ under: now().under ? null : true }), { cls: 'sm', id: 'tp-under' }),
        btn('Fosforlu', () => style({ hl: now().hl ? null : '#f5d547' }), { cls: 'sm', id: 'tp-hl' })),
      slider({ label: 'Seçilenin boyutu', value: Math.round((now().scale || 1) * 100), min: 30, max: 300, unit: '%', onInput: v => { const r = sel.b > sel.a ? sel : null; if (!r) return; const M = cur(); live({ spans: setStyle(spansOf(M), r.a, r.b, { scale: v / 100 }), spanText: String(M.text ?? '') }); }, onChange: v => style({ scale: v / 100 }, 'tp-scale') }),
      colorField('Fosforlu kalem rengi', now().hl || '#f5d547', v => style({ hl: v }, 'tp-hlc'), null, { swatches: ['#f5d547', '#7df9ff', '#ff9ad5', '#b6ff8a', '#ffffff', '#111111'] }),
      h('div', { class: 'btnrow' },
        btn('Fiyatı vurgula', () => {
          const M = cur(), t = String(M.text ?? ''), pr = priceRanges(t);
          if (!pr.length) return toast('Yazıda fiyat ya da sayı bulunamadı');
          let sp = spansOf(M); for (const r of pr) sp = setStyle(sp, r.a, r.b, { color: '#e8a33d', weight: 900, scale: 1.35 });
          put({ spans: sp, spanText: t }); toast(`${pr.length} fiyat vurgulandı`, { ms: 1200 }); build();
        }, { icon: 'sparkle', cls: 'sm primary', id: 'tp-price' }),
        btn('Seçilenin biçimini sil', () => { const r = range(); if (!r) return; const M = cur(); put({ spans: clearStyles(spansOf(M), r.a, r.b), spanText: String(M.text ?? '') }); build(); }, { cls: 'sm ghost', id: 'tp-clear' }),
        btn('Hepsini sil', () => { put({ spans: null, spanText: null }); build(); }, { cls: 'sm ghost', id: 'tp-clearall' })),
    ];
  }

  // ——— 2) Yola yazı ———
  function attach(cmdsDoc, o = {}) {
    const L = cur(); if (!cmdsDoc || !cmdsDoc.length) return;
    const b = cmdsBox(cmdsDoc), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
    const prev = L.onPath?.prev || { autoW: L.autoW, w: L.w, x: L.x, y: L.y, rot: L.rot || 0 };
    put({ onPath: { cmds: shiftCmds(cmdsDoc, -cx, -cy), start: o.start ?? 0.5, align: o.align || 'center', offset: o.offset ?? 0, flip: !!o.flip, scale: 1, src: o.src || null, prev }, x: +cx.toFixed(2), y: +cy.toFixed(2), rot: 0, autoW: true });
    toast('Yazı yola oturdu. Başlangıç ve uzaklıkla oynayabilirsin.', { ms: 1800 });
    build();
  }
  function detach() {
    const L = cur(), p = L.onPath?.prev || {};
    put({ onPath: null, ...(p.autoW !== undefined ? { autoW: p.autoW } : {}), ...(p.autoW === false && p.w ? { w: p.w } : {}), ...(p.rot !== undefined ? { rot: p.rot } : {}) });
    build();
  }
  function pathPane() {
    const L = cur(), op = L.onPath && L.onPath.cmds ? L.onPath : null;
    const d = ed.doc, shapes = d.layers.filter(x => x.type === 'shape' && x.id !== id && x.w > 0 && x.h > 0);
    const base = Math.max(L.w || 0, (L.size || 72) * 6);
    const preset = kind => {
      const w = kind === 'circle' ? Math.max(base * 0.45, (L.size || 72) * 4) : base, hgt = kind === 'line' ? 0 : base * 0.3;
      attach(shiftCmds(presetPath(kind, w, hgt), L.x, L.y), { start: kind === 'circle' ? 0 : 0.5 });
    };
    // kendin çiz: işin küçük önizlemesi üstünde parmakla yol çiz
    const k = Math.min(1, 900 / Math.max(d.w, d.h)), PW = Math.round(d.w * k), PH = Math.round(d.h * k);
    const pc = h('canvas', { class: 'tp-pathcanvas', id: 'tp-pathcanvas', width: PW, height: PH, style: { aspectRatio: `${PW} / ${PH}` } });
    const px = pc.getContext('2d');
    const paint = () => { px.clearRect(0, 0, PW, PH); px.drawImage(renderToCanvas(d, assetCache, PW, PH), 0, 0); };
    paint();
    let pts = null;
    const pos = e => { const r = pc.getBoundingClientRect(); return { x: ((e.clientX - r.left) * PW) / (r.width || PW), y: ((e.clientY - r.top) * PH) / (r.height || PH) }; };
    pc.addEventListener('pointerdown', e => { e.preventDefault(); pc.setPointerCapture?.(e.pointerId); pts = [pos(e)]; });
    pc.addEventListener('pointermove', e => {
      if (!pts) return; const q = pos(e), l = pts[pts.length - 1]; if (Math.hypot(q.x - l.x, q.y - l.y) < 2) return;
      pts.push(q); px.strokeStyle = '#2f9bff'; px.lineWidth = 3; px.lineCap = 'round'; px.beginPath(); px.moveTo(l.x, l.y); px.lineTo(q.x, q.y); px.stroke();
    });
    const up = () => {
      if (!pts) return; const P = pts; pts = null;
      if (P.length < 3) { paint(); return; }
      const sm = stabilize(P, { radius: 4, smooth: 0.3 }).map(p => ({ x: p.x / k, y: p.y / k }));
      const A = fitAnchors(sm, 2 / k), cmds = anchorsToCmds(A, false);
      attach(cmds, { start: 0.5 });
    };
    pc.addEventListener('pointerup', up); pc.addEventListener('pointercancel', up);
    const srcL = op?.src ? findLayer(d, op.src) : null;
    const out = [
      h('div', { class: 'hint' }, 'Yazı bir çizginin, şeklin ya da kendi çizdiğin yolun üstünde akar. Harfler yol boyunca döner.'),
      h('h4', {}, 'Hazır yol'),
      h('div', { class: 'chips', id: 'tp-presets' }, [['arc', 'Yay'], ['wave', 'Dalga'], ['circle', 'Daire'], ['smile', 'Gülümseme'], ['line', 'Düz']].map(([kd, lb]) => h('button', { type: 'button', class: 'chip', id: 'tp-preset-' + kd, onclick: () => preset(kd) }, lb))),
      shapes.length ? h('h4', {}, 'İşteki şeklin kenarı') : null,
      shapes.length ? h('div', { class: 'chips', id: 'tp-shapes' }, shapes.slice(-12).reverse().map(S => h('button', { type: 'button', class: 'chip' + (op?.src === S.id ? ' on' : ''), onclick: () => attach(shapeOutlineCmds(S), { start: S.kind === 'ellipse' ? 0 : 0.5, src: S.id }) }, S.name || 'Şekil'))) : null,
      h('h4', {}, 'Yolu kendin çiz'),
      h('div', { class: 'hint' }, 'Aşağıdaki küçük resmin üstünde parmağınla bir çizgi çiz; yazı o çizginin üstüne oturur.'),
      h('div', { class: 'tp-pathstage' }, pc),
    ];
    if (op) out.push(
      h('h4', {}, 'Yol ayarları'),
      slider({ label: 'Başlangıç noktası', value: Math.round((op.start ?? 0.5) * 100), min: 0, max: 100, unit: '%', onInput: v => live({ onPath: { start: v / 100 } }), onChange: v => put({ onPath: { start: v / 100 } }, 'tp-start') }),
      segmented([{ value: 'start', label: 'Baştan' }, { value: 'center', label: 'Ortadan' }, { value: 'end', label: 'Sondan' }], op.align || 'center', v => put({ onPath: { align: v } })),
      slider({ label: 'Yoldan uzaklık', value: Math.round(op.offset || 0), min: -300, max: 300, unit: 'px', onInput: v => live({ onPath: { offset: v } }), onChange: v => put({ onPath: { offset: v } }, 'tp-off') }),
      slider({ label: 'Yolun büyüklüğü', value: Math.round((op.scale || 1) * 100), min: 20, max: 400, unit: '%', onInput: v => live({ onPath: { scale: v / 100 } }), onChange: v => put({ onPath: { scale: v / 100 } }, 'tp-pscale') }),
      toggle('Yazıyı yolun öbür yüzüne çevir', !!op.flip, v => put({ onPath: { flip: v } }), { id: 'tp-flip' }),
      srcL ? toggle('Kaynak şekli gizle', srcL.visible === false, v => { ed.patch(srcL.id, { visible: !v }); }, { id: 'tp-hidesrc' }) : null,
      btn('Yolu kaldır (düz yazıya dön)', detach, { cls: 'sm ghost', id: 'tp-unpath' }));
    return out;
  }

  // ——— 3) Şerit, kontur, fotoğraf ———
  function lookPane() {
    const L = cur(), pill = L.pill || {}, strokes = L.strokes || [], m = L.textMask || {};
    const pillP = (p, key) => (key === undefined ? put({ pill: { on: true, ...p } }) : key ? put({ pill: { on: true, ...p } }, key) : live({ pill: { on: true, ...p } }));
    const photos = ed.doc.layers.filter(x => (x.type === 'image' || x.type === 'photo') && x.assetId && !x.drawing);
    const strokeRows = strokes.map((st, i) => {
      const upd = (p, key) => { const arr = (cur().strokes || []).map((x, j) => (j === i ? { ...x, ...p } : x)); key === null ? live({ strokes: arr }) : put({ strokes: arr }, key); };
      return h('div', { class: 'tp-strokerow col' },
        h('div', { class: 'row' }, h('b', {}, `Kontur ${i + 1}`), btn('Kaldır', () => { put({ strokes: (cur().strokes || []).filter((_, j) => j !== i) }); build(); }, { cls: 'sm ghost', icon: 'trash' })),
        colorField('Renk', st.color || '#000000', v => upd({ color: v }, null), v => upd({ color: v }, 'tp-sc' + i), { swatches: SW }),
        slider({ label: 'Kalınlık', value: st.width || 4, min: 1, max: 80, unit: 'px', onInput: v => upd({ width: v }, null), onChange: v => upd({ width: v }, 'tp-sw' + i) }),
        slider({ label: 'Saydamlık', value: Math.round((st.opacity ?? 1) * 100), min: 5, max: 100, unit: '%', onInput: v => upd({ opacity: v / 100 }, null), onChange: v => upd({ opacity: v / 100 }, 'tp-so' + i) }));
    });
    const usePhoto = (assetId, srcId) => { put({ textMask: { on: true, assetId, src: srcId || null, scale: m.scale || 1, dx: m.dx || 0, dy: m.dy || 0 } }); build(); };
    return [
      h('h4', {}, 'Satır şeridi (Instagram yazısı gibi)'),
      toggle('Satırların arkasına şerit koy', !!pill.on, v => { put({ pill: { on: v, color: pill.color || '#111111', opacity: pill.opacity ?? 1, padX: pill.padX ?? 0.3, padY: pill.padY ?? 0.1, radius: pill.radius ?? 0.3, mode: pill.mode || 'lines' } }); build(); }, { id: 'tp-pill' }),
      pill.on ? h('div', { class: 'col' },
        segmented([{ value: 'lines', label: 'Satır satır' }, { value: 'box', label: 'Tek kutu' }], pill.mode || 'lines', v => pillP({ mode: v })),
        colorField('Şerit rengi', pill.color || '#111111', v => pillP({ color: v }, null), v => pillP({ color: v }, 'tp-pc'), { swatches: SW }),
        slider({ label: 'Şerit saydamlığı', value: Math.round((pill.opacity ?? 1) * 100), min: 5, max: 100, unit: '%', onInput: v => pillP({ opacity: v / 100 }, null), onChange: v => pillP({ opacity: v / 100 }, 'tp-po') }),
        slider({ label: 'Yan boşluk', value: Math.round((pill.padX ?? 0.3) * 100), min: 0, max: 150, unit: '%', onInput: v => pillP({ padX: v / 100 }, null), onChange: v => pillP({ padX: v / 100 }, 'tp-px') }),
        slider({ label: 'Üst-alt boşluk', value: Math.round((pill.padY ?? 0.1) * 100), min: 0, max: 100, unit: '%', onInput: v => pillP({ padY: v / 100 }, null), onChange: v => pillP({ padY: v / 100 }, 'tp-py') }),
        slider({ label: 'Köşe yuvarlaklığı', value: Math.round((pill.radius ?? 0.3) * 100), min: 0, max: 50, unit: '%', onInput: v => pillP({ radius: v / 100 }, null), onChange: v => pillP({ radius: v / 100 }, 'tp-pr') })) : null,
      h('h4', {}, 'Çoklu kontur (iç içe çerçeve)'),
      ...strokeRows,
      strokes.length < 4 ? btn('Kontur ekle', () => { const n = (cur().strokes || []).length; put({ strokes: [...(cur().strokes || []), { color: ['#111111', '#ffffff', '#e8a33d', '#d9482b'][n % 4], width: Math.round((cur().size || 72) * (0.05 + n * 0.05)), opacity: 1 }] }); build(); }, { icon: 'plus', cls: 'sm', id: 'tp-stroke-add' }) : null,
      h('h4', {}, 'Fotoğraflı yazı (harflerin içinde fotoğraf)'),
      photos.length ? h('div', { class: 'chips', id: 'tp-photos' }, photos.slice(-10).reverse().map(P => h('button', { type: 'button', class: 'chip' + (m.on && m.assetId === P.assetId ? ' on' : ''), onclick: () => usePhoto(P.assetId, P.id) }, P.name || 'Fotoğraf'))) : h('div', { class: 'hint' }, 'İşte fotoğraf yok; aşağıdan bir fotoğraf seçebilirsin.'),
      btn('Yeni fotoğraf seç', async () => {
        const [f] = await pickFiles({ accept: 'image/*' }); if (!f) return;
        try {
          const a = await importImage(f);
          // fotoğraf gizli bir katman olarak işte durur (yedek, eşitleme ve silme temizliği onu görür)
          const P = createImageLayer(ed.doc, { assetId: a.id, natW: a.w, natH: a.h, name: 'Yazı fotoğrafı', fit: 'cover' });
          P.visible = false; addLayer(ed.doc, P, Math.max(0, layerIndex(ed.doc, id)));
          usePhoto(a.id, P.id);
        } catch (e) { toast('Fotoğraf açılamadı: ' + (e.message || e), { kind: 'bad' }); }
      }, { icon: 'image', cls: 'sm', id: 'tp-mask-new' }),
      m.on ? h('div', { class: 'col' },
        slider({ label: 'Fotoğraf büyüklüğü', value: Math.round((m.scale || 1) * 100), min: 50, max: 400, unit: '%', onInput: v => live({ textMask: { scale: v / 100 } }), onChange: v => put({ textMask: { scale: v / 100 } }, 'tp-ms') }),
        slider({ label: 'Sağa-sola kaydır', value: Math.round((m.dx || 0) * 100), min: -100, max: 100, unit: '%', onInput: v => live({ textMask: { dx: v / 100 } }), onChange: v => put({ textMask: { dx: v / 100 } }, 'tp-mx') }),
        slider({ label: 'Yukarı-aşağı kaydır', value: Math.round((m.dy || 0) * 100), min: -100, max: 100, unit: '%', onInput: v => live({ textMask: { dy: v / 100 } }), onChange: v => put({ textMask: { dy: v / 100 } }, 'tp-my') }),
        m.src && findLayer(ed.doc, m.src) ? toggle('Fotoğraf katmanını gizle', findLayer(ed.doc, m.src).visible === false, v => ed.patch(m.src, { visible: !v }), { id: 'tp-mask-hide' }) : null,
        btn('Fotoğrafı yazıdan çıkar', () => { put({ textMask: null }); build(); }, { cls: 'sm ghost', id: 'tp-mask-off' })) : null,
    ];
  }

  // ——— 4) Aralık ve düzen ———
  function layoutPane() {
    const L = cur(), fb = L.fitBox || {};
    return [
      slider({ label: 'Harf aralığı (binde)', value: L.tracking || 0, min: -200, max: 800, step: 1, onInput: v => live({ tracking: v }), onChange: v => put({ tracking: v }, 'tp-tr') }),
      slider({ label: 'Satır aralığı', value: L.lineHeight || 1.2, min: 0.6, max: 3, step: 0.01, onInput: v => live({ lineHeight: v }), onChange: v => put({ lineHeight: v }, 'tp-lh') }),
      h('div', { class: 'hint' }, 'Harf çiftleri fontun kendi aralık ayarıyla (kerning: harf çifti düzeltmesi) dizilir.'),
      h('h4', {}, 'Paragraf hizası'),
      segmented([{ value: 'left', label: 'Sola' }, { value: 'center', label: 'Ortaya' }, { value: 'right', label: 'Sağa' }, { value: 'justify', label: 'İki yana' }], L.align || 'center', v => put({ align: v })),
      h('h4', {}, 'Büyük / küçük harf'),
      h('div', { class: 'chips', id: 'tp-case' }, CASES.map(c => h('button', { type: 'button', class: 'chip' + ((L.textCase || (L.upper ? 'upper' : 'none')) === c.id ? ' on' : ''), id: 'tp-case-' + c.id, onclick: () => { put({ textCase: c.id, upper: c.id === 'upper' }); build(); } }, c.label))),
      h('h4', {}, 'Yön'),
      toggle('Dikey yazı (harfler alt alta)', !!L.vertical, v => put({ vertical: v }), { id: 'tp-vertical' }),
      h('h4', {}, 'Kutuya sığdır'),
      toggle('Yazı kutuya sığsın (uzayınca küçülür)', !!fb.on, v => {
        const M = cur();
        if (v) { const lay = textLayout(M); put({ fitBox: { on: true, w: Math.round(M.w || lay.box?.w || 600), h: Math.round(M.h || lay.height || 200), min: 6, max: fb.only ? M.size : 1200, only: !!fb.only, size0: M.size }, autoW: false }); }
        else put({ fitBox: { on: false } });
        build();
      }, { id: 'tp-fit' }),
      fb.on ? h('div', { class: 'col' },
        toggle('Sadece küçült (büyütme)', !!fb.only, v => put({ fitBox: { only: v, max: v ? fb.size0 || cur().size : 1200 } }), { id: 'tp-fit-only' }),
        slider({ label: 'Kutu genişliği', value: Math.round(fb.w || 600), min: 40, max: Math.round(ed.doc.w * 1.5), unit: 'px', onInput: v => live({ fitBox: { w: v }, w: v }), onChange: v => put({ fitBox: { w: v }, w: v }, 'tp-fw') }),
        slider({ label: 'Kutu yüksekliği', value: Math.round(fb.h || 200), min: 20, max: Math.round(ed.doc.h * 1.5), unit: 'px', onInput: v => live({ fitBox: { h: v } }), onChange: v => put({ fitBox: { h: v } }, 'tp-fh') }),
        h('div', { class: 'hint' }, 'Yazıyı uzattıkça harfler kutuya sığacak kadar küçülür.')) : null,
    ];
  }

  drawTabs();
  const s = sheet({ title: 'Gelişmiş yazı', cls: 'ed-sheet tp-sheet', body: h('div', { class: 'col tp' }, tabs, pane) });
  build();
  return { close: () => s.close(), el: s.el, tab: t => { active = t; drawTabs(); build(); } };
}

// Komut arama için: seçili yazıyla aç; yazı seçili değilse yeni bir yazı ekleyip aç
export async function runTextPro(ed, tab = 'rich') {
  let L = ed.selected?.();
  if (!L || L.type !== 'text') {
    ed.addText({ text: tab === 'rich' ? 'Satılık Daire 4.250.000 TL' : 'Yazınız' });
    L = ed.selected?.();
    if (!L || L.type !== 'text') return toast('Önce bir yazı seç');
    // yeni yazıda kendiliğinden açılan "Yazıyı düzenle" kutusu kapanır (yazı bu panelde de yazılabiliyor);
    // açık kalırsa kapanırken eski yazıyı geri yazardı
    await new Promise(r => setTimeout(r, 80));
    for (const w of document.querySelectorAll('.sheet-wrap.open')) if (w.querySelector('.sheet[aria-label="Yazıyı düzenle"]')) w.querySelector('.sheet-h button')?.click();
  }
  return openTextPro(ed, L, tab);
}
