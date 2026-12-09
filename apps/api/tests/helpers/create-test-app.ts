import crypto from 'node:crypto';
import { loadEnv } from '../../src/config/env.js';
import { createApp } from '../../src/http/app.js';
import {
  AccountService,
  InMemoryAccountRepository,
  InMemoryDepartmentRepository,
  InMemoryEmailConfirmationRepository,
  type AccountRecord,
} from '../../src/modules/account-manager/index.js';
import {
  AdminAnalyticsService,
  AdminVerificationService,
  InMemoryAnalyticsDataSource,
  InMemoryVerificationRequestRepository,
} from '../../src/modules/admin-analytics-manager/index.js';
import {
  AuditLogger,
  ErrorLogger,
  InMemoryAuditRepository,
  InMemoryErrorLogRepository,
  InMemorySystemConfigRepository,
  SystemConfigService,
} from '../../src/modules/audit-logging/index.js';
import {
  AuthService,
  InMemorySessionRepository,
  hashPassword,
} from '../../src/modules/auth-rbac/index.js';
import {
  CapstoneService,
  InMemoryCapstoneRepository,
} from '../../src/modules/capstone-manager/index.js';
import {
  CareerService,
  InMemoryCareerRepository,
} from '../../src/modules/career-internship-manager/index.js';
import {
  AlumniService,
  InMemoryAlumniRepository,
} from '../../src/modules/alumni-meetup-manager/index.js';
import {
  InMemoryResearchRepository,
  ResearchService,
} from '../../src/modules/research-manager/index.js';
import { FeedService } from '../../src/modules/feed/index.js';
import { encryptMobile } from '../../src/modules/data-access-layer/index.js';
import {
  DevStubMalwareScanner,
  FileService,
  type FileStorage,
  type StoredFileMeta,
} from '../../src/modules/file-service/index.js';
import {
  ConsoleEmailSender,
  ConsoleSmsSender,
  InMemoryNotificationRepository,
  NotificationService,
} from '../../src/modules/notification-service/index.js';

export const TEST_PASSWORD = 'EwuCampus2026!';

class InMemoryFileStorage implements FileStorage {
  private readonly files = new Map<string, Buffer>();

  async put(buffer: Buffer, extension: string): Promise<StoredFileMeta> {
    const key = `${crypto.randomUUID()}.${extension}`;
    this.files.set(key, Buffer.from(buffer));
    return { storageKey: key, sizeBytes: buffer.byteLength };
  }

  async get(storageKey: string): Promise<Buffer> {
    const buf = this.files.get(storageKey);
    if (!buf) throw new Error('File not found in test storage');
    return buf;
  }

  async delete(storageKey: string): Promise<void> {
    this.files.delete(storageKey);
  }
}

export function extractLatestCode(logs: string[]): string {
  for (let i = logs.length - 1; i >= 0; i--) {
    const parsed = JSON.parse(logs[i]!) as { body?: string };
    const match = parsed.body?.match(/\b(\d{6})\b/);
    if (match?.[1]) return match[1];
  }
  throw new Error('No 6-digit code found in console stub logs');
}

