# ER Model and Database Description

Integrated University Capstone, Career, Alumni & Research Portal (CSE347).
This file is generated from one model, so the diagrams, tables and the database must all match it.

**For the agent:** implement the schema in this file exactly (MySQL 8, InnoDB, utf8mb4). Use the table and column names as written. If something must change, say so in the plan and wait for approval. Tiers match section 2A of `PROJECT_SPEC.md`: Tier 1 and 2 tables are built for the showcase, Tier 3 tables are designed now but may be created later.

Entities: 58 (Tier 1: 31, Tier 2: 15, Tier 3: 12).

## Notation

- `PK` primary key, `FK` foreign key, `UQ` unique, `?` nullable.
- Cardinality shown as parent side to child side: `1` exactly one, `0..1` zero or one, `0..*` zero or many.
- Crow's foot notation in the diagrams: a bar means one, a circle means zero, a three-pronged foot means many.

## Diagrams

| File | Content |
|---|---|
| `er-0-overview.png` | All entities (names only) and their relationships |
| `er-1-accounts.png` | Accounts and Verification: attributes, keys and relationships (grey boxes are entities detailed in another diagram) |
| `er-2-system.png` | System Services and Lookups: attributes, keys and relationships (grey boxes are entities detailed in another diagram) |
| `er-3-capstone.png` | Capstone: attributes, keys and relationships (grey boxes are entities detailed in another diagram) |
| `er-4-career.png` | Career and Internship: attributes, keys and relationships (grey boxes are entities detailed in another diagram) |
| `er-5-alumni.png` | Alumni and Meetup: attributes, keys and relationships (grey boxes are entities detailed in another diagram) |
| `er-6-research.png` | Research: attributes, keys and relationships (grey boxes are entities detailed in another diagram) |

The overview leaves out the lines that start at the hub entities (`user`, the four profile tables, `department`, `domain`, `technology`, `skill`) to stay readable. Every relationship is shown in the module diagrams and listed in the relationship table below.

## Normalization notes (CSE 302)

- **1NF:** every column is atomic. Repeating groups are separate tables (for example `portfolio_item`, `milestone`, `interview`). Many-to-many relationships are resolved with link tables: `team_member`, `archive_technology`, `portfolio_skill`, `posting_skill`, `faculty_expertise`, `meetup_rsvp`, `venture_application`.
- **2NF:** in tables with a composite primary key, every other column depends on the whole key (for example `alumni_field_privacy.visibility` depends on both the alumnus and the field).
- **3NF:** no non-key column depends on another non-key column. Role-specific data lives in profile tables instead of nullable columns on `user`. Lookups (`department`, `domain`, `technology`, `skill`) are separate tables. Remaining capstone slots and application counts are calculated by queries and not stored.
- **Specialization:** `student_profile`, `faculty_profile`, `alumni_profile` and `employer_profile` use the same key as `user` (one-to-one). A researcher/PI is a faculty member with `is_researcher = true`.
- **Deliberate duplication:** `archived_project` stores its own title and abstract (a snapshot), because the archive also holds past projects that were never in the system, and must not change if a proposal is edited later.

## Business rules enforced by the database

- `user.email` is unique. Email domain rules (student, faculty) are checked by the application before insert.
- `slot_booking.slot_id` is unique, so a meetup slot can never be booked twice. Booking also uses a transaction with `SELECT ... FOR UPDATE` on `meetup_slot`.
- `archived_project.limitations` and `archived_project.future_work` are `NOT NULL` (and must not be empty text).
- `application` is unique on (`posting_id`, `student_id`). `ra_application` is unique on (`opening_id`, `student_id`).
- `portfolio.student_id` is unique: one portfolio per student.
- `audit_log` is append-only: `BEFORE UPDATE` and `BEFORE DELETE` triggers reject changes, and the application account has no `UPDATE` or `DELETE` permission on it. `retain_until` is `created_at` plus 3 years.
- `user.mobile_encrypted` holds the mobile number encrypted by the application (AES-256-GCM). The key comes from `.env`, never from the database.
- `user_sessions` stores only the SHA-256 hash of the session token. Sessions expire after 30 minutes of inactivity (sliding) and can be revoked.
- Deadlines are compared with the database server time (`NOW()`), never with the client clock.

### Composite unique constraints

| Table | Columns | Meaning |
|---|---|---|
| `application` | posting_id, student_id | A student can apply to a posting only once. |
| `business_showcase` | meetup_id, alumnus_id | One showcase per alumnus per meetup. |
| `ra_application` | opening_id, student_id | A student can apply to an opening only once. |
| `publication_version` | publication_id, version_no | Version numbers are unique per publication. |
| `funding_call` | title, agency, deadline_date | Blocks duplicate funding calls. |
| `funding_call_version` | call_id, version_no | Version numbers are unique per funding call. |

## Tables

### Accounts and Verification

#### `department` (Tier 1)

Academic departments (shared lookup).

| Column | Type | Constraints |
|---|---|---|
| `department_id` | int | PK, NOT NULL |
| `name` | varchar(100) | UQ, NOT NULL |
| `code` | varchar(10) | UQ, NOT NULL |

#### `user` (Tier 1)

One row per account. One role per account.

