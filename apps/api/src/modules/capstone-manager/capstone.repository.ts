import { and, asc, desc, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm';
import type {
  ArchiveCommentDto,
  ArchivedProjectDto,
  CapstoneLookupsDto,
  CapstoneTopicDto,
  DomainDto,
  FacultySupervisorDto,
  FeedbackDto,
  IdeaCommentDto,
  IdeaDto,
  MilestoneDto,
  MilestoneStatus,
  MilestoneType,
  ProposalDto,
  ProposalStatus,
  SubmissionFileDto,
  TeamDto,
  TechnologyDto,
  TopicStatus,
} from '@iuccarp/shared';
import { schema, withTransaction, type AppDatabase } from '../data-access-layer/index.js';
import {
  SEED_ARCHIVED_PROJECTS,
  SEED_DOMAINS,
  SEED_TECHNOLOGIES,
} from './seed-fixtures.js';

export interface ArchiveSearchFilter {
  domainId?: number;
  technologyId?: number;
  supervisorId?: number;
  year?: number;
  q?: string;
  viewerUserId?: number;
}

export interface CapstoneRepository {
  getLookups(proposalDeadlineAt: string): Promise<CapstoneLookupsDto>;
  searchArchive(filter: ArchiveSearchFilter): Promise<ArchivedProjectDto[]>;
  getArchiveById(archiveId: number, viewerUserId?: number): Promise<ArchivedProjectDto | null>;
  starArchive(
    archiveId: number,
    userId: number,
    createdAt: Date
  ): Promise<{ starCount: number; starredByMe: boolean }>;
  unstarArchive(
    archiveId: number,
    userId: number
  ): Promise<{ starCount: number; starredByMe: boolean }>;
  listArchiveComments(archiveId: number): Promise<ArchiveCommentDto[]>;
  getArchiveCommentById(commentId: number): Promise<ArchiveCommentDto | null>;
  createArchiveComment(input: {
    archiveId: number;
    userId: number;
    body: string;
    now: Date;
  }): Promise<ArchiveCommentDto>;
  updateArchiveComment(
    commentId: number,
    body: string,
    now: Date
  ): Promise<ArchiveCommentDto | null>;
  softDeleteArchiveComment(commentId: number, deletedAt: Date): Promise<boolean>;
  createArchivedProject(input: {
    proposalId: number | null;
    title: string;
    abstract: string;
    supervisorId: number;
    domainId: number;
    projectYear: number;
    tools: string | null;
    results: string | null;
    limitations: string;
    futureWork: string;
    reportUrl: string | null;
    githubUrl: string | null;
    technologyIds: number[];
    archivedBy: number;
    archivedAt: Date;
  }): Promise<ArchivedProjectDto>;

  listTopics(): Promise<CapstoneTopicDto[]>;
  getTopicById(topicId: number): Promise<CapstoneTopicDto | null>;
  createTopic(input: {
    facultyId: number;
    title: string;
    description: string;
    requiredSkills: string | null;
    totalSlots: number;
    createdAt: Date;
  }): Promise<CapstoneTopicDto>;
  updateTopic(
    topicId: number,
    patch: {
      title?: string;
      description?: string;
      requiredSkills?: string | null;
      totalSlots?: number;
      status?: TopicStatus;
    }
  ): Promise<CapstoneTopicDto>;

  listIdeas(): Promise<IdeaDto[]>;
  getIdeaById(ideaId: number): Promise<IdeaDto | null>;
  createIdea(input: {
    studentId: number;
    title: string;
    description: string;
    keywords: string | null;
    createdAt: Date;
  }): Promise<IdeaDto>;
  addIdeaComment(input: {
    ideaId: number;
    authorId: number;
    commentType: 'peer' | 'faculty_advice';
    body: string;
    createdAt: Date;
  }): Promise<IdeaCommentDto>;

  listTeamsForStudent(studentId: number): Promise<TeamDto[]>;
  getTeamById(teamId: number): Promise<TeamDto | null>;
  isStudentInTeam(teamId: number, studentId: number): Promise<boolean>;
  createTeam(input: {
    name: string;
    createdBy: number;
    memberIds: number[];
    createdAt: Date;
  }): Promise<TeamDto>;

  listProposalsForStudent(studentId: number): Promise<ProposalDto[]>;
  listProposalsForSupervisor(supervisorId: number): Promise<ProposalDto[]>;
  listAllProposals(): Promise<ProposalDto[]>;
  getProposalById(proposalId: number): Promise<ProposalDto | null>;
  createProposalDraft(input: {
    teamId: number;
    topicId: number | null;
    supervisorId: number;
    title: string;
    abstract: string;
    lastSavedAt: Date;
  }): Promise<ProposalDto>;
  updateProposalDraft(
    proposalId: number,
    patch: {
      topicId?: number | null;
      supervisorId?: number;
      title?: string;
      abstract?: string;
      lastSavedAt: Date;
    }
  ): Promise<ProposalDto>;
  submitProposal(proposalId: number, submittedAt: Date): Promise<ProposalDto>;
  decideProposal(
    proposalId: number,
    input: { status: ProposalStatus; decisionNote: string | null; decidedAt: Date }
  ): Promise<ProposalDto>;

  createDefaultMilestones(proposalId: number, baseTime: Date): Promise<void>;
  listMilestonesForProposal(proposalId: number): Promise<MilestoneDto[]>;
  getMilestoneById(milestoneId: number): Promise<MilestoneDto | null>;
  markMilestoneSubmitted(milestoneId: number, submittedAt: Date, demoUrl?: string | null): Promise<MilestoneDto>;
  markMilestoneReviewed(milestoneId: number): Promise<void>;

  createSubmissionFile(input: {
    milestoneId: number;
    uploadedBy: number;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    storagePath: string;
    scanStatus: 'pending' | 'clean' | 'infected';
    uploadedAt: Date;
  }): Promise<SubmissionFileDto>;
  getSubmissionFileById(
    fileId: number
  ): Promise<(SubmissionFileDto & { storagePath: string; proposalId: number }) | null>;

  createFeedback(input: {
    milestoneId: number;
    supervisorId: number;
    comment: string;
    createdAt: Date;
  }): Promise<FeedbackDto>;
}

export class DrizzleCapstoneRepository implements CapstoneRepository {
  constructor(private readonly db: AppDatabase) {}

  async getLookups(proposalDeadlineAt: string): Promise<CapstoneLookupsDto> {
    const domains = await this.db.select().from(schema.domain).orderBy(asc(schema.domain.name));
    const technologies = await this.db
      .select()
      .from(schema.technology)
      .orderBy(asc(schema.technology.name));
    const supRows = await this.db
      .select({
        userId: schema.user.userId,
        fullName: schema.user.fullName,
        email: schema.user.email,
        designation: schema.facultyProfile.designation,
        departmentName: schema.department.name,
      })
      .from(schema.facultyProfile)
      .innerJoin(schema.user, eq(schema.facultyProfile.userId, schema.user.userId))
      .leftJoin(
        schema.department,
        eq(schema.facultyProfile.departmentId, schema.department.departmentId)
      )
      .where(eq(schema.user.status, 'active'))
      .orderBy(asc(schema.user.fullName));

    return {
      domains,
      technologies,
      supervisors: supRows.map((s) => ({
        ...s,
        departmentName: s.departmentName ?? undefined,
      })),
      proposalDeadlineAt,
    };
  }

  private async hydrateArchives(
    rows: Array<typeof schema.archivedProject.$inferSelect>,
    viewerUserId?: number
  ): Promise<ArchivedProjectDto[]> {
    if (rows.length === 0) return [];
    const archiveIds = rows.map((r) => r.archiveId);
    const domains = await this.db.select().from(schema.domain);
    const domainMap = new Map(domains.map((d) => [d.domainId, d.name]));

    const users = await this.db.select({ userId: schema.user.userId, fullName: schema.user.fullName }).from(schema.user);
    const userMap = new Map(users.map((u) => [u.userId, u.fullName]));

    const techLinks = await this.db
      .select({
        archiveId: schema.archiveTechnology.archiveId,
        technologyId: schema.technology.technologyId,
        name: schema.technology.name,
      })
      .from(schema.archiveTechnology)
      .innerJoin(
        schema.technology,
        eq(schema.archiveTechnology.technologyId, schema.technology.technologyId)
      )
      .where(inArray(schema.archiveTechnology.archiveId, archiveIds));

    const techByArchive = new Map<number, TechnologyDto[]>();
    for (const link of techLinks) {
      const list = techByArchive.get(link.archiveId) ?? [];
      list.push({ technologyId: link.technologyId, name: link.name });
      techByArchive.set(link.archiveId, list);
    }

    const starRows = await this.db
      .select({
        archiveId: schema.capstoneArchiveStar.archiveId,
        userId: schema.capstoneArchiveStar.userId,
      })
      .from(schema.capstoneArchiveStar)
      .where(inArray(schema.capstoneArchiveStar.archiveId, archiveIds));

    const starCountByArchive = new Map<number, number>();
    const starredByViewer = new Set<number>();
    for (const s of starRows) {
      starCountByArchive.set(s.archiveId, (starCountByArchive.get(s.archiveId) ?? 0) + 1);
      if (viewerUserId !== undefined && s.userId === viewerUserId) {
        starredByViewer.add(s.archiveId);
      }
    }

    const commentRows = await this.db
      .select({
        archiveId: schema.capstoneArchiveComment.archiveId,
      })
      .from(schema.capstoneArchiveComment)
      .where(
        and(
          inArray(schema.capstoneArchiveComment.archiveId, archiveIds),
          isNull(schema.capstoneArchiveComment.deletedAt)
        )
      );

    const commentCountByArchive = new Map<number, number>();
    for (const c of commentRows) {
      commentCountByArchive.set(c.archiveId, (commentCountByArchive.get(c.archiveId) ?? 0) + 1);
    }

    return rows.map((r) => ({
      archiveId: r.archiveId,
      proposalId: r.proposalId,
      title: r.title,
      abstract: r.abstract,
      supervisorId: r.supervisorId,
      supervisorName: userMap.get(r.supervisorId) ?? 'Faculty',
      domainId: r.domainId,
      domainName: domainMap.get(r.domainId) ?? 'General',
      projectYear: r.projectYear,
      tools: r.tools,
      results: r.results,
      limitations: r.limitations,
      futureWork: r.futureWork,
      reportUrl: r.reportUrl,
      githubUrl: r.githubUrl,
      technologies: techByArchive.get(r.archiveId) ?? [],
      archivedBy: r.archivedBy,
      archivedAt: r.archivedAt.toISOString(),
      starCount: starCountByArchive.get(r.archiveId) ?? 0,
      starredByMe: viewerUserId !== undefined ? starredByViewer.has(r.archiveId) : false,
      commentCount: commentCountByArchive.get(r.archiveId) ?? 0,
    }));
  }

  async searchArchive(filter: ArchiveSearchFilter): Promise<ArchivedProjectDto[]> {
    const conditions: SQL[] = [];
    if (filter.domainId) conditions.push(eq(schema.archivedProject.domainId, filter.domainId));
    if (filter.supervisorId) {
      conditions.push(eq(schema.archivedProject.supervisorId, filter.supervisorId));
    }
    if (filter.year) conditions.push(eq(schema.archivedProject.projectYear, filter.year));

    if (filter.technologyId) {
      const links = await this.db
        .select({ archiveId: schema.archiveTechnology.archiveId })
        .from(schema.archiveTechnology)
        .where(eq(schema.archiveTechnology.technologyId, filter.technologyId));
      const ids = links.map((l) => l.archiveId);
      if (ids.length === 0) return [];
      conditions.push(inArray(schema.archivedProject.archiveId, ids));
    }

    if (filter.q && filter.q.trim()) {
      const pattern = `%${filter.q.trim()}%`;
      conditions.push(
        sql`(${schema.archivedProject.title} LIKE ${pattern} OR ${schema.archivedProject.abstract} LIKE ${pattern} OR ${schema.archivedProject.tools} LIKE ${pattern})`
      );
    }

    const rows = await this.db
      .select()
      .from(schema.archivedProject)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(schema.archivedProject.projectYear), desc(schema.archivedProject.archiveId));

    return this.hydrateArchives(rows, filter.viewerUserId);
  }

  async getArchiveById(archiveId: number, viewerUserId?: number): Promise<ArchivedProjectDto | null> {
    const rows = await this.db
      .select()
      .from(schema.archivedProject)
      .where(eq(schema.archivedProject.archiveId, archiveId))
      .limit(1);
    const hydrated = await this.hydrateArchives(rows, viewerUserId);
    return hydrated[0] ?? null;
  }

  async starArchive(
    archiveId: number,
    userId: number,
    createdAt: Date
  ): Promise<{ starCount: number; starredByMe: boolean }> {
    await this.db
      .insert(schema.capstoneArchiveStar)
      .values({ archiveId, userId, createdAt })
      .onDuplicateKeyUpdate({ set: { archiveId } });

    const rows = await this.db
      .select({ userId: schema.capstoneArchiveStar.userId })
      .from(schema.capstoneArchiveStar)
      .where(eq(schema.capstoneArchiveStar.archiveId, archiveId));
    return {
      starCount: rows.length,
      starredByMe: rows.some((r) => r.userId === userId),
    };
  }

  async unstarArchive(
    archiveId: number,
    userId: number
  ): Promise<{ starCount: number; starredByMe: boolean }> {
    await this.db
      .delete(schema.capstoneArchiveStar)
      .where(
        and(
          eq(schema.capstoneArchiveStar.archiveId, archiveId),
          eq(schema.capstoneArchiveStar.userId, userId)
        )
      );

    const rows = await this.db
      .select({ userId: schema.capstoneArchiveStar.userId })
      .from(schema.capstoneArchiveStar)
      .where(eq(schema.capstoneArchiveStar.archiveId, archiveId));
    return {
      starCount: rows.length,
      starredByMe: rows.some((r) => r.userId === userId),
    };
  }

  private toArchiveCommentDto(row: {
    comment: typeof schema.capstoneArchiveComment.$inferSelect;
    authorName: string;
    authorRole: string;
  }): ArchiveCommentDto {
    const c = row.comment;
    return {
      commentId: c.commentId,
      archiveId: c.archiveId,
      userId: c.userId,
      authorName: row.authorName,
      authorRole: row.authorRole,
      body: c.body,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
      isEdited: c.updatedAt.getTime() > c.createdAt.getTime(),
    };
  }

  async listArchiveComments(archiveId: number): Promise<ArchiveCommentDto[]> {
    const rows = await this.db
      .select({
        comment: schema.capstoneArchiveComment,
        authorName: schema.user.fullName,
        authorRole: schema.user.role,
      })
      .from(schema.capstoneArchiveComment)
      .innerJoin(schema.user, eq(schema.capstoneArchiveComment.userId, schema.user.userId))
      .where(
        and(
          eq(schema.capstoneArchiveComment.archiveId, archiveId),
          isNull(schema.capstoneArchiveComment.deletedAt)
        )
      )
      .orderBy(asc(schema.capstoneArchiveComment.createdAt), asc(schema.capstoneArchiveComment.commentId));

    return rows.map((r) => this.toArchiveCommentDto(r));
  }

  async getArchiveCommentById(commentId: number): Promise<ArchiveCommentDto | null> {
    const rows = await this.db
      .select({
        comment: schema.capstoneArchiveComment,
        authorName: schema.user.fullName,
        authorRole: schema.user.role,
      })
      .from(schema.capstoneArchiveComment)
      .innerJoin(schema.user, eq(schema.capstoneArchiveComment.userId, schema.user.userId))
      .where(
        and(
          eq(schema.capstoneArchiveComment.commentId, commentId),
          isNull(schema.capstoneArchiveComment.deletedAt)
        )
      )
      .limit(1);
    return rows[0] ? this.toArchiveCommentDto(rows[0]) : null;
  }

  async createArchiveComment(input: {
    archiveId: number;
    userId: number;
    body: string;
    now: Date;
  }): Promise<ArchiveCommentDto> {
    const [res] = await this.db.insert(schema.capstoneArchiveComment).values({
      archiveId: input.archiveId,
      userId: input.userId,
      body: input.body,
      createdAt: input.now,
      updatedAt: input.now,
      deletedAt: null,
    });
    const created = await this.getArchiveCommentById(res.insertId);
    if (!created) throw new Error('Failed to load created archive comment');
    return created;
  }

  async updateArchiveComment(
    commentId: number,
    body: string,
    now: Date
  ): Promise<ArchiveCommentDto | null> {
    await this.db
      .update(schema.capstoneArchiveComment)
      .set({ body, updatedAt: now })
      .where(
        and(
          eq(schema.capstoneArchiveComment.commentId, commentId),
          isNull(schema.capstoneArchiveComment.deletedAt)
        )
      );
    return this.getArchiveCommentById(commentId);
  }

  async softDeleteArchiveComment(commentId: number, deletedAt: Date): Promise<boolean> {
    const [res] = await this.db
      .update(schema.capstoneArchiveComment)
      .set({ deletedAt })
      .where(
        and(
          eq(schema.capstoneArchiveComment.commentId, commentId),
          isNull(schema.capstoneArchiveComment.deletedAt)
        )
      );
    return res.affectedRows > 0;
  }

  async createArchivedProject(input: {
    proposalId: number | null;
    title: string;
    abstract: string;
    supervisorId: number;
    domainId: number;
    projectYear: number;
    tools: string | null;
    results: string | null;
    limitations: string;
    futureWork: string;
    reportUrl: string | null;
    githubUrl: string | null;
    technologyIds: number[];
    archivedBy: number;
    archivedAt: Date;
  }): Promise<ArchivedProjectDto> {
    const archiveId = await withTransaction(this.db, async (tx) => {
      const [res] = await tx.insert(schema.archivedProject).values({
        proposalId: input.proposalId,
        title: input.title,
        abstract: input.abstract,
        supervisorId: input.supervisorId,
        domainId: input.domainId,
        projectYear: input.projectYear,
        tools: input.tools,
        results: input.results,
        limitations: input.limitations,
        futureWork: input.futureWork,
        reportUrl: input.reportUrl,
        githubUrl: input.githubUrl,
        archivedBy: input.archivedBy,
        archivedAt: input.archivedAt,
      });

      for (const techId of [...new Set(input.technologyIds)]) {
        await tx
          .insert(schema.archiveTechnology)
          .values({ archiveId: res.insertId, technologyId: techId });
      }
      return res.insertId;
    });

    const created = await this.getArchiveById(archiveId);
    if (!created) throw new Error('Failed to load created archived_project');
    return created;
  }

  async listTopics(): Promise<CapstoneTopicDto[]> {
    const rows = await this.db
      .select({
        topic: schema.capstoneTopic,
        facultyName: schema.user.fullName,
      })
      .from(schema.capstoneTopic)
      .innerJoin(schema.user, eq(schema.capstoneTopic.facultyId, schema.user.userId))
      .orderBy(desc(schema.capstoneTopic.topicId));

    const approvedCounts = await this.db
      .select({
        topicId: schema.proposal.topicId,
        count: sql<number>`count(*)`,
      })
      .from(schema.proposal)
      .where(eq(schema.proposal.status, 'approved'))
      .groupBy(schema.proposal.topicId);

    const countMap = new Map<number, number>();
    for (const c of approvedCounts) {
      if (c.topicId !== null) countMap.set(c.topicId, Number(c.count));
    }

    return rows.map((r) => {
      const used = countMap.get(r.topic.topicId) ?? 0;
      const remaining = Math.max(0, r.topic.totalSlots - used);
      return {
        topicId: r.topic.topicId,
        facultyId: r.topic.facultyId,
        facultyName: r.facultyName,
        title: r.topic.title,
        description: r.topic.description,
        requiredSkills: r.topic.requiredSkills,
        totalSlots: r.topic.totalSlots,
        remainingSlots: r.topic.status === 'closed' ? 0 : remaining,
        status: r.topic.status,
        createdAt: r.topic.createdAt.toISOString(),
      };
    });
  }

  async getTopicById(topicId: number): Promise<CapstoneTopicDto | null> {
    const all = await this.listTopics();
    return all.find((t) => t.topicId === topicId) ?? null;
  }

  async createTopic(input: {
    facultyId: number;
    title: string;
    description: string;
    requiredSkills: string | null;
    totalSlots: number;
    createdAt: Date;
  }): Promise<CapstoneTopicDto> {
    const [res] = await this.db.insert(schema.capstoneTopic).values({
      ...input,
      status: 'open',
    });
    const created = await this.getTopicById(res.insertId);
    if (!created) throw new Error('Failed to load created capstone_topic');
    return created;
  }

  async updateTopic(
    topicId: number,
    patch: {
      title?: string;
      description?: string;
      requiredSkills?: string | null;
      totalSlots?: number;
      status?: TopicStatus;
    }
  ): Promise<CapstoneTopicDto> {
    await this.db
      .update(schema.capstoneTopic)
      .set(patch)
      .where(eq(schema.capstoneTopic.topicId, topicId));
    const updated = await this.getTopicById(topicId);
    if (!updated) throw new Error('Topic not found after update');
    return updated;
  }

  async listIdeas(): Promise<IdeaDto[]> {
    const ideaRows = await this.db
      .select({
        idea: schema.idea,
        studentName: schema.user.fullName,
      })
      .from(schema.idea)
      .innerJoin(schema.user, eq(schema.idea.studentId, schema.user.userId))
      .orderBy(desc(schema.idea.ideaId));

    const commentRows = await this.db
      .select({
        comment: schema.ideaComment,
        authorName: schema.user.fullName,
        authorRole: schema.user.role,
      })
      .from(schema.ideaComment)
      .innerJoin(schema.user, eq(schema.ideaComment.authorId, schema.user.userId))
      .orderBy(asc(schema.ideaComment.commentId));

    const commentsByIdea = new Map<number, IdeaCommentDto[]>();
    for (const c of commentRows) {
      const list = commentsByIdea.get(c.comment.ideaId) ?? [];
      list.push({
        commentId: c.comment.commentId,
        ideaId: c.comment.ideaId,
        authorId: c.comment.authorId,
        authorName: c.authorName,
        authorRole: c.authorRole,
        commentType: c.comment.commentType,
        body: c.comment.body,
        createdAt: c.comment.createdAt.toISOString(),
      });
      commentsByIdea.set(c.comment.ideaId, list);
    }

    return ideaRows.map((r) => ({
      ideaId: r.idea.ideaId,
      studentId: r.idea.studentId,
      studentName: r.studentName,
      title: r.idea.title,
      description: r.idea.description,
      keywords: r.idea.keywords,
      status: r.idea.status,
      createdAt: r.idea.createdAt.toISOString(),
      comments: commentsByIdea.get(r.idea.ideaId) ?? [],
    }));
  }

  async getIdeaById(ideaId: number): Promise<IdeaDto | null> {
    const all = await this.listIdeas();
    return all.find((i) => i.ideaId === ideaId) ?? null;
  }

  async createIdea(input: {
    studentId: number;
    title: string;
    description: string;
    keywords: string | null;
    createdAt: Date;
  }): Promise<IdeaDto> {
    const [res] = await this.db.insert(schema.idea).values({
      ...input,
      status: 'open',
    });
    const created = await this.getIdeaById(res.insertId);
    if (!created) throw new Error('Failed to load created idea');
    return created;
  }

  async addIdeaComment(input: {
    ideaId: number;
    authorId: number;
    commentType: 'peer' | 'faculty_advice';
    body: string;
    createdAt: Date;
  }): Promise<IdeaCommentDto> {
    const [res] = await this.db.insert(schema.ideaComment).values(input);
    const [row] = await this.db
      .select({
        comment: schema.ideaComment,
        authorName: schema.user.fullName,
        authorRole: schema.user.role,
      })
      .from(schema.ideaComment)
      .innerJoin(schema.user, eq(schema.ideaComment.authorId, schema.user.userId))
      .where(eq(schema.ideaComment.commentId, res.insertId))
      .limit(1);
    if (!row) throw new Error('Failed to load created idea_comment');
    return {
      commentId: row.comment.commentId,
      ideaId: row.comment.ideaId,
      authorId: row.comment.authorId,
      authorName: row.authorName,
      authorRole: row.authorRole,
      commentType: row.comment.commentType,
      body: row.comment.body,
      createdAt: row.comment.createdAt.toISOString(),
    };
  }

  async getTeamById(teamId: number): Promise<TeamDto | null> {
    const [t] = await this.db
      .select()
      .from(schema.team)
      .where(eq(schema.team.teamId, teamId))
      .limit(1);
    if (!t) return null;

    const members = await this.db
      .select({
        studentId: schema.teamMember.studentId,
        fullName: schema.user.fullName,
        email: schema.user.email,
        universityId: schema.user.universityId,
        joinedAt: schema.teamMember.joinedAt,
      })
      .from(schema.teamMember)
      .innerJoin(schema.user, eq(schema.teamMember.studentId, schema.user.userId))
      .where(eq(schema.teamMember.teamId, teamId));

    return {
      teamId: t.teamId,
      name: t.name,
      createdBy: t.createdBy,
      createdAt: t.createdAt.toISOString(),
      members: members.map((m) => ({
        studentId: m.studentId,
        fullName: m.fullName,
        email: m.email,
        universityId: m.universityId,
        joinedAt: m.joinedAt.toISOString(),
      })),
    };
  }

  async listTeamsForStudent(studentId: number): Promise<TeamDto[]> {
    const memberships = await this.db
      .select({ teamId: schema.teamMember.teamId })
      .from(schema.teamMember)
      .where(eq(schema.teamMember.studentId, studentId));

    const teams: TeamDto[] = [];
    for (const m of memberships) {
      const team = await this.getTeamById(m.teamId);
      if (team) teams.push(team);
    }
    return teams;
  }

  async isStudentInTeam(teamId: number, studentId: number): Promise<boolean> {
    const rows = await this.db
      .select({ teamId: schema.teamMember.teamId })
      .from(schema.teamMember)
      .where(and(eq(schema.teamMember.teamId, teamId), eq(schema.teamMember.studentId, studentId)))
      .limit(1);
    return rows.length > 0;
  }

  async createTeam(input: {
    name: string;
    createdBy: number;
    memberIds: number[];
    createdAt: Date;
  }): Promise<TeamDto> {
    const teamId = await withTransaction(this.db, async (tx) => {
      const [res] = await tx.insert(schema.team).values({
        name: input.name,
        createdBy: input.createdBy,
        createdAt: input.createdAt,
      });
      const uniqueMembers = [...new Set([input.createdBy, ...input.memberIds])];
      for (const studentId of uniqueMembers) {
        await tx.insert(schema.teamMember).values({
          teamId: res.insertId,
          studentId,
          joinedAt: input.createdAt,
        });
      }
      return res.insertId;
    });
    const created = await this.getTeamById(teamId);
    if (!created) throw new Error('Failed to load created team');
    return created;
  }

  private async hydrateProposals(
    rows: Array<typeof schema.proposal.$inferSelect>
  ): Promise<ProposalDto[]> {
    if (rows.length === 0) return [];
    const teams = await this.db.select().from(schema.team);
    const teamMap = new Map(teams.map((t) => [t.teamId, t.name]));
    const topics = await this.db.select().from(schema.capstoneTopic);
    const topicMap = new Map(topics.map((t) => [t.topicId, t.title]));
    const users = await this.db
      .select({ userId: schema.user.userId, fullName: schema.user.fullName })
      .from(schema.user);
    const userMap = new Map(users.map((u) => [u.userId, u.fullName]));

    return rows.map((p) => ({
      proposalId: p.proposalId,
      teamId: p.teamId,
      teamName: teamMap.get(p.teamId) ?? 'Team',
      topicId: p.topicId,
      topicTitle: p.topicId ? (topicMap.get(p.topicId) ?? null) : null,
      supervisorId: p.supervisorId,
      supervisorName: userMap.get(p.supervisorId) ?? 'Supervisor',
      title: p.title,
      abstract: p.abstract,
      status: p.status,
      lastSavedAt: p.lastSavedAt.toISOString(),
      submittedAt: p.submittedAt ? p.submittedAt.toISOString() : null,
      decidedAt: p.decidedAt ? p.decidedAt.toISOString() : null,
      decisionNote: p.decisionNote,
    }));
  }

  async listProposalsForStudent(studentId: number): Promise<ProposalDto[]> {
    const memberships = await this.db
      .select({ teamId: schema.teamMember.teamId })
      .from(schema.teamMember)
      .where(eq(schema.teamMember.studentId, studentId));
    const teamIds = memberships.map((m) => m.teamId);
    if (teamIds.length === 0) return [];

    const rows = await this.db
      .select()
      .from(schema.proposal)
      .where(inArray(schema.proposal.teamId, teamIds))
      .orderBy(desc(schema.proposal.proposalId));
    return this.hydrateProposals(rows);
  }

  async listProposalsForSupervisor(supervisorId: number): Promise<ProposalDto[]> {
    const rows = await this.db
      .select()
      .from(schema.proposal)
      .where(eq(schema.proposal.supervisorId, supervisorId))
      .orderBy(desc(schema.proposal.proposalId));
    return this.hydrateProposals(rows);
  }

  async listAllProposals(): Promise<ProposalDto[]> {
    const rows = await this.db
      .select()
      .from(schema.proposal)
      .orderBy(desc(schema.proposal.proposalId));
    return this.hydrateProposals(rows);
  }

  async getProposalById(proposalId: number): Promise<ProposalDto | null> {
    const rows = await this.db
      .select()
      .from(schema.proposal)
      .where(eq(schema.proposal.proposalId, proposalId))
      .limit(1);
    const hydrated = await this.hydrateProposals(rows);
    return hydrated[0] ?? null;
  }

  async createProposalDraft(input: {
    teamId: number;
    topicId: number | null;
    supervisorId: number;
    title: string;
    abstract: string;
    lastSavedAt: Date;
  }): Promise<ProposalDto> {
    const [res] = await this.db.insert(schema.proposal).values({
      ...input,
      status: 'draft',
      submittedAt: null,
      decidedAt: null,
      decisionNote: null,
    });
    const created = await this.getProposalById(res.insertId);
    if (!created) throw new Error('Failed to load created proposal');
    return created;
  }

  async updateProposalDraft(
    proposalId: number,
    patch: {
      topicId?: number | null;
      supervisorId?: number;
      title?: string;
      abstract?: string;
      lastSavedAt: Date;
    }
  ): Promise<ProposalDto> {
    await this.db
      .update(schema.proposal)
      .set(patch)
      .where(eq(schema.proposal.proposalId, proposalId));
    const updated = await this.getProposalById(proposalId);
    if (!updated) throw new Error('Proposal not found');
    return updated;
  }

  async submitProposal(proposalId: number, submittedAt: Date): Promise<ProposalDto> {
    await this.db
      .update(schema.proposal)
      .set({ status: 'submitted', submittedAt, lastSavedAt: submittedAt })
      .where(eq(schema.proposal.proposalId, proposalId));
    const updated = await this.getProposalById(proposalId);
    if (!updated) throw new Error('Proposal not found');
    return updated;
  }

  async decideProposal(
    proposalId: number,
    input: { status: ProposalStatus; decisionNote: string | null; decidedAt: Date }
  ): Promise<ProposalDto> {
    await this.db
      .update(schema.proposal)
      .set({
        status: input.status,
        decisionNote: input.decisionNote,
        decidedAt: input.decidedAt,
      })
      .where(eq(schema.proposal.proposalId, proposalId));
    const updated = await this.getProposalById(proposalId);
    if (!updated) throw new Error('Proposal not found');
    return updated;
  }

  async createDefaultMilestones(proposalId: number, baseTime: Date): Promise<void> {
    const existing = await this.db
      .select({ milestoneId: schema.milestone.milestoneId })
      .from(schema.milestone)
      .where(eq(schema.milestone.proposalId, proposalId))
      .limit(1);
    if (existing.length > 0) return;

    const defs: Array<{ type: MilestoneType; title: string; days: number }> = [
      { type: 'proposal_doc', title: 'Formal Proposal Document (PDF)', days: 14 },
      { type: 'progress_report', title: 'Mid-Term Progress Report', days: 45 },
      { type: 'final_report', title: 'Final Capstone Report & Code ZIP', days: 90 },
      { type: 'demo_link', title: 'Live Preview & Repository Link', days: 95 },
    ];
    for (const d of defs) {
      await this.db.insert(schema.milestone).values({
        proposalId,
        milestoneType: d.type,
        title: d.title,
        dueAt: new Date(baseTime.getTime() + d.days * 86_400_000),
        submittedAt: null,
        status: 'pending',
        demoUrl: null,
      });
    }
  }

  private async hydrateMilestones(
    rows: Array<typeof schema.milestone.$inferSelect>
  ): Promise<MilestoneDto[]> {
    if (rows.length === 0) return [];
    const milestoneIds = rows.map((m) => m.milestoneId);
    const users = await this.db
      .select({ userId: schema.user.userId, fullName: schema.user.fullName })
      .from(schema.user);
    const userMap = new Map(users.map((u) => [u.userId, u.fullName]));

    const fileRows = await this.db
      .select()
      .from(schema.submissionFile)
      .where(inArray(schema.submissionFile.milestoneId, milestoneIds))
      .orderBy(desc(schema.submissionFile.fileId));

    const filesByMilestone = new Map<number, SubmissionFileDto[]>();
    for (const f of fileRows) {
      const list = filesByMilestone.get(f.milestoneId) ?? [];
      list.push({
        fileId: f.fileId,
        milestoneId: f.milestoneId,
        uploadedBy: f.uploadedBy,
        uploadedByName: userMap.get(f.uploadedBy) ?? 'Student',
        originalName: f.originalName,
        mimeType: f.mimeType,
        sizeBytes: f.sizeBytes,
        scanStatus: f.scanStatus,
        uploadedAt: f.uploadedAt.toISOString(),
      });
      filesByMilestone.set(f.milestoneId, list);
    }

    const fbRows = await this.db
      .select()
      .from(schema.feedback)
      .where(inArray(schema.feedback.milestoneId, milestoneIds))
      .orderBy(desc(schema.feedback.feedbackId));

    const fbByMilestone = new Map<number, FeedbackDto[]>();
    for (const fb of fbRows) {
      const list = fbByMilestone.get(fb.milestoneId) ?? [];
      list.push({
        feedbackId: fb.feedbackId,
        milestoneId: fb.milestoneId,
        supervisorId: fb.supervisorId,
        supervisorName: userMap.get(fb.supervisorId) ?? 'Supervisor',
        comment: fb.comment,
        createdAt: fb.createdAt.toISOString(),
      });
      fbByMilestone.set(fb.milestoneId, list);
    }

    return rows.map((m) => ({
      milestoneId: m.milestoneId,
      proposalId: m.proposalId,
      milestoneType: m.milestoneType,
      title: m.title,
      dueAt: m.dueAt.toISOString(),
      submittedAt: m.submittedAt ? m.submittedAt.toISOString() : null,
      status: m.status,
      demoUrl: m.demoUrl,
      files: filesByMilestone.get(m.milestoneId) ?? [],
      feedbacks: fbByMilestone.get(m.milestoneId) ?? [],
    }));
  }

  async listMilestonesForProposal(proposalId: number): Promise<MilestoneDto[]> {
    const rows = await this.db
      .select()
      .from(schema.milestone)
      .where(eq(schema.milestone.proposalId, proposalId))
      .orderBy(asc(schema.milestone.milestoneId));
    return this.hydrateMilestones(rows);
  }

  async getMilestoneById(milestoneId: number): Promise<MilestoneDto | null> {
    const rows = await this.db
      .select()
      .from(schema.milestone)
      .where(eq(schema.milestone.milestoneId, milestoneId))
      .limit(1);
    const hydrated = await this.hydrateMilestones(rows);
    return hydrated[0] ?? null;
  }

  async markMilestoneSubmitted(
    milestoneId: number,
    submittedAt: Date,
    demoUrl?: string | null
  ): Promise<MilestoneDto> {
    const patch: Partial<typeof schema.milestone.$inferInsert> = {
      submittedAt,
      status: 'submitted',
    };
    if (demoUrl !== undefined) patch.demoUrl = demoUrl;
    await this.db
      .update(schema.milestone)
      .set(patch)
      .where(eq(schema.milestone.milestoneId, milestoneId));
    const updated = await this.getMilestoneById(milestoneId);
    if (!updated) throw new Error('Milestone not found');
    return updated;
  }

  async markMilestoneReviewed(milestoneId: number): Promise<void> {
    await this.db
      .update(schema.milestone)
      .set({ status: 'reviewed' })
      .where(eq(schema.milestone.milestoneId, milestoneId));
  }

  async createSubmissionFile(input: {
    milestoneId: number;
    uploadedBy: number;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    storagePath: string;
    scanStatus: 'pending' | 'clean' | 'infected';
    uploadedAt: Date;
  }): Promise<SubmissionFileDto> {
    const [res] = await this.db.insert(schema.submissionFile).values(input);
    const [u] = await this.db
      .select({ fullName: schema.user.fullName })
      .from(schema.user)
      .where(eq(schema.user.userId, input.uploadedBy))
      .limit(1);

    return {
      fileId: res.insertId,
      milestoneId: input.milestoneId,
      uploadedBy: input.uploadedBy,
      uploadedByName: u?.fullName ?? 'Student',
      originalName: input.originalName,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      scanStatus: input.scanStatus,
      uploadedAt: input.uploadedAt.toISOString(),
    };
  }

  async getSubmissionFileById(
    fileId: number
  ): Promise<(SubmissionFileDto & { storagePath: string; proposalId: number }) | null> {
    const rows = await this.db
      .select({
        file: schema.submissionFile,
        uploadedByName: schema.user.fullName,
        proposalId: schema.milestone.proposalId,
      })
      .from(schema.submissionFile)
      .innerJoin(schema.user, eq(schema.submissionFile.uploadedBy, schema.user.userId))
      .innerJoin(schema.milestone, eq(schema.submissionFile.milestoneId, schema.milestone.milestoneId))
      .where(eq(schema.submissionFile.fileId, fileId))
      .limit(1);

    const row = rows[0];
    if (!row) return null;
    return {
      fileId: row.file.fileId,
      milestoneId: row.file.milestoneId,
      uploadedBy: row.file.uploadedBy,
      uploadedByName: row.uploadedByName,
      originalName: row.file.originalName,
      mimeType: row.file.mimeType,
      sizeBytes: row.file.sizeBytes,
      scanStatus: row.file.scanStatus,
      uploadedAt: row.file.uploadedAt.toISOString(),
      storagePath: row.file.storagePath,
      proposalId: row.proposalId,
    };
  }

  async createFeedback(input: {
    milestoneId: number;
    supervisorId: number;
    comment: string;
    createdAt: Date;
  }): Promise<FeedbackDto> {
    const [res] = await this.db.insert(schema.feedback).values(input);
    const [u] = await this.db
      .select({ fullName: schema.user.fullName })
      .from(schema.user)
      .where(eq(schema.user.userId, input.supervisorId))
      .limit(1);

    return {
      feedbackId: res.insertId,
      milestoneId: input.milestoneId,
      supervisorId: input.supervisorId,
      supervisorName: u?.fullName ?? 'Supervisor',
      comment: input.comment,
      createdAt: input.createdAt.toISOString(),
    };
  }
}

