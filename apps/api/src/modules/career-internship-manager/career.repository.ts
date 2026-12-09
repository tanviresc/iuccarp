import { and, desc, eq, inArray, lte } from 'drizzle-orm';
import {
  ERROR_CODES,
  type ApplicationStatus,
  type CreatePortfolioItemInput,
  type InterviewDto,
  type InterviewMode,
  type PortfolioItemDto,
  type PortfolioVisibility,
  type PostingStatus,
  type PostingType,
  type ScreeningAnswerDto,
  type ScreeningQuestionDto,
  type SkillDto,
  type UpdatePortfolioItemInput,
  type WorkMode,
} from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { AccountRepository } from '../account-manager/account.repository.js';
import { schema, withTransaction, type AppDatabase } from '../data-access-layer/index.js';

export interface PortfolioRecord {
  portfolioId: number;
  studentId: number;
  studentName: string;
  studentEmail: string;
  universityId: string | null;
  departmentName: string | null;
  admissionTerm: string | null;
  expectedGraduationYear: number | null;
  headline: string | null;
  summary: string | null;
  cvFilePath: string | null;
  visibility: PortfolioVisibility;
  skills: SkillDto[];
  items: PortfolioItemDto[];
  updatedAt: Date;
}

export interface PostingRecord {
  postingId: number;
  employerId: number;
  companyName: string;
  industry: string | null;
  website: string | null;
  employerAllowsDirectOutreach: boolean;
  employerRecruitmentEmail: string | null;
  title: string;
  postingType: PostingType;
  field: string;
  description: string;
  location: string | null;
  workMode: WorkMode;
  duration: string | null;
  isPaid: boolean;
  eligibility: string | null;
  screeningQuestions: ScreeningQuestionDto[];
  deadlineAt: Date;
  recruitmentEmail: string | null;
  status: PostingStatus;
  reviewedBy: number | null;
  reviewedAt: Date | null;
  createdAt: Date;
  skills: SkillDto[];
  applicantCount: number;
}

export interface ApplicationRecord {
  applicationId: number;
  postingId: number;
  studentId: number;
  status: ApplicationStatus;
  applicantDescription: string | null;
  screeningAnswers: ScreeningAnswerDto[];
  appliedAt: Date;
  updatedAt: Date;
}

export interface PostingSearchFilters {
  status?: PostingStatus;
  employerId?: number;
  q?: string;
  postingType?: PostingType;
  field?: string;
  skillId?: number;
  company?: string;
  location?: string;
  workMode?: WorkMode;
  duration?: string;
  isPaid?: boolean;
  deadlineBefore?: Date;
}

export interface CreatePostingRecordInput {
  employerId: number;
  title: string;
  postingType: PostingType;
  field: string;
  description: string;
  location: string | null;
  workMode: WorkMode;
  duration: string | null;
  isPaid: boolean;
  eligibility: string | null;
  screeningQuestions?: ScreeningQuestionDto[];
  deadlineAt: Date;
  recruitmentEmail: string | null;
  status: PostingStatus;
  skillIds: number[];
  now: Date;
}

export interface UpdatePostingRecordInput {
  title?: string;
  postingType?: PostingType;
  field?: string;
  description?: string;
  location?: string | null;
  workMode?: WorkMode;
  duration?: string | null;
  isPaid?: boolean;
  eligibility?: string | null;
  screeningQuestions?: ScreeningQuestionDto[];
  deadlineAt?: Date;
  recruitmentEmail?: string | null;
  skillIds?: number[];
  nextStatus?: PostingStatus;
}

export interface CareerRepository {
  listSkills(): Promise<SkillDto[]>;

  getPortfolioByStudentId(studentId: number): Promise<PortfolioRecord | null>;
  upsertPortfolio(
    studentId: number,
    patch: {
      headline?: string | null;
      summary?: string | null;
      visibility?: PortfolioVisibility;
      skillIds?: number[];
    },
    now: Date
  ): Promise<PortfolioRecord>;
  setPortfolioCvPath(
    studentId: number,
    cvFilePath: string | null,
    now: Date
  ): Promise<{ previousPath: string | null; portfolio: PortfolioRecord }>;
  createPortfolioItem(portfolioId: number, input: CreatePortfolioItemInput): Promise<PortfolioItemDto>;
  updatePortfolioItem(
    portfolioId: number,
    itemId: number,
    input: UpdatePortfolioItemInput
  ): Promise<PortfolioItemDto | null>;
  deletePortfolioItem(portfolioId: number, itemId: number): Promise<boolean>;

  closeExpiredPostings(now: Date): Promise<number>;
  listPostings(filters: PostingSearchFilters): Promise<PostingRecord[]>;
  getPostingById(postingId: number): Promise<PostingRecord | null>;
  createPosting(input: CreatePostingRecordInput): Promise<PostingRecord>;
  updatePosting(postingId: number, patch: UpdatePostingRecordInput): Promise<PostingRecord | null>;
  updatePostingStatus(
    postingId: number,
    status: PostingStatus,
    reviewedBy: number | null,
    reviewedAt: Date | null
  ): Promise<PostingRecord | null>;

  createApplication(
    postingId: number,
    studentId: number,
    now: Date,
    details?: {
      applicantDescription?: string | null;
      screeningAnswers?: ScreeningAnswerDto[];
    }
  ): Promise<ApplicationRecord>;
  getApplicationById(applicationId: number): Promise<ApplicationRecord | null>;
  findApplicationByPostingAndStudent(
    postingId: number,
    studentId: number
  ): Promise<ApplicationRecord | null>;
  hasStudentAppliedToEmployer(studentId: number, employerId: number): Promise<boolean>;
  listApplicationsByStudent(studentId: number): Promise<ApplicationRecord[]>;
  listApplicationsByPosting(postingId: number): Promise<ApplicationRecord[]>;
  updateApplicationStatus(
    applicationId: number,
    status: ApplicationStatus,
    now: Date
  ): Promise<ApplicationRecord | null>;

