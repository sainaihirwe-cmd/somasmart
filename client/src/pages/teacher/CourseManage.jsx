import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, BarChart3, Check, ExternalLink, Pencil, Plus, Trash2, UserMinus, Users } from 'lucide-react';
import { useT } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { api } from '../../services/api';
import { Badge, Button, Card, Checkbox, ConfirmDialog, DataState, EmptyState, Input, Modal, PageHeader, PageLoader, ErrorState, ProgressBar, StatusBadge, Table, Tabs, Textarea } from '../../components/ui';
import { CourseForm, StringListEditor } from '../../components/teacher/forms';

const isHttp = (u) => /^https?:\/\/\S+$/i.test(u);

function LessonModal({ open, courseId, lesson, nextOrder, onClose, onSaved }) {
  const t = useT();
  const { run, loading, fieldErrors } = useMutation();
  const [f, setF] = useState(() => ({
    title: lesson?.title || '', topic: lesson?.topic || '', order: lesson?.order ?? nextOrder, objectives: lesson?.objectives || [],
    content: lesson?.content || '', videoUrl: lesson?.videoUrl || '', isPublished: lesson?.isPublished ?? true,
  }));
  const [errors, setErrors] = useState({});
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const err = (k) => errors[k] || fieldErrors[k];
  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.title.trim().length < 2) er.title = t('teach.val.title2');
    if (f.videoUrl.trim() && !isHttp(f.videoUrl.trim())) er.videoUrl = t('teach.val.url');
    if (!(Number(f.order) >= 0)) er.order = t('teach.val.order');
    setErrors(er);
    if (Object.keys(er).length) return;
    const body = { title: f.title.trim(), topic: f.topic.trim(), order: Number(f.order), objectives: f.objectives, content: f.content, videoUrl: f.videoUrl.trim(), isPublished: f.isPublished };
    const res = await run(() => (lesson ? api.patch(`/courses/${courseId}/lessons/${lesson._id}`, body) : api.post(`/courses/${courseId}/lessons`, body)), { success: t('state.saved') });
    if (res) onSaved();
  };
  return (
    <Modal open={open} onClose={onClose} size="lg" title={lesson ? t('teach.lesson.edit') : t('teach.lesson.new')}
      footer={<><Button variant="secondary" onClick={onClose}>{t('action.cancel')}</Button><Button type="submit" form="lesson-form" loading={loading}>{t('action.save')}</Button></>}>
      <form id="lesson-form" onSubmit={submit} noValidate className="space-y-4">
        <Input label={t('label.title')} required value={f.title} maxLength={150} onChange={(e) => set('title', e.target.value)} error={err('title')} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Input className="sm:col-span-2" label={t('label.topic')} value={f.topic} maxLength={150} onChange={(e) => set('topic', e.target.value)} error={err('topic')} />
          <Input label={t('teach.lesson.order')} type="number" min="0" value={f.order} onChange={(e) => set('order', e.target.value)} error={err('order')} />
        </div>
        <StringListEditor label={t('teach.objectives')} items={f.objectives} onChange={(v) => set('objectives', v)} placeholder={t('teach.objectivePlaceholder')} error={err('objectives')} />
        <Textarea label={t('teach.lesson.content')} rows={8} value={f.content} maxLength={50000} onChange={(e) => set('content', e.target.value)} hint={t('teach.lesson.contentHint')} error={err('content')} />
        <Input label={t('teach.lesson.videoUrl')} type="url" placeholder="https://" value={f.videoUrl} onChange={(e) => set('videoUrl', e.target.value)} error={err('videoUrl')} />
        <Checkbox label={t('teach.lesson.published')} checked={f.isPublished} onChange={(e) => set('isPublished', e.target.checked)} />
      </form>
    </Modal>
  );
}

