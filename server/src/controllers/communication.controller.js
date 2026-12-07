import { Notification, Announcement, Message, Enrollment, Course, User, SchoolMember, ContactMessage } from '../models/index.js';
import { audit } from '../services/audit.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler, ok, created, paginate, requireId } from '../utils/helpers.js';
import { notify } from '../services/notify.js';

// ---------- Notifications
export const listNotifications = asyncHandler(async (req, res) => {
  const filter = { user: req.user._id };
  if (req.query.unread === 'true') filter.read = false;
  if (req.query.type) filter.type = req.query.type;
  const { items, meta } = await paginate(Notification, filter, req.query, { defaultLimit: 20 });
  const unread = await Notification.countDocuments({ user: req.user._id, read: false });
  ok(res, items, { ...meta, unread });
});

export const unreadCount = asyncHandler(async (req, res) => ok(res, { unread: await Notification.countDocuments({ user: req.user._id, read: false }) }));

export const markRead = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const n = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { read: true, readAt: new Date() }, { returnDocument: 'after' });
  if (!n) throw ApiError.notFound('Notification not found');
  ok(res, { notification: n });
});

export const markAllRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true, readAt: new Date() });
  ok(res, { message: 'All notifications marked as read' });
});

export const deleteNotification = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  await Notification.deleteOne({ _id: req.params.id, user: req.user._id });
  ok(res, { message: 'Deleted' });
});

// ---------- Announcements
export const listAnnouncements = asyncHandler(async (req, res) => {
  const now = new Date();
  const audience = req.user ? ['all', req.user.role] : ['all'];
  const schoolIds = req.user ? await SchoolMember.find({ user: req.user._id, status: 'active' }).distinct('school') : [];
  const filter = {
    isPublished: true, $and: [{ $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: now } }] }, { $or: [{ school: { $exists: false } }, { school: { $in: schoolIds } }] }],
    audience: { $in: audience },
  };
  const { items, meta } = await paginate(Announcement, filter, req.query, { populate: { path: 'author', select: 'name' }, sortAllowed: ['createdAt', 'pinned'], defaultLimit: 10 });
  ok(res, items, meta);
});

export const manageAnnouncements = asyncHandler(async (req, res) => {
  const { items, meta } = await paginate(Announcement, {}, req.query, { populate: { path: 'author', select: 'name' }, defaultLimit: 20 });
  ok(res, items, meta);
});

export const createAnnouncement = asyncHandler(async (req, res) => {
  const a = await Announcement.create({ ...req.body, school: undefined, author: req.user._id });
  if (a.isPublished) {
    const roles = a.audience.includes('all') ? undefined : a.audience;
    const ids = await User.find({ isActive: true, ...(roles ? { role: { $in: roles } } : {}) }).limit(10000).distinct('_id');
    notify(ids, { type: 'announcement', title: a.title, body: a.body.slice(0, 300), link: '/app/notifications' });
  }
  await audit(req, { action: 'announcement.create', targetType: 'Announcement', targetId: a._id, summary: a.title });
  created(res, { announcement: a });
});

export const updateAnnouncement = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const a = await Announcement.findByIdAndUpdate(req.params.id, { ...req.body, school: undefined }, { returnDocument: 'after', runValidators: true });
  if (!a) throw ApiError.notFound('Announcement not found');
  await audit(req, { action: 'announcement.update', targetType: 'Announcement', targetId: a._id, summary: a.title });
  ok(res, { announcement: a });
});

export const deleteAnnouncement = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  await Announcement.deleteOne({ _id: req.params.id });
  await audit(req, { action: 'announcement.delete', targetType: 'Announcement', targetId: req.params.id, summary: 'Announcement deleted' });
  ok(res, { message: 'Announcement deleted' });
});

// ---------- Teacher <-> student messaging (limited to people who share a course or a school)
async function canMessage(a, b, courseId) {
  const [teacher, student] = a.role === 'teacher' ? [a, b] : [b, a];
  if (teacher.role !== 'teacher' || student.role !== 'student') return false;
  const courses = await Course.find({ teacher: teacher._id }).distinct('_id');
  if (courses.length && (await Enrollment.exists({ student: student._id, course: courseId ? { $in: courses.filter((c) => String(c) === String(courseId)) } : { $in: courses }, status: { $in: ['active', 'completed'] } }))) return true;
  const schools = await SchoolMember.find({ user: teacher._id, role: 'teacher', status: 'active' }).distinct('school');
  return !!(await SchoolMember.exists({ user: student._id, role: 'student', status: 'active', school: { $in: schools } }));
}

