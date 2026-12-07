import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Users } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, BarChart } from 'recharts';
import { useT, useI18n } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { Badge, Card, DataState, EmptyState, ErrorState, Modal, PageHeader, PageLoader, ProgressBar, SearchInput, Select, StatCard, Table } from '../../components/ui';
import { formatDate, fmtPct } from '../../utils/format';

function TopicList({ title, items, tone }) {
  const t = useT();
  return (
    <div>
      <h4 className="mb-2 text-sm font-semibold text-slate-800">{title}</h4>
      {items?.length ? (
        <ul className="space-y-1.5">{items.map((x) => (
          <li key={x.topic} className="flex items-center justify-between gap-2 text-sm"><span className="min-w-0 truncate">{x.topic}{x.subject ? <span className="text-slate-400"> · {x.subject}</span> : null}</span><Badge tone={tone}>{fmtPct(x.percentage)}</Badge></li>
        ))}</ul>
      ) : <p className="text-sm text-slate-500">{t('teach.students.noTopics')}</p>}
    </div>
  );
}

function StudentPanel({ id, onClose }) {
  const t = useT();
  const { lang } = useI18n();
  const { data, loading, error, reload } = useFetch(`/analytics/student/${id}`);
  const trend = (data?.history || []).map((h) => ({ date: formatDate(h.date, lang), percentage: h.percentage, exam: h.exam }));
  return (
    <Modal open onClose={onClose} size="lg" title={data?.student?.name || t('teach.students.detail')}>
      {loading && !data ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : data && (
        <div className="space-y-6">
          <p className="text-sm text-slate-500">{data.student.email} · {[data.student.level, data.student.year].filter(Boolean).join(' ')}</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard label={t('teach.students.attempts')} value={data.summary.attempts} />
            <StatCard label={t('teach.dash.average')} value={fmtPct(data.summary.average)} tone="blue" />
            <StatCard label={t('teach.dash.passRate')} value={fmtPct(data.summary.passRate)} tone="green" />
          </div>
          {trend.length === 0 ? <EmptyState title={t('teach.students.noHistory')} /> : (
            <>
              <section aria-label={t('teach.students.trend')}>
                <h3 className="mb-2 text-sm font-semibold">{t('teach.students.trend')}</h3>
                <div className="h-56"><ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trend} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis dataKey="date" tick={{ fontSize: 11 }} /><YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => `${v}%`} labelFormatter={(l, p) => `${p?.[0]?.payload?.exam || ''} (${l})`} />
                    <Line type="monotone" dataKey="percentage" stroke="#0f766e" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer></div>
              </section>
              <section aria-label={t('teach.students.subjects')}>
                <h3 className="mb-2 text-sm font-semibold">{t('teach.students.subjects')}</h3>
                <div className="h-48"><ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.subjectAverages} layout="vertical" margin={{ left: 10, right: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" /><XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} /><YAxis type="category" dataKey="subject" width={90} tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => `${v}%`} /><Bar dataKey="average" fill="#0f766e" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer></div>
              </section>
              <div className="grid gap-6 sm:grid-cols-2">
                <TopicList title={t('teach.students.strong')} items={data.strongTopics} tone="green" />
                <TopicList title={t('teach.students.weak')} items={data.weakTopics} tone="red" />
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

export default function TeacherStudents() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const selected = params.get('student');
  const { data, loading, error, reload } = useFetch('/analytics/teacher');
  const [q, setQ] = useState('');
  const [course, setCourse] = useState('');
  const roster = data?.roster || [];
  const courses = useMemo(() => [...new Set(roster.map((r) => r.course).filter(Boolean))], [roster]);
  const rows = useMemo(() => roster.filter((r) => (!course || r.course === course)
    && (!q.trim() || `${r.student.name} ${r.student.email}`.toLowerCase().includes(q.trim().toLowerCase())))
    .map((r) => ({ ...r, _id: `${r.student._id}-${r.course}` })), [roster, q, course]);

  const open = (r) => setParams({ student: r.student._id });
  const close = () => setParams({});
  const columns = [
    { key: 'name', header: t('label.name'), render: (r) => <div><p className="font-medium text-slate-900">{r.student.name}</p><p className="text-xs text-slate-500">{r.student.email}</p></div> },
    { key: 'course', header: t('teach.students.course') },
    { key: 'progress', header: t('label.progress'), className: 'min-w-[8rem]', render: (r) => <ProgressBar value={r.progress || 0} label={t('label.progress')} /> },
    { key: 'average', header: t('teach.dash.average'), render: (r) => fmtPct(r.average) },
    { key: 'attempts', header: t('teach.students.attempts') },
    { key: 'view', header: '', render: (r) => <button className="btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); open(r); }}>{t('action.view')}</button> },
  ];

  return (
    <div>
      <PageHeader title={t('teach.students.title')} subtitle={t('teach.students.subtitle')} />
      <p className="mb-4 rounded-lg bg-slate-100 p-3 text-sm text-slate-600">{t('teach.students.privacy')}</p>
      <DataState loading={loading && !data} error={error} onRetry={reload} empty={!roster.length} emptyProps={{ icon: Users, title: t('teach.students.emptyTitle'), text: t('teach.students.emptyText') }}>
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <SearchInput className="sm:col-span-2" value={q} onChange={setQ} placeholder={t('teach.students.search')} />
          <Select aria-label={t('teach.students.course')} value={course} onChange={(e) => setCourse(e.target.value)} placeholder={t('teach.students.allCourses')} options={courses} />
        </div>
        {rows.length === 0 ? <EmptyState title={t('state.noResults')} /> : <Table columns={columns} rows={rows} onRowClick={open} />}
      </DataState>
      {selected && <StudentPanel key={selected} id={selected} onClose={close} />}
    </div>
  );
}
