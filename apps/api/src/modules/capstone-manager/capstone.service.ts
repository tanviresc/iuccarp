import {
  DEFAULT_SYSTEM_CONFIG,
  ERROR_CODES,
  SYSTEM_CONFIG_KEYS,
  type ArchiveCommentDto,
  type ArchiveProjectInput,
  type ArchivedProjectDto,
  type AuthUserDto,
  type CapstoneLookupsDto,
  type CapstoneTopicDto,
  type CreateIdeaInput,
  type CreateProposalDraftInput,
  type CreateTeamInput,
  type CreateTopicInput,
  type FeedbackDto,
  type IdeaCommentDto,
  type IdeaDto,
  type MilestoneDto,
  type OriginalityCheckInput,
  type OriginalityMatchDto,
  type ProposalDecisionInput,
  type ProposalDto,
  type SharedProjectRecordDto,
  type SubmissionFileDto,
  type TeamDto,
  type UpdateProposalDraftInput,
  type UpdateTopicInput,
} from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { AccountRepository } from '../account-manager/account.repository.js';
import type { AuditLogger, SystemConfigService } from '../audit-logging/index.js';
import type { FileService, FileStorage } from '../file-service/index.js';
import type { NotificationService } from '../notification-service/index.js';
import type { ArchiveSearchFilter, CapstoneRepository } from './capstone.repository.js';
import { checkOriginality } from './originality.js';

export interface CapstoneServiceDeps {
  repo: CapstoneRepository;
  accounts: AccountRepository;
  fileService: FileService;
  fileStorage: FileStorage;
  auditLogger: AuditLogger;
  notificationService: NotificationService;
  configService: SystemConfigService;
  nowProvider?: () => Date;
}

export class CapstoneService {
  private readonly repo: CapstoneRepository;
  private readonly accounts: AccountRepository;
  private readonly fileService: FileService;
  private readonly fileStorage: FileStorage;
  private readonly auditLogger: AuditLogger;
  private readonly notificationService: NotificationService;
  private readonly configService: SystemConfigService;
  private readonly nowProvider: () => Date;

  constructor(deps: CapstoneServiceDeps) {
    this.repo = deps.repo;
    this.accounts = deps.accounts;
    this.fileService = deps.fileService;
    this.fileStorage = deps.fileStorage;
    this.auditLogger = deps.auditLogger;
    this.notificationService = deps.notificationService;
    this.configService = deps.configService;
    this.nowProvider = deps.nowProvider ?? (() => new Date());
  }

  private async getProposalDeadlineIso(): Promise<string> {
    const all = await this.configService.listAll();
    const match = all.find((c) => c.configKey === SYSTEM_CONFIG_KEYS.CAPSTONE_PROPOSAL_DEADLINE_AT);
    return match?.configValue ?? DEFAULT_SYSTEM_CONFIG['capstone.proposal_deadline_at'];
  }

  async getLookups(): Promise<CapstoneLookupsDto> {
    const deadlineAt = await this.getProposalDeadlineIso();
    return this.repo.getLookups(deadlineAt);
  }

  // FR-01: Archive search
  searchArchive(filter: ArchiveSearchFilter): Promise<ArchivedProjectDto[]> {
    return this.repo.searchArchive(filter);
  }

  async getArchiveById(archiveId: number, viewerUserId?: number): Promise<ArchivedProjectDto> {
    const item = await this.repo.getArchiveById(archiveId, viewerUserId);
    if (!item) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Archived project not found');
    return item;
  }

  async starArchive(
    archiveId: number,
    actor: AuthUserDto
  ): Promise<{ starCount: number; starredByMe: boolean }> {
    const existing = await this.repo.getArchiveById(archiveId);
    if (!existing) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Archived project not found');
    return this.repo.starArchive(archiveId, actor.userId, this.nowProvider());
  }

  async unstarArchive(
    archiveId: number,
    actor: AuthUserDto
  ): Promise<{ starCount: number; starredByMe: boolean }> {
    const existing = await this.repo.getArchiveById(archiveId);
    if (!existing) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Archived project not found');
    return this.repo.unstarArchive(archiveId, actor.userId);
  }

