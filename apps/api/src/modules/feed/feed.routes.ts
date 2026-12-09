import { Router } from 'express';
import { ERROR_CODES, FEED_CATEGORIES, type FeedCategory } from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { RbacMiddleware } from '../auth-rbac/index.js';
import type { FeedService } from './feed.service.js';

export function createFeedRouter(deps: {
  feedService: FeedService;
  rbac: RbacMiddleware;
}): Router {
  const router = Router();
  const { feedService, rbac } = deps;

  router.get('/', rbac.requireAuth, rbac.requireActiveAccount, async (req, res, next) => {
    try {
      const rawCat = typeof req.query.category === 'string' ? req.query.category : 'all';
      if (!FEED_CATEGORIES.includes(rawCat as FeedCategory)) {
        throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid feed category');
      }
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const result = await feedService.getFeedForUser(req.auth!.user, rawCat as FeedCategory, q);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
