/**
 * One-time, secure bootstrap of the Super Administrator. There are NO default credentials anywhere in the project.
 *
 *   SUPERADMIN_EMAIL=you@org.rw SUPERADMIN_PASSWORD='Strong-Passw0rd' SUPERADMIN_NAME='Your Name' npm run create-admin
 *
 * Safety rules:
 *  - refuses to run if a Super Administrator already exists (use --force only to deliberately add another one);
 *  - the password comes from the environment (never CLI args / shell history of a literal), and must be strong;
 *  - an existing normal account is never silently promoted unless --promote is passed.
 * Super Administrators can never be created or modified through the web API.
 * Legacy variables ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME are still accepted.
 */
import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import { User, AuditLog } from './models/index.js';
import { password as passwordSchema } from './validators/index.js';

const email = (process.env.SUPERADMIN_EMAIL || process.env.ADMIN_EMAIL || '').trim().toLowerCase();
const pwd = process.env.SUPERADMIN_PASSWORD || process.env.ADMIN_PASSWORD || '';
const name = process.env.SUPERADMIN_NAME || process.env.ADMIN_NAME || 'Super Administrator';
const force = process.argv.includes('--force');
const promote = process.argv.includes('--promote');

if (!email || !pwd) { console.error('Set SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD environment variables.'); process.exit(1); }
const check = passwordSchema.safeParse(pwd);
if (!check.success || pwd.length < 12) { console.error('Weak password: use at least 12 characters including a letter and a number.'); process.exit(1); }

await connectDB();
try {
  if (!force && (await User.exists({ role: 'super_admin' }))) {
    console.error('A Super Administrator already exists. Refusing to create another (re-run with --force if you really intend to).');
    process.exitCode = 1;
  } else {
    let user = await User.findOne({ email }).select('+password');
    if (user && !promote) {
      console.error(`An account with ${email} already exists. Re-run with --promote to elevate it (its password will be replaced).`);
      process.exitCode = 1;
    } else {
      if (user) { Object.assign(user, { role: 'super_admin', isActive: true, emailVerified: true, password: pwd, permissions: [] }); await user.save(); }
      else user = await User.create({ name, email, password: pwd, role: 'super_admin', emailVerified: true });
      await AuditLog.create({ actor: user._id, actorName: user.name, actorRole: 'super_admin', action: 'superadmin.bootstrap', targetType: 'User', targetId: user._id, summary: `Super Administrator ${user.email} created via CLI` });
      console.log(`Super Administrator ready: ${email}`);
    }
  }
} finally {
  await mongoose.disconnect();
}
