import { Exam, Question, ExamAttempt, Enrollment, SchoolMember, Activity } from '../models/index.js';
import { isAdmin } from '../config/constants.js';
import { audit } from '../services/audit.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler, ok, created, paginate, requireId, round } from '../utils/helpers.js';
import { assertSubjectLevel } from './academic.controller.js';
import { finalizeAttempt, applyReview, resultVisible, GRACE_MS } from '../services/grading.js';
import { notify } from '../services/notify.js';

const isStaff = (u) => u && (isAdmin(u) || u.role === 'content_manager');
const canManageExam = (u, exam) => u && (isStaff(u) || (u.role === 'teacher' && String(exam.createdBy) === String(u._id)));
const fmt = (d) => d.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

async function loadExam(id) {
  requireId(id, 'exam id');
  const e = await Exam.findById(id);
  if (!e) throw ApiError.notFound('Exam not found');
  return e;
}
const assertManage = (user, exam) => { if (!canManageExam(user, exam)) throw ApiError.forbidden('You cannot manage this exam'); };

async function refreshTotals(examId) {
  const qs = await Question.find({ exam: examId }).select('marks').lean();
  await Exam.updateOne({ _id: examId }, { totalMarks: qs.reduce((s, q) => s + q.marks, 0), questionCount: qs.length });
}
async function assertEditable(exam) {
  if (await ExamAttempt.exists({ exam: exam._id })) throw ApiError.conflict('Questions cannot be changed after students have started this exam');
}

// ---------- Management
export const createExam = asyncHandler(async (req, res) => {
  await assertSubjectLevel(req.body.subject, req.body.level);
  const exam = await Exam.create({ ...req.body, createdBy: req.user._id });
  created(res, { exam });
});

export const manageExams = asyncHandler(async (req, res) => {
  const filter = isStaff(req.user) ? {} : { createdBy: req.user._id };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.kind) filter.kind = req.query.kind;
  const { items, meta } = await paginate(Exam, filter, req.query, { populate: [{ path: 'subject', select: 'name' }, { path: 'createdBy', select: 'name role' }], defaultLimit: 15 });
  ok(res, items, meta);
});

export const updateExam = asyncHandler(async (req, res) => {
  const exam = await loadExam(req.params.id);
  assertManage(req.user, exam);
  const next = { subject: exam.subject, level: exam.level, ...req.body };
  await assertSubjectLevel(next.subject, next.level);
  const rules = ['durationMinutes', 'startDate', 'passingPercentage', 'maxAttempts'];
  if (exam.status === 'published' && (await ExamAttempt.exists({ exam: exam._id })) && rules.some((k) => req.body[k] !== undefined && String(req.body[k]) !== String(exam[k]))) {
    throw ApiError.conflict('Timing and passing rules cannot change once students have started');
  }
  Object.assign(exam, req.body);
  await exam.save();
  ok(res, { exam });
});

export const setExamStatus = asyncHandler(async (req, res) => {
  const exam = await loadExam(req.params.id);
  assertManage(req.user, exam);
  const { status } = req.body;
  if (status === 'published') {
    await refreshTotals(exam._id);
    const fresh = await Exam.findById(exam._id);
    if (!fresh.questionCount) throw ApiError.badRequest('Add at least one question before publishing');
    if (fresh.endDate <= new Date()) throw ApiError.badRequest('End date is in the past — update the schedule first');
  }
  const wasPublished = exam.status === 'published';
  const prevStatus = exam.status;
  exam.status = status;
  await exam.save();
  if (isStaff(req.user)) await audit(req, { action: 'exam.status', targetType: 'Exam', targetId: exam._id, summary: exam.title, changes: { status: { from: prevStatus, to: status } } });
  if (status === 'published' && !wasPublished && (exam.course || exam.school)) {
    const students = exam.course
      ? await Enrollment.find({ course: exam.course, status: { $in: ['active', 'completed'] } }).distinct('student')
      : await SchoolMember.find({ school: exam.school, role: 'student', status: 'active' }).distinct('user');
    notify(students, { type: 'exam', title: `New ${exam.kind || 'exam'}: ${exam.title}`, body: `Opens ${fmt(exam.startDate)}`, link: `/app/exams/${exam._id}` });
  }
  ok(res, { exam });
});

