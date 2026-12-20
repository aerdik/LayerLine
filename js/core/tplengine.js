// Şablon motoru: şablon katmanlarını müşteri kartına ve alan değerlerine bağlar.
// Yazılar "{fiyat}" gibi yer tutucularla, renkler "primary" gibi marka rolleriyle saklanır;
// müşteri değişince ya da alanlar güncellenince her şey yeniden dolar. DOM gerektirmez.
import { frameFit } from './photoframe.js';
import { frameOpaquePeople } from './personframe.js';
import { uid, clamp, clone } from './util.js';
import { hexToRgb, withAlpha, textOn, contrast, pickLogoVariant } from './brand.js';
import { DEFAULT_COLORS, igHandle, webShort, personOf, sectorOf, cutoutOf } from './clients.js';
import { iconById } from './vector.js';
import { lookColors, lookFonts, normalizeLook, mirrorLayers, cornerLayers, guardContrast } from './tpllook.js';
import { matById, buildFitted, fitTplMaterials } from './materials.js';

// ——— Özellik satırı ikonları: şablonda her satırın ikonu seçilebilir; "Otomatik" yazıya bakar ———
export const FEATURE_ICONS = [
  ['Otomatik', ''], ['Ölçü / m²', 'olcu'], ['Oda / yatak', 'yatak'], ['Kat / merdiven', 'merdiven'], ['Banyo', 'banyo'],
  ['Balkon', 'balkon'], ['Havuz', 'havuz'], ['Otopark', 'otopark'], ['Bahçe / ağaç', 'agac'], ['Güvenlik', 'kalkan'],
  ['Asansör / bina', 'bina'], ['Ev', 'ev'], ['Villa', 'villa'], ['Arsa', 'arsa'], ['Konum', 'konum'], ['Anahtar', 'anahtar'],
  ['Onay işareti', 'onay'], ['Yıldız', 'yildiz'], ['Telefon', 'ahize'], ['Web', 'kure'],
  ['Araba', 'araba'], ['Model yılı / takvim', 'takvim'], ['Km / gösterge', 'gosterge'], ['Yakıt', 'pompa'], ['Vites', 'vites'],
  ['Servis / dişli', 'disli'], ['Usta aleti', 'anahtar-alet'], ['Saat', 'saat'], ['Paket / kurye', 'kurye'], ['Fiyat etiketi', 'etiket'],
  ['Çatal bıçak', 'catal-bicak'], ['Kahve', 'kahve'], ['Şef', 'sef'], ['Yaprak / doğal', 'yaprak'], ['Kalp', 'kalp'],
  ['Askı / giyim', 'aski'], ['Makas', 'makas'], ['Çanta', 'canta'], ['Elmas', 'elmas'],
];
export const ICON_CHOICES = FEATURE_ICONS.map(x => x[0]);
const AUTO_ICON = [
  [/m²|m2\b|metrekare|dönüm|metre/, 'olcu'], [/\bkm\b|kilometre/, 'gosterge'], [/benzin|dizel|lpg|hibrit|hybrid|elektrikli|yakıt/, 'pompa'],
  [/otomatik vites|otomatik$|^otomatik|manuel|vites|dsg|cvt/, 'vites'], [/model\b|model yılı|^(19|20)\d\d$/, 'takvim'],
  [/\d\s*\+\s*\d|oda|yatak|stüdyo/, 'yatak'], [/kat\b|katı|dubleks|tripleks/, 'merdiven'],
  [/banyo|ebeveyn|wc|duş/, 'banyo'], [/balkon|teras/, 'balkon'], [/havuz|deniz|göl/, 'havuz'], [/otopark|garaj/, 'otopark'],
  [/bahçe|peyzaj|yeşil|ağaç|zeytin|bağ/, 'agac'], [/güvenlik|kamera|site/, 'kalkan'], [/asansör|bina|yaşında|sıfır/, 'bina'],
  [/arsa|tarla|imar|parsel|ada\b/, 'arsa'], [/mah|cadde|merkez|yakın|dakika|konum|yol/, 'konum'], [/anahtar|teslim/, 'anahtar'],
  [/doğalgaz|kombi|ısıtma|klima|yerden/, 'yildiz'],
  [/tramer|ekspertiz|boyasız|hatasız|garanti/, 'kalkan'], [/paket|kurye|teslimat|eve servis|sipariş/, 'kurye'], [/bakım|servis|onarım|tamir|yedek parça/, 'disli'],
  [/saat|her gün|açığız|açık\b/, 'saat'], [/indirim|fiyat|uygun|kampanya|%/, 'etiket'],
  [/taze|doğal\b|organik|ev yapımı|katkısız/, 'yaprak'], [/lezzet|ızgara|kebap|yemek|menü|odun/, 'catal-bicak'], [/kahve|çay|tatlı/, 'kahve'],
  [/beden|kumaş|pamuk|keten|sezon|koleksiyon/, 'aski'], [/terzi|tadilat|dikiş/, 'makas'],
];
export function autoIcon(text) {
  const t = String(text || '').toLocaleLowerCase('tr-TR');
  for (const [re, id] of AUTO_ICON) if (re.test(t)) return id;
  return 'onay';
}
function iconFor(choice, text) {
  const hit = FEATURE_ICONS.find(x => x[0] === choice || x[1] === choice);
  return iconById(hit && hit[1] ? hit[1] : autoIcon(text)) || iconById('onay');
}

// ——— Renk belirteçleri ———
// "primary", "dark@0.6" (saydamlık), "on:primary" (zemine göre okunaklı), "secondary^dark"
// (zemin "dark" iken ikinci renk okunuyorsa o, değilse okunaklı renk), "#ff0000".
export function resolveColor(token, colors = DEFAULT_COLORS) {
  if (!token) return '#000000';
  let t = String(token), alpha = null;
  const at = t.lastIndexOf('@');
  if (at > 0) { alpha = parseFloat(t.slice(at + 1)); t = t.slice(0, at); }
  let hex;
  if (t.startsWith('#')) hex = t;
  else if (t.startsWith('on:')) hex = textOn(resolveColor(t.slice(3), colors), colors.dark && contrast(colors.dark, '#ffffff') > 7 ? colors.dark : '#16181d');
  else if (t.includes('^')) {
    const [want, bgTok] = t.split('^');
    const bg = resolveColor(bgTok, colors), c = resolveColor(want, colors);
    hex = contrast(c, bg) >= 2.6 ? c : textOn(bg);
  } else hex = colors[t] || DEFAULT_COLORS[t] || '#000000';
  if (alpha !== null && isFinite(alpha)) return withAlpha(hex, alpha);
  return hex.length > 7 ? hex : hex.toLowerCase();
}