  async listArchiveComments(archiveId: number): Promise<ArchiveCommentDto[]> {
    const existing = await this.repo.getArchiveById(archiveId);
    if (!existing) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Archived project not found');
    return this.repo.listArchiveComments(archiveId);
  }

  async createArchiveComment(
    archiveId: number,
    body: string,
    actor: AuthUserDto,
    meta: { ipAddress?: string | null; requestId?: string | null } = {}
  ): Promise<ArchiveCommentDto> {
    const existing = await this.repo.getArchiveById(archiveId);
    if (!existing) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Archived project not found');

    const created = await this.repo.createArchiveComment({
      archiveId,
      userId: actor.userId,
      body: body.trim(),
      now: this.nowProvider(),
    });

    await this.auditLogger.log({
      actorId: actor.userId,
      actorRole: actor.role,
      action: 'CAPSTONE_ARCHIVE_COMMENT_CREATED',
      entityType: 'capstone_archive_comment',
      entityId: String(created.commentId),
      outcome: 'success',
      details: { archiveId },
      ipAddress: meta.ipAddress ?? null,
      requestId: meta.requestId ?? null,
    });

    return created;
  }

  async updateArchiveComment(
    commentId: number,
    body: string,
    actor: AuthUserDto,
    meta: { ipAddress?: string | null; requestId?: string | null } = {}
  ): Promise<ArchiveCommentDto> {
    const existing = await this.repo.getArchiveCommentById(commentId);
    if (!existing) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Comment not found');
    if (existing.userId !== actor.userId) {
      throw new AppError(403, ERROR_CODES.RBAC_FORBIDDEN, 'Only the comment author can edit this comment');
    }

    const updated = await this.repo.updateArchiveComment(
      commentId,
      body.trim(),
      new Date(Math.max(this.nowProvider().getTime(), Date.parse(existing.createdAt) + 1000))
    );
    if (!updated) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Comment not found');

    await this.auditLogger.log({
      actorId: actor.userId,
      actorRole: actor.role,
      action: 'CAPSTONE_ARCHIVE_COMMENT_UPDATED',
      entityType: 'capstone_archive_comment',
      entityId: String(commentId),
      outcome: 'success',
      details: { archiveId: existing.archiveId },
      ipAddress: meta.ipAddress ?? null,
      requestId: meta.requestId ?? null,
    });

    return updated;
  }

  async deleteArchiveComment(
    commentId: number,
    actor: AuthUserDto,
    meta: { ipAddress?: string | null; requestId?: string | null } = {}
  ): Promise<void> {
    const existing = await this.repo.getArchiveCommentById(commentId);
    if (!existing) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Comment not found');
    if (existing.userId !== actor.userId && actor.role !== 'admin') {
      throw new AppError(
        403,
        ERROR_CODES.RBAC_FORBIDDEN,
        'Only the comment author or an Admin can delete this comment'
      );
    }

    await this.repo.softDeleteArchiveComment(commentId, this.nowProvider());

    await this.auditLogger.log({
      actorId: actor.userId,
      actorRole: actor.role,
      action: 'CAPSTONE_ARCHIVE_COMMENT_DELETED',
      entityType: 'capstone_archive_comment',
      entityId: String(commentId),
      outcome: 'success',
      details: { archiveId: existing.archiveId, originalAuthorId: existing.userId },
      ipAddress: meta.ipAddress ?? null,
      requestId: meta.requestId ?? null,
    });
  }

  // FR-02 & FR-19: Topics
  listTopics(): Promise<CapstoneTopicDto[]> {
    return this.repo.listTopics();
  }

  createTopic(
    input: CreateTopicInput,
    facultyActor: AuthUserDto
  ): Promise<CapstoneTopicDto> {
    return this.repo.createTopic({
      facultyId: facultyActor.userId,
      title: input.title.trim(),
      description: input.description.trim(),
      requiredSkills: input.requiredSkills?.trim() || null,
      totalSlots: input.totalSlots,
      createdAt: this.nowProvider(),
    });
  }

