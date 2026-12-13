// Çekim yardımcısı: müşterinin meslek dalına göre çekim listesi, güneş saatleri, cephe için en iyi saat,
// sahada işaretleme (otomatik kaydedilir), metin olarak kopyalama ve takvime "çekim günü" ekleme.
import { h, sheet, btn, toast, toggle } from './dom.js';
import { kv } from '../core/store.js';
import { listClients, getClient } from '../core/clients.js';
import { savePost, ymd, fmtDay } from '../core/calendar.js';
import { shotList, progress, toggleShot, addCustom, removeCustom, shotText, LIGHTS, FRAMES } from '../core/shotlist.js';
import { sunTimes, facadeWindows, hhmm, CITIES, FACINGS } from '../core/sun.js';
import { findPlace, placeCoords } from '../core/places.js';
import { placePicker } from './placepicker.js';

// Eski sürümde kaydedilen şehir seçimini il/ilçeye çevirir (eski varsayılan 'turgutlu' taşınmaz)
function oldCity(id) {
  if (!id || id === 'geo' || id === 'turgutlu') return null;
  const c = CITIES.find(x => x.id === id), f = c && findPlace(c.name);
  return f ? { il: f.province.name, ilce: f.district || '' } : null;
}

const stateKey = (clientId, date) => `shots:${clientId || 'genel'}:${date}`;

export function sunSummary(t) {
  return `Mavi saat ${hhmm(t.blueStart)}–${hhmm(t.sunrise)} · Gün doğumu ${hhmm(t.sunrise)} · Altın saat ${hhmm(t.sunrise)}–${hhmm(t.goldenMorningEnd)} ve ${hhmm(t.goldenEveningStart)}–${hhmm(t.sunset)} · Gün batımı ${hhmm(t.sunset)} · Akşam mavi saat ${hhmm(t.sunset)}–${hhmm(t.blueEnd)}`;
}