| Column | Type | Constraints |
|---|---|---|
| `user_id` | int | PK, NOT NULL |
| `email` | varchar(255) | UQ, NOT NULL |
| `personal_email` | varchar(255) | NULL |
| `password_hash` | varchar(255) | NOT NULL |
| `role` | enum('student','faculty','alumni','employer','admin','maintenance') | NOT NULL |
| `full_name` | varchar(150) | NOT NULL |
| `mobile_encrypted` | varbinary(512) | NULL |
| `university_id` | varchar(20) | UQ, NULL |
| `preferred_language` | enum('en','bn') | NOT NULL |
| `status` | enum('pending_email','pending_admin','active','locked','rejected') | NOT NULL |
| `failed_login_count` | int | NOT NULL |
| `locked_until` | datetime | NULL |
| `email_verified_at` | datetime | NULL |
| `created_at` | datetime | NOT NULL |

#### `student_profile` (Tier 1)

Student-specific data (specialization of user).

| Column | Type | Constraints |
|---|---|---|
| `user_id` | int | PK, FK to `user`, NOT NULL |
| `department_id` | int | FK to `department`, NOT NULL |
| `admission_term` | varchar(20) | NOT NULL |
| `expected_graduation_year` | int | NULL |

#### `faculty_profile` (Tier 1)

Faculty-specific data. A researcher/PI is a faculty member with is_researcher = true.

| Column | Type | Constraints |
|---|---|---|
| `user_id` | int | PK, FK to `user`, NOT NULL |
| `department_id` | int | FK to `department`, NOT NULL |
| `designation` | varchar(100) | NOT NULL |
| `is_researcher` | boolean | NOT NULL |

#### `alumni_profile` (Tier 2)

Alumni-specific data and preferred contact method.

| Column | Type | Constraints |
|---|---|---|
| `user_id` | int | PK, FK to `user`, NOT NULL |
| `batch_year` | int | NOT NULL |
| `graduation_year` | int | NOT NULL |
| `current_position` | varchar(150) | NULL |
| `organization` | varchar(150) | NULL |
| `industry` | varchar(100) | NULL |
| `career_path` | text | NULL |
| `higher_studies` | text | NULL |
| `preferred_contact` | enum('in_platform','linkedin','email') | NOT NULL |
| `linkedin_url` | varchar(255) | NULL |

#### `employer_profile` (Tier 1)

Employer organisation data; becomes usable after Admin approval.

| Column | Type | Constraints |
|---|---|---|
| `user_id` | int | PK, FK to `user`, NOT NULL |
| `organization_name` | varchar(150) | NOT NULL |
| `industry` | varchar(100) | NULL |
| `website` | varchar(255) | NULL |
| `official_email` | varchar(255) | NOT NULL |
| `allows_direct_outreach` | boolean | NOT NULL |
| `recruitment_email` | varchar(255) | NULL |

#### `verification_request` (Tier 1)

Admin approval queue item (faculty, employer, past-graduate alumni, student-to-alumni).

| Column | Type | Constraints |
|---|---|---|
| `request_id` | int | PK, NOT NULL |
| `user_id` | int | FK to `user`, NOT NULL |
| `request_type` | enum('faculty','employer','alumni_past_graduate','student_to_alumni') | NOT NULL |
| `status` | enum('pending','approved','rejected') | NOT NULL |
| `submitted_at` | datetime | NOT NULL |
| `reviewed_by` | int | FK to `user`, NULL |
| `reviewed_at` | datetime | NULL |
| `decision_reason` | text | NULL |

#### `email_confirmation` (Tier 1)

One-time codes for mailbox confirmation and password recovery.

| Column | Type | Constraints |
|---|---|---|
| `confirmation_id` | int | PK, NOT NULL |
| `user_id` | int | FK to `user`, NOT NULL |
| `channel` | enum('email','sms') | NOT NULL |
| `purpose` | enum('signup','password_reset') | NOT NULL |
| `code_hash` | varchar(255) | NOT NULL |
| `expires_at` | datetime | NOT NULL |
| `used_at` | datetime | NULL |

#### `user_sessions` (Tier 1)

Server-side login sessions. Only a hash of the cookie token is stored.

| Column | Type | Constraints |
|---|---|---|
| `session_id` | char(36) | PK, NOT NULL |
| `user_id` | int | FK to `user`, NOT NULL |
| `token_hash` | char(64) | UQ, NOT NULL |
| `ip_address` | varchar(45) | NULL |
| `user_agent` | varchar(512) | NULL |
| `last_activity_at` | datetime | NOT NULL |
| `expires_at` | datetime | NOT NULL |
| `absolute_expires_at` | datetime | NOT NULL |
| `revoked_at` | datetime | NULL |
| `created_at` | datetime | NOT NULL |

### System Services and Lookups

#### `notification` (Tier 1)

Every in-app, email and SMS message and its delivery status (DFD store D6).

| Column | Type | Constraints |
|---|---|---|
| `notification_id` | int | PK, NOT NULL |
| `user_id` | int | FK to `user`, NOT NULL |
| `event_type` | varchar(50) | NOT NULL |
| `channel` | enum('in_app','email','sms') | NOT NULL |
| `language` | enum('en','bn') | NOT NULL |
| `title` | varchar(200) | NOT NULL |
| `body` | text | NOT NULL |
| `delivery_status` | enum('queued','sent','failed') | NOT NULL |
| `created_at` | datetime | NOT NULL |
| `read_at` | datetime | NULL |

#### `audit_log` (Tier 1)

