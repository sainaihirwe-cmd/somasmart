import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import { useT, useI18n } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { api } from '../../services/api';
import { Badge, Button, Card, ErrorState, Input, PageHeader, PageLoader, StatCard, StatusBadge, Textarea } from '../../components/ui';
import { formatDateTime, fmtPct } from '../../utils/format';

function AnswerView({ a, t }) {
  const q = a.question || {};
  if (q.type === 'mcq') {
    return (
      <ul className="space-y-1 text-sm">
        {(q.options || []).map((o, j) => {
          const chosen = a.selectedOption === j; const right = q.correctOption === j;
          return <li key={o._id || j} className={`rounded px-2 py-1 ${right ? 'bg-emerald-50 text-emerald-800' : chosen ? 'bg-red-50 text-red-800' : 'text-slate-600'}`}>
            {String.fromCharCode(65 + j)}. {o.text}{chosen && <span className="ml-2 text-xs font-semibold">{t('teach.rev.studentChoice')}</span>}{right && <span className="ml-2 text-xs font-semibold">{t('teach.rev.correct')}</span>}
          </li>;
        })}
        {a.selectedOption === undefined || a.selectedOption === null ? <li className="text-xs italic text-slate-500">{t('teach.rev.noAnswer')}</li> : null}
      </ul>
    );
  }
  if (q.type === 'true_false') {
    const given = a.booleanAnswer === undefined || a.booleanAnswer === null ? t('teach.rev.noAnswer') : t(a.booleanAnswer ? 'teach.q.true' : 'teach.q.false');
    return <p className="text-sm">{t('teach.rev.studentAnswer')}: <strong>{given}</strong> · {t('teach.q.correctAnswer')}: <strong>{t(q.correctBoolean ? 'teach.q.true' : 'teach.q.false')}</strong></p>;
  }
  return (
    <div className="space-y-2 text-sm">
      <div><p className="text-xs font-medium uppercase text-slate-500">{t('teach.rev.studentAnswer')}</p><p className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3">{a.text || <em className="text-slate-500">{t('teach.rev.noAnswer')}</em>}</p></div>
      {q.modelAnswer && <div><p className="text-xs font-medium uppercase text-slate-500">{t('teach.q.modelAnswer')}</p><p className="whitespace-pre-wrap break-words rounded-lg bg-emerald-50 p-3 text-emerald-900">{q.modelAnswer}</p></div>}
    </div>
  );
}

export default function AttemptReview() {
  const t = useT();
  const { lang } = useI18n();
  const { attemptId } = useParams();
  const { data, loading, error, reload } = useFetch(`/exams/attempts/${attemptId}/review`);
  const { run, loading: saving } = useMutation();
  const [grades, setGrades] = useState({});
  const [errors, setErrors] = useState({});

  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;
  const { attempt, exam } = data;
  const answers = attempt.answers || [];
  const pending = answers.filter((a) => a.needsReview && a.question);
  const g = (a) => grades[a.question._id] || { marks: a.marksAwarded ?? 0, feedback: a.feedback || '' };
  const setG = (a, patch) => setGrades((s) => ({ ...s, [a.question._id]: { ...g(a), ...patch } }));

  const submit = async () => {
    const er = {};
    const payload = pending.map((a) => {
      const v = g(a); const m = Number(v.marks);
      if (v.marks === '' || Number.isNaN(m) || m < 0 || m > a.maxMarks) er[a.question._id] = t('teach.rev.marksRange', { max: a.maxMarks });
      return { question: a.question._id, marks: m, feedback: v.feedback.trim() };
    });
    setErrors(er);
    if (Object.keys(er).length || !payload.length) return;
    const res = await run(() => api.post(`/exams/attempts/${attemptId}/review`, { grades: payload }), { success: t('teach.rev.saved') });
    if (res) { setGrades({}); reload(); }
  };

  return (
    <div>
      <Link to={`/app/manage/exams/${exam._id}`} className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-700"><ArrowLeft className="h-4 w-4" />{t('teach.rev.back')}</Link>
      <PageHeader title={t('teach.rev.title', { name: attempt.student?.name || '' })} subtitle={`${exam.title} · ${t('teach.res.attempt')} #${attempt.attemptNumber} · ${formatDateTime(attempt.submittedAt, lang)}`}
        actions={<StatusBadge status={attempt.status} label={t(`teach.res.status.${attempt.status}`)} />} />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard label={t('label.score')} value={`${attempt.score ?? 0}/${attempt.totalMarks ?? 0}`} />
        <StatCard label={t('teach.rev.percentage')} value={fmtPct(attempt.percentage)} tone="blue" />
        <StatCard label={t('teach.res.result')} value={attempt.status === 'graded' ? t(attempt.passed ? 'teach.res.passed' : 'teach.res.failed') : t('teach.rev.awaiting')} tone={attempt.passed ? 'green' : 'amber'} />
      </div>
      {attempt.needsReview && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800" role="status">{t('teach.rev.pendingNote', { count: pending.length })}</p>}
      <ol className="space-y-4">
        {answers.map((a, i) => {
          const q = a.question;
          if (!q) return <li key={i}><Card><p className="text-sm text-slate-500">{t('teach.rev.questionGone')}</p></Card></li>;
          const editable = a.needsReview;
          const v = g(a);
          return (
            <li key={q._id}>
              <Card>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-500">{i + 1}.</span>
                  <Badge tone="blue">{t(`teach.q.type.${q.type}`)}</Badge>
                  {q.topic && <Badge tone="teal">{q.topic}</Badge>}
                  {!editable && (a.isCorrect ? <Badge tone="green"><CheckCircle2 className="h-3 w-3" />{t('teach.rev.correct')}</Badge> : <Badge tone="red"><XCircle className="h-3 w-3" />{t('teach.rev.incorrect')}</Badge>)}
                  <span className="ml-auto text-sm font-medium text-slate-600">{editable ? t('teach.q.marksN', { marks: a.maxMarks }) : `${a.marksAwarded ?? 0}/${a.maxMarks}`}</span>
                </div>
                <p className="mb-3 whitespace-pre-wrap break-words font-medium text-slate-900">{q.text}</p>
                <AnswerView a={a} t={t} />
                {editable ? (
                  <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
                    <Input label={t('teach.rev.marks', { max: a.maxMarks })} type="number" min="0" max={a.maxMarks} step="0.5" value={v.marks} onChange={(e) => setG(a, { marks: e.target.value })} error={errors[q._id]} />
                    <Textarea className="sm:col-span-3" label={t('teach.rev.feedback')} rows={2} maxLength={1000} value={v.feedback} onChange={(e) => setG(a, { feedback: e.target.value })} />
                  </div>
                ) : a.feedback ? <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm"><span className="font-medium">{t('teach.rev.feedback')}:</span> {a.feedback}</p> : null}
              </Card>
            </li>
          );
        })}
      </ol>
      {pending.length > 0 && (
        <div className="sticky bottom-0 mt-6 flex justify-end border-t border-slate-200 bg-slate-50/95 py-3">
          <Button loading={saving} onClick={submit}>{t('teach.rev.submit')}</Button>
        </div>
      )}
    </div>
  );
}
