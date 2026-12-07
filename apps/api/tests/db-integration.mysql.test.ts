import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createDbPool, schema } from '../src/modules/data-access-layer/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

const runLiveDb = process.env.RUN_DB_TESTS === 'true';

describe.skipIf(!runLiveDb)('MySQL 8.4 live integration check (NFR-15 / NFR-17)', () => {
  it('TC-NFR-15-DB: verifies seeded tables and audit_log immutability triggers in MySQL', async () => {
    const { pool, db } = createDbPool(process.env);
    try {
      const users = await db.select().from(schema.user);
      expect(users.length).toBeGreaterThanOrEqual(7);

      const now = new Date();
      const retain = new Date(now);
      retain.setUTCFullYear(retain.getUTCFullYear() + 3);

      const [res] = await db.insert(schema.auditLog).values({
        actorId: null,
        actorRole: 'system',
        action: 'DB_INTEGRATION_TEST',
        entityType: 'audit_log',
        entityId: null,
        outcome: 'success',
        details: { test: true },
        ipAddress: '127.0.0.1',
        requestId: null,
        createdAt: now,
        retainUntil: retain,
      });

      await expect(
        pool.query('UPDATE audit_log SET action = ? WHERE log_id = ?', ['TAMPERED', res.insertId])
      ).rejects.toThrow();

      await expect(
        pool.query('DELETE FROM audit_log WHERE log_id = ?', [res.insertId])
      ).rejects.toThrow();
    } finally {
      await pool.end();
    }
  });
});
