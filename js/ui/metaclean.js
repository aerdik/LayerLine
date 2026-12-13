// Fotoğraflardan konum ve cihaz bilgisini sil: müşteriye ya da ilana ham fotoğraf göndermeden önce.
// JPEG'de görüntüye dokunulmaz (kayıpsız); HEIC/PNG gibi diğerleri yüksek kaliteyle yeniden kaydedilir.
import { h, sheet, btn, toggle, toast, pickFiles, field } from './dom.js';
import { readExif, stripMeta, describeMeta, isJpeg } from '../core/exif.js';
import { shareOrDownload } from './share.js';
import { formatBytes } from '../core/util.js';

export function copyrightFields(settings, date = new Date()) {
  const name = String(settings?.copyrightName || '').trim();
  if (!name) return {};
  return { artist: name, copyright: `© ${date.getFullYear()} ${name}`, software: 'Layerline' };
}

async function reencode(file) {
  const bmp = await createImageBitmap(file);
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
  c.getContext('2d').drawImage(bmp, 0, 0); bmp.close?.();
  const png = /png/i.test(file.type);
  const blob = await new Promise(r => c.toBlob(r, png ? 'image/png' : 'image/jpeg', 0.95));
  c.width = c.height = 0;
  return { blob, ext: png ? 'png' : 'jpg', type: png ? 'image/png' : 'image/jpeg' };
}

export async function cleanFile(file, extra = {}) {
  const u8 = new Uint8Array(await file.arrayBuffer());
  if (isJpeg(u8)) {
    const info = readExif(u8);
    const out = stripMeta(u8, extra);
    return { file: new File([out], file.name.replace(/\.(jpe?g)$/i, '') + '.jpg', { type: 'image/jpeg' }), found: describeMeta(info), lossless: true };
  }
  const r = await reencode(file);
  let bytes = new Uint8Array(await r.blob.arrayBuffer());
  if (r.type === 'image/jpeg' && (extra.artist || extra.copyright)) bytes = stripMeta(bytes, extra);
  return { file: new File([bytes], file.name.replace(/\.[^.]+$/, '') + '.' + r.ext, { type: r.type }), found: ['tüm ek bilgiler'], lossless: false };
}

export async function openMetaClean(app) {
  let files = [], addCopy = !!app.settings.copyrightName;
  const list = h('div', { class: 'col', id: 'mc-list' });
  const nameIn = h('input', { class: 'inp', id: 'mc-name', value: app.settings.copyrightName || '', placeholder: 'Adın ya da stüdyo adın', onchange: () => app.setSetting('copyrightName', nameIn.value.trim()) });
  const go = btn('Temizle ve kaydet', () => run(), { icon: 'download', cls: 'primary block', id: 'mc-go' });
  go.disabled = true;
  async function choose() {
    files = await pickFiles({ accept: 'image/*', multiple: true });
    list.replaceChildren();
    for (const f of files) {
      let line = 'ek bilgi yok';
      try { const head = new Uint8Array(await f.slice(0, 256 * 1024).arrayBuffer()); if (isJpeg(head)) { const d = describeMeta(readExif(head)); line = d.length ? d.join(', ') : 'ek bilgi yok'; } else line = 'iPhone/PNG fotoğrafı: yeniden kaydedilerek temizlenir'; } catch { /* okunamadı */ }
      list.append(h('div', { class: 'row mc-row' }, h('b', { class: 'grow small' }, f.name), h('span', { class: 'tiny' }, `${formatBytes(f.size)} · ${line}`)));
    }
    go.disabled = !files.length;
  }
  async function run() {
    if (!files.length) return;
    go.disabled = true;
    try {
      const extra = addCopy ? copyrightFields({ copyrightName: nameIn.value }) : {};
      const out = []; let gps = 0;
      for (const f of files) { const r = await cleanFile(f, extra); if (r.found.some(x => x.startsWith('konum'))) gps++; out.push(r.file); }
      const res = await shareOrDownload(out, { title: 'Temizlenmiş fotoğraflar' });
      toast(`${out.length} fotoğraf temizlendi${gps ? `, ${gps} tanesinde konum vardı` : ''}.${res === 'shared' ? '' : ' İndirilenlere kaydedildi.'}`, { kind: 'ok', ms: 3500 });
    } catch (e) { toast('Temizlenemedi: ' + (e?.message || e), { kind: 'bad' }); }
    finally { go.disabled = !files.length; }
  }
  return sheet({ title: 'Konum ve cihaz bilgisini sil', body: h('div', { class: 'col' },
    h('div', { class: 'tiny' }, 'Telefonla çekilen fotoğraflarda çekildiği yerin konumu, telefon modeli ve tarih saklı durur. Ham fotoğrafı müşteriye, ilan sitesine ya da başkasına göndermeden önce bunları sil. Fotoğrafın kalitesi değişmez.'),
    btn('Fotoğrafları seç', () => choose(), { icon: 'image', cls: 'block', id: 'mc-pick' }), list,
    toggle('Telif bilgimi yaz (adım ve yıl)', addCopy, v => { addCopy = v; }, { id: 'mc-copy' }),
    field('Telif adı', nameIn),
    h('div', { class: 'tiny' }, 'Layerline’dan dışa aktardığın tasarımlarda konum zaten hiç olmaz; bu araç ham fotoğraflar için.'),
    go) });
}
