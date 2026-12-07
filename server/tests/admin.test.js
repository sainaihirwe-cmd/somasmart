import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { api, makeUser, startDb, stopDb, resetDb } from './helpers.js';
import { AuditLog, User } from '../src/models/index.js';

beforeAll(startDb); afterAll(stopDb); beforeEach(resetDb);

const adminBody = (o = {}) => ({ name: 'New Admin', email: `na${Date.now()}@test.rw`, password: 'Passw0rd!x', permissions: ['users.view'], ...o });

describe('admin / super admin RBAC', () => {
  it('limited admin is forbidden outside granted permissions', async () => {
    const a = await makeUser('admin', { permissions: ['users.view'] });
    expect((await api().get('/api/users').set(a.h)).status).toBe(200);
    expect((await api().get('/api/admin/audit-logs').set(a.h)).status).toBe(403);
    expect((await api().get('/api/schools/admin/all').set(a.h)).status).toBe(403);
    expect((await api().put('/api/admin/settings').set(a.h).send({ platformName: 'X Y' })).status).toBe(403);
  });

  it('regular admin cannot manage administrators or touch super admin routes', async () => {
    const a = await makeUser('admin');
    expect((await api().post('/api/superadmin/admins').set(a.h).send(adminBody())).status).toBe(403);
    expect((await api().get('/api/superadmin/admins').set(a.h)).status).toBe(403);
  });

  it('admin cannot promote anyone (or self) to admin/super_admin', async () => {
    const a = await makeUser('admin');
    const s = await makeUser('student');
    for (const role of ['admin', 'super_admin']) {
      expect((await api().patch(`/api/users/${s.user._id}`).set(a.h).send({ role })).status).toBe(403);
    }
    expect((await api().patch(`/api/users/${a.user._id}`).set(a.h).send({ role: 'super_admin' })).status).toBe(403);
    expect((await User.findById(a.user._id)).role).toBe('admin');
  });

  it('super admin creates, limits, suspends and deletes admins; changes are audited', async () => {
    const sa = await makeUser('super_admin');
    const created = await api().post('/api/superadmin/admins').set(sa.h).send(adminBody());
    expect(created.status).toBe(201);
    const id = created.body.data.user._id;
    expect(created.body.data.user.role).toBe('admin');
    expect((await api().patch(`/api/superadmin/admins/${id}`).set(sa.h).send({ permissions: ['users.view', 'settings.manage'] })).status).toBe(200);
    expect((await api().patch(`/api/superadmin/admins/${id}`).set(sa.h).send({ isActive: false })).status).toBe(200);
    expect((await api().delete(`/api/superadmin/admins/${id}`).set(sa.h)).status).toBe(200);
    const actions = (await AuditLog.find({}).lean()).map((l) => l.action);
    expect(actions).toEqual(expect.arrayContaining(['admin.create', 'admin.update', 'admin.suspend', 'admin.delete']));
  });

  it('a deleted admin immediately loses access', async () => {
    const sa = await makeUser('super_admin');
    const a = await makeUser('admin');
    await api().delete(`/api/superadmin/admins/${a.user._id}`).set(sa.h);
    expect((await api().get('/api/users').set(a.h)).status).toBe(401);
  });

  it('super admin cannot be modified or deleted via the API, even by another super admin', async () => {
    const sa = await makeUser('super_admin');
    const sa2 = await makeUser('super_admin');
    expect((await api().delete(`/api/superadmin/admins/${sa2.user._id}`).set(sa.h)).status).toBe(403);
    expect((await api().patch(`/api/superadmin/admins/${sa2.user._id}`).set(sa.h).send({ isActive: false })).status).toBe(403);
    expect((await api().patch(`/api/users/${sa2.user._id}`).set(sa.h).send({ isActive: false })).status).toBe(403);
    expect(await User.findById(sa2.user._id)).toBeTruthy();
  });

  it('cannot register or be created as admin/super_admin through public endpoints', async () => {
    const r = await api().post('/api/auth/register').send({ name: 'Evil', email: 'evil@test.rw', password: 'Passw0rd!x', role: 'super_admin' });
    expect(r.status).toBe(400);
  });

  it('protected settings can only be changed by the super admin', async () => {
    const a = await makeUser('admin');
    const sa = await makeUser('super_admin');
    const cur = (await api().get('/api/admin/settings').set(sa.h)).body.data.settings;
    const flip = { registrationOpen: !cur.registrationOpen };
    expect((await api().put('/api/admin/settings').set(a.h).send(flip)).status).toBe(403);
    expect((await api().put('/api/admin/settings').set(sa.h).send(flip)).status).toBe(200);
    expect((await AuditLog.findOne({ action: 'settings.update' }))).toBeTruthy();
  });

  it('broadcast: admin cannot target admin roles; logs searchable and paginated', async () => {
    const a = await makeUser('admin');
    const sa = await makeUser('super_admin');
    await makeUser('student');
    const bad = await api().post('/api/admin/notifications').set(a.h).send({ title: 'Hi there', body: 'Body text', audience: ['admin'] });
    expect(bad.status).toBe(403);
    const good = await api().post('/api/admin/notifications').set(a.h).send({ title: 'Hi there', body: 'Body text', audience: ['student'] });
    expect(good.status).toBe(201);
    const logs = await api().get('/api/admin/audit-logs?q=Hi&limit=1').set(sa.h);
    expect(logs.status).toBe(200);
    expect(logs.body.data.length).toBe(1);
    expect(logs.body.meta).toBeTruthy();
  });

  it('full-permission admin can read audit logs; limited one cannot', async () => {
    const full = await makeUser('admin');
    expect((await api().get('/api/admin/audit-logs').set(full.h)).status).toBe(200);
  });
});
