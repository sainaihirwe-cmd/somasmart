import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BookOpen, CalendarDays, CheckCheck, ClipboardCheck, GraduationCap, Info, Library, Megaphone, MessageSquare, Pin, School, Trash2, UserCog } from 'lucide-react';
import { useFetch } from '../../hooks/useFetch';
import { useMutation } from '../../hooks/useMutation';
import { useI18n } from '../../i18n';
import { api } from '../../services/api';
import { Badge, Button, Card, DataState, PageHeader, Pagination, Select, Tabs } from '../../components/ui';
import { formatDateTime } from '../../utils/format';

const ICONS = { exam: ClipboardCheck, course: BookOpen, resource: Library, scholarship: GraduationCap, study: CalendarDays, account: UserCog, announcement: Megaphone, school: School, message: MessageSquare, system: Info };
const TYPES = Object.keys(ICONS);
const safeLink = (l) => (typeof l === 'string' && l.startsWith('/') && !l.startsWith('//') ? l : null);

function NotificationList() {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [type, setType] = useState('');
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload, setData } = useFetch('/notifications', { page, unread: unreadOnly ? 'true' : '', type });
  const { run } = useMutation();

  const open = async (n) => {
    if (!n.read) {
      setData((l) => (l || []).map((x) => (x._id === n._id ? { ...x, read: true } : x)));
      api.patch(`/notifications/${n._id}/read`).catch(() => {});
    }
    const link = safeLink(n.link);
    if (link) navigate(link);
  };
  const markAll = async () => { if (await run((a) => a.patch('/notifications/read-all'), { success: t('account.notif.allRead') })) reload(); };
  const remove = async (n) => { if (await run((a) => a.delete(`/notifications/${n._id}`), { success: t('state.deleted') })) reload(); };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5" role="group" aria-label={t('label.status')}>
            {[[false, 'label.all'], [true, 'account.notif.unread']].map(([v, k]) => (
              <button key={k} type="button" aria-pressed={unreadOnly === v} onClick={() => { setUnreadOnly(v); setPage(1); }} className={`rounded-md px-3 py-1.5 text-sm font-medium ${unreadOnly === v ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}>{t(k)}{v && meta?.unread ? ` (${meta.unread})` : ''}</button>
            ))}
          </div>
          <Select className="w-44" aria-label={t('label.type')} value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} placeholder={t('account.notif.allTypes')} options={TYPES.map((v) => ({ value: v, label: t(`account.notif.type.${v}`) }))} />
        </div>
        <Button variant="secondary" size="sm" onClick={markAll} disabled={!meta?.unread}><CheckCheck className="h-4 w-4" aria-hidden="true" />{t('action.markAllRead')}</Button>
      </div>
      <DataState loading={loading && !data} error={error} onRetry={reload} empty={data && data.length === 0} emptyProps={{ icon: Bell, title: t('notif.none'), text: t('account.notif.emptyText') }}>
        <ul className="space-y-2">
          {(data || []).map((n) => {
            const Icon = ICONS[n.type] || Bell;
            const link = safeLink(n.link);
            return (
              <li key={n._id} className={`flex items-start gap-3 rounded-xl border p-3 ${n.read ? 'border-slate-200 bg-white' : 'border-brand-200 bg-brand-50'}`}>
                <div className={`mt-0.5 rounded-lg p-2 ${n.read ? 'bg-slate-100 text-slate-500' : 'bg-brand-100 text-brand-700'}`}><Icon className="h-5 w-5" aria-hidden="true" /></div>
                <button type="button" onClick={() => open(n)} className="min-w-0 flex-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500" aria-label={`${n.title}${link ? `. ${t('account.notif.open')}` : ''}`}>
                  <p className={`text-sm ${n.read ? 'text-slate-800' : 'font-semibold text-slate-900'}`}>{n.title}{!n.read && <span className="sr-only"> ({t('account.notif.unread')})</span>}</p>
                  {n.body && <p className="mt-0.5 line-clamp-2 text-sm text-slate-600">{n.body}</p>}
                  <p className="mt-1 text-xs text-slate-400">{formatDateTime(n.createdAt, lang)} · {t(`account.notif.type.${n.type}`)}</p>
                </button>
                <Button size="sm" variant="ghost" onClick={() => remove(n)} aria-label={`${t('action.delete')}: ${n.title}`}><Trash2 className="h-4 w-4 text-slate-500" /></Button>
              </li>
            );
          })}
        </ul>
        <Pagination meta={meta} onPage={setPage} />
      </DataState>
    </>
  );
}

function Announcements() {
  const { t, lang } = useI18n();
  const [page, setPage] = useState(1);
  const { data, meta, loading, error, reload } = useFetch('/announcements', { page });
  return (
    <DataState loading={loading} error={error} onRetry={reload} empty={data && data.length === 0} emptyProps={{ icon: Megaphone, title: t('account.notif.noAnnouncements') }}>
      <ul className="space-y-3">
        {(data || []).map((a) => (
          <li key={a._id}>
            <Card>
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold text-slate-900">{a.title}</h3>
                {a.pinned && <Badge tone="amber"><Pin className="h-3 w-3" aria-hidden="true" />{t('account.notif.pinned')}</Badge>}
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{a.body}</p>
              <p className="mt-3 text-xs text-slate-400">{a.author?.name ? `${a.author.name} · ` : ''}{formatDateTime(a.createdAt, lang)}</p>
            </Card>
          </li>
        ))}
      </ul>
      <Pagination meta={meta} onPage={setPage} />
    </DataState>
  );
}

export default function Notifications() {
  const { t } = useI18n();
  const [tab, setTab] = useState('notifications');
  return (
    <div>
      <PageHeader title={t('notif.title')} subtitle={t('account.notif.subtitle')} />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'notifications', label: t('notif.title') }, { value: 'announcements', label: t('account.notif.announcements') }]} />
      {tab === 'notifications' ? <NotificationList /> : <Announcements />}
    </div>
  );
}
