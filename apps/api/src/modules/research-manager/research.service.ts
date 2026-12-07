import {
  ERROR_CODES,
  type ApplyRaOpeningInput,
  type AuthUserDto,
  type ContinuationRequestDto,
  type CreateContinuationRequestInput,
  type CreateRaOpeningInput,
  type CreateResearchProjectInput,
  type DecideContinuationRequestInput,
  type DecideRaApplicationInput,
  type FacultyExpertiseProfileDto,
  type RaApplicationDto,
  type RaOpeningDto,
  type ResearchLookupsDto,
  type ResearchProjectDto,
  type UpdateExpertiseTagsInput,
  type UpdateResearchProjectInput,
} from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { AccountRepository } from '../account-manager/account.repository.js';
import type { AuditLogger } from '../audit-logging/index.js';
import type { NotificationService } from '../notification-service/index.js';
import type { RaOpeningRecord, ResearchRepository } from './research.repository.js';

export interface ResearchServiceDeps {
  repo: ResearchRepository;
  accounts: AccountRepository;
  auditLogger: AuditLogger;
  notificationService: NotificationService;
  nowProvider?: () => Date;
}

export interface RequestMeta {
  ipAddress?: string | null;
  requestId?: string | null;
}

export class ResearchService {
  private readonly repo: ResearchRepository;
  private readonly accounts: AccountRepository;
  private readonly auditLogger: AuditLogger;
  private readonly notificationService: NotificationService;
  private readonly nowProvider: () => Date;

  constructor(deps: ResearchServiceDeps) {
    this.repo = deps.repo;
    this.accounts = deps.accounts;
    this.auditLogger = deps.auditLogger;
    this.notificationService = deps.notificationService;
    this.nowProvider = deps.nowProvider ?? (() => new Date());
  }

  async getLookups(): Promise<ResearchLookupsDto> {
    return { domains: await this.repo.listDomains() };
  }

  async listExpertiseProfiles(filters: {
    domainId?: number;
    q?: string;
  }): Promise<FacultyExpertiseProfileDto[]> {
    const profiles = await this.repo.listFacultyExpertiseProfiles(filters);
    return profiles.map((p) => ({
      facultyId: p.facultyId,
      fullName: p.fullName,
      designation: p.designation,
      departmentName: p.departmentName,
      isResearcher: p.isResearcher,
      expertiseTags: p.expertiseTags.map((t) => ({
        domainId: t.domainId,
        domainName: t.domainName,
        proficiency: t.proficiency,
      })),
      projects: p.projects,
    }));
  }

  async updateMyExpertise(
    pi: AuthUserDto,
    input: UpdateExpertiseTagsInput,
    meta: RequestMeta = {}
  ) {
    const updated = await this.repo.replaceFacultyExpertise(pi.userId, input.tags);
    await this.auditLogger.log({
      actorId: pi.userId,
      actorRole: pi.role,
      action: 'RESEARCH_EXPERTISE_UPDATED',
      entityType: 'faculty_expertise',
      entityId: String(pi.userId),
      outcome: 'success',
      details: { tagCount: updated.length },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });
    return updated.map((t) => ({
      domainId: t.domainId,
      domainName: t.domainName,
      proficiency: t.proficiency,
    }));
  }

  async listMyProjects(pi: AuthUserDto): Promise<ResearchProjectDto[]> {
    return this.repo.listResearchProjectsByPi(pi.userId);
  }

  async createProject(
    pi: AuthUserDto,
    input: CreateResearchProjectInput,
    meta: RequestMeta = {}
  ): Promise<ResearchProjectDto> {
    const created = await this.repo.createResearchProject(pi.userId, input);
    await this.auditLogger.log({
      actorId: pi.userId,
      actorRole: pi.role,
      action: 'RESEARCH_PROJECT_CREATED',
      entityType: 'research_project',
      entityId: String(created.rprojectId),
      outcome: 'success',
      details: { status: created.status, title: created.title },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });
    return created;
  }

