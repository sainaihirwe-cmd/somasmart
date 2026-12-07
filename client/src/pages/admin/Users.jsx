import { useState } from 'react';
import { UserPlus, Users as UsersIcon } from 'lucide-react';
import { useT, useI18n } from '../../i18n';
import { useFetch, useDebounced } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { useAuth } from '../../contexts/AuthContext';
import { Badge, Button, Checkbox, ConfirmDialog, DataState, Input, Modal, PageHeader, Pagination, SearchInput, Select, Table } from '../../components/ui';
import { Changes } from './AuditLogs';
import { formatDate, formatDateTime } from '../../utils/format';

const ROLES = ['student', 'teacher', 'school', 'content_manager', 'admin', 'super_admin'];
const ASSIGNABLE = ['student', 'teacher', 'school', 'content_manager'];
const ROLE_TONE = { student: 'blue', teacher: 'purple', school: 'teal', content_manager: 'amber', admin: 'red', super_admin: 'red' };

function CreateUserModal({ open, onClose, onCreated }) {
  const t = useT();
  const { run, loading, fieldErrors } = useMutation();
  const empty = { name: '', email: '', password: '', role: 'content_manager' };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const validate = () => {
    const e = {};
    if (form.name.trim().length < 2) e.name = t('admin.users.err.name');
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = t('admin.users.err.email');
    if (form.password.length < 8 || !/[a-zA-Z]/.test(form.password) || !/[0-9]/.test(form.password)) e.password = t('admin.users.err.password');
    return e;
  };
  const submit = async (ev) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    const res = await run((api) => api.post('/users', { ...form, name: form.name.trim(), email: form.email.trim() }), { success: t('admin.users.created') });
    if (res) { setForm(empty); onCreated(); }
  };
  const err = (k) => errors[k] || fieldErrors[k];
  return (
    <Modal open={open} onClose={onClose} title={t('admin.users.create')}
      footer={<><Button variant="secondary" type="button" onClick={onClose}>{t('action.cancel')}</Button><Button type="submit" form="create-user-form" loading={loading}>{t('action.create')}</Button></>}>
      <form id="create-user-form" onSubmit={submit} className="space-y-4" noValidate>
        <p className="text-sm text-slate-500">{t('admin.users.createHint')}</p>
        <Input label={t('label.name')} value={form.name} onChange={set('name')} error={err('name')} required maxLength={100} />
        <Input label={t('label.email')} type="email" value={form.email} onChange={set('email')} error={err('email')} required autoComplete="off" />
        <Input label={t('label.password')} type="password" value={form.password} onChange={set('password')} error={err('password')} hint={t('admin.users.passwordHint')} required autoComplete="new-password" />
        <Select label={t('admin.users.role')} value={form.role} onChange={set('role')} error={err('role')} options={ASSIGNABLE.map((r) => ({ value: r, label: t(`role.${r}`) }))} />
      </form>
    </Modal>
  );
}

/** Administrators maintain a teacher's professional data (teachers cannot edit it themselves). */
function EditUserModal({ user, onClose, onSaved }) {
  const t = useT();
  const { run, loading, fieldErrors } = useMutation();
  const isTeacher = user.role === 'teacher';
  const subjects = useFetch('/subjects', undefined, { enabled: isTeacher });
  const [f, setF] = useState({ name: user.name || '', phone: user.phone || '', district: user.district || '', schoolName: user.schoolName || '', bio: user.bio || '', subjects: (user.subjects || []).map((s) => s._id || s) });
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const toggle = (id) => setF((s) => ({ ...s, subjects: s.subjects.includes(id) ? s.subjects.filter((x) => x !== id) : [...s.subjects, id] }));
  const submit = async (ev) => {
    ev.preventDefault();
    const body = { name: f.name.trim(), phone: f.phone.trim(), district: f.district.trim(), schoolName: f.schoolName.trim(), bio: f.bio.trim(), ...(isTeacher ? { subjects: f.subjects } : {}) };
    const res = await run((api) => api.patch(`/users/${user._id}`, body), { success: t('state.saved') });
    if (res) onSaved();
  };
  return (
    <Modal open onClose={onClose} title={`${t('admin.users.editDetails')} - ${user.name}`} size="lg"
      footer={<><Button variant="secondary" type="button" onClick={onClose}>{t('action.cancel')}</Button><Button type="submit" form="edit-user-form" loading={loading}>{t('action.save')}</Button></>}>
      <form id="edit-user-form" onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t('label.name')} value={f.name} onChange={set('name')} error={fieldErrors.name} maxLength={100} required />
          <Input label={t('label.phone')} value={f.phone} onChange={set('phone')} error={fieldErrors.phone} maxLength={30} />
          <Input label={t('label.district')} value={f.district} onChange={set('district')} error={fieldErrors.district} maxLength={100} />
          <Input label={t('label.school')} value={f.schoolName} onChange={set('schoolName')} error={fieldErrors.schoolName} maxLength={150} />
        </div>
        <Input label={t('account.profile.bio')} value={f.bio} onChange={set('bio')} error={fieldErrors.bio} maxLength={500} />
        {isTeacher && (
          <fieldset>
            <legend className="label">{t('account.profile.subjects')}</legend>
            <div className="grid max-h-48 gap-2 overflow-y-auto rounded-lg border border-slate-200 p-3 sm:grid-cols-2">
              {(subjects.data || []).map((s) => <Checkbox key={s._id} label={s.name} checked={f.subjects.includes(s._id)} onChange={() => toggle(s._id)} />)}
            </div>
          </fieldset>
        )}
      </form>
    </Modal>
  );
}

