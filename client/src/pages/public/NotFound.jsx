import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useT } from '../../i18n';
import { useAuth } from '../../contexts/AuthContext';

export default function NotFound() {
  const t = useT();
  const { user } = useAuth();
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center">
      <Compass className="mb-4 h-14 w-14 text-brand-300" aria-hidden="true" />
      <p className="text-sm font-semibold text-brand-700">404</p>
      <h1 className="mt-1 text-3xl font-bold tracking-tight">{t('err.notFound')}</h1>
      <p className="mt-2 text-slate-600">{t('err.notFoundText')}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to={user ? '/app' : '/'} className="btn-primary">{user ? t('nav.dashboard') : t('nav.home')}</Link>
        <Link to="/resources" className="btn-secondary">{t('nav.library')}</Link>
        <Link to="/help" className="btn-secondary">{t('nav.help')}</Link>
      </div>
    </div>
  );
}
