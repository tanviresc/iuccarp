import { Router } from 'express';
import {
  ERROR_CODES,
  FEED_POST_TYPE_ENUM,
  bookMeetupSlotSchema,
  createFeedPostSchema,
  createMeetupSchema,
  createMeetupSlotSchema,
  createMentorshipRequestSchema,
  createShowcaseSchema,
  respondMentorshipSchema,
  updateAlumniProfileAndPrivacySchema,
  updateMeetupSchema,
  type FeedPostType,
} from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { RbacMiddleware } from '../auth-rbac/index.js';
import type { AlumniService } from './alumni.service.js';

function parsePositiveInt(raw: string | undefined, label: string): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, `Invalid ${label}`);
  }
  return n;
}

export function createAlumniRouter(deps: {
  alumniService: AlumniService;
  rbac: RbacMiddleware;
}): Router {
  const router = Router();
  const { alumniService, rbac } = deps;

  // Alumni own profile & field privacy toggles (FR-25)
  router.get(
    '/profile/me',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('alumni'),
    async (req, res, next) => {
      try {
        const profile = await alumniService.getMyProfile(req.auth!.user);
        res.status(200).json({ profile });
      } catch (err) {
        next(err);
      }
    }
  );

  router.put(
    '/profile/me',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('alumni'),
    async (req, res, next) => {
      try {
        const parsed = updateAlumniProfileAndPrivacySchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid alumni profile payload'
          );
        }
        const profile = await alumniService.updateMyProfileAndPrivacy(
          req.auth!.user,
          parsed.data,
          { ipAddress: req.ip ?? null, requestId: req.requestId ?? null }
        );
        res.status(200).json({ profile });
      } catch (err) {
        next(err);
      }
    }
  );

  // Verified alumni directory search & detail (FR-14, NFR-11)
  router.get(
    '/directory',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student', 'alumni', 'admin'),
    async (req, res, next) => {
      try {
        const batch =
          typeof req.query.batch === 'string' && /^\d{4}$/.test(req.query.batch)
            ? Number(req.query.batch)
            : undefined;
        const items = await alumniService.searchDirectory({
          q: typeof req.query.q === 'string' ? req.query.q : undefined,
          company: typeof req.query.company === 'string' ? req.query.company : undefined,
          industry: typeof req.query.industry === 'string' ? req.query.industry : undefined,
          role: typeof req.query.role === 'string' ? req.query.role : undefined,
          batch,
          expertise: typeof req.query.expertise === 'string' ? req.query.expertise : undefined,
        });
        res.status(200).json({ items });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/directory/:alumnusId',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student', 'alumni', 'admin'),
    async (req, res, next) => {
      try {
        const alumnusId = parsePositiveInt(req.params.alumnusId, 'alumnusId');
        const profile = await alumniService.getDirectoryProfile(alumnusId);
        res.status(200).json({ profile });
      } catch (err) {
        next(err);
      }
    }
  );

  // Structured Mentorship & Referral Requests (FR-14, FR-26)
  router.get(
    '/mentorship',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student', 'alumni'),
    async (req, res, next) => {
      try {
        const items = await alumniService.listMentorshipRequests(req.auth!.user);
        res.status(200).json({ items });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/mentorship',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const parsed = createMentorshipRequestSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid mentorship request payload'
          );
        }
        const item = await alumniService.createMentorshipRequest(req.auth!.user, parsed.data, {
          ipAddress: req.ip ?? null,
          requestId: req.requestId ?? null,
        });
        res.status(201).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/mentorship/:requestId/respond',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('alumni'),
    async (req, res, next) => {
      try {
        const requestId = parsePositiveInt(req.params.requestId, 'requestId');
        const parsed = respondMentorshipSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid mentorship decision payload'
          );
        }
        const item = await alumniService.respondMentorshipRequest(
          requestId,
          parsed.data.decision,
          req.auth!.user,
          { ipAddress: req.ip ?? null, requestId: req.requestId ?? null }
        );
        res.status(200).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  // Community Feed (FR-26)
  router.get(
    '/feed',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student', 'alumni', 'admin'),
    async (req, res, next) => {
      try {
        const rawType = typeof req.query.postType === 'string' ? req.query.postType : undefined;
        const postType =
          rawType && (FEED_POST_TYPE_ENUM as readonly string[]).includes(rawType)
            ? (rawType as FeedPostType)
            : undefined;
        const items = await alumniService.listFeedPosts(postType);
        res.status(200).json({ items });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/feed',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('alumni'),
    async (req, res, next) => {
      try {
        const parsed = createFeedPostSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid feed post payload'
          );
        }
        const item = await alumniService.createFeedPost(req.auth!.user, parsed.data, {
          ipAddress: req.ip ?? null,
          requestId: req.requestId ?? null,
        });
        res.status(201).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  // Annual Meetup, Business Showcases & Row-Locked 1-on-1 Slots (FR-15, FR-27, FR-31, NFR-03)
  router.get(
    '/meetups',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student', 'alumni', 'admin'),
    async (req, res, next) => {
      try {
        const items = await alumniService.listMeetups(req.auth!.user);
        res.status(200).json({ items });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/meetups',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('admin'),
    async (req, res, next) => {
      try {
        const parsed = createMeetupSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid meetup payload'
          );
        }
        const item = await alumniService.createMeetup(req.auth!.user, parsed.data, {
          ipAddress: req.ip ?? null,
          requestId: req.requestId ?? null,
        });
        res.status(201).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/meetups/:meetupId',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('admin'),
    async (req, res, next) => {
      try {
        const meetupId = parsePositiveInt(req.params.meetupId, 'meetupId');
        const parsed = updateMeetupSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid meetup update payload'
          );
        }
        const item = await alumniService.updateMeetup(meetupId, parsed.data, req.auth!.user, {
          ipAddress: req.ip ?? null,
          requestId: req.requestId ?? null,
        });
        res.status(200).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/meetups/:meetupId/rsvp',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const meetupId = parsePositiveInt(req.params.meetupId, 'meetupId');
        const result = await alumniService.rsvpMeetup(meetupId, req.auth!.user, {
          ipAddress: req.ip ?? null,
          requestId: req.requestId ?? null,
        });
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/meetups/:meetupId/showcases',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('alumni'),
    async (req, res, next) => {
      try {
        const meetupId = parsePositiveInt(req.params.meetupId, 'meetupId');
        const parsed = createShowcaseSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid business showcase payload'
          );
        }
        const item = await alumniService.createShowcase(meetupId, req.auth!.user, parsed.data, {
          ipAddress: req.ip ?? null,
          requestId: req.requestId ?? null,
        });
        res.status(201).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/showcases/:showcaseId/slots',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('alumni'),
    async (req, res, next) => {
      try {
        const showcaseId = parsePositiveInt(req.params.showcaseId, 'showcaseId');
        const parsed = createMeetupSlotSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid meetup slot payload'
          );
        }
        const item = await alumniService.createSlot(showcaseId, req.auth!.user, parsed.data, {
          ipAddress: req.ip ?? null,
          requestId: req.requestId ?? null,
        });
        res.status(201).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/slots/:slotId/cancel',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('alumni'),
    async (req, res, next) => {
      try {
        const slotId = parsePositiveInt(req.params.slotId, 'slotId');
        const item = await alumniService.cancelSlot(slotId, req.auth!.user, {
          ipAddress: req.ip ?? null,
          requestId: req.requestId ?? null,
        });
        res.status(200).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/slots/:slotId/book',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const slotId = parsePositiveInt(req.params.slotId, 'slotId');
        const parsed = bookMeetupSlotSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid booking payload'
          );
        }
        const booking = await alumniService.bookSlot(
          slotId,
          parsed.data.purpose ?? null,
          req.auth!.user,
          { ipAddress: req.ip ?? null, requestId: req.requestId ?? null }
        );
        res.status(201).json({ booking });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
