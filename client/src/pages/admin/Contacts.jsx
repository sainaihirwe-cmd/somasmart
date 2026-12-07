import { useState } from 'react';
import { Mail, Flag, Check } from 'lucide-react';
import { useT, useI18n } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { Button, Card, DataState, PageHeader, Pagination, Select, StatusBadge, Tabs } from '../../components/ui';
import { formatDateTime } from '../../utils/format';

function ContactList() {
  const t = useT();
  const { lang } = useI18n();
  const [status, setStatus] = useState('new');
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useFetch('/admin/contacts', { status, page });
  const { run, loading: saving } = useMutation();
  const [busy, setBusy] = useState(null);

  const resolve = async (id) => {
    setBusy(id);
    const res = await run((api) => api.patch(`/admin/contacts/${id}`), { success: t('admin.contacts.resolved') });
    setBusy(null);
    if (res) reload();
  };

  return (
    <div>
      <div className="mb-4 max-w-xs">
        <Select aria-label={t('label.status')} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} placeholder={t('label.all')}
          options={[{ value: 'new', label: t('admin.contacts.new') }, { value: 'resolved', label: t('admin.contacts.resolvedLabel') }]} />
      </div>
      <DataState loading={loading} error={error} onRetry={reload} empty={!data?.length} emptyProps={{ icon: Mail, title: t('admin.contacts.empty') }}>
        <ul className="space-y-3">
          {(data || []).map((c) => (
            <li key={c._id}>
              <Card>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{c.subject || t('admin.contacts.noSubject')}</p>
                    <p className="text-sm text-slate-600">{c.name} · <a className="text-brand-700 underline" href={`mailto:${c.email}`}>{c.email}</a></p>
                  </div>
                  <div className="text-right text-xs text-slate-500">
                    <StatusBadge status={c.status} label={c.status === 'resolved' ? t('admin.contacts.resolvedLabel') : t('admin.contacts.new')} />
                    <p className="mt-1">{formatDateTime(c.createdAt, lang)}</p>
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-wrap break-words text-sm text-slate-700">{c.message}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a className="btn-secondary btn-sm" href={`mailto:${c.email}?subject=${encodeURIComponent(`Re: ${c.subject || ''}`)}`}><Mail className="h-4 w-4" />{t('admin.contacts.reply')}</a>
                  {c.status !== 'resolved' && <Button size="sm" loading={saving && busy === c._id} onClick={() => resolve(c._id)}><Check className="h-4 w-4" />{t('admin.contacts.markResolved')}</Button>}
                </div>
              </Card>
            </li>
          ))}
        </ul>
        <Pagination meta={meta} onPage={setPage} />
      </DataState>
    </div>
  );
}

function ReportedList() {
  const t = useT();
  const { lang } = useI18n();
  const { data, loading, error, reload } = useFetch('/admin/reported-messages');
  return (
    <DataState loading={loading} error={error} onRetry={reload} empty={!data?.length} emptyProps={{ icon: Flag, title: t('admin.reports.empty') }}>
      <p className="mb-3 text-sm text-slate-500">{t('admin.reports.hint')}</p>
      <ul className="space-y-3">
        {(data || []).map((m) => (
          <li key={m._id}>
            <Card>
              <div className="flex flex-wrap justify-between gap-2 text-sm">
                <p className="text-slate-600">
                  <span className="font-medium text-slate-900">{m.from?.name}</span> ({m.from?.email}) → <span className="font-medium text-slate-900">{m.to?.name}</span> ({m.to?.email})
                </p>
                <time className="text-xs text-slate-500" dateTime={m.createdAt}>{formatDateTime(m.createdAt, lang)}</time>
              </div>
              <p className="mt-3 whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 text-sm text-slate-800">{m.body}</p>
              {m.reportReason && <p className="mt-2 text-sm text-red-700"><span className="font-medium">{t('admin.reports.reason')}:</span> {m.reportReason}</p>}
            </Card>
          </li>
        ))}
      </ul>
    </DataState>
  );
}

export default function Contacts() {
  const t = useT();
  const [tab, setTab] = useState('contacts');
  return (
    <div>
      <PageHeader title={t('admin.contacts.title')} subtitle={t('admin.contacts.subtitle')} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'contacts', label: t('admin.contacts.tab') }, { value: 'reports', label: t('admin.reports.tab') }]} />
      {tab === 'contacts' ? <ContactList /> : <ReportedList />}
    </div>
  );
}
