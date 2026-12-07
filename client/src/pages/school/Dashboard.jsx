import { Link } from 'react-router-dom';
import { BookOpen, ClipboardCheck, GraduationCap, Target, Users, UserCheck } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useT } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { Card, DataState, EmptyState, ErrorState, PageHeader, PageLoader, StatCard } from '../../components/ui';
import { NoSchool, VerificationBanner, useMySchool } from '../../components/school/shared';
import { fmtPct } from '../../utils/format';

export function SubjectChart({ data }) {
  const t = useT();
  if (!data?.length) return <EmptyState title={t('school.report.noData')} text={t('school.report.noDataText')} />;
  return (
    <div className="h-72" role="img" aria-label={t('school.report.bySubject')}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="subject" tick={{ fontSize: 11 }} interval={0} />
          <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
          <Tooltip formatter={(v) => `${v}%`} />
          <Legend />
          <Bar dataKey="avg" name={t('school.report.average')} fill="#0f766e" radius={[4, 4, 0, 0]} />
          <Bar dataKey="passRate" name={t('teach.dash.passRate')} fill="#f59e0b" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function SchoolDashboard() {
  const t = useT();
  const { school, loading, error, reload } = useMySchool();
  const report = useFetch(school ? `/schools/${school._id}/report` : null, undefined, { enabled: !!school });

  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!school) return <div><PageHeader title={t('school.dash.title')} /><NoSchool /></div>;
  const r = report.data;

  return (
    <div className="space-y-6">
      <PageHeader title={t('school.dash.title')} subtitle={t('school.dash.subtitle')}
        actions={<><Link to="/app/school/teachers" className="btn-secondary btn-sm">{t('nav.schoolTeachers')}</Link><Link to="/app/school/students" className="btn-secondary btn-sm">{t('nav.schoolStudents')}</Link><Link to="/app/school/report" className="btn-primary btn-sm">{t('nav.schoolReport')}</Link></>} />
      <VerificationBanner school={school} />
      <DataState loading={report.loading && !r} error={report.error} onRetry={report.reload}>
        {r && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <StatCard icon={GraduationCap} label={t('school.report.students')} value={r.students} />
              <StatCard icon={Users} label={t('school.report.teachers')} value={r.teachers} tone="blue" />
              <StatCard icon={BookOpen} label={t('school.report.courses')} value={r.courses} tone="purple" />
              <StatCard icon={UserCheck} label={t('school.report.enrollments')} value={r.enrollments} tone="green" />
              <StatCard icon={ClipboardCheck} label={t('school.report.attempts')} value={r.examAttempts} tone="amber" />
              <StatCard icon={Target} label={t('school.report.average')} value={fmtPct(r.averageScore)} />
            </div>
            <Card>
              <h2 className="mb-4 text-base font-semibold">{t('school.report.bySubject')}</h2>
              <SubjectChart data={r.bySubject} />
            </Card>
          </>
        )}
      </DataState>
    </div>
  );
}
