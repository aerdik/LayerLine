// Editördeki Marka paneli: müşteri değiştir, şablon alanlarını düzenle, aynı tasarımı diğer boyutlarda kur,
// müşteri logosu ve hazır yazı ekle, açıklama ve etiketler.
import { h, icon, btn, toast, sheet, field, promptBox } from './dom.js';
import { SIZE_PRESETS, createDoc, createImageLayer, addLayer, uniqueName } from '../core/doc.js';
import { tplById } from '../core/templates.js';
import { applyBinding, instantiate, slotFillOf, captionFor, emptySlots } from '../core/tplengine.js';
import { listClients, getClient, clientAssetIds, sectorOf, normalizeHashtags } from '../core/clients.js';
import { saveProject } from '../core/store.js';
import { loadAssets, markPeopleAlpha, cache as assetCache } from './assets.js';
import { hooks, clientFonts } from './tplhooks.js';
import { fieldsForm } from './tplpick.js';
import { debounce } from '../core/util.js';
import { invalidateTextCache, renderToCanvas } from '../core/render.js';
import { makeUserTemplate, saveUserTemplate } from '../core/usertpl.js';
import { applyLookToDoc } from '../core/tpllook.js';
import { lookRow } from './lookui.js';

const LOGO_LABELS = { color: 'Renkli', white: 'Beyaz', black: 'Siyah' };
// Fotoğraftan şablonla kurulan çalışma: hazır şablonu yok, alan tanımları çalışmanın içinde (tplimport)
const docDefsTpl = doc => (Array.isArray(doc.tplDefs) && doc.tplDefs.length ? { id: null, label: 'Şablon', fields: doc.tplDefs, sizes: [] } : null);

export async function rebind(ed, client) {
  const doc = ed.doc;
  const tpl = doc.templateId ? tplById(doc.templateId) : docDefsTpl(doc);
  await clientFonts(client, doc.look);
  if (client) { await markPeopleAlpha(client); await loadAssets(clientAssetIds(client)); }
  applyBinding(doc, { client, defs: tpl?.fields || [], hooks });
  invalidateTextCache();
  for (const L of doc.layers) if (L.type === 'text' && !L.tf) ed.syncTextBox(L);
}