  createInterview(
    applicationId: number,
    input: { scheduledAt: Date; mode: InterviewMode; locationOrLink: string | null; notes: string | null }
  ): Promise<InterviewDto>;
  listInterviewsByApplicationIds(applicationIds: number[]): Promise<Map<number, InterviewDto[]>>;
}

function formatDateOnly(val: string | Date | null | undefined): string | null {
  if (!val) return null;
  if (typeof val === 'string') return val.slice(0, 10);
  return val.toISOString().slice(0, 10);
}

function parseJsonArray<T>(raw: unknown): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function toApplicationRecord(row: typeof schema.application.$inferSelect): ApplicationRecord {
  return {
    applicationId: row.applicationId,
    postingId: row.postingId,
    studentId: row.studentId,
    status: row.status,
    applicantDescription: row.applicantDescription ?? null,
    screeningAnswers: parseJsonArray<ScreeningAnswerDto>(row.screeningAnswersJson),
    appliedAt: row.appliedAt,
    updatedAt: row.updatedAt,
  };
}

function isMysqlDuplicateError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const anyErr = err as { code?: string; cause?: { code?: string } };
  return anyErr.code === 'ER_DUP_ENTRY' || anyErr.cause?.code === 'ER_DUP_ENTRY';
}

export class DrizzleCareerRepository implements CareerRepository {
  constructor(private readonly db: AppDatabase) {}

  async listSkills(): Promise<SkillDto[]> {
    const rows = await this.db.select().from(schema.skill).orderBy(schema.skill.name);
    return rows.map((r) => ({ skillId: r.skillId, name: r.name }));
  }

  private async hydratePortfolio(
    pRow: typeof schema.portfolio.$inferSelect
  ): Promise<PortfolioRecord> {
    const [uRow] = await this.db
      .select({
        fullName: schema.user.fullName,
        email: schema.user.email,
        universityId: schema.user.universityId,
      })
      .from(schema.user)
      .where(eq(schema.user.userId, pRow.studentId))
      .limit(1);

    const [spRow] = await this.db
      .select({
        admissionTerm: schema.studentProfile.admissionTerm,
        expectedGraduationYear: schema.studentProfile.expectedGraduationYear,
        departmentName: schema.department.name,
      })
      .from(schema.studentProfile)
      .leftJoin(
        schema.department,
        eq(schema.studentProfile.departmentId, schema.department.departmentId)
      )
      .where(eq(schema.studentProfile.userId, pRow.studentId))
      .limit(1);

    const skillRows = await this.db
      .select({ skillId: schema.skill.skillId, name: schema.skill.name })
      .from(schema.portfolioSkill)
      .innerJoin(schema.skill, eq(schema.portfolioSkill.skillId, schema.skill.skillId))
      .where(eq(schema.portfolioSkill.portfolioId, pRow.portfolioId));

    const itemRows = await this.db
      .select()
      .from(schema.portfolioItem)
      .where(eq(schema.portfolioItem.portfolioId, pRow.portfolioId))
      .orderBy(desc(schema.portfolioItem.itemId));

    return {
      portfolioId: pRow.portfolioId,
      studentId: pRow.studentId,
      studentName: uRow?.fullName ?? 'Student',
      studentEmail: uRow?.email ?? '',
      universityId: uRow?.universityId ?? null,
      departmentName: spRow?.departmentName ?? null,
      admissionTerm: spRow?.admissionTerm ?? null,
      expectedGraduationYear: spRow?.expectedGraduationYear ?? null,
      headline: pRow.headline ?? null,
      summary: pRow.summary ?? null,
      cvFilePath: pRow.cvFilePath ?? null,
      visibility: pRow.visibility,
      skills: skillRows,
      items: itemRows.map((i) => ({
        itemId: i.itemId,
        portfolioId: i.portfolioId,
        itemType: i.itemType,
        title: i.title,
        description: i.description ?? null,
        organization: i.organization ?? null,
        startDate: formatDateOnly(i.startDate),
        endDate: formatDateOnly(i.endDate),
        linkUrl: i.linkUrl ?? null,
      })),
      updatedAt: pRow.updatedAt,
    };
  }

  async getPortfolioByStudentId(studentId: number): Promise<PortfolioRecord | null> {
    const [pRow] = await this.db
      .select()
      .from(schema.portfolio)
      .where(eq(schema.portfolio.studentId, studentId))
      .limit(1);
    if (!pRow) return null;
    return this.hydratePortfolio(pRow);
  }

  async upsertPortfolio(
    studentId: number,
    patch: {
      headline?: string | null;
      summary?: string | null;
      visibility?: PortfolioVisibility;
      skillIds?: number[];
    },
    now: Date
  ): Promise<PortfolioRecord> {
    await withTransaction(this.db, async (tx) => {
      const [existing] = await tx
        .select()
        .from(schema.portfolio)
        .where(eq(schema.portfolio.studentId, studentId))
        .limit(1);

      let portfolioId: number;
      if (!existing) {
        const [ins] = await tx.insert(schema.portfolio).values({
          studentId,
          headline: patch.headline ?? null,
          summary: patch.summary ?? null,
          cvFilePath: null,
          visibility: patch.visibility ?? 'private',
          updatedAt: now,
        });
        portfolioId = ins.insertId;
      } else {
        portfolioId = existing.portfolioId;
        await tx
          .update(schema.portfolio)
          .set({
            headline: patch.headline !== undefined ? patch.headline : existing.headline,
            summary: patch.summary !== undefined ? patch.summary : existing.summary,
            visibility: patch.visibility ?? existing.visibility,
            updatedAt: now,
          })
          .where(eq(schema.portfolio.portfolioId, portfolioId));
      }

      if (patch.skillIds !== undefined) {
        await tx.delete(schema.portfolioSkill).where(eq(schema.portfolioSkill.portfolioId, portfolioId));
        const uniqueSkillIds = [...new Set(patch.skillIds)];
        if (uniqueSkillIds.length > 0) {
          await tx.insert(schema.portfolioSkill).values(
            uniqueSkillIds.map((skillId) => ({ portfolioId, skillId }))
          );
        }
      }
    });

    const refreshed = await this.getPortfolioByStudentId(studentId);
    if (!refreshed) throw new Error('Failed to load upserted portfolio');
    return refreshed;
  }