Append-only log of approvals, evaluations and publication edits, kept 3 years (D7).

| Column | Type | Constraints |
|---|---|---|
| `log_id` | int | PK, NOT NULL |
| `actor_id` | int | FK to `user`, NULL |
| `actor_role` | varchar(32) | NULL |
| `action` | varchar(100) | NOT NULL |
| `entity_type` | varchar(64) | NOT NULL |
| `entity_id` | varchar(64) | NULL |
| `outcome` | enum('success','failure','denied') | NOT NULL |
| `details` | json | NULL |
| `ip_address` | varchar(45) | NULL |
| `request_id` | char(36) | NULL |
| `created_at` | datetime | NOT NULL |
| `retain_until` | datetime | NOT NULL |

#### `error_log` (Tier 1)

Application error log for the maintenance team (D7).

| Column | Type | Constraints |
|---|---|---|
| `error_id` | int | PK, NOT NULL |
| `user_id` | int | FK to `user`, NULL |
| `occurred_at` | datetime | NOT NULL |
| `severity` | enum('info','warning','error','critical') | NOT NULL |
| `module` | varchar(50) | NOT NULL |
| `message` | text | NOT NULL |
| `stack_trace` | text | NULL |
| `route` | varchar(255) | NULL |
| `request_id` | char(36) | NULL |
| `context` | json | NULL |

#### `system_config` (Tier 1)

Key-value configuration managed by Admin and Maintenance (D7). Seeded keys: auth.max_failed_attempts=5, auth.lockout_duration_minutes=15, auth.session_inactivity_minutes=30, auth.session_warning_before_minutes=2, uploads.max_milestone_mb=25, uploads.failed_retry_grace_minutes=15, audit.retention_years=3, security.otp_ttl_seconds=60.

| Column | Type | Constraints |
|---|---|---|
| `config_key` | varchar(100) | PK, NOT NULL |
| `config_value` | text | NOT NULL |
| `updated_by` | int | FK to `user`, NULL |
| `updated_at` | datetime | NOT NULL |

#### `domain` (Tier 1)

Research or project domain, for example AI or Networking (shared lookup).

| Column | Type | Constraints |
|---|---|---|
| `domain_id` | int | PK, NOT NULL |
| `name` | varchar(100) | UQ, NOT NULL |

#### `technology` (Tier 1)

Technology tag for archived capstone projects (lookup).

| Column | Type | Constraints |
|---|---|---|
| `technology_id` | int | PK, NOT NULL |
| `name` | varchar(100) | UQ, NOT NULL |

#### `skill` (Tier 1)

Skill tag for portfolios and postings (lookup).

| Column | Type | Constraints |
|---|---|---|
| `skill_id` | int | PK, NOT NULL |
| `name` | varchar(100) | UQ, NOT NULL |

### Capstone

#### `capstone_topic` (Tier 1)

Topic published by a faculty member. Remaining slots are calculated, not stored.

| Column | Type | Constraints |
|---|---|---|
| `topic_id` | int | PK, NOT NULL |
| `faculty_id` | int | FK to `faculty_profile`, NOT NULL |
| `title` | varchar(200) | NOT NULL |
| `description` | text | NOT NULL |
| `required_skills` | text | NULL |
| `total_slots` | int | NOT NULL |
| `status` | enum('open','closed') | NOT NULL |
| `created_at` | datetime | NOT NULL |

#### `team` (Tier 1)

A capstone team.

| Column | Type | Constraints |
|---|---|---|
| `team_id` | int | PK, NOT NULL |
| `name` | varchar(100) | NOT NULL |
| `created_by` | int | FK to `student_profile`, NOT NULL |
| `created_at` | datetime | NOT NULL |

#### `team_member` (Tier 1)

Resolves the many-to-many between students and teams.

| Column | Type | Constraints |
|---|---|---|
| `team_id` | int | PK, FK to `team`, NOT NULL |
| `student_id` | int | PK, FK to `student_profile`, NOT NULL |
| `joined_at` | datetime | NOT NULL |

#### `idea` (Tier 2)

Rough idea posted on the Idea Board.

| Column | Type | Constraints |
|---|---|---|
| `idea_id` | int | PK, NOT NULL |
| `student_id` | int | FK to `student_profile`, NOT NULL |
| `title` | varchar(200) | NOT NULL |
| `description` | text | NOT NULL |
| `keywords` | varchar(255) | NULL |
| `status` | enum('open','ready_for_proposal','closed') | NOT NULL |
| `created_at` | datetime | NOT NULL |

#### `idea_comment` (Tier 3)

Peer comment or structured faculty advice on an idea.

| Column | Type | Constraints |
|---|---|---|
| `comment_id` | int | PK, NOT NULL |
| `idea_id` | int | FK to `idea`, NOT NULL |
| `author_id` | int | FK to `user`, NOT NULL |
| `comment_type` | enum('peer','faculty_advice') | NOT NULL |
| `body` | text | NOT NULL |
| `created_at` | datetime | NOT NULL |

#### `proposal` (Tier 1)

Formal capstone proposal of a team, with its approval status.

