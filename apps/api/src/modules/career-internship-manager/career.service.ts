import {
  ERROR_CODES,
  type ApplicationStatus,
  type ApplyToPostingInput,
  type AuthUserDto,
  type CareerLookupsDto,
  type CreatePortfolioItemInput,
  type CreatePostingInput,
  type EmployerApplicantDto,
  type InterviewDto,
  type PortfolioDto,
  type PortfolioItemDto,
  type PostingDto,
  type PostingStatus,
  type ScheduleInterviewInput,
  type StudentApplicationDto,
  type UpdatePortfolioInput,
  type UpdatePortfolioItemInput,
  type UpdatePostingInput,
} from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { AccountRepository } from '../account-manager/account.repository.js';
import type { AuditLogger } from '../audit-logging/index.js';
import type { FileService, FileStorage } from '../file-service/index.js';
import type { NotificationService } from '../notification-service/index.js';
import type {
  CareerRepository,
  PortfolioRecord,
  PostingRecord,
  PostingSearchFilters,
} from './career.repository.js';

export interface CareerServiceDeps {
  repo: CareerRepository;
  accounts: AccountRepository;
  fileService: FileService;
  fileStorage: FileStorage;
  auditLogger: AuditLogger;
  notificationService: NotificationService;
  nowProvider?: () => Date;
}

export interface RequestMeta {
  ipAddress?: string | null;
  requestId?: string | null;
}

export class CareerService {
  private readonly repo: CareerRepository;
  private readonly accounts: AccountRepository;
  private readonly fileService: FileService;
  private readonly fileStorage: FileStorage;
  private readonly auditLogger: AuditLogger;
  private readonly notificationService: NotificationService;
  private readonly nowProvider: () => Date;

  constructor(deps: CareerServiceDeps) {
    this.repo = deps.repo;
    this.accounts = deps.accounts;
    this.fileService = deps.fileService;
    this.fileStorage = deps.fileStorage;
    this.auditLogger = deps.auditLogger;
    this.notificationService = deps.notificationService;
    this.nowProvider = deps.nowProvider ?? (() => new Date());
  }

  async getLookups(): Promise<CareerLookupsDto> {
    return { skills: await this.repo.listSkills() };
  }

