import { useState } from 'react';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { useT, useI18n } from '../../i18n';
import { useFetch, useDebounced } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { Badge, Button, Checkbox, ConfirmDialog, DataState, Input, Modal, PageHeader, Pagination, SearchInput, Table } from '../../components/ui';
import { formatDateTime } from '../../utils/format';

function AdminModal({ open, admin, onClose, onSaved }) {
  const t = useT();
  const { data: catalog } = useFetch('/admin/permissions');
  const { run, loading, fieldErrors } = useMutation();
  const editing = !!admin;
  const [form, setForm] = useState(null);
  const f = form || { name: admin?.name || '', email: admin?.email || '', password: '', permissions: admin?.permissions || [] };
  const set = (k, v) => setForm({ ...f, [k]: v });
  const toggle = (k) => set('permissions', f.permissions.includes(k) ? f.permissions.filter((x) => x !== k) : [...f.permissions, k]);
  const close = () => { setForm(null); onClose(); };
  const submit = async (e) => {
    e.preventDefault();
    const res = editing
      ? await run((api) => api.patch(`/superadmin/admins/${admin._id}`, { name: f.name.trim(), permissions: f.permissions }), { success: t('sa.saved') })
      : await run((api) => api.post('/superadmin/admins', { ...f, name: f.name.trim(), email: f.email.trim() }), { success: t('sa.created') });
    if (res) { setForm(null); onSaved(); }
  };
  return (
    <Modal open={open} onClose={close} title={editing ? t('sa.edit') : t('sa.create')} size="lg"
      footer={<><Button variant="secondary" type="button" onClick={close}>{t('action.cancel')}</Button><Button type="submit" form="admin-form" loading={loading}>{t('action.save')}</Button></>}>
      <form id="admin-form" onSubmit={submit} className="space-y-4">
        {!editing && <p className="text-sm text-slate-500">{t('sa.hint')}</p>}
        <Input label={t('label.name')} value={f.name} onChange={(e) => set('name', e.target.value)} error={fieldErrors.name} required maxLength={100} />
        {!editing && <Input label={t('label.email')} type="email" value={f.email} onChange={(e) => set('email', e.target.value)} error={fieldErrors.email} required autoComplete="off" />}
        {!editing && <Input label={t('label.password')} type="password" value={f.password} onChange={(e) => set('password', e.target.value)} error={fieldErrors.password} required autoComplete="new-password" />}
        <fieldset>
          <legend className="mb-2 flex w-full items-center justify-between text-sm font-medium text-slate-700">
            {t('sa.perms')}
            <span className="space-x-3 text-xs">
              <button type="button" className="text-brand-700 hover:underline" onClick={() => set('permissions', (catalog || []).map((p) => p.key))}>{t('sa.selectAll')}</button>
              <button type="button" className="text-slate-500 hover:underline" onClick={() => set('permissions', [])}>{t('sa.clear')}</button>
            </span>
          </legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(catalog || []).map((p) => <Checkbox key={p.key} label={p.label} checked={f.permissions.includes(p.key)} onChange={() => toggle(p.key)} />)}
          </div>
          {fieldErrors.permissions && <p className="mt-1 text-xs text-red-600">{fieldErrors.permissions}</p>}
        </fieldset>
      </form>
    </Modal>
  );
}

export default function Administrators() {
  const t = useT();
  const { lang } = useI18n();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { data, meta, loading, error, reload } = useFetch('/superadmin/admins', { q: dq, page });
  const { run, loading: busy } = useMutation();
  const [edit, setEdit] = useState(undefined); // undefined closed, null create, object edit
  const [confirm, setConfirm] = useState(null); // { kind, admin }

  const doConfirm = async () => {
    const { kind, admin } = confirm;
    const res = kind === 'delete'
      ? await run((api) => api.delete(`/superadmin/admins/${admin._id}`), { success: t('sa.deleted') })
      : await run((api) => api.patch(`/superadmin/admins/${admin._id}`, { isActive: kind === 'reactivate' }), { success: t('sa.saved') });
    if (res) { setConfirm(null); reload(); }
  };

  const columns = [
    { key: 'name', header: t('label.name'), render: (a) => <div className="min-w-[10rem]"><p className="font-medium text-slate-900">{a.name} {a.role === 'super_admin' && <Badge tone="red">{t('sa.superBadge')}</Badge>}</p><p className="text-xs text-slate-500">{a.email}</p></div> },
    { key: 'permissions', header: t('sa.perms'), render: (a) => a.role === 'super_admin' ? <span className="text-xs text-slate-500">All</span> : <span className="text-xs text-slate-600">{a.permissions?.length ? `${a.permissions.length}` : t('sa.noPerms')}</span> },
    { key: 'isActive', header: t('label.status'), render: (a) => <Badge tone={a.isActive ? 'green' : 'red'}>{a.isActive ? t('status.active') : t('admin.users.inactive')}</Badge> },
    { key: 'lastLoginAt', header: t('admin.users.lastLogin'), render: (a) => <span className="whitespace-nowrap text-xs text-slate-600">{a.lastLoginAt ? formatDateTime(a.lastLoginAt, lang) : t('admin.users.never')}</span> },
    { key: 'createdBy', header: t('sa.createdBy'), render: (a) => <span className="text-xs text-slate-600">{a.createdBy?.name || '—'}</span> },
    {
      key: 'actions', header: '', render: (a) => a.role === 'super_admin' ? null : (
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => setEdit(a)}>{t('sa.edit')}</Button>
          <Button size="sm" variant="secondary" onClick={() => setConfirm({ kind: a.isActive ? 'suspend' : 'reactivate', admin: a })}>{a.isActive ? t('sa.suspend') : t('sa.reactivate')}</Button>
          <Button size="sm" variant="danger" onClick={() => setConfirm({ kind: 'delete', admin: a })}>{t('sa.delete')}</Button>
        </div>
      ),
    },
  ];

  const msg = confirm ? t(confirm.kind === 'delete' ? 'sa.confirmDelete' : confirm.kind === 'suspend' ? 'sa.confirmSuspend' : 'sa.confirmReactivate', { name: confirm.admin.name }) : '';
  return (
    <div>
      <PageHeader title={t('sa.title')} subtitle={t('sa.subtitle')} actions={<Button onClick={() => setEdit(null)}><UserPlus className="h-4 w-4" />{t('sa.create')}</Button>} />
      <div className="mb-4 max-w-md"><SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder={t('sa.search')} /></div>
      <DataState loading={loading} error={error} onRetry={reload} empty={!data?.length} emptyProps={{ icon: ShieldCheck, title: t('state.noResults') }}>
        <Table columns={columns} rows={data || []} />
        <Pagination meta={meta} onPage={setPage} />
      </DataState>
      {edit !== undefined && <AdminModal open admin={edit} onClose={() => setEdit(undefined)} onSaved={() => { setEdit(undefined); reload(); }} />}
      <ConfirmDialog open={!!confirm} onClose={() => setConfirm(null)} onConfirm={doConfirm} loading={busy} danger={confirm?.kind !== 'reactivate'}
        title={confirm ? t(`sa.${confirm.kind}`) : ''} message={msg} confirmLabel={t('action.confirm')} />
    </div>
  );
}
