# SomaSmart — Rwanda Digital Education & Student Success Platform

> **Learn. Practice. Improve. Succeed.**

SomaSmart is a web-only platform (React + Node/Express + MongoDB) that gives Rwandan students access to learning resources, courses, online examinations, verified-status scholarship information, a study planner and private performance analytics — and gives teachers, schools, content managers and administrators the tools to run it.

## Problem statement
Students across Rwanda face uneven access to quality revision material, limited practice for national examinations, scattered scholarship information, and little structured feedback on their progress. Teachers and schools lack a single place to publish materials, run assessments and see performance.

## Features
| Area | What it does |
|---|---|
| Roles | Student, Teacher, School, Administrator, Content Manager — enforced on the server (RBAC), with separate dashboards |
| Auth | Register/login/logout, bcrypt (cost 12), JWT in an httpOnly cookie (or Bearer), email verification, password reset, lockout after repeated failures, rate limiting |
| Learning library | Search/filter by level, year, subject, topic, type, category, language; PDF/Word/PowerPoint/image upload (signature-checked, size-limited), video links, preview, download, bookmarks, recently viewed, approval workflow |
| Courses | O-Level & A-Level academic structure (subjects only apply to configured levels; A-Level combinations), courses, lessons, objectives, open/approval enrolment, lesson completion & progress |
| Exams | MCQ, true/false, written; scheduled windows, duration, passing mark, max attempts; **server-side deadline**, autosave, auto-grading, teacher review of written answers, results visibility policies (immediate / after close / manual), explanations, CSV export |
| Scholarships | Staff-managed listings with explicit verification status and official URL; students search, bookmark and track applications (Interested → Accepted/Rejected); deadline reminders. **No scholarships are pre-loaded or invented.** |
| Study planner | Plans, tasks, priorities, calendar, overdue tracking, consistency score, reminders |
| Analytics | Per-student (own data only), teacher (their students), school (active members), platform (admin); computed server-side from real attempts; CSV reports |
| AI assistant | Optional; backend-only API key; daily usage limits; platform works without it |
| Bilingual | English + Kinyarwanda, extensible (French scaffold) |
| Schools | School profile, admin verification, teacher invitations (accept/decline), student join approval, school reports & announcements |
| Notifications | In-app + optional email (Nodemailer), preferences, reminders job, announcements, teacher↔student messaging with abuse reporting |
| Admin | Permission-based modules (users, schools, courses, subjects, moderation, exams, scholarships, announcements, notifications centre, reports), append-only **activity log** (who/what/when + before/after), super-admin-only administrator management |

## Tech stack
React 18 · Vite · React Router · Tailwind CSS · Recharts · Lucide · Axios — Node 18+ · Express 4 · Mongoose · Zod · bcrypt · jsonwebtoken · Helmet · express-rate-limit · Multer · Cloudinary · Nodemailer — MongoDB (Atlas) — Vitest + Supertest + mongodb-memory-server.

## Architecture
```
Browser (React SPA, Vercel)  ──HTTPS + httpOnly cookie──►  Express REST API (Render)  ──►  MongoDB Atlas
                                                            ├─ Cloudinary (files, optional)
                                                            ├─ SMTP (email, optional)
                                                            └─ AI provider (optional)
```
```
server/src
  config/       env, db, constants (roles, levels, years …)
  models/       User, School(+SchoolMember), Subject/Combination, Course/Lesson/Enrollment, Resource,
                Exam/Question/ExamAttempt, Scholarship(+Application), StudyPlan/StudyTask,
                Bookmark, Notification, Announcement, Activity, Message, ContactMessage, Setting, AiUsage
  controllers/  request handlers          validators/  Zod schemas
  routes/       endpoint + access map     middleware/ auth, validate, security, upload, error
  services/     grading, storage, email, notify, ai, jobs, settings   utils/ helpers
client/src
  pages/ (public, auth, shared, student, teacher, manage, school, admin, content)
  components/ layouts/ contexts/ hooks/ services/ i18n/ utils/
```
**Design note:** exam *results* live inside `ExamAttempt` (score, per-answer marks, status) rather than in a separate collection, avoiding duplicated data that could drift.