function HistoryModal({ user, onClose }) {
  const t = useT();
  const { lang } = useI18n();
  const { data, loading, error, reload } = useFetch(`/admin/users/${user._id}/activity`);
  return (
    <Modal open onClose={onClose} title={`${t('users.historyTitle')} — ${user.name}`} size="lg" footer={<Button variant="secondary" onClick={onClose}>{t('action.close')}</Button>}>
      <DataState loading={loading} error={error} onRetry={reload} empty={!data || (!data.audits.length && !data.activity.length)} emptyProps={{ title: t('users.noHistory') }}>
        <h3 className="mb-1 text-sm font-semibold text-slate-800">{t('users.adminActions')}</h3>
        <ul className="mb-4 space-y-2">{(data?.audits || []).map((a) => <li key={a._id} className="text-sm text-slate-700">{a.summary}<span className="block text-xs text-slate-500">{a.actorName} · {formatDateTime(a.createdAt, lang)}</span><Changes changes={a.changes} /></li>)}</ul>
        <h3 className="mb-1 text-sm font-semibold text-slate-800">{t('users.learning')}</h3>
        <ul className="space-y-1">{(data?.activity || []).map((a) => <li key={a._id} className="text-sm text-slate-700">{a.label || a.action}<span className="ml-2 text-xs text-slate-500">{formatDateTime(a.createdAt, lang)}</span></li>)}</ul>
      </DataState>
    </Modal>
  );
}

