import { useEffect, useRef, useState } from 'react';
import { Bot, Send, Sparkles, User } from 'lucide-react';
import { api } from '../../services/api';
import { useFetch } from '../../hooks/useFetch';
import { useI18n } from '../../i18n';
import { Button, Card, DataState, EmptyState, PageHeader, Select, Spinner } from '../../components/ui';

const MAX = 2000;

export default function Assistant() {
  const { t } = useI18n();
  const status = useFetch('/ai/status');
  const subjectsQ = useFetch('/subjects');
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [subject, setSubject] = useState('');
  const [sending, setSending] = useState(false);
  const [usage, setUsage] = useState(null);
  const [error, setError] = useState('');
  const [disclaimer, setDisclaimer] = useState('');
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [messages, sending]);

  const send = async (raw) => {
    const message = (raw ?? text).trim();
    if (!message || sending) return;
    if (message.length > MAX) { setError(t('student.assistant.tooLong', { max: MAX })); return; }
    const history = messages.slice(-10).map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
    setMessages((m) => [...m, { role: 'user', content: message }]);
    setText(''); setError(''); setSending(true);
    try {
      const res = await api.post('/ai/chat', { message, history, ...(subject ? { subject } : {}) });
      const d = res.data.data;
      setMessages((m) => [...m, { role: 'assistant', content: d.reply }]);
      if (d.usage) setUsage(d.usage);
      if (d.disclaimer) setDisclaimer(d.disclaimer);
    } catch (err) {
      const code = err.response?.status;
      setError(code === 429 ? t('student.assistant.err429') : code === 503 ? t('student.assistant.err503') : code === 502 ? t('student.assistant.err502') : !err.response ? t('err.network') : err.response?.data?.message || t('state.error'));
      setMessages((m) => m.slice(0, -1));
      setText(message);
    } finally {
      setSending(false);
    }
  };

  const onKey = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } };
  const starters = [t('student.assistant.starter1'), t('student.assistant.starter2'), t('student.assistant.starter3')];
  const limit = usage?.limit ?? status.data?.dailyLimit;

  return (
    <div>
      <PageHeader title={t('student.assistant.title')} subtitle={t('student.assistant.subtitle')} />
      <DataState loading={status.loading} error={status.error} onRetry={status.reload}>
        {status.data && !status.data.enabled ? (
          <EmptyState icon={Bot} title={t('student.assistant.disabled')} text={t('student.assistant.disabledText')} />
        ) : status.data && (
          <div className="mx-auto max-w-3xl">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
              <Select className="w-56" label={t('student.assistant.subject')} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={t('student.assistant.anySubject')} options={(subjectsQ.data || []).map((s) => ({ value: s.name, label: s.name }))} />
              <p className="text-sm text-slate-500" aria-live="polite">{usage ? t('student.assistant.usage', { used: usage.used, limit }) : t('student.assistant.limit', { limit })}</p>
            </div>
            <Card padded={false} className="flex h-[60vh] flex-col">
              <div className="flex-1 space-y-4 overflow-y-auto p-4" role="log" aria-live="polite" aria-label={t('student.assistant.title')}>
                {messages.length === 0 && (
                  <div className="py-6 text-center">
                    <Sparkles className="mx-auto mb-2 h-8 w-8 text-brand-500" aria-hidden="true" />
                    <p className="font-medium text-slate-800">{t('student.assistant.hello')}</p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                      {starters.map((s) => <button key={s} type="button" onClick={() => setText(s)} className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1.5 text-sm text-brand-800 hover:bg-brand-100">{s}</button>)}
                    </div>
                  </div>
                )}
                {messages.map((m, i) => (
                  <div key={i} className={`flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${m.role === 'user' ? 'bg-slate-200 text-slate-700' : 'bg-brand-100 text-brand-700'}`} aria-hidden="true">{m.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}</div>
                    <div className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm ${m.role === 'user' ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-800'}`}>
                      <span className="sr-only">{m.role === 'user' ? t('student.assistant.you') : t('student.assistant.title')}: </span>{m.content}
                    </div>
                  </div>
                ))}
                {sending && <div className="flex items-center gap-2 text-sm text-slate-500" role="status"><Spinner className="h-4 w-4" />{t('student.assistant.thinking')}</div>}
                <div ref={endRef} />
              </div>
              {error && <p role="alert" className="border-t border-red-100 bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
              <form onSubmit={(e) => { e.preventDefault(); send(); }} className="border-t border-slate-200 p-3">
                <label htmlFor="ai-input" className="sr-only">{t('student.assistant.placeholder')}</label>
                <div className="flex items-end gap-2">
                  <textarea id="ai-input" className="input max-h-40 min-h-[2.75rem] flex-1 resize-y" rows={2} maxLength={MAX} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} placeholder={t('student.assistant.placeholder')} />
                  <Button type="submit" loading={sending} disabled={!text.trim()} aria-label={t('student.assistant.send')}><Send className="h-4 w-4" aria-hidden="true" /></Button>
                </div>
                <p className="mt-1 text-right text-xs text-slate-400">{text.length} / {MAX}</p>
              </form>
            </Card>
            <p className="mt-3 text-xs text-slate-500">{disclaimer || t('student.assistant.disclaimer')} {t('student.assistant.guides')}</p>
          </div>
        )}
      </DataState>
    </div>
  );
}
