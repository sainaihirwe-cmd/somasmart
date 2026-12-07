import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, Lock, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useT, useI18n } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { useToast } from '../../contexts/ToastContext';
import { api, downloadFile, getErrorMessage } from '../../services/api';
import { Badge, Button, Card, Checkbox, ConfirmDialog, DataState, EmptyState, ErrorState, Field, Input, Modal, PageHeader, PageLoader, StatCard, StatusBadge, Table, Tabs, Textarea } from '../../components/ui';
import ExamForm from '../../components/manage/ExamForm';
import { formatDateTime, fmtPct } from '../../utils/format';

const TYPE_TONE = { mcq: 'blue', true_false: 'purple', written: 'amber' };

function QuestionModal({ examId, question, onClose, onSaved }) {
  const t = useT();
  const { run, loading, fieldErrors } = useMutation();
  const [f, setF] = useState(() => ({
    type: question?.type || 'mcq', text: question?.text || '', marks: question?.marks ?? 1, topic: question?.topic || '', explanation: question?.explanation || '',
    options: question?.options?.length ? question.options.map((o) => o.text) : ['', ''], correctOption: question?.correctOption ?? 0,
    correctBoolean: question?.correctBoolean ?? true, modelAnswer: question?.modelAnswer || '',
  }));
  const [errors, setErrors] = useState({});
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const err = (k) => errors[k] || fieldErrors[k];
  const setOpt = (i, v) => set('options', f.options.map((o, j) => (j === i ? v : o)));
  const removeOpt = (i) => setF((s) => ({ ...s, options: s.options.filter((_, j) => j !== i), correctOption: s.correctOption === i ? 0 : s.correctOption > i ? s.correctOption - 1 : s.correctOption }));

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.text.trim().length < 3) er.text = t('teach.val.question');
    if (!(Number(f.marks) >= 0.5 && Number(f.marks) <= 100)) er.marks = t('teach.val.marks');
    if (f.type === 'mcq' && f.options.some((o) => !o.trim())) er.options = t('teach.val.options');
    setErrors(er);
    if (Object.keys(er).length) return;
    const body = { type: f.type, text: f.text.trim(), marks: Number(f.marks), topic: f.topic.trim(), explanation: f.explanation.trim() };
    if (f.type === 'mcq') { body.options = f.options.map((o) => ({ text: o.trim() })); body.correctOption = f.correctOption; }
    if (f.type === 'true_false') body.correctBoolean = f.correctBoolean;
    if (f.type === 'written') body.modelAnswer = f.modelAnswer.trim();
    const res = await run(() => (question ? api.patch(`/exams/${examId}/questions/${question._id}`, body) : api.post(`/exams/${examId}/questions`, body)), { success: t('state.saved') });
    if (res) onSaved();
  };

  return (
    <Modal open onClose={onClose} size="lg" title={question ? t('teach.q.edit') : t('teach.q.new')}
      footer={<><Button variant="secondary" onClick={onClose}>{t('action.cancel')}</Button><Button type="submit" form="q-form" loading={loading}>{t('action.save')}</Button></>}>
      <form id="q-form" onSubmit={submit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t('label.type')} className="sm:col-span-2">
            {(a) => <select {...a} className="input" value={f.type} onChange={(e) => set('type', e.target.value)}>{['mcq', 'true_false', 'written'].map((x) => <option key={x} value={x}>{t(`teach.q.type.${x}`)}</option>)}</select>}
          </Field>
          <Input label={t('teach.q.marks')} type="number" min="0.5" max="100" step="0.5" value={f.marks} onChange={(e) => set('marks', e.target.value)} error={err('marks')} />
        </div>
        <Textarea label={t('teach.q.text')} required rows={3} value={f.text} maxLength={4000} onChange={(e) => set('text', e.target.value)} error={err('text')} />
        {f.type === 'mcq' && (
          <fieldset>
            <legend className="label">{t('teach.q.options')}</legend>
            <p className="mb-2 text-xs text-slate-500">{t('teach.q.optionsHint')}</p>
            <div className="space-y-2">
              {f.options.map((o, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input type="radio" name="correct" checked={f.correctOption === i} onChange={() => set('correctOption', i)} aria-label={t('teach.q.markCorrect', { n: i + 1 })} className="h-4 w-4 text-brand-600 focus:ring-brand-500" />
                  <input className="input" value={o} maxLength={500} placeholder={t('teach.q.optionN', { n: i + 1 })} aria-label={t('teach.q.optionN', { n: i + 1 })} onChange={(e) => setOpt(i, e.target.value)} />
                  {f.options.length > 2 && <button type="button" onClick={() => removeOpt(i)} aria-label={t('action.remove')} className="text-slate-400 hover:text-red-600"><X className="h-4 w-4" /></button>}
                </div>
              ))}
            </div>
            {(err('options') || err('correctOption')) && <p role="alert" className="mt-1 text-xs text-red-600">{err('options') || err('correctOption')}</p>}
            {f.options.length < 8 && <Button type="button" size="sm" variant="secondary" className="mt-2" onClick={() => set('options', [...f.options, ''])}><Plus className="h-3.5 w-3.5" />{t('teach.q.addOption')}</Button>}
          </fieldset>
        )}
        {f.type === 'true_false' && (
          <fieldset>
            <legend className="label">{t('teach.q.correctAnswer')}</legend>
            <div className="flex gap-6">
              {[true, false].map((v) => (
                <label key={String(v)} className="flex items-center gap-2 text-sm"><input type="radio" name="tf" checked={f.correctBoolean === v} onChange={() => set('correctBoolean', v)} className="h-4 w-4 text-brand-600" />{t(v ? 'teach.q.true' : 'teach.q.false')}</label>
              ))}
            </div>
          </fieldset>
        )}
        {f.type === 'written' && <Textarea label={t('teach.q.modelAnswer')} rows={3} value={f.modelAnswer} maxLength={4000} onChange={(e) => set('modelAnswer', e.target.value)} hint={t('teach.q.modelAnswerHint')} error={err('modelAnswer')} />}
        <Input label={t('label.topic')} value={f.topic} maxLength={150} onChange={(e) => set('topic', e.target.value)} hint={t('teach.q.topicHint')} error={err('topic')} />
        <Textarea label={t('teach.q.explanation')} rows={2} value={f.explanation} maxLength={2000} onChange={(e) => set('explanation', e.target.value)} error={err('explanation')} />
      </form>
    </Modal>
  );
}

