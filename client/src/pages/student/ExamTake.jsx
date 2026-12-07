import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Cloud, CloudOff, Flag, Loader2, Timer } from 'lucide-react';
import { api, getErrorMessage } from '../../services/api';
import { useFetch } from '../../hooks/useFetch';
import { useI18n } from '../../i18n';
import { useToast } from '../../contexts/ToastContext';
import { Button, Card, ConfirmDialog, DataState } from '../../components/ui';

const MAX_TEXT = 8000;
const DEBOUNCE_MS = 1500;
const INTERVAL_MS = 30000;

const isAnswered = (q, a) => {
  if (!a) return false;
  if (q.type === 'mcq') return a.selectedOption !== undefined && a.selectedOption !== null;
  if (q.type === 'true_false') return typeof a.booleanAnswer === 'boolean';
  return !!(a.text && a.text.trim());
};

/** Strip empty fields so the payload only carries what the validator accepts. */
const toPayload = (qid, a) => {
  const out = { question: qid };
  if (a.selectedOption !== undefined && a.selectedOption !== null) out.selectedOption = a.selectedOption;
  if (typeof a.booleanAnswer === 'boolean') out.booleanAnswer = a.booleanAnswer;
  if (typeof a.text === 'string') out.text = a.text.slice(0, MAX_TEXT);
  return out;
};

