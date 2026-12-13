// İlan bilgi kartı paneli: alanları seç, değerleri yaz (ya da ilan metninden doldur), stil seç, ekle.
import { h, btn, toast, sheet, toggle, segmented } from './dom.js';
import { kv } from '../core/store.js';
import { getClient, DEFAULT_COLORS } from '../core/clients.js';
import { clientFonts } from './tplhooks.js';
import { nearestWeight } from './fonts.js';
import { tradeProfile } from '../core/trades.js';
import { parseListing } from '../core/listings.js';
import { INFO_STYLES, INFO_DEFAULT_ON, infoFieldsFor, buildInfoCard, infoFromListing } from '../core/infocard.js';

export async function openInfoCard(ed) {
  const doc = ed.doc;
  const client = doc.clientId ? await getClient(doc.clientId).catch(() => null) : null;
  const colors = { ...DEFAULT_COLORS, ...(client?.colors || {}) };
  const fonts = client ? await clientFonts(client).catch(() => null) : null;
  const last = (await kv.get('infoLast').catch(() => null)) || {};
  const base = client ? tradeProfile(client).base : null;
  const st = {
    set: last.set || (base === 'galeri' || client?.trade?.main === 'otomotiv' ? 'arac' : 'emlak'),
    style: last.style || 'row', panel: last.panel !== false, labels: last.labels !== false,
    on: { ...(last.on || {}) }, values: {},
  };
  const body = h('div', { class: 'col', id: 'info-edit' });
  const draw = () => {
    const fields = infoFieldsFor(st.set);
    const defOn = INFO_DEFAULT_ON[st.set];
    const rows = fields.map(f => {
      const on = st.on[st.set + ':' + f.id] ?? defOn.includes(f.id);
      const inp = h('input', { class: 'inp', id: 'info-v-' + f.id, value: st.values[f.id] || '', placeholder: f.ph, oninput: e => { st.values[f.id] = e.target.value; if (e.target.value.trim()) { st.on[st.set + ':' + f.id] = true; cb.checked = true; } } });
      const cb = h('input', { type: 'checkbox', id: 'info-on-' + f.id, checked: on, onchange: e => { st.on[st.set + ':' + f.id] = e.target.checked; } });
      return h('div', { class: 'info-row' }, h('label', { class: 'info-lbl' }, cb, h('span', {}, f.label)), inp);
    });
    body.replaceChildren(
      segmented([{ value: 'emlak', label: 'Emlak' }, { value: 'arac', label: 'Araç' }], st.set, v => { st.set = v; draw(); }),
      h('div', { class: 'info-rows', id: 'info-rows' }, rows),
      btn('İlan metninden doldur', () => {
        const ta = h('textarea', { class: 'inp', id: 'info-paste', rows: 5, placeholder: 'İlan metnini yapıştır (WhatsApp mesajı, not…)' });
        const s2 = sheet({ title: 'İlan metni', body: h('div', { class: 'col' }, ta, btn('Doldur', () => {
          const l = parseListing(ta.value || ''); const v = infoFromListing(l);
          if (!Object.keys(v).length) return toast('Metinde oda, m², fiyat gibi bilgi bulunamadı');
          if (l.kind === 'arac') st.set = 'arac'; else if (l.kind === 'emlak') st.set = 'emlak';
          Object.assign(st.values, v); for (const k of Object.keys(v)) st.on[st.set + ':' + k] = true;
          s2.close(); draw(); toast(Object.keys(v).length + ' bilgi dolduruldu', { kind: 'ok' });
        }, { cls: 'primary block', id: 'info-paste-ok' })) });
      }, { icon: 'clipboard', cls: 'sm', id: 'info-from-text' }),
      h('div', { class: 'lbl' }, 'Görünüş'),
      segmented(INFO_STYLES.map(s => ({ value: s.id, label: s.label })), st.style, v => { st.style = v; }),
      toggle('Renkli zemin', st.panel, v => { st.panel = v; }, { id: 'info-panel' }),
      toggle('Küçük başlıklar (ODA, ALAN…)', st.labels, v => { st.labels = v; }, { id: 'info-labels' }),
      btn('Karta ekle', () => {
        const items = infoFieldsFor(st.set).filter(f => (st.on[st.set + ':' + f.id] ?? INFO_DEFAULT_ON[st.set].includes(f.id))).map(f => ({ id: f.id, value: (st.values[f.id] || '').trim() || f.ph }));
        if (!items.length) return toast('En az bir bilgi seç');
        const heading = fonts?.heading || 'Montserrat', bodyF = fonts?.body || heading;
        const out = buildInfoCard(ed.doc, items, { style: st.style, panel: st.panel, labels: st.labels, colors, font: heading, weight: nearestWeight(heading, 700), bodyFont: bodyF });
        kv.set('infoLast', { set: st.set, style: st.style, panel: st.panel, labels: st.labels, on: st.on }).catch(() => {});
        s.close(); ed.select?.(out[0]?.id); ed.commit?.();
        const ph = items.filter(it => !(st.values[it.id] || '').trim()).length;
        toast(ph ? 'Bilgi kartı eklendi. Boş bıraktığın yerlere örnek yazıldı; yazıya dokunup değiştir.' : 'Bilgi kartı eklendi. Hepsi tek grup: birlikte taşınır.', { kind: 'ok', ms: 3000 });
      }, { icon: 'plus', cls: 'primary block', id: 'info-add' }));
  };
  draw();
  const s = sheet({ title: 'İlan bilgi kartı', cls: 'ed-sheet', body });
}
