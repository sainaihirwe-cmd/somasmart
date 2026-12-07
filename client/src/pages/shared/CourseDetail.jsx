import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ChevronDown, Circle, ExternalLink, Lock, Settings2 } from 'lucide-react';
import { useT } from '../../i18n';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { useLinks } from '../../components/common';
import { Badge, Button, Card, ConfirmDialog, DataState, ProgressBar } from '../../components/ui';
import { BookmarkButton, Page, TypeIcon, VideoEmbed, safeUrl, useLangLabel, youtubeId } from '../../components/discovery/shared';

function Lesson({ lesson, index, hasAccess, done, canComplete, onToggle, toggling, resourceHref }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const video = safeUrl(lesson.videoUrl);
  const panelId = `lesson-${lesson._id}`;
  return (
    <li className="rounded-xl border border-slate-200 bg-white">
      <button type="button" className="flex w-full items-center gap-3 px-4 py-3 text-left" aria-expanded={hasAccess ? open : undefined} aria-controls={panelId} onClick={() => hasAccess && setOpen((o) => !o)} disabled={!hasAccess}>
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{index + 1}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-slate-900">{lesson.title}</span>
          {lesson.topic && <span className="block text-xs text-slate-500">{lesson.topic}</span>}
        </span>
        {hasAccess ? <>{done && <CheckCircle2 className="h-5 w-5 text-emerald-500" aria-label={t('disc.course.completed')} />}<ChevronDown className={`h-5 w-5 text-slate-400 transition ${open ? 'rotate-180' : ''}`} aria-hidden="true" /></> : <Lock className="h-4 w-4 text-slate-300" aria-label={t('disc.course.locked')} />}
      </button>
      {hasAccess && open && (
        <div id={panelId} className="space-y-4 border-t border-slate-100 px-4 py-4">
          {lesson.objectives?.length > 0 && (
            <div><h4 className="mb-1 text-sm font-semibold">{t('disc.course.objectives')}</h4><ul className="list-disc space-y-0.5 pl-5 text-sm text-slate-600">{lesson.objectives.map((o, i) => <li key={i}>{o}</li>)}</ul></div>
          )}
          {lesson.content && <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{lesson.content}</div>}
          {video && (youtubeId(video) ? <VideoEmbed url={video} title={lesson.title} /> : <a href={video} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm"><ExternalLink className="h-4 w-4" aria-hidden="true" />{t('disc.course.watchVideo')}</a>)}
          {lesson.resources?.length > 0 && (
            <div>
              <h4 className="mb-1 text-sm font-semibold">{t('disc.course.resources')}</h4>
              <ul className="space-y-1">{lesson.resources.map((r) => <li key={r._id}><Link to={resourceHref(r._id)} className="inline-flex items-center gap-2 text-sm text-brand-700 hover:underline"><TypeIcon type={r.type} className="h-4 w-4" />{r.title}</Link></li>)}</ul>
            </div>
          )}
          {canComplete && <Button size="sm" variant={done ? 'secondary' : 'primary'} loading={toggling} onClick={() => onToggle(!done)}>{done ? t('disc.course.markIncomplete') : t('disc.course.markComplete')}</Button>}
        </div>
      )}
    </li>
  );
}

export default function CourseDetail() {
  const { id } = useParams();
  const t = useT();
  const { user } = useAuth();
  const links = useLinks();
  const toast = useToast();
  const langLabel = useLangLabel();
  const { data, loading, error, reload, setData } = useFetch(`/courses/${id}`);
  const enrollM = useMutation();
  const leaveM = useMutation();
  const doneM = useMutation();
  const [leave, setLeave] = useState(false);
  const [busyLesson, setBusyLesson] = useState(null);

  const course = data?.course;
  const enrollment = data?.enrollment;
  const isStudent = user?.role === 'student';
  const active = enrollment && enrollment.status !== 'removed';
  const completed = new Set((enrollment?.completedLessons || []).map(String));

  const enroll = async () => {
    const res = await enrollM.run((api) => api.post(`/courses/${id}/enroll`, {}));
    if (res) { toast.success(res.data.enrollment.status === 'pending' ? t('disc.course.requested') : t('disc.course.enrolledOk')); reload(); }
  };
  const doLeave = async () => {
    const res = await leaveM.run((api) => api.delete(`/courses/${id}/enroll`), { success: t('disc.course.left') });
    if (res) { setLeave(false); reload(); }
  };
  const toggle = async (lessonId, completedFlag) => {
    setBusyLesson(lessonId);
    const res = await doneM.run((api) => api.post(`/courses/${id}/lessons/${lessonId}/complete`, { completed: completedFlag }));
    setBusyLesson(null);
    if (res) setData((d) => ({ ...d, enrollment: { ...d.enrollment, ...res.data.enrollment } }));
  };

  return (
    <Page>
      <Link to={links.courses} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('disc.course.back')}</Link>
      <DataState loading={loading} error={error} onRetry={reload}>
        {course && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-5 lg:col-span-2">
              <Card>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5"><Badge tone="teal">{course.subject?.name}</Badge><Badge>{course.level}{course.year ? ` · ${course.year}` : ''}</Badge><Badge tone="blue">{t('disc.res.originalLang', { lang: langLabel(course.language) })}</Badge>{course.status !== 'published' && <Badge tone="amber">{t(`status.${course.status}`)}</Badge>}</div>
                  <BookmarkButton size="md" targetType="course" target={course._id} value={data.bookmarked} onChange={(v) => setData((d) => ({ ...d, bookmarked: v }))} />
                </div>
                <h1 className="mt-3 text-2xl font-bold text-slate-900">{course.title}</h1>
                <p className="mt-1 text-sm text-slate-500">{course.teacher?.name ? t('disc.course.by', { name: course.teacher.name }) : ''}</p>
                {course.description && <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{course.description}</p>}
                {course.objectives?.length > 0 && (
                  <div className="mt-4"><h2 className="mb-1 text-sm font-semibold">{t('disc.course.objectives')}</h2><ul className="list-disc space-y-0.5 pl-5 text-sm text-slate-600">{course.objectives.map((o, i) => <li key={i}>{o}</li>)}</ul></div>
                )}
              </Card>
              <section aria-labelledby="lessons-h">
                <h2 id="lessons-h" className="mb-3 text-lg font-semibold">{t('disc.course.lessonList', { count: data.lessons.length })}</h2>
                {!data.hasAccess && data.lessons.length > 0 && <p className="mb-3 text-sm text-slate-500">{t('disc.course.enrollToRead')}</p>}
                {data.lessons.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">{t('disc.course.noLessons')}</p> : (
                  <ul className="space-y-2">
                    {data.lessons.map((l, i) => (
                      <Lesson key={l._id} lesson={l} index={i} hasAccess={data.hasAccess} done={completed.has(String(l._id))}
                        canComplete={isStudent && enrollment && ['active', 'completed'].includes(enrollment.status)} toggling={busyLesson === l._id}
                        onToggle={(v) => toggle(l._id, v)} resourceHref={(rid) => `${links.library}/${rid}`} />
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <aside>
              <Card className="space-y-3">
                {data.canManage && <Link to={`/app/teaching/courses/${course._id}`} className="btn-primary w-full"><Settings2 className="h-4 w-4" aria-hidden="true" />{t('disc.course.manage')}</Link>}
                {isStudent && !active && (
                  <>
                    <p className="text-sm text-slate-600">{course.enrollment === 'approval' ? t('disc.course.approvalNote') : t('disc.course.openNote')}</p>
                    <Button className="w-full" loading={enrollM.loading} disabled={course.status !== 'published'} onClick={enroll}>{t('disc.course.enroll')}</Button>
                  </>
                )}
                {isStudent && enrollment?.status === 'pending' && (
                  <div className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900"><Badge tone="amber">{t('disc.course.pending')}</Badge><p className="mt-2">{t('disc.course.pendingNote')}</p></div>
                )}
                {isStudent && enrollment && ['active', 'completed'].includes(enrollment.status) && (
                  <div><p className="mb-1 text-sm font-medium">{t('label.progress')}</p><ProgressBar value={enrollment.progress || 0} tone={enrollment.status === 'completed' ? 'green' : 'teal'} label={t('label.progress')} /></div>
                )}
                {isStudent && active && <Button className="w-full" variant="secondary" onClick={() => setLeave(true)}>{t('disc.course.leave')}</Button>}
                {!user && (
                  <>
                    <p className="text-sm text-slate-600">{t('disc.course.guest')}</p>
                    <div className="flex gap-2"><Link to="/login" state={{ from: `/courses/${course._id}` }} className="btn-primary">{t('nav.login')}</Link><Link to="/register" className="btn-secondary">{t('nav.register')}</Link></div>
                  </>
                )}
                {user && !isStudent && !data.canManage && <p className="text-sm text-slate-500">{t('disc.course.studentsOnly')}</p>}
                <p className="border-t border-slate-100 pt-3 text-xs text-slate-500">{t('disc.course.lessons', { count: course.lessonCount || 0 })} · {t('disc.course.enrolled', { count: course.enrolledCount || 0 })}</p>
              </Card>
            </aside>
          </div>
        )}
      </DataState>
      <ConfirmDialog open={leave} onClose={() => setLeave(false)} onConfirm={doLeave} loading={leaveM.loading}
        title={t('disc.course.leaveTitle')} message={t('disc.course.leaveMsg')} confirmLabel={t('disc.course.leave')} />
    </Page>
  );
}
