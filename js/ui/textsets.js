// Hazır yazılar: başlık + alt yazı, fiyat, kampanya, emlak, menü, tebrik, alıntı, çağrı ve efektli yazılar.
// Yazıya iki kez dokunup değiştirince kutular ve satırlar kendini toplar. Renk ve yazı tipi çifti sonradan değişir.
import { h, icon, toast, sheet, btn } from './dom.js';
import { TEXT_SETS, TS_CATS, TS_COUNT, tsById, tsFonts, buildTextSet, buildTextSetFitted, textSetGroup, recolorTextSet, setTextSetFonts, flowTextSet, tsSearchItems } from '../core/textsets.js';
import { MAT_COLORS, groupExtent } from '../core/materials.js';
import { FONT_PAIRS } from '../core/fontpairs.js';
import { createDoc, addLayer } from '../core/doc.js';
import { renderToCanvas, textLayout, invalidateTextCache } from '../core/render.js';
import { prepare, search } from '../core/search.js';
import { kv } from '../core/store.js';
import { getClient, DEFAULT_COLORS } from '../core/clients.js';
import { ensureFont, nearestWeight } from './fonts.js';
import { clientFonts } from './tplhooks.js';

const FAV = 'tsFav', RECENT = 'tsRecent', PREFS = 'tsPrefs';
let prepared = null;

async function brandOf(doc) {
  const client = doc.clientId ? await getClient(doc.clientId).catch(() => null) : null;
  const colors = { ...DEFAULT_COLORS, ...(client?.colors || {}) };
  const f = client ? await clientFonts(client).catch(() => null) : null;
  const fonts = f && f.heading ? { id: 'marka', head: { family: f.heading, weight: 700 }, body: { family: f.body || f.heading, weight: 400 }, accent: f.script ? { family: f.script } : null } : null;
  return { client, colors, fonts };
}
async function loadFonts(item) {
  const list = tsFonts(item);
  const did = await Promise.all(list.map(f => ensureFont(f.family, nearestWeight(f.family, f.weight), f.italic).catch(() => false)));
  if (did.some(Boolean)) invalidateTextCache();
}
async function loadGroupFonts(ls) {
  const did = await Promise.all(ls.filter(L => L.type === 'text').map(L => ensureFont(L.font, L.weight, !!L.italic).catch(() => false)));
  if (did.some(Boolean)) invalidateTextCache();
}
// Fontun gerçekte olan kalınlığına yuvarla
function fixWeights(ls, doc) {
  let ch = false;
  for (const L of ls) if (L.type === 'text') { const w = nearestWeight(L.font, L.weight); if (w !== L.weight) { L.weight = w; ch = true; } }
  if (ch) { const A = ls.find(L => L.tset); if (A) flowTextSet(doc, A, textLayout, ls); }
  return ls;
}

export async function getTsFavs() { return (await kv.get(FAV).catch(() => null)) || []; }
async function toggleFav(id) { const f = await getTsFavs(); const i = f.indexOf(id); if (i >= 0) f.splice(i, 1); else f.unshift(id); await kv.set(FAV, f.slice(0, 200)); return i < 0; }
async function pushRecent(id) { const r = ((await kv.get(RECENT).catch(() => null)) || []).filter(x => x !== id); r.unshift(id); await kv.set(RECENT, r.slice(0, 40)); }

export async function placeTextSet(ed, item, { color = null, brand = null } = {}) {
  const doc = ed.doc, b = brand || await brandOf(doc);
  await loadFonts(item);
  const c = ed.center ? ed.center() : { x: doc.w / 2, y: doc.h / 2 };
  const opts = { colors: b.colors, color, x: c.x, y: c.y, layout: textLayout };
  let ls = fixWeights(buildTextSet(doc, item, opts), doc);
  const e = groupExtent(ls);
  if (e.w > doc.w * 0.9 || e.h > doc.h * 0.75) ls = fixWeights(buildTextSetFitted(doc, item, opts, doc.w * 0.86, doc.h * 0.7), doc);
  for (const L of ls) addLayer(doc, L);
  const A = ls.find(L => L.tset);
  ed.select(A.id); ed.commit();
  pushRecent(item.id).catch(() => {});
  toast('Eklendi. Yazıya iki kez dokunup değiştir, gerisi kendini ayarlar', { ms: 1800 });
  return ls;
}

