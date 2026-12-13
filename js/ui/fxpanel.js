// Katman efektleri paneli: hazır setler, efekt ekleme, her efektin ayarları, kendi setini kaydetme.
import { h, btn, iconBtn, toast, promptBox, sheet, slider, toggle, colorField, icon } from './dom.js';
import { FX, FX_SETS, makeFx, fxFromSet } from '../core/effects.js';
import { store } from '../core/store.js';
import { uid, clone } from '../core/util.js';
import { openGlass, glassExtras } from './glasspanel.js';

const SW = ['#000000', '#ffffff', '#1d1d1f', '#3cf2ff', '#ffcc00', '#ff5d8f', '#c8102e', '#012169'];

export async function listFxSets() { return (await store.all('presets').catch(() => [])).filter(p => p.kind === 'fx').sort((a, b) => b.createdAt - a.createdAt); }
export async function saveFxSet(name, effects) {
  const p = { id: uid('fxs'), kind: 'fx', name, effects: effects.map(({ id, ...e }) => e), createdAt: Date.now() };
  await store.put('presets', p); return p;
}
export const fxClip = { v: null };

// Katmanın efekt listesini değiştir (geri alınabilir)
function setFx(ed, L, list, key) { ed.patch(L.id, { effects: list }, key); }

export function fxSection(ed, L, refresh) {
  const wrap = h('div', { class: 'col fx', id: 'set-effects' });
  const list = () => (ed.doc.layers.find(x => x.id === L.id) || L).effects || [];
  const replace = (arr, key) => { fxSection.justAdded = arr.length > list().length; setFx(ed, L, arr, key); refresh(); fxSection.justAdded = false; };

  wrap.append(h('h4', {}, 'Efektler'));
  // Hazır setler: tek dokunuş
  const sets = h('div', { class: 'chips scroll', id: 'fx-sets' }, FX_SETS.map(s =>
    h('button', { type: 'button', class: 'chip', 'data-set': s.id, onclick: () => { replace([...list(), ...fxFromSet(s.id)]); toast(`${s.label} eklendi`); } }, s.label)));
  wrap.append(sets);
  listFxSets().then(own => { for (const s of own) sets.append(h('button', { type: 'button', class: 'chip own', onclick: () => { replace([...list(), ...s.effects.map(e => ({ ...clone(e), id: uid('fx') }))]); toast(`${s.name} eklendi`); } }, icon('star', 'small'), s.name)); });

  const items = list();
  if (!items.length) wrap.append(h('div', { class: 'hint' }, 'Gölge, yansıma, parlama ya da kontur eklemek için bir set seç veya “Efekt ekle”ye dokun. Arka planı kaldırılmış ürün ve arabalarda zemin gölgesi en doğal sonucu verir.'));
  items.forEach((e, i) => {
    const d = FX[e.type]; if (!d) return;
    const upd = (p, liveOnly) => {
      const arr = list().map(x => x.id === e.id ? { ...x, ...p } : x);
      if (liveOnly) ed.livePatch(L.id, { effects: arr }); else setFx(ed, L, arr, 'fx' + e.id);
    };
    const body = h('div', { class: 'col' },
      ...d.params.map(([k, lbl, mn, mx, unit]) => slider({ label: lbl, value: e[k], min: mn, max: mx, unit: unit === '%' || unit === '°' ? unit : unit === 'px' ? ' px' : '', onInput: v => upd({ [k]: v }, true), onChange: v => upd({ [k]: v }) })),
      ...d.colors.map(ck => colorField(d.colorLabels?.[ck] || (ck === 'color2' ? 'İkinci kontur rengi' : 'Renk'), e[ck], v => upd({ [ck]: v }, true), v => upd({ [ck]: v }), { swatches: SW })),
      h('div', { class: 'btnrow' },
        btn('Kaldır', () => replace(list().filter(x => x.id !== e.id)), { icon: 'trash', cls: 'sm ghost' }),
        i > 0 ? btn('Yukarı', () => { const a = list().slice(); [a[i - 1], a[i]] = [a[i], a[i - 1]]; replace(a); }, { icon: 'up', cls: 'sm ghost' }) : null));
    body.prepend(toggle('Açık', e.on !== false, v => { upd({ on: v }); refresh(); }));
    if (d.group === 'glass') body.firstChild.after(glassExtras(ed, L, e, refresh)); // cam ve ışık: ön ayarlar
    wrap.append(h('details', { class: 'dv-sec fx-item', 'data-type': e.type, open: i === items.length - 1 && !!fxSection.justAdded }, h('summary', {}, d.label + (e.on === false ? ' (kapalı)' : '')), body));
  });

  wrap.append(h('div', { class: 'btnrow' },
    btn('Efekt ekle', () => openAdd(ed, L, list, replace), { icon: 'plus', cls: 'sm', id: 'fx-add' }),
    btn('Cam ve ışık', () => openGlass(ed), { icon: 'sparkle', cls: 'sm', id: 'fx-glass' }),
    items.length ? btn('Kopyala', () => { fxClip.v = clone(items); toast('Efektler kopyalandı. Başka bir katmanda “Yapıştır”a dokun.'); }, { icon: 'copy', cls: 'sm ghost', id: 'fx-copy' }) : null,
    fxClip.v ? btn('Yapıştır', () => replace([...list(), ...fxClip.v.map(e => ({ ...clone(e), id: uid('fx') }))]), { cls: 'sm ghost', id: 'fx-paste' }) : null,
    items.length ? btn('Seti kaydet', async () => { const n = await promptBox('Efekt setinin adı', 'Benim gölgem'); if (!n) return; await saveFxSet(n.slice(0, 40), items); toast('Kaydedildi. Hazır setlerin sonunda görünür.'); refresh(); }, { icon: 'star', cls: 'sm ghost', id: 'fx-save' }) : null,
    items.length ? btn('Hepsini kaldır', () => replace([]), { cls: 'sm ghost' }) : null));
  return wrap;
}

function openAdd(ed, L, list, replace) {
  const s = sheet({ title: 'Efekt ekle', body: h('div', { class: 'col' },
    btn('Cam ve ışık efektleri (sıvı cam, neon, buzlu cam…)', () => { s.close(); openGlass(ed); }, { icon: 'sparkle', cls: 'block primary', id: 'fx-add-glass' }),
    Object.entries(FX).filter(([, d]) => d.group !== 'glass').map(([t, d]) => btn(d.label, () => { s.close(); replace([...list(), makeFx(t)]); }, { cls: 'block', id: 'fx-add-' + t })),
    h('div', { class: 'hint' }, 'Bütün efektler sonradan ayarlanabilir ve kapatılabilir; fotoğrafın kendisi değişmez.')) });
}