  private toPortfolioDto(record: PortfolioRecord): PortfolioDto {
    return {
      portfolioId: record.portfolioId,
      studentId: record.studentId,
      studentName: record.studentName,
      studentEmail: record.studentEmail,
      universityId: record.universityId,
      departmentName: record.departmentName,
      admissionTerm: record.admissionTerm,
      expectedGraduationYear: record.expectedGraduationYear,
      headline: record.headline,
      summary: record.summary,
      hasCv: Boolean(record.cvFilePath),
      visibility: record.visibility,
      skills: record.skills,
      items: record.items,
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  private async ensureStudentPortfolio(studentId: number): Promise<PortfolioRecord> {
    const existing = await this.repo.getPortfolioByStudentId(studentId);
    if (existing) return existing;
    return this.repo.upsertPortfolio(studentId, { visibility: 'private' }, this.nowProvider());
  }

  private async assertCanViewPortfolio(
    portfolio: PortfolioRecord,
    viewer: AuthUserDto
  ): Promise<void> {
    if (viewer.userId === portfolio.studentId || viewer.role === 'admin') {
      return;
    }

    if (viewer.role === 'employer') {
      if (
        portfolio.visibility === 'all_users' ||
        portfolio.visibility === 'verified_employers'
      ) {
        return;
      }
      const applied = await this.repo.hasStudentAppliedToEmployer(
        portfolio.studentId,
        viewer.userId
      );
      if (applied) {
        return;
      }
      throw new AppError(
        403,
        ERROR_CODES.CAREER_PORTFOLIO_FORBIDDEN,
        'This student portfolio is private'
      );
    }

    if (viewer.role === 'student' || viewer.role === 'faculty') {
      if (portfolio.visibility === 'all_users') {
        return;
      }
      throw new AppError(
        403,
        ERROR_CODES.CAREER_PORTFOLIO_FORBIDDEN,
        'You do not have permission to view this portfolio'
      );
    }

    throw new AppError(
      403,
      ERROR_CODES.CAREER_PORTFOLIO_FORBIDDEN,
      'You do not have permission to view student portfolios'
    );
  }

  async getMyPortfolio(student: AuthUserDto): Promise<PortfolioDto> {
    const record = await this.ensureStudentPortfolio(student.userId);
    return this.toPortfolioDto(record);
  }

  async updateMyPortfolio(
    student: AuthUserDto,
    input: UpdatePortfolioInput,
    meta: RequestMeta = {}
  ): Promise<PortfolioDto> {
    const record = await this.repo.upsertPortfolio(
      student.userId,
      {
        headline: input.headline,
        summary: input.summary,
        visibility: input.visibility,
        skillIds: input.skillIds,
      },
      this.nowProvider()
    );

    await this.auditLogger.log({
      actorId: student.userId,
      actorRole: student.role,
      action: 'CAREER_PORTFOLIO_UPDATED',
      entityType: 'portfolio',
      entityId: String(record.portfolioId),
      outcome: 'success',
      details: { visibility: record.visibility, skillCount: record.skills.length },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    return this.toPortfolioDto(record);
  }

  async uploadCv(
    student: AuthUserDto,
    file: { buffer: Buffer; originalName: string },
    meta: RequestMeta = {}
  ): Promise<PortfolioDto> {
    const stored = await this.fileService.validateScanAndStore({
      buffer: file.buffer,
      originalName: file.originalName,
      allowedMimeTypes: ['application/pdf'],
      maxBytes: 10 * 1024 * 1024,
    });

    const { previousPath, portfolio } = await this.repo.setPortfolioCvPath(
      student.userId,
      stored.storageKey,
      this.nowProvider()
    );

    if (previousPath && previousPath !== stored.storageKey) {
      await this.fileStorage.delete(previousPath).catch(() => undefined);
    }

    await this.auditLogger.log({
      actorId: student.userId,
      actorRole: student.role,
      action: 'CAREER_CV_UPLOADED',
      entityType: 'portfolio',
      entityId: String(portfolio.portfolioId),
      outcome: 'success',
      details: { sizeBytes: stored.sizeBytes },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    return this.toPortfolioDto(portfolio);
  }

  async addPortfolioItem(
    student: AuthUserDto,
    input: CreatePortfolioItemInput
  ): Promise<PortfolioItemDto> {
    const portfolio = await this.ensureStudentPortfolio(student.userId);
    return this.repo.createPortfolioItem(portfolio.portfolioId, input);
  }

  async updatePortfolioItem(
    student: AuthUserDto,
    itemId: number,
    input: UpdatePortfolioItemInput
  ): Promise<PortfolioItemDto> {
    const portfolio = await this.ensureStudentPortfolio(student.userId);
    const updated = await this.repo.updatePortfolioItem(portfolio.portfolioId, itemId, input);
    if (!updated) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Portfolio item not found');
    }
    return updated;
  }

  async deletePortfolioItem(student: AuthUserDto, itemId: number): Promise<void> {
    const portfolio = await this.ensureStudentPortfolio(student.userId);
    const ok = await this.repo.deletePortfolioItem(portfolio.portfolioId, itemId);
    if (!ok) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Portfolio item not found');
    }
  }

  async getStudentPortfolioForViewer(
    studentId: number,
    viewer: AuthUserDto
  ): Promise<PortfolioDto> {
    let record = await this.repo.getPortfolioByStudentId(studentId);
    if (!record) {
      const targetAccount = await this.accounts.findById(studentId);
      if (!targetAccount || targetAccount.role !== 'student') {
        throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Student portfolio not found');
      }
      record = await this.ensureStudentPortfolio(studentId);
    }

    await this.assertCanViewPortfolio(record, viewer);
    return this.toPortfolioDto(record);
  }

  async downloadPortfolioCv(
    studentId: number,
    viewer: AuthUserDto
  ): Promise<{ buffer: Buffer; filename: string }> {
    const record = await this.repo.getPortfolioByStudentId(studentId);
    if (!record) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Portfolio not found');
    }

    await this.assertCanViewPortfolio(record, viewer);
    if (!record.cvFilePath) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'No CV uploaded for this portfolio');
    }

    const buffer = await this.fileStorage.get(record.cvFilePath);
    return { buffer, filename: `cv-${record.universityId ?? studentId}.pdf` };
  }

  private toPostingDto(
    record: PostingRecord,
    viewer: AuthUserDto,
    appliedPostingIds?: Set<number>
  ): PostingDto {
    const isOwnerOrAdmin =
      viewer.role === 'admin' ||
      (viewer.role === 'employer' && viewer.userId === record.employerId);

    const directContactEmail = record.employerAllowsDirectOutreach
      ? record.recruitmentEmail || record.employerRecruitmentEmail || null
      : null;

    const dto: PostingDto = {
      postingId: record.postingId,
      employerId: record.employerId,
      companyName: record.companyName,
      industry: record.industry,
      website: record.website,
      title: record.title,
      postingType: record.postingType,
      field: record.field,
      description: record.description,
      location: record.location,
      workMode: record.workMode,
      duration: record.duration,
      isPaid: record.isPaid,
      eligibility: record.eligibility,
      screeningQuestions: record.screeningQuestions,
      deadlineAt: record.deadlineAt.toISOString(),
      allowsDirectOutreach: record.employerAllowsDirectOutreach,
      directContactEmail,
      status: record.status,
      reviewedBy: record.reviewedBy,
      reviewedAt: record.reviewedAt ? record.reviewedAt.toISOString() : null,
      createdAt: record.createdAt.toISOString(),
      skills: record.skills,
    };

    if (appliedPostingIds) {
      dto.hasApplied = appliedPostingIds.has(record.postingId);
    }
    if (isOwnerOrAdmin) {
      dto.recruitmentEmail = record.recruitmentEmail;
      dto.applicantCount = record.applicantCount;
    }
    return dto;
  }

  async searchPublishedPostings(
    filters: Omit<PostingSearchFilters, 'status' | 'employerId'>,
    viewer: AuthUserDto
  ): Promise<PostingDto[]> {
    const now = this.nowProvider();
    await this.repo.closeExpiredPostings(now);

    const rows = await this.repo.listPostings({
      ...filters,
      status: 'published',
    });

    let appliedSet: Set<number> | undefined;
    if (viewer.role === 'student') {
      const apps = await this.repo.listApplicationsByStudent(viewer.userId);
      appliedSet = new Set(apps.map((a) => a.postingId));
    }

    return rows.map((r) => this.toPostingDto(r, viewer, appliedSet));
  }

  async listEmployerPostings(employer: AuthUserDto): Promise<PostingDto[]> {
    await this.repo.closeExpiredPostings(this.nowProvider());
    const rows = await this.repo.listPostings({ employerId: employer.userId });
    return rows.map((r) => this.toPostingDto(r, employer));
  }

  async listAdminPostings(
    admin: AuthUserDto,
    status?: PostingStatus
  ): Promise<PostingDto[]> {
    await this.repo.closeExpiredPostings(this.nowProvider());
    const rows = await this.repo.listPostings({ status });
    return rows.map((r) => this.toPostingDto(r, admin));
  }

  async getPostingById(postingId: number, viewer: AuthUserDto): Promise<PostingDto> {
    await this.repo.closeExpiredPostings(this.nowProvider());
    const record = await this.repo.getPostingById(postingId);
    if (!record) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Posting not found');
    }

    const isOwnerOrAdmin =
      viewer.role === 'admin' ||
      (viewer.role === 'employer' && viewer.userId === record.employerId);
    if (record.status !== 'published' && !isOwnerOrAdmin) {
      throw new AppError(403, ERROR_CODES.RBAC_FORBIDDEN, 'Posting is not publicly available');
    }

    let appliedSet: Set<number> | undefined;
    if (viewer.role === 'student') {
      const existingApp = await this.repo.findApplicationByPostingAndStudent(
        postingId,
        viewer.userId
      );
      appliedSet = new Set(existingApp ? [postingId] : []);
    }
    return this.toPostingDto(record, viewer, appliedSet);
  }

