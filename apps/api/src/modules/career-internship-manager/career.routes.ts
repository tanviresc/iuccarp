import { Router } from 'express';
import multer from 'multer';
import {
  ERROR_CODES,
  POSTING_TYPE_ENUM,
  WORK_MODE_ENUM,
  applyToPostingSchema,
  createPortfolioItemSchema,
  createPostingSchema,
  scheduleInterviewSchema,
  updateApplicationStatusSchema,
  updatePortfolioItemSchema,
  updatePortfolioSchema,
  updatePostingSchema,
  type PostingType,
  type WorkMode,
} from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { RbacMiddleware } from '../auth-rbac/index.js';
import type { CareerService } from './career.service.js';

const upload = multer({
  storage: multer.memoryStorage(),
  // Allow slightly above 10 MB into multer so FileService returns structured FILE_TOO_LARGE
  limits: { fileSize: 12 * 1024 * 1024 },
});

function parsePositiveInt(raw: string | undefined, label: string): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, `Invalid ${label}`);
  }
  return n;
}

export function createCareerRouter(deps: {
  careerService: CareerService;
  rbac: RbacMiddleware;
}): Router {
  const router = Router();
  const { careerService, rbac } = deps;

  router.get('/lookups', rbac.requireAuth, rbac.requireActiveAccount, async (_req, res, next) => {
    try {
      const lookups = await careerService.getLookups();
      res.status(200).json(lookups);
    } catch (err) {
      next(err);
    }
  });

  // Student's own Digital Portfolio & CV (FR-07)
  router.get(
    '/portfolio/me',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const portfolio = await careerService.getMyPortfolio(req.auth!.user);
        res.status(200).json({ portfolio });
      } catch (err) {
        next(err);
      }
    }
  );

  router.put(
    '/portfolio/me',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const parsed = updatePortfolioSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid portfolio payload'
          );
        }
        const portfolio = await careerService.updateMyPortfolio(req.auth!.user, parsed.data, {
          ipAddress: req.ip ?? null,
          requestId: req.requestId ?? null,
        });
        res.status(200).json({ portfolio });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/portfolio/me/cv',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    upload.single('file'),
    async (req, res, next) => {
      try {
        if (!req.file) {
          throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'PDF CV file is required');
        }
        const portfolio = await careerService.uploadCv(
          req.auth!.user,
          { buffer: req.file.buffer, originalName: req.file.originalname },
          { ipAddress: req.ip ?? null, requestId: req.requestId ?? null }
        );
        res.status(200).json({ portfolio });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/portfolio/me/items',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const parsed = createPortfolioItemSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid portfolio item payload'
          );
        }
        const item = await careerService.addPortfolioItem(req.auth!.user, parsed.data);
        res.status(201).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/portfolio/me/items/:itemId',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const itemId = parsePositiveInt(req.params.itemId, 'itemId');
        const parsed = updatePortfolioItemSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid portfolio item payload'
          );
        }
        const item = await careerService.updatePortfolioItem(req.auth!.user, itemId, parsed.data);
        res.status(200).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/portfolio/me/items/:itemId',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const itemId = parsePositiveInt(req.params.itemId, 'itemId');
        await careerService.deletePortfolioItem(req.auth!.user, itemId);
        res.status(204).send();
      } catch (err) {
        next(err);
      }
    }
  );

  // Portfolio & CV visibility-enforced reads (FR-08, NFR-07, NFR-12)
  router.get(
    '/portfolios/:studentId',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    async (req, res, next) => {
      try {
        const studentId = parsePositiveInt(req.params.studentId, 'studentId');
        const portfolio = await careerService.getStudentPortfolioForViewer(
          studentId,
          req.auth!.user
        );
        res.status(200).json({ portfolio });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/portfolios/:studentId/cv',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    async (req, res, next) => {
      try {
        const studentId = parsePositiveInt(req.params.studentId, 'studentId');
        const { buffer, filename } = await careerService.downloadPortfolioCv(
          studentId,
          req.auth!.user
        );
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
        res.status(200).send(buffer);
      } catch (err) {
        next(err);
      }
    }
  );

  // Job & Internship Postings (FR-09, FR-11, FR-28)
  router.get(
    '/postings',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student', 'faculty', 'admin'),
    async (req, res, next) => {
      try {
        const rawType = typeof req.query.postingType === 'string' ? req.query.postingType : undefined;
        const postingType =
          rawType && (POSTING_TYPE_ENUM as readonly string[]).includes(rawType)
            ? (rawType as PostingType)
            : undefined;

        const rawMode = typeof req.query.workMode === 'string' ? req.query.workMode : undefined;
        const workMode =
          rawMode && (WORK_MODE_ENUM as readonly string[]).includes(rawMode)
            ? (rawMode as WorkMode)
            : undefined;

        const skillId =
          typeof req.query.skillId === 'string' && /^\d+$/.test(req.query.skillId)
            ? Number(req.query.skillId)
            : undefined;

        let isPaid: boolean | undefined;
        if (req.query.isPaid === 'true') isPaid = true;
        else if (req.query.isPaid === 'false') isPaid = false;

        let deadlineBefore: Date | undefined;
        if (typeof req.query.deadlineBefore === 'string' && req.query.deadlineBefore.trim()) {
          const parsedDate = new Date(req.query.deadlineBefore);
          if (!Number.isNaN(parsedDate.getTime())) {
            deadlineBefore = parsedDate;
          }
        }

        const items = await careerService.searchPublishedPostings(
          {
            q: typeof req.query.q === 'string' ? req.query.q : undefined,
            postingType,
            field: typeof req.query.field === 'string' ? req.query.field : undefined,
            skillId,
            company: typeof req.query.company === 'string' ? req.query.company : undefined,
            location: typeof req.query.location === 'string' ? req.query.location : undefined,
            workMode,
            duration: typeof req.query.duration === 'string' ? req.query.duration : undefined,
            isPaid,
            deadlineBefore,
          },
          req.auth!.user
        );
        res.status(200).json({ items });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/postings/mine',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('employer'),
    async (req, res, next) => {
      try {
        const items = await careerService.listEmployerPostings(req.auth!.user);
        res.status(200).json({ items });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/postings/:postingId',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student', 'faculty', 'employer', 'admin'),
    async (req, res, next) => {
      try {
        const postingId = parsePositiveInt(req.params.postingId, 'postingId');
        const item = await careerService.getPostingById(postingId, req.auth!.user);
        res.status(200).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/postings',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('employer'),
    async (req, res, next) => {
      try {
        const parsed = createPostingSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid posting payload'
          );
        }
        const item = await careerService.createPosting(parsed.data, req.auth!.user, {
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
    '/postings/:postingId',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('employer'),
    async (req, res, next) => {
      try {
        const postingId = parsePositiveInt(req.params.postingId, 'postingId');
        const parsed = updatePostingSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid posting update payload'
          );
        }
        const item = await careerService.updatePosting(postingId, parsed.data, req.auth!.user, {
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
    '/postings/:postingId/submit',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('employer'),
    async (req, res, next) => {
      try {
        const postingId = parsePositiveInt(req.params.postingId, 'postingId');
        const item = await careerService.submitPosting(postingId, req.auth!.user, {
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
    '/postings/:postingId/close',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('employer', 'admin'),
    async (req, res, next) => {
      try {
        const postingId = parsePositiveInt(req.params.postingId, 'postingId');
        const item = await careerService.closePosting(postingId, req.auth!.user, {
          ipAddress: req.ip ?? null,
          requestId: req.requestId ?? null,
        });
        res.status(200).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  // Applications & Interviews (FR-10, FR-29, NFR-12)
  router.post(
    '/postings/:postingId/apply',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const postingId = parsePositiveInt(req.params.postingId, 'postingId');
        const parsed = applyToPostingSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid application payload'
          );
        }
        const application = await careerService.applyToPosting(
          postingId,
          req.auth!.user,
          {
            ipAddress: req.ip ?? null,
            requestId: req.requestId ?? null,
          },
          parsed.data
        );
        res.status(201).json({ application });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/postings/:postingId/applicants',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('employer', 'admin'),
    async (req, res, next) => {
      try {
        const postingId = parsePositiveInt(req.params.postingId, 'postingId');
        const items = await careerService.listPostingApplicants(postingId, req.auth!.user);
        res.status(200).json({ items });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/applications/me',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const items = await careerService.listMyApplications(req.auth!.user);
        res.status(200).json({ items });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/applications/:applicationId/status',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('employer'),
    async (req, res, next) => {
      try {
        const applicationId = parsePositiveInt(req.params.applicationId, 'applicationId');
        const parsed = updateApplicationStatusSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid status payload'
          );
        }
        const applicant = await careerService.updateApplicationStatus(
          applicationId,
          parsed.data.status,
          req.auth!.user,
          { ipAddress: req.ip ?? null, requestId: req.requestId ?? null }
        );
        res.status(200).json({ applicant });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/applications/:applicationId/interviews',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('employer'),
    async (req, res, next) => {
      try {
        const applicationId = parsePositiveInt(req.params.applicationId, 'applicationId');
        const parsed = scheduleInterviewSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid interview payload'
          );
        }
        const interview = await careerService.scheduleInterview(
          applicationId,
          parsed.data,
          req.auth!.user,
          { ipAddress: req.ip ?? null, requestId: req.requestId ?? null }
        );
        res.status(201).json({ interview });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/applications/:applicationId/cv',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student', 'employer', 'admin'),
    async (req, res, next) => {
      try {
        const applicationId = parsePositiveInt(req.params.applicationId, 'applicationId');
        const { buffer, filename } = await careerService.downloadApplicationCv(
          applicationId,
          req.auth!.user
        );
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
        res.status(200).send(buffer);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
