# IUCCARP Full UI/UX Redesign Plan (Handshake-Inspired, `#000055` Dark Theme)

> **Status:** Ready for approval — awaiting your `"start"` (and the 4 area cover images whenever ready).
> **Visual Benchmark:** Live inspection of `https://joinhandshake.com/` (Home, Students, Employers, Career Centers, Opportunities Directory, and Access/Login) completed in Chrome.

---

## 0. Visual System Derived from `joinhandshake.com` (`#000055` Theme)

Instead of Handshake's acid-lime & charcoal/teal palette, **all canvases, accents, and surfaces are built around your `#000055` deep navy theme with Dark Mode as the default** (while keeping the light mode toggle working cleanly).

### Verified Handshake Anti-Congestion Rules
1. **Strict 3-data-point card ceiling:** Cards show Title + 1–2 muted metadata lines + 1 primary action (or whole-card click). Metadata uses clean middot separators (`·`) instead of walls of colored pills/badges.
2. **Flat hairlines over heavy drop shadows:** Cards and rows use `1px` hairline borders (`rgba(255, 255, 255, 0.10)` in dark mode, `#E2E8F0` in light mode) and generous internal padding (`24px–40px`), avoiding nested boxes and heavy shadow clutter.
3. **Borderless KPIs & single-row toolbars:** Key metrics float cleanly in whitespace without inner card borders; directory pages use a **single-row top toolbar** (search bar + 2–3 dropdowns/pills) rather than heavy sidebar filter panels.
4. **Progressive disclosure:** Details expand cleanly via dedicated detail pages, single-active-tab reveals, or drawers instead of cramming forms, tables, and long abstracts onto one crowded card.
5. **Generous breathing room:** Centered `1140px` max-width marketing layout, `760px` single-column reading/feed width inside `/app`, clear vertical rhythm (`64px–112px` between landing sections).

### Color & Typography Tokens
- **Primary Brand Navy:** `#000055` (`--brand-navy`) & deep navy canvas (`#06061A` / `#0A0B24` in dark mode; crisp `#FFFFFF` / `#F8F9FC` in light mode).
- **Surface Hierarchy (Dark Default):**
  - Page canvas: `#07081C`
  - Elevated card / rail surface: `#0E1030` (1px border `rgba(255, 255, 255, 0.11)`)
  - Interactive pill / secondary surface: `#161947`
  - High-contrast primary button on `#000055` dark surfaces: Crisp bright periwinkle-indigo / ice-white CTA (`#E8EAFF` text `#000055` or vivid `#5B6BFF` text `#FFFFFF` — meeting WCAG AA/AAA contrast), with `#000055` brand headers/badges and light-mode primary buttons in solid `#000055` (`text-white`).
- **Typography:**
  - Bold tight display headings (`font-extrabold tracking-tight leading-[0.95]` on heroes, uppercase/editorial punch like Handshake) paired with clean `Inter` + `Noto Sans Bengali` UI text.
- **Border Radius:** Cards `rounded-2xl` (`1rem`), inputs & pill buttons `rounded-full` or `rounded-xl`.

---

## 1. Shared Design System & Navigation (`apps/web`)

**Files:** `apps/web/src/index.css`, `apps/web/tailwind.config.ts`, `apps/web/src/lib/theme.tsx`, `apps/web/src/components/ui/*`, `apps/web/src/components/layout/*`

- **Dark mode default:** Default theme initializes to `dark` with `#000055` CSS custom properties (`theme.tsx` preserves user preference when toggled).
- **New Reusable UI Primitives (`components/ui/`):**
  - `PageHero`: Full-width dark `#000055` gradient hero with subtle glow, user welcome/module headline, concise 1-line status subtitle, optional cover artwork, and 1–2 primary actions.
  - `FilterToolbar`: Single-row Handshake-style sticky toolbar (rounded search input + horizontal pill filters / compact dropdowns).
  - `FeedCard`: Spacious single-column card with author/source eyebrow, crisp title, 2–3 line preview, middot metadata, and clean bottom action bar.
  - `StarButton` & `CommentThread`: Interactive star toggle + inline/detail comment thread supporting create, **author edit**, **author delete**, and **Admin moderation delete** (no Share button).
  - `SkeletonList` & `EmptyState`: Clean loading skeletons and calm empty states.
