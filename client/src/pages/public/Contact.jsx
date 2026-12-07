import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { useT } from '../../i18n';
import { useMutation } from '../../hooks/useMutation';
import { Button, Input, Textarea } from '../../components/ui';
import PageShell from '../../components/public/PageShell';
import { EMAIL_RE } from '../../components/public/AuthParts';

const EMPTY = { name: '', email: '', subject: '', message: '' };

export default function Contact() {
  const t = useT();
  const { run, loading, fieldErrors } = useMutation();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [sent, setSent] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.name.trim().length < 2) errs.name = t('public.auth.errName');
    if (!EMAIL_RE.test(form.email.trim())) errs.email = t('public.auth.errEmail');
    if (form.message.trim().length < 10) errs.message = t('public.contact.errMessage');
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const body = { name: form.name.trim(), email: form.email.trim(), message: form.message.trim() };
    if (form.subject.trim()) body.subject = form.subject.trim();
    const res = await run((api) => api.post('/public/contact', body), { success: t('public.contact.sentToast') });
    if (res) { setSent(true); setForm(EMPTY); }
  };

  return (
    <PageShell title={t('nav.contact')} subtitle={t('public.contact.intro')}>
      {sent ? (
        <div role="status" className="card p-8 text-center">
          <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-emerald-500" aria-hidden="true" />
          <h2 className="text-xl font-semibold">{t('public.contact.sentTitle')}</h2>
          <p className="mt-1 text-slate-600">{t('public.contact.sentText')}</p>
          <div className="mt-5 flex justify-center gap-3"><button type="button" className="btn-secondary" onClick={() => setSent(false)}>{t('public.contact.another')}</button><Link to="/faq" className="btn-primary">{t('nav.faq')}</Link></div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="card space-y-4 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label={t('label.name')} required autoComplete="name" maxLength={100} value={form.name} error={errors.name || fieldErrors.name} onChange={set('name')} />
            <Input label={t('label.email')} type="email" required autoComplete="email" maxLength={200} value={form.email} error={errors.email || fieldErrors.email} onChange={set('email')} />
          </div>
          <Input label={`${t('public.contact.subject')} (${t('label.optional')})`} maxLength={200} value={form.subject} error={fieldErrors.subject} onChange={set('subject')} />
          <Textarea label={t('public.contact.message')} required rows={6} maxLength={4000} value={form.message} error={errors.message || fieldErrors.message} onChange={set('message')} hint={t('public.contact.messageHint')} />
          <p className="text-xs text-slate-500">{t('public.contact.privacyNote')} <Link to="/privacy" className="text-brand-700 underline">{t('nav.privacy')}</Link>.</p>
          <Button type="submit" loading={loading}>{t('action.submit')}</Button>
        </form>
      )}
    </PageShell>
  );
}
