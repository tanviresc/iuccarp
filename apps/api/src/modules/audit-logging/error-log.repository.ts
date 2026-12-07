import { and, desc, eq, sql, type SQL } from 'drizzle-orm';
import type { ErrorLogDto, ErrorSeverity } from '@iuccarp/shared';
import { schema, type AppDatabase } from '../data-access-layer/index.js';

export interface CreateErrorLogInput {
  userId: number | null;
  occurredAt: Date;
  severity: ErrorSeverity;
  module: string;
  message: string;
  stackTrace?: string | null;
  route?: string | null;
  requestId?: string | null;
  context?: Record<string, unknown> | null;
}

export interface ListErrorLogsFilter {
  severity?: ErrorSeverity;
  module?: string;
  limit: number;
  offset: number;
}

export interface ErrorLogRepository {
  insert(entry: CreateErrorLogInput): Promise<ErrorLogDto>;
  list(filter: ListErrorLogsFilter): Promise<{ items: ErrorLogDto[]; total: number }>;
}

function toDto(row: typeof schema.errorLog.$inferSelect): ErrorLogDto {
  return {
    errorId: row.errorId,
    userId: row.userId,
    occurredAt: row.occurredAt.toISOString(),
    severity: row.severity,
    module: row.module,
    message: row.message,
    stackTrace: row.stackTrace,
    route: row.route,
    requestId: row.requestId,
    context: row.context ?? null,
  };
}

export class DrizzleErrorLogRepository implements ErrorLogRepository {
  constructor(private readonly db: AppDatabase) {}

  async insert(entry: CreateErrorLogInput): Promise<ErrorLogDto> {
    const [result] = await this.db.insert(schema.errorLog).values({
      userId: entry.userId,
      occurredAt: entry.occurredAt,
      severity: entry.severity,
      module: entry.module,
      message: entry.message,
      stackTrace: entry.stackTrace ?? null,
      route: entry.route ?? null,
      requestId: entry.requestId ?? null,
      context: entry.context ?? null,
    });

    const [created] = await this.db
      .select()
      .from(schema.errorLog)
      .where(eq(schema.errorLog.errorId, result.insertId))
      .limit(1);

    if (!created) {
      throw new Error('Failed to retrieve inserted error_log row');
    }
    return toDto(created);
  }

  async list(filter: ListErrorLogsFilter): Promise<{ items: ErrorLogDto[]; total: number }> {
    const conditions: SQL[] = [];
    if (filter.severity) conditions.push(eq(schema.errorLog.severity, filter.severity));
    if (filter.module) conditions.push(eq(schema.errorLog.module, filter.module));

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const rows = await this.db
      .select()
      .from(schema.errorLog)
      .where(whereClause)
      .orderBy(desc(schema.errorLog.errorId))
      .limit(filter.limit)
      .offset(filter.offset);

    const [countRow] = await this.db
      .select({ count: sql<number>`count(*)` })
      .from(schema.errorLog)
      .where(whereClause);

    return {
      items: rows.map(toDto),
      total: Number(countRow?.count ?? 0),
    };
  }
}

export class InMemoryErrorLogRepository implements ErrorLogRepository {
  private readonly rows: ErrorLogDto[] = [];
  private nextId = 1;

  async insert(entry: CreateErrorLogInput): Promise<ErrorLogDto> {
    const row: ErrorLogDto = {
      errorId: this.nextId++,
      userId: entry.userId,
      occurredAt: entry.occurredAt.toISOString(),
      severity: entry.severity,
      module: entry.module,
      message: entry.message,
      stackTrace: entry.stackTrace ?? null,
      route: entry.route ?? null,
      requestId: entry.requestId ?? null,
      context: entry.context ?? null,
    };
    this.rows.push(row);
    return { ...row };
  }

  async list(filter: ListErrorLogsFilter): Promise<{ items: ErrorLogDto[]; total: number }> {
    const filtered = this.rows.filter((r) => {
      if (filter.severity && r.severity !== filter.severity) return false;
      if (filter.module && r.module !== filter.module) return false;
      return true;
    });
    const sorted = [...filtered].sort((a, b) => b.errorId - a.errorId);
    return {
      items: sorted.slice(filter.offset, filter.offset + filter.limit),
      total: sorted.length,
    };
  }
}
