// Şablondan başla: müşteri seç, boyut seç, şablona dokun, bilgileri yaz, fotoğrafları seç, oluştur.
import { h, icon, btn, iconBtn, toast, sheet, segmented, field, pickFiles, confirmBox, promptBox } from './dom.js';
import { SIZE_PRESETS, createDoc } from '../core/doc.js';
import { TEMPLATES, TPL_GROUPS, groupName, templatesFor, tplById } from '../core/templates.js';
import { rememberTemplate } from './desk.js';
import { showHint } from './hints.js';
import { instantiate, applyBinding, defaultFields } from '../core/tplengine.js';
import { listUserTemplates, instantiateUser, assetIdsOf, deleteUserTemplate, renameUserTemplate } from '../core/usertpl.js';
import { listClients, getClient, clientAssetIds, sectorOf, personOf, cutoutOf, saveClient } from '../core/clients.js';
import { ensureCutout } from './personcut.js';
import { templateSectors, tradeById } from '../core/trades.js';
import { renderToCanvas } from '../core/render.js';
import { saveProject, kv } from '../core/store.js';
import { importImage, loadAssets, markPeopleAlpha, cache as assetCache } from './assets.js';
import { hooks, clientFonts } from './tplhooks.js';
import { debounce } from '../core/util.js';
import { registerCommands } from './commands.js';
import { lookRow } from './lookui.js';
import { normalizeLook } from '../core/tpllook.js';

export const SIZE_TABS = [
  { value: 'post45', label: 'Dikey 4:5' }, { value: 'post11', label: 'Kare' }, { value: 'post34', label: '3:4' },
  { value: 'story', label: 'Story' }, { value: 'profil', label: 'Profil' },
];
const presetOf = id => SIZE_PRESETS.find(p => p.id === id);
const yieldUI = () => new Promise(r => setTimeout(r, 0));

export function tplFits(t, sizeId) {
  if (sizeId === 'profil') return t.sizes.some(s => s === 'profile' || s === 'highlight');
  return t.sizes.includes(sizeId);
}

// Şablon alanları formu (şablon seçerken ve editördeki Marka panelinde ortak)
export function fieldsForm(tpl, client, fields, onChange) {
  const wrap = h('div', { class: 'col tpl-fields' });
  const defs = tpl.fields || [];
  for (const d of defs) {
    if (d.inline) continue;
    let inp;
    const set = v => { fields[d.key] = v; onChange(d.key, v); };
    if (d.type === 'area') { inp = h('textarea', { class: 'inp', rows: 3, oninput: () => set(inp.value) }); inp.value = fields[d.key] ?? ''; }
    else if (d.type === 'choice') {
      const opts = [...d.options]; const cur = fields[d.key] ?? '';
      if (cur && !opts.includes(cur)) opts.unshift(cur);
      inp = h('div', { class: 'col' });
      const sel = h('select', { class: 'inp', onchange: () => { if (sel.value === '__own') { own.classList.remove('hidden'); own.focus(); return; } own.classList.add('hidden'); set(sel.value); } },
        opts.map(o => h('option', { value: o, selected: o === cur }, o)), h('option', { value: '__own' }, 'Kendim yazayım…'));
      const own = h('input', { class: 'inp hidden', placeholder: 'Kendi yazın', oninput: () => set(own.value) });
      inp.append(sel, own);
    } else if (d.type === 'person') {
      const people = client?.people || [];
      if (!people.length) { wrap.append(field(d.label, h('div', { class: 'tiny' }, client ? 'Bu müşteride kişi yok. Müşteri kartına ekleyince burada seçilir.' : 'Müşteri seçince çalışanları burada çıkar.'))); continue; }
      inp = h('select', { class: 'inp', onchange: () => set(inp.value) },
        people.map(p => h('option', { value: p.id, selected: fields[d.key] === p.id }, p.name || 'Adsız')),
        h('option', { value: '-', selected: fields[d.key] === '-' }, 'Kişi gösterme'));
    } else {
      inp = h('input', { class: 'inp', value: fields[d.key] ?? '', inputmode: d.type === 'price' ? 'numeric' : undefined, placeholder: d.type === 'price' ? 'Ör. 4.250.000' : '', oninput: () => set(inp.value) });
    }
    const ic = d.iconKey && defs.find(x => x.key === d.iconKey);
    if (ic) {
      const cur = fields[ic.key] ?? ic.def;
      const isel = h('select', { class: 'inp ic-sel', id: 'tf-' + ic.key, 'aria-label': d.label + ' ikonu', title: 'İkon', onchange: () => { fields[ic.key] = isel.value; onChange(ic.key, isel.value); } },
        ic.options.map(o => h('option', { value: o, selected: o === cur }, o)));
      inp.id = inp.id || 'tf-' + d.key;
      wrap.append(field(d.label, h('div', { class: 'row tf-iconrow' }, inp, isel)));
      continue;
    }
    if (inp.tagName === 'INPUT' || inp.tagName === 'TEXTAREA') inp.id = inp.id || 'tf-' + d.key;
    wrap.append(field(d.label, inp));
  }
  if (!wrap.childNodes.length) wrap.append(h('div', { class: 'tiny' }, 'Bu şablonun yazıları müşteri kartından gelir; editörde istediğin yazıya dokunup değiştirebilirsin.'));
  return wrap;
}

