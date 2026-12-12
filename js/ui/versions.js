// Sürüm geçmişi ekranı: işin eski hallerini gör, geri dön, elle "v3" gibi sürüm kaydet.
import { h, btn, toast, confirmBox, sheet, promptBox } from './dom.js';
import { listVersions, saveVersion, restoreVersion, deleteVersion, renameVersion, nextLabel } from '../core/versions.js';
import { formatDateTR } from '../core/util.js';

export async function openVersions(app, ed, makeThumb) {
  const list = h('div', { class: 'col ver-list', id: 'ver-list' });
  let items = [];
  async function draw() {
    items = await listVersions(ed.doc.id);
    if (!items.length) { list.replaceChildren(h('div', { class: 'tiny' }, 'Henüz sürüm yok. Çalıştıkça her 10 dakikada bir kendiliğinden alınır; istediğin an "Bu hali kaydet" ile de alabilirsin.')); return; }
    list.replaceChildren(...items.map((v, i) => h('div', { class: 'ver-row' + (v.auto ? ' auto' : ''), 'data-version': v.id },
      v.thumb ? h('img', { src: v.thumb, alt: '' }) : h('span', { class: 'ver-ph' }),
      h('div', { class: 'grow' },
        h('b', {}, v.label || 'Otomatik kayıt'),
        h('small', {}, formatDateTR(v.at) + (v.note && v.note !== 'otomatik' ? ' · ' + v.note : '')),
        h('div', { class: 'btnrow' },
          btn('Geri dön', () => restore(v), { cls: 'sm', id: 'ver-restore-' + i }),
          btn('Ad ver', async () => { const n = await promptBox('Sürüm adı', v.label || nextLabel(items)); if (n) { await renameVersion(v.id, n); draw(); } }, { cls: 'sm ghost', id: 'ver-name-' + i }),
          btn('Sil', async () => { if (await confirmBox('Bu sürüm silinsin mi?', 'Bu eski hal bir daha geri getirilemez.', { ok: 'Sil', danger: true })) { await deleteVersion(v.id); draw(); } }, { cls: 'sm ghost', id: 'ver-del-' + i }))))));
  }
  async function restore(v) {
    ed.flush?.();
    const doc = await restoreVersion(v.id, structuredClone(ed.doc));
    s.close();
    await app.openEditor(doc);
    toast(`"${v.label || 'Otomatik kayıt'}" haline dönüldü. Bir önceki hal "Geri dönmeden önce" adıyla saklandı.`, { ms: 3000 });
  }
  const saveBtn = btn('Bu hali kaydet', async () => {
    const thumb = makeThumb ? await makeThumb().catch(() => null) : null;
    const v = await saveVersion(structuredClone(ed.doc), { thumb });
    toast(`${v.label} olarak kaydedildi`); draw();
  }, { icon: 'plus', cls: 'primary', id: 'ver-save' });
  const s = sheet({ title: 'Sürüm geçmişi', body: h('div', { class: 'col' },
    h('div', { class: 'tiny' }, 'Eski bir hale dönmek şimdiki hali silmez; o da listede saklanır. Onay için gönderdiğin görselin altına son sürüm adı (v1, v2…) ve tarih kendiliğinden yazılır.'),
    h('div', { class: 'btnrow' }, saveBtn), list) });
  await draw();
  return { close: () => s.close(), get items() { return items; } };
}
