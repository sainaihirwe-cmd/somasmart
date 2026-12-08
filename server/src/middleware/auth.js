import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/helpers.js';

export function signToken(user) {
  return jwt.sign({ sub: String(user._id), role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

export function cookieOptions() {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

export function setAuthCookie(res, user) {
  const token = signToken(user);
  res.cookie(env.cookieName, token, cookieOptions());
  return token;
}

export async function migrateLegacySuperAdminRole(user) {
  if (user.role !== 'super admin') return user;
  user.role = 'super_admin';
  await user.save();
  return user;
}

function extractToken(req) {
  const h = req.headers.authorization;
  if (h?.startsWith('Bearer ')) return h.slice(7);
  return req.cookies?.[env.cookieName];
}

async function resolveUser(req) {
  const token = extractToken(req);
  if (!token) return null;
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw ApiError.unauthorized('Session expired or invalid. Please log in again.');
  }
  const user = await User.findById(payload.sub);
  if (!user) throw ApiError.unauthorized('Account no longer exists');
  await migrateLegacySuperAdminRole(user);
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated. Contact support.');
  if (user.passwordChangedAt && payload.iat < Math.floor(user.passwordChangedAt.getTime() / 1000)) {
    throw ApiError.unauthorized('Password was changed. Please log in again.');
  }
  return user;
}

export const protect = asyncHandler(async (req, _res, next) => {
  const user = await resolveUser(req);
  if (!user) throw ApiError.unauthorized();
  req.user = user;
  next();
});

export const optionalAuth = asyncHandler(async (req, _res, next) => {
  try { req.user = await resolveUser(req); } catch { req.user = null; }
  next();
});

/** Role-based authorization. Always use after `protect`. */
export const authorize = (...roles) => (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  // the super administrator satisfies any check that admits administrators
  const role = req.user.role === 'super_admin' && roles.includes('admin') ? 'admin' : req.user.role;
  if (!roles.includes(role)) return next(ApiError.forbidden());
  next();
};

export const hasPermission = (user, permission) =>
  user.role === 'super_admin' || (user.role === 'admin' && (user.permissions || []).includes(permission));

/**
 * Permission-based access control.  access('resources.moderate', 'content_manager')
 *  - super_admin: always allowed
 *  - admin: only with the named permission (granted individually by the super administrator)
 *  - any role listed in `otherRoles` (e.g. teacher, content_manager): allowed by role
 */
export const access = (permission, ...otherRoles) => (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (otherRoles.includes(req.user.role) || hasPermission(req.user, permission)) return next();
  next(ApiError.forbidden(`This action requires the "${permission}" permission`));
};

/** Only the super administrator. */
export const superOnly = (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (req.user.role !== 'super_admin') return next(ApiError.forbidden('Only the Super Administrator can do this'));
  next();
};
