import { useEffect, useState } from 'react';
import { CheckCircle2, MailWarning } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useConfig } from '../../contexts/ConfigContext';
import { useI18n, LANGUAGES } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { Badge, Button, Card, Checkbox, Input, PageHeader, Select, Textarea } from '../../components/ui';
import { formatDate } from '../../utils/format';

const PREF_KEYS = ['email', 'inApp', 'exams', 'scholarships', 'studyReminders', 'announcements'];
const isHttpUrl = (v) => /^https?:\/\/\S+$/i.test(v);

function ProfileForm({ user, setUser }) {
  const { t, setLang } = useI18n();
  const { config } = useConfig();
  const { run, loading, fieldErrors } = useMutation();
  const subjects = useFetch('/subjects', undefined, { enabled: user.role === 'teacher' });
  const [f, setF] = useState(() => ({
    name: user.name || '', phone: user.phone || '', bio: user.bio || '', language: user.language || 'en', level: user.level || '', year: user.year || '',
    district: user.district || '', schoolName: user.schoolName || '', avatarUrl: user.avatarUrl || '', subjects: (user.subjects || []).map((s) => s._id || s),
  }));
  const locked = user.role === 'teacher'; // maintained by administrators
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value, ...(k === 'level' ? { year: '' } : {}) }));
  const years = config.years?.[f.level] || [];

  const submit = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (f.name.trim().length < 2) e.name = t('account.profile.err.name');
    if (f.phone.length > 30) e.phone = t('account.profile.err.max', { max: 30 });
    if (f.bio.length > 500) e.bio = t('account.profile.err.max', { max: 500 });
    if (f.avatarUrl && !isHttpUrl(f.avatarUrl)) e.avatarUrl = t('account.profile.err.url');
    if (f.year && !years.includes(f.year)) e.year = t('account.profile.err.year');
    setErrors(e);
    if (Object.keys(e).length) return;
    const body = locked ? { language: f.language, ...(f.avatarUrl ? { avatarUrl: f.avatarUrl.trim() } : {}) } : {
      name: f.name.trim(), phone: f.phone.trim(), bio: f.bio.trim(), language: f.language, district: f.district.trim(), schoolName: f.schoolName.trim(),
      ...(f.avatarUrl ? { avatarUrl: f.avatarUrl.trim() } : {}),
      ...(user.role === 'student' ? { ...(f.level ? { level: f.level } : {}), ...(f.year ? { year: f.year } : {}) } : {}),
    };
    const res = await run((api) => api.patch('/users/me', body), { success: t('account.profile.saved') });
    if (res?.data?.user) { setUser(res.data.user); setLang(f.language); }
  };
  const err = (k) => errors[k] || fieldErrors[k];
  const toggleSubject = (id) => setF((s) => ({ ...s, subjects: s.subjects.includes(id) ? s.subjects.filter((x) => x !== id) : [...s.subjects, id] }));

  return (
    <Card>
      <h2 className="mb-4 text-lg font-semibold">{t('account.profile.details')}</h2>
      {locked && <p className="mb-4 rounded-lg bg-sky-50 p-3 text-sm text-sky-800" role="note">{t('account.profile.adminManaged')}</p>}
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t('label.name')} required disabled={locked} value={f.name} onChange={set('name')} error={err('name')} maxLength={100} autoComplete="name" />
          <Input label={t('label.phone')} disabled={locked} value={f.phone} onChange={set('phone')} error={err('phone')} maxLength={30} autoComplete="tel" />
          <Select label={t('label.language')} value={f.language} onChange={set('language')} options={LANGUAGES.map((l) => ({ value: l.code, label: l.label }))} />
          <Input label={t('label.district')} disabled={locked} value={f.district} onChange={set('district')} error={err('district')} maxLength={100} />
          {user.role === 'student' && (
            <>
              <Select label={t('label.level')} value={f.level} onChange={set('level')} placeholder={t('account.profile.select')} options={config.levels} error={err('level')} />
              <Select label={t('label.year')} value={f.year} onChange={set('year')} placeholder={t('account.profile.select')} options={years} error={err('year')} disabled={!f.level} />
            </>
          )}
          <Input label={t('label.school')} disabled={locked} value={f.schoolName} onChange={set('schoolName')} error={err('schoolName')} maxLength={150} className={user.role === 'student' ? '' : ''} />
          <Input label={t('account.profile.avatar')} type="url" value={f.avatarUrl} onChange={set('avatarUrl')} error={err('avatarUrl')} hint={t('account.profile.avatarHint')} placeholder="https://" />
        </div>
        <Textarea label={t('account.profile.bio')} disabled={locked} rows={3} maxLength={500} value={f.bio} onChange={set('bio')} error={err('bio')} hint={`${f.bio.length} / 500`} />
        {user.role === 'teacher' && (
          <fieldset>
            <legend className="label">{t('account.profile.subjects')}</legend>
            {subjects.error ? <p className="text-sm text-red-600">{subjects.error}</p> : (
              <div className="grid max-h-48 gap-2 overflow-y-auto rounded-lg border border-slate-200 p-3 sm:grid-cols-2">
                {(subjects.data || []).map((s) => <Checkbox key={s._id} label={s.name} disabled checked={f.subjects.includes(s._id)} onChange={() => toggleSubject(s._id)} />)}
              </div>
            )}
          </fieldset>
        )}
        <div className="flex justify-end"><Button type="submit" loading={loading}>{t('action.saveChanges')}</Button></div>
      </form>
    </Card>
  );
}

