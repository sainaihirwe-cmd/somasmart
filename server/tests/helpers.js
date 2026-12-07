import { PERMISSION_KEYS } from '../src/config/constants.js';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret';
process.env.ENABLE_JOBS = 'false';
process.env.UPLOAD_DIR = 'uploads-test';

const { createApp } = await import('../src/app.js');
const { connectDB } = await import('../src/config/db.js');
const models = await import('../src/models/index.js');
export const { User, Subject } = models;
export { models };

let mongod;
export const app = createApp();
export const api = () => request(app);

export async function startDb() {
  mongod = await MongoMemoryServer.create();
  await connectDB(mongod.getUri());
}
export async function stopDb() {
  await mongoose.disconnect();
  await mongod?.stop();
}
export async function resetDb() {
  const cols = await mongoose.connection.db.collections();
  await Promise.all(cols.map((c) => c.deleteMany({})));
}

let n = 0;
/** Create a user straight in the DB (any role) and log in through the API. Returns { user, token, auth() } */
export async function makeUser(role = 'student', extra = {}) {
  n += 1;
  const email = `${role}${n}-${Date.now()}@test.rw`;
  const perms = role === 'admin' ? { permissions: PERMISSION_KEYS } : {};
  const user = await User.create({ name: `Test ${role} ${n}`, email, password: 'Passw0rd!x', role, emailVerified: true, ...perms, ...extra });
  const res = await api().post('/api/auth/login').send({ email, password: 'Passw0rd!x' });
  if (res.status !== 200) throw new Error('login failed in helper: ' + JSON.stringify(res.body));
  const token = res.body.data.token;
  return { user, token, email, h: { Authorization: `Bearer ${token}` } };
}

export async function makeSubject(name = 'Mathematics', levels = ['O-Level', 'A-Level']) {
  return Subject.create({ name: `${name}-${++n}`, levels });
}

export const future = (ms) => new Date(Date.now() + ms).toISOString();

/** Courses are created and assigned by an administrator; returns the created course. */
export async function makeCourse(teacher, body) {
  const admin = await makeUser('admin');
  const res = await api().post('/api/courses').set(admin.h).send({ ...body, teacher: String(teacher.user._id) });
  if (res.status !== 201) throw new Error('course create failed: ' + JSON.stringify(res.body));
  return res.body.data.course;
}
