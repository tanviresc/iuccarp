import {
  DEFAULT_SYSTEM_CONFIG,
  SYSTEM_CONFIG_KEYS,
  type AuditLogDto,
  type AuditOutcome,
  type ErrorLogDto,
  type ErrorSeverity,
  type SystemConfigDto,
} from '@iuccarp/shared';
import type { AuditRepository, ListAuditLogsFilter } from './audit.repository.js';
import type { ErrorLogRepository, ListErrorLogsFilter } from './error-log.repository.js';
import type { SystemConfigRepository } from './config.repository.js';

const SENSITIVE_KEYS = new Set(['password', 'passwordHash', 'token', 'secret', 'mobile', 'otp']);

function sanitizeDetails(details?: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!details) return null;
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(details)) {
    clean[k] = SENSITIVE_KEYS.has(k) ? '[REDACTED]' : v;
  }
  return clean;
}

export class AuditLogger {
  constructor(
    private readonly repo: AuditRepository,
    private readonly configRepo: SystemConfigRepository,
    private readonly nowProvider: () => Date = () => new Date()
  ) {}

  async log(input: {
    actorId: number | null;
    actorRole: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    outcome: AuditOutcome;
    details?: Record<string, unknown> | null;
    ipAddress?: string | null;
    requestId?: string | null;
  }): Promise<AuditLogDto> {
    const createdAt = this.nowProvider();
    const retentionCfg = await this.configRepo.get(SYSTEM_CONFIG_KEYS.AUDIT_RETENTION_YEARS);
    const retentionYears = Math.max(
      1,
      Number.parseInt(retentionCfg?.configValue ?? DEFAULT_SYSTEM_CONFIG['audit.retention_years'], 10) || 3
    );

    const retainUntil = new Date(createdAt.getTime());
    retainUntil.setUTCFullYear(retainUntil.getUTCFullYear() + retentionYears);

    return this.repo.insert({
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      outcome: input.outcome,
      details: sanitizeDetails(input.details),
      ipAddress: input.ipAddress ?? null,
      requestId: input.requestId ?? null,
      createdAt,
      retainUntil,
    });
  }

  list(filter: ListAuditLogsFilter): Promise<{ items: AuditLogDto[]; total: number }> {
    return this.repo.list(filter);
  }

  attemptUpdate(): never {
    return this.repo.updateNotAllowed();
  }

  attemptDelete(): never {
    return this.repo.deleteNotAllowed();
  }
}

export class ErrorLogger {
  constructor(
    private readonly repo: ErrorLogRepository,
    private readonly nowProvider: () => Date = () => new Date()
  ) {}

  log(input: {
    userId?: number | null;
    severity: ErrorSeverity;
    module: string;
    message: string;
    stackTrace?: string | null;
    route?: string | null;
    requestId?: string | null;
    context?: Record<string, unknown> | null;
  }): Promise<ErrorLogDto> {
    return this.repo.insert({
      userId: input.userId ?? null,
      occurredAt: this.nowProvider(),
      severity: input.severity,
      module: input.module,
      message: input.message,
      stackTrace: input.stackTrace ?? null,
      route: input.route ?? null,
      requestId: input.requestId ?? null,
      context: sanitizeDetails(input.context),
    });
  }

  list(filter: ListErrorLogsFilter): Promise<{ items: ErrorLogDto[]; total: number }> {
    return this.repo.list(filter);
  }
}

export class SystemConfigService {
  constructor(
    private readonly repo: SystemConfigRepository,
    private readonly auditLogger: AuditLogger,
    private readonly nowProvider: () => Date = () => new Date()
  ) {}

  listAll(): Promise<SystemConfigDto[]> {
    return this.repo.listAll();
  }

  async getNumber(key: keyof typeof DEFAULT_SYSTEM_CONFIG): Promise<number> {
    const row = await this.repo.get(key);
    const raw = row?.configValue ?? DEFAULT_SYSTEM_CONFIG[key];
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : Number(DEFAULT_SYSTEM_CONFIG[key]);
  }

  async updateConfig(input: {
    configKey: string;
    configValue: string;
    actorId: number;
    actorRole: string;
    ipAddress?: string | null;
    requestId?: string | null;
  }): Promise<SystemConfigDto> {
    const previous = await this.repo.get(input.configKey);
    const updated = await this.repo.upsert(input.configKey, input.configValue, input.actorId, this.nowProvider());

    await this.auditLogger.log({
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: 'CONFIG_UPDATED',
      entityType: 'system_config',
      entityId: input.configKey,
      outcome: 'success',
      details: {
        previousValue: previous?.configValue ?? null,
        newValue: input.configValue,
      },
      ipAddress: input.ipAddress ?? null,
      requestId: input.requestId ?? null,
    });

    return updated;
  }
}
