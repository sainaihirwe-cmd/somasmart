import { Link } from 'react-router-dom';
import { BookOpenCheck, GraduationCap, School, ShieldCheck, Settings2, Library } from 'lucide-react';
import { useT } from '../../i18n';
import { Card } from '../../components/ui';
import PageShell from '../../components/public/PageShell';

const ROLES = [['student', GraduationCap], ['teacher', BookOpenCheck], ['school', School], ['content_manager', Library], ['admin', Settings2]];

export default function About() {
  const t = useT();
  return (
    <PageShell title={t('nav.about')} subtitle={t('public.about.intro')} narrow={false}>
      <div className="grid gap-5 md:grid-cols-2">
        <Card><h2 className="mb-2 text-xl font-semibold">{t('public.about.visionTitle')}</h2><p className="text-slate-700">{t('public.about.vision')}</p></Card>
        <Card><h2 className="mb-2 text-xl font-semibold">{t('public.about.missionTitle')}</h2><p className="text-slate-700">{t('public.about.mission')}</p></Card>
      </div>
      <section className="mt-10" aria-labelledby="who-h">
        <h2 id="who-h" className="mb-2 text-2xl font-bold">{t('public.about.whoTitle')}</h2>
        <p className="text-slate-700">{t('public.about.who')}</p>
      </section>
      <section className="mt-10" aria-labelledby="roles-h">
        <h2 id="roles-h" className="mb-4 text-2xl font-bold">{t('public.about.rolesTitle')}</h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ROLES.map(([r, Icon]) => (
            <li key={r} className="card p-5"><Icon className="mb-2 h-6 w-6 text-brand-600" aria-hidden="true" /><h3 className="font-semibold">{t(`role.${r}`)}</h3><p className="mt-1 text-sm text-slate-600">{t(`public.about.role.${r}`)}</p></li>
          ))}
        </ul>
      </section>
      <section className="mt-10 flex gap-4 rounded-xl border border-brand-200 bg-brand-50 p-6" aria-labelledby="priv-h">
        <ShieldCheck className="h-8 w-8 shrink-0 text-brand-700" aria-hidden="true" />
        <div><h2 id="priv-h" className="text-xl font-semibold">{t('public.about.privacyTitle')}</h2><p className="mt-1 text-slate-700">{t('public.about.privacy')} <Link to="/privacy" className="font-semibold text-brand-700 underline">{t('nav.privacy')}</Link></p></div>
      </section>
    </PageShell>
  );
}
