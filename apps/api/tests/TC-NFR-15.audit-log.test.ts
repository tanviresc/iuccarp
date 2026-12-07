import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@iuccarp/shared';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

describe('NFR-15: Audit logging, 3-year retention, and append-only immutability', () => {
  it('TC-NFR-15-1: login success, login failure, RBAC denial, and config update write audit_log rows with 3-year retain_until', async () => {
    const { app, auditLogger } = await createTestHarness();

    // Failed login
    await request(app)
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: 'BadPassword!' });

    // Student login + RBAC denial
    const studentAgent = request.agent(app);
    await studentAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });
    await studentAgent.get('/api/v1/audit-logs');

    // Maintenance login + config update
    const maintAgent = request.agent(app);
    await maintAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'maintenance@ewubd.edu', password: TEST_PASSWORD });
    await maintAgent
      .patch('/api/v1/maintenance/config/uploads.max_milestone_mb')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ configValue: '25' });

    const auditRes = await maintAgent.get('/api/v1/audit-logs?limit=50');
    expect(auditRes.status).toBe(200);

    const actions = (auditRes.body.items as Array<{ action: string }>).map((i) => i.action);
    expect(actions).toContain('AUTH_LOGIN_FAILED');
    expect(actions).toContain('AUTH_LOGIN_SUCCESS');
    expect(actions).toContain('AUTH_RBAC_DENIED');
    expect(actions).toContain('CONFIG_UPDATED');

    const latest = auditRes.body.items[0];
    const createdYear = new Date(latest.createdAt).getUTCFullYear();
    const retainYear = new Date(latest.retainUntil).getUTCFullYear();
    expect(retainYear - createdYear).toBe(3);

    // Immutability enforced at repository/service boundary
    expect(() => auditLogger.attemptUpdate()).toThrowError(/append-only/i);
    expect(() => auditLogger.attemptDelete()).toThrowError(/append-only/i);
  });

  it('TC-NFR-15-2: exposes no HTTP mutation routes for audit_log', async () => {
    const { app } = await createTestHarness();
    const adminAgent = request.agent(app);
    await adminAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'admin@ewubd.edu', password: TEST_PASSWORD });

    const patchRes = await adminAgent
      .patch('/api/v1/audit-logs/1')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ outcome: 'success' });
    expect(patchRes.status).toBe(404);
    expect(patchRes.body.code).toBe(ERROR_CODES.NOT_FOUND);

    const delRes = await adminAgent
      .delete('/api/v1/audit-logs/1')
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(delRes.status).toBe(404);
    expect(delRes.body.code).toBe(ERROR_CODES.NOT_FOUND);
  });
});
