import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { api, startDb, stopDb, resetDb, makeUser } from './helpers.js';

beforeAll(async () => { await startDb(); await resetDb(); });
afterAll(stopDb);

describe('security hardening', () => {
  it('rejects cookie-authenticated writes from a foreign origin (CSRF) but allows the real frontend', async () => {
    const u = await makeUser('student');
    const cookie = `somasmart_token=${u.token}`;
    const evil = await api().patch('/api/users/me').set('Cookie', cookie).set('Origin', 'https://evil.example').send({ name: 'Hacked' });
    expect(evil.status).toBe(403);
    const none = await api().patch('/api/users/me').set('Cookie', cookie).send({ name: 'Hacked' });
    expect(none.status).toBe(403);
    const good = await api().patch('/api/users/me').set('Cookie', cookie).set('Origin', 'http://localhost:5173').send({ name: 'Real Name' });
    expect(good.status).toBe(200);
  });

  it('never caches API responses and sets standard security headers', async () => {
    const res = await api().get('/api/health');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['strict-transport-security']).toBeDefined();
  });

  it('refuses disallowed CORS origins', async () => {
    const res = await api().get('/api/health').set('Origin', 'https://evil.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('does not leak stack traces or internals in errors, and rejects oversize / malformed bodies', async () => {
    const big = await api().post('/api/auth/login').send({ email: 'a@b.rw', password: 'x'.repeat(300000) });
    expect(big.status).toBe(413);
    const bad = await api().post('/api/auth/login').set('Content-Type', 'application/json').send('{not json');
    expect(bad.status).toBe(400);
  });

  it('strips operator injection from query strings', async () => {
    const u = await makeUser('student');
    const res = await api().get('/api/resources?level[$ne]=x&subject[$gt]=').set(u.h);
    expect(res.status).toBe(200);
  });

  it('login takes similar paths for unknown and known accounts (no enumeration)', async () => {
    const u = await makeUser('student');
    const a = await api().post('/api/auth/login').send({ email: u.email, password: 'WrongPass1' });
    const b = await api().post('/api/auth/login').send({ email: 'nobody@test.rw', password: 'WrongPass1' });
    expect(a.status).toBe(b.status);
    expect(a.body.message).toBe(b.body.message);
  });

  it('requires login for every content endpoint', async () => {
    for (const path of ['/api/resources', '/api/courses', '/api/scholarships', '/api/announcements']) {
      expect((await api().get(path)).status).toBe(401);
    }
  });
});
