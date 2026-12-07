import {
  User, ExamAttempt, Exam, Enrollment, Course, Resource, Scholarship, School, SchoolMember, Activity, Announcement, StudyTask,
  Bookmark, Notification, ScholarshipApplication, Lesson, Subject, ContactMessage,
} from '../models/index.js';
import { isAdmin } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler, ok, requireId, round } from '../utils/helpers.js';
import { resultVisible } from '../services/grading.js';

const avg = (arr) => (arr.length ? round(arr.reduce((s, x) => s + x, 0) / arr.length) : 0);

/** Build the full analytics object from a list of graded attempts (with populated exam.subject). */
export function computeStudentAnalytics(attempts) {
  const sorted = [...attempts].sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt));
  const history = sorted.map((a) => ({
    attemptId: a._id, examId: a.exam?._id, exam: a.exam?.title, subject: a.exam?.subject?.name || 'Unknown', date: a.submittedAt,
    percentage: a.percentage, score: a.score, totalMarks: a.totalMarks, passed: a.passed,
  }));
  const bySubject = {};
  for (const h of history) (bySubject[h.subject] ||= []).push(h.percentage);
  const subjectAverages = Object.entries(bySubject).map(([subject, v]) => ({ subject, average: avg(v), attempts: v.length }));

  const topicMap = {};
  for (const a of sorted) {
    for (const ans of a.answers || []) {
      if (!ans.topic || ans.needsReview) continue;
      const t = (topicMap[ans.topic] ||= { earned: 0, max: 0, subject: a.exam?.subject?.name });
      t.earned += ans.marksAwarded || 0; t.max += ans.maxMarks || 0;
    }
  }
  const topics = Object.entries(topicMap).filter(([, v]) => v.max > 0).map(([topic, v]) => ({ topic, subject: v.subject, percentage: round((v.earned / v.max) * 100), marks: `${round(v.earned, 1)}/${round(v.max, 1)}` }));
  const strongTopics = topics.filter((t) => t.percentage >= 70).sort((a, b) => b.percentage - a.percentage).slice(0, 8);
  const weakTopics = topics.filter((t) => t.percentage < 50).sort((a, b) => a.percentage - b.percentage).slice(0, 8);

  let improvement = null;
  if (history.length >= 4) {
    const half = Math.floor(history.length / 2);
    improvement = round(avg(history.slice(half).map((h) => h.percentage)) - avg(history.slice(0, half).map((h) => h.percentage)));
  }
  const best = history.reduce((m, h) => (h.percentage > (m?.percentage ?? -1) ? h : m), null);
  return {
    summary: { attempts: history.length, average: avg(history.map((h) => h.percentage)), passRate: history.length ? round((history.filter((h) => h.passed).length / history.length) * 100) : 0, best: best ? { exam: best.exam, percentage: best.percentage } : null, improvement },
    history, subjectAverages, topics, strongTopics, weakTopics,
  };
}

async function studentAttempts(studentId, { examFilter, applyVisibility } = {}) {
  const attempts = await ExamAttempt.find({ student: studentId, status: 'graded' })
    .populate({ path: 'exam', select: 'title subject createdBy resultsVisibility resultsReleased endDate course school', populate: { path: 'subject', select: 'name' } }).sort('-submittedAt').limit(500).lean();
  const now = new Date();
  return attempts.filter((a) => a.exam && (!examFilter || examFilter(a.exam)) && (!applyVisibility || resultVisible(a.exam, a, now)));
}

export const myAnalytics = asyncHandler(async (req, res) => {
  const attempts = await studentAttempts(req.user._id, { applyVisibility: true });
  const enrollments = await Enrollment.find({ student: req.user._id, status: { $in: ['active', 'completed'] } }).populate('course', 'title').lean();
  const data = computeStudentAnalytics(attempts);
  ok(res, { ...data, courses: { enrolled: enrollments.length, completed: enrollments.filter((e) => e.status === 'completed').length, averageProgress: avg(enrollments.map((e) => e.progress)), list: enrollments.map((e) => ({ title: e.course?.title, progress: e.progress, status: e.status })) } });
});

