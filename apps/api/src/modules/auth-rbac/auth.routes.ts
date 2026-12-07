import { Router } from 'express';
import { ERROR_CODES, loginSchema, updateLanguageSchema } from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import { AccountService, toSafeAuthUser } from '../account-manager/index.js';
import type { AuthService } from './auth.service.js';
import type { RbacMiddleware } from './rbac.middleware.js';

export function createAuthRouter(deps: {
  authService: AuthService;
  accountService: AccountService;
  rbac: RbacMiddleware;
  cookieName: string;
  isProduction: boolean;
}): Router {
  const router = Router();
  const { authService, accountService, rbac, cookieName, isProduction } = deps;

  router.post('/login', async (req, res, next) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid login payload', {
          issues: parsed.error.flatten(),
        });
      }

      const result = await authService.login({
        email: parsed.data.email,
        password: parsed.data.password,
        ipAddress: req.ip ?? null,
        userAgent: req.get('user-agent') ?? null,
        requestId: req.requestId ?? null,
      });

      res.cookie(cookieName, result.rawToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: isProduction,
        path: '/',
      });

      res.status(200).json(result.me);
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', rbac.requireAuth, async (req, res, next) => {
    try {
      await authService.logout(req.auth!, {
        ipAddress: req.ip ?? null,
        requestId: req.requestId ?? null,
      });
      res.clearCookie(cookieName, { path: '/' });
      res.status(200).json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', rbac.requireAuth, (req, res) => {
    const ctx = req.auth!;
    res.status(200).json({
      user: toSafeAuthUser(ctx.user),
      session: authService.toSessionInfoDto(ctx.session, ctx.warningBeforeSeconds),
    });
  });

  router.post('/keep-alive', rbac.requireAuth, async (req, res, next) => {
    try {
      const session = await authService.keepAlive(req.auth!);
      res.status(200).json({ session });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/language', rbac.requireAuth, async (req, res, next) => {
    try {
      const parsed = updateLanguageSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid language selection');
      }
      const updated = await accountService.updatePreferredLanguage(
        req.auth!.user.userId,
        parsed.data.preferredLanguage
      );
      if (!updated) {
        throw new AppError(404, ERROR_CODES.NOT_FOUND, 'User not found');
      }
      res.status(200).json({ user: updated });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
