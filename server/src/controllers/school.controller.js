import { School, SchoolMember, User, Enrollment, ExamAttempt, Course, Announcement } from '../models/index.js';
import { isAdmin } from '../config/constants.js';
import { audit } from '../services/audit.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler, ok, created, paginate, requireId, escapeRegex, round } from '../utils/helpers.js';
import { notify } from '../services/notify.js';
import crypto from 'crypto';
import { YEARS } from '../config/constants.js';

export async function loadOwnSchool(req) {
  requireId(req.params.id);
  const school = await School.findById(req.params.id);
  if (!school) throw ApiError.notFound('School not found');
  if (!isAdmin(req.user) && String(school.owner) !== String(req.user._id)) throw ApiError.forbidden('You can only manage your own school');
  return school;
}

export const createSchool = asyncHandler(async (req, res) => {
  if (req.user.role === 'school' && (await School.exists({ owner: req.user._id }))) throw ApiError.conflict('Your account already has a school profile');
  const school = await School.create({ ...req.body, owner: req.user._id });
  created(res, { school });
});

export const listSchools = asyncHandler(async (req, res) => {
  const filter = { verificationStatus: 'verified' };
  if (req.query.q) filter.name = new RegExp(escapeRegex(req.query.q), 'i');
  if (req.query.district) filter.district = req.query.district;
  const { items, meta } = await paginate(School, filter, req.query, { sortAllowed: ['name', 'createdAt'], defaultSort: 'name', select: 'name district sector type levels logoUrl description' });
  ok(res, items, meta);
});

export const adminListSchools = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.verificationStatus = req.query.status;
  if (req.query.q) filter.name = new RegExp(escapeRegex(req.query.q), 'i');
  const { items, meta } = await paginate(School, filter, req.query, { populate: { path: 'owner', select: 'name email' }, defaultLimit: 20 });
  ok(res, items, meta);
});

export const mySchool = asyncHandler(async (req, res) => {
  const school = await School.findOne({ owner: req.user._id }).populate('subjects combinations', 'name code');
  ok(res, { school });
});

export const getSchool = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const school = await School.findById(req.params.id).populate('subjects combinations', 'name code');
  if (!school || (school.verificationStatus !== 'verified' && !(req.user && (isAdmin(req.user) || String(school.owner) === String(req.user._id))))) throw ApiError.notFound('School not found');
  ok(res, { school });
});

export const updateSchool = asyncHandler(async (req, res) => {
  const school = await loadOwnSchool(req);
  Object.assign(school, req.body);
  await school.save();
  ok(res, { school });
});

export const verifySchool = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const school = await School.findById(req.params.id);
  if (!school) throw ApiError.notFound('School not found');
  Object.assign(school, req.body, { verifiedBy: req.user._id, verifiedAt: new Date() });
  await school.save();
  notify(school.owner, { type: 'school', title: `School ${school.verificationStatus}`, body: `${school.name} was marked as ${school.verificationStatus}.${school.verificationNote ? ' Note: ' + school.verificationNote : ''}`, link: '/app/school' });
  await audit(req, { action: 'school.verify', targetType: 'School', targetId: school._id, summary: `${school.name}: ${school.verificationStatus}`, changes: { verificationStatus: { to: school.verificationStatus }, note: school.verificationNote } });
  ok(res, { school });
});

// ---- Members
export const listMembers = asyncHandler(async (req, res) => {
  const school = await loadOwnSchool(req);
  const filter = { school: school._id, status: { $ne: 'removed' } };
  if (req.query.role) filter.role = req.query.role;
  const { items, meta } = await paginate(SchoolMember, filter, req.query, { populate: { path: 'user', select: 'name email level year phone' }, defaultLimit: 50 });
  ok(res, items, meta);
});

/** School invites an existing teacher account by email. The teacher must accept. */
export const inviteTeacher = asyncHandler(async (req, res) => {
  const school = await loadOwnSchool(req);
  if (school.verificationStatus !== 'verified' && !isAdmin(req.user)) throw ApiError.forbidden('Your school must be verified before inviting teachers');
  const teacher = await User.findOne({ email: req.body.email, role: 'teacher', isActive: true });
  if (!teacher) throw ApiError.notFound('No active teacher account with that email. Ask the teacher to register first.');
  const existing = await SchoolMember.findOne({ school: school._id, user: teacher._id, role: 'teacher' });
  if (existing && existing.status !== 'removed') throw ApiError.conflict('Teacher is already invited or a member');
  const member = existing ? Object.assign(existing, { status: 'invited', invitedBy: req.user._id }) : new SchoolMember({ school: school._id, user: teacher._id, role: 'teacher', status: 'invited', invitedBy: req.user._id });
  await member.save();
  notify(teacher._id, { type: 'school', title: `Invitation from ${school.name}`, body: 'You have been invited to join this school as a teacher.', link: '/app/my-schools' });
  created(res, { member });
});