export const releaseResults = asyncHandler(async (req, res) => {
  const exam = await loadExam(req.params.id);
  assertManage(req.user, exam);
  exam.resultsReleased = req.body.released !== false;
  await exam.save();
  if (exam.resultsReleased) {
    const students = await ExamAttempt.find({ exam: exam._id }).distinct('student');
    notify(students, { type: 'exam', title: `Results released: ${exam.title}`, link: `/app/exams/${exam._id}` });
  }
  ok(res, { exam });
});

export const getExamForManage = asyncHandler(async (req, res) => {
  const exam = await (await loadExam(req.params.id)).populate('subject', 'name');
  assertManage(req.user, exam);
  const questions = await Question.find({ exam: exam._id }).sort('order createdAt').lean();
  const hasAttempts = !!(await ExamAttempt.exists({ exam: exam._id }));
  ok(res, { exam, questions, hasAttempts });
});

export const addQuestion = asyncHandler(async (req, res) => {
  const exam = await loadExam(req.params.id);
  assertManage(req.user, exam);
  await assertEditable(exam);
  const count = await Question.countDocuments({ exam: exam._id });
  const data = { ...req.body, order: req.body.order ?? count, exam: exam._id };
  if (data.type !== 'mcq') { data.options = []; delete data.correctOption; }
  if (data.type !== 'true_false') delete data.correctBoolean;
  const q = await Question.create(data);
  await refreshTotals(exam._id);
  created(res, { question: q });
});

export const updateQuestion = asyncHandler(async (req, res) => {
  const exam = await loadExam(req.params.id);
  assertManage(req.user, exam);
  await assertEditable(exam);
  requireId(req.params.qid, 'question id');
  const q = await Question.findOne({ _id: req.params.qid, exam: exam._id });
  if (!q) throw ApiError.notFound('Question not found');
  Object.assign(q, req.body);
  if (q.type !== 'mcq') { q.options = []; q.correctOption = undefined; }
  await q.save();
  await refreshTotals(exam._id);
  ok(res, { question: q });
});

export const deleteQuestion = asyncHandler(async (req, res) => {
  const exam = await loadExam(req.params.id);
  assertManage(req.user, exam);
  await assertEditable(exam);
  requireId(req.params.qid, 'question id');
  await Question.deleteOne({ _id: req.params.qid, exam: exam._id });
  await refreshTotals(exam._id);
  ok(res, { message: 'Question deleted' });
});

// ---------- Student side
async function studentCanSee(user, exam) {
  if (exam.status !== 'published') return false;
  if (exam.course) return !!(await Enrollment.exists({ course: exam.course, student: user._id, status: { $in: ['active', 'completed'] } }));
  if (exam.school) return !!(await SchoolMember.exists({ school: exam.school, user: user._id, role: 'student', status: 'active' }));
  return true;
}

export const availableExams = asyncHandler(async (req, res) => {
  const enrolled = await Enrollment.find({ student: req.user._id, status: { $in: ['active', 'completed'] } }).distinct('course');
  const schools = await SchoolMember.find({ user: req.user._id, role: 'student', status: 'active' }).distinct('school');
  const filter = {
    status: 'published', endDate: { $gte: new Date(Date.now() - 30 * 24 * 3600 * 1000) },
    $or: [
      { course: { $exists: false }, school: { $exists: false } },
      { course: { $in: enrolled } },
      { school: { $in: schools }, course: { $exists: false } },
    ],
  };
  if (req.query.subject) filter.subject = req.query.subject;
  const exams = await Exam.find(filter).populate('subject', 'name').sort('startDate').select('-createdBy').lean();
  const attempts = await ExamAttempt.find({ student: req.user._id, exam: { $in: exams.map((e) => e._id) } }).select('exam status percentage attemptNumber').lean();
  const now = new Date();
  ok(res, exams.map((e) => {
    const mine = attempts.filter((a) => String(a.exam) === String(e._id));
    const state = now < e.startDate ? 'upcoming' : now > e.endDate ? 'closed' : 'open';
    return { ...e, state, attemptsUsed: mine.length, inProgress: mine.some((a) => a.status === 'in_progress') };
  }));
});

