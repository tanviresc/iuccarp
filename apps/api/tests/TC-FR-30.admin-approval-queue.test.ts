import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@iuccarp/shared';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

describe('FR-30 & DR-05: Admin verification approval queue', () => {
  it('TC-FR-30-1: non-admin roles receive 403 on verification queue endpoints', async () => {
    const { app } = await createTestHarness();

    for (const email of ['2024-3-60-001@std.ewubd.edu', 'maintenance@ewubd.edu']) {
      const agent = request.agent(app);
      await agent
        .post('/api/v1/auth/login')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ email, password: TEST_PASSWORD });

      const listRes = await agent.get('/api/v1/admin/verification-requests');
      expect(listRes.status).toBe(403);
      expect(listRes.body.code).toBe(ERROR_CODES.RBAC_FORBIDDEN);
    }
  });

  it('TC-FR-30-2: Admin approves pending employer, activates account, writes audit_log, and sends notification', async () => {
    const { app, emailLogs } = await createTestHarness();

    const adminAgent = request.agent(app);
    await adminAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'admin@ewubd.edu', password: TEST_PASSWORD });

    const queueRes = await adminAgent.get('/api/v1/admin/verification-requests?status=pending');
    expect(queueRes.status).toBe(200);
    expect(queueRes.body.items).toHaveLength(1);
    expect(queueRes.body.items[0].applicant.email).toBe('pending.hr@newcorp.example.com');

    const beforeEmails = emailLogs.length;
    const approveRes = await adminAgent
      .post('/api/v1/admin/verification-requests/1/decision')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ decision: 'approved' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.item.status).toBe('approved');
    expect(emailLogs.length).toBeGreaterThan(beforeEmails);

    // Employer is now active and can access notifications endpoint
    const empAgent = request.agent(app);
    const loginRes = await empAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'pending.hr@newcorp.example.com', password: TEST_PASSWORD });
    expect(loginRes.body.user.status).toBe('active');
    const notifRes = await empAgent.get('/api/v1/notifications');
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.items.length).toBeGreaterThanOrEqual(1);

    const auditRes = await adminAgent.get('/api/v1/audit-logs?action=ADMIN_VERIFICATION_APPROVED');
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.items).toHaveLength(1);
  });

  it('TC-FR-30-3: Admin rejection requires a reason, revokes active sessions, blocks login, and logs rejection', async () => {
    const { app } = await createTestHarness();

    // Pending employer signs in first to hold a session
    const pendingAgent = request.agent(app);
    await pendingAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'pending.hr@newcorp.example.com', password: TEST_PASSWORD });

    const adminAgent = request.agent(app);
    await adminAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'admin@ewubd.edu', password: TEST_PASSWORD });

    // Missing reason rejected
    const missingReasonRes = await adminAgent
      .post('/api/v1/admin/verification-requests/1/decision')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ decision: 'rejected' });
    expect(missingReasonRes.status).toBe(400);
    expect(missingReasonRes.body.code).toBe(ERROR_CODES.REJECTION_REASON_REQUIRED);

    // Reject with valid reason
    const rejectRes = await adminAgent
      .post('/api/v1/admin/verification-requests/1/decision')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ decision: 'rejected', decisionReason: 'Unverified company domain' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.item.decisionReason).toBe('Unverified company domain');

    // Old session is revoked and future logins are rejected
    expect((await pendingAgent.get('/api/v1/auth/me')).status).toBe(401);
    const reLogin = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'pending.hr@newcorp.example.com', password: TEST_PASSWORD });
    expect(reLogin.status).toBe(403);
    expect(reLogin.body.code).toBe(ERROR_CODES.AUTH_ACCOUNT_REJECTED);
  });
});
