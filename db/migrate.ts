import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { resolveMysqlConfig } from '../apps/api/src/modules/data-access-layer/db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function getConnectionConfig() {
  const cfg = resolveMysqlConfig(process.env);
  return {
    ...cfg,
    multipleStatements: false,
  };
}

function splitTriggerStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = '';
  let inTriggerBlock = false;

  for (const rawLine of sql.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('--')) {
      continue;
    }
    current += (current ? '\n' : '') + rawLine;

    if (/^CREATE\s+TRIGGER/i.test(trimmed)) {
      inTriggerBlock = true;
    }

    if (inTriggerBlock) {
      if (/^END;$/i.test(trimmed)) {
        statements.push(current.replace(/;\s*$/, '').trim());
        current = '';
        inTriggerBlock = false;
      }
    } else if (trimmed.endsWith(';')) {
      statements.push(current.replace(/;\s*$/, '').trim());
      current = '';
    }
  }

  if (current.trim()) {
    statements.push(current.trim());
  }

  return statements;
}

export async function runMigrations(): Promise<void> {
  const cfg = getConnectionConfig();

  // Ensure database exists first when user has privileges; managed providers pre-provision the DB
  try {
    const bootstrap = await mysql.createConnection({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      ...(cfg.allowPublicKeyRetrieval ? { allowPublicKeyRetrieval: true } : {}),
      ...(cfg.ssl ? { ssl: cfg.ssl } : {}),
    });
    try {
      await bootstrap.query(
        `CREATE DATABASE IF NOT EXISTS \`${cfg.database.replace(/`/g, '')}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
    } finally {
      await bootstrap.end();
    }
  } catch (err) {
    console.warn(
      `[migrate] Skipping CREATE DATABASE bootstrap (${err instanceof Error ? err.message : String(err)}); connecting directly to ${cfg.database}`
    );
  }

  const conn = await mysql.createConnection(cfg);
  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS \`_schema_migrations\` (
        \`filename\` VARCHAR(255) NOT NULL,
        \`applied_at\` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (\`filename\`)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const migrationsDir = path.join(__dirname, 'migrations');
    const files = (await fs.readdir(migrationsDir))
      .filter((f) => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      const [rows] = await conn.query<mysql.RowDataPacket[]>(
        'SELECT filename FROM `_schema_migrations` WHERE filename = ?',
        [file]
      );
      if (rows.length > 0) {
        console.log(`[migrate] Skipping already applied: ${file}`);
        continue;
      }

      const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
      const statements = splitTriggerStatements(sql);
      console.log(`[migrate] Applying ${file} (${statements.length} statements)...`);
      for (const stmt of statements) {
        try {
          await conn.query(stmt);
        } catch (err) {
          const mysqlErr = err as { errno?: number; message?: string };
          const isTriggerStmt = /^\s*(CREATE|DROP)\s+TRIGGER/i.test(stmt);
          if (
            process.env.DB_SKIP_UNSUPPORTED_TRIGGERS === 'true' &&
            isTriggerStmt &&
            (mysqlErr.errno === 1419 || mysqlErr.errno === 1235)
          ) {
            console.warn(
              `[migrate] Skipping unsupported trigger statement in ${file} (errno ${mysqlErr.errno}): ${mysqlErr.message ?? ''}`
            );
            continue;
          }
          throw err;
        }
      }

      await conn.query('INSERT INTO `_schema_migrations` (filename) VALUES (?)', [file]);
      console.log(`[migrate] Applied ${file}`);
    }
  } finally {
    await conn.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runMigrations()
    .then(() => {
      console.log('[migrate] Done.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('[migrate] Failed:', err);
      process.exit(1);
    });
}
