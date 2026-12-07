import { Router } from 'express';
import {
  ERROR_CODES,
  applyRaOpeningSchema,
  createContinuationRequestSchema,
  createRaOpeningSchema,
  createResearchProjectSchema,
  decideContinuationRequestSchema,
  decideRaApplicationSchema,
  updateExpertiseTagsSchema,
  updateResearchProjectSchema,
} from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { RbacMiddleware } from '../auth-rbac/index.js';
import type { ResearchService } from './research.service.js';

function parsePositiveInt(raw: string | undefined, label: string): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) {
    throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, `Invalid ${label}`);
  }
  return n;
}

export function createResearchRouter(deps: {
  researchService: ResearchService;
  rbac: RbacMiddleware;
}): Router {
  const router = Router();
  const { researchService, rbac } = deps;

  const canBrowseResearch = [
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student', 'faculty', 'admin'),
  ];

  const requirePi = [
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('faculty'),
    rbac.requireResearcher,
  ];

  router.get('/lookups', ...canBrowseResearch, async (_req, res, next) => {
    try {
      const lookups = await researchService.getLookups();
      res.status(200).json(lookups);
    } catch (err) {
      next(err);
    }
  });

  // Faculty research expertise & project directory (FR-16)
  router.get('/expertise', ...canBrowseResearch, async (req, res, next) => {
    try {
      const domainId =
        typeof req.query.domainId === 'string' && /^\d+$/.test(req.query.domainId)
          ? Number(req.query.domainId)
          : undefined;
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const items = await researchService.listExpertiseProfiles({ domainId, q });
      res.status(200).json({ items });
    } catch (err) {
      next(err);
    }
  });

  // PI Expertise & Project management (FR-22)
  router.put('/expertise/me', ...requirePi, async (req, res, next) => {
    try {
      const parsed = updateExpertiseTagsSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          ERROR_CODES.VALIDATION_ERROR,
          parsed.error.issues[0]?.message ?? 'Invalid expertise tags payload'
        );
      }
      const tags = await researchService.updateMyExpertise(req.auth!.user, parsed.data, {
        ipAddress: req.ip ?? null,
        requestId: req.requestId ?? null,
      });
      res.status(200).json({ tags });
    } catch (err) {
      next(err);
    }
  });

  router.get('/pi/projects', ...requirePi, async (req, res, next) => {
    try {
      const items = await researchService.listMyProjects(req.auth!.user);
      res.status(200).json({ items });
    } catch (err) {
      next(err);
    }
  });

  router.post('/projects', ...requirePi, async (req, res, next) => {
    try {
      const parsed = createResearchProjectSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          ERROR_CODES.VALIDATION_ERROR,
          parsed.error.issues[0]?.message ?? 'Invalid research project payload'
        );
      }
      const item = await researchService.createProject(req.auth!.user, parsed.data, {
        ipAddress: req.ip ?? null,
        requestId: req.requestId ?? null,
      });
      res.status(201).json({ item });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/projects/:rprojectId', ...requirePi, async (req, res, next) => {
    try {
      const rprojectId = parsePositiveInt(req.params.rprojectId, 'rprojectId');
      const parsed = updateResearchProjectSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          ERROR_CODES.VALIDATION_ERROR,
          parsed.error.issues[0]?.message ?? 'Invalid project update payload'
        );
      }
      const item = await researchService.updateProject(rprojectId, req.auth!.user, parsed.data, {
        ipAddress: req.ip ?? null,
        requestId: req.requestId ?? null,
      });
      res.status(200).json({ item });
    } catch (err) {
      next(err);
    }
  });

  // RA Openings & Applications (FR-17, FR-22, FR-23)
  router.get('/openings', ...canBrowseResearch, async (req, res, next) => {
    try {
      const domainId =
        typeof req.query.domainId === 'string' && /^\d+$/.test(req.query.domainId)
          ? Number(req.query.domainId)
          : undefined;
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const items = await researchService.listOpenings({ domainId, q }, req.auth!.user);
      res.status(200).json({ items });
    } catch (err) {
      next(err);
    }
  });

  router.get('/pi/openings', ...requirePi, async (req, res, next) => {
    try {
      const items = await researchService.listMyOpeningsWithApplicants(req.auth!.user);
      res.status(200).json({ items });
    } catch (err) {
      next(err);
    }
  });

  router.post('/openings', ...requirePi, async (req, res, next) => {
    try {
      const parsed = createRaOpeningSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          ERROR_CODES.VALIDATION_ERROR,
          parsed.error.issues[0]?.message ?? 'Invalid RA opening payload'
        );
      }
      const item = await researchService.createOpening(req.auth!.user, parsed.data, {
        ipAddress: req.ip ?? null,
        requestId: req.requestId ?? null,
      });
      res.status(201).json({ item });
    } catch (err) {
      next(err);
    }
  });

  router.post('/openings/:openingId/close', ...requirePi, async (req, res, next) => {
    try {
      const openingId = parsePositiveInt(req.params.openingId, 'openingId');
      const item = await researchService.closeOpening(openingId, req.auth!.user, {
        ipAddress: req.ip ?? null,
        requestId: req.requestId ?? null,
      });
      res.status(200).json({ item });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/openings/:openingId/apply',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const openingId = parsePositiveInt(req.params.openingId, 'openingId');
        const parsed = applyRaOpeningSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid RA application payload'
          );
        }
        const application = await researchService.applyToOpening(
          openingId,
          parsed.data,
          req.auth!.user,
          { ipAddress: req.ip ?? null, requestId: req.requestId ?? null }
        );
        res.status(201).json({ application });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/ra-applications/me',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const items = await researchService.listMyRaApplications(req.auth!.user);
        res.status(200).json({ items });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/ra-applications/:raApplicationId/decision', ...requirePi, async (req, res, next) => {
    try {
      const raApplicationId = parsePositiveInt(req.params.raApplicationId, 'raApplicationId');
      const parsed = decideRaApplicationSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          ERROR_CODES.VALIDATION_ERROR,
          parsed.error.issues[0]?.message ?? 'Invalid RA decision payload'
        );
      }
      const application = await researchService.decideRaApplication(
        raApplicationId,
        parsed.data,
        req.auth!.user,
        { ipAddress: req.ip ?? null, requestId: req.requestId ?? null }
      );
      res.status(200).json({ application });
    } catch (err) {
      next(err);
    }
  });

  // Continuation Requests (FR-17, FR-23)
  router.get(
    '/continuations',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student', 'faculty'),
    async (req, res, next) => {
      try {
        if (req.auth!.user.role === 'faculty' && !req.auth!.user.isResearcher) {
          throw new AppError(
            403,
            ERROR_CODES.RBAC_FORBIDDEN,
            'Only Principal Investigators can review continuation requests'
          );
        }
        const items = await researchService.listContinuations(req.auth!.user);
        res.status(200).json({ items });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/continuations',
    rbac.requireAuth,
    rbac.requireActiveAccount,
    rbac.requireRole('student'),
    async (req, res, next) => {
      try {
        const parsed = createContinuationRequestSchema.safeParse(req.body);
        if (!parsed.success) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            parsed.error.issues[0]?.message ?? 'Invalid continuation request payload'
          );
        }
        const item = await researchService.createContinuationRequest(parsed.data, req.auth!.user, {
          ipAddress: req.ip ?? null,
          requestId: req.requestId ?? null,
        });
        res.status(201).json({ item });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/continuations/:requestId/decision', ...requirePi, async (req, res, next) => {
    try {
      const requestId = parsePositiveInt(req.params.requestId, 'requestId');
      const parsed = decideContinuationRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError(
          400,
          ERROR_CODES.VALIDATION_ERROR,
          parsed.error.issues[0]?.message ?? 'Invalid continuation decision payload'
        );
      }
      const item = await researchService.decideContinuationRequest(
        requestId,
        parsed.data,
        req.auth!.user,
        { ipAddress: req.ip ?? null, requestId: req.requestId ?? null }
      );
      res.status(200).json({ item });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
