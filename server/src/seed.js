/**
 * Development seed. Creates the academic structure (subjects / combinations) and DEMO accounts + one DEMO course & exam.
 * Everything demo is clearly labelled "[DEMO]". Do NOT run in production with demo accounts (refuses unless --force).
 *   npm run seed            -> structure + demo data
 *   npm run seed -- --structure-only   -> only subjects & combinations (safe for production)
 * No scholarships or learning resources are invented here.
 */
import { PERMISSION_KEYS } from './config/constants.js';
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { User, Subject, Combination, School, SchoolMember, Course, Lesson, Enrollment, Exam, Question } from './models/index.js';

const structureOnly = process.argv.includes('--structure-only');
if (env.isProd && !structureOnly && !process.argv.includes('--force')) {
  console.error('Refusing to seed demo data in production. Use --structure-only or --force.');
  process.exit(1);
}

const BOTH = ['O-Level', 'A-Level'];
const SUBJECTS = [
  ['Mathematics', 'MATH', BOTH], ['Physics', 'PHY', BOTH], ['Chemistry', 'CHEM', BOTH], ['Biology', 'BIO', BOTH],
  ['Computer Science', 'CS', BOTH], ['English', 'ENG', BOTH], ['Entrepreneurship', 'ENT', BOTH],
  ['Software Development', 'SOD', ['A-Level']], // example of a subject that is NOT offered at every level
  ['Kinyarwanda', 'KIN', BOTH], ['Geography', 'GEO', BOTH], ['History', 'HIS', BOTH], ['Economics', 'ECO', ['A-Level']],
];
const COMBOS = [
  ['PCM', 'Physics-Chemistry-Mathematics', ['Physics', 'Chemistry', 'Mathematics']],
  ['PCB', 'Physics-Chemistry-Biology', ['Physics', 'Chemistry', 'Biology']],
  ['MCB', 'Mathematics-Chemistry-Biology', ['Mathematics', 'Chemistry', 'Biology']],
  ['MPC', 'Mathematics-Physics-Computer Science', ['Mathematics', 'Physics', 'Computer Science']],
  ['MCE', 'Mathematics-Computer Science-Economics', ['Mathematics', 'Computer Science', 'Economics']],
];

await connectDB();
const byName = {};
for (const [name, code, levels] of SUBJECTS) {
  byName[name] = await Subject.findOneAndUpdate({ name }, { $setOnInsert: { name, code, levels, topics: [] } }, { upsert: true, returnDocument: 'after' });
}
for (const [code, name, subs] of COMBOS) {
  await Combination.findOneAndUpdate({ code }, { $setOnInsert: { code, name, level: 'A-Level', subjects: subs.map((s) => byName[s]._id) } }, { upsert: true });
}
console.log(`Structure ready: ${SUBJECTS.length} subjects, ${COMBOS.length} combinations`);

