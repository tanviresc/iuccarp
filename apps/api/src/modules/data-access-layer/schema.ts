import {
  bigint,
  boolean,
  char,
  customType,
  date,
  datetime,
  int,
  json,
  mysqlEnum,
  mysqlTable,
  primaryKey,
  text,
  uniqueIndex,
  varchar,
  type AnyMySqlColumn,
} from 'drizzle-orm/mysql-core';

const varbinary512 = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return 'varbinary(512)';
  },
});

export const department = mysqlTable('department', {
  departmentId: int('department_id').autoincrement().primaryKey().notNull(),
  name: varchar('name', { length: 100 }).notNull().unique(),
  code: varchar('code', { length: 10 }).notNull().unique(),
});

export const user = mysqlTable('user', {
  userId: int('user_id').autoincrement().primaryKey().notNull(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  personalEmail: varchar('personal_email', { length: 255 }),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  role: mysqlEnum('role', ['student', 'faculty', 'alumni', 'employer', 'admin', 'maintenance']).notNull(),
  fullName: varchar('full_name', { length: 150 }).notNull(),
  mobileEncrypted: varbinary512('mobile_encrypted'),
  universityId: varchar('university_id', { length: 20 }).unique(),
  preferredLanguage: mysqlEnum('preferred_language', ['en', 'bn']).notNull().default('en'),
  status: mysqlEnum('status', ['pending_email', 'pending_admin', 'active', 'locked', 'rejected'])
    .notNull()
    .default('pending_email'),
  failedLoginCount: int('failed_login_count').notNull().default(0),
  lockedUntil: datetime('locked_until'),
  emailVerifiedAt: datetime('email_verified_at'),
  createdAt: datetime('created_at').notNull(),
});

export const studentProfile = mysqlTable('student_profile', {
  userId: int('user_id')
    .primaryKey()
    .notNull()
    .references(() => user.userId, { onDelete: 'cascade' }),
  departmentId: int('department_id')
    .notNull()
    .references(() => department.departmentId, { onDelete: 'restrict' }),
  admissionTerm: varchar('admission_term', { length: 20 }).notNull(),
  expectedGraduationYear: int('expected_graduation_year'),
});

export const facultyProfile = mysqlTable('faculty_profile', {
  userId: int('user_id')
    .primaryKey()
    .notNull()
    .references(() => user.userId, { onDelete: 'cascade' }),
  departmentId: int('department_id')
    .notNull()
    .references(() => department.departmentId, { onDelete: 'restrict' }),
  designation: varchar('designation', { length: 100 }).notNull(),
  isResearcher: boolean('is_researcher').notNull().default(false),
});

export const employerProfile = mysqlTable('employer_profile', {
  userId: int('user_id')
    .primaryKey()
    .notNull()
    .references(() => user.userId, { onDelete: 'cascade' }),
  organizationName: varchar('organization_name', { length: 150 }).notNull(),
  industry: varchar('industry', { length: 100 }),
  website: varchar('website', { length: 255 }),
  officialEmail: varchar('official_email', { length: 255 }).notNull(),
  allowsDirectOutreach: boolean('allows_direct_outreach').notNull().default(false),
  recruitmentEmail: varchar('recruitment_email', { length: 255 }),
});

export const alumniProfile = mysqlTable('alumni_profile', {
  userId: int('user_id')
    .primaryKey()
    .notNull()
    .references(() => user.userId, { onDelete: 'cascade' }),
  batchYear: int('batch_year').notNull(),
  graduationYear: int('graduation_year').notNull(),
  currentPosition: varchar('current_position', { length: 150 }),
  organization: varchar('organization', { length: 150 }),
  industry: varchar('industry', { length: 100 }),
  careerPath: text('career_path'),
  higherStudies: text('higher_studies'),
  preferredContact: mysqlEnum('preferred_contact', ['in_platform', 'linkedin', 'email'])
    .notNull()
    .default('in_platform'),
  linkedinUrl: varchar('linkedin_url', { length: 255 }),
});

export const verificationRequest = mysqlTable('verification_request', {
  requestId: int('request_id').autoincrement().primaryKey().notNull(),
  userId: int('user_id')
    .notNull()
    .references(() => user.userId, { onDelete: 'cascade' }),
  requestType: mysqlEnum('request_type', [
    'faculty',
    'employer',
    'alumni_past_graduate',
    'student_to_alumni',
  ]).notNull(),
  status: mysqlEnum('status', ['pending', 'approved', 'rejected']).notNull().default('pending'),
  submittedAt: datetime('submitted_at').notNull(),
  reviewedBy: int('reviewed_by').references((): AnyMySqlColumn => user.userId, { onDelete: 'set null' }),
  reviewedAt: datetime('reviewed_at'),
  decisionReason: text('decision_reason'),
});

export const emailConfirmation = mysqlTable('email_confirmation', {
  confirmationId: int('confirmation_id').autoincrement().primaryKey().notNull(),
  userId: int('user_id')
    .notNull()
    .references(() => user.userId, { onDelete: 'cascade' }),
  channel: mysqlEnum('channel', ['email', 'sms']).notNull(),
  purpose: mysqlEnum('purpose', ['signup', 'password_reset']).notNull(),
  codeHash: varchar('code_hash', { length: 255 }).notNull(),
  expiresAt: datetime('expires_at').notNull(),
  usedAt: datetime('used_at'),
});

export const userSessions = mysqlTable('user_sessions', {
  sessionId: char('session_id', { length: 36 }).primaryKey().notNull(),
  userId: int('user_id')
    .notNull()
    .references(() => user.userId, { onDelete: 'cascade' }),
  tokenHash: char('token_hash', { length: 64 }).notNull().unique(),
  ipAddress: varchar('ip_address', { length: 45 }),
  userAgent: varchar('user_agent', { length: 512 }),
  lastActivityAt: datetime('last_activity_at').notNull(),
  expiresAt: datetime('expires_at').notNull(),
  absoluteExpiresAt: datetime('absolute_expires_at').notNull(),
  revokedAt: datetime('revoked_at'),
  createdAt: datetime('created_at').notNull(),
});

export const notification = mysqlTable('notification', {
  notificationId: int('notification_id').autoincrement().primaryKey().notNull(),
  userId: int('user_id')
    .notNull()
    .references(() => user.userId, { onDelete: 'cascade' }),
  eventType: varchar('event_type', { length: 50 }).notNull(),
  channel: mysqlEnum('channel', ['in_app', 'email', 'sms']).notNull(),
  language: mysqlEnum('language', ['en', 'bn']).notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  body: text('body').notNull(),
  deliveryStatus: mysqlEnum('delivery_status', ['queued', 'sent', 'failed']).notNull(),
  createdAt: datetime('created_at').notNull(),
  readAt: datetime('read_at'),
});

export const auditLog = mysqlTable('audit_log', {
  logId: int('log_id').autoincrement().primaryKey().notNull(),
  actorId: int('actor_id').references(() => user.userId, { onDelete: 'set null' }),
  actorRole: varchar('actor_role', { length: 32 }),
  action: varchar('action', { length: 100 }).notNull(),
  entityType: varchar('entity_type', { length: 64 }).notNull(),
  entityId: varchar('entity_id', { length: 64 }),
  outcome: mysqlEnum('outcome', ['success', 'failure', 'denied']).notNull(),
  details: json('details').$type<Record<string, unknown> | null>(),
  ipAddress: varchar('ip_address', { length: 45 }),
  requestId: char('request_id', { length: 36 }),
  createdAt: datetime('created_at').notNull(),
  retainUntil: datetime('retain_until').notNull(),
});

export const errorLog = mysqlTable('error_log', {
  errorId: int('error_id').autoincrement().primaryKey().notNull(),
  userId: int('user_id').references(() => user.userId, { onDelete: 'set null' }),
  occurredAt: datetime('occurred_at').notNull(),
  severity: mysqlEnum('severity', ['info', 'warning', 'error', 'critical']).notNull(),
  module: varchar('module', { length: 50 }).notNull(),
  message: text('message').notNull(),
  stackTrace: text('stack_trace'),
  route: varchar('route', { length: 255 }),
  requestId: char('request_id', { length: 36 }),
  context: json('context').$type<Record<string, unknown> | null>(),
});

export const systemConfig = mysqlTable('system_config', {
  configKey: varchar('config_key', { length: 100 }).primaryKey().notNull(),
  configValue: text('config_value').notNull(),
  updatedBy: int('updated_by').references(() => user.userId, { onDelete: 'set null' }),
  updatedAt: datetime('updated_at').notNull(),
});

export const domain = mysqlTable('domain', {
  domainId: int('domain_id').autoincrement().primaryKey().notNull(),
  name: varchar('name', { length: 100 }).notNull().unique(),
});

export const technology = mysqlTable('technology', {
  technologyId: int('technology_id').autoincrement().primaryKey().notNull(),
  name: varchar('name', { length: 100 }).notNull().unique(),
});

export const skill = mysqlTable('skill', {
  skillId: int('skill_id').autoincrement().primaryKey().notNull(),
  name: varchar('name', { length: 100 }).notNull().unique(),
});

// Phase 2: Capstone tables
export const capstoneTopic = mysqlTable('capstone_topic', {
  topicId: int('topic_id').autoincrement().primaryKey().notNull(),
  facultyId: int('faculty_id')
    .notNull()
    .references(() => facultyProfile.userId, { onDelete: 'restrict' }),
  title: varchar('title', { length: 200 }).notNull(),
  description: text('description').notNull(),
  requiredSkills: text('required_skills'),
  totalSlots: int('total_slots').notNull(),
  status: mysqlEnum('status', ['open', 'closed']).notNull().default('open'),
  createdAt: datetime('created_at').notNull(),
});

export const team = mysqlTable('team', {
  teamId: int('team_id').autoincrement().primaryKey().notNull(),
  name: varchar('name', { length: 100 }).notNull(),
  createdBy: int('created_by')
    .notNull()
    .references(() => studentProfile.userId, { onDelete: 'restrict' }),
  createdAt: datetime('created_at').notNull(),
});

export const teamMember = mysqlTable(
  'team_member',
  {
    teamId: int('team_id')
      .notNull()
      .references(() => team.teamId, { onDelete: 'cascade' }),
    studentId: int('student_id')
      .notNull()
      .references(() => studentProfile.userId, { onDelete: 'cascade' }),
    joinedAt: datetime('joined_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.teamId, t.studentId] })]
);

export const idea = mysqlTable('idea', {
  ideaId: int('idea_id').autoincrement().primaryKey().notNull(),
  studentId: int('student_id')
    .notNull()
    .references(() => studentProfile.userId, { onDelete: 'cascade' }),
  title: varchar('title', { length: 200 }).notNull(),
  description: text('description').notNull(),
  keywords: varchar('keywords', { length: 255 }),
  status: mysqlEnum('status', ['open', 'ready_for_proposal', 'closed']).notNull().default('open'),
  createdAt: datetime('created_at').notNull(),
});

export const ideaComment = mysqlTable('idea_comment', {
  commentId: int('comment_id').autoincrement().primaryKey().notNull(),
  ideaId: int('idea_id')
    .notNull()
    .references(() => idea.ideaId, { onDelete: 'cascade' }),
  authorId: int('author_id')
    .notNull()
    .references(() => user.userId, { onDelete: 'cascade' }),
  commentType: mysqlEnum('comment_type', ['peer', 'faculty_advice']).notNull(),
  body: text('body').notNull(),
  createdAt: datetime('created_at').notNull(),
});

export const proposal = mysqlTable('proposal', {
  proposalId: int('proposal_id').autoincrement().primaryKey().notNull(),
  teamId: int('team_id')
    .notNull()
    .references(() => team.teamId, { onDelete: 'restrict' }),
  topicId: int('topic_id').references(() => capstoneTopic.topicId, { onDelete: 'set null' }),
  supervisorId: int('supervisor_id')
    .notNull()
    .references(() => facultyProfile.userId, { onDelete: 'restrict' }),
  title: varchar('title', { length: 200 }).notNull(),
  abstract: text('abstract').notNull(),
  status: mysqlEnum('status', [
    'draft',
    'submitted',
    'under_review',
    'revision_requested',
    'approved',
    'rejected',
  ])
    .notNull()
    .default('draft'),
  lastSavedAt: datetime('last_saved_at').notNull(),
  submittedAt: datetime('submitted_at'),
  decidedAt: datetime('decided_at'),
  decisionNote: text('decision_note'),
});

export const milestone = mysqlTable('milestone', {
  milestoneId: int('milestone_id').autoincrement().primaryKey().notNull(),
  proposalId: int('proposal_id')
    .notNull()
    .references(() => proposal.proposalId, { onDelete: 'cascade' }),
  milestoneType: mysqlEnum('milestone_type', [
    'proposal_doc',
    'progress_report',
    'final_report',
    'demo_link',
  ]).notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  dueAt: datetime('due_at').notNull(),
  submittedAt: datetime('submitted_at'),
  status: mysqlEnum('status', ['pending', 'submitted', 'reviewed']).notNull().default('pending'),
  demoUrl: varchar('demo_url', { length: 255 }),
});

export const submissionFile = mysqlTable('submission_file', {
  fileId: int('file_id').autoincrement().primaryKey().notNull(),
  milestoneId: int('milestone_id')
    .notNull()
    .references(() => milestone.milestoneId, { onDelete: 'cascade' }),
  uploadedBy: int('uploaded_by')
    .notNull()
    .references(() => user.userId, { onDelete: 'restrict' }),
  originalName: varchar('original_name', { length: 255 }).notNull(),
  mimeType: varchar('mime_type', { length: 100 }).notNull(),
  sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
  storagePath: varchar('storage_path', { length: 500 }).notNull(),
  scanStatus: mysqlEnum('scan_status', ['pending', 'clean', 'infected']).notNull(),
  uploadedAt: datetime('uploaded_at').notNull(),
});

export const feedback = mysqlTable('feedback', {
  feedbackId: int('feedback_id').autoincrement().primaryKey().notNull(),
  milestoneId: int('milestone_id')
    .notNull()
    .references(() => milestone.milestoneId, { onDelete: 'cascade' }),
  supervisorId: int('supervisor_id')
    .notNull()
    .references(() => facultyProfile.userId, { onDelete: 'restrict' }),
  comment: text('comment').notNull(),
  createdAt: datetime('created_at').notNull(),
});

export const archivedProject = mysqlTable('archived_project', {
  archiveId: int('archive_id').autoincrement().primaryKey().notNull(),
  proposalId: int('proposal_id')
    .unique()
    .references(() => proposal.proposalId, { onDelete: 'set null' }),
  title: varchar('title', { length: 200 }).notNull(),
  abstract: text('abstract').notNull(),
  supervisorId: int('supervisor_id')
    .notNull()
    .references(() => facultyProfile.userId, { onDelete: 'restrict' }),
  domainId: int('domain_id')
    .notNull()
    .references(() => domain.domainId, { onDelete: 'restrict' }),
  projectYear: int('project_year').notNull(),
  tools: text('tools'),
  results: text('results'),
  limitations: text('limitations').notNull(),
  futureWork: text('future_work').notNull(),
  reportUrl: varchar('report_url', { length: 255 }),
  githubUrl: varchar('github_url', { length: 255 }),
  archivedBy: int('archived_by').references(() => user.userId, { onDelete: 'set null' }),
  archivedAt: datetime('archived_at').notNull(),
});

export const archiveTechnology = mysqlTable(
  'archive_technology',
  {
    archiveId: int('archive_id')
      .notNull()
      .references(() => archivedProject.archiveId, { onDelete: 'cascade' }),
    technologyId: int('technology_id')
      .notNull()
      .references(() => technology.technologyId, { onDelete: 'restrict' }),
  },
  (t) => [primaryKey({ columns: [t.archiveId, t.technologyId] })]
);

export const capstoneArchiveStar = mysqlTable(
  'capstone_archive_star',
  {
    archiveId: int('archive_id')
      .notNull()
      .references(() => archivedProject.archiveId, { onDelete: 'cascade' }),
    userId: int('user_id')
      .notNull()
      .references(() => user.userId, { onDelete: 'cascade' }),
    createdAt: datetime('created_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.archiveId, t.userId] })]
);

export const capstoneArchiveComment = mysqlTable('capstone_archive_comment', {
  commentId: int('comment_id').autoincrement().primaryKey().notNull(),
  archiveId: int('archive_id')
    .notNull()
    .references(() => archivedProject.archiveId, { onDelete: 'cascade' }),
  userId: int('user_id')
    .notNull()
    .references(() => user.userId, { onDelete: 'cascade' }),
  body: text('body').notNull(),
  createdAt: datetime('created_at').notNull(),
  updatedAt: datetime('updated_at').notNull(),
  deletedAt: datetime('deleted_at'),
});

export const portfolio = mysqlTable('portfolio', {
  portfolioId: int('portfolio_id').autoincrement().primaryKey().notNull(),
  studentId: int('student_id')
    .notNull()
    .unique()
    .references(() => studentProfile.userId, { onDelete: 'cascade' }),
  headline: varchar('headline', { length: 200 }),
  summary: text('summary'),
  cvFilePath: varchar('cv_file_path', { length: 500 }),
  visibility: mysqlEnum('visibility', ['private', 'all_users', 'verified_employers'])
    .notNull()
    .default('private'),
  updatedAt: datetime('updated_at').notNull(),
});

export const portfolioItem = mysqlTable('portfolio_item', {
  itemId: int('item_id').autoincrement().primaryKey().notNull(),
  portfolioId: int('portfolio_id')
    .notNull()
    .references(() => portfolio.portfolioId, { onDelete: 'cascade' }),
  itemType: mysqlEnum('item_type', [
    'project',
    'internship',
    'certification',
    'eca',
    'experience',
  ]).notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  description: text('description'),
  organization: varchar('organization', { length: 150 }),
  startDate: date('start_date', { mode: 'string' }),
  endDate: date('end_date', { mode: 'string' }),
  linkUrl: varchar('link_url', { length: 255 }),
});

export const portfolioSkill = mysqlTable(
  'portfolio_skill',
  {
    portfolioId: int('portfolio_id')
      .notNull()
      .references(() => portfolio.portfolioId, { onDelete: 'cascade' }),
    skillId: int('skill_id')
      .notNull()
      .references(() => skill.skillId, { onDelete: 'restrict' }),
  },
  (t) => [primaryKey({ columns: [t.portfolioId, t.skillId] })]
);

export const posting = mysqlTable('posting', {
  postingId: int('posting_id').autoincrement().primaryKey().notNull(),
  employerId: int('employer_id')
    .notNull()
    .references(() => employerProfile.userId, { onDelete: 'cascade' }),
  title: varchar('title', { length: 200 }).notNull(),
  postingType: mysqlEnum('posting_type', ['job', 'internship']).notNull(),
  field: varchar('field', { length: 100 }).notNull(),
  description: text('description').notNull(),
  location: varchar('location', { length: 150 }),
  workMode: mysqlEnum('work_mode', ['onsite', 'remote', 'hybrid']).notNull(),
  duration: varchar('duration', { length: 50 }),
  isPaid: boolean('is_paid').notNull().default(true),
  eligibility: text('eligibility'),
  screeningQuestionsJson: json('screening_questions_json'),
  deadlineAt: datetime('deadline_at').notNull(),
  recruitmentEmail: varchar('recruitment_email', { length: 255 }),
  status: mysqlEnum('status', ['draft', 'pending_approval', 'published', 'rejected', 'closed'])
    .notNull()
    .default('pending_approval'),
  reviewedBy: int('reviewed_by').references(() => user.userId, { onDelete: 'set null' }),
  reviewedAt: datetime('reviewed_at'),
  createdAt: datetime('created_at').notNull(),
});

export const postingSkill = mysqlTable(
  'posting_skill',
  {
    postingId: int('posting_id')
      .notNull()
      .references(() => posting.postingId, { onDelete: 'cascade' }),
    skillId: int('skill_id')
      .notNull()
      .references(() => skill.skillId, { onDelete: 'restrict' }),
  },
  (t) => [primaryKey({ columns: [t.postingId, t.skillId] })]
);

export const application = mysqlTable(
  'application',
  {
    applicationId: int('application_id').autoincrement().primaryKey().notNull(),
    postingId: int('posting_id')
      .notNull()
      .references(() => posting.postingId, { onDelete: 'cascade' }),
    studentId: int('student_id')
      .notNull()
      .references(() => studentProfile.userId, { onDelete: 'cascade' }),
    status: mysqlEnum('status', ['applied', 'shortlisted', 'interview', 'offered', 'rejected'])
      .notNull()
      .default('applied'),
    applicantDescription: text('applicant_description'),
    screeningAnswersJson: json('screening_answers_json'),
    appliedAt: datetime('applied_at').notNull(),
    updatedAt: datetime('updated_at').notNull(),
  },
  (t) => [uniqueIndex('uq_application_posting_student').on(t.postingId, t.studentId)]
);

export const interview = mysqlTable('interview', {
  interviewId: int('interview_id').autoincrement().primaryKey().notNull(),
  applicationId: int('application_id')
    .notNull()
    .references(() => application.applicationId, { onDelete: 'cascade' }),
  scheduledAt: datetime('scheduled_at').notNull(),
  mode: mysqlEnum('mode', ['onsite', 'online']).notNull(),
  locationOrLink: varchar('location_or_link', { length: 255 }),
  notes: text('notes'),
});

export const alumniFieldPrivacy = mysqlTable(
  'alumni_field_privacy',
  {
    userId: int('user_id')
      .notNull()
      .references(() => alumniProfile.userId, { onDelete: 'cascade' }),
    fieldName: varchar('field_name', { length: 50 }).notNull(),
    visibility: mysqlEnum('visibility', ['public', 'verified_users', 'private'])
      .notNull()
      .default('private'),
  },
  (t) => [primaryKey({ columns: [t.userId, t.fieldName] })]
);

export const mentorshipRequest = mysqlTable('mentorship_request', {
  requestId: int('request_id').autoincrement().primaryKey().notNull(),
  studentId: int('student_id')
    .notNull()
    .references(() => studentProfile.userId, { onDelete: 'cascade' }),
  alumnusId: int('alumnus_id')
    .notNull()
    .references(() => alumniProfile.userId, { onDelete: 'cascade' }),
  requestType: mysqlEnum('request_type', ['mentorship', 'referral']).notNull(),
  topic: varchar('topic', { length: 200 }).notNull(),
  message: text('message').notNull(),
  status: mysqlEnum('status', ['pending', 'accepted', 'declined']).notNull().default('pending'),
  createdAt: datetime('created_at').notNull(),
  respondedAt: datetime('responded_at'),
});

export const feedPost = mysqlTable('feed_post', {
  postId: int('post_id').autoincrement().primaryKey().notNull(),
  alumnusId: int('alumnus_id')
    .notNull()
    .references(() => alumniProfile.userId, { onDelete: 'cascade' }),
  postType: mysqlEnum('post_type', ['career_path', 'advice', 'job_referral']).notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  body: text('body').notNull(),
  createdAt: datetime('created_at').notNull(),
});

export const meetup = mysqlTable('meetup', {
  meetupId: int('meetup_id').autoincrement().primaryKey().notNull(),
  title: varchar('title', { length: 200 }).notNull(),
  eventDate: date('event_date', { mode: 'string' }).notNull(),
  venue: varchar('venue', { length: 200 }),
  registrationOpen: boolean('registration_open').notNull().default(true),
  createdBy: int('created_by')
    .notNull()
    .references(() => user.userId, { onDelete: 'restrict' }),
});

export const meetupRsvp = mysqlTable(
  'meetup_rsvp',
  {
    meetupId: int('meetup_id')
      .notNull()
      .references(() => meetup.meetupId, { onDelete: 'cascade' }),
    studentId: int('student_id')
      .notNull()
      .references(() => studentProfile.userId, { onDelete: 'cascade' }),
    rsvpAt: datetime('rsvp_at').notNull(),
  },
  (t) => [primaryKey({ columns: [t.meetupId, t.studentId] })]
);

export const businessShowcase = mysqlTable('business_showcase', {
  showcaseId: int('showcase_id').autoincrement().primaryKey().notNull(),
  meetupId: int('meetup_id')
    .notNull()
    .references(() => meetup.meetupId, { onDelete: 'cascade' }),
  alumnusId: int('alumnus_id')
    .notNull()
    .references(() => alumniProfile.userId, { onDelete: 'cascade' }),
  businessName: varchar('business_name', { length: 150 }).notNull(),
  description: text('description'),
  website: varchar('website', { length: 255 }),
});

export const meetupSlot = mysqlTable('meetup_slot', {
  slotId: int('slot_id').autoincrement().primaryKey().notNull(),
  showcaseId: int('showcase_id')
    .notNull()
    .references(() => businessShowcase.showcaseId, { onDelete: 'cascade' }),
  startAt: datetime('start_at').notNull(),
  endAt: datetime('end_at').notNull(),
  status: mysqlEnum('status', ['open', 'booked', 'cancelled']).notNull().default('open'),
});

export const slotBooking = mysqlTable('slot_booking', {
  bookingId: int('booking_id').autoincrement().primaryKey().notNull(),
  slotId: int('slot_id')
    .notNull()
    .unique()
    .references(() => meetupSlot.slotId, { onDelete: 'cascade' }),
  studentId: int('student_id')
    .notNull()
    .references(() => studentProfile.userId, { onDelete: 'cascade' }),
  purpose: varchar('purpose', { length: 255 }),
  bookedAt: datetime('booked_at').notNull(),
});

export const researchProject = mysqlTable('research_project', {
  rprojectId: int('rproject_id').autoincrement().primaryKey().notNull(),
  piId: int('pi_id')
    .notNull()
    .references(() => facultyProfile.userId, { onDelete: 'cascade' }),
  title: varchar('title', { length: 200 }).notNull(),
  description: text('description'),
  domainId: int('domain_id')
    .notNull()
    .references(() => domain.domainId, { onDelete: 'restrict' }),
  status: mysqlEnum('status', ['active', 'completed']).notNull().default('active'),
  startYear: int('start_year').notNull(),
  endYear: int('end_year'),
});

export const facultyExpertise = mysqlTable(
  'faculty_expertise',
  {
    facultyId: int('faculty_id')
      .notNull()
      .references(() => facultyProfile.userId, { onDelete: 'cascade' }),
    domainId: int('domain_id')
      .notNull()
      .references(() => domain.domainId, { onDelete: 'restrict' }),
    proficiency: mysqlEnum('proficiency', ['basic', 'intermediate', 'expert']).notNull(),
  },
  (t) => [primaryKey({ columns: [t.facultyId, t.domainId] })]
);

export const raOpening = mysqlTable('ra_opening', {
  openingId: int('opening_id').autoincrement().primaryKey().notNull(),
  piId: int('pi_id')
    .notNull()
    .references(() => facultyProfile.userId, { onDelete: 'cascade' }),
  rprojectId: int('rproject_id').references(() => researchProject.rprojectId, {
    onDelete: 'set null',
  }),
  title: varchar('title', { length: 200 }).notNull(),
  description: text('description').notNull(),
  requiredSkills: text('required_skills'),
  positions: int('positions').notNull().default(1),
  deadlineAt: datetime('deadline_at').notNull(),
  status: mysqlEnum('status', ['open', 'closed']).notNull().default('open'),
});

export const raApplication = mysqlTable(
  'ra_application',
  {
    raApplicationId: int('ra_application_id').autoincrement().primaryKey().notNull(),
    openingId: int('opening_id')
      .notNull()
      .references(() => raOpening.openingId, { onDelete: 'cascade' }),
    studentId: int('student_id')
      .notNull()
      .references(() => studentProfile.userId, { onDelete: 'cascade' }),
    statement: text('statement'),
    status: mysqlEnum('status', ['pending', 'accepted', 'declined'])
      .notNull()
      .default('pending'),
    teamRole: varchar('team_role', { length: 100 }),
    appliedAt: datetime('applied_at').notNull(),
  },
  (t) => [uniqueIndex('uq_ra_app_opening_student').on(t.openingId, t.studentId)]
);

export const continuationRequest = mysqlTable('continuation_request', {
  requestId: int('request_id').autoincrement().primaryKey().notNull(),
  rprojectId: int('rproject_id')
    .notNull()
    .references(() => researchProject.rprojectId, { onDelete: 'cascade' }),
  studentId: int('student_id')
    .notNull()
    .references(() => studentProfile.userId, { onDelete: 'cascade' }),
  justification: text('justification').notNull(),
  status: mysqlEnum('status', ['pending', 'approved', 'declined'])
    .notNull()
    .default('pending'),
  decidedBy: int('decided_by').references(() => facultyProfile.userId, {
    onDelete: 'set null',
  }),
  decidedAt: datetime('decided_at'),
  createdAt: datetime('created_at').notNull(),
});