export const sendMessage = asyncHandler(async (req, res) => {
  const to = await User.findById(req.body.to);
  if (!to || !to.isActive || String(to._id) === String(req.user._id)) throw ApiError.badRequest('Invalid recipient');
  if (!(await canMessage(req.user, to, req.body.course))) throw ApiError.forbidden('You can only message teachers/students you share a course or school with');
  const m = await Message.create({ from: req.user._id, to: to._id, body: req.body.body, course: req.body.course });
  notify(to._id, { type: 'message', title: `New message from ${req.user.name}`, body: req.body.body.slice(0, 120), link: '/app/messages' });
  created(res, { message: m });
});

export const conversations = asyncHandler(async (req, res) => {
  const me = req.user._id;
  const msgs = await Message.find({ $or: [{ from: me }, { to: me }] }).sort('-createdAt').limit(300).populate('from to', 'name role').lean();
  const map = new Map();
  for (const m of msgs) {
    const other = String(m.from._id) === String(me) ? m.to : m.from;
    if (!map.has(String(other._id))) map.set(String(other._id), { user: other, last: m, unread: 0 });
    if (String(m.to._id) === String(me) && !m.readAt) map.get(String(other._id)).unread++;
  }
  ok(res, [...map.values()]);
});

export const thread = asyncHandler(async (req, res) => {
  requireId(req.params.userId, 'userId');
  const me = req.user._id; const other = req.params.userId;
  const items = await Message.find({ $or: [{ from: me, to: other }, { from: other, to: me }] }).sort('createdAt').limit(200).lean();
  await Message.updateMany({ from: other, to: me, readAt: null }, { readAt: new Date() });
  ok(res, items);
});

/** People the current user is allowed to start a conversation with. */
export const contacts = asyncHandler(async (req, res) => {
  let ids = [];
  if (req.user.role === 'teacher') {
    const courses = await Course.find({ teacher: req.user._id }).distinct('_id');
    const enrolled = await Enrollment.find({ course: { $in: courses }, status: { $in: ['active', 'completed'] } }).distinct('student');
    const schools = await SchoolMember.find({ user: req.user._id, role: 'teacher', status: 'active' }).distinct('school');
    const mates = await SchoolMember.find({ school: { $in: schools }, role: 'student', status: 'active' }).distinct('user');
    ids = [...enrolled, ...mates];
  } else if (req.user.role === 'student') {
    const enrolled = await Enrollment.find({ student: req.user._id, status: { $in: ['active', 'completed'] } }).populate('course', 'teacher').lean();
    const schools = await SchoolMember.find({ user: req.user._id, role: 'student', status: 'active' }).distinct('school');
    const mates = await SchoolMember.find({ school: { $in: schools }, role: 'teacher', status: 'active' }).distinct('user');
    ids = [...enrolled.map((e) => e.course?.teacher).filter(Boolean), ...mates];
  }
  ok(res, await User.find({ _id: { $in: [...new Set(ids.map(String))] }, isActive: true }).select('name role').limit(200).lean());
});

export const reportMessage = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const m = await Message.findOneAndUpdate({ _id: req.params.id, to: req.user._id }, { reported: true, reportReason: String(req.body?.reason || '').slice(0, 300) }, { returnDocument: 'after' });
  if (!m) throw ApiError.notFound('Message not found');
  ok(res, { message: 'Reported to administrators' });
});

export const reportedMessages = asyncHandler(async (_req, res) => ok(res, await Message.find({ reported: true }).sort('-updatedAt').limit(100).populate('from to', 'name email').lean()));

// ---------- Contact form
export const submitContact = asyncHandler(async (req, res) => {
  await ContactMessage.create(req.body);
  created(res, { message: 'Thank you — we received your message.' });
});
export const listContacts = asyncHandler(async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {};
  const { items, meta } = await paginate(ContactMessage, filter, req.query, { defaultLimit: 20 });
  ok(res, items, meta);
});
export const resolveContact = asyncHandler(async (req, res) => {
  requireId(req.params.id);
  const c = await ContactMessage.findByIdAndUpdate(req.params.id, { status: 'resolved' }, { returnDocument: 'after' });
  if (!c) throw ApiError.notFound('Message not found');
  ok(res, { contact: c });
});
