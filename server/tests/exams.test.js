import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { api, startDb, stopDb, resetDb, makeUser, makeSubject, makeCourse, future, models } from './helpers.js';

const { ExamAttempt, Exam } = models;

beforeAll(startDb);
afterAll(stopDb);

let teacher, student, other, subject, exam, qs;

async function setup(examOverrides = {}) {
  await resetDb();
  teacher = await makeUser('teacher');
  student = await makeUser('student');
  other = await makeUser('student');
  subject = await makeSubject('Math');
  const res = await api().post('/api/exams').set(teacher.h).send({
    title: 'Algebra', subject: String(subject._id), level: 'O-Level', durationMinutes: 30, startDate: future(-3600e3), endDate: future(24 * 3600e3), passingPercentage: 50, maxAttempts: 1, ...examOverrides,
  });
  expect(res.status).toBe(201);
  exam = res.body.data.exam;
  const add = (body) => api().post(`/api/exams/${exam._id}/questions`).set(teacher.h).send(body);
  qs = [
    (await add({ type: 'mcq', text: '2+2?', options: [{ text: '3' }, { text: '4' }], correctOption: 1, marks: 2, topic: 'Arithmetic', explanation: 'Because four.' })).body.data.question,
    (await add({ type: 'true_false', text: 'Sky is green', correctBoolean: false, marks: 1, topic: 'Nature' })).body.data.question,
    (await add({ type: 'written', text: 'Explain gravity', marks: 5, topic: 'Physics', modelAnswer: 'mass attracts mass' })).body.data.question,
  ];
  expect((await api().patch(`/api/exams/${exam._id}/status`).set(teacher.h).send({ status: 'published' })).status).toBe(200);
}
const start = (who = student) => api().post(`/api/exams/${exam._id}/start`).set(who.h);

describe('exam management', () => {
  beforeEach(() => setup());

  it('students cannot create exams or questions; other teachers cannot manage them', async () => {
    const bad = await api().post('/api/exams').set(student.h).send({ title: 'x' });
    expect(bad.status).toBe(403);
    const t2 = await makeUser('teacher');
    expect((await api().post(`/api/exams/${exam._id}/questions`).set(t2.h).send({ type: 'true_false', text: 'abc', correctBoolean: true, marks: 1 })).status).toBe(403);
    expect((await api().get(`/api/exams/${exam._id}/manage`).set(t2.h)).status).toBe(403);
  });

  it('validates question shape (mcq needs correct option) and exam dates', async () => {
    const q = await api().post(`/api/exams/${exam._id}/questions`).set(teacher.h).send({ type: 'mcq', text: 'Pick', options: [{ text: 'a' }, { text: 'b' }], marks: 1 });
    expect(q.status).toBe(400);
    const e = await api().post('/api/exams').set(teacher.h).send({ title: 'Bad dates', subject: String(subject._id), level: 'O-Level', durationMinutes: 10, startDate: future(1000), endDate: future(-1000) });
    expect(e.status).toBe(400);
  });

  it('rejects a subject that is not offered at the chosen level', async () => {
    const sod = await makeSubject('SoD', ['A-Level']);
    const res = await api().post('/api/exams').set(teacher.h).send({ title: 'SoD exam', subject: String(sod._id), level: 'O-Level', durationMinutes: 10, startDate: future(0), endDate: future(1e6) });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/not offered/);
  });

  it('cannot publish an exam without questions', async () => {
    const e = (await api().post('/api/exams').set(teacher.h).send({ title: 'Empty', subject: String(subject._id), level: 'O-Level', durationMinutes: 10, startDate: future(0), endDate: future(1e7) })).body.data.exam;
    expect((await api().patch(`/api/exams/${e._id}/status`).set(teacher.h).send({ status: 'published' })).status).toBe(400);
  });

  it('locks questions once a student has started', async () => {
    await start();
    const res = await api().delete(`/api/exams/${exam._id}/questions/${qs[0]._id}`).set(teacher.h);
    expect(res.status).toBe(409);
  });
});

