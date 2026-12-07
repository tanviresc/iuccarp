import { and, desc, eq, inArray, lte } from 'drizzle-orm';
import {
  ERROR_CODES,
  type ContinuationStatus,
  type CreateRaOpeningInput,
  type CreateResearchProjectInput,
  type ExpertiseProficiency,
  type RaApplicationStatus,
  type RaOpeningStatus,
  type ResearchDomainDto,
  type ResearchProjectStatus,
  type UpdateExpertiseTagsInput,
  type UpdateResearchProjectInput,
} from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { AccountRepository } from '../account-manager/account.repository.js';
import { SEED_DOMAINS } from '../capstone-manager/seed-fixtures.js';
import { schema, withTransaction, type AppDatabase } from '../data-access-layer/index.js';

export interface FacultyExpertiseTagRecord {
  facultyId: number;
  domainId: number;
  domainName: string;
  proficiency: ExpertiseProficiency;
}

export interface ResearchProjectRecord {
  rprojectId: number;
  piId: number;
  piName: string;
  title: string;
  description: string | null;
  domainId: number;
  domainName: string;
  status: ResearchProjectStatus;
  startYear: number;
  endYear: number | null;
}

export interface FacultyExpertiseProfileRecord {
  facultyId: number;
  fullName: string;
  designation: string;
  departmentName: string | null;
  isResearcher: boolean;
  expertiseTags: FacultyExpertiseTagRecord[];
  projects: ResearchProjectRecord[];
}

export interface RaOpeningRecord {
  openingId: number;
  piId: number;
  piName: string;
  rprojectId: number | null;
  projectTitle: string | null;
  title: string;
  description: string;
  requiredSkills: string | null;
  positions: number;
  deadlineAt: Date;
  status: RaOpeningStatus;
  applicantCount: number;
}

export interface RaApplicationRecord {
  raApplicationId: number;
  openingId: number;
  openingTitle: string;
  piId: number;
  piName: string;
  studentId: number;
  studentName: string;
  universityId: string | null;
  statement: string | null;
  status: RaApplicationStatus;
  teamRole: string | null;
  appliedAt: Date;
}

export interface ContinuationRequestRecord {
  requestId: number;
  rprojectId: number;
  projectTitle: string;
  piId: number;
  studentId: number;
  studentName: string;
  universityId: string | null;
  justification: string;
  status: ContinuationStatus;
  decidedBy: number | null;
  decidedAt: Date | null;
  createdAt: Date;
}

export interface ResearchRepository {
  listDomains(): Promise<ResearchDomainDto[]>;
  listFacultyExpertiseProfiles(filters: {
    domainId?: number;
    q?: string;
  }): Promise<FacultyExpertiseProfileRecord[]>;
  replaceFacultyExpertise(
    facultyId: number,
    tags: UpdateExpertiseTagsInput['tags']
  ): Promise<FacultyExpertiseTagRecord[]>;

  createResearchProject(
    piId: number,
    input: CreateResearchProjectInput
  ): Promise<ResearchProjectRecord>;
  updateResearchProject(
    rprojectId: number,
    input: UpdateResearchProjectInput
  ): Promise<ResearchProjectRecord | null>;
  getResearchProjectById(rprojectId: number): Promise<ResearchProjectRecord | null>;
  listResearchProjectsByPi(piId: number): Promise<ResearchProjectRecord[]>;
  listAllResearchProjects(): Promise<ResearchProjectRecord[]>;

  closeExpiredRaOpenings(now: Date): Promise<number>;
  listRaOpenings(filters: {
    status?: RaOpeningStatus;
    piId?: number;
    domainId?: number;
    q?: string;
  }): Promise<RaOpeningRecord[]>;
  getRaOpeningById(openingId: number): Promise<RaOpeningRecord | null>;
  createRaOpening(piId: number, input: CreateRaOpeningInput): Promise<RaOpeningRecord>;
  closeRaOpening(openingId: number): Promise<RaOpeningRecord | null>;

  createRaApplication(input: {
    openingId: number;
    studentId: number;
    statement: string | null;
    now: Date;
  }): Promise<RaApplicationRecord>;
  getRaApplicationById(raApplicationId: number): Promise<RaApplicationRecord | null>;
  findRaApplication(openingId: number, studentId: number): Promise<RaApplicationRecord | null>;
  listRaApplicationsByStudent(studentId: number): Promise<RaApplicationRecord[]>;
  listRaApplicationsByOpening(openingId: number): Promise<RaApplicationRecord[]>;
  listAllRaApplications(): Promise<RaApplicationRecord[]>;
  decideRaApplication(
    raApplicationId: number,
    status: 'accepted' | 'declined',
    teamRole: string | null
  ): Promise<RaApplicationRecord | null>;

  createContinuationRequest(input: {
    rprojectId: number;
    studentId: number;
    justification: string;
    now: Date;
  }): Promise<ContinuationRequestRecord>;
  getContinuationRequestById(requestId: number): Promise<ContinuationRequestRecord | null>;
  listContinuationRequestsByStudent(studentId: number): Promise<ContinuationRequestRecord[]>;
  listContinuationRequestsByPi(piId: number): Promise<ContinuationRequestRecord[]>;
  decideContinuationRequest(
    requestId: number,
    status: 'approved' | 'declined',
    decidedBy: number,
    decidedAt: Date
  ): Promise<ContinuationRequestRecord | null>;
}

