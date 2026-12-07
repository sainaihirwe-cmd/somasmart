import { Resource, Activity, Bookmark } from '../models/index.js';
import { isAdmin } from '../config/constants.js';
import { audit } from '../services/audit.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler, ok, created, paginate, requireId, escapeRegex } from '../utils/helpers.js';
import { saveFile, resolveFile, deleteFile } from '../services/storage.js';
import { assertSubjectLevel } from './academic.controller.js';
import { getSettings } from '../services/settings.js';
import { notify } from '../services/notify.js';

const isStaff = (u) => u && (isAdmin(u) || u.role === 'content_manager');
const canEdit = (u, r) => u && (isStaff(u) || String(r.uploadedBy) === String(u._id));

function buildFilter(q) {
  const f = {};
  for (const k of ['level', 'year', 'subject', 'type', 'category', 'language']) if (q[k]) f[k] = q[k];
  if (q.topic) f.topic = new RegExp(escapeRegex(q.topic), 'i');
  if (q.q) {
    const re = new RegExp(escapeRegex(q.q), 'i');
    f.$or = [{ title: re }, { description: re }, { topic: re }];
  }
  return f;
}
const populate = [{ path: 'subject', select: 'name' }, { path: 'uploadedBy', select: 'name' }];
const publicFields = '-file.publicId -file.url';

export const listResources = asyncHandler(async (req, res) => {
  const filter = { ...buildFilter(req.query), status: 'approved' };
  const { items, meta } = await paginate(Resource, filter, req.query, { populate, select: publicFields, sortAllowed: ['createdAt', 'title', 'views', 'downloads'], defaultLimit: 12 });
  ok(res, items, meta);
});

/** Own uploads (teachers / content managers) or the moderation queue (staff). */
export const manageResources = asyncHandler(async (req, res) => {
  const filter = buildFilter(req.query);
  if (req.query.status) filter.status = req.query.status;
  if (!isStaff(req.user) || req.query.mine === 'true') filter.uploadedBy = req.user._id;
  const { items, meta } = await paginate(Resource, filter, req.query, { populate, select: publicFields, defaultLimit: 15 });
  ok(res, items, meta);
});

export const recentResources = asyncHandler(async (req, res) => {
  const acts = await Activity.find({ user: req.user._id, action: 'view_resource' }).sort('-createdAt').limit(40).lean();
  const ids = [...new Set(acts.map((a) => String(a.ref)))].slice(0, 8);
  const items = await Resource.find({ _id: { $in: ids }, status: 'approved' }).populate('subject', 'name').select(publicFields).lean();
  items.sort((a, b) => ids.indexOf(String(a._id)) - ids.indexOf(String(b._id)));
  ok(res, items);
});

export const getResource = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const r = await Resource.findById(req.params.id).populate(populate).select(publicFields);
  if (!r) throw ApiError.notFound('Resource not found');
  if (r.status !== 'approved' && !canEdit(req.user, r)) throw ApiError.notFound('Resource not found');
  let bookmarked = false;
  if (req.user) {
    bookmarked = !!(await Bookmark.exists({ user: req.user._id, targetType: 'resource', target: r._id }));
    if (r.status === 'approved') {
      Resource.updateOne({ _id: r._id }, { $inc: { views: 1 } }).exec();
      Activity.create({ user: req.user._id, action: 'view_resource', refModel: 'Resource', ref: r._id, label: r.title }).catch(() => {});
    }
  }
  ok(res, { resource: r, bookmarked });
});

export const createResource = asyncHandler(async (req, res) => {
  const body = req.body;
  await assertSubjectLevel(body.subject, body.level);
  if (!req.file && !body.externalUrl) throw ApiError.badRequest('Upload a file or provide a link');
  if (body.type === 'video' && !body.externalUrl) throw ApiError.badRequest('Video resources need a video link (e.g. YouTube)');
  const file = req.file ? await saveFile(req.file) : undefined;
  const settings = await getSettings();
  const approved = isStaff(req.user) || !settings.teacherUploadsNeedApproval;
  const resource = await Resource.create({
    ...body, file, uploadedBy: req.user._id, status: approved ? 'approved' : 'pending',
    ...(approved ? { reviewedBy: req.user._id, reviewedAt: new Date() } : {}),
  });
  created(res, { resource });
});

export const updateResource = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const r = await Resource.findById(req.params.id);
  if (!r) throw ApiError.notFound('Resource not found');
  if (!canEdit(req.user, r)) throw ApiError.forbidden();
  const next = { subject: r.subject, level: r.level, ...req.body };
  await assertSubjectLevel(next.subject, next.level);
  Object.assign(r, req.body);
  if (req.file) { await deleteFile(r.file); r.file = await saveFile(req.file); }
  if (!isStaff(req.user)) {
    const settings = await getSettings();
    if (settings.teacherUploadsNeedApproval) r.status = 'pending'; // edits by non-staff need re-approval
  }
  await r.save();
  ok(res, { resource: r });
});

export const deleteResource = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const r = await Resource.findById(req.params.id);
  if (!r) throw ApiError.notFound('Resource not found');
  if (!canEdit(req.user, r)) throw ApiError.forbidden();
  await deleteFile(r.file);
  await r.deleteOne();
  await Bookmark.deleteMany({ targetType: 'resource', target: r._id });
  ok(res, { message: 'Resource deleted' });
});

export const reviewResource = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const r = await Resource.findById(req.params.id);
  if (!r) throw ApiError.notFound('Resource not found');
  Object.assign(r, req.body, { reviewedBy: req.user._id, reviewedAt: new Date() });
  await r.save();
  notify(r.uploadedBy, { type: 'resource', title: `Your resource was ${r.status}`, body: `${r.title}${r.reviewNote ? ' — ' + r.reviewNote : ''}`, link: '/app/manage/resources' });
  await audit(req, { action: 'resource.review', targetType: 'Resource', targetId: r._id, summary: `${r.status}: ${r.title}`, changes: { status: { to: r.status }, note: r.reviewNote } });
  ok(res, { resource: r });
});

/** Authenticated file access. Cloud files redirect to a signed URL; local files are streamed (never statically exposed). */
export const getFile = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const r = await Resource.findById(req.params.id);
  if (!r || !r.file?.publicId) throw ApiError.notFound('File not found');
  if (r.status !== 'approved' && !canEdit(req.user, r)) throw ApiError.notFound('File not found');
  const download = req.query.download === '1';
  if (download && r.status === 'approved') {
    Resource.updateOne({ _id: r._id }, { $inc: { downloads: 1 } }).exec();
    Activity.create({ user: req.user._id, action: 'download_resource', refModel: 'Resource', ref: r._id, label: r.title }).catch(() => {});
  }
  const target = resolveFile(r.file);
  if (target.redirect) return res.redirect(target.redirect);
  res.setHeader('Content-Type', r.file.mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:"); // uploaded files can never run scripts
  const safe = (r.file.originalName || 'file').replace(/[^\w.\- ]/g, '_');
  res.setHeader('Content-Disposition', `${download ? 'attachment' : 'inline'}; filename="${safe}"`);
  res.sendFile(target.path);
});