| Column | Type | Constraints |
|---|---|---|
| `proposal_id` | int | PK, NOT NULL |
| `team_id` | int | FK to `team`, NOT NULL |
| `topic_id` | int | FK to `capstone_topic`, NULL |
| `supervisor_id` | int | FK to `faculty_profile`, NOT NULL |
| `title` | varchar(200) | NOT NULL |
| `abstract` | text | NOT NULL |
| `status` | enum('draft','submitted','under_review','revision_requested','approved','rejected') | NOT NULL |
| `last_saved_at` | datetime | NOT NULL |
| `submitted_at` | datetime | NULL |
| `decided_at` | datetime | NULL |
| `decision_note` | text | NULL |

#### `milestone` (Tier 1)

Proposal document, progress report, final report or demo link of a project.

| Column | Type | Constraints |
|---|---|---|
| `milestone_id` | int | PK, NOT NULL |
| `proposal_id` | int | FK to `proposal`, NOT NULL |
| `milestone_type` | enum('proposal_doc','progress_report','final_report','demo_link') | NOT NULL |
| `title` | varchar(200) | NOT NULL |
| `due_at` | datetime | NOT NULL |
| `submitted_at` | datetime | NULL |
| `status` | enum('pending','submitted','reviewed') | NOT NULL |
| `demo_url` | varchar(255) | NULL |

#### `submission_file` (Tier 1)

Uploaded PDF or ZIP, with malware scan result.

| Column | Type | Constraints |
|---|---|---|
| `file_id` | int | PK, NOT NULL |
| `milestone_id` | int | FK to `milestone`, NOT NULL |
| `uploaded_by` | int | FK to `user`, NOT NULL |
| `original_name` | varchar(255) | NOT NULL |
| `mime_type` | varchar(100) | NOT NULL |
| `size_bytes` | bigint | NOT NULL |
| `storage_path` | varchar(500) | NOT NULL |
| `scan_status` | enum('pending','clean','infected') | NOT NULL |
| `uploaded_at` | datetime | NOT NULL |

#### `feedback` (Tier 1)

Supervisor feedback on a milestone.

| Column | Type | Constraints |
|---|---|---|
| `feedback_id` | int | PK, NOT NULL |
| `milestone_id` | int | FK to `milestone`, NOT NULL |
| `supervisor_id` | int | FK to `faculty_profile`, NOT NULL |
| `comment` | text | NOT NULL |
| `created_at` | datetime | NOT NULL |

#### `archived_project` (Tier 1)

Searchable archive. Limitations and future work are mandatory.

| Column | Type | Constraints |
|---|---|---|
| `archive_id` | int | PK, NOT NULL |
| `proposal_id` | int | FK to `proposal`, UQ, NULL |
| `title` | varchar(200) | NOT NULL |
| `abstract` | text | NOT NULL |
| `supervisor_id` | int | FK to `faculty_profile`, NOT NULL |
| `domain_id` | int | FK to `domain`, NOT NULL |
| `project_year` | int | NOT NULL |
| `tools` | text | NULL |
| `results` | text | NULL |
| `limitations` | text | NOT NULL |
| `future_work` | text | NOT NULL |
| `report_url` | varchar(255) | NULL |
| `github_url` | varchar(255) | NULL |
| `archived_by` | int | FK to `user`, NULL |
| `archived_at` | datetime | NOT NULL |

#### `archive_technology` (Tier 1)

Resolves the many-to-many between archived projects and technologies.

| Column | Type | Constraints |
|---|---|---|
| `archive_id` | int | PK, FK to `archived_project`, NOT NULL |
| `technology_id` | int | PK, FK to `technology`, NOT NULL |

### Career and Internship

#### `portfolio` (Tier 1)

Student digital portfolio and CV with visibility setting.

| Column | Type | Constraints |
|---|---|---|
| `portfolio_id` | int | PK, NOT NULL |
| `student_id` | int | FK to `student_profile`, UQ, NOT NULL |
| `headline` | varchar(200) | NULL |
| `summary` | text | NULL |
| `cv_file_path` | varchar(500) | NULL |
| `visibility` | enum('private','all_users','verified_employers') | NOT NULL |
| `updated_at` | datetime | NOT NULL |

#### `portfolio_item` (Tier 1)

Project, internship, certification, ECA or experience entry.

| Column | Type | Constraints |
|---|---|---|
| `item_id` | int | PK, NOT NULL |
| `portfolio_id` | int | FK to `portfolio`, NOT NULL |
| `item_type` | enum('project','internship','certification','eca','experience') | NOT NULL |
| `title` | varchar(200) | NOT NULL |
| `description` | text | NULL |
| `organization` | varchar(150) | NULL |
| `start_date` | date | NULL |
| `end_date` | date | NULL |
| `link_url` | varchar(255) | NULL |

#### `portfolio_skill` (Tier 1)

Resolves the many-to-many between portfolios and skills.

| Column | Type | Constraints |
|---|---|---|
| `portfolio_id` | int | PK, FK to `portfolio`, NOT NULL |
| `skill_id` | int | PK, FK to `skill`, NOT NULL |

#### `posting` (Tier 1)

Job or internship posting. Published only after Admin approval.