// ——— Yer tutucular ———
export function formatPrice(v, suffix = ' ₺') {
  const s = String(v ?? '').trim();
  if (!s) return '';
  if (/[a-zçğıöşü]/i.test(s.replace(/tl|₺/gi, ''))) return s; // "Fiyat sorunuz", "25.000/ay" vb. olduğu gibi
  const digits = s.replace(/[^\d]/g, '');
  if (!digits) return s;
  return Number(digits).toLocaleString('tr-TR') + suffix;
}
function bullets(s) { return String(s || '').split('\n').map(x => x.trim()).filter(Boolean).map(x => '•  ' + x.replace(/^[-•*·]\s*/, '')).join('\n'); }
// Menü satırı: "Adana kebap - 250" / "Adana kebap ..... 250 ₺" / "Adana kebap\t250"
// İki sütunlu satır: "Pazartesi: Kuru fasulye" / "Kaput - Orijinal" (ilk ayraçtan bölünür)
export function splitPair(s) {
  return String(s || '').split('\n').map(x => x.trim()).filter(Boolean).map(r => {
    const m = r.match(/^(.*?)\s*(?::|\s[-–—]\s|\t)\s*(.*)$/);
    return m ? [m[1].trim(), m[2].trim()] : [r, ''];
  });
}
export function splitMenu(s) {
  const rows = String(s || '').split('\n').map(x => x.trim()).filter(Boolean);
  return rows.map(r => {
    const m = r.match(/^(.*?)(?:\s*[-–—:\t]+\s*|\s*\.{2,}\s*|\s{2,})([\d.,]+\s*(?:₺|tl|TL)?)\s*$/);
    if (m) return { name: m[1].trim(), price: formatPrice(m[2]) };
    const m2 = r.match(/^(.*\D)\s+([\d.,]+)\s*(?:₺|tl|TL)?$/);
    if (m2) return { name: m2[1].trim(), price: formatPrice(m2[2]) };
    return { name: r, price: '' };
  });
}

export function bindData({ client, fields = {}, defs = [] }) {
  const c = client || null;
  const person = personOf(c, fields.kisi);
  const vals = {};
  for (const d of defs) {
    const v = fields[d.key] ?? '';
    vals[d.key] = d.type === 'price' ? formatPrice(v, d.suffix ?? ' ₺') : String(v);
  }
  for (const [k, v] of Object.entries(fields)) if (!(k in vals) && typeof v === 'string') vals[k] = v;
  const firstSnippet = label => (c?.snippets || []).find(s => s.label && s.label.toLocaleLowerCase('tr') === label && s.text)?.text || '';
  Object.assign(vals, {
    firma: c?.name || '', telefon: c?.office.phone || '', instagram: igHandle(c?.office.instagram), web: webShort(c?.office.web),
    adres: c?.office.address || '', il: c?.office.il || '', ilce: c?.office.ilce || '', yer: clientPlace(c).yer, eposta: c?.office.email || '', saat: c?.office.hours || vals.saat || '', yasal: c?.legal || '', slogan: firstSnippet('slogan'),
    kisi: person?.name || '', 'kisi.unvan': person?.title || '', 'kisi.telefon': person?.phone || '',
  });
  // birden çok kişi alanı (kisi2, kisi3…): her biri ofisteki kişilerden biri
  for (const d of defs) if (d.type === 'person' && d.key !== 'kisi') {
    const pp = personOf(c, fields[d.key]);
    vals[d.key] = pp?.name || ''; vals[d.key + '.unvan'] = pp?.title || ''; vals[d.key + '.telefon'] = pp?.phone || '';
  }
  // alan değerindeki müşteri yer tutucuları ("{firma} hesabını takip et", "{adres|yer}") bir kez çözülür
  for (const k of Object.keys(fields)) {
    const v = vals[k];
    if (typeof v === 'string' && v.includes('{')) vals[k] = v.replace(PH, (m, e) => e.split('|').some(x => x.trim().split(':')[0] === k) ? '' : lookup(e, vals)).replace(/^[\s·,]+|[\s·,]+$/g, '');
  }
  return vals;
}

function lookup(expr, vals) {
  // {a|b} ilk dolu olan; {liste:madde} dönüşüm
  for (const alt of expr.split('|')) {
    const [key, fn0] = alt.trim().split(':');
    let v = vals[key];
    if (v == null) v = '';
    v = String(v);
    // sıra numaralı dönüşüm: {liste:satir2} 3. satır, {urunler:ad0} 1. ürünün adı, {urunler:fiyat1}…
    const im = fn0 && fn0.match(/^(satir|ad|fiyat|sol|sag)(\d+)$/);
    const fn = im ? im[1] : fn0;
    if (fn === 'satir') v = v.split('\n').map(x => x.trim()).filter(Boolean).join('\n');
    else if (fn === 'madde') v = bullets(v);
    else if (fn === 'ad') v = splitMenu(v).map(r => r.name).join('\n');
    else if (fn === 'fiyat') v = splitMenu(v).map(r => r.price).join('\n');
    else if (fn === 'sol' || fn === 'sag') v = splitPair(v).map(r => fn === 'sol' ? r[0] : r[1]).join('\n');
    else if (fn === 'buyuk') v = v.toLocaleUpperCase('tr-TR');
    if (im) v = (v.split('\n')[Number(im[2])] || '').replace(/^[-•*·]\s*/, '').trim();
    if (v.trim()) return v;
  }
  return '';
}
const PH = /\{([^{}]+)\}/g;
function resolveOne(tpl, vals) {
  let hadPh = false, allEmpty = true;
  const s = String(tpl).replace(PH, (_, e) => { hadPh = true; const v = lookup(e, vals); if (v) allEmpty = false; return v; });
  return { s, empty: hadPh && allEmpty };
}
// bind: "metin {alan}" ya da ["{oda}", "{m2} m²"] (boş parçalar atlanır, sep ile birleşir)
export function resolveBind(bind, vals, sep = ' · ') {
  // iç içe dizi aynı satırda birleşir: ['No: {no}', ['Ada: {ada}', 'Parsel: {parsel}']] → boş olan parça kendi etiketiyle düşer
  if (Array.isArray(bind)) return bind.map(b => Array.isArray(b) ? { s: resolveBind(b, vals, '    '), empty: false } : resolveOne(b, vals)).filter(r => !r.empty && r.s.trim()).map(r => r.s.trim()).join(sep);
  const r = resolveOne(bind, vals);
  return r.empty ? '' : r.s;
}

