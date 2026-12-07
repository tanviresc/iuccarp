import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@iuccarp/shared';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

describe('FR-31 & DR-03: Admin Capstone Archiving Requires Limitations & Future Work', () => {
  it('TC-FR-31-1: refuses archiving without Limitations or Future Work and succeeds when both are provided', async () => {
    const { app } = await createTestHarness();

    const adminAgent = request.agent(app);
    await adminAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'admin@ewubd.edu', password: TEST_PASSWORD });

    // Missing/blank limitations rejected
    const missingLim = await adminAgent
      .post('/api/v1/capstone/archive')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Completed Capstone 2026',
        abstract: 'A complete system built for capstone archiving verification.',
        supervisorId: 2,
        domainId: 2,
        projectYear: 2026,
        limitations: '   ',
        futureWork: 'Add mobile push notifications.',
      });
    expect(missingLim.status).toBe(400);
    expect(missingLim.body.code).toBe(ERROR_CODES.CAPSTONE_ARCHIVE_METADATA_REQUIRED);

    // Non-admin blocked
    const studentAgent = request.agent(app);
    await studentAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });
    const nonAdmin = await studentAgent
      .post('/api/v1/capstone/archive')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Completed Capstone 2026',
        abstract: 'A complete system built for capstone archiving verification.',
        supervisorId: 2,
        domainId: 2,
        projectYear: 2026,
        limitations: 'Limited to campus Wi-Fi.',
        futureWork: 'Add offline sync.',
      });
    expect(nonAdmin.status).toBe(403);

    // Valid archive succeeds and becomes searchable
    const okRes = await adminAgent
      .post('/api/v1/capstone/archive')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Completed Capstone Archive Test 2026',
        abstract: 'A complete system built for capstone archiving verification.',
        supervisorId: 2,
        domainId: 2,
        projectYear: 2026,
        limitations: 'Evaluated only with synthetic load.',
        futureWork: 'Run live semester field evaluation.',
        technologyIds: [1, 2],
      });
    expect(okRes.status).toBe(201);

    const searchRes = await studentAgent.get('/api/v1/capstone/archive?q=Archiving+Verification');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.items).toHaveLength(1);

    const auditRes = await adminAgent.get('/api/v1/audit-logs?action=ADMIN_CAPSTONE_ARCHIVED');
    expect(auditRes.status).toBe(200);
    expect(auditRes.body.items).toHaveLength(1);
  });
});