  async setPortfolioCvPath(
    studentId: number,
    cvFilePath: string | null,
    now: Date
  ): Promise<{ previousPath: string | null; portfolio: PortfolioRecord }> {
    let previousPath: string | null = null;
    await withTransaction(this.db, async (tx) => {
      const [existing] = await tx
        .select()
        .from(schema.portfolio)
        .where(eq(schema.portfolio.studentId, studentId))
        .limit(1);
      if (!existing) {
        await tx.insert(schema.portfolio).values({
          studentId,
          headline: null,
          summary: null,
          cvFilePath,
          visibility: 'private',
          updatedAt: now,
        });
      } else {
        previousPath = existing.cvFilePath ?? null;
        await tx
          .update(schema.portfolio)
          .set({ cvFilePath, updatedAt: now })
          .where(eq(schema.portfolio.portfolioId, existing.portfolioId));
      }
    });

    const refreshed = await this.getPortfolioByStudentId(studentId);
    if (!refreshed) throw new Error('Failed to reload portfolio after CV upload');
    return { previousPath, portfolio: refreshed };
  }

  async createPortfolioItem(
    portfolioId: number,
    input: CreatePortfolioItemInput
  ): Promise<PortfolioItemDto> {
    const [res] = await this.db.insert(schema.portfolioItem).values({
      portfolioId,
      itemType: input.itemType,
      title: input.title,
      description: input.description ?? null,
      organization: input.organization ?? null,
      startDate: input.startDate ?? null,
      endDate: input.endDate ?? null,
      linkUrl: input.linkUrl ?? null,
    });

    const [row] = await this.db
      .select()
      .from(schema.portfolioItem)
      .where(eq(schema.portfolioItem.itemId, res.insertId))
      .limit(1);
    if (!row) throw new Error('Failed to read inserted portfolio item');
    return {
      itemId: row.itemId,
      portfolioId: row.portfolioId,
      itemType: row.itemType,
      title: row.title,
      description: row.description ?? null,
      organization: row.organization ?? null,
      startDate: formatDateOnly(row.startDate),
      endDate: formatDateOnly(row.endDate),
      linkUrl: row.linkUrl ?? null,
    };
  }

  async updatePortfolioItem(
    portfolioId: number,
    itemId: number,
    input: UpdatePortfolioItemInput
  ): Promise<PortfolioItemDto | null> {
    const [existing] = await this.db
      .select()
      .from(schema.portfolioItem)
      .where(
        and(eq(schema.portfolioItem.itemId, itemId), eq(schema.portfolioItem.portfolioId, portfolioId))
      )
      .limit(1);
    if (!existing) return null;

    await this.db
      .update(schema.portfolioItem)
      .set({
        itemType: input.itemType ?? existing.itemType,
        title: input.title ?? existing.title,
        description: input.description !== undefined ? input.description : existing.description,
        organization:
          input.organization !== undefined ? input.organization : existing.organization,
        startDate: input.startDate !== undefined ? input.startDate : formatDateOnly(existing.startDate),
        endDate: input.endDate !== undefined ? input.endDate : formatDateOnly(existing.endDate),
        linkUrl: input.linkUrl !== undefined ? input.linkUrl : existing.linkUrl,
      })
      .where(eq(schema.portfolioItem.itemId, itemId));

    const [updated] = await this.db
      .select()
      .from(schema.portfolioItem)
      .where(eq(schema.portfolioItem.itemId, itemId))
      .limit(1);
    if (!updated) return null;
    return {
      itemId: updated.itemId,
      portfolioId: updated.portfolioId,
      itemType: updated.itemType,
      title: updated.title,
      description: updated.description ?? null,
      organization: updated.organization ?? null,
      startDate: formatDateOnly(updated.startDate),
      endDate: formatDateOnly(updated.endDate),
      linkUrl: updated.linkUrl ?? null,
    };
  }

  async deletePortfolioItem(portfolioId: number, itemId: number): Promise<boolean> {
    const [res] = await this.db
      .delete(schema.portfolioItem)
      .where(
        and(eq(schema.portfolioItem.itemId, itemId), eq(schema.portfolioItem.portfolioId, portfolioId))
      );
    return res.affectedRows > 0;
  }

  async closeExpiredPostings(now: Date): Promise<number> {
    const [res] = await this.db
      .update(schema.posting)
      .set({ status: 'closed' })
      .where(and(eq(schema.posting.status, 'published'), lte(schema.posting.deadlineAt, now)));
    return res.affectedRows;
  }