function previewCanvas(item, { colors, color }, w = 150, hh = 104) {
  const doc = createDoc({ w: w * 2, h: hh * 2, bg: item.bg || '#4a4f5a' });
  const ls = fixWeights(buildTextSetFitted(doc, item, { colors, color, layout: textLayout, x: w, y: hh }, w * 1.78, hh * 1.66), doc);
  for (const L of ls) addLayer(doc, L);
  const cv = renderToCanvas(doc, new Map(), w * 2, hh * 2);
  cv.className = 'mat-cv';
  return cv;
}

export async function openTextSets(ed, { cat = null, query = '' } = {}) {
  const brand = await brandOf(ed.doc);
  const prefs = { color: null, ...((await kv.get(PREFS).catch(() => null)) || {}) };
  let favs = await getTsFavs();
  const recent = (await kv.get(RECENT).catch(() => null)) || [];
  prepared = prepared || prepare(tsSearchItems());
  let cur = cat || (favs.length ? 'fav' : recent.length ? 'recent' : TS_CATS[0].id), q = query;
  let s;
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(ents => {
    for (const e of ents) if (e.isIntersecting) { io.unobserve(e.target); paint(e.target); }
  }, { rootMargin: '200px' }) : null;
  async function paint(cell) {
    const it = tsById(cell.dataset.id); if (!it || cell.dataset.done) return;
    cell.dataset.done = '1';
    try { await loadFonts(it); cell.querySelector('.mat-prev').replaceChildren(previewCanvas(it, { ...brand, color: prefs.color })); } catch (e) { console.warn('önizleme', it.id, e); }
  }
  const grid = h('div', { class: 'mat-grid', id: 'ts-grid' });
  const countEl = h('p', { class: 'tiny', id: 'ts-count' });
  function list() {
    if (q.trim()) return search(prepared, q, 120).map(r => tsById(r.id || r.item?.id)).filter(Boolean);
    if (cur === 'fav') return favs.map(tsById).filter(Boolean);
    if (cur === 'recent') return recent.map(tsById).filter(Boolean);
    return TEXT_SETS.filter(m => m.cat === cur);
  }
  function drawGrid() {
    const items = list();
    countEl.textContent = q.trim() ? `${items.length} sonuç` : cur === 'fav' && !items.length ? 'Henüz favori yok. Bir şablonun yıldızına dokun, burada dursun.' : `${items.length} hazır yazı`;
    grid.replaceChildren(...items.map(it => {
      const star = h('button', { class: 'mat-star' + (favs.includes(it.id) ? ' on' : ''), type: 'button', title: 'Favori', 'aria-label': 'Favorilere ekle', onclick: async e => {
        e.stopPropagation(); const on = await toggleFav(it.id); favs = await getTsFavs(); star.classList.toggle('on', on); toast(on ? 'Favorilere eklendi' : 'Favorilerden çıkarıldı', { ms: 900 });
      } }, icon('star'));
      const cell = h('div', { class: 'mat-cell', 'data-id': it.id, id: 'ts-' + it.id, role: 'button', tabindex: 0, title: it.name,
        onclick: async () => { s.close(); try { await placeTextSet(ed, it, { color: prefs.color, brand }); } catch (e) { toast(e?.message || 'Eklenemedi', { kind: 'bad' }); } } },
      h('div', { class: 'mat-prev' }), h('span', { class: 'mat-name' }, it.name), star);
      if (io) io.observe(cell); else paint(cell);
      return cell;
    }));
  }
  const catChips = h('div', { class: 'chips mat-cats', id: 'ts-cats' });
  function drawCats() {
    const c = (id, label) => h('button', { class: 'chip' + (cur === id && !q ? ' on' : ''), type: 'button', id: 'tscat-' + id, onclick: () => { cur = id; q = ''; inp.value = ''; drawCats(); drawGrid(); grid.scrollTop = 0; } }, label);
    catChips.replaceChildren(c('fav', '★ Favoriler'), c('recent', 'Son kullanılan'), ...TS_CATS.map(x => c(x.id, x.label)));
  }
  const inp = h('input', { class: 'inp', type: 'search', id: 'ts-search', placeholder: 'Ara: fiyat, satılık, indirim, menü, bayram…', value: q, oninput: () => { q = inp.value; drawCats(); drawGrid(); } });
  const colorRow = h('div', { class: 'mat-sws', id: 'ts-colors' });
  function drawPrefs() {
    colorRow.replaceChildren(h('span', { class: 'tiny' }, 'Renk'), ...MAT_COLORS.map(c => {
      const col = c.id === 'marka' ? brand.colors.primary : c.id === 'marka2' ? (brand.colors.accent || brand.colors.secondary) : c.id;
      return h('button', { class: 'mat-sw' + ((prefs.color || null) === (c.id === 'marka' ? null : c.id) ? ' on' : ''), type: 'button', title: c.label, 'aria-label': c.label, style: { background: col }, onclick: () => { prefs.color = c.id === 'marka' ? null : c.id; kv.set(PREFS, prefs).catch(() => {}); drawPrefs(); drawGrid(); } });
    }));
  }
  drawCats(); drawPrefs(); drawGrid();
  const body = h('div', { class: 'col mat-menu', id: 'ts-menu' }, inp, catChips, colorRow, countEl, grid,
    h('p', { class: 'tiny' }, `${TS_COUNT} hazır yazı, hepsi Layerline için tasarlandı. Renk “Marka” iken müşterinin renkleri kullanılır. Ekledikten sonra yazıya iki kez dokunup değiştirebilir, Hazır yazı düğmesinden rengini ve yazı tipi çiftini değiştirebilirsin.`));
  s = sheet({ title: 'Hazır yazılar', cls: 'ed-sheet mat-sheet', body, full: true, onClose: () => io?.disconnect() });
  return s;
}

