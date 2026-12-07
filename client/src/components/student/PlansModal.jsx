import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useI18n } from '../../i18n';
import { useMutation } from '../../hooks/useMutation';
import { Badge, Button, Checkbox, ConfirmDialog, Input, Modal, Select, Textarea } from '../ui';
import { formatDate, toDateInput } from '../../utils/format';

function PlanForm({ plan, subjects, onCancel, onSaved }) {
  const { t } = useI18n();
  const { run, loading, fieldErrors } = useMutation();
  const [f, setF] = useState(plan ? {
    title: plan.title, type: plan.type || 'weekly', startDate: toDateInput(plan.startDate), endDate: toDateInput(plan.endDate),
    subjects: (plan.subjects || []).map((s) => s._id || s), goals: (plan.goals || []).join('\n'),
  } : { title: '', type: 'weekly', startDate: toDateInput(new Date()), endDate: '', subjects: [], goals: '' });
  const [errors, setErrors] = useState({});
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const toggle = (id) => setF((s) => ({ ...s, subjects: s.subjects.includes(id) ? s.subjects.filter((x) => x !== id) : [...s.subjects, id] }));

  const submit = async (ev) => {
    ev.preventDefault();
    const e = {};
    const goals = f.goals.split('\n').map((g) => g.trim()).filter(Boolean);
    if (f.title.trim().length < 2) e.title = t('student.planner.err.title');
    if (!f.startDate) e.startDate = t('student.planner.err.due');
    if (!f.endDate) e.endDate = t('student.planner.err.due');
    else if (f.startDate && f.endDate < f.startDate) e.endDate = t('student.planner.err.endBeforeStart');
    if (goals.length > 20 || goals.some((g) => g.length > 300)) e.goals = t('student.planner.err.goals');
    setErrors(e);
    if (Object.keys(e).length) return;
    const body = { title: f.title.trim(), type: f.type, startDate: new Date(f.startDate).toISOString(), endDate: new Date(f.endDate).toISOString(), subjects: f.subjects, goals };
    const res = await run((api) => (plan ? api.patch(`/planner/plans/${plan._id}`, body) : api.post('/planner/plans', body)), { success: t('student.planner.planSaved') });
    if (res) onSaved();
  };
  const err = (k) => errors[k] || fieldErrors[k];

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Input label={t('label.title')} required maxLength={150} value={f.title} onChange={set('title')} error={err('title')} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Select label={t('label.type')} value={f.type} onChange={set('type')} options={['daily', 'weekly', 'monthly'].map((p) => ({ value: p, label: t(`student.planner.planType.${p}`) }))} />
        <Input type="date" label={t('student.planner.start')} required value={f.startDate} onChange={set('startDate')} error={err('startDate')} />
        <Input type="date" label={t('student.planner.end')} required value={f.endDate} onChange={set('endDate')} error={err('endDate')} />
      </div>
      <fieldset>
        <legend className="label">{t('student.planner.planSubjects')}</legend>
        <div className="grid max-h-40 gap-2 overflow-y-auto sm:grid-cols-2">
          {subjects.map((s) => <Checkbox key={s._id} label={s.name} checked={f.subjects.includes(s._id)} onChange={() => toggle(s._id)} />)}
        </div>
      </fieldset>
      <Textarea label={t('student.planner.goals')} hint={t('student.planner.goalsHint')} rows={4} value={f.goals} onChange={set('goals')} error={err('goals')} />
      <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onCancel}>{t('action.cancel')}</Button><Button type="submit" loading={loading}>{t('action.save')}</Button></div>
    </form>
  );
}

/** Manage study plans: list, create, edit, delete. */
export default function PlansModal({ open, onClose, plans, subjects, onChanged }) {
  const { t, lang } = useI18n();
  const { run, loading } = useMutation();
  const [editing, setEditing] = useState(null); // null | 'new' | plan
  const [toDelete, setToDelete] = useState(null);

  const close = () => { setEditing(null); onClose(); };
  const remove = async () => {
    const res = await run((api) => api.delete(`/planner/plans/${toDelete._id}`), { success: t('state.deleted') });
    if (res) { setToDelete(null); onChanged(); }
  };

  return (
    <>
      <Modal open={open} onClose={close} size="lg" title={editing ? (editing === 'new' ? t('student.planner.newPlan') : t('student.planner.editPlan')) : t('student.planner.plans')}>
        {editing ? (
          <PlanForm plan={editing === 'new' ? null : editing} subjects={subjects} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); onChanged(); }} />
        ) : (
          <div>
            <Button size="sm" className="mb-4" onClick={() => setEditing('new')}><Plus className="h-4 w-4" aria-hidden="true" />{t('student.planner.newPlan')}</Button>
            {plans.length === 0 ? <p className="text-sm text-slate-500">{t('student.planner.noPlans')}</p> : (
              <ul className="space-y-3">
                {plans.map((p) => (
                  <li key={p._id} className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">{p.title} <Badge tone="teal">{t(`student.planner.planType.${p.type || 'weekly'}`)}</Badge></p>
                      <p className="text-xs text-slate-500">{formatDate(p.startDate, lang)} – {formatDate(p.endDate, lang)}{p.subjects?.length ? ` · ${p.subjects.map((s) => s.name).join(', ')}` : ''}</p>
                      {p.goals?.length > 0 && <ul className="mt-1 list-disc pl-5 text-xs text-slate-600">{p.goals.map((g, i) => <li key={i}>{g}</li>)}</ul>}
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setEditing(p)} aria-label={`${t('action.edit')}: ${p.title}`}><Pencil className="h-4 w-4" /></Button>
                      <Button size="sm" variant="ghost" onClick={() => setToDelete(p)} aria-label={`${t('action.delete')}: ${p.title}`}><Trash2 className="h-4 w-4 text-red-600" /></Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Modal>
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} loading={loading} title={t('student.planner.deletePlan')} message={t('student.planner.deletePlanText')} confirmLabel={t('action.delete')} />
    </>
  );
}
