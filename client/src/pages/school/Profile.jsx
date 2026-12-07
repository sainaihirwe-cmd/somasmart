import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Megaphone } from 'lucide-react';
import { useT } from '../../i18n';
import { useAuth } from '../../contexts/AuthContext';
import { useConfig } from '../../contexts/ConfigContext';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { api } from '../../services/api';
import { Button, Card, Checkbox, EmptyState, ErrorState, Field, Input, PageHeader, PageLoader, Select, Textarea } from '../../components/ui';
import { VerificationBanner, useMySchool } from '../../components/school/shared';

const idOf = (v) => (v && typeof v === 'object' ? v._id : v);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URLRE = /^https?:\/\/\S+$/i;

function ChecklistGroup({ legend, items, selected, onToggle, empty }) {
  return (
    <fieldset>
      <legend className="label">{legend}</legend>
      {items.length === 0 ? <p className="text-sm text-slate-500">{empty}</p> : (
        <div className="grid max-h-52 gap-2 overflow-y-auto rounded-lg border border-slate-200 p-3 sm:grid-cols-2">
          {items.map((it) => <Checkbox key={it._id} label={it.label} checked={selected.includes(it._id)} onChange={() => onToggle(it._id)} />)}
        </div>
      )}
    </fieldset>
  );
}

function SchoolForm({ school, onSaved }) {
  const t = useT();
  const { config } = useConfig();
  const { run, loading, fieldErrors } = useMutation();
  const subjects = useFetch('/subjects');
  const combos = useFetch('/combinations');
  const [f, setF] = useState(() => ({
    name: school?.name || '', code: school?.code || '', description: school?.description || '', district: school?.district || '', sector: school?.sector || '',
    type: school?.type || 'public', levels: school?.levels || [], subjects: (school?.subjects || []).map(idOf), combinations: (school?.combinations || []).map(idOf),
    email: school?.email || '', phone: school?.phone || '', website: school?.website || '', logoUrl: school?.logoUrl || '',
  }));
  const [errors, setErrors] = useState({});
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const err = (k) => errors[k] || fieldErrors[k];
  const toggle = (k, v) => set(k, f[k].includes(v) ? f[k].filter((x) => x !== v) : [...f[k], v]);

  const visSubjects = (subjects.data || []).filter((s) => !f.levels.length || s.levels?.some((l) => f.levels.includes(l)));
  const visCombos = (combos.data || []).filter((c) => !f.levels.length || !c.level || f.levels.includes(c.level));

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = t('school.val.name');
    if (f.email.trim() && !EMAIL.test(f.email.trim())) er.email = t('school.val.email');
    if (f.website.trim() && !URLRE.test(f.website.trim())) er.website = t('teach.val.url');
    if (f.logoUrl.trim() && !URLRE.test(f.logoUrl.trim())) er.logoUrl = t('teach.val.url');
    setErrors(er);
    if (Object.keys(er).length) return;
    const body = { ...f, name: f.name.trim(), code: f.code.trim(), description: f.description.trim(), district: f.district.trim(), sector: f.sector.trim(), email: f.email.trim(), phone: f.phone.trim(), website: f.website.trim(), logoUrl: f.logoUrl.trim() };
    const res = await run(() => (school ? api.patch(`/schools/${school._id}`, body) : api.post('/schools', body)), { success: t(school ? 'state.saved' : 'school.profile.created') });
    if (res) onSaved();
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <Card className="space-y-4">
        <h2 className="text-base font-semibold">{t('school.profile.basics')}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t('school.profile.name')} required value={f.name} maxLength={150} onChange={(e) => set('name', e.target.value)} error={err('name')} />
          <Input label={t('school.profile.code')} value={f.code} maxLength={30} onChange={(e) => set('code', e.target.value)} error={err('code')} />
          <Input label={t('label.district')} value={f.district} maxLength={100} onChange={(e) => set('district', e.target.value)} error={err('district')} />
          <Input label={t('school.profile.sector')} value={f.sector} maxLength={100} onChange={(e) => set('sector', e.target.value)} error={err('sector')} />
          <Select label={t('label.type')} value={f.type} onChange={(e) => set('type', e.target.value)} options={['public', 'government-aided', 'private'].map((x) => ({ value: x, label: t(`school.type.${x}`) }))} error={err('type')} />
        </div>
        <Textarea label={t('label.description')} rows={3} maxLength={2000} value={f.description} onChange={(e) => set('description', e.target.value)} error={err('description')} />
      </Card>
      <Card className="space-y-4">
        <div><h2 className="text-base font-semibold">{t('school.profile.structure')}</h2><p className="text-sm text-slate-500">{t('school.profile.structureHint')}</p></div>
        <fieldset>
          <legend className="label">{t('school.profile.levels')}</legend>
          <div className="flex flex-wrap gap-4">{config.levels.map((l) => <Checkbox key={l} label={l} checked={f.levels.includes(l)} onChange={() => toggle('levels', l)} />)}</div>
          {err('levels') && <p role="alert" className="mt-1 text-xs text-red-600">{err('levels')}</p>}
        </fieldset>
        {subjects.error ? <ErrorState message={subjects.error} onRetry={subjects.reload} /> : (
          <ChecklistGroup legend={t('school.profile.subjects')} items={visSubjects.map((s) => ({ _id: s._id, label: s.name }))} selected={f.subjects} onToggle={(id) => toggle('subjects', id)} empty={subjects.loading ? t('state.loading') : t('school.profile.noSubjects')} />
        )}
        {combos.error ? null : (
          <ChecklistGroup legend={t('school.profile.combinations')} items={visCombos.map((c) => ({ _id: c._id, label: `${c.code} – ${c.name}` }))} selected={f.combinations} onToggle={(id) => toggle('combinations', id)} empty={combos.loading ? t('state.loading') : t('school.profile.noCombinations')} />
        )}
      </Card>
      <Card className="space-y-4">
        <h2 className="text-base font-semibold">{t('school.profile.contact')}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label={t('label.email')} type="email" value={f.email} onChange={(e) => set('email', e.target.value)} error={err('email')} />
          <Input label={t('label.phone')} type="tel" value={f.phone} maxLength={30} onChange={(e) => set('phone', e.target.value)} error={err('phone')} />
          <Input label={t('school.profile.website')} type="url" placeholder="https://" value={f.website} onChange={(e) => set('website', e.target.value)} error={err('website')} />
          <Input label={t('school.profile.logoUrl')} type="url" placeholder="https://" value={f.logoUrl} onChange={(e) => set('logoUrl', e.target.value)} error={err('logoUrl')} />
        </div>
      </Card>
      <div className="flex justify-end"><Button type="submit" loading={loading}>{school ? t('action.saveChanges') : t('school.profile.createBtn')}</Button></div>
    </form>
  );
}

