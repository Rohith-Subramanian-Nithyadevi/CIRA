# CIRA Architecture Map

> Quick-reference architecture map generated from the current codebase (`ganath_branch`). Every path, route, model, and module listed here reflects files present in the repository.

---

## 1. Repository Topology

| Path | Role | Tech Stack | Status |
|---|---|---|---|
| `frontend-web/` | Web SPA for Students, Faculty, and Admins | React 19, TypeScript 6, Vite 8, Tailwind CSS 3, React Router 7, TanStack Query 5, Recharts, TipTap, Jest 30 | Active (`tsc -b && vite build`, `oxlint`, 26 Jest suites) |
| `backend-core/` | Core REST API, auth, RBAC, exam engine, analytics, imports | Node.js, Express 5, TypeScript 6, Prisma 5 (PostgreSQL), Mongoose 9 (MongoDB), Zod 4, Multer, Nodemailer/Resend, `files-sdk` | Active (`tsc`, 19 `node --test` suites) |
| `docker-compose.yml` | Local Postgres 15 + 3-node MongoDB 6.0 replica set (`rs0`) | Docker Compose | Active local infra config |
| `docs/` | PRDs, faculty-upgrade specs, implementation trackers, security reports, templates | Markdown, DOCX, PDF | Reference documentation |
| `package.json`, `patch-builtin.js` | Root workspace package (`firebase`) & Node 18/Electron builtin/crypto polyfill | Node.js | Root helpers |
| `desktop-client/` | Legacy Electron exam client directory (no source/manifest on this branch; only leftover `node_modules/`) | — | Not active on current branch |

---

## 2. High-Level System Architecture

```mermaid
flowchart LR
  subgraph Client["frontend-web (Vite + React SPA)"]
    LP["Landing & Login (/login)"]
    FD["FacultyDashboard (/faculty/dashboard)"]
    SD["StudentDashboard (/student/dashboard)"]
    EP["Exam Portal (/exam-portal/take/:quizId)"]
    AC["apiClient.ts (JWT Bearer)"]
    LP --> AC
    FD --> AC
    SD --> AC
    EP --> AC
  end

  subgraph Server["backend-core (Express 5 + TS)"]
    APP["src/app.ts (CORS + JSON + Routes)"]
    MW["Auth & Scope Middleware (JWT + Role + FacultyScope)"]
    CTRL["Controllers & Services"]
    APP --> MW --> CTRL
  end

  subgraph Storage["Data & Object Storage"]
    PG[("PostgreSQL (Prisma ORM)")]
    MG[("MongoDB (Mongoose, optional)")]
    OBJ["Neon Object Storage (files-sdk)"]
  end

  AC -- "HTTP /api/v1/* & /api/*" --> APP
  CTRL --> PG
  CTRL --> MG
  CTRL --> OBJ
```

---

## 3. Backend Architecture (`backend-core/`)

### 3.1 Entrypoint & Middleware Pipeline

- **`src/index.ts`**: Loads Electron/Node polyfills (`process.getBuiltinModule`, `globalThis.crypto`), `dotenv.config()`, starts HTTP server on `PORT || 3000`, and calls `connectDB()` (`src/config/db.ts`, non-fatal MongoDB warning if unreachable).
- **`src/app.ts`**:
  - Configures CORS (`FRONTEND_URL`, `localhost`/`127.0.0.1` regex, `https://cira-rust-seven.vercel.app`) with `credentials: true`.
  - Parses JSON bodies (`express.json()`).
  - Mounts all `/api/v1/*` route modules + `/api/quizzes/:quizId/*` live OTP aliases + `GET /` health check.
  - Registers 404 fallback and terminal `errorHandler` (`src/middlewares/error.middleware.ts`, maps `AppError` subclasses and Prisma `P2025`/`P2003` errors).