export async function openShotList(app, { clientId = null } = {}) {
  const clients = await listClients().catch(() => []);
  const prefs = (await kv.get('shotPrefs').catch(() => null)) || {};
  const st = {
    clientId: clientId || prefs.clientId || null, date: ymd(new Date()),
    place: prefs.place || oldCity(prefs.city), useGeo: prefs.useGeo ?? prefs.city === 'geo', geo: prefs.geo || null, facing: prefs.facing ?? null, state: {},
  };
  if (st.clientId && !clients.some(c => c.id === st.clientId)) st.clientId = null;
  let client = null, list = null;
  // Konum: önce cihaz konumu (seçildiyse), sonra seçilen il/ilçe. Hiçbir şehir varsayılan değildir.
  const loc = () => (st.useGeo && st.geo ? st.geo : st.place?.il ? placeCoords(st.place.il, st.place.ilce) : null);
  const savePrefs = () => kv.set('shotPrefs', { clientId: st.clientId, place: st.place, useGeo: st.useGeo, geo: st.geo, facing: st.facing }).catch(() => {});
  const saveState = () => kv.set(stateKey(st.clientId, st.date), st.state).catch(() => {});

  const sunBox = h('div', { class: 'shot-sun', id: 'shot-sun' });
  const facadeOut = h('div', { class: 'tiny', id: 'shot-facade' });
  const listBox = h('div', { class: 'shot-list', id: 'shot-list' });
  const tipsBox = h('ul', { class: 'shot-tips', id: 'shot-tips' });
  const head = h('div', { class: 'shot-head', id: 'shot-progress' });

  function drawSun() {
    const L = loc(), day = new Date(...st.date.split('-').map((v, i) => (i === 1 ? +v - 1 : +v)));
    placeInfo.textContent = L ? `Saatler ${L.name} için hesaplanıyor.` : '';
    if (!L) { sunBox.replaceChildren(h('div', { class: 'tiny' }, 'Işık saatlerini görmek için yukarıdan il ve ilçe seç ya da "Konumumu kullan"a dokun.')); facadeOut.textContent = ''; return null; }
    const t = sunTimes(day, L.lat, L.lon);
    const row = (lbl, val, cls = '') => h('div', { class: 'ss-row ' + cls }, h('span', {}, lbl), h('b', {}, val));
    sunBox.replaceChildren(
      row('Sabah mavi saat', `${hhmm(t.blueStart)} – ${hhmm(t.sunrise)}`, 'blue'),
      row('Sabah altın saat', `${hhmm(t.sunrise)} – ${hhmm(t.goldenMorningEnd)}`, 'gold'),
      row('Öğle (sert ışık)', hhmm(t.noon)),
      row('Akşam altın saat', `${hhmm(t.goldenEveningStart)} – ${hhmm(t.sunset)}`, 'gold'),
      row('Akşam mavi saat', `${hhmm(t.sunset)} – ${hhmm(t.blueEnd)}`, 'blue'));
    if (st.facing == null) { facadeOut.textContent = 'Dış cephe çekimi için cephenin baktığı yönü seç, güneşin cepheye vurduğu saatleri göstereyim.'; return t; }
    const w = facadeWindows(day, L.lat, L.lon, st.facing);
    const name = FACINGS.find(f => f[1] === st.facing)?.[0] || '';
    facadeOut.textContent = w.length
      ? `${name[0].toLocaleUpperCase('tr')}${name.slice(1)} cephe güneşi şu saatlerde alıyor: ${w.map(x => `${hhmm(x.from)}–${hhmm(x.to)}`).join(', ')}. Cepheyi bu aralıkta çek.`
      : `${name} cephe bu gün doğrudan güneş almıyor. Bulutlu günde veya akşam mavi saatte ışıklar yanıkken çekmek daha iyi sonuç verir.`;
    return t;
  }
  function drawList() {
    const done = new Set(st.state.done || []);
    const pr = progress(list, st.state);
    head.replaceChildren(h('b', {}, `${pr.done} / ${pr.total} çekildi`), h('div', { class: 'bar' }, h('i', { style: { width: pr.pct + '%' } })));
    const item = s => h('label', { class: 'shot-item' + (done.has(s.id) ? ' done' : ''), id: 'shot-' + s.id },
      h('input', { type: 'checkbox', checked: done.has(s.id), onchange: () => { st.state = toggleShot(st.state, s.id); saveState(); drawList(); } }),
      h('span', { class: 'grow' }, h('b', {}, s.title), s.tip ? h('small', {}, s.tip) : null,
        h('span', { class: 'shot-tags' }, s.light !== 'any' ? h('em', { class: 'l-' + s.light }, LIGHTS[s.light]) : null, h('em', {}, FRAMES[s.frame] || ''))),
      s.custom ? btn('', () => { st.state = removeCustom(st.state, s.id); saveState(); drawList(); }, { icon: 'trash', cls: 'icon sm ghost', title: 'Sil' }) : null);
    listBox.replaceChildren(...list.shots.map(item), ...(st.state.custom || []).map(item));
  }
  async function load() {
    client = st.clientId ? await getClient(st.clientId).catch(() => null) : null;
    if (client?.office?.il && !st.useGeo) { st.place = { il: client.office.il, ilce: client.office.ilce || '' }; picker.set(st.place.il, st.place.ilce); }
    list = shotList(client);
    st.state = (await kv.get(stateKey(st.clientId, st.date)).catch(() => null)) || {};
    noteI.value = st.state.note || '';
    tipsBox.replaceChildren(...list.tips.map(t => h('li', {}, t)));
    tradeInfo.textContent = client ? `${client.name} · ${list.label} için liste` : `${list.label} için genel liste (müşteri seçersen mesleğine göre değişir)`;
    drawSun(); drawList();
  }
  const tradeInfo = h('div', { class: 'tiny', id: 'shot-trade' });
  const cSel = h('select', { class: 'inp', id: 'shot-client', onchange: () => { st.clientId = cSel.value || null; savePrefs(); load(); } },
    h('option', { value: '' }, 'Müşteri seç (isteğe bağlı)'), clients.map(c => h('option', { value: c.id, selected: st.clientId === c.id }, c.name)));
  const dI = h('input', { class: 'inp', type: 'date', id: 'shot-date', value: st.date, onchange: () => { if (dI.value) { st.date = dI.value; load(); } } });
  const picker = placePicker({ il: st.place?.il, ilce: st.place?.ilce, idPrefix: 'shot-place', onChange: v => { st.place = v.il ? v : null; st.useGeo = false; savePrefs(); drawSun(); } });
  const placeInfo = h('div', { class: 'tiny', id: 'shot-place-info' });
  const geoBtn = btn('Konumumu kullan', () => {
    if (!navigator.geolocation) return toast('Bu cihaz konum vermiyor; listeden il ve ilçe seç');
    navigator.geolocation.getCurrentPosition(p => {
      st.geo = { lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3), name: 'Konumum' };
      st.useGeo = true; savePrefs();
      drawSun(); toast('Saatler bulunduğun yere göre hesaplandı', { kind: 'ok' });
    }, () => toast('Konum alınamadı; listeden il ve ilçe seçebilirsin'), { timeout: 10000, maximumAge: 3600000 });
  }, { icon: 'pin', cls: 'sm ghost', id: 'shot-geo' });
  const faceSel = h('select', { class: 'inp', id: 'shot-facing', onchange: () => { st.facing = faceSel.value === '' ? null : +faceSel.value; savePrefs(); drawSun(); } },
    h('option', { value: '' }, 'Cephe yönü (dış çekim için)'), FACINGS.map(([n, d]) => h('option', { value: d, selected: st.facing === d }, n[0].toLocaleUpperCase('tr') + n.slice(1))));
  const addI = h('input', { class: 'inp', id: 'shot-add', placeholder: 'Listeye kendi çekimini ekle', onkeydown: e => { if (e.key === 'Enter') add(); } });
  const add = () => { const before = (st.state.custom || []).length; st.state = addCustom(st.state, addI.value); if ((st.state.custom || []).length > before) { addI.value = ''; saveState(); drawList(); } };
  const noteI = h('textarea', { class: 'inp', id: 'shot-note', rows: 2, placeholder: 'Saha notu (anahtar kimde, kapı kodu yerine "emlakçıda" gibi kısa not)', onchange: () => { st.state = { ...st.state, note: noteI.value }; saveState(); } });

  async function copy() {
    const L = loc(), day = new Date(...st.date.split('-').map((v, i) => (i === 1 ? +v - 1 : +v)));
    const txt = shotText(list, st.state, { client: client?.name || '', date: fmtDay(st.date), sun: L ? `${L.name}: ${sunSummary(sunTimes(day, L.lat, L.lon))}` : '' });
    try { await navigator.clipboard.writeText(txt); toast('Çekim listesi kopyalandı', { kind: 'ok' }); }
    catch { if (navigator.share) navigator.share({ text: txt }).catch(() => {}); else toast('Kopyalanamadı'); }
    return txt;
  }
  async function toCalendar() {
    const L = loc(), day = new Date(...st.date.split('-').map((v, i) => (i === 1 ? +v - 1 : +v)));
    const t = L ? sunTimes(day, L.lat, L.lon) : null;
    const time = t && hhmm(t.goldenEveningStart) !== '—' ? hhmm(new Date(t.goldenEveningStart.getTime() - 30 * 60000)) : '10:00';
    const p = await savePost({ date: st.date, time, clientId: st.clientId, title: `Çekim günü${client ? ': ' + client.name : ''}`, status: 'plan', caption: shotText(list, st.state, { client: client?.name || '', date: fmtDay(st.date) }) });
    toast(`Takvime eklendi: ${fmtDay(st.date)} ${time}`, { kind: 'ok' });
    return p;
  }

  sheet({
    title: 'Çekim yardımcısı', full: true, cls: 'shot-sheet',
    body: h('div', { class: 'col', id: 'shot-edit' },
      h('div', { class: 'grid2' }, cSel, dI), tradeInfo,
      h('h4', {}, 'Işık saatleri'),
      picker.el, h('div', { class: 'grid2' }, faceSel, geoBtn), placeInfo,
      sunBox, facadeOut,
      h('h4', {}, 'Çekim listesi'), head, listBox,
      h('div', { class: 'row' }, addI, btn('Ekle', add, { icon: 'plus', cls: 'sm', id: 'shot-add-btn' })),
      noteI,
      h('div', { class: 'grid2' }, btn('Listeyi kopyala', copy, { icon: 'clipboard', id: 'shot-copy' }), btn('Takvime çekim günü ekle', toCalendar, { icon: 'clock', id: 'shot-cal' })),
      h('h4', {}, 'İpuçları'), tipsBox,
      h('div', { class: 'tiny' }, 'İşaretlediklerin her dokunuşta kaydedilir; internet yokken de çalışır. Saatler cihazında hesaplanır.')),
  });
  await load();
  return { get list() { return list; }, get state() { return st.state; }, copy, toCalendar, drawSun };
}