// ——— Fotoğraf çerçevesi: fotoğraf kutuyu doldurur, kutu boyu değişince esnemez ———
export function coverCrop(natW, natH, w, h, fit = {}) {
  const zoom = Math.max(1, fit.zoom || 1), px = clamp(fit.px ?? 0.5, 0, 1), py = clamp(fit.py ?? 0.5, 0, 1);
  if (!natW || !natH || !w || !h) return { x: 0, y: 0, w: 1, h: 1 };
  const boxA = Math.abs(w / h), imgA = natW / natH;
  let cw = 1, ch = 1;
  if (imgA > boxA) cw = boxA / imgA; else ch = imgA / boxA;
  cw /= zoom; ch /= zoom;
  return { x: (1 - cw) * px, y: (1 - ch) * py, w: cw, h: ch };
}
export function refit(L) { if (L.fit && L.assetId && L.natW) L.crop = coverCrop(L.natW, L.natH, L.w, L.h, L.fit); return L; }
// frame: kişinin kayıtlı kadraj ayarı ({cx, cy, zoom}); katmanda elle ayar (fitOwn) varsa ona dokunulmaz.
export function fillSlot(L, asset, { cut = false, frame = null } = {}) {
  const changed = L.assetId !== asset.id;
  if (changed) L.fitOwn = false; // başka fotoğraf geldi: eski elle ayar geçersiz
  L.assetId = asset.id; L.natW = asset.w; L.natH = asset.h;
  L.fit = { zoom: 1, px: 0.5, py: 0.5, ...(L.fit || {}) };
  if (L.cbox) {
    const [bx, by, bw, bh] = L.cbox;
    if (cut) {
      // arka planı ayrılmış kişi: kutuya sığar, ayakları (fotoğrafın alt kenarı) kutunun altına oturur, kırpılmaz
      const k = Math.min(bw / asset.w, bh / asset.h);
      L.w = asset.w * k; L.h = asset.h * k; L.x = bx + bw / 2; L.y = by + bh - L.h / 2;
      L.crop = { x: 0, y: 0, w: 1, h: 1 }; L.cutShown = true;
      return L;
    }
    L.x = bx + bw / 2; L.y = by + bh / 2; L.w = bw; L.h = bh; L.cutShown = false; L.pframe = frame || null;
  }
  if (frame && !L.fitOwn) L.fit = frameFit(frame, asset.w, asset.h, L.w, L.h);
  refit(L);
  return L;
}

// ——— Katman üreticileri (şablon tanımlarında kullanılır) ———
const BASE = () => ({ id: uid('ly'), name: '', rot: 0, opacity: 1, blend: 'normal', visible: true, locked: false, flipX: false, flipY: false, effects: [] });
const C = (b) => ({ x: b[0] + b[2] / 2, y: b[1] + b[3] / 2, w: b[2], h: b[3] });
// showIf: "{oz1}" boşsa katman gizlenir. row: { g, i, step, key } aynı gruptaki boş satırlar atlanır, alttakiler yukarı kayar.
function extra(L, o) {
  if (o.showIf) L.showIf = o.showIf;
  if (o.behind) L.behind = true;
  if (o.fillBy) L.fillBy = { key: o.fillBy.key, map: { ...o.fillBy.map } }; // alan değerine göre renk (durum rozeti gibi) // "yazıyı konunun arkasına al" bu yazının arkasına koyar
  if (o.row) L.row = { g: o.row.g, i: o.row.i, step: o.row.step, key: o.row.key, base: null };
  if (o.rowBox) L.rowBox = { g: o.rowBox.g, step: o.rowBox.step, n: o.rowBox.n, top: null, h0: null };
  // stack: yazılar alt alta dizilir; boş olan düşer, uzun olan alttakileri iter. hug: kutu yazıyı sarar (yazı uzayınca uzar)
  if (o.stack) L.stack = { g: o.stack.g, i: o.stack.i, gap: o.stack.gap || 0, top: null };
  if (o.hug) L.hug = { tk: o.hug, px: o.pad?.[0] ?? 0, py: o.pad?.[1] ?? 0, minW: o.minW || 0 };
  return L;
}

