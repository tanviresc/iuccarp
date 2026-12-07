import { Router } from 'express';
import {
  AUDIT_OUTCOMES,
  ERROR_CODES,
  ERROR_SEVERITIES,
  updateConfigSchema,
  type AuditOutcome,
  type ErrorSeverity,
} from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { RbacMiddleware } from '../auth-rbac/index.js';
import type { AuditLogger, ErrorLogger, SystemConfigService } from './audit.service.js';

export function createAuditAndMaintenanceRouter(deps: {
  auditLogger: AuditLogger;
  errorLogger: ErrorLogger;
  configService: SystemConfigService;
  rbac: RbacMiddleware;
}): { auditRouter: Router; maintenanceRouter: Router } {
  const { auditLogger, errorLogger, configService, rbac } = deps;

  const auditRouter = Router();
  auditRouter.get(
    '/',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('admin', 'maintenance'),
    async (req, res, next) => {
      try {
        const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 25) || 25));
        const offset = Math.max(0, Number(req.query.offset ?? 0) || 0);
        const action = typeof req.query.action === 'string' && req.query.action.trim() ? req.query.action.trim() : undefined;
        const rawOutcome = typeof req.query.outcome === 'string' ? req.query.outcome : undefined;
        const outcome =
          rawOutcome && (AUDIT_OUTCOMES as readonly string[]).includes(rawOutcome)
            ? (rawOutcome as AuditOutcome)
            : undefined;
        const actorId =
          typeof req.query.actorId === 'string' && /^\d+$/.test(req.query.actorId)
            ? Number(req.query.actorId)
            : undefined;

        const data = await auditLogger.list({ action, outcome, actorId, limit, offset });
        res.status(200).json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  const maintenanceRouter = Router();

  maintenanceRouter.get(
    '/error-logs',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('maintenance'),
    async (req, res, next) => {
      try {
        const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 25) || 25));
        const offset = Math.max(0, Number(req.query.offset ?? 0) || 0);
        const rawSeverity = typeof req.query.severity === 'string' ? req.query.severity : undefined;
        const severity =
          rawSeverity && (ERROR_SEVERITIES as readonly string[]).includes(rawSeverity)
            ? (rawSeverity as ErrorSeverity)
            : undefined;
        const moduleName =
          typeof req.query.module === 'string' && req.query.module.trim() ? req.query.module.trim() : undefined;

        const data = await errorLogger.list({ severity, module: moduleName, limit, offset });
        res.status(200).json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  maintenanceRouter.get(
    '/config',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('maintenance'),
    async (_req, res, next) => {
      try {
        const items = await configService.listAll();
        res.status(200).json({ items });
      } catch (err) {
        next(err);
      }
    }
  );

  maintenanceRouter.patch(
    '/config/:key',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('maintenance'),
    async (req, res, next) => {
      try {
        const key = req.params.key;
        if (!key) {
          throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Missing config key');
        }
        const parsed = updateConfigSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid config value');
        }

        const updated = await configService.updateConfig({
          configKey: key,
          configValue: parsed.data.configValue,
          actorId: req.auth!.user.userId,
          actorRole: req.auth!.user.role,
          ipAddress: req.ip ?? null,
          requestId: req.requestId ?? null,
        });

        res.status(200).json({ item: updated });
      } catch (err) {
        next(err);
      }
    }
  );

  return { auditRouter, maintenanceRouter };
}