| Column | Type | Constraints |
|---|---|---|
| `posting_id` | int | PK, NOT NULL |
| `employer_id` | int | FK to `employer_profile`, NOT NULL |
| `title` | varchar(200) | NOT NULL |
| `posting_type` | enum('job','internship') | NOT NULL |
| `field` | varchar(100) | NOT NULL |
| `description` | text | NOT NULL |
| `location` | varchar(150) | NULL |
| `work_mode` | enum('onsite','remote','hybrid') | NOT NULL |
| `duration` | varchar(50) | NULL |
| `is_paid` | boolean | NOT NULL |
| `eligibility` | text | NULL |
| `deadline_at` | datetime | NOT NULL |
| `recruitment_email` | varchar(255) | NULL |
| `status` | enum('draft','pending_approval','published','rejected','closed') | NOT NULL |
| `reviewed_by` | int | FK to `user`, NULL |
| `reviewed_at` | datetime | NULL |
| `created_at` | datetime | NOT NULL |

#### `posting_skill` (Tier 1)

Resolves the many-to-many between postings and skills.

| Column | Type | Constraints |
|---|---|---|
| `posting_id` | int | PK, FK to `posting`, NOT NULL |
| `skill_id` | int | PK, FK to `skill`, NOT NULL |

#### `application` (Tier 1)

A student's application to a posting and its status.

| Column | Type | Constraints |
|---|---|---|
| `application_id` | int | PK, NOT NULL |
| `posting_id` | int | FK to `posting`, NOT NULL |
| `student_id` | int | FK to `student_profile`, NOT NULL |
| `status` | enum('applied','shortlisted','interview','offered','rejected') | NOT NULL |
| `applied_at` | datetime | NOT NULL |
| `updated_at` | datetime | NOT NULL |

#### `interview` (Tier 1)

Interview scheduled by an employer for an application.

| Column | Type | Constraints |
|---|---|---|
| `interview_id` | int | PK, NOT NULL |
| `application_id` | int | FK to `application`, NOT NULL |
| `scheduled_at` | datetime | NOT NULL |
| `mode` | enum('onsite','online') | NOT NULL |
| `location_or_link` | varchar(255) | NULL |
| `notes` | text | NULL |

#### `credit_internship` (Tier 3)

Internship-for-credit request, supervisor, evaluation and marks.

| Column | Type | Constraints |
|---|---|---|
| `credit_id` | int | PK, NOT NULL |
| `student_id` | int | FK to `student_profile`, NOT NULL |
| `posting_id` | int | FK to `posting`, NULL |
| `organization_name` | varchar(150) | NOT NULL |
| `status` | enum('requested','approved','rejected','in_progress','completed') | NOT NULL |
| `supervisor_id` | int | FK to `faculty_profile`, NULL |
| `approved_by` | int | FK to `user`, NULL |
| `employer_evaluation` | text | NULL |
| `academic_marks` | decimal(5,2) | NULL |
| `certificate_path` | varchar(500) | NULL |
| `created_at` | datetime | NOT NULL |

#### `progress_log` (Tier 3)

Periodic progress log of a credit internship.

| Column | Type | Constraints |
|---|---|---|
| `log_id` | int | PK, NOT NULL |
| `credit_id` | int | FK to `credit_internship`, NOT NULL |
| `period_label` | varchar(50) | NOT NULL |
| `content` | text | NOT NULL |
| `attachment_path` | varchar(500) | NULL |
| `review_status` | enum('pending','reviewed') | NOT NULL |
| `reviewer_note` | text | NULL |
| `submitted_at` | datetime | NOT NULL |

#### `venture_role` (Tier 3)

Co-founder or early-employee role on the Venture Board.

| Column | Type | Constraints |
|---|---|---|
| `role_id` | int | PK, NOT NULL |
| `founder_id` | int | FK to `student_profile`, NOT NULL |
| `startup_name` | varchar(150) | NOT NULL |
| `role_title` | varchar(150) | NOT NULL |
| `description` | text | NOT NULL |
| `status` | enum('open','filled','closed') | NOT NULL |
| `created_at` | datetime | NOT NULL |

#### `venture_application` (Tier 3)

A student's application to a venture role.

| Column | Type | Constraints |
|---|---|---|
| `role_id` | int | PK, FK to `venture_role`, NOT NULL |
| `student_id` | int | PK, FK to `student_profile`, NOT NULL |
| `status` | enum('pending','accepted','declined') | NOT NULL |
| `applied_at` | datetime | NOT NULL |

### Alumni and Meetup

#### `alumni_field_privacy` (Tier 2)

Privacy toggle for each field of an alumni profile.

| Column | Type | Constraints |
|---|---|---|
| `user_id` | int | PK, FK to `alumni_profile`, NOT NULL |
| `field_name` | varchar(50) | PK, NOT NULL |
| `visibility` | enum('public','verified_users','private') | NOT NULL |

#### `mentorship_request` (Tier 2)

Structured mentorship or referral request from a student.

| Column | Type | Constraints |
|---|---|---|
| `request_id` | int | PK, NOT NULL |
| `student_id` | int | FK to `student_profile`, NOT NULL |
| `alumnus_id` | int | FK to `alumni_profile`, NOT NULL |
| `request_type` | enum('mentorship','referral') | NOT NULL |
| `topic` | varchar(200) | NOT NULL |
| `message` | text | NOT NULL |
| `status` | enum('pending','accepted','declined') | NOT NULL |
| `created_at` | datetime | NOT NULL |
| `responded_at` | datetime | NULL |

#### `feed_post` (Tier 2)

Career path, advice or job referral in the community feed.

| Column | Type | Constraints |
|---|---|---|
| `post_id` | int | PK, NOT NULL |
| `alumnus_id` | int | FK to `alumni_profile`, NOT NULL |
| `post_type` | enum('career_path','advice','job_referral') | NOT NULL |
| `title` | varchar(200) | NOT NULL |
| `body` | text | NOT NULL |
| `created_at` | datetime | NOT NULL |