function QuestionsTab({ examId, questions, hasAttempts, reload }) {
  const t = useT();
  const { run, loading } = useMutation();
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const total = questions.reduce((s, q) => s + (q.marks || 0), 0);
  const remove = async () => {
    const res = await run(() => api.delete(`/exams/${examId}/questions/${deleting._id}`), { success: t('state.deleted') });
    if (res) { setDeleting(null); reload(); }
  };
  return (
    <div>
      {hasAttempts && <p className="mb-4 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-800" role="status"><Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{t('teach.q.locked')}</p>}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-600">{t('teach.q.summary', { count: questions.length, marks: total })}</p>
        {!hasAttempts && <Button onClick={() => setEditing({})}><Plus className="h-4 w-4" />{t('teach.q.new')}</Button>}
      </div>
      {questions.length === 0 ? <EmptyState title={t('teach.q.emptyTitle')} text={t('teach.q.emptyText')} /> : (
        <ol className="space-y-2">
          {questions.map((q, i) => (
            <li key={q._id}>
              <Card className="!p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-500">{i + 1}.</span>
                      <Badge tone={TYPE_TONE[q.type]}>{t(`teach.q.type.${q.type}`)}</Badge>
                      <Badge>{t('teach.q.marksN', { marks: q.marks })}</Badge>
                      {q.topic && <Badge tone="teal">{q.topic}</Badge>}
                    </div>
                    <p className="whitespace-pre-wrap break-words text-sm text-slate-900">{q.text}</p>
                    {q.type === 'mcq' && (
                      <ul className="mt-2 space-y-0.5 text-sm text-slate-600">{q.options.map((o, j) => <li key={o._id || j} className={j === q.correctOption ? 'font-semibold text-emerald-700' : ''}>{String.fromCharCode(65 + j)}. {o.text}{j === q.correctOption ? ` ✓` : ''}</li>)}</ul>
                    )}
                    {q.type === 'true_false' && <p className="mt-2 text-sm text-emerald-700">{t('teach.q.correctAnswer')}: {t(q.correctBoolean ? 'teach.q.true' : 'teach.q.false')}</p>}
                    {q.type === 'written' && q.modelAnswer && <p className="mt-2 text-sm text-slate-600"><span className="font-medium">{t('teach.q.modelAnswer')}:</span> {q.modelAnswer}</p>}
                  </div>
                  {!hasAttempts && (
                    <div className="flex gap-1">
                      <Button size="sm" variant="secondary" onClick={() => setEditing(q)}><Pencil className="h-3.5 w-3.5" />{t('action.edit')}</Button>
                      <Button size="sm" variant="ghost" onClick={() => setDeleting(q)} aria-label={t('action.delete')}><Trash2 className="h-4 w-4 text-red-600" /></Button>
                    </div>
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ol>
      )}
      {editing && <QuestionModal examId={examId} question={editing._id ? editing : null} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={remove} loading={loading} title={t('teach.q.deleteTitle')} message={t('teach.q.deleteMsg')} confirmLabel={t('action.delete')} />
    </div>
  );
}

function ResultsTab({ exam, reload: reloadExam }) {
  const t = useT();
  const { lang } = useI18n();
  const toast = useToast();
  const [onlyReview, setOnlyReview] = useState(false);
  const { data, loading, error, reload } = useFetch(`/exams/${exam._id}/attempts`, { needsReview: onlyReview ? 'true' : undefined });
  const { run, loading: releasing } = useMutation();
  const [dl, setDl] = useState(false);
  const download = async () => {
    setDl(true);
    try { await downloadFile(`/exams/${exam._id}/results.csv`, 'results.csv'); } catch (e) { toast.error(getErrorMessage(e)); } finally { setDl(false); }
  };
  const release = async () => {
    const res = await run(() => api.post(`/exams/${exam._id}/release`, { released: !exam.resultsReleased }), { success: t(exam.resultsReleased ? 'teach.res.hidden' : 'teach.res.released') });
    if (res) reloadExam();
  };
  const stats = data?.stats;
  const columns = [
    { key: 'student', header: t('label.name'), render: (a) => <div><p className="font-medium text-slate-900">{a.student?.name}</p><p className="text-xs text-slate-500">{a.student?.email}</p></div> },
    { key: 'attemptNumber', header: t('teach.res.attempt'), render: (a) => `#${a.attemptNumber}` },
    { key: 'status', header: t('label.status'), render: (a) => <div className="flex flex-wrap gap-1"><StatusBadge status={a.status} label={t(`teach.res.status.${a.status}`)} />{a.needsReview && <Badge tone="amber">{t('teach.res.needsReview')}</Badge>}</div> },
    { key: 'score', header: t('label.score'), render: (a) => (a.status === 'graded' ? `${a.score}/${a.totalMarks} (${fmtPct(a.percentage)})` : '—') },
    { key: 'passed', header: t('teach.res.result'), render: (a) => (a.status !== 'graded' ? '—' : <Badge tone={a.passed ? 'green' : 'red'}>{t(a.passed ? 'teach.res.passed' : 'teach.res.failed')}</Badge>) },
    { key: 'submittedAt', header: t('teach.res.submitted'), render: (a) => <span className="whitespace-nowrap text-xs">{formatDateTime(a.submittedAt, lang)}</span> },
    { key: 'open', header: '', render: (a) => <Link className="btn-secondary btn-sm" to={`/app/manage/exams/attempt/${a._id}`}>{a.needsReview ? t('teach.res.review') : t('action.view')}</Link> },
  ];
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Checkbox label={t('teach.res.onlyReview')} checked={onlyReview} onChange={(e) => setOnlyReview(e.target.checked)} />
        <div className="flex flex-wrap gap-2">
          {exam.resultsVisibility === 'manual' && <Button variant={exam.resultsReleased ? 'secondary' : 'primary'} loading={releasing} onClick={release}>{exam.resultsReleased ? t('teach.res.hide') : t('teach.res.release')}</Button>}
          <Button variant="secondary" loading={dl} onClick={download}><Download className="h-4 w-4" />{t('teach.res.csv')}</Button>
        </div>
      </div>
      {exam.resultsVisibility === 'manual' && <p className="mb-4 text-sm text-slate-500">{exam.resultsReleased ? t('teach.res.isReleased') : t('teach.res.notReleased')}</p>}
      <DataState loading={loading && !data} error={error} onRetry={reload} empty={!data?.attempts?.length} emptyProps={{ title: t('teach.res.noSubmissions'), text: t('teach.res.noSubmissionsText') }}>
        {stats && (
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <StatCard label={t('teach.res.submissions')} value={stats.count} />
            <StatCard label={t('teach.dash.average')} value={fmtPct(stats.average)} tone="blue" />
            <StatCard label={t('teach.dash.passRate')} value={fmtPct(stats.passRate)} tone="green" />
          </div>
        )}
        <Table columns={columns} rows={data?.attempts || []} />
      </DataState>
    </div>
  );
}

export default function ExamManage() {
  const t = useT();
  const { lang } = useI18n();
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch(`/exams/${id}/manage`);
  const [tab, setTab] = useState('details');
  const { run, loading: busy } = useMutation();
  const [confirm, setConfirm] = useState(null);

  if (loading && !data) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;
  const { exam, questions = [], hasAttempts } = data;

  const setStatus = async (status) => {
    const res = await run(() => api.patch(`/exams/${id}/status`, { status }), { success: t(`teach.exam.nowStatus.${status}`) });
    setConfirm(null);
    if (res) reload();
  };

  return (
    <div>
      <Link to="/app/manage/exams" className="mb-3 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-700"><ArrowLeft className="h-4 w-4" />{t('teach.exam.back')}</Link>
      <PageHeader title={exam.title} subtitle={`${exam.subject?.name || ''} · ${formatDateTime(exam.startDate, lang)} → ${formatDateTime(exam.endDate, lang)}`}
        actions={<>
          <StatusBadge status={exam.status} label={t(`status.${exam.status}`)} />
          {exam.status !== 'published' && <Button size="sm" loading={busy} onClick={() => setStatus('published')}>{t('action.publish')}</Button>}
          {exam.status === 'published' && <Button size="sm" variant="secondary" loading={busy} onClick={() => setConfirm('draft')}>{t('teach.exam.unpublish')}</Button>}
          {exam.status !== 'archived' && <Button size="sm" variant="ghost" onClick={() => setConfirm('archived')}>{t('action.archive')}</Button>}
        </>} />
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'details', label: t('teach.tab.details') }, { value: 'questions', label: t('teach.tab.questions'), count: questions.length }, { value: 'results', label: t('teach.tab.results') },
      ]} />
      {tab === 'details' && (
        <Card className="max-w-3xl">
          {hasAttempts && <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800" role="status">{t('teach.exam.lockedNote')}</p>}
          <ExamForm key={exam.updatedAt || exam._id} exam={exam} onSaved={reload} />
        </Card>
      )}
      {tab === 'questions' && <QuestionsTab examId={id} questions={questions} hasAttempts={hasAttempts} reload={reload} />}
      {tab === 'results' && <ResultsTab exam={exam} reload={reload} />}
      <ConfirmDialog open={!!confirm} onClose={() => setConfirm(null)} onConfirm={() => setStatus(confirm)} loading={busy} danger={confirm === 'archived'}
        title={t(`teach.exam.confirm.${confirm || 'draft'}.title`)} message={t(`teach.exam.confirm.${confirm || 'draft'}.msg`)} confirmLabel={confirm === 'archived' ? t('action.archive') : t('teach.exam.unpublish')} />
    </div>
  );
}
