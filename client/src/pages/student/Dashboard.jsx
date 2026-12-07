import { Link } from 'react-router-dom';
import {
  BookOpen, ClipboardCheck, LineChart as LineIcon, Bookmark, CheckSquare, GraduationCap, Library, CalendarDays, Bell, UserCog, Clock, AlertTriangle, Flame,
} from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, BarChart } from 'recharts';
import { useFetch } from '../../hooks/useFetch';
import { useAuth } from '../../contexts/AuthContext';
import { useI18n } from '../../i18n';
import { Badge, Card, DataState, EmptyState, PageHeader, ProgressBar, StatCard } from '../../components/ui';
import { formatDate, formatDateTime } from '../../utils/format';
import { examState, windowLabel } from '../../components/student/examUtils';

const TILES = [
  { to: '/app/library', icon: Library, key: 'nav.library' },
  { to: '/app/courses', icon: BookOpen, key: 'nav.myCourses' },
  { to: '/app/exams', icon: ClipboardCheck, key: 'nav.exams' },
  { to: '/app/scholarships', icon: GraduationCap, key: 'nav.scholarships' },
  { to: '/app/planner', icon: CalendarDays, key: 'nav.planner' },
  { to: '/app/notifications', icon: Bell, key: 'nav.notifications' },
  { to: '/app/profile', icon: UserCog, key: 'nav.profile' },
];

function SectionTitle({ children, to, linkText }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-base font-semibold text-slate-900">{children}</h2>
      {to && <Link to={to} className="text-sm font-medium text-brand-700 hover:underline">{linkText}</Link>}
    </div>
  );
}

