import { Link } from 'react-router-dom';
import { FileCheck, Award, ShieldQuestion, Megaphone, BookOpen, Layers, Upload, Plus, ChevronRight } from 'lucide-react';
import { useT } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { Card, DataState, PageHeader, StatCard } from '../../components/ui';

function Callout({ icon: Icon, count, label, to }) {
  const t = useT();
  const hot = count > 0;
  return (
    <Link to={to} className={`card flex items-center gap-3 p-4 transition hover:shadow-md ${hot ? 'border-amber-300 bg-amber-50/50' : ''}`}>
      <Icon className={`h-6 w-6 ${hot ? 'text-amber-600' : 'text-slate-400'}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-2xl font-bold text-slate-900">{count}</p>
        <p className="text-sm text-slate-600">{label}</p>
      </div>
      <span className="sr-only">{t('action.open')}</span>
      <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
    </Link>
  );
}

export default function ContentDashboard() {
  const t = useT();
  const { data, loading, error, reload } = useFetch('/analytics/content');
  const r = data?.resources || {};
  const s = data?.scholarships || {};
  const n = (v) => v || 0;

  return (
    <div>
      <PageHeader title={t('admin.content.title')} subtitle={t('admin.content.subtitle')} />
      <DataState loading={loading} error={error} onRetry={reload} empty={!data} emptyProps={{ title: t('state.empty') }}>
        {data && (
          <div className="space-y-8">
            <section aria-label={t('admin.content.attention')}>
              <h2 className="mb-3 text-base font-semibold text-slate-800">{t('admin.content.attention')}</h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <Callout icon={FileCheck} count={n(r.pending)} label={t('admin.content.pendingResources')} to="/app/manage/resources" />
                <Callout icon={Award} count={n(s.pending)} label={t('admin.content.pendingScholarships')} to="/app/manage/scholarships" />
                <Callout icon={ShieldQuestion} count={n(data.unverifiedScholarships)} label={t('admin.content.unverified')} to="/app/manage/scholarships" />
              </div>
            </section>

            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard icon={FileCheck} label={t('admin.content.resApproved')} value={n(r.approved)} tone="green" />
              <StatCard icon={FileCheck} label={t('admin.content.resRejected')} value={n(r.rejected)} tone="red" />
              <StatCard icon={Award} label={t('admin.content.schPublished')} value={n(s.published)} tone="purple" />
              <StatCard icon={Award} label={t('admin.content.schDraft')} value={n(s.draft)} tone="amber" hint={t('admin.content.archived', { count: n(s.archived) })} />
              <StatCard icon={Megaphone} label={t('admin.content.announcements')} value={n(data.announcements)} tone="blue" />
              <StatCard icon={BookOpen} label={t('admin.content.lessons')} value={n(data.lessons)} />
              <StatCard icon={Layers} label={t('admin.content.subjects')} value={n(data.subjects)} tone="teal" />
            </section>

            <Card>
              <h2 className="mb-3 text-base font-semibold text-slate-800">{t('admin.content.quick')}</h2>
              <div className="flex flex-wrap gap-3">
                <Link to="/app/manage/resources" className="btn-primary"><Upload className="h-4 w-4" />{t('admin.content.uploadResource')}</Link>
                <Link to="/app/manage/scholarships" className="btn-secondary"><Plus className="h-4 w-4" />{t('admin.content.addScholarship')}</Link>
                <Link to="/app/manage/announcements" className="btn-secondary"><Megaphone className="h-4 w-4" />{t('admin.content.postAnnouncement')}</Link>
                <Link to="/app/manage/structure" className="btn-secondary"><Layers className="h-4 w-4" />{t('admin.content.structure')}</Link>
              </div>
            </Card>
          </div>
        )}
      </DataState>
    </div>
  );
}