export const myReportCsv = asyncHandler(async (req, res) => {
  const attempts = await studentAttempts(req.user._id, { applyVisibility: true });
  const { history } = computeStudentAnalytics(attempts);
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`;
  const csv = ['Exam,Subject,Date,Score,Total,Percentage,Passed', ...history.map((h) => [h.exam, h.subject, new Date(h.date).toISOString().slice(0, 10), h.score, h.totalMarks, h.percentage, h.passed ? 'Yes' : 'No'].map(esc).join(','))].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="my-performance-report.csv"');
  res.send(csv);
});

/** Which attempts may `user` see for `studentId`? Returns an exam filter or throws 403. */
async function authorizeStudentView(user, studentId) {
  if (String(user._id) === String(studentId)) return { examFilter: null, applyVisibility: true };
  if (isAdmin(user)) return { examFilter: null };
  if (user.role === 'teacher') {
    const courseIds = (await Course.find({ teacher: user._id }).distinct('_id')).map(String);
    const taught = await Enrollment.exists({ student: studentId, course: { $in: courseIds }, status: { $in: ['active', 'completed'] } });
    const sat = await ExamAttempt.exists({ student: studentId, exam: { $in: await Exam.find({ createdBy: user._id }).distinct('_id') } });
    if (!taught && !sat) throw ApiError.forbidden('This student is not in your classes');
    // limit to the teacher's own exams / courses
    return { examFilter: (ex) => String(ex.createdBy) === String(user._id) || (ex.course && courseIds.includes(String(ex.course))) };
  }
  if (user.role === 'school') {
    const schools = await School.find({ owner: user._id }).distinct('_id');
    if (!(await SchoolMember.exists({ school: { $in: schools }, user: studentId, role: 'student', status: 'active' }))) throw ApiError.forbidden('This student is not a member of your school');
    return { examFilter: null };
  }
  throw ApiError.forbidden();
}

export const studentAnalyticsFor = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const student = await User.findOne({ _id: req.params.id, role: 'student' }).select('name email level year');
  if (!student) throw ApiError.notFound('Student not found');
  const scope = await authorizeStudentView(req.user, student._id);
  ok(res, { student, ...computeStudentAnalytics(await studentAttempts(student._id, scope)) });
});

/** Students a teacher teaches (via courses, school membership or their exams) with headline numbers. */
export const teacherOverview = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const [courses, exams] = await Promise.all([Course.find({ teacher: me }).select('title status enrolledCount lessonCount').lean(), Exam.find({ createdBy: me }).select('title status subject totalMarks').populate('subject', 'name').lean()]);
  const examIds = exams.map((e) => e._id);
  const attempts = await ExamAttempt.aggregate([
    { $match: { exam: { $in: examIds }, status: 'graded' } },
    { $group: { _id: '$exam', avg: { $avg: '$percentage' }, count: { $sum: 1 }, pass: { $avg: { $cond: ['$passed', 100, 0] } } } },
  ]);
  const am = new Map(attempts.map((a) => [String(a._id), a]));
  const courseIds = courses.map((c) => c._id);
  const students = await Enrollment.find({ course: { $in: courseIds }, status: { $in: ['active', 'completed'] } }).populate('student', 'name email level year').populate('course', 'title').lean();
  const studentIds = [...new Set(students.map((s) => String(s.student?._id)))];
  const perStudent = await ExamAttempt.aggregate([
    { $match: { exam: { $in: examIds }, status: 'graded' } },
    { $group: { _id: '$student', avg: { $avg: '$percentage' }, attempts: { $sum: 1 } } },
  ]);
  const psm = new Map(perStudent.map((p) => [String(p._id), p]));
  const pendingReviews = await ExamAttempt.countDocuments({ exam: { $in: examIds }, needsReview: true, status: 'submitted' });
  const roster = students.filter((s) => s.student).map((s) => ({ student: s.student, course: s.course?.title, progress: s.progress, average: psm.get(String(s.student._id)) ? round(psm.get(String(s.student._id)).avg) : null, attempts: psm.get(String(s.student._id))?.attempts || 0 }));
  ok(res, {
    totals: { courses: courses.length, exams: exams.length, students: studentIds.length, pendingReviews, resources: await Resource.countDocuments({ uploadedBy: me }) },
    exams: exams.map((e) => ({ ...e, attempts: am.get(String(e._id))?.count || 0, average: am.get(String(e._id)) ? round(am.get(String(e._id)).avg) : null, passRate: am.get(String(e._id)) ? round(am.get(String(e._id)).pass) : null })),
    courses, roster,
  });
});

export const studentDashboard = asyncHandler(async (req, res) => {
  const u = req.user; const now = new Date();
  const enrollments = await Enrollment.find({ student: u._id, status: { $in: ['active', 'completed'] } }).populate({ path: 'course', select: 'title subject lessonCount', populate: { path: 'subject', select: 'name' } }).sort('-updatedAt').limit(6).lean();
  const enrolledCourseIds = (await Enrollment.find({ student: u._id, status: { $in: ['active', 'completed'] } }).distinct('course'));
  const schoolIds = await SchoolMember.find({ user: u._id, role: 'student', status: 'active' }).distinct('school');
  const upcomingExams = await Exam.find({
    status: 'published', endDate: { $gte: now },
    $or: [{ course: { $exists: false }, school: { $exists: false } }, { course: { $in: enrolledCourseIds } }, { school: { $in: schoolIds }, course: { $exists: false } }],
  }).sort('startDate').limit(5).populate('subject', 'name').select('title startDate endDate durationMinutes subject').lean();
  const attempts = await studentAttempts(u._id, { applyVisibility: true });
  const analytics = computeStudentAnalytics(attempts);
  const viewed = await Activity.find({ user: u._id, action: 'view_resource' }).distinct('ref');
  const recFilter = { status: 'approved', _id: { $nin: viewed.slice(0, 200) } };
  if (u.level) recFilter.level = u.level;
  if (u.year) recFilter.$or = [{ year: u.year }, { year: { $exists: false } }];
  const [recommended, activities, bookmarkCount, unread, openTasks, doneTasks, overdue] = await Promise.all([
    Resource.find(recFilter).sort('-views -createdAt').limit(5).populate('subject', 'name').select('title type subject level views').lean(),
    Activity.find({ user: u._id }).sort('-createdAt').limit(8).lean(),
    Bookmark.countDocuments({ user: u._id }),
    Notification.countDocuments({ user: u._id, read: false }),
    StudyTask.countDocuments({ user: u._id, status: 'pending' }),
    StudyTask.countDocuments({ user: u._id, status: 'completed' }),
    StudyTask.countDocuments({ user: u._id, status: 'pending', dueDate: { $lt: now } }),
  ]);
  const tracked = await ScholarshipApplication.countDocuments({ user: u._id });
  ok(res, {
    enrollments, upcomingExams, recommended, activities,
    stats: { courses: enrolledCourseIds.length, examsTaken: analytics.summary.attempts, average: analytics.summary.average, bookmarks: bookmarkCount, unread, openTasks, doneTasks, overdue, scholarshipsTracked: tracked },
    trend: analytics.history.slice(-8), subjectAverages: analytics.subjectAverages, weakTopics: analytics.weakTopics.slice(0, 3),
  });
});

// ---------- Platform / admin
export async function platformCounts() {
  const [users, students, teachers, schools, verifiedSchools, courses, resources, exams, scholarships] = await Promise.all([
    User.countDocuments(), User.countDocuments({ role: 'student', isActive: true }), User.countDocuments({ role: 'teacher', isActive: true }),
    School.countDocuments(), School.countDocuments({ verificationStatus: 'verified' }), Course.countDocuments({ status: 'published' }),
    Resource.countDocuments({ status: 'approved' }), Exam.countDocuments({ status: 'published' }), Scholarship.countDocuments({ status: 'published' }),
  ]);
  return { users, students, teachers, schools, verifiedSchools, courses, resources, exams, scholarships };
}

export const platformAnalytics = asyncHandler(async (_req, res) => {
  const since8w = new Date(Date.now() - 56 * 24 * 3600 * 1000);
  const since14d = new Date(Date.now() - 14 * 24 * 3600 * 1000);
  const [counts, signups, attemptsPerDay, roles, topSubjects, activities, pending] = await Promise.all([
    platformCounts(),
    User.aggregate([{ $match: { createdAt: { $gte: since8w } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: { $dateTrunc: { date: '$createdAt', unit: 'week' } } } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    ExamAttempt.aggregate([{ $match: { createdAt: { $gte: since14d } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
    ExamAttempt.aggregate([{ $match: { status: 'graded' } }, { $group: { _id: '$subject', attempts: { $sum: 1 }, avg: { $avg: '$percentage' } } }, { $sort: { attempts: -1 } }, { $limit: 6 }, { $lookup: { from: 'subjects', localField: '_id', foreignField: '_id', as: 's' } }, { $project: { subject: { $arrayElemAt: ['$s.name', 0] }, attempts: 1, average: { $round: ['$avg', 1] } } }]),
    Activity.find().sort('-createdAt').limit(12).populate('user', 'name role').lean(),
    (async () => ({
      resources: await Resource.countDocuments({ status: 'pending' }), schools: await School.countDocuments({ verificationStatus: 'pending' }),
      scholarships: await Scholarship.countDocuments({ status: 'pending' }), contacts: await ContactMessage.countDocuments({ status: 'new' }),
    }))(),
  ]);
  ok(res, { counts, signups: signups.map((s) => ({ week: s._id, count: s.count })), attemptsPerDay: attemptsPerDay.map((s) => ({ day: s._id, count: s.count })), roles: roles.map((r) => ({ role: r._id, count: r.count })), topSubjects, activities, pending });
});

export const contentOverview = asyncHandler(async (_req, res) => {
  const [resByStatus, schByStatus, schVerify, announcements, lessons] = await Promise.all([
    Resource.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Scholarship.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Scholarship.countDocuments({ verificationStatus: 'unverified', status: { $ne: 'archived' } }),
    Announcement.countDocuments({ isPublished: true }), Lesson.countDocuments(),
  ]);
  const toMap = (arr) => Object.fromEntries(arr.map((x) => [x._id, x.count]));
  ok(res, { resources: toMap(resByStatus), scholarships: toMap(schByStatus), unverifiedScholarships: schVerify, announcements, lessons, subjects: await Subject.countDocuments({ isActive: true }) });
});

/** Public, non-sensitive, real counts for the homepage. */
export const publicStats = asyncHandler(async (_req, res) => {
  const c = await platformCounts();
  const latestResources = await Resource.find({ status: 'approved' }).sort('-createdAt').limit(4).populate('subject', 'name').select('title type level subject').lean();
  const categories = await Resource.aggregate([{ $match: { status: 'approved' } }, { $group: { _id: '$level', count: { $sum: 1 } } }]);
  ok(res, { students: c.students, teachers: c.teachers, schools: c.verifiedSchools, courses: c.courses, resources: c.resources, exams: c.exams, scholarships: c.scholarships, latestResources, categories: categories.map((x) => ({ level: x._id, count: x.count })) });
});
