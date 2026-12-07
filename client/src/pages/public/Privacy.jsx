import { Link } from 'react-router-dom';
import { useT } from '../../i18n';
import PageShell, { DraftNote, Sections } from '../../components/public/PageShell';

export default function Privacy() {
  const t = useT();
  return (
    <PageShell title={t('nav.privacy')} subtitle={t('public.privacy.updated')}>
      <DraftNote t={t} />
      <Sections t={t} prefix="public.privacy" count={12} />
      <p className="mt-8 text-sm text-slate-600">{t('public.privacy.questions')} <Link to="/contact" className="font-semibold text-brand-700 hover:underline">{t('nav.contact')}</Link></p>
    </PageShell>
  );
}
