import { useEffect, useState } from 'react';
import { Award, Plus, Pencil, ShieldCheck, ShieldOff, Archive, Send, X, Info } from 'lucide-react';
import { useT, useI18n } from '../../i18n';
import { useFetch, useDebounced } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { Button, Checkbox, ConfirmDialog, DataState, Input, Modal, PageHeader, Pagination, SearchInput, Select, StatusBadge, Table, Textarea } from '../../components/ui';
import { formatDate, toDateInput } from '../../utils/format';

const EDU = ['Secondary', 'Undergraduate', 'Masters', 'PhD', 'Vocational', 'Any'];
const STATUSES = ['draft', 'pending', 'published', 'archived'];
const isUrl = (u) => /^https?:\/\/\S+\.\S+/i.test(u.trim());

const blank = {
  title: '', organization: '', description: '', eligibility: '', educationLevel: 'Any', country: '', isInternational: false, funding: '',
  deadline: '', requiredDocuments: [], applicationUrl: '', sourceUrl: '', status: 'draft',
};
const fromScholarship = (s) => ({
  ...blank, ...Object.fromEntries(Object.keys(blank).map((k) => [k, s[k] ?? blank[k]])),
  deadline: toDateInput(s.deadline), requiredDocuments: [...(s.requiredDocuments || [])], country: s.country || '', eligibility: s.eligibility || '', funding: s.funding || '', sourceUrl: s.sourceUrl || '',
});

