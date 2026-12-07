PROJECT_SPEC.md
Integrated University Capstone, Career, Alumni & Research Portal

Course project for CSE-347 Information System Analysis, East West University (EWU), Summer-2026. Earlier name: Smart University Ecosystem Platform (SUEP). Some documents in /docs still use the old name.

1. Purpose

One website where EWU students, faculty, alumni, employers and the Career Office work together on four areas:

Capstone: past-project archive, faculty topics, idea board, originality check, proposals, milestones, feedback.
Career: student portfolio and CV, verified jobs and internships, applications, credit internships, startup board.
Alumni: verified alumni profiles with privacy controls, mentorship, community feed, Annual Student-Alumni Meetup.
Research: faculty expertise, RA openings, topic pitching, learning resources, publications and funding tracking.

The long-term goal is a full system. The first deliverable is a showcase prototype (see section 2A). Build it properly and keep the code easy to upgrade later; the non-functional targets in section 10 are the long-term targets.

2. How to work with this file (instructions for the agent)
Source of truth for behavior is /docs (use cases, activity, sequence, class, DFD and component diagrams, stakeholder requirements). This file records the decisions made on top of them. If this file and /docs disagree, this file wins (see section 12 for known differences).
Work one phase at a time (section 11). For each phase: read the listed docs, write a short plan, wait for review, implement, write tests, then report what was done and what is left.
Use the class names from the class diagram and the component names from the component diagram for code modules, so code matches the report.
Never copy code from /references (study only, see section 13). Never copy their authentication code.
Do not invent features outside this file and /docs. If something is unclear, list the question in the plan instead of guessing.
Never commit secrets. Use .env files and provide .env.example.
2A. Scope for the showcase (READ THIS FIRST)
Deadline: the showcase is about one week away. One developer (the student) works with the agent. The result is graded as a CSE347 mini-project: a working prototype plus a report that follows the course template.
Goal: a prototype that runs reliably and demonstrates the core workflows. It will be upgraded to the full system later. A smaller system that works beats a larger one that is half-broken.
Order of work (priority tiers). Finish and test each tier before starting the next. Stop after each phase and report what was done and what is left.
Tier 1: accounts and verification (Phases 0 and 1), capstone (Phase 2), career (Phase 3).
Tier 2: alumni and Meetup including slot locking (Phase 4), research basics (faculty expertise, RA openings and applications), simple Admin dashboard with basic counts.
Tier 3 (only if Tier 1 and 2 are finished and tested): Venture Board, credit internships, discussion forum, publications and funding tracking, detailed analytics, idea-board comments, advanced originality check.
Not for the showcase (do not build, list as future work): real SMS, real malware scanning, backups and off-site replication, load testing, full WCAG audit.
Four demo flows must work end to end and never fail:
Sign up, mailbox confirmation, Admin approval (student, faculty, employer, alumni).
Capstone: student submits proposal, supervisor approves or requests revision, student uploads a milestone, supervisor gives feedback.
Career: employer posts a job, Admin approves it, student applies with portfolio, employer updates status, student sees the status change.
Alumni: privacy toggles on a profile, mentorship request, Meetup slot booking where two users cannot book the same slot.
Seed data is required. Provide a seed script that creates demo accounts for every role (clearly fake test credentials, never real passwords), at least 15 archived capstone projects with Limitations and Future Work, sample faculty topics, jobs, alumni profiles and meetup slots, so every screen has content.
Requirement IDs and tests. The report uses IDs FR-01, NFR-01 and so on, kept in docs/requirements.md (added by the student). Name tests after these IDs (for example TC-FR-12) and add a comment or test title with the ID. Until that file exists, name tests after the use case number (for example UC-2.3).
ER diagram first. The database is designed from an ER diagram (entities, primary and foreign keys, cardinalities, normalized to 3NF). If docs/er-diagram exists, implement the schema exactly from it. If it does not exist yet, propose the schema as a written ER description (tables, keys, relationships) and wait for approval before writing migrations.
Allowed shortcuts for the showcase: email and SMS are logged to the console, the malware scanner is a stub behind the interface, files are stored on local disk.
Keep a running docs/BUILD_NOTES.md: for each phase list what was built, which files, which use cases and requirement IDs it covers, how to run it, and known defects. The student uses this for the report (screenshots, scope and exclusions, traceability table).
3. Tech stack
Part	Choice
Frontend	React with TypeScript, built with Vite
UI	Tailwind CSS and shadcn/ui components
Frontend extras	React Router, TanStack Query, react-hook-form with zod, react-i18next, vite-plugin-pwa
Backend	Node.js with TypeScript, Express (or NestJS if proposed in the plan with a reason)
Database	MySQL 8
Data access	Must support transactions with row locking (SELECT ... FOR UPDATE). Propose Knex, Drizzle or Prisma with raw queries in the plan.
Auth	Server-side sessions or short-lived JWT with refresh; passwords hashed with Argon2 or bcrypt
Files	Local disk storage behind a FileStorage interface (so it can move to cloud storage later)
Tests	Vitest or Jest for logic, Playwright for key user flows
4. Architecture

