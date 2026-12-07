import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { api, startDb, stopDb, resetDb, makeUser, makeSubject, makeCourse, future, models } from './helpers.js';
import { runReminders } from '../src/services/jobs.js';

const { Notification, Resource, Enrollment, School } = models;

beforeAll(startDb);
afterAll(stopDb);
beforeEach(resetDb);

const pdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');

describe('role-based access control', () => {
  it('blocks non-admins from admin endpoints and users from listing users', async () => {
    const student = await makeUser('student');
    const teacher = await makeUser('teacher');
    for (const [method, url] of [['get', '/api/users'], ['get', '/api/admin/settings'], ['get', '/api/analytics/platform'], ['get', '/api/schools/admin/all']]) {
      expect((await api()[method](url).set(student.h)).status).toBe(403);
      expect((await api()[method](url).set(teacher.h)).status).toBe(403);
      expect((await api()[method](url)).status).toBe(401);
    }
  });

  it('admin can manage roles but cannot demote or deactivate self', async () => {
    const admin = await makeUser('admin');
    const student = await makeUser('student');
    const r = await api().patch(`/api/users/${student.user._id}`).set(admin.h).send({ role: 'content_manager' });
    expect(r.status).toBe(200);
    expect(r.body.data.user.role).toBe('content_manager');
    expect((await api().patch(`/api/users/${admin.user._id}`).set(admin.h).send({ role: 'student' })).status).toBe(403);
    expect((await api().patch(`/api/users/${admin.user._id}`).set(admin.h).send({ isActive: false })).status).toBe(403);
  });

  it('users cannot change their own role through profile update (mass assignment)', async () => {
    const student = await makeUser('student');
    const res = await api().patch('/api/users/me').set(student.h).send({ role: 'admin', isActive: true, name: 'New Name' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.role).toBe('student');
    expect(res.body.data.user.name).toBe('New Name');
  });
});

describe('courses', () => {
  it('teacher creates a course + lessons; student enrols and tracks completion', async () => {
    const teacher = await makeUser('teacher');
    const student = await makeUser('student');
    const subject = await makeSubject('Physics');
    const c = (await makeCourse(teacher, { title: 'Motion', subject: String(subject._id), level: 'A-Level', status: 'published' }));
    const l1 = (await api().post(`/api/courses/${c._id}/lessons`).set(teacher.h).send({ title: 'Speed', content: 'v = d/t' })).body.data.lesson;
    const l2 = (await api().post(`/api/courses/${c._id}/lessons`).set(teacher.h).send({ title: 'Velocity' })).body.data.lesson;

    // not enrolled: lesson content is hidden
    let d = await api().get(`/api/courses/${c._id}`).set(student.h);
    expect(d.body.data.hasAccess).toBe(false);
    expect(d.body.data.lessons[0].content).toBeUndefined();
    expect((await api().post(`/api/courses/${c._id}/lessons/${l1._id}/complete`).set(student.h).send({})).status).toBe(403);

    expect((await api().post(`/api/courses/${c._id}/enroll`).set(student.h)).status).toBe(201);
    expect((await api().post(`/api/courses/${c._id}/enroll`).set(student.h)).status).toBe(409);
    d = await api().get(`/api/courses/${c._id}`).set(student.h);
    expect(d.body.data.lessons[0].content).toBe('v = d/t');

    let p = await api().post(`/api/courses/${c._id}/lessons/${l1._id}/complete`).set(student.h).send({});
    expect(p.body.data.enrollment.progress).toBe(50);
    p = await api().post(`/api/courses/${c._id}/lessons/${l2._id}/complete`).set(student.h).send({});
    expect(p.body.data.enrollment.progress).toBe(100);
    expect(p.body.data.enrollment.status).toBe('completed');
  });

  it('enforces ownership: another teacher cannot edit; students cannot create', async () => {
    const t1 = await makeUser('teacher'); const t2 = await makeUser('teacher'); const s = await makeUser('student');
    const subject = await makeSubject();
    const c = (await makeCourse(t1, { title: 'Mine', subject: String(subject._id), level: 'O-Level' }));
    expect((await api().patch(`/api/courses/${c._id}`).set(t2.h).send({ title: 'Hacked' })).status).toBe(403);
    expect((await api().delete(`/api/courses/${c._id}`).set(t2.h)).status).toBe(403);
    expect((await api().post('/api/courses').set(s.h).send({ title: 'Nope', subject: String(subject._id), level: 'O-Level' })).status).toBe(403);
    // draft courses are invisible to the public
    expect((await api().get(`/api/courses/${c._id}`).set((await makeUser('student')).h)).status).toBe(404);
  });

  it('approval-based enrolment waits for the teacher', async () => {
    const t = await makeUser('teacher'); const s = await makeUser('student'); const subject = await makeSubject();
    const c = (await makeCourse(t, { title: 'Gated', subject: String(subject._id), level: 'O-Level', status: 'published', enrollment: 'approval' }));
    const e = (await api().post(`/api/courses/${c._id}/enroll`).set(s.h)).body.data.enrollment;
    expect(e.status).toBe('pending');
    expect((await api().patch(`/api/courses/${c._id}/enrollments/${e._id}`).set(s.h).send({ status: 'active' })).status).toBe(403);
    expect((await api().patch(`/api/courses/${c._id}/enrollments/${e._id}`).set(t.h).send({ status: 'active' })).status).toBe(200);
    expect((await Enrollment.findById(e._id)).status).toBe('active');
  });

  it('rejects a subject at a level it is not offered at', async () => {
    const t = await makeUser('teacher'); const sod = await makeSubject('Software Development', ['A-Level']);
    const admin = await makeUser('admin');
    const res = await api().post('/api/courses').set(admin.h).send({ title: 'SoD', subject: String(sod._id), level: 'O-Level', teacher: String(t.user._id) });
    expect(res.status).toBe(400);
  });
});

describe('learning resources', () => {
  it('validates type + content, requires approval for teachers, and protects files', async () => {
    const teacher = await makeUser('teacher'); const cm = await makeUser('content_manager'); const student = await makeUser('student');
    const subject = await makeSubject();
    const meta = { title: 'Notes on Forces', type: 'notes', level: 'O-Level', subject: String(subject._id) };
    const up = (who, buf, name, type) => api().post('/api/resources').set(who.h).field(meta).attach('file', buf, { filename: name, contentType: type });

    expect((await up(teacher, Buffer.from('MZ-not-a-pdf'), 'x.pdf', 'application/pdf')).status).toBe(400); // signature mismatch
    expect((await up(teacher, Buffer.from('#!/bin/sh'), 'x.sh', 'application/x-sh')).status).toBe(400); // type not allowed
    expect((await api().post('/api/resources').set(student.h).field(meta).attach('file', pdf, 'a.pdf')).status).toBe(403);

    const created = await up(teacher, pdf, 'notes.pdf', 'application/pdf');
    expect(created.status).toBe(201);
    const id = created.body.data.resource._id;
    expect(created.body.data.resource.status).toBe('pending');

    // pending: invisible publicly and no file access for students
    expect((await api().get('/api/resources').set((await makeUser('student')).h)).body.data).toHaveLength(0);
    expect((await api().get(`/api/resources/${id}`).set((await makeUser('student')).h)).status).toBe(404);
    expect((await api().get(`/api/resources/${id}/file`).set(student.h)).status).toBe(404);
    expect((await api().get(`/api/resources/${id}/file`).set(teacher.h)).status).toBe(200); // owner can preview
    expect((await api().get(`/api/resources/${id}/file`)).status).toBe(401);

    // other teacher can't approve; CM can
    const t2 = await makeUser('teacher');
    expect((await api().patch(`/api/resources/${id}/review`).set(t2.h).send({ status: 'approved' })).status).toBe(403);
    expect((await api().patch(`/api/resources/${id}/review`).set(cm.h).send({ status: 'approved' })).status).toBe(200);

    const list = await api().get('/api/resources?q=forces&level=O-Level').set((await makeUser('student')).h);
    expect(list.body.data).toHaveLength(1);
    expect(JSON.stringify(list.body)).not.toMatch(/publicId/); // storage internals not exposed
    const dl = await api().get(`/api/resources/${id}/file?download=1`).set(student.h);
    expect(dl.status).toBe(200);
    expect(dl.headers['content-disposition']).toMatch(/attachment/);
    expect((await Resource.findById(id)).downloads).toBe(1);

    // CM uploads are auto-approved; bookmarks + recents work
    const cmUpload = await up(cm, pdf, 'cm.pdf', 'application/pdf');
    expect(cmUpload.body.data.resource.status).toBe('approved');
    expect((await api().post('/api/bookmarks/toggle').set(student.h).send({ targetType: 'resource', target: id })).body.data.bookmarked).toBe(true);
    expect((await api().get(`/api/resources/${id}`).set(student.h)).body.data.bookmarked).toBe(true);
    expect((await api().get('/api/resources/recent').set(student.h)).body.data.length).toBe(1);
    expect((await api().post('/api/bookmarks/toggle').set(student.h).send({ targetType: 'resource', target: id })).body.data.bookmarked).toBe(false);
  });

  it('rejects oversize uploads', async () => {
    const teacher = await makeUser('teacher'); const subject = await makeSubject();
    const big = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(16 * 1024 * 1024)]);
    const res = await api().post('/api/resources').set(teacher.h).field({ title: 'Too big', type: 'notes', level: 'O-Level', subject: String(subject._id) }).attach('file', big, { filename: 'big.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/too large/i);
  });
});

describe('scholarships', () => {
  const body = { title: 'Example Scholarship', organization: 'Example Org', description: 'A description long enough.', applicationUrl: 'https://example.org/apply', deadline: future(5 * 24 * 3600e3) };

  it('only staff create; drafts are hidden; verification status is explicit; students track & bookmark', async () => {
    const cm = await makeUser('content_manager'); const student = await makeUser('student'); const teacher = await makeUser('teacher');
    expect((await api().post('/api/scholarships').set(student.h).send(body)).status).toBe(403);
    expect((await api().post('/api/scholarships').set(teacher.h).send(body)).status).toBe(403);
    const s = (await api().post('/api/scholarships').set(cm.h).send(body)).body.data.scholarship;
    expect(s.status).toBe('draft');
    expect(s.verificationStatus).toBe('unverified');
    expect((await api().get('/api/scholarships').set((await makeUser('student')).h)).body.data).toHaveLength(0);
    expect((await api().get(`/api/scholarships/${s._id}`).set((await makeUser('student')).h)).status).toBe(404);
    expect((await api().patch(`/api/scholarships/${s._id}`).set(cm.h).send({ status: 'published', verificationStatus: 'verified' })).status).toBe(200);
    const list = await api().get('/api/scholarships?verified=true').set((await makeUser('student')).h);
    expect(list.body.data[0].verificationStatus).toBe('verified');
    expect(list.body.data[0].createdBy).toBeUndefined();
    expect((await api().post('/api/scholarships').set(cm.h).send({ ...body, applicationUrl: 'javascript:alert(1)' })).status).toBe(400);

    const t = await api().put(`/api/scholarships/${s._id}/track`).set(student.h).send({ status: 'preparing_documents', notes: 'passport' });
    expect(t.body.data.application.status).toBe('preparing_documents');
    expect((await api().put(`/api/scholarships/${s._id}/track`).set(student.h).send({ status: 'bogus' })).status).toBe(400);
    expect((await api().get('/api/scholarships/applications/mine').set(student.h)).body.data).toHaveLength(1);
    await api().post('/api/bookmarks/toggle').set(student.h).send({ targetType: 'scholarship', target: s._id });

    // deadline reminders are idempotent
    const first = await runReminders();
    const second = await runReminders();
    expect(first).toBeGreaterThan(0);
    expect(second).toBe(0);
    expect((await Notification.find({ user: student.user._id, type: 'scholarship', title: /Deadline/ }))).toHaveLength(1);
  });

  it('archives instead of deleting', async () => {
    const admin = await makeUser('admin');
    const s = (await api().post('/api/scholarships').set(admin.h).send({ ...body, status: 'published' })).body.data.scholarship;
    await api().delete(`/api/scholarships/${s._id}`).set(admin.h);
    expect((await api().get('/api/scholarships').set((await makeUser('student')).h)).body.data).toHaveLength(0);
  });
});

describe('study planner', () => {
  it('creates tasks, summarises progress and isolates users', async () => {
    const a = await makeUser('student'); const b = await makeUser('student');
    const plan = (await api().post('/api/planner/plans').set(a.h).send({ title: 'Week 1', type: 'weekly', startDate: future(0), endDate: future(7 * 24 * 3600e3), goals: ['Finish algebra'] })).body.data.plan;
    const t1 = (await api().post('/api/planner/tasks').set(a.h).send({ title: 'Read ch.1', dueDate: future(3600e3), plan: plan._id, priority: 'high' })).body.data.task;
    await api().post('/api/planner/tasks').set(a.h).send({ title: 'Old', dueDate: future(-3600e3) });
    expect((await api().patch(`/api/planner/tasks/${t1._id}`).set(a.h).send({ status: 'completed' })).body.data.task.completedAt).toBeTruthy();
    const sum = (await api().get('/api/planner/summary').set(a.h)).body.data;
    expect(sum).toMatchObject({ completed: 1, overdue: 1, upcoming: 0, total: 2 });
    // another student cannot read/modify/delete
    expect((await api().get('/api/planner/tasks').set(b.h)).body.data).toHaveLength(0);
    expect((await api().patch(`/api/planner/tasks/${t1._id}`).set(b.h).send({ title: 'xx' })).status).toBe(404);
    expect((await api().delete(`/api/planner/tasks/${t1._id}`).set(b.h)).status).toBe(404);
    expect((await api().post('/api/planner/tasks').set(b.h).send({ title: 'steal plan', dueDate: future(1000), plan: plan._id })).status).toBe(400);
    expect((await api().post('/api/planner/plans').set(a.h).send({ title: 'bad', startDate: future(5e6), endDate: future(0) })).status).toBe(400);
  });
});

describe('teacher data is admin-managed', () => {
  it('teachers cannot create courses or edit their own subjects; admins can', async () => {
    const admin = await makeUser('admin'); const t = await makeUser('teacher'); const subject = await makeSubject();
    expect((await api().post('/api/courses').set(t.h).send({ title: 'Mine', subject: String(subject._id), level: 'O-Level' })).status).toBe(403);
    expect((await api().post('/api/subjects').set(t.h).send({ name: 'Teacher subject', levels: ['O-Level'] })).status).toBe(403);
    expect((await api().patch(`/api/subjects/${subject._id}`).set(t.h).send({ description: 'edited by teacher' })).status).toBe(200);
    await api().patch('/api/users/me').set(t.h).send({ subjects: [String(subject._id)], name: 'Renamed', phone: '0788' });
    let me = (await api().get('/api/auth/me').set(t.h)).body.data.user;
    expect(me.subjects || []).toHaveLength(0); expect(me.name).not.toBe('Renamed');
    const up = await api().patch(`/api/users/${t.user._id}`).set(admin.h).send({ subjects: [String(subject._id)], phone: '0788000000' });
    expect(up.status).toBe(200);
    me = (await api().get('/api/auth/me').set(t.h)).body.data.user;
    expect(me.subjects).toHaveLength(1); expect(me.phone).toBe('0788000000');
    const c = await makeCourse(t, { title: 'Assigned', subject: String(subject._id), level: 'O-Level' });
    expect(String(c.teacher)).toBe(String(t.user._id));
    expect((await api().patch(`/api/courses/${c._id}`).set(t.h).send({ title: 'Self edit' })).status).toBe(200); // teachers may edit their own course
    expect((await api().delete(`/api/courses/${c._id}`).set(t.h)).status).toBe(403); // but not delete it
    expect((await api().patch(`/api/courses/${c._id}`).set(t.h).send({ teacher: String(admin.user._id) })).body.data.course.teacher).toBe(String(t.user._id)); // nor reassign it
    expect((await api().patch(`/api/courses/${c._id}`).set(admin.h).send({ title: 'Admin edit' })).status).toBe(200);
    // the teacher still publishes exams/exercises; staff can see them
    const ex = await api().post('/api/exams').set(t.h).send({ kind: 'exercise', title: 'Homework 1', subject: String(subject._id), level: 'O-Level', durationMinutes: 20, startDate: new Date(Date.now() + 1000).toISOString(), endDate: new Date(Date.now() + 864e5).toISOString() });
    expect(ex.status).toBe(201); expect(ex.body.data.exam.kind).toBe('exercise');
    const cm = await makeUser('content_manager');
    const list = await api().get('/api/exams/manage?kind=exercise').set(cm.h);
    expect(list.body.data).toHaveLength(1);
  });
});

describe('schools', () => {
  it('registers, verifies, invites teachers, approves students, and scopes access', async () => {
    const admin = await makeUser('admin'); const owner = await makeUser('school'); const owner2 = await makeUser('school');
    const teacher = await makeUser('teacher'); const student = await makeUser('student');
    const school = (await api().post('/api/schools').set(owner.h).send({ name: 'Green Hills', district: 'Kigali', levels: ['O-Level'] })).body.data.school;
    expect((await api().post('/api/schools').set(owner.h).send({ name: 'Second' })).status).toBe(409);
    expect((await api().get('/api/schools')).body.data).toHaveLength(0); // unverified schools are not public
    expect((await api().post(`/api/schools/${school._id}/invitations`).set(owner.h).send({ email: teacher.email })).status).toBe(403); // must be verified first
    expect((await api().patch(`/api/schools/${school._id}/verify`).set(owner.h).send({ verificationStatus: 'verified' })).status).toBe(403);
    expect((await api().patch(`/api/schools/${school._id}/verify`).set(admin.h).send({ verificationStatus: 'verified' })).status).toBe(200);
    expect((await api().get('/api/schools')).body.data).toHaveLength(1);

    // another school cannot touch this one
    expect((await api().patch(`/api/schools/${school._id}`).set(owner2.h).send({ name: 'Hijack' })).status).toBe(403);
    expect((await api().get(`/api/schools/${school._id}/members`).set(owner2.h)).status).toBe(403);
    expect((await api().get(`/api/schools/${school._id}/report`).set(owner2.h)).status).toBe(403);

    const inv = await api().post(`/api/schools/${school._id}/invitations`).set(owner.h).send({ email: teacher.email });
    expect(inv.status).toBe(201);
    expect((await api().post(`/api/schools/invitations/${inv.body.data.member._id}/respond`).set(student.h).send({ status: 'active' })).status).toBe(403);
    expect((await api().post(`/api/schools/invitations/${inv.body.data.member._id}/respond`).set(teacher.h).send({ status: 'active' })).status).toBe(200);

    const join = await api().post(`/api/schools/${school._id}/join`).set(student.h);
    expect(join.status).toBe(201);
    expect((await api().patch(`/api/schools/${school._id}/members/${join.body.data.member._id}`).set(owner.h).send({ status: 'active' })).status).toBe(200);
    const report = await api().get(`/api/schools/${school._id}/report`).set(owner.h);
    expect(report.body.data).toMatchObject({ students: 1, teachers: 1 });
    // school can view analytics of its student, but not of an outsider
    expect((await api().get(`/api/analytics/student/${student.user._id}`).set(owner.h)).status).toBe(200);
    const outsider = await makeUser('student');
    expect((await api().get(`/api/analytics/student/${outsider.user._id}`).set(owner.h)).status).toBe(403);
    // school admin issues credentials; the new user can log in immediately
    const acc = await api().post(`/api/schools/${school._id}/accounts`).set(owner.h).send({ name: 'New Pupil', email: 'pupil@example.com', role: 'student' });
    expect(acc.status).toBe(201);
    const { email, password } = acc.body.data.credentials;
    expect((await api().post('/api/auth/login').send({ email, password })).status).toBe(200);
    expect((await api().post(`/api/schools/${school._id}/accounts`).set(owner2.h).send({ name: 'X Y', email: 'x@example.com', role: 'teacher' })).status).toBe(403);
    expect((await api().post(`/api/schools/${school._id}/accounts`).set(student.h).send({ name: 'X Y', email: 'x@example.com', role: 'teacher' })).status).toBe(403);

    expect(await School.countDocuments()).toBe(1);
  });
});

describe('notifications, announcements, messaging, AI', () => {
  it('notifications are private to their owner; announcements notify the audience', async () => {
    const admin = await makeUser('admin'); const s1 = await makeUser('student'); const t1 = await makeUser('teacher');
    await api().post('/api/announcements').set(admin.h).send({ title: 'Exam week', body: 'Starts Monday', audience: ['student'] });
    await new Promise((r) => setTimeout(r, 300));
    const mine = await api().get('/api/notifications').set(s1.h);
    expect(mine.body.data.some((n) => n.title === 'Exam week')).toBe(true);
    expect((await api().get('/api/notifications').set(t1.h)).body.data.some((n) => n.title === 'Exam week')).toBe(false);
    const n = mine.body.data[0];
    expect((await api().patch(`/api/notifications/${n._id}/read`).set(t1.h)).status).toBe(404);
    expect((await api().patch(`/api/notifications/${n._id}/read`).set(s1.h)).status).toBe(200);
    expect((await api().post('/api/announcements').set(s1.h).send({ title: 'x', body: 'yyy' })).status).toBe(403);
    // notification preferences are honoured
    await api().patch('/api/users/me').set(s1.h).send({ notificationPrefs: { announcements: false } });
    await api().post('/api/announcements').set(admin.h).send({ title: 'Second', body: 'again', audience: ['student'] });
    await new Promise((r) => setTimeout(r, 300));
    expect((await api().get('/api/notifications').set(s1.h)).body.data.some((x) => x.title === 'Second')).toBe(false);
  });

  it('teacher↔student messaging requires a shared course; others are refused', async () => {
    const t = await makeUser('teacher'); const s = await makeUser('student'); const s2 = await makeUser('student');
    const subject = await makeSubject();
    const c = (await makeCourse(t, { title: 'Chat', subject: String(subject._id), level: 'O-Level', status: 'published' }));
    expect((await api().post('/api/messages').set(s.h).send({ to: String(t.user._id), body: 'hi' })).status).toBe(403);
    await api().post(`/api/courses/${c._id}/enroll`).set(s.h);
    expect((await api().post('/api/messages').set(s.h).send({ to: String(t.user._id), body: 'Question about lesson 1' })).status).toBe(201);
    expect((await api().post('/api/messages').set(s2.h).send({ to: String(s.user._id), body: 'student to student' })).status).toBe(403);
    const thread = await api().get(`/api/messages/thread/${s.user._id}`).set(t.h);
    expect(thread.body.data).toHaveLength(1);
    expect((await api().get(`/api/messages/thread/${s.user._id}`).set(s2.h)).body.data).toHaveLength(0);
  });

  it('AI assistant is optional: reports unavailable without a key and never crashes the platform', async () => {
    const s = await makeUser('student');
    expect((await api().get('/api/ai/status').set(s.h)).body.data.enabled).toBe(false);
    const res = await api().post('/api/ai/chat').set(s.h).send({ message: 'Explain photosynthesis' });
    expect(res.status).toBe(503);
    expect((await api().get('/api/health')).status).toBe(200);
  });

  it('public stats come from real data; contact form validates', async () => {
    await makeUser('student'); await makeUser('teacher');
    const stats = await api().get('/api/public/stats');
    expect(stats.body.data).toMatchObject({ students: 1, teachers: 1, resources: 0, scholarships: 0 });
    expect((await api().post('/api/public/contact').send({ name: 'A', email: 'bad', message: 'x' })).status).toBe(400);
    expect((await api().post('/api/public/contact').send({ name: 'Ann', email: 'ann@example.com', message: 'Hello there, I need help.' })).status).toBe(201);
  });
});

describe('academic structure', () => {
  it('combinations only accept subjects offered at that level', async () => {
    const admin = await makeUser('admin');
    const sod = await makeSubject('SoD', ['A-Level']); const phy = await makeSubject('Phy', ['O-Level', 'A-Level']); const sci = await makeSubject('Sci', ['O-Level']);
    expect((await api().post('/api/combinations').set(admin.h).send({ name: 'Mix', code: 'MIX', level: 'A-Level', subjects: [String(sod._id), String(phy._id)] })).status).toBe(201);
    const bad = await api().post('/api/combinations').set(admin.h).send({ name: 'Bad', code: 'BAD', level: 'A-Level', subjects: [String(sci._id)] });
    expect(bad.status).toBe(400);
    expect((await api().get('/api/subjects?level=A-Level')).body.data.map((s) => s._id)).not.toContain(String(sci._id));
  });
});

describe('maintenance mode', () => {
  it('blocks non-admins with 503 but lets admins and public settings through', async () => {
    const student = await makeUser('student');
    const admin = await makeUser('super_admin');
    await models.Setting.updateOne({ key: 'platform' }, { $set: { maintenanceMode: true } }, { upsert: true });
    const r1 = await api().get('/api/courses').set(student.h);
    expect(r1.status).toBe(503);
    expect((await api().get('/api/public/settings')).status).toBe(200);
    const r2 = await api().get('/api/courses').set(admin.h);
    expect(r2.status).not.toBe(503);
    await models.Setting.updateOne({ key: 'platform' }, { $set: { maintenanceMode: false } });
    expect((await api().get('/api/courses').set(student.h)).status).not.toBe(503);
  });
});
