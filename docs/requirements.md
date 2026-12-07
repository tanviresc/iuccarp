# Requirements (Chapter 2 of the CSE347 Mini-Project Report)

Integrated University Capstone, Career, Alumni & Research Portal.

Built from the Stakeholder Requirements Specification, the Usage Scenario and the decisions made during planning. The numbers follow the course template (FR-01, NFR-01, DR-01, CON-01).

**How to read this file**

- **Priority:** High, Medium, Low. Converted from the MoSCoW levels of the stakeholder document (Must = High, Should = Medium, Could = Low).
- **Tier (prototype):** build order for the one-week showcase, as in section 2A of `PROJECT_SPEC.md`. Tier 1 and Tier 2 are built. Tier 3 is designed but may be left for later and then listed under Scope and Exclusions and Future Improvements. You can delete this column when you paste the table into the report, or keep it to show scope.
- **Related actor / workflow:** actor and the Usage Scenario section (UC x.x). Activity diagrams use the same numbers.
- **Test IDs:** name every automated test after the requirement: `TC-FR-05-1`, `TC-FR-05-2`, `TC-NFR-03-1`. Chapter 5 (traceability) is then filled from these names.
- FR-34 to FR-38 do not appear in the stakeholder table. They come from the Usage Scenario (account management and notifications) and from the verification decisions made during planning.

---

## 2.1 Functional Requirements