// Materyal rengi: marka rolleri materyal kütüphanesinin renk adlarına (marka/marka2) döner, diğerleri sabit renk olur
const matColor = (tok, colors) => !tok ? null : tok === 'primary' || tok === 'marka' ? 'marka' : tok === 'secondary' || tok === 'accent' || tok === 'marka2' ? 'marka2' : resolveColor(tok, colors).slice(0, 7);
export function makeKit(ctx) {
  const { colors, fonts } = ctx;
  const col = t => resolveColor(t, colors);
  const fam = r => (r === 'heading' ? fonts.heading : r === 'script' ? fonts.script : r === 'body' ? fonts.body : r);
  const wOf = (r, w) => w ?? (r === 'heading' ? fonts.headingW : r === 'body' ? fonts.bodyW : 400);
  const u = ctx.u;
  return {
    rect(b, o = {}) {
      const fill = o.fill ? { on: true, type: o.radial ? 'radial' : o.fill2 ? 'linear' : 'solid', color: col(o.fill), color2: col(o.fill2 || o.fill), angle: o.angle ?? 90 } : { on: false, type: 'solid', color: '#000000', color2: '#000000', angle: 90 };
      const stroke = o.stroke ? { on: true, color: col(o.stroke), width: o.sw || 4 * u } : { on: false, color: '#000000', width: 4 };
      return extra({ ...BASE(), type: 'shape', kind: o.kind || 'rect', name: o.name || 'Şekil', ...C(b), fill, stroke, radius: o.radius || 0, points: o.points || 5, roles: { fill: o.fill || null, fill2: o.fill2 || null, stroke: o.stroke || null }, opacity: o.opacity ?? 1 }, o);
    },
    ellipse(b, o = {}) { return this.rect(b, { ...o, kind: 'ellipse', name: o.name || 'Daire' }); },
    star(b, o = {}) { return this.rect(b, { ...o, kind: 'star', name: o.name || 'Yıldız' }); },
    line(x, y, w, o = {}) {
      const sw = o.width || 4 * u;
      return { ...BASE(), type: 'shape', kind: 'line', name: o.name || 'Çizgi', x: x + w / 2, y, w, h: Math.max(8, sw), fill: { on: false, type: 'solid', color: '#000000', color2: '#000000', angle: 90 }, stroke: { on: true, color: col(o.color || 'light'), width: sw }, radius: 0, points: 5, roles: { stroke: o.color || 'light' }, strikeOf: o.strikeOf || null };
    },
    photo(slot, b, o = {}) {
      const L = extra({ ...BASE(), type: 'image', name: o.name || 'Fotoğraf alanı', slot, assetId: null, natW: 0, natH: 0, ...C(b), crop: { x: 0, y: 0, w: 1, h: 1 }, adjust: {}, fit: { zoom: 1, px: 0.5, py: 0.5 }, radius: o.radius || 0, mask: o.mask || null, autoFill: /^kisi\d*$/.test(slot) }, o);
      if (o.cutout) { L.cutout = true; L.cbox = [...b]; } // kişinin arka planı ayrılmış fotoğrafı (yoksa normal fotoğrafı)
      return L;
    },
    text(bind, b, o = {}) {
      const font = o.font || 'body';
      const L = {
        ...BASE(), type: 'text', name: o.name || 'Yazı', text: '', bind, sep: o.sep || ' · ',
        font: fam(font), fontRole: ['heading', 'body', 'script'].includes(font) ? font : null, weightRole: o.w == null ? font : null,
        weight: wOf(font, o.w), italic: !!o.italic, size: (o.size || 40) * u, lineHeight: o.lh || 1.15, tracking: o.tr || 0,
        align: o.align || 'left', upper: !!o.upper, autoW: false,
        fill: { type: 'solid', color: col(o.color || 'dark'), color2: '#ffffff', angle: 90 },
        stroke: { on: false, color: '#000000', width: 4 },
        shadow: o.shadow ? { on: true, color: '#000000', blur: 18 * u, dx: 0, dy: 3 * u, opacity: 0.45 } : { on: false, color: '#000000', blur: 12, dx: 0, dy: 4, opacity: 0.5 },
        roles: { fill: o.color || 'dark' }, hideEmpty: o.hideEmpty ?? true,
        tf: { max: (o.size || 40) * u, min: (o.minSize || (o.size || 40) * 0.35) * u, boxW: b[2], boxH: b[3], top: b[1], left: b[0], anchor: o.anchor || 'c', maxLines: o.maxLines || 0, group: o.group || null },
        tk: o.key || null,
        ...C(b),
      };
      return extra(L, o);
    },
    // Serbest şekil: d yolu vb alanında (eğik bant, köşe süsü)
    path(d, b, o = {}) { return extra({ ...this.rect(b, o), kind: 'path', name: o.name || 'Şekil', d, vb: o.vb || [100, 100] }, o); },
    // Çokgen: noktalar kutu içinde 0..1 oranında
    poly(pts, b, o = {}) {
      const d = 'M' + pts.map(([x, y]) => `${Math.round(x * 1000)} ${Math.round(y * 1000)}`).join(' L') + ' Z';
      return this.path(d, b, { name: 'Çokgen', ...o, vb: [1000, 1000] });
    },
    // İkon: o.pick alanı ikonu seçer ("Otomatik" ise o.textKey alanının yazısına bakar)
    icon(id, b, o = {}) {
      const ic = iconById(id) || iconById('onay');
      const L = this.path(ic.d, b, { name: 'İkon: ' + ic.label, ...o, fill: o.fill || 'secondary' });
      if (o.pick) L.iconBind = { key: o.pick, text: o.textKey || null };
      return L;
    },
    // Materyal (rozet, fiyat etiketi, kurdele…): kutuya sığar, yazıları alana bağlanır (texts sırayla)
    mat(id, b, o = {}) {
      const item = matById(id); if (!item) return [];
      const fake = { w: ctx.W, h: ctx.H, layers: [] };
      const ls = buildFitted(fake, item, { colors, fonts: { heading: fonts.heading, body: fonts.body, script: fonts.script }, x: b[0] + b[2] / 2, y: b[1] + b[3] / 2, color: matColor(o.color, colors), style: o.style || null }, b[2], b[3]);
      const A = ls.find(L => L.mat);
      A.tplBox = [...b, o.align || 'c']; A.tplH = Math.abs(A.h); A.tplW = Math.abs(A.w);
      if (o.rot) A.rot = o.rot;
      let i = 0;
      for (const L of ls) {
        if (o.showIf) L.showIf = o.showIf;
        if (!L.mt) continue;
        L.fontRole = L.font === fonts.body && fonts.body !== fonts.heading ? 'body' : 'heading'; L.weightRole = null;
        const t = o.texts?.[i++];
        if (t != null) { L.bind = t; L.hideEmpty = false; }
      }
      return ls;
    },
    logo(b, bg = 'photo', o = {}) {
      return { ...BASE(), type: 'logo', name: 'Logo', assetId: null, natW: 0, natH: 0, ...C(b), crop: { x: 0, y: 0, w: 1, h: 1 }, adjust: {}, logoBg: bg, logoBox: { b, align: o.align || 'c' }, brandLogo: true };
    },
  };
}

