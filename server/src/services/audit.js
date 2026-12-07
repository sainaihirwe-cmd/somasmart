import { AuditLog } from '../models/index.js';
import { logger } from '../utils/logger.js';

const SENSITIVE = /password|token|secret|hash/i;
const scrub = (o) => (o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).filter(([k]) => !SENSITIVE.test(k))) : o);

/** Compute { field: { from, to } } for the fields that actually changed. */
export function diff(before, after, fields) {
  const out = {};
  for (const f of fields) {
    const a = before?.[f]; const b = after?.[f];
    if (JSON.stringify(a) !== JSON.stringify(b)) out[f] = { from: a, to: b };
  }
  return out;
}

/** Record an administrative action. Never throws: auditing must not break the request, but failures are logged loudly. */
export async function audit(req, { action, targetType, targetId, summary, changes }) {
  try {
    await AuditLog.create({
      actor: req.user._id, actorName: req.user.name, actorRole: req.user.role, action, targetType, targetId,
      summary: summary?.slice(0, 500), changes: scrub(changes), ip: req.ip,
    });
  } catch (e) {
    logger.error('AUDIT LOG FAILURE', action, e.message);
  }
}