| ID | Functional requirement | Priority | Related actor / workflow | Acceptance criteria | Tier |
|---|---|---|---|---|---|
| FR-01 | The system shall provide a searchable archive of past capstone projects, filterable by domain, technology, supervisor and year, showing abstract, tools, results, limitations, future work and report/GitHub links. | High | Student, UC 2.1 | Each filter returns only matching projects. Opening a record shows every listed field. The seeded archive contains at least 15 projects. | 1 |
| FR-02 | The system shall let students browse capstone topics published by faculty, showing supervisor, required skills and remaining supervision slots. | High | Student, UC 2.1 | The list shows supervisor, skills and remaining slots. Remaining slots = total slots minus approved proposals. A closed topic is not offered for new proposals. | 1 |
| FR-03 | The system shall provide a pre-proposal Idea Board where students post rough ideas and faculty give structured advice (peer comments are an extension). | Medium | Student, Faculty, UC 2.2 | A posted idea appears on the board. Faculty advice on an idea is visible to its author. | 2 |
| FR-04 | The system shall compare a submitted idea or proposal with archived projects by title, keywords and abstract, flag similar projects and show their Limitations and Future Work. | Medium | Student, UC 2.2 | An idea that matches a seeded archived project shows that project flagged together with its limitations and future work. An unrelated idea shows no flag. (Prototype: keyword matching.) | 2 |
| FR-05 | The system shall let a student or team submit a formal capstone proposal (members, abstract, preferred supervisor) and track its approval status in real time. | High | Student, UC 2.3 | After submission a receipt appears at once with status Submitted. The supervisor's decision (Under Review, Revision Requested, Approved, Rejected) is visible to every team member. A submission after the deadline (server time) is refused. A draft is auto-saved every 30 seconds. | 1 |
| FR-06 | The system shall let a team submit milestones (proposal document, progress reports, final report, demo/code links) and view supervisor feedback in one shared project record. | High | Student, UC 2.4 | A PDF or ZIP up to 25 MB is accepted. Other types or larger files are rejected with a message. Feedback appears in the same record. Only the team and its supervisor can open the record. | 1 |
| FR-07 | The system shall provide a Digital Portfolio and CV builder for projects, internships, skills, certifications, ECAs and work experience. | High | Student, UC 3.1 | A student can add, edit and delete each item type. The saved portfolio shows all items. | 1 |
| FR-08 | The system shall let each student set portfolio visibility to private, visible to all portal users, or visible to verified employers only, and change it at any time. | High | Student, UC 3.1 | With Private, other roles get access denied from both the page and the API. After switching to verified employers only, an approved employer can open it and another student cannot. The change applies immediately. | 1 |
| FR-09 | The system shall let students search and filter verified job and internship listings by field, skills, company, location or remote mode, duration, paid or unpaid, and deadline. | High | Student, UC 3.3 | Each filter narrows the results correctly. Only published (Admin-approved) postings appear. | 1 |
| FR-10 | The system shall let students apply with their CV and portfolio and track the status Applied, Shortlisted, Interview, Offered or Rejected. | High | Student, UC 3.3, 3.4 | An application after the deadline (server time) is refused. A second application to the same posting is refused. Every status change by the employer is visible to the student and creates a notification. | 1 |
| FR-11 | The system shall show an employer's official recruitment email to students only if that employer opted in to direct outreach. | Low | Student, UC 3.5 | The email of an opted-in employer is shown. The email of an employer who did not opt in never appears on any page or in any API response. | 2 |
| FR-12 | The system shall provide a Student Startup and Venture Board where founders post co-founder or early-employee roles and other students apply with their portfolios. | Medium | Student, UC 3.7 | A posted role appears on the board. A student can apply once. The founder sees the applicants. | 3 |
| FR-13 | The system shall let students request internship-for-credit approval, upload periodic progress logs for the assigned faculty supervisor and store the completion certificate in their portfolio. | Medium | Student, Admin, UC 3.6 | Admin approval assigns a supervisor. Logs are visible to the supervisor. The certificate appears in the portfolio after completion. | 3 |
| FR-14 | The system shall let students search verified alumni by company, industry, role, batch or expertise and send structured mentorship or referral requests. | Medium | Student, UC 4.2 | Results contain only verified alumni and only the fields they made visible. A sent request appears in the alumnus's inbox. | 2 |
| FR-15 | The system shall let students RSVP to the Annual Student-Alumni Meetup, browse participating alumni businesses and book 1-on-1 slots. | Medium | Student, UC 4.3 | Booking an open slot succeeds and both sides are notified. A second booking of the same slot fails. A failed booking is rolled back within 2 seconds. | 2 |
| FR-16 | The system shall show faculty research proficiency profiles by topic (AI, Software Engineering, Networking, Data Science) with each member's active and past research. | High | Student, UC 5.1 | Choosing a topic lists matching faculty with their active and completed research projects. | 2 |
| FR-17 | The system shall let students apply to open Research Assistant positions or request permission to continue or extend completed research. | Medium | Student, UC 5.2 | An application or request reaches the PI. A student cannot apply twice to the same opening. | 2 |
| FR-18 | The system shall let students pitch research topics for faculty adoption, join a topic-tagged discussion forum and access a repository of beginner research notes and tutorials. | Medium | Student, UC 5.3 | A pitch appears to PIs. Forum posts are tagged by domain. Uploaded resources can be opened by students. | 3 |
| FR-19 | The system shall let faculty publish, update and close capstone topics, post advice on ideas, and accept, reject or request revision of proposals. | High | Faculty, UC 2.1 to 2.3 | A topic can be published and closed. A decision changes the proposal status and notifies the team. Only the chosen supervisor can decide. | 1 |
| FR-20 | The system shall keep each supervised team's proposal, milestone files and feedback in one shared record visible to the supervisor and the team. | High | Faculty, UC 2.4 | The record lists proposal, submissions and feedback in order. Users outside the team and supervisor get access denied. | 1 |
| FR-21 | The system shall let faculty internship supervisors review progress logs and submit the final academic evaluation and marks. | High | Faculty, UC 3.6 | A supervisor can review each log and record marks. Marks are visible to the student after submission. | 3 |
| FR-22 | The system shall let researchers manage their topic proficiency tags, post RA openings, review applications and claim student-pitched topics. | Medium | Researcher/PI, UC 5.2, 5.3 | Tags appear on the faculty profile. A posted opening is visible to students. A PI can accept or decline an application. | 2 |
| FR-23 | The system shall let PIs approve or decline continuation requests, assign team roles and upload beginner research notes. | Medium | Researcher/PI, UC 5.2, 5.3 | The decision is stored and the student is notified. An assigned role appears on the student's research record. | 2 |
| FR-24 | The system shall let researchers log publications and funding calls, detect duplicates and keep an edit version history. | Medium | Researcher/PI, UC 5.4 | A duplicate DOI or duplicate funding call is rejected with a warning. Each edit creates a new version. | 3 |
| FR-25 | The system shall let alumni maintain a profile (batch, position, organization, career path, higher studies) with a privacy toggle per field and a preferred contact method. | High | Alumni, UC 4.1 | The organization is public by default. Phone and email never appear on any page or API response unless set to public. Changing a toggle takes effect immediately. | 2 |
| FR-26 | The system shall let alumni accept or decline mentorship requests and post career paths, advice or job referrals in the community feed. | Medium | Alumni, UC 4.2 | The student is notified of the answer. A feed post is visible to students. | 2 |
| FR-27 | The system shall let alumni register for the Annual Meetup, create a business showcase and manage 1-on-1 slots. | Medium | Alumni, UC 4.3 | A registered alumnus's showcase and slots appear to students. | 2 |
| FR-28 | The system shall let verified employers create, edit and close postings with eligibility and deadline, and optionally show a recruitment email. | High | Employer, UC 3.2 | A new posting is not visible to students until Admin approves it. A closed or expired posting disappears from search. | 1 |
| FR-29 | The system shall let employers review applicants, update hiring status, schedule interviews, view portfolios shared with verified employers and submit final intern evaluations. | High | Employer, UC 3.4 | An employer sees only applicants of their own postings. A status change is saved and notified. | 1 |
| FR-30 | The system shall let Admin verify employers and alumni, approve postings before publication and close expired listings automatically. | High | Admin, UC 1.2, 3.2, 8.1 | Pending items appear in the approval queue. Approve or reject stores a reason and notifies the requester. An unverified user cannot post jobs or appear in the alumni directory. | 1 |
| FR-31 | The system shall let Admin archive completed capstone projects (Limitations and Future Work required), approve credit-internship requests and configure the Annual Meetup schedule. | High | Admin, UC 2.5, 3.6, 4.3 | Archiving without Limitations or Future Work is refused. An archived project becomes searchable. A configured meetup appears to alumni and students. | 1 |
| FR-32 | The system shall provide dashboards for internship placements, internship-to-job conversion rates, alumni career distribution and departmental research output. | Medium | Admin, UC 8.2 | Dashboard figures equal the database counts for the seeded data. (Prototype: basic counts.) | 2 |
| FR-33 | The system shall provide maintenance tools for role-based authentication, error logs and configuration. | High | Maintenance team, UC 8.3 | A maintenance user can read the error log and change configuration. Other roles cannot. | 1 |
| FR-34 | The system shall create accounts with one role each and verify them: students with a student email, faculty with a faculty email, alumni by the alumni paths, and employers by Admin approval. | High | All roles, UC 1.1, 1.2 | A student address must match `YYYY-S-DD-NNN@std.ewubd.edu`. A faculty address must have the domain exactly `ewubd.edu`, so a `std.ewubd.edu` address is rejected as faculty. An account becomes active only after the mailbox code is confirmed. Faculty, employer and past-graduate alumni accounts stay pending until Admin approval. | 1 |
| FR-35 | The system shall let users log in, lock an account after 5 failed attempts, show only role-allowed pages, and warn 2 minutes before a 30-minute inactivity timeout. | High | All roles, UC 1.5 | The 5th failed attempt locks the account. Each role sees only its own menu and pages. The warning appears after 28 minutes without activity. | 1 |
| FR-36 | The system shall let users recover a forgotten password by email link or by mobile OTP valid for 1 minute. | Medium | All roles, UC 1.4 | A valid link or OTP allows a new password. An OTP older than 1 minute is rejected. (Prototype: OTP logged to the console.) | 1 |
| FR-37 | The system shall let users update contact details, password, profile details, language and privacy settings. | Medium | All roles, UC 1.3 | Valid changes are saved and confirmed. Invalid values show an error and nothing is saved. | 1 |
| FR-38 | The system shall send in-app, email and SMS notifications in English or Bangla for verification, proposal decisions, feedback, application status changes, log reviews, mentorship requests and meetup confirmations. | High | All roles, UC 6 | Each listed event creates a notification in the user's chosen language. The delivery status is stored. (Prototype: email and SMS are logged to the console.) | 1 |

