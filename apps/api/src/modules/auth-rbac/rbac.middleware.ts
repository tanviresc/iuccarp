import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { ERROR_CODES, type UserRole } from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { AuditLogger } from '../audit-logging/index.js';
import type { AuthService, AuthenticatedContext } from './auth.service.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      requestId: string;
      auth?: AuthenticatedContext;
    }
  }
}

export function createRbacMiddleware(
  authService: AuthService,
  auditLogger: AuditLogger,
  cookieName: string
) {
  const attachSession: RequestHandler = async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const rawToken = req.cookies?.[cookieName];
      if (typeof rawToken === 'string' && rawToken.length > 0) {
        const ctx = await authService.resolveSession(rawToken);
        if (ctx) {
          req.auth = ctx;
        }
      }
      next();
    } catch (err) {
      next(err);
    }
  };

  const requireAuth: RequestHandler = (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(new AppError(401, ERROR_CODES.AUTH_UNAUTHENTICATED, 'Authentication required'));
    }
    next();
  };

  const requireActiveAccount: RequestHandler = async (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(new AppError(401, ERROR_CODES.AUTH_UNAUTHENTICATED, 'Authentication required'));
    }
    if (req.auth.user.status !== 'active') {
      await auditLogger.log({
        actorId: req.auth.user.userId,
        actorRole: req.auth.user.role,
        action: 'AUTH_INACTIVE_ACCOUNT_DENIED',
        entityType: 'route',
        entityId: req.originalUrl,
        outcome: 'denied',
        details: { status: req.auth.user.status },
        ipAddress: req.ip ?? null,
        requestId: req.requestId ?? null,
      });
      return next(
        new AppError(
          403,
          req.auth.user.status === 'pending_admin'
            ? ERROR_CODES.AUTH_ACCOUNT_PENDING_ADMIN
            : ERROR_CODES.RBAC_FORBIDDEN,
          'Account verification is pending; restricted features are unavailable'
        )
      );
    }
    next();
  };

  const requireRole = (...allowedRoles: UserRole[]): RequestHandler => {
    return async (req: Request, _res: Response, next: NextFunction) => {
      if (!req.auth) {
        return next(new AppError(401, ERROR_CODES.AUTH_UNAUTHENTICATED, 'Authentication required'));
      }
      if (!allowedRoles.includes(req.auth.user.role)) {
        await auditLogger.log({
          actorId: req.auth.user.userId,
          actorRole: req.auth.user.role,
          action: 'AUTH_RBAC_DENIED',
          entityType: 'route',
          entityId: `${req.method} ${req.originalUrl}`,
          outcome: 'denied',
          details: { allowedRoles, actualRole: req.auth.user.role },
          ipAddress: req.ip ?? null,
          requestId: req.requestId ?? null,
        });
        return next(new AppError(403, ERROR_CODES.RBAC_FORBIDDEN, 'Insufficient role permissions'));
      }
      next();
    };
  };

  const requireResearcher: RequestHandler = async (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      return next(new AppError(401, ERROR_CODES.AUTH_UNAUTHENTICATED, 'Authentication required'));
    }
    if (req.auth.user.role !== 'faculty' || !req.auth.user.isResearcher) {
      await auditLogger.log({
        actorId: req.auth.user.userId,
        actorRole: req.auth.user.role,
        action: 'AUTH_RBAC_DENIED',
        entityType: 'route',
        entityId: `${req.method} ${req.originalUrl}`,
        outcome: 'denied',
        details: { required: 'faculty(is_researcher=true)', actualRole: req.auth.user.role, isResearcher: req.auth.user.isResearcher },
        ipAddress: req.ip ?? null,
        requestId: req.requestId ?? null,
      });
      return next(
        new AppError(403, ERROR_CODES.RBAC_FORBIDDEN, 'Researcher (PI) privileges required')
      );
    }
    next();
  };

  return {
    attachSession,
    requireAuth,
    requireActiveAccount,
    requireRole,
    requireResearcher,
  };
}

export type RbacMiddleware = ReturnType<typeof createRbacMiddleware>;
