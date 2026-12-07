import { Course, Lesson, Enrollment, Activity, Bookmark, SchoolMember, User } from '../models/index.js';
import { isAdmin } from '../config/constants.js';
import { audit } from '../services/audit.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler, ok, created, paginate, requireId, escapeRegex, pick } from '../utils/helpers.js';
import { assertSubjectLevel } from './academic.controller.js';
import { notify } from '../services/notify.js';

const isStaff = (u) => u && (isAdmin(u) || u.role === 'content_manager');
const canManage = (u, course) => u && (isAdmin(u) || (u.role === 'teacher' && String(course.teacher) === String(u._id)));

async function loadCourse(id) {
  requireId(id, 'course id');
  const c = await Course.findById(id);
  if (!c) throw ApiError.notFound('Course not found');
  return c;
}
function assertCanManage(user, course) { if (!canManage(user, course)) throw ApiError.forbidden('Only the course teacher or an administrator can do this'); }

async function recount(courseId) {
  const [lessonCount, enrolledCount] = await Promise.all([
    Lesson.countDocuments({ course: courseId, isPublished: true }),
    Enrollment.countDocuments({ course: courseId, status: { $in: ['active', 'completed'] } }),
  ]);
  await Course.updateOne({ _id: courseId }, { lessonCount, enrolledCount });
}

async function recomputeProgress(enrollment) {
  const total = await Lesson.countDocuments({ course: enrollment.course, isPublished: true });
  const valid = await Lesson.countDocuments({ _id: { $in: enrollment.completedLessons }, course: enrollment.course, isPublished: true });
  enrollment.progress = total ? Math.round((valid / total) * 100) : 0;
  if (total && valid >= total) { enrollment.status = 'completed'; enrollment.completedAt = enrollment.completedAt || new Date(); }
  else if (enrollment.status === 'completed') { enrollment.status = 'active'; enrollment.completedAt = undefined; }
  await enrollment.save();
}

export const listCourses = asyncHandler(async (req, res) => {
  const { q, subject, level, year, language, mine } = req.query;
  const filter = {};
  if (req.user && mine === 'true' && req.user.role === 'teacher') filter.teacher = req.user._id;
  else filter.status = 'published';
  if (subject) filter.subject = subject;
  if (level) filter.level = level;
  if (year) filter.year = year;
  if (language) filter.language = language;
  if (q) filter.title = new RegExp(escapeRegex(q), 'i');
  const { items, meta } = await paginate(Course, filter, req.query, {
    populate: [{ path: 'subject', select: 'name' }, { path: 'teacher', select: 'name' }], sortAllowed: ['createdAt', 'title', 'enrolledCount'], defaultLimit: 12,
  });
  ok(res, items, meta);
});

export const adminListCourses = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.q) filter.title = new RegExp(escapeRegex(req.query.q), 'i');
  const { items, meta } = await paginate(Course, filter, req.query, { populate: [{ path: 'subject', select: 'name' }, { path: 'teacher', select: 'name email' }], defaultLimit: 20 });
  ok(res, items, meta);
});

export const getCourse = asyncHandler(async (req, res) => {
  const course = await (await loadCourse(req.params.id)).populate([{ path: 'subject', select: 'name' }, { path: 'teacher', select: 'name' }, { path: 'combination', select: 'name code' }]);
  const manage = canManage(req.user, course) || isStaff(req.user);
  if (course.status !== 'published' && !manage) throw ApiError.notFound('Course not found');
  let enrollment = null;
  if (req.user?.role === 'student') enrollment = await Enrollment.findOne({ course: course._id, student: req.user._id });
  const hasAccess = !!(manage || (enrollment && ['active', 'completed'].includes(enrollment.status)));
  const lessonFilter = { course: course._id, ...(manage ? {} : { isPublished: true }) };
  let lq = Lesson.find(lessonFilter).sort('order createdAt');
  if (hasAccess) lq = lq.populate({ path: 'resources', select: 'title type status', match: { status: 'approved' } });
  else lq = lq.select('title order topic objectives');
  const lessons = await lq.lean();
  const bookmarked = req.user ? !!(await Bookmark.exists({ user: req.user._id, targetType: 'course', target: course._id })) : false;
  ok(res, { course, lessons, enrollment, hasAccess, canManage: !!canManage(req.user, course), bookmarked });
});

