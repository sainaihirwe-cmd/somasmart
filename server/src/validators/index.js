import { z } from 'zod';
import { PERMISSION_KEYS, LEVELS, ALL_YEARS, LANGUAGES, RESOURCE_TYPES, CURRICULUM_CATEGORIES, SCHOLARSHIP_APP_STATUSES, SELF_REGISTER_ROLES, ALL_ROLES } from '../config/constants.js';

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const optId = objectId.optional().or(z.literal('').transform(() => undefined));
const str = (min = 1, max = 200) => z.string().trim().min(min).max(max);
const optStr = (max = 2000) => z.string().trim().max(max).optional();
const date = z.coerce.date();
const url = z.string().trim().max(500).url().refine((u) => /^https?:\/\//i.test(u), 'Must be an http(s) URL');
const optUrl = url.optional().or(z.literal('').transform(() => undefined));
const strList = z.array(z.string().trim().min(1).max(300)).max(50);

export const password = z.string().min(8, 'Password must be at least 8 characters').max(128)
  .regex(/[a-zA-Z]/, 'Password must contain a letter').regex(/[0-9]/, 'Password must contain a number');

// ---- auth
export const registerSchema = z.object({
  name: str(2, 100),
  email: z.string().trim().toLowerCase().email().max(200),
  password,
  role: z.enum(SELF_REGISTER_ROLES).default('student'),
  phone: optStr(30),
  level: z.enum(LEVELS).optional(),
  year: z.enum(ALL_YEARS).optional(),
  district: optStr(100),
  schoolName: optStr(150),
  language: z.enum(LANGUAGES).optional(),
});
export const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(128) });
export const forgotSchema = z.object({ email: z.string().trim().toLowerCase().email() });
export const resetSchema = z.object({ password });
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1), newPassword: password });
export const profileSchema = z.object({
  name: str(2, 100).optional(),
  phone: optStr(30),
  bio: optStr(500),
  language: z.enum(LANGUAGES).optional(),
  level: z.enum(LEVELS).optional(),
  year: z.enum(ALL_YEARS).optional(),
  district: optStr(100),
  schoolName: optStr(150),
  avatarUrl: optUrl,
  subjects: z.array(objectId).max(30).optional(),
  notificationPrefs: z.object({
    email: z.boolean(), inApp: z.boolean(), exams: z.boolean(), scholarships: z.boolean(), studyReminders: z.boolean(), announcements: z.boolean(),
  }).partial().optional(),
});
export const adminUserUpdateSchema = z.object({
  role: z.enum(ALL_ROLES).optional(),
  isActive: z.boolean().optional(),
  name: str(2, 100).optional(),
  emailVerified: z.boolean().optional(),
  phone: optStr(30), bio: optStr(500), district: optStr(100), schoolName: optStr(150),
  subjects: z.array(objectId).max(30).optional(),
  level: z.enum(LEVELS).optional(), year: z.enum(ALL_YEARS).optional(),
});
export const adminCreateUserSchema = z.object({
  name: str(2, 100), email: z.string().trim().toLowerCase().email(), password, role: z.enum(ALL_ROLES),
});

// ---- schools
export const schoolSchema = z.object({
  name: str(2, 150), code: optStr(30), description: optStr(2000), district: optStr(100), sector: optStr(100),
  type: z.enum(['public', 'government-aided', 'private']).optional(),
  levels: z.array(z.enum(LEVELS)).optional(),
  subjects: z.array(objectId).optional(), combinations: z.array(objectId).optional(),
  email: z.string().trim().email().optional().or(z.literal('').transform(() => undefined)),
  phone: optStr(30), website: optUrl, logoUrl: optUrl,
});
export const verifySchoolSchema = z.object({ verificationStatus: z.enum(['verified', 'rejected', 'pending']), verificationNote: optStr(500) });
export const inviteSchema = z.object({ email: z.string().trim().toLowerCase().email() });
export const createAccountSchema = z.object({
  name: str(2, 100),
  email: z.string().trim().toLowerCase().email().max(200),
  role: z.enum(['teacher', 'student']),
  password: password.optional(), // generated when omitted
  level: z.enum(LEVELS).optional(),
  year: z.enum(ALL_YEARS).optional(),
});
export const memberStatusSchema = z.object({ status: z.enum(['active', 'removed']) });

