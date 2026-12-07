import { Link } from 'react-router-dom';
import { Users, GraduationCap, UserCheck, School, BookOpen, Library, ClipboardList, Award, FileCheck, Building2, Mail, ChevronRight } from 'lucide-react';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts';
import { useT } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { Card, DataState, EmptyState, PageHeader, StatCard } from '../../components/ui';
import { timeAgo, titleCase } from '../../utils/format';

const COLORS = ['#0d9488', '#f59e0b', '#0ea5e9', '#8b5cf6', '#ef4444'];

function ChartCard({ title, children, empty, emptyText }) {
  return (
    <Card>
      <h2 className="mb-4 text-base font-semibold text-slate-800">{title}</h2>
      {empty ? <p className="py-10 text-center text-sm text-slate-500">{emptyText}</p> : <div className="h-64">{children}</div>}
    </Card>
  );
}

function AttentionCard({ icon: Icon, label, count, to }) {
  const t = useT();
  const hot = count > 0;
  return (
    <Link to={to} className={`card flex items-center gap-3 p-4 transition hover:shadow-md ${hot ? 'border-amber-300 bg-amber-50/50' : ''}`}>
      <Icon className={`h-6 w-6 ${hot ? 'text-amber-600' : 'text-slate-400'}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-2xl font-bold text-slate-900">{count ?? 0}</p>
        <p className="truncate text-sm text-slate-600">{label}</p>
      </div>
      <span className="sr-only">{t('action.open')}</span>
      <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
    </Link>
  );
}

export default function AdminDashboard() {
  const t = useT();
  const { data, loading, error, reload } = useFetch('/analytics/platform');
  const c = data?.counts || {};
  const pending = data?.pending || {};
  const roles = (data?.roles || []).map((r) => ({ ...r, name: t(`role.${r.role}`) }));

  return (
    <div>
      <PageHeader title={t('admin.dash.title')} subtitle={t('admin.dash.subtitle')} />
      <DataState loading={loading} error={error} onRetry={reload} empty={!data} emptyProps={{ title: t('state.empty') }}>
        {data && (
          <div className="space-y-8">
            <section aria-label={t('admin.dash.overview')} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard icon={Users} label={t('admin.dash.totalUsers')} value={c.users} />
              <StatCard icon={GraduationCap} label={t('admin.dash.students')} value={c.students} tone="blue" />
              <StatCard icon={UserCheck} label={t('admin.dash.teachers')} value={c.teachers} tone="purple" />
              <StatCard icon={School} label={t('admin.dash.verifiedSchools')} value={c.verifiedSchools} hint={t('admin.dash.ofSchools', { count: c.schools ?? 0 })} tone="green" />
              <StatCard icon={BookOpen} label={t('admin.dash.courses')} value={c.courses} />
              <StatCard icon={Library} label={t('admin.dash.resources')} value={c.resources} tone="amber" />
              <StatCard icon={ClipboardList} label={t('admin.dash.exams')} value={c.exams} tone="blue" />
              <StatCard icon={Award} label={t('admin.dash.scholarships')} value={c.scholarships} tone="purple" />
            </section>

            <section aria-label={t('admin.dash.attention')}>
              <h2 className="mb-3 text-base font-semibold text-slate-800">{t('admin.dash.attention')}</h2>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <AttentionCard icon={FileCheck} label={t('admin.dash.pendingResources')} count={pending.resources} to="/app/manage/resources" />
                <AttentionCard icon={Building2} label={t('admin.dash.pendingSchools')} count={pending.schools} to="/app/admin/schools" />
                <AttentionCard icon={Award} label={t('admin.dash.pendingScholarships')} count={pending.scholarships} to="/app/manage/scholarships" />
                <AttentionCard icon={Mail} label={t('admin.dash.openContacts')} count={pending.contacts} to="/app/admin/contacts" />
              </div>
            </section>

            <section className="grid gap-4 lg:grid-cols-2">
              <ChartCard title={t('admin.dash.signups')} empty={!data.signups?.length} emptyText={t('admin.dash.noData')}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.signups} margin={{ left: -20, right: 8, top: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="week" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area type="monotone" dataKey="count" name={t('admin.dash.signupsSeries')} stroke="#0d9488" fill="#99f6e4" strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard title={t('admin.dash.attempts')} empty={!data.attemptsPerDay?.length} emptyText={t('admin.dash.noData')}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.attemptsPerDay} margin={{ left: -20, right: 8, top: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" name={t('admin.dash.attemptsSeries')} fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard title={t('admin.dash.byRole')} empty={!roles.length} emptyText={t('admin.dash.noData')}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={roles} dataKey="count" nameKey="name" innerRadius={50} outerRadius={85} paddingAngle={2}>
                      {roles.map((r, i) => <Cell key={r.role} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </ChartCard>
              <ChartCard title={t('admin.dash.topSubjects')} empty={!data.topSubjects?.length} emptyText={t('admin.dash.noData')}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.topSubjects} layout="vertical" margin={{ left: 10, right: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <YAxis type="category" dataKey="subject" width={110} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v, n, p) => (n === t('admin.dash.attemptsSeries') ? [`${v} (${t('admin.dash.avg')}: ${Math.round((p.payload.average ?? 0) * 10) / 10}%)`, n] : [v, n])} />
                    <Bar dataKey="attempts" name={t('admin.dash.attemptsSeries')} fill="#f59e0b" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>
            </section>

            <Card>
              <h2 className="mb-3 text-base font-semibold text-slate-800">{t('admin.dash.activity')}</h2>
              {data.activities?.length ? (
                <ul className="divide-y divide-slate-100">
                  {data.activities.map((a, i) => (
                    <li key={i} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                      <p className="min-w-0 text-slate-700">
                        <span className="font-medium">{a.user?.name || t('admin.dash.system')}</span>
                        {a.user?.role && <span className="text-slate-400"> ({t(`role.${a.user.role}`)})</span>}
                        {' '}{a.label || titleCase(String(a.action || '').replace(/[._:]/g, ' '))}
                      </p>
                      <time className="shrink-0 text-xs text-slate-400" dateTime={a.createdAt}>{timeAgo(a.createdAt)}</time>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState title={t('admin.dash.noActivity')} />}
            </Card>
          </div>
        )}
      </DataState>
    </div>
  );
}
