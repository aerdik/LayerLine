// Onay linki (sahip tarafı): tasarımları seç, linki oluştur, müşteriye gönder, yanıtları gör.
import { h, sheet, btn, toast, confirmBox, icon } from './dom.js';
import { kv, listProjects, loadProject } from '../core/store.js';
import { listClients, getClient } from '../core/clients.js';
import { renderToCanvas } from '../core/render.js';
import { assetIdsOf } from '../core/doc.js';
import { loadAssets, cache as assetCache } from './assets.js';
import { ensureDocFonts } from './fonts.js';
import { newApprovalId, buildApproval, fitJpeg, DOC_BUDGET, MAX_IMGS, STATUS_TEXT, latestDecisions, approvalBytes, shouldRefresh, normalizeItem, isUnseen, unseenCount, mergeRemote, projectDecisions, clientApprovals } from '../core/approval.js';
import { approvalApi } from '../cloud/approval.js';
import { cloudConfig, getSession, freshToken, appUrl } from '../cloud/auth.js';
import { formatDateTR } from '../core/util.js';

export function api() {
  const c = cloudConfig().firebase;
  return approvalApi({
    projectId: c.projectId, apiKey: c.apiKey,
    token: async () => { const s = await getSession(); if (!s?.uid || !s.refreshToken) return null; return (await freshToken(s)).idToken; },
  });
}
export const approvalLink = id => `${appUrl()}?onay=${id}`;
export async function listApprovals() { return ((await kv.get('approvals').catch(() => null)) || []).filter(a => a && a.id).map(normalizeItem); }
async function saveList(list) { await kv.set('approvals', list.slice(0, 100)).catch(() => {}); window.dispatchEvent(new CustomEvent('ll-approvals')); }
// Müşteri kalıcı silinince: onun onay linkleri listeden çıkar ve buluttan kapatılır
export async function dropClientApprovals(clientId) {
  const all = await listApprovals();
  const mine = all.filter(a => a.clientId === clientId);
  if (!mine.length) return 0;
  await saveList(all.filter(a => a.clientId !== clientId));
  const { closeApprovalLinks } = await import('../cloud/auth.js');
  closeApprovalLinks(mine.map(a => a.id)).catch(() => {});
  return mine.length;
}
export async function approvalUnseen() { return unseenCount(await listApprovals()); }

// Bir tasarımı bütçeye sığan JPEG'e çevirir
export async function designJpeg(doc, budget) {
  await loadAssets(assetIdsOf(doc));
  await ensureDocFonts(doc).catch(() => {});
  return fitJpeg(async (size, q) => {
    const k = Math.min(1, size / Math.max(doc.w, doc.h)), w = Math.max(1, Math.round(doc.w * k)), hh = Math.max(1, Math.round(doc.h * k));
    const c = renderToCanvas(doc, assetCache, w, hh);
    return { src: c.toDataURL('image/jpeg', q), w, h: hh };
  }, budget);
}

