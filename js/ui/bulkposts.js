// Listeden toplu gönderi: emlakçının ilan metnini yapıştır, her ilan için şablondan bir gönderi oluştur.
// Fiyat, oda, m², konum, kat (ya da araçta yıl, km, yakıt, vites) metinden kendiliğinden okunur;
// her kartta alanlar düzeltilebilir, fotoğraflar tek tek ya da sırayla dağıtılarak konur.
import { h, icon, btn, iconBtn, toast, segmented, pickFiles, confirmBox } from './dom.js';
import { SIZE_PRESETS, createDoc } from '../core/doc.js';
import { templatesFor, tplById } from '../core/templates.js';
import { templateSectors } from '../core/trades.js';
import { instantiate, defaultFields, captionFor } from '../core/tplengine.js';
import { parseListings, fieldsForListing, weeklyFields, listingCaption, listingSummary } from '../core/listings.js';
import { listClients, getClient, clientAssetIds } from '../core/clients.js';
import { renderToCanvas } from '../core/render.js';
import { saveProject, kv } from '../core/store.js';
import { importImage, loadAssets, cache as assetCache } from './assets.js';
import { hooks, clientFonts } from './tplhooks.js';
import { fieldsForm } from './tplpick.js';
import { debounce } from '../core/util.js';
import { registerCommands } from './commands.js';

const SIZES = [{ value: 'post45', label: 'Dikey 4:5' }, { value: 'post11', label: 'Kare' }, { value: 'story', label: 'Story' }];
const presetOf = id => SIZE_PRESETS.find(p => p.id === id);
// Listeyle doldurulabilen şablonlar: ilan bilgisi taşıyanlar
export const LISTABLE = t => (t.fields || []).some(d => ['fiyat', 'baslik', 'marka'].includes(d.key) || /^ilan\d+$/.test(d.key)) && t.sizes.some(s => SIZES.some(z => z.value === s));
export const isWeekly = t => (t.fields || []).some(d => /^ilan\d+$/.test(d.key));