- **Middlewares (`src/middlewares/`)**:
  - `auth.middleware.ts`: `authenticate` (verifies Bearer JWT via `src/utils/jwt.ts`, sets `req.user = { userId, role }`) and `authorize(roles)`.
  - `faculty-scope.middleware.ts`: `attachFacultyScope` resolves `req.facultyScope` from `req.user.userId` via `src/services/faculty-scope.service.ts` (never trusts client-supplied faculty/class IDs).
  - `upload.middleware.ts`: Multer upload configuration (route-specific uploaders also exist in `quiz.routes.ts` and `admin.routes.ts`).

### 3.2 API Route Map (`src/app.ts` & `src/routes/`)

| Mount Path | Route File | Primary Controller(s) | Auth / Role Guard |
|---|---|---|---|
| `/api/v1/auth` | `auth.routes.ts` | `auth.controller.ts` | Public (`register`, `login`, `verify-email`, `forgot-password`, `reset-password`); Authenticated (`GET /me`) |
| `/api/v1/admin` | `admin.routes.ts` | `admin.controller.ts` | `ADMIN`, `FACULTY` (`assign-classes` restricted to `ADMIN`) |
| `/api/v1/faculty` | `faculty.routes.ts` | `faculty.controller.ts` | `FACULTY`, `ADMIN` + `attachFacultyScope` (`enroll*` restricted to `ADMIN`; student password reset restricted to `FACULTY`) |
| `/api/v1/faculty/dashboard` | `faculty-dashboard.routes.ts` | `faculty-dashboard.controller.ts`, `announcement-poll.controller.ts` | `FACULTY`, `ADMIN` (tasks, calendar, announcements, polls, notifications) |
| `/api/v1/faculty/reports` | `faculty-reports.routes.ts` | `faculty-reports.controller.ts` | `FACULTY`, `ADMIN` + scope (performance bands, quiz analytics) |
| `/api/v1/faculty/quiz` | `quiz.routes.ts` | `quiz.controller.ts`, `question-bank.controller.ts`, `question-paper.controller.ts`, `offline-quiz.controller.ts`, `template.controller.ts`, `student-exam.controller.ts` | `FACULTY`, `ADMIN` (+ `attachFacultyScope` on question papers & offline marksheet routes) |
| `/api/v1/assignments` | `assignment.routes.ts` | `assignment.controller.ts` | `FACULTY`/`ADMIN` (CRUD, submissions, grading); Student (`GET /student`, `POST /student/:assignmentId/submit`) |
| `/api/v1/exams` | `exam.routes.ts` | `exam.controller.ts` | Authenticated exam routes |
| `/api/v1/analytics` | `analytics.routes.ts` | `analytics.controller.ts` | Department analytics |
| `/api/v1/departments` | `department.routes.ts` | `department.controller.ts` | Department & Section CRUD |
| `/api/v1/batches` | `batch.routes.ts` | `batch.controller.ts` | Active batches listing |
| `/api/v1/student/exam` | `student-exam.routes.ts` | `student-exam.controller.ts` | `STUDENT` (eligible, instructions, OTP verify, start, save-response, violation, submit, result) |
| `/api/v1/student` | `student-dashboard.routes.ts` | `student-dashboard.controller.ts` | `STUDENT` (dashboard, profile, announcements, poll/announcement responses) |
| `/api/v1/student` | `student.routes.ts` | `student.controller.ts`, `resource-sheet.controller.ts` | `STUDENT` (tasks, habits, calendar, resource sheets, analytics) |
| `/api/v1/student/improvement` | `student-improvement.routes.ts` | `student-improvement.controller.ts` | Authenticated (SIS, topics, strengths/weaknesses, mistakes, goals, achievements, notifications, resources) |
| `/api/quizzes/:quizId/*` | Mounted in `src/app.ts` | `quiz.controller.ts`, `student-exam.controller.ts` | Classroom live 30s TOTP OTP aliases (`live-otp`, `toggle-entry-lock`, `verify-otp`) |

### 3.3 Services & Domain Utilities

