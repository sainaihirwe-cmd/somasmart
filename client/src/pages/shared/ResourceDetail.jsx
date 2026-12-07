import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, ExternalLink, Eye, FileWarning, LogIn } from 'lucide-react';
import { useI18n, useT } from '../../i18n';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useFetch } from '../../hooks/useFetch';
import { downloadFile, fetchBlob, getErrorMessage } from '../../services/api';
import { useLinks } from '../../components/common';
import { Badge, Button, Card, DataState } from '../../components/ui';
import { BookmarkButton, Page, TypeIcon, VideoEmbed, safeUrl, useLangLabel, useTypeLabel, youtubeId } from '../../components/discovery/shared';
import { fileSize, formatDate } from '../../utils/format';

const PREVIEWABLE = ['application/pdf', 'image/png', 'image/jpeg'];

function FilePanel({ resource }) {
  const t = useT();
  const toast = useToast();
  const { user } = useAuth();
  const { file } = resource;
  const canPreview = PREVIEWABLE.includes(file.mimeType);
  const [blobUrl, setBlobUrl] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dl, setDl] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => () => { if (blobUrl) URL.revokeObjectURL(blobUrl); }, [blobUrl]);
  useEffect(() => { setBlobUrl(null); setErr(''); }, [resource._id]);

  const preview = async () => {
    setLoading(true); setErr('');
    try {
      const blob = await fetchBlob(`/resources/${resource._id}/file`);
      setBlobUrl(URL.createObjectURL(new Blob([blob], { type: file.mimeType })));
    } catch (e) { setErr(getErrorMessage(e)); } finally { setLoading(false); }
  };
  const download = async () => {
    setDl(true);
    try { await downloadFile(`/resources/${resource._id}/file?download=1`, file.originalName); } catch (e) { toast.error(getErrorMessage(e)); } finally { setDl(false); }
  };

  return (
    <Card>
      <h2 className="mb-1 text-base font-semibold">{t('disc.res.file')}</h2>
      <p className="text-sm text-slate-500">{file.originalName}{file.size ? ` · ${fileSize(file.size)}` : ''}</p>
      {!user ? (
        <div className="mt-4 flex flex-col gap-3 rounded-lg bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-600">{t('disc.res.loginForFile')}</p>
          <Link to="/login" state={{ from: `/resources/${resource._id}` }} className="btn-primary"><LogIn className="h-4 w-4" aria-hidden="true" />{t('nav.login')}</Link>
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap gap-2">
            {canPreview && !blobUrl && <Button variant="secondary" onClick={preview} loading={loading}><Eye className="h-4 w-4" aria-hidden="true" />{t('action.preview')}</Button>}
            {blobUrl && <Button variant="secondary" onClick={() => setBlobUrl(null)}>{t('disc.res.hidePreview')}</Button>}
            <Button onClick={download} loading={dl}><Download className="h-4 w-4" aria-hidden="true" />{t('action.download')}</Button>
          </div>
          {!canPreview && <p className="mt-3 flex items-center gap-2 text-xs text-slate-500"><FileWarning className="h-4 w-4" aria-hidden="true" />{t('disc.res.noPreview')}</p>}
          {err && <p role="alert" className="mt-3 text-sm text-red-600">{err}</p>}
          {blobUrl && (file.mimeType === 'application/pdf'
            ? <iframe src={blobUrl} title={resource.title} className="mt-4 h-[75vh] w-full rounded-lg border border-slate-200" />
            : <img src={blobUrl} alt={resource.title} className="mt-4 max-h-[75vh] max-w-full rounded-lg border border-slate-200" />)}
        </>
      )}
    </Card>
  );
}

function LinkPanel({ resource }) {
  const t = useT();
  const url = safeUrl(resource.externalUrl);
  if (!url) return null;
  const yt = youtubeId(url);
  return (
    <Card>
      <h2 className="mb-3 text-base font-semibold">{t('disc.res.link')}</h2>
      {yt && <div className="mb-4"><VideoEmbed url={url} title={resource.title} /></div>}
      <a href={url} target="_blank" rel="noopener noreferrer" className="btn-secondary"><ExternalLink className="h-4 w-4" aria-hidden="true" />{t('disc.res.openLink')}</a>
      <p className="mt-3 text-xs text-slate-500">{t('disc.res.externalNote')}</p>
    </Card>
  );
}

export default function ResourceDetail() {
  const { id } = useParams();
  const t = useT();
  const { lang } = useI18n();
  const links = useLinks();
  const typeLabel = useTypeLabel();
  const langLabel = useLangLabel();
  const { data, loading, error, reload, setData } = useFetch(`/resources/${id}`);
  const r = data?.resource;

  return (
    <Page>
      <Link to={links.library} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"><ArrowLeft className="h-4 w-4" aria-hidden="true" />{t('disc.res.back')}</Link>
      <DataState loading={loading} error={error} onRetry={reload}>
        {r && (
          <div className="space-y-5">
            <Card>
              <div className="flex items-start gap-4">
                <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 sm:flex"><TypeIcon type={r.type} className="h-6 w-6" /></span>
                <div className="min-w-0 flex-1">
                  <h1 className="text-2xl font-bold text-slate-900">{r.title}</h1>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge tone="teal">{typeLabel(r.type)}</Badge>
                    <Badge>{r.level}{r.year ? ` · ${r.year}` : ''}</Badge>
                    {r.subject?.name && <Badge tone="purple">{r.subject.name}</Badge>}
                    <Badge tone="blue">{t('disc.res.originalLang', { lang: langLabel(r.language) })}</Badge>
                    {r.category && <Badge>{r.category}</Badge>}
                  </div>
                </div>
                <BookmarkButton size="md" targetType="resource" target={r._id} value={data.bookmarked} onChange={(v) => setData((d) => ({ ...d, bookmarked: v }))} />
              </div>
              {r.description && <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{r.description}</p>}
              <dl className="mt-5 grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                {r.topic && <div><dt className="text-xs text-slate-500">{t('label.topic')}</dt><dd className="font-medium">{r.topic}</dd></div>}
                <div><dt className="text-xs text-slate-500">{t('disc.res.uploader')}</dt><dd className="font-medium">{r.uploadedBy?.name || '—'}</dd></div>
                <div><dt className="text-xs text-slate-500">{t('disc.res.added')}</dt><dd className="font-medium">{formatDate(r.createdAt, lang)}</dd></div>
                <div><dt className="text-xs text-slate-500">{t('disc.lib.views')} / {t('disc.lib.downloads')}</dt><dd className="font-medium">{r.views || 0} / {r.downloads || 0}</dd></div>
              </dl>
            </Card>
            {r.file?.mimeType ? <FilePanel resource={r} /> : null}
            <LinkPanel resource={r} />
          </div>
        )}
      </DataState>
    </Page>
  );
}
