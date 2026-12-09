import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_ALUMNI_FIELD_PRIVACY, DEFAULT_SYSTEM_CONFIG } from '@iuccarp/shared';
import { createDbPool, schema, encryptMobile } from '../apps/api/src/modules/data-access-layer/index.js';
import { hashPassword } from '../apps/api/src/modules/auth-rbac/password.js';
import {
  SEED_ARCHIVED_PROJECTS,
  SEED_DOMAINS,
  SEED_TECHNOLOGIES,
} from '../apps/api/src/modules/capstone-manager/seed-fixtures.js';
import { eq } from 'drizzle-orm';

const DEMO_PASSWORD = 'DemoPassword123!';

export async function runSeed(): Promise<void> {
  const encKey = process.env.DATA_ENCRYPTION_KEY ?? '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const { pool, db } = createDbPool();

  try {
    // 1. Seed departments
    const departmentsData = [
      { name: 'Computer Science and Engineering', code: 'CSE' },
      { name: 'Electrical and Electronic Engineering', code: 'EEE' },
      { name: 'Business Administration', code: 'BBA' },
      { name: 'Information and Communications Engineering', code: 'ICE' },
    ];
    for (const dept of departmentsData) {
      await db
        .insert(schema.department)
        .values(dept)
        .onDuplicateKeyUpdate({ set: { name: dept.name } });
    }
    const [cseDept] = await db
      .select()
      .from(schema.department)
      .where(eq(schema.department.code, 'CSE'))
      .limit(1);
    if (!cseDept) {
      throw new Error('Failed to resolve CSE department');
    }

    // 2. Seed shared lookups (domain, technology, skill)
    for (const name of SEED_DOMAINS) {
      await db.insert(schema.domain).values({ name }).onDuplicateKeyUpdate({ set: { name } });
    }
    for (const name of SEED_TECHNOLOGIES) {
      await db.insert(schema.technology).values({ name }).onDuplicateKeyUpdate({ set: { name } });
    }
    for (const name of [
      'TypeScript',
      'React',
      'Node.js',
      'Python',
      'SQL',
      'REST APIs',
      'Machine Learning',
      'Docker',
      'UI/UX Design',
      'Data Analysis',
      'Java',
      'Technical Writing',
    ]) {
      await db.insert(schema.skill).values({ name }).onDuplicateKeyUpdate({ set: { name } });
    }

    // 3. Seed system_config defaults
    const now = new Date();
    for (const [configKey, configValue] of Object.entries(DEFAULT_SYSTEM_CONFIG)) {
      await db
        .insert(schema.systemConfig)
        .values({ configKey, configValue, updatedBy: null, updatedAt: now })
        .onDuplicateKeyUpdate({ set: { configValue } });
    }

    // 4. Seed clearly fake demo accounts for every role
    const passwordHash = await hashPassword(DEMO_PASSWORD);
    const demoUsers: Array<{
      email: string;
      role: 'student' | 'faculty' | 'alumni' | 'employer' | 'admin' | 'maintenance';
      fullName: string;
      universityId: string | null;
      status: 'active' | 'pending_admin';
      preferredLanguage: 'en' | 'bn';
      mobile: string;
      isResearcher?: boolean;
      designation?: string;
      admissionTerm?: string;
      expectedGraduationYear?: number;
      orgName?: string;
      industry?: string;
      allowsDirectOutreach?: boolean;
      recruitmentEmail?: string | null;
    }> = [
      {
        email: '2024-3-60-001@std.ewubd.edu',
        role: 'student',
        fullName: 'Demo Student (CSE)',
        universityId: '2024-3-60-001',
        status: 'active',
        preferredLanguage: 'en',
        mobile: '+8801700000001',
        admissionTerm: 'Fall 2024',
        expectedGraduationYear: 2028,
      },
      {
        email: 'faculty.demo@ewubd.edu',
        role: 'faculty',
        fullName: 'Dr. Demo Faculty',
        universityId: null,
        status: 'active',
        preferredLanguage: 'en',
        mobile: '+8801700000002',
        designation: 'Assistant Professor',
        isResearcher: false,
      },
      {
        email: 'researcher.demo@ewubd.edu',
        role: 'faculty',
        fullName: 'Prof. Demo Researcher (PI)',
        universityId: null,
        status: 'active',
        preferredLanguage: 'en',
        mobile: '+8801700000003',
        designation: 'Professor',
        isResearcher: true,
      },
      {
        email: 'alumni.demo@example.com',
        role: 'alumni',
        fullName: 'Demo Alumni Member',
        universityId: '2019-1-60-012',
        status: 'active',
        preferredLanguage: 'bn',
        mobile: '+8801700000004',
      },
      {
        email: 'alumni.founder@example.com',
        role: 'alumni',
        fullName: 'Nadia Rahman (Alumni Founder)',
        universityId: '2018-1-60-031',
        status: 'active',
        preferredLanguage: 'en',
        mobile: '+8801700000010',
      },
      {
        email: 'hr@demotech.example.com',
        role: 'employer',
        fullName: 'Demo Employer HR',
        universityId: null,
        status: 'active',
        preferredLanguage: 'en',
        mobile: '+8801700000005',
        orgName: 'DemoTech Solutions Ltd.',
        industry: 'Software & IT',
        allowsDirectOutreach: true,
        recruitmentEmail: 'hr@demotech.example.com',
      },
      {
        email: 'talent@finbridge.example.com',
        role: 'employer',
        fullName: 'FinBridge Talent Lead',
        universityId: null,
        status: 'active',
        preferredLanguage: 'en',
        mobile: '+8801700000009',
        orgName: 'FinBridge Analytics',
        industry: 'FinTech',
        allowsDirectOutreach: false,
        recruitmentEmail: 'private-hr@finbridge.example.com',
      },
      {
        email: 'pending.hr@newcorp.example.com',
        role: 'employer',
        fullName: 'Pending Employer HR',
        universityId: null,
        status: 'pending_admin',
        preferredLanguage: 'en',
        mobile: '+8801700000006',
        orgName: 'NewCorp Ventures',
        industry: 'FinTech',
      },
      {
        email: 'admin@ewubd.edu',
        role: 'admin',
        fullName: 'Career Office Admin',
        universityId: null,
        status: 'active',
        preferredLanguage: 'en',
        mobile: '+8801700000007',
      },
      {
        email: 'maintenance@ewubd.edu',
        role: 'maintenance',
        fullName: 'System Maintenance Lead',
        universityId: null,
        status: 'active',
        preferredLanguage: 'en',
        mobile: '+8801700000008',
      },
    ];

    for (const u of demoUsers) {
      const existing = await db
        .select()
        .from(schema.user)
        .where(eq(schema.user.email, u.email))
        .limit(1);

      let userId: number;
      if (existing.length > 0 && existing[0]) {
        userId = existing[0].userId;
      } else {
        const [result] = await db.insert(schema.user).values({
          email: u.email,
          personalEmail: null,
          passwordHash,
          role: u.role,
          fullName: u.fullName,
          mobileEncrypted: encryptMobile(u.mobile, encKey),
          universityId: u.universityId,
          preferredLanguage: u.preferredLanguage,
          status: u.status,
          failedLoginCount: 0,
          lockedUntil: null,
          emailVerifiedAt: now,
          createdAt: now,
        });
        userId = result.insertId;
      }

      if (u.role === 'student') {
        await db
          .insert(schema.studentProfile)
          .values({
            userId,
            departmentId: cseDept.departmentId,
            admissionTerm: u.admissionTerm ?? 'Fall 2024',
            expectedGraduationYear: u.expectedGraduationYear ?? 2028,
          })
          .onDuplicateKeyUpdate({ set: { departmentId: cseDept.departmentId } });
      } else if (u.role === 'faculty') {
        await db
          .insert(schema.facultyProfile)
          .values({
            userId,
            departmentId: cseDept.departmentId,
            designation: u.designation ?? 'Lecturer',
            isResearcher: u.isResearcher ?? false,
          })
          .onDuplicateKeyUpdate({ set: { isResearcher: u.isResearcher ?? false } });
      } else if (u.role === 'employer') {
        await db
          .insert(schema.employerProfile)
          .values({
            userId,
            organizationName: u.orgName ?? 'Demo Employer',
            industry: u.industry ?? 'Technology',
            website: 'https://example.com',
            officialEmail: u.email,
            allowsDirectOutreach: u.allowsDirectOutreach ?? false,
            recruitmentEmail: u.recruitmentEmail ?? null,
          })
          .onDuplicateKeyUpdate({
            set: {
              organizationName: u.orgName ?? 'Demo Employer',
              allowsDirectOutreach: u.allowsDirectOutreach ?? false,
              recruitmentEmail: u.recruitmentEmail ?? null,
            },
          });
      } else if (u.role === 'alumni') {
        const isFounder = u.email === 'alumni.founder@example.com';
        await db
          .insert(schema.alumniProfile)
          .values({
            userId,
            batchYear: isFounder ? 2018 : 2019,
            graduationYear: isFounder ? 2022 : 2023,
            currentPosition: isFounder ? 'Co-Founder & CTO' : 'Senior Software Engineer',
            organization: isFounder ? 'Bengal Cloud Labs' : 'Demo Alumni Corp',
            industry: isFounder ? 'Cloud & SaaS' : 'Software & IT',
            careerPath: isFounder
              ? 'Started as Backend Intern -> Lead Engineer -> Startup CTO'
              : 'EWU CSE -> FinTech Backend Engineer',
            higherStudies: isFounder ? 'MSc in Distributed Systems' : null,
            preferredContact: isFounder ? 'linkedin' : 'in_platform',
            linkedinUrl: isFounder ? 'https://linkedin.com/in/nadia-ewu-demo' : null,
          })
          .onDuplicateKeyUpdate({
            set: {
              organization: isFounder ? 'Bengal Cloud Labs' : 'Demo Alumni Corp',
              currentPosition: isFounder ? 'Co-Founder & CTO' : 'Senior Software Engineer',
            },
          });
      }

      if (u.status === 'pending_admin') {
        const existingReq = await db
          .select()
          .from(schema.verificationRequest)
          .where(eq(schema.verificationRequest.userId, userId))
          .limit(1);
        if (existingReq.length === 0) {
          await db.insert(schema.verificationRequest).values({
            userId,
            requestType: u.role === 'employer' ? 'employer' : 'faculty',
            status: 'pending',
            submittedAt: now,
          });
        }
      }
    }

    // 5. Phase 2 Capstone Seed: 15+ archived projects, faculty topics, ideas, and sample team/proposal
    const allDomains = await db.select().from(schema.domain);
    const domainByName = new Map(allDomains.map((d) => [d.name, d.domainId]));
    const allTechs = await db.select().from(schema.technology);
    const techByName = new Map(allTechs.map((t) => [t.name, t.technologyId]));

    const resolveUser = async (email: string) => {
      const [row] = await db.select().from(schema.user).where(eq(schema.user.email, email)).limit(1);
      if (!row) throw new Error(`Missing seeded user ${email}`);
      return row;
    };

    const demoStudent = await resolveUser('2024-3-60-001@std.ewubd.edu');
    const demoFaculty = await resolveUser('faculty.demo@ewubd.edu');
    const demoResearcher = await resolveUser('researcher.demo@ewubd.edu');
    const demoAdmin = await resolveUser('admin@ewubd.edu');

    const existingArchives = await db.select().from(schema.archivedProject);
    const existingArchiveTitles = new Set(existingArchives.map((a) => a.title));

    for (const item of SEED_ARCHIVED_PROJECTS) {
      if (existingArchiveTitles.has(item.title)) continue;
      const supervisorId =
        item.supervisorEmail === demoResearcher.email ? demoResearcher.userId : demoFaculty.userId;
      const domainId = domainByName.get(item.domainName);
      if (!domainId) continue;

      const [archRes] = await db.insert(schema.archivedProject).values({
        proposalId: null,
        title: item.title,
        abstract: item.abstract,
        supervisorId,
        domainId,
        projectYear: item.projectYear,
        tools: item.tools,
        results: item.results,
        limitations: item.limitations,
        futureWork: item.futureWork,
        reportUrl: item.reportUrl,
        githubUrl: item.githubUrl,
        archivedBy: demoAdmin.userId,
        archivedAt: now,
      });

      for (const techName of item.technologies) {
        const techId = techByName.get(techName);
        if (techId) {
          await db
            .insert(schema.archiveTechnology)
            .values({ archiveId: archRes.insertId, technologyId: techId })
            .onDuplicateKeyUpdate({ set: { technologyId: techId } });
        }
      }
    }

    const existingTopics = await db.select().from(schema.capstoneTopic);
    const existingTopicTitles = new Set(existingTopics.map((t) => t.title));
    const sampleTopics = [
      {
        facultyId: demoFaculty.userId,
        title: 'Smart Campus IoT Energy Telemetry & Anomaly Alerts',
        description: 'Build a real-time classroom power monitor with anomaly alerts and mobile dashboard.',
        requiredSkills: 'TypeScript, Node.js, MQTT, MySQL',
        totalSlots: 3,
        status: 'open' as const,
      },
      {
        facultyId: demoFaculty.userId,
        title: 'Automated Accessibility Checker for University Portals',
        description: 'Develop a CI/browser audit pipeline checking WCAG 2.1 AA contrast and keyboard flows.',
        requiredSkills: 'TypeScript, React, Playwright',
        totalSlots: 2,
        status: 'open' as const,
      },
      {
        facultyId: demoResearcher.userId,
        title: 'Bangla Clinical Named Entity Recognition from Medical Notes',
        description: 'Fine-tune transformer models to extract medication and dosage entities from Bangla text.',
        requiredSkills: 'Python, PyTorch, NLP',
        totalSlots: 2,
        status: 'open' as const,
      },
      {
        facultyId: demoResearcher.userId,
        title: 'Legacy Campus Network Packet Inspector (Cohort Filled)',
        description: 'Analyze synthetic packet captures for suspicious DNS tunneling patterns.',
        requiredSkills: 'Python, Networking, Cybersecurity',
        totalSlots: 1,
        status: 'closed' as const,
      },
    ];
    for (const topic of sampleTopics) {
      if (!existingTopicTitles.has(topic.title)) {
        await db.insert(schema.capstoneTopic).values({ ...topic, createdAt: now });
      }
    }

    const existingIdeas = await db.select().from(schema.idea);
    if (existingIdeas.length === 0) {
      const [ideaRes] = await db.insert(schema.idea).values({
        studentId: demoStudent.userId,
        title: 'Dhaka Traffic Signal Optimizer with Sensor Telemetry',
        description:
          'Use road intersection sensor feeds to predict congestion windows and suggest adaptive green-light intervals.',
        keywords: 'traffic, congestion, dhaka, sensor, predictor',
        status: 'open',
        createdAt: now,
      });
      await db.insert(schema.ideaComment).values({
        ideaId: ideaRes.insertId,
        authorId: demoFaculty.userId,
        commentType: 'faculty_advice',
        body: 'Good direction—review the 2025 Dhaka Traffic Congestion Predictor archive limitations and focus on nighttime/monsoon edge cases.',
        createdAt: now,
      });
      await db.insert(schema.idea).values({
        studentId: demoStudent.userId,
        title: 'EWU Peer Code Review Rubric Assistant',
        description: 'Help lab instructors score TypeScript assignments with rubric checklists and inline hints.',
        keywords: 'rubric, grading, typescript, education',
        status: 'open',
        createdAt: now,
      });
    }

    const existingTeams = await db.select().from(schema.team);
    if (existingTeams.length === 0) {
      const [teamRes] = await db.insert(schema.team).values({
        name: 'Team Alpha (CSE)',
        createdBy: demoStudent.userId,
        createdAt: now,
      });
      await db.insert(schema.teamMember).values({
        teamId: teamRes.insertId,
        studentId: demoStudent.userId,
        joinedAt: now,
      });

      const [firstTopic] = await db.select().from(schema.capstoneTopic).limit(1);
      const [propRes] = await db.insert(schema.proposal).values({
        teamId: teamRes.insertId,
        topicId: firstTopic?.topicId ?? null,
        supervisorId: demoFaculty.userId,
        title: 'Campus Smart Energy Telemetry Dashboard',
        abstract:
          'A modular web and IoT telemetry platform that tracks building power spikes and warns facilities teams before peak overload.',
        status: 'approved',
        lastSavedAt: now,
        submittedAt: now,
        decidedAt: now,
        decisionNote: 'Approved for Phase 2 milestone tracking.',
      });

      const dueBase = new Date(now.getTime());
      const milestoneDefs: Array<{ type: 'proposal_doc' | 'progress_report' | 'final_report' | 'demo_link'; title: string; days: number }> = [
        { type: 'proposal_doc', title: 'Formal Proposal Document (PDF)', days: 14 },
        { type: 'progress_report', title: 'Mid-Term Progress Report', days: 45 },
        { type: 'final_report', title: 'Final Capstone Report & Code ZIP', days: 90 },
        { type: 'demo_link', title: 'Demo & Repository Link', days: 95 },
      ];
      for (const m of milestoneDefs) {
        const dueAt = new Date(dueBase.getTime() + m.days * 86_400_000);
        await db.insert(schema.milestone).values({
          proposalId: propRes.insertId,
          milestoneType: m.type,
          title: m.title,
          dueAt,
          submittedAt: null,
          status: 'pending',
          demoUrl: null,
        });
      }
    }

    // 6. Phase 3 Career Seed: Portfolio, Postings, Applications & Interviews
    const allSkills = await db.select().from(schema.skill);
    const skillByName = new Map(allSkills.map((s) => [s.name, s.skillId]));
    const demoEmployer = await resolveUser('hr@demotech.example.com');
    const finbridgeEmployer = await resolveUser('talent@finbridge.example.com');

    const existingPortfolios = await db
      .select()
      .from(schema.portfolio)
      .where(eq(schema.portfolio.studentId, demoStudent.userId))
      .limit(1);

    let studentPortfolioId: number;
    if (existingPortfolios.length > 0 && existingPortfolios[0]) {
      studentPortfolioId = existingPortfolios[0].portfolioId;
    } else {
      const [pRes] = await db.insert(schema.portfolio).values({
        studentId: demoStudent.userId,
        headline: 'Full-Stack Software Engineering Student (CSE, EWU)',
        summary:
          'Building scalable TypeScript, React, and MySQL web applications with a focus on accessibility and clean REST APIs.',
        cvFilePath: null,
        visibility: 'verified_employers',
        updatedAt: now,
      });
      studentPortfolioId = pRes.insertId;

      await db.insert(schema.portfolioItem).values([
        {
          portfolioId: studentPortfolioId,
          itemType: 'project',
          title: 'Campus Smart Energy Telemetry Dashboard',
          description: 'Designed Express API and React dashboard for classroom energy telemetry.',
          organization: 'East West University',
          startDate: '2026-01-15',
          endDate: '2026-05-20',
          linkUrl: 'https://github.com/ewu-demo/energy-telemetry',
        },
        {
          portfolioId: studentPortfolioId,
          itemType: 'certification',
          title: 'Meta Back-End Developer Specialization',
          description: 'Completed relational databases, APIs, and authentication coursework.',
          organization: 'Coursera',
          startDate: '2025-08-01',
          endDate: '2025-11-10',
          linkUrl: 'https://example.com/cert/backend',
        },
      ]);

      for (const sName of ['TypeScript', 'React', 'SQL']) {
        const sid = skillByName.get(sName);
        if (sid) {
          await db
            .insert(schema.portfolioSkill)
            .values({ portfolioId: studentPortfolioId, skillId: sid })
            .onDuplicateKeyUpdate({ set: { skillId: sid } });
        }
      }
    }

    const existingPostings = await db.select().from(schema.posting);
    const existingPostingTitles = new Set(existingPostings.map((p) => p.title));
    const seedPostings: Array<{
      employerId: number;
      title: string;
      postingType: 'job' | 'internship';
      field: string;
      description: string;
      location: string;
      workMode: 'onsite' | 'remote' | 'hybrid';
      duration: string | null;
      isPaid: boolean;
      eligibility: string;
      screeningQuestions: Array<{ questionId: string; prompt: string; required: boolean }>;
      deadlineDays: number;
      recruitmentEmail: string | null;
      status: 'published' | 'pending_approval';
      skills: string[];
    }> = [
      {
        employerId: demoEmployer.userId,
        title: 'Software Engineering Intern (React & TypeScript)',
        postingType: 'internship',
        field: 'Software Engineering',
        description:
          'Work alongside product engineers to build accessible UI components, write integration tests, and ship weekly features.',
        location: 'Dhaka / Remote',
        workMode: 'remote',
        duration: '3 months',
        isPaid: true,
        eligibility: 'CSE/ICE undergraduates in 6th semester or above',
        screeningQuestions: [
          {
            questionId: 'q_project',
            prompt: 'Describe a React or TypeScript project you built and what you learned.',
            required: true,
          },
          {
            questionId: 'q_availability',
            prompt: 'How many hours per week can you commit during the semester?',
            required: false,
          },
        ],
        deadlineDays: 45,
        recruitmentEmail: 'hr@demotech.example.com',
        status: 'published',
        skills: ['TypeScript', 'React', 'REST APIs'],
      },
      {
        employerId: demoEmployer.userId,
        title: 'Junior Full-Stack Developer (Node.js + SQL)',
        postingType: 'job',
        field: 'Software Engineering',
        description:
          'Full-time entry role maintaining modular backend APIs, Drizzle/MySQL migrations, and cloud deployments.',
        location: 'Banani, Dhaka',
        workMode: 'hybrid',
        duration: null,
        isPaid: true,
        eligibility: 'Final-year students or recent EWU CSE graduates',
        screeningQuestions: [
          {
            questionId: 'q_backend',
            prompt: 'Tell us about your experience designing REST APIs or SQL schemas.',
            required: true,
          },
        ],
        deadlineDays: 60,
        recruitmentEmail: 'hr@demotech.example.com',
        status: 'published',
        skills: ['TypeScript', 'Node.js', 'SQL', 'Docker'],
      },
      {
        employerId: finbridgeEmployer.userId,
        title: 'Data Analytics & Risk Modeling Intern',
        postingType: 'internship',
        field: 'Data Science',
        description:
          'Assist analytics leads with SQL data cleaning, cohort KPIs, and Python exploratory notebooks for digital banking.',
        location: 'Motijheel, Dhaka',
        workMode: 'onsite',
        duration: '4 months',
        isPaid: true,
        eligibility: 'Strong SQL & Python fundamentals required',
        screeningQuestions: [
          {
            questionId: 'q_analytics',
            prompt: 'Describe a dataset or analytics problem you worked on with SQL or Python.',
            required: true,
          },
        ],
        deadlineDays: 35,
        recruitmentEmail: 'private-hr@finbridge.example.com',
        status: 'published',
        skills: ['Python', 'SQL', 'Data Analysis'],
      },
      {
        employerId: demoEmployer.userId,
        title: 'QA Automation Trainee (Pending Career Office Approval)',
        postingType: 'internship',
        field: 'Quality Assurance',
        description:
          'Design automated Playwright end-to-end test suites for fintech and campus portals.',
        location: 'Dhaka',
        workMode: 'onsite',
        duration: '3 months',
        isPaid: false,
        eligibility: 'Open to all CSE students',
        screeningQuestions: [],
        deadlineDays: 50,
        recruitmentEmail: 'hr@demotech.example.com',
        status: 'pending_approval',
        skills: ['TypeScript', 'REST APIs'],
      },
    ];

    let firstPublishedPostingId: number | null =
      existingPostings.find((p) => p.status === 'published')?.postingId ?? null;

    for (const sp of seedPostings) {
      if (existingPostingTitles.has(sp.title)) continue;
      const deadlineAt = new Date(now.getTime() + sp.deadlineDays * 86_400_000);
      const [pInsert] = await db.insert(schema.posting).values({
        employerId: sp.employerId,
        title: sp.title,
        postingType: sp.postingType,
        field: sp.field,
        description: sp.description,
        location: sp.location,
        workMode: sp.workMode,
        duration: sp.duration,
        isPaid: sp.isPaid,
        eligibility: sp.eligibility,
        screeningQuestionsJson: sp.screeningQuestions.length > 0 ? sp.screeningQuestions : null,
        deadlineAt,
        recruitmentEmail: sp.recruitmentEmail,
        status: sp.status,
        reviewedBy: sp.status === 'published' ? demoAdmin.userId : null,
        reviewedAt: sp.status === 'published' ? now : null,
        createdAt: now,
      });
      if (sp.status === 'published' && firstPublishedPostingId === null) {
        firstPublishedPostingId = pInsert.insertId;
      }
      for (const sName of sp.skills) {
        const sid = skillByName.get(sName);
        if (sid) {
          await db
            .insert(schema.postingSkill)
            .values({ postingId: pInsert.insertId, skillId: sid })
            .onDuplicateKeyUpdate({ set: { skillId: sid } });
        }
      }
    }

    if (firstPublishedPostingId !== null) {
      const existingApps = await db.select().from(schema.application);
      if (existingApps.length === 0) {
        const [appRes] = await db.insert(schema.application).values({
          postingId: firstPublishedPostingId,
          studentId: demoStudent.userId,
          status: 'interview',
          applicantDescription:
            'Final-year EWU CSE undergraduate focused on accessible React UI engineering and TypeScript monorepos.',
          screeningAnswersJson: [
            {
              questionId: 'q_project',
              prompt: 'Describe a React or TypeScript project you built and what you learned.',
              answer:
                'Built a role-aware campus portal using React 19, Vite, TanStack Query, and Zod shared schemas.',
            },
          ],
          appliedAt: now,
          updatedAt: now,
        });
        await db.insert(schema.interview).values({
          applicationId: appRes.insertId,
          scheduledAt: new Date(now.getTime() + 5 * 86_400_000),
          mode: 'online',
          locationOrLink: 'https://meet.example.com/demotech-interview',
          notes: 'Prepare to walk through your React & TypeScript capstone project.',
        });
      }
    }

    // 7. Phase 4 Alumni & Meetup Seed: Privacy toggles, mentorship, feed, meetup & open 1-on-1 slots
    const demoAlumni = await resolveUser('alumni.demo@example.com');
    const founderAlumni = await resolveUser('alumni.founder@example.com');

    for (const [fieldName, visibility] of Object.entries(DEFAULT_ALUMNI_FIELD_PRIVACY)) {
      await db
        .insert(schema.alumniFieldPrivacy)
        .values({ userId: demoAlumni.userId, fieldName, visibility })
        .onDuplicateKeyUpdate({ set: { fieldName } });
    }

    const founderPrivacy: Record<string, 'public' | 'verified_users' | 'private'> = {
      ...DEFAULT_ALUMNI_FIELD_PRIVACY,
      organization: 'public',
      batch_year: 'verified_users',
      graduation_year: 'verified_users',
      current_position: 'verified_users',
      industry: 'verified_users',
      career_path: 'verified_users',
      higher_studies: 'verified_users',
      linkedin_url: 'verified_users',
      email: 'private',
      phone: 'private',
    };
    for (const [fieldName, visibility] of Object.entries(founderPrivacy)) {
      await db
        .insert(schema.alumniFieldPrivacy)
        .values({ userId: founderAlumni.userId, fieldName, visibility })
        .onDuplicateKeyUpdate({ set: { fieldName } });
    }

    const existingFeed = await db.select().from(schema.feedPost);
    if (existingFeed.length === 0) {
      await db.insert(schema.feedPost).values([
        {
          alumnusId: founderAlumni.userId,
          postType: 'career_path',
          title: 'From EWU CSE Capstone to Building a Cloud Startup',
          body: 'Focus on clean database indexing and system reliability early—those skills helped me ship our first multi-tenant product in 90 days.',
          createdAt: now,
        },
        {
          alumnusId: demoAlumni.userId,
          postType: 'job_referral',
          title: 'TypeScript & Node.js Associate Referral Window Open',
          body: 'My engineering team has two openings for final-year interns. Send a mentorship/referral request with your portfolio link.',
          createdAt: now,
        },
      ]);
    }

    const existingMentorship = await db.select().from(schema.mentorshipRequest);
    if (existingMentorship.length === 0) {
      await db.insert(schema.mentorshipRequest).values({
        studentId: demoStudent.userId,
        alumnusId: founderAlumni.userId,
        requestType: 'mentorship',
        topic: 'Distributed systems architecture career advice',
        message: 'Hello Nadia apu, I would love feedback on my backend portfolio and graduate study plan.',
        status: 'pending',
        createdAt: now,
        respondedAt: null,
      });
    }

    const existingMeetups = await db.select().from(schema.meetup);
    if (existingMeetups.length === 0) {
      const eventDate = new Date(now.getTime() + 30 * 86_400_000).toISOString().slice(0, 10);
      const [meetupRes] = await db.insert(schema.meetup).values({
        title: 'Annual EWU Student-Alumni Meetup 2026',
        eventDate,
        venue: 'EWU Main Auditorium & Courtyard, Aftabnagar',
        registrationOpen: true,
        createdBy: demoAdmin.userId,
      });

      const [s1] = await db.insert(schema.businessShowcase).values({
        meetupId: meetupRes.insertId,
        alumnusId: founderAlumni.userId,
        businessName: 'Bengal Cloud Labs',
        description: 'Cloud-native telemetry and observability SaaS built in Dhaka.',
        website: 'https://bengalcloud.example.com',
      });
      const [s2] = await db.insert(schema.businessShowcase).values({
        meetupId: meetupRes.insertId,
        alumnusId: demoAlumni.userId,
        businessName: 'Demo Alumni Tech Advisory',
        description: 'Mock technical interviews and career readiness mentoring.',
        website: 'https://demoalumni.example.com',
      });

      const dayStart = new Date(now.getTime() + 30 * 86_400_000);
      dayStart.setUTCHours(10, 0, 0, 0);
      await db.insert(schema.meetupSlot).values([
        {
          showcaseId: s1.insertId,
          startAt: new Date(dayStart.getTime()),
          endAt: new Date(dayStart.getTime() + 20 * 60_000),
          status: 'open',
        },
        {
          showcaseId: s1.insertId,
          startAt: new Date(dayStart.getTime() + 30 * 60_000),
          endAt: new Date(dayStart.getTime() + 50 * 60_000),
          status: 'open',
        },
        {
          showcaseId: s2.insertId,
          startAt: new Date(dayStart.getTime()),
          endAt: new Date(dayStart.getTime() + 20 * 60_000),
          status: 'open',
        },
        {
          showcaseId: s2.insertId,
          startAt: new Date(dayStart.getTime() + 30 * 60_000),
          endAt: new Date(dayStart.getTime() + 50 * 60_000),
          status: 'open',
        },
      ]);
    }

    // 8. Phase 5 Research Basics Seed: Faculty Expertise, Research Projects, RA Openings & Continuation Request
    const aiDomainId = domainByName.get('Artificial Intelligence');
    const seDomainId = domainByName.get('Software Engineering');
    const netDomainId = domainByName.get('Networking');
    const dsDomainId = domainByName.get('Data Science');

    if (aiDomainId && dsDomainId && seDomainId && netDomainId) {
      await db
        .insert(schema.facultyExpertise)
        .values([
          { facultyId: demoResearcher.userId, domainId: aiDomainId, proficiency: 'expert' },
          { facultyId: demoResearcher.userId, domainId: dsDomainId, proficiency: 'intermediate' },
          { facultyId: demoFaculty.userId, domainId: seDomainId, proficiency: 'expert' },
          { facultyId: demoFaculty.userId, domainId: netDomainId, proficiency: 'intermediate' },
        ])
        .onDuplicateKeyUpdate({ set: { proficiency: 'expert' } });

      const existingRProjects = await db.select().from(schema.researchProject);
      const existingRProjectTitles = new Set(existingRProjects.map((p) => p.title));
      let activeAiProjId: number | null =
        existingRProjects.find((p) => p.status === 'active')?.rprojectId ?? null;
      let completedProjId: number | null =
        existingRProjects.find((p) => p.status === 'completed')?.rprojectId ?? null;

      if (!existingRProjectTitles.has('Bangla Clinical NLP Benchmark & Bias Evaluation')) {
        const [rp1] = await db.insert(schema.researchProject).values({
          piId: demoResearcher.userId,
          title: 'Bangla Clinical NLP Benchmark & Bias Evaluation',
          description:
            'Curating de-identified Bangla clinical discharge notes to evaluate named-entity accuracy and fairness.',
          domainId: aiDomainId,
          status: 'active',
          startYear: 2026,
          endYear: null,
        });
        activeAiProjId = rp1.insertId;
      }

      if (!existingRProjectTitles.has('Dhaka Urban Mobility Demand Forecasting with Graph Nets')) {
        await db.insert(schema.researchProject).values({
          piId: demoResearcher.userId,
          title: 'Dhaka Urban Mobility Demand Forecasting with Graph Nets',
          description:
            'Spatio-temporal graph neural networks predicting bus corridor overcrowding.',
          domainId: dsDomainId,
          status: 'active',
          startYear: 2026,
          endYear: null,
        });
      }

      if (!existingRProjectTitles.has('Campus Microgrid Fault Telemetry & Load Balancing')) {
        const [rp3] = await db.insert(schema.researchProject).values({
          piId: demoResearcher.userId,
          title: 'Campus Microgrid Fault Telemetry & Load Balancing',
          description:
            'Completed two-semester telemetry study across academic labs with open continuation datasets.',
          domainId: dsDomainId,
          status: 'completed',
          startYear: 2024,
          endYear: 2025,
        });
        completedProjId = rp3.insertId;
      }

      const existingOpenings = await db.select().from(schema.raOpening);
      if (existingOpenings.length === 0) {
        await db.insert(schema.raOpening).values([
          {
            piId: demoResearcher.userId,
            rprojectId: activeAiProjId,
            title: 'Undergraduate Research Assistant — Bangla Clinical NLP',
            description:
              'Assist with dataset annotation QA, PyTorch fine-tuning runs, and evaluation error analysis.',
            requiredSkills: 'Python, PyTorch, NLP, Technical Writing',
            positions: 2,
            deadlineAt: new Date(now.getTime() + 40 * 86_400_000),
            status: 'open',
          },
          {
            piId: demoResearcher.userId,
            rprojectId: null,
            title: 'Research Assistant — Data Engineering & Pipeline Automation',
            description:
              'Maintain reproducible SQL/Python ETL workflows and experiment tracking dashboards.',
            requiredSkills: 'Python, SQL, Data Analysis',
            positions: 1,
            deadlineAt: new Date(now.getTime() + 30 * 86_400_000),
            status: 'open',
          },
        ]);
      }

      if (completedProjId !== null) {
        const existingCont = await db.select().from(schema.continuationRequest);
        if (existingCont.length === 0) {
          await db.insert(schema.continuationRequest).values({
            rprojectId: completedProjId,
            studentId: demoStudent.userId,
            justification:
              'I would like to extend the completed microgrid dataset with solar rooftop battery forecasting for my senior study.',
            status: 'pending',
            decidedBy: null,
            decidedAt: null,
            createdAt: now,
          });
        }
      }
    }

    console.log(
      `[seed] Seeded departments, lookups, system_config, ${demoUsers.length} demo accounts (password: ${DEMO_PASSWORD}), ${SEED_ARCHIVED_PROJECTS.length} archived capstones, topics, ideas, capstone proposal, career postings/portfolio, alumni/meetup, and research basics.`
    );
  } finally {
    await pool.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runSeed()
    .then(() => {
      console.log('[seed] Done.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[seed] Failed:', err);
      process.exit(1);
    });
}