A modular monolith: one backend, one module per component in the Component Diagram. Modules talk through service interfaces, not by reading each other's tables directly.

Module	Responsibility	Main classes	DFD store
Account Manager	Sign up, verification, profile update, password recovery	User	D1
Authentication & RBAC	Login, sessions, timeout, lockout, role checks	User, Admin	D1, D7
Capstone Manager	Topics, ideas, comments, originality check, teams, proposals, milestones, feedback, archive search	Idea, Comment, Team, Proposal, Milestone, SubmissionFile, Feedback, CapstoneTopic, CapstoneProject	D2
Career & Internship Manager	Portfolio, postings, applications, interviews, credit internships, venture board	DigitalPortfolio, Posting, Application, Interview, CreditInternship, ProgressLog, VentureRole	D3
Alumni & Meetup Manager	Alumni profile and privacy, mentorship, feed, meetup, slots	MentorshipRequest, FeedPost, Meetup, MeetupSlot, BusinessShowcase	D4
Research Manager	Faculty expertise, RA openings, topics, resources, forum, publications, funding calls	ResearchTopic, RAOpening, RAApplication, ContinuationRequest, LearningResource, ForumPost, Publication, FundingCall	D5
Admin & Analytics Manager	Verification queue, approvals, archive, meetup setup, dashboards, configuration	Admin, AuditLog	D1 to D5, D7
Notification Service	In-app, email and SMS in English or Bangla	Notification	D6
File Service	Check type and size, scan for malware, store files	SubmissionFile, LearningResource	n/a
Audit & Logging	3-year audit log and error log	AuditLog	D7
Data Access Layer	All SQL and transaction locking	all	D1 to D7

Data stores: D1 Users & Roles, D2 Capstone Records, D3 Career Records, D4 Alumni & Meetup, D5 Research Records, D6 Notification Log, D7 Audit & Config.

Suggested repo layout:

/docs            the project PDFs and diagrams (read-only reference)
/references      cloned reference projects (gitignored, study only)
/apps/web        React app
/apps/api        Node.js API (one folder per module above)
/packages/shared shared types and validation schemas
/db              migrations and seed data
5. Roles and accounts

One role per account. Roles are separate; there is no shared "member" role.

Role	How verified	Notes
Student	Student email (see below) plus mailbox confirmation	University ID is read from the email
Faculty	Faculty email plus mailbox confirmation plus Admin confirmation	A researcher/PI is a faculty member with the extra is_researcher flag (class diagram: Researcher specializes Faculty)
Alumni	See alumni paths below	Cannot appear in the directory until verified
Employer	Registers with company details and official email; Admin approves	Cannot post jobs or see restricted portfolios until approved
Admin (Career Office)	Account created by the university with a predefined login	Assigns roles, approves, archives, sees analytics
Maintenance team	Account created by Admin	Logs, configuration, authentication management
Email rules (match the part after @ exactly, never "ends with")
Student: YYYY-S-DD-NNN@std.ewubd.edu, for example 2024-3-60-044@std.ewubd.edu. Pattern: ^\d{4}-\d-\d{2}-\d{3}@std\.ewubd\.edu$. The ID before @ fills the University ID field. Check this pattern against real IDs before release.
Faculty: name@ewubd.edu. The domain must equal exactly ewubd.edu. A @std.ewubd.edu address must never pass as faculty.
Alumni: EWU does not give graduates an alumni email. Two paths:
Graduating student: the account already has a verified student email and ID. After graduation the user adds a personal email, and Admin changes the role to Alumni. History stays on the account.
Past graduate with no account: signs up with a personal email, confirms it with a code, enters student ID, batch and graduation year. Admin checks these against graduate records before approval.
Student personal email: ask every student to add a personal email while still a student, so they keep access after graduation.
Sign-up flow
Choose role, fill the form (name, email, mobile, ID or batch, department or organization, password, preferred language English or Bangla).
Check the role-specific email rule. Reject early with a clear message.
Send a confirmation code or link to that mailbox. The account activates only after confirmation.
Faculty, alumni (past graduates) and employers wait in the Admin approval queue. They can log in but see a "pending verification" state and none of the restricted features.
Admin approves or rejects with a reason. The user is notified.

