import { Router } from 'express';
import {
  ERROR_CODES,
  changePasswordSchema,
  confirmEmailSchema,
  passwordRecoveryConfirmSchema,
  passwordRecoveryRequestSchema,
  requestAlumniTransitionSchema,
  resendConfirmationSchema,
  signupSchema,
  updateProfileSchema,
} from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { RbacMiddleware } from '../auth-rbac/index.js';
import type { AccountService } from './account.service.js';

export function createLookupRouter(deps: { accountService: AccountService }): Router {
  const router = Router();
  router.get('/departments', async (_req, res, next) => {
    try {
      const items = await deps.accountService.listDepartments();
      res.status(200).json({ items });
    } catch (err) {
      next(err);
    }
  });
  return router;
}

export function createAccountRouter(deps: {
  accountService: AccountService;
  rbac: RbacMiddleware;
}): Router {
  const router = Router();
  const { accountService, rbac } = deps;

  router.post('/signup', async (req, res, next) => {
    try {
      const parsed = signupSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid sign-up fields', {
          issues: parsed.error.flatten(),
        });
      }

      const result = await accountService.signup(parsed.data, {
        ipAddress: req.ip ?? null,
        requestId: req.requestId ?? null,
      });
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/confirm-email', async (req, res, next) => {
    try {
      const parsed = confirmEmailSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid confirmation input', {
          issues: parsed.error.flatten(),
        });
      }

      const result = await accountService.confirmEmail(parsed.data, {
        ipAddress: req.ip ?? null,
        requestId: req.requestId ?? null,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/resend-confirmation', async (req, res, next) => {
    try {
      const parsed = resendConfirmationSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid email');
      }
      await accountService.resendConfirmation(parsed.data.email);
      res.status(200).json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.post('/password-recovery/request', async (req, res, next) => {
    try {
      const parsed = passwordRecoveryRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid recovery request');
      }
      await accountService.requestPasswordRecovery(parsed.data, {
        ipAddress: req.ip ?? null,
        requestId: req.requestId ?? null,
      });
      res.status(200).json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.post('/password-recovery/confirm', async (req, res, next) => {
    try {
      const parsed = passwordRecoveryConfirmSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid recovery confirmation payload', {
          issues: parsed.error.flatten(),
        });
      }
      await accountService.confirmPasswordRecovery(parsed.data, {
        ipAddress: req.ip ?? null,
        requestId: req.requestId ?? null,
      });
      res.status(200).json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.get('/profile', rbac.requireAuth, async (req, res, next) => {
    try {
      const profile = await accountService.getOwnProfile(req.auth!.user.userId);
      res.status(200).json({ profile });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/profile', rbac.requireAuth, async (req, res, next) => {
    try {
      const parsed = updateProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid profile fields', {
          issues: parsed.error.flatten(),
        });
      }
      const profile = await accountService.updateOwnProfile(req.auth!.user.userId, parsed.data, {
        ipAddress: req.ip ?? null,
        requestId: req.requestId ?? null,
      });
      res.status(200).json({ profile });
    } catch (err) {
      next(err);
    }
  });

  router.post('/change-password', rbac.requireAuth, async (req, res, next) => {
    try {
      const parsed = changePasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid password change payload');
      }
      await accountService.changePassword(req.auth!.user.userId, parsed.data, {
        ipAddress: req.ip ?? null,
        requestId: req.requestId ?? null,
      });
      res.status(200).json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/request-alumni-transition',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const parsed = requestAlumniTransitionSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid alumni transition input', {
            issues: parsed.error.flatten(),
          });
        }
        const result = await accountService.requestAlumniTransition(req.auth!.user.userId, parsed.data, {
          ipAddress: req.ip ?? null,
          requestId: req.requestId ?? null,
        });
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
