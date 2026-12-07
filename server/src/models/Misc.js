import mongoose from 'mongoose';
import { ALL_ROLES } from '../config/constants.js';
const { Schema } = mongoose;

const bookmarkSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: ['resource', 'scholarship', 'course'], required: true },
    target: { type: Schema.Types.ObjectId, required: true, refPath: 'targetModel' },
    targetModel: { type: String, enum: ['Resource', 'Scholarship', 'Course'], required: true },
  },
  { timestamps: true }
);
bookmarkSchema.index({ user: 1, targetType: 1, target: 1 }, { unique: true });
export const Bookmark = mongoose.model('Bookmark', bookmarkSchema);

const notificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['exam', 'course', 'resource', 'scholarship', 'study', 'account', 'announcement', 'school', 'message', 'system'], default: 'system' },
    title: { type: String, required: true, maxlength: 200 },
    body: { type: String, maxlength: 1000 },
    link: String,
    read: { type: Boolean, default: false },
    readAt: Date,
    dedupeKey: String,
  },
  { timestamps: true }
);
notificationSchema.index({ user: 1, read: 1, createdAt: -1 });
notificationSchema.index({ user: 1, dedupeKey: 1 }, { unique: true, partialFilterExpression: { dedupeKey: { $type: 'string' } } });
export const Notification = mongoose.model('Notification', notificationSchema);

const announcementSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    body: { type: String, required: true, maxlength: 5000 },
    audience: { type: [{ type: String, enum: [...ALL_ROLES, 'all'] }], default: ['all'] },
    school: { type: Schema.Types.ObjectId, ref: 'School' }, // school-level announcement => students/teachers of that school
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    pinned: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: true },
    expiresAt: Date,
  },
  { timestamps: true }
);
announcementSchema.index({ isPublished: 1, createdAt: -1 });
export const Announcement = mongoose.model('Announcement', announcementSchema);

// Recently accessed learning content + audit-ish activity feed
const activitySchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true }, // view_resource, download_resource, complete_lesson, submit_exam, login ...
    refModel: String,
    ref: Schema.Types.ObjectId,
    label: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
activitySchema.index({ user: 1, createdAt: -1 });
activitySchema.index({ createdAt: -1 });
export const Activity = mongoose.model('Activity', activitySchema);

const messageSchema = new Schema(
  {
    from: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    to: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    course: { type: Schema.Types.ObjectId, ref: 'Course' },
    body: { type: String, required: true, maxlength: 2000 },
    readAt: Date,
    reported: { type: Boolean, default: false },
    reportReason: String,
  },
  { timestamps: true }
);
messageSchema.index({ from: 1, to: 1, createdAt: -1 });
messageSchema.index({ to: 1, readAt: 1 });
export const Message = mongoose.model('Message', messageSchema);

const contactSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 100 },
    email: { type: String, required: true, maxlength: 200 },
    subject: { type: String, maxlength: 200 },
    message: { type: String, required: true, maxlength: 4000 },
    status: { type: String, enum: ['new', 'resolved'], default: 'new' },
  },
  { timestamps: true }
);
export const ContactMessage = mongoose.model('ContactMessage', contactSchema);

const settingSchema = new Schema(
  {
    key: { type: String, default: 'platform', unique: true },
    platformName: { type: String, default: 'SomaSmart' },
    registrationOpen: { type: Boolean, default: true },
    allowTeacherSelfRegistration: { type: Boolean, default: true },
    aiAssistantEnabled: { type: Boolean, default: true },
    teacherUploadsNeedApproval: { type: Boolean, default: true },
    maintenanceMode: { type: Boolean, default: false },
    supportEmail: { type: String, default: '' },
  },
  { timestamps: true }
);
export const Setting = mongoose.model('Setting', settingSchema);

const aiUsageSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  day: { type: String, required: true }, // YYYY-MM-DD
  count: { type: Number, default: 0 },
});
aiUsageSchema.index({ user: 1, day: 1 }, { unique: true });
export const AiUsage = mongoose.model('AiUsage', aiUsageSchema);

// Append-only record of important administrative actions (who, what, when). There is deliberately no update/delete API.
const auditSchema = new Schema(
  {
    actor: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    actorName: String,
    actorRole: String,
    action: { type: String, required: true, index: true }, // e.g. user.update, admin.create, settings.update
    targetType: { type: String, index: true },
    targetId: { type: Schema.Types.ObjectId, index: true },
    summary: { type: String, maxlength: 500 },
    changes: Schema.Types.Mixed, // { field: { from, to } } — never contains secrets
    ip: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
auditSchema.index({ createdAt: -1 });
export const AuditLog = mongoose.model('AuditLog', auditSchema);