// Story'de Instagram üstte profil adını, altta mesaj kutusunu gösterir: şablon güvenli alana
// (1080×1400) kurulur, kenara dayanan zemin ve fotoğraflar tam boya uzatılır.
export const STORY_SAFE = { top: 220, bottom: 300 };
// ——— Seri (kaydırmalı carousel): sayfalar yan yana tek geniş çalışmada; dışa aktarırken parçalara bölünür ———
export function seriesPages(tpl, fields = {}) {
  const n = typeof tpl.series.pages === 'function' ? tpl.series.pages(fields) : (tpl.series.pages || 3);
  return clamp(Math.round(Number(n) || 3), 2, 10);
}
export function shiftLayers(layers, dx) {
  if (!dx) return layers;
  for (const L of layers) {
    L.x += dx;
    if (L.tf) L.tf.left += dx;
    if (L.logoBox) L.logoBox = { ...L.logoBox, b: [L.logoBox.b[0] + dx, L.logoBox.b[1], L.logoBox.b[2], L.logoBox.b[3]] };
    if (L.cbox) L.cbox = [L.cbox[0] + dx, L.cbox[1], L.cbox[2], L.cbox[3]];
    if (L.tplBox) L.tplBox = [L.tplBox[0] + dx, ...L.tplBox.slice(1)];
  }
  return layers;
}
// Sayfa numarası (2/5) ve "kaydır" oku: son sayfa hariç her sayfaya kendiliğinden
const CHEVRON = 'M20 10 L62 50 L20 90 L8 78 L38 50 L8 22 Z M52 10 L94 50 L52 90 L40 78 L70 50 L40 22 Z';
function seriesChrome(tpl, ctx, k) {
  const { n, TW, H, u } = ctx, s = tpl.series, out = [];
  const pick = (v, i) => Array.isArray(v) ? v[Math.min(i, v.length - 1)] : typeof v === 'function' ? v(i, n) : v; // sayfaya göre renk
  for (let i = 0; i < n; i++) {
    const ox = i * TW;
    if (s.num !== false) {
      const top = s.num === 'br' ? H - 92 * u : 40 * u;
      const nc = pick(s.numColor, i);
      if (!nc) { // renk verilmemişse fotoğraf üstünde de okunsun diye koyu yarı saydam hap
        const P = k.rect([ox + TW - 164 * u, top, 120 * u, 52 * u], { fill: 'dark@0.4', radius: 26 * u, name: `Sayfa no zemini ${i + 1}` });
        P.seriesChrome = 'num'; out.push(P);
      }
      out.push(nc
        ? k.text(`${i + 1}/${n}`, [ox + TW - 200 * u, top, 150 * u, 52 * u], { size: 28, w: 700, color: nc, align: 'right', maxLines: 1, hideEmpty: false, tr: 40, name: `Sayfa no ${i + 1}` })
        : k.text(`${i + 1}/${n}`, [ox + TW - 164 * u, top, 120 * u, 52 * u], { size: 26, w: 700, color: 'light', align: 'center', maxLines: 1, hideEmpty: false, tr: 40, name: `Sayfa no ${i + 1}` }));
      out[out.length - 1].seriesChrome = 'num';
    }
    if (s.arrow !== false && i < n - 1) {
      const sz = 54 * u, ay = s.arrowY != null ? s.arrowY * H : H - 120 * u;
      const L = k.path(CHEVRON, [ox + TW - sz - 44 * u, ay, sz, sz], { fill: pick(s.arrowColor, i) || 'light@0.9', name: `Kaydır oku ${i + 1}` });
      L.seriesChrome = 'arrow'; out.push(L);
    }
  }
  return out;
}
export function buildTemplate(tpl, { W, H, client, fields = {}, preset = null }) {
  const colors = { ...DEFAULT_COLORS, ...(client?.colors || {}) };
  const fonts = { ...sectorOf(client?.sector || tpl.sectors?.[0] || 'genel').fonts, ...(client?.fonts || {}) };
  const u = W / 1080;
  const safe = preset?.id === 'story' && !tpl.fullStory;
  const top = safe ? STORY_SAFE.top * u : 0, Hb = safe ? H - (STORY_SAFE.top + STORY_SAFE.bottom) * u : H;
  const r = Hb / W;
  const ctx = { W, H: Hb, u, r, story: r >= 1.6, sq: r < 1.12, tall: r > 1.3, colors, fonts, preset, client, fullH: H, fields };
  const kit = makeKit(ctx);
  if (tpl.series) {
    ctx.n = seriesPages(tpl, fields); ctx.TW = W; ctx.WT = W * ctx.n;
    ctx.at = (i, arr) => shiftLayers(arr.flat().filter(Boolean), i * W);
  }
  const out = tpl.build(ctx, kit);
  const layers = out.layers.flat().filter(Boolean);
  if (tpl.series) layers.push(...seriesChrome(tpl, ctx, kit));
  if (safe) {
    const eps = 1;
    for (const L of layers) {
      const t0 = L.y - L.h / 2, b0 = L.y + L.h / 2;
      let nt = t0 + top, nb = b0 + top;
      const full = L.type === 'image' || (L.type === 'shape' && (L.kind === 'rect' || (L.kind === 'path' && L.w >= W - eps)) && (L.w >= W - eps || (t0 <= eps && b0 >= Hb - eps)));
      if (full && t0 <= eps) nt = 0;
      if (full && b0 >= Hb - eps) nb = H;
      L.y = (nt + nb) / 2; L.h = nb - nt;
      if (L.tf) L.tf.top += top;
      if (L.cbox) L.cbox = [L.cbox[0], L.cbox[1] + top, L.cbox[2], L.cbox[3]];
      if (L.tplBox) L.tplBox = [L.tplBox[0], L.tplBox[1] + top, ...L.tplBox.slice(2)];
      if (L.logoBox) L.logoBox = { ...L.logoBox, b: [L.logoBox.b[0], L.logoBox.b[1] + top, L.logoBox.b[2], L.logoBox.b[3]] };
    }
  }
  return { bg: out.bg || 'light', layers };
}

// Örnek yazılardaki {yer} müşterinin ilçesi (yoksa ili), {yerIl} "İlçe / İl" olur. Yer seçilmemişse
// yer tutucu ayraçlarıyla birlikte kalkar: "3+1 Ev · {yer}" → "3+1 Ev". Hiçbir şehir varsayılan değildir.
export function clientPlace(client) {
  const il = client?.office?.il || '', ilce = client?.office?.ilce && client.office.ilce !== 'Merkez' ? client.office.ilce : '';
  return { yer: ilce || il, yerIl: ilce && il ? `${ilce} / ${il}` : il };
}
export function fillPlace(text, client) {
  if (typeof text !== 'string' || !text.includes('{yer')) return text;
  const p = clientPlace(client);
  return text.replace(/\{(yerIl|yer)\}/g, (_, k) => p[k] || '').replace(/^[\s·,/|-]+|[\s·,/|-]+$/g, '').replace(/\s*([·,])\s*(?=[·,]|$)/g, '').replace(/\s{2,}/g, ' ').trim();
}

// kişi fotoğraf alanı: kisi, kisi2, kisi3…
export const isPersonSlot = s => typeof s === 'string' && /^kisi\d*$/.test(s);

export function defaultFields(tpl, client) {
  const f = {};
  let cv = null;
  for (const d of tpl.fields || []) {
    if (d.type === 'person') { const ps = client?.people || []; const i = (tpl.fields || []).filter(x => x.type === 'person').indexOf(d); f[d.key] = ps.length ? ps[i % ps.length].id : ''; continue; }
    const sd = d.bySector && client?.sector && d.bySector[client.sector];
    f[d.key] = fillPlace(sd ?? d.def ?? '', client);
    // müşteri seçiliyse "{firma}" gibi yer tutucular formda gerçek bilgiyle görünür
    if (client && typeof f[d.key] === 'string' && f[d.key].includes('{')) { cv ||= bindData({ client }); f[d.key] = f[d.key].replace(PH, (m, e) => lookup(e, cv) || m); }
  }
  return f;
}

