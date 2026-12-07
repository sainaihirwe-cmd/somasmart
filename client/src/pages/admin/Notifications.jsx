import { useState } from 'react';
import { Send } from 'lucide-react';
import { useT, useI18n } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { useAuth } from '../../contexts/AuthContext';
import { Button, Card, Checkbox, ConfirmDialog, DataState, Input, PageHeader, Textarea } from '../../components/ui';
import { formatDateTime } from '../../utils/format';

export default function Notifications() {
  const t = useT();
  const { lang } = useI18n();
  const { user } = useAuth();
  const audiences = ['all', 'student', 'teacher', 'school', 'content_manager', ...(user.role === 'super_admin' ? ['admin'] : [])];
  const { data: history, loading, error, reload } = useFetch('/admin/notifications');
  const { run, loading: sending, fieldErrors } = useMutation();
  const [form, setForm] = useState({ title: '', body: '', link: '', audience: [] });
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState('');
  const toggle = (a) => setForm((f) => ({ ...f, audience: f.audience.includes(a) ? f.audience.filter((x) => x !== a) : [...f.audience, a] }));

  const submit = (e) => { e.preventDefault(); if (!form.audience.length) return setErr(t('notify.pickAudience')); setErr(''); setConfirm(true); };
  const send = async () => {
    const body = { ...form, link: form.link || undefined };
    const res = await run((api) => api.post('/admin/notifications', body));
    setConfirm(false);
    if (res) { setForm({ title: '', body: '', link: '', audience: [] }); reload(); }
  };

  return (
    <div>
      <PageHeader title={t('notify.title')} subtitle={t('notify.subtitle')} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <form onSubmit={submit} className="space-y-4">
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-slate-700">{t('notify.audience')}</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-2">{audiences.map((a) => <Checkbox key={a} label={a === 'all' ? t('notify.all') : t(`role.${a}`)} checked={form.audience.includes(a)} onChange={() => toggle(a)} />)}</div>
              {(err || fieldErrors.audience) && <p className="mt-1 text-xs text-red-600">{err || fieldErrors.audience}</p>}
            </fieldset>
            <Input label={t('notify.titleLabel')} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} error={fieldErrors.title} required maxLength={120} />
            <Textarea label={t('notify.body')} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} error={fieldErrors.body} required maxLength={1000} />
            <Input label={t('notify.link')} value={form.link} onChange={(e) => setForm({ ...form, link: e.target.value })} error={fieldErrors.link} placeholder="/app/library" />
            <Button type="submit"><Send className="h-4 w-4" />{t('notify.send')}</Button>
          </form>
        </Card>
        <Card>
          <h2 className="mb-3 text-base font-semibold text-slate-800">{t('notify.history')}</h2>
          <DataState loading={loading} error={error} onRetry={reload} empty={!history?.length} emptyProps={{ title: t('state.empty') }}>
            <ul className="divide-y divide-slate-100">
              {(history || []).map((h) => (
                <li key={h._id} className="py-2 text-sm"><p className="text-slate-700">{h.summary}</p><p className="text-xs text-slate-500">{h.actorName} · {formatDateTime(h.createdAt, lang)}</p></li>
              ))}
            </ul>
          </DataState>
        </Card>
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={send} loading={sending} title={t('notify.send')} message={t('notify.confirm')} confirmLabel={t('notify.send')} />
    </div>
  );
}