- **Navigation (`PublicHeader`, `RoleSidebar`, `TopBar`):**
  - **Public Header:** Compact `#000055`/dark sticky top bar — EWU IUCCARP mark left, 4 clean links (`Capstone`, `Career`, `Alumni`, `Research` — linking straight to `/areas/:slug`) + language/theme toggles + `Log in` / `Sign up` buttons right.
  - **Logged-in App Shell:** Clean sticky left sidebar with grouped role links (Home Feed, Capstone, Career, Alumni, Research, Admin/Profile) + streamlined `TopBar` with global search bar (`Cmd+K`/Enter navigates/filters), notification bell, language/theme switch, and user menu.

---

## 2. Public Starting Page (`/`) & 4 Clickable Platform Area Pages (`/areas/:slug`)

**Files:** `apps/web/src/features/home/HomePage.tsx`, `apps/web/src/features/home/AreaDetailPage.tsx` (new), `apps/web/src/features/home/homeImages.ts`, `apps/web/src/routes/AppRoutes.tsx`, `apps/web/src/i18n/locales/{en,bn}/home.json`

- **Starting Page (`/`) — Modeled Directly After `joinhandshake.com`:**
  1. **Atmospheric Hero (`#000055` glow):** Giant display headline, 1-line subtitle, centered search/explore bar with 4 quick-filter chips (Capstone Projects, Internships & Jobs, Alumni Mentors, Research Openings) + `Join now` / `Sign in` CTAs.
  2. **Audience Strip:** Clickable `Students`, `Faculty`, `Alumni`, `Employers` selector cards showing role-tailored highlights.
  3. **Core Platform Areas (4 Clickable Photo Cards -> `/areas/:slug`):**
     - **Capstone Hub** (`/areas/capstone`)
     - **Career & Internships** (`/areas/career`)
     - **Alumni & Meetups** (`/areas/alumni`)
     - **Research & RA Labs** (`/areas/research`)
     - Each card features one of your **4 area cover images** (clean `#000055` SVG/canvas placeholders until you share the 4 images), crisp title + 1-line summary + `Explore area ->` cue, zero tag congestion.
  4. **Alternating 50/50 Feature Splits** (Handshake pattern), borderless KPI stats row, student/alumni stories carousel, 3-step EWU verification overview, FAQ accordion, and clean footer.
- **Public Area Pages (`/areas/capstone`, `/areas/career`, `/areas/alumni`, `/areas/research`):**
  - Accessible without login (`/areas/:slug` public route).
  - Full-width dark `#000055` hero banner displaying your area cover picture + headline + CTA to sign up/explore.
  - Alternating 50/50 image-and-copy sections detailing every capability by role, clear capability bullets, and direct action CTAs.

---

## 3. Instagram-Style Split Login & Sign-Up (`/login`, `/signup`, `/confirm-email`, `/forgot-password`)

**Files:** `apps/web/src/components/layout/AuthSplitLayout.tsx` (new), `apps/web/src/features/auth/LoginPage.tsx`, `SignUpPage.tsx`, `ConfirmEmailPage.tsx`, `PasswordRecoveryPage.tsx`

- **Desktop 50/50 Split (`AuthSplitLayout`):**
  - **Left Column:** Full-viewport-height `#000055` editorial showcase rotating/displaying portal visuals & area cover imagery, concise welcome headline, and 3 quick trust/portal highlights.
  - **Right Column:** Focused, uncongested form card (no clutter) with clear field validation, `Log in` / `Create account`, and role-based verification hint.
  - **Mobile:** Compact top brand banner + clean form below.
- **Sign-Up UX:** Pill-style role tabs (`Student`, `Faculty`, `Employer`, `Alumni`) + 2 clean steps (**Step 1:** Name, Email, Password, Mobile, Language; **Step 2:** Department, Term/Year, or Organization/Alumni details) so the form never looks cramped.

---

## 4. Logged-In Homepage (`/app`) — Full Hero + Role-Specific System Feed

**Backend:** new `apps/api/src/modules/feed/` (`feed.repository.ts`, `feed.service.ts`, `feed.routes.ts`) -> `GET /api/v1/feed?filter=all|capstone|career|alumni|research&limit=25`
**Frontend:** replace `PortalHomePage.tsx` with `FeedHomePage.tsx`

- **Full-Width Welcome Hero:**
  - Deep `#000055` gradient banner welcoming the signed-in user by name & role, live 1-line summary (pending actions, upcoming deadlines, new opportunities), and 2–3 direct role CTA buttons.
