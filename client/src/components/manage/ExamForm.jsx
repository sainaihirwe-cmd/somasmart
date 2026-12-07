import { useState } from 'react';
import { useT } from '../../i18n';
import { useConfig } from '../../contexts/ConfigContext';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { api } from '../../services/api';
import { Button, Checkbox, Input, Select, Textarea } from '../ui';
import { useSubjects } from '../teacher/forms';
import { toLocalInput } from '../../utils/format';

const idOf = (v) => (v && typeof v === 'object' ? v._id : v) || '';

/** Create (no `exam`) or edit an exam. Calls onSaved(exam). */
export default function ExamForm({ exam, onSaved, onCancel, formId = 'exam-form', hideActions }) {
  const t = useT();
  const { config } = useConfig();
  const { run, loading, fieldErrors } = useMutation();
  const { data: courses } = useFetch('/courses', { mine: 'true', limit: 100 });
  const [f, setF] = useState(() => ({
    kind: exam?.kind || 'exam', title: exam?.title || '', instructions: exam?.instructions || '', subject: idOf(exam?.subject), level: exam?.level || config.levels[0], year: exam?.year || '',
    language: exam?.language || 'en', course: idOf(exam?.course), durationMinutes: exam?.durationMinutes ?? 60,
    startDate: toLocalInput(exam?.startDate), endDate: toLocalInput(exam?.endDate), passingPercentage: exam?.passingPercentage ?? 50, maxAttempts: exam?.maxAttempts ?? 1,
    shuffleQuestions: exam?.shuffleQuestions ?? false, resultsVisibility: exam?.resultsVisibility || 'immediate', showExplanations: exam?.showExplanations ?? true,
  }));
  const [errors, setErrors] = useState({});
  const { subjects, loading: subLoading } = useSubjects(f.level);
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const err = (k) => errors[k] || fieldErrors[k];

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.title.trim().length < 3) er.title = t('teach.val.title3');
    if (!f.subject) er.subject = t('teach.val.subject');
    const dur = Number(f.durationMinutes);
    if (!Number.isInteger(dur) || dur < 1 || dur > 600) er.durationMinutes = t('teach.val.duration');
    if (!f.startDate) er.startDate = t('teach.val.required');
    if (!f.endDate) er.endDate = t('teach.val.required');
    if (f.startDate && f.endDate && new Date(f.endDate) <= new Date(f.startDate)) er.endDate = t('teach.val.endAfterStart');
    const pass = Number(f.passingPercentage); if (!(pass >= 0 && pass <= 100)) er.passingPercentage = t('teach.val.percent');
    const att = Number(f.maxAttempts); if (!Number.isInteger(att) || att < 1 || att > 20) er.maxAttempts = t('teach.val.attempts');
    setErrors(er);
    if (Object.keys(er).length) return;
    const body = {
      kind: f.kind, title: f.title.trim(), instructions: f.instructions.trim(), subject: f.subject, level: f.level, language: f.language, durationMinutes: dur,
      startDate: new Date(f.startDate).toISOString(), endDate: new Date(f.endDate).toISOString(), passingPercentage: pass, maxAttempts: att,
      shuffleQuestions: f.shuffleQuestions, resultsVisibility: f.resultsVisibility, showExplanations: f.showExplanations,
      ...(f.year ? { year: f.year } : {}), course: f.course || '',
    };
    const res = await run(() => (exam ? api.patch(`/exams/${exam._id}`, body) : api.post('/exams', body)), { success: t('state.saved') });
    if (res) onSaved?.(res.data.exam);
  };

  return (
    <form id={formId} onSubmit={submit} noValidate className="space-y-4">
      <Select label={t('teach.exam.kind')} value={f.kind} onChange={(e) => set('kind', e.target.value)} options={['exam', 'exercise', 'quiz', 'assignment'].map((k) => ({ value: k, label: t(`teach.exam.kind.${k}`) }))} />
      <Input label={t('label.title')} required value={f.title} maxLength={200} onChange={(e) => set('title', e.target.value)} error={err('title')} />
      <Textarea label={t('teach.exam.instructions')} rows={3} value={f.instructions} maxLength={4000} onChange={(e) => set('instructions', e.target.value)} error={err('instructions')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label={t('label.level')} required value={f.level} options={config.levels} error={err('level')} onChange={(e) => setF((s) => ({ ...s, level: e.target.value, subject: '', year: '' }))} />
        <Select label={t('label.year')} value={f.year} placeholder={t('label.optional')} options={config.years?.[f.level] || []} onChange={(e) => set('year', e.target.value)} error={err('year')} />
        <Select label={t('label.subject')} required value={f.subject} onChange={(e) => set('subject', e.target.value)} error={err('subject')}
          placeholder={subLoading ? t('state.loading') : t('teach.selectSubject')} options={subjects.map((s) => ({ value: s._id, label: s.name }))} />
        <Select label={t('label.language')} value={f.language} onChange={(e) => set('language', e.target.value)} options={config.languages.map((l) => ({ value: l, label: t(`teach.lang.${l}`) }))} error={err('language')} />
        <Select className="sm:col-span-2" label={t('teach.exam.course')} value={f.course} onChange={(e) => set('course', e.target.value)} placeholder={t('teach.exam.courseAny')}
          options={(courses || []).map((c) => ({ value: c._id, label: c.title }))} hint={t('teach.exam.courseHint')} error={err('course')} />
        <Input label={t('teach.exam.start')} type="datetime-local" required value={f.startDate} onChange={(e) => set('startDate', e.target.value)} error={err('startDate')} />
        <Input label={t('teach.exam.end')} type="datetime-local" required value={f.endDate} onChange={(e) => set('endDate', e.target.value)} error={err('endDate')} />
        <Input label={t('teach.exam.duration')} type="number" min="1" max="600" required value={f.durationMinutes} onChange={(e) => set('durationMinutes', e.target.value)} error={err('durationMinutes')} />
        <Input label={t('teach.exam.passing')} type="number" min="0" max="100" value={f.passingPercentage} onChange={(e) => set('passingPercentage', e.target.value)} error={err('passingPercentage')} />
        <Input label={t('teach.exam.maxAttempts')} type="number" min="1" max="20" value={f.maxAttempts} onChange={(e) => set('maxAttempts', e.target.value)} error={err('maxAttempts')} />
        <Select label={t('teach.exam.visibility')} value={f.resultsVisibility} onChange={(e) => set('resultsVisibility', e.target.value)} error={err('resultsVisibility')}
          options={['immediate', 'after_close', 'manual'].map((v) => ({ value: v, label: t(`teach.exam.visibility.${v}`) }))} />
      </div>
      <div className="space-y-2">
        <Checkbox label={t('teach.exam.shuffle')} checked={f.shuffleQuestions} onChange={(e) => set('shuffleQuestions', e.target.checked)} />
        <Checkbox label={t('teach.exam.explanations')} checked={f.showExplanations} onChange={(e) => set('showExplanations', e.target.checked)} />
      </div>
      {!hideActions && (
        <div className="flex justify-end gap-2 pt-2">
          {onCancel && <Button type="button" variant="secondary" onClick={onCancel}>{t('action.cancel')}</Button>}
          <Button type="submit" loading={loading}>{exam ? t('action.save') : t('action.create')}</Button>
        </div>
      )}
    </form>
  );
}
