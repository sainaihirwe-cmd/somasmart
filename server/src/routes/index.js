import { Router } from 'express';
import { protect, authorize, access, superOnly } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadSingle } from '../middleware/upload.js';
import { authLimiter, aiLimiter, contactLimiter, messageLimiter } from '../middleware/security.js';
import * as v from '../validators/index.js';
import * as auth from '../controllers/auth.controller.js';
import * as users from '../controllers/user.controller.js';
import * as schools from '../controllers/school.controller.js';
import * as academic from '../controllers/academic.controller.js';
import * as courses from '../controllers/course.controller.js';
import * as resources from '../controllers/resource.controller.js';
import * as exams from '../controllers/exam.controller.js';
import * as sch from '../controllers/scholarship.controller.js';
import * as planner from '../controllers/planner.controller.js';
import * as comm from '../controllers/communication.controller.js';
import * as analytics from '../controllers/analytics.controller.js';
import * as misc from '../controllers/misc.controller.js';
import * as adminCtl from '../controllers/admin.controller.js';
import { bookmarkSchema } from '../validators/index.js';
import { toggleBookmark, myBookmarks } from '../controllers/bookmark.controller.js';
import { z } from 'zod';

const R = { STUDENT: 'student', TEACHER: 'teacher', SCHOOL: 'school', ADMIN: 'admin', CM: 'content_manager' };
const CM = 'content_manager';
const router = Router();

// ------------------------------------------------------------------ health + public
router.get('/health', (_req, res) => res.json({ success: true, status: 'ok', time: new Date() }));
router.get('/public/stats', analytics.publicStats);
router.get('/public/settings', misc.publicSettings);
router.post('/public/contact', contactLimiter, validate(v.contactSchema), comm.submitContact);

// ------------------------------------------------------------------ auth
const a = Router();
a.post('/register', authLimiter, validate(v.registerSchema), auth.register);
a.post('/login', authLimiter, validate(v.loginSchema), auth.login);
a.post('/logout', auth.logout);
a.get('/me', protect, auth.me);
a.get('/verify-email/:token', auth.verifyEmail);
a.post('/resend-verification', protect, authLimiter, auth.resendVerification);
a.post('/forgot-password', authLimiter, validate(v.forgotSchema), auth.forgotPassword);
a.post('/reset-password/:token', authLimiter, validate(v.resetSchema), auth.resetPassword);
a.post('/change-password', protect, validate(v.changePasswordSchema), auth.changePassword);
router.use('/auth', a);

// ------------------------------------------------------------------ users
const u = Router();
u.patch('/me', protect, validate(v.profileSchema), users.updateProfile);
u.get('/', protect, access('users.view'), users.listUsers);
u.post('/', protect, access('users.manage'), validate(v.adminCreateUserSchema), users.adminCreateUser);
u.get('/:id', protect, access('users.view'), users.getUser);
u.patch('/:id', protect, access('users.manage'), validate(v.adminUserUpdateSchema), users.adminUpdateUser);
router.use('/users', u);

// ------------------------------------------------------------------ schools
const s = Router();
s.get('/', schools.listSchools);
s.get('/admin/all', protect, access('schools.manage'), schools.adminListSchools);
s.get('/mine', protect, authorize(R.SCHOOL), schools.mySchool);
s.get('/memberships', protect, schools.myMemberships);
s.post('/', protect, access('schools.manage', 'school'), validate(v.schoolSchema), schools.createSchool);
s.post('/invitations/:memberId/respond', protect, authorize(R.TEACHER), validate(v.memberStatusSchema), schools.respondInvitation);
s.get('/:id', protect, schools.getSchool);
s.patch('/:id', protect, access('schools.manage', 'school'), validate(v.schoolSchema.partial()), schools.updateSchool);
s.patch('/:id/verify', protect, access('schools.manage'), validate(v.verifySchoolSchema), schools.verifySchool);
s.get('/:id/members', protect, access('schools.manage', 'school'), schools.listMembers);
s.post('/:id/accounts', protect, access('schools.manage', 'school'), validate(v.createAccountSchema), schools.createAccount);
s.post('/:id/invitations', protect, access('schools.manage', 'school'), validate(v.inviteSchema), schools.inviteTeacher);
s.patch('/:id/members/:memberId', protect, access('schools.manage', 'school'), validate(v.memberStatusSchema), schools.updateMember);
s.post('/:id/join', protect, authorize(R.STUDENT), schools.requestJoin);
s.get('/:id/report', protect, access('schools.manage', 'school'), schools.schoolReport);
s.post('/:id/announcements', protect, access('schools.manage', 'school'), validate(v.announcementSchema), schools.schoolAnnouncement);
router.use('/schools', s);