export const examForStudent = asyncHandler(async (req, res) => {
  const exam = await (await loadExam(req.params.id)).populate('subject', 'name');
  if (!(await studentCanSee(req.user, exam))) throw ApiError.notFound('Exam not found');
  const attempts = await ExamAttempt.find({ exam: exam._id, student: req.user._id }).sort('attemptNumber').select('-answers').lean();
  const now = new Date();
  const e = exam.toObject();
  delete e.createdBy;
  ok(res, {
    exam: e,
    attempts: attempts.map((a) => ({ ...a, resultVisible: resultVisible(exam, a, now) })),
    state: now < exam.startDate ? 'upcoming' : now > exam.endDate ? 'closed' : 'open',
  });
});

export const startAttempt = asyncHandler(async (req, res) => {
  const exam = await loadExam(req.params.id);
  if (req.user.role !== 'student') throw ApiError.forbidden('Only students can sit exams');
  if (!(await studentCanSee(req.user, exam))) throw ApiError.notFound('Exam not found');
  const now = new Date();
  if (now < exam.startDate) throw ApiError.badRequest('This exam has not opened yet');
  if (now > exam.endDate) throw ApiError.badRequest('This exam has closed');

  const existing = await ExamAttempt.find({ exam: exam._id, student: req.user._id }).sort('attemptNumber');
  const open = existing.find((a) => a.status === 'in_progress');
  if (open) {
    if (open.deadline.getTime() + GRACE_MS < now.getTime()) await finalizeAttempt(open, { expired: true });
    else return ok(res, { attemptId: open._id, resumed: true });
  }
  if (existing.length >= exam.maxAttempts) throw ApiError.conflict(`You have used all ${exam.maxAttempts} attempt(s) for this exam`);

  const deadline = new Date(Math.min(now.getTime() + exam.durationMinutes * 60000, exam.endDate.getTime()));
  const questions = await Question.find({ exam: exam._id }).sort('order createdAt').select('_id').lean();
  let order = questions.map((q) => q._id);
  if (exam.shuffleQuestions) order = order.sort(() => Math.random() - 0.5);
  try {
    const attempt = await ExamAttempt.create({ exam: exam._id, student: req.user._id, attemptNumber: existing.length + 1, startedAt: now, deadline, questionOrder: order, subject: exam.subject, ip: req.ip });
    created(res, { attemptId: attempt._id, resumed: false });
  } catch (e) {
    if (e.code === 11000) throw ApiError.conflict('Attempt already started — refresh the page');
    throw e;
  }
});

async function loadOwnAttempt(req) {
  requireId(req.params.attemptId, 'attempt id');
  const a = await ExamAttempt.findById(req.params.attemptId);
  // identical 404 for other people's attempts: never confirms the id exists (prevents IDOR probing)
  if (!a || String(a.student) !== String(req.user._id)) throw ApiError.notFound('Attempt not found');
  return a;
}

async function autoExpire(a) {
  if (a.status === 'in_progress' && a.deadline.getTime() + GRACE_MS < Date.now()) await finalizeAttempt(a, { expired: true });
}

/** Questions for an in-progress attempt — NEVER includes correct answers or explanations. */
export const attemptSession = asyncHandler(async (req, res) => {
  const a = await loadOwnAttempt(req);
  await autoExpire(a);
  const exam = await Exam.findById(a.exam).populate('subject', 'name').lean();
  if (a.status !== 'in_progress') return ok(res, { status: a.status, attemptId: a._id, exam: { _id: exam._id, title: exam.title } });
  const qs = await Question.find({ exam: a.exam }).select('type text options.text marks topic').lean();
  const map = new Map(qs.map((q) => [String(q._id), q]));
  const ordered = a.questionOrder.map((id) => map.get(String(id))).filter(Boolean);
  const saved = Object.fromEntries(a.answers.map((x) => [String(x.question), { selectedOption: x.selectedOption, booleanAnswer: x.booleanAnswer, text: x.text }]));
  ok(res, {
    status: a.status, attemptId: a._id,
    exam: { _id: exam._id, title: exam.title, instructions: exam.instructions, subject: exam.subject, totalMarks: exam.totalMarks },
    questions: ordered, answers: saved, deadline: a.deadline, serverNow: new Date(),
  });
});