// Yanıtları sunucudan yeniler; yeni yanıt gelenleri döndürür. Onaylanmış linkler de denetlenir (müşteri yanıtını değiştirebilir).
// Yalnız yanıt alanları indirilir, tasarım görselleri her seferinde gelmez.
export async function refreshApprovals({ ids = null } = {}) {
  const list = await listApprovals(); const a = api(); const fresh = []; let changed = false, firstErr = null;
  for (const it of list) {
    if (ids ? !ids.includes(it.id) : !shouldRefresh(it)) continue;
    try {
      const d = await a.answers(it.id);
      if (mergeRemote(it, d)) fresh.push(it);
      changed = true;
    } catch (e) {
      if (e.code === 'missing') { it.gone = true; it.status = 'suresi-doldu'; changed = true; }
      else if (!firstErr) firstErr = e;
    }
  }
  if (changed) await saveList(list);
  if (ids && firstErr && !changed) throw firstErr;
  return fresh;
}
let lastCheck = 0, checking = null;
// Açılışta, uygulamaya geri dönünce ve açıkken birkaç dakikada bir: yeni yanıt varsa ekranın üstünde haber verir
export async function checkApprovalsQuietly({ force = false, app = null } = {}) {
  if (checking) return checking;
  if (!force && Date.now() - lastCheck < 90 * 1000) return [];
  if (navigator.onLine === false) return [];
  lastCheck = Date.now();
  checking = (async () => {
    const list = await listApprovals();
    if (!list.some(it => shouldRefresh(it))) return [];
    const fresh = await refreshApprovals().catch(() => []);
    if (fresh.length) announce(app || window.layerline, fresh);
    else if (force) remindUnseen(app || window.layerline);
    return fresh;
  })().finally(() => { checking = null; });
  return checking;
}
function summary(it) {
  const dec = latestDecisions({ imgs: it.names || [], answers: it.answers || [] });
  const fixes = dec.map((d, i) => d && d.s === 'fix' ? `${it.names?.[i] || (i + 1) + '. tasarım'}: ${d.note || 'düzeltme istendi'}` : null).filter(Boolean);
  const oks = dec.filter(d => d && d.s === 'ok').length;
  const who = (it.answers || []).at(-1)?.name;
  return { fixes, oks, who };
}
function announce(app, fresh) {
  for (const it of fresh.slice(0, 3)) {
    const { fixes, oks, who } = summary(it);
    const name = it.client || who || 'Müşterin';
    showApprovalNotice(app, it, fixes.length
      ? { title: `${name} düzeltme istedi`, text: fixes.join('\n') + (oks ? `\n${oks} tasarım onaylandı.` : ''), kind: 'fix' }
      : { title: `${name} onayladı`, text: `${it.title}: ${oks} tasarım onaylandı.`, kind: 'ok' });
  }
  if (fresh.length > 3) toast(`${fresh.length} onay linkine yanıt geldi`, { kind: 'ok', ms: 4000 });
}
async function showApprovalNotice(app, it, { title, text, kind }) {
  const { showNotice } = await import('./notice.js');
  const pid = (it.projectIds || [])[latestDecisions({ imgs: it.names || [], answers: it.answers || [] }).findIndex(d => d && d.s === 'fix')];
  showNotice({ id: 'ap-' + it.id, title, text, kind, actions: [
    pid ? { label: 'Tasarımı aç', primary: true, fn: async () => { await markSeen([it.id]); app?.openEditor?.(pid); } } : null,
    { label: 'Yanıtları gör', primary: !pid, fn: () => openApproval(app) },
  ].filter(Boolean), onClose: () => markSeen([it.id]) });
}
// Açılışta görülmemiş yanıt kaldıysa bir kez daha hatırlat
async function remindUnseen(app) {
  const list = (await listApprovals()).filter(isUnseen);
  for (const it of list.slice(0, 2)) { const { fixes, oks, who } = summary(it); const name = it.client || who || 'Müşterin';
    showApprovalNotice(app, it, fixes.length ? { title: `${name} düzeltme istedi`, text: fixes.join('\n'), kind: 'fix' } : { title: `${name} onayladı`, text: `${it.title}: ${oks} tasarım onaylandı.`, kind: 'ok' }); }
}
export async function markSeen(ids) {
  const list = await listApprovals(); let ch = false;
  for (const it of list) if ((!ids || ids.includes(it.id)) && isUnseen(it)) { it.seenAt = it.answeredAt; ch = true; }
  if (ch) await saveList(list);
}
// Tasarım açılınca: müşteri bu tasarım için düzeltme istediyse notu ekranın üstünde göster
export async function noticeForDoc(app, doc) {
  if (!doc?.id) return;
  const list = await listApprovals();
  const d = projectDecisions(list).get(doc.id);
  if (!d || d.done) return;
  const { showNotice } = await import('./notice.js');
  const when = formatDateTR(d.at);
  if (d.s === 'fix') showNotice({ id: 'doc-' + doc.id, kind: 'fix', title: `${d.client || d.name || 'Müşteri'} bu tasarım için düzeltme istedi`, text: `${d.note || '(not yazılmamış)'}\n${d.name ? d.name + ' · ' : ''}${when}`,
    actions: [{ label: 'Düzelttim', primary: true, fn: () => markDone(doc.id, d) }, { label: 'Yanıtları gör', fn: () => openApproval(app, { projectIds: [doc.id] }) }] });
  else if (list.find(x => x.id === d.aid && isUnseen(x))) showNotice({ id: 'doc-' + doc.id, kind: 'ok', title: `${d.client || d.name || 'Müşteri'} bu tasarımı onayladı`, text: when, actions: [{ label: 'Tamam', primary: true, fn: () => markDone(doc.id, d) }] });
}
async function markDone(pid, d) {
  const list = await listApprovals(); const it = list.find(x => x.id === d.aid); if (!it) return;
  it.done = { ...(it.done || {}), [pid]: d.at };
  if (isUnseen(it)) it.seenAt = it.answeredAt;
  await saveList(list);
}
// Müşteri kartı: bu müşteriye gönderilen linkler ve her tasarımın son durumu
export async function clientApprovalBlock(app, clientId, onBefore = async () => {}) {
  const box = h('div', { class: 'ap-client', id: 'cl-approvals' });
  const draw = async () => {
    const rows = clientApprovals(await listApprovals(), clientId);
    if (!rows.length) return box.replaceChildren(h('p', { class: 'tiny' }, 'Bu müşteriye henüz onay linki gönderilmedi. Gönderdiğin linklere gelen onay ve düzeltme notları burada görünür.'));
    box.replaceChildren(...rows.slice(0, 8).flatMap(({ it, dec }) => [
      h('small', { class: 'tiny' }, `${it.title} · ${formatDateTR(it.created)} · ${STATUS_TEXT[it.status] || STATUS_TEXT.bekliyor}${isUnseen(it) ? ' · yeni yanıt' : ''}`),
      ...(it.names || []).map((n, i) => h('div', { class: 'ap-c-row', id: `cl-ap-${it.id}-${i}` },
        it.thumbs?.[i] ? h('img', { src: it.thumbs[i], alt: '' }) : null,
        h('span', { class: 'grow' }, h('b', {}, n), dec[i] ? h('small', { class: dec[i].s === 'ok' ? 'ok' : 'fix' }, (dec[i].s === 'ok' ? ' Onaylandı' : ' Düzeltme: ' + (dec[i].note || '')) + (dec[i].name ? ` (${dec[i].name})` : '')) : h('small', {}, ' Yanıt yok')),
        it.projectIds?.[i] ? btn('', async () => { await onBefore(); await markSeen([it.id]); app.openEditor(it.projectIds[i]); }, { icon: 'right', cls: 'icon sm ghost', title: 'Tasarımı aç' }) : null)),
    ]), btn('Yanıtları yenile', async () => { try { const f = await refreshApprovals({ ids: rows.map(r => r.it.id) }); toast(f.length ? `${f.length} yeni yanıt` : 'Yeni yanıt yok', { kind: 'ok' }); draw(); } catch (e) { toast(e.message, { kind: 'bad' }); } }, { icon: 'restore', cls: 'sm', id: 'cl-ap-refresh' }));
  };
  await draw();
  if (navigator.onLine !== false) refreshApprovals({ ids: clientApprovals(await listApprovals(), clientId).map(r => r.it.id) }).then(f => { if (f.length) draw(); }).catch(() => {});
  return box;
}

