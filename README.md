# HCM Lite

Human Capital Management Lite: employees, recruitment and onboarding, attendance, leave, performance goals and reviews, training, assets and assignment history, document expiry alerts, shift scheduling and weekly roster, reports and analytics, salary, payroll, payslip PDFs, announcements, notifications, audit log and an AI assistant. Stack: **Next.js (App Router) + TypeScript**, MongoDB with Mongoose, and a React 19 client. The API and UI are served by one Next.js application.

## Run locally

Requirements: Node 18+ and MongoDB (local, or a free MongoDB Atlas cluster).

```bash
# 1. Configure
cp .env.example .env.local   # set MONGO_URI and a random JWT_SECRET of at least 32 characters

# 2. Install
npm install

# 3. Start the app
npm run dev                  # http://localhost:3000
```

In development (`NODE_ENV=development`), an empty database is seeded with demo data unless `AUTO_SEED=false`. Demo accounts and passwords are for local development only. To wipe and re-seed a development database:

```bash
npm run seed                 # destructive; runs only when NODE_ENV=development
```

On startup the app removes the obsolete unique attendance index on `employee` left by older schema versions; the current schema enforces uniqueness on `user` and `date`.

Admin and HR accounts are created by an administrator from the Employees page. Employee self-registration is available at `/register` (restricted to the Employee role); the login page intentionally does not link to it in this deployment.

For a new deployment, set `INITIAL_ADMIN_NAME`, `INITIAL_ADMIN_EMAIL`, and a unique `INITIAL_ADMIN_PASSWORD` of at least 16 characters before the first start. After startup confirms the admin was created, remove these three variables. Never use published demo credentials for real data.

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Next.js in development with hot reload |
| `npm run build` | Create a production build |
| `npm start` | Serve the production build |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm test` | Run the Vitest unit tests |
| `npm run seed` | Reset and seed a development database |

## Demo logins (development only)

| Role | Email | Password |
|---|---|---|
| Admin | admin@hcm.com | Admin@123 |
| HR | hr@hcm.com | Hr@12345 |
| Employee | sara@hcm.com | Emp@12345 |

Other employees: hamza@, fatima@, usman@hcm.com (same password as Sara). Change passwords before any real use.

The demo database includes one open job opening with candidates across the pipeline, a partly completed onboarding checklist for Sara, an active performance cycle with goals, self/manager reviews and a closed prior cycle for appraisal history, training programs with sample enrollments, sample assets with active and returned assignments, employee documents with one expiring, one expired and one valid expiry date, and three shifts with sample employee assignments.

## Public read-only demo

To show demo logins on a public deployment, use a separate demo deployment and MongoDB database. Set:

- `DEMO_MODE=true`
- `DEMO_MONGO_URI` to a dedicated demo database (prefer a MongoDB user restricted to that database)
- a unique `JWT_SECRET`
- `NEXT_PUBLIC_DEMO_MODE=true` at build time to show demo login buttons and hide the registration link

Do not point the demo deployment at the production database. If `MONGO_URI` is also configured, startup rejects it when it identifies the same host and database as `DEMO_MONGO_URI`.

On first startup, an empty demo database is seeded with the demo accounts above. In demo mode, only login and read requests are allowed; other API writes are rejected by `middleware.ts`. Demo credentials are public and must never be used with real company data.

## Deploy

### Vercel (recommended)

Import the repository into Vercel. Next.js is detected automatically, so no `vercel.json` is required: `npm install` then `npm run build`, with `app/api/**/route.ts` deployed as serverless functions.

Add these environment variables in Vercel Project Settings (never commit secrets):

- `MONGO_URI`: MongoDB Atlas connection string for a dedicated application database user.
- `JWT_SECRET`: unique cryptographically random value with at least 32 characters.
- `INITIAL_ADMIN_NAME`, `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD`: one-time admin bootstrap values; password at least 16 characters. Remove these after the first successful request creates the administrator.
- `NODE_ENV=production`
- `ANTHROPIC_API_KEY` (optional)
- `NEXT_PUBLIC_DEMO_MODE=true` only for the public demo build.

Configure MongoDB Atlas network access so Vercel can reach the cluster. Do not use local MongoDB addresses.

### Render / Railway (single web service)

- Build command: `npm install && npm run build`
- Start command: `npm start`
- Add the same environment variables as above. Production never auto-seeds demo accounts.

## Project structure

```
app/
  (dashboard)/          Authenticated pages (client-side auth gate)
    employees/          Employee list, filters and the employment form
    recruitment/        Job openings, candidate pipeline and interviews
    onboarding/         New-hire onboarding checklists
    performance/        Goals, review cycles and self/manager reviews
    training/           Training programs and enrollments
    assets/             Inventory, assignments and return history
    documents/expiry/   Document expiry alerts and reminder action
    shifts/             Shifts, assignments and the weekly roster
    reports/            Read-only HR analytics and monthly trends
    organization/       Department and designation management
  api/**/route.ts       Next.js route handlers (the HTTP API)
  login, register       Public auth pages
  layout.tsx            Root layout
  globals.css           Shared styles
