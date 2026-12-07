import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpenCheck, GraduationCap, LifeBuoy, School } from 'lucide-react';
import { useT } from '../../i18n';
import { EmptyState, SearchInput } from '../../components/ui';
import PageShell from '../../components/public/PageShell';

const GROUPS = [{ key: 'students', icon: GraduationCap, count: 6 }, { key: 'teachers', icon: BookOpenCheck, count: 5 }, { key: 'schools', icon: School, count: 4 }];

export default function HelpCenter() {
  const t = useT();
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return GROUPS.map((g) => ({
      ...g,
      topics: Array.from({ length: g.count }, (_, i) => ({ id: `${g.key}-${i + 1}`, title: t(`public.help.${g.key}.${i + 1}.t`), body: t(`public.help.${g.key}.${i + 1}.b`) }))
        .filter((x) => !needle || `${x.title} ${x.body}`.toLowerCase().includes(needle)),
    })).filter((g) => g.topics.length);
  }, [q, t]);

  return (
    <PageShell title={t('nav.help')} subtitle={t('public.help.intro')}>
      <SearchInput value={q} onChange={setQ} placeholder={t('public.help.searchPh')} className="mb-8" />
      {groups.length === 0 ? <EmptyState icon={LifeBuoy} title={t('state.noResults')} text={t('public.help.noResults')} /> : (
        <div className="space-y-8">
          {groups.map(({ key, icon: Icon, topics }) => (
            <section key={key} aria-labelledby={`help-${key}`}>
              <h2 id={`help-${key}`} className="mb-3 flex items-center gap-2 text-xl font-bold"><Icon className="h-5 w-5 text-brand-600" aria-hidden="true" />{t(`public.help.group.${key}`)}</h2>
              <div className="space-y-2">
                {topics.map((x) => (
                  <details key={x.id} className="card group px-5 py-3" open={!!q.trim()}>
                    <summary className="cursor-pointer list-none font-medium text-slate-900 marker:hidden">{x.title}</summary>
                    <p className="mt-2 text-sm leading-relaxed text-slate-700">{x.body}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      <div className="mt-10 rounded-xl bg-brand-50 p-5 text-sm text-slate-700">{t('public.help.still')} <Link to="/faq" className="font-semibold text-brand-700 hover:underline">{t('nav.faq')}</Link> · <Link to="/contact" className="font-semibold text-brand-700 hover:underline">{t('nav.contact')}</Link></div>
    </PageShell>
  );
}
