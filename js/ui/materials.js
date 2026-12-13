// Materyaller: satış rozetleri, fiyat etiketleri, kurdeleler, balonlar, oklar, ikonlu çipler…
// Hepsi vektör, marka rengine boyanır, yazısı değişince gövdesi büyür. Stil, renk ve biçim sonradan değişir.
import { h, icon, toast, sheet, btn } from './dom.js';
import { MATERIALS, MAT_CATS, MAT_STYLES, MAT_COLORS, matById, buildFitted, buildMaterial, restyle, swapShape, materialGroup, searchItems, groupExtent, fitMaterial, MAT_COUNT } from '../core/materials.js';
import { BODY_SHAPES, SHAPE_INFO, genShape } from '../core/matshapes.js';
import { createDoc, addLayer, uniqueName } from '../core/doc.js';
import { renderToCanvas, textLayout, invalidateTextCache } from '../core/render.js';
import { prepare, search } from '../core/search.js';
import { kv } from '../core/store.js';
import { getClient, DEFAULT_COLORS } from '../core/clients.js';
import { ensureFont, nearestWeight } from './fonts.js';
import { clientFonts } from './tplhooks.js';

const FAV = 'matFav', RECENT = 'matRecent', PREFS = 'matPrefs';
let prepared = null;

async function brandOf(doc) {
  const client = doc.clientId ? await getClient(doc.clientId).catch(() => null) : null;
  const colors = { ...DEFAULT_COLORS, ...(client?.colors || {}) };
  const f = client ? await clientFonts(client).catch(() => null) : null;
  const fonts = { heading: f?.heading || 'Montserrat', body: f?.body || 'Inter', script: f?.script || f?.heading || 'Montserrat' };
  await Promise.all([[fonts.heading, 800], [fonts.heading, 700], [fonts.heading, 600], [fonts.body, 700], [fonts.body, 600]].map(([fam, w]) => ensureFont(fam, nearestWeight(fam, w)).catch(() => null)));
  invalidateTextCache();
  return { client, colors, fonts };
}
// Fontun gerçekte olan kalınlığına yuvarla (800 yoksa 700…)
function fixWeights(ls, doc) {
  let ch = false;
  for (const L of ls) if (L.type === 'text') { const w = nearestWeight(L.font, L.weight); if (w !== L.weight) { L.weight = w; ch = true; } }
  if (ch && doc) { const A = ls.find(L => L.mat); if (A) fitMaterial(doc, A, textLayout, ls); }
  return ls;
}

export async function getFavs() { return (await kv.get(FAV).catch(() => null)) || []; }
async function toggleFav(id) { const f = await getFavs(); const i = f.indexOf(id); if (i >= 0) f.splice(i, 1); else f.unshift(id); await kv.set(FAV, f.slice(0, 200)); return i < 0; }
async function pushRecent(id) { const r = ((await kv.get(RECENT).catch(() => null)) || []).filter(x => x !== id); r.unshift(id); await kv.set(RECENT, r.slice(0, 40)); }

// Tuvale koy: görünen alanın ortasına, tuvalin kısa kenarına göre makul boyutta
export async function placeMaterial(ed, item, { color = null, style = null, brand = null } = {}) {
  const doc = ed.doc, b = brand || await brandOf(doc);
  const c = ed.center ? ed.center() : { x: doc.w / 2, y: doc.h / 2 };
  const opts = { colors: b.colors, fonts: b.fonts, x: c.x, y: c.y, color, style, layout: textLayout };
  let ls = fixWeights(buildMaterial(doc, item, opts), doc);
  // çok genişse (uzun yazılı bant) tuvale sığacak kadar küçült
  const e = groupExtent(ls);
  if (e.w > doc.w * 0.9 || e.h > doc.h * 0.7) ls = fixWeights(buildFitted(doc, item, opts, doc.w * 0.86, doc.h * 0.6), doc);
  for (const L of ls) addLayer(doc, L);
  const A = ls.find(L => L.mat);
  if (A.mat.style === 'cam') restyle(doc, A, { colors: b.colors, layout: textLayout });
  A.mat.colors = { primary: b.colors.primary, accent: b.colors.accent || b.colors.secondary };
  const T = ls.find(L => L.mt?.main) || ls.find(L => L.mt);
  ed.select((T || A).id); ed.commit();
  pushRecent(item.id).catch(() => {});
  toast(T ? 'Eklendi. Yazıyı değiştirmek için iki kez dokun, kutu kendini ayarlar' : 'Eklendi', { ms: 1800 });
  return ls;
}

