import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useI18n, useT } from '../../i18n';
import { useAuth } from '../../contexts/AuthContext';
import { useConfig } from '../../contexts/ConfigContext';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage, getFieldErrors } from '../../services/api';
import { Button, Card, Input, PageLoader, Select } from '../../components/ui';
import { AuthShell, EMAIL_RE, PasswordField, passwordValid } from '../../components/public/AuthParts';

export default function Register() {
  const t = useT();
  const { lang } = useI18n();
  const { user, loading, register } = useAuth();
  const { registrationOpen, config } = useConfig();
  const toast = useToast();
  const nav = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'student', level: '', year: '', district: '', schoolName: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (p) => setForm((f) => ({ ...f, ...p }));

  if (loading) return <PageLoader />;
  if (user && !busy) return <Navigate to="/app" replace />;

  if (!registrationOpen) {
    return (
      <AuthShell title={t('public.auth.registerTitle')}>
        <div role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">{t('public.auth.closed')}</div>
        <p className="mt-4 text-center text-sm"><Link to="/login" className="font-semibold text-brand-700 hover:underline">{t('nav.login')}</Link></p>
      </AuthShell>
    );
  }

  const years = form.level ? config.years?.[form.level] || [] : [];
  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.name.trim().length < 2) errs.name = t('public.auth.errName');
    if (!EMAIL_RE.test(form.email.trim())) errs.email = t('public.auth.errEmail');
    if (!passwordValid(form.password)) errs.password = t('public.auth.errPassword');
    if (form.role === 'student' && form.year && !form.level) errs.level = t('public.auth.errLevelFirst');
    setErrors(errs); setFormError('');
    if (Object.keys(errs).length) return;
    const payload = { name: form.name.trim(), email: form.email.trim(), password: form.password, role: form.role, language: lang };
    if (form.district.trim()) payload.district = form.district.trim();
    if (form.role === 'student') { if (form.level) payload.level = form.level; if (form.year) payload.year = form.year; }
    setBusy(true);
    try {
      await register(payload);
      toast.success(t('public.auth.registered'));
      nav('/login', { replace: true });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <AuthShell title={t('public.auth.registerTitle')} subtitle={t('public.auth.registerSub')}
      footer={<>{t('public.auth.haveAccount')} <Link to="/login" className="font-semibold text-brand-700 hover:underline">{t('nav.login')}</Link></>}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {formError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{formError}</div>}
        <Input label={t('label.name')} autoComplete="name" required value={form.name} error={errors.name} maxLength={100} onChange={(e) => set({ name: e.target.value })} />
        <Input label={t('label.email')} type="email" autoComplete="email" required value={form.email} error={errors.email} onChange={(e) => set({ email: e.target.value })} />
        <PasswordField label={t('label.password')} hints autoComplete="new-password" value={form.password} error={errors.password} onChange={(e) => set({ password: e.target.value })} />
        {(
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label={`${t('label.level')} (${t('label.optional')})`} value={form.level} error={errors.level} onChange={(e) => set({ level: e.target.value, year: '' })} placeholder="—" options={config.levels} />
            <Select label={`${t('label.year')} (${t('label.optional')})`} value={form.year} error={errors.year} disabled={!form.level} onChange={(e) => set({ year: e.target.value })} placeholder="—" options={years} />
          </div>
        )}
        <Input label={`${t('label.district')} (${t('label.optional')})`} value={form.district} maxLength={100} error={errors.district} onChange={(e) => set({ district: e.target.value })} />
        <p className="text-xs text-slate-500">{t('public.auth.agree')} <Link to="/terms" className="text-brand-700 underline">{t('nav.terms')}</Link> {t('public.auth.and')} <Link to="/privacy" className="text-brand-700 underline">{t('nav.privacy')}</Link>.</p>
        <Button type="submit" className="w-full" loading={busy}>{t('public.auth.createAccount')}</Button>
      </form>
    </AuthShell>
  );
}