// ------------------------------------------------------------------ academic structure
const sub = Router();
sub.get('/', academic.listSubjects);
sub.post('/', protect, access('subjects.manage', CM), validate(v.subjectSchema), academic.createSubject);
sub.patch('/:id', protect, access('subjects.manage', CM, 'teacher'), validate(v.subjectSchema.partial()), academic.updateSubject);
sub.delete('/:id', protect, access('subjects.manage'), academic.deleteSubject);
router.use('/subjects', sub);
const comb = Router();
comb.get('/', academic.listCombinations);
comb.post('/', protect, access('subjects.manage', CM), validate(v.combinationSchema), academic.createCombination);
comb.patch('/:id', protect, access('subjects.manage', CM, 'teacher'), validate(v.combinationSchema.partial()), academic.updateCombination);
comb.delete('/:id', protect, access('subjects.manage'), academic.deleteCombination);
router.use('/combinations', comb);

// ------------------------------------------------------------------ courses
const c = Router();
c.get('/', protect, courses.listCourses);
c.get('/admin/all', protect, access('courses.manage', CM), courses.adminListCourses);
c.get('/enrolled/me', protect, authorize(R.STUDENT), courses.myEnrollments);
c.post('/', protect, access('courses.manage'), validate(v.courseSchema), courses.createCourse);
c.get('/:id', protect, courses.getCourse);
c.patch('/:id', protect, access('courses.manage', 'teacher'), validate(v.courseSchema.partial()), courses.updateCourse);
c.delete('/:id', protect, access('courses.manage'), courses.deleteCourse);
c.post('/:id/lessons', protect, access('courses.manage', 'teacher'), validate(v.lessonSchema), courses.createLesson);
c.patch('/:id/lessons/:lessonId', protect, access('courses.manage', 'teacher'), validate(v.lessonSchema.partial()), courses.updateLesson);
c.delete('/:id/lessons/:lessonId', protect, access('courses.manage', 'teacher'), courses.deleteLesson);
c.post('/:id/lessons/:lessonId/complete', protect, authorize(R.STUDENT), validate(z.object({ completed: z.boolean().optional() })), courses.completeLesson);
c.post('/:id/enroll', protect, authorize(R.STUDENT), courses.enroll);
c.delete('/:id/enroll', protect, authorize(R.STUDENT), courses.unenroll);
c.get('/:id/enrollments', protect, access('courses.manage', 'teacher'), courses.courseEnrollments);
c.post('/:id/enrollments', protect, access('courses.manage', 'teacher'), validate(z.object({ studentId: v.objectId })), courses.teacherEnrollStudent);
c.patch('/:id/enrollments/:enrollmentId', protect, access('courses.manage', 'teacher'), validate(v.enrollmentStatusSchema), courses.updateEnrollment);
router.use('/courses', c);

// ------------------------------------------------------------------ resources
const r = Router();
const uploaders = ['teacher', CM];
r.get('/', protect, resources.listResources);
r.get('/manage', protect, access('resources.moderate', ...uploaders), resources.manageResources);
r.get('/recent', protect, resources.recentResources);
r.post('/', protect, access('resources.moderate', ...uploaders), uploadSingle('file'), validate(v.resourceMetaSchema), resources.createResource);
r.get('/:id', protect, resources.getResource);
r.get('/:id/file', protect, resources.getFile);
r.patch('/:id', protect, access('resources.moderate', ...uploaders), uploadSingle('file'), validate(v.resourceMetaSchema.partial()), resources.updateResource);
r.delete('/:id', protect, access('resources.moderate', ...uploaders), resources.deleteResource);
r.patch('/:id/review', protect, access('resources.moderate', CM), validate(v.reviewSchema), resources.reviewResource);
router.use('/resources', r);