function formatClock(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const mm = String(m).padStart(2, '0'); const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export default function ExamTake() {
  const { attemptId } = useParams();
  const { t } = useI18n();
  const toast = useToast();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useFetch(`/exams/attempts/${attemptId}/session`);

  const [answers, setAnswers] = useState({});
  const [flagged, setFlagged] = useState(() => new Set());
  const [index, setIndex] = useState(0);
  const [remaining, setRemaining] = useState(null);
  const [saveState, setSaveState] = useState({ status: 'idle', at: null });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [announce, setAnnounce] = useState('');

  const answersRef = useRef({});
  const dirtyRef = useRef(new Set());
  const savingRef = useRef(false);
  const submittedRef = useRef(false);
  const debounceRef = useRef(null);
  const retryRef = useRef(null);
  const announcedRef = useRef({ five: false, one: false });
  const offsetRef = useRef(0);
  const deadlineRef = useRef(0);

  const goResult = useCallback(() => navigate(`/app/exams/result/${attemptId}`, { replace: true }), [navigate, attemptId]);

  // ---- initialise from the session response
  const session = data && data.status === 'in_progress' ? data : null;
  useEffect(() => {
    if (!data) return;
    if (data.status !== 'in_progress') { submittedRef.current = true; goResult(); return; }
    offsetRef.current = new Date(data.serverNow).getTime() - Date.now();
    deadlineRef.current = new Date(data.deadline).getTime();
    answersRef.current = data.answers || {};
    setAnswers(data.answers || {});
    setRemaining(Math.max(0, Math.ceil((deadlineRef.current - (Date.now() + offsetRef.current)) / 1000)));
  }, [data, goResult]);

  const questions = session?.questions || [];

  // ---- saving
  const save = useCallback(async () => {
    if (submittedRef.current || savingRef.current || dirtyRef.current.size === 0) return;
    savingRef.current = true;
    const ids = [...dirtyRef.current];
    dirtyRef.current = new Set();
    setSaveState((s) => ({ ...s, status: 'saving' }));
    try {
      await api.put(`/exams/attempts/${attemptId}/answers`, { answers: ids.map((id) => toPayload(id, answersRef.current[id] || {})) });
      setSaveState({ status: 'saved', at: new Date() });
    } catch (err) {
      if (err.response?.status === 409) { submittedRef.current = true; toast.info(t('student.take.alreadyEnded')); goResult(); return; }
      ids.forEach((id) => dirtyRef.current.add(id));
      setSaveState((s) => ({ ...s, status: 'offline' }));
      clearTimeout(retryRef.current);
      retryRef.current = setTimeout(() => save(), 8000);
    } finally {
      savingRef.current = false;
    }
  }, [attemptId, goResult, toast, t]);

  const markDirty = (qid) => {
    dirtyRef.current.add(qid);
    setSaveState((s) => (s.status === 'saving' ? s : { ...s, status: 'pending' }));
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(save, DEBOUNCE_MS);
  };

  const setAnswer = (qid, patch) => {
    const next = { ...(answersRef.current[qid] || {}), ...patch };
    answersRef.current = { ...answersRef.current, [qid]: next };
    setAnswers(answersRef.current);
    markDirty(qid);
  };

  useEffect(() => {
    if (!session) return undefined;
    const id = setInterval(() => { if (dirtyRef.current.size) save(); }, INTERVAL_MS);
    return () => clearInterval(id);
  }, [session, save]);

  useEffect(() => () => { clearTimeout(debounceRef.current); clearTimeout(retryRef.current); }, []);

  // ---- submitting
  const submit = useCallback(async (auto = false) => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    clearTimeout(debounceRef.current); clearTimeout(retryRef.current);
    const payload = Object.entries(answersRef.current).map(([id, a]) => toPayload(id, a)).filter((p) => Object.keys(p).length > 1);
    const attemptsMax = auto ? 3 : 1;
    for (let i = 0; i < attemptsMax; i++) {
      try {
        await api.post(`/exams/attempts/${attemptId}/submit`, { answers: payload });
        toast.success(t('student.take.submitted'));
        goResult();
        return;
      } catch (err) {
        if (err.response?.status === 409) { goResult(); return; }
        if (i < attemptsMax - 1) await new Promise((r) => setTimeout(r, 2000));
        else if (auto) { toast.error(t('student.take.autoSubmitFailed')); goResult(); return; }
        else { toast.error(getErrorMessage(err)); }
      }
    }
    submittedRef.current = false;
    setSubmitting(false);
  }, [attemptId, goResult, toast, t]);

  // ---- countdown (uses the server clock offset, not the device clock)
  useEffect(() => {
    if (!session) return undefined;
    const tick = () => {
      const secs = Math.max(0, Math.ceil((deadlineRef.current - (Date.now() + offsetRef.current)) / 1000));
      setRemaining(secs);
      if (secs <= 300 && secs > 60 && !announcedRef.current.five) { announcedRef.current.five = true; setAnnounce(t('student.take.announce5')); }
      if (secs <= 60 && secs > 0 && !announcedRef.current.one) { announcedRef.current.one = true; setAnnounce(t('student.take.announce1')); }
      if (secs === 0) { setConfirmOpen(false); submit(true); }
    };
    tick();
    const id = setInterval(tick, 500);
    return () => clearInterval(id);
  }, [session, submit, t]);

  // ---- warn before leaving
  useEffect(() => {
    if (!session) return undefined;
    const handler = (e) => { if (!submittedRef.current) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [session]);

  const counts = useMemo(() => {
    const answered = questions.filter((q) => isAnswered(q, answers[q._id])).length;
    return { answered, unanswered: questions.length - answered, flagged: flagged.size };
  }, [questions, answers, flagged]);

  const toggleFlag = (qid) => setFlagged((s) => { const n = new Set(s); if (n.has(qid)) n.delete(qid); else n.add(qid); return n; });

  if (loading || (data && data.status !== 'in_progress')) return <DataState loading />;
  if (error) return <DataState error={error} onRetry={reload} />;
  if (!session) return null;

  const q = questions[index];
  const a = answers[q?._id] || {};
  const urgency = remaining <= 60 ? 'red' : remaining <= 300 ? 'amber' : 'normal';
  const timerCls = { red: 'bg-red-600 text-white', amber: 'bg-amber-500 text-white', normal: 'bg-slate-900 text-white' }[urgency];
  const saveLabel = {
    idle: t('student.take.save.idle'), pending: t('student.take.save.pending'), saving: t('student.take.save.saving'),
    saved: t('student.take.save.saved', { time: saveState.at ? saveState.at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '' }),
    offline: t('student.take.save.offline'),
  }[saveState.status];

  return (
    <div>
      <div className="sticky top-0 z-30 -mx-4 mb-4 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg">{session.exam.title}</h1>
            <p className={`flex items-center gap-1 text-xs ${saveState.status === 'offline' ? 'text-red-600' : 'text-slate-500'}`} role="status">
              {saveState.status === 'saving' ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : saveState.status === 'offline' ? <CloudOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Cloud className="h-3.5 w-3.5" aria-hidden="true" />}
              {saveLabel}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div role="timer" aria-label={t('student.take.timeLeft')} className={`flex items-center gap-2 rounded-xl px-4 py-2 font-mono text-xl font-bold tabular-nums sm:text-2xl ${timerCls}`}>
              <Timer className="h-5 w-5" aria-hidden="true" />{formatClock(remaining ?? 0)}
            </div>
            <Button onClick={() => setConfirmOpen(true)} disabled={submitting}>{t('student.take.submit')}</Button>
          </div>
        </div>
        <div className="sr-only" aria-live="assertive" role="status">{announce}</div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
        <div>
          <Card>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-slate-500">{t('student.take.questionOf', { n: index + 1, total: questions.length })} · {t('student.take.marks', { count: q.marks })}{q.topic ? ` · ${q.topic}` : ''}</p>
              <button type="button" onClick={() => toggleFlag(q._id)} aria-pressed={flagged.has(q._id)}
                className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm font-medium ${flagged.has(q._id) ? 'border-amber-400 bg-amber-50 text-amber-800' : 'border-slate-300 text-slate-600 hover:bg-slate-50'}`}>
                <Flag className="h-4 w-4" aria-hidden="true" />{flagged.has(q._id) ? t('student.take.unflag') : t('student.take.flag')}
              </button>
            </div>
            <p className="whitespace-pre-wrap text-lg text-slate-900" id="question-text">{q.text}</p>

            <div className="mt-5">
              {q.type === 'mcq' && (
                <fieldset aria-labelledby="question-text" className="space-y-2">
                  {(q.options || []).map((o, i) => (
                    <label key={i} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ${a.selectedOption === i ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                      <input type="radio" name={`q-${q._id}`} checked={a.selectedOption === i} onChange={() => setAnswer(q._id, { selectedOption: i })} className="mt-0.5 h-4 w-4 text-brand-600 focus:ring-brand-500" />
                      <span><span className="mr-2 font-semibold text-slate-500">{String.fromCharCode(65 + i)}.</span>{o.text}</span>
                    </label>
                  ))}
                </fieldset>
              )}
              {q.type === 'true_false' && (
                <fieldset aria-labelledby="question-text" className="grid gap-2 sm:grid-cols-2">
                  {[true, false].map((v) => (
                    <label key={String(v)} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-sm ${a.booleanAnswer === v ? 'border-brand-500 bg-brand-50' : 'border-slate-200 hover:bg-slate-50'}`}>
                      <input type="radio" name={`q-${q._id}`} checked={a.booleanAnswer === v} onChange={() => setAnswer(q._id, { booleanAnswer: v })} className="h-4 w-4 text-brand-600 focus:ring-brand-500" />
                      {v ? t('student.take.true') : t('student.take.false')}
                    </label>
                  ))}
                </fieldset>
              )}
              {q.type === 'written' && (
                <div>
                  <label htmlFor="written" className="label">{t('student.take.yourAnswer')}</label>
                  <textarea id="written" className="input" rows={8} maxLength={MAX_TEXT} value={a.text || ''} onChange={(e) => setAnswer(q._id, { text: e.target.value })} />
                  <p className="mt-1 text-right text-xs text-slate-500">{(a.text || '').length} / {MAX_TEXT}</p>
                </div>
              )}
            </div>

            <div className="mt-6 flex items-center justify-between">
              <Button variant="secondary" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0}>{t('action.previous')}</Button>
              {index < questions.length - 1
                ? <Button onClick={() => setIndex((i) => i + 1)}>{t('action.next')}</Button>
                : <Button onClick={() => setConfirmOpen(true)} disabled={submitting}>{t('student.take.review')}</Button>}
            </div>
          </Card>
          <p className="mt-4 text-xs text-slate-500">{t('student.take.serverNote')}</p>
        </div>

        <aside aria-label={t('student.take.palette')}>
          <Card>
            <h2 className="mb-3 text-sm font-semibold">{t('student.take.palette')}</h2>
            <div className="grid grid-cols-6 gap-2 sm:grid-cols-8 lg:grid-cols-5">
              {questions.map((qq, i) => {
                const done = isAnswered(qq, answers[qq._id]);
                const fl = flagged.has(qq._id);
                const state = `${done ? t('student.take.answered') : t('student.take.unanswered')}${fl ? `, ${t('student.take.flagged')}` : ''}`;
                return (
                  <button key={qq._id} type="button" onClick={() => setIndex(i)} aria-label={`${t('student.take.question')} ${i + 1}: ${state}`} aria-current={i === index ? 'step' : undefined}
                    className={`relative h-9 rounded-lg border text-sm font-semibold ${done ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300 bg-white text-slate-700'} ${i === index ? 'ring-2 ring-brand-500 ring-offset-1' : ''}`}>
                    {i + 1}
                    {fl && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-amber-500" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
            <ul className="mt-4 space-y-1 text-xs text-slate-600">
              <li className="flex items-center gap-2"><span className="h-3 w-3 rounded bg-brand-600" />{t('student.take.answered')}: {counts.answered}</li>
              <li className="flex items-center gap-2"><span className="h-3 w-3 rounded border border-slate-300" />{t('student.take.unanswered')}: {counts.unanswered}</li>
              <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-full bg-amber-500" />{t('student.take.flagged')}: {counts.flagged}</li>
            </ul>
          </Card>
        </aside>
      </div>

      <ConfirmDialog open={confirmOpen} onClose={() => setConfirmOpen(false)} onConfirm={() => submit(false)} loading={submitting} danger={false}
        title={t('student.take.confirmTitle')} confirmLabel={t('student.take.confirmSubmit')}
        message={t('student.take.confirmText', { answered: counts.answered, unanswered: counts.unanswered, flagged: counts.flagged })} />
    </div>
  );
}