/**
 * In-memory implementation for fast deterministic Vitest runs.
 * Preloaded with the same 15 archived capstone projects & lookups.
 */
export class InMemoryCapstoneRepository implements CapstoneRepository {
  private readonly domains: DomainDto[] = SEED_DOMAINS.map((name, idx) => ({
    domainId: idx + 1,
    name,
  }));
  private readonly technologies: TechnologyDto[] = SEED_TECHNOLOGIES.map((name, idx) => ({
    technologyId: idx + 1,
    name,
  }));
  private readonly supervisors: FacultySupervisorDto[];
  private readonly userNames: Map<number, { fullName: string; email: string; universityId: string | null; role: string }>;

  private readonly archives: ArchivedProjectDto[] = [];
  private readonly topics: Array<{
    topicId: number;
    facultyId: number;
    title: string;
    description: string;
    requiredSkills: string | null;
    totalSlots: number;
    status: TopicStatus;
    createdAt: string;
  }> = [];
  private readonly ideas: IdeaDto[] = [];
  private readonly teams: TeamDto[] = [];
  private readonly proposals: ProposalDto[] = [];
  private readonly milestones: MilestoneDto[] = [];
  private readonly files: Array<SubmissionFileDto & { storagePath: string; proposalId: number }> = [];
  private readonly archiveStars = new Map<number, Set<number>>();
  private readonly archiveComments: Array<ArchiveCommentDto & { deletedAt: string | null }> = [];