## Local setup
Prerequisites: Node 18+, and either a local MongoDB or a free MongoDB Atlas cluster.
```bash
npm run install:all
cp server/.env.example server/.env      # then edit: set MONGODB_URI and JWT_SECRET (generate one, see file)
cp client/.env.example client/.env      # leave VITE_API_URL empty locally (Vite proxies /api)
npm run seed                            # academic structure + clearly-labelled [DEMO] accounts/course/exam
npm run dev:server                      # http://localhost:5000
npm run dev:client                      # http://localhost:5173
```
Demo logins after `npm run seed` (password `Demo@12345`, override with `DEMO_PASSWORD`): `student@`, `teacher@`, `school@`, `content@`, `admin@`, `superadmin@` + `demo.somasmart.rw`. **Delete demo data before production** — or seed only the structure: `npm run seed --prefix server -- --structure-only`.

### Create the first Super Administrator securely
No default admin exists, and Super Administrators can **never** be created through the web API. Run this once on the server (or locally against your Atlas URI):
```bash
cd server
SUPERADMIN_EMAIL=you@yourorg.rw SUPERADMIN_PASSWORD='A-Strong-Passw0rd' SUPERADMIN_NAME='Your Name' npm run create-admin
```
It refuses to run if a Super Administrator already exists (`--force` to deliberately add another; `--promote` to elevate an existing account) and records the event in the activity log. The Super Administrator then creates limited administrators in **Administrators** and chooses their permissions.

## Environment variables
See [`server/.env.example`](server/.env.example) and [`client/.env.example`](client/.env.example). Required: `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`. Optional services and their alternatives:

| Service | Variables | Without it |
|---|---|---|
| Cloudinary (file storage) | `CLOUDINARY_*` | Files saved to `UPLOAD_DIR` on the server disk — **ephemeral on Render free tier**; use Cloudinary (free tier) in production. Any S3-style provider can replace `services/storage.js` |
| SMTP (email) | `SMTP_*`, `EMAIL_FROM` | Emails are logged to the console; in-app notifications still work. Free options: Brevo, Gmail app-password (low volume) |
| AI assistant | `AI_API_KEY`, `AI_PROVIDER` (`anthropic`/`openai`), `AI_MODEL`, `AI_BASE_URL` | Assistant shows "unavailable"; everything else works |

## Testing
```bash
npm run test:server    # 66 tests: auth, RBAC (incl. admin permissions & super-admin protection, audit log), IDOR, courses, exams (timing, grading, duplicates), resources/uploads, scholarships, planner, schools, notifications, messaging
npm run test:client    # component / workflow tests
```
Server tests use an in-memory MongoDB (downloaded on first run, ~100 MB). 
**Not covered by automated tests:** Cloudinary uploads, real SMTP delivery and the live AI provider (need credentials) — verify these manually after configuring them.

## API
Full endpoint/access table (generated from the code): [`docs/API.md`](docs/API.md) — regenerate with `npm run docs:api`.

Example:
```http
POST /api/auth/login            { "email": "student@demo.somasmart.rw", "password": "Demo@12345" }
→ 200 { "success": true, "data": { "user": { "_id": "…", "role": "student", … }, "token": "…" } }

POST /api/exams/:id/start       (student)  → 201 { "data": { "attemptId": "…", "resumed": false } }
GET  /api/exams/attempts/:id/session       → questions WITHOUT correct answers, plus server deadline
PUT  /api/exams/attempts/:id/answers       { "answers": [{ "question": "…", "selectedOption": 1 }] }
POST /api/exams/attempts/:id/submit        → graded server-side; duplicate submissions → 409
```

