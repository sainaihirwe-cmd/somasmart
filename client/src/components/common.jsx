import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Bell, Globe, ShieldAlert } from 'lucide-react';
import { useI18n, useT, LANGUAGES } from '../i18n';
import { useAuth } from '../contexts/AuthContext';
import { get, patch } from '../services/api';
import { PageLoader, EmptyState } from './ui';

export function Logo({ to = '/', light = false }) {
  const t = useT();
  return (
    <Link to={to} className="flex items-center gap-2" aria-label={t('app.name')}>
      <svg viewBox="0 0 64 64" className="h-8 w-8" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#0f766e" /><path d="M14 40l18-18 18 18" fill="none" stroke="#fcd34d" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /><path d="M20 48h24" stroke="#fff" strokeWidth="5" strokeLinecap="round" /></svg>
      <span className={`text-lg font-extrabold tracking-tight ${light ? 'text-white' : 'text-slate-900'}`}>Soma<span className="text-brand-600">Smart</span></span>
    </Link>
  );
}

/** Language selector. Persists to localStorage and (when logged in) to the user's profile. */
export function LanguageSwitcher() {
  const { lang, setLang } = useI18n();
  const t = useT();
  const { user } = useAuth();
  const change = (code) => {
    setLang(code);
    if (user && user.language !== code) patch('/users/me', { language: code }).catch(() => {});
  };
  return (
    <label className="relative flex items-center">
      <Globe className="pointer-events-none absolute left-2 h-4 w-4 text-slate-500" aria-hidden="true" />
      <span className="sr-only">{t('lang.select')}</span>
      <select value={lang} onChange={(e) => change(e.target.value)} className="appearance-none rounded-md border border-slate-300 bg-white py-1.5 pl-7 pr-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
        {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.short}</option>)}
      </select>
    </label>
  );
}

/** Bell with the unread count (polls every minute). */
export function NotificationBell() {
  const t = useT();
  const [n, setN] = useState(0);
  const { user } = useAuth();
  const loc = useLocation();
  useEffect(() => {
    let alive = true;
    const load = () => get('/notifications/unread-count').then((r) => alive && setN(r.data.unread)).catch(() => {});
    load();
    const id = setInterval(load, 60000);
    return () => { alive = false; clearInterval(id); };
  }, [user?._id, loc.pathname]);
  return (
    <Link to="/app/notifications" className="relative rounded-full p-2 text-slate-600 hover:bg-slate-100" aria-label={`${t('notif.title')}${n ? ` (${n})` : ''}`}>
      <Bell className="h-5 w-5" />
      {n > 0 && <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">{n > 99 ? '99+' : n}</span>}
    </Link>
  );
}

/** Route guard: requires login and (optionally) one of the given roles. */
export function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  const t = useT();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
  if (roles && !roles.includes(user.role)) {
    return <div className="p-6"><EmptyState icon={ShieldAlert} title={t('err.forbidden')} action={<Link to="/app" className="btn-primary">{t('nav.dashboard')}</Link>} /></div>;
  }
  return children;
}

/** Links that stay inside the dashboard when the current page is under /app, or public otherwise. */
export function useLinks() {
  const inApp = useLocation().pathname.startsWith('/app');
  return {
    inApp,
    library: inApp ? '/app/library' : '/resources',
    scholarships: inApp ? '/app/scholarships' : '/scholarships',
    courses: inApp ? '/app/courses' : '/courses',
  };
}
