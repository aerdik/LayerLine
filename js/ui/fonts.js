// Font kütüphanesi: uygulamayla gelen 150 civarı font + kendi yüklediğin fontlar. İnternetsiz çalışır.
import { kv, store } from '../core/store.js';
import { uid } from '../core/util.js';

export const CATEGORIES = [
  { id: 'sade', label: 'Sade' }, { id: 'tirnakli', label: 'Tırnaklı' }, { id: 'dar', label: 'Dar başlık' },
  { id: 'el', label: 'El yazısı' }, { id: 'gosterisli', label: 'Gösterişli' }, { id: 'yuvarlak', label: 'Yuvarlak' },
  { id: 'kalin', label: 'Kalın blok' }, { id: 'teknik', label: 'Teknik' }, { id: 'benim', label: 'Benim fontlarım' },
];

export const fontState = { list: [], byFamily: new Map(), ready: false, listeners: new Set() };
const loaded = new Set();

export async function initFonts(base = 'fonts/') {
  try {
    const res = await fetch(base + 'fonts.json');
    const list = await res.json();
    for (const f of list) {
      f.weights = [];
      for (const face of f.faces) {
        const ff = new FontFace(f.family, `url(${base}${face.file}) format("woff2")`, { weight: String(face.weight), style: 'normal', display: 'swap' });
        document.fonts.add(ff);
        if (String(face.weight).includes(' ')) { const [a, b] = String(face.weight).split(' ').map(Number); f.weights.push(...[100, 200, 300, 400, 500, 600, 700, 800, 900].filter(w => w >= a && w <= b)); }
        else f.weights.push(Number(face.weight));
      }
      f.weights = [...new Set(f.weights)].sort((a, b) => a - b);
      fontState.byFamily.set(f.family, f);
    }
    fontState.list = list;
  } catch (e) { console.warn('Font listesi yüklenemedi', e); }
  await loadCustomFonts();
  fontState.ready = true;
}

// Diğer cihazdan eşitlenen fontlar da buradan eklenir (zaten yüklüler atlanır)
export async function loadCustomFonts() {
  const custom = (await kv.get('customFonts').catch(() => null)) || [];
  for (const c of custom) {
    if (fontState.byFamily.has(c.family)) continue;
    try {
      const rec = await store.get('assets', c.assetId);
      if (!rec) continue;
      const buf = await rec.blob.arrayBuffer();
      const ff = new FontFace(c.family, buf, { weight: '100 900' });
      await ff.load(); document.fonts.add(ff);
      const f = { family: c.family, cat: 'benim', faces: [], weights: [400, 700], license: 'Kendi yüklediğin font', custom: true };
      fontState.list.push(f); fontState.byFamily.set(f.family, f);
    } catch (e) { console.warn('Font yüklenemedi', c.family, e); }
  }
}

export async function addCustomFont(file) {
  const buf = await file.arrayBuffer();
  let family = file.name.replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[-_]+/g, ' ').trim() || 'Benim fontum';
  if (fontState.byFamily.has(family)) family += ' ' + Math.floor(Math.random() * 90 + 10);
  const ff = new FontFace(family, buf, { weight: '100 900' });
  await ff.load(); // bozuk dosyada hata fırlatır
  document.fonts.add(ff);
  const assetId = uid('font');
  await store.put('assets', { id: assetId, blob: new Blob([buf], { type: file.type || 'font/ttf' }), kind: 'font', name: file.name, createdAt: Date.now() });
  const custom = (await kv.get('customFonts')) || [];
  custom.push({ family, assetId }); await kv.set('customFonts', custom);
  const pinned = (await kv.get('pinnedAssets')) || []; pinned.push(assetId); await kv.set('pinnedAssets', pinned);
  const f = { family, cat: 'benim', faces: [], weights: [400, 700], license: 'Kendi yüklediğin font', custom: true, turkishOk: turkishCheck(family) };
  fontState.list.push(f); fontState.byFamily.set(family, f);
  return f;
}

// Türkçe karakter testi: font ğ ş ı İ çiziyor mu? (yedek fonta düşüyorsa genişlik aynı çıkar)
export function turkishCheck(family) {
  const c = document.createElement('canvas').getContext('2d');
  const probe = (txt, fb) => { c.font = `40px "${family}", ${fb}`; return c.measureText(txt).width; };
  return ['ğ', 'ş', 'ı', 'İ', 'Ş', 'Ğ'].every(ch => probe(ch, 'monospace') === probe(ch, 'serif') || Math.abs(probe(ch, 'monospace') - probe(ch, 'serif')) < 0.01);
}

export async function ensureFont(family, weight = 400, italic = false) {
  const key = `${family}|${weight}|${italic}`;
  if (loaded.has(key)) return false;
  try { await document.fonts.load(`${italic ? 'italic ' : ''}${weight} 32px "${family}"`, 'ğşıİçöüAa'); } catch {}
  loaded.add(key);
  return true;
}
export async function ensureDocFonts(doc) {
  const jobs = doc.layers.filter(l => l.type === 'text').map(l => ensureFont(l.font, l.weight, l.italic));
  const r = await Promise.all(jobs);
  return r.some(Boolean);
}
export function nearestWeight(family, w) {
  const f = fontState.byFamily.get(family);
  if (!f || !f.weights.length) return w;
  return f.weights.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a));
}

export async function getFavorites() { return (await kv.get('fontFav').catch(() => null)) || []; }
export async function toggleFavorite(family) {
  const f = await getFavorites(); const i = f.indexOf(family);
  if (i >= 0) f.splice(i, 1); else f.unshift(family);
  await kv.set('fontFav', f); return f;
}
export async function getRecent() { return (await kv.get('fontRecent').catch(() => null)) || []; }
export async function pushRecent(family) {
  const r = (await getRecent()).filter(x => x !== family); r.unshift(family); await kv.set('fontRecent', r.slice(0, 12));
}

// Başlık + metin için uyumlu ikililer
export const PAIRS = [
  ['Playfair Display', 'Inter'], ['Montserrat', 'Lora'], ['Bebas Neue', 'Montserrat'], ['Cormorant Garamond', 'Manrope'],
  ['Oswald', 'Work Sans'], ['DM Serif Display', 'DM Sans'], ['Great Vibes', 'Poppins'], ['Anton', 'Rubik'],
  ['Fraunces', 'Figtree'], ['Space Grotesk', 'Inter'], ['Syne', 'Outfit'], ['Abril Fatface', 'Nunito'],
];
