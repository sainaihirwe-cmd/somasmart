import { Notification, User } from '../models/index.js';
import { sendEmail } from './email.js';
import { env } from '../config/env.js';

const PREF_BY_TYPE = { exam: 'exams', scholarship: 'scholarships', study: 'studyReminders', announcement: 'announcements' };

/**
 * Create in-app notifications (and optional email) for one or many users, honouring each user's preferences.
 * Pass dedupeKey to make reminders idempotent (unique per user).
 */
export async function notify(userIds, { type = 'system', title, body, link, dedupeKey }) {
  const ids = [...new Set((Array.isArray(userIds) ? userIds : [userIds]).filter(Boolean).map(String))];
  if (!ids.length) return 0;
  const users = await User.find({ _id: { $in: ids }, isActive: true }).select('email name notificationPrefs').lean();
  const docs = [];
  const emails = [];
  for (const u of users) {
    const prefs = u.notificationPrefs || {};
    const cat = PREF_BY_TYPE[type];
    if (prefs.inApp === false || (cat && prefs[cat] === false)) continue;
    docs.push({ user: u._id, type, title, body, link, ...(dedupeKey ? { dedupeKey } : {}) });
    if (prefs.email) emails.push(u);
  }
  let inserted = 0;
  if (docs.length) {
    try {
      const res = await Notification.insertMany(docs, { ordered: false });
      inserted = res.length;
    } catch (e) {
      // duplicate (already reminded) errors are expected with dedupeKey
      inserted = e.insertedDocs?.length ?? 0;
      if (e.code !== 11000 && !e.writeErrors) throw e;
    }
  }
  if (emails.length && inserted) {
    const url = link ? `${env.clientUrls[0]}${link}` : env.clientUrls[0];
    for (const u of emails) {
      sendEmail({ to: u.email, subject: title, html: `<p>${body || ''}</p><p><a href="${url}">Open SomaSmart</a></p>`, text: `${title}\n${body || ''}\n${url}` });
    }
  }
  return inserted;
}