// Seçili hazır yazının rengi ve yazı tipleri
export function textSetSection(ed, L, refresh) {
  const g = textSetGroup(ed.doc, L); if (!g || !L.link) return null;
  const A = g.anchor, colors = { ...DEFAULT_COLORS, ...(A.tset.colors || {}) };
  const apply = async (fn, after) => { fn(); if (after) { await loadGroupFonts(textSetGroup(ed.doc, A).layers); flowTextSet(ed.doc, A, textLayout); } invalidateTextCache(); ed.commit(); refresh && refresh(); ed.draw(); };
  const col = c => c.id === 'marka' ? colors.primary : c.id === 'marka2' ? (colors.accent || colors.secondary) : c.id;
  const w = (f, x) => nearestWeight(f, x);
  const pairs = [{ id: null, name: 'Şablonun kendi' }, ...FONT_PAIRS];
  const wrap = h('div', { class: 'col mat-edit', id: 'set-textset' },
    h('h4', {}, 'Hazır yazı: ' + (tsById(A.tset.id)?.name || 'özel')),
    h('div', { class: 'mat-sws', id: 'tsed-colors' }, ...MAT_COLORS.map(c => h('button', { class: 'mat-sw' + ((A.tset.color || 'marka') === c.id ? ' on' : ''), type: 'button', title: c.label, 'aria-label': c.label, style: { background: col(c) }, onclick: () => apply(() => recolorTextSet(ed.doc, A, { color: c.id, colors }, textLayout)) }))),
    h('span', { class: 'tiny' }, 'Yazı tipi çifti'),
    h('div', { class: 'chips', id: 'tsed-pairs' }, ...pairs.map(p => h('button', { class: 'chip' + ((A.tset.pair || null) === p.id ? ' on' : ''), type: 'button', id: 'tsed-pair-' + (p.id || 'orijinal'), onclick: () => apply(() => setTextSetFonts(ed.doc, A, p.id ? p : null, textLayout, w), true) }, p.name))));
  wrap.append(h('div', { class: 'btnrow' }, btn('Başka hazır yazı', () => openTextSets(ed, { cat: tsById(A.tset.id)?.cat }), { icon: 'sparkle', cls: 'sm' })));
  return wrap;
}
