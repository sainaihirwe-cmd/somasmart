import { useEffect, useId, useRef } from 'react';
import { Loader2, X, Inbox, AlertTriangle, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useT } from '../i18n';

/** Shared design-system primitives. Import what you need: import { Button, Card, Field } from '../components/ui' */

export function Spinner({ className = 'h-5 w-5' }) {
  return <Loader2 className={`animate-spin text-brand-600 ${className}`} aria-hidden="true" />;
}

export function PageLoader({ label }) {
  const t = useT();
  return (
    <div className="flex min-h-[40vh] items-center justify-center gap-3 text-slate-500" role="status">
      <Spinner className="h-6 w-6" /> <span className="text-sm">{label || t('state.loading')}</span>
    </div>
  );
}

export function Button({ loading, children, variant = 'primary', size, className = '', ...props }) {
  const cls = `btn-${variant} ${size === 'sm' ? 'btn-sm' : ''} ${className}`;
  return (
    <button className={cls} disabled={loading || props.disabled} {...props}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Card({ children, className = '', padded = true, ...props }) {
  return <div className={`card ${padded ? 'p-5' : ''} ${className}`} {...props}>{children}</div>;
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const TONES = {
  gray: 'bg-slate-100 text-slate-700', green: 'bg-emerald-100 text-emerald-800', red: 'bg-red-100 text-red-800',
  amber: 'bg-amber-100 text-amber-800', blue: 'bg-sky-100 text-sky-800', teal: 'bg-brand-100 text-brand-800', purple: 'bg-violet-100 text-violet-800',
};
export function Badge({ tone = 'gray', children, className = '' }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${TONES[tone]} ${className}`}>{children}</span>;
}

const STATUS_TONE = {
  pending: 'amber', approved: 'green', rejected: 'red', draft: 'gray', published: 'green', archived: 'gray', active: 'green', completed: 'teal',
  verified: 'green', unverified: 'amber', in_progress: 'blue', submitted: 'amber', graded: 'green', expired: 'red', open: 'green', upcoming: 'blue', closed: 'gray',
  interested: 'gray', preparing_documents: 'amber', applied: 'blue', accepted: 'green', removed: 'red', invited: 'blue', new: 'amber', resolved: 'green',
};
/** Colored badge for a status string. Pass label to override text (e.g. translated). */
export function StatusBadge({ status, label }) {
  return <Badge tone={STATUS_TONE[status] || 'gray'}>{label || String(status).replace(/_/g, ' ')}</Badge>;
}

export function Field({ label, error, hint, required, children, className = '' }) {
  const id = useId();
  return (
    <div className={className}>
      {label && <label htmlFor={id} className="label">{label}{required && <span className="text-red-500"> *</span>}</label>}
      {typeof children === 'function' ? children({ id, 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-err` : undefined }) : children}
      {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
      {error && <p id={`${id}-err`} role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

export function Input({ label, error, hint, required, className, ...props }) {
  return <Field label={label} error={error} hint={hint} required={required} className={className}>{(a) => <input className="input" required={required} {...a} {...props} />}</Field>;
}
export function Textarea({ label, error, hint, required, rows = 4, className, ...props }) {
  return <Field label={label} error={error} hint={hint} required={required} className={className}>{(a) => <textarea className="input" rows={rows} required={required} {...a} {...props} />}</Field>;
}
/** options: [{ value, label }] or strings. */
export function Select({ label, error, hint, required, options = [], placeholder, className, ...props }) {
  return (
    <Field label={label} error={error} hint={hint} required={required} className={className}>
      {(a) => (
        <select className="input" required={required} {...a} {...props}>
          {placeholder !== undefined && <option value="">{placeholder}</option>}
          {options.map((o) => { const v = typeof o === 'string' ? { value: o, label: o } : o; return <option key={v.value} value={v.value}>{v.label}</option>; })}
        </select>
      )}
    </Field>
  );
}
export function Checkbox({ label, className = '', ...props }) {
  return (
    <label className={`flex cursor-pointer items-center gap-2 text-sm text-slate-700 ${className}`}>
      <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" {...props} /> {label}
    </label>
  );
}

export function SearchInput({ value, onChange, placeholder, className = '' }) {
  const t = useT();
  return (
    <div className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder || t('action.search')} aria-label={placeholder || t('action.search')} className="input pl-9" />
    </div>
  );
}

export function Modal({ open, onClose, title, children, footer, size = 'md' }) {
  const t = useT();
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  const width = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' }[size];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={`flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl ${width}`}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button onClick={onClose} aria-label={t('action.close')} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"><X className="h-5 w-5" /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, message, confirmLabel, loading, danger = true }) {
  const t = useT();
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm"
      footer={<><Button variant="secondary" onClick={onClose}>{t('action.cancel')}</Button><Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={onConfirm}>{confirmLabel || t('action.confirm')}</Button></>}>
      <p className="text-sm text-slate-600">{message}</p>
    </Modal>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, text, action }) {
  const t = useT();
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <Icon className="mb-3 h-10 w-10 text-slate-300" aria-hidden="true" />
      <h3 className="text-base font-semibold text-slate-700">{title || t('state.empty')}</h3>
      {text && <p className="mt-1 max-w-md text-sm text-slate-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  const t = useT();
  return (
    <div role="alert" className="flex flex-col items-center rounded-xl border border-red-200 bg-red-50 px-6 py-10 text-center">
      <AlertTriangle className="mb-3 h-9 w-9 text-red-500" aria-hidden="true" />
      <p className="text-sm font-medium text-red-800">{message || t('state.error')}</p>
      {onRetry && <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>{t('action.retry')}</Button>}
    </div>
  );
}

/** Renders loading / error / empty / content from a useFetch result. */
export function DataState({ loading, error, empty, emptyProps, onRetry, children, skeleton }) {
  if (loading) return skeleton || <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (empty) return <EmptyState {...emptyProps} />;
  return children;
}

export function Pagination({ meta, onPage }) {
  const t = useT();
  if (!meta || meta.pages <= 1) return null;
  return (
    <nav className="mt-5 flex items-center justify-between" aria-label="Pagination">
      <p className="text-xs text-slate-500">{t('label.page', { page: meta.page, pages: meta.pages })} · {t('label.total', { count: meta.total })}</p>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={meta.page <= 1} onClick={() => onPage(meta.page - 1)} aria-label={t('action.previous')}><ChevronLeft className="h-4 w-4" /></Button>
        <Button variant="secondary" size="sm" disabled={meta.page >= meta.pages} onClick={() => onPage(meta.page + 1)} aria-label={t('action.next')}><ChevronRight className="h-4 w-4" /></Button>
      </div>
    </nav>
  );
}

export function StatCard({ icon: Icon, label, value, hint, tone = 'teal', to }) {
  const colors = { teal: 'bg-brand-50 text-brand-700', amber: 'bg-amber-50 text-amber-700', blue: 'bg-sky-50 text-sky-700', purple: 'bg-violet-50 text-violet-700', red: 'bg-red-50 text-red-700', green: 'bg-emerald-50 text-emerald-700' };
  return (
    <Card className="flex items-center gap-4">
      {Icon && <div className={`rounded-xl p-3 ${colors[tone]}`}><Icon className="h-6 w-6" aria-hidden="true" /></div>}
      <div className="min-w-0">
        <p className="truncate text-sm text-slate-500">{label}</p>
        <p className="text-2xl font-bold text-slate-900">{value ?? '—'}</p>
        {hint && <p className="truncate text-xs text-slate-400">{hint}</p>}
      </div>
    </Card>
  );
}

export function ProgressBar({ value = 0, tone = 'teal', label }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  const color = { teal: 'bg-brand-600', green: 'bg-emerald-500', amber: 'bg-amber-500', red: 'bg-red-500' }[tone];
  return (
    <div className="flex items-center gap-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} /></div>
      <span className="w-9 text-right text-xs font-medium text-slate-600">{pct}%</span>
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-200" role="tablist">
      {tabs.map((tab) => (
        <button key={tab.value} role="tab" aria-selected={value === tab.value} onClick={() => onChange(tab.value)}
          className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${value === tab.value ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>
          {tab.label}{tab.count !== undefined && <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 text-xs">{tab.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Responsive table. columns: [{ key, header, render?(row), className }]. On mobile it scrolls horizontally. */
export function Table({ columns, rows, rowKey = '_id', onRowClick }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200">
        <thead className="bg-slate-50"><tr>{columns.map((c) => <th key={c.key} scope="col" className={`table-th ${c.className || ''}`}>{c.header}</th>)}</tr></thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr key={row[rowKey]} className={onRowClick ? 'cursor-pointer hover:bg-slate-50' : ''} onClick={onRowClick ? () => onRowClick(row) : undefined}>
              {columns.map((c) => <td key={c.key} className={`table-td ${c.className || ''}`}>{c.render ? c.render(row) : row[c.key]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