  async createPosting(
    input: CreatePostingInput,
    employer: AuthUserDto,
    meta: RequestMeta = {}
  ): Promise<PostingDto> {
    const now = this.nowProvider();
    const deadlineAt = new Date(input.deadlineAt);
    if (Number.isNaN(deadlineAt.getTime()) || deadlineAt.getTime() <= now.getTime()) {
      throw new AppError(
        400,
        ERROR_CODES.CAREER_DEADLINE_PASSED,
        'Posting deadline must be in the future (server time)'
      );
    }

    const status: PostingStatus = input.saveAsDraft ? 'draft' : 'pending_approval';
    const created = await this.repo.createPosting({
      employerId: employer.userId,
      title: input.title,
      postingType: input.postingType,
      field: input.field,
      description: input.description,
      location: input.location ?? null,
      workMode: input.workMode,
      duration: input.duration ?? null,
      isPaid: input.isPaid,
      eligibility: input.eligibility ?? null,
      screeningQuestions: input.screeningQuestions ?? [],
      deadlineAt,
      recruitmentEmail: input.recruitmentEmail ?? null,
      status,
      skillIds: input.skillIds ?? [],
      now,
    });

    await this.auditLogger.log({
      actorId: employer.userId,
      actorRole: employer.role,
      action: 'CAREER_POSTING_CREATED',
      entityType: 'posting',
      entityId: String(created.postingId),
      outcome: 'success',
      details: { status: created.status, title: created.title },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    return this.toPostingDto(created, employer);
  }

  async updatePosting(
    postingId: number,
    input: UpdatePostingInput,
    employer: AuthUserDto,
    meta: RequestMeta = {}
  ): Promise<PostingDto> {
    const existing = await this.repo.getPostingById(postingId);
    if (!existing) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Posting not found');
    }
    if (existing.employerId !== employer.userId) {
      throw new AppError(
        403,
        ERROR_CODES.CAREER_NOT_POSTING_OWNER,
        'Only the owning employer can edit this posting'
      );
    }

    const now = this.nowProvider();
    let deadlineAt: Date | undefined;
    if (input.deadlineAt !== undefined) {
      deadlineAt = new Date(input.deadlineAt);
      if (Number.isNaN(deadlineAt.getTime()) || deadlineAt.getTime() <= now.getTime()) {
        throw new AppError(
          400,
          ERROR_CODES.CAREER_DEADLINE_PASSED,
          'Posting deadline must be in the future (server time)'
        );
      }
    }

    const nextStatus: PostingStatus | undefined =
      existing.status === 'published' || existing.status === 'rejected'
        ? 'pending_approval'
        : undefined;

    const updated = await this.repo.updatePosting(postingId, {
      title: input.title,
      postingType: input.postingType,
      field: input.field,
      description: input.description,
      location: input.location,
      workMode: input.workMode,
      duration: input.duration,
      isPaid: input.isPaid,
      eligibility: input.eligibility,
      screeningQuestions: input.screeningQuestions,
      deadlineAt,
      recruitmentEmail: input.recruitmentEmail,
      skillIds: input.skillIds,
      nextStatus,
    });
    if (!updated) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Posting not found');
    }

    await this.auditLogger.log({
      actorId: employer.userId,
      actorRole: employer.role,
      action: 'CAREER_POSTING_UPDATED',
      entityType: 'posting',
      entityId: String(postingId),
      outcome: 'success',
      details: { status: updated.status },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    return this.toPostingDto(updated, employer);
  }

  async submitPosting(
    postingId: number,
    employer: AuthUserDto,
    meta: RequestMeta = {}
  ): Promise<PostingDto> {
    const existing = await this.repo.getPostingById(postingId);
    if (!existing) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Posting not found');
    }
    if (existing.employerId !== employer.userId) {
      throw new AppError(
        403,
        ERROR_CODES.CAREER_NOT_POSTING_OWNER,
        'Only the owning employer can submit this posting'
      );
    }
    if (existing.status !== 'draft' && existing.status !== 'rejected') {
      throw new AppError(
        400,
        ERROR_CODES.CAREER_INVALID_STATUS,
        'Only draft or rejected postings can be submitted for approval'
      );
    }
    if (existing.deadlineAt.getTime() <= this.nowProvider().getTime()) {
      throw new AppError(
        400,
        ERROR_CODES.CAREER_DEADLINE_PASSED,
        'Cannot submit a posting whose deadline has already passed'
      );
    }

    const updated = await this.repo.updatePostingStatus(
      postingId,
      'pending_approval',
      null,
      null
    );
    if (!updated) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Posting not found');
    }

    await this.auditLogger.log({
      actorId: employer.userId,
      actorRole: employer.role,
      action: 'CAREER_POSTING_SUBMITTED',
      entityType: 'posting',
      entityId: String(postingId),
      outcome: 'success',
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    return this.toPostingDto(updated, employer);
  }

  async closePosting(
    postingId: number,
    actor: AuthUserDto,
    meta: RequestMeta = {}
  ): Promise<PostingDto> {
    const existing = await this.repo.getPostingById(postingId);
    if (!existing) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Posting not found');
    }
    if (actor.role !== 'admin' && existing.employerId !== actor.userId) {
      throw new AppError(
        403,
        ERROR_CODES.CAREER_NOT_POSTING_OWNER,
        'Only the owning employer or Admin can close this posting'
      );
    }

    const updated = await this.repo.updatePostingStatus(
      postingId,
      'closed',
      existing.reviewedBy,
      existing.reviewedAt
    );
    if (!updated) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Posting not found');
    }

    await this.auditLogger.log({
      actorId: actor.userId,
      actorRole: actor.role,
      action: 'CAREER_POSTING_CLOSED',
      entityType: 'posting',
      entityId: String(postingId),
      outcome: 'success',
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    return this.toPostingDto(updated, actor);
  }

  async decidePosting(
    postingId: number,
    input: { decision: 'approved' | 'rejected'; decisionReason?: string },
    admin: AuthUserDto,
    meta: RequestMeta = {}
  ): Promise<PostingDto> {
    const existing = await this.repo.getPostingById(postingId);
    if (!existing) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Posting not found');
    }
    if (existing.status !== 'pending_approval') {
      throw new AppError(
        400,
        ERROR_CODES.CAREER_INVALID_STATUS,
        'Only pending postings can be approved or rejected'
      );
    }

    const now = this.nowProvider();
    const targetStatus: PostingStatus =
      input.decision === 'approved' ? 'published' : 'rejected';

    const updated = await this.repo.updatePostingStatus(
      postingId,
      targetStatus,
      admin.userId,
      now
    );
    if (!updated) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Posting not found');
    }

    await this.auditLogger.log({
      actorId: admin.userId,
      actorRole: admin.role,
      action:
        input.decision === 'approved'
          ? 'CAREER_POSTING_APPROVED'
          : 'CAREER_POSTING_REJECTED',
      entityType: 'posting',
      entityId: String(postingId),
      outcome: 'success',
      details: {
        decision: input.decision,
        decisionReason: input.decisionReason ?? null,
        employerId: existing.employerId,
      },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    const employerAcc = await this.accounts.findById(existing.employerId);
    if (employerAcc) {
      await this.notificationService.send({
        userId: employerAcc.userId,
        email: employerAcc.email,
        eventType: 'POSTING_DECISION',
        channels: ['in_app', 'email'],
        language: employerAcc.preferredLanguage,
        vars: {
          posting: existing.title,
          status: targetStatus,
          reason: input.decisionReason ?? '',
        },
      });
    }

    return this.toPostingDto(updated, admin);
  }

  async applyToPosting(
    postingId: number,
    student: AuthUserDto,
    meta: RequestMeta = {},
    input: Partial<ApplyToPostingInput> = {}
  ): Promise<StudentApplicationDto> {
    const now = this.nowProvider();
    await this.repo.closeExpiredPostings(now);

    const posting = await this.repo.getPostingById(postingId);
    if (!posting) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Posting not found');
    }
    if (posting.deadlineAt.getTime() <= now.getTime()) {
      throw new AppError(
        400,
        ERROR_CODES.CAREER_DEADLINE_PASSED,
        'Application deadline has passed (server time)'
      );
    }
    if (posting.status === 'closed') {
      throw new AppError(
        400,
        ERROR_CODES.CAREER_POSTING_CLOSED,
        'This posting has been closed'
      );
    }
    if (posting.status !== 'published') {
      throw new AppError(
        400,
        ERROR_CODES.CAREER_POSTING_NOT_PUBLISHED,
        'Cannot apply to an unpublished posting'
      );
    }

    const answerMap = new Map(
      (input.screeningAnswers ?? []).map((a) => [a.questionId, a.answer.trim()])
    );
    for (const q of posting.screeningQuestions) {
      if (q.required) {
        const ans = answerMap.get(q.questionId);
        if (!ans) {
          throw new AppError(
            400,
            ERROR_CODES.VALIDATION_ERROR,
            `Please answer required question: "${q.prompt}"`
          );
        }
      }
    }

    const normalizedAnswers = (input.screeningAnswers ?? [])
      .filter((a) => a.answer.trim().length > 0)
      .map((a) => {
        const matched = posting.screeningQuestions.find((q) => q.questionId === a.questionId);
        return {
          questionId: a.questionId,
          prompt: matched?.prompt ?? a.prompt ?? a.questionId,
          answer: a.answer.trim(),
        };
      });

    const duplicate = await this.repo.findApplicationByPostingAndStudent(
      postingId,
      student.userId
    );
    if (duplicate) {
      throw new AppError(
        409,
        ERROR_CODES.CAREER_ALREADY_APPLIED,
        'You have already applied to this posting'
      );
    }

    await this.ensureStudentPortfolio(student.userId);
    const created = await this.repo.createApplication(postingId, student.userId, now, {
      applicantDescription: input.applicantDescription?.trim() || null,
      screeningAnswers: normalizedAnswers,
    });

    await this.auditLogger.log({
      actorId: student.userId,
      actorRole: student.role,
      action: 'CAREER_APPLICATION_SUBMITTED',
      entityType: 'application',
      entityId: String(created.applicationId),
      outcome: 'success',
      details: { postingId, employerId: posting.employerId },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    await this.notificationService.send({
      userId: student.userId,
      email: student.email,
      eventType: 'APPLICATION_STATUS',
      channels: ['in_app', 'email'],
      language: student.preferredLanguage,
      vars: {
        posting: posting.title,
        status: 'applied',
      },
    });

    const employerAcc = await this.accounts.findById(posting.employerId);
    if (employerAcc) {
      await this.notificationService.send({
        userId: employerAcc.userId,
        email: employerAcc.email,
        eventType: 'APPLICATION_STATUS',
        channels: ['in_app'],
        language: employerAcc.preferredLanguage,
        vars: {
          posting: posting.title,
          status: `new applicant (${student.fullName})`,
        },
      });
    }

    return {
      applicationId: created.applicationId,
      postingId: posting.postingId,
      postingTitle: posting.title,
      postingType: posting.postingType,
      companyName: posting.companyName,
      workMode: posting.workMode,
      location: posting.location,
      deadlineAt: posting.deadlineAt.toISOString(),
      status: created.status,
      applicantDescription: created.applicantDescription,
      screeningAnswers: created.screeningAnswers,
      appliedAt: created.appliedAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
      interviews: [],
    };
  }

  async listMyApplications(student: AuthUserDto): Promise<StudentApplicationDto[]> {
    const apps = await this.repo.listApplicationsByStudent(student.userId);
    if (apps.length === 0) return [];

    const interviewsMap = await this.repo.listInterviewsByApplicationIds(
      apps.map((a) => a.applicationId)
    );

    const results: StudentApplicationDto[] = [];
    for (const app of apps) {
      const posting = await this.repo.getPostingById(app.postingId);
      if (!posting) continue;
      results.push({
        applicationId: app.applicationId,
        postingId: posting.postingId,
        postingTitle: posting.title,
        postingType: posting.postingType,
        companyName: posting.companyName,
        workMode: posting.workMode,
        location: posting.location,
        deadlineAt: posting.deadlineAt.toISOString(),
        status: app.status,
        applicantDescription: app.applicantDescription,
        screeningAnswers: app.screeningAnswers,
        appliedAt: app.appliedAt.toISOString(),
        updatedAt: app.updatedAt.toISOString(),
        interviews: interviewsMap.get(app.applicationId) ?? [],
      });
    }
    return results;
  }

  async listPostingApplicants(
    postingId: number,
    viewer: AuthUserDto
  ): Promise<EmployerApplicantDto[]> {
    const posting = await this.repo.getPostingById(postingId);
    if (!posting) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Posting not found');
    }
    if (viewer.role !== 'admin' && posting.employerId !== viewer.userId) {
      throw new AppError(
        403,
        ERROR_CODES.CAREER_NOT_POSTING_OWNER,
        'You can only view applicants for your own postings'
      );
    }

    const apps = await this.repo.listApplicationsByPosting(postingId);
    if (apps.length === 0) return [];

    const interviewsMap = await this.repo.listInterviewsByApplicationIds(
      apps.map((a) => a.applicationId)
    );

    const results: EmployerApplicantDto[] = [];
    for (const app of apps) {
      const portfolio = await this.repo.getPortfolioByStudentId(app.studentId);
      const studentAcc = portfolio ? null : await this.accounts.findById(app.studentId);
      results.push({
        applicationId: app.applicationId,
        postingId: app.postingId,
        studentId: app.studentId,
        studentName: portfolio?.studentName ?? studentAcc?.fullName ?? 'Student',
        universityId: portfolio?.universityId ?? studentAcc?.universityId ?? null,
        headline: portfolio?.headline ?? null,
        hasCv: Boolean(portfolio?.cvFilePath),
        skills: portfolio?.skills ?? [],
        status: app.status,
        applicantDescription: app.applicantDescription,
        screeningAnswers: app.screeningAnswers,
        appliedAt: app.appliedAt.toISOString(),
        updatedAt: app.updatedAt.toISOString(),
        interviews: interviewsMap.get(app.applicationId) ?? [],
      });
    }
    return results;
  }

  async updateApplicationStatus(
    applicationId: number,
    status: ApplicationStatus,
    employer: AuthUserDto,
    meta: RequestMeta = {}
  ): Promise<EmployerApplicantDto> {
    const app = await this.repo.getApplicationById(applicationId);
    if (!app) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Application not found');
    }
    const posting = await this.repo.getPostingById(app.postingId);
    if (!posting || posting.employerId !== employer.userId) {
      throw new AppError(
        403,
        ERROR_CODES.CAREER_NOT_POSTING_OWNER,
        'Only the owning employer can update this application'
      );
    }

    const updated = await this.repo.updateApplicationStatus(
      applicationId,
      status,
      this.nowProvider()
    );
    if (!updated) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Application not found');
    }

    await this.auditLogger.log({
      actorId: employer.userId,
      actorRole: employer.role,
      action: 'CAREER_APPLICATION_STATUS_UPDATED',
      entityType: 'application',
      entityId: String(applicationId),
      outcome: 'success',
      details: { status, postingId: posting.postingId, studentId: app.studentId },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    const studentAcc = await this.accounts.findById(app.studentId);
    if (studentAcc) {
      await this.notificationService.send({
        userId: studentAcc.userId,
        email: studentAcc.email,
        eventType: 'APPLICATION_STATUS',
        channels: ['in_app', 'email'],
        language: studentAcc.preferredLanguage,
        vars: {
          posting: posting.title,
          status,
        },
      });
    }

    const applicants = await this.listPostingApplicants(posting.postingId, employer);
    const match = applicants.find((a) => a.applicationId === applicationId);
    if (!match) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Application not found');
    }
    return match;
  }

  async scheduleInterview(
    applicationId: number,
    input: ScheduleInterviewInput,
    employer: AuthUserDto,
    meta: RequestMeta = {}
  ): Promise<InterviewDto> {
    const app = await this.repo.getApplicationById(applicationId);
    if (!app) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Application not found');
    }
    const posting = await this.repo.getPostingById(app.postingId);
    if (!posting || posting.employerId !== employer.userId) {
      throw new AppError(
        403,
        ERROR_CODES.CAREER_NOT_POSTING_OWNER,
        'Only the owning employer can schedule interviews for this application'
      );
    }

    const scheduledAt = new Date(input.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime())) {
      throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid interview date/time');
    }

