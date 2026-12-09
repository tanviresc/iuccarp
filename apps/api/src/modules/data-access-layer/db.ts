import mysql from 'mysql2/promise';
import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2';
import * as schema from './schema.js';

export type AppDatabase = MySql2Database<typeof schema>;

export interface ResolvedMysqlConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  allowPublicKeyRetrieval?: boolean;
  ssl?: {
    minVersion: string;
    rejectUnauthorized: boolean;
    ca?: string;
  };
}

/**
 * Resolves MySQL connection options from DATABASE_URL or individual DB_* env vars,
 * enabling TLS when requested by URL parameters or DB_SSL.
 */
export function resolveMysqlConfig(
  envSource: Record<string, string | undefined> = process.env
): ResolvedMysqlConfig {
  let host = envSource.DB_HOST ?? '127.0.0.1';
  let port = Number(envSource.DB_PORT ?? '3306');
  let user = envSource.DB_USER ?? 'root';
  let password = envSource.DB_PASSWORD ?? '';
  let database = envSource.DB_NAME ?? 'iuccarp';
  let urlSslRequested = false;

  const databaseUrl = envSource.DATABASE_URL?.trim();
  if (databaseUrl) {
    const parsed = new URL(databaseUrl);
    host = parsed.hostname || host;
    port = parsed.port ? Number(parsed.port) : 3306;
    user = parsed.username ? decodeURIComponent(parsed.username) : user;
    password = parsed.password ? decodeURIComponent(parsed.password) : password;
    const dbFromPath = parsed.pathname.replace(/^\//, '');
    if (dbFromPath) {
      database = dbFromPath;
    }

    const sslParam =
      parsed.searchParams.get('ssl-mode') ??
      parsed.searchParams.get('sslmode') ??
      parsed.searchParams.get('ssl');
    if (
      sslParam !== null &&
      !['disabled', 'false', '0'].includes(sslParam.trim().toLowerCase())
    ) {
      urlSslRequested = true;
    }
  }

  const dbSslFlag = (envSource.DB_SSL ?? '').trim().toLowerCase();
  const sslEnabled = dbSslFlag === 'true' || dbSslFlag === '1' || urlSslRequested;

  let ssl: ResolvedMysqlConfig['ssl'];
  if (sslEnabled) {
    const rejectFlag = (envSource.DB_SSL_REJECT_UNAUTHORIZED ?? 'true').trim().toLowerCase();
    ssl = {
      minVersion: 'TLSv1.2',
      rejectUnauthorized: !['false', '0'].includes(rejectFlag),
      ...(envSource.DB_SSL_CA?.trim()
        ? { ca: envSource.DB_SSL_CA.replace(/\\n/g, '\n') }
        : {}),
    };
  }

  const isLocalhost = host === '127.0.0.1' || host === 'localhost' || host === '::1';

  return {
    host,
    port,
    user,
    password,
    database,
    ...(!ssl && isLocalhost ? { allowPublicKeyRetrieval: true } : {}),
    ...(ssl ? { ssl } : {}),
  };
}

export function createDbPool(envSource: Record<string, string | undefined> = process.env): {
  pool: mysql.Pool;
  db: AppDatabase;
} {
  const cfg = resolveMysqlConfig(envSource);
  const pool = mysql.createPool({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: cfg.database,
    ...(cfg.allowPublicKeyRetrieval ? { allowPublicKeyRetrieval: true } : {}),
    ...(cfg.ssl ? { ssl: cfg.ssl } : {}),
    waitForConnections: true,
    connectionLimit: envSource.VERCEL === '1' ? 5 : 10,
    connectTimeout: 10000,
    timezone: 'Z',
  });

  const db = drizzle(pool, { schema, mode: 'default' }) as unknown as AppDatabase;
  return { pool, db };
}

export async function withTransaction<T>(
  db: AppDatabase,
  fn: (tx: Parameters<Parameters<AppDatabase['transaction']>[0]>[0]) => Promise<T>
): Promise<T> {
  return db.transaction(fn);
}
