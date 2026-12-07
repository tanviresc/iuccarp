import { and, desc, eq, sql, type SQL } from 'drizzle-orm';
import { ERROR_CODES, type AuditLogDto, type AuditOutcome } from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import { schema, type AppDatabase } from '../data-access-layer/index.js';

export interface CreateAuditLogInput {
  actorId: number | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  outcome: AuditOutcome;
  details?: Record<string, unknown> | null;
  ipAddress?: string | null;
  requestId?: string | null;
  createdAt: Date;
  retainUntil: Date;
}

export interface ListAuditLogsFilter {
  action?: string;
  outcome?: AuditOutcome;
  actorId?: number;
  limit: number;
  offset: number;
}

export interface AuditRepository {
  insert(entry: CreateAuditLogInput): Promise<AuditLogDto>;
  list(filter: ListAuditLogsFilter): Promise<{ items: AuditLogDto[]; total: number }>;
  updateNotAllowed(): never;
  deleteNotAllowed(): never;
}

function toDto(row: typeof schema.auditLog.$inferSelect): AuditLogDto {
  return {
    logId: row.logId,
    actorId: row.actorId,
    actorRole: row.actorRole,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    outcome: row.outcome,
    details: row.details ?? null,
    ipAddress: row.ipAddress,
    requestId: row.requestId,
    createdAt: row.createdAt.toISOString(),
    retainUntil: row.retainUntil.toISOString(),
  };
}

export class DrizzleAuditRepository implements AuditRepository {
  constructor(private readonly db: AppDatabase) {}

  async insert(entry: CreateAuditLogInput): Promise<AuditLogDto> {
    const [result] = await this.db.insert(schema.auditLog).values({
      actorId: entry.actorId,
      actorRole: entry.actorRole,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      outcome: entry.outcome,
      details: entry.details ?? null,
      ipAddress: entry.ipAddress ?? null,
      requestId: entry.requestId ?? null,
      createdAt: entry.createdAt,
      retainUntil: entry.retainUntil,
    });

    const [created] = await this.db
      .select()
      .from(schema.auditLog)
      .where(eq(schema.auditLog.logId, result.insertId))
      .limit(1);

    if (!created) {
      throw new Error('Failed to retrieve inserted audit_log row');
    }
    return toDto(created);
  }

  async list(filter: ListAuditLogsFilter): Promise<{ items: AuditLogDto[]; total: number }> {
    const conditions: SQL[] = [];
    if (filter.action) conditions.push(eq(schema.auditLog.action, filter.action));
    if (filter.outcome) conditions.push(eq(schema.auditLog.outcome, filter.outcome));
    if (filter.actorId !== undefined) conditions.push(eq(schema.auditLog.actorId, filter.actorId));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const rows = await this.db
      .select()
      .from(schema.auditLog)
      .where(whereClause)
      .orderBy(desc(schema.auditLog.logId))
      .limit(filter.limit)
      .offset(filter.offset);

    const [countRow] = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.auditLog)
      .where(whereClause);

    return {
      items: rows.map(toDto),
      total: Number(countRow?.count ?? 0),
    };
  }

  updateNotAllowed(): never {
    throw new AppError(405, ERROR_CODES.AUDIT_IMMUTABLE, 'audit_log is append-only; updates are prohibited');
  }

  deleteNotAllowed(): never {
    throw new AppError(405, ERROR_CODES.AUDIT_IMMUTABLE, 'audit_log is append-only; deletes are prohibited');
  }
}

export class InMemoryAuditRepository implements AuditRepository {
  private readonly rows: AuditLogDto[] = [];
  private nextId = 1;

  async insert(entry: CreateAuditLogInput): Promise<AuditLogDto> {
    const row: AuditLogDto = {
      logId: this.nextId++,
      actorId: entry.actorId,
      actorRole: entry.actorRole,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      outcome: entry.outcome,
      details: entry.details ?? null,
      ipAddress: entry.ipAddress ?? null,
      requestId: entry.requestId ?? null,
      createdAt: entry.createdAt.toISOString(),
      retainUntil: entry.retainUntil.toISOString(),
    };
    this.rows.push(row);
    return { ...row };
  }

  async list(filter: ListAuditLogsFilter): Promise<{ items: AuditLogDto[]; total: number }> {
    const filtered = this.rows.filter((r) => {
      if (filter.action && r.action !== filter.action) return false;
      if (filter.outcome && r.outcome !== filter.outcome) return false;
      if (filter.actorId !== undefined && r.actorId !== filter.actorId) return false;
      return true;
    });
    const sorted = [...filtered].sort((a, b) => b.logId - a.logId);
    return {
      items: sorted.slice(filter.offset, filter.offset + filter.limit),
      total: sorted.length,
    };
  }

  updateNotAllowed(): never {
    throw new AppError(405, ERROR_CODES.AUDIT_IMMUTABLE, 'audit_log is append-only; updates are prohibited');
  }

  deleteNotAllowed(): never {
    throw new AppError(405, ERROR_CODES.AUDIT_IMMUTABLE, 'audit_log is append-only; deletes are prohibited');
  }
}