  private async hydratePostings(
    rows: Array<{
      posting: typeof schema.posting.$inferSelect;
      employer: typeof schema.employerProfile.$inferSelect | null;
    }>
  ): Promise<PostingRecord[]> {
    if (rows.length === 0) return [];
    const postingIds = rows.map((r) => r.posting.postingId);

    const skillLinks = await this.db
      .select({
        postingId: schema.postingSkill.postingId,
        skillId: schema.skill.skillId,
        name: schema.skill.name,
      })
      .from(schema.postingSkill)
      .innerJoin(schema.skill, eq(schema.postingSkill.skillId, schema.skill.skillId))
      .where(inArray(schema.postingSkill.postingId, postingIds));

    const skillsByPosting = new Map<number, SkillDto[]>();
    for (const s of skillLinks) {
      const list = skillsByPosting.get(s.postingId) ?? [];
      list.push({ skillId: s.skillId, name: s.name });
      skillsByPosting.set(s.postingId, list);
    }

    const appRows = await this.db
      .select({ postingId: schema.application.postingId })
      .from(schema.application)
      .where(inArray(schema.application.postingId, postingIds));

    const countByPosting = new Map<number, number>();
    for (const a of appRows) {
      countByPosting.set(a.postingId, (countByPosting.get(a.postingId) ?? 0) + 1);
    }

    return rows.map(({ posting: p, employer: e }) => ({
      postingId: p.postingId,
      employerId: p.employerId,
      companyName: e?.organizationName ?? 'Employer',
      industry: e?.industry ?? null,
      website: e?.website ?? null,
      employerAllowsDirectOutreach: Boolean(e?.allowsDirectOutreach),
      employerRecruitmentEmail: e?.recruitmentEmail ?? null,
      title: p.title,
      postingType: p.postingType,
      field: p.field,
      description: p.description,
      location: p.location ?? null,
      workMode: p.workMode,
      duration: p.duration ?? null,
      isPaid: Boolean(p.isPaid),
      eligibility: p.eligibility ?? null,
      screeningQuestions: parseJsonArray<ScreeningQuestionDto>(p.screeningQuestionsJson),
      deadlineAt: p.deadlineAt,
      recruitmentEmail: p.recruitmentEmail ?? null,
      status: p.status,
      reviewedBy: p.reviewedBy ?? null,
      reviewedAt: p.reviewedAt ?? null,
      createdAt: p.createdAt,
      skills: skillsByPosting.get(p.postingId) ?? [],
      applicantCount: countByPosting.get(p.postingId) ?? 0,
    }));
  }

  async listPostings(filters: PostingSearchFilters): Promise<PostingRecord[]> {
    const conditions = [];
    if (filters.status) conditions.push(eq(schema.posting.status, filters.status));
    if (filters.employerId) conditions.push(eq(schema.posting.employerId, filters.employerId));
    if (filters.postingType) conditions.push(eq(schema.posting.postingType, filters.postingType));
    if (filters.workMode) conditions.push(eq(schema.posting.workMode, filters.workMode));
    if (filters.isPaid !== undefined) conditions.push(eq(schema.posting.isPaid, filters.isPaid));

    const query = this.db
      .select({
        posting: schema.posting,
        employer: schema.employerProfile,
      })
      .from(schema.posting)
      .leftJoin(
        schema.employerProfile,
        eq(schema.posting.employerId, schema.employerProfile.userId)
      );

    const rawRows =
      conditions.length > 0
        ? await query.where(and(...conditions)).orderBy(desc(schema.posting.createdAt))
        : await query.orderBy(desc(schema.posting.createdAt));

    const records = await this.hydratePostings(rawRows);
    return records.filter((r) => matchesPostingFilter(r, filters));
  }

  async getPostingById(postingId: number): Promise<PostingRecord | null> {
    const rows = await this.db
      .select({
        posting: schema.posting,
        employer: schema.employerProfile,
      })
      .from(schema.posting)
      .leftJoin(
        schema.employerProfile,
        eq(schema.posting.employerId, schema.employerProfile.userId)
      )
      .where(eq(schema.posting.postingId, postingId))
      .limit(1);

    if (rows.length === 0) return null;
    const hydrated = await this.hydratePostings(rows);
    return hydrated[0] ?? null;
  }

  async createPosting(input: CreatePostingRecordInput): Promise<PostingRecord> {
    const postingId = await withTransaction(this.db, async (tx) => {
      const [res] = await tx.insert(schema.posting).values({
        employerId: input.employerId,
        title: input.title,
        postingType: input.postingType,
        field: input.field,
        description: input.description,
        location: input.location,
        workMode: input.workMode,
        duration: input.duration,
        isPaid: input.isPaid,
        eligibility: input.eligibility,
        screeningQuestionsJson:
          input.screeningQuestions && input.screeningQuestions.length > 0
            ? input.screeningQuestions
            : null,
        deadlineAt: input.deadlineAt,
        recruitmentEmail: input.recruitmentEmail,
        status: input.status,
        reviewedBy: null,
        reviewedAt: null,
        createdAt: input.now,
      });
      const id = res.insertId;
      const uniqueSkills = [...new Set(input.skillIds)];
      if (uniqueSkills.length > 0) {
        await tx
          .insert(schema.postingSkill)
          .values(uniqueSkills.map((skillId) => ({ postingId: id, skillId })));
      }
      return id;
    });

    const created = await this.getPostingById(postingId);
    if (!created) throw new Error('Failed to load created posting');
    return created;
  }

  async updatePosting(
    postingId: number,
    patch: UpdatePostingRecordInput
  ): Promise<PostingRecord | null> {
    const existing = await this.getPostingById(postingId);
    if (!existing) return null;

    await withTransaction(this.db, async (tx) => {
      await tx
        .update(schema.posting)
        .set({
          title: patch.title ?? existing.title,
          postingType: patch.postingType ?? existing.postingType,
          field: patch.field ?? existing.field,
          description: patch.description ?? existing.description,
          location: patch.location !== undefined ? patch.location : existing.location,
          workMode: patch.workMode ?? existing.workMode,
          duration: patch.duration !== undefined ? patch.duration : existing.duration,
          isPaid: patch.isPaid !== undefined ? patch.isPaid : existing.isPaid,
          eligibility:
            patch.eligibility !== undefined ? patch.eligibility : existing.eligibility,
          screeningQuestionsJson:
            patch.screeningQuestions !== undefined
              ? patch.screeningQuestions.length > 0
                ? patch.screeningQuestions
                : null
              : existing.screeningQuestions.length > 0
                ? existing.screeningQuestions
                : null,
          deadlineAt: patch.deadlineAt ?? existing.deadlineAt,
          recruitmentEmail:
            patch.recruitmentEmail !== undefined
              ? patch.recruitmentEmail
              : existing.recruitmentEmail,
          status: patch.nextStatus ?? existing.status,
        })
        .where(eq(schema.posting.postingId, postingId));

      if (patch.skillIds !== undefined) {
        await tx.delete(schema.postingSkill).where(eq(schema.postingSkill.postingId, postingId));
        const uniqueSkills = [...new Set(patch.skillIds)];
        if (uniqueSkills.length > 0) {
          await tx
            .insert(schema.postingSkill)
            .values(uniqueSkills.map((skillId) => ({ postingId, skillId })));
        }
      }
    });

    return this.getPostingById(postingId);
  }

