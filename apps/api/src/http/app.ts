import crypto from 'node:crypto';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { ERROR_CODES } from '@iuccarp/shared';
import type { AppEnv } from '../config/env.js';
import {
  createAccountRouter,
  createLookupRouter,
  type AccountService,
} from '../modules/account-manager/index.js';
import {
  createAdminRouter,
  type AdminAnalyticsService,
  type AdminVerificationService,
} from '../modules/admin-analytics-manager/index.js';
import {
  createAuditAndMaintenanceRouter,
  type AuditLogger,
  type ErrorLogger,
  type SystemConfigService,
} from '../modules/audit-logging/index.js';
import {
  createAuthRouter,
  createRbacMiddleware,
  type AuthService,
} from '../modules/auth-rbac/index.js';
import {
  createCapstoneRouter,
  type CapstoneService,
} from '../modules/capstone-manager/index.js';
import {
  createCareerRouter,
  type CareerService,
} from '../modules/career-internship-manager/index.js';
import {
  createAlumniRouter,
  type AlumniService,
} from '../modules/alumni-meetup-manager/index.js';
import {
  createResearchRouter,
  type ResearchService,
} from '../modules/research-manager/index.js';
import { createFeedRouter, type FeedService } from '../modules/feed/index.js';
import {
  createNotificationRouter,
  type NotificationService,
} from '../modules/notification-service/index.js';
import { AppError } from './errors.js';

export interface AppDependencies {
  env: AppEnv;
  accountService: AccountService;
  authService: AuthService;
  adminVerificationService: AdminVerificationService;
  adminAnalyticsService: AdminAnalyticsService;
  capstoneService: CapstoneService;
  careerService: CareerService;
  alumniService: AlumniService;
  researchService: ResearchService;
  feedService?: FeedService;
  auditLogger: AuditLogger;
  errorLogger: ErrorLogger;
  configService: SystemConfigService;
  notificationService: NotificationService;
  checkDatabaseHealth?: () => Promise<boolean>;
}

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function createApp(deps: AppDependencies): Express {
  const {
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
    checkDatabaseHealth,
  } = deps;

  const app = express();
  app.set('trust proxy', 1);

  const allowedOrigins = new Set(
    env.CORS_ORIGIN.split(',')
      .map((item) => item.trim())
      .filter(Boolean)
  );
  if (process.env.VERCEL_URL) {
    allowedOrigins.add(`https://${process.env.VERCEL_URL}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    allowedOrigins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin)) {
          callback(null, true);
          return;
        }
        if (process.env.VERCEL === '1' && /^https:\/\/[a-zA-Z0-9-]+\.vercel\.app$/.test(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  // Attach correlation request ID
  app.use((req: Request, res: Response, next: NextFunction) => {
    const incoming = req.get('x-request-id');
    const requestId = incoming && incoming.length <= 36 ? incoming : crypto.randomUUID();
    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);
    next();
  });

  // Lightweight CSRF protection on state-changing routes (custom header check + SameSite=Lax cookie)
  app.use((req: Request, _res: Response, next: NextFunction) => {
    if (STATE_CHANGING_METHODS.has(req.method) && req.path.startsWith('/api/')) {
      const requestedWith = req.get('x-requested-with');
      if (requestedWith !== 'XMLHttpRequest') {
        return next(
          new AppError(403, ERROR_CODES.RBAC_FORBIDDEN, 'Missing X-Requested-With CSRF header')
        );
      }
    }
    next();
  });

  const rbac = createRbacMiddleware(authService, auditLogger, env.SESSION_COOKIE_NAME);
  app.use(rbac.attachSession);

  app.get('/api/v1/health', async (_req, res) => {
    const dbOk = checkDatabaseHealth ? await checkDatabaseHealth() : true;
    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? 'ok' : 'degraded',
      db: dbOk ? 'connected' : 'unavailable',
      serverTime: new Date().toISOString(),
    });
  });

  app.use('/api/v1/lookups', createLookupRouter({ accountService }));
  app.use('/api/v1/accounts', createAccountRouter({ accountService, rbac }));
  app.use(
    '/api/v1/admin',
    createAdminRouter({ adminVerificationService, adminAnalyticsService, careerService, rbac })
  );
  app.use('/api/v1/capstone', createCapstoneRouter({ capstoneService, rbac }));
  app.use('/api/v1/career', createCareerRouter({ careerService, rbac }));
  app.use('/api/v1/alumni', createAlumniRouter({ alumniService, rbac }));
  app.use('/api/v1/research', createResearchRouter({ researchService, rbac }));
  if (feedService) {
    app.use('/api/v1/feed', createFeedRouter({ feedService, rbac }));
  }

  app.use(
    '/api/v1/auth',
    createAuthRouter({
      authService,
      accountService,
      rbac,
      cookieName: env.SESSION_COOKIE_NAME,
      isProduction: env.NODE_ENV === 'production',
    })
  );

  const { auditRouter, maintenanceRouter } = createAuditAndMaintenanceRouter({
    auditLogger,
    errorLogger,
    configService,
    rbac,
  });
  app.use('/api/v1/audit-logs', auditRouter);
  app.use('/api/v1/maintenance', maintenanceRouter);

  app.use(
    '/api/v1/notifications',
    createNotificationRouter({
      notificationService,
      rbac,
    })
  );

  // Example Faculty PI-only health/probe route for NFR-14 researcher RBAC verification
  app.get(
    '/api/v1/research/pi-check',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireResearcher,
    (req, res) => {
      res.status(200).json({ ok: true, userId: req.auth!.user.userId });
    }
  );

  // 404 handler for unknown API routes
  app.use('/api', (_req, _res, next) => {
    next(new AppError(404, ERROR_CODES.NOT_FOUND, 'Endpoint not found'));
  });

  // Global error handler
  app.use(async (err: unknown, req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        code: err.code,
        message: err.message,
        details: err.details,
        requestId: req.requestId,
      });
      return;
    }

    const message = err instanceof Error ? err.message : 'Unexpected server error';
    const stackTrace = err instanceof Error ? err.stack ?? null : null;
    try {
      await errorLogger.log({
        userId: req.auth?.user.userId ?? null,
        severity: 'error',
        module: 'http',
        message,
        stackTrace,
        route: req.originalUrl,
        requestId: req.requestId,
      });
    } catch {
      // Never crash during error logging
    }

    res.status(500).json({
      code: ERROR_CODES.INTERNAL_ERROR,
      message: 'Internal server error',
      requestId: req.requestId,
    });
  });

  return app;
}
