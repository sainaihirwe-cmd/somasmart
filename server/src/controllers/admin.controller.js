import { User, AuditLog, Activity } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler, ok, created, paginate, requireId, escapeRegex } from '../utils/helpers.js';
import { PERMISSIONS, ADMIN_ROLES, ALL_ROLES } from '../config/constants.js';
import { audit, diff } from '../services/audit.js';
import { notify } from '../services/notify.js';

export const permissionCatalog = asyncHandler(async (_req, res) => ok(res, Object.entries(PERMISSIONS).map(([key, label]) => ({ key, label }))));

// ------------------------------------------------------------------ Administrator accounts (super administrator only)
export const listAdmins = asyncHandler(async (req, res) => {
  const filter = { role: { $in: ADMIN_ROLES } };
  if (req.query.q) { const re = new RegExp(escapeRegex(req.query.q), 'i'); filter.$or = [{ name: re }, { email: re }]; }
  if (req.query.active !== undefined) filter.isActive = req.query.active === 'true';
  const { items, meta } = await paginate(User, filter, req.query, { sortAllowed: ['createdAt', 'name', 'lastLoginAt'], populate: { path: 'createdBy', select: 'name' }, defaultLimit: 20 });
  ok(res, items.map(({ password, resetToken, emailVerifyToken, ...u }) => u), meta);
});

export const createAdmin = asyncHandler(async (req, res) => {
  if (await User.exists({ email: req.body.email })) throw ApiError.conflict('An account with this email already exists');
  // role is fixed server-side: a Super Administrator can never be created through the API
  const user = await User.create({ ...req.body, role: 'admin', emailVerified: true, createdBy: req.user._id });
  await audit(req, { action: 'admin.create', targetType: 'User', targetId: user._id, summary: `Created administrator ${user.email}`, changes: { permissions: { to: user.permissions } } });
  created(res, { user });
});

async function loadAdminTarget(req) {
  requireId(req.params.id);
  const target = await User.findById(req.params.id);
  if (!target) throw ApiError.notFound('Administrator not found');
  if (target.role === 'super_admin') throw ApiError.forbidden('The Super Administrator account is protected and cannot be modified or deleted through the API');
  if (target.role !== 'admin') throw ApiError.badRequest('This account is not an administrator');
  return target;
}

export const updateAdmin = asyncHandler(async (req, res) => {
  const target = await loadAdminTarget(req);
  const before = { name: target.name, isActive: target.isActive, permissions: [...target.permissions] };
  Object.assign(target, req.body);
  await target.save();
  const changes = diff(before, { name: target.name, isActive: target.isActive, permissions: [...target.permissions] }, Object.keys(before));
  if (Object.keys(changes).length) {
    await audit(req, { action: req.body.isActive === false && before.isActive ? 'admin.suspend' : 'admin.update', targetType: 'User', targetId: target._id, summary: `Updated administrator ${target.email}`, changes });
  }
  ok(res, { user: target });
});

export const deleteAdmin = asyncHandler(async (req, res) => {
  const target = await loadAdminTarget(req);
  await audit(req, { action: 'admin.delete', targetType: 'User', targetId: target._id, summary: `Deleted administrator ${target.email}` });
  await target.deleteOne(); // the user's JWT stops working immediately (account no longer exists)
  ok(res, { message: 'Administrator deleted' });
});

// ------------------------------------------------------------------ Activity log (append-only; no write endpoints exist)
export const auditLogs = asyncHandler(async (req, res) => {
  const { q, action, actor, targetType, targetId, from, to } = req.query;
  const filter = {};
  if (action) filter.action = action;
  if (actor) filter.actor = requireId(actor, 'actor');
  if (targetType) filter.targetType = targetType;
  if (targetId) filter.targetId = requireId(targetId, 'targetId');
  if (q) filter.summary = new RegExp(escapeRegex(q), 'i');
  if (from || to) filter.createdAt = { ...(from ? { $gte: new Date(from) } : {}), ...(to ? { $lte: new Date(to) } : {}) };
  const { items, meta } = await paginate(AuditLog, filter, req.query, { sortAllowed: ['createdAt'], defaultLimit: 25 });
  ok(res, items, meta);
});

export const auditActions = asyncHandler(async (_req, res) => ok(res, await AuditLog.distinct('action')));

/** Full history for one account: admin actions about it / by it, plus its own learning activity. */
export const userActivity = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const [audits, activity] = await Promise.all([
    AuditLog.find({ $or: [{ targetId: req.params.id }, { actor: req.params.id }] }).sort('-createdAt').limit(50).lean(),
    Activity.find({ user: req.params.id }).sort('-createdAt').limit(50).lean(),
  ]);
  ok(res, { audits, activity });
});

// ------------------------------------------------------------------ Notification management
export const broadcast = asyncHandler(async (req, res) => {
  const { title, body, link, audience } = req.body;
  // Only the super administrator may address administrator audiences
  if (req.user.role !== 'super_admin' && audience.some((a) => ADMIN_ROLES.includes(a))) throw ApiError.forbidden('Only the Super Administrator can notify administrator accounts');
  const roles = audience.includes('all') ? ALL_ROLES.filter((r) => r !== 'super_admin' || req.user.role === 'super_admin') : audience;
  const ids = await User.find({ isActive: true, role: { $in: roles } }).limit(20000).distinct('_id');
  const sent = await notify(ids, { type: 'announcement', title, body, link });
  await audit(req, { action: 'notification.broadcast', targetType: 'Notification', summary: `Notified ${audience.join(', ')}: "${title}" (${sent} recipients)`, changes: { audience, recipients: sent } });
  created(res, { recipients: sent });
});

export const broadcastHistory = asyncHandler(async (req, res) => {
  const { items, meta } = await paginate(AuditLog, { action: 'notification.broadcast' }, req.query, { sortAllowed: ['createdAt'], defaultLimit: 15 });
  ok(res, items, meta);
});

// ------------------------------------------------------------------ Reports
const esc = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/^([=+\-@])/, "'$1")}"`;
export const usersCsv = asyncHandler(async (req, res) => {
  const users = await User.find({}).sort('createdAt').limit(50000).lean();
  const csv = ['Name,Email,Role,Active,Verified,Joined,Last login', ...users.map((u) => [u.name, u.email, u.role, u.isActive, u.emailVerified, u.createdAt?.toISOString(), u.lastLoginAt?.toISOString()].map(esc).join(','))].join('\n');
  await audit(req, { action: 'report.export', targetType: 'User', summary: `Exported users report (${users.length} rows)` });
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="users-report.csv"');
  res.send(csv);
});
