// Aylık müşteri raporu: kapak (özet sayılar, haftalık dağılım, not), o ay yapılan işler, takvim listesi → PDF.
import { h, sheet, btn, toast, toggle } from './dom.js';
import { listProjects, kv } from '../core/store.js';
import { listPosts, STATUSES, fmtDay } from '../core/calendar.js';
import { listClients, getClient } from '../core/clients.js';
import { reportData, reportPages, monthLabel, prevMonth } from '../core/report.js';
import { imagesToPDF } from '../core/imgpdf.js';
import { assetCanvas } from './assets.js';
import { ensureFont } from './fonts.js';
import { shareOrDownload } from './share.js';
import { safeFileName } from '../core/util.js';

export const PAGE = { w: 1240, h: 1754 }; // A4, 150 dpi
const STATUS_COL = { plan: '#8a93a6', ready: '#d9a400', posted: '#2fa36b' };

const loadImg = src => new Promise(res => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const lum = hex => { const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return 0; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };

function wrap(x, text, maxW) {
  const out = [];
  for (const para of String(text || '').split('\n')) {
    let line = '';
    for (const w of para.split(/\s+/)) { const t = line ? line + ' ' + w : w; if (x.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
    out.push(line);
  }
  return out;
}
function fitText(x, text, maxW, size, font) { let s = size; x.font = font(s); while (s > 12 && x.measureText(text).width > maxW) { s -= 2; x.font = font(s); } return s; }
function rrect(x, X, Y, W, H, r) { x.beginPath(); x.roundRect ? x.roundRect(X, Y, W, H, r) : x.rect(X, Y, W, H); }

export async function renderReportPages(data, { client = null, note = '', author = '', showNote = true } = {}) {
  const prim = client?.colors?.primary || '#1f3a5f', acc = client?.colors?.secondary || client?.colors?.accent || '#c8a25a';
  const head = client?.fonts?.heading || 'Montserrat', headW = client?.fonts?.headingW || 800, body = 'Montserrat';
  await Promise.all([ensureFont(head, headW).catch(() => {}), ensureFont(body, 500).catch(() => {}), ensureFont(body, 700).catch(() => {})]);
  const HF = s => `${headW} ${s}px "${head}", Montserrat, sans-serif`, BF = (s, w = 500) => `${w} ${s}px "${body}", sans-serif`;
  const onPrim = lum(prim) > 0.6 ? '#16181d' : '#ffffff';
  let logo = null;
  if (client?.logos) {
    const L = client.logos; const pick = onPrim === '#ffffff' ? (L.white || L.color || L.original) : (L.color || L.black || L.original);
    if (pick?.assetId) logo = await assetCanvas(pick.assetId, 900).catch(() => null);
  }
  const pages = reportPages(data);
  const thumbs = new Map();
  await Promise.all(data.works.map(async w => thumbs.set(w.id, await loadImg(w.thumb))));
  const total = pages.length;
  const canvases = [];
  const W = PAGE.w, H = PAGE.h, M = 90;
  const footer = (x, i) => {
    x.fillStyle = '#8a8f99'; x.font = BF(20); x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    x.fillText([author ? 'Hazırlayan: ' + author : '', 'Layerline ile hazırlandı'].filter(Boolean).join(' · '), M, H - 50);
    x.textAlign = 'right'; x.fillText(`${i + 1} / ${total}`, W - M, H - 50); x.textAlign = 'left';
  };
  const band = (x, title, sub) => {
    x.fillStyle = prim; x.fillRect(0, 0, W, 170);
    x.fillStyle = acc; x.fillRect(0, 170, W, 8);
    x.fillStyle = onPrim; x.textBaseline = 'alphabetic';
    fitText(x, title, W - 2 * M - (logo ? 220 : 0), 46, HF); x.fillText(title, M, 92);
    x.font = BF(24); x.globalAlpha = 0.85; x.fillText(sub, M, 134); x.globalAlpha = 1;
    if (logo) { const lh = 90, lw = Math.min(200, lh * logo.width / logo.height); x.drawImage(logo, W - M - lw, 40 + (lh - lw * logo.height / logo.width) / 2, lw, lw * logo.height / logo.width); }
  };
  for (let i = 0; i < pages.length; i++) {
    const pg = pages[i];
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
    const who = client?.name || 'Tüm müşteriler';
    if (pg.kind === 'cover') {
      x.fillStyle = prim; x.fillRect(0, 0, W, 560);
      x.fillStyle = acc; x.fillRect(0, 560, W, 12);
      let y = 120;
      if (logo) { const lh = 150, lw = Math.min(520, lh * logo.width / logo.height), rh = lw * logo.height / logo.width; x.drawImage(logo, M, y, lw, rh); y += rh + 50; } else y += 40;
      x.fillStyle = onPrim; x.textBaseline = 'alphabetic';
      const ns = fitText(x, who, W - 2 * M, 84, HF); x.fillText(who, M, y + ns); y += ns + 30;
      x.font = BF(34, 700); x.fillText('Aylık sosyal medya raporu', M, y + 34); y += 70;
      x.font = BF(30); x.globalAlpha = 0.85; x.fillText(data.label, M, y + 30); x.globalAlpha = 1;
      // özet kartları
      const T = data.totals;
      const cards = [['Hazırlanan tasarım', T.works], ['Takvimdeki gönderi', T.posts], ['Paylaşıldı', T.posted], ['Dışa aktarılan dosya', T.files]];
      const cw = (W - 2 * M - 3 * 24) / 4, cy = 630, ch = 220;
      cards.forEach(([lbl, n], k) => {
        const cx = M + k * (cw + 24);
        x.fillStyle = '#f4f5f7'; rrect(x, cx, cy, cw, ch, 22); x.fill();
        x.fillStyle = k === 2 ? STATUS_COL.posted : prim; x.font = HF(92); x.fillText(String(n), cx + 28, cy + 120);
        x.fillStyle = '#4a4f5a'; x.font = BF(24, 700);
        wrap(x, lbl, cw - 50).slice(0, 2).forEach((ln, j) => x.fillText(ln, cx + 28, cy + 160 + j * 30));
      });
      // haftalık dağılım
      let y2 = 920;
      x.fillStyle = '#16181d'; x.font = BF(30, 700); x.fillText('Haftalara göre gönderiler', M, y2); y2 += 30;
      const maxW = Math.max(1, ...data.weeks), bw = (W - 2 * M - 4 * 30) / 5, bh = 200;
      data.weeks.forEach((n, k) => {
        const bx = M + k * (bw + 30), hh = Math.round(bh * n / maxW);
        x.fillStyle = '#eef0f3'; rrect(x, bx, y2 + 20, bw, bh, 14); x.fill();
        if (n) { x.fillStyle = prim; rrect(x, bx, y2 + 20 + bh - hh, bw, hh, 14); x.fill(); }
        x.font = BF(26, 700); x.textAlign = 'center'; if (hh > 56) { x.fillStyle = onPrim; x.fillText(String(n), bx + bw / 2, y2 + 20 + bh - hh + 40); } else { x.fillStyle = '#16181d'; x.fillText(String(n), bx + bw / 2, y2 + 20 + bh - hh - 12); }
        x.fillStyle = '#6b717c'; x.font = BF(20); x.fillText(['1–7', '8–14', '15–21', '22–28', '29+'][k], bx + bw / 2, y2 + bh + 52); x.textAlign = 'left';
      });
      y2 += bh + 140;
      // iş türleri ve durum
      x.fillStyle = '#16181d'; x.font = BF(30, 700); x.fillText('İş türleri', M, y2);
      x.fillText('Gönderi durumu', W / 2 + 20, y2);
      x.font = BF(24);
      (data.kinds.length ? data.kinds : [['henüz iş yok', 0]]).slice(0, 5).forEach(([k, n], j) => { x.fillStyle = '#3b404a'; x.fillText(n ? `${n} × ${k}` : k, M, y2 + 46 + j * 36); });
      [['posted', T.posted], ['ready', T.ready], ['plan', T.planned]].forEach(([s, n], j) => {
        const yy = y2 + 46 + j * 36; x.fillStyle = STATUS_COL[s]; x.beginPath(); x.arc(W / 2 + 32, yy - 8, 9, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#3b404a'; x.fillText(`${STATUSES.find(t => t.id === s).label}: ${n}`, W / 2 + 54, yy);
      });
      y2 += 46 + 5 * 36 + 20;
      if (showNote && note.trim()) {
        const lines = (x.font = BF(24), wrap(x, note.trim(), W - 2 * M - 60)).slice(0, 7);
        const nh = 70 + lines.length * 34;
        x.fillStyle = '#f7f4ec'; rrect(x, M, y2, W - 2 * M, nh, 20); x.fill();
        x.fillStyle = acc; x.fillRect(M, y2 + 20, 6, nh - 40);
        x.fillStyle = '#16181d'; x.font = BF(26, 700); x.fillText('Bu ayın notu', M + 30, y2 + 48);
        x.font = BF(24); x.fillStyle = '#3b404a'; lines.forEach((ln, j) => x.fillText(ln, M + 30, y2 + 88 + j * 34));
      }
    } else if (pg.kind === 'works') {
      band(x, `${who} · ${data.label}`, `Bu ay hazırlanan işler (${pg.from + 1}–${pg.from + pg.items.length} / ${data.works.length})`);
      const cols = 3, gap = 36, cw = (W - 2 * M - (cols - 1) * gap) / cols, ch = 310, top = 230;
      pg.items.forEach((w, k) => {
        const cx = M + (k % cols) * (cw + gap), cy = top + Math.floor(k / cols) * (ch + 40);
        x.fillStyle = '#f1f2f5'; rrect(x, cx, cy, cw, ch - 70, 16); x.fill();
        const im = thumbs.get(w.id);
        if (im) { const s = Math.min((cw - 20) / im.width, (ch - 90) / im.height); const iw = im.width * s, ih = im.height * s; x.drawImage(im, cx + (cw - iw) / 2, cy + (ch - 70 - ih) / 2, iw, ih); }
        x.fillStyle = '#16181d'; x.font = BF(22, 700); x.fillText(wrap(x, w.name || 'Adsız çalışma', cw)[0], cx, cy + ch - 34);
        x.fillStyle = '#6b717c'; x.font = BF(19); const d = new Date(w.createdAt || w.updatedAt); x.fillText(`${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}${w.w ? ` · ${w.w}×${w.h}` : ''}`, cx, cy + ch - 8);
      });
    } else {
      band(x, `${who} · ${data.label}`, `İçerik takvimi (${pg.from + 1}–${pg.from + pg.items.length} / ${data.posts.length})`);
      const top = 250, rh = 60;
      x.fillStyle = '#6b717c'; x.font = BF(20, 700);
      x.fillText('TARİH', M, top); x.fillText('SAAT', M + 330, top); x.fillText('GÖNDERİ', M + 440, top); x.textAlign = 'right'; x.fillText('DURUM', W - M, top); x.textAlign = 'left';
      pg.items.forEach((p, k) => {
        const y = top + 30 + k * rh;
        if (k % 2 === 0) { x.fillStyle = '#f6f7f9'; x.fillRect(M - 16, y, W - 2 * M + 32, rh); }
        x.fillStyle = '#16181d'; x.font = BF(22); x.fillText(fmtDay(p.date), M, y + 39); x.fillText(p.time, M + 330, y + 39);
        x.font = BF(22, 700); const tw = W - 2 * M - 440 - 200; let t = p.title || '(başlıksız)'; while (x.measureText(t).width > tw && t.length > 3) t = t.slice(0, -2); if (t !== (p.title || '(başlıksız)')) t += '…'; x.fillText(t, M + 440, y + 39);
        const st = STATUSES.find(s => s.id === p.status)?.label || ''; x.font = BF(19, 700); const sw = x.measureText(st).width + 30;
        x.fillStyle = STATUS_COL[p.status] || '#888'; rrect(x, W - M - sw, y + 13, sw, 34, 17); x.fill();
        x.fillStyle = '#fff'; x.textAlign = 'center'; x.fillText(st, W - M - sw / 2, y + 37); x.textAlign = 'left';
      });
    }
    footer(x, i);
    canvases.push(c);
  }
  return canvases;
}

export async function buildReportPDF(canvases, { title = 'Aylık rapor', author = '' } = {}) {
  const pages = [];
  for (const c of canvases) {
    const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.88));
    pages.push({ jpeg: new Uint8Array(await b.arrayBuffer()), w: c.width, h: c.height });
  }
  return new Blob([imagesToPDF(pages, { title, author })], { type: 'application/pdf' });
}

export async function openReport(app, { clientId = null } = {}) {
  const clients = await listClients().catch(() => []);
  const last = (await kv.get('reportLast').catch(() => null)) || {};
  const pm = prevMonth();
  const now = new Date();
  // bu ayın ilk haftasındaysak geçen ay, değilse bu ay
  const st = { clientId: clientId || last.clientId || null, year: now.getDate() <= 7 ? pm.year : now.getFullYear(), month: now.getDate() <= 7 ? pm.month : now.getMonth(), note: '', showNote: true };
  if (st.clientId && !clients.some(c => c.id === st.clientId)) st.clientId = null;
  const months = Array.from({ length: 13 }, (_, k) => { const d = new Date(now.getFullYear(), now.getMonth() - k, 1); return { year: d.getFullYear(), month: d.getMonth() }; });
  const author = app.settings?.copyrightName || '';
  const prev = h('div', { class: 'rep-prev', id: 'rep-prev' });
  const info = h('div', { class: 'tiny', id: 'rep-info' });
  let canvases = [], data = null, busy = false;
  const noteKey = () => `reportNote:${st.clientId || 'all'}:${st.year}-${st.month}`;
  async function compute() {
    const [projects, posts, exportLog] = await Promise.all([listProjects(), listPosts(), kv.get('exportLog').catch(() => [])]);
    data = reportData({ projects, posts, exportLog: exportLog || [], clientId: st.clientId, year: st.year, month: st.month });
    const client = st.clientId ? await getClient(st.clientId) : null;
    canvases = await renderReportPages(data, { client, note: st.note, author, showNote: st.showNote });
    prev.replaceChildren(...canvases.map((c, i) => { const im = h('img', { alt: `Sayfa ${i + 1}`, src: c.toDataURL('image/jpeg', 0.6) }); return im; }));
    const T = data.totals;
    info.textContent = `${canvases.length} sayfa · ${T.works} tasarım, ${T.posts} takvim gönderisi (${T.posted} paylaşıldı), ${T.files} dışa aktarılan dosya`;
  }
  const redraw = async () => { if (busy) return; busy = true; try { await compute(); } catch (e) { console.error(e); toast('Rapor hazırlanamadı: ' + (e.message || e), { kind: 'bad' }); } finally { busy = false; } };
  const cSel = h('select', { class: 'inp', id: 'rep-client', onchange: async () => { st.clientId = cSel.value || null; await loadNote(); redraw(); } },
    h('option', { value: '' }, 'Tüm müşteriler'), clients.map(c => h('option', { value: c.id, selected: st.clientId === c.id }, c.name)));
  const mSel = h('select', { class: 'inp', id: 'rep-month', onchange: async () => { const [y, m] = mSel.value.split('-').map(Number); st.year = y; st.month = m; await loadNote(); redraw(); } },
    months.map(m => h('option', { value: `${m.year}-${m.month}`, selected: m.year === st.year && m.month === st.month }, monthLabel(m.year, m.month))));
  const noteI = h('textarea', { class: 'inp', id: 'rep-note', rows: 4, placeholder: 'Bu ay öne çıkanlar, gelecek ayın planı, müşteriye notun (isteğe bağlı)', onchange: () => { st.note = noteI.value; kv.set(noteKey(), st.note).catch(() => {}); redraw(); } });
  async function loadNote() { st.note = (await kv.get(noteKey()).catch(() => '')) || ''; noteI.value = st.note; }
  async function save() {
    if (!data) await compute();
    const b = document.getElementById('rep-pdf'); b && (b.disabled = true);
    try {
      toast('PDF hazırlanıyor…', { ms: 1500 });
      const who = clients.find(c => c.id === st.clientId)?.name || 'Tum-musteriler';
      const blob = await buildReportPDF(canvases, { title: `${who} ${data.label} aylık rapor`, author });
      const name = `${safeFileName(who)}_${st.year}-${String(st.month + 1).padStart(2, '0')}_rapor.pdf`;
      await kv.set('reportLast', { clientId: st.clientId }).catch(() => {});
      await shareOrDownload([new File([blob], name, { type: 'application/pdf' })], { title: name });
    } catch (e) { console.error(e); toast('PDF oluşturulamadı: ' + (e.message || e), { kind: 'bad' }); }
    finally { b && (b.disabled = false); }
  }
  await loadNote();
  sheet({
    title: 'Aylık rapor', full: true, cls: 'rep-sheet',
    body: h('div', { class: 'col', id: 'rep-edit' },
      h('div', { class: 'grid2' }, cSel, mSel),
      noteI,
      Object.assign(toggle('Notu kapağa yaz', st.showNote, v => { st.showNote = v; redraw(); }), { id: 'rep-shownote' }),
      info,
      btn('PDF olarak kaydet / paylaş', save, { icon: 'download', cls: 'primary block', id: 'rep-pdf' }),
      h('div', { class: 'tiny' }, 'O ay hazırlanan tasarımlar, içerik takvimindeki gönderiler ve dışa aktarılan dosya sayısı otomatik toplanır. Takvimde gönderiyi “Paylaşıldı” yaparsan rapora öyle geçer.'),
      prev),
  });
  redraw();
  return { get data() { return data; }, get canvases() { return canvases; }, save, redraw };
}
