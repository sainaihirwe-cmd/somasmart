import bcrypt from 'bcrypt';
import { User, Activity } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler, ok, created, randomToken, hashToken } from '../utils/helpers.js';
import { setAuthCookie, cookieOptions, migrateLegacySuperAdminRole } from '../middleware/auth.js';
import { env } from '../config/env.js';
import { sendResetEmail } from '../services/email.js';
import { getSettings } from '../services/settings.js';
import { notify } from '../services/notify.js';
import { YEARS } from '../config/constants.js';

const DUMMY_HASH = bcrypt.hashSync('timing-equaliser', 12);
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;

export const register = asyncHandler(async (req, res) => {
  const settings = await getSettings();
  if (!settings.registrationOpen) throw ApiError.forbidden('Registration is currently closed');
  if (req.body.level && req.body.year && !YEARS[req.body.level].includes(req.body.year)) throw ApiError.badRequest(`Year ${req.body.year} does not belong to ${req.body.level}`);
  if (await User.exists({ email: req.body.email })) throw ApiError.conflict('An account with this email already exists');

  const user = await User.create(req.body);
  notify(user._id, { type: 'account', title: 'Welcome to SomaSmart!', body: 'Complete your profile to get personalised recommendations.', link: '/app/profile' });
  created(res, { user });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password +failedLogins +lockUntil');
  const invalid = ApiError.unauthorized('Invalid email or password');
  if (!user) { await bcrypt.compare(password, DUMMY_HASH); throw invalid; } // equalise timing: no account enumeration
  if (user.lockUntil && user.lockUntil > new Date()) throw new ApiError(429, 'Too many failed attempts. Try again in a few minutes.');
  if (!(await user.comparePassword(password))) {
    user.failedLogins = (user.failedLogins || 0) + 1;
    if (user.failedLogins >= MAX_FAILS) { user.lockUntil = new Date(Date.now() + LOCK_MS); user.failedLogins = 0; }
    await user.save({ validateBeforeSave: false });
    throw invalid;
  }
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated. Contact support.');
  await migrateLegacySuperAdminRole(user);
  user.failedLogins = 0; user.lockUntil = undefined; user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });
  Activity.create({ user: user._id, action: 'login', label: 'Logged in' }).catch(() => {});
  const token = setAuthCookie(res, user);
  // The token is only echoed outside production (tests / API tooling). Browsers use the httpOnly cookie, which scripts cannot read.
  ok(res, env.isProd ? { user } : { user, token });
});

export const logout = (_req, res) => {
  const { maxAge, ...opts } = cookieOptions();
  res.clearCookie(env.cookieName, opts);
  ok(res, { message: 'Logged out' });
};

export const me = asyncHandler(async (req, res) => ok(res, { user: req.user }));

export const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (user && user.isActive) {
    const token = randomToken();
    user.resetToken = hashToken(token); user.resetExpires = new Date(Date.now() + 3600 * 1000);
    await user.save({ validateBeforeSave: false });
    await sendResetEmail(user, token);
  }
  // identical response whether or not the account exists (prevents account enumeration)
  ok(res, { message: 'If an account exists for that email, a reset link has been sent.' });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ resetToken: hashToken(req.params.token), resetExpires: { $gt: new Date() } }).select('+resetToken +resetExpires');
  if (!user) throw ApiError.badRequest('Reset link is invalid or has expired');
  user.password = req.body.password; user.resetToken = undefined; user.resetExpires = undefined;
  await user.save();
  ok(res, { message: 'Password updated. You can now log in.' });
});

export const changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(req.body.currentPassword))) throw ApiError.badRequest('Current password is incorrect');
  user.password = req.body.newPassword;
  await user.save();
  setAuthCookie(res, user);
  ok(res, { message: 'Password changed' });
});
