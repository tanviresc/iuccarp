import type { Express } from 'express';
import { sql } from 'drizzle-orm';
import { loadEnv, type AppEnv } from './config/env.js';
import { createApp } from './http/app.js';
import {
  AccountService,
  DrizzleAccountRepository,
  DrizzleDepartmentRepository,
  DrizzleEmailConfirmationRepository,
} from './modules/account-manager/index.js';
import {
  AdminAnalyticsService,
  AdminVerificationService,
  DrizzleAnalyticsDataSource,
  DrizzleVerificationRequestRepository,
} from './modules/admin-analytics-manager/index.js';
import {
  AuditLogger,
  DrizzleAuditRepository,
  DrizzleErrorLogRepository,
  DrizzleSystemConfigRepository,
  ErrorLogger,
  SystemConfigService,
} from './modules/audit-logging/index.js';
import { AuthService, DrizzleSessionRepository } from './modules/auth-rbac/index.js';
import {
  CapstoneService,
  DrizzleCapstoneRepository,
} from './modules/capstone-manager/index.js';
import {
  CareerService,
  DrizzleCareerRepository,
} from './modules/career-internship-manager/index.js';
import {
  AlumniService,
  DrizzleAlumniRepository,
} from './modules/alumni-meetup-manager/index.js';
import {
  DrizzleResearchRepository,
  ResearchService,
} from './modules/research-manager/index.js';
import { FeedService } from './modules/feed/index.js';
import { createDbPool } from './modules/data-access-layer/index.js';
import {
  DevStubMalwareScanner,
  FileService,
  LocalDiskFileStorage,
} from './modules/file-service/index.js';
import {
  ConsoleEmailSender,
  ConsoleSmsSender,
  DrizzleNotificationRepository,
  NotificationService,
} from './modules/notification-service/index.js';

let cachedRuntimeApp: Express | null = null;

/**
 * Instantiates all repositories, domain services, and the configured Express app
 * without binding an HTTP port so the same factory works both locally and in serverless runtimes.
 */
export function createRuntimeApp(
  envSource: Record<string, string | undefined> = process.env
): { app: Express; env: AppEnv } {
  const env = loadEnv(envSource);
  const { db } = createDbPool(envSource);

  const accountRepo = new DrizzleAccountRepository(db);
  const departmentRepo = new DrizzleDepartmentRepository(db);
  const confirmationRepo = new DrizzleEmailConfirmationRepository(db);
  const verificationReqRepo = new DrizzleVerificationRequestRepository(
    db,
    accountRepo,
    departmentRepo
  );
  const sessionRepo = new DrizzleSessionRepository(db);
  const auditRepo = new DrizzleAuditRepository(db);
  const errorRepo = new DrizzleErrorLogRepository(db);
  const configRepo = new DrizzleSystemConfigRepository(db);
  const notificationRepo = new DrizzleNotificationRepository(db);
  const capstoneRepo = new DrizzleCapstoneRepository(db);
  const careerRepo = new DrizzleCareerRepository(db);
  const alumniRepo = new DrizzleAlumniRepository(db);
  const researchRepo = new DrizzleResearchRepository(db);

  const auditLogger = new AuditLogger(auditRepo, configRepo);
  const errorLogger = new ErrorLogger(errorRepo);
  const configService = new SystemConfigService(configRepo, auditLogger);
  const notificationService = new NotificationService(
    notificationRepo,
    new ConsoleEmailSender(),
    new ConsoleSmsSender()
  );
  const fileStorage = new LocalDiskFileStorage(env.UPLOAD_DIR);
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
  });
  const authService = new AuthService(accountService, sessionRepo, auditLogger, configService);
  const adminVerificationService = new AdminVerificationService(
    verificationReqRepo,
    accountRepo,
    sessionRepo,
    auditLogger,
    notificationService
  );
  const capstoneService = new CapstoneService({
    repo: capstoneRepo,
    accounts: accountRepo,
    fileService,
    fileStorage,
    auditLogger,
    notificationService,
    configService,
  });
  const careerService = new CareerService({
    repo: careerRepo,
    accounts: accountRepo,
    fileService,
    fileStorage,
    auditLogger,
    notificationService,
  });
  const alumniService = new AlumniService({
    repo: alumniRepo,
    accounts: accountRepo,
    auditLogger,
    notificationService,
    encryptionKey: env.DATA_ENCRYPTION_KEY,
  });
  const researchService = new ResearchService({
    repo: researchRepo,
    accounts: accountRepo,
    auditLogger,
    notificationService,
  });
  const adminAnalyticsService = new AdminAnalyticsService(new DrizzleAnalyticsDataSource(db));
  const feedService = new FeedService({
    capstoneService,
    careerService,
    alumniService,
    researchService,
    adminVerificationService,
    adminAnalyticsService,
    errorLogger,
    configService,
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
    checkDatabaseHealth: async () => {
      try {
        await db.execute(sql`SELECT 1`);
        return true;
      } catch {
        return false;
      }
    },
  });

  return { app, env };
}

/**
 * Returns a cached singleton Express instance for warm serverless function reuse.
 */
export function getRuntimeApp(): Express {
  if (!cachedRuntimeApp) {
    cachedRuntimeApp = createRuntimeApp(process.env).app;
  }
  return cachedRuntimeApp;
}
