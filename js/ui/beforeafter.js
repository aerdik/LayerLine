// Önce / sonra stüdyosu: iki fotoğraf, altı düzen, kaydırma çizgisi, etiketler.
// Fotoğraflar normal fotoğraf alanıdır: dokununca seçilir, Ayarlar › Çerçeve ile kaydırılır.
import { h, btn, toast, sheet, slider, toggle, segmented, pickFiles } from './dom.js';
import { importImage } from './assets.js';
import { kv } from '../core/store.js';
import { getClient, DEFAULT_COLORS } from '../core/clients.js';
import { fillSlot } from '../core/tplengine.js';
import { BA_LAYOUTS, BA_LABEL_SETS, normBA, layoutBA, baPhoto, maskFor, photoRects } from '../core/beforeafter.js';

function thumbSVG(id, w = 64, hh = 64) {
  const set = normBA({ layout: id, gap: 6 }), r = photoRects(set, w, hh), m = maskFor(set);
  const rect = (q, c, rx = 0) => `<rect x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" rx="${rx}" fill="${c}"/>`;
  let s = `<svg viewBox="0 0 ${w} ${hh}" width="${w}" height="${hh}" xmlns="http://www.w3.org/2000/svg">`;
  if (m) {
    s += rect({ x: 0, y: 0, w, h: hh }, '#c8a25a');
    s += `<polygon points="${m.map(([x, y]) => `${x * w},${y * hh}`).join(' ')}" fill="#5b6472"/>`;
    s += `<polyline points="${m.slice(1, 3).map(([x, y]) => `${x * w},${y * hh}`).join(' ')}" stroke="#fff" stroke-width="2" fill="none"/>`;
  } else {
    const rx = id === 'cards' ? 4 : 0;
    s += rect(r.before, '#5b6472', rx) + rect(r.after, '#c8a25a', rx);
  }
  return s + '</svg>';
}