- **Services (`src/services/`)**:
  - `faculty-scope.service.ts`: Computes authorized departments, sections, and student IDs from `FacultyDepartment` and `FacultySection`.
  - `analytics.service.ts`: Readiness, performance bands, and department/student analytics aggregation.
  - `password-reset.service.ts`: Scoped faculty-initiated student password reset flow.
- **Utilities (`src/utils/`)**:
  - `totp.ts`: 30-second rolling classroom OTP generation & strict verification.
  - `object-storage.ts`: Presigned URL resolution and buffer/file uploads to Neon Object Storage via `files-sdk` (`neon.ts` holds `@neon/config` bucket/branch policy).
  - `excelParser.ts`: Excel/CSV parsing for student bulk import and offline marksheet import.
  - `question-bank-policy.ts` & `question-paper-policy.ts`: Question type/structure validation, image MIME/size limits (5 MB), category isolation, and random sampling policies.
  - `faculty-security.ts` & `faculty-student-scope.ts`: Institutional email domain validation, profile protection, and student filtering helpers.
  - `email.ts` (Nodemailer/Resend), `jwt.ts`, `errors.ts`.

### 3.4 Data Layer (`prisma/schema.prisma` & `src/models/`)

- **PostgreSQL via Prisma (`src/config/prisma.ts`, `prisma/schema.prisma`)**:
  - **Academic Hierarchy**: `Batch`, `Department`, `Section`, `Subject`, `Topic`, `Subtopic`
  - **Identity & Faculty Scope**: `User` (`Role`: `STUDENT` | `FACULTY` | `ADMIN`; `ApprovalStatus`), `FacultyDepartment`, `FacultySection`
  - **Assessments, Question Bank & Proctoring**:
    - `Quiz` (`QuizSourceType`: `ONLINE` | `OFFLINE`, `PaperStatus`: `DRAFT` | `READY` | `PUBLISHED` | `CLOSED`)
    - `Question` (`QuestionType`, `QuestionCategory`: `ASSIGNMENT` | `TEST_QUIZ`), `QuestionUsage`
    - Targeting: `QuizDepartment`, `QuizSection`, `QuizStudent`
    - Attempts & Proctoring: `QuizAttempt` (`IN_PROGRESS` | `SUBMITTED` | `EVALUATED` | `VIOLATED`), `QuizResponse`, `QuizViolation`, `QuizEvaluationAudit`
  - **Assignments & Results**: `Assignment`, `AssignmentBatch`, `AssignmentDepartment`, `AssignmentSection`, `AssignmentStudent`, `AssignmentSubmission`, `Assessment`, `Result`
  - **Faculty/Student Workspace & Comms**: `CalendarEvent`, `Task`, `Announcement`, `AnnouncementResponse`, `Notification`
  - **Student Improvement & Practice**: `StudentTask`, `StudentHabit`, `StudentCalendarEvent`, `Resource`, `SheetTopic`, `SheetQuestion`, `StudentSheetProgress`, `LearningResource`, `StudentGoal`, `StudentMistake`, `Achievement`, `StudentAchievement`, `StudentNotification`
  - **Migrations**: 4 additive migrations under `backend-core/prisma/migrations/` (`question_bank`, `question_papers`, `announcement_polls`, `offline_quiz_marksheet`).
- **MongoDB via Mongoose (`src/models/`)**:
  - `QuestionBank.ts` (`IQuestionBank`)
  - `GeneratedAssignment.ts` (`IGeneratedAssignment`)

---

## 4. Frontend Architecture (`frontend-web/`)

### 4.1 App Shell & Routing (`src/App.tsx`)

