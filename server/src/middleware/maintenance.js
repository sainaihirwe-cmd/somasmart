import { getSettings } from '../services/settings.js';
import { optionalAuth } from './auth.js';
import { isAdmin } from '../config/constants.js';
import { asyncHandler } from '../utils/helpers.js';

// Paths that must keep working so the banner, login and admin sign-in still function.
const ALWAYS_ALLOWED = new Set(['/health', '/public/settings', '/auth/login', '/auth/logout', '/auth/me']);

/** When maintenance mode is on, only administrators may use the API (503 for everyone else). */
export const maintenanceGuard = asyncHandler(async (req, res, next) => {
  if (ALWAYS_ALLOWED.has(req.path)) return next();
  const s = await getSettings();
  if (!s.maintenanceMode) return next();
  await new Promise((resolve) => optionalAuth(req, res, resolve));
  if (isAdmin(req.user)) return next();
  res.status(503).set('Retry-After', '300').json({ success: false, message: 'The platform is undergoing maintenance. Please try again shortly.' });
});
