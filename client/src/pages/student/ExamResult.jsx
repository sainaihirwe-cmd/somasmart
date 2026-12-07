import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, EyeOff, Hourglass, XCircle } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useFetch } from '../../hooks/useFetch';
import { useI18n } from '../../i18n';
import { Badge, Card, DataState, EmptyState, PageHeader } from '../../components/ui';
import { formatDateTime } from '../../utils/format';
import { visibilityKey } from '../../components/student/examUtils';

function Ring({ value, tone }) {
  const r = 52; const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value || 0));
  const color = { green: '#059669', red: '#dc2626', amber: '#d97706' }[tone];
  return (
    <svg viewBox="0 0 120 120" className="h-32 w-32" role="img" aria-label={`${pct}%`}>
      <circle cx="60" cy="60" r={r} fill="none" stroke="#e2e8f0" strokeWidth="10" />
      <circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} transform="rotate(-90 60 60)" />
      <text x="60" y="66" textAnchor="middle" className="fill-slate-900 text-2xl font-bold" style={{ fontSize: 24, fontWeight: 700 }}>{Math.round(pct)}%</text>
    </svg>
  );
}

function AnswerView({ item, t }) {
  const q = item.question; const y = item.yourAnswer || {};
  if (q.type === 'mcq') {
    const opt = (i) => (i === undefined || i === null ? t('student.result.noAnswer') : `${String.fromCharCode(65 + i)}. ${q.options?.[i]?.text ?? ''}`);
    return (
      <dl className="mt-3 space-y-1 text-sm">
        <div><dt className="inline text-slate-500">{t('student.result.yourAnswer')}: </dt><dd className={`inline font-medium ${item.isCorrect ? 'text-emerald-700' : 'text-red-700'}`}>{opt(y.selectedOption)}</dd></div>
        {item.correct !== undefined && <div><dt className="inline text-slate-500">{t('student.result.correctAnswer')}: </dt><dd className="inline font-medium text-emerald-700">{opt(item.correct)}</dd></div>}
      </dl>
    );
  }
  if (q.type === 'true_false') {
    const tf = (v) => (typeof v === 'boolean' ? (v ? t('student.take.true') : t('student.take.false')) : t('student.result.noAnswer'));
    return (
      <dl className="mt-3 space-y-1 text-sm">
        <div><dt className="inline text-slate-500">{t('student.result.yourAnswer')}: </dt><dd className={`inline font-medium ${item.isCorrect ? 'text-emerald-700' : 'text-red-700'}`}>{tf(y.booleanAnswer)}</dd></div>
        {item.correct !== undefined && <div><dt className="inline text-slate-500">{t('student.result.correctAnswer')}: </dt><dd className="inline font-medium text-emerald-700">{tf(item.correct)}</dd></div>}
      </dl>
    );
  }
  return (
    <div className="mt-3 space-y-2 text-sm">
      <div><p className="text-slate-500">{t('student.result.yourAnswer')}</p><p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3">{y.text || t('student.result.noAnswer')}</p></div>
      {item.modelAnswer && <div><p className="text-slate-500">{t('student.result.modelAnswer')}</p><p className="whitespace-pre-wrap rounded-lg bg-emerald-50 p-3 text-emerald-900">{item.modelAnswer}</p></div>}
    </div>
  );
}