describe('taking an exam', () => {
  beforeEach(() => setup());

  it('never leaks correct answers or explanations while in progress', async () => {
    const { attemptId } = (await start()).body.data;
    const s = await api().get(`/api/exams/attempts/${attemptId}/session`).set(student.h);
    expect(s.status).toBe(200);
    const json = JSON.stringify(s.body);
    expect(json).not.toMatch(/correctOption|correctBoolean|explanation|modelAnswer|isCorrect/);
    expect(s.body.data.questions).toHaveLength(3);
  });

  it('auto-grades objective questions and flags written ones for review', async () => {
    const { attemptId } = (await start()).body.data;
    const sub = await api().post(`/api/exams/attempts/${attemptId}/submit`).set(student.h).send({
      answers: [{ question: qs[0]._id, selectedOption: 1 }, { question: qs[1]._id, booleanAnswer: false }, { question: qs[2]._id, text: 'Things fall.' }],
    });
    expect(sub.status).toBe(200);
    expect(sub.body.data.status).toBe('submitted'); // awaiting teacher
    const r = await api().get(`/api/exams/attempts/${attemptId}/result`).set(student.h);
    expect(r.body.data.score).toBe(3);
    expect(r.body.data.totalMarks).toBe(8);
    expect(r.body.data.pendingReview).toBe(true);
    // teacher reviews written answer
    const rev = await api().post(`/api/exams/attempts/${attemptId}/review`).set(teacher.h).send({ grades: [{ question: qs[2]._id, marks: 4, feedback: 'Good' }] });
    expect(rev.status).toBe(200);
    const r2 = await api().get(`/api/exams/attempts/${attemptId}/result`).set(student.h);
    expect(r2.body.data.score).toBe(7);
    expect(r2.body.data.percentage).toBe(87.5);
    expect(r2.body.data.passed).toBe(true);
    expect(r2.body.data.review[0].explanation).toBe('Because four.');
  });

  it('rejects marks above the question maximum', async () => {
    const { attemptId } = (await start()).body.data;
    await api().post(`/api/exams/attempts/${attemptId}/submit`).set(student.h).send({ answers: [{ question: qs[2]._id, text: 'x' }] });
    const rev = await api().post(`/api/exams/attempts/${attemptId}/review`).set(teacher.h).send({ grades: [{ question: qs[2]._id, marks: 99 }] });
    expect(rev.status).toBe(400);
  });

  it('prevents duplicate submission and extra attempts beyond maxAttempts', async () => {
    const { attemptId } = (await start()).body.data;
    expect((await api().post(`/api/exams/attempts/${attemptId}/submit`).set(student.h).send({ answers: [] })).status).toBe(200);
    expect((await api().post(`/api/exams/attempts/${attemptId}/submit`).set(student.h).send({ answers: [] })).status).toBe(409);
    expect((await start()).status).toBe(409);
  });

  it('handles concurrent duplicate submissions (only one wins)', async () => {
    const { attemptId } = (await start()).body.data;
    const results = await Promise.all([1, 2, 3].map(() => api().post(`/api/exams/attempts/${attemptId}/submit`).set(student.h).send({ answers: [{ question: qs[0]._id, selectedOption: 1 }] })));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
  });

  it('resuming returns the same attempt instead of creating a new one', async () => {
    const a = (await start()).body.data;
    const b = (await start()).body.data;
    expect(b.resumed).toBe(true);
    expect(b.attemptId).toBe(a.attemptId);
    expect(await ExamAttempt.countDocuments({ exam: exam._id })).toBe(1);
  });

  it("blocks other students from reading/saving/submitting someone else's attempt (IDOR)", async () => {
    const { attemptId } = (await start()).body.data;
    expect((await api().get(`/api/exams/attempts/${attemptId}/session`).set(other.h)).status).toBe(404);
    expect((await api().put(`/api/exams/attempts/${attemptId}/answers`).set(other.h).send({ answers: [] })).status).toBe(404);
    expect((await api().post(`/api/exams/attempts/${attemptId}/submit`).set(other.h).send({})).status).toBe(404);
    expect((await api().get(`/api/exams/attempts/${attemptId}/result`).set(other.h)).status).toBe(404);
  });

  it('enforces the deadline on the server: expired attempts only count answers saved in time', async () => {
    const { attemptId } = (await start()).body.data;
    await api().put(`/api/exams/attempts/${attemptId}/answers`).set(student.h).send({ answers: [{ question: qs[0]._id, selectedOption: 1 }] });
    // simulate time passing: deadline was 5 minutes ago
    await ExamAttempt.updateOne({ _id: attemptId }, { deadline: new Date(Date.now() - 5 * 60e3) });
    await ExamAttempt.updateOne({ _id: attemptId, 'answers.question': qs[0]._id }, { $set: { 'answers.$.savedAt': new Date(Date.now() - 10 * 60e3) } });
    const late = await api().post(`/api/exams/attempts/${attemptId}/submit`).set(student.h).send({ answers: [{ question: qs[1]._id, booleanAnswer: false }] });
    expect(late.status).toBe(200);
    expect(late.body.data.late).toBe(true);
    const r = await api().get(`/api/exams/attempts/${attemptId}/result`).set(student.h);
    expect(r.body.data.score).toBe(2); // the late true/false answer was ignored; the earlier-saved MCQ counted
  });

  it('refuses answer saving after the deadline', async () => {
    const { attemptId } = (await start()).body.data;
    await ExamAttempt.updateOne({ _id: attemptId }, { deadline: new Date(Date.now() - 60e3) });
    const res = await api().put(`/api/exams/attempts/${attemptId}/answers`).set(student.h).send({ answers: [{ question: qs[0]._id, selectedOption: 1 }] });
    expect(res.status).toBe(409);
  });

  it('refuses to start before opening and after closing', async () => {
    await Exam.updateOne({ _id: exam._id }, { startDate: new Date(Date.now() + 3600e3) });
    expect((await start()).status).toBe(400);
    await Exam.updateOne({ _id: exam._id }, { startDate: new Date(Date.now() - 7200e3), endDate: new Date(Date.now() - 3600e3) });
    expect((await start()).status).toBe(400);
  });

  it('ignores answers for questions that are not part of the exam', async () => {
    const { attemptId } = (await start()).body.data;
    const res = await api().put(`/api/exams/attempts/${attemptId}/answers`).set(student.h).send({ answers: [{ question: '64b000000000000000000000', selectedOption: 1 }, { question: qs[0]._id, selectedOption: 0 }] });
    expect(res.body.data.saved).toBe(1);
  });
});

