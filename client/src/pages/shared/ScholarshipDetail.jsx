import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckSquare, ExternalLink } from 'lucide-react';
import { useI18n, useT } from '../../i18n';
import { useAuth } from '../../contexts/AuthContext';
import { useFetch } from '../../hooks/useFetch';
import { useLinks } from '../../components/common';
import { Badge, Card, DataState } from '../../components/ui';
import { BookmarkButton, DeadlineBadge, Disclaimer, Page, VerificationBadge, safeUrl } from '../../components/discovery/shared';
import TrackControl from '../../components/discovery/TrackControl';
import { formatDate } from '../../utils/format';

function Fact({ label, children }) {
  if (!children) return null;
  return <div><dt className="text-xs text-slate-500">{label}</dt><dd className="mt-0.5 text-sm font-medium text-slate-800">{children}</dd></div>;
}

export default function ScholarshipDetail() {
  const { id } = useParams();
  const t = useT();
  const { lang } = useI18n();
  const { user } = useAuth();
  const links = useLinks();
  const { data, loading, error, reload, setData } = useFetch(`/scholarships/${id}`);
  const s = data?.scholarship;
  const official = safeUrl(s?.applicationUrl);
  const isStudent = user?.role === 'student';

  return (
    <Page>
      <Link to={links.scholarships} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('disc.sch.back')}</Link>
      <DataState loading={loading} error={error} onRetry={reload}>
        {s && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-5 lg:col-span-2">
              <Card>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5"><VerificationBadge status={s.verificationStatus} verifiedAt={s.verifiedAt} /><DeadlineBadge deadline={s.deadline} />{s.isInternational && <Badge tone="blue">{t('disc.sch.international')}</Badge>}</div>
                  <BookmarkButton size="md" targetType="scholarship" target={s._id} value={data.bookmarked} onChange={(v) => setData((d) => ({ ...d, bookmarked: v }))} />
                </div>
                <h1 className="mt-3 text-2xl font-bold text-slate-900">{s.title}</h1>
                <p className="text-sm text-slate-500">{s.organization}</p>
                <dl className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                  <Fact label={t('disc.sch.level')}>{t(`disc.sch.level.${s.educationLevel || 'Any'}`)}</Fact>
                  <Fact label={t('disc.sch.country')}>{s.country}</Fact>
                  <Fact label={t('disc.sch.funding')}>{s.funding}</Fact>
                  <Fact label={t('disc.sch.deadline')}>{s.deadline ? formatDate(s.deadline, lang) : t('disc.sch.noDeadline')}</Fact>
                  <Fact label={t('disc.sch.published')}>{s.publishedAt && formatDate(s.publishedAt, lang)}</Fact>
                  <Fact label={t('disc.sch.verifiedOn')}>{s.verificationStatus === 'verified' && s.verifiedAt ? formatDate(s.verifiedAt, lang) : null}</Fact>
                </dl>
              </Card>
              <Card>
                <h2 className="mb-2 text-base font-semibold">{t('label.description')}</h2>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{s.description}</p>
              </Card>
              {s.eligibility && <Card><h2 className="mb-2 text-base font-semibold">{t('disc.sch.eligibility')}</h2><p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{s.eligibility}</p></Card>}
              {s.requiredDocuments?.length > 0 && (
                <Card>
                  <h2 className="mb-2 text-base font-semibold">{t('disc.sch.documents')}</h2>
                  <ul className="space-y-1.5">{s.requiredDocuments.map((d, i) => <li key={i} className="flex items-start gap-2 text-sm text-slate-700"><CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />{d}</li>)}</ul>
                </Card>
              )}
            </div>

            <aside className="space-y-5">
              <Card className="border-brand-200">
                <h2 className="mb-2 text-base font-semibold">{t('disc.sch.officialTitle')}</h2>
                <p className="mb-3 text-sm text-slate-600">{t('disc.sch.officialText')}</p>
                {official
                  ? <a href={official} target="_blank" rel="noopener noreferrer" className="btn-primary w-full"><ExternalLink className="h-4 w-4" aria-hidden="true" />{t('disc.sch.officialBtn')}</a>
                  : <p className="text-sm text-red-600">{t('disc.sch.noOfficial')}</p>}
                <p className="mt-2 break-all text-xs text-slate-500">{official}</p>
              </Card>
              <Disclaimer />
              {isStudent ? (
                <Card>
                  <h2 className="mb-3 text-base font-semibold">{t('disc.track.title')}</h2>
                  <TrackControl scholarshipId={s._id} application={data.application} onChange={(app) => setData((d) => ({ ...d, application: app }))} />
                </Card>
              ) : !user ? (
                <Card>
                  <h2 className="mb-1 text-base font-semibold">{t('disc.track.title')}</h2>
                  <p className="mb-3 text-sm text-slate-600">{t('disc.track.guest')}</p>
                  <div className="flex gap-2"><Link to="/register" className="btn-primary">{t('nav.register')}</Link><Link to="/login" state={{ from: `/scholarships/${s._id}` }} className="btn-secondary">{t('nav.login')}</Link></div>
                </Card>
              ) : null}
            </aside>
          </div>
        )}
      </DataState>
    </Page>
  );
}
