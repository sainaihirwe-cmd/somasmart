import { Link, Navigate } from 'react-router-dom';
import { BookOpenCheck, School, ShieldCheck, GraduationCap } from 'lucide-react';
import { useT } from '../../i18n';
import { useAuth } from '../../contexts/AuthContext';
import { useConfig } from '../../contexts/ConfigContext';
import { PageLoader } from '../../components/ui';

const CARDS = [
  { role: 'school', icon: School, register: true },
  { role: 'teacher', icon: BookOpenCheck, register: true },
  { role: 'super_admin', icon: ShieldCheck, register: false },
];

/** Default landing page for signed-out visitors: create an account or log in as School, Teacher or Super Administrator. */
export default function Welcome() {
  const t = useT();
  const { user, loading } = useAuth();
  const { registrationOpen } = useConfig();
  if (loading) return <PageLoader />;
  if (user) return <Navigate to="/app" replace />;
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="mb-10 text-center">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">{t('welcome.title')}</h1>
        <p className="mt-2 text-slate-600">{t('welcome.subtitle')}</p>
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        {CARDS.map(({ role, icon: Icon, register }) => (
          <section key={role} className="card flex flex-col p-6 text-center" aria-labelledby={`w-${role}`}>
            <Icon className="mx-auto h-10 w-10 text-brand-600" aria-hidden="true" />
            <h2 id={`w-${role}`} className="mt-3 text-lg font-semibold text-slate-900">{t(`role.${role}`)}</h2>
            <p className="mt-1 flex-1 text-sm text-slate-600">{t(`welcome.${role}`)}</p>
            <div className="mt-5 space-y-2">
              <Link to="/login" className="btn-primary w-full">{t('nav.login')}</Link>
              {register && registrationOpen && <Link to={`/register?role=${role}`} className="btn-secondary w-full">{t('public.auth.createAccount')}</Link>}
              {!register && <p className="text-xs text-slate-500">{t('welcome.noSignup')}</p>}
            </div>
          </section>
        ))}
      </div>
      <p className="mt-8 text-center text-sm text-slate-600">
        <GraduationCap className="mr-1 inline h-4 w-4" aria-hidden="true" />{t('welcome.student')}{' '}
        <Link to="/register" className="font-semibold text-brand-700 hover:underline">{t('public.auth.createAccount')}</Link> · <Link to="/home" className="font-semibold text-brand-700 hover:underline">{t('welcome.explore')}</Link>
      </p>
    </div>
  );
}