  async updateTopic(
    topicId: number,
    input: UpdateTopicInput,
    facultyActor: AuthUserDto
  ): Promise<CapstoneTopicDto> {
    const existing = await this.repo.getTopicById(topicId);
    if (!existing) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Capstone topic not found');
    if (existing.facultyId !== facultyActor.userId) {
      throw new AppError(
        403,
        ERROR_CODES.CAPSTONE_NOT_SUPERVISOR,
        'Only the owning faculty member can modify this topic'
      );
    }
    return this.repo.updateTopic(topicId, {
      title: input.title?.trim(),
      description: input.description?.trim(),
      requiredSkills:
        input.requiredSkills === undefined ? undefined : input.requiredSkills?.trim() || null,
      totalSlots: input.totalSlots,
      status: input.status,
    });
  }

  // FR-03 & FR-04: Idea Board & Originality Check
  listIdeas(): Promise<IdeaDto[]> {
    return this.repo.listIdeas();
  }

  async runOriginalityCheck(input: OriginalityCheckInput): Promise<OriginalityMatchDto[]> {
    const archives = await this.repo.searchArchive({});
    return checkOriginality(input, archives);
  }

  async createIdea(
    input: CreateIdeaInput,
    studentActor: AuthUserDto
  ): Promise<{ idea: IdeaDto; originalityMatches: OriginalityMatchDto[] }> {
    const created = await this.repo.createIdea({
      studentId: studentActor.userId,
      title: input.title.trim(),
      description: input.description.trim(),
      keywords: input.keywords?.trim() || null,
      createdAt: this.nowProvider(),
    });
    const originalityMatches = await this.runOriginalityCheck({
      title: created.title,
      keywords: created.keywords ?? undefined,
      abstract: created.description,
    });
    return { idea: created, originalityMatches };
  }

  async addFacultyAdvice(
    ideaId: number,
    body: string,
    facultyActor: AuthUserDto
  ): Promise<IdeaCommentDto> {
    const idea = await this.repo.getIdeaById(ideaId);
    if (!idea) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Idea not found');
    return this.repo.addIdeaComment({
      ideaId,
      authorId: facultyActor.userId,
      commentType: 'faculty_advice',
      body: body.trim(),
      createdAt: this.nowProvider(),
    });
  }

  // FR-05: Teams & Proposals
  listTeamsForStudent(studentId: number): Promise<TeamDto[]> {
    return this.repo.listTeamsForStudent(studentId);
  }

  async createTeam(input: CreateTeamInput, studentActor: AuthUserDto): Promise<TeamDto> {
    const memberIds: number[] = [];
    for (const email of input.memberEmails) {
      const account = await this.accounts.findByEmail(email);
      if (!account || account.role !== 'student' || account.status !== 'active') {
        throw new AppError(
          400,
          ERROR_CODES.VALIDATION_ERROR,
          `Team member "${email}" must be an active EWU student`
        );
      }
      memberIds.push(account.userId);
    }

    return this.repo.createTeam({
      name: input.name.trim(),
      createdBy: studentActor.userId,
      memberIds,
      createdAt: this.nowProvider(),
    });
  }

  listProposalsForActor(actor: AuthUserDto): Promise<ProposalDto[]> {
    if (actor.role === 'student') return this.repo.listProposalsForStudent(actor.userId);
    if (actor.role === 'faculty') return this.repo.listProposalsForSupervisor(actor.userId);
    return this.repo.listAllProposals();
  }

  private async validateTopicAndSupervisor(
    topicId: number | null | undefined,
    supervisorId: number
  ): Promise<void> {
    const supervisor = await this.accounts.findById(supervisorId);
    if (!supervisor || supervisor.role !== 'faculty' || supervisor.status !== 'active') {
      throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Selected supervisor is not an active faculty member');
    }

    if (topicId) {
      const topic = await this.repo.getTopicById(topicId);
      if (!topic) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Selected topic not found');
      if (topic.status === 'closed') {
        throw new AppError(400, ERROR_CODES.CAPSTONE_TOPIC_CLOSED, 'Selected capstone topic is closed');
      }
      if (topic.remainingSlots <= 0) {
        throw new AppError(400, ERROR_CODES.CAPSTONE_TOPIC_FULL, 'Selected capstone topic has no remaining slots');
      }
    }
  }