#### `meetup` (Tier 2)

Annual Student-Alumni Meetup configured by Admin.

| Column | Type | Constraints |
|---|---|---|
| `meetup_id` | int | PK, NOT NULL |
| `title` | varchar(200) | NOT NULL |
| `event_date` | date | NOT NULL |
| `venue` | varchar(200) | NULL |
| `registration_open` | boolean | NOT NULL |
| `created_by` | int | FK to `user`, NOT NULL |

#### `meetup_rsvp` (Tier 2)

Student RSVP to a meetup.

| Column | Type | Constraints |
|---|---|---|
| `meetup_id` | int | PK, FK to `meetup`, NOT NULL |
| `student_id` | int | PK, FK to `student_profile`, NOT NULL |
| `rsvp_at` | datetime | NOT NULL |

#### `business_showcase` (Tier 2)

Alumnus business or startup showcased at a meetup.

| Column | Type | Constraints |
|---|---|---|
| `showcase_id` | int | PK, NOT NULL |
| `meetup_id` | int | FK to `meetup`, NOT NULL |
| `alumnus_id` | int | FK to `alumni_profile`, NOT NULL |
| `business_name` | varchar(150) | NOT NULL |
| `description` | text | NULL |
| `website` | varchar(255) | NULL |

#### `meetup_slot` (Tier 2)

1-on-1 networking slot offered by an alumnus.

| Column | Type | Constraints |
|---|---|---|
| `slot_id` | int | PK, NOT NULL |
| `showcase_id` | int | FK to `business_showcase`, NOT NULL |
| `start_at` | datetime | NOT NULL |
| `end_at` | datetime | NOT NULL |
| `status` | enum('open','booked','cancelled') | NOT NULL |

#### `slot_booking` (Tier 2)

A booking. UNIQUE(slot_id) makes double-booking impossible.

| Column | Type | Constraints |
|---|---|---|
| `booking_id` | int | PK, NOT NULL |
| `slot_id` | int | FK to `meetup_slot`, UQ, NOT NULL |
| `student_id` | int | FK to `student_profile`, NOT NULL |
| `purpose` | varchar(255) | NULL |
| `booked_at` | datetime | NOT NULL |

### Research

#### `research_project` (Tier 2)

Active or completed research project of a PI.

| Column | Type | Constraints |
|---|---|---|
| `rproject_id` | int | PK, NOT NULL |
| `pi_id` | int | FK to `faculty_profile`, NOT NULL |
| `title` | varchar(200) | NOT NULL |
| `description` | text | NULL |
| `domain_id` | int | FK to `domain`, NOT NULL |
| `status` | enum('active','completed') | NOT NULL |
| `start_year` | int | NOT NULL |
| `end_year` | int | NULL |

#### `faculty_expertise` (Tier 2)

Faculty proficiency in a research domain.

| Column | Type | Constraints |
|---|---|---|
| `faculty_id` | int | PK, FK to `faculty_profile`, NOT NULL |
| `domain_id` | int | PK, FK to `domain`, NOT NULL |
| `proficiency` | enum('basic','intermediate','expert') | NOT NULL |

#### `ra_opening` (Tier 2)

Research Assistant opening posted by a PI.

| Column | Type | Constraints |
|---|---|---|
| `opening_id` | int | PK, NOT NULL |
| `pi_id` | int | FK to `faculty_profile`, NOT NULL |
| `rproject_id` | int | FK to `research_project`, NULL |
| `title` | varchar(200) | NOT NULL |
| `description` | text | NOT NULL |
| `required_skills` | text | NULL |
| `positions` | int | NOT NULL |
| `deadline_at` | datetime | NOT NULL |
| `status` | enum('open','closed') | NOT NULL |

#### `ra_application` (Tier 2)

A student's application to an RA opening.

| Column | Type | Constraints |
|---|---|---|
| `ra_application_id` | int | PK, NOT NULL |
| `opening_id` | int | FK to `ra_opening`, NOT NULL |
| `student_id` | int | FK to `student_profile`, NOT NULL |
| `statement` | text | NULL |
| `status` | enum('pending','accepted','declined') | NOT NULL |
| `team_role` | varchar(100) | NULL |
| `applied_at` | datetime | NOT NULL |

#### `continuation_request` (Tier 2)

Request to continue or extend completed research.

| Column | Type | Constraints |
|---|---|---|
| `request_id` | int | PK, NOT NULL |
| `rproject_id` | int | FK to `research_project`, NOT NULL |
| `student_id` | int | FK to `student_profile`, NOT NULL |
| `justification` | text | NOT NULL |
| `status` | enum('pending','approved','declined') | NOT NULL |
| `decided_by` | int | FK to `faculty_profile`, NULL |
| `decided_at` | datetime | NULL |
| `created_at` | datetime | NOT NULL |

#### `research_topic` (Tier 3)

Topic pitched by a student; a PI can claim and mentor it.

| Column | Type | Constraints |
|---|---|---|
| `topic_id` | int | PK, NOT NULL |
| `proposed_by` | int | FK to `student_profile`, NOT NULL |
| `title` | varchar(200) | NOT NULL |
| `description` | text | NOT NULL |
| `domain_id` | int | FK to `domain`, NOT NULL |
| `status` | enum('open','adopted','closed') | NOT NULL |
| `claimed_by` | int | FK to `faculty_profile`, NULL |
| `created_at` | datetime | NOT NULL |