export const createCourse = asyncHandler(async (req, res) => {
  await assertSubjectLevel(req.body.subject, req.body.level);
  const { teacher, ...rest } = req.body;
  if (!teacher) throw ApiError.badRequest('Select the teacher this course is assigned to');
  if (!(await User.exists({ _id: teacher, role: 'teacher', isActive: true }))) throw ApiError.badRequest('Selected user is not an active teacher');
  const course = await Course.create({ ...rest, teacher });
  await audit(req, { action: 'course.create', targetType: 'Course', targetId: course._id, summary: course.title });
  created(res, { course });
});

export const updateCourse = asyncHandler(async (req, res) => {
  const course = await loadCourse(req.params.id);
  assertCanManage(req.user, course);
  if (!isAdmin(req.user)) delete req.body.teacher; // only administrators (re)assign a course to a teacher
  const next = { subject: course.subject, level: course.level, ...req.body };
  await assertSubjectLevel(next.subject, next.level);
  const wasPublished = course.status === 'published';
  const prevStatus = course.status;
  if (req.body.teacher && String(req.body.teacher) !== String(course.teacher) && !(await User.exists({ _id: req.body.teacher, role: 'teacher', isActive: true }))) throw ApiError.badRequest('Selected user is not an active teacher');
  Object.assign(course, req.body);
  await course.save();
  if (isAdmin(req.user)) await audit(req, { action: 'course.update', targetType: 'Course', targetId: course._id, summary: course.title, changes: { status: { from: prevStatus, to: course.status } } });
  if (!wasPublished && course.status === 'published') {
    // announce to followers? keep light: notify nobody by default
  }
  ok(res, { course });
});

export const deleteCourse = asyncHandler(async (req, res) => {
  const course = await loadCourse(req.params.id);
  assertCanManage(req.user, course);
  course.status = 'archived';
  await course.save();
  if (isAdmin(req.user)) await audit(req, { action: 'course.archive', targetType: 'Course', targetId: course._id, summary: course.title });
  ok(res, { message: 'Course archived' });
});

// ---------- Lessons
export const createLesson = asyncHandler(async (req, res) => {
  const course = await loadCourse(req.params.id);
  assertCanManage(req.user, course);
  const count = await Lesson.countDocuments({ course: course._id });
  const lesson = await Lesson.create({ ...req.body, order: req.body.order ?? count, course: course._id });
  await recount(course._id);
  if (course.status === 'published' && lesson.isPublished) {
    const students = await Enrollment.find({ course: course._id, status: { $in: ['active', 'completed'] } }).distinct('student');
    notify(students, { type: 'course', title: `New lesson in ${course.title}`, body: lesson.title, link: `/app/courses/${course._id}` });
  }
  created(res, { lesson });
});

export const updateLesson = asyncHandler(async (req, res) => {
  requireId(req.params.lessonId, 'lesson id');
  const lesson = await Lesson.findById(req.params.lessonId);
  if (!lesson) throw ApiError.notFound('Lesson not found');
  const course = await loadCourse(lesson.course);
  assertCanManage(req.user, course);
  Object.assign(lesson, req.body);
  await lesson.save();
  await recount(course._id);
  ok(res, { lesson });
});

export const deleteLesson = asyncHandler(async (req, res) => {
  requireId(req.params.lessonId, 'lesson id');
  const lesson = await Lesson.findById(req.params.lessonId);
  if (!lesson) throw ApiError.notFound('Lesson not found');
  const course = await loadCourse(lesson.course);
  assertCanManage(req.user, course);
  await lesson.deleteOne();
  await recount(course._id);
  ok(res, { message: 'Lesson deleted' });
});

export const completeLesson = asyncHandler(async (req, res) => {
  requireId(req.params.lessonId, 'lesson id');
  const lesson = await Lesson.findById(req.params.lessonId);
  if (!lesson || !lesson.isPublished) throw ApiError.notFound('Lesson not found');
  const enrollment = await Enrollment.findOne({ course: lesson.course, student: req.user._id, status: { $in: ['active', 'completed'] } });
  if (!enrollment) throw ApiError.forbidden('Enroll in this course first');
  const done = req.body?.completed !== false;
  const has = enrollment.completedLessons.some((l) => String(l) === String(lesson._id));
  if (done && !has) enrollment.completedLessons.push(lesson._id);
  if (!done && has) enrollment.completedLessons = enrollment.completedLessons.filter((l) => String(l) !== String(lesson._id));
  enrollment.lastLessonAt = new Date();
  await recomputeProgress(enrollment);
  if (done) Activity.create({ user: req.user._id, action: 'complete_lesson', refModel: 'Lesson', ref: lesson._id, label: lesson.title }).catch(() => {});
  ok(res, { enrollment });
});

