import { useState } from 'react';
import { Check, Info, Send, UserMinus, UserPlus, X } from 'lucide-react';
import { useT } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { api } from '../../services/api';
import { Button, Card, ConfirmDialog, DataState, ErrorState, Input, PageHeader, PageLoader, StatusBadge, Table } from '../../components/ui';
import { NoSchool, VerificationBanner, useMySchool } from '../../components/school/shared';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function InviteForm({ schoolId, verified, onDone }) {
  const t = useT();
  const { run, loading, fieldErrors } = useMutation();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (!EMAIL.test(email.trim())) { setError(t('school.val.email')); return; }
    setError('');
    const res = await run(() => api.post(`/schools/${schoolId}/invitations`, { email: email.trim() }), { success: t('school.members.invited') });
    if (res) { setEmail(''); onDone(); }
  };
  return (
    <Card className="mb-6">
      <h2 className="text-base font-semibold">{t('school.members.inviteTitle')}</h2>
      <p className="mb-3 mt-1 text-sm text-slate-500">{t(verified ? 'school.members.inviteHint' : 'school.members.inviteUnverified')}</p>
      <form onSubmit={submit} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <Input className="flex-1" label={t('label.email')} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} error={error || fieldErrors.email} />
        <Button type="submit" loading={loading} className="sm:mt-6"><Send className="h-4 w-4" />{t('school.members.sendInvite')}</Button>
      </form>
    </Card>
  );
}

function CreateAccountForm({ schoolId, role, onDone }) {
  const t = useT();
  const { run, loading, fieldErrors } = useMutation();
  const empty = { name: '', email: '', password: '' };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [creds, setCreds] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.name.trim().length < 2) errs.name = t('school.val.name');
    if (!EMAIL.test(form.email.trim())) errs.email = t('school.val.email');
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const body = { name: form.name.trim(), email: form.email.trim(), role };
    if (form.password) body.password = form.password;
    const res = await run(() => api.post(`/schools/${schoolId}/accounts`, body), { success: t('school.create.created') });
    if (res) { setCreds(res.credentials || res.data?.credentials); setForm(empty); onDone(); }
  };
  return (
    <Card className="mb-6">
      <h2 className="text-base font-semibold">{t('school.create.title')}</h2>
      <p className="mb-3 mt-1 text-sm text-slate-500">{t('school.create.hint', { role: t(`school.create.${role}`) })}</p>
      {creds && (
        <div role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
          <p className="font-semibold">{t('school.create.share')}</p>
          <p className="mt-1 font-mono">{creds.email} / {creds.password}</p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => navigator.clipboard?.writeText(`${creds.email} / ${creds.password}`)}>{t('school.create.copy')}</Button>
            <Button size="sm" variant="ghost" onClick={() => setCreds(null)}>{t('school.create.done')}</Button>
          </div>
        </div>
      )}
      <form onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-3 sm:items-start">
        <Input label={t('label.name')} required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errors.name || fieldErrors.name} />
        <Input label={t('label.email')} type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} error={errors.email || fieldErrors.email} />
        <Input label={t('school.create.password')} value={form.password} autoComplete="off" onChange={(e) => setForm({ ...form, password: e.target.value })} error={fieldErrors.password} />
        <Button type="submit" loading={loading}><UserPlus className="h-4 w-4" />{t('school.create.submit')}</Button>
      </form>
    </Card>
  );
}

