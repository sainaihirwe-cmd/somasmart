import { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Flame, FolderKanban, Pencil, Plus, Trash2 } from 'lucide-react';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { useI18n } from '../../i18n';
import { Badge, Button, Card, ConfirmDialog, DataState, EmptyState, PageHeader, ProgressBar, Tabs } from '../../components/ui';
import TaskModal from '../../components/student/TaskModal';
import PlansModal from '../../components/student/PlansModal';
import { formatDate } from '../../utils/format';

// ---- date helpers (local time, Monday-first)
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const mondayOf = (d) => addDays(startOfDay(d), -((d.getDay() + 6) % 7));
const key = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const sameDay = (a, b) => key(a) === key(b);

const PRIORITY_TONE = { high: 'red', medium: 'amber', low: 'blue' };
const PRIORITY_DOT = { high: 'bg-red-500', medium: 'bg-amber-500', low: 'bg-sky-500' };

function rangeFor(view, cursor) {
  if (view === 'day') return [startOfDay(cursor), addDays(startOfDay(cursor), 1)];
  if (view === 'week') { const s = mondayOf(cursor); return [s, addDays(s, 7)]; }
  const s = mondayOf(new Date(cursor.getFullYear(), cursor.getMonth(), 1));
  return [s, addDays(s, 42)];
}

