import { Router } from 'express';
import multer from 'multer';
import {
  ERROR_CODES,
  archiveCommentCreateSchema,
  archiveCommentUpdateSchema,
  archiveProjectSchema,
  createFeedbackSchema,
  createIdeaAdviceSchema,
  createIdeaSchema,
  createProposalDraftSchema,
  createTeamSchema,
  createTopicSchema,
  originalityCheckSchema,
  proposalDecisionSchema,
  submitDemoMilestoneSchema,
  updateProposalDraftSchema,
  updateTopicSchema,
} from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { RbacMiddleware } from '../auth-rbac/index.js';
import type { CapstoneService } from './capstone.service.js';

const upload = multer({
  storage: multer.memoryStorage(),
  // Allow slightly above 25 MB into multer so FileService returns structured FILE_TOO_LARGE
  limits: { fileSize: 30 * 1024 * 1024 },
});

function parsePositiveInt(raw: string | undefined, label: string): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, `Invalid ${label}`);
  }
  return n;
}

export function createCapstoneRouter(deps: {
  capstoneService: CapstoneService;
  rbac: RbacMiddleware;
}): Router {
  const router = Router();
  const { capstoneService, rbac } = deps;

  const canBrowseCapstone = [
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student', 'faculty', 'admin'),
  ];

  // Shared lookups
  router.get('/lookups', ...canBrowseCapstone, async (_req, res, next) => {
    try {
      const lookups = await capstoneService.getLookups();
      res.status(200).json(lookups);
    } catch (err) {
      next(err);
    }
  });

  // Archive search & detail (FR-01)
  router.get('/archive', ...canBrowseCapstone, async (req, res, next) => {
    try {
      const domainId =
        typeof req.query.domainId === 'string' && /^\d+$/.test(req.query.domainId)
          ? Number(req.query.domainId)
          : undefined;
      const technologyId =
        typeof req.query.technologyId === 'string' && /^\d+$/.test(req.query.technologyId)
          ? Number(req.query.technologyId)
          : undefined;
      const supervisorId =
        typeof req.query.supervisorId === 'string' && /^\d+$/.test(req.query.supervisorId)
          ? Number(req.query.supervisorId)
          : undefined;
      const year =
        typeof req.query.year === 'string' && /^\d+$/.test(req.query.year)
          ? Number(req.query.year)
          : undefined;
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;

      const items = await capstoneService.searchArchive({
        domainId,
        technologyId,
        supervisorId,
        year,
        q,
        viewerUserId: req.auth!.user.userId,
      });
      res.status(200).json({ items });
    } catch (err) {
      next(err);
    }
  });

  router.get('/archive/:archiveId', ...canBrowseCapstone, async (req, res, next) => {
    try {
      const archiveId = parsePositiveInt(req.params.archiveId, 'archiveId');
      const item = await capstoneService.getArchiveById(archiveId, req.auth!.user.userId);
      res.status(200).json({ item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/archive/:archiveId/star', ...canBrowseCapstone, async (req, res, next) => {
    try {
      const archiveId = parsePositiveInt(req.params.archiveId, 'archiveId');
      const result = await capstoneService.starArchive(archiveId, req.auth!.user);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/archive/:archiveId/star', ...canBrowseCapstone, async (req, res, next) => {
    try {
      const archiveId = parsePositiveInt(req.params.archiveId, 'archiveId');
      const result = await capstoneService.unstarArchive(archiveId, req.auth!.user);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/archive/:archiveId/comments', ...canBrowseCapstone, async (req, res, next) => {
    try {
      const archiveId = parsePositiveInt(req.params.archiveId, 'archiveId');
      const items = await capstoneService.listArchiveComments(archiveId);
      res.status(200).json({ items });
    } catch (err) {
      next(err);
    }
  });

  router.post('/archive/:archiveId/comments', ...canBrowseCapstone, async (req, res, next) => {
    try {
      const archiveId = parsePositiveInt(req.params.archiveId, 'archiveId');
      const parsed = archiveCommentCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          ERROR_CODES.VALIDATION_ERROR,
          parsed.error.issues[0]?.message ?? 'Invalid comment payload'
        );
      }
      const item = await capstoneService.createArchiveComment(
        archiveId,
        parsed.data.body,
        req.auth!.user,
        { ipAddress: req.ip ?? null, requestId: req.requestId ?? null }
      );
      res.status(201).json({ item });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/archive/comments/:commentId', ...canBrowseCapstone, async (req, res, next) => {
    try {
      const commentId = parsePositiveInt(req.params.commentId, 'commentId');
      const parsed = archiveCommentUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          ERROR_CODES.VALIDATION_ERROR,
          parsed.error.issues[0]?.message ?? 'Invalid comment update payload'
        );
      }
      const item = await capstoneService.updateArchiveComment(
        commentId,
        parsed.data.body,
        req.auth!.user,
        { ipAddress: req.ip ?? null, requestId: req.requestId ?? null }
      );
      res.status(200).json({ item });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/archive/comments/:commentId', ...canBrowseCapstone, async (req, res, next) => {
    try {
      const commentId = parsePositiveInt(req.params.commentId, 'commentId');
      await capstoneService.deleteArchiveComment(commentId, req.auth!.user, {
        ipAddress: req.ip ?? null,
        requestId: req.requestId ?? null,
      });
      res.status(200).json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Admin archiving (FR-31)
  router.post(
    '/archive',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('admin'),
    async (req, res, next) => {
      try {
        const parsed = archiveProjectSchema.safeParse(req.body);
        if (!parsed.success) {
          const isMeta = parsed.error.issues.some(
            (i) => i.path.includes('limitations') || i.path.includes('futureWork')
          );
          throw new AppError(
            400,
            isMeta ? ERROR_CODES.CAPSTONE_ARCHIVE_METADATA_REQUIRED : ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid archive payload'
          );
        }
        const item = await capstoneService.archiveProject(parsed.data, req.auth!.user, {
          ipAddress: req.ip ?? null,
          requestId: req.requestId ?? null,
        });
        res.status(201).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  // Faculty Topics (FR-02 & FR-19)
  router.get('/topics', ...canBrowseCapstone, async (_req, res, next) => {
    try {
      const items = await capstoneService.listTopics();
      res.status(200).json({ items });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/topics',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('faculty'),
    async (req, res, next) => {
      try {
        const parsed = createTopicSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid topic payload');
        }
        const item = await capstoneService.createTopic(parsed.data, req.auth!.user);
        res.status(201).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/topics/:topicId',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('faculty'),
    async (req, res, next) => {
      try {
        const topicId = parsePositiveInt(req.params.topicId, 'topicId');
        const parsed = updateTopicSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid topic update');
        }
        const item = await capstoneService.updateTopic(topicId, parsed.data, req.auth!.user);
        res.status(200).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  // Idea Board & Originality check (FR-03 & FR-04)
  router.get('/ideas', ...canBrowseCapstone, async (_req, res, next) => {
    try {
      const items = await capstoneService.listIdeas();
      res.status(200).json({ items });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/ideas',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const parsed = createIdeaSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid idea payload');
        }
        const result = await capstoneService.createIdea(parsed.data, req.auth!.user);
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/ideas/:ideaId/advice',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('faculty'),
    async (req, res, next) => {
      try {
        const ideaId = parsePositiveInt(req.params.ideaId, 'ideaId');
        const parsed = createIdeaAdviceSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid advice text');
        }
        const item = await capstoneService.addFacultyAdvice(
          ideaId,
          parsed.data.body,
          req.auth!.user
        );
        res.status(201).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/originality-check', ...canBrowseCapstone, async (req, res, next) => {
    try {
      const parsed = originalityCheckSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid originality check payload');
      }
      const matches = await capstoneService.runOriginalityCheck(parsed.data);
      res.status(200).json({ matches });
    } catch (err) {
      next(err);
    }
  });

  // Teams (FR-05)
  router.get(
    '/teams',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const items = await capstoneService.listTeamsForStudent(req.auth!.user.userId);
        res.status(200).json({ items });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/teams',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const parsed = createTeamSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid team payload');
        }
        const item = await capstoneService.createTeam(parsed.data, req.auth!.user);
        res.status(201).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  // Proposals (FR-05 & FR-19)
  router.get('/proposals', ...canBrowseCapstone, async (req, res, next) => {
    try {
      const items = await capstoneService.listProposalsForActor(req.auth!.user as never);
      res.status(200).json({ items });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/proposals',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const parsed = createProposalDraftSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid proposal draft');
        }
        const item = await capstoneService.createProposalDraft(
          parsed.data,
          req.auth!.user
        );
        res.status(201).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/proposals/:proposalId',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const proposalId = parsePositiveInt(req.params.proposalId, 'proposalId');
        const parsed = updateProposalDraftSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid proposal update');
        }
        const item = await capstoneService.updateProposalDraft(
          proposalId,
          parsed.data,
          req.auth!.user as never
        );
        res.status(200).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/proposals/:proposalId/submit',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const proposalId = parsePositiveInt(req.params.proposalId, 'proposalId');
        const result = await capstoneService.submitProposal(proposalId, req.auth!.user, {
          ipAddress: req.ip ?? null,
          requestId: req.requestId ?? null,
        });
        res.status(200).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/proposals/:proposalId/decision',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('faculty'),
    async (req, res, next) => {
      try {
        const proposalId = parsePositiveInt(req.params.proposalId, 'proposalId');
        const parsed = proposalDecisionSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid proposal decision');
        }
        const item = await capstoneService.decideProposal(
          proposalId,
          parsed.data,
          req.auth!.user,
          {
            ipAddress: req.ip ?? null,
            requestId: req.requestId ?? null,
          }
        );
        res.status(200).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  // Shared Project Record, Milestones, Uploads, Feedback (FR-06 & FR-20)
  router.get('/projects/:proposalId', ...canBrowseCapstone, async (req, res, next) => {
    try {
      const proposalId = parsePositiveInt(req.params.proposalId, 'proposalId');
      const record = await capstoneService.getSharedProjectRecord(
        proposalId,
        req.auth!.user
      );
      res.status(200).json(record);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/milestones/:milestoneId/upload',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    upload.single('file'),
    async (req, res, next) => {
      try {
        const milestoneId = parsePositiveInt(req.params.milestoneId, 'milestoneId');
        if (!req.file) {
          throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'No file attached');
        }
        const attemptStartedAt =
          typeof req.body?.attemptStartedAt === 'string' ? req.body.attemptStartedAt : undefined;
        const result = await capstoneService.uploadMilestoneFile(
          milestoneId,
          req.auth!.user,
          req.file,
          attemptStartedAt,
          {
            ipAddress: req.ip ?? null,
            requestId: req.requestId ?? null,
          }
        );
        res.status(201).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/milestones/:milestoneId/demo',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const milestoneId = parsePositiveInt(req.params.milestoneId, 'milestoneId');
        const parsed = submitDemoMilestoneSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid demo URL');
        }
        const item = await capstoneService.submitMilestoneDemoLink(
          milestoneId,
          req.auth!.user,
          parsed.data.demoUrl
        );
        res.status(200).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/files/:fileId', ...canBrowseCapstone, async (req, res, next) => {
    try {
      const fileId = parsePositiveInt(req.params.fileId, 'fileId');
      const fileData = await capstoneService.getMilestoneFileForDownload(
        fileId,
        req.auth!.user
      );
      res.setHeader('Content-Type', fileData.mimeType);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${fileData.originalName.replace(/"/g, '')}"`
      );
      res.status(200).send(fileData.buffer);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/milestones/:milestoneId/feedback',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('faculty'),
    async (req, res, next) => {
      try {
        const milestoneId = parsePositiveInt(req.params.milestoneId, 'milestoneId');
        const parsed = createFeedbackSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid feedback comment');
        }
        const item = await capstoneService.addMilestoneFeedback(
          milestoneId,
          req.auth!.user,
          parsed.data.comment,
          {
            ipAddress: req.ip ?? null,
            requestId: req.requestId ?? null,
          }
        );
        res.status(201).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