  async updatePostingStatus(
    postingId: number,
    status: PostingStatus,
    reviewedBy: number | null,
    reviewedAt: Date | null
  ): Promise<PostingRecord | null> {
    await this.db
      .update(schema.posting)
      .set({ status, reviewedBy, reviewedAt })
      .where(eq(schema.posting.postingId, postingId));
    return this.getPostingById(postingId);
  }

  async createApplication(
    postingId: number,
    studentId: number,
    now: Date,
    details?: {
      applicantDescription?: string | null;
      screeningAnswers?: ScreeningAnswerDto[];
    }
  ): Promise<ApplicationRecord> {
    try {
      const [res] = await this.db.insert(schema.application).values({
        postingId,
        studentId,
        status: 'applied',
        applicantDescription: details?.applicantDescription?.trim() || null,
        screeningAnswersJson:
          details?.screeningAnswers && details.screeningAnswers.length > 0
            ? details.screeningAnswers
            : null,
        appliedAt: now,
        updatedAt: now,
      });
      const created = await this.getApplicationById(res.insertId);
      if (!created) throw new Error('Failed to load created application');
      return created;
    } catch (err) {
      if (isMysqlDuplicateError(err)) {
        throw new AppError(
          409,
          ERROR_CODES.CAREER_ALREADY_APPLIED,
          'You have already applied to this posting'
        );
      }
      throw err;
    }
  }

  async getApplicationById(applicationId: number): Promise<ApplicationRecord | null> {
    const [row] = await this.db
      .select()
      .from(schema.application)
      .where(eq(schema.application.applicationId, applicationId))
      .limit(1);
    return row ? toApplicationRecord(row) : null;
  }

  async findApplicationByPostingAndStudent(
    postingId: number,
    studentId: number
  ): Promise<ApplicationRecord | null> {
    const [row] = await this.db
      .select()
      .from(schema.application)
      .where(
        and(
          eq(schema.application.postingId, postingId),
          eq(schema.application.studentId, studentId)
        )
      )
      .limit(1);
    return row ? toApplicationRecord(row) : null;
  }

  async hasStudentAppliedToEmployer(studentId: number, employerId: number): Promise<boolean> {
    const rows = await this.db
      .select({ applicationId: schema.application.applicationId })
      .from(schema.application)
      .innerJoin(schema.posting, eq(schema.application.postingId, schema.posting.postingId))
      .where(
        and(
          eq(schema.application.studentId, studentId),
          eq(schema.posting.employerId, employerId)
        )
      )
      .limit(1);
    return rows.length > 0;
  }

  async listApplicationsByStudent(studentId: number): Promise<ApplicationRecord[]> {
    const rows = await this.db
      .select()
      .from(schema.application)
      .where(eq(schema.application.studentId, studentId))
      .orderBy(desc(schema.application.appliedAt));
    return rows.map(toApplicationRecord);
  }

  async listApplicationsByPosting(postingId: number): Promise<ApplicationRecord[]> {
    const rows = await this.db
      .select()
      .from(schema.application)
      .where(eq(schema.application.postingId, postingId))
      .orderBy(desc(schema.application.appliedAt));
    return rows.map(toApplicationRecord);
  }

  async updateApplicationStatus(
    applicationId: number,
    status: ApplicationStatus,
    now: Date
  ): Promise<ApplicationRecord | null> {
    await this.db
      .update(schema.application)
      .set({ status, updatedAt: now })
      .where(eq(schema.application.applicationId, applicationId));
    return this.getApplicationById(applicationId);
  }

  async createInterview(
    applicationId: number,
    input: {
      scheduledAt: Date;
      mode: InterviewMode;
      locationOrLink: string | null;
      notes: string | null;
    }
  ): Promise<InterviewDto> {
    const [res] = await this.db.insert(schema.interview).values({
      applicationId,
      scheduledAt: input.scheduledAt,
      mode: input.mode,
      locationOrLink: input.locationOrLink,
      notes: input.notes,
    });
    const [row] = await this.db
      .select()
      .from(schema.interview)
      .where(eq(schema.interview.interviewId, res.insertId))
      .limit(1);
    if (!row) throw new Error('Failed to load created interview');
    return {
      interviewId: row.interviewId,
      applicationId: row.applicationId,
      scheduledAt: row.scheduledAt.toISOString(),
      mode: row.mode,
      locationOrLink: row.locationOrLink ?? null,
      notes: row.notes ?? null,
    };
  }

  async listInterviewsByApplicationIds(
    applicationIds: number[]
  ): Promise<Map<number, InterviewDto[]>> {
    const map = new Map<number, InterviewDto[]>();
    if (applicationIds.length === 0) return map;
    const rows = await this.db
      .select()
      .from(schema.interview)
      .where(inArray(schema.interview.applicationId, applicationIds))
      .orderBy(schema.interview.scheduledAt);
    for (const r of rows) {
      const list = map.get(r.applicationId) ?? [];
      list.push({
        interviewId: r.interviewId,
        applicationId: r.applicationId,
        scheduledAt: r.scheduledAt.toISOString(),
        mode: r.mode,
        locationOrLink: r.locationOrLink ?? null,
        notes: r.notes ?? null,
      });
      map.set(r.applicationId, list);
    }
    return map;
  }
}