Counts: 38 functional requirements. Tier 1: 20, Tier 2: 13, Tier 3: 5 (FR-12, FR-13, FR-18, FR-21, FR-24).

---

## 2.2 Non-Functional Requirements

| ID | Quality attribute | Requirement / measurable target | How it will be checked | Prototype scope |
|---|---|---|---|---|
| NFR-01 | Performance | At up to 500 concurrent users, core pages load within 3 seconds and search or filter queries return within 2 seconds. | Load test (k6 or JMeter). In the prototype: timing with browser developer tools on seeded data. | Partial |
| NFR-02 | Performance (peak) | At least 1,000 concurrent users during proposal deadlines, internship drives and meetup booking, with 95% of requests under 3 seconds. | Load test with 1,000 virtual users. | Future |
| NFR-03 | Data integrity | No meetup slot can be double-booked. Failed booking attempts are rolled back within 2 seconds. | Automated test with 50 parallel booking requests on one slot: exactly one succeeds. | Implemented |
| NFR-04 | Mobile and low bandwidth | Fully responsive on mobile browsers. Core pages load within 5 seconds on 3G with initial page weight under 500 KB. Installable as a PWA. | Lighthouse with 3G throttling. Manual test on a phone. | Partial |
| NFR-05 | Localization | English and Bangla (Unicode) in interfaces, abstracts, forums and notifications. | Review of main screens in both languages. Bangla text saved and read back correctly. | Implemented |
| NFR-06 | Fairness and upload security | Deadlines are checked with server time. Uploads are PDF or ZIP up to 25 MB. Receipt is confirmed immediately. A failed network upload is never penalized. | Tests: deadline passed, oversized file, wrong type, interrupted upload with retry. | Implemented |
| NFR-07 | Privacy and encryption | Data is encrypted in transit (TLS 1.2+) and at rest. Portfolio visibility rules are enforced on every API endpoint. | API tests with several roles against a private portfolio. TLS and storage configuration review. | Partial (visibility implemented; TLS and encryption at rest at deployment) |
| NFR-08 | Usability (draft safety) | Forms auto-save every 30 seconds. Users are warned 2 minutes before a 30-minute inactivity timeout. | Manual timing test. | Implemented (proposals) |
| NFR-09 | Accessibility | Key workflows (portfolio builder, search, application tracker) meet WCAG 2.1 Level AA. | Lighthouse and axe checks, keyboard-only walkthrough. | Partial |
| NFR-10 | Resilience | Faculty drafts of reviews and evaluations are kept in the browser and retried after a short network drop. | Manual test: go offline while writing, reconnect. | Future |
| NFR-11 | Privacy (alumni) | An alumnus's personal phone and email are never exposed unless that channel is set to public. | API response test for every endpoint that returns alumni data. | Implemented |
| NFR-12 | Authorization (employer access) | An applicant's CV and restricted portfolio are accessible only to the verified employer the student applied to. | Test: another employer requests the file and receives access denied. | Implemented |
| NFR-13 | Availability | At least 99.5% monthly uptime, 99.9% during capstone weeks, internship drives and the Annual Meetup. | Uptime monitoring after deployment. | Future |
| NFR-14 | Security (authentication) | Role-based access control. Passwords hashed with Argon2 or bcrypt. Account locked after 5 failed logins. | Code review and tests of lockout and role checks. | Implemented |
| NFR-15 | Auditability | All approvals, evaluations and publication edits are logged and kept for 3 years. Log entries cannot be edited. | Test that each action writes an audit row. Database permission review. | Implemented (logging); retention is a policy |
| NFR-16 | Malware safety | Uploads are limited to permitted MIME types and scanned for malware before storage. | Upload the standard EICAR test file and confirm rejection. | Partial (type check; scanner is a stub) |
| NFR-17 | Scalability | At least 10,000 accounts and 10,000+ archived, research and job records without redesign. | Seed 10,000 rows and run the main queries with indexes. | Partial (schema and indexes) |
| NFR-18 | Backup and recovery | Daily full and hourly incremental backups with off-site copy. Full service restored within 4 hours with at most 1 hour of data loss. | Restore drill on a test server. | Future |
| NFR-19 | Compatibility | Runs on the latest two versions of Chrome, Firefox, Edge and Safari, on desktop and mobile. | Manual test matrix. | Partial |
| NFR-20 | Maintainability and cost | Modular architecture, one module per component in the component diagram. Annual maintenance cost within BDT 5,000 to 15,000. | Architecture review against the component diagram. Hosting cost estimate in the report. | Implemented (modules); estimate in report |

