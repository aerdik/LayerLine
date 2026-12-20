// Fotoğraf katmanında: beyaz damlalıkla zemini silme ve müşteri kartındaki kişilerden seçme.
// Şablonun kişi alanındaysa kişi değişince adı, unvanı, telefonu ve vesikalığı birlikte değişir.
import { h, btn, toast, sheet } from './dom.js';
import { assetCanvas, importCanvasAsset, loadAssets, markPeopleAlpha, cache as assetCache } from './assets.js';
import { getClient, cutoutOf, clientAssetIds } from '../core/clients.js';
import { detachOnPatch, fillSlot } from '../core/tplengine.js';

export async function colorKeyLayer(ed, id = null) {
  const L = id ? ed.doc.layers.find(x => x.id === id) : ed.selected();
  if (!L || L.type !== 'image' || !L.assetId) return toast('Önce bir fotoğraf katmanı seç');
  const src = await assetCanvas(L.assetId, 2400);
  const { openColorKey } = await import('./colorkey.js');
  return openColorKey({ title: 'Zemini sil: ' + (L.name || 'Fotoğraf'), src, onSave: async cv => {
    const a = await importCanvasAsset(cv, { name: 'zeminsiz.png', kind: 'photo', type: 'image/png' });
    ed.patch(L.id, { assetId: a.id, natW: a.w, natH: a.h }, 'ck' + L.id);
    toast('Zemin silindi. Geri al ile eski hâline dönebilirsin.', { kind: 'ok', ms: 2400 });
  } });
}

// Bu çalışmanın müşterisindeki kişiler
async function clientOf(doc) { const c = doc.clientId ? await getClient(doc.clientId).catch(() => null) : null; if (c) await markPeopleAlpha(c); return c; }

export async function pickPersonForLayer(ed, app = null, id = null) {
  const L = id ? ed.doc.layers.find(x => x.id === id) : ed.selected();
  if (!L || L.type !== 'image') return toast('Önce bir fotoğraf katmanı seç');
  const client = await clientOf(ed.doc);
  const people = client?.people || [];
  if (!client) return toast('Bu çalışmaya müşteri seçilmemiş. Marka panelinden müşteri seçince kişileri burada çıkar.', { ms: 3600 });
  if (!people.length) return toast(`${client.name} kartında kişi yok. Müşteri kartında Kişi ekle ile ekleyebilirsin.`, { ms: 3600, action: app?.openClient ? { label: 'Karta git', fn: () => app.openClient(client.id) } : null });
  await loadAssets(clientAssetIds(client));
  const isPersonSlot = /^kisi\d*$/.test(L.slot || '');
  const list = h('div', { class: 'col', id: 'lp-people' });
  const s = sheet({ title: 'Kişiden seç', cls: 'ed-sheet', body: h('div', { class: 'col' },
    h('div', { class: 'tiny' }, isPersonSlot ? 'Kişiyi seçince bu gönderideki adı, unvanı, telefonu ve vesikalığı birlikte değişir.' : 'Seçtiğin kişinin vesikalığı bu katmana olduğu gibi yerleşir.'),
    list) });
  for (const p of people) {
    const has = !!p.photo?.assetId;
    list.append(btn([p.name || 'Adsız', p.title].filter(Boolean).join(' · ') + (has ? '' : ' (vesikalık yok)'), async () => {
      s.close();
      try { await usePerson(ed, L, client, p, isPersonSlot); } catch (e) { console.warn(e); toast(e.message || 'Yerleştirilemedi', { kind: 'bad' }); }
    }, { icon: 'user', cls: 'block' + (ed.doc.fields?.[isPersonSlot ? L.slot : 'kisi'] === p.id ? ' primary' : ''), id: 'lp-p-' + p.id, disabled: !has && !isPersonSlot }));
  }
}

async function usePerson(ed, L, client, p, isPersonSlot) {
  // kesik yoksa şimdi yap (şablon kişiyi zeminin önüne koyuyorsa)
  // vesikalık olduğu gibi; şeffaf PNG ise arka plansız (uygulama arka planı kendisi ayırmaz)
  const cut = cutoutOf(p);
  if (cut) await loadAssets([cut.assetId]);
  if (isPersonSlot) {
    ed.doc.fields = { ...(ed.doc.fields || {}), [L.slot]: p.id };
    L.autoFill = true; // elle değiştirilmiş olsa da kişinin vesikalığı yeniden yerleşir
    const { rebind } = await import('./brandsheet.js');
    await rebind(ed, client);
    ed.commit();
    toast(`${p.name || 'Kişi'} yerleşti`, { kind: 'ok', ms: 1600 });
    return;
  }
  const use = cut && (L.cutout || L.cutShown || !L.fit) ? { id: cut.assetId, w: cut.w, h: cut.h, cut: true } : p.photo?.assetId ? { id: p.photo.assetId, w: p.photo.w, h: p.photo.h, cut: false } : null;
  if (!use) return toast('Bu kişinin vesikalığı yok');
  if (!assetCache.get(use.id)) await loadAssets([use.id]);
  if (L.fit) { detachOnPatch(L, { assetId: use.id }); fillSlot(L, { id: use.id, w: use.w, h: use.h }, { cut: use.cut }); L.autoFill = false; ed.commit(); }
  else {
    // serbest fotoğraf: kutunun yüksekliği korunur, genişlik kişinin oranına göre
    const k = L.h / use.h;
    ed.patch(L.id, { assetId: use.id, natW: use.w, natH: use.h, crop: { x: 0, y: 0, w: 1, h: 1 }, w: use.w * k });
  }
  if (!L.name || /fotoğraf|foto|kişi|resim/i.test(L.name)) ed.patch(L.id, { name: p.name || L.name });
  toast(`${p.name || 'Kişi'} yerleşti`, { kind: 'ok', ms: 1600 });
}

// Şablonda elle yapılan kadrajı bırak: kişinin kartındaki kadraj ayarı yeniden uygulanır
export async function resetPersonFrame(ed, id) {
  const L = ed.doc.layers.find(x => x.id === id); if (!L) return;
  const client = await clientOf(ed.doc);
  L.fitOwn = false; L.autoFill = true; L.fit = { zoom: 1, px: 0.5, py: 0.5 };
  if (client) { const { rebind } = await import('./brandsheet.js'); await rebind(ed, client); }
  else { const { refit } = await import('../core/tplengine.js'); refit(L); }
  ed.commit(); ed.draw?.();
  toast('Kişinin kadraj ayarı geri geldi', { kind: 'ok', ms: 1600 });
}
