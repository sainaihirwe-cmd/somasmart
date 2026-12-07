import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { useT } from '../../i18n';
import { useMutation } from '../../hooks/useMutation';
import { Button, Input } from '../../components/ui';
import { AuthShell, EMAIL_RE } from '../../components/public/AuthParts';

export default function ForgotPassword() {
  const t = useT();
  const { run, loading } = useMutation();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!EMAIL_RE.test(email.trim())) { setError(t('public.auth.errEmail')); return; }
    setError('');
    const res = await run((api) => api.post('/auth/forgot-password', { email: email.trim() }));
    if (res) setSent(true);
  };

  return (
    <AuthShell title={t('public.auth.forgotTitle')} subtitle={sent ? undefined : t('public.auth.forgotSub')}
      footer={<Link to="/login" className="font-semibold text-brand-700 hover:underline">{t('public.auth.backToLogin')}</Link>}>
      {sent ? (
        <div role="status" className="text-center">
          <MailCheck className="mx-auto mb-3 h-10 w-10 text-brand-600" aria-hidden="true" />
          <p className="text-sm text-slate-700">{t('public.auth.forgotSent')}</p>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <Input label={t('label.email')} type="email" autoComplete="email" required value={email} error={error} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit" className="w-full" loading={loading}>{t('public.auth.sendLink')}</Button>
        </form>
      )}
    </AuthShell>
  );
}