export async function openBulkPosts(app, { clientId = null, text = '' } = {}) {
  app.editor = null;
  const last = (await kv.get('bulkLast').catch(() => null)) || {};
  const clients = await listClients().catch(() => []);
  let client = clientId ? await getClient(clientId) : last.clientId ? await getClient(last.clientId) : null;
  if (client?.archivedAt) client = null;
  let sizeId = last.size || 'post45';
  let tpl = null;
  let cards = []; // { listing(s), fields, photos:[], el }
  async function useClient(c) {
    client = c;
    if (client) await loadAssets(clientAssetIds(client));
    await clientFonts(client);
  }
  await useClient(client);

  function tplList() { return templatesFor(templateSectors(client)).filter(LISTABLE); }
  function pickDefaultTpl() {
    const list = tplList();
    const want = last.tplId && list.find(t => t.id === last.tplId) ? last.tplId : client?.sector === 'galeri' ? 'galeri-arac' : 'emlak-yeni-ilan';
    tpl = list.find(t => t.id === want) || list[0] || tplById('emlak-yeni-ilan');
    if (!tpl.sizes.includes(sizeId)) sizeId = tpl.sizes.find(s => SIZES.some(z => z.value === s)) || 'post45';
  }
  pickDefaultTpl();
  const save = () => kv.set('bulkLast', { clientId: client?.id || null, size: sizeId, tplId: tpl?.id }).catch(() => {});

  // ——— üst kısım: müşteri, şablon, boyut ———
  const clientSel = h('select', { class: 'inp', id: 'bp-client', 'aria-label': 'Müşteri', onchange: async () => {
    await useClient(clientSel.value ? await getClient(clientSel.value) : null);
    pickDefaultTpl(); drawTplSel(); drawSizes(); save(); rebuild();
  } }, h('option', { value: '' }, 'Müşterisiz (genel renkler)'), clients.map(c => h('option', { value: c.id, selected: client?.id === c.id }, c.name)));
  const tplSel = h('select', { class: 'inp', id: 'bp-tpl', 'aria-label': 'Şablon', onchange: () => { tpl = tplById(tplSel.value); if (!tpl.sizes.includes(sizeId)) sizeId = tpl.sizes[0]; drawSizes(); save(); rebuild(); } });
  function drawTplSel() { tplSel.replaceChildren(...tplList().map(t => h('option', { value: t.id, selected: t.id === tpl.id }, t.label + (isWeekly(t) ? ' (4 ilan bir gönderide)' : '')))); }
  const sizeBox = h('div', {});
  function drawSizes() {
    const opts = SIZES.filter(s => tpl.sizes.includes(s.value));
    const seg = segmented(opts, sizeId, v => { sizeId = v; save(); redrawAll(); }, { cls: 'full' }); seg.id = 'bp-size';
    sizeBox.replaceChildren(seg);
  }
  drawTplSel(); drawSizes();

  const ta = h('textarea', { class: 'inp bp-text', id: 'bp-text', rows: 8, placeholder: 'İlan metnini buraya yapıştır. Birden çok ilan olabilir: boş satırla, “1)” “2)” numaralarıyla ya da WhatsApp’tan kopyalanmış mesajlar halinde.\n\nÖrnek:\nSATILIK 3+1 DAİRE\nŞehitler Mah. 145 m² 2. kat\n4.250.000 TL' });
  ta.value = text || last.text || '';
  const pasteB = btn('Panodan yapıştır', async () => {
    try { const t = await navigator.clipboard.readText(); if (t) { ta.value = t; parse(); } else toast('Panoda yazı yok'); }
    catch { toast('Pano okunamadı. Metne uzun basıp “Yapıştır” diyebilirsin.'); }
  }, { icon: 'clipboard', cls: 'sm', id: 'bp-paste' });
  const parseB = btn('İlanlara ayır', () => parse(), { icon: 'wand', cls: 'primary sm', id: 'bp-parse' });

  const list = h('div', { class: 'bp-list', id: 'bp-list' });
  const info = h('div', { class: 'tiny', id: 'bp-info' });
  const distB = btn('Fotoğrafları sırayla dağıt', () => distribute(), { icon: 'photos', cls: 'sm', id: 'bp-dist' });
  const makeB = btn('Hepsini oluştur', () => makeAll(), { icon: 'check', cls: 'primary block', id: 'bp-make' });
  const foot = h('div', { class: 'bp-foot hidden' }, h('div', { class: 'row' }, info, distB), makeB);

  let parsed = [];
  function parse() {
    parsed = parseListings(ta.value);
    kv.set('bulkLast', { clientId: client?.id || null, size: sizeId, tplId: tpl?.id, text: ta.value.slice(0, 20000) }).catch(() => {});
    if (!parsed.length) { list.replaceChildren(h('div', { class: 'empty' }, 'Metinde ilan bulamadım. Her ilanda en azından bir başlık ya da fiyat olsun.')); foot.classList.add('hidden'); return; }
    // ilanların çoğu araçsa ve şablon emlaksa (ya da tersi) uygun şablonu öner
    const cars = parsed.filter(l => l.kind === 'arac').length;
    if (cars > parsed.length / 2 && tpl.id === 'emlak-yeni-ilan' && tplList().some(t => t.id === 'galeri-arac')) { tpl = tplById('galeri-arac'); drawTplSel(); toast('İlanlar araç ilanı; “Satılık araç” şablonunu seçtim', { ms: 2400 }); }
    rebuild();
  }
  // Kartları şablona göre yeniden kur (fotoğraflar korunur)
  function rebuild() {
    if (!parsed.length) return;
    const oldPhotos = cards.map(c => c.photos);
    const base = defaultFields(tpl, client);
    const personKey = (tpl.fields || []).find(d => d.type === 'person')?.key;
    const keep = personKey ? { [personKey]: base[personKey] } : {};
    if (isWeekly(tpl)) {
      cards = weeklyFields(tpl, parsed, { ...base }).map((g, i) => ({ items: g.items, fields: g.fields, photos: oldPhotos[i] || [] }));
    } else {
      cards = parsed.map((l, i) => ({ items: [l], fields: { ...fieldsForListing(tpl, l, { ...base, ...keep }) }, photos: oldPhotos[i] || [] }));
    }
    drawList();
  }
  function drawList() {
    list.replaceChildren(...cards.map((c, i) => cardEl(c, i)));
    const n = cards.length;
    info.textContent = `${parsed.length} ilan · ${n} gönderi${tpl.photos ? ` · her birinde ${tpl.photos} fotoğraf alanı` : ''}`;
    makeB.querySelector('span') ? (makeB.querySelector('span').textContent = `Hepsini oluştur (${n})`) : (makeB.textContent = `Hepsini oluştur (${n})`);
    distB.classList.toggle('hidden', !tpl.photos);
    foot.classList.remove('hidden');
  }
  function build(c, w) {
    return instantiate(tpl, { preset: presetOf(sizeId), client, fields: { ...c.fields }, photos: c.photos, hooks, createDoc, name: nameOf(c) });
  }
  function nameOf(c) {
    const l = c.items[0];
    const t = isWeekly(tpl) ? `${tpl.label} ${cards.indexOf(c) + 1}` : (l.fields.baslik || l.fields.marka || tpl.label);
    return [t, client?.name].filter(Boolean).join(' · ').slice(0, 80);
  }
  function cardEl(c, i) {
    const cv = h('canvas', { class: 'bp-th' });
    const draw = () => { try { const d = build(c); const r = renderToCanvas(d, assetCache, 300); cv.width = r.width; cv.height = r.height; cv.getContext('2d').drawImage(r, 0, 0); } catch (e) { console.warn(e); } };
    const redraw = debounce(draw, 180);
    c.redraw = draw;
    const miss = c.items.flatMap(l => l.missing);
    const warn = !isWeekly(tpl) && miss.length ? h('div', { class: 'tiny warn-tx' }, `Metinde bulamadım: ${[...new Set(miss)].map(k => ({ baslik: 'başlık', fiyat: 'fiyat', marka: 'araç adı' })[k] || k).join(', ')}. Aşağıdan yazabilirsin.`) : null;
    const phInfo = h('span', { class: 'tiny grow' }, tpl.photos ? `${c.photos.length} / ${tpl.photos} fotoğraf` : '');
    const photoB = tpl.photos ? btn(c.photos.length ? 'Değiştir' : 'Fotoğraf seç', async () => {
      const files = await pickFiles({ accept: 'image/*', multiple: tpl.photos > 1 }); if (!files.length) return;
      c.photos = [];
      for (const f of files.slice(0, tpl.photos)) { try { const a = await importImage(f); c.photos.push({ id: a.id, w: a.w, h: a.h }); } catch (e) { toast(e.message || 'Fotoğraf açılamadı', { kind: 'bad' }); } }
      drawList();
    }, { icon: 'image', cls: 'sm', id: 'bp-photo-' + i }) : null;
    const form = fieldsForm(tpl, client, c.fields, () => redraw());
    const det = h('details', { class: 'bp-det' }, h('summary', {}, 'Bilgileri düzelt'), form);
    const sumTx = isWeekly(tpl) ? c.items.map(listingSummary).join('\n') : summaryOf(c.items[0]);
    const el = h('div', { class: 'bp-card', id: 'bp-card-' + i },
      h('div', { class: 'bp-prev' }, cv),
      h('div', { class: 'col bp-body' },
        h('div', { class: 'row' }, h('b', { class: 'grow' }, `${i + 1}. ${nameOf(c).split(' · ')[0]}`), iconBtn('trash', 'Bu ilanı çıkar', () => { const j = cards.indexOf(c); cards.splice(j, 1); if (!isWeekly(tpl)) parsed.splice(j, 1); drawList(); }, 'sm')),
        h('div', { class: 'tiny bp-sum' }, sumTx), warn,
        tpl.photos ? h('div', { class: 'row' }, phInfo, photoB) : null, det));
    draw();
    return el;
  }
  function summaryOf(l) {
    const f = l.fields;
    if (l.kind === 'arac') return [f.yil, f.km && f.km + ' km', f.yakit, f.vites, f.fiyat && Number(f.fiyat).toLocaleString('tr-TR') + ' ₺'].filter(Boolean).join(' · ');
    return [f.durum, f.oda, f.m2 && f.m2 + ' m²', f.kat, f.konum, f.ada && `Ada ${f.ada}${f.parsel ? ' / Parsel ' + f.parsel : ''}`, f.fiyat && Number(f.fiyat).toLocaleString('tr-TR') + ' ₺' + (f.fiyatNot ? ' / ay' : '')].filter(Boolean).join(' · ');
  }
  function redrawAll() { for (const c of cards) c.redraw?.(); }

  // Çok fotoğrafı sırayla ilanlara dağıt: ilk ilana ilk N fotoğraf, sonrakine sonraki N…
  async function distribute() {
    if (!tpl.photos || !cards.length) return;
    const files = await pickFiles({ accept: 'image/*', multiple: true }); if (!files.length) return;
    toast(`${files.length} fotoğraf açılıyor…`, { ms: 1500 });
    const assets = [];
    for (const f of files) { try { const a = await importImage(f); assets.push({ id: a.id, w: a.w, h: a.h }); } catch { toast(`${f.name} açılamadı`, { kind: 'bad' }); } }
    let k = 0;
    for (const c of cards) { c.photos = assets.slice(k, k + tpl.photos); k += tpl.photos; if (k >= assets.length) break; }
    const need = cards.length * tpl.photos;
    toast(assets.length < need ? `${assets.length} fotoğraf dağıtıldı; ${need - assets.length} alan boş kaldı` : `${Math.min(assets.length, need)} fotoğraf sırayla dağıtıldı`, { ms: 2600 });
    drawList();
  }

  let busy = false;
  async function makeAll() {
    if (busy || !cards.length) return;
    const empty = tpl.photos ? cards.filter(c => c.photos.length < tpl.photos).length : 0;
    if (empty && !(await confirmBox('Fotoğrafsız gönderiler var', `${empty} gönderide boş fotoğraf alanı var. Yine de oluşturayım mı? Boş alanlara sonra editörde fotoğraf koyabilirsin.`, { ok: 'Oluştur' }))) return;
    busy = true; makeB.disabled = true;
    const tail = captionFor(client);
    const ids = [];
    try {
      for (const c of cards) {
        const doc = build(c);
        doc.caption = isWeekly(tpl) ? c.items.map(l => '• ' + listingSummary(l)).join('\n') + tail : listingCaption(c.items[0], tail);
        let thumb = null;
        try { const k = 220 / Math.max(doc.w, doc.h); thumb = renderToCanvas(doc, assetCache, Math.max(1, Math.round(doc.w * k)), Math.max(1, Math.round(doc.h * k))).toDataURL('image/jpeg', 0.75); } catch {}
        await saveProject(doc, thumb);
        ids.push(doc.id);
      }
      toast(`${ids.length} gönderi hazır. Son çalışmalar’da duruyor; açıklamalar da içinde.`, { kind: 'ok', ms: 3600 });
      kv.set('bulkLast', { clientId: client?.id || null, size: sizeId, tplId: tpl?.id, text: '' }).catch(() => {});
      app.openStart();
    } catch (e) { console.error(e); toast('Oluşturulamadı: ' + (e.message || e), { kind: 'bad' }); }
    finally { busy = false; makeB.disabled = false; }
    return ids;
  }

  const top = h('header', { class: 'top' },
    iconBtn('home', 'Başlangıç ekranı', () => app.openStart()),
    h('h1', { class: 'title' }, 'Listeden gönderi'),
    iconBtn('sparkle', 'Layer AI: yaz, yapsın', () => app.openFinder(), 'finder-btn'),
    iconBtn('user', 'Müşteriler', () => app.openClients()));
  const body = h('main', { class: 'start-b bp' },
    h('div', { class: 'col bp-head' },
      h('div', { class: 'tiny' }, 'Emlakçının gönderdiği ilan listesini yapıştır; her ilan için müşterinin logosu ve renkleriyle ayrı bir gönderi hazırlarım. Açıklamaya ilanın kendi metni ve müşterinin etiketleri konur.'),
      h('div', { class: 'row wrap' }, clientSel, tplSel), sizeBox,
      ta, h('div', { class: 'btnrow' }, pasteB, parseB)),
    list, foot);
  registerCommands('bulk', {});
  app.mount(h('div', { class: 'view' }, top, body));
  if (ta.value.trim()) parse();
  return { parse, makeAll, get cards() { return cards; }, get tpl() { return tpl; }, setTpl: id => { tplSel.value = id; tplSel.onchange(); } };
}