function isMysqlDuplicateError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const anyErr = err as { code?: string; cause?: { code?: string } };
  return anyErr.code === 'ER_DUP_ENTRY' || anyErr.cause?.code === 'ER_DUP_ENTRY';
}

export class DrizzleResearchRepository implements ResearchRepository {
  constructor(private readonly db: AppDatabase) {}

  async listDomains(): Promise<ResearchDomainDto[]> {
    const rows = await this.db.select().from(schema.domain).orderBy(schema.domain.name);
    return rows.map((r) => ({ domainId: r.domainId, name: r.name }));
  }

  private async hydrateProjects(
    rows: Array<typeof schema.researchProject.$inferSelect>
  ): Promise<ResearchProjectRecord[]> {
    if (rows.length === 0) return [];
    const piIds = [...new Set(rows.map((r) => r.piId))];
    const users = await this.db
      .select({ userId: schema.user.userId, fullName: schema.user.fullName })
      .from(schema.user)
      .where(inArray(schema.user.userId, piIds));
    const userMap = new Map(users.map((u) => [u.userId, u.fullName]));

    const domains = await this.listDomains();
    const domMap = new Map(domains.map((d) => [d.domainId, d.name]));

    return rows.map((r) => ({
      rprojectId: r.rprojectId,
      piId: r.piId,
      piName: userMap.get(r.piId) ?? 'Faculty',
      title: r.title,
      description: r.description ?? null,
      domainId: r.domainId,
      domainName: domMap.get(r.domainId) ?? 'General',
      status: r.status,
      startYear: r.startYear,
      endYear: r.endYear ?? null,
    }));
  }

  async listFacultyExpertiseProfiles(filters: {
    domainId?: number;
    q?: string;
  }): Promise<FacultyExpertiseProfileRecord[]> {
    const facultyRows = await this.db
      .select({
        user: schema.user,
        faculty: schema.facultyProfile,
        deptName: schema.department.name,
      })
      .from(schema.facultyProfile)
      .innerJoin(schema.user, eq(schema.facultyProfile.userId, schema.user.userId))
      .leftJoin(
        schema.department,
        eq(schema.facultyProfile.departmentId, schema.department.departmentId)
      )
      .where(and(eq(schema.user.role, 'faculty'), eq(schema.user.status, 'active')));

    if (facultyRows.length === 0) return [];
    const facultyIds = facultyRows.map((f) => f.user.userId);

    const tagRows = await this.db
      .select({
        facultyId: schema.facultyExpertise.facultyId,
        domainId: schema.facultyExpertise.domainId,
        domainName: schema.domain.name,
        proficiency: schema.facultyExpertise.proficiency,
      })
      .from(schema.facultyExpertise)
      .innerJoin(schema.domain, eq(schema.facultyExpertise.domainId, schema.domain.domainId))
      .where(inArray(schema.facultyExpertise.facultyId, facultyIds));

    const projectRows = await this.db
      .select()
      .from(schema.researchProject)
      .where(inArray(schema.researchProject.piId, facultyIds))
      .orderBy(desc(schema.researchProject.startYear));
    const projects = await this.hydrateProjects(projectRows);

    const tagsByFaculty = new Map<number, FacultyExpertiseTagRecord[]>();
    for (const t of tagRows) {
      const list = tagsByFaculty.get(t.facultyId) ?? [];
      list.push(t);
      tagsByFaculty.set(t.facultyId, list);
    }

    const projectsByFaculty = new Map<number, ResearchProjectRecord[]>();
    for (const p of projects) {
      const list = projectsByFaculty.get(p.piId) ?? [];
      list.push(p);
      projectsByFaculty.set(p.piId, list);
    }

    return facultyRows
      .map((f) => ({
        facultyId: f.user.userId,
        fullName: f.user.fullName,
        designation: f.faculty.designation,
        departmentName: f.deptName ?? null,
        isResearcher: Boolean(f.faculty.isResearcher),
        expertiseTags: tagsByFaculty.get(f.user.userId) ?? [],
        projects: projectsByFaculty.get(f.user.userId) ?? [],
      }))
      .filter((prof) => {
        if (filters.domainId) {
          const hasTag = prof.expertiseTags.some((t) => t.domainId === filters.domainId);
          const hasProj = prof.projects.some((p) => p.domainId === filters.domainId);
          if (!hasTag && !hasProj) return false;
        }
        if (filters.q && filters.q.trim()) {
          const needle = filters.q.trim().toLowerCase();
          const hay = [
            prof.fullName,
            prof.designation,
            prof.departmentName ?? '',
            ...prof.expertiseTags.map((t) => t.domainName),
            ...prof.projects.map((p) => `${p.title} ${p.description ?? ''}`),
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(needle)) return false;
        }
        return true;
      });
  }

  async replaceFacultyExpertise(
    facultyId: number,
    tags: UpdateExpertiseTagsInput['tags']
  ): Promise<FacultyExpertiseTagRecord[]> {
    await withTransaction(this.db, async (tx) => {
      await tx
        .delete(schema.facultyExpertise)
        .where(eq(schema.facultyExpertise.facultyId, facultyId));

      const uniqueByDomain = new Map<number, ExpertiseProficiency>();
      for (const t of tags) {
        uniqueByDomain.set(t.domainId, t.proficiency);
      }
      if (uniqueByDomain.size > 0) {
        await tx.insert(schema.facultyExpertise).values(
          [...uniqueByDomain.entries()].map(([domainId, proficiency]) => ({
            facultyId,
            domainId,
            proficiency,
          }))
        );
      }
    });

    const rows = await this.db
      .select({
        facultyId: schema.facultyExpertise.facultyId,
        domainId: schema.facultyExpertise.domainId,
        domainName: schema.domain.name,
        proficiency: schema.facultyExpertise.proficiency,
      })
      .from(schema.facultyExpertise)
      .innerJoin(schema.domain, eq(schema.facultyExpertise.domainId, schema.domain.domainId))
      .where(eq(schema.facultyExpertise.facultyId, facultyId));
    return rows;
  }

