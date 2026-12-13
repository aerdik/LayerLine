// Tarz satırı: şablonun tek dokunuşla farklı görünümleri (ton, renk sırası, font seti, aynala, köşe).
// Şablon seçerken ve editördeki Marka panelinde aynı satır kullanılır.
import { h, btn } from './dom.js';
import { LOOK_TONES, CORNERS, EMPTY_LOOK, nextRot, isPlain } from '../core/tpllook.js';
import { FONT_PAIRS } from '../core/fontpairs.js';

export const ROT_LABELS = ['Renk sırası: özgün', 'Renk sırası: 2', 'Renk sırası: 3'];

// Karıştır: rastgele ama okunur bir tarz (aynı sonucu iki kez üst üste vermez)
export function randomLook(prev = EMPTY_LOOK, rnd = Math.random, { canMirror = true } = {}) {
  const pick = a => a[Math.floor(rnd() * a.length)];
  for (let i = 0; i < 6; i++) {
    const l = {
      tone: pick(LOOK_TONES).id,
      rot: Math.floor(rnd() * 3),
      pair: rnd() < 0.6 ? pick(FONT_PAIRS).id : '',
      mirror: canMirror ? rnd() < 0.35 : false,
      corner: pick(CORNERS).id,
    };
    if (isPlain(l)) continue;
    if (JSON.stringify(l) !== JSON.stringify({ ...EMPTY_LOOK, ...prev })) return l;
  }
  return { ...EMPTY_LOOK, tone: 'koyu' };
}

// look: değiştirilebilir nesne; onChange(look, neDeğişti) — neDeğişti: 'tone'|'rot'|'pair'|'mirror'|'corner'|'all'
export function lookRow(look, onChange, { canMirror = true, idPrefix = 'look' } = {}) {
  const L = { ...EMPTY_LOOK, ...(look || {}) };
  const wrap = h('div', { class: 'col look-row', id: idPrefix + '-row' });
  const set = (patch, what) => { Object.assign(L, patch); sync(); onChange({ ...L }, what); };

  const tones = h('div', { class: 'chips', id: idPrefix + '-tones', role: 'radiogroup', 'aria-label': 'Ton' });
  const rotB = btn(ROT_LABELS[L.rot], () => set({ rot: nextRot(L.rot) }, 'rot'), { icon: 'palette', cls: 'sm', id: idPrefix + '-rot' });
  const pairSel = h('select', { class: 'inp', id: idPrefix + '-pair', 'aria-label': 'Font seti', onchange: () => set({ pair: pairSel.value }, 'pair') },
    h('option', { value: '' }, 'Fontlar: şablondaki gibi'), FONT_PAIRS.map(p => h('option', { value: p.id }, `${p.name} · ${p.note}`)));
  const cornerSel = h('select', { class: 'inp', id: idPrefix + '-corner', 'aria-label': 'Köşeler', onchange: () => set({ corner: cornerSel.value }, 'corner') },
    CORNERS.map(c => h('option', { value: c.id }, 'Köşeler: ' + c.label.toLowerCase())));
  const mirB = canMirror ? btn('Aynala', () => set({ mirror: !L.mirror }, 'mirror'), { icon: 'fliph', cls: 'sm', id: idPrefix + '-mirror' }) : null;
  const mixB = btn('Karıştır', () => set(randomLook(L, Math.random, { canMirror }), 'all'), { icon: 'sparkle', cls: 'sm', id: idPrefix + '-mix' });
  const resetB = btn('Sıfırla', () => set({ ...EMPTY_LOOK }, 'all'), { cls: 'sm ghost', id: idPrefix + '-reset' });

  function sync() {
    tones.replaceChildren(...LOOK_TONES.map(t => h('button', { type: 'button', class: 'chip' + (L.tone === t.id ? ' on' : ''), role: 'radio', 'aria-checked': String(L.tone === t.id),
      id: `${idPrefix}-tone-${t.id || 'none'}`, onclick: () => set({ tone: t.id }, 'tone') }, t.label)));
    const lab = rotB.querySelector('span') || rotB; lab.textContent = ROT_LABELS[L.rot];
    pairSel.value = L.pair; cornerSel.value = L.corner;
    if (mirB) mirB.classList.toggle('on', L.mirror);
    resetB.disabled = isPlain(L);
  }
  wrap.append(tones, h('div', { class: 'btnrow' }, rotB, mirB, mixB, resetB), h('div', { class: 'row look-sels' }, pairSel, cornerSel));
  sync();
  return wrap;
}