  async updateProject(
    rprojectId: number,
    pi: AuthUserDto,
    input: UpdateResearchProjectInput,
    meta: RequestMeta = {}
  ): Promise<ResearchProjectDto> {
    const existing = await this.repo.getResearchProjectById(rprojectId);
    if (!existing) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Research project not found');
    }
    if (existing.piId !== pi.userId) {
      throw new AppError(
        403,
        ERROR_CODES.RESEARCH_NOT_PI_OWNER,
        'Only the owning Principal Investigator can update this project'
      );
    }

    const updated = await this.repo.updateResearchProject(rprojectId, input);
    if (!updated) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Research project not found');
    }

    await this.auditLogger.log({
      actorId: pi.userId,
      actorRole: pi.role,
      action: 'RESEARCH_PROJECT_UPDATED',
      entityType: 'research_project',
      entityId: String(rprojectId),
      outcome: 'success',
      details: { status: updated.status },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    return updated;
  }

  private toOpeningDto(
    op: RaOpeningRecord,
    appliedOpeningIds?: Set<number>,
    includeCounts = false
  ): RaOpeningDto {
    const dto: RaOpeningDto = {
      openingId: op.openingId,
      piId: op.piId,
      piName: op.piName,
      rprojectId: op.rprojectId,
      projectTitle: op.projectTitle,
      title: op.title,
      description: op.description,
      requiredSkills: op.requiredSkills,
      positions: op.positions,
      deadlineAt: op.deadlineAt.toISOString(),
      status: op.status,
    };
    if (appliedOpeningIds) {
      dto.hasApplied = appliedOpeningIds.has(op.openingId);
    }
    if (includeCounts) {
      dto.applicantCount = op.applicantCount;
    }
    return dto;
  }

  async listOpenings(
    filters: { domainId?: number; q?: string },
    viewer: AuthUserDto
  ): Promise<RaOpeningDto[]> {
    await this.repo.closeExpiredRaOpenings(this.nowProvider());
    const rows = await this.repo.listRaOpenings({ ...filters, status: 'open' });

    let appliedIds: Set<number> | undefined;
    if (viewer.role === 'student') {
      const myApps = await this.repo.listRaApplicationsByStudent(viewer.userId);
      appliedIds = new Set(myApps.map((a) => a.openingId));
    }

    return rows.map((op) => this.toOpeningDto(op, appliedIds));
  }

  async listMyOpeningsWithApplicants(
    pi: AuthUserDto
  ): Promise<Array<RaOpeningDto & { applicants: RaApplicationDto[] }>> {
    await this.repo.closeExpiredRaOpenings(this.nowProvider());
    const ops = await this.repo.listRaOpenings({ piId: pi.userId });
    const out: Array<RaOpeningDto & { applicants: RaApplicationDto[] }> = [];
    for (const op of ops) {
      const apps = await this.repo.listRaApplicationsByOpening(op.openingId);
      out.push({
        ...this.toOpeningDto(op, undefined, true),
        applicants: apps.map((a) => ({
          raApplicationId: a.raApplicationId,
          openingId: a.openingId,
          openingTitle: a.openingTitle,
          piName: a.piName,
          studentId: a.studentId,
          studentName: a.studentName,
          universityId: a.universityId,
          statement: a.statement,
          status: a.status,
          teamRole: a.teamRole,
          appliedAt: a.appliedAt.toISOString(),
        })),
      });
    }
    return out;
  }

  async createOpening(
    pi: AuthUserDto,
    input: CreateRaOpeningInput,
    meta: RequestMeta = {}
  ): Promise<RaOpeningDto> {
    const now = this.nowProvider();
    const deadlineAt = new Date(input.deadlineAt);
    if (Number.isNaN(deadlineAt.getTime()) || deadlineAt.getTime() <= now.getTime()) {
      throw new AppError(
        400,
        ERROR_CODES.RESEARCH_DEADLINE_PASSED,
        'RA opening deadline must be in the future (server time)'
      );
    }

    if (input.rprojectId) {
      const proj = await this.repo.getResearchProjectById(input.rprojectId);
      if (!proj || proj.piId !== pi.userId) {
        throw new AppError(
          403,
          ERROR_CODES.RESEARCH_NOT_PI_OWNER,
          'Linked research project must belong to you'
        );
      }
    }

    const created = await this.repo.createRaOpening(pi.userId, input);
    await this.auditLogger.log({
      actorId: pi.userId,
      actorRole: pi.role,
      action: 'RESEARCH_RA_OPENING_CREATED',
      entityType: 'ra_opening',
      entityId: String(created.openingId),
      outcome: 'success',
      details: { title: created.title },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    return this.toOpeningDto(created, undefined, true);
  }

  async closeOpening(
    openingId: number,
    pi: AuthUserDto,
    meta: RequestMeta = {}
  ): Promise<RaOpeningDto> {
    const existing = await this.repo.getRaOpeningById(openingId);
    if (!existing) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'RA opening not found');
    }
    if (existing.piId !== pi.userId) {
      throw new AppError(
        403,
        ERROR_CODES.RESEARCH_NOT_PI_OWNER,
        'Only the owning PI can close this RA opening'
      );
    }
    const closed = await this.repo.closeRaOpening(openingId);
    if (!closed) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'RA opening not found');
    }

    await this.auditLogger.log({
      actorId: pi.userId,
      actorRole: pi.role,
      action: 'RESEARCH_RA_OPENING_CLOSED',
      entityType: 'ra_opening',
      entityId: String(openingId),
      outcome: 'success',
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    return this.toOpeningDto(closed, undefined, true);
  }

  async applyToOpening(
    openingId: number,
    input: ApplyRaOpeningInput,
    student: AuthUserDto,
    meta: RequestMeta = {}
  ): Promise<RaApplicationDto> {
    const now = this.nowProvider();
    await this.repo.closeExpiredRaOpenings(now);

    const opening = await this.repo.getRaOpeningById(openingId);
    if (!opening) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'RA opening not found');
    }
    if (opening.deadlineAt.getTime() <= now.getTime()) {
      throw new AppError(
        400,
        ERROR_CODES.RESEARCH_DEADLINE_PASSED,
        'RA application deadline has passed (server time)'
      );
    }
    if (opening.status !== 'open') {
      throw new AppError(
        400,
        ERROR_CODES.RESEARCH_OPENING_CLOSED,
        'This RA opening is closed'
      );
    }

    const dup = await this.repo.findRaApplication(openingId, student.userId);
    if (dup) {
      throw new AppError(
        409,
        ERROR_CODES.RESEARCH_ALREADY_APPLIED,
        'You have already applied to this RA opening'
      );
    }

    const created = await this.repo.createRaApplication({
      openingId,
      studentId: student.userId,
      statement: input.statement ?? null,
      now,
    });

    await this.auditLogger.log({
      actorId: student.userId,
      actorRole: student.role,
      action: 'RESEARCH_RA_APPLIED',
      entityType: 'ra_application',
      entityId: String(created.raApplicationId),
      outcome: 'success',
      details: { openingId, piId: opening.piId },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    const piAcc = await this.accounts.findById(opening.piId);
    if (piAcc) {
      await this.notificationService.send({
        userId: piAcc.userId,
        email: piAcc.email,
        eventType: 'RESEARCH_UPDATE',
        channels: ['in_app'],
        language: piAcc.preferredLanguage,
        vars: {
          kind: 'RA application',
          title: opening.title,
          status: `received from ${student.fullName}`,
        },
      });
    }

    return {
      raApplicationId: created.raApplicationId,
      openingId: created.openingId,
      openingTitle: created.openingTitle,
      piName: created.piName,
      studentId: created.studentId,
      studentName: created.studentName,
      universityId: created.universityId,
      statement: created.statement,
      status: created.status,
      teamRole: created.teamRole,
      appliedAt: created.appliedAt.toISOString(),
    };
  }

  async listMyRaApplications(student: AuthUserDto): Promise<RaApplicationDto[]> {
    const rows = await this.repo.listRaApplicationsByStudent(student.userId);
    return rows.map((a) => ({
      raApplicationId: a.raApplicationId,
      openingId: a.openingId,
      openingTitle: a.openingTitle,
      piName: a.piName,
      studentId: a.studentId,
      studentName: a.studentName,
      universityId: a.universityId,
      statement: a.statement,
      status: a.status,
      teamRole: a.teamRole,
      appliedAt: a.appliedAt.toISOString(),
    }));
  }

  async decideRaApplication(
    raApplicationId: number,
    input: DecideRaApplicationInput,
    pi: AuthUserDto,
    meta: RequestMeta = {}
  ): Promise<RaApplicationDto> {
    const app = await this.repo.getRaApplicationById(raApplicationId);
    if (!app) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'RA application not found');
    }
    if (app.piId !== pi.userId) {
      throw new AppError(
        403,
        ERROR_CODES.RESEARCH_NOT_PI_OWNER,
        'Only the owning PI can review this RA application'
      );
    }
    if (app.status !== 'pending') {
      throw new AppError(
        400,
        ERROR_CODES.RESEARCH_INVALID_STATUS,
        'This RA application has already been decided'
      );
    }

    const updated = await this.repo.decideRaApplication(
      raApplicationId,
      input.decision,
      input.decision === 'accepted' ? (input.teamRole?.trim() || 'Research Assistant') : null
    );
    if (!updated) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'RA application not found');
    }

    await this.auditLogger.log({
      actorId: pi.userId,
      actorRole: pi.role,
      action:
        input.decision === 'accepted'
          ? 'RESEARCH_RA_ACCEPTED'
          : 'RESEARCH_RA_DECLINED',
      entityType: 'ra_application',
      entityId: String(raApplicationId),
      outcome: 'success',
      details: { teamRole: updated.teamRole, studentId: app.studentId },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    const studentAcc = await this.accounts.findById(app.studentId);
    if (studentAcc) {
      await this.notificationService.send({
        userId: studentAcc.userId,
        email: studentAcc.email,
        eventType: 'RESEARCH_UPDATE',
        channels: ['in_app', 'email'],
        language: studentAcc.preferredLanguage,
        vars: {
          kind: 'RA application',
          title: updated.openingTitle,
          status: input.decision,
          role: updated.teamRole ?? '',
        },
      });
    }

    return {
      raApplicationId: updated.raApplicationId,
      openingId: updated.openingId,
      openingTitle: updated.openingTitle,
      piName: updated.piName,
      studentId: updated.studentId,
      studentName: updated.studentName,
      universityId: updated.universityId,
      statement: updated.statement,
      status: updated.status,
      teamRole: updated.teamRole,
      appliedAt: updated.appliedAt.toISOString(),
    };
  }

  async listContinuations(viewer: AuthUserDto): Promise<ContinuationRequestDto[]> {
    const rows =
      viewer.role === 'student'
        ? await this.repo.listContinuationRequestsByStudent(viewer.userId)
        : await this.repo.listContinuationRequestsByPi(viewer.userId);
    return rows.map((c) => ({
      requestId: c.requestId,
      rprojectId: c.rprojectId,
      projectTitle: c.projectTitle,
      studentId: c.studentId,
      studentName: c.studentName,
      universityId: c.universityId,
      justification: c.justification,
      status: c.status,
      decidedBy: c.decidedBy,
      decidedAt: c.decidedAt ? c.decidedAt.toISOString() : null,
      createdAt: c.createdAt.toISOString(),
    }));
  }

  async createContinuationRequest(
    input: CreateContinuationRequestInput,
    student: AuthUserDto,
    meta: RequestMeta = {}
  ): Promise<ContinuationRequestDto> {
    const project = await this.repo.getResearchProjectById(input.rprojectId);
    if (!project) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Research project not found');
    }
    if (project.status !== 'completed') {
      throw new AppError(
        400,
        ERROR_CODES.RESEARCH_PROJECT_NOT_COMPLETED,
        'Continuation requests apply only to completed research projects'
      );
    }

    const created = await this.repo.createContinuationRequest({
      rprojectId: input.rprojectId,
      studentId: student.userId,
      justification: input.justification,
      now: this.nowProvider(),
    });

    await this.auditLogger.log({
      actorId: student.userId,
      actorRole: student.role,
      action: 'RESEARCH_CONTINUATION_REQUESTED',
      entityType: 'continuation_request',
      entityId: String(created.requestId),
      outcome: 'success',
      details: { rprojectId: input.rprojectId, piId: project.piId },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    const piAcc = await this.accounts.findById(project.piId);
    if (piAcc) {
      await this.notificationService.send({
        userId: piAcc.userId,
        email: piAcc.email,
        eventType: 'RESEARCH_UPDATE',
        channels: ['in_app'],
        language: piAcc.preferredLanguage,
        vars: {
          kind: 'continuation request',
          title: project.title,
          status: `submitted by ${student.fullName}`,
        },
      });
    }

    return {
      requestId: created.requestId,
      rprojectId: created.rprojectId,
      projectTitle: created.projectTitle,
      studentId: created.studentId,
      studentName: created.studentName,
      universityId: created.universityId,
      justification: created.justification,
      status: created.status,
      decidedBy: created.decidedBy,
      decidedAt: created.decidedAt ? created.decidedAt.toISOString() : null,
      createdAt: created.createdAt.toISOString(),
    };
  }

  async decideContinuationRequest(
    requestId: number,
    input: DecideContinuationRequestInput,
    pi: AuthUserDto,
    meta: RequestMeta = {}
  ): Promise<ContinuationRequestDto> {
    const existing = await this.repo.getContinuationRequestById(requestId);
    if (!existing) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Continuation request not found');
    }
    if (existing.piId !== pi.userId) {
      throw new AppError(
        403,
        ERROR_CODES.RESEARCH_NOT_PI_OWNER,
        'Only the original Principal Investigator can decide this continuation request'
      );
    }
    if (existing.status !== 'pending') {
      throw new AppError(
        400,
        ERROR_CODES.RESEARCH_INVALID_STATUS,
        'This continuation request has already been decided'
      );
    }

    const updated = await this.repo.decideContinuationRequest(
      requestId,
      input.decision,
      pi.userId,
      this.nowProvider()
    );
    if (!updated) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Continuation request not found');
    }

    await this.auditLogger.log({
      actorId: pi.userId,
      actorRole: pi.role,
      action:
        input.decision === 'approved'
          ? 'RESEARCH_CONTINUATION_APPROVED'
          : 'RESEARCH_CONTINUATION_DECLINED',
      entityType: 'continuation_request',
      entityId: String(requestId),
      outcome: 'success',
      details: { rprojectId: existing.rprojectId, studentId: existing.studentId },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    const studentAcc = await this.accounts.findById(existing.studentId);
    if (studentAcc) {
      await this.notificationService.send({
        userId: studentAcc.userId,
        email: studentAcc.email,
        eventType: 'RESEARCH_UPDATE',
        channels: ['in_app', 'email'],
        language: studentAcc.preferredLanguage,
        vars: {
          kind: 'continuation request',
          title: updated.projectTitle,
          status: input.decision,
        },
      });
    }

    return {
      requestId: updated.requestId,
      rprojectId: updated.rprojectId,
      projectTitle: updated.projectTitle,
      studentId: updated.studentId,
      studentName: updated.studentName,
      universityId: updated.universityId,
      justification: updated.justification,
      status: updated.status,
      decidedBy: updated.decidedBy,
      decidedAt: updated.decidedAt ? updated.decidedAt.toISOString() : null,
      createdAt: updated.createdAt.toISOString(),
    };
  }
}
