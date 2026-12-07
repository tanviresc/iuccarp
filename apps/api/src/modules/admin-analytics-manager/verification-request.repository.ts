import { and, desc, eq, type SQL } from 'drizzle-orm';
import type {
  VerificationRequestItemDto,
  VerificationRequestStatus,
  VerificationRequestType,
} from '@iuccarp/shared';
import type { AccountRepository } from '../account-manager/account.repository.js';
import type { DepartmentRepository } from '../account-manager/department.repository.js';
import { schema, type AppDatabase } from '../data-access-layer/index.js';

export interface VerificationRequestRecord {
  requestId: number;
  userId: number;
  requestType: VerificationRequestType;
  status: VerificationRequestStatus;
  submittedAt: Date;
  reviewedBy: number | null;
  reviewedAt: Date | null;
  decisionReason: string | null;
}

export interface ListVerificationRequestsFilter {
  status?: VerificationRequestStatus;
  requestType?: VerificationRequestType;
}

export interface VerificationRequestRepository {
  create(input: {
    userId: number;
    requestType: VerificationRequestType;
    submittedAt: Date;
  }): Promise<VerificationRequestRecord>;
  findById(requestId: number): Promise<VerificationRequestRecord | null>;
  findPendingByUserId(userId: number): Promise<VerificationRequestRecord | null>;
  list(filter: ListVerificationRequestsFilter): Promise<VerificationRequestItemDto[]>;
  recordDecision(input: {
    requestId: number;
    status: 'approved' | 'rejected';
    reviewedBy: number;
    reviewedAt: Date;
    decisionReason: string | null;
  }): Promise<VerificationRequestRecord>;
}

async function hydrateItem(
  row: VerificationRequestRecord,
  accountRepo: AccountRepository,
  departmentRepo: DepartmentRepository
): Promise<VerificationRequestItemDto | null> {
  const full = await accountRepo.getFullProfile(row.userId);
  if (!full) return null;

  let departmentName: string | null = full.facultyProfile?.departmentName ?? full.studentProfile?.departmentName ?? null;
  if (!departmentName) {
    const deptId = full.facultyProfile?.departmentId ?? full.studentProfile?.departmentId;
    if (deptId) {
      departmentName = (await departmentRepo.findById(deptId))?.name ?? null;
    }
  }

  return {
    requestId: row.requestId,
    userId: row.userId,
    requestType: row.requestType,
    status: row.status,
    submittedAt: row.submittedAt.toISOString(),
    reviewedBy: row.reviewedBy,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    decisionReason: row.decisionReason,
    applicant: {
      email: full.user.email,
      personalEmail: full.user.personalEmail,
      fullName: full.user.fullName,
      role: full.user.role,
      universityId: full.user.universityId,
      accountStatus: full.user.status,
      departmentName,
      designation: full.facultyProfile?.designation ?? null,
      isResearcher: full.facultyProfile?.isResearcher ?? null,
      organizationName: full.employerProfile?.organizationName ?? null,
      officialEmail: full.employerProfile?.officialEmail ?? null,
      batchYear: full.alumniProfile?.batchYear ?? null,
      graduationYear: full.alumniProfile?.graduationYear ?? null,
    },
  };
}

export class DrizzleVerificationRequestRepository implements VerificationRequestRepository {
  constructor(
    private readonly db: AppDatabase,
    private readonly accountRepo: AccountRepository,
    private readonly departmentRepo: DepartmentRepository
  ) {}

  async create(input: {
    userId: number;
    requestType: VerificationRequestType;
    submittedAt: Date;
  }): Promise<VerificationRequestRecord> {
    const [res] = await this.db.insert(schema.verificationRequest).values({
      userId: input.userId,
      requestType: input.requestType,
      status: 'pending',
      submittedAt: input.submittedAt,
      reviewedBy: null,
      reviewedAt: null,
      decisionReason: null,
    });
    const created = await this.findById(res.insertId);
    if (!created) throw new Error('Failed to load created verification_request');
    return created;
  }

  async findById(requestId: number): Promise<VerificationRequestRecord | null> {
    const rows = await this.db
      .select()
      .from(schema.verificationRequest)
      .where(eq(schema.verificationRequest.requestId, requestId))
      .limit(1);
    return rows[0] ?? null;
  }

