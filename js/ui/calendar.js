// İçerik takvimi ekranı: ay görünümü, gün listesi, müşteriye göre profil önizlemesi.
import { h, icon, btn, iconBtn, toast, confirmBox, sheet, segmented, field } from './dom.js';
import { STATUSES, MONTHS, WEEKDAYS, ymd, parseYmd, fmtDay, monthGrid, listPosts, savePost, deletePost, profileOrder, dueToday, overdue, normalizePost } from '../core/calendar.js';
import { listClients, igHandle } from '../core/clients.js';
import { listProjects } from '../core/store.js';
import { registerCommands } from './commands.js';

const statusOf = id => STATUSES.find(s => s.id === id) || STATUSES[0];

export async function openCalendar(app, opts = {}) {
  const clients = await listClients().catch(() => []);
  const projects = await listProjects().catch(() => []);
  const projOf = id => projects.find(p => p.id === id);
  const clientOf = id => clients.find(c => c.id === id);
  let posts = await listPosts();
  const today = ymd(new Date());
  let clientId = opts.clientId && clientOf(opts.clientId) ? opts.clientId : null;
  let sel = opts.date || today;
  let ym = (() => { const d = parseYmd(sel); return [d.getFullYear(), d.getMonth()]; })();

  const visible = () => posts.filter(p => !clientId || p.clientId === clientId);
  const chips = h('div', { class: 'chips', id: 'cal-clients' });
  const title = h('h3', { class: 'cal-title', id: 'cal-month' });
  const grid = h('div', { class: 'cal-grid', id: 'cal-grid' });
  const dayBox = h('section', { class: 'cal-day', id: 'cal-day' });
  const profBox = h('section', { class: 'cal-profile', id: 'cal-profile' });
  const warn = h('div', { class: 'cal-warn', id: 'cal-warn' });

  function drawChips() {
    chips.replaceChildren(
      h('button', { type: 'button', class: 'chip' + (!clientId ? ' on' : ''), id: 'cal-c-all', onclick: () => { clientId = null; drawAll(); } }, 'Hepsi'),
      ...clients.map(c => h('button', { type: 'button', class: 'chip' + (clientId === c.id ? ' on' : ''), id: 'cal-c-' + c.id, onclick: () => { clientId = c.id; drawAll(); } }, h('i', { style: { background: c.colors?.primary || '#888' } }), c.name)));
  }
  function thumbFor(p) { const pr = projOf(p.projectId); return pr?.thumb ? h('img', { src: pr.thumb, alt: '' }) : h('span', { class: 'cal-ph' }, (p.title || '?').slice(0, 1)); }
  function drawGrid() {
    const [y, m] = ym; title.textContent = `${MONTHS[m]} ${y}`;
    const byDay = new Map(); for (const p of visible()) { if (!byDay.has(p.date)) byDay.set(p.date, []); byDay.get(p.date).push(p); }
    grid.replaceChildren(...WEEKDAYS.map(d => h('div', { class: 'cal-wd' }, d)),
      ...monthGrid(y, m).map(c => {
        const list = byDay.get(c.date) || [];
        return h('button', { type: 'button', 'data-date': c.date, class: 'cal-cell' + (c.inMonth ? '' : ' out') + (c.date === today ? ' today' : '') + (c.date === sel ? ' sel' : '') + (list.length ? ' has' : ''),
          onclick: () => { sel = c.date; if (!c.inMonth) { const d = parseYmd(c.date); ym = [d.getFullYear(), d.getMonth()]; } drawGrid(); drawDay(); } },
          h('b', {}, String(c.day)),
          list.length ? h('span', { class: 'cal-dots' }, list.slice(0, 3).map(p => h('i', { class: 'st-' + p.status, style: { background: clientOf(p.clientId)?.colors?.primary || '' } })), list.length > 3 ? h('small', {}, '+' + (list.length - 3)) : null) : null);
      }));
  }
  function postRow(p) {
    const c = clientOf(p.clientId), pr = projOf(p.projectId), st = statusOf(p.status);
    return h('div', { class: 'cal-post', 'data-post': p.id },
      h('div', { class: 'cal-th' }, thumbFor(p)),
      h('div', { class: 'grow' },
        h('b', {}, p.title || pr?.name || 'Gönderi'),
        h('small', {}, [p.time, c?.name, pr ? '' : 'iş bağlı değil'].filter(Boolean).join(' · ')),
        h('div', { class: 'btnrow' },
          h('button', { type: 'button', class: 'badge st-' + p.status, id: 'cal-st-' + p.id, title: 'Durumu değiştir', onclick: async () => { const i = STATUSES.findIndex(s => s.id === p.status); p.status = STATUSES[(i + 1) % STATUSES.length].id; await savePost(p); drawAll(); toast(statusOf(p.status).label); } }, st.label),
          pr ? btn('Aç', () => app.openEditor(pr.id), { cls: 'sm ghost' }) : null,
          p.caption ? btn('Açıklamayı kopyala', async () => { try { await navigator.clipboard.writeText(p.caption); toast('Açıklama panoya kopyalandı'); } catch { toast('Kopyalanamadı; metni basılı tutup kopyalayabilirsin'); } }, { cls: 'sm ghost', id: 'cal-copy-' + p.id }) : null,
          btn('Düzenle', () => editPost(p), { cls: 'sm ghost', id: 'cal-edit-' + p.id }))));
  }
  function drawDay() {
    const list = visible().filter(p => p.date === sel);
    dayBox.replaceChildren(h('div', { class: 'row' }, h('h3', {}, fmtDay(sel)), btn('Gönderi ekle', () => editPost({ date: sel, clientId }), { icon: 'plus', cls: 'primary sm', id: 'cal-add' })),
      ...(list.length ? list.map(postRow) : [h('div', { class: 'tiny' }, 'Bu güne planlanmış gönderi yok.')]));
  }
  function drawProfile() {
    if (!clientId) { profBox.replaceChildren(h('div', { class: 'tiny' }, 'Bir müşteri seçince Instagram profilinin planlananlarla nasıl görüneceğini burada görürsün.')); return; }
    const c = clientOf(clientId); const list = profileOrder(visible()).slice(0, 12);
    profBox.replaceChildren(h('h3', {}, 'Profil önizlemesi ', h('small', {}, igHandle(c?.office?.instagram) || c?.name || '')),
      list.length ? h('div', { class: 'cal-pgrid' }, list.map(p => h('button', { type: 'button', class: 'cal-pcell st-' + p.status, title: `${fmtDay(p.date)} ${p.time}`, onclick: () => { sel = p.date; const d = parseYmd(p.date); ym = [d.getFullYear(), d.getMonth()]; drawGrid(); drawDay(); dayBox.scrollIntoView?.({ behavior: 'smooth' }); } },
        thumbFor(p), h('span', { class: 'cal-pdate' }, p.date.slice(8) + '.' + p.date.slice(5, 7))))) : h('div', { class: 'tiny' }, 'Bu müşteri için henüz gönderi yok.'));
  }
  function drawWarn() {
    const v = visible(), late = overdue(v, today), now = dueToday(v, today);
    warn.replaceChildren(...[
      now.length ? h('div', { class: 'note' }, icon('clock'), `Bugün paylaşılacak ${now.length} gönderi var.`) : null,
      late.length ? h('div', { class: 'note warn' }, icon('clock'), `${late.length} gönderinin tarihi geçti ama "Paylaşıldı" işaretlenmedi.`) : null].filter(Boolean));
  }
  function drawAll() { drawChips(); drawGrid(); drawDay(); drawProfile(); drawWarn(); }

  function editPost(p0) {
    const p = normalizePost(p0); const isNew = !p0.id;
    const date = h('input', { class: 'inp', type: 'date', value: p.date, id: 'pf-date' });
    const time = h('input', { class: 'inp', type: 'time', value: p.time, id: 'pf-time' });
    const cl = h('select', { class: 'inp', id: 'pf-client' }, h('option', { value: '' }, 'Müşteri yok'), clients.map(c => h('option', { value: c.id, selected: c.id === p.clientId }, c.name)));
    const pj = h('select', { class: 'inp', id: 'pf-project' });
    const fillProjects = () => { const cid = cl.value; pj.replaceChildren(h('option', { value: '' }, 'İş seçilmedi'), ...projects.filter(x => !cid || !x.clientId || x.clientId === cid).slice(0, 60).map(x => h('option', { value: x.id, selected: x.id === p.projectId }, x.name))); };
    cl.onchange = fillProjects; fillProjects();
    const ti = h('input', { class: 'inp', type: 'text', value: p.title, placeholder: 'Örn. Yeni ilan: 3+1 bahçeli', id: 'pf-title' });
    const ca = h('textarea', { class: 'inp', rows: 5, placeholder: 'Gönderi açıklaması ve etiketler', id: 'pf-caption' }, p.caption);
    let status = p.status;
    const addTags = btn('Müşterinin etiketlerini ekle', () => { const c = clientOf(cl.value); if (!c?.hashtags) return toast('Bu müşterinin kartında etiket yok'); ca.value = (ca.value.trim() + '\n\n' + c.hashtags).trim(); }, { cls: 'sm ghost' });
    const save = async () => {
      if (!date.value) return toast('Tarih seç');
      const out = await savePost({ ...p, date: date.value, time: time.value, clientId: cl.value || null, projectId: pj.value || null, title: ti.value.trim(), caption: ca.value, status });
      posts = await listPosts(); sel = out.date; const d = parseYmd(sel); ym = [d.getFullYear(), d.getMonth()];
      s.close(); drawAll(); toast(isNew ? 'Takvime eklendi' : 'Kaydedildi');
    };
    const del = async () => { if (!(await confirmBox('Gönderi takvimden silinsin mi?', 'İş dosyası silinmez, sadece takvimdeki kayıt kalkar.', { ok: 'Sil', danger: true }))) return; await deletePost(p.id); posts = await listPosts(); s.close(); drawAll(); };
    const s = sheet({ title: isNew ? 'Takvime gönderi ekle' : 'Gönderiyi düzenle', body: h('form', { class: 'col', onsubmit: e => { e.preventDefault(); save(); } },
      h('div', { class: 'row' }, field('Tarih', date), field('Saat', time)), field('Müşteri', cl), field('İş', pj), field('Başlık', ti), field('Açıklama', ca), addTags,
      h('div', { class: 'col' }, h('span', { class: 'lbl' }, 'Durum'), segmented(STATUSES.map(x => ({ value: x.id, label: x.label })), status, v => { status = v; })),
      h('div', { class: 'btnrow' }, isNew ? null : btn('Sil', del, { cls: 'ghost danger' }), h('button', { class: 'btn primary', type: 'submit', id: 'pf-save' }, 'Kaydet'))) });
  }

  const top = h('header', { class: 'top' },
    iconBtn('home', 'Başlangıç ekranı', () => app.openStart()),
    h('h1', { class: 'title' }, 'İçerik takvimi'),
    iconBtn('report', 'Aylık rapor', () => import('./report.js').then(m => m.openReport(app, { clientId })), 'cal-report'),
    iconBtn('sparkle', 'Layer AI: yaz, yapsın', () => app.openFinder(), 'finder-btn'),
    iconBtn('gear', 'Ayarlar', () => app.openSettings()));
  const nav = h('div', { class: 'row cal-nav' },
    btn('', () => { ym = ym[1] ? [ym[0], ym[1] - 1] : [ym[0] - 1, 11]; drawGrid(); }, { icon: 'back', cls: 'icon', title: 'Önceki ay', id: 'cal-prev' }), title,
    btn('', () => { ym = ym[1] < 11 ? [ym[0], ym[1] + 1] : [ym[0] + 1, 0]; drawGrid(); }, { icon: 'right', cls: 'icon', title: 'Sonraki ay', id: 'cal-next' }),
    btn('Bugün', () => { sel = today; const d = new Date(); ym = [d.getFullYear(), d.getMonth()]; drawGrid(); drawDay(); }, { cls: 'sm ghost', id: 'cal-today' }));
  const body = h('main', { class: 'start-b cal' }, warn, chips, nav, grid, dayBox, profBox);
  registerCommands('calendar', { 'calendar-add': () => editPost({ date: sel, clientId }) });
  app.mount(h('div', { class: 'view' }, top, body));
  drawAll();
  if (opts.add) editPost({ date: sel, clientId, projectId: opts.projectId || null, title: opts.title || '' });
  return { get posts() { return posts; } };
}

// Başlangıç ekranı için kısa özet
export async function calendarSummary() {
  const posts = await listPosts().catch(() => []); const today = ymd(new Date());
  const next = posts.filter(p => p.date >= today && p.status !== 'posted');
  return { total: posts.length, today: dueToday(posts, today).length, late: overdue(posts, today).length, upcoming: next.length };
}
