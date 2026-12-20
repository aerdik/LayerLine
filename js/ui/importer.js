// Fotoğraf makinesinden / SD karttan aktarma: RAW ve JPEG dosyaları, çekim gününe göre gruplama,
// otomatik eleme önerisi (bulanık, çok karanlık/parlak, benzer kareler) ve seçilenleri toplu düzenlemeye gönderme.
// iPhone/iPad'de SD kart okuyucu Dosyalar uygulamasında görünür; buradan seçilir.
import { h, btn, iconBtn, toast, pickFiles, icon } from './dom.js';
import { registerCommands } from './commands.js';
import { importCameraFile, loadAssets, cache as assetCache } from './assets.js';
import { developImage } from '../core/devcache.js';
import { sharpness, exposureStats, dhash, cullSet, groupByDay } from '../core/cull.js';
import { kv } from '../core/store.js';

const SESSION = 'importSession';
const ACCEPT = 'image/*,.cr2,.cr3,.nef,.nrw,.arw,.raf,.orf,.rw2,.dng,.pef,.srw,.heic,.heif';

function dayLabel(d) {
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const x = new Date(d); x.setHours(0, 0, 0, 0);
  const diff = Math.round((t - x) / 864e5);
  if (diff === 0) return 'Bugün';
  if (diff === 1) return 'Dün';
  return x.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: x.getFullYear() === t.getFullYear() ? undefined : 'numeric', weekday: 'long' });
}

export function metricsFor(img, w, h) {
  const c = developImage(img, w, h, {}, 320);
  const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
  return { sharp: sharpness(d), exp: exposureStats(d), hash: dhash(d) };
}

export async function openImport(app) {
  app.editor = null;
  const S = (await kv.get(SESSION)) || { items: [] };
  await loadAssets(S.items.map(i => i.assetId));
  S.items = S.items.filter(i => assetCache.has(i.assetId));
  const save = () => kv.set(SESSION, S);
  const list = h('div', { class: 'im-list', id: 'im-list' });
  const info = h('div', { class: 'hint', id: 'im-info' });
  const prog = h('div', { class: 'tiny', id: 'im-prog' });

  function recull() {
    const res = cullSet(S.items.map(i => ({ id: i.assetId, sharp: i.sharp, exp: i.exp, hash: i.hash, date: i.date })));
    res.forEach((r, k) => { S.items[k].flags = r.flags; if (S.items[k].sel === undefined) S.items[k].sel = r.keep; });
  }
  function draw() {
    const sel = S.items.filter(i => i.sel).length, flagged = S.items.filter(i => i.flags && i.flags.length).length;
    info.textContent = S.items.length ? `${S.items.length} fotoğraf · ${sel} seçili · ${flagged} tanesini elemeyi öneriyorum` : 'SD kart okuyucuyu tak, Dosyalar’dan kartın DCIM klasöründeki fotoğrafları seç. RAW dosyaları da olur.';
    const groups = groupByDay(S.items);
    list.replaceChildren(...groups.map(g => h('section', { class: 'im-day' },
      h('h3', {}, g.date ? dayLabel(g.date) : 'Tarihi bilinmeyen', h('span', { class: 'badge' }, g.items.length),
        btn('Günü seç', () => { const all = g.items.every(i => i.sel); g.items.forEach(i => { i.sel = !all; }); save(); draw(); }, { cls: 'sm ghost' })),
      h('div', { class: 'bt-grid' }, g.items.map(it => {
        const a = assetCache.get(it.assetId);
        if (!it.thumb) { const c = developImage(a.img, a.w, a.h, {}, 360); it.thumbUrl = c.toDataURL('image/jpeg', 0.78); it.thumb = true; }
        return h('button', { type: 'button', class: 'bt-card im-card' + (it.sel ? ' on' : '') + (it.flags && it.flags.length ? ' flag' : ''), onclick: () => { it.sel = !it.sel; save(); draw(); } },
          h('div', { class: 'bt-img' }, h('img', { src: it.thumbUrl, alt: '' }), h('span', { class: 'im-check' }, it.sel ? icon('check') : null),
            it.flags && it.flags.length ? h('span', { class: 'bt-tag' }, it.flags.join(', ')) : null),
          h('small', {}, (it.name || '').slice(0, 26) + (it.raw ? ' · RAW' : '')));
      })))));
  }

  async function add() {
    const files = await pickFiles({ accept: ACCEPT, multiple: true });
    if (!files || !files.length) return;
    let n = 0, bad = 0;
    for (const f of files) {
      prog.textContent = `${++n}/${files.length} aktarılıyor: ${f.name}`;
      try {
        const r = await importCameraFile(f);
        const a = assetCache.get(r.id);
        S.items.push({ assetId: r.id, name: r.name, raw: !!r.raw, date: r.date, ...metricsFor(a.img, a.w, a.h) });
      } catch (e) { bad++; console.warn(e); }
      await new Promise(r => setTimeout(r, 0));
    }
    prog.textContent = bad ? `${bad} dosya açılamadı.` : '';
    S.items.forEach(i => { delete i.sel; }); recull();
    // küçük resimleri oturumda saklamayalım (yer kaplamasın)
    await kv.set(SESSION, { items: S.items.map(({ thumbUrl, thumb, ...r }) => r) });
    draw();
    toast(`${files.length - bad} fotoğraf aktarıldı`);
  }

  const top = h('header', { class: 'top' },
    iconBtn('home', 'Başlangıç ekranı', () => app.openStart()),
    h('h1', { class: 'title' }, 'Karttan aktar'),
    iconBtn('sparkle', 'Layer AI: yaz, yapsın', () => app.openFinder(), 'finder-btn'),
    iconBtn('gear', 'Ayarlar', () => app.openSettings()));
  const body = h('main', { class: 'start-b' },
    h('div', { class: 'row wrap' },
      btn('Fotoğrafları seç', add, { icon: 'sd', cls: 'primary', id: 'im-add' }),
      btn('Seçilenleri toplu düzenle', () => { const ids = S.items.filter(i => i.sel).map(i => i.assetId); if (!ids.length) return toast('Önce fotoğraf seç'); app.openBatch({ assetIds: ids }); }, { icon: 'wand', id: 'im-batch' }),
      btn('Önerilen elemeyi uygula', () => { S.items.forEach(i => { i.sel = !(i.flags && i.flags.length); }); save(); draw(); }, { cls: 'ghost sm', id: 'im-suggest' }),
      btn('Listeyi temizle', async () => { S.items = []; await kv.set(SESSION, S); draw(); }, { cls: 'ghost sm' })),
    info, prog, list,
    h('p', { class: 'tiny' }, 'Not: iPhone’daki web uygulaması makineye kabloyla ya da Wi-Fi ile doğrudan bağlanamaz. SD kart okuyucu veya makinenin kendi uygulamasıyla Fotoğraflar’a aldığın kareler buradan seçilir.'));
  registerCommands('import', {});
  app.mount(h('div', { class: 'view' }, top, body));
  if (S.items.length) recull();
  draw();
  return { session: S, add, draw };
}
