import { useState } from 'react';
import { Megaphone, Plus, Pencil, Trash2, Pin, Info } from 'lucide-react';
import { useT, useI18n } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { Badge, Button, Checkbox, ConfirmDialog, DataState, Input, Modal, PageHeader, Pagination, Table, Textarea } from '../../components/ui';
import { formatDate, toLocalInput } from '../../utils/format';

const AUDIENCES = ['all', 'student', 'teacher', 'school', 'content_manager', 'admin'];
const audLabel = (t, a) => (a === 'all' ? t('admin.ann.everyone') : t(`role.${a}`));

function AnnouncementForm({ item, onClose, onSaved }) {
  const t = useT();
  const { run, loading, fieldErrors } = useMutation();
  const [form, setForm] = useState({
    title: item?.title || '', body: item?.body || '', audience: item?.audience?.length ? item.audience : ['all'],
    pinned: !!item?.pinned, isPublished: item ? !!item.isPublished : true, expiresAt: item?.expiresAt ? toLocalInput(item.expiresAt) : '',
  });
  const [errors, setErrors] = useState({});
  const err = (k) => errors[k] || fieldErrors[k];
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const toggleAud = (a) => setForm((f) => {
    const has = f.audience.includes(a);
    let next = has ? f.audience.filter((x) => x !== a) : [...f.audience, a];
    if (!has && a === 'all') next = ['all'];
    if (!has && a !== 'all') next = next.filter((x) => x !== 'all');
    return { ...f, audience: next };
  });

  const submit = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (form.title.trim().length < 3) e.title = t('admin.ann.err.title');
    if (form.body.trim().length < 3) e.body = t('admin.ann.err.body');
    if (!form.audience.length) e.audience = t('admin.ann.err.audience');
    setErrors(e);
    if (Object.keys(e).length) return;
    const body = { ...form, title: form.title.trim(), body: form.body.trim(), expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : '' };
    const res = await run((api) => (item ? api.patch(`/announcements/${item._id}`, body) : api.post('/announcements', body)), { success: t('state.saved') });
    if (res) onSaved();
  };

  return (
    <Modal open onClose={onClose} title={item ? t('admin.ann.edit') : t('admin.ann.create')} size="lg"
      footer={<><Button variant="secondary" type="button" onClick={onClose}>{t('action.cancel')}</Button><Button type="submit" form="ann-form" loading={loading}>{t('action.save')}</Button></>}>
      <form id="ann-form" onSubmit={submit} className="space-y-4" noValidate>
        <Input label={t('label.title')} value={form.title} onChange={set('title')} error={err('title')} required maxLength={200} />
        <Textarea label={t('admin.ann.body')} value={form.body} onChange={set('body')} error={err('body')} required rows={6} maxLength={5000} />
        <fieldset>
          <legend className="label">{t('admin.ann.audience')}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {AUDIENCES.map((a) => <Checkbox key={a} label={audLabel(t, a)} checked={form.audience.includes(a)} onChange={() => toggleAud(a)} />)}
          </div>
          {err('audience') && <p role="alert" className="mt-1 text-xs text-red-600">{err('audience')}</p>}
        </fieldset>
        <Input label={t('admin.ann.expires')} type="datetime-local" value={form.expiresAt} onChange={set('expiresAt')} error={err('expiresAt')} hint={t('admin.ann.expiresHint')} />
        <div className="flex flex-wrap gap-6">
          <Checkbox label={t('admin.ann.pinned')} checked={form.pinned} onChange={set('pinned')} />
          <Checkbox label={t('admin.ann.published')} checked={form.isPublished} onChange={set('isPublished')} />
        </div>
        <p className="flex gap-2 rounded-lg bg-sky-50 p-3 text-sm text-sky-800"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{t('admin.ann.notifyNote')}</p>
      </form>
    </Modal>
  );
}

export default function Announcements() {
  const t = useT();
  const { lang } = useI18n();
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useFetch('/announcements/manage', { page });
  const { run, loading: deleting } = useMutation();
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);

  const remove = async () => {
    const res = await run((api) => api.delete(`/announcements/${toDelete._id}`), { success: t('state.deleted') });
    if (res) { setToDelete(null); reload(); }
  };

  const columns = [
    { key: 'title', header: t('label.title'), render: (a) => <div className="min-w-[14rem]"><p className="flex items-center gap-1 font-medium text-slate-900">{a.pinned && <Pin className="h-3.5 w-3.5 text-amber-600" aria-label={t('admin.ann.pinned')} />}{a.title}</p><p className="line-clamp-1 text-xs text-slate-500">{a.body}</p></div> },
    { key: 'audience', header: t('admin.ann.audience'), render: (a) => <div className="flex flex-wrap gap-1">{(a.audience || []).map((x) => <Badge key={x} tone="teal">{audLabel(t, x)}</Badge>)}</div> },
    { key: 'status', header: t('label.status'), render: (a) => <Badge tone={a.isPublished ? 'green' : 'gray'}>{a.isPublished ? t('status.published') : t('status.draft')}</Badge> },
    { key: 'expires', header: t('admin.ann.expires'), render: (a) => <span className="whitespace-nowrap text-xs">{a.expiresAt ? formatDate(a.expiresAt, lang) : '—'}</span> },
    { key: 'created', header: t('label.date'), render: (a) => <span className="whitespace-nowrap text-xs">{formatDate(a.createdAt, lang)}</span> },
    {
      key: 'a', header: '', render: (a) => (
        <div className="flex gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => setEditing(a)}><Pencil className="h-4 w-4" />{t('action.edit')}</Button>
          <Button size="sm" variant="ghost" aria-label={t('action.delete')} onClick={() => setToDelete(a)}><Trash2 className="h-4 w-4" /></Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title={t('admin.ann.title')} subtitle={t('admin.ann.subtitle')} actions={<Button onClick={() => setEditing({})}><Plus className="h-4 w-4" />{t('admin.ann.create')}</Button>} />
      <DataState loading={loading} error={error} onRetry={reload} empty={!data?.length}
        emptyProps={{ icon: Megaphone, title: t('admin.ann.empty'), action: <Button onClick={() => setEditing({})}>{t('admin.ann.create')}</Button> }}>
        <Table columns={columns} rows={data || []} />
        <Pagination meta={meta} onPage={setPage} />
      </DataState>
      {editing && <AnnouncementForm key={editing._id || 'new'} item={editing._id ? editing : null} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} loading={deleting} title={t('action.delete')} confirmLabel={t('action.delete')}
        message={toDelete ? t('admin.ann.confirmDelete', { title: toDelete.title }) : ''} />
    </div>
  );
}
