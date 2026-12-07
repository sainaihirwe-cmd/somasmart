export default function PageShell({ title, subtitle, children, narrow = true }) {
  return (
    <div className={`mx-auto ${narrow ? 'max-w-3xl' : 'max-w-6xl'} px-4 py-10 sm:px-6 sm:py-14`}>
      <header className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-3 text-lg text-slate-600">{subtitle}</p>}
      </header>
      {children}
    </div>
  );
}

/** Numbered legal-style sections: keys `${prefix}.s{n}.t` / `${prefix}.s{n}.b`. */
export function Sections({ t, prefix, count }) {
  return (
    <div className="space-y-6">
      {Array.from({ length: count }, (_, i) => i + 1).map((n) => (
        <section key={n} aria-labelledby={`${prefix}-${n}`}>
          <h2 id={`${prefix}-${n}`} className="text-lg font-semibold text-slate-900">{n}. {t(`${prefix}.s${n}.t`)}</h2>
          <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">{t(`${prefix}.s${n}.b`)}</p>
        </section>
      ))}
    </div>
  );
}

export function DraftNote({ t }) {
  return <div role="note" className="mb-8 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"><strong>{t('public.legal.draftTitle')}</strong> {t('public.legal.draftText')}</div>;
}
