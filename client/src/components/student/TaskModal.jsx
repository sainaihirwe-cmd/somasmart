import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n';
import { useMutation } from '../../hooks/useMutation';
import { Button, Checkbox, Input, Modal, Select, Textarea } from '../ui';
import { toLocalInput } from '../../utils/format';

/** Create / edit a study task. `task` null => new (uses `defaultDate`). */
export default function TaskModal({ open, onClose, onSaved, task, defaultDate, subjects, plans }) {
  const { t } = useI18n();
  const { run, loading, fieldErrors } = useMutation();
  const [f, setF] = useState({});
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setF(task ? {
      title: task.title, description: task.description || '', dueDate: toLocalInput(task.dueDate), durationMinutes: task.durationMinutes || '',
      priority: task.priority || 'medium', subject: task.subject?._id || task.subject || '', plan: task.plan || '', remind: !!task.remind,
    } : {
      title: '', description: '', dueDate: toLocalInput(defaultDate || new Date()), durationMinutes: '', priority: 'medium', subject: '', plan: '', remind: false,
    });
  }, [open, task, defaultDate]);

  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const validate = () => {
    const e = {};
    if (f.title.trim().length < 2) e.title = t('student.planner.err.title');
    if (!f.dueDate || Number.isNaN(new Date(f.dueDate).getTime())) e.dueDate = t('student.planner.err.due');
    if (f.description.length > 1000) e.description = t('student.planner.err.desc');
    if (f.durationMinutes !== '' && (Number(f.durationMinutes) < 5 || Number(f.durationMinutes) > 720)) e.durationMinutes = t('student.planner.err.duration');
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    const body = {
      title: f.title.trim(), description: f.description.trim(), dueDate: new Date(f.dueDate).toISOString(), priority: f.priority, remind: f.remind,
      ...(f.durationMinutes !== '' ? { durationMinutes: Number(f.durationMinutes) } : {}),
      ...(f.subject ? { subject: f.subject } : {}), ...(f.plan ? { plan: f.plan } : {}),
    };
    const res = await run((api) => (task ? api.patch(`/planner/tasks/${task._id}`, body) : api.post('/planner/tasks', body)), { success: t('student.planner.taskSaved') });
    if (res) { onSaved(); onClose(); }
  };

  const err = (k) => errors[k] || fieldErrors[k];
  return (
    <Modal open={open} onClose={onClose} title={task ? t('student.planner.editTask') : t('student.planner.newTask')}
      footer={<><Button variant="secondary" onClick={onClose}>{t('action.cancel')}</Button><Button type="submit" form="task-form" loading={loading}>{t('action.save')}</Button></>}>
      <form id="task-form" onSubmit={submit} className="space-y-4" noValidate>
        <Input label={t('label.title')} required maxLength={200} value={f.title || ''} onChange={set('title')} error={err('title')} />
        <Textarea label={t('label.description')} rows={3} maxLength={1000} value={f.description || ''} onChange={set('description')} error={err('description')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input type="datetime-local" label={t('label.dueDate')} required value={f.dueDate || ''} onChange={set('dueDate')} error={err('dueDate')} />
          <Input type="number" min={5} max={720} label={t('student.planner.duration')} value={f.durationMinutes ?? ''} onChange={set('durationMinutes')} error={err('durationMinutes')} />
          <Select label={t('label.priority')} value={f.priority || 'medium'} onChange={set('priority')} options={['low', 'medium', 'high'].map((p) => ({ value: p, label: t(`student.planner.priority.${p}`) }))} />
          <Select label={t('label.subject')} value={f.subject || ''} onChange={set('subject')} placeholder={t('student.planner.none')} options={subjects.map((s) => ({ value: s._id, label: s.name }))} />
        </div>
        {plans.length > 0 && <Select label={t('student.planner.plan')} value={f.plan || ''} onChange={set('plan')} placeholder={t('student.planner.none')} options={plans.map((p) => ({ value: p._id, label: p.title }))} />}
        <Checkbox label={t('student.planner.remind')} checked={!!f.remind} onChange={set('remind')} />
      </form>
    </Modal>
  );
}