export default function Users() {
  const t = useT();
  const { lang } = useI18n();
  const { user: me } = useAuth();
  const meId = me?._id || me?.id;
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [active, setActive] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { data, meta, loading, error, reload } = useFetch('/users', { q: dq, role, active, page });
  const { run, loading: saving } = useMutation();
  const [roleChange, setRoleChange] = useState(null); // { user, role }
  const [toggle, setToggle] = useState(null);
  const [creating, setCreating] = useState(false);
  const [history, setHistory] = useState(null);
  const [editing, setEditing] = useState(null);

  const patch = async (u, body, success) => {
    const res = await run((api) => api.patch(`/users/${u._id}`, body), { success });
    if (res) reload();
    return res;
  };
  const confirmRole = async () => { if (await patch(roleChange.user, { role: roleChange.role }, t('admin.users.roleUpdated'))) setRoleChange(null); };
  const confirmToggle = async () => { if (await patch(toggle, { isActive: !toggle.isActive }, t('admin.users.statusUpdated'))) setToggle(null); };
  const filterChange = (setter) => (e) => { setter(e.target.value); setPage(1); };

  const columns = [
    { key: 'name', header: t('label.name'), render: (u) => <div className="min-w-[10rem]"><p className="font-medium text-slate-900">{u.name}</p><p className="text-xs text-slate-500">{u.email}</p></div> },
    {
      key: 'role', header: t('admin.users.role'), render: (u) => {
        const self = u._id === meId;
        const locked = self || u.role === 'admin' || u.role === 'super_admin';
        return (
          <div className="space-y-1">
            <Badge tone={ROLE_TONE[u.role] || 'gray'}>{t(`role.${u.role}`)}</Badge>
            <select aria-label={t('admin.users.changeRole')} className="input block py-1 text-xs" value={u.role} disabled={locked || saving} title={locked ? t('admin.users.selfBlocked') : undefined}
              onChange={(e) => e.target.value !== u.role && setRoleChange({ user: u, role: e.target.value })}>
              {(locked ? ROLES : ASSIGNABLE).map((r) => <option key={r} value={r}>{t(`role.${r}`)}</option>)}
            </select>
          </div>
        );
      },
    },
    { key: 'isActive', header: t('label.status'), render: (u) => <Badge tone={u.isActive ? 'green' : 'red'}>{u.isActive ? t('status.active') : t('admin.users.inactive')}</Badge> },
    { key: 'emailVerified', header: t('admin.users.verified'), render: (u) => <Badge tone={u.emailVerified ? 'green' : 'amber'}>{u.emailVerified ? t('status.verified') : t('status.unverified')}</Badge> },
    { key: 'lastLoginAt', header: t('admin.users.lastLogin'), render: (u) => <span className="whitespace-nowrap text-xs text-slate-600">{u.lastLoginAt ? formatDateTime(u.lastLoginAt, lang) : t('admin.users.never')}</span> },
    { key: 'createdAt', header: t('admin.users.joined'), render: (u) => <span className="whitespace-nowrap text-xs text-slate-600">{formatDate(u.createdAt, lang)}</span> },
    {
      key: 'actions', header: '', render: (u) => {
        const locked = u._id === meId || u.role === 'admin' || u.role === 'super_admin';
        return (
          <div className="flex gap-2">
            {!['admin', 'super_admin'].includes(u.role) && <Button size="sm" variant="secondary" onClick={() => setEditing(u)}>{t('admin.users.editDetails')}</Button>}
            <Button size="sm" variant="secondary" onClick={() => setHistory(u)}>{t('users.history')}</Button>
            <Button size="sm" variant={u.isActive ? 'secondary' : 'primary'} disabled={locked || saving} title={locked ? t('admin.users.selfBlocked') : undefined} onClick={() => setToggle(u)}>
              {u.isActive ? t('admin.users.deactivate') : t('admin.users.activate')}
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader title={t('admin.users.title')} subtitle={t('admin.users.subtitle')}
        actions={<Button onClick={() => setCreating(true)}><UserPlus className="h-4 w-4" />{t('admin.users.create')}</Button>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder={t('admin.users.searchPlaceholder')} />
        <Select aria-label={t('admin.users.role')} value={role} onChange={filterChange(setRole)} placeholder={t('admin.users.allRoles')} options={ROLES.map((r) => ({ value: r, label: t(`role.${r}`) }))} />
        <Select aria-label={t('label.status')} value={active} onChange={filterChange(setActive)} placeholder={t('admin.users.anyStatus')}
          options={[{ value: 'true', label: t('status.active') }, { value: 'false', label: t('admin.users.inactive') }]} />
      </div>
      <DataState loading={loading} error={error} onRetry={reload} empty={!data?.length} emptyProps={{ icon: UsersIcon, title: t('state.noResults') }}>
        <Table columns={columns} rows={data || []} />
        <Pagination meta={meta} onPage={setPage} />
      </DataState>

      <ConfirmDialog open={!!roleChange} onClose={() => setRoleChange(null)} onConfirm={confirmRole} loading={saving}
        title={t('admin.users.confirmRoleTitle')} confirmLabel={t('action.confirm')}
        message={roleChange ? t('admin.users.confirmRole', { name: roleChange.user.name, from: t(`role.${roleChange.user.role}`), to: t(`role.${roleChange.role}`) }) : ''} />
      <ConfirmDialog open={!!toggle} onClose={() => setToggle(null)} onConfirm={confirmToggle} loading={saving} danger={!!toggle?.isActive}
        title={toggle?.isActive ? t('admin.users.deactivate') : t('admin.users.activate')}
        message={toggle ? t(toggle.isActive ? 'admin.users.confirmDeactivate' : 'admin.users.confirmActivate', { name: toggle.name }) : ''} />
      {editing && <EditUserModal user={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {history && <HistoryModal user={history} onClose={() => setHistory(null)} />}
      <CreateUserModal open={creating} onClose={() => setCreating(false)} onCreated={() => { setCreating(false); reload(); }} />
    </div>
  );
}