describe('results visibility', () => {
  it('hides results until the teacher releases them (manual mode)', async () => {
    await setup({ resultsVisibility: 'manual' });
    const { attemptId } = (await start()).body.data;
    await api().post(`/api/exams/attempts/${attemptId}/submit`).set(student.h).send({ answers: [{ question: qs[0]._id, selectedOption: 1 }] });
    const hidden = await api().get(`/api/exams/attempts/${attemptId}/result`).set(student.h);
    expect(hidden.body.data.visible).toBe(false);
    expect(hidden.body.data.score).toBeUndefined();
    const hist = await api().get('/api/exams/attempts/mine').set(student.h);
    expect(hist.body.data[0].hidden).toBe(true);
    await api().post(`/api/exams/${exam._id}/release`).set(teacher.h).send({ released: true });
    const shown = await api().get(`/api/exams/attempts/${attemptId}/result`).set(student.h);
    expect(shown.body.data.visible).toBe(true);
  });

  it('only exposes the exam to enrolled students when it is tied to a course', async () => {
    await setup();
    const course = (await makeCourse(teacher, { title: 'Course A', subject: String(subject._id), level: 'O-Level', status: 'published' }));
    await api().patch(`/api/exams/${exam._id}`).set(teacher.h).send({ course: course._id });
    expect((await start()).status).toBe(404);
    await api().post(`/api/courses/${course._id}/enroll`).set(student.h);
    expect((await start()).status).toBe(201);
  });
});

describe('teacher analytics access', () => {
  it('teachers see only their own students; students cannot call teacher endpoints', async () => {
    await setup();
    const { attemptId } = (await start()).body.data;
    await api().post(`/api/exams/attempts/${attemptId}/submit`).set(student.h).send({ answers: [{ question: qs[0]._id, selectedOption: 1 }] });
    expect((await api().get(`/api/analytics/student/${student.user._id}`).set(teacher.h)).status).toBe(200);
    const stranger = await makeUser('teacher');
    expect((await api().get(`/api/analytics/student/${student.user._id}`).set(stranger.h)).status).toBe(403);
    expect((await api().get(`/api/analytics/student/${student.user._id}`).set(other.h)).status).toBe(403);
    const csv = await api().get(`/api/exams/${exam._id}/results.csv`).set(teacher.h);
    expect(csv.status).toBe(200);
    expect(csv.text).toMatch(/Student,Email/);
    expect((await api().get(`/api/exams/${exam._id}/results.csv`).set(stranger.h)).status).toBe(403);
  });

  it("student analytics are computed from real attempts (subject averages, topics)", async () => {
    await setup();
    const { attemptId } = (await start()).body.data;
    await api().post(`/api/exams/attempts/${attemptId}/submit`).set(student.h).send({ answers: [{ question: qs[0]._id, selectedOption: 1 }, { question: qs[1]._id, booleanAnswer: true }] });
    await api().post(`/api/exams/attempts/${attemptId}/review`).set(teacher.h).send({ grades: [{ question: qs[2]._id, marks: 0 }] });
    const a = await api().get('/api/analytics/me').set(student.h);
    expect(a.status).toBe(200);
    expect(a.body.data.summary.attempts).toBe(1);
    expect(a.body.data.summary.average).toBe(25); // 2 / 8
    expect(a.body.data.subjectAverages).toHaveLength(1);
    expect(a.body.data.strongTopics.map((t) => t.topic)).toContain('Arithmetic');
    expect(a.body.data.weakTopics.map((t) => t.topic)).toContain('Nature');
  });
});
