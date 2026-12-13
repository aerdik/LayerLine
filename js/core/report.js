// Aylık müşteri raporu: o ay hazırlanan işler, takvimdeki gönderiler ve dışa aktarmalar.
// Saf veri: arayüz ve PDF bundan sayfa çizer.
import { MONTHS } from './calendar.js';

export const monthRange = (year, month) => {
  const from = new Date(year, month, 1).getTime(), to = new Date(year, month + 1, 1).getTime();
  const pad = n => String(n).padStart(2, '0');
  return { from, to, fromYmd: `${year}-${pad(month + 1)}-01`, toYmd: `${year}-${pad(month + 1)}-${pad(new Date(year, month + 1, 0).getDate())}` };
};
export const monthLabel = (year, month) => `${MONTHS[month]} ${year}`;
export const prevMonth = (d = new Date()) => { const m = d.getMonth() - 1; return m < 0 ? { year: d.getFullYear() - 1, month: 11 } : { year: d.getFullYear(), month: m }; };

// exportLog kaydı: { docId, clientId, at, n, name }
export function logExport(log, entry, max = 3000) {
  const next = [...(log || []), { docId: entry.docId || null, clientId: entry.clientId || null, at: entry.at || Date.now(), n: Math.max(1, entry.n | 0), name: String(entry.name || '').slice(0, 80) }];
  return next.length > max ? next.slice(next.length - max) : next;
}

export function reportData({ projects = [], posts = [], exportLog = [], clientId = null, year, month }) {
  const r = monthRange(year, month);
  const inMonth = t => t >= r.from && t < r.to;
  const mine = x => !clientId || x.clientId === clientId;
  const works = projects.filter(p => !p.trashedAt && mine(p) && (inMonth(p.updatedAt || 0) || inMonth(p.createdAt || 0)))
    .sort((a, b) => (a.createdAt || a.updatedAt) - (b.createdAt || b.updatedAt));
  const monthPosts = posts.filter(p => mine(p) && p.date >= r.fromYmd && p.date <= r.toYmd).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const ex = exportLog.filter(e => mine(e) && inMonth(e.at));
  const byStatus = { plan: 0, ready: 0, posted: 0 };
  for (const p of monthPosts) byStatus[p.status] = (byStatus[p.status] || 0) + 1;
  // haftalara dağılım (1-7, 8-14, 15-21, 22-28, 29+)
  const weeks = [0, 0, 0, 0, 0];
  for (const p of monthPosts) weeks[Math.min(4, Math.floor((+p.date.slice(8) - 1) / 7))]++;
  const kinds = {};
  for (const w of works) { const k = !w.w || !w.h ? 'diğer' : w.h / w.w > 1.6 ? 'hikâye / reels' : w.w / w.h > 1.6 ? 'carousel / geniş' : Math.abs(w.w - w.h) < 2 ? 'kare gönderi' : 'dikey gönderi'; kinds[k] = (kinds[k] || 0) + 1; }
  return {
    label: monthLabel(year, month), year, month, clientId,
    works, posts: monthPosts, exports: ex,
    totals: { works: works.length, posts: monthPosts.length, posted: byStatus.posted, ready: byStatus.ready, planned: byStatus.plan, files: ex.reduce((s, e) => s + e.n, 0), exportRuns: ex.length },
    weeks, kinds: Object.entries(kinds).sort((a, b) => b[1] - a[1]),
  };
}

// Sayfalara böl: kapak + işler (sayfa başına perPage küçük resim) + takvim listesi (sayfa başına rows satır)
export function reportPages(data, { perPage = 12, rows = 22 } = {}) {
  const pages = [{ kind: 'cover' }];
  for (let i = 0; i < data.works.length; i += perPage) pages.push({ kind: 'works', items: data.works.slice(i, i + perPage), from: i });
  for (let i = 0; i < data.posts.length; i += rows) pages.push({ kind: 'posts', items: data.posts.slice(i, i + rows), from: i });
  return pages;
}