  async createResearchProject(
    piId: number,
    input: CreateResearchProjectInput
  ): Promise<ResearchProjectRecord> {
    const [res] = await this.db.insert(schema.researchProject).values({
      piId,
      title: input.title,
      description: input.description ?? null,
      domainId: input.domainId,
      status: input.status,
      startYear: input.startYear,
      endYear: input.endYear ?? null,
    });
    const created = await this.getResearchProjectById(res.insertId);
    if (!created) throw new Error('Failed to load created research project');
    return created;
  }

  async updateResearchProject(
    rprojectId: number,
    input: UpdateResearchProjectInput
  ): Promise<ResearchProjectRecord | null> {
    const [existing] = await this.db
      .select()
      .from(schema.researchProject)
      .where(eq(schema.researchProject.rprojectId, rprojectId))
      .limit(1);
    if (!existing) return null;

    await this.db
      .update(schema.researchProject)
      .set({
        title: input.title ?? existing.title,
        description: input.description !== undefined ? input.description : existing.description,
        domainId: input.domainId ?? existing.domainId,
        status: input.status ?? existing.status,
        startYear: input.startYear ?? existing.startYear,
        endYear: input.endYear !== undefined ? input.endYear : existing.endYear,
      })
      .where(eq(schema.researchProject.rprojectId, rprojectId));

    return this.getResearchProjectById(rprojectId);
  }

  async getResearchProjectById(rprojectId: number): Promise<ResearchProjectRecord | null> {
    const rows = await this.db
      .select()
      .from(schema.researchProject)
      .where(eq(schema.researchProject.rprojectId, rprojectId))
      .limit(1);
    if (rows.length === 0) return null;
    const hydrated = await this.hydrateProjects(rows);
    return hydrated[0] ?? null;
  }

  async listResearchProjectsByPi(piId: number): Promise<ResearchProjectRecord[]> {
    const rows = await this.db
      .select()
      .from(schema.researchProject)
      .where(eq(schema.researchProject.piId, piId))
      .orderBy(desc(schema.researchProject.rprojectId));
    return this.hydrateProjects(rows);
  }

  async listAllResearchProjects(): Promise<ResearchProjectRecord[]> {
    const rows = await this.db
      .select()
      .from(schema.researchProject)
      .orderBy(desc(schema.researchProject.rprojectId));
    return this.hydrateProjects(rows);
  }

  async closeExpiredRaOpenings(now: Date): Promise<number> {
    const [res] = await this.db
      .update(schema.raOpening)
      .set({ status: 'closed' })
      .where(and(eq(schema.raOpening.status, 'open'), lte(schema.raOpening.deadlineAt, now)));
    return res.affectedRows;
  }

  private async hydrateOpenings(
    rows: Array<typeof schema.raOpening.$inferSelect>
  ): Promise<RaOpeningRecord[]> {
    if (rows.length === 0) return [];
    const piIds = [...new Set(rows.map((r) => r.piId))];
    const users = await this.db
      .select({ userId: schema.user.userId, fullName: schema.user.fullName })
      .from(schema.user)
      .where(inArray(schema.user.userId, piIds));
    const userMap = new Map(users.map((u) => [u.userId, u.fullName]));

    const projectIds = rows
      .map((r) => r.rprojectId)
      .filter((id): id is number => id !== null);
    const projectMap = new Map<number, { title: string; domainId: number }>();
    if (projectIds.length > 0) {
      const projRows = await this.db
        .select({
          rprojectId: schema.researchProject.rprojectId,
          title: schema.researchProject.title,
          domainId: schema.researchProject.domainId,
        })
        .from(schema.researchProject)
        .where(inArray(schema.researchProject.rprojectId, projectIds));
      for (const p of projRows) {
        projectMap.set(p.rprojectId, { title: p.title, domainId: p.domainId });
      }
    }

    const openingIds = rows.map((r) => r.openingId);
    const appRows = await this.db
      .select({ openingId: schema.raApplication.openingId })
      .from(schema.raApplication)
      .where(inArray(schema.raApplication.openingId, openingIds));
    const countMap = new Map<number, number>();
    for (const a of appRows) {
      countMap.set(a.openingId, (countMap.get(a.openingId) ?? 0) + 1);
    }

    return rows.map((r) => ({
      openingId: r.openingId,
      piId: r.piId,
      piName: userMap.get(r.piId) ?? 'Faculty',
      rprojectId: r.rprojectId ?? null,
      projectTitle: r.rprojectId ? (projectMap.get(r.rprojectId)?.title ?? null) : null,
      title: r.title,
      description: r.description,
      requiredSkills: r.requiredSkills ?? null,
      positions: r.positions,
      deadlineAt: r.deadlineAt,
      status: r.status,
      applicantCount: countMap.get(r.openingId) ?? 0,
    }));
  }