// ——— Bağlantıları güncelle: alan değerleri, müşteri bilgileri, renkler, fontlar, logo ———
// hooks.layout(L) → { lines:[{width}], height } (yazı sığdırma için), hooks.weight(family, w) → uygun kalınlık
export function applyBinding(doc, { client, defs = [], hooks = {} }) {
  const base = { ...DEFAULT_COLORS, ...(client?.colors || {}) };
  const colors = lookColors(base, doc.look, doc.bgRole ? resolveColor(doc.bgRole, base) : doc.bg?.color);
  const fonts = lookFonts({ ...sectorOf(client?.sector || 'genel').fonts, ...(client?.fonts || {}) }, doc.look);
  const vals = bindData({ client, fields: doc.fields || {}, defs });
  if (doc.bgRole) doc.bg.color = resolveColor(doc.bgRole, colors);
  const person = personOf(client, doc.fields?.kisi);
  const personFor = slot => (slot === 'kisi' ? person : personOf(client, doc.fields?.[slot]));
  for (const L of doc.layers) {
    // renkler (alan değerine bağlı renk önce: "Satıldı" seçilince rozet kırmızı olur)
    if (L.fillBy && L.roles) { const t = L.fillBy.map[vals[L.fillBy.key]]; L.roles.fill = t || L.fillBy.map['*'] || L.roles.fill; }
    if (L.roles) {
      if (L.type === 'text') { if (L.roles.fill) L.fill.color = resolveColor(L.roles.fill, colors); }
      else {
        if (L.roles.fill && L.fill) L.fill.color = resolveColor(L.roles.fill, colors);
        if (L.roles.fill2 && L.fill) L.fill.color2 = resolveColor(L.roles.fill2, colors);
        if (L.roles.stroke && L.stroke) L.stroke.color = resolveColor(L.roles.stroke, colors);
      }
    }
    if (L.type === 'text') {
      if (L.fontRole) {
        L.font = L.fontRole === 'heading' ? fonts.heading : L.fontRole === 'script' ? fonts.script : fonts.body;
        if (L.weightRole) L.weight = L.weightRole === 'heading' ? fonts.headingW : L.weightRole === 'body' ? fonts.bodyW : 400;
      }
      if (hooks.weight) L.weight = hooks.weight(L.font, L.weight);
      if (L.bind != null) {
        const t = resolveBind(L.bind, vals, L.sep);
        L.text = t;
        if (L.hideEmpty !== false) { if (!t.trim()) { L.visible = false; L.autoHidden = true; } else if (L.autoHidden) { L.visible = true; L.autoHidden = false; } }
        if (!t.trim()) L.text = ' ';
      }
    }
    if (L.iconBind && L.type === 'shape') {
      const ic = iconFor(vals[L.iconBind.key], L.iconBind.text ? vals[L.iconBind.text] : '');
      L.d = ic.d; L.vb = [100, 100]; L.name = 'İkon: ' + ic.label;
    }
    if (L.showIf) { // yazıda da: koşul boşsa gizle; doluysa yalnız kendi metni boş değilse göster
      const off = !resolveBind(L.showIf, vals).trim();
      if (L.type !== 'text' || off) hideIf(L, off);
      else if (!(L.bind != null && L.hideEmpty !== false && !String(L.text).trim())) hideIf(L, false);
    }
    // kişi fotoğrafı
    if (L.type === 'image' && isPersonSlot(L.slot) && L.autoFill !== false) {
      const pp = personFor(L.slot), cut = L.cutout && cutoutOf(pp);
      if (cut) { fillSlot(L, { id: cut.assetId, w: cut.w, h: cut.h }, { cut: true }); L.needCut = false; }
      else if (pp?.photo?.assetId) { fillSlot(L, { id: pp.photo.assetId, w: pp.photo.w, h: pp.photo.h }, { frame: pp.photo.frame || null }); L.needCut = false; }
    }
    // marka logosu
    if (L.brandLogo) setLogo(L, client, colors, fonts);
  }
  packRows(doc, vals);
  if (hooks.layout) fitAll(doc, hooks.layout);
  if (doc.layers.some(L => L.tplBox)) fitTplMaterials(doc, colors, hooks.layout);
  if (doc.layers.some(L => L.cutout && L.cbox)) frameOpaquePeople(doc, { layout: hooks.layout, refit });
  // tarz seçiliyse okunmayan yazı okunaklı renge döner; seçili değilse yalnız neredeyse görünmeyenler
  guardContrast(doc, doc.look && (doc.look.tone || doc.look.rot) ? 2.6 : 2.0);
  return doc;
}

function hideIf(L, hide) {
  if (hide) { if (L.visible !== false) { L.visible = false; L.autoHidden = true; } }
  else if (L.autoHidden) { L.visible = true; L.autoHidden = false; }
}
// Boş özellik satırlarını atla: dolu satırlar sırayla yukarıdan dizilir
export function packRows(doc, vals) {
  const rows = doc.layers.filter(L => L.row);
  if (!rows.length) return;
  const boxes = doc.layers.filter(L => L.rowBox);
  const groups = new Map();
  for (const L of rows) {
    if (L.row.base == null) L.row.base = L.type === 'text' && L.tf ? L.tf.top : L.y;
    const g = groups.get(L.row.g) || new Map();
    g.set(L.row.i, L.row.key); groups.set(L.row.g, g);
  }
  for (const [gname, g] of groups) {
    const filled = [...g.keys()].sort((a, b) => a - b).filter(i => resolveBind(g.get(i), vals).trim());
    for (const L of rows) if (L.row.g === gname) {
      const r = filled.indexOf(L.row.i);
      hideIf(L, r < 0);
      if (r < 0) continue;
      const pos = L.row.base + (r - L.row.i) * L.row.step;
      if (L.type === 'text' && L.tf) L.tf.top = pos; else L.y = pos;
    }
    // satırları saran panel dolu satır sayısına göre kısalır
    for (const B of boxes) if (B.rowBox.g === gname) {
      if (B.rowBox.top == null) { B.rowBox.top = B.y - B.h / 2; B.rowBox.h0 = B.h; }
      B.h = Math.max(0, B.rowBox.h0 - (B.rowBox.n - filled.length) * B.rowBox.step);
      B.y = B.rowBox.top + B.h / 2;
      hideIf(B, !filled.length);
    }
  }
}

