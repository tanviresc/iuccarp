import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@iuccarp/shared';
import { verifyPassword } from '../src/modules/auth-rbac/password.js';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

describe('FR-33 & NFR-14: RBAC middleware, password hashing, and maintenance tools', () => {
  it('TC-NFR-14-1: stores Argon2id password hashes and rejects unauthenticated requests with 401', async () => {
    const { app, accountRepo } = await createTestHarness();
    const student = await accountRepo.findByEmail('2024-3-60-001@std.ewubd.edu');
    expect(student).not.toBeNull();
    expect(student!.passwordHash).toMatch(/^\$argon2id\$/);
    expect(await verifyPassword(student!.passwordHash, TEST_PASSWORD)).toBe(true);

    const res = await request(app).get('/api/v1/audit-logs');
    expect(res.status).toBe(401);
    expect(res.body.code).toBe(ERROR_CODES.AUTH_UNAUTHENTICATED);
  });

  it('TC-NFR-14-2: role middleware blocks student, faculty, alumni, and employer from admin/maintenance routes with 403', async () => {
    const { app } = await createTestHarness();
    const nonAdminEmails = [
      '2024-3-60-001@std.ewubd.edu',
      'mahmudul.hasan@ewubd.edu',
      'tariq.mahmud@outlook.com',
      'hr@synapseit.com.bd',
    ];

    for (const email of nonAdminEmails) {
      const agent = request.agent(app);
      await agent
        .post('/api/v1/auth/login')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ email, password: TEST_PASSWORD });

      const auditRes = await agent.get('/api/v1/audit-logs');
      expect(auditRes.status).toBe(403);
      expect(auditRes.body.code).toBe(ERROR_CODES.RBAC_FORBIDDEN);

      const maintRes = await agent.get('/api/v1/maintenance/error-logs');
      expect(maintRes.status).toBe(403);
      expect(maintRes.body.code).toBe(ERROR_CODES.RBAC_FORBIDDEN);
    }
  });

  it('TC-NFR-14-3: requireResearcher allows faculty with is_researcher=true and blocks regular faculty', async () => {
    const { app } = await createTestHarness();

    const regularAgent = request.agent(app);
    await regularAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'mahmudul.hasan@ewubd.edu', password: TEST_PASSWORD });
    const denied = await regularAgent.get('/api/v1/research/pi-check');
    expect(denied.status).toBe(403);

    const piAgent = request.agent(app);
    await piAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'farhana.rahman@ewubd.edu', password: TEST_PASSWORD });
    const allowed = await piAgent.get('/api/v1/research/pi-check');
    expect(allowed.status).toBe(200);
    expect(allowed.body.ok).toBe(true);
  });

  it('TC-FR-33-1: maintenance user can read error logs and update system_config; admin cannot access maintenance config', async () => {
    const { app, errorLogger } = await createTestHarness();
    await errorLogger.log({
      severity: 'error',
      module: 'auth-rbac',
      message: 'Simulated diagnostic error',
    });

    const adminAgent = request.agent(app);
    await adminAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'admin@ewubd.edu', password: TEST_PASSWORD });

    expect((await adminAgent.get('/api/v1/audit-logs')).status).toBe(200);
    expect((await adminAgent.get('/api/v1/maintenance/error-logs')).status).toBe(403);
    expect(
      (
        await adminAgent
          .patch('/api/v1/maintenance/config/auth.max_failed_attempts')
          .set('X-Requested-With', 'XMLHttpRequest')
          .send({ configValue: '6' })
      ).status
    ).toBe(403);

    const maintAgent = request.agent(app);
    await maintAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'maintenance@ewubd.edu', password: TEST_PASSWORD });

    const errLogsRes = await maintAgent.get('/api/v1/maintenance/error-logs');
    expect(errLogsRes.status).toBe(200);
    expect(errLogsRes.body.items).toHaveLength(1);

    const patchRes = await maintAgent
      .patch('/api/v1/maintenance/config/auth.max_failed_attempts')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ configValue: '6' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.item.configValue).toBe('6');
  });
});