function matchesPostingFilter(r: PostingRecord, f: PostingSearchFilters): boolean {
  if (f.field && !r.field.toLowerCase().includes(f.field.trim().toLowerCase())) {
    return false;
  }
  if (f.company && !r.companyName.toLowerCase().includes(f.company.trim().toLowerCase())) {
    return false;
  }
  if (f.location && !(r.location ?? '').toLowerCase().includes(f.location.trim().toLowerCase())) {
    return false;
  }
  if (f.duration && !(r.duration ?? '').toLowerCase().includes(f.duration.trim().toLowerCase())) {
    return false;
  }
  if (f.skillId && !r.skills.some((s) => s.skillId === f.skillId)) {
    return false;
  }
  if (f.deadlineBefore && r.deadlineAt.getTime() > f.deadlineBefore.getTime()) {
    return false;
  }
  if (f.q && f.q.trim()) {
    const needle = f.q.trim().toLowerCase();
    const haystack = [
      r.title,
      r.field,
      r.description,
      r.companyName,
      r.location ?? '',
      ...r.skills.map((s) => s.name),
    ]
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(needle)) return false;
  }
  return true;
}

export class InMemoryCareerRepository implements CareerRepository {
  private readonly skills: SkillDto[] = [
    { skillId: 1, name: 'TypeScript' },
    { skillId: 2, name: 'React' },
    { skillId: 3, name: 'Node.js' },
    { skillId: 4, name: 'Python' },
    { skillId: 5, name: 'SQL' },
    { skillId: 6, name: 'REST APIs' },
    { skillId: 7, name: 'Machine Learning' },
    { skillId: 8, name: 'Docker' },
  ];

  private nextPortfolioId = 1;
  private nextItemId = 1;
  private nextPostingId = 1;
  private nextApplicationId = 1;
  private nextInterviewId = 1;

  private readonly portfolios = new Map<
    number,
    {
      portfolioId: number;
      studentId: number;
      headline: string | null;
      summary: string | null;
      cvFilePath: string | null;
      visibility: PortfolioVisibility;
      skillIds: number[];
      updatedAt: Date;
    }
  >();
  private readonly portfolioItems = new Map<number, PortfolioItemDto>();
  private readonly postings = new Map<
    number,
    {
      postingId: number;
      employerId: number;
      title: string;
      postingType: PostingType;
      field: string;
      description: string;
      location: string | null;
      workMode: WorkMode;
      duration: string | null;
      isPaid: boolean;
      eligibility: string | null;
      screeningQuestions: ScreeningQuestionDto[];
      deadlineAt: Date;
      recruitmentEmail: string | null;
      status: PostingStatus;
      reviewedBy: number | null;
      reviewedAt: Date | null;
      createdAt: Date;
      skillIds: number[];
    }
  >();
  private readonly applications = new Map<number, ApplicationRecord>();
  private readonly interviews = new Map<number, InterviewDto>();

  constructor(private readonly accounts: AccountRepository) {}

  async listSkills(): Promise<SkillDto[]> {
    return [...this.skills];
  }

  private resolveSkills(ids: number[]): SkillDto[] {
    return ids
      .map((id) => this.skills.find((s) => s.skillId === id))
      .filter((s): s is SkillDto => Boolean(s));
  }

  private async hydrateInMemPortfolio(
    p: NonNullable<ReturnType<typeof this.portfolios.get>>
  ): Promise<PortfolioRecord> {
    const full = await this.accounts.getFullProfile(p.studentId);
    const items = [...this.portfolioItems.values()]
      .filter((i) => i.portfolioId === p.portfolioId)
      .sort((a, b) => b.itemId - a.itemId);
    return {
      portfolioId: p.portfolioId,
      studentId: p.studentId,
      studentName: full?.user.fullName ?? 'Student',
      studentEmail: full?.user.email ?? '',
      universityId: full?.user.universityId ?? null,
      departmentName: full?.studentProfile?.departmentName ?? null,
      admissionTerm: full?.studentProfile?.admissionTerm ?? null,
      expectedGraduationYear: full?.studentProfile?.expectedGraduationYear ?? null,
      headline: p.headline,
      summary: p.summary,
      cvFilePath: p.cvFilePath,
      visibility: p.visibility,
      skills: this.resolveSkills(p.skillIds),
      items,
      updatedAt: p.updatedAt,
    };
  }

  async getPortfolioByStudentId(studentId: number): Promise<PortfolioRecord | null> {
    const found = [...this.portfolios.values()].find((p) => p.studentId === studentId);
    if (!found) return null;
    return this.hydrateInMemPortfolio(found);
  }

  async upsertPortfolio(
    studentId: number,
    patch: {
      headline?: string | null;
      summary?: string | null;
      visibility?: PortfolioVisibility;
      skillIds?: number[];
    },
    now: Date
  ): Promise<PortfolioRecord> {
    let existing = [...this.portfolios.values()].find((p) => p.studentId === studentId);
    if (!existing) {
      const portfolioId = this.nextPortfolioId++;
      existing = {
        portfolioId,
        studentId,
        headline: patch.headline ?? null,
        summary: patch.summary ?? null,
        cvFilePath: null,
        visibility: patch.visibility ?? 'private',
        skillIds: patch.skillIds ? [...new Set(patch.skillIds)] : [],
        updatedAt: now,
      };
      this.portfolios.set(portfolioId, existing);
    } else {
      if (patch.headline !== undefined) existing.headline = patch.headline;
      if (patch.summary !== undefined) existing.summary = patch.summary;
      if (patch.visibility !== undefined) existing.visibility = patch.visibility;
      if (patch.skillIds !== undefined) existing.skillIds = [...new Set(patch.skillIds)];
      existing.updatedAt = now;
    }
    return this.hydrateInMemPortfolio(existing);
  }

