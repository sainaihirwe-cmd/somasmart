import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Flag, MessageSquare, Plus, Send, ShieldCheck } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { useI18n } from '../../i18n';
import { Badge, Button, Card, DataState, EmptyState, ErrorState, Modal, PageHeader, PageLoader, Textarea } from '../../components/ui';
import { formatDateTime } from '../../utils/format';

const MAX = 2000;

function Thread({ other, onBack, onActivity }) {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [reporting, setReporting] = useState(null);
  const [reason, setReason] = useState('');
  const { run, loading: reportLoading } = useMutation();
  const endRef = useRef(null);
  const lastCount = useRef(0);

  const load = useCallback(async (silent) => {
    try {
      const res = await api.get(`/messages/thread/${other._id}`);
      setItems(res.data.data); setError('');
      onActivity?.();
    } catch (e) { if (!silent) setError(getErrorMessage(e)); }
  }, [other._id, onActivity]);

  useEffect(() => {
    setItems(null); setBody(''); setSendError(''); lastCount.current = 0;
    load(false);
    const id = setInterval(() => { if (!document.hidden) load(true); }, 20000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [other._id]);

  useEffect(() => {
    if (items && items.length !== lastCount.current) { lastCount.current = items.length; endRef.current?.scrollIntoView({ block: 'end' }); }
  }, [items]);

  const send = async (e) => {
    e.preventDefault();
    const text = body.trim();
    if (!text) return;
    if (text.length > MAX) { setSendError(t('account.msg.tooLong', { max: MAX })); return; }
    setSending(true); setSendError('');
    try {
      const res = await api.post('/messages', { to: other._id, body: text });
      setItems((l) => [...(l || []), res.data.data.message]);
      setBody('');
      onActivity?.();
    } catch (err) { setSendError(getErrorMessage(err)); } finally { setSending(false); }
  };

  const report = async () => {
    const res = await run((a) => a.post(`/messages/${reporting._id}/report`, { reason: reason.trim() }), { success: t('account.msg.reported') });
    if (res) { setReporting(null); setReason(''); }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center gap-3 border-b border-slate-200 p-3">
        <Button variant="ghost" size="sm" className="lg:hidden" onClick={onBack} aria-label={t('action.back')}><ArrowLeft className="h-4 w-4" /></Button>
        <div className="min-w-0"><p className="truncate font-semibold">{other.name}</p><p className="text-xs text-slate-500">{t(`role.${other.role}`)}</p></div>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4" role="log" aria-live="polite" aria-label={t('account.msg.thread', { name: other.name })}>
        {error ? <ErrorState message={error} onRetry={() => load(false)} /> : items === null ? <PageLoader /> : items.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">{t('account.msg.noMessages')}</p>
        ) : items.map((m) => {
          const mine = String(m.from?._id || m.from) === String(user._id);
          return (
            <div key={m._id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${mine ? 'bg-brand-600 text-white' : 'bg-white text-slate-800 shadow-card'}`}>
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                <p className={`mt-1 flex items-center gap-2 text-[11px] ${mine ? 'text-brand-100' : 'text-slate-400'}`}>
                  {formatDateTime(m.createdAt, lang)}
                  {!mine && <button type="button" onClick={() => setReporting(m)} className="inline-flex items-center gap-0.5 underline hover:text-red-600"><Flag className="h-3 w-3" aria-hidden="true" />{t('account.msg.report')}</button>}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      <form onSubmit={send} className="border-t border-slate-200 p-3">
        {sendError && <p role="alert" className="mb-2 text-sm text-red-600">{sendError}</p>}
        <label htmlFor="msg-body" className="sr-only">{t('account.msg.write')}</label>
        <div className="flex items-end gap-2">
          <textarea id="msg-body" className="input flex-1" rows={2} maxLength={MAX} value={body} onChange={(e) => setBody(e.target.value)} placeholder={t('account.msg.write')}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(e); } }} />
          <Button type="submit" loading={sending} disabled={!body.trim()} aria-label={t('account.msg.send')}><Send className="h-4 w-4" aria-hidden="true" /></Button>
        </div>
        <p className="mt-1 text-right text-xs text-slate-400">{body.length} / {MAX}</p>
      </form>
      <Modal open={!!reporting} onClose={() => setReporting(null)} title={t('account.msg.reportTitle')} size="sm"
        footer={<><Button variant="secondary" onClick={() => setReporting(null)}>{t('action.cancel')}</Button><Button variant="danger" loading={reportLoading} onClick={report}>{t('account.msg.report')}</Button></>}>
        <p className="mb-3 text-sm text-slate-600">{t('account.msg.reportText')}</p>
        <Textarea label={t('account.msg.reason')} rows={3} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
      </Modal>
    </div>
  );
}

export default function Messages() {
  const { t, lang } = useI18n();
  const convs = useFetch('/messages/conversations');
  const contacts = useFetch('/messages/contacts');
  const [active, setActive] = useState(null);
  const [picker, setPicker] = useState(false);
  const reloadConvs = convs.reload;
  const onActivity = useCallback(() => { reloadConvs(); }, [reloadConvs]);

  return (
    <div>
      <PageHeader title={t('nav.messages')} subtitle={t('account.msg.subtitle')} />
      <p className="mb-4 flex items-start gap-2 rounded-lg bg-sky-50 p-3 text-sm text-sky-900"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{t('account.msg.privacy')}</p>
      <Card padded={false} className="grid h-[70vh] overflow-hidden lg:grid-cols-[20rem_1fr]">
        <div className={`${active ? 'hidden lg:flex' : 'flex'} min-h-0 flex-col border-r border-slate-200`}>
          <div className="border-b border-slate-200 p-3">
            <Button className="w-full" size="sm" onClick={() => setPicker((p) => !p)} aria-expanded={picker}><Plus className="h-4 w-4" aria-hidden="true" />{t('account.msg.new')}</Button>
            {picker && (
              <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-slate-200">
                <DataState loading={contacts.loading} error={contacts.error} onRetry={contacts.reload} empty={contacts.data && contacts.data.length === 0} emptyProps={{ title: t('account.msg.noContacts'), text: t('account.msg.noContactsText') }}>
                  <ul>{(contacts.data || []).map((c) => (
                    <li key={c._id}><button type="button" onClick={() => { setActive(c); setPicker(false); }} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-slate-50"><span className="truncate">{c.name}</span><Badge>{t(`role.${c.role}`)}</Badge></button></li>
                  ))}</ul>
                </DataState>
              </div>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <DataState loading={convs.loading && !convs.data} error={convs.error} onRetry={convs.reload} empty={convs.data && convs.data.length === 0} emptyProps={{ icon: MessageSquare, title: t('account.msg.noConvs'), text: t('account.msg.noConvsText') }}>
              <ul className="divide-y divide-slate-100">
                {(convs.data || []).map((c) => (
                  <li key={c.user._id}>
                    <button type="button" onClick={() => setActive(c.user)} aria-current={active?._id === c.user._id} className={`flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-50 ${active?._id === c.user._id ? 'bg-brand-50' : ''}`}>
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center justify-between gap-2"><span className={`truncate text-sm ${c.unread ? 'font-bold' : 'font-medium'}`}>{c.user.name}</span><span className="shrink-0 text-[11px] text-slate-400">{formatDateTime(c.last.createdAt, lang)}</span></p>
                        <p className="truncate text-xs text-slate-500">{c.last.body}</p>
                      </div>
                      {c.unread > 0 && <span className="mt-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-600 px-1.5 text-[11px] font-bold text-white"><span className="sr-only">{t('account.notif.unread')}: </span>{c.unread}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </DataState>
          </div>
        </div>
        <div className={`${active ? 'flex' : 'hidden lg:flex'} min-h-0 flex-col`}>
          {active ? <Thread key={active._id} other={active} onBack={() => setActive(null)} onActivity={onActivity} /> : (
            <div className="flex flex-1 items-center justify-center p-6"><EmptyState icon={MessageSquare} title={t('account.msg.select')} text={t('account.msg.selectText')} /></div>
          )}
        </div>
      </Card>
    </div>
  );
}