  async createProposalDraft(
    input: CreateProposalDraftInput,
    studentActor: AuthUserDto
  ): Promise<ProposalDto> {
    const inTeam = await this.repo.isStudentInTeam(input.teamId, studentActor.userId);
    if (!inTeam) {
      throw new AppError(403, ERROR_CODES.CAPSTONE_NOT_TEAM_MEMBER, 'You are not a member of this team');
    }
    await this.validateTopicAndSupervisor(input.topicId, input.supervisorId);

    return this.repo.createProposalDraft({
      teamId: input.teamId,
      topicId: input.topicId ?? null,
      supervisorId: input.supervisorId,
      title: input.title.trim(),
      abstract: input.abstract.trim(),
      lastSavedAt: this.nowProvider(),
    });
  }

  async updateProposalDraft(
    proposalId: number,
    input: UpdateProposalDraftInput,
    studentActor: AuthUserDto
  ): Promise<ProposalDto> {
    const proposal = await this.repo.getProposalById(proposalId);
    if (!proposal) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Proposal not found');

    const inTeam = await this.repo.isStudentInTeam(proposal.teamId, studentActor.userId);
    if (!inTeam) {
      throw new AppError(403, ERROR_CODES.CAPSTONE_NOT_TEAM_MEMBER, 'You are not a member of this team');
    }
    if (proposal.status !== 'draft' && proposal.status !== 'revision_requested') {
      throw new AppError(
        400,
        ERROR_CODES.CAPSTONE_INVALID_STATUS,
        'Only draft or revision-requested proposals can be edited'
      );
    }

    const nextTopicId = input.topicId === undefined ? proposal.topicId : input.topicId;
    const nextSupervisorId = input.supervisorId ?? proposal.supervisorId;
    await this.validateTopicAndSupervisor(nextTopicId, nextSupervisorId);

    return this.repo.updateProposalDraft(proposalId, {
      topicId: input.topicId,
      supervisorId: input.supervisorId,
      title: input.title?.trim(),
      abstract: input.abstract?.trim(),
      lastSavedAt: this.nowProvider(),
    });
  }

  async submitProposal(
    proposalId: number,
    studentActor: AuthUserDto,
    meta: { ipAddress?: string | null; requestId?: string | null } = {}
  ): Promise<{
    proposal: ProposalDto;
    originalityMatches: OriginalityMatchDto[];
    receiptId: string;
  }> {
    const proposal = await this.repo.getProposalById(proposalId);
    if (!proposal) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Proposal not found');

    const inTeam = await this.repo.isStudentInTeam(proposal.teamId, studentActor.userId);
    if (!inTeam) {
      throw new AppError(403, ERROR_CODES.CAPSTONE_NOT_TEAM_MEMBER, 'You are not a member of this team');
    }
    if (proposal.status !== 'draft' && proposal.status !== 'revision_requested') {
      throw new AppError(
        400,
        ERROR_CODES.CAPSTONE_INVALID_STATUS,
        'Proposal has already been submitted'
      );
    }

    // Server-time deadline check (DR-06 / FR-05)
    const now = this.nowProvider();
    const deadlineIso = await this.getProposalDeadlineIso();
    const deadlineDate = new Date(deadlineIso);
    if (!Number.isNaN(deadlineDate.getTime()) && now.getTime() > deadlineDate.getTime()) {
      throw new AppError(
        400,
        ERROR_CODES.CAPSTONE_DEADLINE_PASSED,
        'Proposal submission deadline has passed (server time)'
      );
    }

    await this.validateTopicAndSupervisor(proposal.topicId, proposal.supervisorId);

    const submitted = await this.repo.submitProposal(proposalId, now);
    const originalityMatches = await this.runOriginalityCheck({
      title: submitted.title,
      abstract: submitted.abstract,
    });

    await this.auditLogger.log({
      actorId: studentActor.userId,
      actorRole: studentActor.role,
      action: 'CAPSTONE_PROPOSAL_SUBMITTED',
      entityType: 'proposal',
      entityId: String(proposalId),
      outcome: 'success',
      details: { teamId: submitted.teamId, supervisorId: submitted.supervisorId },
      ipAddress: meta.ipAddress ?? null,
      requestId: meta.requestId ?? null,
    });

    return {
      proposal: submitted,
      originalityMatches,
      receiptId: `RCPT-${submitted.proposalId}-${now.getTime()}`,
    };
  }

