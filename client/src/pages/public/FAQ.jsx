import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { useT } from '../../i18n';
import PageShell from '../../components/public/PageShell';

const COUNT = 10;

export default function FAQ() {
  const t = useT();
  const [open, setOpen] = useState(null);
  return (
    <PageShell title={t('nav.faq')} subtitle={t('public.faq.intro')}>
      <div className="space-y-3">
        {Array.from({ length: COUNT }, (_, i) => i + 1).map((n) => {
          const isOpen = open === n;
          return (
            <div key={n} className="card">
              <h2>
                <button type="button" id={`faq-q-${n}`} aria-expanded={isOpen} aria-controls={`faq-a-${n}`} onClick={() => setOpen(isOpen ? null : n)}
                  className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left font-semibold text-slate-900">
                  <span>{t(`public.faq.q${n}`)}</span>
                  <ChevronDown className={`h-5 w-5 shrink-0 text-slate-400 transition ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
              </h2>
              <div id={`faq-a-${n}`} role="region" aria-labelledby={`faq-q-${n}`} hidden={!isOpen} className="px-5 pb-4 text-sm leading-relaxed text-slate-700">{t(`public.faq.a${n}`)}</div>
            </div>
          );
        })}
      </div>
      <p className="mt-8 text-sm text-slate-600">{t('public.faq.more')} <Link to="/help" className="font-semibold text-brand-700 hover:underline">{t('nav.help')}</Link> · <Link to="/contact" className="font-semibold text-brand-700 hover:underline">{t('nav.contact')}</Link></p>
    </PageShell>
  );
}
