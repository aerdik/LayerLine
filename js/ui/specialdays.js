// Özel günler: yaklaşan bayram, kandil, millî ve ticari günler. Müşterinin meslek dalına uyanlar gösterilir.
// "Hazırla" uygun şablonu yazıları dolu açar; "Takvime ekle" günü içerik takvimine planlı gönderi olarak koyar.
import { h, sheet, btn, toast, toggle } from './dom.js';
import { kv } from '../core/store.js';
import { listClients, getClient } from '../core/clients.js';
import { listPosts, savePost, fmtDay } from '../core/calendar.js';
import { tradeOf } from '../core/trades.js';
import { upcoming, dayFields, dayHashtags, TONES } from '../core/specialdays.js';

// Güne göre önerilen şablon
export function templateFor(day) {
  if (day.tone === 'anma') return 'og-anma';
  if (day.tone === 'dini') return 'og-kandil';
  if (day.tone === 'kampanya') return 'og-kampanya';
  if (['cocuk23', 'genclik19', 'zafer30', 'cumhuriyet'].includes(day.id)) return 'og-milli';
  return 'og-fotolu';
}
const ALT = { cocuk23: 'Ulusal Egemenlik ve Çocuk Bayramı', genclik19: 'Atatürk’ü Anma, Gençlik ve Spor Bayramı', zafer30: 'Zafer Bayramı', cumhuriyet: 'Cumhuriyet Bayramı' };

export function prefillFor(day, client, msgIndex = 0) {
  const f = dayFields(day, { msgIndex, clientName: '' });
  const tpl = templateFor(day);
  if (tpl === 'og-milli') f.alt = ALT[day.id] || day.name;
  if (tpl === 'og-tipografik' || tpl === 'og-milli') f.gun = day.title;
  if (tpl === 'og-kampanya') f.tarih = `${f.tarih.split(' ').slice(0, 2).join(' ')}’a özel`;
  return { tpl, fields: f };
}

