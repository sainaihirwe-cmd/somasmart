import { Building2, Check, X } from 'lucide-react';
import { useT } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { api } from '../../services/api';
import { Button, Card, DataState, EmptyState, PageHeader, StatusBadge } from '../../components/ui';

export default function MySchools() {
  const t = useT();
  const { data, loading, error, reload } = useFetch('/schools/memberships');
  const { run, loading: busy } = useMutation();
  const items = (data || []).filter((m) => m.school);
  const invites = items.filter((m) => m.status === 'invited');
  const active = items.filter((m) => m.status === 'active');
  const other = items.filter((m) => !['invited', 'active'].includes(m.status));

  const respond = async (m, status) => {
    const res = await run(() => api.post(`/schools/invitations/${m._id}/respond`, { status }), { success: t(status === 'active' ? 'school.my.accepted' : 'school.my.declined') });
    if (res) reload();
  };
  const Row = ({ m, actions }) => (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="font-medium text-slate-900">{m.school.name}</p>
        <p className="text-xs text-slate-500">{m.school.district || '—'}</p>
      </div>
      <div className="flex items-center gap-2">
        <StatusBadge status={m.school.verificationStatus} label={t(`status.${m.school.verificationStatus}`)} />
        {actions}
      </div>
    </li>
  );

  return (
    <div>
      <PageHeader title={t('school.my.title')} subtitle={t('school.my.subtitle')} />
      <DataState loading={loading && !data} error={error} onRetry={reload} empty={!items.length} emptyProps={{ icon: Building2, title: t('school.my.emptyTitle'), text: t('school.my.emptyText') }}>
        <div className="space-y-6">
          {invites.length > 0 && (
            <Card className="border-brand-200 bg-brand-50/40">
              <h2 className="text-base font-semibold">{t('school.my.invitations')}</h2>
              <ul className="divide-y divide-slate-200">
                {invites.map((m) => (
                  <Row key={m._id} m={m} actions={<>
                    <Button size="sm" loading={busy} onClick={() => respond(m, 'active')}><Check className="h-3.5 w-3.5" />{t('school.my.accept')}</Button>
                    <Button size="sm" variant="secondary" disabled={busy} onClick={() => respond(m, 'removed')}><X className="h-3.5 w-3.5" />{t('school.my.decline')}</Button>
                  </>} />
                ))}
              </ul>
            </Card>
          )}
          <Card>
            <h2 className="text-base font-semibold">{t('school.my.active')}</h2>
            {active.length ? <ul className="divide-y divide-slate-100">{active.map((m) => <Row key={m._id} m={m} />)}</ul> : <p className="mt-2 text-sm text-slate-500">{t('school.my.noActive')}</p>}
          </Card>
          {other.length > 0 && (
            <Card><h2 className="text-base font-semibold">{t('school.my.other')}</h2>
              <ul className="divide-y divide-slate-100">{other.map((m) => <Row key={m._id} m={m} actions={<StatusBadge status={m.status} label={t(`school.status.${m.status}`)} />} />)}</ul></Card>
          )}
        </div>
      </DataState>
    </div>
  );
}
