import { useState } from 'react';
import { Layers, Plus, Pencil, Power, X, Info } from 'lucide-react';
import { useT } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { useAuth } from '../../contexts/AuthContext';
import { Badge, Button, Checkbox, ConfirmDialog, DataState, Input, Modal, PageHeader, Select, Table, Tabs, Textarea } from '../../components/ui';

const LEVELS = ['O-Level', 'A-Level'];

function SubjectForm({ item, onClose, onSaved }) {
  const t = useT();
  const { run, loading, fieldErrors } = useMutation();
  const [form, setForm] = useState({
    name: item?.name || '', code: item?.code || '', description: item?.description || '', levels: item?.levels || [],
    topics: item?.topics || [], isActive: item ? item.isActive !== false : true,
  });
  const [topic, setTopic] = useState('');
  const [errors, setErrors] = useState({});
  const err = (k) => errors[k] || fieldErrors[k];
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const toggleLevel = (l) => setForm((f) => ({ ...f, levels: f.levels.includes(l) ? f.levels.filter((x) => x !== l) : [...f.levels, l] }));
  const addTopic = () => {
    const v = topic.trim();
    if (v && !form.topics.includes(v) && form.topics.length < 50) setForm((f) => ({ ...f, topics: [...f.topics, v] }));
    setTopic('');
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (form.name.trim().length < 2) e.name = t('admin.struct.err.name');
    if (!form.levels.length) e.levels = t('admin.struct.err.levels');
    setErrors(e);
    if (Object.keys(e).length) return;
    const body = { ...form, name: form.name.trim(), code: form.code.trim(), description: form.description.trim() };
    const res = await run((api) => (item ? api.patch(`/subjects/${item._id}`, body) : api.post('/subjects', body)), { success: t('state.saved') });
    if (res) onSaved();
  };

  return (
    <Modal open onClose={onClose} title={item ? t('admin.struct.editSubject') : t('admin.struct.newSubject')} size="lg"
      footer={<><Button variant="secondary" type="button" onClick={onClose}>{t('action.cancel')}</Button><Button type="submit" form="subject-form" loading={loading}>{t('action.save')}</Button></>}>
      <form id="subject-form" onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t('label.name')} value={form.name} onChange={set('name')} error={err('name')} required maxLength={100} />
          <Input label={t('admin.struct.code')} value={form.code} onChange={set('code')} error={err('code')} maxLength={20} />
        </div>
        <Textarea label={t('label.description')} value={form.description} onChange={set('description')} error={err('description')} rows={2} maxLength={1000} />
        <fieldset>
          <legend className="label">{t('admin.struct.levels')} <span className="text-red-500">*</span></legend>
          <div className="flex gap-6">{LEVELS.map((l) => <Checkbox key={l} label={l} checked={form.levels.includes(l)} onChange={() => toggleLevel(l)} />)}</div>
          <p className="mt-1 text-xs text-slate-500">{t('admin.struct.levelsHint')}</p>
          {err('levels') && <p role="alert" className="mt-1 text-xs text-red-600">{err('levels')}</p>}
        </fieldset>
        <div>
          <label className="label" htmlFor="topic-in">{t('admin.struct.topics')}</label>
          <div className="flex gap-2">
            <input id="topic-in" className="input" value={topic} maxLength={300} onChange={(e) => setTopic(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTopic(); } }} />
            <Button type="button" variant="secondary" onClick={addTopic}><Plus className="h-4 w-4" />{t('action.add')}</Button>
          </div>
          {form.topics.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-2">
              {form.topics.map((x) => (
                <li key={x} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs">
                  {x}<button type="button" aria-label={`${t('action.remove')}: ${x}`} onClick={() => setForm((f) => ({ ...f, topics: f.topics.filter((y) => y !== x) }))}><X className="h-3 w-3" /></button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <Checkbox label={t('admin.struct.active')} checked={form.isActive} onChange={set('isActive')} />
      </form>
    </Modal>
  );
}

function CombinationForm({ item, subjects, onClose, onSaved }) {
  const t = useT();
  const { run, loading, fieldErrors } = useMutation();
  const [form, setForm] = useState({
    name: item?.name || '', code: item?.code || '', level: item?.level || 'A-Level', description: item?.description || '',
    subjects: (item?.subjects || []).map((s) => s._id || s), isActive: item ? item.isActive !== false : true,
  });
  const [errors, setErrors] = useState({});
  const err = (k) => errors[k] || fieldErrors[k] || fieldErrors.subjects;
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const offered = subjects.filter((s) => s.isActive !== false && s.levels?.includes(form.level));
  const toggle = (id) => setForm((f) => ({ ...f, subjects: f.subjects.includes(id) ? f.subjects.filter((x) => x !== id) : [...f.subjects, id] }));
  const changeLevel = (e) => {
    const level = e.target.value;
    const allowed = new Set(subjects.filter((s) => s.levels?.includes(level)).map((s) => s._id));
    setForm((f) => ({ ...f, level, subjects: f.subjects.filter((id) => allowed.has(id)) }));
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (form.name.trim().length < 2) e.name = t('admin.struct.err.name');
    if (form.code.trim().length < 2) e.code = t('admin.struct.err.code');
    if (!form.subjects.length) e.subjects = t('admin.struct.err.subjects');
    setErrors(e);
    if (Object.keys(e).length) return;
    const body = { ...form, name: form.name.trim(), code: form.code.trim(), description: form.description.trim() };
    const res = await run((api) => (item ? api.patch(`/combinations/${item._id}`, body) : api.post('/combinations', body)), { success: t('state.saved') });
    if (res) onSaved();
  };

  return (
    <Modal open onClose={onClose} title={item ? t('admin.struct.editCombo') : t('admin.struct.newCombo')} size="lg"
      footer={<><Button variant="secondary" type="button" onClick={onClose}>{t('action.cancel')}</Button><Button type="submit" form="combo-form" loading={loading}>{t('action.save')}</Button></>}>
      <form id="combo-form" onSubmit={submit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t('label.name')} value={form.name} onChange={set('name')} error={errors.name || fieldErrors.name} required maxLength={100} />
          <Input label={t('admin.struct.code')} value={form.code} onChange={set('code')} error={errors.code || fieldErrors.code} required maxLength={20} />
        </div>
        <Select label={t('label.level')} value={form.level} onChange={changeLevel} options={LEVELS} />
        <fieldset>
          <legend className="label">{t('admin.struct.comboSubjects')} <span className="text-red-500">*</span></legend>
          {offered.length ? (
            <div className="grid max-h-48 grid-cols-1 gap-2 overflow-y-auto rounded-lg border border-slate-200 p-3 sm:grid-cols-2">
              {offered.map((s) => <Checkbox key={s._id} label={s.name} checked={form.subjects.includes(s._id)} onChange={() => toggle(s._id)} />)}
            </div>
          ) : <p className="text-sm text-slate-500">{t('admin.struct.noSubjectsAtLevel')}</p>}
          <p className="mt-1 text-xs text-slate-500">{t('admin.struct.comboHint')}</p>
          {err('subjects') && <p role="alert" className="mt-1 text-xs text-red-600">{err('subjects')}</p>}
        </fieldset>
        <Textarea label={t('label.description')} value={form.description} onChange={set('description')} rows={2} maxLength={1000} />
        <Checkbox label={t('admin.struct.active')} checked={form.isActive} onChange={set('isActive')} />
      </form>
    </Modal>
  );
}

export default function Structure() {
  const t = useT();
  const { user } = useAuth();
  const isAdmin = ['admin', 'super_admin'].includes(user?.role);
  const canAdd = user?.role !== 'teacher'; // admins and content managers add subjects; teachers may only edit
  const [tab, setTab] = useState('subjects');
  const subj = useFetch('/subjects', { all: 'true' });
  const combos = useFetch('/combinations', { all: 'true' });
  const { run, loading: busy } = useMutation();
  const [editing, setEditing] = useState(null); // { kind, item }
  const [deact, setDeact] = useState(null); // { kind, item }

  const activeTab = tab === 'subjects' ? subj : combos;
  const status = (a) => <Badge tone={a.isActive !== false ? 'green' : 'gray'}>{a.isActive !== false ? t('status.active') : t('admin.struct.inactive')}</Badge>;

  const doDeactivate = async () => {
    const path = deact.kind === 'subject' ? 'subjects' : 'combinations';
    const res = await run((api) => api.delete(`/${path}/${deact.item._id}`), { success: t('admin.struct.deactivated') });
    if (res) { setDeact(null); (deact.kind === 'subject' ? subj : combos).reload(); }
  };
  const actions = (kind) => (a) => (
    <div className="flex gap-1.5">
      <Button size="sm" variant="secondary" onClick={() => setEditing({ kind, item: a })}><Pencil className="h-4 w-4" />{t('action.edit')}</Button>
      {isAdmin && a.isActive !== false && <Button size="sm" variant="ghost" onClick={() => setDeact({ kind, item: a })}><Power className="h-4 w-4" />{t('admin.struct.deactivate')}</Button>}
    </div>
  );

  const subjectCols = [
    { key: 'name', header: t('label.name'), render: (s) => <span className="font-medium text-slate-900">{s.name}</span> },
    { key: 'code', header: t('admin.struct.code'), render: (s) => s.code || '—' },
    { key: 'levels', header: t('admin.struct.levels'), render: (s) => <div className="flex gap-1">{(s.levels || []).map((l) => <Badge key={l} tone="teal">{l}</Badge>)}</div> },
    { key: 'topics', header: t('admin.struct.topicsCount'), render: (s) => s.topics?.length || 0 },
    { key: 'active', header: t('label.status'), render: status },
    { key: 'a', header: '', render: actions('subject') },
  ];
  const comboCols = [
    { key: 'name', header: t('label.name'), render: (c) => <span className="font-medium text-slate-900">{c.name}</span> },
    { key: 'code', header: t('admin.struct.code'), render: (c) => c.code },
    { key: 'level', header: t('label.level'), render: (c) => c.level ? <Badge tone="teal">{c.level}</Badge> : '—' },
    { key: 'subjects', header: t('label.subject'), render: (c) => <span className="text-xs text-slate-600">{(c.subjects || []).map((s) => s.name).join(', ')}</span> },
    { key: 'active', header: t('label.status'), render: status },
    { key: 'a', header: '', render: actions('combination') },
  ];

  const saved = (r) => { setEditing(null); r.reload(); };

  return (
    <div>
      <PageHeader title={t('admin.struct.title')} subtitle={t('admin.struct.subtitle')}
        actions={canAdd && <Button onClick={() => setEditing({ kind: tab === 'subjects' ? 'subject' : 'combination', item: null })}><Plus className="h-4 w-4" />{tab === 'subjects' ? t('admin.struct.newSubject') : t('admin.struct.newCombo')}</Button>} />
      <p className="mb-4 flex gap-2 rounded-lg bg-sky-50 p-3 text-sm text-sky-800"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{t('admin.struct.note')}</p>
      <Tabs value={tab} onChange={setTab} tabs={[
        { value: 'subjects', label: t('admin.struct.subjects'), count: subj.data?.length },
        { value: 'combinations', label: t('admin.struct.combinations'), count: combos.data?.length },
      ]} />
      <DataState loading={activeTab.loading} error={activeTab.error} onRetry={activeTab.reload} empty={!activeTab.data?.length} emptyProps={{ icon: Layers, title: t('state.empty') }}>
        <Table columns={tab === 'subjects' ? subjectCols : comboCols} rows={activeTab.data || []} />
      </DataState>
      {editing?.kind === 'subject' && <SubjectForm key={editing.item?._id || 'new'} item={editing.item} onClose={() => setEditing(null)} onSaved={() => saved(subj)} />}
      {editing?.kind === 'combination' && <CombinationForm key={editing.item?._id || 'new'} item={editing.item} subjects={subj.data || []} onClose={() => setEditing(null)} onSaved={() => saved(combos)} />}
      <ConfirmDialog open={!!deact} onClose={() => setDeact(null)} onConfirm={doDeactivate} loading={busy} title={t('admin.struct.deactivate')} confirmLabel={t('admin.struct.deactivate')}
        message={deact ? t('admin.struct.confirmDeactivate', { name: deact.item.name }) : ''} />
    </div>
  );
}