export const MINE = 'mine';
export const hasPersonField = defs => (defs || []).some(d => d.type === 'person');
// Elindeki fotoğraf sayısına göre sırala: tam uyan önce, sonra en yakın; fotoğrafsız şablonlar en sonda (sıra kararlı)
export function sortByPhotos(list, n) {
  const score = t => { const p = t.photos || 0; return !p ? 1000 : p === n ? 0 : p < n ? n - p : (p - n) * 2 + 0.5; };
  return list.map((t, i) => [t, i]).sort((a, b) => score(a[0]) - score(b[0]) || a[1] - b[1]).map(x => x[0]);
}
export function groupOf(t) { return t.group && TPL_GROUPS[t.group] ? t.group : 'diger'; }
export function groupsIn(list, hasMine) {
  const order = [...Object.keys(TPL_GROUPS), 'diger'];
  const present = new Set(list.map(groupOf));
  return [...(hasMine ? [MINE] : []), ...order.filter(g => present.has(g))];
}
export const groupLabel = (g, sector) => g === MINE ? 'Şablonlarım' : g === 'diger' ? 'Diğer' : groupName(g, sector);
export function userFits(rec, sizeId) {
  if (sizeId === 'profil') return rec.preset === 'profile' || rec.preset === 'highlight';
  return rec.preset === sizeId;
}

