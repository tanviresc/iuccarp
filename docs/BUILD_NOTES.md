# IUCCARP — Build Notes (CSE-347 Showcase Prototype)

Running phase-by-phase build log for the **Integrated University Capstone, Career, Alumni & Research Portal** report (traceability, scope, run instructions, and known exclusions).

---

## Phase 0 — Foundation

### 1. Summary of What Was Built
- **Monorepo (npm workspaces):** `packages/shared`, `apps/api`, `apps/web`, and `db/`.
- **Data Access Layer & Schema (`db/migrations/` + `apps/api/src/modules/data-access-layer/`):**
  - **Data-access library:** Drizzle ORM (`drizzle-orm/mysql2`) + `mysql2/promise` with transaction support (`SELECT ... FOR UPDATE` ready for Phase 4).
  - Implemented the **15 Tier 1 Accounts & System tables** from [er-description.md](ER-diagram/er-description.md) using exact table and column names (`department`, `user`, `student_profile`, `faculty_profile`, `employer_profile`, `verification_request`, `email_confirmation`, `user_sessions`, `notification`, `audit_log`, `error_log`, `system_config`, `domain`, `technology`, `skill`).
  - Added MySQL `BEFORE UPDATE` and `BEFORE DELETE` triggers in `0002_phase0_audit_triggers.sql` enforcing append-only immutability on `audit_log`.
  - Application-level AES-256-GCM encryption for `user.mobile_encrypted` and SHA-256 hashing for `user_sessions.token_hash`.
- **Authentication & RBAC (`apps/api/src/modules/auth-rbac/`, `account-manager/`):**
  - Argon2id password hashing (`@node-rs/argon2`, verified on Node `v26.13.1`).
  - Server-side sessions stored in `user_sessions` with `HttpOnly`, `SameSite=Lax` cookie, 30-minute sliding inactivity timeout, 2-minute warning metadata, and `/api/v1/auth/keep-alive`.
  - 5-failed-attempt lockout for 15 minutes (configurable via `system_config`).
  - Server-side RBAC middleware (`attachSession`, `requireAuth`, `requireActiveAccount`, `requireRole`, `requireResearcher`).
  - Pending-verification gate: `pending_admin` accounts can log in to view their pending status screen, while active-only routes return `403`.
- **Audit & Maintenance Logging (`apps/api/src/modules/audit-logging/`):**
  - Append-only `AuditLogger` writing `audit_log` entries with 3-year `retain_until`.
  - `ErrorLogger` writing sanitized errors to `error_log`.
  - Endpoints: `GET /api/v1/audit-logs` (`admin`, `maintenance`), `GET /api/v1/maintenance/error-logs`, `GET/PATCH /api/v1/maintenance/config` (`maintenance` only).
- **Stubs Behind Interfaces (`notification-service/`, `file-service/`):**
  - `NotificationService` writing to `notification` in `en`/`bn` with `ConsoleEmailSender` and `ConsoleSmsSender` dev stubs + `/api/v1/notifications` routes.
  - `FileService` with `FileStorage` (`LocalDiskFileStorage`), `MalwareScanner` (`DevStubMalwareScanner` rejecting the standard EICAR signature), and magic-byte MIME + 25 MB size validation.
- **Frontend PWA Shell & i18n (`apps/web/`):**
  - React + TypeScript + Vite + Tailwind CSS + shadcn/ui components (`Button`, `Card`, `Input`, `Label`, `Badge`, `Dialog`, `DropdownMenu`, `Accordion`).
  - `vite-plugin-pwa` manifest and Workbox precaching of static shell assets only (`/api/*` excluded from cache).
  - English & Bangla (`i18next`, `react-i18next`, `@fontsource/inter`, `@fontsource/noto-sans-bengali`) with `<html lang>` sync and server preference persistence (`PATCH /api/v1/auth/language`).
  - Light/dark theme toggle, `codehelp.in`-inspired `HomePage` (no pricing section), `LoginPage` with demo account helpers, `AppShell` with role-filtered `RoleSidebar`, `TopBar`, `SessionTimeoutModal`, `PendingVerificationPage`, `AuditLogsPage`, and `MaintenancePage`.
  - Production frontend initial gzipped payload: ~183 KB (`index.html` 0.48 kB + CSS 6.53 kB + main JS 171.82 kB + `HomePage` 4.44 kB), within the 500 KB mobile target.