function ScholarshipForm({ item, onClose, onSaved }) {
  const t = useT();
  const { run, loading, fieldErrors } = useMutation();
  const [form, setForm] = useState(item ? fromScholarship(item) : blank);
  const [errors, setErrors] = useState({});
  const [doc, setDoc] = useState('');
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const err = (k) => errors[k] || fieldErrors[k];

  const addDoc = () => {
    const v = doc.trim();
    if (v && !form.requiredDocuments.includes(v) && form.requiredDocuments.length < 50) setForm((f) => ({ ...f, requiredDocuments: [...f.requiredDocuments, v] }));
    setDoc('');
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (form.title.trim().length < 3) e.title = t('admin.sch.err.title');
    if (form.organization.trim().length < 2) e.organization = t('admin.sch.err.organization');
    if (form.description.trim().length < 10) e.description = t('admin.sch.err.description');
    if (!isUrl(form.applicationUrl)) e.applicationUrl = t('admin.sch.err.url');
    if (form.sourceUrl.trim() && !isUrl(form.sourceUrl)) e.sourceUrl = t('admin.sch.err.url');
    setErrors(e);
    if (Object.keys(e).length) return;
    const body = {
      ...form, title: form.title.trim(), organization: form.organization.trim(), description: form.description.trim(),
      applicationUrl: form.applicationUrl.trim(), sourceUrl: form.sourceUrl.trim(), deadline: form.deadline || '',
    };
    const res = await run((api) => (item ? api.patch(`/scholarships/${item._id}`, body) : api.post('/scholarships', body)), { success: t('state.saved') });
    if (res) onSaved();
  };

  return (
    <Modal open onClose={onClose} title={item ? t('admin.sch.edit') : t('admin.sch.create')} size="lg"
      footer={<><Button variant="secondary" type="button" onClick={onClose}>{t('action.cancel')}</Button><Button type="submit" form="sch-form" loading={loading}>{t('action.save')}</Button></>}>
      <form id="sch-form" onSubmit={submit} className="space-y-4" noValidate>
        <p className="flex gap-2 rounded-lg bg-sky-50 p-3 text-sm text-sky-800"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{t('admin.sch.formNote')}</p>
        <Input label={t('label.title')} value={form.title} onChange={set('title')} error={err('title')} required maxLength={250} />
        <Input label={t('admin.sch.organization')} value={form.organization} onChange={set('organization')} error={err('organization')} required maxLength={200} />
        <Textarea label={t('label.description')} value={form.description} onChange={set('description')} error={err('description')} required rows={4} maxLength={6000} />
        <Textarea label={t('admin.sch.eligibility')} value={form.eligibility} onChange={set('eligibility')} error={err('eligibility')} rows={3} maxLength={4000} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label={t('label.level')} value={form.educationLevel} onChange={set('educationLevel')} options={EDU} />
          <Input label={t('admin.sch.country')} value={form.country} onChange={set('country')} error={err('country')} maxLength={100} />
          <Input label={t('admin.sch.deadline')} type="date" value={form.deadline} onChange={set('deadline')} error={err('deadline')} />
          <Select label={t('label.status')} value={form.status} onChange={set('status')} options={STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))} />
        </div>
        <Checkbox label={t('admin.sch.international')} checked={form.isInternational} onChange={set('isInternational')} />
        <Textarea label={t('admin.sch.funding')} value={form.funding} onChange={set('funding')} error={err('funding')} rows={2} maxLength={1000} />
        <div>
          <label className="label" htmlFor="sch-doc">{t('admin.sch.documents')}</label>
          <div className="flex gap-2">
            <input id="sch-doc" className="input" value={doc} maxLength={300} onChange={(e) => setDoc(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addDoc(); } }} />
            <Button type="button" variant="secondary" onClick={addDoc}><Plus className="h-4 w-4" />{t('action.add')}</Button>
          </div>
          {form.requiredDocuments.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-2">
              {form.requiredDocuments.map((d) => (
                <li key={d} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs">
                  {d}<button type="button" aria-label={`${t('action.remove')}: ${d}`} onClick={() => setForm((f) => ({ ...f, requiredDocuments: f.requiredDocuments.filter((x) => x !== d) }))}><X className="h-3 w-3" /></button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Input label={t('admin.sch.applicationUrl')} type="url" value={form.applicationUrl} onChange={set('applicationUrl')} error={err('applicationUrl')} hint={t('admin.sch.applicationUrlHint')} required placeholder="https://" />
        <Input label={t('admin.sch.sourceUrl')} type="url" value={form.sourceUrl} onChange={set('sourceUrl')} error={err('sourceUrl')} hint={t('admin.sch.sourceUrlHint')} placeholder="https://" />
      </form>
    </Modal>
  );
}

export default function ManageScholarships() {
  const t = useT();
  const { lang } = useI18n();
  const [status, setStatus] = useState('');
  const [verification, setVerification] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { data, meta, loading, error, reload } = useFetch('/scholarships/manage', { status, verification, q: dq, page });
  const { run, loading: saving } = useMutation();
  const [editing, setEditing] = useState(null); // null | {} (new) | item
  const [confirm, setConfirm] = useState(null); // { item, kind: 'verify'|'unverify'|'publish'|'archive' }

  useEffect(() => { setPage(1); }, [status, verification, dq]);

  const doConfirm = async () => {
    const { item, kind } = confirm;
    const req = {
      verify: (api) => api.patch(`/scholarships/${item._id}`, { verificationStatus: 'verified' }),
      unverify: (api) => api.patch(`/scholarships/${item._id}`, { verificationStatus: 'unverified' }),
      publish: (api) => api.patch(`/scholarships/${item._id}`, { status: 'published' }),
      archive: (api) => api.delete(`/scholarships/${item._id}`),
    }[kind];
    const res = await run(req, { success: t('state.saved') });
    if (res) { setConfirm(null); reload(); }
  };

  const columns = [
    { key: 'title', header: t('label.title'), render: (s) => <div className="min-w-[14rem]"><p className="font-medium text-slate-900">{s.title}</p><p className="text-xs text-slate-500">{s.organization}</p></div> },
    { key: 'deadline', header: t('admin.sch.deadline'), render: (s) => <span className="whitespace-nowrap text-sm">{s.deadline ? formatDate(s.deadline, lang) : '—'}</span> },
    { key: 'status', header: t('label.status'), render: (s) => <StatusBadge status={s.status} label={t(`status.${s.status}`)} /> },
    { key: 'verification', header: t('admin.sch.verification'), render: (s) => <StatusBadge status={s.verificationStatus} label={t(`status.${s.verificationStatus}`)} /> },
    {
      key: 'a', header: '', render: (s) => (
        <div className="flex flex-wrap gap-1.5">
          <Button size="sm" variant="secondary" onClick={() => setEditing(s)}><Pencil className="h-4 w-4" />{t('action.edit')}</Button>
          {s.verificationStatus === 'verified'
            ? <Button size="sm" variant="secondary" onClick={() => setConfirm({ item: s, kind: 'unverify' })}><ShieldOff className="h-4 w-4" />{t('admin.sch.unverify')}</Button>
            : <Button size="sm" variant="secondary" onClick={() => setConfirm({ item: s, kind: 'verify' })}><ShieldCheck className="h-4 w-4" />{t('admin.sch.verify')}</Button>}
          {s.status !== 'published' && <Button size="sm" onClick={() => setConfirm({ item: s, kind: 'publish' })}><Send className="h-4 w-4" />{t('action.publish')}</Button>}
          {s.status !== 'archived' && <Button size="sm" variant="ghost" onClick={() => setConfirm({ item: s, kind: 'archive' })}><Archive className="h-4 w-4" />{t('action.archive')}</Button>}
        </div>
      ),
    },
  ];

  const confirmMsg = confirm ? t(`admin.sch.confirm.${confirm.kind}`, { title: confirm.item.title }) : '';

  return (
    <div>
      <PageHeader title={t('admin.sch.title')} subtitle={t('admin.sch.subtitle')} actions={<Button onClick={() => setEditing({})}><Plus className="h-4 w-4" />{t('admin.sch.add')}</Button>} />
      <p className="mb-4 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{t('admin.sch.verifyPolicy')}</p>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Button size="sm" variant={status === 'pending' ? 'primary' : 'secondary'} onClick={() => setStatus(status === 'pending' ? '' : 'pending')}>{t('admin.sch.pendingShortcut')}</Button>
      </div>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <SearchInput value={q} onChange={setQ} placeholder={t('admin.sch.search')} />
        <Select aria-label={t('label.status')} value={status} onChange={(e) => setStatus(e.target.value)} placeholder={t('admin.sch.anyStatus')} options={STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))} />
        <Select aria-label={t('admin.sch.verification')} value={verification} onChange={(e) => setVerification(e.target.value)} placeholder={t('admin.sch.anyVerification')}
          options={[{ value: 'verified', label: t('status.verified') }, { value: 'unverified', label: t('status.unverified') }]} />
      </div>
      <DataState loading={loading} error={error} onRetry={reload} empty={!data?.length}
        emptyProps={{ icon: Award, title: t('admin.sch.empty'), text: t('admin.sch.emptyText'), action: <Button onClick={() => setEditing({})}>{t('admin.sch.add')}</Button> }}>
        <Table columns={columns} rows={data || []} />
        <Pagination meta={meta} onPage={setPage} />
      </DataState>
      {editing && <ScholarshipForm key={editing._id || 'new'} item={editing._id ? editing : null} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      <ConfirmDialog open={!!confirm} onClose={() => setConfirm(null)} onConfirm={doConfirm} loading={saving} danger={confirm?.kind === 'archive'} title={confirm ? t(`admin.sch.confirmTitle.${confirm.kind}`) : ''} message={confirmMsg} />
    </div>
  );
}
