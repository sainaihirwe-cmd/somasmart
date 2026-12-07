import { Bookmark, Resource, Scholarship, Course } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler, ok } from '../utils/helpers.js';

const MODELS = { resource: ['Resource', Resource], scholarship: ['Scholarship', Scholarship], course: ['Course', Course] };

export const toggleBookmark = asyncHandler(async (req, res) => {
  const { targetType, target } = req.body;
  const [modelName, Model] = MODELS[targetType];
  const doc = await Model.findById(target).select('_id').lean();
  if (!doc) throw ApiError.notFound('Item not found');
  const existing = await Bookmark.findOneAndDelete({ user: req.user._id, targetType, target });
  if (existing) return ok(res, { bookmarked: false });
  await Bookmark.create({ user: req.user._id, targetType, target, targetModel: modelName });
  ok(res, { bookmarked: true });
});

export const myBookmarks = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.type) filter.targetType = req.query.type;
  const items = await Bookmark.find(filter).sort('-createdAt')
    .populate({ path: 'target', select: 'title organization deadline type level status verificationStatus' }).lean();
  ok(res, items.filter((b) => b.target));
});