### 2. Phase 0 Requirement Traceability & Tests
| Requirement ID | Coverage | Automated Test IDs |
|---|---|---|
| `FR-35` | Login, 5-attempt 15-min lockout, 30-min sliding session + 2-min warning, pending_admin gate | `TC-FR-35-1`, `TC-FR-35-2`, `TC-FR-35-3`, `TC-FR-35-4` |
| `FR-33`, `NFR-14` | Argon2id hashing, RBAC role blocking, `is_researcher` check, maintenance error logs & config | `TC-NFR-14-1`, `TC-NFR-14-2`, `TC-NFR-14-3`, `TC-FR-33-1` |
| `NFR-15` | Audit log writes on auth/RBAC/config events, 3-year `retain_until`, append-only immutability | `TC-NFR-15-1`, `TC-NFR-15-2`, (`TC-NFR-15-DB` when `RUN_DB_TESTS=true`) |
| `NFR-16` | Magic-byte MIME validation, 25 MB limit, `DevStubMalwareScanner` EICAR rejection | `TC-NFR-16-1`, `TC-NFR-16-2` |
| `FR-38` | In-app + console email/SMS notifications in English & Bangla, `delivery_status='sent'` | `TC-FR-38-1` |
| `NFR-04`, `NFR-05`, `NFR-07`, `NFR-20` | PWA manifest + SW, EN/BN Unicode, AES-256-GCM mobile encryption, modular monolith | Verified via `vite build` & architecture |

