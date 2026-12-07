import { Exam, Question, ExamAttempt } from '../models/index.js';
import { round } from '../utils/helpers.js';

export const GRACE_MS = 30 * 1000; // network latency allowance on submit

/**
 * Grades an in-progress attempt server-side. Objective questions are auto-marked; written answers
 * are flagged for teacher review. If `expired`, only answers autosaved before the deadline count.
 */
export async function finalizeAttempt(attempt, { expired = false } = {}) {
  const exam = await Exam.findById(attempt.exam).lean();
  const questions = await Question.find({ exam: attempt.exam }).sort('order').lean();
  const cutoff = new Date(attempt.deadline.getTime() + 5000);
  const byQ = new Map(attempt.answers.map((a) => [String(a.question), a]));

  let score = 0;
  let total = 0;
  let needsReview = false;
  const answers = questions.map((q) => {
    total += q.marks;
    const a = byQ.get(String(q._id));
    const valid = a && (!expired || a.savedAt <= cutoff) ? a : null;
    const out = { question: q._id, topic: q.topic, maxMarks: q.marks, marksAwarded: 0, savedAt: valid?.savedAt || new Date() };
    if (valid) {
      out.selectedOption = valid.selectedOption; out.booleanAnswer = valid.booleanAnswer; out.text = valid.text;
    }
    if (q.type === 'mcq') {
      out.isCorrect = valid?.selectedOption !== undefined && valid.selectedOption === q.correctOption;
    } else if (q.type === 'true_false') {
      out.isCorrect = valid?.booleanAnswer !== undefined && valid.booleanAnswer === q.correctBoolean;
    } else if (valid?.text?.trim()) {
      out.needsReview = true; needsReview = true; // written: awaiting teacher
    } else {
      out.isCorrect = false;
    }
    if (out.isCorrect) out.marksAwarded = q.marks;
    score += out.marksAwarded;
    return out;
  });

  attempt.answers = answers;
  attempt.status = needsReview ? 'submitted' : 'graded';
  attempt.submittedAt = attempt.submittedAt || new Date();
  attempt.needsReview = needsReview;
  attempt.score = round(score, 2);
  attempt.totalMarks = total;
  attempt.percentage = total ? round((score / total) * 100, 1) : 0;
  attempt.passed = needsReview ? undefined : attempt.percentage >= exam.passingPercentage;
  attempt.subject = exam.subject;
  if (!needsReview) attempt.gradedAt = new Date();
  await attempt.save();
  return attempt;
}

/** Re-computes totals after a teacher awards marks on written questions. */
export async function applyReview(attempt, grades, reviewer) {
  const exam = await Exam.findById(attempt.exam).lean();
  const gmap = new Map(grades.map((g) => [String(g.question), g]));
  let score = 0;
  let pending = false;
  for (const a of attempt.answers) {
    const g = gmap.get(String(a.question));
    if (g && a.needsReview === true) {
      if (g.marks > a.maxMarks) throw Object.assign(new Error(`Marks cannot exceed ${a.maxMarks}`), { status: 400 });
      a.marksAwarded = g.marks; a.feedback = g.feedback; a.needsReview = false; a.isCorrect = g.marks >= a.maxMarks;
    }
    if (a.needsReview) pending = true;
    score += a.marksAwarded;
  }
  attempt.score = round(score, 2);
  attempt.percentage = attempt.totalMarks ? round((score / attempt.totalMarks) * 100, 1) : 0;
  attempt.needsReview = pending;
  if (!pending) {
    attempt.status = 'graded'; attempt.passed = attempt.percentage >= exam.passingPercentage;
    attempt.gradedBy = reviewer._id; attempt.gradedAt = new Date();
  }
  attempt.markModified('answers');
  await attempt.save();
  return attempt;
}

export function resultVisible(exam, attempt, now = new Date()) {
  if (!['submitted', 'graded', 'expired'].includes(attempt.status)) return false;
  if (exam.resultsVisibility === 'immediate') return true;
  if (exam.resultsVisibility === 'after_close') return now >= exam.endDate;
  return Boolean(exam.resultsReleased);
}

export const loadAttemptModel = () => ExamAttempt;