function AnnouncementCard({ schoolId }) {
  const t = useT();
  const { run, loading, fieldErrors } = useMutation();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [errors, setErrors] = useState({});
  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (title.trim().length < 3) er.title = t('teach.val.title3');
    if (body.trim().length < 3) er.body = t('school.val.body');
    setErrors(er);
    if (Object.keys(er).length) return;
    const res = await run(() => api.post(`/schools/${schoolId}/announcements`, { title: title.trim(), body: body.trim() }), { success: t('school.announce.sent') });
    if (res) { setTitle(''); setBody(''); }
  };
  return (
    <Card>
      <h2 className="flex items-center gap-2 text-base font-semibold"><Megaphone className="h-5 w-5 text-brand-600" aria-hidden="true" />{t('school.announce.title')}</h2>
      <p className="mb-4 mt-1 text-sm text-slate-500">{t('school.announce.hint')}</p>
      <form onSubmit={submit} noValidate className="space-y-3">
        <Input label={t('label.title')} required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title || fieldErrors.title} />
        <Textarea label={t('school.announce.body')} required rows={4} maxLength={5000} value={body} onChange={(e) => setBody(e.target.value)} error={errors.body || fieldErrors.body} />
        <div className="flex justify-end"><Button type="submit" loading={loading}>{t('school.announce.send')}</Button></div>
      </form>
    </Card>
  );
}

export default function SchoolProfile() {
  const t = useT();
  const { user } = useAuth();
  const { school, loading, error, reload } = useMySchool();
  if (user.role === 'admin') {
    return <div><PageHeader title={t('school.profile.title')} /><EmptyState title={t('school.profile.adminTitle')} text={t('school.profile.adminText')} action={<Link to="/app/admin/schools" className="btn-primary">{t('nav.adminSchools')}</Link>} /></div>;
  }
  if (loading) return <PageLoader />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader title={t('school.profile.title')} subtitle={t(school ? 'school.profile.subtitle' : 'school.profile.subtitleNew')} />
      {school && <VerificationBanner school={school} />}
      <SchoolForm key={school?._id || 'new'} school={school} onSaved={reload} />
      {school && <AnnouncementCard schoolId={school._id} />}
    </div>
  );
}
