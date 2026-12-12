// Şablondan başla: müşteri seç, boyut seç, şablona dokun, bilgileri yaz, fotoğrafları seç, oluştur.
import { h, icon, btn, iconBtn, toast, sheet, segmented, field, pickFiles } from './dom.js';
import { SIZE_PRESETS, createDoc } from '../core/doc.js';
import { TEMPLATES, templatesFor, tplById } from '../core/templates.js';
import { instantiate } from '../core/tplengine.js';
import { listClients, getClient, clientAssetIds, sectorOf } from '../core/clients.js';
import { renderToCanvas } from '../core/render.js';
import { saveProject, kv } from '../core/store.js';
import { importImage, loadAssets, cache as assetCache } from './assets.js';
import { hooks, clientFonts } from './tplhooks.js';
import { debounce } from '../core/util.js';
import { registerCommands } from './commands.js';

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
  for (const d of tpl.fields || []) {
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
    wrap.append(field(d.label, inp));
  }
  if (!wrap.childNodes.length) wrap.append(h('div', { class: 'tiny' }, 'Bu şablonun yazıları müşteri kartından gelir; editörde istediğin yazıya dokunup değiştirebilirsin.'));
  return wrap;
}

export async function openTemplates(app, { clientId = null, size = null } = {}) {
  const clients = await listClients();
  const last = (await kv.get('tplLast').catch(() => null)) || {};
  let client = clientId ? await getClient(clientId) : last.clientId ? await getClient(last.clientId) : null;
  if (client?.archivedAt) client = null;
  let sizeId = size || last.size || 'post45';
  if (client) { await loadAssets(clientAssetIds(client)); await clientFonts(client); } else await clientFonts(null);

  const grid = h('div', { class: 'tpl-grid', id: 'tpl-grid' });
  let token = 0;
  async function drawGrid() {
    const my = ++token;
    kv.set('tplLast', { clientId: client?.id || null, size: sizeId }).catch(() => {});
    const list = templatesFor(client?.sector).filter(t => tplFits(t, sizeId));
    const cards = list.map(t => {
      const cv = h('canvas', { class: 'tpl-th' });
      const sp = sectorBadge(t);
      const card = h('button', { class: 'tpl-card', type: 'button', id: 'tpl-' + t.id, onclick: () => openDetail(t) }, h('div', { class: 'tpl-thw' }, cv), h('b', {}, t.label), h('small', {}, t.desc || ''), sp);
      return { t, cv, card };
    });
    grid.replaceChildren(...(cards.length ? cards.map(c => c.card) : [h('div', { class: 'empty' }, 'Bu boyutta şablon yok.')]));
    for (const { t, cv } of cards) {
      if (my !== token) return;
      try { drawThumb(t, cv, 260); } catch (e) { console.warn('şablon önizleme', t.id, e); }
      await yieldUI();
    }
  }
  function sectorBadge(t) {
    if (t.sectors.includes('*')) return null;
    return h('span', { class: 'badge' }, t.sectors.map(s => sectorOf(s).label.split(' ')[0]).join(', '));
  }
  function presetFor(t) { const id = sizeId === 'profil' ? t.sizes[0] : sizeId; return presetOf(id); }
  function build(t, opts = {}) { return instantiate(t, { preset: presetFor(t), client, hooks, createDoc, ...opts }); }
  function drawThumb(t, cv, w, opts) {
    const doc = build(t, opts);
    const c = renderToCanvas(doc, assetCache, w);
    cv.width = c.width; cv.height = c.height; cv.getContext('2d').drawImage(c, 0, 0);
    return doc;
  }

  function openDetail(t) {
    const fields = Object.fromEntries(Object.entries(build(t).fields || {}));
    const photos = [];
    const cv = h('canvas', { class: 'tpl-big' });
    const redraw = debounce(() => { try { drawThumb(t, cv, 720, { fields: { ...fields }, photos }); } catch (e) { console.warn(e); } }, 160);
    const photoInfo = h('span', { class: 'tiny grow' });
    const updInfo = () => { photoInfo.textContent = t.photos ? `${photos.length} / ${t.photos} fotoğraf seçildi` : 'Bu şablonda fotoğraf alanı yok'; };
    updInfo();
    const photoRow = t.photos ? h('div', { class: 'row' }, photoInfo, btn(photos.length ? 'Fotoğrafları değiştir' : 'Fotoğraf seç', async () => {
      const files = await pickFiles({ accept: 'image/*', multiple: t.photos > 1 }); if (!files.length) return;
      photos.length = 0;
      for (const f of files.slice(0, t.photos)) { try { toast('Açılıyor: ' + f.name, { ms: 900 }); const a = await importImage(f); photos.push({ id: a.id, w: a.w, h: a.h }); } catch (e) { toast(e.message || 'Fotoğraf açılamadı', { kind: 'bad' }); } }
      if (files.length > t.photos) toast(`Bu şablonda ${t.photos} fotoğraf alanı var; ilk ${t.photos} tanesi kullanıldı.`);
      updInfo(); redraw();
    }, { icon: 'image', cls: 'sm', id: 'tpl-photos' })) : h('div', { class: 'tiny' }, 'Bu şablonda fotoğraf alanı yok.');
    const form = fieldsForm(t, client, fields, () => redraw());
    const s = sheet({ title: t.label, cls: 'tpl-sheet', full: true, body: h('div', { class: 'tpl-detail' },
      h('div', { class: 'tpl-prev' }, cv, h('div', { class: 'tiny' }, `${presetFor(t).label} · ${presetFor(t).w}×${presetFor(t).h}`)),
      h('div', { class: 'col' },
        client ? null : h('div', { class: 'banner' }, icon('info'), h('span', { class: 'grow small' }, 'Müşteri seçmedin: genel renkler kullanılır. Müşteri seçersen logo, renk ve bilgiler kendiliğinden dolar.')),
        photoRow, form,
        h('div', { class: 'tiny' }, 'Boş bıraktığın satırlar tasarımdan kendiliğinden çıkar. Oluşturduktan sonra her şey tek tek düzenlenebilir.'),
        btn('Oluştur', async () => {
          const doc = build(t, { fields: { ...fields }, photos, name: [t.label, client?.name].filter(Boolean).join(' · ') });
          await saveProject(doc);
          s.close();
          app.openEditor(doc);
        }, { icon: 'check', cls: 'primary block', id: 'tpl-create' }))) });
    redraw.flush?.(); redraw(); redraw.flush?.();
  }

  // Üst kısım
  const clientSel = h('select', { class: 'inp', id: 'tpl-client', 'aria-label': 'Müşteri', onchange: async () => {
    if (clientSel.value === '__new') { app.openClients().then(() => document.getElementById('cl-new')?.click()); return; }
    client = clientSel.value ? await getClient(clientSel.value) : null;
    if (client) await loadAssets(clientAssetIds(client));
    await clientFonts(client); drawGrid();
  } }, h('option', { value: '' }, 'Müşterisiz (genel renkler)'), clients.map(c => h('option', { value: c.id, selected: client?.id === c.id }, c.name)), h('option', { value: '__new' }, '+ Yeni müşteri ekle'));
  const sizes = segmented(SIZE_TABS, sizeId, v => { sizeId = v; drawGrid(); });
  sizes.classList.add('full'); sizes.id = 'tpl-sizes';
  const top = h('header', { class: 'top' },
    iconBtn('home', 'Başlangıç ekranı', () => app.openStart()),
    h('h1', { class: 'title' }, 'Şablondan başla'),
    iconBtn('search', 'Nerede bulurum?', () => app.openFinder(), 'finder-btn'),
    iconBtn('user', 'Müşteriler', () => app.openClients()));
  const body = h('main', { class: 'start-b' }, h('div', { class: 'col' }, field('Müşteri', clientSel), sizes), grid,
    h('p', { class: 'tiny', style: { textAlign: 'center' } }, `${TEMPLATES.length} şablon · müşterinin sektörüne uyanlar önce gelir`));
  registerCommands('templates', {});
  app.mount(h('div', { class: 'view' }, top, body));
  drawGrid();
  return { openDetail: id => openDetail(tplById(id)) };
}