  // FR-19: Supervisor proposal decision
  async decideProposal(
    proposalId: number,
    input: ProposalDecisionInput,
    facultyActor: AuthUserDto,
    meta: { ipAddress?: string | null; requestId?: string | null } = {}
  ): Promise<ProposalDto> {
    const proposal = await this.repo.getProposalById(proposalId);
    if (!proposal) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Proposal not found');

    if (proposal.supervisorId !== facultyActor.userId) {
      throw new AppError(
        403,
        ERROR_CODES.CAPSTONE_NOT_SUPERVISOR,
        'Only the chosen supervisor can decide on this proposal'
      );
    }
    if (proposal.status === 'draft') {
      throw new AppError(
        400,
        ERROR_CODES.CAPSTONE_INVALID_STATUS,
        'Cannot decide on an unsubmitted draft proposal'
      );
    }

    const now = this.nowProvider();
    const updated = await this.repo.decideProposal(proposalId, {
      status: input.status,
      decisionNote: input.decisionNote?.trim() || null,
      decidedAt: now,
    });

    if (input.status === 'approved') {
      await this.repo.createDefaultMilestones(proposalId, now);
    }

    await this.auditLogger.log({
      actorId: facultyActor.userId,
      actorRole: facultyActor.role,
      action: 'CAPSTONE_PROPOSAL_DECIDED',
      entityType: 'proposal',
      entityId: String(proposalId),
      outcome: 'success',
      details: { status: input.status, decisionNote: updated.decisionNote },
      ipAddress: meta.ipAddress ?? null,
      requestId: meta.requestId ?? null,
    });

    const team = await this.repo.getTeamById(updated.teamId);
    if (team) {
      for (const member of team.members) {
        const account = await this.accounts.findById(member.studentId);
        await this.notificationService.send({
          userId: member.studentId,
          email: member.email,
          eventType: 'PROPOSAL_DECISION',
          channels: ['in_app', 'email'],
          language: account?.preferredLanguage ?? 'en',
          vars: { title: updated.title, status: updated.status },
        });
      }
    }

    return updated;
  }

  // FR-06 & FR-20: Shared Project Record authorization helper
  private async authorizeProjectAccess(
    proposalId: number,
    actor: AuthUserDto
  ): Promise<{ proposal: ProposalDto; team: TeamDto; isTeamMember: boolean; isSupervisor: boolean }> {
    const proposal = await this.repo.getProposalById(proposalId);
    if (!proposal) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Proposal not found');
    const team = await this.repo.getTeamById(proposal.teamId);
    if (!team) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Team not found');

    const isTeamMember =
      actor.role === 'student' && team.members.some((m) => m.studentId === actor.userId);
    const isSupervisor = actor.role === 'faculty' && proposal.supervisorId === actor.userId;
    const isAdmin = actor.role === 'admin';

    if (!isTeamMember && !isSupervisor && !isAdmin) {
      throw new AppError(
        403,
        ERROR_CODES.RBAC_FORBIDDEN,
        'Only the team members and assigned supervisor can access this project record'
      );
    }

    return { proposal, team, isTeamMember, isSupervisor };
  }

  async getSharedProjectRecord(
    proposalId: number,
    actor: AuthUserDto
  ): Promise<SharedProjectRecordDto> {
    const { proposal, team } = await this.authorizeProjectAccess(proposalId, actor);
    const milestones = await this.repo.listMilestonesForProposal(proposalId);
    return { proposal, team, milestones };
  }