// Önizleme: küçük belgeye kur, çiz
function previewCanvas(item, { colors, fonts, color, style }, w = 150, hh = 104) {
  const doc = createDoc({ w: w * 2, h: hh * 2, bg: '#4a4f5a' });
  const ls = fixWeights(buildFitted(doc, item, { colors, fonts, color, style, layout: textLayout, x: w, y: hh }, w * 1.7, hh * 1.6), doc);
  for (const L of ls) addLayer(doc, L);
  if ((style || item.style) === 'cam') restyle(doc, ls.find(L => L.mat), { colors, layout: textLayout });
  const cv = renderToCanvas(doc, new Map(), w * 2, hh * 2);
  cv.className = 'mat-cv';
  return cv;
}

export async function openMaterials(ed, { cat = null, query = '' } = {}) {
  const brand = await brandOf(ed.doc);
  const prefs = { color: null, style: null, ...((await kv.get(PREFS).catch(() => null)) || {}) };
  let favs = await getFavs();
  const recent = (await kv.get(RECENT).catch(() => null)) || [];
  prepared = prepared || prepare(searchItems());
  let cur = cat || (favs.length ? 'fav' : recent.length ? 'recent' : MAT_CATS[0].id), q = query;
  let s;

  const io = 'IntersectionObserver' in window ? new IntersectionObserver(ents => {
    for (const e of ents) if (e.isIntersecting) { io.unobserve(e.target); paint(e.target); }
  }, { rootMargin: '200px' }) : null;
  function paint(cell) {
    const it = matById(cell.dataset.id); if (!it || cell.dataset.done) return;
    cell.dataset.done = '1';
    try { cell.querySelector('.mat-prev').replaceChildren(previewCanvas(it, { ...brand, color: prefs.color, style: prefs.style })); } catch (e) { console.warn('önizleme', it.id, e); }
  }
  const grid = h('div', { class: 'mat-grid', id: 'mat-grid' });
  const countEl = h('p', { class: 'tiny', id: 'mat-count' });
  function list() {
    if (q.trim()) return search(prepared, q, 120).map(r => matById(r.id)).filter(Boolean);
    if (cur === 'fav') return favs.map(matById).filter(Boolean);
    if (cur === 'recent') return recent.map(matById).filter(Boolean);
    return MATERIALS.filter(m => m.cat === cur);
  }
  function drawGrid() {
    const items = list();
    countEl.textContent = q.trim() ? `${items.length} sonuç` : cur === 'fav' && !items.length ? 'Henüz favori yok. Bir materyalin yıldızına dokun, burada dursun.' : `${items.length} materyal`;
    grid.replaceChildren(...items.map(it => {
      const star = h('button', { class: 'mat-star' + (favs.includes(it.id) ? ' on' : ''), type: 'button', title: 'Favori', 'aria-label': 'Favorilere ekle', onclick: async e => {
        e.stopPropagation(); const on = await toggleFav(it.id); favs = await getFavs(); star.classList.toggle('on', on); toast(on ? 'Favorilere eklendi' : 'Favorilerden çıkarıldı', { ms: 900 });
      } }, icon('star'));
      const cell = h('div', { class: 'mat-cell', 'data-id': it.id, id: 'mat-' + it.id, role: 'button', tabindex: 0, title: it.name,
        onclick: async () => { s.close(); try { await placeMaterial(ed, it, { color: prefs.color, style: prefs.style, brand }); } catch (e) { toast(e?.message || 'Eklenemedi', { kind: 'bad' }); } } },
      h('div', { class: 'mat-prev' }), h('span', { class: 'mat-name' }, it.name), star);
      if (io) io.observe(cell); else paint(cell);
      return cell;
    }));
  }
  const catChips = h('div', { class: 'chips mat-cats', id: 'mat-cats' });
  function drawCats() {
    const c = (id, label) => h('button', { class: 'chip' + (cur === id && !q ? ' on' : ''), type: 'button', id: 'matcat-' + id, onclick: () => { cur = id; q = ''; inp.value = ''; drawCats(); drawGrid(); grid.scrollTop = 0; } }, label);
    catChips.replaceChildren(c('fav', '★ Favoriler'), c('recent', 'Son kullanılan'), ...MAT_CATS.map(x => c(x.id, x.label)));
  }
  const inp = h('input', { class: 'inp', type: 'search', id: 'mat-search', placeholder: 'Ara: satılık, indirim, fiyat, ok, balon…', value: q, oninput: () => { q = inp.value; drawCats(); drawGrid(); } });
  const swatch = (c) => {
    const col = c.id === 'marka' ? brand.colors.primary : c.id === 'marka2' ? (brand.colors.accent || brand.colors.secondary) : c.id;
    return h('button', { class: 'mat-sw' + ((prefs.color || null) === (c.id === 'marka' ? null : c.id) ? ' on' : ''), type: 'button', title: c.label, 'aria-label': c.label, style: { background: col }, onclick: () => { prefs.color = c.id === 'marka' ? null : c.id; save(); } });
  };
  const colorRow = h('div', { class: 'mat-sws', id: 'mat-colors' });
  const styleRow = h('div', { class: 'chips mat-styles', id: 'mat-styles' });
  function drawPrefs() {
    colorRow.replaceChildren(h('span', { class: 'tiny' }, 'Renk'), ...MAT_COLORS.map(swatch));
    styleRow.replaceChildren(h('button', { class: 'chip' + (!prefs.style ? ' on' : ''), type: 'button', onclick: () => { prefs.style = null; save(); } }, 'Kendi stili'),
      ...MAT_STYLES.map(st => h('button', { class: 'chip' + (prefs.style === st.id ? ' on' : ''), type: 'button', id: 'matst-' + st.id, onclick: () => { prefs.style = st.id; save(); } }, st.label)));
  }
  function save() { kv.set(PREFS, prefs).catch(() => {}); drawPrefs(); drawGrid(); }
  drawCats(); drawPrefs(); drawGrid();
  const body = h('div', { class: 'col mat-menu', id: 'mat-menu' },
    inp, catChips, colorRow, styleRow, countEl, grid,
    h('p', { class: 'tiny' }, `${MAT_COUNT} materyal, hepsi Layerline için çizildi. Renk “Marka” iken müşterinin renkleri kullanılır. Ekledikten sonra yazıya iki kez dokunup değiştirebilir, Materyal düğmesinden rengini, stilini ve biçimini değiştirebilirsin.`));
  s = sheet({ title: 'Materyaller', cls: 'ed-sheet mat-sheet', body, full: true, onClose: () => io?.disconnect() });
  return s;
}

