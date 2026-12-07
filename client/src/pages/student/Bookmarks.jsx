import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, BookmarkX } from 'lucide-react';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { useI18n } from '../../i18n';
import { Badge, Button, Card, ConfirmDialog, DataState, PageHeader, Tabs } from '../../components/ui';
import { daysUntil, formatDate } from '../../utils/format';

const ROUTES = { resource: '/app/library', scholarship: '/app/scholarships', course: '/app/courses' };
const TABS = [['', 'label.all'], ['resource', 'student.bookmarks.resources'], ['scholarship', 'student.bookmarks.scholarships'], ['course', 'student.bookmarks.courses']];

export default function Bookmarks() {
  const { t, lang } = useI18n();
  const [type, setType] = useState('');
  const { data, loading, error, reload, setData } = useFetch('/bookmarks', { type });
  const { run, loading: removing } = useMutation();
  const [toRemove, setToRemove] = useState(null);

  const remove = async () => {
    const res = await run((api) => api.post('/bookmarks/toggle', { targetType: toRemove.targetType, target: toRemove.target._id }), { success: t('student.bookmarks.removed') });
    if (res) { setData((list) => (list || []).filter((b) => b._id !== toRemove._id)); setToRemove(null); }
  };

  return (
    <div>
      <PageHeader title={t('student.bookmarks.title')} subtitle={t('student.bookmarks.subtitle')} />
      <Tabs value={type} onChange={setType} tabs={TABS.map(([value, key]) => ({ value, label: t(key) }))} />
      <DataState loading={loading} error={error} onRetry={reload} empty={data && data.length === 0}
        emptyProps={{ icon: Bookmark, title: t('student.bookmarks.empty'), text: t('student.bookmarks.emptyText'), action: <Link to="/app/library" className="btn-primary">{t('student.bookmarks.explore')}</Link> }}>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {(data || []).map((b) => {
            const x = b.target;
            const left = x.deadline ? daysUntil(x.deadline) : null;
            return (
              <li key={b._id}>
                <Card className="flex h-full flex-col">
                  <div className="mb-2 flex items-center gap-2"><Badge tone="teal">{t(`student.bookmarks.kind.${b.targetType}`)}</Badge>{x.level && <Badge>{x.level}</Badge>}{x.type && <Badge>{x.type.replace(/_/g, ' ')}</Badge>}</div>
                  <Link to={`${ROUTES[b.targetType]}/${x._id}`} className="font-semibold text-slate-900 hover:text-brand-700 hover:underline">{x.title}</Link>
                  {x.organization && <p className="mt-1 text-sm text-slate-500">{x.organization}</p>}
                  {x.deadline && <p className={`mt-1 text-xs ${left !== null && left < 0 ? 'text-red-600' : 'text-slate-500'}`}>{t('student.bookmarks.deadline', { date: formatDate(x.deadline, lang) })}{left !== null && left < 0 ? ` · ${t('student.bookmarks.passed')}` : ''}</p>}
                  <div className="mt-auto pt-4">
                    <Button size="sm" variant="ghost" onClick={() => setToRemove(b)} aria-label={`${t('student.bookmarks.remove')}: ${x.title}`}><BookmarkX className="h-4 w-4" aria-hidden="true" />{t('student.bookmarks.remove')}</Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      </DataState>
      <ConfirmDialog open={!!toRemove} onClose={() => setToRemove(null)} onConfirm={remove} loading={removing} title={t('student.bookmarks.removeTitle')} message={t('student.bookmarks.removeText', { title: toRemove?.target?.title || '' })} confirmLabel={t('action.remove')} />
    </div>
  );
}
