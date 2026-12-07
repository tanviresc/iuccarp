import { Router } from 'express';
import {
  ERROR_CODES,
  POSTING_STATUS_ENUM,
  VERIFICATION_STATUS_ENUM,
  VERIFICATION_TYPE_ENUM,
  postingDecisionSchema,
  verificationDecisionSchema,
  type PostingStatus,
  type VerificationRequestStatus,
  type VerificationRequestType,
} from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { RbacMiddleware } from '../auth-rbac/index.js';
import type { CareerService } from '../career-internship-manager/index.js';
import type { AdminVerificationService } from './admin.service.js';
import type { AdminAnalyticsService } from './analytics.service.js';

export function createAdminRouter(deps: {
  adminVerificationService: AdminVerificationService;
  adminAnalyticsService?: AdminAnalyticsService;
  careerService?: CareerService;
  rbac: RbacMiddleware;
}): Router {
  const router = Router();
  const { adminVerificationService, adminAnalyticsService, careerService, rbac } = deps;

  router.get(
    '/verification-requests',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('admin'),
    async (req, res, next) => {
      try {
        const rawStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
        const status =
          rawStatus && (VERIFICATION_STATUS_ENUM as readonly string[]).includes(rawStatus)
            ? (rawStatus as VerificationRequestStatus)
            : undefined;

        const rawType = typeof req.query.requestType === 'string' ? req.query.requestType : undefined;
        const requestType =
          rawType && (VERIFICATION_TYPE_ENUM as readonly string[]).includes(rawType)
            ? (rawType as VerificationRequestType)
            : undefined;

        const items = await adminVerificationService.listVerificationRequests({
          status,
          requestType,
        });
        res.status(200).json({ items });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/verification-requests/:requestId/decision',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('admin'),
    async (req, res, next) => {
      try {
        const requestId = Number(req.params.requestId);
        if (!Number.isInteger(requestId) || requestId <= 0) {
          throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid verification request ID');
        }

        const parsed = verificationDecisionSchema.safeParse(req.body);
        if (!parsed.success) {
          const isMissingReason = parsed.error.issues.some((i) => i.path.includes('decisionReason'));
          throw new AppError(
            400,
            isMissingReason ? ERROR_CODES.REJECTION_REASON_REQUIRED : ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid decision payload'
          );
        }

        const updated = await adminVerificationService.decideVerificationRequest({
          requestId,
          decision: parsed.data.decision,
          decisionReason: parsed.data.decisionReason,
          adminUserId: req.auth!.user.userId,
          adminRole: req.auth!.user.role,
          ipAddress: req.ip ?? null,
          requestIdHeader: req.requestId ?? null,
        });

        res.status(200).json({ item: updated });
      } catch (err) {
        next(err);
      }
    }
  );

  if (careerService) {
    router.get(
      '/postings',
      rbac.requireAuth,
      rbac.requireActiveAccount,
      rbac.requireRole('admin'),
      async (req, res, next) => {
        try {
          const rawStatus = typeof req.query.status === 'string' ? req.query.status : undefined;
          const status =
            rawStatus && (POSTING_STATUS_ENUM as readonly string[]).includes(rawStatus)
              ? (rawStatus as PostingStatus)
              : undefined;
          const items = await careerService.listAdminPostings(req.auth!.user, status);
          res.status(200).json({ items });
        } catch (err) {
          next(err);
        }
      }
    );

    router.post(
      '/postings/:postingId/decision',
      rbac.requireAuth,
      rbac.requireActiveAccount,
      rbac.requireRole('admin'),
      async (req, res, next) => {
        try {
          const postingId = Number(req.params.postingId);
          if (!Number.isInteger(postingId) || postingId <= 0) {
            throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid posting ID');
          }
          const parsed = postingDecisionSchema.safeParse(req.body);
          if (!parsed.success) {
            const isMissingReason = parsed.error.issues.some((i) =>
              i.path.includes('decisionReason')
            );
            throw new AppError(
              400,
              isMissingReason ? ERROR_CODES.REJECTION_REASON_REQUIRED : ERROR_CODES.VALIDATION_ERROR,
              parsed.error.issues[0]?.message ?? 'Invalid decision payload'
            );
          }

          const item = await careerService.decidePosting(postingId, parsed.data, req.auth!.user, {
            ipAddress: req.ip ?? null,
            requestId: req.requestId ?? null,
          });
          res.status(200).json({ item });
        } catch (err) {
          next(err);
        }
      }
    );
  }

  if (adminAnalyticsService) {
    router.get(
      '/analytics',
      rbac.requireAuth,
      rbac.requireActiveAccount,
      rbac.requireRole('admin'),
      async (_req, res, next) => {
        try {
          const summary = await adminAnalyticsService.getSummary();
          res.status(200).json({ summary });
        } catch (err) {
          next(err);
        }
      }
    );
  }

  return router;
}
