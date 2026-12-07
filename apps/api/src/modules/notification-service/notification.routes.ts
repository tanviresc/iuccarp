import { Router } from 'express';
import { ERROR_CODES } from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { RbacMiddleware } from '../auth-rbac/index.js';
import type { NotificationService } from './notification.service.js';

export function createNotificationRouter(deps: {
  notificationService: NotificationService;
  rbac: RbacMiddleware;
}): Router {
  const router = Router();
  const { notificationService, rbac } = deps;

  router.get('/', rbac.requireAuth, rbac.requireActiveAccount, async (req, res, next) => {
    try {
      const items = await notificationService.listForUser(req.auth!.user.userId);
      res.status(200).json({ items });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/:id/read', rbac.requireAuth, rbac.requireActiveAccount, async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid notification ID');
      }
      const updated = await notificationService.markRead(id, req.auth!.user.userId);
      if (!updated) {
        throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Notification not found');
      }
      res.status(200).json({ item: updated });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
