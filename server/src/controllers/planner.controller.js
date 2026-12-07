import { StudyPlan, StudyTask } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler, ok, created, requireId, round } from '../utils/helpers.js';

// Every query is scoped to req.user — students can only touch their own plans/tasks.
export const listPlans = asyncHandler(async (req, res) => ok(res, await StudyPlan.find({ user: req.user._id }).populate('subjects', 'name').sort('-startDate').lean()));

export const createPlan = asyncHandler(async (req, res) => created(res, { plan: await StudyPlan.create({ ...req.body, user: req.user._id }) }));

export const updatePlan = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const plan = await StudyPlan.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, req.body, { returnDocument: 'after', runValidators: true });
  if (!plan) throw ApiError.notFound('Plan not found');
  ok(res, { plan });
});

export const deletePlan = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const plan = await StudyPlan.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!plan) throw ApiError.notFound('Plan not found');
  await StudyTask.deleteMany({ plan: plan._id, user: req.user._id });
  ok(res, { message: 'Plan deleted' });
});

export const listTasks = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  const { from, to, status, plan } = req.query;
  if (status) filter.status = status;
  if (plan) filter.plan = plan;
  if (from || to) filter.dueDate = { ...(from ? { $gte: new Date(from) } : {}), ...(to ? { $lte: new Date(to) } : {}) };
  ok(res, await StudyTask.find(filter).populate('subject', 'name').sort('dueDate').limit(500).lean());
});

async function assertOwnPlan(userId, planId) {
  if (planId && !(await StudyPlan.exists({ _id: planId, user: userId }))) throw ApiError.badRequest('Plan not found');
}

export const createTask = asyncHandler(async (req, res) => {
  await assertOwnPlan(req.user._id, req.body.plan);
  const task = await StudyTask.create({ ...req.body, user: req.user._id, ...(req.body.status === 'completed' ? { completedAt: new Date() } : {}) });
  created(res, { task });
});

export const updateTask = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const task = await StudyTask.findOne({ _id: req.params.id, user: req.user._id });
  if (!task) throw ApiError.notFound('Task not found');
  await assertOwnPlan(req.user._id, req.body.plan);
  Object.assign(task, req.body);
  if (req.body.status === 'completed' && !task.completedAt) task.completedAt = new Date();
  if (req.body.status === 'pending') task.completedAt = undefined;
  await task.save();
  ok(res, { task });
});

export const deleteTask = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const t = await StudyTask.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!t) throw ApiError.notFound('Task not found');
  ok(res, { message: 'Task deleted' });
});

/** Summary: upcoming / overdue / completed counts and a consistency score (days with a completed task in the last 14 days). */
export const plannerSummary = asyncHandler(async (req, res) => {
  const now = new Date();
  const since = new Date(now.getTime() - 14 * 24 * 3600 * 1000);
  const base = { user: req.user._id };
  const [upcoming, overdue, completed, total, recent, upcomingList] = await Promise.all([
    StudyTask.countDocuments({ ...base, status: 'pending', dueDate: { $gte: now } }),
    StudyTask.countDocuments({ ...base, status: 'pending', dueDate: { $lt: now } }),
    StudyTask.countDocuments({ ...base, status: 'completed' }),
    StudyTask.countDocuments(base),
    StudyTask.find({ ...base, status: 'completed', completedAt: { $gte: since } }).select('completedAt').lean(),
    StudyTask.find({ ...base, status: 'pending', dueDate: { $gte: now } }).sort('dueDate').limit(5).populate('subject', 'name').lean(),
  ]);
  const days = new Set(recent.map((t) => t.completedAt.toISOString().slice(0, 10)));
  ok(res, { upcoming, overdue, completed, total, completionRate: total ? round((completed / total) * 100) : 0, consistency: round((days.size / 14) * 100), activeDays: days.size, upcomingList });
});
