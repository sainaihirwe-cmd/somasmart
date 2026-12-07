import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Info, ShieldCheck } from 'lucide-react';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { useI18n } from '../../i18n';
import { Badge, Button, Card, DataState, PageHeader, Table } from '../../components/ui';
import { formatDateTime } from '../../utils/format';
import { visibilityKey } from '../../components/student/examUtils';

export default function ExamDetail() {
  const { id } = useParams();
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useFetch(`/exams/${id}`);
  const { run, loading: starting } = useMutation();

  const exam = data?.exam;
  const attempts = data?.attempts || [];
  const inProgress = attempts.find((a) => a.status === 'in_progress');
  const exhausted = exam && !inProgress && attempts.length >= exam.maxAttempts;
  const canStart = data && data.state === 'open' && !exhausted;

  let blocked = null;
  if (data) {
    if (data.state === 'upcoming') blocked = t('student.detail.notOpen', { date: formatDateTime(exam.startDate, lang) });
    else if (data.state === 'closed') blocked = t('student.detail.closed');
    else if (exhausted) blocked = t('student.detail.exhausted', { max: exam.maxAttempts });
  }

  const start = async () => {
    const res = await run((api) => api.post(`/exams/${id}/start`));
    if (res?.data?.attemptId) navigate(`/app/exams/take/${res.data.attemptId}`);
  };

  const attemptStatus = (a) => {
    if (a.status === 'in_progress') return <Badge tone="blue">{t('student.detail.status.in_progress')}</Badge>;
    if (a.status === 'submitted') return <Badge tone="amber">{t('student.exam.awaitingReview')}</Badge>;
    if (a.status === 'expired') return <Badge tone="red">{t('student.exam.expired')}</Badge>;
    return <Badge tone="green">{t('student.detail.status.graded')}</Badge>;
  };

  return (
    <div>
      <Link to="/app/exams" className="mb-4 inline-flex items-center gap-1 text-sm text-brand-700 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('student.detail.back')}</Link>
      <DataState loading={loading} error={error} onRetry={reload}>
        {exam && (
          <>
            <PageHeader title={exam.title} subtitle={`${exam.subject?.name || ''}${exam.language ? ` · ${exam.language.toUpperCase()}` : ''}`}
              actions={<Badge tone={{ open: 'green', upcoming: 'blue', closed: 'gray' }[data.state]}>{t(`student.exam.state.${data.state}`)}</Badge>} />
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                <Card>
                  <h2 className="mb-2 font-semibold">{t('student.detail.instructions')}</h2>
                  {exam.instructions ? <p className="whitespace-pre-wrap text-sm text-slate-700">{exam.instructions}</p> : <p className="text-sm text-slate-500">{t('student.detail.noInstructions')}</p>}
                </Card>
                <Card className="border-brand-200 bg-brand-50">
                  <h2 className="mb-2 flex items-center gap-2 font-semibold text-brand-900"><ShieldCheck className="h-5 w-5" aria-hidden="true" />{t('student.detail.rules')}</h2>
                  <ul className="list-disc space-y-1 pl-5 text-sm text-brand-900">
                    <li>{t('student.detail.rule.timer')}</li>
                    <li>{t('student.detail.rule.autosave')}</li>
                    <li>{t('student.detail.rule.results')}</li>
                  </ul>
                </Card>
                <section>
                  <h2 className="mb-3 font-semibold">{t('student.detail.attempts')}</h2>
                  {attempts.length === 0 ? <p className="text-sm text-slate-500">{t('student.detail.noAttempts')}</p> : (
                    <Table rows={attempts} columns={[
                      { key: 'attemptNumber', header: t('student.detail.attempt'), render: (a) => `#${a.attemptNumber}` },
                      { key: 'startedAt', header: t('student.detail.started'), render: (a) => formatDateTime(a.startedAt, lang) },
                      { key: 'status', header: t('label.status'), render: attemptStatus },
                      { key: 'percentage', header: t('label.score'), render: (a) => (a.status === 'in_progress' ? '—' : a.resultVisible ? `${a.percentage}%` : t('student.exam.resultsNotReleased')) },
                      { key: 'link', header: '', render: (a) => (a.status === 'in_progress'
                        ? <Link className="text-sm font-medium text-brand-700 hover:underline" to={`/app/exams/take/${a._id}`}>{t('student.detail.resume')}</Link>
                        : <Link className="text-sm font-medium text-brand-700 hover:underline" to={`/app/exams/result/${a._id}`}>{t('student.detail.viewResult')}</Link>) },
                    ]} />
                  )}
                </section>
              </div>
              <div>
                <Card className="space-y-4">
                  <dl className="space-y-3 text-sm">
                    <div className="flex justify-between gap-3"><dt className="text-slate-500">{t('student.exam.duration')}</dt><dd className="flex items-center gap-1 font-medium"><Clock className="h-4 w-4" aria-hidden="true" />{exam.durationMinutes} {t('student.exam.minutes')}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-slate-500">{t('student.exam.totalMarks')}</dt><dd className="font-medium">{exam.totalMarks}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-slate-500">{t('student.detail.passing')}</dt><dd className="font-medium">{exam.passingPercentage ?? 50}%</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-slate-500">{t('student.detail.opens')}</dt><dd className="text-right font-medium">{formatDateTime(exam.startDate, lang)}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-slate-500">{t('student.detail.closes')}</dt><dd className="text-right font-medium">{formatDateTime(exam.endDate, lang)}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-slate-500">{t('student.exam.attempts')}</dt><dd className="font-medium">{attempts.length} / {exam.maxAttempts}</dd></div>
                  </dl>
                  <p className="flex gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{t(visibilityKey(exam.resultsVisibility))}</p>
                  {blocked && <p role="status" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{blocked}</p>}
                  {inProgress ? (
                    <Button className="w-full" loading={starting} onClick={start}>{t('student.detail.resume')}</Button>
                  ) : (
                    <Button className="w-full" loading={starting} onClick={start} disabled={!canStart}>{t('student.detail.start')}</Button>
                  )}
                  {canStart && !inProgress && <p className="text-center text-xs text-slate-500">{t('student.detail.startHint', { minutes: exam.durationMinutes })}</p>}
                </Card>
              </div>
            </div>
          </>
        )}
      </DataState>
    </div>
  );
}