  async findPendingByUserId(userId: number): Promise<VerificationRequestRecord | null> {
    const rows = await this.db
      .select()
      .from(schema.verificationRequest)
      .where(
        and(
          eq(schema.verificationRequest.userId, userId),
          eq(schema.verificationRequest.status, 'pending')
        )
      )
      .orderBy(desc(schema.verificationRequest.requestId))
      .limit(1);
    return rows[0] ?? null;
  }

  async list(filter: ListVerificationRequestsFilter): Promise<VerificationRequestItemDto[]> {
    const conditions: SQL[] = [];
    if (filter.status) conditions.push(eq(schema.verificationRequest.status, filter.status));
    if (filter.requestType) conditions.push(eq(schema.verificationRequest.requestType, filter.requestType));

    const rows = await this.db
      .select()
      .from(schema.verificationRequest)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(schema.verificationRequest.requestId));

    const items: VerificationRequestItemDto[] = [];
    for (const row of rows) {
      const hydrated = await hydrateItem(row, this.accountRepo, this.departmentRepo);
      if (hydrated) items.push(hydrated);
    }
    return items;
  }

  async recordDecision(input: {
    requestId: number;
    status: 'approved' | 'rejected';
    reviewedBy: number;
    reviewedAt: Date;
    decisionReason: string | null;
  }): Promise<VerificationRequestRecord> {
    await this.db
      .update(schema.verificationRequest)
      .set({
        status: input.status,
        reviewedBy: input.reviewedBy,
        reviewedAt: input.reviewedAt,
        decisionReason: input.decisionReason,
      })
      .where(eq(schema.verificationRequest.requestId, input.requestId));

    const updated = await this.findById(input.requestId);
    if (!updated) throw new Error('Failed to load updated verification_request');
    return updated;
  }
}

export class InMemoryVerificationRequestRepository implements VerificationRequestRepository {
  private readonly rows: VerificationRequestRecord[] = [];
  private nextId = 1;

  constructor(
    private readonly accountRepo: AccountRepository,
    private readonly departmentRepo: DepartmentRepository,
    initial: VerificationRequestRecord[] = []
  ) {
    for (const r of initial) {
      this.rows.push({ ...r });
      if (r.requestId >= this.nextId) this.nextId = r.requestId + 1;
    }
  }

  async create(input: {
    userId: number;
    requestType: VerificationRequestType;
    submittedAt: Date;
  }): Promise<VerificationRequestRecord> {
    const row: VerificationRequestRecord = {
      requestId: this.nextId++,
      userId: input.userId,
      requestType: input.requestType,
      status: 'pending',
      submittedAt: input.submittedAt,
      reviewedBy: null,
      reviewedAt: null,
      decisionReason: null,
    };
    this.rows.push(row);
    return { ...row };
  }

  async findById(requestId: number): Promise<VerificationRequestRecord | null> {
    const found = this.rows.find((r) => r.requestId === requestId);
    return found ? { ...found } : null;
  }

  async findPendingByUserId(userId: number): Promise<VerificationRequestRecord | null> {
    for (let i = this.rows.length - 1; i >= 0; i--) {
      const r = this.rows[i]!;
      if (r.userId === userId && r.status === 'pending') {
        return { ...r };
      }
    }
    return null;
  }

  async list(filter: ListVerificationRequestsFilter): Promise<VerificationRequestItemDto[]> {
    const filtered = this.rows
      .filter((r) => {
        if (filter.status && r.status !== filter.status) return false;
        if (filter.requestType && r.requestType !== filter.requestType) return false;
        return true;
      })
      .sort((a, b) => b.requestId - a.requestId);

    const items: VerificationRequestItemDto[] = [];
    for (const row of filtered) {
      const hydrated = await hydrateItem(row, this.accountRepo, this.departmentRepo);
      if (hydrated) items.push(hydrated);
    }
    return items;
  }

  async recordDecision(input: {
    requestId: number;
    status: 'approved' | 'rejected';
    reviewedBy: number;
    reviewedAt: Date;
    decisionReason: string | null;
  }): Promise<VerificationRequestRecord> {
    const found = this.rows.find((r) => r.requestId === input.requestId);
    if (!found) throw new Error('Verification request not found');
    found.status = input.status;
    found.reviewedBy = input.reviewedBy;
    found.reviewedAt = input.reviewedAt;
    found.decisionReason = input.decisionReason;
    return { ...found };
  }
}
