import { useState } from 'react';
import { School } from 'lucide-react';
import { useT } from '../../i18n';
import { useFetch, useDebounced } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { post } from '../../services/api';
import { PageHeader, Card, Button, SearchInput, DataState, Pagination, Badge } from '../../components/ui';

export default function Schools() {
  const t = useT();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const list = useFetch('/schools', { q: dq, page, limit: 12 });
  const mine = useFetch('/schools/memberships');
  const { run, loading } = useMutation();
  const [busy, setBusy] = useState(null);

  const statusOf = (id) => (mine.data || []).find((m) => m.role === 'student' && m.school?._id === id)?.status;
  const join = async (id) => {
    setBusy(id);
    const res = await run(() => post('/schools/' + id + '/join').then((r) => ({ data: r })), { success: t('schools.requested') });
    setBusy(null);
    if (res) mine.reload();
  };

  return (
    <div>
      <PageHeader title={t('schools.title')} subtitle={t('schools.subtitle')} />
      <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder={t('schools.search')} className="mb-5 max-w-md" />
      <DataState loading={list.loading} error={list.error} onRetry={list.reload} empty={!list.data?.length} emptyProps={{ icon: School, title: t('schools.none'), text: t('schools.noneText') }}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(list.data || []).map((s) => {
            const st = statusOf(s._id);
            return (
              <Card key={s._id} className="flex flex-col gap-2">
                <h3 className="font-semibold text-slate-900">{s.name}</h3>
                <p className="text-sm text-slate-500">{[s.district, s.sector].filter(Boolean).join(' · ')}</p>
                <div className="flex flex-wrap gap-1">{(s.levels || []).map((l) => <Badge key={l} tone="teal">{l}</Badge>)}</div>
                <div className="mt-auto pt-2">
                  {st && st !== 'removed' ? <Badge tone={st === 'active' ? 'green' : 'amber'}>{t('schools.status.' + st)}</Badge>
                    : <Button size="sm" loading={loading && busy === s._id} onClick={() => join(s._id)}>{t('schools.join')}</Button>}
                </div>
              </Card>
            );
          })}
        </div>
        <Pagination meta={list.meta} onPage={setPage} />
      </DataState>
    </div>
  );
}