  async uploadMilestoneFile(
    milestoneId: number,
    studentActor: AuthUserDto,
    file: { buffer: Buffer; originalname: string },
    attemptStartedAtIso?: string,
    meta: { ipAddress?: string | null; requestId?: string | null } = {}
  ): Promise<{ file: SubmissionFileDto; milestone: MilestoneDto }> {
    const milestone = await this.repo.getMilestoneById(milestoneId);
    if (!milestone) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Milestone not found');

    const { proposal, isTeamMember } = await this.authorizeProjectAccess(
      milestone.proposalId,
      studentActor
    );
    if (!isTeamMember) {
      throw new AppError(
        403,
        ERROR_CODES.CAPSTONE_NOT_TEAM_MEMBER,
        'Only team members can upload milestone files'
      );
    }
    if (proposal.status !== 'approved') {
      throw new AppError(
        400,
        ERROR_CODES.CAPSTONE_INVALID_STATUS,
        'Milestones can only be uploaded after proposal approval'
      );
    }

    // Server-time deadline with configurable retry grace window (NFR-06)
    const now = this.nowProvider();
    const dueAt = new Date(milestone.dueAt);
    if (now.getTime() > dueAt.getTime()) {
      const graceMins = await this.configService.getNumber(
        SYSTEM_CONFIG_KEYS.UPLOADS_FAILED_RETRY_GRACE_MINUTES
      );
      const attemptStarted = attemptStartedAtIso ? new Date(attemptStartedAtIso) : null;
      const validRetry =
        attemptStarted &&
        !Number.isNaN(attemptStarted.getTime()) &&
        attemptStarted.getTime() <= dueAt.getTime() &&
        now.getTime() <= dueAt.getTime() + graceMins * 60_000;

      if (!validRetry) {
        throw new AppError(
          400,
          ERROR_CODES.CAPSTONE_DEADLINE_PASSED,
          'Milestone due date has passed (server time)'
        );
      }
    }

    const maxMb = await this.configService.getNumber(SYSTEM_CONFIG_KEYS.UPLOADS_MAX_MILESTONE_MB);
    // If validation or malware scan throws, milestone remains unpenalized
    const stored = await this.fileService.validateScanAndStore({
      buffer: file.buffer,
      originalName: file.originalname,
      allowedMimeTypes: ['application/pdf', 'application/zip'],
      maxBytes: maxMb * 1024 * 1024,
    });

    const subFile = await this.repo.createSubmissionFile({
      milestoneId,
      uploadedBy: studentActor.userId,
      originalName: file.originalname.slice(0, 255),
      mimeType: stored.mimeType,
      sizeBytes: stored.sizeBytes,
      storagePath: stored.storageKey,
      scanStatus: stored.scanStatus,
      uploadedAt: now,
    });

    const updatedMilestone = await this.repo.markMilestoneSubmitted(milestoneId, now);

    await this.auditLogger.log({
      actorId: studentActor.userId,
      actorRole: studentActor.role,
      action: 'CAPSTONE_MILESTONE_UPLOADED',
      entityType: 'milestone',
      entityId: String(milestoneId),
      outcome: 'success',
      details: { fileId: subFile.fileId, mimeType: subFile.mimeType, sizeBytes: subFile.sizeBytes },
      ipAddress: meta.ipAddress ?? null,
      requestId: meta.requestId ?? null,
    });

    return { file: subFile, milestone: updatedMilestone };
  }

  async submitMilestoneDemoLink(
    milestoneId: number,
    studentActor: AuthUserDto,
    demoUrl: string
  ): Promise<MilestoneDto> {
    const milestone = await this.repo.getMilestoneById(milestoneId);
    if (!milestone) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Milestone not found');
    const { proposal, isTeamMember } = await this.authorizeProjectAccess(
      milestone.proposalId,
      studentActor
    );
    if (!isTeamMember) {
      throw new AppError(403, ERROR_CODES.CAPSTONE_NOT_TEAM_MEMBER, 'Only team members can submit');
    }
    if (proposal.status !== 'approved') {
      throw new AppError(400, ERROR_CODES.CAPSTONE_INVALID_STATUS, 'Proposal is not approved');
    }
    return this.repo.markMilestoneSubmitted(milestoneId, this.nowProvider(), demoUrl.trim());
  }