// ------------------------------------------------------------------ exams
const e = Router();
const examMakers = ['teacher', CM];
e.get('/available', protect, authorize(R.STUDENT), exams.availableExams);
e.get('/attempts/mine', protect, authorize(R.STUDENT), exams.myAttempts);
e.get('/attempts/:attemptId/session', protect, authorize(R.STUDENT), exams.attemptSession);
e.put('/attempts/:attemptId/answers', protect, authorize(R.STUDENT), validate(v.saveAnswersSchema), exams.saveAnswers);
e.post('/attempts/:attemptId/submit', protect, authorize(R.STUDENT), validate(v.saveAnswersSchema.partial()), exams.submitAttempt);
e.get('/attempts/:attemptId/result', protect, authorize(R.STUDENT), exams.attemptResult);
e.get('/attempts/:attemptId/review', protect, access('exams.manage', ...examMakers), exams.attemptForReview);
e.post('/attempts/:attemptId/review', protect, access('exams.manage', ...examMakers), validate(v.reviewAttemptSchema), exams.reviewAttempt);
e.get('/manage', protect, access('exams.manage', ...examMakers), exams.manageExams);
e.post('/', protect, access('exams.manage', ...examMakers), validate(v.examSchema), exams.createExam);
e.get('/:id', protect, authorize(R.STUDENT), exams.examForStudent);
e.post('/:id/start', protect, authorize(R.STUDENT), exams.startAttempt);
e.get('/:id/manage', protect, access('exams.manage', ...examMakers), exams.getExamForManage);
e.patch('/:id', protect, access('exams.manage', ...examMakers), validate(v.examBase.partial()), exams.updateExam);
e.patch('/:id/status', protect, access('exams.manage', ...examMakers), validate(z.object({ status: z.enum(['draft', 'published', 'archived']) })), exams.setExamStatus);
e.post('/:id/release', protect, access('exams.manage', ...examMakers), validate(z.object({ released: z.boolean().optional() })), exams.releaseResults);
e.post('/:id/questions', protect, access('exams.manage', ...examMakers), validate(v.questionSchema), exams.addQuestion);
e.patch('/:id/questions/:qid', protect, access('exams.manage', ...examMakers), validate(v.questionSchema), exams.updateQuestion);
e.delete('/:id/questions/:qid', protect, access('exams.manage', ...examMakers), exams.deleteQuestion);
e.get('/:id/attempts', protect, access('exams.manage', ...examMakers), exams.examAttempts);
e.get('/:id/results.csv', protect, access('exams.manage', ...examMakers), exams.examResultsCsv);
router.use('/exams', e);

// ------------------------------------------------------------------ scholarships
const sc = Router();
sc.get('/', protect, sch.listScholarships);
sc.get('/manage', protect, access('scholarships.manage', CM), sch.manageScholarships);
sc.get('/applications/mine', protect, authorize(R.STUDENT), sch.myApplications);
sc.post('/', protect, access('scholarships.manage', CM), validate(v.scholarshipSchema), sch.createScholarship);
sc.get('/:id', protect, sch.getScholarship);
sc.patch('/:id', protect, access('scholarships.manage', CM), validate(v.scholarshipSchema.partial()), sch.updateScholarship);
sc.delete('/:id', protect, access('scholarships.manage', CM), sch.deleteScholarship);
sc.put('/:id/track', protect, authorize(R.STUDENT), validate(v.trackSchema.partial({ notes: true })), sch.trackScholarship);
sc.delete('/:id/track', protect, authorize(R.STUDENT), sch.untrackScholarship);
router.use('/scholarships', sc);

// ------------------------------------------------------------------ planner
const p = Router();
p.use(protect, authorize(R.STUDENT));
p.get('/summary', planner.plannerSummary);
p.get('/plans', planner.listPlans);
p.post('/plans', validate(v.planSchema), planner.createPlan);
p.patch('/plans/:id', validate(v.planBase.partial()), planner.updatePlan);
p.delete('/plans/:id', planner.deletePlan);
p.get('/tasks', planner.listTasks);
p.post('/tasks', validate(v.taskSchema), planner.createTask);
p.patch('/tasks/:id', validate(v.taskSchema.partial()), planner.updateTask);
p.delete('/tasks/:id', planner.deleteTask);
router.use('/planner', p);

