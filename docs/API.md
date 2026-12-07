# SomaSmart API reference

> Auto-generated from `server/src/routes/index.js` by `npm run docs:api` — do not edit by hand.

- Base URL (local): `http://localhost:5000/api`
- Responses: `{ "success": true, "data": …, "meta": { page, limit, total, pages } }` or `{ "success": false, "message": "…", "details": [{ "field", "message" }] }`
- Auth: httpOnly cookie `somasmart_token` (browser) **or** `Authorization: Bearer <token>` (the login response also returns the token for API clients/tests).
- ✔ = request body is validated with a Zod schema (`server/src/validators/index.js`).
- List endpoints accept `page`, `limit`, `sort` (field name, prefix `-` for descending) and endpoint-specific filters.

## general

| Method | Path | Access | Validated |
|---|---|---|---|
| GET | `/api/health` | public |  |
| GET | `/api/public/stats` | public |  |
| GET | `/api/public/settings` | public |  |
| POST | `/api/public/contact` | public | ✔ |
| POST | `/api/bookmarks/toggle` | any logged-in user | ✔ |
| GET | `/api/bookmarks` | any logged-in user |  |
| GET | `/api/ai/status` | any logged-in user |  |
| POST | `/api/ai/chat` | any logged-in user | ✔ |

## auth

| Method | Path | Access | Validated |
|---|---|---|---|
| POST | `/api/auth/register` | public | ✔ |
| POST | `/api/auth/login` | public | ✔ |
| POST | `/api/auth/logout` | public |  |
| GET | `/api/auth/me` | any logged-in user |  |
| GET | `/api/auth/verify-email/:token` | public |  |
| POST | `/api/auth/resend-verification` | any logged-in user |  |
| POST | `/api/auth/forgot-password` | public | ✔ |
| POST | `/api/auth/reset-password/:token` | public | ✔ |
| POST | `/api/auth/change-password` | any logged-in user | ✔ |

## users

| Method | Path | Access | Validated |
|---|---|---|---|
| PATCH | `/api/users/me` | any logged-in user | ✔ |
| GET | `/api/users` | any logged-in user |  |
| POST | `/api/users` | any logged-in user | ✔ |
| GET | `/api/users/:id` | any logged-in user |  |
| PATCH | `/api/users/:id` | any logged-in user | ✔ |

## schools

| Method | Path | Access | Validated |
|---|---|---|---|
| GET | `/api/schools` | public |  |
| GET | `/api/schools/admin/all` | any logged-in user |  |
| GET | `/api/schools/mine` | school |  |
| GET | `/api/schools/memberships` | any logged-in user |  |
| POST | `/api/schools` | any logged-in user | ✔ |
| POST | `/api/schools/invitations/:memberId/respond` | teacher | ✔ |
| GET | `/api/schools/:id` | public (optional login) |  |
| PATCH | `/api/schools/:id` | any logged-in user | ✔ |
| PATCH | `/api/schools/:id/verify` | any logged-in user | ✔ |
| GET | `/api/schools/:id/members` | any logged-in user |  |
| POST | `/api/schools/:id/invitations` | any logged-in user | ✔ |
| PATCH | `/api/schools/:id/members/:memberId` | any logged-in user | ✔ |
| POST | `/api/schools/:id/join` | student |  |
| GET | `/api/schools/:id/report` | any logged-in user |  |
| POST | `/api/schools/:id/announcements` | any logged-in user | ✔ |

## subjects

| Method | Path | Access | Validated |
|---|---|---|---|
| GET | `/api/subjects` | public |  |
| POST | `/api/subjects` | any logged-in user | ✔ |
| PATCH | `/api/subjects/:id` | any logged-in user | ✔ |
| DELETE | `/api/subjects/:id` | any logged-in user |  |

## combinations

| Method | Path | Access | Validated |
|---|---|---|---|
| GET | `/api/combinations` | public |  |
| POST | `/api/combinations` | any logged-in user | ✔ |
| PATCH | `/api/combinations/:id` | any logged-in user | ✔ |
| DELETE | `/api/combinations/:id` | any logged-in user |  |