  async getMilestoneFileForDownload(
    fileId: number,
    actor: AuthUserDto
  ): Promise<{ originalName: string; mimeType: string; buffer: Buffer }> {
    const fileMeta = await this.repo.getSubmissionFileById(fileId);
    if (!fileMeta) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Submission file not found');

    await this.authorizeProjectAccess(fileMeta.proposalId, actor);
    const buffer = await this.fileStorage.get(fileMeta.storagePath);
    return {
      originalName: fileMeta.originalName,
      mimeType: fileMeta.mimeType,
      buffer,
    };
  }

  async addMilestoneFeedback(
    milestoneId: number,
    facultyActor: AuthUserDto,
    comment: string,
    meta: { ipAddress?: string | null; requestId?: string | null } = {}
  ): Promise<FeedbackDto> {
    const milestone = await this.repo.getMilestoneById(milestoneId);
    if (!milestone) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Milestone not found');

    const { proposal, team, isSupervisor } = await this.authorizeProjectAccess(
      milestone.proposalId,
      facultyActor
    );
    if (!isSupervisor) {
      throw new AppError(
        403,
        ERROR_CODES.CAPSTONE_NOT_SUPERVISOR,
        'Only the assigned supervisor can submit milestone feedback'
      );
    }

    const created = await this.repo.createFeedback({
      milestoneId,
      supervisorId: facultyActor.userId,
      comment: comment.trim(),
      createdAt: this.nowProvider(),
    });
    await this.repo.markMilestoneReviewed(milestoneId);

    await this.auditLogger.log({
      actorId: facultyActor.userId,
      actorRole: facultyActor.role,
      action: 'CAPSTONE_MILESTONE_FEEDBACK',
      entityType: 'milestone',
      entityId: String(milestoneId),
      outcome: 'success',
      details: { proposalId: proposal.proposalId, feedbackId: created.feedbackId },
      ipAddress: meta.ipAddress ?? null,
      requestId: meta.requestId ?? null,
    });

    for (const member of team.members) {
      const account = await this.accounts.findById(member.studentId);
      await this.notificationService.send({
        userId: member.studentId,
        email: member.email,
        eventType: 'SUPERVISOR_FEEDBACK',
        channels: ['in_app', 'email'],
        language: account?.preferredLanguage ?? 'en',
        vars: { milestone: milestone.title },
      });
    }

    return created;
  }

  // FR-31 & DR-03: Admin Archive (Limitations and Future Work strictly required)
  async archiveProject(
    input: ArchiveProjectInput,
    adminActor: AuthUserDto,
    meta: { ipAddress?: string | null; requestId?: string | null } = {}
  ): Promise<ArchivedProjectDto> {
    if (!input.limitations.trim() || !input.futureWork.trim()) {
      throw new AppError(
        400,
        ERROR_CODES.CAPSTONE_ARCHIVE_METADATA_REQUIRED,
        'Limitations and Future Work are required before archiving a capstone project'
      );
    }

    const created = await this.repo.createArchivedProject({
      proposalId: input.proposalId ?? null,
      title: input.title.trim(),
      abstract: input.abstract.trim(),
      supervisorId: input.supervisorId,
      domainId: input.domainId,
      projectYear: input.projectYear,
      tools: input.tools?.trim() || null,
      results: input.results?.trim() || null,
      limitations: input.limitations.trim(),
      futureWork: input.futureWork.trim(),
      reportUrl: input.reportUrl?.trim() || null,
      githubUrl: input.githubUrl?.trim() || null,
      technologyIds: input.technologyIds,
      archivedBy: adminActor.userId,
      archivedAt: this.nowProvider(),
    });

    await this.auditLogger.log({
      actorId: adminActor.userId,
      actorRole: adminActor.role,
      action: 'ADMIN_CAPSTONE_ARCHIVED',
      entityType: 'archived_project',
      entityId: String(created.archiveId),
      outcome: 'success',
      details: { title: created.title, projectYear: created.projectYear },
      ipAddress: meta.ipAddress ?? null,
      requestId: meta.requestId ?? null,
    });

    return created;
  }
}