function mergeAnswers(attempt, incoming) {
  const now = new Date();
  for (const inc of incoming) {
    const idx = attempt.answers.findIndex((x) => String(x.question) === String(inc.question));
    const entry = { question: inc.question, selectedOption: inc.selectedOption, booleanAnswer: inc.booleanAnswer, text: inc.text, savedAt: now };
    if (idx >= 0) attempt.answers[idx] = entry; else attempt.answers.push(entry);
  }
}

export const saveAnswers = asyncHandler(async (req, res) => {
  const a = await loadOwnAttempt(req);
  await autoExpire(a);
  if (a.status !== 'in_progress') throw ApiError.conflict('This attempt has already been submitted or has expired');
  if (Date.now() > a.deadline.getTime() + 5000) throw ApiError.conflict('Time is up — answers can no longer be saved');
  const valid = new Set(a.questionOrder.map(String));
  const incoming = req.body.answers.filter((x) => valid.has(String(x.question))); // ignore questions not in this exam
  mergeAnswers(a, incoming);
  await a.save();
  ok(res, { saved: incoming.length, remainingMs: Math.max(a.deadline.getTime() - Date.now(), 0) });
});

export const submitAttempt = asyncHandler(async (req, res) => {
  const a = await loadOwnAttempt(req);
  if (a.status !== 'in_progress') throw ApiError.conflict('This attempt was already submitted'); // duplicate submission guard
  const late = Date.now() > a.deadline.getTime() + GRACE_MS;
  if (!late && req.body.answers?.length) {
    const valid = new Set(a.questionOrder.map(String));
    mergeAnswers(a, req.body.answers.filter((x) => valid.has(String(x.question))));
  }
  // atomically claim the attempt so concurrent duplicate requests cannot both grade it
  const claimed = await ExamAttempt.findOneAndUpdate({ _id: a._id, status: 'in_progress', submittedAt: null }, { $set: { submittedAt: new Date() } });
  if (!claimed) throw ApiError.conflict('This attempt was already submitted');
  await finalizeAttempt(a, { expired: late });
  Activity.create({ user: req.user._id, action: 'submit_exam', refModel: 'Exam', ref: a.exam, label: 'Submitted exam' }).catch(() => {});
  const exam = await Exam.findById(a.exam).lean();
  if (a.needsReview) notify(exam.createdBy, { type: 'exam', title: 'Written answers awaiting review', body: `${req.user.name} submitted ${exam.title}`, link: `/app/manage/exams/${exam._id}` });
  ok(res, { status: a.status, late, resultVisible: resultVisible(exam, a), message: late ? 'Time had expired; answers saved before the deadline were graded.' : 'Submitted successfully' });
});

export const attemptResult = asyncHandler(async (req, res) => {
  const a = await loadOwnAttempt(req);
  await autoExpire(a);
  const exam = await Exam.findById(a.exam).populate('subject', 'name').lean();
  if (a.status === 'in_progress') throw ApiError.badRequest('Attempt is still in progress');
  const visible = resultVisible(exam, a);
  const base = { attemptId: a._id, status: a.status, submittedAt: a.submittedAt, exam: { _id: exam._id, title: exam.title, subject: exam.subject, resultsVisibility: exam.resultsVisibility, passingPercentage: exam.passingPercentage } };
  if (!visible) {
    return ok(res, { ...base, visible: false, message: exam.resultsVisibility === 'after_close' ? `Results will be available after ${fmt(exam.endDate)}.` : 'Results have not been released by your teacher yet.' });
  }
  const out = { ...base, visible: true, score: a.score, totalMarks: a.totalMarks, percentage: a.percentage, passed: a.passed, pendingReview: a.needsReview };
  if (exam.showExplanations) {
    const qs = await Question.find({ exam: exam._id }).lean();
    const qm = new Map(qs.map((q) => [String(q._id), q]));
    out.review = a.answers.map((x) => {
      const q = qm.get(String(x.question)) || {};
      return {
        question: { _id: q._id, type: q.type, text: q.text, options: q.options, marks: q.marks, topic: q.topic },
        yourAnswer: { selectedOption: x.selectedOption, booleanAnswer: x.booleanAnswer, text: x.text },
        correct: q.type === 'mcq' ? q.correctOption : q.type === 'true_false' ? q.correctBoolean : undefined,
        modelAnswer: q.type === 'written' ? q.modelAnswer : undefined,
        explanation: q.explanation, marksAwarded: x.marksAwarded, isCorrect: x.isCorrect, needsReview: x.needsReview, feedback: x.feedback,
      };
    });
  }
  ok(res, out);
});