export async function openSpecialDays(app, { clientId = null } = {}) {
  const clients = await listClients().catch(() => []);
  const last = (await kv.get('sdLast').catch(() => null)) || {};
  const st = { clientId: clientId || last.clientId || null, range: last.range || 60, all: !!last.all };
  if (st.clientId && !clients.some(c => c.id === st.clientId)) st.clientId = null;
  const listBox = h('div', { class: 'sd-list', id: 'sd-list' });
  const info = h('div', { class: 'tiny', id: 'sd-info' });
  let client = null, items = [];
  const save = () => kv.set('sdLast', { clientId: st.clientId, range: st.range, all: st.all }).catch(() => {});

  async function draw() {
    client = st.clientId ? await getClient(st.clientId).catch(() => null) : null;
    const tradeId = client ? tradeOf(client).main.id : null;
    items = upcoming({ days: st.range, tradeId, all: st.all || !client });
    const posts = await listPosts(st.clientId ? { clientId: st.clientId } : {}).catch(() => []);
    const planned = new Set(posts.filter(p => p.specialDay).map(p => p.specialDay + ':' + p.date));
    info.textContent = client
      ? `${client.name} (${tradeOf(client).main.label}) için önümüzdeki ${st.range} günde ${items.length} özel gün`
      : `Önümüzdeki ${st.range} günde ${items.length} özel gün. Müşteri seçersen mesleğine uyanlar kalır.`;
    listBox.replaceChildren(...(items.length ? items.map(d => {
      const inCal = planned.has(d.id + ':' + d.date);
      const when = d.inDays === 0 ? 'Bugün' : d.inDays === 1 ? 'Yarın' : `${d.inDays} gün sonra`;
      return h('div', { class: 'sd-item tone-' + d.tone, id: 'sd-' + d.id + '-' + d.date },
        h('div', { class: 'sd-date' }, h('b', {}, String(+d.date.slice(8))), h('small', {}, fmtDay(d.date).split(' ')[1])),
        h('div', { class: 'grow' },
          h('b', {}, d.name),
          h('small', {}, `${when} · ${TONES[d.tone]}${d.approx ? ' · tarih yaklaşık, Diyanet takvimine bak' : ''}${d.inDays <= d.lead ? ' · hazırlama zamanı' : ''}`),
          h('div', { class: 'btnrow' },
            btn('Hazırla', () => prepare(d), { icon: 'sparkle', cls: 'sm primary', id: `sd-prep-${d.id}` }),
            btn(inCal ? 'Takvimde' : 'Takvime ekle', () => addToCal(d), { icon: 'clock', cls: 'sm', id: `sd-cal-${d.id}`, disabled: inCal }),
            btn('Metin', () => copyText(d), { icon: 'clipboard', cls: 'sm ghost', id: `sd-txt-${d.id}` }))));
    }) : [h('div', { class: 'empty' }, 'Bu aralıkta özel gün yok.')]));
  }
  async function prepare(d) {
    const { tpl, fields } = prefillFor(d, client, Math.floor(Math.random() * 1000));
    s.close();
    await app.openTemplates({ clientId: st.clientId, group: 'ozelgun', open: tpl, fields });
  }
  async function addToCal(d, quiet = false) {
    const f = dayFields(d, {});
    await savePost({ date: d.date, time: d.tone === 'anma' ? '09:05' : '10:00', clientId: st.clientId, title: d.name, status: 'plan', specialDay: d.id,
      caption: `${f.mesaj}\n\n${dayHashtags(d)}` });
    if (!quiet) { toast(`${d.name} takvime eklendi`, { kind: 'ok' }); draw(); }
  }
  async function addAll() {
    const posts = await listPosts(st.clientId ? { clientId: st.clientId } : {}).catch(() => []);
    const planned = new Set(posts.filter(p => p.specialDay).map(p => p.specialDay + ':' + p.date));
    const todo = items.filter(d => !planned.has(d.id + ':' + d.date));
    for (const d of todo) await addToCal(d, true);
    toast(todo.length ? `${todo.length} özel gün takvime eklendi` : 'Hepsi zaten takvimde', { kind: 'ok' });
    draw();
  }
  async function copyText(d) {
    const f = dayFields(d, { msgIndex: Math.floor(Math.random() * 1000) });
    const txt = `${f.mesaj}\n\n${dayHashtags(d)}`;
    try { await navigator.clipboard.writeText(txt); toast('Açıklama ve etiketler kopyalandı', { kind: 'ok' }); } catch { toast('Kopyalanamadı'); }
    return txt;
  }
  const cSel = h('select', { class: 'inp', id: 'sd-client', onchange: () => { st.clientId = cSel.value || null; save(); draw(); } },
    h('option', { value: '' }, 'Bütün günler (müşterisiz)'), clients.map(c => h('option', { value: c.id, selected: st.clientId === c.id }, c.name)));
  const rSel = h('select', { class: 'inp', id: 'sd-range', onchange: () => { st.range = +rSel.value; save(); draw(); } },
    [[30, '30 gün'], [60, '60 gün'], [90, '3 ay'], [365, '1 yıl']].map(([v, l]) => h('option', { value: v, selected: st.range === v }, l)));
  const s = sheet({
    title: 'Özel günler', full: true, cls: 'sd-sheet',
    body: h('div', { class: 'col', id: 'sd-edit' },
      h('div', { class: 'grid2' }, cSel, rSel),
      toggle('Mesleğe uymayanları da göster', st.all, v => { st.all = v; save(); draw(); }, { id: 'sd-all' }),
      info,
      btn('Hepsini takvime ekle', addAll, { icon: 'clock', cls: 'block', id: 'sd-addall' }),
      listBox,
      h('div', { class: 'tiny' }, 'Dinî günler Diyanet takvimine göredir; 2028 ve sonrası ay yılıyla hesaplanır, bir gün kayabilir. "Hazırla" logolu, müşteri renginde tasarımı yazıları dolu açar.')),
  });
  await draw();
  return { get items() { return items; }, prepare, addToCal, addAll, copyText, close: () => s.close() };
}
