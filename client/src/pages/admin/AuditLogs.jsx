import { useState } from 'react';
import { ScrollText } from 'lucide-react';
import { useT, useI18n } from '../../i18n';
import { useFetch, useDebounced } from '../../hooks/useFetch';
import { Badge, DataState, Input, PageHeader, Pagination, SearchInput, Select, Table } from '../../components/ui';
import { formatDateTime } from '../../utils/format';

const val = (v) => (v === undefined || v === null || v === '' ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v));

export function Changes({ changes }) {
  const t = useT();
  const keys = Object.keys(changes || {});
  if (!keys.length) return null;
  return (
    <ul className="mt-1 space-y-0.5 text-xs text-slate-500">
      {keys.map((k) => {
        const c = changes[k];
        const isDiff = c && typeof c === 'object' && ('to' in c || 'from' in c);
        return <li key={k}><span className="font-medium text-slate-600">{k}</span>: {isDiff ? <>{c.from !== undefined && <>{t('audit.from')} <code>{val(c.from)}</code> </>}{t('audit.to')} <code>{val(c.to)}</code></> : <code>{val(c)}</code>}</li>;
      })}
    </ul>
  );
}

export default function AuditLogs() {
  const t = useT();
  const { lang } = useI18n();
  const [q, setQ] = useState('');
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { data: actions } = useFetch('/admin/audit-logs/actions');
  const { data, meta, loading, error, reload } = useFetch('/admin/audit-logs', { q: dq, action, from: from || undefined, to: to ? `${to}T23:59:59` : undefined, page });
  const reset = (fn) => (e) => { fn(e.target.value); setPage(1); };

  const columns = [
    { key: 'createdAt', header: t('audit.when'), render: (l) => <span className="whitespace-nowrap text-xs text-slate-600">{formatDateTime(l.createdAt, lang)}</span> },
    { key: 'actorName', header: t('audit.who'), render: (l) => <div><p className="text-sm font-medium text-slate-800">{l.actorName}</p><p className="text-xs text-slate-500">{t(`role.${l.actorRole}`)}</p></div> },
    { key: 'action', header: t('audit.action'), render: (l) => <Badge tone="gray">{l.action}</Badge> },
    { key: 'summary', header: t('audit.what'), render: (l) => <div className="max-w-md"><p className="text-sm text-slate-700">{l.summary}</p><Changes changes={l.changes} /></div> },
  ];

  return (
    <div>
      <PageHeader title={t('audit.title')} subtitle={t('audit.subtitle')} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder={t('audit.search')} />
        <Select aria-label={t('audit.action')} value={action} onChange={reset(setAction)} placeholder={t('audit.allActions')} options={(actions || []).map((a) => ({ value: a, label: a }))} />
        <Input aria-label={t('audit.from')} type="date" value={from} onChange={reset(setFrom)} />
        <Input aria-label={t('audit.to')} type="date" value={to} onChange={reset(setTo)} />
      </div>
      <DataState loading={loading} error={error} onRetry={reload} empty={!data?.length} emptyProps={{ icon: ScrollText, title: t('audit.empty') }}>
        <Table columns={columns} rows={data || []} />
        <Pagination meta={meta} onPage={setPage} />
      </DataState>
    </div>
  );
}