---

## 2.3 Domain Requirements

Functional requirements that also express rules of the university domain (identity, academic process, ethics and data protection).

| ID | Domain rule | Mapped requirements | Source |
|---|---|---|---|
| DR-01 | University identity: student and faculty identity comes from EWU email addresses (student ID in the address). | FR-34, FR-35 | EWU email structure; Usage Scenario 1.1, 1.2 |
| DR-02 | Capstone follows a supervised lifecycle: proposal, approval by a supervisor, periodic milestones with feedback. | FR-05, FR-06, FR-19, FR-20 | Faculty interview; Usage Scenario 2.3, 2.4 |
| DR-03 | Every archived capstone must record Limitations and Future Work so later students can build on it. | FR-01, FR-04, FR-31 | Stakeholder requirement; Usage Scenario 2.5 |
| DR-04 | Credit internships need Career Office approval, a faculty supervisor, an employer evaluation and academic marks. | FR-13, FR-21, FR-31 | Usage Scenario 3.6 |
| DR-05 | The Career Office verifies employers and alumni before they can hire or appear in the directory. | FR-30, FR-34 | Usage Scenario 1.2, 8.1 |
| DR-06 | Deadlines are the same for everyone and use server time. | FR-05, FR-06, FR-10, NFR-06 | Usage Scenario 2.3, 3.3 |
| DR-07 | Students and alumni control who can see their personal data. | FR-08, FR-25, NFR-07, NFR-11, NFR-12 | Student and alumni interviews |
| DR-08 | Approvals, evaluations and publication edits are kept in an audit log for 3 years. | NFR-15 | Stakeholder requirement |