#### `learning_resource` (Tier 3)

Beginner hand-notes and tutorials uploaded by PIs.

| Column | Type | Constraints |
|---|---|---|
| `resource_id` | int | PK, NOT NULL |
| `uploaded_by` | int | FK to `faculty_profile`, NOT NULL |
| `domain_id` | int | FK to `domain`, NOT NULL |
| `title` | varchar(200) | NOT NULL |
| `description` | text | NULL |
| `file_path` | varchar(500) | NOT NULL |
| `created_at` | datetime | NOT NULL |

#### `forum_post` (Tier 3)

Topic-tagged discussion post or reply.

| Column | Type | Constraints |
|---|---|---|
| `post_id` | int | PK, NOT NULL |
| `domain_id` | int | FK to `domain`, NOT NULL |
| `author_id` | int | FK to `user`, NOT NULL |
| `parent_post_id` | int | FK to `forum_post`, NULL |
| `title` | varchar(200) | NULL |
| `body` | text | NOT NULL |
| `created_at` | datetime | NOT NULL |

#### `publication` (Tier 3)

Publication logged by a researcher; duplicates blocked by DOI.

| Column | Type | Constraints |
|---|---|---|
| `publication_id` | int | PK, NOT NULL |
| `owner_id` | int | FK to `faculty_profile`, NOT NULL |
| `title` | varchar(300) | NOT NULL |
| `venue` | varchar(200) | NULL |
| `publication_year` | int | NOT NULL |
| `doi` | varchar(100) | UQ, NULL |
| `created_at` | datetime | NOT NULL |
| `updated_at` | datetime | NOT NULL |

#### `publication_version` (Tier 3)

Edit history of a publication.

| Column | Type | Constraints |
|---|---|---|
| `version_id` | int | PK, NOT NULL |
| `publication_id` | int | FK to `publication`, NOT NULL |
| `version_no` | int | NOT NULL |
| `snapshot` | json | NOT NULL |
| `edited_by` | int | FK to `user`, NOT NULL |
| `edited_at` | datetime | NOT NULL |

#### `funding_call` (Tier 3)

Funding call logged by a researcher.

| Column | Type | Constraints |
|---|---|---|
| `call_id` | int | PK, NOT NULL |
| `owner_id` | int | FK to `faculty_profile`, NOT NULL |
| `title` | varchar(300) | NOT NULL |
| `agency` | varchar(150) | NOT NULL |
| `deadline_date` | date | NOT NULL |
| `amount` | decimal(12,2) | NULL |
| `url` | varchar(255) | NULL |
| `created_at` | datetime | NOT NULL |

#### `funding_call_version` (Tier 3)

Edit history of a funding call.

| Column | Type | Constraints |
|---|---|---|
| `version_id` | int | PK, NOT NULL |
| `call_id` | int | FK to `funding_call`, NOT NULL |
| `version_no` | int | NOT NULL |
| `snapshot` | json | NOT NULL |
| `edited_by` | int | FK to `user`, NOT NULL |
| `edited_at` | datetime | NOT NULL |

## Relationships and cardinalities

Parent is the table being referenced. The cardinality is read parent to child.