    const created = await this.repo.createInterview(applicationId, {
      scheduledAt,
      mode: input.mode,
      locationOrLink: input.locationOrLink,
      notes: input.notes ?? null,
    });

    if (app.status === 'applied' || app.status === 'shortlisted') {
      await this.repo.updateApplicationStatus(applicationId, 'interview', this.nowProvider());
    }

    await this.auditLogger.log({
      actorId: employer.userId,
      actorRole: employer.role,
      action: 'CAREER_INTERVIEW_SCHEDULED',
      entityType: 'interview',
      entityId: String(created.interviewId),
      outcome: 'success',
      details: {
        applicationId,
        postingId: posting.postingId,
        mode: input.mode,
        scheduledAt: created.scheduledAt,
      },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    const studentAcc = await this.accounts.findById(app.studentId);
    if (studentAcc) {
      await this.notificationService.send({
        userId: studentAcc.userId,
        email: studentAcc.email,
        eventType: 'INTERVIEW_SCHEDULED',
        channels: ['in_app', 'email'],
        language: studentAcc.preferredLanguage,
        vars: {
          posting: posting.title,
          scheduledAt: created.scheduledAt,
          mode: input.mode,
          locationOrLink: input.locationOrLink,
        },
      });
    }

    return created;
  }

  async downloadApplicationCv(
    applicationId: number,
    viewer: AuthUserDto
  ): Promise<{ buffer: Buffer; filename: string }> {
    const app = await this.repo.getApplicationById(applicationId);
    if (!app) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Application not found');
    }
    const posting = await this.repo.getPostingById(app.postingId);
    if (!posting) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Posting not found');
    }

    const allowed =
      viewer.role === 'admin' ||
      (viewer.role === 'student' && app.studentId === viewer.userId) ||
      (viewer.role === 'employer' && posting.employerId === viewer.userId);
    if (!allowed) {
      throw new AppError(
        403,
        ERROR_CODES.CAREER_NOT_POSTING_OWNER,
        'You do not have permission to access this applicant CV'
      );
    }

    const portfolio = await this.repo.getPortfolioByStudentId(app.studentId);
    if (!portfolio || !portfolio.cvFilePath) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Applicant has not uploaded a CV');
    }

    const buffer = await this.fileStorage.get(portfolio.cvFilePath);
    return { buffer, filename: `applicant-${portfolio.universityId ?? app.studentId}-cv.pdf` };
  }
}
