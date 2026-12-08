import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useI18n, useT } from '../../i18n';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { getErrorMessage } from '../../services/api';
import { Button, Input, PageLoader } from '../../components/ui';
import { AuthShell, EMAIL_RE, PasswordField } from '../../components/public/AuthParts';

export default function Login() {
  const t = useT();
  const { lang, setLang } = useI18n();
  const { user, loading, login } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const loc = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const from = loc.state?.from && String(loc.state.from).startsWith('/app') ? loc.state.from : '/app';

  if (loading) return <PageLoader />;
  if (user && !busy) return <Navigate to={from} replace />;

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!EMAIL_RE.test(form.email.trim())) errs.email = t('public.auth.errEmail');
    if (!form.password) errs.password = t('public.auth.errRequired');
    setErrors(errs); setFormError('');
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const u = await login(form.email.trim(), form.password);
      if (u?.language && u.language !== lang) setLang(u.language);
      toast.success(t('public.auth.welcomeBack', { name: u.name }));
      nav(from, { replace: true });
    } catch (err) {
      setFormError(getErrorMessage(err));
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title={t('public.auth.loginTitle')}
      subtitle={t('public.auth.loginSub')}
      footer={<>{t('public.auth.noAccount')} <Link to="/register" className="font-semibold text-brand-700 hover:underline">{t('public.auth.studentSignUp')}</Link></>}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        {formError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{formError}</div>}
        <Input label={t('label.email')} type="email" autoComplete="email" required value={form.email} error={errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <PasswordField label={t('label.password')} value={form.password} error={errors.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <div className="text-right"><Link to="/forgot-password" className="text-sm text-brand-700 hover:underline">{t('public.auth.forgotLink')}</Link></div>
        <Button type="submit" className="w-full" loading={busy}>{t('nav.login')}</Button>
      </form>
    </AuthShell>
  );
}
