import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useT } from '../../i18n';
import { useToast } from '../../contexts/ToastContext';
import { useMutation } from '../../hooks/useMutation';
import { Button } from '../../components/ui';
import { AuthShell, PasswordField, passwordValid } from '../../components/public/AuthParts';

export default function ResetPassword() {
  const { token } = useParams();
  const t = useT();
  const toast = useToast();
  const nav = useNavigate();
  const { run, loading, fieldErrors } = useMutation();
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState({});

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!passwordValid(pw)) errs.password = t('public.auth.errPassword');
    if (confirm !== pw) errs.confirm = t('public.auth.errMismatch');
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const res = await run((api) => api.post(`/auth/reset-password/${encodeURIComponent(token)}`, { password: pw }));
    if (res) { toast.success(t('public.auth.resetDone')); nav('/login', { replace: true }); }
  };

  return (
    <AuthShell title={t('public.auth.resetTitle')} subtitle={t('public.auth.resetSub')}
      footer={<Link to="/forgot-password" className="text-brand-700 hover:underline">{t('public.auth.requestNew')}</Link>}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <PasswordField label={t('public.auth.newPassword')} hints autoComplete="new-password" value={pw} error={errors.password || fieldErrors.password} onChange={(e) => setPw(e.target.value)} />
        <PasswordField label={t('public.auth.confirmPassword')} autoComplete="new-password" value={confirm} error={errors.confirm} onChange={(e) => setConfirm(e.target.value)} />
        <Button type="submit" className="w-full" loading={loading}>{t('public.auth.resetBtn')}</Button>
      </form>
    </AuthShell>
  );
}