function bgColorAt(bgTok, colors) { return bgTok === 'photo' ? 'photo' : resolveColor(bgTok, colors); }
function setLogo(L, client, colors, fonts) {
  const v = pickLogoVariant(client?.logos, bgColorAt(L.logoBg, colors));
  const a = v ? client.logos[v] : null;
  const [bx, by, bw, bh] = L.logoBox.b;
  if (a) {
    const k = Math.min(bw / a.w, bh / a.h);
    L.assetId = a.assetId; L.natW = a.w; L.natH = a.h; L.crop = { x: 0, y: 0, w: 1, h: 1 };
    L.w = a.w * k; L.h = a.h * k;
    const al = L.logoBox.align;
    L.x = al === 'l' ? bx + L.w / 2 : al === 'r' ? bx + bw - L.w / 2 : bx + bw / 2;
    L.y = by + bh / 2;
    L.logoVariant = v; L.wm = null;
  } else {
    // logo yoksa: firma adını yazıyla göster (logo yüklenince kendiliğinden logoya döner)
    L.assetId = null; L.logoVariant = null;
    L.x = bx + bw / 2; L.y = by + bh / 2; L.w = bw; L.h = bh;
    const photo = L.logoBg === 'photo';
    L.wm = client?.name ? { text: client.name, font: fonts.heading, weight: fonts.headingW, align: L.logoBox.align === 'l' ? 'left' : L.logoBox.align === 'r' ? 'right' : 'center',
      color: photo ? '#ffffff' : textOn(resolveColor(L.logoBg, colors)), shadow: photo } : null;
  }
  const show = !!(L.assetId || L.wm);
  if (!show) { L.visible = false; L.autoHidden = true; }
  else if (L.autoHidden || L.visible === false) { L.visible = !L.userHidden; L.autoHidden = false; }
}

// Yazıları kutularına sığdır (taşarsa küçült), sonra hizalama noktasına yerleştir
export function fitText(L, layout) {
  const tf = L.tf; if (!tf) return null;
  L.w = tf.boxW;
  let size = tf.max, lay = null;
  for (let i = 0; i < 40; i++) {
    L.size = size;
    lay = layout(L);
    const widest = Math.max(0, ...lay.lines.map(l => l.width));
    const ok = lay.height <= tf.boxH * 1.001 && widest <= tf.boxW * 1.001 && (!tf.maxLines || lay.lines.length <= tf.maxLines);
    if (ok || size <= tf.min) break;
    size = Math.max(tf.min, size * 0.94);
  }
  return lay;
}
function place(L, lay) {
  const tf = L.tf;
  L.h = Math.max(lay.height, L.size * 0.5);
  L.x = tf.left + tf.boxW / 2;
  L.y = tf.anchor === 't' ? tf.top + L.h / 2 : tf.anchor === 'b' ? tf.top + tf.boxH - L.h / 2 : tf.top + tf.boxH / 2;
}
export function fitAll(doc, layout) {
  const groups = new Map();
  const lays = new Map();
  for (const L of doc.layers) if (L.type === 'text' && L.tf) {
    const lay = fitText(L, layout); lays.set(L.id, lay);
    if (L.tf.group) { const g = groups.get(L.tf.group) || []; g.push(L); groups.set(L.tf.group, g); }
  }
  for (const g of groups.values()) {
    const min = Math.min(...g.map(L => L.size));
    for (const L of g) { L.size = min; lays.set(L.id, layout(L)); }
  }
  for (const L of doc.layers) if (L.type === 'text' && L.tf) place(L, lays.get(L.id));
  // üstü çizili eski fiyat çizgisi yazının genişliğine otursun
  for (const S of doc.layers) if (S.strikeOf) {
    const T = doc.layers.find(x => x.tk === S.strikeOf);
    if (!T || !lays.get(T.id)) continue;
    const lay = lays.get(T.id); const tw = Math.max(0, ...lay.lines.map(l => l.width));
    const left = T.align === 'left' ? T.x - T.w / 2 : T.align === 'right' ? T.x + T.w / 2 - tw : T.x - tw / 2;
    S.w = tw + T.size * 0.2; S.x = left + tw / 2; S.y = T.y; S.visible = T.visible;
  }
  flowBoxes(doc, layout, lays);
}

// Saran kutular ve alt alta dizilen yazılar (yazı değişince ya da kısalınca düzen kendini toplar)
const textLeft = (T, tw) => T.align === 'left' ? T.x - T.w / 2 : T.align === 'right' ? T.x + T.w / 2 - tw : T.x - tw / 2;
export function flowBoxes(doc, layout, lays = new Map()) {
  const hugs = doc.layers.filter(S => S.hug), stacked = doc.layers.filter(L => L.stack && L.type === 'text');
  if (!hugs.length && !stacked.length) return;
  const byTk = new Map(doc.layers.filter(L => L.tk).map(L => [L.tk, L]));
  const hugOf = new Map(hugs.map(S => [S.hug.tk, S]));
  const layOf = T => lays.get(T.id) || layout(T);
  const groups = new Map();
  for (const L of stacked) { if (L.stack.top == null) L.stack.top = L.tf ? L.tf.top : L.y - L.h / 2; const g = groups.get(L.stack.g) || []; g.push(L); groups.set(L.stack.g, g); }
  for (const g of groups.values()) {
    g.sort((a, b) => a.stack.i - b.stack.i);
    let y = Math.min(...g.map(L => L.stack.top));
    for (const L of g) {
      if (L.visible === false) continue;
      const S = L.tk && hugOf.get(L.tk), py = S && S.visible !== false ? S.hug.py : 0;
      const top = y + py;
      L.y = top + L.h / 2; if (L.tf) { L.tf.top = top; L.tf.anchor = 't'; }
      y = top + L.h + py + L.stack.gap;
    }
  }
  for (const S of hugs) {
    const T = byTk.get(S.hug.tk); if (!T) continue;
    const lay = layOf(T), tw = Math.max(0, ...lay.lines.map(l => l.width)), { px, py } = S.hug;
    const w = Math.max(S.hug.minW, tw + 2 * px);
    S.w = w; S.h = T.h + 2 * py; S.x = textLeft(T, tw) - px + w / 2; S.y = T.y;
    hideIf(S, T.visible === false || !String(T.text || '').trim());
  }
}