/** School admin creates a teacher/student account and hands the credentials over. The password is returned once. */
export const createAccount = asyncHandler(async (req, res) => {
  const school = await loadOwnSchool(req);
  const { name, email, role, level, year } = req.body;
  if (level && year && !YEARS[level].includes(year)) throw ApiError.badRequest(`Year ${year} does not belong to ${level}`);
  if (await User.exists({ email })) throw ApiError.conflict('An account with this email already exists');
  const rnd = crypto.randomBytes(6).toString('base64url').replace(/[^a-zA-Z0-9]/g, 'x');
  const password = req.body.password || `Soma${rnd}7`;
  const user = await User.create({ name, email, role, password, emailVerified: true, ...(role === 'student' && level ? { level } : {}), ...(role === 'student' && year ? { year } : {}), district: school.district });
  const member = await SchoolMember.create({ school: school._id, user: user._id, role, status: 'active', invitedBy: req.user._id });
  await audit(req, { action: 'school.account.create', targetType: 'User', targetId: user._id, summary: `${school.name}: created ${role} ${email}` });
  created(res, { user, member, credentials: { email, password } });
});

export const updateMember = asyncHandler(async (req, res) => {
  const school = await loadOwnSchool(req);
  requireId(req.params.memberId, 'memberId');
  const member = await SchoolMember.findOne({ _id: req.params.memberId, school: school._id });
  if (!member) throw ApiError.notFound('Member not found');
  if (req.body.status === 'active' && member.status !== 'pending') throw ApiError.badRequest('Only pending student requests can be approved');
  member.status = req.body.status;
  await member.save();
  notify(member.user, { type: 'school', title: req.body.status === 'active' ? `Welcome to ${school.name}` : `Removed from ${school.name}`, link: '/app/my-schools' });
  ok(res, { member });
});

// ---- Current user's own memberships (teacher/student side)
export const myMemberships = asyncHandler(async (req, res) => {
  const items = await SchoolMember.find({ user: req.user._id, status: { $ne: 'removed' } }).populate('school', 'name district verificationStatus').lean();
  ok(res, items);
});

export const requestJoin = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const school = await School.findOne({ _id: req.params.id, verificationStatus: 'verified' });
  if (!school) throw ApiError.notFound('School not found');
  const existing = await SchoolMember.findOne({ school: school._id, user: req.user._id, role: 'student' });
  if (existing && existing.status !== 'removed') throw ApiError.conflict('You already requested or joined this school');
  const m = existing || new SchoolMember({ school: school._id, user: req.user._id, role: 'student' });
  m.status = 'pending';
  await m.save();
  notify(school.owner, { type: 'school', title: 'New student join request', body: `${req.user.name} asked to join ${school.name}.`, link: '/app/school/students' });
  created(res, { member: m });
});

export const respondInvitation = asyncHandler(async (req, res) => {
  requireId(req.params.memberId, 'memberId');
  const m = await SchoolMember.findOne({ _id: req.params.memberId, user: req.user._id, role: 'teacher', status: 'invited' });
  if (!m) throw ApiError.notFound('Invitation not found');
  m.status = req.body.status === 'active' ? 'active' : 'removed';
  await m.save();
  ok(res, { member: m });
});

// ---- School report (aggregated, privacy-conscious: only active student members of this school)
export async function buildSchoolReport(schoolId) {
  const members = await SchoolMember.find({ school: schoolId, status: 'active' }).lean();
  const studentIds = members.filter((m) => m.role === 'student').map((m) => m.user);
  const teacherIds = members.filter((m) => m.role === 'teacher').map((m) => m.user);
  const [bySubject, byStudent, courseCount, enrollments] = await Promise.all([
    ExamAttempt.aggregate([
      { $match: { student: { $in: studentIds }, status: 'graded' } },
      { $group: { _id: '$subject', avg: { $avg: '$percentage' }, attempts: { $sum: 1 }, passRate: { $avg: { $cond: ['$passed', 100, 0] } } } },
      { $lookup: { from: 'subjects', localField: '_id', foreignField: '_id', as: 's' } },
      { $project: { subject: { $arrayElemAt: ['$s.name', 0] }, avg: { $round: ['$avg', 1] }, attempts: 1, passRate: { $round: ['$passRate', 1] } } },
    ]),
    ExamAttempt.aggregate([
      { $match: { student: { $in: studentIds }, status: 'graded' } },
      { $group: { _id: '$student', avg: { $avg: '$percentage' }, attempts: { $sum: 1 } } },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'u' } },
      { $project: { name: { $arrayElemAt: ['$u.name', 0] }, avg: { $round: ['$avg', 1] }, attempts: 1 } },
      { $sort: { avg: -1 } },
    ]),
    Course.countDocuments({ teacher: { $in: teacherIds } }),
    Enrollment.countDocuments({ student: { $in: studentIds }, status: { $in: ['active', 'completed'] } }),
  ]);
  const all = byStudent.reduce((s, x) => s + x.avg * x.attempts, 0);
  const n = byStudent.reduce((s, x) => s + x.attempts, 0);
  return { students: studentIds.length, teachers: teacherIds.length, courses: courseCount, enrollments, examAttempts: n, averageScore: n ? round(all / n) : 0, bySubject, students_performance: byStudent };
}

export const schoolReport = asyncHandler(async (req, res) => {
  const school = await loadOwnSchool(req);
  ok(res, await buildSchoolReport(school._id));
});

export const schoolAnnouncement = asyncHandler(async (req, res) => {
  const school = await loadOwnSchool(req);
  const ann = await Announcement.create({ ...req.body, school: school._id, audience: ['student', 'teacher'], author: req.user._id });
  const members = await SchoolMember.find({ school: school._id, status: 'active' }).distinct('user');
  await notify(members, { type: 'announcement', title: ann.title, body: ann.body.slice(0, 300), link: '/app/notifications' });
  created(res, { announcement: ann });
});