## courses

| Method | Path | Access | Validated |
|---|---|---|---|
| GET | `/api/courses` | public (optional login) |  |
| GET | `/api/courses/admin/all` | any logged-in user |  |
| GET | `/api/courses/enrolled/me` | student |  |
| POST | `/api/courses` | any logged-in user | ✔ |
| GET | `/api/courses/:id` | public (optional login) |  |
| PATCH | `/api/courses/:id` | any logged-in user | ✔ |
| DELETE | `/api/courses/:id` | any logged-in user |  |
| POST | `/api/courses/:id/lessons` | any logged-in user | ✔ |
| PATCH | `/api/courses/:id/lessons/:lessonId` | any logged-in user | ✔ |
| DELETE | `/api/courses/:id/lessons/:lessonId` | any logged-in user |  |
| POST | `/api/courses/:id/lessons/:lessonId/complete` | student | ✔ |
| POST | `/api/courses/:id/enroll` | student |  |
| DELETE | `/api/courses/:id/enroll` | student |  |
| GET | `/api/courses/:id/enrollments` | any logged-in user |  |
| POST | `/api/courses/:id/enrollments` | any logged-in user | ✔ |
| PATCH | `/api/courses/:id/enrollments/:enrollmentId` | any logged-in user | ✔ |

## resources

| Method | Path | Access | Validated |
|---|---|---|---|
| GET | `/api/resources` | public |  |
| GET | `/api/resources/manage` | any logged-in user |  |
| GET | `/api/resources/recent` | any logged-in user |  |
| POST | `/api/resources` | any logged-in user | ✔ |
| GET | `/api/resources/:id` | public (optional login) |  |
| GET | `/api/resources/:id/file` | any logged-in user |  |
| PATCH | `/api/resources/:id` | any logged-in user | ✔ |
| DELETE | `/api/resources/:id` | any logged-in user |  |
| PATCH | `/api/resources/:id/review` | any logged-in user | ✔ |

## exams

| Method | Path | Access | Validated |
|---|---|---|---|
| GET | `/api/exams/available` | student |  |
| GET | `/api/exams/attempts/mine` | student |  |
| GET | `/api/exams/attempts/:attemptId/session` | student |  |
| PUT | `/api/exams/attempts/:attemptId/answers` | student | ✔ |
| POST | `/api/exams/attempts/:attemptId/submit` | student | ✔ |
| GET | `/api/exams/attempts/:attemptId/result` | student |  |
| GET | `/api/exams/attempts/:attemptId/review` | any logged-in user |  |
| POST | `/api/exams/attempts/:attemptId/review` | any logged-in user | ✔ |
| GET | `/api/exams/manage` | any logged-in user |  |
| POST | `/api/exams` | any logged-in user | ✔ |
| GET | `/api/exams/:id` | student |  |
| POST | `/api/exams/:id/start` | student |  |
| GET | `/api/exams/:id/manage` | any logged-in user |  |
| PATCH | `/api/exams/:id` | any logged-in user | ✔ |
| PATCH | `/api/exams/:id/status` | any logged-in user | ✔ |
| POST | `/api/exams/:id/release` | any logged-in user | ✔ |
| POST | `/api/exams/:id/questions` | any logged-in user | ✔ |
| PATCH | `/api/exams/:id/questions/:qid` | any logged-in user | ✔ |
| DELETE | `/api/exams/:id/questions/:qid` | any logged-in user |  |
| GET | `/api/exams/:id/attempts` | any logged-in user |  |
| GET | `/api/exams/:id/results.csv` | any logged-in user |  |

## scholarships