| Parent | Child | Foreign key | Parent side | Child side |
|---|---|---|---|---|
| `user` | `student_profile` | `user_id` | 1 | 0..1 |
| `department` | `student_profile` | `department_id` | 1 | 0..* |
| `user` | `faculty_profile` | `user_id` | 1 | 0..1 |
| `department` | `faculty_profile` | `department_id` | 1 | 0..* |
| `user` | `alumni_profile` | `user_id` | 1 | 0..1 |
| `user` | `employer_profile` | `user_id` | 1 | 0..1 |
| `user` | `verification_request` | `user_id` | 1 | 0..* |
| `user` | `verification_request` | `reviewed_by` | 0..1 | 0..* |
| `user` | `email_confirmation` | `user_id` | 1 | 0..* |
| `user` | `user_sessions` | `user_id` | 1 | 0..* |
| `user` | `notification` | `user_id` | 1 | 0..* |
| `user` | `audit_log` | `actor_id` | 0..1 | 0..* |
| `user` | `error_log` | `user_id` | 0..1 | 0..* |
| `user` | `system_config` | `updated_by` | 0..1 | 0..* |
| `faculty_profile` | `capstone_topic` | `faculty_id` | 1 | 0..* |
| `student_profile` | `team` | `created_by` | 1 | 0..* |
| `team` | `team_member` | `team_id` | 1 | 0..* |
| `student_profile` | `team_member` | `student_id` | 1 | 0..* |
| `student_profile` | `idea` | `student_id` | 1 | 0..* |
| `idea` | `idea_comment` | `idea_id` | 1 | 0..* |
| `user` | `idea_comment` | `author_id` | 1 | 0..* |
| `team` | `proposal` | `team_id` | 1 | 0..* |
| `capstone_topic` | `proposal` | `topic_id` | 0..1 | 0..* |
| `faculty_profile` | `proposal` | `supervisor_id` | 1 | 0..* |
| `proposal` | `milestone` | `proposal_id` | 1 | 0..* |
| `milestone` | `submission_file` | `milestone_id` | 1 | 0..* |
| `user` | `submission_file` | `uploaded_by` | 1 | 0..* |
| `milestone` | `feedback` | `milestone_id` | 1 | 0..* |
| `faculty_profile` | `feedback` | `supervisor_id` | 1 | 0..* |
| `proposal` | `archived_project` | `proposal_id` | 0..1 | 0..1 |
| `faculty_profile` | `archived_project` | `supervisor_id` | 1 | 0..* |
| `domain` | `archived_project` | `domain_id` | 1 | 0..* |
| `user` | `archived_project` | `archived_by` | 0..1 | 0..* |
| `archived_project` | `archive_technology` | `archive_id` | 1 | 0..* |
| `technology` | `archive_technology` | `technology_id` | 1 | 0..* |
| `student_profile` | `portfolio` | `student_id` | 1 | 0..1 |
| `portfolio` | `portfolio_item` | `portfolio_id` | 1 | 0..* |
| `portfolio` | `portfolio_skill` | `portfolio_id` | 1 | 0..* |
| `skill` | `portfolio_skill` | `skill_id` | 1 | 0..* |
| `employer_profile` | `posting` | `employer_id` | 1 | 0..* |
| `user` | `posting` | `reviewed_by` | 0..1 | 0..* |
| `posting` | `posting_skill` | `posting_id` | 1 | 0..* |
| `skill` | `posting_skill` | `skill_id` | 1 | 0..* |
| `posting` | `application` | `posting_id` | 1 | 0..* |
| `student_profile` | `application` | `student_id` | 1 | 0..* |
| `application` | `interview` | `application_id` | 1 | 0..* |
| `student_profile` | `credit_internship` | `student_id` | 1 | 0..* |
| `posting` | `credit_internship` | `posting_id` | 0..1 | 0..* |
| `faculty_profile` | `credit_internship` | `supervisor_id` | 0..1 | 0..* |
| `user` | `credit_internship` | `approved_by` | 0..1 | 0..* |
| `credit_internship` | `progress_log` | `credit_id` | 1 | 0..* |
| `student_profile` | `venture_role` | `founder_id` | 1 | 0..* |
| `venture_role` | `venture_application` | `role_id` | 1 | 0..* |
| `student_profile` | `venture_application` | `student_id` | 1 | 0..* |
| `alumni_profile` | `alumni_field_privacy` | `user_id` | 1 | 0..* |
| `student_profile` | `mentorship_request` | `student_id` | 1 | 0..* |
| `alumni_profile` | `mentorship_request` | `alumnus_id` | 1 | 0..* |
| `alumni_profile` | `feed_post` | `alumnus_id` | 1 | 0..* |
| `user` | `meetup` | `created_by` | 1 | 0..* |
| `meetup` | `meetup_rsvp` | `meetup_id` | 1 | 0..* |
| `student_profile` | `meetup_rsvp` | `student_id` | 1 | 0..* |
| `meetup` | `business_showcase` | `meetup_id` | 1 | 0..* |
| `alumni_profile` | `business_showcase` | `alumnus_id` | 1 | 0..* |
| `business_showcase` | `meetup_slot` | `showcase_id` | 1 | 0..* |
| `meetup_slot` | `slot_booking` | `slot_id` | 1 | 0..1 |
| `student_profile` | `slot_booking` | `student_id` | 1 | 0..* |
| `faculty_profile` | `research_project` | `pi_id` | 1 | 0..* |
| `domain` | `research_project` | `domain_id` | 1 | 0..* |
| `faculty_profile` | `faculty_expertise` | `faculty_id` | 1 | 0..* |
| `domain` | `faculty_expertise` | `domain_id` | 1 | 0..* |
| `faculty_profile` | `ra_opening` | `pi_id` | 1 | 0..* |
| `research_project` | `ra_opening` | `rproject_id` | 0..1 | 0..* |
| `ra_opening` | `ra_application` | `opening_id` | 1 | 0..* |
| `student_profile` | `ra_application` | `student_id` | 1 | 0..* |
| `research_project` | `continuation_request` | `rproject_id` | 1 | 0..* |
| `student_profile` | `continuation_request` | `student_id` | 1 | 0..* |
| `faculty_profile` | `continuation_request` | `decided_by` | 0..1 | 0..* |
| `student_profile` | `research_topic` | `proposed_by` | 1 | 0..* |
| `domain` | `research_topic` | `domain_id` | 1 | 0..* |
| `faculty_profile` | `research_topic` | `claimed_by` | 0..1 | 0..* |
| `faculty_profile` | `learning_resource` | `uploaded_by` | 1 | 0..* |
| `domain` | `learning_resource` | `domain_id` | 1 | 0..* |
| `domain` | `forum_post` | `domain_id` | 1 | 0..* |
| `user` | `forum_post` | `author_id` | 1 | 0..* |
| `forum_post` | `forum_post` | `parent_post_id` | 0..1 | 0..* |
| `faculty_profile` | `publication` | `owner_id` | 1 | 0..* |
| `publication` | `publication_version` | `publication_id` | 1 | 0..* |
| `user` | `publication_version` | `edited_by` | 1 | 0..* |
| `faculty_profile` | `funding_call` | `owner_id` | 1 | 0..* |
| `funding_call` | `funding_call_version` | `call_id` | 1 | 0..* |
| `user` | `funding_call_version` | `edited_by` | 1 | 0..* |