- **Providers**: `ThemeProvider` (`src/context/ThemeContext.tsx`), `QueryClientProvider` (`@tanstack/react-query`, 5m `staleTime`, `retry: 1`), `BrowserRouter`, `Toaster` (`sonner`).
- **Routes**:
  - Public: `/` (`LandingPage.tsx`), `/login` (`Login.tsx`)
  - Faculty & Admin: `/faculty/dashboard` (`ProtectedRoute` for `FACULTY` | `ADMIN` -> `FacultyDashboard.tsx`), `/admin` & `/admin/*` -> redirect to `/faculty/dashboard?tab=management`, `/faculty/enrollment` -> redirect to `/faculty/dashboard`
  - Student: `/student/dashboard` (`ProtectedRoute` for `STUDENT` -> `StudentDashboard.tsx`)
  - Exam Portal (`STUDENT` only): `/exam-portal/take/:quizId` (`ExamInterface.tsx`), `/exam-portal/results/:quizId` & `/exam-portal/review/:quizId` (`ExamResults.tsx`)

### 4.2 Role-Separated Dashboards (`src/components/DashboardLayout.tsx`)

- **`FacultyDashboard.tsx`** uses `DashboardLayout` with role-filtered navigation:
  - **Shared**: `home` (`FacultyHome.tsx`), `notifications` (`FacultyNotifications.tsx`), `students` (`FacultyStudentsDirectory.tsx`), `reports` (`StudentReports.tsx`), `profile` (`UserProfile.tsx`) + `FacultyCommandPalette.tsx` (`Ctrl/Cmd+K`) + `FacultyDemoContext.tsx`
  - **Faculty-only (`Assessments` dock)**: `quizzes` (`QuizManagement.tsx` + `OfflineMarksheetModal.tsx`), `assignments` (`AssignmentManagement.tsx`, `AssignmentSubmissionsView.tsx`), `question-bank` (`QuestionBank.tsx`), `question-papers` (`QuestionPaperManagement.tsx`)
  - **Admin-only (`Administration` dock)**: `approvals`, `users`, `departments` (`FacultyManagement.tsx`)
  - **Supporting views**: `FacultyPolls.tsx`, `StudentProfileView.tsx`
- **`StudentDashboard.tsx`** renders tabs: `overview`/`todo` (`StudentSpace.tsx`), `announcements` (`StudentAnnouncements.tsx`), `topics` (`TopicPerformance.tsx`), `goals` (`GoalTracker.tsx`), `analytics` (`StudentAnalytics.tsx`), `resources` (`ResourceHub.tsx`, `SheetView.tsx`, `RevisionPool.tsx`, `MistakeNotebook.tsx`, `StudyPlanner.tsx`), `quizzes` (eligible + past quizzes list), `assignments`, `profile` (`UserProfile.tsx`).
- **Exam Portal (`src/pages/exam-portal/`, `src/components/exam/`, `src/hooks/useSecureExam.ts`)**:
  - Classroom 30s OTP gate, single-session device lock, deterministic per-attempt question/option shuffling, `CanvasQuestion.tsx` (HTML5 canvas rendering), `DecoyElements.tsx`, fullscreen/focus/overlay/shortcut violation tracking & blackout lock.

### 4.3 Shared Frontend Libraries (`src/lib/`, `src/hooks/`)

- `src/lib/apiClient.ts`: Attaches `cira_token` Bearer header to `import.meta.env.API_BASE_VARIABLE || 'http://localhost:3000'` and normalizes responses into `ApiError`.
- `src/lib/facultyEmail.ts`, `src/lib/facultyPersistence.ts`, `src/lib/facultyDemoData.ts`, `src/lib/csv.ts`, `src/lib/utils.ts`.
- `src/hooks/useReferenceData.ts`: Cached lookup hooks for batches/departments/sections/topics.

---

## 5. Build, Lint & Test Commands

| Package | Build / Typecheck | Lint | Test Suite |
|---|---|---|---|
| `backend-core` | `npm run build` (`tsc`) & `npx prisma generate` | — | `npm test` (`npm run build && node --test tests/*.test.cjs`, 19 suites / 88 tests) |
| `frontend-web` | `npm run build` (`tsc -b && vite build`) | `npm run lint` (`oxlint`) | `npm test` (`jest --watchAll=false --runInBand`, 26 suites / 107 tests) |
