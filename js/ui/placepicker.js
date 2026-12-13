// İl › ilçe seçici: 81 il, 973 ilçe. Üstte arama ("turg" yazınca Turgutlu, Manisa), altta iki açılır liste.
// Hiçbir il varsayılan gelmez; değer { il, ilce } (ad olarak) tutulur.
import { h } from './dom.js';
import { PROVINCES, provinceByName, searchPlaces, placeLabel } from '../core/places.js';

export function placePicker({ il = '', ilce = '', onChange, idPrefix = 'place', compact = false } = {}) {
  let cur = { il: provinceByName(il)?.name || '', ilce: ilce || '' };
  const ilSel = h('select', { class: 'inp', id: idPrefix + '-il', 'aria-label': 'İl', onchange: () => { cur = { il: ilSel.value, ilce: '' }; fillIlce(); emit(); } },
    h('option', { value: '' }, 'İl seç'), PROVINCES.slice().sort((a, b) => a.name.localeCompare(b.name, 'tr')).map(p => h('option', { value: p.name }, p.name)));
  const ilceSel = h('select', { class: 'inp', id: idPrefix + '-ilce', 'aria-label': 'İlçe', onchange: () => { cur = { ...cur, ilce: ilceSel.value }; emit(); } });
  const res = h('div', { class: 'place-res', id: idPrefix + '-res' });
  const q = h('input', { class: 'inp', id: idPrefix + '-q', type: 'search', placeholder: 'İl veya ilçe ara (ör. Kadıköy)', autocomplete: 'off', oninput: () => drawRes() });
  function fillIlce() {
    const p = provinceByName(cur.il);
    ilceSel.replaceChildren(h('option', { value: '' }, p ? 'İlçe seç (isteğe bağlı)' : 'Önce il seç'), ...(p ? p.districts.map(d => h('option', { value: d }, d)) : []));
    ilceSel.disabled = !p; ilSel.value = cur.il; ilceSel.value = p && p.districts.includes(cur.ilce) ? cur.ilce : '';
    if (!ilceSel.value) cur.ilce = '';
  }
  function drawRes() {
    const list = searchPlaces(q.value, 8);
    res.replaceChildren(...list.map(r => h('button', { type: 'button', class: 'chip', onclick: () => { set(r.province.name, r.district || ''); q.value = ''; res.replaceChildren(); emit(); } }, placeLabel(r.province, r.district))));
    if (q.value.trim() && !list.length) res.replaceChildren(h('span', { class: 'tiny' }, 'Bulunamadı'));
  }
  const emit = () => onChange?.({ ...cur });
  function set(il2, ilce2) { cur = { il: provinceByName(il2)?.name || '', ilce: ilce2 || '' }; fillIlce(); }
  fillIlce();
  const el = h('div', { class: 'place-pick' + (compact ? ' compact' : ''), id: idPrefix }, q, res, h('div', { class: 'grid2' }, ilSel, ilceSel));
  return { el, get value() { return { ...cur }; }, set, get label() { return placeLabel(provinceByName(cur.il), cur.ilce); } };
}
