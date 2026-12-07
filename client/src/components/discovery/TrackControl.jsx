import { useEffect, useState } from 'react';
import { useT } from '../../i18n';
import { useConfig } from '../../contexts/ConfigContext';
import { useMutation } from '../../hooks/useMutation';
import { Button, ConfirmDialog, Select, Textarea } from '../ui';

export function useStatusOptions() {
  const t = useT();
  const { config } = useConfig();
  return config.scholarshipStatuses.map((s) => ({ value: s, label: t(`disc.track.status.${s}`) }));
}

/** Status + notes editor for a student's scholarship application. `application` may be null (not tracked yet). */
export default function TrackControl({ scholarshipId, application, onChange }) {
  const t = useT();
  const options = useStatusOptions();
  const { run, loading, fieldErrors } = useMutation();
  const del = useMutation();
  const [status, setStatus] = useState(application?.status || 'interested');
  const [notes, setNotes] = useState(application?.notes || '');
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { setStatus(application?.status || 'interested'); setNotes(application?.notes || ''); }, [application?.status, application?.notes]);

  const save = async (e) => {
    e?.preventDefault();
    const res = await run((api) => api.put(`/scholarships/${scholarshipId}/track`, { status, notes: notes.trim() }), { success: t('disc.track.saved') });
    if (res) onChange?.(res.data.application);
  };
  const remove = async () => {
    const res = await del.run((api) => api.delete(`/scholarships/${scholarshipId}/track`), { success: t('disc.track.removed') });
    if (res) { setConfirm(false); onChange?.(null); }
  };

  return (
    <form onSubmit={save} className="space-y-3" noValidate>
      <Select label={t('label.status')} value={status} onChange={(e) => setStatus(e.target.value)} options={options} error={fieldErrors.status} />
      <Textarea label={t('disc.track.notes')} rows={3} value={notes} maxLength={2000} onChange={(e) => setNotes(e.target.value)} placeholder={t('disc.track.notesPh')} error={fieldErrors.notes} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={loading}>{application ? t('action.saveChanges') : t('disc.track.add')}</Button>
        {application && <Button type="button" variant="secondary" onClick={() => setConfirm(true)}>{t('disc.track.remove')}</Button>}
      </div>
      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={remove} loading={del.loading}
        title={t('disc.track.removeTitle')} message={t('disc.track.removeMsg')} confirmLabel={t('action.remove')} />
    </form>
  );
}