  private nextArchiveId = 1;
  private nextArchiveCommentId = 1;
  private nextTopicId = 1;
  private nextIdeaId = 1;
  private nextCommentId = 1;
  private nextTeamId = 1;
  private nextProposalId = 1;
  private nextMilestoneId = 1;
  private nextFileId = 1;
  private nextFeedbackId = 1;

  constructor(deps: {
    supervisors: FacultySupervisorDto[];
    userNames: Map<number, { fullName: string; email: string; universityId: string | null; role: string }>;
    now?: Date;
  }) {
    this.supervisors = deps.supervisors;
    this.userNames = deps.userNames;
    const nowIso = (deps.now ?? new Date('2026-12-07T10:00:00.000Z')).toISOString();

    const domainByName = new Map(this.domains.map((d) => [d.name, d]));
    const techByName = new Map(this.technologies.map((t) => [t.name, t]));
    const supByEmail = new Map(this.supervisors.map((s) => [s.email, s]));
    const fallbackSup = this.supervisors[0] ?? {
      userId: 2,
      fullName: 'Dr. Mahmudul Hasan',
      email: 'mahmudul.hasan@ewubd.edu',
      designation: 'Assistant Professor',
    };

    for (const item of SEED_ARCHIVED_PROJECTS) {
      const dom = domainByName.get(item.domainName) ?? this.domains[0]!;
      const sup = supByEmail.get(item.supervisorEmail) ?? fallbackSup;
      const techs = item.technologies
        .map((n) => techByName.get(n))
        .filter((t): t is TechnologyDto => Boolean(t));

      this.archives.push({
        archiveId: this.nextArchiveId++,
        proposalId: null,
        title: item.title,
        abstract: item.abstract,
        supervisorId: sup.userId,
        supervisorName: sup.fullName,
        domainId: dom.domainId,
        domainName: dom.name,
        projectYear: item.projectYear,
        tools: item.tools,
        results: item.results,
        limitations: item.limitations,
        futureWork: item.futureWork,
        reportUrl: item.reportUrl,
        githubUrl: item.githubUrl,
        technologies: techs,
        archivedBy: 7,
        archivedAt: nowIso,
      });
    }

    // Seed sample topics (1 open with 2 slots, 1 closed)
    this.topics.push(
      {
        topicId: this.nextTopicId++,
        facultyId: fallbackSup.userId,
        title: 'Smart Campus Energy Telemetry',
        description: 'Monitor classroom energy anomalies with IoT sensors.',
        requiredSkills: 'TypeScript, Node.js, MySQL',
        totalSlots: 2,
        status: 'open',
        createdAt: nowIso,
      },
      {
        topicId: this.nextTopicId++,
        facultyId: fallbackSup.userId,
        title: 'Closed Legacy Networking Topic',
        description: 'Already closed cohort topic.',
        requiredSkills: 'Python',
        totalSlots: 1,
        status: 'closed',
        createdAt: nowIso,
      }
    );
  }