// Kullanıcı elle değiştirdiğinde bağlantıyı kopar (elle yapılan iş korunur)
export function detachOnPatch(L, p) {
  if (!L) return;
  if ('text' in p && L.bind != null) { L.bind = null; L.autoHidden = false; }
  if (('size' in p || 'w' in p) && L.tf) L.tf = null;
  if (p.fill && 'color' in p.fill && L.fillBy) L.fillBy = null;
  if (p.fill && L.roles) { if ('color' in p.fill) L.roles.fill = null; if ('color2' in p.fill) L.roles.fill2 = null; }
  if (p.stroke && 'color' in p.stroke && L.roles) L.roles.stroke = null;
  if ('font' in p) { L.fontRole = null; L.weightRole = null; }
  if ('weight' in p) L.weightRole = null;
  if (('assetId' in p) && L.brandLogo) L.brandLogo = false;
  if ('assetId' in p && /^kisi\d*$/.test(L.slot || '')) L.autoFill = false;
  if ('fit' in p && !('fitOwn' in p)) L.fitOwn = true; // elle kadraj: kişinin varsayılan ayarı bu şablonda artık uygulanmaz
  if ('visible' in p && L.brandLogo) L.userHidden = !p.visible;
  if (('x' in p || 'y' in p || 'size' in p || 'w' in p) && L.row) L.row = null;
  if (('x' in p || 'y' in p || 'w' in p || 'h' in p) && L.rowBox) L.rowBox = null;
  if (('x' in p || 'y' in p) && L.stack) L.stack = null;
  if (('x' in p || 'y' in p || 'w' in p || 'h' in p) && L.hug) L.hug = null;
  if (('x' in p || 'y' in p || 'w' in p || 'h' in p || 'rot' in p) && L.tplBox) L.tplBox = null;
  // kesik kutusu: taşımada kutu da aynı kadar kayar, boyutlandırmada yeni kutu katmanın kendisi olur
  if (L.cbox && ('x' in p || 'y' in p || 'w' in p || 'h' in p) && !L.cutShown) { L.userBox = true; L.cbox = [(p.x ?? L.x) - (p.w ?? L.w) / 2, (p.y ?? L.y) - (p.h ?? L.h) / 2, p.w ?? L.w, p.h ?? L.h]; }
  else if (L.cbox && ('w' in p || 'h' in p)) L.cbox = [(p.x ?? L.x) - (p.w ?? L.w) / 2, (p.y ?? L.y) - (p.h ?? L.h) / 2, p.w ?? L.w, p.h ?? L.h];
  else if (L.cbox && ('x' in p || 'y' in p)) L.cbox = [L.cbox[0] + (p.x ?? L.x) - L.x, L.cbox[1] + (p.y ?? L.y) - L.y, L.cbox[2], L.cbox[3]];
  if ('visible' in p) { L.showIf = null; if (L.row) L.row = null; }
  if (('x' in p || 'y' in p || 'w' in p || 'h' in p) && L.brandLogo) { L.logoBox = { b: [ (p.x ?? L.x) - (p.w ?? L.w) / 2, (p.y ?? L.y) - (p.h ?? L.h) / 2, p.w ?? L.w, p.h ?? L.h ], align: 'c' }; }
}

export function emptySlots(doc) { return doc.layers.filter(L => L.type === 'image' && L.slot && !L.assetId && L.visible); }
export { clone as _clone, hexToRgb as _hex };

// ——— Şablondan yeni çalışma ———
// photos: [{id,w,h}] sırayla boş alanlara dolar; slotFill: { slotAdı: {asset, fit} } (başka boyuta taşırken)
export function instantiate(tpl, { preset, client = null, fields = null, photos = [], slotFill = null, hooks = {}, createDoc, name, look = null }) {
  const W = preset.w, H = preset.h;
  const f = fields || defaultFields(tpl, client);
  const built = buildTemplate(tpl, { W, H, client, fields: f, preset });
  const n = tpl.series ? seriesPages(tpl, f) : 1;
  const doc = createDoc({ w: W * n, h: H, name: name || tpl.label, workspace: preset.id === 'story' ? 'story' : 'post', preset: preset.id });
  if (n > 1) doc.split = { cols: n, rows: 1, mode: tpl.series?.grid ? 'grid' : 'swipe', ratio: preset.id === 'post11' ? '11' : preset.id === 'post34' ? '34' : '45' };
  if (n > 1 && tpl.series?.grid) doc.workspace = 'grid'; // profil yapbozu şablonu: ayrı gönderiler
  doc.layers = built.layers;
  const lk = normalizeLook(look);
  if (lk) {
    doc.look = lk;
    if (lk.mirror && n === 1) mirrorLayers(doc.layers, W);
    if (lk.corner) cornerLayers(doc.layers, W * n, H, lk.corner, W / 1080);
  }
  doc.bgRole = built.bg; doc.bg = { color: resolveColor(built.bg, { ...DEFAULT_COLORS, ...(client?.colors || {}) }), transparent: false };
  doc.templateId = tpl.id; doc.clientId = client?.id || null; doc.fields = f;
  const slots = doc.layers.filter(L => L.type === 'image' && L.slot && L.slot !== 'kisi');
  if (slotFill) {
    for (const L of slots) { const s = slotFill[L.slot]; if (s?.asset) { L.fit = { ...L.fit, ...(s.fit || {}) }; fillSlot(L, s.asset); } }
  } else photos.forEach((a, i) => { if (slots[i]) fillSlot(slots[i], a); });
  doc.caption = captionFor(client);
  applyBinding(doc, { client, defs: tpl.fields, hooks });
  return doc;
}

export function captionFor(client) {
  if (!client) return '';
  const parts = [];
  if (client.captionEnd) parts.push(client.captionEnd.trim());
  const tags = Array.isArray(client.hashtags) ? client.hashtags.join(' ') : String(client.hashtags || '').trim();
  if (tags) parts.push(tags);
  return parts.length ? '\n\n' + parts.join('\n\n') : '';
}

// Aynı şablonu başka boyutta kur (bir kere yaz, her boyut)
export function slotFillOf(doc) {
  const out = {};
  for (const L of doc.layers) if (L.type === 'image' && L.slot && L.assetId) out[L.slot] = { asset: { id: L.assetId, w: L.natW, h: L.natH }, fit: L.fit };
  return out;
}