export async function createTestHarness(initialNow = new Date('2026-12-07T10:00:00.000Z')) {
  let currentNow = new Date(initialNow.getTime());
  const nowProvider = () => new Date(currentNow.getTime());
  const advanceTimeMs = (ms: number) => {
    currentNow = new Date(currentNow.getTime() + ms);
  };

  const env = loadEnv({
    NODE_ENV: 'test',
    API_PORT: '4000',
    CORS_ORIGIN: 'http://localhost:5173',
    SESSION_COOKIE_NAME: 'iuccarp_session',
  });

  const passwordHash = await hashPassword(TEST_PASSWORD);
  const mobileEnc = encryptMobile('+8801700000000', env.DATA_ENCRYPTION_KEY);

  const seedAccounts: AccountRecord[] = [
    {
      userId: 1,
      email: '2024-3-60-001@std.ewubd.edu',
      personalEmail: null,
      passwordHash,
      role: 'student',
      fullName: 'Arafat Hossain',
      mobileEncrypted: mobileEnc,
      universityId: '2024-3-60-001',
      preferredLanguage: 'en',
      status: 'active',
      failedLoginCount: 0,
      lockedUntil: null,
      emailVerifiedAt: currentNow,
      createdAt: currentNow,
      isResearcher: false,
    },
    {
      userId: 2,
      email: 'mahmudul.hasan@ewubd.edu',
      personalEmail: null,
      passwordHash,
      role: 'faculty',
      fullName: 'Dr. Mahmudul Hasan',
      mobileEncrypted: mobileEnc,
      universityId: null,
      preferredLanguage: 'en',
      status: 'active',
      failedLoginCount: 0,
      lockedUntil: null,
      emailVerifiedAt: currentNow,
      createdAt: currentNow,
      isResearcher: false,
    },
    {
      userId: 3,
      email: 'farhana.rahman@ewubd.edu',
      personalEmail: null,
      passwordHash,
      role: 'faculty',
      fullName: 'Prof. Farhana Rahman',
      mobileEncrypted: mobileEnc,
      universityId: null,
      preferredLanguage: 'en',
      status: 'active',
      failedLoginCount: 0,
      lockedUntil: null,
      emailVerifiedAt: currentNow,
      createdAt: currentNow,
      isResearcher: true,
    },
    {
      userId: 4,
      email: 'tariq.mahmud@outlook.com',
      personalEmail: null,
      passwordHash,
      role: 'alumni',
      fullName: 'Tariq Mahmud',
      mobileEncrypted: mobileEnc,
      universityId: '2019-1-60-012',
      preferredLanguage: 'bn',
      status: 'active',
      failedLoginCount: 0,
      lockedUntil: null,
      emailVerifiedAt: currentNow,
      createdAt: currentNow,
      isResearcher: false,
    },
    {
      userId: 5,
      email: 'hr@synapseit.com.bd',
      personalEmail: null,
      passwordHash,
      role: 'employer',
      fullName: 'Sadia Afrin',
      mobileEncrypted: mobileEnc,
      universityId: null,
      preferredLanguage: 'en',
      status: 'active',
      failedLoginCount: 0,
      lockedUntil: null,
      emailVerifiedAt: currentNow,
      createdAt: currentNow,
      isResearcher: false,
    },
    {
      userId: 6,
      email: 'hr@crescentfintech.com.bd',
      personalEmail: null,
      passwordHash,
      role: 'employer',
      fullName: 'Rashedul Karim',
      mobileEncrypted: mobileEnc,
      universityId: null,
      preferredLanguage: 'en',
      status: 'pending_admin',
      failedLoginCount: 0,
      lockedUntil: null,
      emailVerifiedAt: currentNow,
      createdAt: currentNow,
      isResearcher: false,
    },
    {
      userId: 7,
      email: 'admin@ewubd.edu',
      personalEmail: null,
      passwordHash,
      role: 'admin',
      fullName: 'Tasnim Chowdhury',
      mobileEncrypted: mobileEnc,
      universityId: null,
      preferredLanguage: 'en',
      status: 'active',
      failedLoginCount: 0,
      lockedUntil: null,
      emailVerifiedAt: currentNow,
      createdAt: currentNow,
      isResearcher: false,
    },
    {
      userId: 8,
      email: 'maintenance@ewubd.edu',
      personalEmail: null,
      passwordHash,
      role: 'maintenance',
      fullName: 'Imran Kabir',
      mobileEncrypted: mobileEnc,
      universityId: null,
      preferredLanguage: 'en',
      status: 'active',
      failedLoginCount: 0,
      lockedUntil: null,
      emailVerifiedAt: currentNow,
      createdAt: currentNow,
      isResearcher: false,
    },
    {
      userId: 9,
      email: '2024-3-60-002@std.ewubd.edu',
      personalEmail: null,
      passwordHash,
      role: 'student',
      fullName: 'Second Student',
      mobileEncrypted: mobileEnc,
      universityId: '2024-3-60-002',
      preferredLanguage: 'en',
      status: 'active',
      failedLoginCount: 0,
      lockedUntil: null,
      emailVerifiedAt: currentNow,
      createdAt: currentNow,
      isResearcher: false,
    },
    {
      userId: 10,
      email: 'talent@finbridge.com.bd',
      personalEmail: null,
      passwordHash,
      role: 'employer',
      fullName: 'Kamrul Islam',
      mobileEncrypted: mobileEnc,
      universityId: null,
      preferredLanguage: 'en',
      status: 'active',
      failedLoginCount: 0,
      lockedUntil: null,
      emailVerifiedAt: currentNow,
      createdAt: currentNow,
      isResearcher: false,
    },
    {
      userId: 11,
      email: 'pending.alumni@example.com',
      personalEmail: null,
      passwordHash,
      role: 'alumni',
      fullName: 'Pending Unverified Alumni',
      mobileEncrypted: mobileEnc,
      universityId: '2017-1-60-099',
      preferredLanguage: 'en',
      status: 'pending_admin',
      failedLoginCount: 0,
      lockedUntil: null,
      emailVerifiedAt: currentNow,
      createdAt: currentNow,
      isResearcher: false,
    },
    {
      userId: 12,
      email: 'nadia.rahman@bengalcloud.com.bd',
      personalEmail: null,
      passwordHash,
      role: 'alumni',
      fullName: 'Nadia Rahman',
      mobileEncrypted: mobileEnc,
      universityId: '2018-1-60-031',
      preferredLanguage: 'en',
      status: 'active',
      failedLoginCount: 0,
      lockedUntil: null,
      emailVerifiedAt: currentNow,
      createdAt: currentNow,
      isResearcher: false,
    },
  ];

  const accountRepo = new InMemoryAccountRepository(seedAccounts);
  accountRepo.seedProfile({
    studentProfile: {
      userId: 1,
      departmentId: 1,
      departmentName: 'Computer Science and Engineering',
      admissionTerm: 'Fall 2024',
      expectedGraduationYear: 2028,
    },
  });
  accountRepo.seedProfile({
    studentProfile: {
      userId: 9,
      departmentId: 1,
      departmentName: 'Computer Science and Engineering',
      admissionTerm: 'Fall 2024',
      expectedGraduationYear: 2028,
    },
  });
  accountRepo.seedProfile({
    facultyProfile: {
      userId: 2,
      departmentId: 1,
      departmentName: 'Computer Science and Engineering',
      designation: 'Assistant Professor',
      isResearcher: false,
    },
  });
  accountRepo.seedProfile({
    facultyProfile: {
      userId: 3,
      departmentId: 1,
      departmentName: 'Computer Science and Engineering',
      designation: 'Professor',
      isResearcher: true,
    },
  });
  accountRepo.seedProfile({
    alumniProfile: {
      userId: 4,
      batchYear: 2019,
      graduationYear: 2023,
      currentPosition: 'Software Engineer',
      organization: 'Grameen Digital Solutions',
      industry: 'IT',
      careerPath: 'CSE Grad -> FinTech Backend Engineer',
      higherStudies: 'MSc in Computer Science',
      preferredContact: 'in_platform',
      linkedinUrl: 'https://linkedin.com/in/tariq-mahmud-ewu',
    },
  });
  accountRepo.seedProfile({
    alumniProfile: {
      userId: 11,
      batchYear: 2017,
      graduationYear: 2021,
      currentPosition: 'Unverified Engineer',
      organization: 'Secret Unverified Org',
      industry: 'Finance',
      careerPath: null,
      higherStudies: null,
      preferredContact: 'in_platform',
      linkedinUrl: null,
    },
  });
  accountRepo.seedProfile({
    alumniProfile: {
      userId: 12,
      batchYear: 2018,
      graduationYear: 2022,
      currentPosition: 'Co-Founder & CTO',
      organization: 'Bengal Cloud Labs',
      industry: 'Cloud & SaaS',
      careerPath: 'Started as Backend Intern -> CTO',
      higherStudies: 'MSc in Distributed Systems',
      preferredContact: 'linkedin',
      linkedinUrl: 'https://linkedin.com/in/nadia-rahman-ewu',
    },
  });
  accountRepo.seedProfile({
    employerProfile: {
      userId: 5,
      organizationName: 'Synapse IT Solutions Ltd.',
      industry: 'IT',
      website: 'https://synapseit.com.bd',
      officialEmail: 'hr@synapseit.com.bd',
      allowsDirectOutreach: true,
      recruitmentEmail: 'hr@synapseit.com.bd',
    },
  });
  accountRepo.seedProfile({
    employerProfile: {
      userId: 6,
      organizationName: 'Crescent FinTech Ltd.',
      industry: 'FinTech',
      website: 'https://crescentfintech.com.bd',
      officialEmail: 'hr@crescentfintech.com.bd',
      allowsDirectOutreach: false,
      recruitmentEmail: null,
    },
  });
  accountRepo.seedProfile({
    employerProfile: {
      userId: 10,
      organizationName: 'FinBridge Analytics',
      industry: 'FinTech',
      website: 'https://finbridge.com.bd',
      officialEmail: 'talent@finbridge.com.bd',
      allowsDirectOutreach: false,
      recruitmentEmail: 'secret-hr@finbridge.com.bd',
    },
  });

  const departmentRepo = new InMemoryDepartmentRepository();
  const confirmationRepo = new InMemoryEmailConfirmationRepository();
  const verificationReqRepo = new InMemoryVerificationRequestRepository(
    accountRepo,
    departmentRepo,
    [
      {
        requestId: 1,
        userId: 6,
        requestType: 'employer',
        status: 'pending',
        submittedAt: currentNow,
        reviewedBy: null,
        reviewedAt: null,
        decisionReason: null,
      },
    ]
  );

  const sessionRepo = new InMemorySessionRepository();
  const auditRepo = new InMemoryAuditRepository();
  const errorRepo = new InMemoryErrorLogRepository();
  const configRepo = new InMemorySystemConfigRepository();
  const notificationRepo = new InMemoryNotificationRepository();

  const userNames = new Map(
    seedAccounts.map((a) => [
      a.userId,
      { fullName: a.fullName, email: a.email, universityId: a.universityId, role: a.role },
    ])
  );
  const capstoneRepo = new InMemoryCapstoneRepository({
    supervisors: [
      {
        userId: 2,
        fullName: 'Dr. Mahmudul Hasan',
        email: 'mahmudul.hasan@ewubd.edu',
        designation: 'Assistant Professor',
        departmentName: 'Computer Science and Engineering',
      },
      {
        userId: 3,
        fullName: 'Prof. Farhana Rahman',
        email: 'farhana.rahman@ewubd.edu',
        designation: 'Professor',
        departmentName: 'Computer Science and Engineering',
      },
    ],
    userNames,
    now: currentNow,
  });

  const emailLogs: string[] = [];
  const smsLogs: string[] = [];

  const auditLogger = new AuditLogger(auditRepo, configRepo, nowProvider);
  const errorLogger = new ErrorLogger(errorRepo, nowProvider);
  const configService = new SystemConfigService(configRepo, auditLogger, nowProvider);
  const notificationService = new NotificationService(
    notificationRepo,
    new ConsoleEmailSender((line) => emailLogs.push(line)),
    new ConsoleSmsSender((line) => smsLogs.push(line)),
    nowProvider
  );
  const fileStorage = new InMemoryFileStorage();
  const fileService = new FileService(fileStorage, new DevStubMalwareScanner());

  const accountService = new AccountService({
    repo: accountRepo,
    departments: departmentRepo,
    confirmations: confirmationRepo,
    verificationRequests: verificationReqRepo,
    sessions: sessionRepo,
    auditLogger,
    notificationService,
    configService,
    encryptionKey: env.DATA_ENCRYPTION_KEY,
    nowProvider,
  });

  const authService = new AuthService(
    accountService,
    sessionRepo,
    auditLogger,
    configService,
    nowProvider
  );

  const adminVerificationService = new AdminVerificationService(
    verificationReqRepo,
    accountRepo,
    sessionRepo,
    auditLogger,
    notificationService,
    nowProvider
  );

  const capstoneService = new CapstoneService({
    repo: capstoneRepo,
    accounts: accountRepo,
    fileService,
    fileStorage,
    auditLogger,
    notificationService,
    configService,
    nowProvider,
  });

  const careerRepo = new InMemoryCareerRepository(accountRepo);
  const careerService = new CareerService({
    repo: careerRepo,
    accounts: accountRepo,
    fileService,
    fileStorage,
    auditLogger,
    notificationService,
    nowProvider,
  });

  const alumniRepo = new InMemoryAlumniRepository(accountRepo, [4, 11, 12]);
  const alumniService = new AlumniService({
    repo: alumniRepo,
    accounts: accountRepo,
    auditLogger,
    notificationService,
    encryptionKey: env.DATA_ENCRYPTION_KEY,
    nowProvider,
  });

  const researchRepo = new InMemoryResearchRepository(accountRepo, [2, 3]);
  const researchService = new ResearchService({
    repo: researchRepo,
    accounts: accountRepo,
    auditLogger,
    notificationService,
    nowProvider,
  });

  const adminAnalyticsService = new AdminAnalyticsService(
    new InMemoryAnalyticsDataSource(
      accountRepo,
      verificationReqRepo,
      capstoneRepo,
      careerRepo,
      alumniRepo,
      researchRepo
    )
  );
  const feedService = new FeedService({
    capstoneService,
    careerService,
    alumniService,
    researchService,
    adminVerificationService,
    adminAnalyticsService,
    errorLogger,
    configService,
    nowProvider,
  });

  const app = createApp({
    env,
    accountService,
    authService,
    adminVerificationService,
    adminAnalyticsService,
    capstoneService,
    careerService,
    alumniService,
    researchService,
    feedService,
    auditLogger,
    errorLogger,
    configService,
    notificationService,
  });

  return {
    app,
    env,
    accountRepo,
    accountService,
    adminVerificationService,
    adminAnalyticsService,
    capstoneService,
    careerService,
    alumniService,
    researchService,
    auditLogger,
    errorLogger,
    configService,
    notificationService,
    emailLogs,
    smsLogs,
    nowProvider,
    advanceTimeMs,
  };
}