export async function openBrandSheet(app, ed) {
  const doc = ed.doc;
  const tpl = doc.templateId ? tplById(doc.templateId) : docDefsTpl(doc);
  let client = await getClient(doc.clientId);
  const clients = await listClients();
  if (client) await loadAssets(clientAssetIds(client));
  const body = h('div', { class: 'col' });
  const s = sheet({ title: 'Marka', cls: 'ed-sheet brand-sheet', body });

  function draw() {
    body.replaceChildren();
    // Müşteri
    const sel = h('select', { class: 'inp', id: 'brand-client', onchange: async () => {
      const old = client;
      client = sel.value ? await getClient(sel.value) : null;
      doc.clientId = client?.id || null;
      if (tpl && doc.fields && (tpl.fields || []).some(d => d.type === 'person')) {
        const pf = tpl.fields.find(d => d.type === 'person');
        if (!client?.people?.some(p => p.id === doc.fields[pf.key])) doc.fields[pf.key] = client?.people?.[0]?.id || '';
      }
      if (!doc.caption || doc.caption === captionFor(old)) doc.caption = captionFor(client);
      await rebind(ed, client); ed.commit(); draw();
      toast(client ? `${client.name} uygulandı` : 'Müşteri kaldırıldı');
    } }, h('option', { value: '' }, 'Müşterisiz (genel renkler)'), clients.map(c => h('option', { value: c.id, selected: c.id === client?.id }, c.name)));
    body.append(h('div', { class: 'brand-sec' }, field('Müşteri', sel),
      h('div', { class: 'btnrow' },
        client ? btn('Kartındaki son bilgileri uygula', async () => { client = await getClient(client.id); await rebind(ed, client); ed.commit(); toast('Logo, renk ve bilgiler güncellendi'); }, { icon: 'restore', cls: 'sm' }) : null,
        client ? btn('Müşteri kartını aç', async () => { s.close(); await ed.flush(); app.openClient(client.id); }, { icon: 'user', cls: 'sm ghost' }) : btn('Yeni müşteri ekle', async () => { s.close(); await ed.flush(); app.openClients().then(() => document.getElementById('cl-new')?.click()); }, { icon: 'plus', cls: 'sm ghost' })),
      h('div', { class: 'tiny' }, 'Müşteri değişince logo, renkler, fontlar ve bilgiler kendiliğinden yenilenir. Elle değiştirdiğin yazı ve renkler korunur.')));

    // Şablon alanları
    if (tpl) {
      doc.fields = doc.fields || {};
      const apply = debounce(async () => { await rebind(ed, client); ed.commit('fields'); }, 220);
      body.append(h('div', { class: 'brand-sec', id: 'brand-fields' }, h('h4', {}, `${tpl.label}: bilgiler`), fieldsForm(tpl, client, doc.fields, () => apply())));
      // Tarz: ton, renk sırası, font seti, aynala, köşe
      body.append(h('div', { class: 'brand-sec', id: 'brand-look' }, h('h4', {}, 'Tarz'),
        lookRow(doc.look, async l => { applyLookToDoc(doc, l); await rebind(ed, client); ed.commit(); }, { canMirror: !(doc.split?.cols > 1), idPrefix: 'brand-look' }),
        h('div', { class: 'tiny' }, 'Elle değiştirdiğin renk ve yazılar korunur; yalnız şablondan gelen renkler ve fontlar değişir.')));
      const others = tpl.sizes.filter(id => id !== doc.preset);
      if (others.length) body.append(h('div', { class: 'brand-sec', id: 'brand-sizes' }, h('h4', {}, 'Diğer boyutlar'),
        h('div', { class: 'tiny' }, 'Aynı yazı ve fotoğraflarla diğer boyutu ayrı bir çalışma olarak kurar. Bu çalışma olduğu gibi kalır.'),
        h('div', { class: 'btnrow' }, others.map(id => { const p = SIZE_PRESETS.find(x => x.id === id); return btn(p.label, () => makeSize(p), { icon: 'copy', cls: 'sm' }); }),
          others.length > 1 ? btn('Hepsini yap', async () => { const made = []; for (const id of others) made.push(await makeSize(SIZE_PRESETS.find(x => x.id === id), true)); toast(`${made.length} boyut daha hazır: Son çalışmalar’da`, { kind: 'ok' }); }, { icon: 'stack', cls: 'sm primary' }) : null)));
    }

    // Logo ve hazır yazılar
    if (client) {
      const logos = ['color', 'white', 'black'].filter(k => client.logos?.[k]?.assetId);
      if (logos.length) body.append(h('div', { class: 'brand-sec' }, h('h4', {}, 'Logo ekle'), h('div', { class: 'brand-logos' }, logos.map(k => {
        const a = client.logos[k]; const c = assetCache.get(a.assetId);
        const slot = h('div', { class: 'logo-slot' + (k === 'white' ? ' dark' : '') });
        if (c) { const cv = document.createElement('canvas'); const sc = Math.min(100 / c.w, 54 / c.h, 1); cv.width = Math.max(1, c.w * sc); cv.height = Math.max(1, c.h * sc); cv.getContext('2d').drawImage(c.img, 0, 0, cv.width, cv.height); slot.append(cv); }
        return h('button', { type: 'button', title: LOGO_LABELS[k] + ' logo ekle', onclick: () => { const L = createImageLayer(doc, { assetId: a.assetId, natW: a.w, natH: a.h, name: `Logo (${LOGO_LABELS[k].toLowerCase()})`, type: 'logo' }); L.name = uniqueName(doc, L.name); addLayer(doc, L); ed.select(L.id); ed.commit(); s.close(); } }, slot, h('div', { class: 'tiny' }, LOGO_LABELS[k]));
      }))));
      const sn = (client.snippets || []).filter(x => x.text?.trim());
      const extra = [];
      if (client.office.phone) extra.push({ label: 'Telefon', text: client.office.phone });
      if (client.office.instagram) extra.push({ label: 'Instagram', text: client.office.instagram.startsWith('@') ? client.office.instagram : '@' + client.office.instagram.replace(/^.*instagram\.com\//, '').replace(/\/.*$/, '') });
      if (client.office.web) extra.push({ label: 'Web', text: client.office.web.replace(/^https?:\/\//, '') });
      if (client.office.address) extra.push({ label: 'Adres', text: client.office.address });
      if (client.legal) extra.push({ label: 'Yasal bilgi', text: client.legal });
      const all = [...sn, ...extra];
      if (all.length) body.append(h('div', { class: 'brand-sec' }, h('h4', {}, 'Hazır yazı ekle'), h('div', { class: 'col' }, all.map(x => btn(`${x.label || 'Yazı'}: ${x.text.slice(0, 48)}${x.text.length > 48 ? '…' : ''}`, async () => {
        const f = { ...sectorOf(client.sector).fonts, ...client.fonts };
        s.close();
        ed.addText({ text: x.text, font: f.body, weight: f.bodyW, fill: { type: 'solid', color: client.colors.dark, color2: '#ffffff', angle: 90 } });
      }, { cls: 'sm ghost block' })))));
    }

    // Açıklama
    const cap = h('textarea', { class: 'inp', rows: 4, placeholder: 'Gönderi açıklaması', oninput: () => { doc.caption = cap.value; saveCap(); } }); cap.value = doc.caption || '';
    const saveCap = debounce(() => ed.commit('caption', { refresh: false }), 500);
    body.append(h('div', { class: 'brand-sec' }, h('h4', {}, 'Açıklama'), cap, h('div', { class: 'btnrow' },
      client?.hashtags ? btn('Etiketleri ekle', () => { const tags = normalizeHashtags(client.hashtags); if ((doc.caption || '').includes(tags)) return toast('Etiketler zaten açıklamada'); doc.caption = ((doc.caption || '').trimEnd() + '\n\n' + tags).trimStart(); cap.value = doc.caption; ed.commit('caption', { refresh: false }); }, { icon: 'tag', cls: 'sm' }) : null,
      h('span', { class: 'tiny' }, 'Dışa aktarırken panoya kopyalanır.'))));

    // Şablonlarım
    body.append(h('div', { class: 'brand-sec', id: 'brand-mytpl' }, h('h4', {}, 'Şablonlarım'),
      h('div', { class: 'tiny' }, 'Bu tasarımı kendi şablonun olarak sakla. Şablon kütüphanesinde "Şablonlarım" altında durur; başka müşteri seçip tek dokunuşla aynı tasarımı kurarsın.'),
      h('div', { class: 'btnrow' }, btn('Şablon olarak kaydet', () => saveAsTemplate(ed, client, () => s.close()), { icon: 'stack', cls: 'sm primary', id: 'brand-save-tpl' }))));

    const empty = emptySlots(doc).length;
    if (empty) body.prepend(h('div', { class: 'banner warn' }, icon('image'), h('span', { class: 'grow small' }, `${empty} fotoğraf alanı boş. Boş alana iki kez dokunarak fotoğraf koyabilirsin.`)));
  }

  async function makeSize(p, quiet = false) {
    const nd = instantiate(tpl, { preset: p, client, fields: { ...doc.fields }, slotFill: slotFillOf(doc), hooks, createDoc, look: doc.look, name: `${SIZE_PRESETS.reduce((n, q) => (n.endsWith(' · ' + q.label) ? n.slice(0, -(3 + q.label.length)) : n), doc.name)} · ${p.label}` });
    nd.caption = doc.caption;
    await saveProject(nd);
    if (!quiet) toast(`${p.label} hazır: Son çalışmalar’da duruyor`, { kind: 'ok', ms: 3500 });
    return nd;
  }

  draw();
  return s;
}

export async function saveAsTemplate(ed, client, after) {
  const doc = ed.doc;
  const name = await promptBox('Şablon adı', (doc.name || 'Şablonum').split(' · ')[0], { placeholder: 'Ör. Satılık daire · sarı bant' });
  if (!name) return null;
  await ed.flush?.();
  let thumb = null;
  try { const c = renderToCanvas(doc, assetCache, 320); thumb = c.toDataURL('image/jpeg', 0.8); } catch (e) { console.warn('şablon küçük resmi', e); }
  const rec = makeUserTemplate(doc, { label: name, thumb, sector: client?.sector || null });
  try { await saveUserTemplate(rec); } catch (e) { toast(e.message || 'Kaydedilemedi', { kind: 'bad' }); return null; }
  toast(`"${rec.label}" Şablonlarım’a eklendi`, { kind: 'ok', ms: 3200 });
  after?.();
  return rec;
}
