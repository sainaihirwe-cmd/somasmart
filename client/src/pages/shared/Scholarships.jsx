import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Building2, CalendarDays, ClipboardList, Globe2, MapPin, Wallet } from 'lucide-react';
import { useI18n, useT } from '../../i18n';
import { useAuth } from '../../contexts/AuthContext';
import { useConfig } from '../../contexts/ConfigContext';
import { useFetch, useDebounced } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { useLinks } from '../../components/common';
import { Badge, Button, Card, Checkbox, DataState, Input, Modal, PageHeader, Pagination, SearchInput, Select, StatusBadge, Tabs } from '../../components/ui';
import { BookmarkButton, DeadlineBadge, Disclaimer, Page, VerificationBadge } from '../../components/discovery/shared';
import TrackControl, { useStatusOptions } from '../../components/discovery/TrackControl';
import { formatDate } from '../../utils/format';

const LEVELS = ['Secondary', 'Undergraduate', 'Masters', 'PhD', 'Vocational', 'Any'];
const EMPTY = { q: '', level: '', country: '', international: '', upcoming: true, verified: false };

function ScholarshipCard({ s, href, bookmarked, onBookmark }) {
  const t = useT();
  const { lang } = useI18n();
  return (
    <Card padded={false} className="flex flex-col transition hover:shadow-md">
      <div className="flex-1 p-4">
        <div className="mb-2 flex items-start justify-between gap-2">
          <div className="flex flex-wrap gap-1.5"><VerificationBadge status={s.verificationStatus} verifiedAt={s.verifiedAt} /><DeadlineBadge deadline={s.deadline} /></div>
          <BookmarkButton targetType="scholarship" target={s._id} value={bookmarked} onChange={(v) => onBookmark(s._id, v)} />
        </div>
        <h3 className="line-clamp-2 font-semibold text-slate-900"><Link to={href} className="hover:text-brand-700 focus-visible:underline">{s.title}</Link></h3>
        <ul className="mt-3 space-y-1 text-sm text-slate-600">
          <li className="flex items-center gap-2"><Building2 className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" /><span className="truncate">{s.organization}</span></li>
          {s.country && <li className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />{s.country}{s.isInternational ? ` · ${t('disc.sch.international')}` : ''}</li>}
          <li className="flex items-center gap-2"><Award className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />{t(`disc.sch.level.${s.educationLevel || 'Any'}`)}</li>
          {s.funding && <li className="flex items-start gap-2"><Wallet className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" /><span className="line-clamp-2">{s.funding}</span></li>}
          {s.deadline && <li className="flex items-center gap-2"><CalendarDays className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />{formatDate(s.deadline, lang)}</li>}
        </ul>
      </div>
      <div className="border-t border-slate-100 px-4 py-2.5"><Link to={href} className="text-sm font-semibold text-brand-700 hover:underline">{t('disc.sch.viewDetails')}</Link></div>
    </Card>
  );
}

function Discover({ links }) {
  const t = useT();
  const { user } = useAuth();
  const [f, setF] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [marks, setMarks] = useState({});
  const q = useDebounced(f.q);
  const country = useDebounced(f.country);
  const set = (p) => { setF((s) => ({ ...s, ...p })); setPage(1); };
  const params = { q, level: f.level, country, international: f.international, upcoming: f.upcoming ? 'true' : '', verified: f.verified ? 'true' : '', sort: 'deadline', page, limit: 12 };
  const { data, meta, loading, error, reload } = useFetch('/scholarships', params);
  const bm = useFetch('/bookmarks', { type: 'scholarship' }, { enabled: !!user });
  const ids = useMemo(() => new Set((bm.data || []).map((b) => String(b.target?._id || b.target))), [bm.data]);
  const isMarked = (id) => (id in marks ? marks[id] : ids.has(String(id)));

  return (
    <>
      <Card className="mb-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2"><span className="label">{t('label.search')}</span><SearchInput value={f.q} onChange={(v) => set({ q: v })} placeholder={t('disc.sch.searchPh')} /></div>
          <Select label={t('label.level')} value={f.level} onChange={(e) => set({ level: e.target.value })} placeholder={t('label.all')} options={LEVELS.map((l) => ({ value: l, label: t(`disc.sch.level.${l}`) }))} />
          <Input label={t('disc.sch.country')} value={f.country} onChange={(e) => set({ country: e.target.value })} maxLength={60} />
          <Select label={t('disc.sch.scope')} value={f.international} onChange={(e) => set({ international: e.target.value })} placeholder={t('label.all')}
            options={[{ value: 'true', label: t('disc.sch.international') }, { value: 'false', label: t('disc.sch.local') }]} />
          <div className="flex flex-col justify-end gap-2 sm:col-span-2 lg:col-span-3 sm:flex-row sm:items-end sm:gap-6">
            <Checkbox label={t('disc.sch.onlyUpcoming')} checked={f.upcoming} onChange={(e) => set({ upcoming: e.target.checked })} />
            <Checkbox label={t('disc.sch.onlyVerified')} checked={f.verified} onChange={(e) => set({ verified: e.target.checked })} />
            <button type="button" className="btn-ghost btn-sm sm:ml-auto" onClick={() => { setF(EMPTY); setPage(1); }}>{t('action.reset')}</button>
          </div>
        </div>
      </Card>
      <DataState loading={loading && !data} error={error} onRetry={reload} empty={!!data && data.length === 0}
        emptyProps={{ icon: Award, title: t('disc.sch.emptyTitle'), text: t('disc.sch.emptyText') }}>
        <div className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
          {(data || []).map((s) => <ScholarshipCard key={s._id} s={s} href={`${links.scholarships}/${s._id}`} bookmarked={isMarked(s._id)} onBookmark={(id, v) => setMarks((m) => ({ ...m, [id]: v }))} />)}
        </div>
        <Pagination meta={meta} onPage={setPage} />
      </DataState>
    </>
  );
}

function ApplicationRow({ a, href, onEdit, onStatus }) {
  const t = useT();
  const { lang } = useI18n();
  const options = useStatusOptions();
  const { run, loading } = useMutation();
  const s = a.scholarship;
  const change = async (status) => {
    const res = await run((api) => api.put(`/scholarships/${s._id}/track`, { status, notes: a.notes || '' }), { success: t('disc.track.saved') });
    if (res) onStatus(res.data.application);
  };
  return (
    <Card className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-2"><StatusBadge status={a.status} label={t(`disc.track.status.${a.status}`)} /><VerificationBadge status={s.verificationStatus} /><DeadlineBadge deadline={s.deadline} /></div>
        <Link to={href} className="font-semibold text-slate-900 hover:text-brand-700">{s.title}</Link>
        <p className="text-sm text-slate-500">{s.organization}{s.deadline ? ` · ${formatDate(s.deadline, lang)}` : ''}</p>
        {a.notes && <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-sm text-slate-600">{a.notes}</p>}
      </div>
      <div className="flex items-center gap-2">
        <select aria-label={t('label.status')} className="input w-auto" value={a.status} disabled={loading} onChange={(e) => change(e.target.value)}>
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <Button variant="secondary" size="sm" onClick={() => onEdit(a)}>{t('disc.track.notesEdit')}</Button>
      </div>
    </Card>
  );
}

function MyApplications({ links }) {
  const t = useT();
  const { config } = useConfig();
  const [filter, setFilter] = useState('');
  const [editing, setEditing] = useState(null);
  const { data, loading, error, reload, setData } = useFetch('/scholarships/applications/mine');
  const counts = useMemo(() => { const c = {}; (data || []).forEach((a) => { c[a.status] = (c[a.status] || 0) + 1; }); return c; }, [data]);
  const list = (data || []).filter((a) => !filter || a.status === filter);
  const patch = (app) => setData((d) => d.map((x) => (x._id === app._id ? { ...x, status: app.status, notes: app.notes } : x)));

  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label={t('label.status')}>
        {[{ value: '', label: t('label.all'), count: data?.length || 0 }, ...config.scholarshipStatuses.map((s) => ({ value: s, label: t(`disc.track.status.${s}`), count: counts[s] || 0 }))].map((c) => (
          <button key={c.value} type="button" aria-pressed={filter === c.value} onClick={() => setFilter(c.value)}
            className={`rounded-full border px-3 py-1 text-sm ${filter === c.value ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'}`}>{c.label} ({c.count})</button>
        ))}
      </div>
      <DataState loading={loading} error={error} onRetry={reload} empty={!!data && list.length === 0}
        emptyProps={{ icon: ClipboardList, title: t('disc.track.emptyTitle'), text: t('disc.track.emptyText') }}>
        <div className="space-y-3">{list.map((a) => <ApplicationRow key={a._id} a={a} href={`${links.scholarships}/${a.scholarship._id}`} onEdit={setEditing} onStatus={patch} />)}</div>
      </DataState>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.scholarship?.title || ''}>
        {editing && <TrackControl scholarshipId={editing.scholarship._id} application={editing} onChange={(app) => { if (app) patch(app); else { setData((d) => d.filter((x) => x._id !== editing._id)); } setEditing(null); }} />}
      </Modal>
    </>
  );
}

export default function Scholarships() {
  const t = useT();
  const { user } = useAuth();
  const links = useLinks();
  const [tab, setTab] = useState('discover');
  const isStudentApp = links.inApp && user?.role === 'student';
  return (
    <Page wide>
      <PageHeader title={t('nav.scholarships')} subtitle={t('disc.sch.subtitle')} actions={!links.inApp && <Badge tone="gray"><Globe2 className="h-3.5 w-3.5" aria-hidden="true" />{t('disc.sch.infoOnly')}</Badge>} />
      <Disclaimer />
      {isStudentApp && <Tabs value={tab} onChange={setTab} tabs={[{ value: 'discover', label: t('disc.sch.tabDiscover') }, { value: 'mine', label: t('disc.sch.tabMine') }]} />}
      {isStudentApp && tab === 'mine' ? <MyApplications links={links} /> : <Discover links={links} />}
    </Page>
  );
}
