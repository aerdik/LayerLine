// Kolaj stüdyosu: birden çok fotoğrafı tek dokunuşla hazır düzenlere yerleştirir.
// Kolaj hücreleri normal fotoğraf alanıdır (slot): boş hücreye dokununca fotoğraf seçilir,
// Ayarlar › Çerçeve ile fotoğraf hücre içinde kaydırılır. Düzen, aralık, kenar ve köşe her an değişir.
import { h, btn, toast, sheet, slider, pickFiles } from './dom.js';
import { fillSlot } from '../core/tplengine.js';
import { importImage } from './assets.js';
import { kv } from '../core/store.js';
import { COLLAGE_LAYOUTS, layoutsFor, defaultLayout, layoutById, normCollage, layoutThumbSVG, MAX_COLLAGE, MIN_COLLAGE, collageCells, layoutCollage } from '../core/collage.js';

export async function openCollage(ed) {
  const last = (await kv.get('collageLast').catch(() => null)) || {};
  const existing = collageCells(ed.doc);

  // Kolaj yoksa: önce fotoğraflar (ya da boş hücre sayısı)
  if (!existing.length) {
    const startBody = h('div', { class: 'col collage-start', id: 'collage-start' },
      h('p', { class: 'tiny' }, `En az ${MIN_COLLAGE}, en çok ${MAX_COLLAGE} fotoğraf seç. Düzeni sonra istediğin kadar değiştirebilirsin; boş kalan hücreye dokununca fotoğraf eklenir.`),
      btn('Fotoğrafları seç', async () => {
        const files = (await pickFiles({ accept: 'image/*', multiple: true })).slice(0, MAX_COLLAGE);
        if (!files.length) return;
        s.close();
        const assets = [];
        for (const f of files) { try { toast('Açılıyor: ' + f.name, { ms: 900 }); assets.push(await importImage(f)); } catch (e) { toast(e.message || 'Dosya açılamadı', { kind: 'bad' }); } }
        if (!assets.length) return;
        build(Math.max(MIN_COLLAGE, assets.length), assets);
      }, { icon: 'image', cls: 'primary block', id: 'collage-pick' }),
      h('div', { class: 'lbl' }, 'Ya da boş hücrelerle başla'),
      h('div', { class: 'chips', id: 'collage-counts' }, Array.from({ length: MAX_COLLAGE - MIN_COLLAGE + 1 }, (_, i) => i + MIN_COLLAGE).map(n =>
        btn(String(n), () => { s.close(); build(n, []); }, { cls: 'sm chip', id: 'collage-n-' + n }))));
    const s = sheet({ title: 'Kolaj', cls: 'ed-sheet', body: startBody });
    return;
  }
  editor();

  function build(n, assets) {
    const set = normCollage({ ...last, layout: last.layouts?.[n] }, n);
    layoutCollage(ed.doc, set);
    collageCells(ed.doc).forEach((L, i) => { if (assets[i]) fillSlot(L, { id: assets[i].id, w: assets[i].w, h: assets[i].h }); });
    ed.select?.(null); ed.commit?.();
    toast(assets.length ? `Kolaj hazır: ${assets.length} fotoğraf` : `${n} hücreli kolaj hazır. Boş hücreye dokun, fotoğraf koy.`, { kind: 'ok', ms: 2600 });
    editor();
  }

  function editor() {
    const cells = collageCells(ed.doc);
    const set = normCollage(ed.doc.collage, cells.length);
    const remember = () => kv.set('collageLast', { gap: set.gap, margin: set.margin, radius: set.radius, layouts: { ...(last.layouts || {}), [cells.length]: set.layout } }).catch(() => {});
    const apply = (commit = false) => { layoutCollage(ed.doc, set); ed.draw?.(); if (commit) { ed.commit?.(); remember(); } };
    const grid = h('div', { class: 'collage-layouts', id: 'collage-layouts' });
    const drawGrid = () => {
      const n = collageCells(ed.doc).length;
      grid.replaceChildren(...layoutsFor(n).map(l => {
        const b = h('button', { type: 'button', class: 'collage-lay' + (l.id === set.layout ? ' on' : ''), id: 'collage-lay-' + l.id, title: l.label, 'aria-label': l.label, onclick: () => { set.layout = l.id; apply(true); drawGrid(); } });
        b.innerHTML = layoutThumbSVG(l, { w: ed.doc.w >= ed.doc.h ? 64 : Math.round(64 * ed.doc.w / ed.doc.h), h: ed.doc.w >= ed.doc.h ? Math.round(64 * ed.doc.h / ed.doc.w) : 64 });
        b.append(h('small', {}, l.label));
        return b;
      }));
    };
    const count = h('b', { class: 'grow', style: { textAlign: 'center' }, id: 'collage-count' });
    const setCount = n => {
      n = Math.max(MIN_COLLAGE, Math.min(MAX_COLLAGE, n));
      const cur = collageCells(ed.doc).length; if (n === cur) return;
      const lost = collageCells(ed.doc).slice(n).filter(L => L.assetId).length;
      set.layout = (layoutById((last.layouts || {})[n]) || defaultLayout(n)).id; apply(true); drawGrid(); count.textContent = `${n} fotoğraf`;
      if (lost) toast(`${lost} fotoğraf kolajdan çıkarıldı. Geri almak için Geri al.`, { ms: 2600 });
    };
    count.textContent = `${cells.length} fotoğraf`;
    drawGrid();
    const body = h('div', { class: 'col', id: 'collage-edit' },
      h('div', { class: 'btnrow' }, btn('Azalt', () => setCount(collageCells(ed.doc).length - 1), { icon: 'minus', cls: 'sm', id: 'collage-minus' }), count, btn('Artır', () => setCount(collageCells(ed.doc).length + 1), { icon: 'plus', cls: 'sm', id: 'collage-plus' })),
      h('div', { class: 'lbl' }, 'Düzen'), grid,
      slider({ label: 'Aralık', value: set.gap, min: 0, max: 120, unit: 'px', onInput: v => { set.gap = v; apply(); }, onChange: () => apply(true) }),
      slider({ label: 'Kenar payı', value: set.margin, min: 0, max: 200, unit: 'px', onInput: v => { set.margin = v; apply(); }, onChange: () => apply(true) }),
      slider({ label: 'Köşe yuvarlaklığı', value: set.radius, min: 0, max: 300, unit: 'px', onInput: v => { set.radius = v; apply(); }, onChange: () => apply(true) }),
      h('div', { class: 'btnrow' },
        btn('Boşlara fotoğraf koy', async () => {
          const empty = collageCells(ed.doc).filter(L => !L.assetId);
          if (!empty.length) return toast('Boş hücre yok');
          const files = await pickFiles({ accept: 'image/*', multiple: true }); let i = 0;
          for (const f of files) { if (i >= empty.length) break; try { const a = await importImage(f); fillSlot(empty[i], { id: a.id, w: a.w, h: a.h }); i++; } catch (e) { toast(e.message || 'Dosya açılamadı', { kind: 'bad' }); } }
          if (i) { apply(true); toast(`${i} fotoğraf yerleşti`, { kind: 'ok' }); }
        }, { icon: 'image', cls: 'sm', id: 'collage-fill' }),
        btn('Karıştır', () => {
          const cs = collageCells(ed.doc), order = cs.map((_, i) => i);
          for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
          if (order.every((v, i) => v === i) && order.length > 1) order.push(order.shift());
          cs.forEach((L, i) => { L.cellIndex = order[i]; L.fit = { zoom: 1, px: 0.5, py: 0.5 }; });
          apply(true);
        }, { icon: 'shuffle', cls: 'sm', id: 'collage-shuffle' })),
      h('div', { class: 'tiny' }, 'Bir hücreye dokunup Ayarlar › Çerçeve ile fotoğrafı içinde kaydırabilir, yakınlaştırabilirsin. Arka plan rengi Tuval’den değişir; aralıklarda o görünür.'));
    sheet({ title: 'Kolaj', cls: 'ed-sheet', body });
  }
}
export { COLLAGE_LAYOUTS };
