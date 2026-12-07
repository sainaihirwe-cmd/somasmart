import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, Clock, History, ListChecks } from 'lucide-react';
import { useFetch } from '../../hooks/useFetch';
import { useI18n } from '../../i18n';
import { Badge, Card, DataState, PageHeader, Select, StatusBadge, Tabs } from '../../components/ui';
import { formatDateTime } from '../../utils/format';
import { windowLabel } from '../../components/student/examUtils';

const STATE_TONE = { open: 'green', upcoming: 'blue', closed: 'gray' };

function ExamCard({ exam }) {
  const { t, lang } = useI18n();
  const left = Math.max(exam.maxAttempts - exam.attemptsUsed, 0);
  return (
    <Link to={`/app/exams/${exam._id}`} className="card block p-5 transition hover:border-brand-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold text-slate-900">{exam.title}</h3>
        <Badge tone={STATE_TONE[exam.state]}>{t(`student.exam.state.${exam.state}`)}</Badge>
      </div>
      <p className="mt-1 text-sm text-slate-500">{exam.subject?.name}{exam.language ? ` · ${exam.language.toUpperCase()}` : ''}</p>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-600">
        <div className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" aria-hidden="true" /><dt className="sr-only">{t('student.exam.duration')}</dt><dd>{exam.durationMinutes} {t('student.exam.minutes')}</dd></div>
        <div><dt className="sr-only">{t('student.exam.totalMarks')}</dt><dd>{t('student.exam.marksCount', { count: exam.totalMarks })}</dd></div>
        <div className="col-span-2"><dt className="sr-only">{t('student.exam.window')}</dt><dd>{windowLabel(t, exam, exam.state, lang)}</dd></div>
        <div className="col-span-2"><dt className="sr-only">{t('student.exam.attempts')}</dt><dd>{t('student.exam.attemptsLeft', { used: exam.attemptsUsed, max: exam.maxAttempts, left })}</dd></div>
      </dl>
      {exam.inProgress && <p className="mt-3 text-sm font-medium text-brand-700">{t('student.exam.inProgressHint')}</p>}
    </Link>
  );
}

function History_() {
  const { t, lang } = useI18n();
  const { data, loading, error, reload } = useFetch('/exams/attempts/mine');
  return (
    <DataState loading={loading} error={error} onRetry={reload} empty={data && data.length === 0} emptyProps={{ icon: History, title: t('student.exams.noHistory'), text: t('student.exams.noHistoryText') }}>
      <ul className="space-y-3">
        {(data || []).map((a) => (
          <li key={a._id}>
            <Link to={`/app/exams/result/${a._id}`} className="card flex flex-col gap-2 p-4 hover:border-brand-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-900">{a.exam?.title}</p>
                <p className="text-xs text-slate-500">{a.exam?.subject?.name} · {t('student.exam.attemptNo', { n: a.attemptNumber })} · {formatDateTime(a.submittedAt, lang)}</p>
              </div>
              <div className="flex items-center gap-3 text-sm">
                {a.hidden ? <Badge tone="amber">{t('student.exam.resultsNotReleased')}</Badge> : (
                  <>
                    <span className="font-semibold">{a.score}/{a.totalMarks} ({a.percentage}%)</span>
                    {a.status === 'submitted' ? <Badge tone="amber">{t('student.exam.awaitingReview')}</Badge> : <Badge tone={a.passed ? 'green' : 'red'}>{a.passed ? t('student.exam.passed') : t('student.exam.failed')}</Badge>}
                  </>
                )}
                {a.status === 'expired' && <StatusBadge status="expired" label={t('student.exam.expired')} />}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </DataState>
  );
}

export default function Exams() {
  const { t } = useI18n();
  const [tab, setTab] = useState('open');
  const [subject, setSubject] = useState('');
  const { data, loading, error, reload } = useFetch('/exams/available');
  const exams = useMemo(() => data || [], [data]);
  const count = (s) => exams.filter((e) => e.state === s).length;
  const subjects = useMemo(() => {
    const m = new Map();
    exams.forEach((e) => e.subject && m.set(e.subject._id, e.subject.name));
    return [...m].map(([value, label]) => ({ value, label }));
  }, [exams]);
  const shown = exams.filter((e) => e.state === tab && (!subject || e.subject?._id === subject));

  return (
    <div>
      <PageHeader title={t('student.exams.title')} subtitle={t('student.exams.subtitle')} />
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'open', label: t('student.exam.state.open'), count: count('open') },
        { value: 'upcoming', label: t('student.exam.state.upcoming'), count: count('upcoming') },
        { value: 'closed', label: t('student.exam.state.closed'), count: count('closed') },
        { value: 'history', label: t('student.exams.history') },
      ]} />
      {tab === 'history' ? <History_ /> : (
        <>
          {subjects.length > 1 && (
            <Select className="mb-4 max-w-xs" label={t('label.subject')} value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={t('label.all')} options={subjects} />
          )}
          <DataState loading={loading} error={error} onRetry={reload} empty={shown.length === 0}
            emptyProps={{ icon: tab === 'open' ? ClipboardCheck : ListChecks, title: t(`student.exams.empty.${tab}`), text: t('student.exams.emptyText') }}>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{shown.map((e) => <ExamCard key={e._id} exam={e} />)}</div>
          </DataState>
        </>
      )}
      <Card className="mt-6 text-xs text-slate-500">{t('student.exams.note')}</Card>
    </div>
  );
}
