# Project structure

```
somasmart/
├── README.md                     Vision, setup, security, deployment
├── package.json                  Root scripts (install:all, dev:*, test, seed, create-admin, docs:api)
├── render.yaml                   Render blueprint for the API
├── docs/
│   ├── API.md                    Generated endpoint + access table (npm run docs:api)
│   └── STRUCTURE.md              This file
├── scripts/
│   └── gen-api-docs.mjs          Builds docs/API.md from the real routes
│
├── server/                       Node + Express + MongoDB API
│   ├── .env.example
│   ├── scripts/dev-db.js         Local MongoDB, no install needed
│   ├── src/
│   │   ├── server.js             Entry: connect DB, start jobs, graceful shutdown
│   │   ├── app.js                Express app: security middleware, routes, errors
│   │   ├── seed.js               Subjects/combinations + labelled [DEMO] data
│   │   ├── createAdmin.js        Secure first-admin creation
│   │   ├── config/               env, db, constants (roles, levels, years)
│   │   ├── models/               User, School, Academic, Course, Resource, Exam,
│   │   │                         Scholarship, Planner, Misc (bookmarks, notifications …)
│   │   ├── validators/           Zod request schemas
│   │   ├── middleware/           auth, validate, security, upload, error
│   │   ├── routes/               Endpoint → role map (one readable file)
│   │   ├── controllers/          auth, user, school, academic, course, resource, exam,
│   │   │                         scholarship, planner, communication, analytics, misc
│   │   ├── services/             grading, storage, email, notify, ai, jobs, settings
│   │   └── utils/                ApiError, helpers, logger
│   └── tests/                    Vitest + Supertest (in-memory MongoDB)
│
└── client/                       React + Vite + Tailwind SPA
    ├── .env.example   vercel.json   tailwind.config.js
    └── src/
        ├── main.jsx   App.jsx    Providers + the full route map
        ├── layouts/              PublicLayout, DashboardLayout
        ├── components/           ui.jsx (design system), common.jsx (guards, switchers)
        ├── contexts/             Auth, Toast, Config
        ├── hooks/                useFetch, useMutation
        ├── services/api.js       Axios instance + error helpers
        ├── i18n/                 Provider + locales/{en,rw}/<area>.json (auto-merged)
        ├── utils/                format helpers, role navigation
        ├── test/                 Component and workflow tests
        └── pages/
            ├── public/           Home, About, Contact, Help, FAQ, Terms, Privacy
            ├── auth/             Login, Register, Forgot/Reset, VerifyEmail
            ├── shared/           Library, Courses, Scholarships, Notifications, Messages, Profile
            ├── student/          Dashboard, Exams (list/detail/take/result), Analytics, Planner …
            ├── teacher/          Dashboard, Courses, CourseManage, Students, MySchools
            ├── manage/           Exams, ExamManage, AttemptReview, Resources, Scholarships,
            │                     Announcements, Structure
            ├── school/           Dashboard, Profile, Members, Report
            ├── admin/            Dashboard, Users, Schools, Courses, Settings, Contacts
            └── content/          Dashboard
```

**Conventions:** one folder per user area on the client; the server groups by technical layer (model → validator → controller → route). Each page owns its own translation file per area. Add a language by dropping `locales/<code>/*.json` and listing it in `i18n/index.jsx`.