// ---- academic
export const subjectSchema = z.object({
  name: str(2, 100), code: optStr(20), description: optStr(1000),
  levels: z.array(z.enum(LEVELS)).min(1, 'Select at least one level'),
  topics: strList.optional(), isActive: z.boolean().optional(),
});
export const combinationSchema = z.object({
  name: str(2, 100), code: str(2, 20), level: z.enum(LEVELS).optional(), subjects: z.array(objectId).min(1), description: optStr(1000), isActive: z.boolean().optional(),
});

// ---- courses
export const courseSchema = z.object({
  title: str(3, 150), description: optStr(4000), subject: objectId, level: z.enum(LEVELS), year: z.enum(ALL_YEARS).optional(),
  combination: optId, language: z.enum(LANGUAGES).optional(), objectives: strList.optional(), coverUrl: optUrl,
  status: z.enum(['draft', 'published', 'archived']).optional(), enrollment: z.enum(['open', 'approval']).optional(), school: optId,
  teacher: optId, // admin only: assign the course to a teacher
});
export const lessonSchema = z.object({
  title: str(2, 150), order: z.coerce.number().int().min(0).optional(), topic: optStr(150), objectives: strList.optional(),
  content: optStr(50000), videoUrl: optUrl, resources: z.array(objectId).max(30).optional(), isPublished: z.boolean().optional(),
});
export const enrollmentStatusSchema = z.object({ status: z.enum(['active', 'removed']) });

// ---- resources
export const resourceMetaSchema = z.object({
  title: str(3, 200), description: optStr(2000), type: z.enum(RESOURCE_TYPES), level: z.enum(LEVELS), year: z.enum(ALL_YEARS).optional().or(z.literal('').transform(() => undefined)),
  subject: objectId, topic: optStr(150), category: z.enum(CURRICULUM_CATEGORIES).optional(), language: z.enum(LANGUAGES).optional(), externalUrl: optUrl,
});
export const reviewSchema = z.object({ status: z.enum(['approved', 'rejected']), reviewNote: optStr(500) });

// ---- exams
export const examBase = z.object({
  kind: z.enum(['exam', 'exercise', 'quiz', 'assignment']).optional(),
  title: str(3, 200), instructions: optStr(4000), subject: objectId, level: z.enum(LEVELS), year: z.enum(ALL_YEARS).optional(),
  language: z.enum(LANGUAGES).optional(), course: optId, school: optId,
  durationMinutes: z.coerce.number().int().min(1).max(600), startDate: date, endDate: date,
  passingPercentage: z.coerce.number().min(0).max(100).optional(), maxAttempts: z.coerce.number().int().min(1).max(20).optional(),
  shuffleQuestions: z.boolean().optional(), resultsVisibility: z.enum(['immediate', 'after_close', 'manual']).optional(), showExplanations: z.boolean().optional(),
});
export const examSchema = examBase.refine((d) => d.endDate > d.startDate, { message: 'End date must be after start date', path: ['endDate'] });

export const questionSchema = z.object({
  type: z.enum(['mcq', 'true_false', 'written']), text: str(3, 4000),
  options: z.array(z.object({ text: str(1, 500) })).max(8).optional(),
  correctOption: z.coerce.number().int().min(0).optional(), correctBoolean: z.boolean().optional(),
  modelAnswer: optStr(4000), marks: z.coerce.number().min(0.5).max(100).default(1), topic: optStr(150), explanation: optStr(2000), order: z.coerce.number().int().min(0).optional(),
}).superRefine((q, ctx) => {
  if (q.type === 'mcq') {
    if (!q.options || q.options.length < 2) ctx.addIssue({ code: 'custom', path: ['options'], message: 'Multiple-choice questions need at least 2 options' });
    else if (q.correctOption === undefined || q.correctOption >= q.options.length) ctx.addIssue({ code: 'custom', path: ['correctOption'], message: 'Select the correct option' });
  }
  if (q.type === 'true_false' && q.correctBoolean === undefined) ctx.addIssue({ code: 'custom', path: ['correctBoolean'], message: 'Select true or false' });
});
export const answerSchema = z.object({
  question: objectId, selectedOption: z.coerce.number().int().min(0).max(20).optional(), booleanAnswer: z.boolean().optional(), text: z.string().max(8000).optional(),
});
export const saveAnswersSchema = z.object({ answers: z.array(answerSchema).max(300) });
export const reviewAttemptSchema = z.object({
  grades: z.array(z.object({ question: objectId, marks: z.coerce.number().min(0), feedback: optStr(1000) })).min(1),
});

