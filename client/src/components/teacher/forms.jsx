import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useT } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { useConfig } from '../../contexts/ConfigContext';
import { useAuth } from '../../contexts/AuthContext';
import { Button, Field, Input, Select, Textarea, Modal, Checkbox } from '../ui';
import { useMutation } from '../../hooks/useMutation';
import { api } from '../../services/api';

/** Subjects offered at a level (refetches when the level changes). */
export function useSubjects(level) {
  const { data, loading, error } = useFetch('/subjects', { level }, { enabled: !!level });
  return { subjects: level ? data || [] : [], loading: !!level && loading, error };
}

/** Editable list of short strings (objectives, goals). */
export function StringListEditor({ label, items, onChange, max = 20, placeholder, error }) {
  const t = useT();
  const [draft, setDraft] = useState('');
  const add = () => {
    const v = draft.trim();
    if (!v || items.length >= max) return;
    onChange([...items, v.slice(0, 300)]);
    setDraft('');
  };
  return (
    <Field label={label} error={error}>
      {(a) => (
        <div>
          {items.length > 0 && (
            <ul className="mb-2 space-y-1">
              {items.map((it, i) => (
                <li key={`${it}-${i}`} className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-sm">
                  <span className="min-w-0 break-words">{it}</span>
                  <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={t('action.remove')} className="shrink-0 text-slate-400 hover:text-red-600"><X className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
            <input {...a} className="input" value={draft} placeholder={placeholder} maxLength={300}
              onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
            <Button type="button" variant="secondary" onClick={add} disabled={!draft.trim() || items.length >= max}><Plus className="h-4 w-4" />{t('action.add')}</Button>
          </div>
        </div>
      )}
    </Field>
  );
}

const idOf = (v) => (v && typeof v === 'object' ? v._id : v) || '';

/** Create / edit a course (used by the teacher course list and the course Settings tab). */
export function CourseForm({ course, onSaved, onCancel, formId = 'course-form', hideActions, onBusy }) {
  const t = useT();
  const { config } = useConfig();
  const { run, loading, fieldErrors } = useMutation();
  const [f, setF] = useState(() => ({
    title: course?.title || '', description: course?.description || '', subject: idOf(course?.subject), level: course?.level || config.levels[0],
    year: course?.year || '', combination: idOf(course?.combination), language: course?.language || 'en', objectives: course?.objectives || [],
    enrollment: course?.enrollment || 'open', status: course?.status || 'draft', teacher: idOf(course?.teacher),
  }));
  const isAdmin = ['admin', 'super_admin'].includes(useAuth().user?.role);
  const { data: teachers } = useFetch(isAdmin ? '/users' : null, { role: 'teacher', active: 'true', limit: 100 }, { enabled: isAdmin });
  const [errors, setErrors] = useState({});
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const { subjects, loading: subLoading } = useSubjects(f.level);
  const { data: combos } = useFetch('/combinations', { level: f.level });
  const years = config.years?.[f.level] || [];
  const err = (k) => errors[k] || fieldErrors[k];

  const changeLevel = (level) => setF((s) => ({ ...s, level, year: '', subject: '', combination: '' }));

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.title.trim().length < 3) er.title = t('teach.val.title3');
    if (!f.subject) er.subject = t('teach.val.subject');
    if (isAdmin && !f.teacher) er.teacher = t('teach.val.teacher');
    setErrors(er);
    if (Object.keys(er).length) return;
    const body = {
      ...(isAdmin ? { teacher: f.teacher } : {}), title: f.title.trim(), description: f.description.trim(), subject: f.subject, level: f.level, language: f.language,
      objectives: f.objectives, enrollment: f.enrollment, status: f.status,
      ...(f.year ? { year: f.year } : {}), combination: f.combination || '',
    };
    onBusy?.(true);
    const res = await run(() => (course ? api.patch(`/courses/${course._id}`, body) : api.post('/courses', body)), { success: t('state.saved') });
    onBusy?.(false);
    if (res) onSaved?.(res.data?.course);
  };

  return (
    <form id={formId} onSubmit={submit} noValidate className="space-y-4">
      <Input label={t('label.title')} required value={f.title} maxLength={150} onChange={(e) => set('title', e.target.value)} error={err('title')} />
      <Textarea label={t('label.description')} value={f.description} maxLength={4000} onChange={(e) => set('description', e.target.value)} error={err('description')} />
      {isAdmin && <Select label={t('teach.assignedTeacher')} required value={f.teacher} onChange={(e) => set('teacher', e.target.value)} placeholder={t('teach.selectTeacher')} error={err('teacher')}
        options={(teachers || []).map((u) => ({ value: u._id, label: `${u.name} (${u.email})` }))} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label={t('label.level')} required value={f.level} onChange={(e) => changeLevel(e.target.value)} options={config.levels} error={err('level')} />
        <Select label={t('label.year')} value={f.year} onChange={(e) => set('year', e.target.value)} placeholder={t('label.optional')} options={years} error={err('year')} />
        <Select label={t('label.subject')} required value={f.subject} onChange={(e) => set('subject', e.target.value)} placeholder={subLoading ? t('state.loading') : t('teach.selectSubject')}
          options={subjects.map((s) => ({ value: s._id, label: s.name }))} error={err('subject')} hint={!subLoading && subjects.length === 0 ? t('teach.noSubjectsForLevel', { level: f.level }) : undefined} />
        <Select label={t('teach.combination')} value={f.combination} onChange={(e) => set('combination', e.target.value)} placeholder={t('label.optional')}
          options={(combos || []).map((c) => ({ value: c._id, label: `${c.code} – ${c.name}` }))} error={err('combination')} />
        <Select label={t('label.language')} value={f.language} onChange={(e) => set('language', e.target.value)} options={config.languages.map((l) => ({ value: l, label: t(`teach.lang.${l}`) }))} error={err('language')} />
        <Select label={t('teach.enrollmentPolicy')} value={f.enrollment} onChange={(e) => set('enrollment', e.target.value)}
          options={[{ value: 'open', label: t('teach.enrollment.open') }, { value: 'approval', label: t('teach.enrollment.approval') }]} error={err('enrollment')} />
      </div>
      <StringListEditor label={t('teach.objectives')} items={f.objectives} onChange={(v) => set('objectives', v)} placeholder={t('teach.objectivePlaceholder')} error={err('objectives')} />
      <Select label={t('label.status')} value={f.status} onChange={(e) => set('status', e.target.value)} error={err('status')}
        options={['draft', 'published', 'archived'].map((s) => ({ value: s, label: t(`status.${s}`) }))} hint={t('teach.statusHint')} />
      {!hideActions && (
        <div className="flex justify-end gap-2 pt-2">
          {onCancel && <Button type="button" variant="secondary" onClick={onCancel}>{t('action.cancel')}</Button>}
          <Button type="submit" loading={loading}>{t('action.save')}</Button>
        </div>
      )}
    </form>
  );
}

export function CourseFormModal({ open, course, onClose, onSaved }) {
  const t = useT();
  return (
    <Modal open={open} onClose={onClose} size="lg" title={course ? t('teach.courses.edit') : t('teach.courses.new')}>
      {open && <CourseForm key={course?._id || 'new'} course={course} onSaved={onSaved} onCancel={onClose} />}
    </Modal>
  );
}

export { Checkbox };
