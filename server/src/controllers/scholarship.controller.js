import { Scholarship, ScholarshipApplication, Bookmark, User } from '../models/index.js';
import { isAdmin } from '../config/constants.js';
import { audit } from '../services/audit.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler, ok, created, paginate, requireId, escapeRegex } from '../utils/helpers.js';
import { notify } from '../services/notify.js';

const isStaff = (u) => u && (isAdmin(u) || u.role === 'content_manager');

/** Public listing: ONLY published scholarships. Verification status is always returned so the UI can label it. */
export const listScholarships = asyncHandler(async (req, res) => {
  const { q, level, country, international, upcoming, verified } = req.query;
  const filter = { status: 'published' };
  if (level) filter.educationLevel = { $in: [level, 'Any'] };
  if (country) filter.country = new RegExp(`^${escapeRegex(country)}$`, 'i');
  if (international !== undefined) filter.isInternational = international === 'true';
  if (verified === 'true') filter.verificationStatus = 'verified';
  if (upcoming === 'true') filter.$or = [{ deadline: { $gte: new Date() } }, { deadline: { $exists: false } }];
  if (q) {
    const re = new RegExp(escapeRegex(q), 'i');
    filter.$and = [{ $or: [{ title: re }, { organization: re }, { description: re }] }];
  }
  const { items, meta } = await paginate(Scholarship, filter, req.query, {
    sortAllowed: ['deadline', 'createdAt', 'title'], defaultSort: 'deadline', select: '-createdBy -sourceUrl', defaultLimit: 12,
  });
  ok(res, items, meta);
});

export const manageScholarships = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.verification) filter.verificationStatus = req.query.verification;
  if (req.query.q) filter.title = new RegExp(escapeRegex(req.query.q), 'i');
  const { items, meta } = await paginate(Scholarship, filter, req.query, { sortAllowed: ['deadline', 'createdAt', 'title'], defaultLimit: 20 });
  ok(res, items, meta);
});

export const getScholarship = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const s = await Scholarship.findById(req.params.id).lean();
  if (!s || (s.status !== 'published' && !isStaff(req.user))) throw ApiError.notFound('Scholarship not found');
  if (!isStaff(req.user)) { delete s.createdBy; delete s.sourceUrl; }
  let bookmarked = false; let application = null;
  if (req.user) {
    bookmarked = !!(await Bookmark.exists({ user: req.user._id, targetType: 'scholarship', target: s._id }));
    application = await ScholarshipApplication.findOne({ user: req.user._id, scholarship: s._id }).lean();
  }
  ok(res, { scholarship: s, bookmarked, application });
});

function stampPublication(doc, user, prev) {
  if (doc.status === 'published' && !doc.publishedAt) doc.publishedAt = new Date();
  if (doc.verificationStatus === 'verified' && prev !== 'verified') { doc.verifiedBy = user._id; doc.verifiedAt = new Date(); }
  if (doc.verificationStatus === 'unverified') { doc.verifiedBy = undefined; doc.verifiedAt = undefined; }
}

export const createScholarship = asyncHandler(async (req, res) => {
  const doc = new Scholarship({ ...req.body, createdBy: req.user._id });
  // Only admins publish verified items directly; content managers' publications still need a verification flag set by staff.
  stampPublication(doc, req.user);
  await doc.save();
  await audit(req, { action: 'scholarship.create', targetType: 'Scholarship', targetId: doc._id, summary: doc.title });
  created(res, { scholarship: doc });
});

export const updateScholarship = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const doc = await Scholarship.findById(req.params.id);
  if (!doc) throw ApiError.notFound('Scholarship not found');
  const prev = doc.verificationStatus;
  const wasPublished = doc.status === 'published';
  const prevStatus = doc.status;
  Object.assign(doc, req.body);
  // changing core facts of a verified record invalidates verification unless staff explicitly re-verifies
  const factChange = ['title', 'organization', 'deadline', 'applicationUrl', 'eligibility', 'funding'].some((k) => req.body[k] !== undefined && String(req.body[k]) !== String(doc.get(k) ?? ''));
  if (prev === 'verified' && req.body.verificationStatus === undefined && factChange && doc.isModified('applicationUrl')) doc.verificationStatus = 'unverified';
  stampPublication(doc, req.user, prev);
  const beforeStatus = { status: prevStatus, verificationStatus: prev };
  await doc.save();
  await audit(req, { action: prev !== doc.verificationStatus ? 'scholarship.verify' : 'scholarship.update', targetType: 'Scholarship', targetId: doc._id, summary: doc.title, changes: { status: { from: beforeStatus.status, to: doc.status }, verificationStatus: { from: prev, to: doc.verificationStatus } } });
  if (!wasPublished && doc.status === 'published') {
    const ids = await User.find({ role: 'student', isActive: true }).limit(5000).distinct('_id');
    notify(ids, { type: 'scholarship', title: `New scholarship: ${doc.title}`, body: `${doc.organization}${doc.deadline ? ' — deadline ' + doc.deadline.toISOString().slice(0, 10) : ''}`, link: `/scholarships/${doc._id}` });
  }
  ok(res, { scholarship: doc });
});

export const deleteScholarship = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const doc = await Scholarship.findById(req.params.id);
  if (!doc) throw ApiError.notFound('Scholarship not found');
  doc.status = 'archived'; // archive instead of hard-delete: students' tracked applications stay meaningful
  await doc.save();
  await audit(req, { action: 'scholarship.archive', targetType: 'Scholarship', targetId: doc._id, summary: doc.title });
  ok(res, { message: 'Scholarship archived' });
});

// ------- Student tracker
export const trackScholarship = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const s = await Scholarship.findOne({ _id: req.params.id, status: 'published' });
  if (!s) throw ApiError.notFound('Scholarship not found');
  const update = { ...req.body };
  if (req.body.status === 'applied') update.appliedAt = new Date();
  const app = await ScholarshipApplication.findOneAndUpdate({ user: req.user._id, scholarship: s._id }, { $set: update }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true });
  ok(res, { application: app });
});

export const untrackScholarship = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  await ScholarshipApplication.deleteOne({ user: req.user._id, scholarship: req.params.id });
  ok(res, { message: 'Removed from tracker' });
});

export const myApplications = asyncHandler(async (req, res) => {
  const items = await ScholarshipApplication.find({ user: req.user._id }).populate('scholarship', 'title organization deadline applicationUrl status verificationStatus country').sort('-updatedAt').lean();
  ok(res, items.filter((i) => i.scholarship));
});