// ---- scholarships
export const scholarshipSchema = z.object({
  title: str(3, 250), organization: str(2, 200), description: str(10, 6000), eligibility: optStr(4000),
  educationLevel: z.enum(['Secondary', 'Undergraduate', 'Masters', 'PhD', 'Vocational', 'Any']).optional(), country: optStr(100), isInternational: z.boolean().optional(),
  funding: optStr(1000), deadline: date.optional().or(z.literal('').transform(() => undefined)), requiredDocuments: strList.optional(), applicationUrl: url, sourceUrl: optUrl,
  verificationStatus: z.enum(['unverified', 'verified']).optional(), status: z.enum(['draft', 'pending', 'published', 'archived']).optional(),
});
export const trackSchema = z.object({ status: z.enum(SCHOLARSHIP_APP_STATUSES), notes: optStr(2000) });

// ---- planner
export const planBase = z.object({
  title: str(2, 150), type: z.enum(['daily', 'weekly', 'monthly']).optional(), startDate: date, endDate: date, subjects: z.array(objectId).optional(), goals: z.array(str(1, 300)).max(20).optional(),
});
export const planSchema = planBase.refine((d) => d.endDate >= d.startDate, { message: 'End date must not be before start date', path: ['endDate'] });
export const taskSchema = z.object({
  title: str(2, 200), description: optStr(1000), dueDate: date, plan: optId, subject: optId, durationMinutes: z.coerce.number().int().min(5).max(720).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(), status: z.enum(['pending', 'completed']).optional(), remind: z.boolean().optional(),
});

// ---- misc
export const bookmarkSchema = z.object({ targetType: z.enum(['resource', 'scholarship', 'course']), target: objectId });
export const announcementSchema = z.object({
  title: str(3, 200), body: str(3, 5000), audience: z.array(z.enum([...ALL_ROLES, 'all'])).min(1).optional(), school: optId, pinned: z.boolean().optional(), isPublished: z.boolean().optional(), expiresAt: date.optional().or(z.literal('').transform(() => undefined)),
});
export const messageSchema = z.object({ to: objectId, body: str(1, 2000), course: optId });
export const contactSchema = z.object({ name: str(2, 100), email: z.string().trim().email().max(200), subject: optStr(200), message: str(10, 4000) });
export const aiSchema = z.object({
  message: str(1, 2000), subject: optStr(100),
  history: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(4000) })).max(20).optional(),
});
export const settingsSchema = z.object({
  platformName: str(2, 60).optional(), registrationOpen: z.boolean().optional(), allowTeacherSelfRegistration: z.boolean().optional(),
  aiAssistantEnabled: z.boolean().optional(), teacherUploadsNeedApproval: z.boolean().optional(), maintenanceMode: z.boolean().optional(), supportEmail: z.string().trim().email().optional().or(z.literal('')),
});

// ---- super administrator
export const adminAccountSchema = z.object({
  name: str(2, 100), email: z.string().trim().toLowerCase().email().max(200), password,
  permissions: z.array(z.enum(PERMISSION_KEYS)).max(PERMISSION_KEYS.length).default([]),
});
export const adminAccountUpdateSchema = z.object({
  name: str(2, 100).optional(), isActive: z.boolean().optional(),
  permissions: z.array(z.enum(PERMISSION_KEYS)).max(PERMISSION_KEYS.length).optional(),
});
export const broadcastSchema = z.object({
  title: str(3, 200), body: str(3, 1000), link: z.string().trim().regex(/^\/(?!\/)/, 'Must be an internal path starting with /').max(200).optional().or(z.literal('').transform(() => undefined)),
  audience: z.array(z.enum([...ALL_ROLES, 'all'])).min(1),
});