Check the exact university policy behind DR-01 to DR-08 with your instructor or the Career Office before citing it as official policy in the report.

---

## 2.4 Conflicting Requirements and Trade-offs

| ID | Competing needs / stakeholders | Options considered | Selected compromise and justification | Acceptance / evaluation criteria |
|---|---|---|---|---|
| CON-01 | Alumni privacy vs students' need to find and contact alumni. | A: show full alumni profiles to all students. B: hide everything. C: field-level privacy with in-platform contact. | C. Only the organization is public by default. Alumni toggle each field and choose how to be contacted. Students can still search by company, industry, role, batch and expertise. Matches the alumni interview. | Test: no personal phone or email in any response unless public (NFR-11). Students can still find a seeded alumnus by company. |
| CON-02 | Easy sign-up (students, faculty) vs strict verification (Career Office). | A: Admin approves every account. B: no verification. C: email-domain check with mailbox confirmation, Admin approval only where no university email exists. | C. Students are active within minutes. Admin workload is limited to faculty, employers and past-graduate alumni. | A student account activates after code confirmation without Admin action. A `std.ewubd.edu` address cannot register as faculty (FR-34). |
| CON-03 | Student control of portfolios vs employers' wish to see all candidates. | A: all portfolios public. B: all private. C: three visibility levels, plus CV access for the employer applied to. | C. The student decides. Employers always see the application CV for their own postings. | Tests in FR-08 and NFR-12 pass for every role. |
| CON-04 | Students' wish for direct employer contact vs employers' wish not to be flooded. | A: show every HR email. B: show none. C: show only if the employer opts in. | C. Respects employers and still allows direct contact where welcome. | Email appears only for opted-in employers (FR-11). |
| CON-05 | Strict file security and 25 MB limit vs students on slow mobile connections. | A: any file type and size. B: strict limits without recovery. C: PDF or ZIP up to 25 MB, drafts kept, retry without penalty. | C. Protects the system and keeps submissions fair. | Interrupted upload can be retried before the deadline without penalty (NFR-06). |
| CON-06 | Admin approval of every posting (trust) vs employers' wish to publish fast. | A: auto-publish. B: Admin approves every posting. C: only verified employers may post, and Admin approves each posting. | C for the prototype. Trusted-employer auto-approval is a future improvement. | No posting is visible before approval (FR-28, FR-30). |
| CON-07 | Feature scope (all stakeholders) vs one week and one developer. | A: build everything. B: build a core and document the rest. | B. Tier 1 and 2 are built and tested. Tier 3 is designed and listed as future work. | All four demo flows work end to end. Scope and Exclusions table matches the tiers. |