  async setPortfolioCvPath(
    studentId: number,
    cvFilePath: string | null,
    now: Date
  ): Promise<{ previousPath: string | null; portfolio: PortfolioRecord }> {
    let existing = [...this.portfolios.values()].find((p) => p.studentId === studentId);
    let previousPath: string | null = null;
    if (!existing) {
      const portfolioId = this.nextPortfolioId++;
      existing = {
        portfolioId,
        studentId,
        headline: null,
        summary: null,
        cvFilePath,
        visibility: 'private',
        skillIds: [],
        updatedAt: now,
      };
      this.portfolios.set(portfolioId, existing);
    } else {
      previousPath = existing.cvFilePath;
      existing.cvFilePath = cvFilePath;
      existing.updatedAt = now;
    }
    return {
      previousPath,
      portfolio: await this.hydrateInMemPortfolio(existing),
    };
  }

  async createPortfolioItem(
    portfolioId: number,
    input: CreatePortfolioItemInput
  ): Promise<PortfolioItemDto> {
    const itemId = this.nextItemId++;
    const item: PortfolioItemDto = {
      itemId,
      portfolioId,
      itemType: input.itemType,
      title: input.title,
      description: input.description ?? null,
      organization: input.organization ?? null,
      startDate: input.startDate ?? null,
      endDate: input.endDate ?? null,
      linkUrl: input.linkUrl ?? null,
    };
    this.portfolioItems.set(itemId, item);
    return item;
  }

  async updatePortfolioItem(
    portfolioId: number,
    itemId: number,
    input: UpdatePortfolioItemInput
  ): Promise<PortfolioItemDto | null> {
    const existing = this.portfolioItems.get(itemId);
    if (!existing || existing.portfolioId !== portfolioId) return null;
    const updated: PortfolioItemDto = {
      ...existing,
      itemType: input.itemType ?? existing.itemType,
      title: input.title ?? existing.title,
      description: input.description !== undefined ? input.description : existing.description,
      organization:
        input.organization !== undefined ? input.organization : existing.organization,
      startDate: input.startDate !== undefined ? input.startDate : existing.startDate,
      endDate: input.endDate !== undefined ? input.endDate : existing.endDate,
      linkUrl: input.linkUrl !== undefined ? input.linkUrl : existing.linkUrl,
    };
    this.portfolioItems.set(itemId, updated);
    return updated;
  }

  async deletePortfolioItem(portfolioId: number, itemId: number): Promise<boolean> {
    const existing = this.portfolioItems.get(itemId);
    if (!existing || existing.portfolioId !== portfolioId) return false;
    return this.portfolioItems.delete(itemId);
  }

  async closeExpiredPostings(now: Date): Promise<number> {
    let count = 0;
    for (const p of this.postings.values()) {
      if (p.status === 'published' && p.deadlineAt.getTime() <= now.getTime()) {
        p.status = 'closed';
        count++;
      }
    }
    return count;
  }

  private async hydrateInMemPosting(
    p: NonNullable<ReturnType<typeof this.postings.get>>
  ): Promise<PostingRecord> {
    const full = await this.accounts.getFullProfile(p.employerId);
    const emp = full?.employerProfile;
    const applicantCount = [...this.applications.values()].filter(
      (a) => a.postingId === p.postingId
    ).length;

    return {
      postingId: p.postingId,
      employerId: p.employerId,
      companyName: emp?.organizationName ?? full?.user.fullName ?? 'Employer',
      industry: emp?.industry ?? null,
      website: emp?.website ?? null,
      employerAllowsDirectOutreach: Boolean(emp?.allowsDirectOutreach),
      employerRecruitmentEmail: emp?.recruitmentEmail ?? null,
      title: p.title,
      postingType: p.postingType,
      field: p.field,
      description: p.description,
      location: p.location,
      workMode: p.workMode,
      duration: p.duration,
      isPaid: p.isPaid,
      eligibility: p.eligibility,
      screeningQuestions: [...p.screeningQuestions],
      deadlineAt: p.deadlineAt,
      recruitmentEmail: p.recruitmentEmail,
      status: p.status,
      reviewedBy: p.reviewedBy,
      reviewedAt: p.reviewedAt,
      createdAt: p.createdAt,
      skills: this.resolveSkills(p.skillIds),
      applicantCount,
    };
  }

