import { Link } from 'react-router-dom';
import { AlertCircle, BookOpen, ClipboardList, FileText, Plus, Upload, Users, Library } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useT } from '../../i18n';
import { useAuth } from '../../contexts/AuthContext';
import { useFetch } from '../../hooks/useFetch';
import { Card, DataState, EmptyState, PageHeader, StatCard, StatusBadge } from '../../components/ui';

export default function TeacherDashboard() {
  const t = useT();
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch('/analytics/teacher');
  const totals = data?.totals || {};
  const exams = data?.exams || [];
  const courses = data?.courses || [];
  const chart = exams.filter((e) => e.attempts > 0).map((e) => ({ name: e.title.length > 18 ? `${e.title.slice(0, 17)}…` : e.title, full: e.title, average: e.average, passRate: e.passRate }));

  return (
    <div>
      <PageHeader title={t('teach.dash.welcome', { name: user?.name?.split(' ')[0] || '' })} subtitle={t('teach.dash.subtitle')}
        actions={<>
          <Link to="/app/teaching/courses" className="btn-primary btn-sm"><Plus className="h-3.5 w-3.5" />{t('teach.dash.newCourse')}</Link>
          <Link to="/app/manage/exams" className="btn-secondary btn-sm"><Plus className="h-3.5 w-3.5" />{t('teach.dash.newExam')}</Link>
          <Link to="/app/manage/resources" className="btn-secondary btn-sm"><Upload className="h-3.5 w-3.5" />{t('teach.dash.uploadResource')}</Link>
        </>} />
      <DataState loading={loading && !data} error={error} onRetry={reload}>
        {data && (
          <div className="space-y-6">
            {totals.pendingReviews > 0 && (
              <Link to="/app/manage/exams" className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900 hover:bg-amber-100">
                <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="text-sm font-medium">{t('teach.dash.needsReview', { count: totals.pendingReviews })}</span>
              </Link>
            )}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <StatCard icon={BookOpen} label={t('teach.dash.courses')} value={totals.courses} />
              <StatCard icon={ClipboardList} label={t('teach.dash.exams')} value={totals.exams} tone="blue" />
              <StatCard icon={Users} label={t('teach.dash.students')} value={totals.students} tone="purple" />
              <StatCard icon={FileText} label={t('teach.dash.pending')} value={totals.pendingReviews} tone="amber" />
              <StatCard icon={Library} label={t('teach.dash.resources')} value={totals.resources} tone="green" />
            </div>
            <div className="grid gap-6 lg:grid-cols-5">
              <Card className="lg:col-span-3">
                <h2 className="mb-4 text-base font-semibold">{t('teach.dash.examPerformance')}</h2>
                {chart.length === 0 ? <EmptyState title={t('teach.dash.noAttempts')} text={t('teach.dash.noAttemptsText')} /> : (
                  <div className="h-72" role="img" aria-label={t('teach.dash.examPerformance')}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chart} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                        <Tooltip formatter={(v) => `${v}%`} labelFormatter={(_, p) => p?.[0]?.payload?.full} />
                        <Legend />
                        <Bar dataKey="average" name={t('teach.dash.average')} fill="#0f766e" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="passRate" name={t('teach.dash.passRate')} fill="#f59e0b" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>
              <Card className="lg:col-span-2">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-base font-semibold">{t('teach.dash.myCourses')}</h2>
                  <Link to="/app/teaching/courses" className="text-sm text-brand-700 hover:underline">{t('notif.viewAll')}</Link>
                </div>
                {courses.length === 0 ? <p className="text-sm text-slate-500">{t('teach.courses.emptyTitle')}</p> : (
                  <ul className="divide-y divide-slate-100">
                    {courses.map((c, i) => (
                      <li key={c._id || i} className="flex items-center justify-between gap-2 py-2.5">
                        <div className="min-w-0">
                          {c._id ? <Link to={`/app/teaching/courses/${c._id}`} className="block truncate font-medium text-slate-900 hover:text-brand-700">{c.title}</Link> : <span className="font-medium">{c.title}</span>}
                          <p className="text-xs text-slate-500">{t('teach.courses.students', { count: c.enrolledCount ?? 0 })} · {t('teach.courses.lessons', { count: c.lessonCount ?? 0 })}</p>
                        </div>
                        <StatusBadge status={c.status} label={t(`status.${c.status}`)} />
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        )}
      </DataState>
    </div>
  );
}
