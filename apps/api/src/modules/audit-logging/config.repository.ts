import { asc, eq } from 'drizzle-orm';
import { DEFAULT_SYSTEM_CONFIG, type SystemConfigDto } from '@iuccarp/shared';
import { schema, type AppDatabase } from '../data-access-layer/index.js';

export interface SystemConfigRepository {
  listAll(): Promise<SystemConfigDto[]>;
  get(key: string): Promise<SystemConfigDto | null>;
  upsert(key: string, value: string, updatedBy: number | null, updatedAt: Date): Promise<SystemConfigDto>;
}

function toDto(row: typeof schema.systemConfig.$inferSelect): SystemConfigDto {
  return {
    configKey: row.configKey,
    configValue: row.configValue,
    updatedBy: row.updatedBy,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export class DrizzleSystemConfigRepository implements SystemConfigRepository {
  constructor(private readonly db: AppDatabase) {}

  async listAll(): Promise<SystemConfigDto[]> {
    const rows = await this.db
      .select()
      .from(schema.systemConfig)
      .orderBy(asc(schema.systemConfig.configKey));
    return rows.map(toDto);
  }

  async get(key: string): Promise<SystemConfigDto | null> {
    const rows = await this.db
      .select()
      .from(schema.systemConfig)
      .where(eq(schema.systemConfig.configKey, key))
      .limit(1);
    return rows[0] ? toDto(rows[0]) : null;
  }

  async upsert(key: string, value: string, updatedBy: number | null, updatedAt: Date): Promise<SystemConfigDto> {
    await this.db
      .insert(schema.systemConfig)
      .values({ configKey: key, configValue: value, updatedBy, updatedAt })
      .onDuplicateKeyUpdate({ set: { configValue: value, updatedBy, updatedAt } });

    const row = await this.get(key);
    if (!row) throw new Error(`Failed to load system_config key ${key}`);
    return row;
  }
}

export class InMemorySystemConfigRepository implements SystemConfigRepository {
  private readonly store = new Map<string, SystemConfigDto>();

  constructor(initial: Record<string, string> = DEFAULT_SYSTEM_CONFIG) {
    const nowIso = new Date().toISOString();
    for (const [k, v] of Object.entries(initial)) {
      this.store.set(k, {
        configKey: k,
        configValue: v,
        updatedBy: null,
        updatedAt: nowIso,
      });
    }
  }

  async listAll(): Promise<SystemConfigDto[]> {
    return [...this.store.values()].sort((a, b) => a.configKey.localeCompare(b.configKey));
  }

  async get(key: string): Promise<SystemConfigDto | null> {
    const item = this.store.get(key);
    return item ? { ...item } : null;
  }

  async upsert(key: string, value: string, updatedBy: number | null, updatedAt: Date): Promise<SystemConfigDto> {
    const next: SystemConfigDto = {
      configKey: key,
      configValue: value,
      updatedBy,
      updatedAt: updatedAt.toISOString(),
    };
    this.store.set(key, next);
    return { ...next };
  }
}
