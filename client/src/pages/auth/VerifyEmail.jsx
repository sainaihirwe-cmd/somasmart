import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import { useT } from '../../i18n';
import { useAuth } from '../../contexts/AuthContext';
import { get, getErrorMessage } from '../../services/api';
import { PageLoader } from '../../components/ui';
import { AuthShell } from '../../components/public/AuthParts';

export default function VerifyEmail() {
  const { token } = useParams();
  const t = useT();
  const { user, refresh } = useAuth();
  const [state, setState] = useState({ status: 'loading', message: '' });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return; // avoid double-consuming the single-use token (StrictMode)
    started.current = true;
    get(`/auth/verify-email/${encodeURIComponent(token)}`)
      .then(() => { setState({ status: 'ok', message: '' }); if (user) refresh(); })
      .catch((err) => setState({ status: 'error', message: getErrorMessage(err) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (state.status === 'loading') return <PageLoader label={t('public.auth.verifying')} />;
  const ok = state.status === 'ok';
  return (
    <AuthShell title={ok ? t('public.auth.verifiedTitle') : t('public.auth.verifyFailTitle')}>
      <div role={ok ? 'status' : 'alert'} className="text-center">
        {ok ? <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-emerald-500" aria-hidden="true" /> : <XCircle className="mx-auto mb-3 h-12 w-12 text-red-500" aria-hidden="true" />}
        <p className="text-sm text-slate-700">{ok ? t('public.auth.verifiedText') : state.message || t('public.auth.verifyFailText')}</p>
        {!ok && <p className="mt-2 text-xs text-slate-500">{t('public.auth.verifyFailHelp')}</p>}
        <Link to={user ? '/app' : '/login'} className="btn-primary mt-5">{user ? t('nav.dashboard') : t('nav.login')}</Link>
      </div>
    </AuthShell>
  );
}