| Method | Path | Access | Validated |
|---|---|---|---|
| GET | `/api/scholarships` | public (optional login) |  |
| GET | `/api/scholarships/manage` | any logged-in user |  |
| GET | `/api/scholarships/applications/mine` | student |  |
| POST | `/api/scholarships` | any logged-in user | ✔ |
| GET | `/api/scholarships/:id` | public (optional login) |  |
| PATCH | `/api/scholarships/:id` | any logged-in user | ✔ |
| DELETE | `/api/scholarships/:id` | any logged-in user |  |
| PUT | `/api/scholarships/:id/track` | student | ✔ |
| DELETE | `/api/scholarships/:id/track` | student |  |

## planner

| Method | Path | Access | Validated |
|---|---|---|---|
| GET | `/api/planner/summary` | student |  |
| GET | `/api/planner/plans` | student |  |
| POST | `/api/planner/plans` | student | ✔ |
| PATCH | `/api/planner/plans/:id` | student | ✔ |
| DELETE | `/api/planner/plans/:id` | student |  |
| GET | `/api/planner/tasks` | student |  |
| POST | `/api/planner/tasks` | student | ✔ |
| PATCH | `/api/planner/tasks/:id` | student | ✔ |
| DELETE | `/api/planner/tasks/:id` | student |  |

## notifications

| Method | Path | Access | Validated |
|---|---|---|---|
| GET | `/api/notifications` | any logged-in user |  |
| GET | `/api/notifications/unread-count` | any logged-in user |  |
| PATCH | `/api/notifications/read-all` | any logged-in user |  |
| PATCH | `/api/notifications/:id/read` | any logged-in user |  |
| DELETE | `/api/notifications/:id` | any logged-in user |  |

## announcements

| Method | Path | Access | Validated |
|---|---|---|---|
| GET | `/api/announcements` | public (optional login) |  |
| GET | `/api/announcements/manage` | any logged-in user |  |
| POST | `/api/announcements` | any logged-in user | ✔ |
| PATCH | `/api/announcements/:id` | any logged-in user | ✔ |
| DELETE | `/api/announcements/:id` | any logged-in user |  |

## messages

| Method | Path | Access | Validated |
|---|---|---|---|
| GET | `/api/messages/conversations` | student, teacher, admin |  |
| GET | `/api/messages/contacts` | student, teacher, admin |  |
| GET | `/api/messages/thread/:userId` | student, teacher, admin |  |
| POST | `/api/messages` | student, teacher, admin | ✔ |
| POST | `/api/messages/:id/report` | student, teacher, admin |  |

## analytics

| Method | Path | Access | Validated |
|---|---|---|---|
| GET | `/api/analytics/me` | student |  |
| GET | `/api/analytics/me/report.csv` | student |  |
| GET | `/api/analytics/student-dashboard` | student |  |
| GET | `/api/analytics/student/:id` | any logged-in user |  |
| GET | `/api/analytics/teacher` | teacher |  |
| GET | `/api/analytics/platform` | any logged-in user |  |
| GET | `/api/analytics/content` | any logged-in user |  |

## admin

| Method | Path | Access | Validated |
|---|---|---|---|
| GET | `/api/admin/permissions` | admin |  |
| GET | `/api/admin/settings` | admin |  |
| PUT | `/api/admin/settings` | admin | ✔ |
| GET | `/api/admin/contacts` | admin |  |
| PATCH | `/api/admin/contacts/:id` | admin |  |
| GET | `/api/admin/reported-messages` | admin |  |
| GET | `/api/admin/audit-logs` | admin |  |
| GET | `/api/admin/audit-logs/actions` | admin |  |
| GET | `/api/admin/users/:id/activity` | admin |  |
| POST | `/api/admin/notifications` | admin | ✔ |
| GET | `/api/admin/notifications` | admin |  |
| GET | `/api/admin/reports/users.csv` | admin |  |

## superadmin

| Method | Path | Access | Validated |
|---|---|---|---|
| GET | `/api/superadmin/admins` | any logged-in user |  |
| POST | `/api/superadmin/admins` | any logged-in user | ✔ |
| PATCH | `/api/superadmin/admins/:id` | any logged-in user | ✔ |
| DELETE | `/api/superadmin/admins/:id` | any logged-in user |  |