Other account rules: log in with email and password; lock the account after 5 failed attempts; warn 2 minutes before a 30-minute inactivity timeout; password recovery by email link or by mobile OTP (valid 1 minute); profile update for contact details, password, profile details, language, privacy settings.

6. Permissions summary
Feature	Student	Faculty	Alumni	Employer	Admin
Search capstone archive, browse topics	yes	yes	no	no	yes
Idea Board (post, comment)	post, comment	review, advise	no	no	view
Submit proposals and milestones	yes	no	no	no	view
Review proposals, give feedback	no	yes (own supervision)	no	no	view
Portfolio and CV	owner	view if allowed	no	view if allowed	view
Post and manage jobs	no	no	no	yes (approved)	approve
Apply to jobs	yes	no	no	no	no
Alumni directory and mentorship requests	search, request	no	profile, respond	no	verify
Meetup (RSVP, book slot)	yes	no	register, set slots	no	configure
Research openings, pitches, resources	apply, pitch	PI tools if is_researcher	no	no	analytics
Verification queue, archive, analytics	no	no	no	no	yes

Enforce permissions on the server for every request, not only by hiding buttons.

7. Feature rules by module

Numbers refer to the Usage Scenario sections.

7.1 Capstone (2.1 to 2.5)
Archive search filters: domain, technology, supervisor, year. Each record shows abstract, tools, results, limitations, future work, report and GitHub links.
Faculty publish topics (supervisor, required skills, remaining slots) and close them when slots are full.
Idea Board: students post rough ideas, peers comment, faculty give structured advice.
Originality check: when an idea or proposal is submitted, compare title, keywords and abstract with archived projects. Flag similar ones and show their Limitations and Future Work. (Start with full-text search plus keyword overlap scoring; document the method used.)
Proposal statuses: Submitted, Under Review, Revision Requested, Approved, Rejected. Student or team submits with members, abstract and preferred supervisor. Deadline checked with server time. Draft auto-saved every 30 seconds. Immediate confirmation of receipt.
Milestones (proposal document, progress reports, final report, demo or code links) as PDF or ZIP up to 25 MB. One shared project record for supervisor and team with all files and feedback.
Archiving by Admin requires Limitations and Future Work metadata. Refuse to archive without it.
7.2 Career (3.1 to 3.7)
Portfolio and CV builder: projects, internships, skills, certifications, ECAs, work experience.
Portfolio visibility: private, visible to all verified portal users, or visible to verified employers only. The student can change it at any time. Enforce it in every API endpoint, including search and file download.
Employers create, edit and close postings (eligibility, deadline, optional official recruitment email). Admin approves each posting before publication. Expired listings close automatically.
Student search filters: field, skills, company, location or remote, duration, paid or unpaid, deadline.
Apply with CV and portfolio. Deadline by server time. Only the employer applied to can see that applicant's CV and restricted portfolio.
Application statuses: Applied, Shortlisted, Interview, Offered, Rejected. Notify the student on every change. Employers can schedule interviews.
Direct contact: show an employer's recruitment email only if the employer opted in to direct outreach.
Credit internship: student request, Admin approves, faculty supervisor assigned, student uploads progress logs, supervisor reviews, employer submits final evaluation, supervisor gives marks, completion certificate stored in the student's portfolio.
Venture Board: student founders post co-founder or early-employee roles; other students apply with portfolios.
7.3 Alumni (4.1 to 4.3)
Profile fields: batch, position, organization, career path, higher studies. Each field has a privacy toggle. By default only the organization is public.
Preferred contact method: in-platform request, LinkedIn or email. Personal phone and email are never shown unless the alumnus sets that channel to public.
Students search verified alumni by company, industry, role, batch or expertise and send structured mentorship or referral requests. Alumni accept or decline, and can post in the alumni-student community feed.
Annual Meetup (part of the Alumni module): Admin configures the schedule; alumni register, create a showcase profile and 1-on-1 slots; students RSVP, browse businesses and book slots. Booking uses a database transaction with row locking so a slot can never be double-booked; a failed booking rolls back within 2 seconds; both sides get a confirmation notification. Add a unique constraint on the booking as a second safety net. Optional later idea: QR check-in on the day.
7.4 Research (5.1 to 5.4)
Students view faculty expertise by topic (AI, Software Engineering, Networking, Data Science and others) with active and past research.
PIs manage topic tags, post RA openings, review applications, assign team roles. Students apply for RA positions or ask the original supervisor to continue or extend completed research; the PI approves or declines.
Students pitch topics, PIs can claim and mentor them; topic-tagged discussion forum; PIs upload beginner hand-notes and tutorials.
Researchers log publications and funding calls. The system detects duplicates and keeps an edit version history.
7.5 Admin and maintenance (8.1 to 8.3)
One approval queue for: employers, faculty, past-graduate alumni, job postings, credit-internship requests. Approve or reject with a reason; notify the requester.
Dashboards: internship placements, internship-to-job conversion rate, alumni career distribution ("Where Are They Now"), departmental research output.
Maintenance console: role-based authentication management, error logs, configuration.
7.6 Notifications (6)
Channels: in-app, email, SMS. Languages: English and Bangla (use the user's saved preference).
Events: account verification, proposal decisions, supervisor feedback, application status changes, internship log reviews, mentorship requests, meetup slot confirmations.
Log every message and delivery status in D6.
8. Design direction
Style reference: codehelp.in. Clean, modern, light and dark theme toggle, rounded cards, strong headline with a clear call to action, a dashboard preview on the home page.
Home page: hero (what the portal is, Sign Up and Login buttons), dashboard preview, module cards (Capstone Archive, Idea Board, Jobs and Internships, Alumni Directory, Annual Meetup, Faculty Expertise, Research Openings), "Where Are They Now" alumni stories, how verification works, FAQ, footer. No pricing section.
App: a role-based sidebar (each role sees only its own menu), top bar with search, notifications bell, theme toggle and English/Bangla switch.
Reuse the same layout, cards, tables and forms across modules.
Mobile first. Students mostly use phones. The sidebar collapses properly, tables scroll or turn into cards.
Bangla: use a font with proper Bengali support (for example Noto Sans Bengali). Test long Bangla text in forms, tables and notifications.
Accessibility: WCAG 2.1 AA for the portfolio builder, search pages and application tracker.
Credit any template or font licenses in the footer or a LICENSES.md.
9. Cross-cutting rules
Server time decides all deadlines (proposals, milestones, applications, research bids).
Uploads: capstone milestones accept PDF or ZIP up to 25 MB. CVs, certificates and hand-notes accept only listed MIME types. Check by content, not just extension. Scan every file through a MalwareScanner interface (ClamAV adapter in production, stub in development) before storing.
Failed uploads are never penalized: a failed upload is not a submission. Keep the draft and allow retry. Assumption: a retry within a configurable grace window (default 15 minutes) of an attempt that began before the deadline is accepted.
Auto-save form drafts every 30 seconds (proposals, idea pitches, internship logs, research bids). Keep reviews and evaluations as local drafts in the browser and retry automatically after a brief network drop.
Audit log: record all approvals, evaluations and publication edits. Keep for 3 years. Admin and Maintenance can read it; nobody can edit it.
Privacy: encrypt in transit (TLS 1.2+) and personal data and portfolios at rest. Never put personal phone or email into API responses unless the owner made that channel public.
Email, SMS and malware scanner are outside services. Build them behind interfaces. In development, log email and SMS to the console instead of sending.
10. Non-functional targets
Area	Target
Page speed	Core pages under 3 seconds and search under 2 seconds at 500 concurrent users
Peak load	1,000 concurrent users during deadlines, 95% of requests under 3 seconds
Mobile	Responsive, core pages under 5 seconds on 3G, initial page weight under 500 KB, installable as a PWA
Language	English and Bangla (Unicode) everywhere
Availability	99.5% monthly uptime, 99.9% in key weeks
Scale	At least 10,000 accounts and 10,000+ archived records without redesign
Backup	Daily full and hourly incremental backups with off-site copy; restore within 4 hours with at most 1 hour of data loss
Security	RBAC, Argon2 or bcrypt, lockout after 5 failures, TLS 1.2+, encryption at rest
Browsers	Latest two versions of Chrome, Firefox, Edge, Safari (desktop and mobile)
Budget	Annual maintenance within BDT 5,000 to 15,000. Prefer free or cheap, widely available hosting and services.
11. Build phases

For each phase finish the listed checks before starting the next.

Phase 0: Foundation Repo layout, MySQL migrations for D1 and D7, auth with RBAC middleware, audit logger, i18n (English and Bangla), PWA shell, theme toggle, notification and file service stubs, CI that runs lint and tests. Check: a user can log in, role middleware blocks other roles, audit entries are written.

Phase 1: Accounts, verification and Admin queue Sign-up for every role, email-domain rules, mailbox confirmation, login with lockout and timeout warning, password recovery, profile update, Admin approval queue (needed early for employers, faculty and alumni). Check: a @std.ewubd.edu address cannot register as faculty; unverified accounts cannot reach restricted features.

Phase 2: Capstone Archive and search, topics, Idea Board, originality check, proposals, milestones with file service, shared project record, archiving with required Limitations and Future Work. Check: deadline uses server time; archive without Limitations and Future Work is refused.

Phase 3: Career Portfolio with visibility rules, employer postings with Admin approval, search and apply, application tracking, direct contact, credit internship, Venture Board. Check: a portfolio set to private is invisible through every endpoint; an employer cannot open another employer's applicants.

Phase 4: Alumni and Meetup Alumni profile and field privacy, search, mentorship, feed, meetup setup, slot booking with transaction locking. Check: 50 parallel booking attempts on one slot produce exactly one booking.

Phase 5: Research Faculty expertise, RA openings and applications, continuation requests, topic pitching, forum, resources, publications and funding with duplicate detection and version history.

Phase 6: Analytics and administration Dashboards, maintenance console, configuration tools.

Phase 7: Hardening Load test (1,000 concurrent users), WCAG 2.1 AA check, Lighthouse and 3G check, backup and restore drill, browser matrix, security review (OWASP top 10), final documentation.

12. Differences from /docs (update the documents or note them in the report)
Project name is now "Integrated University Capstone, Career, Alumni & Research Portal". The Activity Diagram, Use Case document, Sequence and Component document and Level 1 DFD image still say Smart University Ecosystem Platform.
Student and faculty verification is by email domain plus mailbox confirmation. The documents say they are checked against the EWU database and sign in with EWU credentials.
Faculty accounts also need Admin confirmation.
Alumni verification has two paths (graduating student conversion, past-graduate Admin check). Alumni still cannot be verified through an alumni email because none exists.
Failed-upload grace window and the originality-check method are design decisions not fixed in the documents.
13. Reference projects (study only)

Cloned into /references (gitignored). Purpose: see screen layouts, table designs and flows. Do not copy code. Check each license first; GPL-3.0 code (Placement-Manager) would force the same license on anything copied.

Module	Reference
Alumni (including Meetup)	Alumini; Alumni Management System
Career (including employer verification)	College Placement Management System; Career Information and Recruitment Portal
Capstone	Capstone Portal Showcase (screenshots only)
Research	none; build from use cases 5.1 to 5.4

For each reference, write docs/notes-<name>.md with its screens, tables, flows and security weaknesses, then compare with our use cases.

14. Open items
Team split and deadline are not decided yet.
Check real EWU student and faculty email formats against more examples.
Confirm with the supervisor that the system may send real email to university addresses; until then log codes to the console.
Choose and justify the data-access library and the originality-check method in the Phase 0 and Phase 2 plans.