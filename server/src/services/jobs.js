import { Scholarship, ScholarshipApplication, Bookmark, StudyTask, Exam, Enrollment, ExamAttempt } from '../models/index.js';
import { notify } from './notify.js';
import { logger } from '../utils/logger.js';

const DAY = 24 * 3600 * 1000;

/** Idempotent reminder generation (dedupeKey prevents duplicates). Safe to run repeatedly. */
export async function runReminders(now = new Date()) {
  let count = 0;

  // 1. Scholarship deadlines within 7 days (for bookmarked / tracked scholarships)
  const soon = await Scholarship.find({ status: 'published', deadline: { $gte: now, $lte: new Date(now.getTime() + 7 * DAY) } }).lean();
  for (const s of soon) {
    const [marks, apps] = await Promise.all([
      Bookmark.find({ targetType: 'scholarship', target: s._id }).distinct('user'),
      ScholarshipApplication.find({ scholarship: s._id, status: { $in: ['interested', 'preparing_documents'] } }).distinct('user'),
    ]);
    const days = Math.max(Math.ceil((s.deadline - now) / DAY), 0);
    count += await notify([...marks, ...apps], {
      type: 'scholarship', title: `Deadline approaching: ${s.title}`,
      body: `The deadline is in ${days} day(s). Check the official website for the latest requirements.`,
      link: `/scholarships/${s._id}`, dedupeKey: `sch:${s._id}:${s.deadline.toISOString().slice(0, 10)}:${days <= 1 ? 1 : 7}`,
    });
  }

  // 2. Study tasks due within 24h / overdue today
  const tasks = await StudyTask.find({ status: 'pending', remind: true, dueDate: { $lte: new Date(now.getTime() + DAY), $gte: new Date(now.getTime() - DAY) } }).lean();
  for (const t of tasks) {
    count += await notify(t.user, { type: 'study', title: `Study task due: ${t.title}`, body: `Due ${t.dueDate.toISOString().slice(0, 16).replace('T', ' ')} UTC`, link: '/app/planner', dedupeKey: `task:${t._id}` });
  }

  // 3. Exams starting within 24h for students enrolled in the exam's course
  const exams = await Exam.find({ status: 'published', startDate: { $gte: now, $lte: new Date(now.getTime() + DAY) }, course: { $exists: true } }).lean();
  for (const ex of exams) {
    const students = await Enrollment.find({ course: ex.course, status: { $in: ['active', 'completed'] } }).distinct('student');
    count += await notify(students, { type: 'exam', title: `Exam starting soon: ${ex.title}`, body: `Opens ${ex.startDate.toISOString().slice(0, 16).replace('T', ' ')} UTC`, link: `/app/exams/${ex._id}`, dedupeKey: `exam:${ex._id}` });
  }
  return count;
}

/** Auto-submit attempts whose deadline has passed (server-side enforcement even if the student closed the browser). */
export async function expireAttempts(gradeFn, now = new Date()) {
  const stale = await ExamAttempt.find({ status: 'in_progress', deadline: { $lt: new Date(now.getTime() - 30000) } }).limit(200);
  for (const a of stale) await gradeFn(a, { expired: true });
  return stale.length;
}

export function startJobs(gradeFn) {
  const tick = async () => {
    try {
      await expireAttempts(gradeFn);
      await runReminders();
    } catch (e) { logger.error('Job failed', e.message); }
  };
  const t = setInterval(tick, 15 * 60 * 1000);
  t.unref();
  setTimeout(tick, 10000).unref();
  logger.info('Background jobs started (reminders + attempt expiry)');
}
