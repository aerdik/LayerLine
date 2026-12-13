// Müşterinin açtığı onay sayfası (?onay=kimlik). Hesap, onay penceresi ya da eşitleme yok; yalnız bu sayfa.
import { h } from './dom.js';
import { approvalApi } from '../cloud/approval.js';
import { cloudConfig, loadCloudConfig } from '../cloud/auth.js';
import { makeAnswer, appendAnswer, latestDecisions, NOTE_MAX } from '../core/approval.js';

const fmt = ts => new Date(ts).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

export async function renderApprovalPage(root, id, { apiImpl = null } = {}) {
  document.documentElement.classList.add('ap-mode');
  document.title = 'Tasarım onayı';
  const wrap = h('main', { class: 'ap-page', id: 'ap-page' }, h('div', { class: 'ap-loading' }, 'Tasarımlar yükleniyor…'));
  root.replaceChildren(wrap);
  try { await loadCloudConfig?.(); } catch {}
  const c = cloudConfig().firebase;
  const api = apiImpl || approvalApi({ projectId: c.projectId, apiKey: c.apiKey });
  let a;
  try { a = await api.get(id); }
  catch (e) { wrap.replaceChildren(h('div', { class: 'ap-msg', id: 'ap-fail' }, h('h1', {}, 'Link açılamadı'), h('p', {}, e.message))); return; }
  const expired = a.exp && Date.now() > a.exp;
  const prev = latestDecisions(a);
  const choice = (a.imgs || []).map((_, i) => ({ s: prev[i]?.s || '', note: '' }));
  const nameIn = h('input', { class: 'ap-in', id: 'ap-name', placeholder: 'Adınız (isteğe bağlı)', maxlength: 60 });
  const status = h('p', { class: 'ap-status', id: 'ap-status' });
  const sendBtn = h('button', { class: 'ap-send', type: 'button', id: 'ap-send', onclick: send }, 'Yanıtı gönder');
  const cards = (a.imgs || []).map((m, i) => {
    const note = h('textarea', { class: 'ap-in', id: `ap-note-${i}`, rows: 3, maxlength: NOTE_MAX, placeholder: 'Neyin değişmesini istiyorsunuz? (ör. telefon numarası yanlış, logo büyüsün)', hidden: choice[i].s !== 'fix', oninput: () => { choice[i].note = note.value; } });
    const ok = h('button', { class: 'ap-btn ok', type: 'button', id: `ap-ok-${i}`, onclick: () => pick('ok') }, 'Onaylıyorum');
    const fix = h('button', { class: 'ap-btn fix', type: 'button', id: `ap-fix-${i}`, onclick: () => pick('fix') }, 'Düzeltme istiyorum');
    function pick(v) { choice[i].s = v; ok.classList.toggle('on', v === 'ok'); fix.classList.toggle('on', v === 'fix'); note.hidden = v !== 'fix'; if (v === 'fix') note.focus(); }
    if (choice[i].s) pick(choice[i].s);
    return h('section', { class: 'ap-card' },
      h('div', { class: 'ap-num' }, `${i + 1} / ${a.imgs.length}`, h('b', {}, m.name)),
      h('img', { src: m.src, alt: m.name, width: m.w, height: m.h, loading: i ? 'lazy' : 'eager' }),
      prev[i] ? h('p', { class: 'ap-prev' }, `Önceki yanıt: ${prev[i].s === 'ok' ? 'Onaylandı' : 'Düzeltme istendi'}${prev[i].note ? ' · ' + prev[i].note : ''} (${fmt(prev[i].at)})`) : null,
      expired ? null : h('div', { class: 'ap-row' }, ok, fix), expired ? null : note);
  });
  async function send() {
    const items = choice.map((x, i) => ({ i, ...x })).filter(x => x.s);
    if (!items.length) { status.textContent = 'Önce en az bir tasarım için seçim yapın.'; return; }
    const miss = items.find(x => x.s === 'fix' && !x.note.trim());
    if (miss) { status.textContent = `${miss.i + 1}. tasarımda neyin değişmesini istediğinizi kısaca yazın.`; document.getElementById(`ap-note-${miss.i}`)?.focus(); return; }
    sendBtn.disabled = true; status.textContent = 'Gönderiliyor…';
    try {
      const fresh = await api.get(id); // başka biri de yanıtlamış olabilir
      const ans = makeAnswer({ name: nameIn.value, items });
      await api.answer(id, appendAnswer(fresh, ans));
      wrap.replaceChildren(h('div', { class: 'ap-msg ok', id: 'ap-done' }, h('h1', {}, 'Teşekkürler'),
        h('p', {}, `${a.from || 'Tasarımcınız'} yanıtınızı görecek.`),
        h('ul', {}, items.map(x => h('li', {}, `${x.i + 1}. ${a.imgs[x.i].name}: ${x.s === 'ok' ? 'Onaylandı' : 'Düzeltme istendi'}${x.note ? ' · ' + x.note : ''}`))),
        h('button', { class: 'ap-btn', type: 'button', id: 'ap-again', onclick: () => renderApprovalPage(root, id, { apiImpl }) }, 'Yanıtı değiştir')));
    } catch (e) { sendBtn.disabled = false; status.textContent = e.message; }
  }
  wrap.replaceChildren(
    h('header', { class: 'ap-head' }, h('small', {}, a.from ? `${a.from} sizden onay bekliyor` : 'Onayınız bekleniyor'), h('h1', {}, a.title || 'Tasarım onayı'),
      a.note ? h('p', { class: 'ap-note' }, a.note) : null,
      expired ? h('p', { class: 'ap-warn' }, 'Bu linkin süresi doldu. Yeni link için gönderen kişiyle iletişime geçin.') : h('p', { class: 'ap-help' }, 'Her tasarım için seçiminizi yapıp en altta “Yanıtı gönder”e dokunun.')),
    ...cards,
    expired ? null : h('footer', { class: 'ap-foot' }, nameIn, sendBtn, status),
    h('p', { class: 'ap-brand' }, 'Layerline ile hazırlandı'));
}
