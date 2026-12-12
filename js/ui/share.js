// Paylaşma ve kaydetme: iPhone'da paylaş menüsü (Görüntüyü Kaydet = Fotoğraflar), olmazsa indirme,
// o da olmazsa görüntüyü ekranda gösterip "basılı tut › Fotoğraflar'a Ekle".
import { h, btn, toast } from './dom.js';

const inFrame = (() => { try { return window.self !== window.top; } catch { return true; } })();

export async function shareOrDownload(files, { title = '', text = '' } = {}) {
  if (!inFrame && navigator.canShare && navigator.share) {
    try {
      if (navigator.canShare({ files })) { await navigator.share({ files, title }); return 'shared'; }
    } catch (e) {
      if (e && e.name === 'AbortError') return 'cancelled';
      console.warn('paylaşım olmadı', e);
    }
  }
  if (!inFrame) {
    try {
      for (const f of files) {
        const url = URL.createObjectURL(f);
        const a = h('a', { href: url, download: f.name, style: { display: 'none' } });
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        await new Promise(r => setTimeout(r, 350));
      }
      toast(files.length > 1 ? `${files.length} dosya indirildi` : 'İndirildi');
      return 'downloaded';
    } catch (e) { console.warn(e); }
  }
  showSaveBox(files, text);
  return 'shown';
}

export function showSaveBox(files, note = '') {
  const urls = files.map(f => URL.createObjectURL(f));
  const close = () => { box.remove(); urls.forEach(u => URL.revokeObjectURL(u)); };
  const box = h('div', { class: 'savebox', role: 'dialog', 'aria-label': 'Kaydet' },
    h('div', { class: 'row', style: { width: '100%', maxWidth: '640px' } }, h('b', { class: 'grow' }, 'Kaydetmek için görüntüye basılı tut'), btn('Kapat', close, { cls: 'sm' })),
    h('div', { class: 'tiny', style: { maxWidth: '640px', textAlign: 'center' } }, 'Açılan menüden “Fotoğraflar’a Ekle”yi seç. ' + (note || '')),
    files.map((f, i) => /^image\//.test(f.type)
      ? h('figure', { style: { margin: 0, textAlign: 'center' } }, h('img', { src: urls[i], alt: f.name }), h('figcaption', { class: 'tiny' }, f.name))
      : h('a', { class: 'btn primary', href: urls[i], download: f.name }, f.name + ' dosyasını kaydet')));
  document.body.append(box);
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  try {
    const ta = h('textarea', { style: { position: 'fixed', left: '-9999px' } }); ta.value = text; document.body.append(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch { return false; }
}
