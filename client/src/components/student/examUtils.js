import { formatDateTime } from '../../utils/format';

/** Human text for an exam's availability window. */
export function windowLabel(t, exam, state, lang) {
  if (state === 'upcoming') return t('student.exam.opensOn', { date: formatDateTime(exam.startDate, lang) });
  if (state === 'open') return t('student.exam.closesOn', { date: formatDateTime(exam.endDate, lang) });
  return t('student.exam.closedOn', { date: formatDateTime(exam.endDate, lang) });
}

export function examState(exam, now = Date.now()) {
  if (now < new Date(exam.startDate).getTime()) return 'upcoming';
  if (now > new Date(exam.endDate).getTime()) return 'closed';
  return 'open';
}

export const visibilityKey = (v) => `student.exam.vis.${v || 'immediate'}`;
