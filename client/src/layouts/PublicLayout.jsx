import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useT } from '../i18n';
import { useAuth } from '../contexts/AuthContext';
import { useConfig } from '../contexts/ConfigContext';
import { Logo, LanguageSwitcher } from '../components/common';

const links = [
  { to: '/home', label: 'nav.home', end: true },
  { to: '/courses', label: 'nav.courses' },
  { to: '/resources', label: 'nav.library' },
  { to: '/scholarships', label: 'nav.scholarships' },
  { to: '/about', label: 'nav.about' },
  { to: '/contact', label: 'nav.contact' },
];

// Sign-in / account pages are shown bare: no site header or footer.
const BARE = ['/', '/login', '/register', '/forgot-password'];
const isBare = (p) => BARE.includes(p) || p.startsWith('/reset-password') || p.startsWith('/verify-email');

export default function PublicLayout() {
  const { pathname } = useLocation();
  const bare = isBare(pathname);
  const t = useT();
  const { user } = useAuth();
  const { maintenanceMode } = useConfig();
  const [open, setOpen] = useState(false);
  const linkCls = ({ isActive }) => `rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'text-brand-700' : 'text-slate-600 hover:text-slate-900'}`;

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[100] focus:rounded focus:bg-white focus:px-3 focus:py-2">{t('app.skip')}</a>
      {maintenanceMode && <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">The platform is in maintenance mode. Some features may be unavailable.</div>}
      {!bare && <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
            {links.map((l) => <NavLink key={l.to} to={l.to} end={l.end} className={linkCls}>{t(l.label)}</NavLink>)}
          </nav>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            {user ? (
              <Link to="/app" className="btn-primary hidden sm:inline-flex">{t('nav.dashboard')}</Link>
            ) : (
              <>
                <Link to="/login" className="btn-ghost hidden sm:inline-flex">{t('nav.login')}</Link>
                <Link to="/register" className="btn-primary hidden sm:inline-flex">{t('nav.register')}</Link>
              </>
            )}
            <button className="rounded-md p-2 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(!open)} aria-label={open ? t('nav.closeMenu') : t('nav.openMenu')} aria-expanded={open}>
              {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
        {open && (
          <nav className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden" aria-label="Mobile">
            <div className="flex flex-col gap-1">
              {links.map((l) => <NavLink key={l.to} to={l.to} end={l.end} className={linkCls} onClick={() => setOpen(false)}>{t(l.label)}</NavLink>)}
              <div className="mt-2 flex gap-2">
                {user ? <Link to="/app" className="btn-primary flex-1" onClick={() => setOpen(false)}>{t('nav.dashboard')}</Link> : (
                  <>
                    <Link to="/login" className="btn-secondary flex-1" onClick={() => setOpen(false)}>{t('nav.login')}</Link>
                    <Link to="/register" className="btn-primary flex-1" onClick={() => setOpen(false)}>{t('nav.register')}</Link>
                  </>
                )}
              </div>
            </div>
          </nav>
        )}
      </header>}

      <main id="main" className="flex-1"><Outlet /></main>

      {!bare && <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-4">
          <div className="md:col-span-2">
            <Logo />
            <p className="mt-3 max-w-md text-sm text-slate-500">{t('footer.about')}</p>
            <p className="mt-2 text-sm font-semibold text-brand-700">{t('app.tagline')}</p>
          </div>
          <div>
            <h3 className="mb-3 text-sm font-semibold">{t('footer.platform')}</h3>
            <ul className="space-y-2 text-sm text-slate-500">
              <li><Link className="hover:text-slate-800" to="/courses">{t('nav.courses')}</Link></li>
              <li><Link className="hover:text-slate-800" to="/resources">{t('nav.library')}</Link></li>
              <li><Link className="hover:text-slate-800" to="/scholarships">{t('nav.scholarships')}</Link></li>
              <li><Link className="hover:text-slate-800" to="/help">{t('nav.help')}</Link></li>
              <li><Link className="hover:text-slate-800" to="/faq">{t('nav.faq')}</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="mb-3 text-sm font-semibold">{t('footer.legal')}</h3>
            <ul className="space-y-2 text-sm text-slate-500">
              <li><Link className="hover:text-slate-800" to="/about">{t('nav.about')}</Link></li>
              <li><Link className="hover:text-slate-800" to="/contact">{t('nav.contact')}</Link></li>
              <li><Link className="hover:text-slate-800" to="/terms">{t('nav.terms')}</Link></li>
              <li><Link className="hover:text-slate-800" to="/privacy">{t('nav.privacy')}</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-100 py-4 text-center text-xs text-slate-400">{t('footer.rights', { year: new Date().getFullYear() })}</div>
      </footer>}
    </div>
  );
}
