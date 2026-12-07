import { Subject, Combination } from '../models/index.js';
import { audit } from '../services/audit.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler, ok, created, requireId, escapeRegex } from '../utils/helpers.js';

export const listSubjects = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.level) filter.levels = req.query.level;
  if (req.query.all !== 'true') filter.isActive = true;
  ok(res, await Subject.find(filter).sort('name').lean());
});
export const createSubject = asyncHandler(async (req, res) => {
  const subject = await Subject.create(req.body);
  await audit(req, { action: 'subject.create', targetType: 'Subject', targetId: subject._id, summary: subject.name });
  created(res, { subject });
});
export const updateSubject = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const s = await Subject.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after', runValidators: true });
  if (!s) throw ApiError.notFound('Subject not found');
  await audit(req, { action: 'subject.update', targetType: 'Subject', targetId: s._id, summary: s.name, changes: req.body });
  ok(res, { subject: s });
});
export const deleteSubject = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  // soft delete keeps historical exams/resources intact
  const s = await Subject.findByIdAndUpdate(req.params.id, { isActive: false }, { returnDocument: 'after' });
  if (!s) throw ApiError.notFound('Subject not found');
  await audit(req, { action: 'subject.deactivate', targetType: 'Subject', targetId: s._id, summary: s.name });
  ok(res, { message: 'Subject deactivated' });
});

export const listCombinations = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.level) filter.level = req.query.level;
  if (req.query.all !== 'true') filter.isActive = true;
  if (req.query.q) filter.name = new RegExp(escapeRegex(req.query.q), 'i');
  ok(res, await Combination.find(filter).populate('subjects', 'name code').sort('code').lean());
});
export const createCombination = asyncHandler(async (req, res) => {
  await assertSubjectsFitLevel(req.body);
  const combination = await Combination.create(req.body);
  await audit(req, { action: 'combination.create', targetType: 'Combination', targetId: combination._id, summary: combination.code });
  created(res, { combination });
});
export const updateCombination = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const existing = await Combination.findById(req.params.id);
  if (!existing) throw ApiError.notFound('Combination not found');
  const merged = { level: existing.level, subjects: existing.subjects, ...req.body };
  await assertSubjectsFitLevel(merged);
  Object.assign(existing, req.body);
  await existing.save();
  await audit(req, { action: 'combination.update', targetType: 'Combination', targetId: existing._id, summary: existing.code });
  ok(res, { combination: existing });
});
export const deleteCombination = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const c = await Combination.findByIdAndUpdate(req.params.id, { isActive: false });
  if (!c) throw ApiError.notFound('Combination not found');
  await audit(req, { action: 'combination.deactivate', targetType: 'Combination', targetId: c._id, summary: c.code });
  ok(res, { message: 'Combination deactivated' });
});

/** Subjects in a combination must actually be offered at the combination's level. */
async function assertSubjectsFitLevel({ level = 'A-Level', subjects }) {
  const found = await Subject.find({ _id: { $in: subjects } }).lean();
  if (found.length !== subjects.length) throw ApiError.badRequest('One or more subjects do not exist');
  const bad = found.filter((s) => !s.levels.includes(level));
  if (bad.length) throw ApiError.badRequest(`Not offered at ${level}: ${bad.map((s) => s.name).join(', ')}`);
}

export async function assertSubjectLevel(subjectId, level) {
  const s = await Subject.findById(subjectId).lean();
  if (!s) throw ApiError.badRequest('Subject does not exist');
  if (!s.levels.includes(level)) throw ApiError.badRequest(`${s.name} is not offered at ${level}`);
  return s;
}
