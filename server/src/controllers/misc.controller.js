import { Setting } from '../models/index.js';
import { asyncHandler, ok } from '../utils/helpers.js';
import { getSettings } from '../services/settings.js';
import { askAssistant, aiConfigured, checkAndCountUsage } from '../services/ai.js';
import { ApiError } from '../utils/ApiError.js';
import { storageProvider } from '../services/storage.js';
import { emailConfigured } from '../services/email.js';
import { LEVELS, YEARS, LANGUAGES, RESOURCE_TYPES, CURRICULUM_CATEGORIES, SCHOLARSHIP_APP_STATUSES } from '../config/constants.js';
import { env } from '../config/env.js';
import { PROTECTED_SETTINGS } from '../config/constants.js';
import { audit, diff } from '../services/audit.js';

export const publicSettings = asyncHandler(async (_req, res) => {
  const s = await getSettings();
  ok(res, {
    platformName: s.platformName, registrationOpen: s.registrationOpen, maintenanceMode: s.maintenanceMode, supportEmail: s.supportEmail,
    aiAvailable: s.aiAssistantEnabled && aiConfigured(),
    config: { levels: LEVELS, years: YEARS, languages: LANGUAGES, resourceTypes: RESOURCE_TYPES, categories: CURRICULUM_CATEGORIES, scholarshipStatuses: SCHOLARSHIP_APP_STATUSES, maxUploadMb: env.maxUploadMb },
  });
});

export const adminSettings = asyncHandler(async (_req, res) => {
  const s = await getSettings();
  ok(res, { settings: s, services: { storage: storageProvider(), email: emailConfigured(), ai: aiConfigured() } });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const s = await getSettings();
  const before = s.toObject();
  const changed = Object.keys(req.body).filter((k) => String(req.body[k]) !== String(before[k]));
  const protectedChange = changed.filter((k) => PROTECTED_SETTINGS.includes(k));
  if (protectedChange.length && req.user.role !== 'super_admin') {
    throw ApiError.forbidden(`Only the Super Administrator can change: ${protectedChange.join(', ')}`);
  }
  Object.assign(s, req.body);
  await s.save();
  if (changed.length) await audit(req, { action: 'settings.update', targetType: 'Setting', targetId: s._id, summary: `Changed settings: ${changed.join(', ')}`, changes: diff(before, s.toObject(), changed) });
  ok(res, { settings: s });
});

export const aiStatus = asyncHandler(async (_req, res) => {
  const s = await getSettings();
  ok(res, { enabled: s.aiAssistantEnabled && aiConfigured(), dailyLimit: env.ai.dailyLimit });
});

export const aiChat = asyncHandler(async (req, res) => {
  const s = await getSettings();
  if (!s.aiAssistantEnabled || !aiConfigured()) throw new ApiError(503, 'The AI learning assistant is not available right now. All other features continue to work.');
  const usage = await checkAndCountUsage(req.user._id);
  const reply = await askAssistant({ message: req.body.message, history: req.body.history, context: [req.user.level && `Student level: ${req.user.level}${req.user.year ? ' ' + req.user.year : ''}`, req.body.subject && `Subject: ${req.body.subject}`].filter(Boolean).join('. ') });
  ok(res, { reply, usage, disclaimer: 'AI answers can contain mistakes. Check important facts with your teacher or textbook.' });
});

export { Setting };