export default function SchoolMembers({ role = 'teacher' }) {
  const t = useT();
  const isTeacher = role === 'teacher';
  const { school, loading: sl, error: se, reload: sr } = useMySchool();
  const { data, loading, error, reload } = useFetch(school ? `/schools/${school._id}/members` : null, { role, limit: 100 }, { enabled: !!school });
  const { run, loading: busy } = useMutation();
  const [removing, setRemoving] = useState(null);

  if (sl) return <PageLoader />;
  if (se) return <ErrorState message={se} onRetry={sr} />;
  if (!school) return <div><PageHeader title={t(isTeacher ? 'school.members.teachersTitle' : 'school.members.studentsTitle')} /><NoSchool /></div>;

  const setStatus = async (m, status, msg) => {
    const res = await run(() => api.patch(`/schools/${school._id}/members/${m._id}`, { status }), { success: msg });
    if (res) { setRemoving(null); reload(); }
  };
  const items = data || [];
  const pending = items.filter((m) => m.status === 'pending');
  const others = items.filter((m) => m.status !== 'pending');

  const columns = [
    { key: 'name', header: t('label.name'), render: (m) => <div><p className="font-medium text-slate-900">{m.user?.name}</p><p className="text-xs text-slate-500">{m.user?.email}</p></div> },
    ...(isTeacher ? [{ key: 'phone', header: t('label.phone'), render: (m) => m.user?.phone || '—' }] : [{ key: 'lvl', header: t('label.level'), render: (m) => [m.user?.level, m.user?.year].filter(Boolean).join(' ') || '—' }]),
    { key: 'status', header: t('label.status'), render: (m) => <StatusBadge status={m.status} label={t(`school.status.${m.status}`)} /> },
    { key: 'actions', header: '', render: (m) => (
      <div className="flex justify-end gap-1">
        {m.status === 'pending' && <Button size="sm" loading={busy} onClick={() => setStatus(m, 'active', t('school.members.approved'))}><Check className="h-3.5 w-3.5" />{t('action.approve')}</Button>}
        {m.status === 'pending'
          ? <Button size="sm" variant="secondary" disabled={busy} onClick={() => setStatus(m, 'removed', t('school.members.rejected'))}><X className="h-3.5 w-3.5" />{t('action.reject')}</Button>
          : <Button size="sm" variant="ghost" onClick={() => setRemoving(m)} aria-label={t('action.remove')}><UserMinus className="h-4 w-4 text-red-600" /></Button>}
      </div>) },
  ];

  return (
    <div>
      <PageHeader title={t(isTeacher ? 'school.members.teachersTitle' : 'school.members.studentsTitle')} subtitle={t(isTeacher ? 'school.members.teachersSubtitle' : 'school.members.studentsSubtitle')} />
      <div className="mb-6"><VerificationBanner school={school} /></div>
      <CreateAccountForm schoolId={school._id} role={role} onDone={reload} />
      {isTeacher && <InviteForm schoolId={school._id} verified={school.verificationStatus === 'verified'} onDone={reload} />}
      {!isTeacher && (
        <p className="mb-6 flex items-start gap-2 rounded-lg bg-sky-50 p-3 text-sm text-sky-800" role="note"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{t('school.members.studentInfo')}</p>
      )}
      <DataState loading={loading && !data} error={error} onRetry={reload} empty={!items.length} emptyProps={{ title: t(isTeacher ? 'school.members.noTeachers' : 'school.members.noStudents'), text: t(isTeacher ? 'school.members.noTeachersText' : 'school.members.noStudentsText') }}>
        <div className="space-y-6">
          {!isTeacher && pending.length > 0 && (
            <section><h2 className="mb-2 text-base font-semibold">{t('school.members.requests', { count: pending.length })}</h2><Table columns={columns} rows={pending} /></section>
          )}
          {(isTeacher ? items : others).length > 0 && (
            <section>{!isTeacher && <h2 className="mb-2 text-base font-semibold">{t('school.members.activeStudents')}</h2>}<Table columns={columns} rows={isTeacher ? items : others} /></section>
          )}
        </div>
      </DataState>
      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} loading={busy} onConfirm={() => setStatus(removing, 'removed', t('school.members.removed'))}
        title={t('school.members.removeTitle')} message={t('school.members.removeMsg', { name: removing?.user?.name || '' })} confirmLabel={t('action.remove')} />
    </div>
  );
}