export async function openTemplates(app, { clientId = null, size = null, group = null, photos: quick = [], open = null, fields: prefill = null, person = null } = {}) {
  const clients = await listClients();
  const last = (await kv.get('tplLast').catch(() => null)) || {};
  let client = clientId ? await getClient(clientId) : last.clientId ? await getClient(last.clientId) : null;
  if (client?.archivedAt) client = null;
  let sizeId = size || last.size || 'post45';
  if (!SIZE_PRESETS.some(x => x.id === sizeId)) sizeId = 'post45'; // eski ya da bozuk kayıt: varsayılan boyut
  let groupId = group || (quick.length ? 'all' : last.group) || 'all';
  let mine = await listUserTemplates();
  // Kişiyle gönderi: yalnız kişi alanı olan şablonlar; önizlemelerde ve oluşturulan gönderide o kişinin adı, unvanı, telefonu ve vesikalığı
  let personId = client && person && (client.people || []).some(p => p.id === person) ? person : null;
  if (client && (await markPeopleAlpha(client))) saveClient(client).catch(() => {});
  if (client) { await loadAssets(clientAssetIds(client)); await clientFonts(client); } else await clientFonts(null);

  const grid = h('div', { class: 'tpl-grid', id: 'tpl-grid' });
  const chips = h('div', { class: 'chips tpl-groups', id: 'tpl-groups', role: 'tablist' });
  let token = 0;

  // Yerleşik şablon ve kendi şablonun aynı ayrıntı ekranını kullanır
  const builtin = t => ({
    key: t.id, label: t.label, desc: t.desc || '', photos: t.photos || 0, defs: t.fields || [], tpl: t,
    preset: () => presetFor(t),
    initFields: () => ({ ...(build(t, personId ? { fields: { ...defaultFields(t, client), kisi: personId } } : {}).fields || {}) }),
    build: (opts = {}) => instantiate(t, { preset: presetFor(t), client, hooks, createDoc, photos: quick.slice(0, t.photos || 0), ...(personId && !opts.fields ? { fields: { ...defaultFields(t, client), kisi: personId } } : {}), ...opts }),
  });
  const user = rec => {
    const base = rec.baseId ? tplById(rec.baseId) : null;
    return {
      key: rec.id, label: rec.label, desc: rec.fromPhoto ? 'Fotoğraftan şablon' : 'Kendi şablonun', photos: rec.photos || 0, defs: base?.fields || rec.defs || [], tpl: base, rec,
      preset: () => presetOf(rec.preset) || { label: 'Özel boyut', w: rec.w, h: rec.h },
      initFields: () => ({ ...(instantiateUser(rec, { client, createDoc, hooks }).fields || {}) }),
      build: ({ fields, photos = [], name } = {}) => {
        const d = instantiateUser(rec, { client, photos: photos.length ? photos : quick.slice(0, rec.photos || 0), createDoc, hooks, name });
        if (!fields && personId && hasPersonField(base?.fields || rec.defs)) fields = { kisi: personId };
        if (fields && (base || rec.defs)) { d.fields = { ...d.fields, ...fields }; applyBinding(d, { client, defs: base?.fields || rec.defs, hooks }); }
        return d;
      },
    };
  };

  function drawChips(list, mineHere) {
    const gs = groupsIn(list, true);
    if (groupId !== 'all' && !gs.includes(groupId)) groupId = 'all';
    const chip = (id, label) => h('button', { type: 'button', class: 'chip' + (groupId === id ? ' on' : ''), id: 'tpl-g-' + id, role: 'tab', 'aria-selected': String(groupId === id),
      onclick: () => { groupId = id; drawGrid(); } }, label);
    chips.replaceChildren(chip('all', 'Hepsi'), ...gs.map(g => chip(g, g === MINE ? `Şablonlarım${mine.length ? ' (' + mine.length + ')' : ''}` : groupLabel(g, client?.sector))));
  }

  // Çok sayıda şablon (~1.800): kartlar parça parça eklenir, küçük resimler yalnız ekranda görünürken çizilir.
  // Görünümden çıkan kartın sıradaki çizimi iptal olur; grup, boyut, arama ya da müşteri değişince eski iş durur.
  let io = null, more = null;
  const BATCH = 48;
  async function drawGrid() {
    const my = ++token;
    io?.disconnect(); more?.disconnect(); io = more = null;
    grid.dataset.drawn = '0';
    kv.set('tplLast', { clientId: client?.id || null, size: sizeId, group: groupId }).catch(() => {});
    const all = templatesFor(templateSectors(client)).filter(t => tplFits(t, sizeId));
    const mineHere = mine.filter(r => userFits(r, sizeId));
    drawChips(all, mineHere);
    const showMine = groupId === 'all' || groupId === MINE;
    let list = groupId === 'all' ? all : groupId === MINE ? [] : all.filter(t => groupOf(t) === groupId);
    if (quick.length) list = sortByPhotos(list, quick.length);
    if (personId) list = list.filter(t => hasPersonField(t.fields));
    let items = [...(showMine ? (personId ? mineHere.filter(r => hasPersonField(tplById(r.baseId)?.fields || r.defs)) : mineHere).map(user) : []), ...list.map(builtin)];
    drawPeople();
    const q = normQ(query);
    if (q) items = items.filter(it => q.split(/\s+/).every(w => searchText(it).includes(w)));
    searchInfo.textContent = q ? (items.length ? `${items.length} şablon bulundu` : '') : '';
    const card = it => {
      const cv = h('canvas', { class: 'tpl-th', width: 40, height: 50 });
      const badge = it.rec ? h('span', { class: 'badge acc' }, 'Benim') : it.tpl?.series ? h('span', { class: 'badge acc' }, 'Kaydırmalı seri') : sectorBadge(it.tpl);
      const el = h('button', { class: 'tpl-card' + (it.rec ? ' mine' : ''), type: 'button', id: 'tpl-' + it.key, onclick: () => openDetail(it) }, h('div', { class: 'tpl-thw' }, cv), h('b', {}, it.label), h('small', {}, it.desc), badge);
      thumbOf.set(cv, it);
      return { it, cv, card: el };
    };
    let empty = null;
    if (!items.length) {
      if (q) empty = h('div', { class: 'empty', id: 'tpl-search-empty' }, `"${query.trim()}" için şablon bulunamadı. Başka bir kelime dene ya da grubu "Hepsi" yap.`);
      else if (groupId === MINE) empty = h('div', { class: 'empty', id: 'tpl-mine-empty' }, mine.length
        ? 'Bu boyutta kayıtlı şablonun yok. Kayıtlı şablonların başka boyutlarda.'
        : 'Henüz kendi şablonun yok. Bir tasarımı bitirince editörde Marka > "Şablon olarak kaydet" ile buraya ekleyebilirsin.');
      else empty = h('div', { class: 'empty' }, 'Bu boyutta şablon yok.');
    }
    // Şablonlarım: beğendiğin bir gönderinin ekran görüntüsünden şablon (tplimport)
    const fromPhoto = groupId === MINE ? h('button', { class: 'tpl-card tpi-card', type: 'button', id: 'tpl-from-photo', onclick: () => import('./tplimport.js').then(m => m.openTplImport(app)) }, h('div', { class: 'tpl-thw tpi-thw' }, icon('image')), h('b', {}, 'Fotoğraftan şablon'), h('small', {}, 'Beğendiğin gönderinin düzenini al')) : null;
    grid.replaceChildren(...(fromPhoto ? [fromPhoto] : []), ...(items.length ? [] : [empty]));
    queue.length = 0;
    const lazy = typeof IntersectionObserver === 'function';
    // Kaydırılan kap (iç içe kaydırmada rootMargin ancak kap kök olunca işler)
    let root = grid.parentElement;
    while (root && root !== document.body && !/(auto|scroll)/.test(getComputedStyle(root).overflowY)) root = root.parentElement;
    if (root === document.body) root = null;
    if (lazy) io = new IntersectionObserver(es => {
      for (const e of es) {
        const i = queue.indexOf(e.target);
        if (e.isIntersecting) { if (i < 0 && !e.target.dataset.drawn) queue.push(e.target); }
        else if (i >= 0) queue.splice(i, 1); // ekrandan çıktı: çizimi iptal
      }
      pump(my);
    }, { root, rootMargin: '300px 0px' });
    let shown = 0;
    const sentinel = h('div', { class: 'tpl-more', id: 'tpl-more', 'aria-hidden': 'true' });
    const addBatch = () => {
      if (my !== token) return;
      const part = items.slice(shown, shown + BATCH).map(card); shown += part.length;
      sentinel.remove();
      grid.append(...part.map(c => c.card));
      if (shown < items.length) grid.append(sentinel);
      grid.dataset.shown = String(shown); grid.dataset.total = String(items.length);
      if (lazy) part.forEach(c => io.observe(c.cv)); else { queue.push(...part.map(c => c.cv)); pump(my); }
    };
    addBatch();
    if (lazy && shown < items.length) {
      more = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { addBatch(); if (shown >= items.length) more?.disconnect(); } }, { root, rootMargin: '1200px 0px' });
      more.observe(sentinel);
    } else if (!lazy) while (shown < items.length) addBatch();
  }
  // Çizim kuyruğu: tek tek, aralarda arayüze nefes aldırarak
  const queue = [], thumbOf = new WeakMap();
  let pumping = false;
  async function pump(my) {
    if (pumping) return; pumping = true;
    try {
      while (queue.length && my === token) {
        const cv = queue.shift(), it = thumbOf.get(cv);
        if (!it || cv.dataset.drawn || !cv.isConnected) continue;
        try {
          if (it.rec) await loadAssets(assetIdsOf(it.rec));
          if (my !== token) break;
          drawThumb(it, cv, 260); cv.dataset.drawn = '1';
          grid.dataset.drawn = String((Number(grid.dataset.drawn) || 0) + 1);
          io?.unobserve(cv);
        } catch (e) { console.warn('şablon önizleme', it.key, e); }
        await yieldUI();
      }
    } finally { pumping = false; }
    if (queue.length && my === token) pump(my);
  }
  // Arama: ad, açıklama, grup ve meslek dalı adında (Türkçe harfsiz yazılsa da bulur)
  let query = '';
  const normQ = v => String(v || '').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').trim();
  const searchText = it => it._q ||= normQ([it.label, it.desc, it.tpl ? groupLabel(groupOf(it.tpl), client?.sector) : 'Şablonlarım',
    ...(it.tpl?.sectors || []).filter(x => x !== '*').map(x => tradeById(x)?.label || sectorOf(x).label)].join(' '));
  const searchInfo = h('span', { class: 'tiny', id: 'tpl-search-info' });
  const search = h('input', { class: 'inp', type: 'search', id: 'tpl-search', placeholder: 'Şablon ara: indirim, menü, ilan…', 'aria-label': 'Şablon ara', autocomplete: 'off', enterkeyhint: 'search',
    oninput: debounce(() => { query = search.value; drawGrid(); }, 220) });
  function sectorBadge(t) {
    if (!t || t.sectors.includes('*')) return null;
    return h('span', { class: 'badge' }, t.sectors.map(s => (tradeById(s)?.label || sectorOf(s).label).split(' ')[0]).join(', '));
  }
  function presetFor(t) { const id = sizeId === 'profil' ? t.sizes[0] : sizeId; return presetOf(id); }
  function build(t, opts = {}) { return instantiate(t, { preset: presetFor(t), client, hooks, createDoc, ...opts }); }
  // Kaydırmalı seri şablonlarda küçük resim ilk sayfayı gösterir; ayrıntı ekranında bütün sayfalar yan yana
  function drawThumb(it, cv, w, opts, { strip = false } = {}) {
    const doc = it.build(opts);
    const n = doc.split?.cols > 1 && doc.split.rows === 1 ? doc.split.cols : 1;
    if (n > 1 && !strip) {
      const c = renderToCanvas(doc, assetCache, w * n);
      const pw = Math.round(c.width / n);
      cv.width = pw; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0, pw, c.height, 0, 0, pw, c.height);
      return doc;
    }
    const c = renderToCanvas(doc, assetCache, w);
    cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0);
    return doc;
  }

  function openDetail(it, pre = null) {
    if (!it.key) it = builtin(it);
    if (personId) pre = { ...(pre || {}), kisi: personId };
    const fields = it.initFields();
    // Özel günler gibi ekranlardan gelen hazır yazılar (yalnız şablonun bildiği alanlar)
    if (pre) for (const d of it.defs) if (pre[d.key] != null && pre[d.key] !== '') fields[d.key] = pre[d.key];
    const photos = quick.slice(0, it.photos || 0);
    let look = null;
    const cv = h('canvas', { class: 'tpl-big' });
    const redraw = debounce(() => { try { drawThumb(it, cv, it.tpl?.series ? 1080 : 720, { fields: { ...fields }, photos, look }, { strip: true }); } catch (e) { console.warn(e); } }, 160);
    // Danışmanı zeminin önüne koyan şablonlar: kişinin arka planı ayrılmış kopyası yoksa şimdi yapılır
    const cutNote = h('div', { class: 'tiny hidden', id: 'tpl-cut-note' });
    let cutP = null;
    const maybeCut = () => {
      return; // vesikalık olduğu gibi kullanılır (otomatik ayırma kapalı)
      // eslint-disable-next-line no-unreachable
      if (!it.tpl?.cutout || !client) return;
      const p = personOf(client, fields.kisi); if (!p?.photo?.assetId || cutoutOf(p)) return;
      cutNote.textContent = 'Danışman fotoğrafının arka planı ayrılıyor…'; cutNote.classList.remove('hidden');
      cutP = ensureCutout(p).then(r => {
        if (r) { cutNote.classList.add('hidden'); saveClient(client).catch(() => {}); redraw(); }
        else cutNote.textContent = 'Danışman fotoğrafının arka planı ayrılamadı; fotoğraf olduğu gibi kullanılıyor.';
      }).finally(() => { cutP = null; });
    };
    const waitCut = async () => { if (cutP) { toast('Danışman fotoğrafı hazırlanıyor…', { ms: 1500 }); await cutP; } };
    const photoInfo = h('span', { class: 'tiny grow' });
    const updInfo = () => {
      photoInfo.textContent = !it.photos ? 'Bu şablonda fotoğraf alanı yok'
        : photos.length ? `${photos.length} / ${it.photos} fotoğraf seçildi`
        : it.rec ? `${it.photos} fotoğraf alanı · seçmezsen kayıttaki fotoğraflar kalır` : `0 / ${it.photos} fotoğraf seçildi`;
    };
    updInfo();
    const photoRow = it.photos ? h('div', { class: 'row' }, photoInfo, btn(photos.length ? 'Fotoğrafları değiştir' : 'Fotoğraf seç', async () => {
      const files = await pickFiles({ accept: 'image/*', multiple: it.photos > 1 }); if (!files.length) return;
      photos.length = 0;
      for (const f of files.slice(0, it.photos)) { try { toast('Açılıyor: ' + f.name, { ms: 900 }); const a = await importImage(f); photos.push({ id: a.id, w: a.w, h: a.h }); } catch (e) { toast(e.message || 'Fotoğraf açılamadı', { kind: 'bad' }); } }
      if (files.length > it.photos) toast(`Bu şablonda ${it.photos} fotoğraf alanı var; ilk ${it.photos} tanesi kullanıldı.`);
      updInfo(); redraw();
    }, { icon: 'image', cls: 'sm', id: 'tpl-photos' })) : h('div', { class: 'tiny' }, 'Bu şablonda fotoğraf alanı yok.');
    const form = it.defs.length ? fieldsForm({ fields: it.defs }, client, fields, () => { maybeCut(); redraw(); })
      : h('div', { class: 'tiny' }, 'Yazılar müşteri kartından gelir; editörde istediğin yazıya dokunup değiştirebilirsin.');
    // Tarz: aynı şablonun farklı görünümleri (yalnız yerleşik şablonlarda; kendi şablonun kaydettiğin gibi kalır)
    const styleSec = it.rec ? null : h('div', { class: 'col tpl-style', id: 'tpl-style' }, h('h4', {}, 'Tarz'),
      lookRow(look, async l => { look = normalizeLook(l); await clientFonts(client, look); redraw(); redraw.flush?.(); }, { canMirror: !it.tpl?.series, idPrefix: 'tpl-look' }),
      h('div', { class: 'tiny' }, 'Ton, renk sırası ve font setiyle aynı şablon bambaşka görünür. Yazılar okunmuyorsa renk kendiliğinden düzelir. Editörde Marka panelinden sonra da değiştirebilirsin.'));
    const manage = it.rec ? h('div', { class: 'btnrow' },
      btn('Adını değiştir', async () => {
        const v = await promptBox('Şablon adı', it.rec.label); if (!v) return;
        await renameUserTemplate(it.rec.id, v); it.rec.label = v.trim(); it.label = it.rec.label;
        mine = await listUserTemplates(); const tt = s.el.querySelector('.sheet-h h2'); if (tt) tt.textContent = it.label; toast('Adı değişti'); drawGrid();
      }, { icon: 'pen', cls: 'sm ghost', id: 'utpl-rename' }),
      btn('Sil', async () => {
        if (!(await confirmBox('Şablon silinsin mi?', `"${it.rec.label}" Şablonlarım’dan kaldırılır. Bu şablonla yaptığın çalışmalar olduğu gibi kalır.`, { ok: 'Sil', danger: true }))) return;
        await deleteUserTemplate(it.rec.id); mine = await listUserTemplates(); s.close(); toast('Şablon silindi'); drawGrid();
      }, { icon: 'trash', cls: 'sm ghost danger', id: 'utpl-delete' })) : null;
    const s = sheet({ title: it.label, cls: 'tpl-sheet', full: true, body: h('div', { class: 'tpl-detail' },
      h('div', { class: 'tpl-prev' + (it.tpl?.series ? ' series' : '') }, cv, h('div', { class: 'tiny' }, it.tpl?.series ? `${it.preset().label} · kaydırmalı seri: sayfalar Instagram’da yan yana kayar, dışa aktarırken ayrı parçalara bölünür` : `${it.preset().label} · ${it.preset().w}×${it.preset().h}`)),
      h('div', { class: 'col' },
        client ? null : h('div', { class: 'banner' }, icon('info'), h('span', { class: 'grow small' }, 'Müşteri seçmedin: genel renkler kullanılır. Müşteri seçersen logo, renk ve bilgiler kendiliğinden dolar.')),
        photoRow, cutNote, form, styleSec,
        it.defs.length ? h('div', { class: 'tiny' }, 'Boş bıraktığın satırlar tasarımdan kendiliğinden çıkar. Satırların yanındaki kutudan ikonu seçebilirsin. Oluşturduktan sonra her şey tek tek düzenlenebilir.') : null,
        btn('Oluştur', async () => {
          await waitCut();
          const doc = it.build({ fields: { ...fields }, photos, look, name: [it.label, client?.name].filter(Boolean).join(' · ') });
          await saveProject(doc);
          rememberTemplate({ key: it.key, label: it.label, clientId: client?.id || null, size: sizeId });
          s.close();
          app.openEditor(doc);
        }, { icon: 'check', cls: 'primary block', id: 'tpl-create' }),
        btn('Oluştur ve hemen dışa aktar', async () => {
          await waitCut();
          const doc = it.build({ fields: { ...fields }, photos, look, name: [it.label, client?.name].filter(Boolean).join(' · ') });
          await saveProject(doc);
          rememberTemplate({ key: it.key, label: it.label, clientId: client?.id || null, size: sizeId });
          s.close();
          await app.openEditor(doc);
          app.editor?.api?.openExport();
        }, { icon: 'share', cls: 'block', id: 'tpl-create-export' }),
        manage)) });
    redraw.flush?.(); redraw(); redraw.flush?.();
    maybeCut();
  }

  // Üst kısım
  const clientSel = h('select', { class: 'inp', id: 'tpl-client', 'aria-label': 'Müşteri', onchange: async () => {
    if (clientSel.value === '__new') { app.openClients().then(() => document.getElementById('cl-new')?.click()); return; }
    client = clientSel.value ? await getClient(clientSel.value) : null;
    if (!client || !(client.people || []).some(p => p.id === personId)) personId = null;
    if (client) await loadAssets(clientAssetIds(client));
    await clientFonts(client); drawGrid();
  } }, h('option', { value: '' }, 'Müşterisiz (genel renkler)'), clients.map(c => h('option', { value: c.id, selected: client?.id === c.id }, c.name)), h('option', { value: '__new' }, '+ Yeni müşteri ekle'));
  // Müşterinin kişileri: birine dokununca yalnız kişili şablonlar, hepsi o kişiyle dolu gelir
  const peopleRow = h('div', { class: 'chips tpl-people', id: 'tpl-people' });
  function drawPeople() {
    const ps = client?.people || [];
    if (!ps.length) { peopleRow.replaceChildren(); peopleRow.classList.add('hidden'); return; }
    peopleRow.classList.remove('hidden');
    const chip = (id, label) => h('button', { type: 'button', class: 'chip' + ((personId || '') === id ? ' on' : ''), id: 'tpl-p-' + (id || 'all'), onclick: async () => {
      personId = id || null;
      const p = ps.find(x => x.id === personId);
      drawGrid();
    } }, label);
    peopleRow.replaceChildren(h('span', { class: 'tiny', style: { alignSelf: 'center' } }, 'Kişi:'), chip('', 'Kişisiz / hepsi'), ...ps.map(p => chip(p.id, p.name || 'Adsız')));
  }
  const sizes = segmented(SIZE_TABS, sizeId, v => { sizeId = v; drawGrid(); });
  sizes.classList.add('full'); sizes.id = 'tpl-sizes';
  const top = h('header', { class: 'top' },
    iconBtn('home', 'Başlangıç ekranı', () => app.openStart()),
    h('h1', { class: 'title' }, 'Şablon kütüphanesi'),
    iconBtn('sparkle', 'Layer AI: yaz, yapsın', () => app.openFinder(), 'finder-btn'),
    iconBtn('user', 'Müşteriler', () => app.openClients()));
  const quickBar = quick.length ? h('div', { class: 'banner', id: 'tpl-quick' }, icon('image'),
    h('span', { class: 'grow small' }, h('b', {}, `${quick.length} fotoğrafın hazır. `), 'Önizlemelerde senin fotoğrafların var; fotoğraf sayısına en uygun şablonlar önde. Beğendiğine dokun.'),
    btn('Fotoğrafsız', () => { quick = []; quickBar.remove(); drawGrid(); }, { cls: 'sm ghost', id: 'tpl-quick-clear' })) : null;
  const body = h('main', { class: 'start-b' }, quickBar, h('div', { class: 'col' }, field('Müşteri', clientSel), peopleRow, sizes, chips, h('div', { class: 'row tpl-search' }, search, searchInfo)), grid,
    h('p', { class: 'tiny', style: { textAlign: 'center' } }, `${TEMPLATES.length} hazır şablon · müşterinin sektörüne uyanlar önce gelir`));
  registerCommands('templates', {});
  showHint(app, 'templates', { parent: body, before: body.firstChild, title: 'Şablon nasıl kullanılır?', text: 'Üstten müşteriyi seç: logo, renk, telefon ve adres kendiliğinden gelir. Boyutu seç, şablona dokun, yazıları doldur. Boş bıraktığın satır tasarımdan çıkar.' });
  app.mount(h('div', { class: 'view' }, top, body));
  drawGrid();
  const openById = id => { const t = tplById(id); if (t) return openDetail(builtin(t), prefill); const r = mine.find(x => x.id === id); if (r) openDetail(user(r)); };
  if (open) setTimeout(() => openById(open), 60); // çalışma masasındaki "Son şablon": doğrudan ayrıntı ekranı
  return {
    openDetail: openById,
    setGroup: g => { groupId = g; drawGrid(); },
  };
}
