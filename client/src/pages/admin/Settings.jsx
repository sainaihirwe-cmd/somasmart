import { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, HardDrive, Mail, Sparkles } from 'lucide-react';
import { useT } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { useAuth } from '../../contexts/AuthContext';
import { Button, Card, Checkbox, DataState, Input, PageHeader } from '../../components/ui';

const TOGGLES = ['registrationOpen', 'allowTeacherSelfRegistration', 'aiAssistantEnabled', 'teacherUploadsNeedApproval', 'maintenanceMode'];
const PROTECTED = ['registrationOpen', 'allowTeacherSelfRegistration', 'aiAssistantEnabled', 'maintenanceMode'];
const FIELDS = ['platformName', 'supportEmail', ...TOGGLES];

function ServiceCard({ icon: Icon, title, ok, text }) {
  return (
    <Card className="flex gap-3">
      <Icon className="mt-0.5 h-6 w-6 shrink-0 text-slate-400" aria-hidden="true" />
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          {title}
          {ok ? <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" /> : <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />}
        </p>
        <p className={`mt-1 text-sm ${ok ? 'text-slate-600' : 'text-amber-800'}`}>{text}</p>
      </div>
    </Card>
  );
}

export default function Settings() {
  const t = useT();
  const { user } = useAuth();
  const isSuper = user.role === 'super_admin';
  const { data, loading, error, reload } = useFetch('/admin/settings');
  const { run, loading: saving, fieldErrors } = useMutation();
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (data?.settings) setForm(Object.fromEntries(FIELDS.map((k) => [k, data.settings[k] ?? (TOGGLES.includes(k) ? false : '')])));
  }, [data]);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.platformName.trim().length < 2) errs.platformName = t('admin.settings.err.name');
    if (form.supportEmail && !/^\S+@\S+\.\S+$/.test(form.supportEmail.trim())) errs.supportEmail = t('admin.users.err.email');
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const body = { ...form, platformName: form.platformName.trim(), supportEmail: form.supportEmail.trim() };
    if (!isSuper) PROTECTED.forEach((k) => delete body[k]);
    const res = await run((api) => api.put('/admin/settings', body), { success: t('state.saved') });
    if (res) reload();
  };

  const services = data?.services || {};
  const err = (k) => errors[k] || fieldErrors[k];

  return (
    <div>
      <PageHeader title={t('admin.settings.title')} subtitle={t('admin.settings.subtitle')} />
      <DataState loading={loading || (data && !form)} error={error} onRetry={reload} empty={!data} emptyProps={{ title: t('state.empty') }}>
        {form && (
          <div className="space-y-8">
            <section aria-label={t('admin.settings.services')}>
              <h2 className="mb-3 text-base font-semibold text-slate-800">{t('admin.settings.services')}</h2>
              <div className="grid gap-4 lg:grid-cols-3">
                <ServiceCard icon={HardDrive} title={t('admin.settings.storage', { provider: services.storage || '-' })} ok={services.storage === 'cloudinary'}
                  text={services.storage === 'cloudinary' ? t('admin.settings.storageOk') : t('admin.settings.storageLocal')} />
                <ServiceCard icon={Mail} title={t('admin.settings.email')} ok={!!services.email} text={services.email ? t('admin.settings.emailOk') : t('admin.settings.emailOff')} />
                <ServiceCard icon={Sparkles} title={t('admin.settings.ai')} ok={!!services.ai} text={services.ai ? t('admin.settings.aiOk') : t('admin.settings.aiOff')} />
              </div>
            </section>

            <form onSubmit={submit} noValidate>
              <Card className="space-y-5">
                <h2 className="text-base font-semibold text-slate-800">{t('admin.settings.general')}</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label={t('admin.settings.platformName')} value={form.platformName} onChange={(e) => setForm({ ...form, platformName: e.target.value })} error={err('platformName')} required maxLength={60} />
                  <Input label={t('admin.settings.supportEmail')} type="email" value={form.supportEmail} onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} error={err('supportEmail')} />
                </div>
                <div className="divide-y divide-slate-100">
                  {TOGGLES.map((k) => (
                    <div key={k} className="py-3">
                      <Checkbox label={<span className="font-medium">{t(`admin.settings.${k}`)}</span>} checked={!!form[k]} disabled={!isSuper && PROTECTED.includes(k)} title={!isSuper && PROTECTED.includes(k) ? t('settings.protected') : undefined} onChange={(e) => setForm({ ...form, [k]: e.target.checked })} />
                      <p className="ml-6 mt-1 text-xs text-slate-500">{t(`admin.settings.${k}.hint`)}</p>
                    </div>
                  ))}
                </div>
                {form.maintenanceMode && (
                  <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{t('admin.settings.maintenanceNote')}</p>
                )}
                <div className="flex justify-end"><Button type="submit" loading={saving}>{t('action.saveChanges')}</Button></div>
              </Card>
            </form>
          </div>
        )}
      </DataState>
    </div>
  );
}