export default function ExamResult() {
  const { attemptId } = useParams();
  const { t, lang } = useI18n();
  const { data: r, loading, error, reload } = useFetch(`/exams/attempts/${attemptId}/result`);

  const topics = useMemo(() => {
    if (!r?.review) return [];
    const m = {};
    r.review.forEach((it) => {
      if (!it.question?.topic || it.needsReview) return;
      const e = (m[it.question.topic] ||= { topic: it.question.topic, earned: 0, max: 0 });
      e.earned += it.marksAwarded || 0; e.max += it.question.marks || 0;
    });
    return Object.values(m).filter((e) => e.max > 0).map((e) => ({ topic: e.topic, percentage: Math.round((e.earned / e.max) * 100) }));
  }, [r]);

  const pending = r?.visible && (r.pendingReview || r.status === 'submitted');
  const tone = pending ? 'amber' : r?.passed ? 'green' : 'red';

  return (
    <div>
      <Link to="/app/exams" className="mb-4 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('student.detail.back')}</Link>
      <DataState loading={loading} error={error} onRetry={reload}>
        {r && (
          <>
            <PageHeader title={r.exam.title} subtitle={`${r.exam.subject?.name || ''}${r.submittedAt ? ` · ${t('student.result.submittedAt', { date: formatDateTime(r.submittedAt, lang) })}` : ''}`} />
            {!r.visible ? (
              <EmptyState icon={EyeOff} title={t('student.result.hiddenTitle')} text={`${r.message || ''} ${t(visibilityKey(r.exam.resultsVisibility))}`}
                action={<Link to="/app/exams" className="btn-primary">{t('student.detail.back')}</Link>} />
            ) : (
              <div className="space-y-6">
                <Card className="flex flex-col items-center gap-6 sm:flex-row">
                  <Ring value={r.percentage} tone={tone} />
                  <div className="text-center sm:text-left">
                    <p className="text-3xl font-bold text-slate-900">{r.score} <span className="text-lg font-medium text-slate-500">/ {r.totalMarks}</span></p>
                    <p className="mt-1 text-sm text-slate-500">{t('student.result.passMark', { pct: r.exam.passingPercentage ?? 50 })}</p>
                    <div className="mt-3">
                      {pending ? <Badge tone="amber"><Hourglass className="h-3.5 w-3.5" aria-hidden="true" />{t('student.result.pending')}</Badge>
                        : r.passed ? <Badge tone="green"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />{t('student.exam.passed')}</Badge>
                          : <Badge tone="red"><XCircle className="h-3.5 w-3.5" aria-hidden="true" />{t('student.exam.failed')}</Badge>}
                    </div>
                    {pending && <p className="mt-2 max-w-md text-sm text-slate-600">{t('student.result.pendingText')}</p>}
                  </div>
                </Card>

                {!r.review && <p className="text-sm text-slate-500">{t('student.result.noReview')}</p>}

                {topics.length > 0 && (
                  <Card>
                    <h2 className="mb-3 font-semibold">{t('student.result.topics')}</h2>
                    <div className="h-56" role="img" aria-label={t('student.result.topics')}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={topics} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="topic" tick={{ fontSize: 12 }} />
                          <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                          <Tooltip formatter={(v) => [`${v}%`, t('student.exam.percentage')]} />
                          <Bar dataKey="percentage" fill="#0d9488" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>
                )}

                {r.review && (
                  <section aria-label={t('student.result.review')}>
                    <h2 className="mb-3 text-lg font-semibold">{t('student.result.review')}</h2>
                    <ol className="space-y-4">
                      {r.review.map((it, i) => (
                        <li key={it.question?._id || i}>
                          <Card>
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <p className="text-sm font-medium text-slate-500">{t('student.take.question')} {i + 1}{it.question?.topic ? ` · ${it.question.topic}` : ''}</p>
                              {it.needsReview ? <Badge tone="amber">{t('student.exam.awaitingReview')}</Badge>
                                : <Badge tone={it.isCorrect ? 'green' : (it.marksAwarded > 0 ? 'amber' : 'red')}>{it.marksAwarded ?? 0} / {it.question?.marks}</Badge>}
                            </div>
                            <p className="mt-2 whitespace-pre-wrap font-medium text-slate-900">{it.question?.text}</p>
                            <AnswerView item={it} t={t} />
                            {it.explanation && <p className="mt-3 rounded-lg bg-sky-50 p-3 text-sm text-sky-900"><span className="font-semibold">{t('student.result.explanation')}: </span>{it.explanation}</p>}
                            {it.feedback && <p className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900"><span className="font-semibold">{t('student.result.feedback')}: </span>{it.feedback}</p>}
                          </Card>
                        </li>
                      ))}
                    </ol>
                  </section>
                )}

                <div className="flex flex-wrap gap-3">
                  <Link to="/app/exams" className="btn-secondary">{t('student.result.moreExams')}</Link>
                  <Link to="/app/analytics" className="btn-primary">{t('student.result.viewAnalytics')}</Link>
                </div>
              </div>
            )}
          </>
        )}
      </DataState>
    </div>
  );
}
