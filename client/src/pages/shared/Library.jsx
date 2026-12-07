import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Eye, Library as LibraryIcon } from 'lucide-react';
import { useT } from '../../i18n';
import { useAuth } from '../../contexts/AuthContext';
import { useConfig } from '../../contexts/ConfigContext';
import { useFetch, useDebounced } from '../../hooks/useFetch';
import { useLinks } from '../../components/common';
import { Badge, Card, DataState, PageHeader, Pagination, Select, SearchInput, Input } from '../../components/ui';
import { BookmarkButton, Page, TypeIcon, useLangLabel, useTypeLabel } from '../../components/discovery/shared';

const EMPTY = { q: '', level: '', year: '', subject: '', type: '', category: '', language: '', topic: '', sort: '-createdAt' };

function ResourceCard({ r, bookmarked, onBookmark, href }) {
  const t = useT();
  const typeLabel = useTypeLabel();
  const langLabel = useLangLabel();
  return (
    <Card padded={false} className="flex flex-col transition hover:shadow-md">
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex items-start justify-between gap-2">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700"><TypeIcon type={r.type} /></span>
          <BookmarkButton targetType="resource" target={r._id} value={bookmarked} onChange={(v) => onBookmark(r._id, v)} />
        </div>
        <h3 className="line-clamp-2 font-semibold text-slate-900"><Link to={href} className="hover:text-brand-700 focus-visible:underline">{r.title}</Link></h3>
        <p className="mt-1 text-sm text-slate-500">{r.subject?.name}{r.topic ? ` · ${r.topic}` : ''}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Badge tone="teal">{typeLabel(r.type)}</Badge>
          <Badge>{r.level}{r.year ? ` · ${r.year}` : ''}</Badge>
          <Badge tone="blue">{langLabel(r.language)}</Badge>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">
        <span className="truncate">{r.uploadedBy?.name ? t('disc.lib.by', { name: r.uploadedBy.name }) : ''}</span>
        <span className="flex shrink-0 items-center gap-3">
          <span className="flex items-center gap-1" title={t('disc.lib.views')}><Eye className="h-3.5 w-3.5" aria-hidden="true" />{r.views || 0}</span>
          <span className="flex items-center gap-1" title={t('disc.lib.downloads')}><Download className="h-3.5 w-3.5" aria-hidden="true" />{r.downloads || 0}</span>
        </span>
      </div>
    </Card>
  );
}

function RecentStrip({ href }) {
  const t = useT();
  const { data } = useFetch('/resources/recent');
  if (!data?.length) return null;
  return (
    <section className="mb-6" aria-labelledby="recent-h">
      <h2 id="recent-h" className="mb-2 text-sm font-semibold text-slate-700">{t('disc.lib.recent')}</h2>
      <ul className="flex gap-3 overflow-x-auto pb-2">
        {data.map((r) => (
          <li key={r._id} className="w-56 shrink-0">
            <Link to={href(r._id)} className="flex h-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 hover:border-brand-300">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700"><TypeIcon type={r.type} /></span>
              <span className="min-w-0"><span className="line-clamp-1 block text-sm font-medium text-slate-800">{r.title}</span><span className="block truncate text-xs text-slate-500">{r.subject?.name}</span></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Library() {
  const t = useT();
  const { user } = useAuth();
  const { config } = useConfig();
  const links = useLinks();
  const typeLabel = useTypeLabel();
  const langLabel = useLangLabel();
  const [f, setF] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [marks, setMarks] = useState({});
  const q = useDebounced(f.q);
  const topic = useDebounced(f.topic);

  const set = (patch) => { setF((s) => ({ ...s, ...patch })); setPage(1); };
  const subjects = useFetch('/subjects', { level: f.level });
  const params = { ...f, q, topic, page, limit: 12 };
  const { data, meta, loading, error, reload } = useFetch('/resources', params);
  const bm = useFetch('/bookmarks', { type: 'resource' }, { enabled: !!user });
  const bookmarkedIds = useMemo(() => new Set((bm.data || []).map((b) => String(b.target?._id || b.target))), [bm.data]);
  const isMarked = (id) => (id in marks ? marks[id] : bookmarkedIds.has(String(id)));
  const years = f.level ? config.years?.[f.level] || [] : Object.values(config.years || {}).flat();
  const filtered = f.level || f.year || f.subject || f.type || f.category || f.language || f.topic || f.q;

  return (
    <Page wide>
      <PageHeader title={t('nav.library')} subtitle={t('disc.lib.subtitle')} />
      {user && <RecentStrip href={(id) => `${links.library}/${id}`} />}
      <Card className="mb-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <span className="label">{t('label.search')}</span>
            <SearchInput value={f.q} onChange={(v) => set({ q: v })} placeholder={t('disc.lib.searchPh')} />
          </div>
          <Select label={t('label.level')} value={f.level} onChange={(e) => set({ level: e.target.value, year: '', subject: '' })} placeholder={t('label.all')} options={config.levels} />
          <Select label={t('label.year')} value={f.year} onChange={(e) => set({ year: e.target.value })} placeholder={t('label.all')} options={years} />
          <Select label={t('label.subject')} value={f.subject} onChange={(e) => set({ subject: e.target.value })} placeholder={t('label.all')} options={(subjects.data || []).map((s) => ({ value: s._id, label: s.name }))} />
          <Select label={t('label.type')} value={f.type} onChange={(e) => set({ type: e.target.value })} placeholder={t('label.all')} options={config.resourceTypes.map((v) => ({ value: v, label: typeLabel(v) }))} />
          <Select label={t('label.category')} value={f.category} onChange={(e) => set({ category: e.target.value })} placeholder={t('label.all')} options={config.categories} />
          <Select label={t('label.language')} value={f.language} onChange={(e) => set({ language: e.target.value })} placeholder={t('label.all')} options={config.languages.map((v) => ({ value: v, label: langLabel(v) }))} />
          <Input label={t('label.topic')} value={f.topic} onChange={(e) => set({ topic: e.target.value })} placeholder={t('disc.lib.topicPh')} maxLength={100} />
          <Select label={t('disc.lib.sort')} value={f.sort} onChange={(e) => set({ sort: e.target.value })}
            options={[{ value: '-createdAt', label: t('disc.lib.sortNew') }, { value: '-views', label: t('disc.lib.sortViews') }, { value: '-downloads', label: t('disc.lib.sortDownloads') }, { value: 'title', label: t('disc.lib.sortTitle') }]} />
        </div>
        {filtered && <div className="mt-3 text-right"><button type="button" className="btn-ghost btn-sm" onClick={() => { setF(EMPTY); setPage(1); }}>{t('action.reset')}</button></div>}
      </Card>

      <DataState loading={loading && !data} error={error} onRetry={reload} empty={!!data && data.length === 0}
        emptyProps={{ icon: LibraryIcon, title: t('disc.lib.emptyTitle'), text: t('disc.lib.emptyText') }}>
        <div className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${loading ? 'opacity-60' : ''}`} aria-busy={loading}>
          {(data || []).map((r) => <ResourceCard key={r._id} r={r} href={`${links.library}/${r._id}`} bookmarked={isMarked(r._id)} onBookmark={(id, v) => setMarks((m) => ({ ...m, [id]: v }))} />)}
        </div>
        <Pagination meta={meta} onPage={setPage} />
      </DataState>
    </Page>
  );
}
