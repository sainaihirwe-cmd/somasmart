import { useState } from 'react';
import { Building2, CheckCircle2, XCircle, RotateCcw, Eye } from 'lucide-react';
import { useT, useI18n } from '../../i18n';
import { useFetch, useDebounced } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { Badge, Button, DataState, Modal, PageHeader, Pagination, SearchInput, StatusBadge, Table, Tabs, Textarea } from '../../components/ui';
import { formatDate } from '../../utils/format';

const STATUSES = ['pending', 'verified', 'rejected', ''];

function Row({ label, children }) {
  if (children === undefined || children === null || children === '') return null;
  return (
    <div className="grid gap-1 py-2 sm:grid-cols-3">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="break-words text-sm text-slate-900 sm:col-span-2">{children}</dd>
    </div>
  );
}

function SchoolDetail({ school, onClose, onDone }) {
  const t = useT();
  const { lang } = useI18n();
  const { run, loading } = useMutation();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const [noteErr, setNoteErr] = useState('');
  if (!school) return null;

  const setStatus = async (verificationStatus, verificationNote) => {
    const body = verificationNote ? { verificationStatus, verificationNote } : { verificationStatus };
    const res = await run((api) => api.patch(`/schools/${school._id}/verify`, body), { success: t('admin.schools.updated') });
    if (res) { setRejecting(false); setNote(''); onDone(); }
  };
  const reject = () => {
    if (note.trim().length < 3) { setNoteErr(t('admin.schools.noteRequired')); return; }
    setNoteErr('');
    setStatus('rejected', note.trim());
  };
  const s = school.verificationStatus;
  const site = /^https?:\/\//i.test(school.website || '') ? school.website : null;

  return (
    <Modal open onClose={onClose} title={school.name} size="lg"
      footer={rejecting ? (
        <>
          <Button variant="secondary" onClick={() => setRejecting(false)}>{t('action.cancel')}</Button>
          <Button variant="danger" loading={loading} onClick={reject}>{t('admin.schools.confirmReject')}</Button>
        </>
      ) : (
        <>
          {s !== 'pending' && <Button variant="secondary" loading={loading} onClick={() => setStatus('pending')}><RotateCcw className="h-4 w-4" />{t('admin.schools.setPending')}</Button>}
          {s !== 'rejected' && <Button variant="danger" onClick={() => setRejecting(true)}><XCircle className="h-4 w-4" />{t('action.reject')}</Button>}
          {s !== 'verified' && <Button loading={loading} onClick={() => setStatus('verified')}><CheckCircle2 className="h-4 w-4" />{t('admin.schools.verify')}</Button>}
        </>
      )}>
      <div className="mb-3"><StatusBadge status={s} label={t(`status.${s}`)} /></div>
      <dl className="divide-y divide-slate-100">
        <Row label={t('admin.schools.owner')}>{school.owner ? `${school.owner.name} (${school.owner.email})` : null}</Row>
        <Row label={t('admin.schools.type')}>{school.type}</Row>
        <Row label={t('label.district')}>{[school.district, school.sector].filter(Boolean).join(' / ')}</Row>
        <Row label={t('admin.schools.levels')}>{school.levels?.length ? school.levels.map((l) => <Badge key={l} tone="teal" className="mr-1">{l}</Badge>) : null}</Row>
        <Row label={t('label.description')}>{school.description}</Row>
        <Row label={t('label.email')}>{school.email && <a className="text-brand-700 underline" href={`mailto:${school.email}`}>{school.email}</a>}</Row>
        <Row label={t('label.phone')}>{school.phone}</Row>
        <Row label={t('admin.schools.website')}>{site ? <a className="text-brand-700 underline" href={site} target="_blank" rel="noopener noreferrer">{school.website}</a> : school.website}</Row>
        <Row label={t('admin.schools.registered')}>{formatDate(school.createdAt, lang)}</Row>
        <Row label={t('admin.schools.note')}>{school.verificationNote}</Row>
      </dl>
      {rejecting && (
        <div className="mt-4">
          <Textarea label={t('admin.schools.rejectNote')} hint={t('admin.schools.rejectHint')} value={note} onChange={(e) => setNote(e.target.value)} error={noteErr} maxLength={500} required rows={3} />
        </div>
      )}
    </Modal>
  );
}

export default function Schools() {
  const t = useT();
  const { lang } = useI18n();
  const [status, setStatus] = useState('pending');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { data, meta, loading, error, reload } = useFetch('/schools/admin/all', { status, q: dq, page });
  const [selected, setSelected] = useState(null);

  const tabs = STATUSES.map((s) => ({ value: s, label: s ? t(`status.${s}`) : t('label.all') }));
  const columns = [
    { key: 'name', header: t('label.school'), render: (s) => <div className="min-w-[10rem]"><p className="font-medium text-slate-900">{s.name}</p><p className="text-xs text-slate-500">{s.district}</p></div> },
    { key: 'owner', header: t('admin.schools.owner'), render: (s) => <div className="text-xs"><p>{s.owner?.name}</p><p className="text-slate-500">{s.owner?.email}</p></div> },
    { key: 'status', header: t('label.status'), render: (s) => <StatusBadge status={s.verificationStatus} label={t(`status.${s.verificationStatus}`)} /> },
    { key: 'createdAt', header: t('admin.schools.registered'), render: (s) => <span className="whitespace-nowrap text-xs">{formatDate(s.createdAt, lang)}</span> },
    { key: 'a', header: '', render: (s) => <Button size="sm" variant="secondary" onClick={() => setSelected(s)}><Eye className="h-4 w-4" />{t('action.view')}</Button> },
  ];

  return (
    <div>
      <PageHeader title={t('admin.schools.title')} subtitle={t('admin.schools.subtitle')} />
      <Tabs tabs={tabs} value={status} onChange={(v) => { setStatus(v); setPage(1); }} />
      <div className="mb-4 max-w-sm"><SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder={t('admin.schools.search')} /></div>
      <DataState loading={loading} error={error} onRetry={reload} empty={!data?.length} emptyProps={{ icon: Building2, title: t('admin.schools.empty') }}>
        <Table columns={columns} rows={data || []} onRowClick={setSelected} />
        <Pagination meta={meta} onPage={setPage} />
      </DataState>
      <SchoolDetail key={selected?._id} school={selected} onClose={() => setSelected(null)} onDone={() => { setSelected(null); reload(); }} />
    </div>
  );
}