function PrefsForm({ user, setUser }) {
  const { t } = useI18n();
  const { run, loading } = useMutation();
  const [prefs, setPrefs] = useState({});
  useEffect(() => { setPrefs({ email: false, inApp: true, exams: true, scholarships: true, studyReminders: true, announcements: true, ...(user.notificationPrefs || {}) }); }, [user]);
  const save = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(PREF_KEYS.map((k) => [k, !!prefs[k]]));
    const res = await run((api) => api.patch('/users/me', { notificationPrefs: body }), { success: t('account.profile.saved') });
    if (res?.data?.user) setUser(res.data.user);
  };
  return (
    <Card>
      <h2 className="mb-1 text-lg font-semibold">{t('account.prefs.title')}</h2>
      <p className="mb-4 text-sm text-slate-500">{t('account.prefs.emailNote')}</p>
      <form onSubmit={save} className="space-y-3">
        {PREF_KEYS.map((k) => <Checkbox key={k} label={t(`account.prefs.${k}`)} checked={!!prefs[k]} onChange={(e) => setPrefs((p) => ({ ...p, [k]: e.target.checked }))} />)}
        <div className="flex justify-end"><Button type="submit" loading={loading}>{t('action.save')}</Button></div>
      </form>
    </Card>
  );
}

function PasswordForm() {
  const { t } = useI18n();
  const { run, loading, fieldErrors } = useMutation();
  const [f, setF] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const submit = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (!f.currentPassword) e.currentPassword = t('account.pw.err.current');
    if (f.newPassword.length < 8 || !/[a-zA-Z]/.test(f.newPassword) || !/[0-9]/.test(f.newPassword)) e.newPassword = t('account.pw.err.rules');
    else if (f.newPassword.length > 128) e.newPassword = t('account.pw.err.rules');
    if (f.confirm !== f.newPassword) e.confirm = t('account.pw.err.match');
    setErrors(e);
    if (Object.keys(e).length) return;
    const res = await run((api) => api.post('/auth/change-password', { currentPassword: f.currentPassword, newPassword: f.newPassword }), { success: t('account.pw.changed') });
    if (res) setF({ currentPassword: '', newPassword: '', confirm: '' });
  };
  const err = (k) => errors[k] || fieldErrors[k];
  return (
    <Card>
      <h2 className="mb-4 text-lg font-semibold">{t('account.pw.title')}</h2>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input type="password" label={t('account.pw.current')} required autoComplete="current-password" value={f.currentPassword} onChange={set('currentPassword')} error={err('currentPassword')} />
        <Input type="password" label={t('account.pw.new')} required autoComplete="new-password" value={f.newPassword} onChange={set('newPassword')} error={err('newPassword')} hint={t('account.pw.rules')} />
        <Input type="password" label={t('account.pw.confirm')} required autoComplete="new-password" value={f.confirm} onChange={set('confirm')} error={err('confirm')} />
        <div className="flex justify-end"><Button type="submit" loading={loading}>{t('account.pw.submit')}</Button></div>
      </form>
    </Card>
  );
}

export default function Profile() {
  const { t, lang } = useI18n();
  const { user, setUser } = useAuth();
  const { run, loading } = useMutation();
  const resend = () => run((api) => api.post('/auth/resend-verification'), { success: t('account.verify.sent') });

  return (
    <div>
      <PageHeader title={t('nav.profile')} subtitle={t('account.profile.subtitle')} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <ProfileForm user={user} setUser={setUser} />
          <PrefsForm user={user} setUser={setUser} />
          <PasswordForm />
        </div>
        <div className="space-y-6">
          <Card>
            <h2 className="mb-3 text-lg font-semibold">{t('account.info.title')}</h2>
            <dl className="space-y-3 text-sm">
              <div><dt className="text-slate-500">{t('label.email')}</dt><dd className="break-all font-medium">{user.email}</dd></div>
              <div><dt className="text-slate-500">{t('account.info.role')}</dt><dd><Badge tone="teal">{t(`role.${user.role}`)}</Badge></dd></div>
              {user.createdAt && <div><dt className="text-slate-500">{t('account.info.since')}</dt><dd className="font-medium">{formatDate(user.createdAt, lang)}</dd></div>}
            </dl>
          </Card>
          <Card>
            <h2 className="mb-3 text-lg font-semibold">{t('account.verify.title')}</h2>
            {user.emailVerified ? (
              <p className="flex items-center gap-2 text-sm text-emerald-700"><CheckCircle2 className="h-5 w-5" aria-hidden="true" />{t('account.verify.verified')}</p>
            ) : (
              <div>
                <p className="flex items-start gap-2 text-sm text-amber-800"><MailWarning className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />{t('account.verify.unverified', { email: user.email })}</p>
                <Button className="mt-3" variant="secondary" size="sm" loading={loading} onClick={resend}>{t('account.verify.resend')}</Button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