- **Single-Column Interactive News Feed + Right Context Rail:**
  - Top horizontal filter pills (`All`, `Capstone`, `Career & Jobs`, `Alumni & Meetup`, `Research`) tailored per role.
  - Feed aggregates real live items from existing DB tables strictly filtered by the user's RBAC & visibility rules:
    - **Student:** Open faculty capstone topics, student ideas needing feedback, newly archived capstones (with ★/💬 counts), published jobs/internships (with "View & Apply" flow), RA openings, annual meetup & alumni showcases, alumni community feed posts, and personal proposal/application updates.
    - **Faculty:** Student ideas needing faculty advice, proposals awaiting supervisor decision, newly archived capstones, PI RA applications & continuation requests (if `isResearcher`), published jobs/openings, meetup news.
    - **Alumni:** Incoming mentorship/referral requests, annual meetup & showcase updates, alumni community feed posts, newly published career postings.
    - **Employer:** Status of their own job/internship postings, incoming applicants (linking to review applicants' descriptions & screening answers), and student portfolios visible to `verified_employers`/`all_users`.
    - **Admin:** Pending account verification requests, pending job postings awaiting approval, recently archived capstones, meetup summaries, quick analytics pulse.
    - **Maintenance:** Recent system error-log counts, active `system_config` snapshot, health status.
  - **Right Rail (Desktop):** Compact borderless/hairline cards for Upcoming Deadlines, Quick Role Links, and Account/Portfolio completion nudge.

---

## 5. Capstone Archive — Single-Column Spacious Cards + Stars + Comments (`No Share Button`)

**Backend:** Migration `db/migrations/0008_ui_redesign_social_and_screening.sql` + `apps/api/src/modules/capstone-manager/` social endpoints & schema in `@iuccarp/shared`
**Frontend:** `apps/web/src/features/capstone/CapstoneArchivePage.tsx` (+ dedicated detail modal/view)

- **Database Tables (`0008`):**
  - `capstone_archive_star` (`archive_id`, `user_id`, `created_at`, PK `(archive_id, user_id)`).
  - `capstone_archive_comment` (`comment_id`, `archive_id`, `user_id`, `body`, `created_at`, `updated_at`, `deleted_at`).
- **API Endpoints & Rules (Scoped to Capstone Archive + RBAC-checked):**
  - `POST /api/v1/capstone/archive/:archiveId/star` and `DELETE /api/v1/capstone/archive/:archiveId/star`
  - `GET /api/v1/capstone/archive/:archiveId/comments`
  - `POST /api/v1/capstone/archive/:archiveId/comments` (any authenticated active user with permission to view the archive post can comment)
  - `PATCH /api/v1/capstone/archive/comments/:commentId` (comment author only)
  - `DELETE /api/v1/capstone/archive/comments/:commentId` (comment author OR Admin; soft-delete + audit log entry)
  - Note: Archive browsing/commenting routes will verify viewer permission cleanly (maintaining strict RBAC; employers/alumni won't get unintended access if restricted, and whoever can view the archive post can star/comment).
  - **No Share link button** per your instruction.
- **UI Layout:**
  - Single-column list (1 project per row, generous padding, `1px` border).
  - Card shows strictly: Title + Year/Department middot line, concise 2-line abstract, top 2–3 technology chips + supervisor name, and bottom **Star toggle (count)**, **Comments toggle (count)**, and **Read full record ->**.
  - Clicking into a project opens its clean detail view showing full abstract, results, highlighted **Limitations & Future Work**, report/GitHub links, and full editable/deletable comment thread.

---

## 6. Career Recruiter Screening Questions & Dedicated Apply Page (`No Bare Apply Button`)

**Backend:** Migration `0008_ui_redesign_social_and_screening.sql` + `packages/shared/src/career/schemas.ts` + `apps/api/src/modules/career-internship-manager/`
**Frontend:** `JobBoardPage.tsx`, new `ApplyPostingPage.tsx` (`/app/career/jobs/:postingId/apply`), `EmployerPostingsPage.tsx`, `ApplicationsPage.tsx`

- **Database Changes (`0008`):**
  - `ALTER TABLE posting ADD COLUMN screening_questions_json JSON NULL` (array of up to 5 recruiter questions: `{ questionId, prompt, required }`).
  - `ALTER TABLE application ADD COLUMN applicant_description TEXT NULL, ADD COLUMN screening_answers_json JSON NULL` (stores the applicant's personal pitch/description + answers to each question).
- **Employer Flow (`EmployerPostingsPage.tsx`):**
  - When creating or editing a job/internship posting, Employers can add custom screening questions (with required/optional toggle) and a prompt explaining what they want applicants to describe.
  - When reviewing applicants for a posting, Employers see the student's **Applicant Description**, each **Screening Question & Answer**, and direct links to the student's Portfolio & CV, alongside shortlist/interview/offer/reject actions.
- **Student Apply Flow (`JobBoardPage.tsx` -> `/app/career/jobs/:postingId/apply`):**
  - `JobBoardPage` cards open a dedicated clean detail & apply flow rather than firing an instant blind 1-click `POST /apply`.
  - **`ApplyPostingPage` (`/app/career/jobs/:postingId/apply`):**
    - Left/top: Full job description, eligibility, work mode, deadline, required skills.
    - Form:
      1. **About You / Application Description** (textarea — pitch why you fit the role).
      2. **Recruiter Screening Questions** (rendered dynamically from `posting.screeningQuestions`, validating required answers).
      3. Portfolio visibility & attached CV preview check (warning + quick link if CV isn't uploaded yet).
    - Submitting sends `{ applicantDescription, screeningAnswers }` to `POST /api/v1/career/postings/:postingId/apply` and updates `ApplicationsPage` where students can review what they submitted.

---

## 7. Apply Handshake Clean Design to Every Other Module Page

All remaining pages will be updated to follow the same calm `#000055` Handshake pattern (compact `PageHero` -> single-row `FilterToolbar` -> single-column spacious cards / clean detail drawer, strict middot metadata, zero visual clutter):

- **Capstone:** `CapstoneTopicsPage`, `IdeaBoardPage`, `ProposalsPage`, `SupervisionPage`, `ProjectRecordPage`
- **Career:** `JobBoardPage`, `ApplyPostingPage`, `ApplicationsPage`, `PortfolioPage`, `PortfolioViewPage`, `EmployerPostingsPage`
- **Alumni:** `AlumniDirectoryPage`, `AlumniProfilePage`, `MentorshipPage`, `MeetupPage`
- **Research:** `FacultyExpertisePage`, `ResearchOpeningsPage`, `ResearchPiPage`
- **Admin, Maintenance & Account:** `ApprovalQueuePage`, `AdminAnalyticsPage`, `AuditLogsPage`, `MaintenancePage`, `ProfilePage`, `PendingVerificationPage`

---

## 8. Implementation Order, Testing & Deployment

### Phased Build Sequence
1. **Phase 1 – Theme & Core UI Primitives:** `#000055` dark-default tokens, `PageHero`, `FilterToolbar`, `FeedCard`, `AuthSplitLayout`, simplified `AppShell` / `RoleSidebar` / `TopBar` / `PublicHeader`.
2. **Phase 2 – Public Starting Page & 4 `/areas/:slug` Pages:** Rebuild `/` (`HomePage`) + add public `AreaDetailPage` wired to your 4 area cover images (placeholders until provided).
3. **Phase 3 – Instagram-Style Auth Pages:** Restyle `LoginPage`, 2-step `SignUpPage`, `ConfirmEmailPage`, `PasswordRecoveryPage`.
4. **Phase 4 – Backend Migration `0008` + Capstone Social + Recruiter Screening + Feed API:** Add SQL migration, Drizzle schema, Zod schemas, new endpoints, and comprehensive Vitest/Supertest tests.
5. **Phase 5 – Capstone Archive & Role-Specific Feed Home (`/app`):** Single-column Capstone Archive with stars/comments + full-hero interactive Feed Home.
6. **Phase 6 – Career Dedicated Apply Page & Remaining Module Pages:** Roll out `ApplyPostingPage`, employer screening builder/viewer, and restyle all remaining Alumni, Research, Capstone, Career, Admin, and Profile pages cleanly.
7. **Phase 7 – Full Verification & Production Release:**
   - Bilingual `en` + `bn` JSON localization completeness check.
   - `npm run typecheck`, `npm run build`, and full `RUN_DB_TESTS=true npm test` (all existing 50 tests + new tests for stars, editable/deletable comments, screening questions/answers, and role feeds).
   - Apply migration `0008` to Aiven MySQL 8, deploy to `https://iuccarp.vercel.app`, and verify live endpoints & UI in production.
