const LOCALES = { en: 'en-GB', rw: 'rw-RW', fr: 'fr-FR' };
const safe = (d) => { const x = new Date(d); return Number.isNaN(x.getTime()) ? null : x; };

export function formatDate(d, lang = 'en', opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  const x = safe(d); if (!x) return '—';
  try { return x.toLocaleDateString(LOCALES[lang] || 'en-GB', opts); } catch { return x.toLocaleDateString('en-GB', opts); }
}
export function formatDateTime(d, lang = 'en') {
  return formatDate(d, lang, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
export function timeAgo(d) {
  const x = safe(d); if (!x) return '';
  const s = Math.round((Date.now() - x.getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return formatDate(x);
}
export function daysUntil(d) {
  const x = safe(d); if (!x) return null;
  return Math.ceil((x.getTime() - Date.now()) / 86400000);
}
export const fmtPct = (n) => (n === null || n === undefined ? '—' : `${Math.round(n * 10) / 10}%`);
export function fileSize(bytes) {
  if (!bytes) return '';
  const u = ['B', 'KB', 'MB', 'GB']; let i = 0; let n = bytes;
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
  return `${n.toFixed(i ? 1 : 0)} ${u[i]}`;
}
/** Convert an ISO date to the value format used by <input type="datetime-local">. */
export function toLocalInput(d) {
  const x = safe(d); if (!x) return '';
  const off = x.getTimezoneOffset() * 60000;
  return new Date(x.getTime() - off).toISOString().slice(0, 16);
}
export const toDateInput = (d) => (safe(d) ? toLocalInput(d).slice(0, 10) : '');
export const titleCase = (s = '') => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