// ------------------------------------------------------------------ bookmarks / notifications / announcements / messages
router.post('/bookmarks/toggle', protect, validate(bookmarkSchema), toggleBookmark);
router.get('/bookmarks', protect, myBookmarks);

const n = Router();
n.use(protect);
n.get('/', comm.listNotifications);
n.get('/unread-count', comm.unreadCount);
n.patch('/read-all', comm.markAllRead);
n.patch('/:id/read', comm.markRead);
n.delete('/:id', comm.deleteNotification);
router.use('/notifications', n);

const an = Router();
an.get('/', protect, comm.listAnnouncements);
an.get('/manage', protect, access('announcements.manage', CM), comm.manageAnnouncements);
an.post('/', protect, access('announcements.manage', CM), validate(v.announcementSchema), comm.createAnnouncement);
an.patch('/:id', protect, access('announcements.manage', CM), validate(v.announcementSchema.partial()), comm.updateAnnouncement);
an.delete('/:id', protect, access('announcements.manage', CM), comm.deleteAnnouncement);
router.use('/announcements', an);

const m = Router();
m.use(protect, authorize(R.STUDENT, R.TEACHER, R.ADMIN));
m.get('/conversations', comm.conversations);
m.get('/contacts', comm.contacts);
m.get('/thread/:userId', comm.thread);
m.post('/', messageLimiter, validate(v.messageSchema), comm.sendMessage);
m.post('/:id/report', comm.reportMessage);
router.use('/messages', m);

// ------------------------------------------------------------------ analytics
const an2 = Router();
an2.use(protect);
an2.get('/me', authorize(R.STUDENT), analytics.myAnalytics);
an2.get('/me/report.csv', authorize(R.STUDENT), analytics.myReportCsv);
an2.get('/student-dashboard', authorize(R.STUDENT), analytics.studentDashboard);
an2.get('/student/:id', access('users.view', 'teacher', 'school'), analytics.studentAnalyticsFor);
an2.get('/teacher', authorize(R.TEACHER), analytics.teacherOverview);
an2.get('/platform', access('analytics.view'), analytics.platformAnalytics);
an2.get('/content', access('analytics.view', CM), analytics.contentOverview);
router.use('/analytics', an2);

// ------------------------------------------------------------------ AI
router.get('/ai/status', protect, misc.aiStatus);
router.post('/ai/chat', protect, aiLimiter, validate(v.aiSchema), misc.aiChat);

// ------------------------------------------------------------------ admin (administrators + super administrator)
const ad = Router();
ad.use(protect, authorize(R.ADMIN));
ad.get('/permissions', adminCtl.permissionCatalog);
ad.get('/settings', misc.adminSettings);
ad.put('/settings', access('settings.manage'), validate(v.settingsSchema), misc.updateSettings);
ad.get('/contacts', access('messages.moderate'), comm.listContacts);
ad.patch('/contacts/:id', access('messages.moderate'), comm.resolveContact);
ad.get('/reported-messages', access('messages.moderate'), comm.reportedMessages);
ad.get('/audit-logs', access('logs.view'), adminCtl.auditLogs);
ad.get('/audit-logs/actions', access('logs.view'), adminCtl.auditActions);
ad.get('/users/:id/activity', access('users.view'), adminCtl.userActivity);
ad.post('/notifications', access('notifications.manage'), validate(v.broadcastSchema), adminCtl.broadcast);
ad.get('/notifications', access('notifications.manage'), adminCtl.broadcastHistory);
ad.get('/reports/users.csv', access('users.view'), adminCtl.usersCsv);
router.use('/admin', ad);

// ------------------------------------------------------------------ super administrator only
const sa = Router();
sa.use(protect, superOnly);
sa.get('/admins', adminCtl.listAdmins);
sa.post('/admins', validate(v.adminAccountSchema), adminCtl.createAdmin);
sa.patch('/admins/:id', validate(v.adminAccountUpdateSchema), adminCtl.updateAdmin);
sa.delete('/admins/:id', adminCtl.deleteAdmin);
router.use('/superadmin', sa);

export default router;
