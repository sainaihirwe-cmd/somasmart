import { User, Activity } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler, ok, created, paginate, requireId, escapeRegex, pick } from '../utils/helpers.js';
import { YEARS, ADMIN_ROLES, ADMIN_MANAGEABLE_ROLES } from '../config/constants.js';
import { audit, diff } from '../services/audit.js';

const PROFILE_FIELDS = ['name', 'phone', 'bio', 'language', 'level', 'year', 'district', 'schoolName', 'avatarUrl', 'subjects'];

// Teachers' professional data (name, subjects, school, ...) is maintained by administrators, not by the teacher.
const TEACHER_SELF_FIELDS = ['language', 'avatarUrl'];
const ADMIN_USER_FIELDS = ['role', 'isActive', 'name', 'emailVerified', 'phone', 'bio', 'district', 'schoolName', 'subjects', 'level', 'year'];

export const updateProfile = asyncHandler(async (req, res) => {
  const data = pick(req.body, req.user.role === 'teacher' ? TEACHER_SELF_FIELDS : PROFILE_FIELDS);
  const level = data.level ?? req.user.level; const year = data.year ?? req.user.year;
  if (level && year && !YEARS[level].includes(year)) throw ApiError.badRequest(`Year ${year} does not belong to ${level}`);
  Object.assign(req.user, data);
  if (req.body.notificationPrefs) Object.assign(req.user.notificationPrefs, req.body.notificationPrefs);
  await req.user.save();
  ok(res, { user: req.user });
});

// -------- Admin
export const listUsers = asyncHandler(async (req, res) => {
  const { q, role, active } = req.query;
  const filter = {};
  if (role) filter.role = role;
  if (active !== undefined) filter.isActive = active === 'true';
  if (q) filter.$or = [{ name: new RegExp(escapeRegex(q), 'i') }, { email: new RegExp(escapeRegex(q), 'i') }];
  const { items, meta } = await paginate(User, filter, req.query, { sortAllowed: ['createdAt', 'name', 'lastLoginAt'], defaultLimit: 20 });
  ok(res, items.map(({ password, emailVerifyToken, resetToken, ...u }) => u), meta);
});

export const getUser = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  ok(res, { user });
});

/** Shared guard: ordinary administrators may only manage non-administrator accounts. */
function assertManageable(target) {
  if (ADMIN_ROLES.includes(target.role)) throw ApiError.forbidden('Administrator accounts can only be managed by the Super Administrator');
}

export const adminUpdateUser = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  assertManageable(user);
  if (req.body.role && !ADMIN_MANAGEABLE_ROLES.includes(req.body.role)) throw ApiError.forbidden('Only the Super Administrator can assign administrator roles');
  const before = { role: user.role, isActive: user.isActive, name: user.name, emailVerified: user.emailVerified, phone: user.phone, district: user.district, schoolName: user.schoolName, subjects: (user.subjects || []).map(String).join(',') };
  Object.assign(user, pick(req.body, ADMIN_USER_FIELDS));
  await user.save();
  const after = { ...user.toObject(), subjects: (user.subjects || []).map(String).join(',') };
  const changes = diff(before, after, Object.keys(before));
  if (Object.keys(changes).length) await audit(req, { action: 'user.update', targetType: 'User', targetId: user._id, summary: `Updated ${user.email}`, changes });
  ok(res, { user });
});

export const adminCreateUser = asyncHandler(async (req, res) => {
  if (!ADMIN_MANAGEABLE_ROLES.includes(req.body.role)) throw ApiError.forbidden('Administrator accounts can only be created by the Super Administrator');
  if (await User.exists({ email: req.body.email })) throw ApiError.conflict('An account with this email already exists');
  const user = await User.create({ ...req.body, emailVerified: true, createdBy: req.user._id });
  await audit(req, { action: 'user.create', targetType: 'User', targetId: user._id, summary: `Created ${user.role} ${user.email}` });
  created(res, { user });
});
