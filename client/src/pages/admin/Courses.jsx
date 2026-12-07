import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ExternalLink, Pencil, Plus } from 'lucide-react';
import { useT } from '../../i18n';
import { useFetch, useDebounced } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { useAuth } from '../../contexts/AuthContext';
import { CourseFormModal } from '../../components/teacher/forms';
import { Button, ConfirmDialog, DataState, PageHeader, Pagination, SearchInput, Select, StatusBadge, Table } from '../../components/ui';

const STATUSES = ['draft', 'published', 'archived'];

export default function Courses() {
  const t = useT();
  const { user } = useAuth();
  const isAdmin = ['admin', 'super_admin'].includes(user?.role);
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const { data, meta, loading, error, reload } = useFetch('/courses/admin/all', { status, q: dq, page });
  const { run, loading: saving } = useMutation();
  const [pending, setPending] = useState(null); // { course, status }
  const [editing, setEditing] = useState(null); // null closed, {} new, course edit

  const apply = async () => {
    const res = await run((api) => api.patch(`/courses/${pending.course._id}`, { status: pending.status }), { success: t('admin.courses.updated') });
    if (res) { setPending(null); reload(); }
  };

  const columns = [
    { key: 'title', header: t('label.title'), render: (c) => <div className="min-w-[12rem]"><p className="font-medium text-slate-900">{c.title}</p><p className="text-xs text-slate-500">{c.subject?.name}</p></div> },
    { key: 'teacher', header: t('role.teacher'), render: (c) => <div className="text-xs"><p>{c.teacher?.name}</p><p className="text-slate-500">{c.teacher?.email}</p></div> },
    { key: 'level', header: t('label.level'), render: (c) => <span className="whitespace-nowrap text-sm">{[c.level, c.year].filter(Boolean).join(' · ')}</span> },
    { key: 'status', header: t('label.status'), render: (c) => <StatusBadge status={c.status} label={t(`status.${c.status}`)} /> },
    { key: 'lessonCount', header: t('admin.courses.lessons'), render: (c) => c.lessonCount ?? 0 },
    { key: 'enrolledCount', header: t('admin.courses.enrolled'), render: (c) => c.enrolledCount ?? 0 },
    {
      key: 'a', header: '', render: (c) => (
        <div className="flex flex-wrap gap-2">
          {isAdmin && <Button size="sm" variant="secondary" onClick={() => setEditing(c)}><Pencil className="h-4 w-4" />{t('action.edit')}</Button>}
          <Link className="btn-secondary btn-sm" to={`/courses/${c._id}`}><ExternalLink className="h-4 w-4" />{t('action.view')}</Link>
          {isAdmin && c.status !== 'published' && <Button size="sm" onClick={() => setPending({ course: c, status: 'published' })}>{t('action.publish')}</Button>}
          {isAdmin && c.status !== 'archived' && <Button size="sm" variant="secondary" onClick={() => setPending({ course: c, status: 'archived' })}>{t('action.archive')}</Button>}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader title={t('admin.courses.title')} subtitle={isAdmin ? t('admin.courses.subtitle') : t('admin.courses.readOnly')}
        actions={isAdmin && <Button onClick={() => setEditing({})}><Plus className="h-4 w-4" />{t('teach.courses.new')}</Button>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder={t('admin.courses.search')} />
        <Select aria-label={t('label.status')} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} placeholder={t('label.all')} options={STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))} />
      </div>
      <DataState loading={loading} error={error} onRetry={reload} empty={!data?.length} emptyProps={{ icon: BookOpen, title: t('state.noResults') }}>
        <Table columns={columns} rows={data || []} />
        <Pagination meta={meta} onPage={setPage} />
      </DataState>
      <CourseFormModal open={!!editing} course={editing?._id ? editing : null} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />
      <ConfirmDialog open={!!pending} onClose={() => setPending(null)} onConfirm={apply} loading={saving} danger={pending?.status === 'archived'}
        title={pending?.status === 'published' ? t('action.publish') : t('action.archive')}
        message={pending ? t(pending.status === 'published' ? 'admin.courses.confirmPublish' : 'admin.courses.confirmArchive', { title: pending.course.title }) : ''} />
    </div>
  );
}
