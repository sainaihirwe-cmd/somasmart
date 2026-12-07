import { useT } from '../../i18n';
import PageShell, { DraftNote, Sections } from '../../components/public/PageShell';

export default function Terms() {
  const t = useT();
  return (
    <PageShell title={t('nav.terms')} subtitle={t('public.terms.updated')}>
      <DraftNote t={t} />
      <Sections t={t} prefix="public.terms" count={10} />
    </PageShell>
  );
}
