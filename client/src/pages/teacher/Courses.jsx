import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Users, Layers, Pencil } from 'lucide-react';
import { useT } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { Button, Card, DataState, PageHeader, Pagination, StatusBadge } from '../../components/ui';
import { CourseFormModal } from '../../components/teacher/forms';

export default function TeacherCourses() {
  const t = useT();
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useFetch('/courses', { mine: 'true', page, limit: 12 });
  const [editing, setEditing] = useState(null);

  return (
    <div>
      <PageHeader title={t('teach.courses.title')} subtitle={t('teach.courses.assignedNote')} />
      <DataState loading={loading && !data} error={error} onRetry={reload} empty={!data?.length}
        emptyProps={{ icon: BookOpen, title: t('teach.courses.emptyTitle'), text: t('teach.courses.emptyText') }}>
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {(data || []).map((c) => (
            <li key={c._id}>
              <Card className="flex h-full flex-col">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="min-w-0 break-words text-base font-semibold text-slate-900">{c.title}</h2>
                  <StatusBadge status={c.status} label={t(`status.${c.status}`)} />
                </div>
                <p className="mt-1 text-sm text-slate-500">{[c.subject?.name, c.level, c.year].filter(Boolean).join(' · ')}</p>
                <div className="mt-3 flex gap-4 text-sm text-slate-600">
                  <span className="inline-flex items-center gap-1"><Users className="h-4 w-4" aria-hidden="true" />{t('teach.courses.students', { count: c.enrolledCount ?? 0 })}</span>
                  <span className="inline-flex items-center gap-1"><Layers className="h-4 w-4" aria-hidden="true" />{t('teach.courses.lessons', { count: c.lessonCount ?? 0 })}</span>
                </div>
                <div className="mt-auto flex flex-wrap gap-2 pt-4">
                  <Link to={`/app/teaching/courses/${c._id}`} className="btn-primary btn-sm">{t('teach.courses.manage')}</Link>
                  <Button size="sm" variant="secondary" onClick={() => setEditing(c)}><Pencil className="h-3.5 w-3.5" />{t('action.edit')}</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
        <Pagination meta={meta} onPage={setPage} />
      </DataState>
      <CourseFormModal open={!!editing} course={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />
    </div>
  );
}
