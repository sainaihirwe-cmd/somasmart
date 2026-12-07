import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Eye, FileText, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useT, useI18n } from '../../i18n';
import { useAuth } from '../../contexts/AuthContext';
import { useConfig } from '../../contexts/ConfigContext';
import { useFetch, useDebounced } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { api } from '../../services/api';
import { Button, Checkbox, ConfirmDialog, DataState, Modal, PageHeader, Pagination, SearchInput, Select, StatusBadge, Table, Tabs, Textarea } from '../../components/ui';
import ResourceFormModal from '../../components/manage/ResourceForm';
import { formatDate } from '../../utils/format';

export default function ManageResources() {
  const t = useT();
  const { lang } = useI18n();
  const { user } = useAuth();
  const { config } = useConfig();
  const staff = user.role === 'admin' || user.role === 'content_manager';
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [level, setLevel] = useState('');
  const [subject, setSubject] = useState('');
  const [mine, setMine] = useState(false);
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { data: subjects } = useFetch('/subjects');
  const { data, meta, loading, error, reload } = useFetch('/resources/manage', { status, q: dq, level, subject, mine: staff && mine ? 'true' : undefined, page, limit: 15 });
  const { run, loading: busy } = useMutation();
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [note, setNote] = useState('');

  const reset = (fn) => (v) => { fn(v); setPage(1); };
  const review = async (r, st, reviewNote) => {
    const res = await run(() => api.patch(`/resources/${r._id}/review`, { status: st, ...(reviewNote ? { reviewNote } : {}) }), { success: t(st === 'approved' ? 'teach.res.approvedMsg' : 'teach.res.rejectedMsg') });
    if (res) { setRejecting(null); setNote(''); reload(); }
  };
  const remove = async () => {
    const res = await run(() => api.delete(`/resources/${deleting._id}`), { success: t('state.deleted') });
    if (res) { setDeleting(null); reload(); }
  };

  const columns = [
    { key: 'title', header: t('label.title'), render: (r) => (
      <div className="min-w-[12rem]"><p className="font-medium text-slate-900">{r.title}</p>
        <p className="text-xs text-slate-500">{[t(`teach.res.type.${r.type}`), r.subject?.name, r.level, r.year].filter(Boolean).join(' · ')}</p>
        {r.reviewNote && <p className="mt-1 text-xs text-amber-700">{t('teach.res.note')}: {r.reviewNote}</p>}
      </div>) },
    ...(staff ? [{ key: 'by', header: t('teach.res.uploader'), render: (r) => r.uploadedBy?.name || '—' }] : []),
    { key: 'status', header: t('label.status'), render: (r) => <StatusBadge status={r.status} label={t(`status.${r.status}`)} /> },
    { key: 'date', header: t('label.date'), render: (r) => <span className="whitespace-nowrap text-xs">{formatDate(r.createdAt, lang)}</span> },
    { key: 'actions', header: '', render: (r) => (
      <div className="flex flex-wrap justify-end gap-1">
        {staff && r.status !== 'approved' && <Button size="sm" loading={busy} onClick={() => review(r, 'approved')}><Check className="h-3.5 w-3.5" />{t('action.approve')}</Button>}
        {staff && r.status !== 'rejected' && <Button size="sm" variant="secondary" onClick={() => { setRejecting(r); setNote(''); }}><X className="h-3.5 w-3.5" />{t('action.reject')}</Button>}
        <Link to={`/app/library/${r._id}`} className="btn-ghost btn-sm" aria-label={t('action.preview')}><Eye className="h-4 w-4" /></Link>
        <Button size="sm" variant="ghost" onClick={() => setEditing(r)} aria-label={t('action.edit')}><Pencil className="h-4 w-4" /></Button>
        <Button size="sm" variant="ghost" onClick={() => setDeleting(r)} aria-label={t('action.delete')}><Trash2 className="h-4 w-4 text-red-600" /></Button>
      </div>) },
  ];

  const tabs = [{ value: '', label: t('label.all') }, ...(staff ? [{ value: 'pending', label: t('teach.res.queue') }] : []),
    ...(staff ? [] : [{ value: 'pending', label: t('status.pending') }]), { value: 'approved', label: t('status.approved') }, { value: 'rejected', label: t('status.rejected') }];

  return (
    <div>
      <PageHeader title={t('teach.res.title')} subtitle={t(staff ? 'teach.res.subtitleStaff' : 'teach.res.subtitle')} actions={<Button onClick={() => setEditing({})}><Plus className="h-4 w-4" />{t('teach.res.new')}</Button>} />
      {!staff && <p className="mb-4 rounded-lg bg-sky-50 p-3 text-sm text-sky-800" role="note">{t('teach.res.approvalNote')}</p>}
      <Tabs value={status} onChange={reset(setStatus)} tabs={tabs} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SearchInput value={q} onChange={reset(setQ)} />
        <Select aria-label={t('label.level')} value={level} onChange={(e) => reset(setLevel)(e.target.value)} placeholder={t('label.level')} options={config.levels} />
        <Select aria-label={t('label.subject')} value={subject} onChange={(e) => reset(setSubject)(e.target.value)} placeholder={t('label.subject')} options={(subjects || []).map((s) => ({ value: s._id, label: s.name }))} />
        {staff && <div className="flex items-center"><Checkbox label={t('teach.res.mine')} checked={mine} onChange={(e) => reset(setMine)(e.target.checked)} /></div>}
      </div>
      <DataState loading={loading && !data} error={error} onRetry={reload} empty={!data?.length} emptyProps={{ icon: FileText, title: t('teach.res.emptyTitle'), text: t('teach.res.emptyText') }}>
        <Table columns={columns} rows={data || []} />
        <Pagination meta={meta} onPage={setPage} />
      </DataState>

      {editing && <ResourceFormModal resource={editing._id ? editing : null} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={remove} loading={busy} title={t('teach.res.deleteTitle')} message={t('teach.res.deleteMsg', { title: deleting?.title || '' })} confirmLabel={t('action.delete')} />
      <Modal open={!!rejecting} onClose={() => setRejecting(null)} size="sm" title={t('teach.res.rejectTitle')}
        footer={<><Button variant="secondary" onClick={() => setRejecting(null)}>{t('action.cancel')}</Button><Button variant="danger" loading={busy} onClick={() => review(rejecting, 'rejected', note.trim())}>{t('action.reject')}</Button></>}>
        <p className="mb-3 text-sm text-slate-600">{rejecting?.title}</p>
        <Textarea label={t('teach.res.rejectNote')} rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} hint={t('teach.res.rejectHint')} />
      </Modal>
    </div>
  );
}