export default function StudentDashboard() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const dash = useFetch('/analytics/student-dashboard');
  const planner = useFetch('/planner/summary');
  const d = dash.data;

  const chips = [user?.level, user?.year, user?.district].filter(Boolean);
  const trend = (d?.trend || []).map((x) => ({ ...x, label: formatDate(x.date, lang, { day: 'numeric', month: 'short' }) }));

  return (
    <div>
      <PageHeader
        title={t('student.dash.welcome', { name: user?.name?.split(' ')[0] || '' })}
        subtitle={t('student.dash.subtitle')}
        actions={chips.length > 0 && <div className="flex flex-wrap gap-2">{chips.map((c) => <Badge key={c} tone="teal">{c}</Badge>)}</div>}
      />
      <DataState loading={dash.loading} error={dash.error} onRetry={dash.reload}>
        {d && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard icon={BookOpen} label={t('student.dash.stat.courses')} value={d.stats.courses} />
              <StatCard icon={ClipboardCheck} label={t('student.dash.stat.exams')} value={d.stats.examsTaken} tone="blue" />
              <StatCard icon={LineIcon} label={t('student.dash.stat.average')} value={d.stats.examsTaken ? `${d.stats.average}%` : '—'} tone="purple" />
              <StatCard icon={Bookmark} label={t('student.dash.stat.bookmarks')} value={d.stats.bookmarks} tone="amber" />
              <StatCard icon={CheckSquare} label={t('student.dash.stat.openTasks')} value={d.stats.openTasks} hint={t('student.dash.stat.doneTasks', { count: d.stats.doneTasks })} tone="green" />
              <StatCard icon={AlertTriangle} label={t('student.dash.stat.overdue')} value={d.stats.overdue} tone={d.stats.overdue ? 'red' : 'green'} />
              <StatCard icon={GraduationCap} label={t('student.dash.stat.scholarships')} value={d.stats.scholarshipsTracked} tone="teal" />
              <StatCard icon={Bell} label={t('student.dash.stat.unread')} value={d.stats.unread} tone="blue" />
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <SectionTitle to="/app/courses" linkText={t('student.dash.browseCourses')}>{t('student.dash.myCourses')}</SectionTitle>
                {d.enrollments.length === 0 ? (
                  <EmptyState icon={BookOpen} title={t('student.dash.noCourses')} text={t('student.dash.noCoursesText')} action={<Link to="/app/courses" className="btn-primary">{t('student.dash.browseCourses')}</Link>} />
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {d.enrollments.map((e) => (
                      <li key={e._id} className="py-3">
                        <Link to={`/app/courses/${e.course?._id}`} className="block rounded-lg hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-medium text-slate-900">{e.course?.title}</span>
                            {e.course?.subject?.name && <span className="shrink-0 text-xs text-slate-500">{e.course.subject.name}</span>}
                          </div>
                          <ProgressBar value={e.progress || 0} label={e.course?.title} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card>
                <SectionTitle to="/app/exams" linkText={t('student.dash.allExams')}>{t('student.dash.upcomingExams')}</SectionTitle>
                {d.upcomingExams.length === 0 ? (
                  <EmptyState icon={ClipboardCheck} title={t('student.dash.noExams')} />
                ) : (
                  <ul className="space-y-3">
                    {d.upcomingExams.map((e) => {
                      const st = examState(e);
                      return (
                        <li key={e._id}>
                          <Link to={`/app/exams/${e._id}`} className="block rounded-lg border border-slate-200 p-3 hover:border-brand-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-medium text-slate-900">{e.title}</p>
                              <Badge tone={st === 'open' ? 'green' : 'blue'}>{t(`student.exam.state.${st}`)}</Badge>
                            </div>
                            <p className="mt-1 flex items-center gap-1 text-xs text-slate-500"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{e.durationMinutes} {t('student.exam.minutes')} · {e.subject?.name}</p>
                            <p className="mt-0.5 text-xs text-slate-500">{windowLabel(t, e, st, lang)}</p>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <SectionTitle>{t('student.dash.trend')}</SectionTitle>
                {trend.length === 0 ? (
                  <EmptyState icon={LineIcon} title={t('student.dash.noTrend')} text={t('student.dash.noTrendText')} action={<Link to="/app/exams" className="btn-primary">{t('student.dash.findExam')}</Link>} />
                ) : (
                  <div className="h-64" role="img" aria-label={t('student.dash.trend')}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={trend} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} unit="%" />
                        <Tooltip formatter={(v) => [`${v}%`, t('student.exam.percentage')]} labelFormatter={(l, p) => p?.[0]?.payload?.exam || l} />
                        <Line type="monotone" dataKey="percentage" stroke="#0d9488" strokeWidth={2.5} dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>
              <Card>
                <SectionTitle to="/app/analytics" linkText={t('student.dash.fullAnalytics')}>{t('student.dash.subjectAverages')}</SectionTitle>
                {d.subjectAverages.length === 0 ? (
                  <EmptyState icon={LineIcon} title={t('student.dash.noTrend')} />
                ) : (
                  <div className="h-64" role="img" aria-label={t('student.dash.subjectAverages')}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={d.subjectAverages} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="subject" tick={{ fontSize: 12 }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 12 }} unit="%" />
                        <Tooltip formatter={(v) => [`${v}%`, t('student.analytics.average')]} />
                        <Bar dataKey="average" fill="#0d9488" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
                {d.weakTopics.length > 0 && (
                  <div className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                    <p className="font-medium">{t('student.dash.focusOn')}</p>
                    <p className="mt-1">{d.weakTopics.map((w) => `${w.topic} (${w.percentage}%)`).join(', ')}</p>
                  </div>
                )}
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
              <Card>
                <SectionTitle to="/app/planner" linkText={t('student.dash.openPlanner')}>{t('student.dash.studyTasks')}</SectionTitle>
                <DataState loading={planner.loading} error={planner.error} onRetry={planner.reload}>
                  {planner.data && (
                    <>
                      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-lg bg-slate-50 p-2"><p className="text-lg font-bold">{planner.data.upcoming}</p><p className="text-xs text-slate-500">{t('student.planner.upcoming')}</p></div>
                        <div className={`rounded-lg p-2 ${planner.data.overdue ? 'bg-red-50 text-red-700' : 'bg-slate-50'}`}><p className="text-lg font-bold">{planner.data.overdue}</p><p className="text-xs">{t('student.planner.overdue')}</p></div>
                        <div className="rounded-lg bg-slate-50 p-2"><p className="text-lg font-bold">{planner.data.completed}</p><p className="text-xs text-slate-500">{t('student.planner.completed')}</p></div>
                      </div>
                      <p className="mb-1 flex items-center gap-1 text-xs text-slate-500"><Flame className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />{t('student.planner.consistency')}</p>
                      <ProgressBar value={planner.data.consistency} label={t('student.planner.consistency')} />
                      {planner.data.upcomingList.length === 0 ? (
                        <p className="mt-3 text-sm text-slate-500">{t('student.dash.noTasks')}</p>
                      ) : (
                        <ul className="mt-3 space-y-2">
                          {planner.data.upcomingList.map((task) => (
                            <li key={task._id} className="flex items-start justify-between gap-2 text-sm">
                              <span className="min-w-0 truncate text-slate-800">{task.title}</span>
                              <span className="shrink-0 text-xs text-slate-500">{formatDateTime(task.dueDate, lang)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}
                </DataState>
              </Card>

              <Card>
                <SectionTitle to="/app/library" linkText={t('student.dash.openLibrary')}>{t('student.dash.recommended')}</SectionTitle>
                {d.recommended.length === 0 ? (
                  <EmptyState icon={Library} title={t('student.dash.noRecommended')} text={t('student.dash.noRecommendedText')} />
                ) : (
                  <ul className="space-y-3">
                    {d.recommended.map((r) => (
                      <li key={r._id}>
                        <Link to={`/app/library/${r._id}`} className="block rounded-lg p-2 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                          <p className="text-sm font-medium text-slate-900">{r.title}</p>
                          <p className="text-xs text-slate-500">{[r.subject?.name, r.level, r.type?.replace(/_/g, ' ')].filter(Boolean).join(' · ')}</p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card>
                <SectionTitle>{t('student.dash.activity')}</SectionTitle>
                {d.activities.length === 0 ? (
                  <EmptyState title={t('student.dash.noActivity')} />
                ) : (
                  <ul className="space-y-3">
                    {d.activities.map((a) => (
                      <li key={a._id} className="flex gap-3 text-sm">
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-500" aria-hidden="true" />
                        <div className="min-w-0"><p className="text-slate-800">{a.label || a.action}</p><p className="text-xs text-slate-400">{formatDateTime(a.createdAt, lang)}</p></div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>

            <section aria-label={t('student.dash.quick')}>
              <SectionTitle>{t('student.dash.quick')}</SectionTitle>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                {TILES.map(({ to, icon: Icon, key }) => (
                  <Link key={to} to={to} className="card flex flex-col items-center gap-2 p-4 text-center text-sm font-medium text-slate-700 hover:border-brand-300 hover:text-brand-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
                    <Icon className="h-6 w-6 text-brand-600" aria-hidden="true" />{t(key)}
                  </Link>
                ))}
              </div>
            </section>
          </div>
        )}
      </DataState>
    </div>
  );
}
