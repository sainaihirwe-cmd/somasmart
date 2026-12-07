import { Link } from 'react-router-dom';
import { Clock, ShieldCheck, ShieldX } from 'lucide-react';
import { useT } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { EmptyState, Button } from '../ui';
import { Building2 } from 'lucide-react';

/** Loads the signed-in school owner's school (null if none yet). */
export function useMySchool() {
  const { data, loading, error, reload, setData } = useFetch('/schools/mine');
  return { school: data?.school || null, loading, error, reload, setData, loaded: !!data };
}

export function VerificationBanner({ school }) {
  const t = useT();
  const st = school.verificationStatus;
  const cfg = {
    verified: { cls: 'border-emerald-200 bg-emerald-50 text-emerald-900', Icon: ShieldCheck, text: t('school.verify.verified') },
    pending: { cls: 'border-amber-200 bg-amber-50 text-amber-900', Icon: Clock, text: t('school.verify.pending') },
    rejected: { cls: 'border-red-200 bg-red-50 text-red-900', Icon: ShieldX, text: t('school.verify.rejected') },
  }[st] || { cls: 'border-slate-200 bg-slate-50 text-slate-800', Icon: Clock, text: t('school.verify.pending') };
  const { Icon } = cfg;
  return (
    <div role="status" className={`flex items-start gap-3 rounded-xl border p-4 ${cfg.cls}`}>
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="text-sm">
        <p className="font-semibold">{school.name}</p>
        <p>{cfg.text}</p>
        {school.verificationNote && <p className="mt-1"><span className="font-medium">{t('school.verify.note')}:</span> {school.verificationNote}</p>}
      </div>
    </div>
  );
}

export function NoSchool() {
  const t = useT();
  return (
    <EmptyState icon={Building2} title={t('school.none.title')} text={t('school.none.text')}
      action={<Link to="/app/school" className="btn-primary">{t('school.none.create')}</Link>} />
  );
}
export { Button };
