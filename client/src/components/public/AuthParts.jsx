import { useState } from 'react';
import { Check, Eye, EyeOff, Circle } from 'lucide-react';
import { useT } from '../../i18n';
import { Field } from '../ui';

export const passwordRules = (pw) => ({ length: pw.length >= 8, letter: /[a-zA-Z]/.test(pw), number: /[0-9]/.test(pw) });
export const passwordValid = (pw) => Object.values(passwordRules(pw)).every(Boolean) && pw.length <= 128;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Password input with show/hide toggle and optional strength hints. */
export function PasswordField({ label, value, onChange, error, hints = false, autoComplete = 'current-password', required = true, name }) {
  const t = useT();
  const [show, setShow] = useState(false);
  const rules = passwordRules(value || '');
  return (
    <Field label={label} error={error} required={required}>
      {(a) => (
        <>
          <div className="relative">
            <input {...a} name={name} type={show ? 'text' : 'password'} className="input pr-10" value={value} onChange={onChange} autoComplete={autoComplete} maxLength={128} />
            <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? t('public.auth.hidePassword') : t('public.auth.showPassword')} aria-pressed={show}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-500 hover:text-slate-700">
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {hints && (
            <ul className="mt-2 space-y-0.5 text-xs" aria-label={t('public.auth.pwRules')}>
              {[['length', 'public.auth.ruleLength'], ['letter', 'public.auth.ruleLetter'], ['number', 'public.auth.ruleNumber']].map(([k, key]) => (
                <li key={k} className={`flex items-center gap-1.5 ${rules[k] ? 'text-emerald-700' : 'text-slate-500'}`}>
                  {rules[k] ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Circle className="h-3 w-3" aria-hidden="true" />}{t(key)}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Field>
  );
}

export function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md items-center px-4 py-10 sm:px-6">
      <div className="w-full">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
        </div>
        <div className="card p-6">{children}</div>
        {footer && <div className="mt-4 text-center text-sm text-slate-600">{footer}</div>}
      </div>
    </div>
  );
}
