import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bookmark, BookmarkCheck, ClipboardList, File, FileText, Presentation, ShieldAlert, ShieldCheck, Video } from 'lucide-react';
import { useI18n, useT } from '../../i18n';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { post, getErrorMessage } from '../../services/api';
import { Badge } from '../ui';
import { useLinks } from '../common';
import { daysUntil, formatDate } from '../../utils/format';

/** Page container: padded/centered in the public layout, flush inside the dashboard. */
export function Page({ children, wide = false }) {
  const { inApp } = useLinks();
  return <div className={inApp ? '' : `mx-auto ${wide ? 'max-w-7xl' : 'max-w-6xl'} px-4 py-8 sm:px-6`}>{children}</div>;
}

/** Only http(s) URLs may become links. Returns the normalised URL or null. */
export function safeUrl(u) {
  if (!u || typeof u !== 'string') return null;
  try {
    const x = new URL(u.trim());
    return x.protocol === 'http:' || x.protocol === 'https:' ? x.href : null;
  } catch { return null; }
}

/** Extract a YouTube video id from watch / youtu.be / embed / shorts URLs. */
export function youtubeId(u) {
  const href = safeUrl(u);
  if (!href) return null;
  const x = new URL(href);
  const host = x.hostname.replace(/^www\.|^m\./, '');
  let id = null;
  if (host === 'youtu.be') id = x.pathname.slice(1).split('/')[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (x.pathname === '/watch') id = x.searchParams.get('v');
    else { const m = x.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/); id = m ? m[1] : null; }
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

export function VideoEmbed({ url, title }) {
  const id = youtubeId(url);
  if (!id) return null;
  return (
    <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
      <iframe className="h-full w-full" src={`https://www.youtube-nocookie.com/embed/${id}`} title={title || 'Video'}
        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" loading="lazy" />
    </div>
  );
}

const TYPE_ICONS = { notes: FileText, document: File, presentation: Presentation, video: Video, past_paper: ClipboardList, other: File };
export function TypeIcon({ type, className = 'h-5 w-5' }) {
  const Icon = TYPE_ICONS[type] || File;
  return <Icon className={className} aria-hidden="true" />;
}
export function useTypeLabel() {
  const t = useT();
  return (type) => t(`disc.type.${type}`);
}

/** Original language label of a resource/course (content is never translated). */
export function useLangLabel() {
  const t = useT();
  return (code) => (code ? t(`disc.lang.${code}`) : '');
}

/** Bookmark toggle. Guests are sent to the login page. */
export function BookmarkButton({ targetType, target, value, onChange, size = 'sm' }) {
  const { user } = useAuth();
  const t = useT();
  const toast = useToast();
  const nav = useNavigate();
  const loc = useLocation();
  const [busy, setBusy] = useState(false);
  const click = async (e) => {
    e.preventDefault(); e.stopPropagation();
    if (!user) { nav('/login', { state: { from: loc.pathname + loc.search } }); return; }
    setBusy(true);
    try {
      const res = await post('/bookmarks/toggle', { targetType, target });
      onChange?.(res.data.bookmarked);
      toast.success(res.data.bookmarked ? t('disc.bookmark.added') : t('disc.bookmark.removed'));
    } catch (err) { toast.error(getErrorMessage(err)); } finally { setBusy(false); }
  };
  const Icon = value ? BookmarkCheck : Bookmark;
  const label = value ? t('disc.bookmark.remove') : t('disc.bookmark.add');
  return (
    <button type="button" onClick={click} disabled={busy} aria-pressed={!!value} aria-label={label} title={label}
      className={`inline-flex items-center gap-1.5 rounded-lg ${size === 'sm' ? 'p-2' : 'border border-slate-300 bg-white px-3 py-2 text-sm font-semibold'} ${value ? 'text-brand-700' : 'text-slate-500'} hover:bg-slate-100 disabled:opacity-50`}>
      <Icon className="h-5 w-5" aria-hidden="true" />{size !== 'sm' && label}
    </button>
  );
}

export function VerificationBadge({ status, verifiedAt }) {
  const t = useT();
  const { lang } = useI18n();
  const verified = status === 'verified';
  const tip = verified ? t('disc.verify.verifiedTip', { date: verifiedAt ? formatDate(verifiedAt, lang) : '—' }) : t('disc.verify.unverifiedTip');
  const Icon = verified ? ShieldCheck : ShieldAlert;
  return (
    <span title={tip}>
      <Badge tone={verified ? 'green' : 'amber'}><Icon className="h-3.5 w-3.5" aria-hidden="true" />{verified ? t('status.verified') : t('status.unverified')}<span className="sr-only">. {tip}</span></Badge>
    </span>
  );
}

export function DeadlineBadge({ deadline }) {
  const t = useT();
  if (!deadline) return <Badge>{t('disc.sch.noDeadline')}</Badge>;
  const d = daysUntil(deadline);
  if (d === null) return null;
  if (d < 0) return <Badge tone="gray">{t('disc.sch.closed')}</Badge>;
  if (d === 0) return <Badge tone="red">{t('disc.sch.today')}</Badge>;
  return <Badge tone={d <= 7 ? 'red' : d <= 30 ? 'amber' : 'green'}>{t('disc.sch.daysLeft', { count: d })}</Badge>;
}

export function Disclaimer() {
  const t = useT();
  return (
    <div role="note" className="mb-6 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />
      <div>
        <p className="font-semibold">{t('disc.sch.disclaimerTitle')}</p>
        <p className="mt-1">{t('disc.sch.disclaimer')}</p>
      </div>
    </div>
  );
}
