import { Download } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useT } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { Button, Card, DataState, EmptyState, ErrorState, PageHeader, PageLoader, StatCard, Table } from '../../components/ui';
import { NoSchool, useMySchool } from '../../components/school/shared';
import { SubjectChart } from './Dashboard';
import { fmtPct } from '../../utils/format';

const cell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export default function SchoolReport() {
  const t = useT();
  const { school, loading: sl, error: se, reload: sr } = useMySchool();
  const { data: r, loading, error, reload } = useFetch(school ? `/schools/${school._id}/report` : null, undefined, { enabled: !!school });

  if (sl) return <PageLoader />;
  if (se) return <ErrorState message={se} onRetry={sr} />;
  if (!school) return <div><PageHeader title={t('school.report.title')} /><NoSchool /></div>;

  const perf = r?.students_performance || [];
  const exportCsv = () => {
    const lines = [[t('label.name'), t('school.report.average'), t('school.report.attempts')].map(cell).join(','),
      ...perf.map((p) => [p.name, p.avg, p.attempts].map(cell).join(','))];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' });
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href; a.download = 'school-report.csv'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 10000);
  };
  const ranked = perf.length > 10 ? [...perf.slice(0, 5), ...perf.slice(-5)] : perf;
  const columns = [
    { key: 'name', header: t('label.name'), render: (p) => p.name || '—' },
    { key: 'avg', header: t('school.report.average'), render: (p) => fmtPct(p.avg) },
    { key: 'attempts', header: t('school.report.attempts') },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t('school.report.title')} subtitle={t('school.report.subtitle', { school: school.name })}
        actions={<Button variant="secondary" onClick={exportCsv} disabled={!perf.length}><Download className="h-4 w-4" />{t('school.report.csv')}</Button>} />
      <DataState loading={loading && !r} error={error} onRetry={reload}>
        {r && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label={t('school.report.students')} value={r.students} />
              <StatCard label={t('school.report.teachers')} value={r.teachers} tone="blue" />
              <StatCard label={t('school.report.attempts')} value={r.examAttempts} tone="amber" />
              <StatCard label={t('school.report.average')} value={fmtPct(r.averageScore)} tone="green" />
            </div>
            <Card><h2 className="mb-4 text-base font-semibold">{t('school.report.bySubject')}</h2><SubjectChart data={r.bySubject} /></Card>
            <Card>
              <h2 className="mb-1 text-base font-semibold">{t('school.report.topBottom')}</h2>
              <p className="mb-4 text-xs text-slate-500">{t('school.report.topBottomHint')}</p>
              {ranked.length === 0 ? <EmptyState title={t('school.report.noData')} text={t('school.report.noDataText')} /> : (
                <div className="h-72" role="img" aria-label={t('school.report.topBottom')}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={ranked} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} />
                      <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v) => `${v}%`} />
                      <Bar dataKey="avg" name={t('school.report.average')} radius={[4, 4, 0, 0]}>
                        {ranked.map((p, i) => <Cell key={i} fill={p.avg >= 50 ? '#0f766e' : '#dc2626'} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
            <section>
              <h2 className="mb-2 text-base font-semibold">{t('school.report.perStudent')}</h2>
              {perf.length ? <Table columns={columns} rows={perf.map((p, i) => ({ ...p, _id: i }))} /> : <EmptyState title={t('school.report.noData')} text={t('school.report.noDataText')} />}
            </section>
          </>
        )}
      </DataState>
    </div>
  );
}
