import { useRef, useState } from 'react';
import { useT } from '../../i18n';
import { useConfig } from '../../contexts/ConfigContext';
import { useMutation } from '../../hooks/useMutation';
import { api } from '../../services/api';
import { Button, Field, Input, Modal, Select, Textarea } from '../ui';
import { useSubjects } from '../teacher/forms';
import { fileSize } from '../../utils/format';

const ALLOWED = ['pdf', 'doc', 'docx', 'ppt', 'pptx', 'png', 'jpg', 'jpeg'];
const idOf = (v) => (v && typeof v === 'object' ? v._id : v) || '';

export default function ResourceFormModal({ resource, onClose, onSaved }) {
  const t = useT();
  const { config } = useConfig();
  const { run, loading, fieldErrors } = useMutation();
  const fileRef = useRef(null);
  const [file, setFile] = useState(null);
  const [f, setF] = useState(() => ({
    title: resource?.title || '', description: resource?.description || '', type: resource?.type || 'notes', level: resource?.level || config.levels[0],
    year: resource?.year || '', subject: idOf(resource?.subject), topic: resource?.topic || '', category: resource?.category || config.categories[0],
    language: resource?.language || 'en', externalUrl: resource?.externalUrl || '',
  }));
  const [errors, setErrors] = useState({});
  const set = (k, v) => setF((s) => ({ ...s, [k]: v }));
  const err = (k) => errors[k] || fieldErrors[k];
  const { subjects, loading: subLoading } = useSubjects(f.level);

  const pickFile = (e) => {
    const picked = e.target.files?.[0];
    setErrors((s) => ({ ...s, file: undefined }));
    if (!picked) { setFile(null); return; }
    const ext = picked.name.split('.').pop().toLowerCase();
    if (!ALLOWED.includes(ext)) { setErrors((s) => ({ ...s, file: t('teach.res.badType') })); e.target.value = ''; setFile(null); return; }
    if (picked.size > config.maxUploadMb * 1024 * 1024) { setErrors((s) => ({ ...s, file: t('teach.res.tooBig', { mb: config.maxUploadMb }) })); e.target.value = ''; setFile(null); return; }
    setFile(picked);
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    const url = f.externalUrl.trim();
    if (f.title.trim().length < 3) er.title = t('teach.val.title3');
    if (!f.subject) er.subject = t('teach.val.subject');
    if (url && !/^https?:\/\/\S+$/i.test(url)) er.externalUrl = t('teach.val.url');
    const hasExisting = !!(resource && (resource.file || resource.externalUrl));
    if (f.type === 'video' && !url) er.externalUrl = t('teach.res.videoNeedsUrl');
    else if (!file && !url && !hasExisting) er.file = t('teach.res.needFileOrUrl');
    if (errors.file && !file) er.file = errors.file;
    setErrors(er);
    if (Object.keys(er).length) return;
    const fd = new FormData();
    const entries = { title: f.title.trim(), description: f.description.trim(), type: f.type, level: f.level, year: f.year, subject: f.subject, topic: f.topic.trim(), category: f.category, language: f.language, externalUrl: url };
    Object.entries(entries).forEach(([k, v]) => { if (v !== '') fd.append(k, v); });
    if (file) fd.append('file', file);
    const res = await run(() => (resource ? api.patch(`/resources/${resource._id}`, fd) : api.post('/resources', fd)), { success: t('state.saved') });
    if (res) onSaved(res.data.resource);
  };

  return (
    <Modal open onClose={onClose} size="lg" title={resource ? t('teach.res.edit') : t('teach.res.new')}
      footer={<><Button variant="secondary" onClick={onClose}>{t('action.cancel')}</Button><Button type="submit" form="res-form" loading={loading}>{t('action.save')}</Button></>}>
      <form id="res-form" onSubmit={submit} noValidate className="space-y-4">
        <Input label={t('label.title')} required value={f.title} maxLength={200} onChange={(e) => set('title', e.target.value)} error={err('title')} />
        <Textarea label={t('label.description')} rows={3} value={f.description} maxLength={2000} onChange={(e) => set('description', e.target.value)} error={err('description')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label={t('label.type')} required value={f.type} onChange={(e) => set('type', e.target.value)} options={config.resourceTypes.map((x) => ({ value: x, label: t(`teach.res.type.${x}`) }))} error={err('type')} />
          <Select label={t('label.category')} value={f.category} onChange={(e) => set('category', e.target.value)} options={config.categories} error={err('category')} />
          <Select label={t('label.level')} required value={f.level} onChange={(e) => setF((s) => ({ ...s, level: e.target.value, subject: '', year: '' }))} options={config.levels} error={err('level')} />
          <Select label={t('label.year')} value={f.year} onChange={(e) => set('year', e.target.value)} placeholder={t('label.optional')} options={config.years?.[f.level] || []} error={err('year')} />
          <Select label={t('label.subject')} required value={f.subject} onChange={(e) => set('subject', e.target.value)} error={err('subject')}
            placeholder={subLoading ? t('state.loading') : t('teach.selectSubject')} options={subjects.map((s) => ({ value: s._id, label: s.name }))} />
          <Input label={t('label.topic')} value={f.topic} maxLength={150} onChange={(e) => set('topic', e.target.value)} error={err('topic')} />
          <Select label={t('label.language')} value={f.language} onChange={(e) => set('language', e.target.value)} options={config.languages.map((l) => ({ value: l, label: t(`teach.lang.${l}`) }))} hint={t('teach.res.langHint')} error={err('language')} />
        </div>
        <Field label={t('teach.res.file')} error={err('file')} hint={t('teach.res.fileHint', { mb: config.maxUploadMb })}>
          {(a) => <input {...a} ref={fileRef} type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg" onChange={pickFile} className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand-700 hover:file:bg-brand-100" />}
        </Field>
        {file && <p className="text-xs text-slate-500">{file.name} ({fileSize(file.size)})</p>}
        {resource?.file?.originalName && !file && <p className="text-xs text-slate-500">{t('teach.res.currentFile', { name: resource.file.originalName })}</p>}
        <Input label={t('teach.res.externalUrl')} type="url" placeholder="https://" value={f.externalUrl} onChange={(e) => set('externalUrl', e.target.value)} hint={t('teach.res.externalHint')} error={err('externalUrl')} />
      </form>
    </Modal>
  );
}