## Security summary
bcrypt hashing · httpOnly/Secure/SameSite cookies · Helmet · CORS allow-list · rate limiting (stricter on auth/AI/contact/messages) · Zod validation on every write · Mongo-operator stripping · mass-assignment whitelists · role checks on every protected route · ownership checks (no IDOR: other users' attempts return 404) · upload MIME + magic-byte checks, size limits, files served only through authenticated, approval-aware endpoints · password reset/verify tokens stored hashed · generic login/forgot responses · CSV formula-injection escaping.
**Honest limits:** exam timing, autosave and answer verification are enforced on the server, but no browser-based control can *guarantee* prevention of cheating; maintenance mode blocks all non-administrator API access (503); Kinyarwanda strings should be reviewed by a native speaker; the Terms/Privacy pages are drafts requiring legal review.

### Rwanda data protection
The platform is designed with Law No. 058/2021 (protection of personal data and privacy) in mind: data minimisation, role-based access to student records, private exam results, deletion/deactivation support. Before launch: register as required with the data-protection authority, finalise the privacy notice with counsel, and define retention periods.

## Deployment (free tiers)
1. **MongoDB Atlas** – create an M0 cluster, a database user, allow Render's IPs (or `0.0.0.0/0` with a strong password), copy the SRV string. Free tier: 512 MB.
2. **Render (API)** – New → Web Service (or Blueprint using `render.yaml`), root `server`, build `npm install`, start `npm start`. Set env vars (`NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL=https://<your-app>.vercel.app`, Cloudinary/SMTP/AI as desired). Free instances sleep after inactivity (cold start ≈ 30–60 s) and have an ephemeral disk. Then run `create-admin` (Render shell, or locally with the Atlas URI).
3. **Vercel (frontend)** – import the repo, root directory `client`, framework Vite, env `VITE_API_URL=https://<your-api>.onrender.com/api`. `vercel.json` handles SPA routing.
4. Production cookies are `SameSite=None; Secure` automatically; `CLIENT_URL` must match the Vercel origin exactly (add a custom domain there too). Note: browsers that block third-party cookies may break cross-site sessions — serving both under one parent domain (e.g. `app.` and `api.` subdomains) avoids this.
5. Paid needs as you grow: Render always-on instance, Atlas M10+ (backups), larger Cloudinary quota, transactional email provider.

### Backup & recovery
Atlas M0 has no automated backups. Schedule `mongodump --uri "$MONGODB_URI" --gzip --archive=somasmart-$(date +%F).gz` (e.g. GitHub Actions cron → encrypted storage) and test restores with `mongorestore --gzip --archive=… --drop` into a staging database. On paid tiers enable Atlas continuous backups. Cloudinary assets should be exported periodically too.

## User roles
| Role | Can |
|---|---|
| Student | Library, courses, exams, analytics (own), scholarships tracker, planner, bookmarks, AI, messaging |
| Teacher | Courses/lessons, exams/questions/review, resources (need approval by default), student analytics (own students), school invitations |
| School | School profile, verification request, invite teachers, approve students, reports, announcements |
| Content Manager | Resources (auto-approved), moderation, scholarships, announcements, exams, structure |
| Administrator | Only what the Super Administrator grants, from 14 permissions (users, schools, courses, subjects, resource moderation, exams, scholarships, announcements, notifications, analytics, messages, activity log, settings). Cannot create/promote administrators, change protected settings, or edit the Super Administrator |
| Super Administrator | Everything: manage administrators and their permissions (create / edit / suspend / delete), protected settings (registration, AI, maintenance), full activity log, notifications to administrators |

See also: [`docs/STRUCTURE.md`](docs/STRUCTURE.md) for the annotated folder tree.

## Status
See the final report in the project hand-off for what has been built and verified vs. what remains.

## Simplest deploy: one Render service

The API also serves the built frontend, so a single Render **Web Service** is enough (one URL, no CORS or cross-site cookie setup):

- Root Directory: *(leave empty)*
- Build Command: `npm run render-build`
- Start Command: `npm start`
- Environment: `NODE_ENV=production`, `MONGODB_URI` (Atlas), `JWT_SECRET` (long random text). `CLIENT_URL` is optional.
- Health Check Path: `/api/health`

Then in the service Shell run `create-admin` (see above) and `npm run seed -- --structure-only --prefix server`. `render.yaml` describes the same service.
