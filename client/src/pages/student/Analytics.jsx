import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Download, LineChart as LineIcon, Lock, Target, TrendingDown, TrendingUp, ClipboardCheck } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useFetch } from '../../hooks/useFetch';
import { downloadFile, getErrorMessage } from '../../services/api';
import { useToast } from '../../contexts/ToastContext';
import { useI18n } from '../../i18n';
import { Badge, Button, Card, DataState, EmptyState, PageHeader, ProgressBar, StatCard, Table } from '../../components/ui';
import { formatDate } from '../../utils/format';

function TopicList({ title, items, tone, empty }) {
  const { t } = useI18n();
  return (
    <Card>
      <h2 className="mb-3 font-semibold">{title}</h2>
      {items.length === 0 ? <p className="text-sm text-slate-500">{empty}</p> : (
        <ul className="space-y-3">
          {items.map((x) => (
            <li key={`${x.subject}-${x.topic}`}>
              <div className="mb-1 flex items-center justify-between gap-2 text-sm">
                <span className="min-w-0 truncate font-medium text-slate-800">{x.topic}{x.subject ? <span className="font-normal text-slate-500"> · {x.subject}</span> : null}</span>
                {tone === 'red' && <Link to={`/app/library?q=${encodeURIComponent(x.topic)}`} className="shrink-0 text-xs font-medium text-brand-700 hover:underline">{t('student.analytics.practice')}</Link>}
              </div>
              <ProgressBar value={x.percentage} tone={tone} label={x.topic} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function Analytics() {
  const { t, lang } = useI18n();
  const toast = useToast();
  const { data, loading, error, reload } = useFetch('/analytics/me');
  const [downloading, setDownloading] = useState(false);

  const download = async () => {
    setDownloading(true);
    try { await downloadFile('/analytics/me/report.csv', 'my-performance-report.csv'); } catch (e) { toast.error(getErrorMessage(e)); } finally { setDownloading(false); }
  };

  const s = data?.summary;
  const history = (data?.history || []).map((h) => ({ ...h, label: formatDate(h.date, lang, { day: 'numeric', month: 'short' }) }));
  const imp = s?.improvement;

  return (
    <div>
      <PageHeader title={t('student.analytics.title')} subtitle={t('student.analytics.subtitle')}
        actions={<Button variant="secondary" loading={downloading} onClick={download} disabled={!s?.attempts}><Download className="h-4 w-4" aria-hidden="true" />{t('student.analytics.download')}</Button>} />
      <DataState loading={loading} error={error} onRetry={reload}>
        {data && (
          <div className="space-y-6">
            <p className="flex items-center gap-2 text-xs text-slate-500"><Lock className="h-3.5 w-3.5" aria-hidden="true" />{t('student.analytics.privacy')}</p>
            {s.attempts === 0 ? (
              <EmptyState icon={LineIcon} title={t('student.analytics.empty')} text={t('student.analytics.emptyText')} action={<Link to="/app/exams" className="btn-primary">{t('student.dash.findExam')}</Link>} />
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
                  <StatCard icon={ClipboardCheck} label={t('student.analytics.attempts')} value={s.attempts} tone="blue" />
                  <StatCard icon={Target} label={t('student.analytics.average')} value={`${s.average}%`} />
                  <StatCard icon={Award} label={t('student.analytics.passRate')} value={`${s.passRate}%`} tone="green" />
                  <StatCard icon={Award} label={t('student.analytics.best')} value={s.best ? `${s.best.percentage}%` : '—'} hint={s.best?.exam} tone="amber" />
                  <StatCard icon={imp !== null && imp < 0 ? TrendingDown : TrendingUp} label={t('student.analytics.improvement')}
                    value={imp === null ? '—' : `${imp > 0 ? '+' : ''}${imp}%`} hint={imp === null ? t('student.analytics.improvementNeed') : t('student.analytics.improvementHint')} tone={imp !== null && imp < 0 ? 'red' : 'purple'} />
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  <Card>
                    <h2 className="mb-3 font-semibold">{t('student.analytics.overTime')}</h2>
                    <div className="h-64" role="img" aria-label={t('student.analytics.overTime')}>
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={history} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                          <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                          <Tooltip formatter={(v) => [`${v}%`, t('student.exam.percentage')]} labelFormatter={(l, p) => p?.[0]?.payload?.exam || l} />
                          <Line type="monotone" dataKey="percentage" stroke="#0d9488" strokeWidth={2.5} dot={{ r: 3 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>
                  <Card>
                    <h2 className="mb-3 font-semibold">{t('student.analytics.bySubject')}</h2>
                    <div className="h-64" role="img" aria-label={t('student.analytics.bySubject')}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.subjectAverages} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="subject" tick={{ fontSize: 12 }} />
                          <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                          <Tooltip formatter={(v, n, p) => [`${v}% (${t('student.analytics.nAttempts', { count: p.payload.attempts })})`, t('student.analytics.average')]} />
                          <Bar dataKey="average" fill="#0d9488" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  <TopicList title={t('student.analytics.strong')} items={data.strongTopics} tone="green" empty={t('student.analytics.noStrong')} />
                  <TopicList title={t('student.analytics.weak')} items={data.weakTopics} tone="red" empty={t('student.analytics.noWeak')} />
                </div>
                <p className="text-xs text-slate-500">{t('student.analytics.topicNote')}</p>
              </>
            )}

            <Card>
              <h2 className="mb-1 font-semibold">{t('student.analytics.courses')}</h2>
              <p className="mb-3 text-sm text-slate-500">{t('student.analytics.coursesSummary', { enrolled: data.courses.enrolled, completed: data.courses.completed, avg: data.courses.averageProgress })}</p>
              {data.courses.list.length === 0 ? <p className="text-sm text-slate-500">{t('student.dash.noCourses')}</p> : (
                <ul className="space-y-3">
                  {data.courses.list.map((c, i) => (
                    <li key={i}><p className="mb-1 text-sm font-medium">{c.title}</p><ProgressBar value={c.progress || 0} label={c.title} /></li>
                  ))}
                </ul>
              )}
            </Card>

            {history.length > 0 && (
              <section>
                <h2 className="mb-3 font-semibold">{t('student.analytics.historyTitle')}</h2>
                <Table rowKey="attemptId" rows={[...history].reverse()} columns={[
                  { key: 'exam', header: t('student.analytics.exam'), render: (h) => (h.examId ? <Link className="font-medium text-brand-700 hover:underline" to={`/app/exams/result/${h.attemptId}`}>{h.exam}</Link> : h.exam) },
                  { key: 'subject', header: t('label.subject') },
                  { key: 'date', header: t('label.date'), render: (h) => formatDate(h.date, lang) },
                  { key: 'score', header: t('label.score'), render: (h) => `${h.score}/${h.totalMarks} (${h.percentage}%)` },
                  { key: 'passed', header: t('label.status'), render: (h) => <Badge tone={h.passed ? 'green' : 'red'}>{h.passed ? t('student.exam.passed') : t('student.exam.failed')}</Badge> },
                ]} />
              </section>
            )}
          </div>
        )}
      </DataState>
    </div>
  );
}
