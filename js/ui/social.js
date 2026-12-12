// "Sosyal medya" ekleme ekranı: Instagram, TikTok, YouTube, WhatsApp… ikonları
// sade, daire içinde, yuvarlak kare ya da çerçeveli; marka rengi, beyaz, siyah veya müşteri rengi.
// Altta "Bizi takip edin" satırı: seçilen platformların ikonları + müşteri kartındaki kullanıcı adı.
import { h, toast, sheet, segmented, btn, field } from './dom.js';
import { SOCIAL_ICONS, SOCIAL_GROUPS } from '../core/socialicons.js';
import { SOCIAL_STYLES, SOCIAL_COLORS, socialIconLayers, followRowLayers, handleFor, socialColor, nextIconSpot } from '../core/social.js';
import { addLayer } from '../core/doc.js';
import { getClient, DEFAULT_COLORS } from '../core/clients.js';
import { ensureFont, nearestWeight } from './fonts.js';
import { clientFonts } from './tplhooks.js';
import { invalidateTextCache, textLayout } from '../core/render.js';
import { kv } from '../core/store.js';

export function socialThumb(ic, color, size = 34) {
  const s = h('span', { class: 'soc-thumb', 'aria-hidden': 'true' });
  s.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}"><path d="${ic.d}" fill="${color}"/></svg>`;
  return s;
}

const FOLLOW_DEFAULT = ['instagram', 'facebook', 'tiktok', 'youtube', 'whatsapp'];

