import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ClipboardList, Plus } from 'lucide-react';
import { useT, useI18n } from '../../i18n';
import { useFetch } from '../../hooks/useFetch';
import { Button, DataState, Modal, PageHeader, Pagination, Select, StatusBadge, Table } from '../../components/ui';
import ExamForm from '../../components/manage/ExamForm';
import { formatDateTime } from '../../utils/format';

export default function ManageExams() {
  const t = useT();
  const { lang } = useI18n();
  const nav = useNavigate();
  const [status, setStatus] = useState('');
  const [kind, setKind] = useState('');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const { data, meta, loading, error, reload } = useFetch('/exams/manage', { status, kind, page, limit: 15 });

  const columns = [
    { key: 'title', header: t('label.title'), render: (e) => <Link className="font-medium text-brand-700 hover:underline" to={`/app/manage/exams/${e._id}`}>{e.title}</Link> },
    { key: 'kind', header: t('teach.exam.kind'), render: (e) => t(`teach.exam.kind.${e.kind || 'exam'}`) },
    { key: 'by', header: t('teach.exam.publishedBy'), render: (e) => e.createdBy?.name || '-' },
    { key: 'subject', header: t('label.subject'), render: (e) => e.subject?.name || '—' },
    { key: 'status', header: t('label.status'), render: (e) => <StatusBadge status={e.status} label={t(`status.${e.status}`)} /> },
    { key: 'window', header: t('teach.exam.window'), render: (e) => <span className="whitespace-nowrap text-xs">{formatDateTime(e.startDate, lang)}<br />{formatDateTime(e.endDate, lang)}</span> },
    { key: 'questionCount', header: t('teach.exam.questions'), render: (e) => e.questionCount ?? 0 },
    { key: 'totalMarks', header: t('teach.exam.totalMarks'), render: (e) => e.totalMarks ?? 0 },
  ];

  return (
    <div>
      <PageHeader title={t('teach.exams.title')} subtitle={t('teach.exams.subtitle')} actions={<Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />{t('teach.exams.new')}</Button>} />
      <div className="mb-4 grid max-w-xl gap-3 sm:grid-cols-2">
        <Select aria-label={t('teach.exam.kind')} value={kind} onChange={(e) => { setKind(e.target.value); setPage(1); }} placeholder={t('teach.exam.allKinds')}
          options={['exam', 'exercise', 'quiz', 'assignment'].map((k) => ({ value: k, label: t(`teach.exam.kind.${k}`) }))} />
        <Select aria-label={t('label.status')} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} placeholder={t('label.all')}
          options={['draft', 'published', 'archived'].map((s) => ({ value: s, label: t(`status.${s}`) }))} />
      </div>
      <DataState loading={loading && !data} error={error} onRetry={reload} empty={!data?.length}
        emptyProps={{ icon: ClipboardList, title: t('teach.exams.emptyTitle'), text: t('teach.exams.emptyText'), action: <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" />{t('teach.exams.new')}</Button> }}>
        <Table columns={columns} rows={data || []} onRowClick={(e) => nav(`/app/manage/exams/${e._id}`)} />
        <Pagination meta={meta} onPage={setPage} />
      </DataState>
      <Modal open={creating} onClose={() => setCreating(false)} size="lg" title={t('teach.exams.new')}>
        {creating && <ExamForm onCancel={() => setCreating(false)} onSaved={(exam) => nav(`/app/manage/exams/${exam._id}`)} />}
      </Modal>
    </div>
  );
}