components/             AuthProvider, Shell, ChatWidget and UI primitives
lib/
  models.ts             Mongoose schemas and TypeScript interfaces
  db.ts                 Cached database connection
  auth.ts, api.ts       JWT auth, request helpers and error handling
  recruitment.ts        Recruitment validation, stage machine and onboarding defaults
  performance.ts        Goal/cycle validation and performance summary helpers
  training.ts           Training program/enrollment validation helpers
  assets.ts             Asset validation, status transitions and stats
  documents.ts          Document access, expiry validation and alert helpers
  shifts.ts             Shift/assignment validation and roster helpers
  reports.ts            Report period, access scoping and aggregation helpers
  config.ts             Environment validation and demo-mode rules
  services/             Dashboard, reports aggregation and AI assistant
  seed.ts               Demo data
middleware.ts           Public demo read-only API guard
scripts/seed.ts         Development seed runner
tests/                  Vitest unit tests
```

## Roles and permissions

Roles: `super_admin`, `admin`, `hr`, `hr_admin`, `hr_manager`, `department_manager`, `team_leader`, `payroll_officer`, `recruiter` and `employee`. The `hr` gate in the API accepts every HR variant (and admins) through the shared helpers in `lib/auth.ts`.

| Feature | Admin | HR variants | Recruiter | Payroll officer | Employee |
|---|---|---|---|---|---|
| Company setup, audit log | yes | no | no | no | no |
| Create Admin/HR accounts, deactivate users | yes | no | no | no | no |
| Register and edit employees | yes | employees only | no | no | no |
| Departments and designations | yes | yes | no | no | no |
| Job openings, candidates, interviews, hire | yes | yes | yes | no | no |
| Onboarding checklists | manage all | manage all | view own only | view own only | own only |
| Performance goals and reviews | manage all | manage all | own only | own only | own only |
| Training programs and enrollments | manage all | manage all | own only | own only | own only |
| Assets, assignments and returns | manage all | manage all | own only | own only | own only |
| Document expiry alerts | all + reminders | all + reminders | own only | own only | own only |
| Shifts and weekly roster | manage all | manage all | own only | own only | own only |
| Salary structure, run payroll | yes | yes | no | yes | no |
| Approve leave | all | employees only | no | no | no |
| Attendance for everyone | yes | yes | own only | own only | own only |
| Payslip PDFs | any | any | any | any | own only |
| Announcements | post | post | read | read | read |
| AI assistant | org-wide data | org-wide data | org-wide data | org-wide data | own data only |

Permissions are enforced on the server (JWT plus role checks); the UI only hides links. Nobody can approve their own leave. Employees can only open their own employment form and documents. Recruitment is limited to HR/admin roles and recruiters; hiring a candidate creates an employee account with the Employee role. Department managers and team leaders can view and review only their direct reports (`User.manager`); HR/admin can manage every goal, cycle and review.

## Business rules

- Leave counts Monday to Friday only. Overlapping pending/approved leave is rejected. Approving paid leave deducts the balance.
- Check-in later than work start plus the grace period is marked late.
- Net pay = basic + allowances - fixed deductions - ((basic + allowances) / working days x unpaid leave days in that month).
- Candidates move forward through applied → screening → interview → offer. Rejection or withdrawal is terminal. Hired candidates are converted through the hire action, which creates the employee account with a generated temporary password when none is supplied.
- A job opening closes automatically when its hired candidates reach the number of openings. Openings with candidates cannot be deleted.
- Goal progress drives its status: 100% completes the goal, lowering it reopens the goal, and cancellation is explicit. Goals with a past due date are flagged overdue; goals due within a week below 70% are flagged at risk.
- Review cycles move draft → active → closed. Reviews can only be launched for an active cycle, and closed cycles are read-only.
- Ratings use a 1–5 scale. Employees submit their self review first; the manager review can then be submitted. Employees cannot edit a self review once the manager review is in.
- Assets carry a tag, category, status (`available`, `assigned`, `maintenance`, `retired`) and condition (`excellent` to `broken`). Only HR/admin can create, edit, assign, return or delete them; everyone else sees only assets assigned to them.
- An asset can be assigned only when it is available with no active assignment. Assigning sets the holder and records an assignment in the history. Returning a `poor` or `broken` asset sends it to `maintenance`; other conditions return it to `available`. Assigned or retired assets cannot have their status changed directly, and an asset with an active holder cannot be deleted.
- Employee documents can carry an optional expiry date (YYYY-MM-DD). A document is `expiring` within 30 days of expiry and `expired` afterwards; others are `valid`. Only HR/admin can send bulk expiry reminders, and an unread reminder with the same message is not duplicated. Employees see alerts for their own documents only.
- Shifts use 24-hour `HH:MM` times, a grace period and a weekly-off weekday. Assignments have an effective date range; overlapping ranges for the same employee are rejected. The roster resolves the most recent applicable assignment for each date and flags weekly-off days. A shift with assignments cannot be deleted. Shift scheduling is independent of attendance check-in, which still uses the company work-start time.

## AI assistant

Set `ANTHROPIC_API_KEY` to use a hosted LLM (model via `AI_MODEL`). Each question is answered from a context built from live database records, filtered by the caller's role, plus the HR policy text in `lib/services/ai.ts`. It also summarizes dashboards and turns messages such as "I need sick leave tomorrow" into a pre-filled leave form that the user reviews before submitting. Without a key the assistant falls back to a basic rule-based mode.

## Tests

`npm test` runs Vitest unit tests for configuration guards, date/payroll logic, leave-intent parsing, employment-form validation, recruitment validation/stage rules, performance goal/cycle validation and review summaries, asset validation/status rules, document expiry rules, shift/roster rules, and RBAC role helpers.
