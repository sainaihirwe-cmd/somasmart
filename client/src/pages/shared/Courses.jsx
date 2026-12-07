import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, GraduationCap, Users } from 'lucide-react';
import { useT } from '../../i18n';
import { useAuth } from '../../contexts/AuthContext';
import { useConfig } from '../../contexts/ConfigContext';
import { useFetch, useDebounced } from '../../hooks/useFetch';
import { useLinks } from '../../components/common';
import { Badge, Card, DataState, PageHeader, Pagination, ProgressBar, SearchInput, Select, Tabs } from '../../components/ui';
import { Page, useLangLabel } from '../../components/discovery/shared';

const EMPTY = { q: '', level: '', year: '', subject: '', language: '' };

function CourseCard({ c, href, children }) {
  const t = useT();
  const langLabel = useLangLabel();
  return (
    <Card padded={false} className="flex flex-col transition hover:shadow-md">
      <div className="flex-1 p-4">
        <div className="mb-2 flex flex-wrap gap-1.5"><Badge tone="teal">{c.subject?.name}</Badge><Badge>{c.level}{c.year ? ` · ${c.year}` : ''}</Badge>{c.language && <Badge tone="blue">{langLabel(c.language)}</Badge>}</div>
        <h3 className="line-clamp-2 font-semibold text-slate-900"><Link to={href} className="hover:text-brand-700 focus-visible:underline">{c.title}</Link></h3>
        <p className="mt-1 text-sm text-slate-500">{c.teacher?.name ? t('disc.course.by', { name: c.teacher.name }) : ''}</p>
        {children}
      </div>
      <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">
        <span className="flex items-center gap-1"><BookOpen className="h-3.5 w-3.5" aria-hidden="true" />{t('disc.course.lessons', { count: c.lessonCount || 0 })}</span>
        {c.enrolledCount !== undefined && <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" aria-hidden="true" />{t('disc.course.enrolled', { count: c.enrolledCount || 0 })}</span>}
      </div>
    </Card>
  );
}

function Browse({ links }) {
  const t = useT();
  const { config } = useConfig();
  const langLabel = useLangLabel();
  const [f, setF] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const q = useDebounced(f.q);
  const set = (p) => { setF((s) => ({ ...s, ...p })); setPage(1); };
  const subjects = useFetch('/subjects', { level: f.level });
  const { data, meta, loading, error, reload } = useFetch('/courses', { ...f, q, page, limit: 12 });
  const years = f.level ? config.years?.[f.level] || [] : Object.values(config.years || {}).flat();
  return (
    <>
      <Card className="mb-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="sm:col-span-2 lg:col-span-1"><span className="label">{t('label.search')}</span><SearchInput value={f.q} onChange={(v) => set({ q: v })} placeholder={t('disc.course.searchPh')} /></div>
          <Select label={t('label.level')} value={f.level} onChange={(e) => set({ level: e.target.value, year: '', subject: '' })} placeholder={t('label.all')} options={config.levels} />
          <Select label={t('label.year')} value={f.year} onChange={(e) => set({ year: e.target.value })} placeholder={t('label.all')} options={years} />
          <Select label={t('label.subject')} value={f.subject} onChange={(e) => set({ subject: e.target.value })} placeholder={t('label.all')} options={(subjects.data || []).map((s) => ({ value: s._id, label: s.name }))} />
          <Select label={t('label.language')} value={f.language} onChange={(e) => set({ language: e.target.value })} placeholder={t('label.all')} options={config.languages.map((v) => ({ value: v, label: langLabel(v) }))} />
        </div>
      </Card>
      <DataState loading={loading && !data} error={error} onRetry={reload} empty={!!data && data.length === 0}
        emptyProps={{ icon: GraduationCap, title: t('disc.course.emptyTitle'), text: t('disc.course.emptyText') }}>
        <div className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
          {(data || []).map((c) => <CourseCard key={c._id} c={c} href={`${links.courses}/${c._id}`} />)}
        </div>
        <Pagination meta={meta} onPage={setPage} />
      </DataState>
    </>
  );
}

function MyCourses({ links, onBrowse }) {
  const t = useT();
  const { data, loading, error, reload } = useFetch('/courses/enrolled/me');
  return (
    <DataState loading={loading} error={error} onRetry={reload} empty={!!data && data.length === 0}
      emptyProps={{ icon: GraduationCap, title: t('disc.course.myEmptyTitle'), text: t('disc.course.myEmptyText'), action: <button type="button" className="btn-primary" onClick={onBrowse}>{t('disc.course.browse')}</button> }}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(data || []).map((e) => (
          <CourseCard key={e._id} c={e.course} href={`${links.courses}/${e.course._id}`}>
            <div className="mt-3">
              {e.status === 'pending'
                ? <Badge tone="amber">{t('disc.course.pending')}</Badge>
                : <ProgressBar value={e.progress || 0} tone={e.status === 'completed' ? 'green' : 'teal'} label={t('label.progress')} />}
            </div>
          </CourseCard>
        ))}
      </div>
    </DataState>
  );
}

export default function Courses() {
  const t = useT();
  const { user } = useAuth();
  const links = useLinks();
  const [tab, setTab] = useState('mine');
  const showMine = links.inApp && user?.role === 'student';
  return (
    <Page wide>
      <PageHeader title={t('nav.courses')} subtitle={t('disc.course.subtitle')} />
      {showMine && <Tabs value={tab} onChange={setTab} tabs={[{ value: 'mine', label: t('disc.course.tabMine') }, { value: 'browse', label: t('disc.course.tabBrowse') }]} />}
      {showMine && tab === 'mine' ? <MyCourses links={links} onBrowse={() => setTab('browse')} /> : <Browse links={links} />}
    </Page>
  );
}