if (!structureOnly) {
  const pwd = process.env.DEMO_PASSWORD || 'Demo@12345';
  const mk = async (name, email, role, extra = {}) => (await User.findOne({ email })) || User.create({ name, email, role, password: pwd, emailVerified: true, ...extra });
  const admin = await mk('[DEMO] Admin', 'admin@demo.somasmart.rw', 'admin', { permissions: PERMISSION_KEYS.filter((k) => k !== 'settings.manage') });
  if (!admin.permissions?.length) { admin.permissions = PERMISSION_KEYS.filter((k) => k !== 'settings.manage'); await admin.save(); }
  await mk('[DEMO] Super Admin', 'superadmin@demo.somasmart.rw', 'super_admin');
  const cm = await mk('[DEMO] Content Manager', 'content@demo.somasmart.rw', 'content_manager');
  const teacher = await mk('[DEMO] Teacher', 'teacher@demo.somasmart.rw', 'teacher', { subjects: [byName.Mathematics._id] });
  const student = await mk('[DEMO] Student', 'student@demo.somasmart.rw', 'student', { level: 'O-Level', year: 'S2', district: 'Kigali' });
  const schoolUser = await mk('[DEMO] School Admin', 'school@demo.somasmart.rw', 'school');

  let school = await School.findOne({ owner: schoolUser._id });
  if (!school) school = await School.create({ name: '[DEMO] Example Secondary School', owner: schoolUser._id, district: 'Kigali', levels: BOTH, verificationStatus: 'verified', verifiedBy: admin._id, verifiedAt: new Date() });
  for (const [u, role] of [[teacher, 'teacher'], [student, 'student']]) {
    await SchoolMember.findOneAndUpdate({ school: school._id, user: u._id, role }, { $setOnInsert: { status: 'active' } }, { upsert: true });
  }

  let course = await Course.findOne({ title: '[DEMO] Introduction to Algebra' });
  if (!course) {
    course = await Course.create({ title: '[DEMO] Introduction to Algebra', description: 'Demo course used to try out the platform.', subject: byName.Mathematics._id, level: 'O-Level', year: 'S2', teacher: teacher._id, school: school._id, status: 'published', objectives: ['Understand variables', 'Solve simple linear equations'] });
    const titles = ['What is a variable?', 'Solving one-step equations', 'Solving two-step equations'];
    for (const [i, title] of titles.entries()) await Lesson.create({ course: course._id, title, order: i, topic: 'Algebra', content: `Demo content for "${title}".` });
    await Course.updateOne({ _id: course._id }, { lessonCount: titles.length });
  }
  await Enrollment.findOneAndUpdate({ course: course._id, student: student._id }, { $setOnInsert: { status: 'active' } }, { upsert: true });

  if (!(await Exam.findOne({ title: '[DEMO] Algebra Quiz' }))) {
    const exam = await Exam.create({
      title: '[DEMO] Algebra Quiz', instructions: 'Demo exam. Answer all questions. The timer is enforced by the server.', subject: byName.Mathematics._id, level: 'O-Level', year: 'S2', course: course._id,
      createdBy: teacher._id, durationMinutes: 20, startDate: new Date(Date.now() - 3600e3), endDate: new Date(Date.now() + 30 * 24 * 3600e3), passingPercentage: 50, maxAttempts: 2, status: 'published',
    });
    const qs = [
      { type: 'mcq', text: 'Solve for x: x + 5 = 12', options: [{ text: '5' }, { text: '7' }, { text: '17' }, { text: '60' }], correctOption: 1, marks: 2, topic: 'Linear equations', explanation: 'Subtract 5 from both sides: x = 12 − 5 = 7.' },
      { type: 'mcq', text: 'What is the value of 3a when a = 4?', options: [{ text: '7' }, { text: '12' }, { text: '34' }, { text: '1' }], correctOption: 1, marks: 2, topic: 'Variables', explanation: '3a means 3 × a = 3 × 4 = 12.' },
      { type: 'true_false', text: 'In the expression 2x + 3, the variable is 3.', correctBoolean: false, marks: 1, topic: 'Variables', explanation: 'The variable is x; 3 is a constant.' },
      { type: 'written', text: 'Explain, in your own words, what a variable is.', modelAnswer: 'A symbol (usually a letter) that represents an unknown or changing number.', marks: 5, topic: 'Variables' },
    ];
    for (const [i, q] of qs.entries()) await Question.create({ ...q, exam: exam._id, order: i });
    await Exam.updateOne({ _id: exam._id }, { totalMarks: 10, questionCount: qs.length });
  }
  console.log(`Demo accounts created (password: ${pwd}):\n  superadmin@demo.somasmart.rw, admin@demo.somasmart.rw, content@demo.somasmart.rw, teacher@demo.somasmart.rw, student@demo.somasmart.rw, school@demo.somasmart.rw\nRemove all "[DEMO]" data before going to production.`);
}
await mongoose.disconnect();