function TaskRow({ task, onToggle, onEdit, onDelete, busy }) {
  const { t, lang } = useI18n();
  const overdue = task.status === 'pending' && new Date(task.dueDate) < new Date();
  const done = task.status === 'completed';
  return (
    <li className={`flex items-start gap-3 rounded-xl border p-3 ${overdue ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-white'}`}>
      <input type="checkbox" checked={done} disabled={busy} onChange={() => onToggle(task)} aria-label={`${done ? t('student.planner.markPending') : t('student.planner.markDone')}: ${task.title}`} className="mt-1 h-5 w-5 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
      <div className="min-w-0 flex-1">
        <p className={`font-medium ${done ? 'text-slate-400 line-through' : 'text-slate-900'}`}>{task.title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          <span>{formatDate(task.dueDate, lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
          {task.durationMinutes ? <span>{task.durationMinutes} {t('student.exam.minutes')}</span> : null}
          {task.subject?.name && <span>{task.subject.name}</span>}
          <Badge tone={PRIORITY_TONE[task.priority] || 'gray'}>{t(`student.planner.priority.${task.priority || 'medium'}`)}</Badge>
          {overdue && <Badge tone="red">{t('student.planner.overdue')}</Badge>}
        </p>
        {task.description && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{task.description}</p>}
      </div>
      <div className="flex shrink-0 gap-1">
        <Button size="sm" variant="ghost" onClick={() => onEdit(task)} aria-label={`${t('action.edit')}: ${task.title}`}><Pencil className="h-4 w-4" /></Button>
        <Button size="sm" variant="ghost" onClick={() => onDelete(task)} aria-label={`${t('action.delete')}: ${task.title}`}><Trash2 className="h-4 w-4 text-red-600" /></Button>
      </div>
    </li>
  );
}

function Ring({ value, label }) {
  const r = 34; const c = 2 * Math.PI * r; const pct = Math.max(0, Math.min(100, value || 0));
  return (
    <svg viewBox="0 0 80 80" className="h-20 w-20" role="img" aria-label={`${label}: ${pct}%`}>
      <circle cx="40" cy="40" r={r} fill="none" stroke="#e2e8f0" strokeWidth="8" />
      <circle cx="40" cy="40" r={r} fill="none" stroke="#0d9488" strokeWidth="8" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} transform="rotate(-90 40 40)" />
      <text x="40" y="45" textAnchor="middle" style={{ fontSize: 16, fontWeight: 700 }} className="fill-slate-900">{Math.round(pct)}%</text>
    </svg>
  );
}

export default function Planner() {
  const { t, lang } = useI18n();
  const today = startOfDay(new Date());
  const [view, setView] = useState('month');
  const [cursor, setCursor] = useState(today);
  const [selected, setSelected] = useState(today);
  const [filter, setFilter] = useState('all');
  const [taskModal, setTaskModal] = useState({ open: false, task: null });
  const [plansOpen, setPlansOpen] = useState(false);
  const [toDelete, setToDelete] = useState(null);
  const { run, loading: mutating } = useMutation();

  const [from, to] = useMemo(() => rangeFor(view, cursor), [view, cursor]);
  const tasksQ = useFetch('/planner/tasks', { from: from.toISOString(), to: to.toISOString() });
  const summary = useFetch('/planner/summary');
  const plansQ = useFetch('/planner/plans');
  const subjectsQ = useFetch('/subjects');
  const subjects = subjectsQ.data || [];
  const plans = plansQ.data || [];

  const refresh = () => { tasksQ.reload(); summary.reload(); };
  const now = new Date();
  const matches = (task) => filter === 'all' || (filter === 'overdue' ? task.status === 'pending' && new Date(task.dueDate) < now : task.status === filter);
  const tasks = (tasksQ.data || []);
  const filtered = tasks.filter(matches);

  const byDay = useMemo(() => {
    const m = new Map();
    tasks.forEach((task) => { const k = key(new Date(task.dueDate)); (m.get(k) || m.set(k, []).get(k)).push(task); });
    return m;
  }, [tasks]);

  const toggle = async (task) => {
    const res = await run((api) => api.patch(`/planner/tasks/${task._id}`, { status: task.status === 'completed' ? 'pending' : 'completed' }));
    if (res) refresh();
  };
  const remove = async () => {
    const res = await run((api) => api.delete(`/planner/tasks/${toDelete._id}`), { success: t('state.deleted') });
    if (res) { setToDelete(null); refresh(); }
  };

  const move = (dir) => {
    if (view === 'month') setCursor((c) => new Date(c.getFullYear(), c.getMonth() + dir, 1));
    else setCursor((c) => addDays(c, dir * (view === 'week' ? 7 : 1)));
  };
  const goToday = () => { setCursor(today); setSelected(today); };

  const title = view === 'month' ? formatDate(cursor, lang, { month: 'long', year: 'numeric' })
    : view === 'week' ? `${formatDate(from, lang, { day: 'numeric', month: 'short' })} – ${formatDate(addDays(to, -1), lang, { day: 'numeric', month: 'short', year: 'numeric' })}`
      : formatDate(cursor, lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const openNew = (date) => setTaskModal({ open: true, task: null, date });
  const gridDays = Array.from({ length: 42 }, (_, i) => addDays(from, i));
  const weekdays = Array.from({ length: 7 }, (_, i) => formatDate(addDays(mondayOf(today), i), lang, { weekday: 'short' }));
  const selectedTasks = (byDay.get(key(selected)) || []).filter(matches);

  const listDays = view === 'week' ? Array.from({ length: 7 }, (_, i) => addDays(from, i)) : [startOfDay(cursor)];
  const sm = summary.data;

  return (
    <div>
      <PageHeader title={t('student.planner.title')} subtitle={t('student.planner.subtitle')}
        actions={<>
          <Button variant="secondary" onClick={() => setPlansOpen(true)}><FolderKanban className="h-4 w-4" aria-hidden="true" />{t('student.planner.plans')}</Button>
          <Button onClick={() => openNew(selected)}><Plus className="h-4 w-4" aria-hidden="true" />{t('student.planner.newTask')}</Button>
        </>} />

      <DataState loading={summary.loading} error={summary.error} onRetry={summary.reload}>
        {sm && (
          <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="flex items-center gap-4"><Ring value={sm.completionRate} label={t('student.planner.completionRate')} /><div><p className="text-sm text-slate-500">{t('student.planner.completionRate')}</p><p className="text-xs text-slate-400">{sm.completed} / {sm.total}</p></div></Card>
            <Card>
              <p className="flex items-center gap-1 text-sm text-slate-500"><Flame className="h-4 w-4 text-amber-500" aria-hidden="true" />{t('student.planner.consistency')}</p>
              <div className="mt-2"><ProgressBar value={sm.consistency} tone="amber" label={t('student.planner.consistency')} /></div>
              <p className="mt-2 text-xs text-slate-400">{t('student.planner.activeDays', { count: sm.activeDays })}</p>
            </Card>
            <Card><p className="text-sm text-slate-500">{t('student.planner.upcoming')}</p><p className="text-2xl font-bold">{sm.upcoming}</p></Card>
            <Card className={sm.overdue ? 'border-red-300 bg-red-50' : ''}><p className={`text-sm ${sm.overdue ? 'text-red-700' : 'text-slate-500'}`}>{t('student.planner.overdue')}</p><p className={`text-2xl font-bold ${sm.overdue ? 'text-red-700' : ''}`}>{sm.overdue}</p></Card>
          </div>
        )}
      </DataState>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => move(-1)} aria-label={t('action.previous')}><ChevronLeft className="h-4 w-4" /></Button>
          <Button variant="secondary" size="sm" onClick={() => move(1)} aria-label={t('action.next')}><ChevronRight className="h-4 w-4" /></Button>
          <Button variant="ghost" size="sm" onClick={goToday}>{t('student.planner.today')}</Button>
          <h2 className="ml-2 text-lg font-semibold capitalize" aria-live="polite">{title}</h2>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5" role="group" aria-label={t('student.planner.view')}>
          {['day', 'week', 'month'].map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`rounded-md px-3 py-1.5 text-sm font-medium ${view === v ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{t(`student.planner.view.${v}`)}</button>
          ))}
        </div>
      </div>

      <Tabs value={filter} onChange={setFilter} tabs={['all', 'pending', 'completed', 'overdue'].map((v) => ({ value: v, label: t(`student.planner.filter.${v}`) }))} />

      <DataState loading={tasksQ.loading && !tasksQ.data} error={tasksQ.error} onRetry={tasksQ.reload}>
        {view === 'month' ? (
          <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
            <Card padded={false} className="overflow-hidden">
              <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-medium text-slate-500">
                {weekdays.map((w) => <div key={w} className="py-2">{w}</div>)}
              </div>
              <div className="grid grid-cols-7">
                {gridDays.map((d) => {
                  const list = byDay.get(key(d)) || [];
                  const inMonth = d.getMonth() === cursor.getMonth();
                  const isToday = sameDay(d, today); const isSel = sameDay(d, selected);
                  const pendingCount = list.filter((x) => x.status === 'pending').length;
                  return (
                    <button key={key(d)} type="button" onClick={() => setSelected(d)} aria-pressed={isSel}
                      aria-label={`${formatDate(d, lang, { weekday: 'long', day: 'numeric', month: 'long' })}: ${t('student.planner.taskCount', { count: list.length })}`}
                      className={`flex h-16 flex-col items-center gap-1 border-b border-r border-slate-100 p-1.5 text-sm hover:bg-brand-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 sm:h-20 ${inMonth ? '' : 'bg-slate-50/60 text-slate-400'} ${isSel ? 'bg-brand-50 ring-2 ring-inset ring-brand-500' : ''}`}>
                      <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${isToday ? 'bg-brand-600 text-white' : ''}`}>{d.getDate()}</span>
                      {list.length > 0 && (
                        <span className="flex items-center gap-0.5">
                          {list.slice(0, 3).map((x) => <span key={x._id} className={`h-1.5 w-1.5 rounded-full ${x.status === 'completed' ? 'bg-emerald-400' : PRIORITY_DOT[x.priority] || 'bg-slate-400'}`} />)}
                          {list.length > 3 && <span className="text-[10px] text-slate-500">+{list.length - 3}</span>}
                        </span>
                      )}
                      {pendingCount > 0 && <span className="hidden text-[10px] text-slate-500 sm:block">{t('student.planner.taskCount', { count: list.length })}</span>}
                    </button>
                  );
                })}
              </div>
            </Card>
            <div>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-semibold capitalize">{formatDate(selected, lang, { weekday: 'long', day: 'numeric', month: 'short' })}</h3>
                <Button size="sm" variant="secondary" onClick={() => openNew(new Date(selected.getFullYear(), selected.getMonth(), selected.getDate(), 9))}><Plus className="h-4 w-4" aria-hidden="true" />{t('action.add')}</Button>
              </div>
              {selectedTasks.length === 0 ? <EmptyState icon={CalendarDays} title={t('student.planner.noTasksDay')} /> : (
                <ul className="space-y-2">{selectedTasks.map((task) => <TaskRow key={task._id} task={task} busy={mutating} onToggle={toggle} onEdit={(x) => setTaskModal({ open: true, task: x })} onDelete={setToDelete} />)}</ul>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {filtered.length === 0 && <EmptyState icon={CalendarDays} title={t('student.planner.noTasks')} text={t('student.planner.noTasksText')} action={<Button onClick={() => openNew(cursor)}>{t('student.planner.newTask')}</Button>} />}
            {filtered.length > 0 && listDays.map((d) => {
              const list = (byDay.get(key(d)) || []).filter(matches);
              if (!list.length) return null;
              return (
                <section key={key(d)}>
                  <h3 className="mb-2 text-sm font-semibold capitalize text-slate-600">{formatDate(d, lang, { weekday: 'long', day: 'numeric', month: 'short' })}</h3>
                  <ul className="space-y-2">{list.map((task) => <TaskRow key={task._id} task={task} busy={mutating} onToggle={toggle} onEdit={(x) => setTaskModal({ open: true, task: x })} onDelete={setToDelete} />)}</ul>
                </section>
              );
            })}
          </div>
        )}
      </DataState>

      <TaskModal open={taskModal.open} task={taskModal.task} defaultDate={taskModal.date} subjects={subjects} plans={plans}
        onClose={() => setTaskModal((s) => ({ ...s, open: false }))} onSaved={refresh} />
      <PlansModal open={plansOpen} onClose={() => setPlansOpen(false)} plans={plans} subjects={subjects} onChanged={() => { plansQ.reload(); refresh(); }} />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={remove} loading={mutating} title={t('student.planner.deleteTask')} message={t('student.planner.deleteTaskText', { title: toDelete?.title || '' })} confirmLabel={t('action.delete')} />
    </div>
  );
}
