import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { api, startDb, stopDb, resetDb, makeUser, User } from './helpers.js';

vi.mock('../src/services/email.js', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, sendVerificationEmail: vi.fn(actual.sendVerificationEmail) };
});

import { outbox, sendVerificationEmail } from '../src/services/email.js';

beforeAll(startDb);
afterAll(stopDb);

const valid = { name: 'Alice Uwase', email: 'alice@example.com', password: 'Secret123', role: 'student' };

describe('authentication', () => {
  it('registers a student, hashes the password and never returns it', async () => {
    await resetDb();
    const res = await api().post('/api/auth/register').send(valid);
    expect(res.status).toBe(201);
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
    const stored = await User.findOne({ email: valid.email }).select('+password');
    expect(stored.password).not.toBe(valid.password);
    expect(stored.password).toMatch(/^\$2[aby]\$/); // bcrypt
  });

  it('rejects duplicate email, weak password, and invalid email', async () => {
    expect((await api().post('/api/auth/register').send(valid)).status).toBe(409);
    expect((await api().post('/api/auth/register').send({ ...valid, email: 'b@example.com', password: 'short' })).status).toBe(400);
    expect((await api().post('/api/auth/register').send({ ...valid, email: 'nope' })).status).toBe(400);
  });

  it('does not allow self-registration as admin or content_manager (privilege escalation)', async () => {
    for (const role of ['admin', 'content_manager', 'teacher', 'school']) {
      const res = await api().post('/api/auth/register').send({ ...valid, email: `${role}@example.com`, role });
      expect(res.status).toBe(400);
    }
    expect(await User.countDocuments({ role: 'admin' })).toBe(0);
  });

  it('ignores mass-assigned fields such as isActive/emailVerified', async () => {
    const res = await api().post('/api/auth/register').send({ ...valid, email: 'mass@example.com', emailVerified: true, isActive: false });
    expect(res.status).toBe(201);
    expect(res.body.data.user.emailVerified).toBe(false);
    expect(res.body.data.user.isActive).toBe(true);
  });

  it('logs in with correct credentials and rejects wrong ones with a generic message', async () => {
    const ok = await api().post('/api/auth/login').send({ email: valid.email, password: valid.password });
    expect(ok.status).toBe(200);
    const bad = await api().post('/api/auth/login').send({ email: valid.email, password: 'Wrong123' });
    const unknown = await api().post('/api/auth/login').send({ email: 'ghost@example.com', password: 'Wrong123' });
    expect(bad.status).toBe(401);
    expect(bad.body.message).toBe(unknown.body.message);
  });

  it('locks the account after repeated failures', async () => {
    await api().post('/api/auth/register').send({ ...valid, email: 'lock@example.com' });
    for (let i = 0; i < 5; i++) await api().post('/api/auth/login').send({ email: 'lock@example.com', password: 'Bad12345' });
    const res = await api().post('/api/auth/login').send({ email: 'lock@example.com', password: valid.password });
    expect(res.status).toBe(429);
  });

  it('protects /me and accepts a valid token', async () => {
    expect((await api().get('/api/auth/me')).status).toBe(401);
    expect((await api().get('/api/auth/me').set('Authorization', 'Bearer garbage')).status).toBe(401);
    const { h, user } = await makeUser('student');
    const res = await api().get('/api/auth/me').set(h);
    expect(res.body.data.user.email).toBe(user.email);
  });

  it('blocks deactivated accounts', async () => {
    const { h, user } = await makeUser('student');
    await User.updateOne({ _id: user._id }, { isActive: false });
    expect((await api().get('/api/auth/me').set(h)).status).toBe(403);
  });

  it('runs the password reset flow with a single-use token', async () => {
    outbox.length = 0;
    const { email } = await makeUser('student');
    const res = await api().post('/api/auth/forgot-password').send({ email });
    expect(res.status).toBe(200);
    // same response for unknown accounts (no enumeration)
    expect((await api().post('/api/auth/forgot-password').send({ email: 'nobody@example.com' })).body.message).toBe(res.body.message);
    const token = outbox.at(-1).text.match(/reset-password\/([a-f0-9]+)/)[1];
    expect((await api().post(`/api/auth/reset-password/${token}`).send({ password: 'NewPass123' })).status).toBe(200);
    expect((await api().post(`/api/auth/reset-password/${token}`).send({ password: 'Another123' })).status).toBe(400);
    expect((await api().post('/api/auth/login').send({ email, password: 'NewPass123' })).status).toBe(200);
  });

  it('verifies email with the emailed token', async () => {
    outbox.length = 0;
    await api().post('/api/auth/register').send({ ...valid, email: 'verify@example.com' });
    const token = outbox.at(-1).text.match(/verify-email\/([a-f0-9]+)/)[1];
    expect((await api().get(`/api/auth/verify-email/${token}`)).status).toBe(200);
    expect((await User.findOne({ email: 'verify@example.com' })).emailVerified).toBe(true);
  });

  it('reports when a verification email cannot be delivered', async () => {
    const { h } = await makeUser('student', { emailVerified: false });
    sendVerificationEmail.mockResolvedValueOnce(false);
    const res = await api().post('/api/auth/resend-verification').set(h);
    expect(res.status).toBe(503);
    expect(res.body.message).toMatch(/verification email could not be sent/i);
  });

  it('invalidates old tokens after a password change', async () => {
    const { h } = await makeUser('student');
    await new Promise((r) => setTimeout(r, 1100)); // JWT iat has 1-second resolution
    const res = await api().post('/api/auth/change-password').set(h).send({ currentPassword: 'Passw0rd!x', newPassword: 'Brandnew123' });
    expect(res.status).toBe(200);
    await new Promise((r) => setTimeout(r, 1100));
    expect((await api().get('/api/auth/me').set(h)).status).toBe(401);
  });

  it('rejects NoSQL operator injection in login', async () => {
    const res = await api().post('/api/auth/login').send({ email: { $ne: '' }, password: { $ne: '' } });
    expect(res.status).toBe(400);
  });
});
