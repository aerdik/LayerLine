// Profil ızgarası planlayıcı: müşterinin takvimdeki (paylaşılmış + planlanmış) gönderileri ile
// şu anki çalışmanın parçaları aynı 3 sütunlu profil görünümünde. Sürükleyerek sıra değişir,
// profilin genel havası görülür; "Takvime kaydet" ile tarihler yeni sıraya göre dağıtılır.
// Paylaşılmış gönderiler yerinden oynamaz (kilitli).
import { h, btn, toast, sheet } from './dom.js';
import { listClients } from '../core/clients.js';
import { listProjects } from '../core/store.js';
import { listPosts, savePost, profileOrder, fmtDay } from '../core/calendar.js';
import { splitSpec, splitTiles } from '../core/split.js';
import { gridCrop, movePlanItem, reslot, nextSlots, postingSteps } from '../core/profilegrid.js';
import { renderRect } from './puzzle.js';

const MAX_SHOW = 30;

// Çalışmanın profilde yer kaplayacak parçaları (profil sırasında: ilk eleman sol üstte durur)
export function docPlanItems(doc) {
  const spec = splitSpec(doc);
  const n = spec.cols * spec.rows;
  if (spec.mode === 'grid' && n > 1) {
    const tiles = splitTiles(doc.w, doc.h, spec);
    const steps = postingSteps(spec.cols, spec.rows);
    return tiles.map(t => ({ id: `new-${doc.id}-${t.index}`, isNew: true, projectId: doc.id, title: `${doc.name} · ${t.post}. paylaş`, rect: t, post: t.post, puzzle: true, steps }));
  }
  // kaydırmalı ya da tek gönderi: profilde tek kare (kapak)
  const tw = n > 1 ? doc.w / spec.cols : doc.w, th = n > 1 ? doc.h / spec.rows : doc.h;
  return [{ id: `new-${doc.id}-0`, isNew: true, projectId: doc.id, title: doc.name, rect: { x: 0, y: 0, w: tw, h: th }, post: 1 }];
}