// Seçili materyalin rengi, stili, biçimi
export function materialSection(ed, L, refresh) {
  const g = materialGroup(ed.doc, L); if (!g) return null;
  const A = g.anchor, colors = { ...DEFAULT_COLORS, ...(A.mat.colors || {}) };
  const apply = fn => { fn(); invalidateTextCache(); ed.commit(); refresh && refresh(); ed.draw(); };
  const col = c => c.id === 'marka' ? colors.primary : c.id === 'marka2' ? (colors.accent || colors.secondary) : c.id;
  const wrap = h('div', { class: 'col mat-edit', id: 'set-material' },
    h('h4', {}, 'Materyal: ' + (matById(A.mat.id)?.name || 'özel')),
    h('div', { class: 'mat-sws', id: 'mated-colors' }, ...MAT_COLORS.map(c => h('button', { class: 'mat-sw' + (A.mat.color === c.id ? ' on' : ''), type: 'button', title: c.label, 'aria-label': c.label, style: { background: col(c) }, onclick: () => apply(() => restyle(ed.doc, A, { color: c.id, colors, layout: textLayout })) }))),
    h('div', { class: 'chips', id: 'mated-styles' }, ...MAT_STYLES.map(st => h('button', { class: 'chip' + (A.mat.style === st.id ? ' on' : ''), type: 'button', id: 'mated-st-' + st.id, onclick: () => apply(() => restyle(ed.doc, A, { style: st.id, colors, layout: textLayout })) }, st.label))));
  if (!A.mat.line && A.mat.layout !== 'none' && BODY_SHAPES.includes(A.gen?.g)) {
    const shapes = h('div', { class: 'mat-shapes', id: 'mated-shapes' }, ...BODY_SHAPES.map(gid => {
      const r = genShape({ g: gid, p: {} }, 60, Math.round(60 / Math.max(1, Math.min(2.6, SHAPE_INFO[gid]?.[1] || 1))));
      const svg = r ? `<svg viewBox="0 0 ${r.W} ${r.H}" width="44" height="30" preserveAspectRatio="xMidYMid meet"><path d="${r.d}" fill="currentColor" fill-rule="evenodd"/></svg>` : '';
      const b = h('button', { class: 'mat-shape' + (A.gen.g === gid ? ' on' : ''), type: 'button', title: SHAPE_INFO[gid]?.[0] || gid, 'aria-label': SHAPE_INFO[gid]?.[0] || gid, onclick: () => apply(() => swapShape(ed.doc, A, gid, { colors, layout: textLayout })) });
      b.innerHTML = svg; return b;
    }));
    wrap.append(h('span', { class: 'tiny' }, 'Biçimi değiştir (yazı yerinde kalır)'), shapes);
  }
  wrap.append(h('div', { class: 'btnrow' }, btn('Başka materyal', () => openMaterials(ed, { cat: matById(A.mat.id)?.cat }), { icon: 'sparkle', cls: 'sm' })));
  return wrap;
}