### 3. How to Configure & Run Locally (MySQL 8.4 LTS)
1. Copy `.env.example` to `.env` in `e:\IUCCARP` and set your local MySQL 8.4 credentials (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`) and a 64-hex-character `DATA_ENCRYPTION_KEY`.
2. Run migrations and seed demo accounts:
   ```powershell
   npm run db:migrate
   npm run db:seed
   ```
3. Start backend + frontend dev servers:
   ```powershell
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - API: `http://localhost:4000`
4. Run verification checks:
   ```powershell
   npm run typecheck
   npm test
   npm run build
   # Optional live MySQL trigger/seed check (requires .env):
   $env:RUN_DB_TESTS='true'; npm test
   ```
5. Seeded demo accounts (all use password `DemoPassword123!`):
   - Student: `2024-3-60-001@std.ewubd.edu`
   - Faculty: `faculty.demo@ewubd.edu`
   - Researcher (PI): `researcher.demo@ewubd.edu`
   - Alumni: `alumni.demo@example.com`
   - Employer (active): `hr@demotech.example.com`
   - Employer (pending_admin): `pending.hr@newcorp.example.com`
   - Admin: `admin@ewubd.edu`
   - Maintenance: `maintenance@ewubd.edu`

### 4. Known Exclusions & Deferred Items (Per Plan / Section 2A)
- **Deferred to Phase 1:** Public sign-up, EWU email-domain validation, mailbox confirmation flow, password recovery (email link & 1-min mobile OTP), profile editing, and Admin `verification_request` approval queue UI/API. *(Completed in Phase 1 below.)*
- **Deferred to Phases 2–5:** Capstone tables/workflows, Career tables/workflows, Tier 2 Meetup & Alumni directory/feed, and Research tables/workflows.
- **Skipped in Phase 0 per user direction:** CI workflow (`.github/workflows/ci.yml`), `docker-compose.yml`, offline banner, PWA update toast, `mobile_hash`, and `LICENSES.md`.
- **Live MySQL test:** `apps/api/tests/db-integration.mysql.test.ts` is excluded from default `npm test` unless `RUN_DB_TESTS=true` is set.

---

## Phase 1 — Accounts, Verification & Admin Approval Queue

### 1. Summary of What Was Built
- **Database Migration & Seed (`db/migrations/0003_phase1_alumni_profile.sql`, `db/seed.ts`):**
  - Created `alumni_profile` matching [er-description.md](ER-diagram/er-description.md) (`user_id`, `batch_year`, `graduation_year`, `current_position`, `organization`, `industry`, `career_path`, `higher_studies`, `preferred_contact`, `linkedin_url`).
  - Updated `db/seed.ts` to seed `alumni_profile` for `alumni.demo@example.com`.
- **Shared Validation & Email Rules (`packages/shared/src/`):**
  - Added strict domain rules in `auth/email-rules.ts`: Student `^\d{4}-\d-\d{2}-\d{3}@std\.ewubd\.edu$` (auto-extracts `university_id`), Faculty exact domain `ewubd.edu` (`@std.ewubd.edu` rejected), Past-graduate Alumni personal email.
  - Added Zod schemas & DTOs for signup, email confirmation, password recovery, profile update, password change, student-to-alumni transition, and Admin verification decisions.
- **Backend Modules (`apps/api/src/modules/`):**
  - `account-manager`: `DepartmentRepository`, `EmailConfirmationRepository`, `AccountRepository` (transactional signup with role subtype, full profile load/update, `promoteStudentToAlumni`), `AccountService`, and `account.routes.ts` (`/api/v1/lookups/departments`, `/api/v1/accounts/*`).
  - `admin-analytics-manager`: `VerificationRequestRepository`, `AdminVerificationService`, and `admin.routes.ts` (`/api/v1/admin/verification-requests`, `/api/v1/admin/verification-requests/:requestId/decision`).
  - Option A dev security: confirmation codes and 1-minute mobile OTPs are dispatched via `NotificationService` (`ConsoleEmailSender` / `ConsoleSmsSender`) and logged only in the API terminal — never returned in HTTP responses.
  - Student-to-Alumni approval promotes `personal_email` to `user.email`, sets `role = 'alumni'`, and preserves `university_id` and `student_profile`.
- **Frontend Pages & Translations (`apps/web/src/`):**
  - `SignUpPage.tsx` (`/signup`), `ConfirmEmailPage.tsx` (`/confirm-email`), `PasswordRecoveryPage.tsx` (`/forgot-password`), `ProfilePage.tsx` (`/app/profile`), and `ApprovalQueuePage.tsx` (`/app/admin/queue`).
  - Updated `HomePage.tsx`, `LoginPage.tsx`, `PublicHeader.tsx`, `TopBar.tsx`, `RoleSidebar.tsx`, `AppRoutes.tsx`, and English/Bangla locale files.

### 2. Phase 1 Requirement Traceability & Tests
| Requirement ID | Coverage | Automated Test IDs |
|---|---|---|
| `FR-34`, `CON-02`, `DR-01` | Role-specific email rules, student instant activation after mailbox confirmation, faculty/employer/past-graduate `pending_admin` queue, student-to-alumni conversion | `TC-FR-34-1`, `TC-FR-34-2`, `TC-FR-34-3`, `TC-FR-34-4` |
| `FR-30`, `DR-05` | Admin verification queue RBAC, approve/reject with mandatory reason, session revocation on rejection, audit log + notification | `TC-FR-30-1`, `TC-FR-30-2`, `TC-FR-30-3` |
| `FR-36` | Forgot-password recovery via email (15 min) or mobile OTP (valid 60s, rejected at 61s), lockout clear & session revocation | `TC-FR-36-1`, `TC-FR-36-2` |
| `FR-37` | Profile update (including AES-256-GCM encrypted mobile), invalid input rollback, password change | `TC-FR-37-1` |

---

## Homepage Upgrade & Phase 2 — Capstone

### 1. Summary of What Was Built
- **Homepage Upgrade (`apps/web/public/images/`, `apps/web/src/features/home/`):**
  - Added starter SVG image assets (`hero-banner.svg`, `capstone-preview.svg`, `career-preview.svg`, `alumni-preview.svg`, `research-preview.svg`) wired through `HOME_IMAGES` in `apps/web/src/features/home/homeImages.ts` for easy photo replacement.
  - Updated `PortalHomePage.tsx` with a 2-column visual hero section, live snapshot cards, and 4 Portal Highlights showcase preview cards (Capstone, Career, Alumni & Meetup, Research) while keeping the desktop sidebar sticky and keeping "Your Portal Modules" removed.
  - Added English & Bangla translations in `apps/web/src/i18n/locales/{en,bn}/portalHome.json`.
- **Database Migration & Seed (`db/migrations/0004_phase2_capstone.sql`, `db/seed.ts`):**
  - Created 11 Capstone tables matching [er-description.md](ER-diagram/er-description.md): `capstone_topic`, `team`, `team_member`, `idea`, `idea_comment`, `proposal`, `milestone`, `submission_file`, `feedback`, `archived_project` (with `FULLTEXT KEY ft_archive_search` and non-empty `limitations` / `future_work` `CHECK` constraints), and `archive_technology`.
  - Updated `db/seed.ts` and `apps/api/src/modules/capstone-manager/seed-fixtures.ts` to seed 15 archived capstones, 4 faculty topics, 2 ideas + 1 faculty advice comment, and 1 sample team with an approved proposal and 4 milestones.
- **Shared Contracts & Config (`packages/shared/src/`):**
  - Added `CAPSTONE_PROPOSAL_DEADLINE_AT` (`capstone.proposal_deadline_at`), Capstone error codes in `i18n/error-codes.ts`, and Zod validation schemas & DTOs in `capstone/schemas.ts`.
- **Backend Modules (`apps/api/src/modules/capstone-manager/`):**
  - `originality.ts` (`tokenizeText`, `checkOriginality`), `capstone.repository.ts` (`DrizzleCapstoneRepository`, `InMemoryCapstoneRepository`), `capstone.service.ts` (`CapstoneService`), and `capstone.routes.ts` (`createCapstoneRouter`) mounted at `/api/v1/capstone`.
  - Enforces chosen-supervisor-only proposal decisions, server-time `capstone.proposal_deadline_at` cutoffs, PDF/ZIP uploads up to 25 MB via `FileService` + `DevStubMalwareScanner`, outsider 403 isolation on shared project records, and Admin archiving validation requiring non-empty Limitations & Future Work.
- **Frontend Capstone Pages & Routing (`apps/web/src/features/capstone/`, `apps/web/src/routes/AppRoutes.tsx`):**
  - Added `CapstoneArchivePage.tsx` (`/app/capstone`), `CapstoneTopicsPage.tsx` (`/app/capstone/topics`), `IdeaBoardPage.tsx` (`/app/capstone/ideas`), `ProposalsPage.tsx` (`/app/capstone/proposals`, with 30s draft auto-save), `SupervisionPage.tsx` (`/app/capstone/supervision`), and `ProjectRecordPage.tsx` (`/app/capstone/record/:proposalId`), plus `apiUploadFetch` in `apps/web/src/lib/api.ts` and Capstone error translations in `apps/web/src/i18n/locales/{en,bn}/errors.json`.

### 2. Phase 2 Requirement Traceability & Tests
| Requirement ID | Coverage | Automated Test IDs |
|---|---|---|
| `FR-01`, `FR-02`, `NFR-08` | Seeded 15+ archived capstones, filtering by domain/technology/supervisor/year, faculty topic publishing, dynamic `remainingSlots` calculation, closed topic guard | `TC-FR-01-1`, `TC-FR-02-1` |
| `FR-03`, `FR-04`, `DR-02` | Student idea creation, token-based originality check returning matched archives with Limitations & Future Work, faculty advice comments | `TC-FR-03-1`, `TC-FR-04-1` |
| `FR-05`, `FR-19`, `DR-06` | Team & proposal draft creation/update, immediate submission receipt, server-time deadline rejection, chosen-supervisor-only approve/reject | `TC-FR-05-1`, `TC-FR-05-2` |
| `FR-06`, `FR-20`, `NFR-06`, `NFR-16` | Shared project record PDF/ZIP upload up to 25 MB, invalid MIME/EICAR rejection without penalizing milestone, outsider 403 protection, supervisor feedback | `TC-FR-06-1` |
| `FR-31`, `DR-03` | Admin archiving refuses blank Limitations or Future Work and creates searchable archive + technology links when valid | `TC-FR-31-1` |

---

## Phase 3 — Career & Internships (Portfolio, Postings, Applications & Employer Moderation)

### 1. Summary of What Was Built
- **Database Migration & Seed (`db/migrations/0005_phase3_career.sql`, `db/seed.ts`):**
  - Created 7 Tier 1 Career tables matching [er-description.md](ER-diagram/er-description.md): `portfolio`, `portfolio_item`, `portfolio_skill`, `posting`, `posting_skill`, `application` (with unique constraint `uq_application_posting_student`), and `interview`.
  - Expanded `db/seed.ts` with 12 skills, a second active demo employer (`talent@finbridge.example.com` with `allows_direct_outreach = false` for `FR-11` verification), a seeded student portfolio (`verified_employers`), 4 postings (3 published, 1 `pending_approval`), and 1 seeded interview-stage application.
- **Shared Contracts & Error Codes (`packages/shared/src/`):**
  - Added `CAREER_*` error codes in `i18n/error-codes.ts` and Zod validation schemas & DTOs in `career/schemas.ts`.
- **Backend Module (`apps/api/src/modules/career-internship-manager/`, `apps/api/src/modules/admin-analytics-manager/`):**
  - Implemented `DrizzleCareerRepository`, `InMemoryCareerRepository`, `CareerService`, and `createCareerRouter` mounted at `/api/v1/career`, plus Admin posting approval routes (`/api/v1/admin/postings`, `/api/v1/admin/postings/:postingId/decision`) and localized `POSTING_DECISION` / `INTERVIEW_SCHEDULED` notification templates.
  - Enforces portfolio visibility (`private`, `verified_employers`, `all_users`) across both JSON and CV PDF download endpoints while permitting the specific employer applied to (`NFR-12`), blocks other employers with `403`, auto-closes expired postings by server time, and omits direct recruitment emails unless `allows_direct_outreach` is enabled (`FR-11`).
- **Frontend Career Pages & Admin Queue Tab (`apps/web/src/`):**
  - Built `PortfolioPage.tsx` (`/app/career/portfolio`), `PortfolioViewPage.tsx` (`/app/career/portfolio/:studentId`), `JobBoardPage.tsx` (`/app/career/jobs`), `ApplicationsPage.tsx` (`/app/career/applications`), and `EmployerPostingsPage.tsx` (`/app/career/postings`).
  - Added a `Job & Internship Postings` moderation tab to `ApprovalQueuePage.tsx` (`/app/admin/queue`), wired all routes in `AppRoutes.tsx`, and added English & Bangla error translations in `locales/{en,bn}/errors.json`.

### 2. Phase 3 Requirement Traceability & Tests
| Requirement ID | Coverage | Automated Test IDs |
|---|---|---|
| `FR-07`, `NFR-16` | Digital Portfolio & CV builder (all 5 item types, skills, PDF CV upload/download, spoofed/EICAR file rejection) | `TC-FR-07-1` |
| `FR-08`, `NFR-07`, `CON-03` | Portfolio visibility (`private`, `verified_employers`, `all_users`) enforced immediately across JSON & CV download endpoints | `TC-FR-08-1` |
| `FR-09`, `FR-28`, `FR-30`, `CON-06` | Active-employer-only posting creation (`pending_approval`), Admin approve/reject with mandatory reason, server-time expiration auto-close, multi-filter search | `TC-FR-28-1`, `TC-FR-09-1` |
| `FR-11`, `CON-04` | Opted-in vs opted-out employer recruitment email gating across list and detail responses | `TC-FR-11-1` |
| `FR-10`, `FR-29`, `NFR-12`, `DR-06` | Server-time application deadline, duplicate refusal (`409`), employer-only applicant isolation (`403` to rival employers including private portfolio & CV), status updates, interview scheduling, audit & notifications | `TC-FR-10-1`, `TC-FR-29-1`, `TC-NFR-12-1` |

### 3. Deferred Tier 3 Career Items
- Credit Internships (`FR-13`, `FR-21`, `credit_internship`, `progress_log`) and Venture Board (`FR-12`, `venture_role`, `venture_application`) remain deferred per Section 2A build tiers.

---

## Phase 4 — Alumni & Annual Meetup

### 1. Summary of What Was Built
- **Database Migration & Seed (`db/migrations/0006_phase4_alumni_meetup.sql`, `db/seed.ts`):**
  - Created 8 Tier 2 Alumni & Meetup tables matching [er-description.md](ER-diagram/er-description.md): `alumni_field_privacy`, `mentorship_request`, `feed_post`, `meetup`, `meetup_rsvp`, `business_showcase`, `meetup_slot`, and `slot_booking` (with `UNIQUE KEY uq_slot_booking_slot (slot_id)`).
  - Updated `db/seed.ts` with a second active alumnus (`alumni.founder@example.com`), default `alumni_field_privacy` rules (`organization` public, all other fields private), 2 community feed posts, 1 mentorship request, 1 Annual Meetup, 2 business showcases, and 4 open 1-on-1 networking slots.
- **Shared Contracts & Error Codes (`packages/shared/src/`):**
  - Added `ALUMNI_*` error codes in `i18n/error-codes.ts` and Alumni/Meetup Zod validation schemas, privacy constants (`DEFAULT_ALUMNI_FIELD_PRIVACY`), and DTOs in `alumni/schemas.ts`.
- **Backend Module (`apps/api/src/modules/alumni-meetup-manager/`):**
  - Implemented `DrizzleAlumniRepository`, `InMemoryAlumniRepository`, `AlumniService`, and `createAlumniRouter` mounted at `/api/v1/alumni`.
  - Enforces field-level privacy toggles immediately across directory, feed, mentorship, and meetup endpoints, omitting personal email and phone from non-owner responses unless explicitly set to `'public'` (`FR-25`, `NFR-11`).
  - Excludes unverified (`pending_admin`) alumni from directory search (`FR-14`, `DR-05`).
  - Implements atomic 1-on-1 meetup slot booking via MySQL transactions with `SELECT ... FOR UPDATE` row locking on `meetup_slot` plus `UNIQUE(slot_id)` on `slot_booking` (`FR-15`, `NFR-03`), notifying both student and alumnus (`FR-38`).
- **Frontend Alumni & Meetup Pages (`apps/web/src/features/alumni/`):**
  - Built `AlumniDirectoryPage.tsx` (`/app/alumni/directory` with directory search, mentorship/referral request dialog, and community feed tab), `AlumniProfilePage.tsx` (`/app/alumni/profile` with 10-field privacy toggles and feed post composer), `MentorshipPage.tsx` (`/app/alumni/mentorship`), and `MeetupPage.tsx` (`/app/alumni/meetup` with Admin setup, Alumni showcase/slots, Student RSVP & 1-on-1 slot booking).
  - Wired routes in `AppRoutes.tsx` and added EN/BN error translations in `locales/{en,bn}/errors.json`.

### 2. Phase 4 Requirement Traceability & Tests
| Requirement ID | Coverage | Automated Test IDs |
|---|---|---|
| `FR-25`, `NFR-11`, `CON-01`, `DR-07` | Default privacy (`organization` public only), instant toggle enforcement, zero email/phone leakage unless set to `public` | `TC-FR-25-1`, `TC-NFR-11` |
| `FR-14`, `DR-05` | Verified-only alumni directory search across company, industry, role, batch, and expertise | `TC-FR-14-1` |
| `FR-26`, `FR-38` | Structured mentorship/referral requests, alumnus accept/decline inbox, community feed, notifications & audit logs | `TC-FR-26-1`, `TC-FR-26-2` |
| `FR-15`, `FR-27`, `FR-31`, `NFR-03` | Admin meetup config, alumni showcase/slots, student RSVP, dual booking notifications, 50 parallel HTTP & 50 parallel live MySQL `SELECT ... FOR UPDATE` concurrency booking tests | `TC-FR-15-1`, `TC-NFR-03-1`, `TC-NFR-03-MYSQL` |

---

## Phase 5 — Research Basics & Admin Summary Dashboard

### 1. Summary of What Was Built
- **Database Migration & Seed (`db/migrations/0007_phase5_research.sql`, `db/seed.ts`):**
  - Created 5 Tier 2 Research tables matching [er-description.md](ER-diagram/er-description.md): `research_project`, `faculty_expertise`, `ra_opening`, `ra_application` (with `UNIQUE KEY uq_ra_app_opening_student (opening_id, student_id)`), and `continuation_request`.
  - Updated `db/seed.ts` with faculty expertise tags, 3 research projects (2 `active`, 1 `completed`), 2 open RA positions, and 1 sample continuation request.
- **Shared Contracts & Error Codes (`packages/shared/src/`):**
  - Added `RESEARCH_*` error codes in `i18n/error-codes.ts` and Research + `AdminAnalyticsDto` validation schemas & DTOs in `research/schemas.ts`.
- **Backend Modules (`apps/api/src/modules/research-manager/`, `apps/api/src/modules/admin-analytics-manager/`):**
  - Implemented `DrizzleResearchRepository`, `InMemoryResearchRepository`, `ResearchService`, and `createResearchRouter` mounted at `/api/v1/research` (`FR-16`, `FR-17`, `FR-22`, `FR-23`).
  - Protected all PI actions (`PUT /expertise/me`, `/pi/*`, `/projects`, `/openings`, `/ra-applications/*/decision`, `/continuations/*/decision`) with `rbac.requireResearcher` (`403` for non-PI faculty) and ownership checks.
  - Added `AdminAnalyticsService` (`DrizzleAnalyticsDataSource` and `InMemoryAnalyticsDataSource`) exposed via `GET /api/v1/admin/analytics` (`admin` role only, `FR-32`).
  - Added localized `RESEARCH_UPDATE` notification templates (EN/BN).
- **Frontend Pages & Routing (`apps/web/src/features/research/`, `apps/web/src/features/admin/`):**
  - Built `FacultyExpertisePage.tsx` (`/app/research/expertise`), `ResearchOpeningsPage.tsx` (`/app/research/openings`), `ResearchPiPage.tsx` (`/app/research/pi`), and `AdminAnalyticsPage.tsx` (`/app/admin/analytics`).
  - Added `Analytics Dashboard` link to `RoleSidebar.tsx`, removed all remaining placeholder components in `AppRoutes.tsx`, and added EN/BN nav/error translations.

### 2. Phase 5 Requirement Traceability & Tests
| Requirement ID | Coverage | Automated Test IDs |
|---|---|---|
| `FR-16` | Faculty expertise directory filterable by domain & keyword with active and completed projects | `TC-FR-16-1` |
| `FR-17`, `FR-22`, `DR-06` | PI-only expertise/project/RA management (`403` to non-PI), server-time RA deadlines, single-apply (`409` duplicate), assigned `team_role`, localized notifications & audit logs | `TC-FR-17-1`, `TC-FR-22-1` |
| `FR-23` | Continuation requests allowed on completed projects only (active rejected), PI approve/decline + notification + audit | `TC-FR-23-1` |
| `FR-32`, `NFR-14` | Admin-only analytics dashboard summary (`403` to non-admin) and live MySQL count verification across all Tier 1 & Tier 2 tables | `TC-FR-32-1`, `TC-FR-32-MYSQL` |

### 3. Prototype Completion Status & Deferred Future Work (Section 2A)
- **Completed (Tier 1 & Tier 2 Prototype Showcase):** Phases 0–5 covering Accounts/Auth/RBAC/Audit/Notifications, Capstone (Archive, Topics, Idea Board, Originality Check, Proposals, Milestones, Admin Archiving), Career (Portfolio/CV Visibility, Employer Postings & Admin Moderation, Search, Applications, Direct Outreach, Interviews), Alumni & Meetup (Privacy Toggles, Directory, Mentorship, Community Feed, Annual Meetup with `SELECT ... FOR UPDATE` Slot Locking), Research Basics (Faculty Expertise, RA Openings & Applications, Continuation Requests), and Admin Summary Analytics Dashboard.
- **Deferred Tier 3 / Future Work (Per `PROJECT_SPEC.md` §2A & §11):** Credit Internships (`FR-13`, `FR-21`), Venture Board (`FR-12`), Research Topic Pitching / Discussion Forum / Beginner Resources (`FR-18`), Publications & Funding Call versioning (`FR-24`), real SMS gateway, real ClamAV malware scanning, cloud backup/restore automation, and 1,000-VU load & full WCAG/3G production audits.