export async function openApproval(app, { projectIds = [], clientId = null } = {}) {
  import('./notice.js').then(m => m.hideNotices('ap-')).catch(() => {});
  const clients = await listClients().catch(() => []);
  const prefs = (await kv.get('approvalPrefs').catch(() => null)) || {};
  const st = { clientId: clientId || null, picked: new Set(projectIds), from: prefs.from || '', note: '', title: '' };
  if (!st.clientId && projectIds.length) { const d = await loadProject(projectIds[0]).catch(() => null); st.clientId = d?.clientId || null; }
  const all = (await listProjects()).filter(p => p.w);
  const pickBox = h('div', { class: 'ap-pick', id: 'ap-pick' });
  const count = h('div', { class: 'tiny', id: 'ap-count' });
  const result = h('div', { class: 'col', id: 'ap-result' });
  const sentBox = h('div', { class: 'col', id: 'ap-sent' });
  const titleIn = h('input', { class: 'inp', id: 'ap-title', placeholder: 'Başlık (ör. Mart kampanyası)', oninput: () => { st.title = titleIn.value; } });
  const fromIn = h('input', { class: 'inp', id: 'ap-from', value: st.from, placeholder: 'Gönderen (senin adın ya da firman)', oninput: () => { st.from = fromIn.value; } });
  const noteIn = h('textarea', { class: 'inp', id: 'ap-note', rows: 3, placeholder: 'Müşteriye not (isteğe bağlı)', oninput: () => { st.note = noteIn.value; } });

  function drawPick() {
    const list = all.filter(p => !st.clientId || p.clientId === st.clientId || st.picked.has(p.id)).slice(0, 60);
    pickBox.replaceChildren(...(list.length ? list.map(p => {
      const on = st.picked.has(p.id);
      return h('button', { class: 'ap-tile' + (on ? ' on' : ''), type: 'button', id: 'ap-p-' + p.id, onclick: () => {
        if (on) st.picked.delete(p.id); else if (st.picked.size >= MAX_IMGS) return toast(`Bir linke en çok ${MAX_IMGS} tasarım`); else st.picked.add(p.id);
        drawPick();
      } }, p.thumb ? h('img', { src: p.thumb, alt: '' }) : h('div', { class: 'ph' }), h('small', {}, p.name), on ? h('i', { class: 'ap-check' }, icon('check')) : null);
    }) : [h('div', { class: 'empty' }, 'Bu müşteriye ait çalışma yok. Müşteri seçimini “Bütün çalışmalar” yap.')]));
    count.textContent = `${st.picked.size} tasarım seçili (en çok ${MAX_IMGS})`;
  }
  async function create() {
    if (!st.picked.size) return toast('Önce en az bir tasarım seç');
    const client = st.clientId ? await getClient(st.clientId).catch(() => null) : null;
    const b = h('div', { class: 'tiny', id: 'ap-progress' }, 'Tasarımlar hazırlanıyor…'); result.replaceChildren(b);
    try {
      const ids = [...st.picked], per = Math.floor(DOC_BUDGET / ids.length);
      const imgs = [];
      for (const [n, id] of ids.entries()) {
        const d = await loadProject(id).catch(() => null); if (!d?.layers) continue;
        b.textContent = `Tasarımlar hazırlanıyor… ${n + 1}/${ids.length}`;
        const j = await designJpeg(d, per);
        imgs.push({ name: d.name || `Tasarım ${n + 1}`, ...j, pid: id });
      }
      if (!imgs.length) throw new Error('Seçilen tasarımlar açılamadı.');
      const s = await getSession(); if (!s?.uid) throw Object.assign(new Error('Onay linki için hesabına giriş yapman gerekiyor.'), { code: 'auth' });
      const title = st.title.trim() || (client ? `${client.name} tasarım onayı` : 'Tasarım onayı');
      const data = buildApproval({ owner: s.uid, title, from: st.from.trim(), note: st.note.trim(), imgs });
      if (approvalBytes(data) > 1_000_000) throw Object.assign(new Error('Tasarımlar tek linke sığmadı. Daha az tasarım seç.'), { code: 'size' });
      b.textContent = 'Link oluşturuluyor…';
      const id = newApprovalId();
      await api().create(id, data);
      await kv.set('approvalPrefs', { from: st.from.trim() }).catch(() => {});
      const list = await listApprovals();
      list.unshift({ id, title, client: client?.name || '', clientId: st.clientId, projectIds: imgs.map(m => m.pid), names: imgs.map(m => m.name), thumbs: await Promise.all(imgs.map(m => thumbOf(m.src))), created: data.created, exp: data.exp, status: 'bekliyor', answers: [], answeredAt: 0 });
      await saveList(list);
      showLink(id, title, client);
      drawSent();
    } catch (e) {
      result.replaceChildren(h('div', { class: 'warn-box', id: 'ap-error' }, h('p', {}, e.message || 'Link oluşturulamadı.'),
        e.code === 'rules' ? h('ol', { class: 'setup-steps' },
          h('li', {}, h('span', {}, 'Aşağıdaki “Kuralları kopyala”ya dokun.')),
          h('li', {}, h('span', {}, 'console.firebase.google.com › layerline › Build (Oluştur) › Firestore Database › Rules (Kurallar).')),
          h('li', {}, h('span', {}, 'Oradaki yazının tamamını silip yapıştır, Publish (Yayınla) de. Sonra burada tekrar dene. Bu kurallar kalıcıdır; bir daha yapıştırman gerekmez.'))) : null,
        e.code === 'rules' ? btn('Kuralları kopyala', async () => (await import('./account.js')).copyRules(), { cls: 'sm primary', id: 'ap-rules' }) : null));
    }
  }
  function showLink(id, title, client) {
    const url = approvalLink(id);
    const msg = `Merhaba${client ? ' ' + client.name : ''}, “${title}” tasarımlarını bu linkten görüp onaylayabilir ya da düzeltme isteyebilirsiniz: ${url}`;
    result.replaceChildren(h('div', { class: 'ap-link', id: 'ap-link' },
      h('b', {}, 'Link hazır'), h('input', { class: 'inp', id: 'ap-url', value: url, readonly: true, onfocus: e => e.target.select() }),
      h('div', { class: 'btnrow' },
        btn('Kopyala', async () => { try { await navigator.clipboard.writeText(msg); toast('Mesaj ve link kopyalandı', { kind: 'ok' }); } catch { toast('Kopyalanamadı'); } }, { icon: 'clipboard', cls: 'primary', id: 'ap-copy' }),
        navigator.share ? btn('Paylaş', () => navigator.share({ text: msg }).catch(() => {}), { icon: 'share', id: 'ap-share' }) : null,
        h('a', { class: 'btn', id: 'ap-wa', href: 'https://wa.me/?text=' + encodeURIComponent(msg), target: '_blank', rel: 'noopener' }, h('span', {}, 'WhatsApp'))),
      h('p', { class: 'tiny' }, 'Müşteri hesap açmadan açar. Link 60 gün geçerli. Yanıt gelince uygulama açılışta haber verir; aşağıdaki listeden de bakabilirsin.')));
  }
  async function drawSent() {
    const list = await listApprovals();
    sentBox.replaceChildren(h('h4', {}, 'Gönderilen onay linkleri'),
      ...(list.length ? list.slice(0, 30).map(it => {
        const dec = latestDecisions({ imgs: it.names || [], answers: it.answers || [] });
        return h('div', { class: 'ap-sent st-' + (it.status || 'bekliyor') + (isUnseen(it) ? ' new' : ''), id: 'ap-s-' + it.id },
          h('div', { class: 'row' }, h('b', { class: 'grow' }, it.title), isUnseen(it) ? h('span', { class: 'badge new' }, 'Yeni yanıt') : null, h('span', { class: 'badge' }, STATUS_TEXT[it.status] || STATUS_TEXT.bekliyor)),
          h('small', {}, `${it.client ? it.client + ' · ' : ''}${formatDateTR(it.created)}${it.answeredAt ? ' · son yanıt ' + formatDateTR(it.answeredAt) : ''}`),
          h('div', { class: 'ap-dec' }, ...(it.names || []).map((n, i) => h('div', { class: 'ap-dec-row' },
            it.thumbs?.[i] ? h('img', { src: it.thumbs[i], alt: '' }) : null,
            h('span', { class: 'grow' }, h('b', {}, n), dec[i] ? h('small', { class: dec[i].s === 'ok' ? 'ok' : 'fix' }, (dec[i].s === 'ok' ? 'Onaylandı' : 'Düzeltme: ') + (dec[i].note ? ' ' + dec[i].note : '') + (dec[i].name ? ` (${dec[i].name})` : '')) : h('small', {}, 'Yanıt yok')),
            it.projectIds?.[i] ? btn('', () => { s.close(); app.openEditor(it.projectIds[i]); }, { icon: 'right', cls: 'icon sm ghost', title: 'Tasarımı aç' }) : null))),
          h('div', { class: 'btnrow' },
            btn('Linki kopyala', async () => { try { await navigator.clipboard.writeText(approvalLink(it.id)); toast('Link kopyalandı', { kind: 'ok' }); } catch { toast('Kopyalanamadı'); } }, { icon: 'clipboard', cls: 'sm', id: 'ap-cp-' + it.id }),
            btn('Sil', async () => {
              if (!await confirmBox('Onay linki silinsin mi?', 'Müşteri bu linki artık açamaz.', { ok: 'Sil', danger: true })) return;
              try { await api().remove(it.id); } catch (e) { return toast(e.message, { kind: 'bad' }); }
              await saveList((await listApprovals()).filter(x => x.id !== it.id)); drawSent();
            }, { icon: 'trash', cls: 'sm ghost', id: 'ap-del-' + it.id })));
      }) : [h('div', { class: 'empty' }, 'Henüz onay linki göndermedin.')]),
      list.length ? btn('Yanıtları yenile', async () => {
        try { const ids = (await listApprovals()).map(x => x.id); const fresh = await refreshApprovals({ ids }); toast(fresh.length ? `${fresh.length} yeni yanıt` : 'Yeni yanıt yok', { kind: 'ok' }); drawSent(); }
        catch (e) { toast(e.message, { kind: 'bad' }); }
      }, { icon: 'restore', cls: 'block', id: 'ap-refresh' }) : null);
    seenLater = true;
  }
  let seenLater = false;
  const cSel = h('select', { class: 'inp', id: 'ap-client', onchange: () => { st.clientId = cSel.value || null; drawPick(); } },
    h('option', { value: '' }, 'Bütün çalışmalar'), clients.map(c => h('option', { value: c.id, selected: st.clientId === c.id }, c.name)));
  const s = sheet({
    title: 'Onay linki', full: true, cls: 'ap-sheet',
    body: h('div', { class: 'col', id: 'ap-edit' },
      h('p', { class: 'tiny' }, 'Tasarımları seç, link oluştur, WhatsApp’tan gönder. Müşteri hesap açmadan her tasarım için “Onaylıyorum” ya da “Düzeltme istiyorum” der, notunu yazar.'),
      cSel, pickBox, count, titleIn, fromIn, noteIn,
      btn('Onay linki oluştur', create, { icon: 'share', cls: 'primary block', id: 'ap-create' }),
      result, sentBox),
  });
  drawPick(); drawSent();
  // açılınca sunucudan yenile: yeni yanıt varsa liste kendiliğinden güncellenir
  const auto = navigator.onLine === false ? Promise.resolve([]) : refreshApprovals({ ids: (await listApprovals()).filter(it => shouldRefresh(it)).map(it => it.id) }).catch(() => []);
  auto.then(async () => { await drawSent(); if (seenLater) setTimeout(() => markSeen(null), 2500); });
  return { create, close: () => s.close(), refresh: drawSent, ready: auto };
}
function thumbOf(src) {
  // listede göstermek için çok küçük kopya (eşitlemede yer tutmasın)
  try {
    const im = new Image(); im.src = src;
    return new Promise(r => { im.onload = () => { const k = 96 / Math.max(im.width, im.height), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); r(c.toDataURL('image/jpeg', 0.7)); }; im.onerror = () => r(''); });
  } catch { return ''; }
}
