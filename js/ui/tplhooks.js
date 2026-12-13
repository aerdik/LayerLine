// Şablon motorunun tarayıcıdaki yardımcıları: yazı ölçme, font kalınlığı, müşteri fontlarını yükleme.
import { textLayout, invalidateTextCache } from '../core/render.js';
import { nearestWeight, ensureFont } from './fonts.js';
import { sectorOf } from '../core/clients.js';
import { lookFamilies } from '../core/tpllook.js';
import { TPL_FONTS } from '../core/tplpack1.js';

export const hooks = { layout: L => textLayout(L), weight: (f, w) => nearestWeight(f, w) };

export async function clientFonts(client, look = null) {
  const f = { ...sectorOf(client?.sector || 'genel').fonts, ...(client?.fonts || {}) };
  const res = await Promise.all([ensureFont(f.heading, nearestWeight(f.heading, f.headingW)), ensureFont(f.body, nearestWeight(f.body, f.bodyW)), ensureFont(f.script, nearestWeight(f.script, 400)), ensureFont(f.body, nearestWeight(f.body, 700)), ...TPL_FONTS.map(([fam, w]) => ensureFont(fam, w)), ...lookFamilies(look).map(([fam, w]) => ensureFont(fam, nearestWeight(fam, w)))]); // TPL_FONTS: şablonların sabit fontları (Anton, dergi serifi)
  if (res.some(Boolean)) invalidateTextCache();
  return f;
}
