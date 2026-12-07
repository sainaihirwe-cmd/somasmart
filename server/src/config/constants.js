export const ROLES = { STUDENT: 'student', TEACHER: 'teacher', SCHOOL: 'school', ADMIN: 'admin', CONTENT_MANAGER: 'content_manager', SUPER_ADMIN: 'super_admin' };
export const ALL_ROLES = Object.values(ROLES);
// Roles a person may pick when self-registering. Admin / content_manager are assigned by an administrator only.
export const SELF_REGISTER_ROLES = [ROLES.STUDENT];
export const STAFF_ROLES = [ROLES.ADMIN, ROLES.SUPER_ADMIN, ROLES.CONTENT_MANAGER];
export const ADMIN_ROLES = [ROLES.ADMIN, ROLES.SUPER_ADMIN];
/** True for both administrators and the super administrator. */
export const isAdmin = (u) => !!u && ADMIN_ROLES.includes(u.role);
/** Roles an ordinary administrator may create / assign. Admin and super_admin are reserved for the super administrator. */
export const ADMIN_MANAGEABLE_ROLES = ['student', 'teacher', 'school', 'content_manager'];

/**
 * Fine-grained permissions for the `admin` role (the super administrator implicitly has all of them).
 * Enforced on the backend by the `access()` middleware — hiding menu items in the UI is only cosmetic.
 */
export const PERMISSIONS = {
  'users.view': 'View user accounts',
  'users.manage': 'Create, edit, activate/deactivate non-admin users',
  'schools.manage': 'Review and verify schools',
  'courses.manage': 'Manage all courses',
  'subjects.manage': 'Manage subjects, levels and combinations',
  'resources.moderate': 'Approve / reject learning resources',
  'exams.manage': 'Manage all examinations',
  'scholarships.manage': 'Create, verify and publish scholarships',
  'announcements.manage': 'Manage announcements',
  'notifications.manage': 'Send platform notifications',
  'analytics.view': 'View platform analytics and reports',
  'messages.moderate': 'Handle contact messages and reported messages',
  'logs.view': 'View the activity log',
  'settings.manage': 'Edit non-protected platform settings',
};
export const PERMISSION_KEYS = Object.keys(PERMISSIONS);
/** Settings that only the super administrator may change. */
export const PROTECTED_SETTINGS = ['registrationOpen', 'allowTeacherSelfRegistration', 'aiAssistantEnabled', 'maintenanceMode'];

export const LEVELS = ['O-Level', 'A-Level'];
// Rwandan secondary school: O-Level = S1-S3, A-Level = S4-S6 (configurable via Subject.levels / Settings)
export const YEARS = { 'O-Level': ['S1', 'S2', 'S3'], 'A-Level': ['S4', 'S5', 'S6'] };
export const ALL_YEARS = Object.values(YEARS).flat();
export const LANGUAGES = ['en', 'rw', 'fr'];
export const RESOURCE_TYPES = ['notes', 'document', 'presentation', 'video', 'past_paper', 'other'];
export const CURRICULUM_CATEGORIES = ['CBC', 'National Exam Prep', 'Revision', 'Reference', 'Other'];
export const QUESTION_TYPES = ['mcq', 'true_false', 'written'];
export const SCHOLARSHIP_APP_STATUSES = ['interested', 'preparing_documents', 'applied', 'accepted', 'rejected'];

export const ALLOWED_UPLOAD_MIME = {
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'image/png': 'png',
  'image/jpeg': 'jpg',
};