export async function openSocial(ed) {
  const doc = ed.doc;
  const client = doc.clientId ? await getClient(doc.clientId).catch(() => null) : null;
  const clientColor = client?.colors?.primary || DEFAULT_COLORS.primary;
  const prefs = { group: 'sosyal', style: 'plain', color: 'brand', gradient: true, ...((await kv.get('socialPrefs').catch(() => null)) || {}) };
  const save = () => kv.set('socialPrefs', prefs).catch(() => {});
  const m = Math.min(doc.w, doc.h);
  let s;
  const grid = h('div', { class: 'icon-grid soc-grid', id: 'soc-grid' });
  const groupSeg = h('div', { class: 'chips', id: 'soc-groups' });
  const drawGrid = () => {
    if (!SOCIAL_GROUPS.some(g => g.id === prefs.group)) prefs.group = 'sosyal';
    groupSeg.replaceChildren(...SOCIAL_GROUPS.map(g => h('button', { type: 'button', class: 'chip' + (g.id === prefs.group ? ' on' : ''), id: 'soc-g-' + g.id, onclick: () => { prefs.group = g.id; save(); drawGrid(); } }, g.label)));
    grid.replaceChildren(...SOCIAL_ICONS.filter(i => i.g === prefs.group).map(ic => {
      const col = socialColor(ic, prefs.color, clientColor);
      const cell = h('button', { type: 'button', class: 'icon-cell soc-cell' + (prefs.color === 'white' ? ' dark' : ''), id: 'soc-' + ic.id, title: ic.label, onclick: () => add(ic) }, socialThumb(ic, col), h('small', {}, ic.label));
      return cell;
    }));
  };
  const add = ic => {
    const S = m * 0.12;
    const ls = socialIconLayers(doc, ic, { style: prefs.style, color: prefs.color, clientColor, gradient: prefs.gradient, size: S, ...nextIconSpot(doc, S) });
    for (const L of ls) addLayer(doc, L);
    ed.select(ls[ls.length - 1].id); ed.commit();
    s.close();
    toast(`${ic.label} eklendi`, { ms: 1400 });
  };

  // Takip satırı
  const chosen = new Set((prefs.follow && prefs.follow.length ? prefs.follow : FOLLOW_DEFAULT).filter(id => SOCIAL_ICONS.some(i => i.id === id)));
  const followChips = h('div', { class: 'chips wrap', id: 'soc-follow' });
  const firstHandle = () => { for (const id of chosen) { const v = handleFor(id, client); if (v) return v; } return ''; };
  const txt = h('input', { class: 'inp', id: 'soc-follow-text', value: firstHandle() || (client?.name ? client.name : ''), placeholder: '@kullaniciadi' });
  let touched = false; txt.addEventListener('input', () => { touched = true; });
  const drawFollow = () => followChips.replaceChildren(...SOCIAL_ICONS.filter(i => i.g === 'sosyal' || i.g === 'mesaj' || ['googlemaps', 'google'].includes(i.id)).slice(0, 18).map(ic => h('button', { type: 'button', class: 'chip' + (chosen.has(ic.id) ? ' on' : ''), id: 'soc-f-' + ic.id, onclick: () => { chosen.has(ic.id) ? chosen.delete(ic.id) : chosen.add(ic.id); prefs.follow = [...chosen]; save(); if (!touched) txt.value = firstHandle() || txt.value; drawFollow(); } }, socialThumb(ic, ic.hex, 16), ' ', ic.label)));
  const addRow = async () => {
    if (!chosen.size) return toast('En az bir platform seç', { kind: 'bad' });
    const fonts = client ? await clientFonts(client).catch(() => null) : null;
    const font = fonts?.body || 'Inter', w = nearestWeight(font, 600);
    await ensureFont(font, w).catch(() => {}); invalidateTextCache();
    const light = doc.layers.some(l => l.type === 'image' && l.assetId) || (doc.bg?.color && parseInt(doc.bg.color.slice(1), 16) < 0x777777) ? '#ffffff' : '#16181d';
    const ls = followRowLayers(doc, [...chosen], { text: txt.value, style: prefs.style === 'plain' ? 'circle' : prefs.style, color: prefs.color, clientColor, textColor: light, font, weight: w, size: m * 0.07 });
    const T = ls.find(l => l.type === 'text');
    if (T) {
      { const nat = textLayout({ ...T, w: 1e7 }); T.w = Math.ceil(Math.max(T.size * 0.6, ...nat.lines.map(l => l.width)) + T.size * 0.12); T.h = Math.max(textLayout(T).height, T.size * 0.5); }
      // satırı yazının gerçek genişliğine göre ortala
      const icons = ls.filter(l => l !== T), S = icons[0].w, gap = Math.round(S * 0.28);
      const n = new Set(icons.map(l => l.x)).size, iw = n * S + (n - 1) * gap, total = iw + gap * 1.4 + T.w, left = doc.w / 2 - total / 2;
      const xs = [...new Set(icons.map(l => l.x))].sort((a, b) => a - b);
      for (const L of icons) L.x = left + S / 2 + xs.indexOf(L.x) * (S + gap);
      T.x = left + iw + gap * 1.4 + T.w / 2;
    }
    for (const L of ls) addLayer(doc, L);
    ed.select((T || ls[0]).id); ed.commit();
    s.close();
    toast('Takip satırı eklendi. Tek parça taşınır', { ms: 1600 });
  };

  const body = h('div', { class: 'col', id: 'soc-sheet' },
    groupSeg,
    segmented(SOCIAL_STYLES.map(x => ({ value: x.id, label: x.label })), prefs.style, v => { prefs.style = v; save(); drawGrid(); }, { cls: 'full' }),
    segmented(SOCIAL_COLORS.map(x => ({ value: x.id, label: x.label })), prefs.color, v => { prefs.color = v; save(); drawGrid(); }, { cls: 'full' }),
    grid,
    h('h4', {}, 'Bizi takip edin satırı'),
    followChips,
    field('Yazı', txt),
    btn('Satırı ekle', addRow, { icon: 'plus', cls: 'primary block', id: 'soc-follow-add' }),
    h('p', { class: 'tiny' }, `${SOCIAL_ICONS.length} marka ikonu (Simple Icons, CC0). Logolar markalarına aittir: oranını bozmadan, kendi renginde ya da tek renk kullan.`));
  s = sheet({ title: 'Sosyal medya ikonları', cls: 'ed-sheet', body });
  drawGrid(); drawFollow();
  return s;
}
