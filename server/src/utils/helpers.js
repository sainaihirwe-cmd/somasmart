import mongoose from 'mongoose';
import crypto from 'crypto';
import { ApiError } from './ApiError.js';

export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const ok = (res, data, meta, status = 200) => res.status(status).json({ success: true, data, ...(meta ? { meta } : {}) });
export const created = (res, data) => ok(res, data, undefined, 201);

export const isId = (v) => mongoose.isValidObjectId(v);
export function requireId(v, name = 'id') {
  if (!isId(v)) throw ApiError.badRequest(`Invalid ${name}`);
  return v;
}

export function parsePagination(query, { defaultLimit = 12, maxLimit = 100 } = {}) {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || defaultLimit, 1), maxLimit);
  return { page, limit, skip: (page - 1) * limit };
}

export function parseSort(sort, allowed, fallback = '-createdAt') {
  const s = typeof sort === 'string' ? sort : fallback;
  const field = s.replace(/^-/, '');
  return allowed.includes(field) ? s : fallback;
}

export async function paginate(Model, filter, query, { populate, sortAllowed = ['createdAt'], select, defaultSort = '-createdAt', defaultLimit } = {}) {
  const { page, limit, skip } = parsePagination(query, { defaultLimit });
  const sort = parseSort(query.sort, sortAllowed, defaultSort);
  let q = Model.find(filter).sort(sort).skip(skip).limit(limit);
  if (select) q = q.select(select);
  if (populate) q = q.populate(populate);
  const [items, total] = await Promise.all([q.lean(), Model.countDocuments(filter)]);
  return { items, meta: { page, limit, total, pages: Math.ceil(total / limit) || 1 } };
}

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Pick only whitelisted keys from an object (blocks mass-assignment / privilege escalation). */
export function pick(obj, keys) {
  const out = {};
  for (const k of keys) if (obj[k] !== undefined) out[k] = obj[k];
  return out;
}

export const randomToken = () => crypto.randomBytes(32).toString('hex');
export const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');
export const round = (n, d = 1) => Math.round((n + Number.EPSILON) * 10 ** d) / 10 ** d;