export const myAttempts = asyncHandler(async (req, res) => {
  const items = await ExamAttempt.find({ student: req.user._id, status: { $ne: 'in_progress' } }).sort('-submittedAt').limit(100)
    .populate({ path: 'exam', select: 'title resultsVisibility resultsReleased endDate showExplanations passingPercentage', populate: { path: 'subject', select: 'name' } }).select('-answers').lean();
  const now = new Date();
  ok(res, items.filter((a) => a.exam).map((a) => (resultVisible(a.exam, a, now) ? a : { ...a, score: undefined, percentage: undefined, passed: undefined, hidden: true })));
});

// ---------- Teacher review / results
export const examAttempts = asyncHandler(async (req, res) => {
  const exam = await loadExam(req.params.id);
  assertManage(req.user, exam);
  const filter = { exam: exam._id, status: { $ne: 'in_progress' } };
  if (req.query.needsReview === 'true') filter.needsReview = true;
  const items = await ExamAttempt.find(filter).populate('student', 'name email').select('-answers').sort('-submittedAt').lean();
  const graded = items.filter((i) => i.status === 'graded');
  ok(res, {
    attempts: items,
    stats: {
      count: items.length, graded: graded.length,
      average: graded.length ? round(graded.reduce((s, x) => s + x.percentage, 0) / graded.length) : 0,
      passRate: graded.length ? round((graded.filter((x) => x.passed).length / graded.length) * 100) : 0,
    },
  });
});

export const attemptForReview = asyncHandler(async (req, res) => {
  requireId(req.params.attemptId, 'attempt id');
  const a = await ExamAttempt.findById(req.params.attemptId).populate('student', 'name email').lean();
  if (!a) throw ApiError.notFound('Attempt not found');
  const exam = await Exam.findById(a.exam).lean();
  assertManage(req.user, exam);
  const qs = await Question.find({ exam: exam._id }).lean();
  const qm = new Map(qs.map((q) => [String(q._id), q]));
  ok(res, { attempt: { ...a, answers: a.answers.map((x) => ({ ...x, question: qm.get(String(x.question)) })) }, exam });
});

export const reviewAttempt = asyncHandler(async (req, res) => {
  requireId(req.params.attemptId, 'attempt id');
  const a = await ExamAttempt.findById(req.params.attemptId);
  if (!a) throw ApiError.notFound('Attempt not found');
  const exam = await Exam.findById(a.exam).lean();
  assertManage(req.user, exam);
  if (a.status === 'in_progress') throw ApiError.badRequest('Attempt is still in progress');
  try { await applyReview(a, req.body.grades, req.user); } catch (e) { if (e.status === 400) throw ApiError.badRequest(e.message); throw e; }
  if (a.status === 'graded') notify(a.student, { type: 'exam', title: `Your exam was graded: ${exam.title}`, link: `/app/exams/${exam._id}` });
  ok(res, { attempt: a });
});

export const examResultsCsv = asyncHandler(async (req, res) => {
  const exam = await loadExam(req.params.id);
  assertManage(req.user, exam);
  const rows = await ExamAttempt.find({ exam: exam._id, status: { $ne: 'in_progress' } }).populate('student', 'name email').lean();
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`; // CSV-injection safe
  const header = 'Student,Email,Attempt,Status,Score,Total,Percentage,Passed,Submitted';
  const lines = rows.map((r) => [r.student?.name, r.student?.email, r.attemptNumber, r.status, r.score, r.totalMarks, r.percentage, r.passed === undefined ? '' : r.passed ? 'Yes' : 'No', r.submittedAt?.toISOString()].map(esc).join(','));
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="exam-${exam._id}-results.csv"`);
  res.send([header, ...lines].join('\n'));
});
