import { useState } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import { Menu, X, LogOut, MailWarning } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useConfig } from '../contexts/ConfigContext';
import { useT } from '../i18n';
import { NAV } from '../utils/nav';
import { Logo, LanguageSwitcher, NotificationBell } from '../components/common';

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const { aiAvailable, maintenanceMode } = useConfig();
  const t = useT();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const items = (NAV[user.role] || []).filter((i) => (i.requires !== 'ai' || aiAvailable) && (!i.perm || user.role !== 'admin' || (user.permissions || []).includes(i.perm)));

  const doLogout = async () => { await logout(); nav('/login'); };
  const linkCls = ({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-brand-50 text-brand-800' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`;

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
        <Logo to="/app" />
        <button className="rounded p-1 text-slate-500 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(false)} aria-label={t('nav.closeMenu')}><X className="h-5 w-5" /></button>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Dashboard">
        {items.map((i) => (
          <NavLink key={i.to} to={i.to} end={i.end} className={linkCls} onClick={() => setOpen(false)}>
            <i.icon className="h-5 w-5 shrink-0" aria-hidden="true" /> {t(i.label)}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-slate-200 p-3">
        <div className="mb-2 flex items-center gap-3 px-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-700" aria-hidden="true">{user.name?.[0]?.toUpperCase()}</div>
          <div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{user.name}</p><p className="truncate text-xs text-slate-500">{t(`role.${user.role}`)}</p></div>
        </div>
        <button onClick={doLogout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"><LogOut className="h-5 w-5" /> {t('nav.logout')}</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[100] focus:rounded focus:bg-white focus:px-3 focus:py-2">{t('app.skip')}</a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-slate-200 bg-white lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-white shadow-xl">{sidebar}</aside>
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <button className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)} aria-label={t('nav.openMenu')}><Menu className="h-6 w-6" /></button>
          <p className="hidden text-sm text-slate-500 lg:block">{t('app.tagline')}</p>
          <div className="flex items-center gap-2"><LanguageSwitcher /><NotificationBell /></div>
        </header>
        {maintenanceMode && <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">The platform is in maintenance mode. Some features may be unavailable.</div>}
        {!user.emailVerified && (
          <div className="flex items-center gap-2 bg-sky-50 px-4 py-2 text-sm text-sky-900"><MailWarning className="h-4 w-4 shrink-0" /> Your email is not verified yet. <Link to="/app/profile" className="font-semibold underline">Verify now</Link></div>
        )}
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6"><Outlet /></main>
      </div>
    </div>
  );
}