  async listRaOpenings(filters: {
    status?: RaOpeningStatus;
    piId?: number;
    domainId?: number;
    q?: string;
  }): Promise<RaOpeningRecord[]> {
    const conditions = [];
    if (filters.status) conditions.push(eq(schema.raOpening.status, filters.status));
    if (filters.piId) conditions.push(eq(schema.raOpening.piId, filters.piId));

    const query = this.db.select().from(schema.raOpening);
    const rows =
      conditions.length > 0
        ? await query.where(and(...conditions)).orderBy(desc(schema.raOpening.openingId))
        : await query.orderBy(desc(schema.raOpening.openingId));

    const hydrated = await this.hydrateOpenings(rows);

    let projectDomainMap: Map<number, number> | null = null;
    if (filters.domainId) {
      const allProjs = await this.db
        .select({
          rprojectId: schema.researchProject.rprojectId,
          domainId: schema.researchProject.domainId,
        })
        .from(schema.researchProject);
      projectDomainMap = new Map(allProjs.map((p) => [p.rprojectId, p.domainId]));
    }

    return hydrated.filter((o) => {
      if (filters.domainId && projectDomainMap) {
        const dId = o.rprojectId ? projectDomainMap.get(o.rprojectId) : undefined;
        if (dId !== filters.domainId) return false;
      }
      if (filters.q && filters.q.trim()) {
        const needle = filters.q.trim().toLowerCase();
        const hay = [
          o.title,
          o.description,
          o.requiredSkills ?? '',
          o.piName,
          o.projectTitle ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }

  async getRaOpeningById(openingId: number): Promise<RaOpeningRecord | null> {
    const rows = await this.db
      .select()
      .from(schema.raOpening)
      .where(eq(schema.raOpening.openingId, openingId))
      .limit(1);
    if (rows.length === 0) return null;
    const hydrated = await this.hydrateOpenings(rows);
    return hydrated[0] ?? null;
  }

  async createRaOpening(piId: number, input: CreateRaOpeningInput): Promise<RaOpeningRecord> {
    const [res] = await this.db.insert(schema.raOpening).values({
      piId,
      rprojectId: input.rprojectId ?? null,
      title: input.title,
      description: input.description,
      requiredSkills: input.requiredSkills ?? null,
      positions: input.positions,
      deadlineAt: new Date(input.deadlineAt),
      status: 'open',
    });
    const created = await this.getRaOpeningById(res.insertId);
    if (!created) throw new Error('Failed to load created RA opening');
    return created;
  }

  async closeRaOpening(openingId: number): Promise<RaOpeningRecord | null> {
    await this.db
      .update(schema.raOpening)
      .set({ status: 'closed' })
      .where(eq(schema.raOpening.openingId, openingId));
    return this.getRaOpeningById(openingId);
  }

  private async hydrateRaApplications(
    rows: Array<typeof schema.raApplication.$inferSelect>
  ): Promise<RaApplicationRecord[]> {
    if (rows.length === 0) return [];
    const openingIds = [...new Set(rows.map((r) => r.openingId))];
    const openings = await this.db
      .select()
      .from(schema.raOpening)
      .where(inArray(schema.raOpening.openingId, openingIds));
    const opMap = new Map(openings.map((o) => [o.openingId, o]));

    const userIds = [
      ...new Set([
        ...rows.map((r) => r.studentId),
        ...openings.map((o) => o.piId),
      ]),
    ];
    const users = await this.db
      .select({
        userId: schema.user.userId,
        fullName: schema.user.fullName,
        universityId: schema.user.universityId,
      })
      .from(schema.user)
      .where(inArray(schema.user.userId, userIds));
    const userMap = new Map(users.map((u) => [u.userId, u]));

    return rows.map((r) => {
      const op = opMap.get(r.openingId);
      const student = userMap.get(r.studentId);
      const pi = op ? userMap.get(op.piId) : undefined;
      return {
        raApplicationId: r.raApplicationId,
        openingId: r.openingId,
        openingTitle: op?.title ?? 'RA Position',
        piId: op?.piId ?? 0,
        piName: pi?.fullName ?? 'PI',
        studentId: r.studentId,
        studentName: student?.fullName ?? 'Student',
        universityId: student?.universityId ?? null,
        statement: r.statement ?? null,
        status: r.status,
        teamRole: r.teamRole ?? null,
        appliedAt: r.appliedAt,
      };
    });
  }

  async createRaApplication(input: {
    openingId: number;
    studentId: number;
    statement: string | null;
    now: Date;
  }): Promise<RaApplicationRecord> {
    try {
      const [res] = await this.db.insert(schema.raApplication).values({
        openingId: input.openingId,
        studentId: input.studentId,
        statement: input.statement,
        status: 'pending',
        teamRole: null,
        appliedAt: input.now,
      });
      const created = await this.getRaApplicationById(res.insertId);
      if (!created) throw new Error('Failed to load created RA application');
      return created;
    } catch (err) {
      if (isMysqlDuplicateError(err)) {
        throw new AppError(
          409,
          ERROR_CODES.RESEARCH_ALREADY_APPLIED,
          'You have already applied to this RA opening'
        );
      }
      throw err;
    }
  }

  async getRaApplicationById(raApplicationId: number): Promise<RaApplicationRecord | null> {
    const rows = await this.db
      .select()
      .from(schema.raApplication)
      .where(eq(schema.raApplication.raApplicationId, raApplicationId))
      .limit(1);
    if (rows.length === 0) return null;
    const hydrated = await this.hydrateRaApplications(rows);
    return hydrated[0] ?? null;
  }

  async findRaApplication(
    openingId: number,
    studentId: number
  ): Promise<RaApplicationRecord | null> {
    const rows = await this.db
      .select()
      .from(schema.raApplication)
      .where(
        and(
          eq(schema.raApplication.openingId, openingId),
          eq(schema.raApplication.studentId, studentId)
        )
      )
      .limit(1);
    if (rows.length === 0) return null;
    const hydrated = await this.hydrateRaApplications(rows);
    return hydrated[0] ?? null;
  }

  async listRaApplicationsByStudent(studentId: number): Promise<RaApplicationRecord[]> {
    const rows = await this.db
      .select()
      .from(schema.raApplication)
      .where(eq(schema.raApplication.studentId, studentId))
      .orderBy(desc(schema.raApplication.appliedAt));
    return this.hydrateRaApplications(rows);
  }

  async listRaApplicationsByOpening(openingId: number): Promise<RaApplicationRecord[]> {
    const rows = await this.db
      .select()
      .from(schema.raApplication)
      .where(eq(schema.raApplication.openingId, openingId))
      .orderBy(desc(schema.raApplication.appliedAt));
    return this.hydrateRaApplications(rows);
  }

  async listAllRaApplications(): Promise<RaApplicationRecord[]> {
    const rows = await this.db.select().from(schema.raApplication);
    return this.hydrateRaApplications(rows);
  }

  async decideRaApplication(
    raApplicationId: number,
    status: 'accepted' | 'declined',
    teamRole: string | null
  ): Promise<RaApplicationRecord | null> {
    await this.db
      .update(schema.raApplication)
      .set({
        status,
        teamRole: status === 'accepted' ? teamRole : null,
      })
      .where(eq(schema.raApplication.raApplicationId, raApplicationId));
    return this.getRaApplicationById(raApplicationId);
  }

  private async hydrateContinuationRows(
    rows: Array<typeof schema.continuationRequest.$inferSelect>
  ): Promise<ContinuationRequestRecord[]> {
    if (rows.length === 0) return [];
    const projIds = [...new Set(rows.map((r) => r.rprojectId))];
    const projects = await this.db
      .select({
        rprojectId: schema.researchProject.rprojectId,
        title: schema.researchProject.title,
        piId: schema.researchProject.piId,
      })
      .from(schema.researchProject)
      .where(inArray(schema.researchProject.rprojectId, projIds));
    const projMap = new Map(projects.map((p) => [p.rprojectId, p]));

    const studentIds = [...new Set(rows.map((r) => r.studentId))];
    const students = await this.db
      .select({
        userId: schema.user.userId,
        fullName: schema.user.fullName,
        universityId: schema.user.universityId,
      })
      .from(schema.user)
      .where(inArray(schema.user.userId, studentIds));
    const studentMap = new Map(students.map((s) => [s.userId, s]));

    return rows.map((r) => {
      const p = projMap.get(r.rprojectId);
      const st = studentMap.get(r.studentId);
      return {
        requestId: r.requestId,
        rprojectId: r.rprojectId,
        projectTitle: p?.title ?? 'Research Project',
        piId: p?.piId ?? 0,
        studentId: r.studentId,
        studentName: st?.fullName ?? 'Student',
        universityId: st?.universityId ?? null,
        justification: r.justification,
        status: r.status,
        decidedBy: r.decidedBy ?? null,
        decidedAt: r.decidedAt ?? null,
        createdAt: r.createdAt,
      };
    });
  }

  async createContinuationRequest(input: {
    rprojectId: number;
    studentId: number;
    justification: string;
    now: Date;
  }): Promise<ContinuationRequestRecord> {
    const [res] = await this.db.insert(schema.continuationRequest).values({
      rprojectId: input.rprojectId,
      studentId: input.studentId,
      justification: input.justification,
      status: 'pending',
      decidedBy: null,
      decidedAt: null,
      createdAt: input.now,
    });
    const created = await this.getContinuationRequestById(res.insertId);
    if (!created) throw new Error('Failed to load continuation request');
    return created;
  }

  async getContinuationRequestById(
    requestId: number
  ): Promise<ContinuationRequestRecord | null> {
    const rows = await this.db
      .select()
      .from(schema.continuationRequest)
      .where(eq(schema.continuationRequest.requestId, requestId))
      .limit(1);
    if (rows.length === 0) return null;
    const hydrated = await this.hydrateContinuationRows(rows);
    return hydrated[0] ?? null;
  }

  async listContinuationRequestsByStudent(
    studentId: number
  ): Promise<ContinuationRequestRecord[]> {
    const rows = await this.db
      .select()
      .from(schema.continuationRequest)
      .where(eq(schema.continuationRequest.studentId, studentId))
      .orderBy(desc(schema.continuationRequest.createdAt));
    return this.hydrateContinuationRows(rows);
  }

  async listContinuationRequestsByPi(piId: number): Promise<ContinuationRequestRecord[]> {
    const piProjects = await this.db
      .select({ rprojectId: schema.researchProject.rprojectId })
      .from(schema.researchProject)
      .where(eq(schema.researchProject.piId, piId));
    if (piProjects.length === 0) return [];
    const rows = await this.db
      .select()
      .from(schema.continuationRequest)
      .where(
        inArray(
          schema.continuationRequest.rprojectId,
          piProjects.map((p) => p.rprojectId)
        )
      )
      .orderBy(desc(schema.continuationRequest.createdAt));
    return this.hydrateContinuationRows(rows);
  }

  async decideContinuationRequest(
    requestId: number,
    status: 'approved' | 'declined',
    decidedBy: number,
    decidedAt: Date
  ): Promise<ContinuationRequestRecord | null> {
    await this.db
      .update(schema.continuationRequest)
      .set({ status, decidedBy, decidedAt })
      .where(eq(schema.continuationRequest.requestId, requestId));
    return this.getContinuationRequestById(requestId);
  }
}

export class InMemoryResearchRepository implements ResearchRepository {
  private readonly domains: ResearchDomainDto[] = SEED_DOMAINS.map((name, i) => ({
    domainId: i + 1,
    name,
  }));

  private nextProjectId = 1;
  private nextOpeningId = 1;
  private nextAppId = 1;
  private nextContId = 1;

  private readonly knownFacultyIds = new Set<number>();
  private readonly expertiseByFaculty = new Map<
    number,
    Array<{ domainId: number; proficiency: ExpertiseProficiency }>
  >();
  private readonly projects = new Map<
    number,
    {
      rprojectId: number;
      piId: number;
      title: string;
      description: string | null;
      domainId: number;
      status: ResearchProjectStatus;
      startYear: number;
      endYear: number | null;
    }
  >();
  private readonly openings = new Map<
    number,
    {
      openingId: number;
      piId: number;
      rprojectId: number | null;
      title: string;
      description: string;
      requiredSkills: string | null;
      positions: number;
      deadlineAt: Date;
      status: RaOpeningStatus;
    }
  >();
  private readonly raApplications = new Map<
    number,
    {
      raApplicationId: number;
      openingId: number;
      studentId: number;
      statement: string | null;
      status: RaApplicationStatus;
      teamRole: string | null;
      appliedAt: Date;
    }
  >();
  private readonly continuations = new Map<
    number,
    {
      requestId: number;
      rprojectId: number;
      studentId: number;
      justification: string;
      status: ContinuationStatus;
      decidedBy: number | null;
      decidedAt: Date | null;
      createdAt: Date;
    }
  >();

  constructor(
    private readonly accounts: AccountRepository,
    initialFacultyIds: number[] = []
  ) {
    for (const id of initialFacultyIds) {
      this.knownFacultyIds.add(id);
    }
  }

  async listDomains(): Promise<ResearchDomainDto[]> {
    return [...this.domains];
  }

  private domainName(domainId: number): string {
    return this.domains.find((d) => d.domainId === domainId)?.name ?? 'General';
  }

  private async hydrateProject(
    p: NonNullable<ReturnType<typeof this.projects.get>>
  ): Promise<ResearchProjectRecord> {
    const pi = await this.accounts.findById(p.piId);
    return {
      rprojectId: p.rprojectId,
      piId: p.piId,
      piName: pi?.fullName ?? 'Faculty',
      title: p.title,
      description: p.description,
      domainId: p.domainId,
      domainName: this.domainName(p.domainId),
      status: p.status,
      startYear: p.startYear,
      endYear: p.endYear,
    };
  }

  async listFacultyExpertiseProfiles(filters: {
    domainId?: number;
    q?: string;
  }): Promise<FacultyExpertiseProfileRecord[]> {
    const out: FacultyExpertiseProfileRecord[] = [];
    for (const fId of this.knownFacultyIds) {
      const full = await this.accounts.getFullProfile(fId);
      if (!full || full.user.role !== 'faculty' || full.user.status !== 'active' || !full.facultyProfile) {
        continue;
      }
      const tags = (this.expertiseByFaculty.get(fId) ?? []).map((t) => ({
        facultyId: fId,
        domainId: t.domainId,
        domainName: this.domainName(t.domainId),
        proficiency: t.proficiency,
      }));
      const rawProjs = [...this.projects.values()].filter((p) => p.piId === fId);
      const projects = await Promise.all(rawProjs.map((p) => this.hydrateProject(p)));
      const prof: FacultyExpertiseProfileRecord = {
        facultyId: fId,
        fullName: full.user.fullName,
        designation: full.facultyProfile.designation,
        departmentName: full.facultyProfile.departmentName ?? null,
        isResearcher: full.facultyProfile.isResearcher,
        expertiseTags: tags,
        projects,
      };
      if (filters.domainId) {
        const matchTag = prof.expertiseTags.some((t) => t.domainId === filters.domainId);
        const matchProj = prof.projects.some((p) => p.domainId === filters.domainId);
        if (!matchTag && !matchProj) continue;
      }
      if (filters.q && filters.q.trim()) {
        const needle = filters.q.trim().toLowerCase();
        const hay = [
          prof.fullName,
          prof.designation,
          prof.departmentName ?? '',
          ...prof.expertiseTags.map((t) => t.domainName),
          ...prof.projects.map((p) => `${p.title} ${p.description ?? ''}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(needle)) continue;
      }
      out.push(prof);
    }
    return out;
  }

  async replaceFacultyExpertise(
    facultyId: number,
    tags: UpdateExpertiseTagsInput['tags']
  ): Promise<FacultyExpertiseTagRecord[]> {
    this.knownFacultyIds.add(facultyId);
    const dedup = new Map<number, ExpertiseProficiency>();
    for (const t of tags) dedup.set(t.domainId, t.proficiency);
    const list = [...dedup.entries()].map(([domainId, proficiency]) => ({ domainId, proficiency }));
    this.expertiseByFaculty.set(facultyId, list);
    return list.map((t) => ({
      facultyId,
      domainId: t.domainId,
      domainName: this.domainName(t.domainId),
      proficiency: t.proficiency,
    }));
  }

  async createResearchProject(
    piId: number,
    input: CreateResearchProjectInput
  ): Promise<ResearchProjectRecord> {
    this.knownFacultyIds.add(piId);
    const rprojectId = this.nextProjectId++;
    const rec = {
      rprojectId,
      piId,
      title: input.title,
      description: input.description ?? null,
      domainId: input.domainId,
      status: input.status,
      startYear: input.startYear,
      endYear: input.endYear ?? null,
    };
    this.projects.set(rprojectId, rec);
    return this.hydrateProject(rec);
  }

  async updateResearchProject(
    rprojectId: number,
    input: UpdateResearchProjectInput
  ): Promise<ResearchProjectRecord | null> {
    const p = this.projects.get(rprojectId);
    if (!p) return null;
    if (input.title !== undefined) p.title = input.title;
    if (input.description !== undefined) p.description = input.description;
    if (input.domainId !== undefined) p.domainId = input.domainId;
    if (input.status !== undefined) p.status = input.status;
    if (input.startYear !== undefined) p.startYear = input.startYear;
    if (input.endYear !== undefined) p.endYear = input.endYear;
    return this.hydrateProject(p);
  }

  async getResearchProjectById(rprojectId: number): Promise<ResearchProjectRecord | null> {
    const p = this.projects.get(rprojectId);
    return p ? this.hydrateProject(p) : null;
  }

  async listResearchProjectsByPi(piId: number): Promise<ResearchProjectRecord[]> {
    const rows = [...this.projects.values()]
      .filter((p) => p.piId === piId)
      .sort((a, b) => b.rprojectId - a.rprojectId);
    return Promise.all(rows.map((p) => this.hydrateProject(p)));
  }

  async listAllResearchProjects(): Promise<ResearchProjectRecord[]> {
    const rows = [...this.projects.values()].sort((a, b) => b.rprojectId - a.rprojectId);
    return Promise.all(rows.map((p) => this.hydrateProject(p)));
  }

  async closeExpiredRaOpenings(now: Date): Promise<number> {
    let count = 0;
    for (const op of this.openings.values()) {
      if (op.status === 'open' && op.deadlineAt.getTime() <= now.getTime()) {
        op.status = 'closed';
        count++;
      }
    }
    return count;
  }

  private async hydrateOpening(
    op: NonNullable<ReturnType<typeof this.openings.get>>
  ): Promise<RaOpeningRecord> {
    const pi = await this.accounts.findById(op.piId);
    const proj = op.rprojectId ? this.projects.get(op.rprojectId) : undefined;
    const applicantCount = [...this.raApplications.values()].filter(
      (a) => a.openingId === op.openingId
    ).length;
    return {
      openingId: op.openingId,
      piId: op.piId,
      piName: pi?.fullName ?? 'Faculty',
      rprojectId: op.rprojectId,
      projectTitle: proj?.title ?? null,
      title: op.title,
      description: op.description,
      requiredSkills: op.requiredSkills,
      positions: op.positions,
      deadlineAt: op.deadlineAt,
      status: op.status,
      applicantCount,
    };
  }

  async listRaOpenings(filters: {
    status?: RaOpeningStatus;
    piId?: number;
    domainId?: number;
    q?: string;
  }): Promise<RaOpeningRecord[]> {
    const out: RaOpeningRecord[] = [];
    for (const op of [...this.openings.values()].sort((a, b) => b.openingId - a.openingId)) {
      if (filters.status && op.status !== filters.status) continue;
      if (filters.piId && op.piId !== filters.piId) continue;
      if (filters.domainId) {
        const proj = op.rprojectId ? this.projects.get(op.rprojectId) : undefined;
        if (!proj || proj.domainId !== filters.domainId) continue;
      }
      const hydrated = await this.hydrateOpening(op);
      if (filters.q && filters.q.trim()) {
        const needle = filters.q.trim().toLowerCase();
        const hay = [
          hydrated.title,
          hydrated.description,
          hydrated.requiredSkills ?? '',
          hydrated.piName,
          hydrated.projectTitle ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(needle)) continue;
      }
      out.push(hydrated);
    }
    return out;
  }

  async getRaOpeningById(openingId: number): Promise<RaOpeningRecord | null> {
    const op = this.openings.get(openingId);
    return op ? this.hydrateOpening(op) : null;
  }

  async createRaOpening(piId: number, input: CreateRaOpeningInput): Promise<RaOpeningRecord> {
    const openingId = this.nextOpeningId++;
    const rec = {
      openingId,
      piId,
      rprojectId: input.rprojectId ?? null,
      title: input.title,
      description: input.description,
      requiredSkills: input.requiredSkills ?? null,
      positions: input.positions,
      deadlineAt: new Date(input.deadlineAt),
      status: 'open' as const,
    };
    this.openings.set(openingId, rec);
    return this.hydrateOpening(rec);
  }

  async closeRaOpening(openingId: number): Promise<RaOpeningRecord | null> {
    const op = this.openings.get(openingId);
    if (!op) return null;
    op.status = 'closed';
    return this.hydrateOpening(op);
  }

  private async hydrateRaApp(
    app: NonNullable<ReturnType<typeof this.raApplications.get>>
  ): Promise<RaApplicationRecord> {
    const op = this.openings.get(app.openingId);
    const pi = op ? await this.accounts.findById(op.piId) : null;
    const student = await this.accounts.findById(app.studentId);
    return {
      raApplicationId: app.raApplicationId,
      openingId: app.openingId,
      openingTitle: op?.title ?? 'RA Position',
      piId: op?.piId ?? 0,
      piName: pi?.fullName ?? 'PI',
      studentId: app.studentId,
      studentName: student?.fullName ?? 'Student',
      universityId: student?.universityId ?? null,
      statement: app.statement,
      status: app.status,
      teamRole: app.teamRole,
      appliedAt: app.appliedAt,
    };
  }

  async createRaApplication(input: {
    openingId: number;
    studentId: number;
    statement: string | null;
    now: Date;
  }): Promise<RaApplicationRecord> {
    const dup = await this.findRaApplication(input.openingId, input.studentId);
    if (dup) {
      throw new AppError(
        409,
        ERROR_CODES.RESEARCH_ALREADY_APPLIED,
        'You have already applied to this RA opening'
      );
    }
    const raApplicationId = this.nextAppId++;
    const rec = {
      raApplicationId,
      openingId: input.openingId,
      studentId: input.studentId,
      statement: input.statement,
      status: 'pending' as const,
      teamRole: null,
      appliedAt: input.now,
    };
    this.raApplications.set(raApplicationId, rec);
    return this.hydrateRaApp(rec);
  }

  async getRaApplicationById(raApplicationId: number): Promise<RaApplicationRecord | null> {
    const rec = this.raApplications.get(raApplicationId);
    return rec ? this.hydrateRaApp(rec) : null;
  }

  async findRaApplication(
    openingId: number,
    studentId: number
  ): Promise<RaApplicationRecord | null> {
    const rec = [...this.raApplications.values()].find(
      (a) => a.openingId === openingId && a.studentId === studentId
    );
    return rec ? this.hydrateRaApp(rec) : null;
  }

  async listRaApplicationsByStudent(studentId: number): Promise<RaApplicationRecord[]> {
    const rows = [...this.raApplications.values()]
      .filter((a) => a.studentId === studentId)
      .sort((a, b) => b.appliedAt.getTime() - a.appliedAt.getTime());
    return Promise.all(rows.map((a) => this.hydrateRaApp(a)));
  }

  async listRaApplicationsByOpening(openingId: number): Promise<RaApplicationRecord[]> {
    const rows = [...this.raApplications.values()]
      .filter((a) => a.openingId === openingId)
      .sort((a, b) => b.appliedAt.getTime() - a.appliedAt.getTime());
    return Promise.all(rows.map((a) => this.hydrateRaApp(a)));
  }

  async listAllRaApplications(): Promise<RaApplicationRecord[]> {
    return Promise.all([...this.raApplications.values()].map((a) => this.hydrateRaApp(a)));
  }

  async decideRaApplication(
    raApplicationId: number,
    status: 'accepted' | 'declined',
    teamRole: string | null
  ): Promise<RaApplicationRecord | null> {
    const rec = this.raApplications.get(raApplicationId);
    if (!rec) return null;
    rec.status = status;
    rec.teamRole = status === 'accepted' ? teamRole : null;
    return this.hydrateRaApp(rec);
  }

  private async hydrateContinuation(
    c: NonNullable<ReturnType<typeof this.continuations.get>>
  ): Promise<ContinuationRequestRecord> {
    const proj = this.projects.get(c.rprojectId);
    const student = await this.accounts.findById(c.studentId);
    return {
      requestId: c.requestId,
      rprojectId: c.rprojectId,
      projectTitle: proj?.title ?? 'Research Project',
      piId: proj?.piId ?? 0,
      studentId: c.studentId,
      studentName: student?.fullName ?? 'Student',
      universityId: student?.universityId ?? null,
      justification: c.justification,
      status: c.status,
      decidedBy: c.decidedBy,
      decidedAt: c.decidedAt,
      createdAt: c.createdAt,
    };
  }

  async createContinuationRequest(input: {
    rprojectId: number;
    studentId: number;
    justification: string;
    now: Date;
  }): Promise<ContinuationRequestRecord> {
    const requestId = this.nextContId++;
    const rec = {
      requestId,
      rprojectId: input.rprojectId,
      studentId: input.studentId,
      justification: input.justification,
      status: 'pending' as const,
      decidedBy: null,
      decidedAt: null,
      createdAt: input.now,
    };
    this.continuations.set(requestId, rec);
    return this.hydrateContinuation(rec);
  }

  async getContinuationRequestById(
    requestId: number
  ): Promise<ContinuationRequestRecord | null> {
    const rec = this.continuations.get(requestId);
    return rec ? this.hydrateContinuation(rec) : null;
  }

  async listContinuationRequestsByStudent(
    studentId: number
  ): Promise<ContinuationRequestRecord[]> {
    const rows = [...this.continuations.values()]
      .filter((c) => c.studentId === studentId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return Promise.all(rows.map((c) => this.hydrateContinuation(c)));
  }

  async listContinuationRequestsByPi(piId: number): Promise<ContinuationRequestRecord[]> {
    const rows = [...this.continuations.values()]
      .filter((c) => this.projects.get(c.rprojectId)?.piId === piId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return Promise.all(rows.map((c) => this.hydrateContinuation(c)));
  }

  async decideContinuationRequest(
    requestId: number,
    status: 'approved' | 'declined',
    decidedBy: number,
    decidedAt: Date
  ): Promise<ContinuationRequestRecord | null> {
    const rec = this.continuations.get(requestId);
    if (!rec) return null;
    rec.status = status;
    rec.decidedBy = decidedBy;
    rec.decidedAt = decidedAt;
    return this.hydrateContinuation(rec);
  }
}