// ---------- Enrollment
export const enroll = asyncHandler(async (req, res) => {
  const course = await loadCourse(req.params.id);
  if (course.status !== 'published') throw ApiError.badRequest('This course is not open for enrollment');
  const existing = await Enrollment.findOne({ course: course._id, student: req.user._id });
  if (existing && existing.status !== 'removed') throw ApiError.conflict('You are already enrolled or awaiting approval');
  const status = course.enrollment === 'approval' ? 'pending' : 'active';
  const enrollment = existing ? Object.assign(existing, { status, completedLessons: [], progress: 0 }) : new Enrollment({ course: course._id, student: req.user._id, status });
  await enrollment.save();
  await recount(course._id);
  notify(course.teacher, { type: 'course', title: status === 'pending' ? 'Enrollment request' : 'New student enrolled', body: `${req.user.name} → ${course.title}`, link: `/app/teaching/courses/${course._id}` });
  created(res, { enrollment });
});

export const unenroll = asyncHandler(async (req, res) => {
  const course = await loadCourse(req.params.id);
  const e = await Enrollment.findOne({ course: course._id, student: req.user._id });
  if (!e || e.status === 'removed') throw ApiError.notFound('You are not enrolled in this course');
  e.status = 'removed';
  await e.save();
  await recount(course._id);
  ok(res, { message: 'You have left the course' });
});

export const myEnrollments = asyncHandler(async (req, res) => {
  const items = await Enrollment.find({ student: req.user._id, status: { $in: ['active', 'completed', 'pending'] } })
    .populate({ path: 'course', select: 'title level year subject teacher lessonCount status', populate: [{ path: 'subject', select: 'name' }, { path: 'teacher', select: 'name' }] }).sort('-updatedAt').lean();
  ok(res, items.filter((i) => i.course));
});

export const courseEnrollments = asyncHandler(async (req, res) => {
  const course = await loadCourse(req.params.id);
  assertCanManage(req.user, course);
  const items = await Enrollment.find({ course: course._id, status: { $ne: 'removed' } }).populate('student', 'name email level year').sort('-createdAt').lean();
  ok(res, items);
});

export const updateEnrollment = asyncHandler(async (req, res) => {
  const course = await loadCourse(req.params.id);
  assertCanManage(req.user, course);
  requireId(req.params.enrollmentId, 'enrollment id');
  const e = await Enrollment.findOne({ _id: req.params.enrollmentId, course: course._id });
  if (!e) throw ApiError.notFound('Enrollment not found');
  e.status = req.body.status === 'active' && e.progress >= 100 ? 'completed' : req.body.status;
  await e.save();
  await recount(course._id);
  notify(e.student, { type: 'course', title: e.status === 'removed' ? `Removed from ${course.title}` : `Enrollment approved: ${course.title}`, link: `/app/courses/${course._id}` });
  ok(res, { enrollment: e });
});

/** Teachers enroll students from their school (bulk) — only students who are active members of one of the teacher's schools. */
export const teacherEnrollStudent = asyncHandler(async (req, res) => {
  const course = await loadCourse(req.params.id);
  assertCanManage(req.user, course);
  const { studentId } = req.body;
  requireId(studentId, 'studentId');
  const teacherSchools = await SchoolMember.find({ user: req.user._id, role: 'teacher', status: 'active' }).distinct('school');
  const ok1 = await SchoolMember.exists({ user: studentId, role: 'student', status: 'active', school: { $in: teacherSchools } });
  if (!ok1 && !isAdmin(req.user)) throw ApiError.forbidden('Student is not in one of your schools');
  const e = await Enrollment.findOneAndUpdate({ course: course._id, student: studentId }, { $set: { status: 'active' } }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true });
  await recount(course._id);
  ok(res, { enrollment: e });
});

export { pick };
