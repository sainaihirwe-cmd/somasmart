import { Link } from 'react-router-dom';
import { Award, BarChart3, BookOpen, Bot, CalendarCheck, ClipboardCheck, Download, GraduationCap, Languages, Library, School, Users } from 'lucide-react';
import { useT } from '../../i18n';
import { useAuth } from '../../contexts/AuthContext';
import { useFetch } from '../../hooks/useFetch';
import { ErrorState } from '../../components/ui';
import { TypeIcon, useTypeLabel } from '../../components/discovery/shared';

const FEATURES = [
  { key: 'library', icon: Library }, { key: 'courses', icon: GraduationCap }, { key: 'exams', icon: ClipboardCheck }, { key: 'scholarships', icon: Award },
  { key: 'planner', icon: CalendarCheck }, { key: 'analytics', icon: BarChart3 }, { key: 'ai', icon: Bot }, { key: 'bilingual', icon: Languages },
];
const STATS = [
  { key: 'students', icon: Users }, { key: 'teachers', icon: BookOpen }, { key: 'schools', icon: School }, { key: 'courses', icon: GraduationCap },
  { key: 'resources', icon: Library }, { key: 'exams', icon: ClipboardCheck }, { key: 'scholarships', icon: Award },
];

export default function Home() {
  const t = useT();
  const { user } = useAuth();
  const typeLabel = useTypeLabel();
  const { data, loading, error, reload } = useFetch('/public/stats');

  return (
    <>
      {/* Hero */}
      <section className="bg-gradient-to-br from-brand-800 via-brand-700 to-brand-600 text-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
          <p className="mb-3 inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide">{t('public.home.badge')}</p>
          <h1 className="max-w-3xl text-4xl font-extrabold tracking-tight text-white sm:text-5xl">{t('public.home.heroTitle')}</h1>
          <p className="mt-3 text-xl font-semibold text-accent-300">{t('app.tagline')}</p>
          <p className="mt-4 max-w-2xl text-base text-brand-50 sm:text-lg">{t('public.home.heroText')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {user ? <Link to="/app" className="btn bg-white text-brand-800 hover:bg-brand-50">{t('nav.dashboard')}</Link> : (
              <>
                <Link to="/register" className="btn bg-white text-brand-800 hover:bg-brand-50">{t('public.home.ctaRegister')}</Link>
                <Link to="/login" className="btn border border-white/60 text-white hover:bg-white/10">{t('nav.login')}</Link>
              </>
            )}
            <Link to="/resources" className="btn text-white hover:bg-white/10">{t('public.home.ctaBrowse')}</Link>
          </div>
        </div>
      </section>

      {/* Stats (real numbers from the API) */}
      <section className="border-b border-slate-200 bg-white" aria-labelledby="stats-h">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <h2 id="stats-h" className="mb-6 text-center text-sm font-semibold uppercase tracking-wide text-slate-500">{t('public.home.statsTitle')}</h2>
          {error ? <ErrorState message={error} onRetry={reload} /> : (
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
              {STATS.map(({ key, icon: Icon }) => (
                <div key={key} className="rounded-xl bg-slate-50 p-4 text-center">
                  <Icon className="mx-auto mb-1 h-5 w-5 text-brand-600" aria-hidden="true" />
                  <dd className="text-2xl font-bold text-slate-900">{loading ? <span className="inline-block h-7 w-10 animate-pulse rounded bg-slate-200" aria-label={t('state.loading')} /> : Number(data?.[key] || 0).toLocaleString()}</dd>
                  <dt className="text-xs text-slate-500">{t(`public.home.stat.${key}`)}</dt>
                </div>
              ))}
            </dl>
          )}
        </div>
      </section>

      {/* Mission */}
      <section className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight">{t('public.home.missionTitle')}</h2>
        <p className="mt-4 text-lg text-slate-600">{t('public.home.missionText')}</p>
      </section>

      {/* Features */}
      <section className="bg-white py-16" aria-labelledby="feat-h">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 id="feat-h" className="mb-10 text-center text-3xl font-bold tracking-tight">{t('public.home.featuresTitle')}</h2>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ key, icon: Icon }) => (
              <li key={key} className="card p-5">
                <span className="mb-3 inline-flex rounded-xl bg-brand-50 p-3 text-brand-700"><Icon className="h-6 w-6" aria-hidden="true" /></span>
                <h3 className="font-semibold">{t(`public.home.feat.${key}.title`)}</h3>
                <p className="mt-1 text-sm text-slate-600">{t(`public.home.feat.${key}.text`)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Levels / categories (from real data) */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6" aria-labelledby="lvl-h">
        <h2 id="lvl-h" className="mb-2 text-center text-3xl font-bold tracking-tight">{t('public.home.levelsTitle')}</h2>
        <p className="mb-8 text-center text-slate-600">{t('public.home.levelsText')}</p>
        <div className="grid gap-5 sm:grid-cols-2">
          {['O-Level', 'A-Level'].map((lvl) => {
            const count = data?.categories?.find((c) => c.level === lvl)?.count || 0;
            return (
              <Link key={lvl} to="/resources" className="card flex items-center justify-between p-6 transition hover:shadow-md">
                <div><h3 className="text-xl font-bold">{lvl}</h3><p className="text-sm text-slate-500">{t(`public.home.level.${lvl}`)}</p></div>
                <div className="text-right"><p className="text-2xl font-bold text-brand-700">{loading ? '…' : count}</p><p className="text-xs text-slate-500">{t('public.home.resourcesCount')}</p></div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Latest resources */}
      <section className="bg-white py-16" aria-labelledby="latest-h">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-6 flex items-end justify-between"><h2 id="latest-h" className="text-2xl font-bold tracking-tight">{t('public.home.latestTitle')}</h2><Link to="/resources" className="text-sm font-semibold text-brand-700 hover:underline">{t('public.home.viewAll')}</Link></div>
          {!loading && !error && (data?.latestResources?.length ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {data.latestResources.map((r) => (
                <li key={r._id}>
                  <Link to={`/resources/${r._id}`} className="card flex h-full items-start gap-3 p-4 transition hover:shadow-md">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700"><TypeIcon type={r.type} /></span>
                    <span className="min-w-0"><span className="line-clamp-2 block font-medium text-slate-900">{r.title}</span><span className="mt-1 block text-xs text-slate-500">{[r.subject?.name, r.level, typeLabel(r.type)].filter(Boolean).join(' · ')}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500"><Download className="mx-auto mb-2 h-6 w-6 text-slate-300" aria-hidden="true" />{t('public.home.noResources')}</p>)}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6" aria-labelledby="how-h">
        <h2 id="how-h" className="mb-10 text-center text-3xl font-bold tracking-tight">{t('public.home.howTitle')}</h2>
        <ol className="grid gap-6 sm:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <li key={n} className="text-center">
              <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-700 text-lg font-bold text-white">{n}</span>
              <h3 className="font-semibold">{t(`public.home.how${n}.title`)}</h3>
              <p className="mt-1 text-sm text-slate-600">{t(`public.home.how${n}.text`)}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Final CTA */}
      <section className="bg-brand-800 py-14 text-center text-white">
        <div className="mx-auto max-w-3xl px-4">
          <h2 className="text-3xl font-bold text-white">{t('public.home.finalTitle')}</h2>
          <p className="mt-3 text-brand-100">{t('public.home.finalText')}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to={user ? '/app' : '/register'} className="btn bg-white text-brand-800 hover:bg-brand-50">{user ? t('nav.dashboard') : t('public.home.ctaRegister')}</Link>
            <Link to="/about" className="btn border border-white/60 text-white hover:bg-white/10">{t('public.home.learnMore')}</Link>
          </div>
        </div>
      </section>
    </>
  );
}