export async function openGridPlanner(app, { clientId = null, doc = null } = {}) {
  const clients = await listClients().catch(() => []);
  const projects = await listProjects().catch(() => []);
  const projOf = id => projects.find(p => p.id === id);
  let cid = clientId || doc?.clientId || (clients.length === 1 ? clients[0].id : null);
  let list = [], sel = null, dirty = false;
  const newItems = doc ? docPlanItems(doc) : [];
  const thumbs = new Map(); // yeni parçaların görünen kısmı (bir kere çizilir)
  for (const it of newItems) {
    const g = gridCrop(it.rect.w, it.rect.h);
    it.thumbKey = it.id;
    try { thumbs.set(it.id, renderRect(doc, { x: it.rect.x + g.side, y: it.rect.y + g.top, w: g.vw, h: g.vh }, 200)); } catch {}
  }

  async function load() {
    const posts = await listPosts(cid ? { clientId: cid } : {}).catch(() => []);
    const old = profileOrder(posts.filter(p => !doc || p.projectId !== doc.id)).slice(0, MAX_SHOW)
      .map(p => ({ id: p.id, post: p, date: p.date, time: p.time, title: p.title, projectId: p.projectId, locked: p.status === 'posted' }));
    // zaten takvimde olan parçalar (bu çalışmanın) kendi tarihleriyle yer alır
    const mine = doc ? profileOrder(posts.filter(p => p.projectId === doc.id)) : [];
    const fresh = newItems.map((it, k) => {
      const p = mine[k];
      return p ? { ...it, id: p.id, post: p, date: p.date, time: p.time, isNew: false, mine: true, locked: p.status === 'posted', rect: it.rect } : { ...it };
    });
    // en yeni üstte: tarihi olmayan yeni parçalar en üste, sonra tarih sırası
    list = [...fresh.filter(x => !x.date), ...[...fresh.filter(x => x.date), ...old].sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')))];
    dirty = false; sel = null;
  }

  const head = h('div', { class: 'gp-head', id: 'gp-head' });
  const chips = h('div', { class: 'chips', id: 'gp-clients' });
  const grid = h('div', { class: 'gp-grid', id: 'gp-grid' });
  const foot = h('div', { class: 'col', id: 'gp-foot' });
  const body = h('div', { class: 'col gp-body' }, chips, head, h('div', { class: 'tiny' }, 'Basılı tutup sürükle ya da bir kareye dokun, sonra yerine dokun. Kilitli kareler paylaşılmış gönderilerdir, yerinden oynamaz.'), grid, foot);

  function thumbOf(it) {
    if (it.thumbKey && thumbs.has(it.thumbKey)) {
      const src = thumbs.get(it.thumbKey);
      const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0);
      return c;
    }
    const pr = projOf(it.projectId);
    return pr?.thumb ? h('img', { src: pr.thumb, alt: '', draggable: false }) : h('span', { class: 'gp-ph' }, (it.title || '?').slice(0, 1));
  }
  function drawChips() {
    chips.replaceChildren(
      h('button', { type: 'button', class: 'chip' + (!cid ? ' on' : ''), id: 'gp-c-all', onclick: async () => { cid = null; await load(); drawAll(); } }, 'Hepsi'),
      ...clients.map(c => h('button', { type: 'button', class: 'chip' + (cid === c.id ? ' on' : ''), id: 'gp-c-' + c.id, onclick: async () => { cid = c.id; await load(); drawAll(); } }, h('i', { style: { background: c.colors?.primary || '#888' } }), c.name)));
  }
  function drawHead() {
    const c = clients.find(x => x.id === cid);
    const name = c?.instagram || c?.name || 'profil';
    head.replaceChildren(h('i', { class: 'sw-av' }, name.replace(/^@/, '').slice(0, 1).toUpperCase()),
      h('div', { class: 'col' }, h('b', {}, name.replace(/^@/, '')), h('small', {}, `${list.length} kare · ${list.filter(x => x.locked).length} paylaşılmış · ${list.filter(x => !x.locked).length} planlı / yeni`)));
  }
  function drawGrid() {
    grid.replaceChildren(...list.map((it, i) => {
      const badge = it.locked ? h('span', { class: 'gp-b lock' }, '🔒') : it.isNew ? h('span', { class: 'gp-b new' }, it.puzzle ? `Yeni · ${it.post}.` : 'Yeni') : it.mine ? h('span', { class: 'gp-b new' }, 'Bu iş') : null;
      return h('div', { class: 'gp-cell' + (it.locked ? ' locked' : '') + (sel === i ? ' sel' : '') + (it.isNew || it.mine ? ' mine' : ''), 'data-i': i, id: 'gp-cell-' + i },
        thumbOf(it), badge, h('span', { class: 'gp-date' }, it.date ? `${it.date.slice(8)}.${it.date.slice(5, 7)}` : 'tarih yok'));
    }));
  }
  function drawFoot() {
    const undated = list.filter(x => x.isNew).length;
    const changes = previewChanges();
    foot.replaceChildren(
      sel != null && list[sel] ? h('div', { class: 'gp-selinfo', id: 'gp-sel' }, h('b', {}, list[sel].title || 'Gönderi'), h('small', {}, list[sel].date ? ` · ${fmtDay(list[sel].date)} ${list[sel].time || ''}` : ' · henüz tarihi yok'),
        h('div', { class: 'btnrow' }, btn('Öne', () => move(sel, sel - 1), { icon: 'back', cls: 'sm', id: 'gp-up', disabled: sel === 0 || list[sel].locked }), btn('Geri', () => move(sel, sel + 1), { icon: 'right', cls: 'sm', id: 'gp-down', disabled: sel >= list.length - 1 || list[sel].locked }))) : null,
      cid ? h('div', { class: 'hint', id: 'gp-sum' }, changes.length
        ? `${changes.length} gönderinin tarihi değişecek${undated ? `, ${undated} yeni parça takvime eklenecek` : ''}. Üstteki kare en geç paylaşılır.`
        : undated ? `${undated} yeni parça takvime eklenecek (en alttaki ilk paylaşılır).` : 'Sıra takvimle aynı.') : h('div', { class: 'hint' }, 'Takvime kaydetmek için yukarıdan müşteri seç.'),
      btn('Takvime kaydet', save, { icon: 'check', cls: 'primary block', id: 'gp-save', disabled: !cid || (!changes.length && !undated) }));
  }
  function drawAll() { drawChips(); drawHead(); drawGrid(); drawFoot(); }

  function move(from, to) {
    if (to < 0 || to >= list.length) return;
    const before = list.map(x => x.id).join();
    list = movePlanItem(list, from, to);
    if (list.map(x => x.id).join() === before) { toast('Paylaşılmış gönderilerin yeri değişmez'); return; }
    dirty = true;
    sel = list[to] && !list[to].locked ? to : null; drawGrid(); drawFoot();
  }
  // Tarihsiz yeni parçalara geçici tarih ver, sonra bütün sırayı yuvalara dağıt
  function planned() {
    const dated = list.filter(x => x.date).map(x => x.date).sort();
    const last = dated.length ? dated[dated.length - 1] : null;
    const undated = list.map((x, i) => ({ x, i })).filter(o => !o.x.date);
    const slots = nextSlots(last, undated.length, { sameDay: undated.some(o => o.x.puzzle) });
    // en alttaki tarihsiz en önce paylaşılır
    const tmp = list.map(x => ({ ...x }));
    undated.slice().reverse().forEach((o, k) => { tmp[o.i].date = slots[k].date; tmp[o.i].time = slots[k].time; });
    const ch = reslot(tmp);
    for (const c of ch) { const t = tmp.find(x => x.id === c.id); t.date = c.date; t.time = c.time; }
    return tmp;
  }
  function previewChanges() {
    if (!dirty) return [];
    const tmp = planned();
    return tmp.filter(t => !t.isNew && t.post && (t.post.date !== t.date || (t.post.time || '19:00') !== t.time));
  }
  async function save() {
    if (!cid) return;
    const tmp = planned();
    let n = 0, a = 0;
    for (const t of tmp) {
      if (t.locked) continue;
      if (t.isNew) { await savePost({ date: t.date, time: t.time, clientId: cid, projectId: t.projectId, title: t.title, status: 'plan' }); a++; continue; }
      if (t.post && (t.post.date !== t.date || (t.post.time || '19:00') !== t.time)) { await savePost({ ...t.post, date: t.date, time: t.time }); n++; }
    }
    toast(`Takvim güncellendi: ${a ? a + ' yeni, ' : ''}${n} tarih değişti`, { ms: 2600 });
    await load(); drawAll();
  }

  // ——— sürükle-bırak (dokunmatik ve fare) ———
  let drag = null;
  grid.addEventListener('pointerdown', e => {
    const cell = e.target.closest('.gp-cell'); if (!cell) return;
    const i = +cell.dataset.i;
    drag = { i, x: e.clientX, y: e.clientY, t: performance.now(), on: false, cell, id: e.pointerId };
    drag.timer = setTimeout(() => { if (drag && !list[i].locked) { drag.on = true; cell.classList.add('drag'); try { grid.setPointerCapture(drag.id); } catch {} } }, 280);
  });
  grid.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.on) { if (Math.hypot(dx, dy) > 10) { clearTimeout(drag.timer); if (e.pointerType === 'mouse' && !list[drag.i].locked) { drag.on = true; drag.cell.classList.add('drag'); try { grid.setPointerCapture(drag.id); } catch {} } else drag = null; } return; }
    e.preventDefault();
    drag.cell.style.transform = `translate(${dx}px, ${dy}px)`;
    const over = document.elementsFromPoint(e.clientX, e.clientY).find(el => el.classList?.contains('gp-cell') && el !== drag.cell);
    grid.querySelectorAll('.gp-cell.over').forEach(el => el.classList.remove('over'));
    if (over) over.classList.add('over');
    drag.over = over ? +over.dataset.i : null;
  });
  const end = () => {
    if (!drag) return;
    clearTimeout(drag.timer);
    const d = drag; drag = null;
    if (d.on) { d.cell.style.transform = ''; if (d.over != null) move(d.i, d.over); else drawGrid(); return; }
    // dokunma: seç ya da seçiliyi buraya taşı
    if (sel == null || sel === d.i) { sel = sel === d.i ? null : (list[d.i].locked ? null : d.i); if (list[d.i].locked) toast('Paylaşılmış gönderi; yeri sabit'); drawGrid(); drawFoot(); }
    else move(sel, d.i);
  };
  grid.addEventListener('pointerup', end);
  grid.addEventListener('pointercancel', () => { if (drag) { clearTimeout(drag.timer); drag.cell.style.transform = ''; drag = null; drawGrid(); } });

  await load();
  const s = sheet({ title: 'Profil ızgarası planlayıcı', body, cls: 'gp-sheet' });
  drawAll();
  return s;
}