function LessonsTab({ courseId, lessons, reload }) {
  const t = useT();
  const { run, loading } = useMutation();
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const sorted = [...lessons].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const move = async (i, dir) => {
    const a = sorted[i]; const b = sorted[i + dir];
    if (!a || !b) return;
    const ok1 = await run(() => api.patch(`/courses/${courseId}/lessons/${a._id}`, { order: i + dir }), { silent: false });
    if (!ok1) return;
    await run(() => api.patch(`/courses/${courseId}/lessons/${b._id}`, { order: i }));
    reload();
  };
  const remove = async () => {
    const res = await run(() => api.delete(`/courses/${courseId}/lessons/${deleting._id}`), { success: t('state.deleted') });
    if (res) { setDeleting(null); reload(); }
  };

  return (
    <div>
      <div className="mb-4 flex justify-end"><Button onClick={() => setEditing({})}><Plus className="h-4 w-4" />{t('teach.lesson.new')}</Button></div>
      {sorted.length === 0 ? (
        <EmptyState title={t('teach.lesson.emptyTitle')} text={t('teach.lesson.emptyText')} action={<Button onClick={() => setEditing({})}><Plus className="h-4 w-4" />{t('teach.lesson.new')}</Button>} />
      ) : (
        <ol className="space-y-2">
          {sorted.map((l, i) => (
            <li key={l._id}>
              <Card className="flex flex-wrap items-center gap-3 !p-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-900">{l.title}</p>
                  <p className="truncate text-xs text-slate-500">{l.topic || t('teach.lesson.noTopic')}</p>
                </div>
                {!l.isPublished && <Badge tone="amber">{t('teach.lesson.hidden')}</Badge>}
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" disabled={i === 0 || loading} onClick={() => move(i, -1)} aria-label={t('teach.lesson.moveUp')}><ArrowUp className="h-4 w-4" /></Button>
                  <Button size="sm" variant="ghost" disabled={i === sorted.length - 1 || loading} onClick={() => move(i, 1)} aria-label={t('teach.lesson.moveDown')}><ArrowDown className="h-4 w-4" /></Button>
                  <Button size="sm" variant="secondary" onClick={() => setEditing(l)}><Pencil className="h-3.5 w-3.5" />{t('action.edit')}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setDeleting(l)} aria-label={t('action.delete')}><Trash2 className="h-4 w-4 text-red-600" /></Button>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      )}
      {editing && <LessonModal open courseId={courseId} lesson={editing._id ? editing : null} nextOrder={sorted.length} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={remove} loading={loading} title={t('teach.lesson.deleteTitle')} message={t('teach.lesson.deleteMsg', { title: deleting?.title || '' })} confirmLabel={t('action.delete')} />
    </div>
  );
}

function StudentsTab({ courseId }) {
  const t = useT();
  const { data, loading, error, reload } = useFetch(`/courses/${courseId}/enrollments`);
  const { run, loading: busy } = useMutation();
  const [removing, setRemoving] = useState(null);
  const setStatus = async (e, status, msg) => {
    const res = await run(() => api.patch(`/courses/${courseId}/enrollments/${e._id}`, { status }), { success: msg });
    if (res) { setRemoving(null); reload(); }
  };
  const columns = [
    { key: 'name', header: t('label.name'), render: (r) => <div><p className="font-medium text-slate-900">{r.student?.name}</p><p className="text-xs text-slate-500">{r.student?.email}</p></div> },
    { key: 'lvl', header: t('label.level'), render: (r) => [r.student?.level, r.student?.year].filter(Boolean).join(' ') || '—' },
    { key: 'status', header: t('label.status'), render: (r) => <StatusBadge status={r.status} label={t(`status.${r.status}`)} /> },
    { key: 'progress', header: t('label.progress'), className: 'min-w-[8rem]', render: (r) => <ProgressBar value={r.progress || 0} label={t('label.progress')} /> },
    { key: 'actions', header: '', render: (r) => (
      <div className="flex flex-wrap justify-end gap-1">
        {r.status === 'pending' && <Button size="sm" loading={busy} onClick={() => setStatus(r, 'active', t('teach.students.approved'))}><Check className="h-3.5 w-3.5" />{t('action.approve')}</Button>}
        {r.student?._id && <Link className="btn-secondary btn-sm" to={`/app/teaching/students?student=${r.student._id}`}><BarChart3 className="h-3.5 w-3.5" />{t('teach.students.analytics')}</Link>}
        <Button size="sm" variant="ghost" onClick={() => setRemoving(r)} aria-label={t('action.remove')}><UserMinus className="h-4 w-4 text-red-600" /></Button>
      </div>
    ) },
  ];
  return (
    <DataState loading={loading && !data} error={error} onRetry={reload} empty={!data?.length} emptyProps={{ icon: Users, title: t('teach.students.emptyTitle'), text: t('teach.students.emptyText') }}>
      <Table columns={columns} rows={data || []} />
      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} loading={busy} onConfirm={() => setStatus(removing, 'removed', t('teach.students.removed'))}
        title={t('teach.students.removeTitle')} message={t('teach.students.removeMsg', { name: removing?.student?.name || '' })} confirmLabel={t('action.remove')} />
    </DataState>
  );
}

export default function CourseManage() {
  const t = useT();
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(`/courses/${id}`);
  const [tab, setTab] = useState('lessons');
  const { run, loading: busy } = useMutation();

  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;
  const { course, lessons = [], canManage } = data;

  const toggle = async () => {
    const status = course.status === 'published' ? 'draft' : 'published';
    const res = await run(() => api.patch(`/courses/${id}`, { status }), { success: t(status === 'published' ? 'teach.course.nowPublished' : 'teach.course.nowDraft') });
    if (res) reload();
  };

  return (
    <div>
      <Link to="/app/teaching/courses" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-700"><ArrowLeft className="h-4 w-4" />{t('teach.course.back')}</Link>
      <PageHeader title={course.title} subtitle={[course.subject?.name, course.level, course.year].filter(Boolean).join(' · ')}
        actions={<>
          <StatusBadge status={course.status} label={t(`status.${course.status}`)} />
          <Link to={`/courses/${id}`} className="btn-secondary btn-sm"><ExternalLink className="h-3.5 w-3.5" />{t('teach.course.studentView')}</Link>
          {canManage && course.status !== 'archived' && <Button size="sm" variant={course.status === 'published' ? 'secondary' : 'primary'} loading={busy} onClick={toggle}>{course.status === 'published' ? t('teach.course.unpublish') : t('action.publish')}</Button>}
        </>} />
      {!canManage && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800" role="status">{t('teach.course.readOnly')}</p>}
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'lessons', label: t('teach.tab.lessons'), count: lessons.length },
        { value: 'students', label: t('teach.tab.students'), count: course.enrolledCount },
        { value: 'settings', label: t('teach.tab.settings') },
      ]} />
      {tab === 'lessons' && <LessonsTab courseId={id} lessons={lessons} reload={reload} />}
      {tab === 'students' && <StudentsTab courseId={id} />}
      {tab === 'settings' && canManage && (
        <Card className="max-w-3xl">
          <CourseForm key={course.updatedAt || course._id} course={course} onSaved={reload} />
        </Card>
      )}
    </div>
  );
}
