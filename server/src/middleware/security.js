import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

/** Remove Mongo operator injection ($where, $ne ...) and dotted keys from user input. */
function clean(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  for (const key of Object.keys(obj)) {
    if (key.startsWith('$') || key.includes('.')) { delete obj[key]; continue; }
    const before = obj[key] && typeof obj[key] === 'object' ? Object.keys(obj[key]).length : -1;
    clean(obj[key]);
    // an object that only contained operators is now empty: drop it entirely
    if (before > 0 && !Array.isArray(obj[key]) && Object.keys(obj[key]).length === 0) delete obj[key];
  }
  return obj;
}
export function sanitize(req, _res, next) {
  clean(req.body); clean(req.query); clean(req.params);
  next();
}

const make = (windowMs, limit, message) =>
  rateLimit({ windowMs, limit: env.isTest ? 100000 : limit, standardHeaders: true, legacyHeaders: false, message: { success: false, message } });

export const apiLimiter = make(15 * 60 * 1000, env.isProd ? 600 : 6000, 'Too many requests, please try again later.');
export const authLimiter = make(15 * 60 * 1000, 30, 'Too many authentication attempts, please try again in 15 minutes.');
export const aiLimiter = make(60 * 1000, 10, 'Slow down a little — too many assistant requests.');
export const contactLimiter = make(60 * 60 * 1000, 10, 'Too many messages sent. Please try later.');
export const messageLimiter = make(60 * 1000, 20, 'You are sending messages too quickly.');

/**
 * CSRF defence for cookie-authenticated requests. State-changing requests that carry the session cookie (and no
 * explicit Authorization header) must come from an allowed frontend origin. Combined with SameSite cookies this
 * blocks cross-site form posts / fetches. Non-browser API clients should use the Bearer token instead.
 */
export function originGuard(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.headers.authorization?.startsWith('Bearer ') || !req.cookies?.[env.cookieName]) return next();
  let origin = req.headers.origin;
  if (!origin && req.headers.referer) { try { origin = new URL(req.headers.referer).origin; } catch { /* ignore */ } }
  // Same-origin requests (the API also serves the built frontend) are always fine.
  let sameOrigin = false;
  try { sameOrigin = !!origin && new URL(origin).host === (req.headers['x-forwarded-host'] || req.headers.host); } catch { /* ignore */ }
  if (!origin || (!sameOrigin && !env.clientUrls.includes(origin))) return res.status(403).json({ success: false, message: 'Request origin not allowed' });
  next();
}

/** API responses contain personal data: never let browsers or proxies cache them. */
export function noStore(_req, res, next) {
  res.setHeader('Cache-Control', 'no-store');
  next();
}
