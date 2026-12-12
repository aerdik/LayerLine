// Şablon motorunun tarayıcıdaki yardımcıları: yazı ölçme, font kalınlığı, müşteri fontlarını yükleme.
import { textLayout, invalidateTextCache } from '../core/render.js';
import { nearestWeight, ensureFont } from './fonts.js';
import { sectorOf } from '../core/clients.js';

export const hooks = { layout: L => textLayout(L), weight: (f, w) => nearestWeight(f, w) };

export async function clientFonts(client) {
  const f = { ...sectorOf(client?.sector || 'genel').fonts, ...(client?.fonts || {}) };
  const res = await Promise.all([ensureFont(f.heading, nearestWeight(f.heading, f.headingW)), ensureFont(f.body, nearestWeight(f.body, f.bodyW)), ensureFont(f.script, nearestWeight(f.script, 400)), ensureFont(f.body, nearestWeight(f.body, 700)), ensureFont('Anton', 400)]); // Anton: kampanya setinin iri başlık fontu
  if (res.some(Boolean)) invalidateTextCache();
  return f;
}