export async function openBeforeAfter(ed) {
  const doc = ed.doc;
  const client = doc.clientId ? await getClient(doc.clientId).catch(() => null) : null;
  const colors = { ...DEFAULT_COLORS, ...(client?.colors || {}) };
  const font = client?.fonts?.heading || 'Montserrat', weight = client?.fonts?.headingW || 800;
  const last = (await kv.get('baLast').catch(() => null)) || {};
  const set = normBA({ ...last, ...(doc.beforeAfter || {}) });
  const apply = (commit = false) => { layoutBA(ed.doc, set, { colors, font, weight }); ed.draw?.(); if (commit) { ed.commit?.(); kv.set('baLast', { layout: set.layout, labels: set.labels, labelPos: set.labelPos, gap: set.gap, showLine: set.showLine }).catch(() => {}); } };

  if (!baPhoto(doc, 'before')) {
    const pickTwo = async () => {
      const files = (await pickFiles({ accept: 'image/*', multiple: true })).slice(0, 2);
      if (!files.length) return;
      s.close();
      const assets = [];
      for (const f of files) { try { toast('Açılıyor: ' + f.name, { ms: 900 }); assets.push(await importImage(f)); } catch (e) { toast(e.message || 'Dosya açılamadı', { kind: 'bad' }); } }
      set.before = assets[0] ? { id: assets[0].id, w: assets[0].w, h: assets[0].h } : undefined;
      set.after = assets[1] ? { id: assets[1].id, w: assets[1].w, h: assets[1].h } : undefined;
      apply(true); ed.select?.(null);
      toast(assets.length >= 2 ? 'Önce / sonra hazır' : 'İlk fotoğraf "önce" oldu. Boş alana dokunup "sonra" fotoğrafını koy.', { kind: 'ok', ms: 2600 });
      editor();
    };
    const s = sheet({ title: 'Önce / sonra', cls: 'ed-sheet', body: h('div', { class: 'col', id: 'ba-start' },
      h('p', { class: 'tiny' }, 'İki fotoğraf seç: önce eski hâli, sonra yeni hâli. Sıra seçtiğin sırayla olur, sonra Yer değiştir ile çevirebilirsin.'),
      btn('İki fotoğraf seç', pickTwo, { icon: 'image', cls: 'primary block', id: 'ba-pick' }),
      btn('Boş alanlarla başla', () => { s.close(); apply(true); toast('Boş alana dokunup fotoğraf koy', { ms: 2200 }); editor(); }, { cls: 'block', id: 'ba-empty' })) });
    return;
  }
  editor();

  function editor() {
    const grid = h('div', { class: 'collage-layouts', id: 'ba-layouts' });
    const W = ed.doc.w, H = ed.doc.h, tw = W >= H ? 64 : Math.round(64 * W / H), th = W >= H ? Math.round(64 * H / W) : 64;
    const drawGrid = () => grid.replaceChildren(...BA_LAYOUTS.map(l => {
      const b = h('button', { type: 'button', class: 'collage-lay' + (l.id === set.layout ? ' on' : ''), id: 'ba-lay-' + l.id, title: l.label, 'aria-label': l.label, onclick: () => { set.layout = l.id; apply(true); drawGrid(); } });
      b.innerHTML = thumbSVG(l.id, tw, th); b.append(h('small', {}, l.label)); return b;
    }));
    drawGrid();
    const labelOpts = [...BA_LABEL_SETS.map(l => ({ value: l.id, label: l.before + ' / ' + l.after })), { value: 'none', label: 'Etiket yok' }];
    const body = h('div', { class: 'col', id: 'ba-edit' },
      h('div', { class: 'lbl' }, 'Düzen'), grid,
      slider({ label: 'Ayrım yeri', value: Math.round(set.split * 100), min: 10, max: 90, unit: '%', onInput: v => { set.split = v / 100; apply(); }, onChange: () => apply(true) }),
      slider({ label: 'Aralık', value: set.gap, min: 0, max: 80, unit: 'px', onInput: v => { set.gap = v; apply(); }, onChange: () => apply(true) }),
      h('div', { class: 'lbl' }, 'Etiketler'),
      h('div', { class: 'chips', id: 'ba-labels' }, labelOpts.map(o => {
        const b = btn(o.label, () => { set.labels = o.value; apply(true); for (const x of b.parentNode.children) x.classList.toggle('on', x === b); }, { cls: 'sm chip' + (o.value === set.labels ? ' on' : ''), id: 'ba-lab-' + o.value });
        return b;
      })),
      segmented([{ value: 'top', label: 'Etiket üstte' }, { value: 'bottom', label: 'Etiket altta' }], set.labelPos, v => { set.labelPos = v; apply(true); }),
      toggle('Ayırıcı çizgi ve tutamaç', set.showLine, v => { set.showLine = v; apply(true); }, { id: 'ba-line' }),
      h('div', { class: 'btnrow' },
        btn('Yer değiştir', () => {
          const b = baPhoto(ed.doc, 'before'), a = baPhoto(ed.doc, 'after');
          const keys = ['assetId', 'natW', 'natH', 'fit', 'adjust'];
          for (const k of keys) { const t = b[k]; b[k] = a[k]; a[k] = t; }
          apply(true); toast('Önce ve sonra yer değiştirdi', { ms: 1600 });
        }, { icon: 'shuffle', cls: 'sm', id: 'ba-swap' }),
        btn('Boşa fotoğraf koy', async () => {
          const empty = ['before', 'after'].map(r => baPhoto(ed.doc, r)).filter(L => L && !L.assetId);
          if (!empty.length) return toast('Boş alan yok');
          const files = await pickFiles({ accept: 'image/*', multiple: empty.length > 1 }); let i = 0;
          for (const f of files) { if (i >= empty.length) break; try { const a = await importImage(f); fillSlot(empty[i], { id: a.id, w: a.w, h: a.h }); i++; } catch (e) { toast(e.message || 'Dosya açılamadı', { kind: 'bad' }); } }
          if (i) { apply(true); toast(`${i} fotoğraf yerleşti`, { kind: 'ok' }); }
        }, { icon: 'image', cls: 'sm', id: 'ba-fill' })),
      h('div', { class: 'tiny' }, 'Kaydırma ve çapraz düzende iki fotoğraf aynı kareyi gösterir; aynı yerden çekilmiş fotoğraflarda çizgi tam oturur. Fotoğrafa dokunup Ayarlar › Çerçeve ile hizalayabilirsin. Etiket rengi müşterinin renklerinden gelir.'));
    sheet({ title: 'Önce / sonra', cls: 'ed-sheet', body });
  }
}