  async getLookups(proposalDeadlineAt: string): Promise<CapstoneLookupsDto> {
    return {
      domains: [...this.domains],
      technologies: [...this.technologies],
      supervisors: [...this.supervisors],
      proposalDeadlineAt,
    };
  }

  private enrichInMemArchive(a: ArchivedProjectDto, viewerUserId?: number): ArchivedProjectDto {
    const stars = this.archiveStars.get(a.archiveId);
    const commentCount = this.archiveComments.filter(
      (c) => c.archiveId === a.archiveId && c.deletedAt === null
    ).length;
    return {
      ...a,
      starCount: stars?.size ?? 0,
      starredByMe: viewerUserId !== undefined ? Boolean(stars?.has(viewerUserId)) : false,
      commentCount,
    };
  }

  async searchArchive(filter: ArchiveSearchFilter): Promise<ArchivedProjectDto[]> {
    return this.archives
      .filter((a) => {
        if (filter.domainId && a.domainId !== filter.domainId) return false;
        if (filter.supervisorId && a.supervisorId !== filter.supervisorId) return false;
        if (filter.year && a.projectYear !== filter.year) return false;
        if (
          filter.technologyId &&
          !a.technologies.some((t) => t.technologyId === filter.technologyId)
        ) {
          return false;
        }
        if (filter.q && filter.q.trim()) {
          const q = filter.q.trim().toLowerCase();
          const hay = `${a.title} ${a.abstract} ${a.tools ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.projectYear - a.projectYear || b.archiveId - a.archiveId)
      .map((a) => this.enrichInMemArchive(a, filter.viewerUserId));
  }

  async getArchiveById(archiveId: number, viewerUserId?: number): Promise<ArchivedProjectDto | null> {
    const found = this.archives.find((a) => a.archiveId === archiveId);
    return found ? this.enrichInMemArchive(found, viewerUserId) : null;
  }

  async starArchive(
    archiveId: number,
    userId: number,
    _createdAt: Date
  ): Promise<{ starCount: number; starredByMe: boolean }> {
    const set = this.archiveStars.get(archiveId) ?? new Set<number>();
    set.add(userId);
    this.archiveStars.set(archiveId, set);
    return { starCount: set.size, starredByMe: true };
  }

  async unstarArchive(
    archiveId: number,
    userId: number
  ): Promise<{ starCount: number; starredByMe: boolean }> {
    const set = this.archiveStars.get(archiveId);
    set?.delete(userId);
    return { starCount: set?.size ?? 0, starredByMe: false };
  }

  async listArchiveComments(archiveId: number): Promise<ArchiveCommentDto[]> {
    return this.archiveComments
      .filter((c) => c.archiveId === archiveId && c.deletedAt === null)
      .map(({ deletedAt: _d, ...rest }) => rest);
  }

  async getArchiveCommentById(commentId: number): Promise<ArchiveCommentDto | null> {
    const found = this.archiveComments.find(
      (c) => c.commentId === commentId && c.deletedAt === null
    );
    if (!found) return null;
    const { deletedAt: _d, ...rest } = found;
    return rest;
  }

  async createArchiveComment(input: {
    archiveId: number;
    userId: number;
    body: string;
    now: Date;
  }): Promise<ArchiveCommentDto> {
    const author = this.userNames.get(input.userId);
    const iso = input.now.toISOString();
    const record: ArchiveCommentDto & { deletedAt: string | null } = {
      commentId: this.nextArchiveCommentId++,
      archiveId: input.archiveId,
      userId: input.userId,
      authorName: author?.fullName ?? 'Member',
      authorRole: author?.role ?? 'student',
      body: input.body,
      createdAt: iso,
      updatedAt: iso,
      isEdited: false,
      deletedAt: null,
    };
    this.archiveComments.push(record);
    const { deletedAt: _d, ...dto } = record;
    return dto;
  }

  async updateArchiveComment(
    commentId: number,
    body: string,
    now: Date
  ): Promise<ArchiveCommentDto | null> {
    const found = this.archiveComments.find(
      (c) => c.commentId === commentId && c.deletedAt === null
    );
    if (!found) return null;
    found.body = body;
    found.updatedAt = now.toISOString();
    found.isEdited = true;
    const { deletedAt: _d, ...dto } = found;
    return dto;
  }

  async softDeleteArchiveComment(commentId: number, deletedAt: Date): Promise<boolean> {
    const found = this.archiveComments.find(
      (c) => c.commentId === commentId && c.deletedAt === null
    );
    if (!found) return false;
    found.deletedAt = deletedAt.toISOString();
    return true;
  }

  async createArchivedProject(input: {
    proposalId: number | null;
    title: string;
    abstract: string;
    supervisorId: number;
    domainId: number;
    projectYear: number;
    tools: string | null;
    results: string | null;
    limitations: string;
    futureWork: string;
    reportUrl: string | null;
    githubUrl: string | null;
    technologyIds: number[];
    archivedBy: number;
    archivedAt: Date;
  }): Promise<ArchivedProjectDto> {
    const dom = this.domains.find((d) => d.domainId === input.domainId) ?? this.domains[0]!;
    const supName = this.userNames.get(input.supervisorId)?.fullName ?? 'Faculty';
    const techs = this.technologies.filter((t) => input.technologyIds.includes(t.technologyId));
    const item: ArchivedProjectDto = {
      archiveId: this.nextArchiveId++,
      proposalId: input.proposalId,
      title: input.title,
      abstract: input.abstract,
      supervisorId: input.supervisorId,
      supervisorName: supName,
      domainId: input.domainId,
      domainName: dom.name,
      projectYear: input.projectYear,
      tools: input.tools,
      results: input.results,
      limitations: input.limitations,
      futureWork: input.futureWork,
      reportUrl: input.reportUrl,
      githubUrl: input.githubUrl,
      technologies: techs,
      archivedBy: input.archivedBy,
      archivedAt: input.archivedAt.toISOString(),
    };
    this.archives.push(item);
    return item;
  }

  async listTopics(): Promise<CapstoneTopicDto[]> {
    return [...this.topics]
      .sort((a, b) => b.topicId - a.topicId)
      .map((t) => {
        const approvedCount = this.proposals.filter(
          (p) => p.topicId === t.topicId && p.status === 'approved'
        ).length;
        return {
          ...t,
          facultyName: this.userNames.get(t.facultyId)?.fullName ?? 'Faculty',
          remainingSlots: t.status === 'closed' ? 0 : Math.max(0, t.totalSlots - approvedCount),
        };
      });
  }

  async getTopicById(topicId: number): Promise<CapstoneTopicDto | null> {
    const all = await this.listTopics();
    return all.find((t) => t.topicId === topicId) ?? null;
  }

  async createTopic(input: {
    facultyId: number;
    title: string;
    description: string;
    requiredSkills: string | null;
    totalSlots: number;
    createdAt: Date;
  }): Promise<CapstoneTopicDto> {
    const topicId = this.nextTopicId++;
    this.topics.push({
      topicId,
      facultyId: input.facultyId,
      title: input.title,
      description: input.description,
      requiredSkills: input.requiredSkills,
      totalSlots: input.totalSlots,
      status: 'open',
      createdAt: input.createdAt.toISOString(),
    });
    return (await this.getTopicById(topicId))!;
  }

  async updateTopic(
    topicId: number,
    patch: {
      title?: string;
      description?: string;
      requiredSkills?: string | null;
      totalSlots?: number;
      status?: TopicStatus;
    }
  ): Promise<CapstoneTopicDto> {
    const found = this.topics.find((t) => t.topicId === topicId);
    if (!found) throw new Error('Topic not found');
    if (patch.title !== undefined) found.title = patch.title;
    if (patch.description !== undefined) found.description = patch.description;
    if (patch.requiredSkills !== undefined) found.requiredSkills = patch.requiredSkills;
    if (patch.totalSlots !== undefined) found.totalSlots = patch.totalSlots;
    if (patch.status !== undefined) found.status = patch.status;
    return (await this.getTopicById(topicId))!;
  }

  async listIdeas(): Promise<IdeaDto[]> {
    return [...this.ideas].sort((a, b) => b.ideaId - a.ideaId);
  }

  async getIdeaById(ideaId: number): Promise<IdeaDto | null> {
    return this.ideas.find((i) => i.ideaId === ideaId) ?? null;
  }

  async createIdea(input: {
    studentId: number;
    title: string;
    description: string;
    keywords: string | null;
    createdAt: Date;
  }): Promise<IdeaDto> {
    const item: IdeaDto = {
      ideaId: this.nextIdeaId++,
      studentId: input.studentId,
      studentName: this.userNames.get(input.studentId)?.fullName ?? 'Student',
      title: input.title,
      description: input.description,
      keywords: input.keywords,
      status: 'open',
      createdAt: input.createdAt.toISOString(),
      comments: [],
    };
    this.ideas.push(item);
    return item;
  }

  async addIdeaComment(input: {
    ideaId: number;
    authorId: number;
    commentType: 'peer' | 'faculty_advice';
    body: string;
    createdAt: Date;
  }): Promise<IdeaCommentDto> {
    const ideaItem = this.ideas.find((i) => i.ideaId === input.ideaId);
    if (!ideaItem) throw new Error('Idea not found');
    const author = this.userNames.get(input.authorId);
    const comment: IdeaCommentDto = {
      commentId: this.nextCommentId++,
      ideaId: input.ideaId,
      authorId: input.authorId,
      authorName: author?.fullName ?? 'Faculty',
      authorRole: author?.role ?? 'faculty',
      commentType: input.commentType,
      body: input.body,
      createdAt: input.createdAt.toISOString(),
    };
    ideaItem.comments.push(comment);
    return comment;
  }

  async getTeamById(teamId: number): Promise<TeamDto | null> {
    return this.teams.find((t) => t.teamId === teamId) ?? null;
  }

  async listTeamsForStudent(studentId: number): Promise<TeamDto[]> {
    return this.teams.filter((t) => t.members.some((m) => m.studentId === studentId));
  }

  async isStudentInTeam(teamId: number, studentId: number): Promise<boolean> {
    const team = await this.getTeamById(teamId);
    return Boolean(team?.members.some((m) => m.studentId === studentId));
  }

  async createTeam(input: {
    name: string;
    createdBy: number;
    memberIds: number[];
    createdAt: Date;
  }): Promise<TeamDto> {
    const uniqueIds = [...new Set([input.createdBy, ...input.memberIds])];
    const team: TeamDto = {
      teamId: this.nextTeamId++,
      name: input.name,
      createdBy: input.createdBy,
      createdAt: input.createdAt.toISOString(),
      members: uniqueIds.map((id) => {
        const u = this.userNames.get(id);
        return {
          studentId: id,
          fullName: u?.fullName ?? 'Student',
          email: u?.email ?? `student-${id}@std.ewubd.edu`,
          universityId: u?.universityId ?? null,
          joinedAt: input.createdAt.toISOString(),
        };
      }),
    };
    this.teams.push(team);
    return team;
  }

  async listProposalsForStudent(studentId: number): Promise<ProposalDto[]> {
    const myTeamIds = new Set(
      this.teams
        .filter((t) => t.members.some((m) => m.studentId === studentId))
        .map((t) => t.teamId)
    );
    return this.proposals
      .filter((p) => myTeamIds.has(p.teamId))
      .sort((a, b) => b.proposalId - a.proposalId);
  }

  async listProposalsForSupervisor(supervisorId: number): Promise<ProposalDto[]> {
    return this.proposals
      .filter((p) => p.supervisorId === supervisorId)
      .sort((a, b) => b.proposalId - a.proposalId);
  }

  async listAllProposals(): Promise<ProposalDto[]> {
    return [...this.proposals].sort((a, b) => b.proposalId - a.proposalId);
  }

  async getProposalById(proposalId: number): Promise<ProposalDto | null> {
    return this.proposals.find((p) => p.proposalId === proposalId) ?? null;
  }

  async createProposalDraft(input: {
    teamId: number;
    topicId: number | null;
    supervisorId: number;
    title: string;
    abstract: string;
    lastSavedAt: Date;
  }): Promise<ProposalDto> {
    const team = this.teams.find((t) => t.teamId === input.teamId);
    const topic = input.topicId ? this.topics.find((t) => t.topicId === input.topicId) : null;
    const item: ProposalDto = {
      proposalId: this.nextProposalId++,
      teamId: input.teamId,
      teamName: team?.name ?? 'Team',
      topicId: input.topicId,
      topicTitle: topic?.title ?? null,
      supervisorId: input.supervisorId,
      supervisorName: this.userNames.get(input.supervisorId)?.fullName ?? 'Supervisor',
      title: input.title,
      abstract: input.abstract,
      status: 'draft',
      lastSavedAt: input.lastSavedAt.toISOString(),
      submittedAt: null,
      decidedAt: null,
      decisionNote: null,
    };
    this.proposals.push(item);
    return item;
  }

  async updateProposalDraft(
    proposalId: number,
    patch: {
      topicId?: number | null;
      supervisorId?: number;
      title?: string;
      abstract?: string;
      lastSavedAt: Date;
    }
  ): Promise<ProposalDto> {
    const found = this.proposals.find((p) => p.proposalId === proposalId);
    if (!found) throw new Error('Proposal not found');
    if (patch.topicId !== undefined) {
      found.topicId = patch.topicId;
      found.topicTitle = patch.topicId
        ? (this.topics.find((t) => t.topicId === patch.topicId)?.title ?? null)
        : null;
    }
    if (patch.supervisorId !== undefined) {
      found.supervisorId = patch.supervisorId;
      found.supervisorName = this.userNames.get(patch.supervisorId)?.fullName ?? 'Supervisor';
    }
    if (patch.title !== undefined) found.title = patch.title;
    if (patch.abstract !== undefined) found.abstract = patch.abstract;
    found.lastSavedAt = patch.lastSavedAt.toISOString();
    return found;
  }

  async submitProposal(proposalId: number, submittedAt: Date): Promise<ProposalDto> {
    const found = this.proposals.find((p) => p.proposalId === proposalId);
    if (!found) throw new Error('Proposal not found');
    found.status = 'submitted';
    found.submittedAt = submittedAt.toISOString();
    found.lastSavedAt = submittedAt.toISOString();
    return found;
  }

  async decideProposal(
    proposalId: number,
    input: { status: ProposalStatus; decisionNote: string | null; decidedAt: Date }
  ): Promise<ProposalDto> {
    const found = this.proposals.find((p) => p.proposalId === proposalId);
    if (!found) throw new Error('Proposal not found');
    found.status = input.status;
    found.decisionNote = input.decisionNote;
    found.decidedAt = input.decidedAt.toISOString();
    return found;
  }

  async createDefaultMilestones(proposalId: number, baseTime: Date): Promise<void> {
    if (this.milestones.some((m) => m.proposalId === proposalId)) return;
    const defs: Array<{ type: MilestoneType; title: string; days: number }> = [
      { type: 'proposal_doc', title: 'Formal Proposal Document (PDF)', days: 14 },
      { type: 'progress_report', title: 'Mid-Term Progress Report', days: 45 },
      { type: 'final_report', title: 'Final Capstone Report & Code ZIP', days: 90 },
      { type: 'demo_link', title: 'Live Preview & Repository Link', days: 95 },
    ];
    for (const d of defs) {
      this.milestones.push({
        milestoneId: this.nextMilestoneId++,
        proposalId,
        milestoneType: d.type,
        title: d.title,
        dueAt: new Date(baseTime.getTime() + d.days * 86_400_000).toISOString(),
        submittedAt: null,
        status: 'pending',
        demoUrl: null,
        files: [],
        feedbacks: [],
      });
    }
  }

  async listMilestonesForProposal(proposalId: number): Promise<MilestoneDto[]> {
    return this.milestones.filter((m) => m.proposalId === proposalId);
  }

  async getMilestoneById(milestoneId: number): Promise<MilestoneDto | null> {
    return this.milestones.find((m) => m.milestoneId === milestoneId) ?? null;
  }

  async markMilestoneSubmitted(
    milestoneId: number,
    submittedAt: Date,
    demoUrl?: string | null
  ): Promise<MilestoneDto> {
    const m = this.milestones.find((x) => x.milestoneId === milestoneId);
    if (!m) throw new Error('Milestone not found');
    m.submittedAt = submittedAt.toISOString();
    m.status = 'submitted' as MilestoneStatus;
    if (demoUrl !== undefined) m.demoUrl = demoUrl;
    return m;
  }

  async markMilestoneReviewed(milestoneId: number): Promise<void> {
    const m = this.milestones.find((x) => x.milestoneId === milestoneId);
    if (m) m.status = 'reviewed';
  }

  async createSubmissionFile(input: {
    milestoneId: number;
    uploadedBy: number;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
    storagePath: string;
    scanStatus: 'pending' | 'clean' | 'infected';
    uploadedAt: Date;
  }): Promise<SubmissionFileDto> {
    const m = this.milestones.find((x) => x.milestoneId === input.milestoneId);
    if (!m) throw new Error('Milestone not found');
    const dto: SubmissionFileDto = {
      fileId: this.nextFileId++,
      milestoneId: input.milestoneId,
      uploadedBy: input.uploadedBy,
      uploadedByName: this.userNames.get(input.uploadedBy)?.fullName ?? 'Student',
      originalName: input.originalName,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      scanStatus: input.scanStatus,
      uploadedAt: input.uploadedAt.toISOString(),
    };
    m.files.unshift(dto);
    this.files.push({
      ...dto,
      storagePath: input.storagePath,
      proposalId: m.proposalId,
    });
    return dto;
  }

  async getSubmissionFileById(
    fileId: number
  ): Promise<(SubmissionFileDto & { storagePath: string; proposalId: number }) | null> {
    return this.files.find((f) => f.fileId === fileId) ?? null;
  }

  async createFeedback(input: {
    milestoneId: number;
    supervisorId: number;
    comment: string;
    createdAt: Date;
  }): Promise<FeedbackDto> {
    const m = this.milestones.find((x) => x.milestoneId === input.milestoneId);
    if (!m) throw new Error('Milestone not found');
    const fb: FeedbackDto = {
      feedbackId: this.nextFeedbackId++,
      milestoneId: input.milestoneId,
      supervisorId: input.supervisorId,
      supervisorName: this.userNames.get(input.supervisorId)?.fullName ?? 'Supervisor',
      comment: input.comment,
      createdAt: input.createdAt.toISOString(),
    };
    m.feedbacks.unshift(fb);
    return fb;
  }
}