  async listPostings(filters: PostingSearchFilters): Promise<PostingRecord[]> {
    const matched: PostingRecord[] = [];
    for (const p of this.postings.values()) {
      if (filters.status && p.status !== filters.status) continue;
      if (filters.employerId && p.employerId !== filters.employerId) continue;
      if (filters.postingType && p.postingType !== filters.postingType) continue;
      if (filters.workMode && p.workMode !== filters.workMode) continue;
      if (filters.isPaid !== undefined && p.isPaid !== filters.isPaid) continue;
      const hydrated = await this.hydrateInMemPosting(p);
      if (matchesPostingFilter(hydrated, filters)) {
        matched.push(hydrated);
      }
    }
    return matched.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getPostingById(postingId: number): Promise<PostingRecord | null> {
    const p = this.postings.get(postingId);
    if (!p) return null;
    return this.hydrateInMemPosting(p);
  }

  async createPosting(input: CreatePostingRecordInput): Promise<PostingRecord> {
    const postingId = this.nextPostingId++;
    this.postings.set(postingId, {
      postingId,
      employerId: input.employerId,
      title: input.title,
      postingType: input.postingType,
      field: input.field,
      description: input.description,
      location: input.location,
      workMode: input.workMode,
      duration: input.duration,
      isPaid: input.isPaid,
      eligibility: input.eligibility,
      screeningQuestions: [...(input.screeningQuestions ?? [])],
      deadlineAt: input.deadlineAt,
      recruitmentEmail: input.recruitmentEmail,
      status: input.status,
      reviewedBy: null,
      reviewedAt: null,
      createdAt: input.now,
      skillIds: [...new Set(input.skillIds)],
    });
    const created = await this.getPostingById(postingId);
    if (!created) throw new Error('Failed to load created posting');
    return created;
  }

  async updatePosting(
    postingId: number,
    patch: UpdatePostingRecordInput
  ): Promise<PostingRecord | null> {
    const p = this.postings.get(postingId);
    if (!p) return null;
    if (patch.title !== undefined) p.title = patch.title;
    if (patch.postingType !== undefined) p.postingType = patch.postingType;
    if (patch.field !== undefined) p.field = patch.field;
    if (patch.description !== undefined) p.description = patch.description;
    if (patch.location !== undefined) p.location = patch.location;
    if (patch.workMode !== undefined) p.workMode = patch.workMode;
    if (patch.duration !== undefined) p.duration = patch.duration;
    if (patch.isPaid !== undefined) p.isPaid = patch.isPaid;
    if (patch.eligibility !== undefined) p.eligibility = patch.eligibility;
    if (patch.screeningQuestions !== undefined) {
      p.screeningQuestions = [...patch.screeningQuestions];
    }
    if (patch.deadlineAt !== undefined) p.deadlineAt = patch.deadlineAt;
    if (patch.recruitmentEmail !== undefined) p.recruitmentEmail = patch.recruitmentEmail;
    if (patch.skillIds !== undefined) p.skillIds = [...new Set(patch.skillIds)];
    if (patch.nextStatus !== undefined) p.status = patch.nextStatus;
    return this.hydrateInMemPosting(p);
  }

  async updatePostingStatus(
    postingId: number,
    status: PostingStatus,
    reviewedBy: number | null,
    reviewedAt: Date | null
  ): Promise<PostingRecord | null> {
    const p = this.postings.get(postingId);
    if (!p) return null;
    p.status = status;
    p.reviewedBy = reviewedBy;
    p.reviewedAt = reviewedAt;
    return this.hydrateInMemPosting(p);
  }

  async createApplication(
    postingId: number,
    studentId: number,
    now: Date,
    details?: {
      applicantDescription?: string | null;
      screeningAnswers?: ScreeningAnswerDto[];
    }
  ): Promise<ApplicationRecord> {
    const dup = await this.findApplicationByPostingAndStudent(postingId, studentId);
    if (dup) {
      throw new AppError(
        409,
        ERROR_CODES.CAREER_ALREADY_APPLIED,
        'You have already applied to this posting'
      );
    }
    const applicationId = this.nextApplicationId++;
    const record: ApplicationRecord = {
      applicationId,
      postingId,
      studentId,
      status: 'applied',
      applicantDescription: details?.applicantDescription?.trim() || null,
      screeningAnswers: [...(details?.screeningAnswers ?? [])],
      appliedAt: now,
      updatedAt: now,
    };
    this.applications.set(applicationId, record);
    return record;
  }

  async getApplicationById(applicationId: number): Promise<ApplicationRecord | null> {
    return this.applications.get(applicationId) ?? null;
  }

  async findApplicationByPostingAndStudent(
    postingId: number,
    studentId: number
  ): Promise<ApplicationRecord | null> {
    return (
      [...this.applications.values()].find(
        (a) => a.postingId === postingId && a.studentId === studentId
      ) ?? null
    );
  }

  async hasStudentAppliedToEmployer(studentId: number, employerId: number): Promise<boolean> {
    for (const app of this.applications.values()) {
      if (app.studentId !== studentId) continue;
      const p = this.postings.get(app.postingId);
      if (p && p.employerId === employerId) return true;
    }
    return false;
  }

  async listApplicationsByStudent(studentId: number): Promise<ApplicationRecord[]> {
    return [...this.applications.values()]
      .filter((a) => a.studentId === studentId)
      .sort((a, b) => b.appliedAt.getTime() - a.appliedAt.getTime());
  }

  async listApplicationsByPosting(postingId: number): Promise<ApplicationRecord[]> {
    return [...this.applications.values()]
      .filter((a) => a.postingId === postingId)
      .sort((a, b) => b.appliedAt.getTime() - a.appliedAt.getTime());
  }

  async updateApplicationStatus(
    applicationId: number,
    status: ApplicationStatus,
    now: Date
  ): Promise<ApplicationRecord | null> {
    const existing = this.applications.get(applicationId);
    if (!existing) return null;
    existing.status = status;
    existing.updatedAt = now;
    return existing;
  }

  async createInterview(
    applicationId: number,
    input: {
      scheduledAt: Date;
      mode: InterviewMode;
      locationOrLink: string | null;
      notes: string | null;
    }
  ): Promise<InterviewDto> {
    const interviewId = this.nextInterviewId++;
    const dto: InterviewDto = {
      interviewId,
      applicationId,
      scheduledAt: input.scheduledAt.toISOString(),
      mode: input.mode,
      locationOrLink: input.locationOrLink,
      notes: input.notes,
    };
    this.interviews.set(interviewId, dto);
    return dto;
  }

  async listInterviewsByApplicationIds(
    applicationIds: number[]
  ): Promise<Map<number, InterviewDto[]>> {
    const map = new Map<number, InterviewDto[]>();
    const idSet = new Set(applicationIds);
    for (const iv of this.interviews.values()) {
      if (!idSet.has(iv.applicationId)) continue;
      const list = map.get(iv.applicationId) ?? [];
      list.push(iv);
      map.set(iv.applicationId, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
    }
    return map;
  }

  listAllApplications(): ApplicationRecord[] {
    return [...this.applications.values()];
  }
}
