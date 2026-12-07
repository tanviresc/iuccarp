import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@iuccarp/shared';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

describe('FR-09, FR-11, FR-28 & FR-30: Employer Postings, Admin Approval, Search Filters & Direct Outreach', () => {
  it('TC-FR-28-1: verified employer creates posting -> hidden until Admin approves, pending employer blocked, reject requires reason', async () => {
    const { app, auditLogger, notificationService, nowProvider } = await createTestHarness();
    const futureDeadline = new Date(nowProvider().getTime() + 10 * 86_400_000).toISOString();

    // Unapproved pending_admin employer is blocked from creating postings
    const pendingEmp = request.agent(app);
    await pendingEmp
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'pending.hr@newcorp.example.com', password: TEST_PASSWORD });
    const blockedRes = await pendingEmp
      .post('/api/v1/career/postings')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Blocked Posting',
        postingType: 'job',
        field: 'IT',
        description: 'Should not succeed because account is pending Admin approval.',
        workMode: 'onsite',
        deadlineAt: futureDeadline,
      });
    expect(blockedRes.status).toBe(403);

    // Active employer creates a posting -> status = pending_approval
    const empAgent = request.agent(app);
    await empAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'hr@demotech.example.com', password: TEST_PASSWORD });

    const createRes = await empAgent
      .post('/api/v1/career/postings')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Backend Node.js Intern',
        postingType: 'internship',
        field: 'Software Engineering',
        description: 'Build REST APIs and MySQL queries with senior engineers.',
        location: 'Dhaka',
        workMode: 'hybrid',
        duration: '3 months',
        isPaid: true,
        deadlineAt: futureDeadline,
        recruitmentEmail: 'jobs@demotech.example.com',
        skillIds: [1, 3, 5],
      });
    expect(createRes.status).toBe(201);
    const postingId = createRes.body.item.postingId as number;
    expect(createRes.body.item.status).toBe('pending_approval');

    const secondRes = await empAgent
      .post('/api/v1/career/postings')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Vague Unpaid Gig',
        postingType: 'job',
        field: 'Other',
        description: 'Incomplete job posting intended for Admin rejection test.',
        workMode: 'onsite',
        isPaid: false,
        deadlineAt: futureDeadline,
      });
    const secondId = secondRes.body.item.postingId as number;

    // Student cannot see pending_approval postings in search or by direct ID
    const studentAgent = request.agent(app);
    await studentAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    const beforeSearch = await studentAgent.get('/api/v1/career/postings');
    expect(beforeSearch.status).toBe(200);
    expect(beforeSearch.body.items).toHaveLength(0);
    expect((await studentAgent.get(`/api/v1/career/postings/${postingId}`)).status).toBe(403);

    // Admin approves first posting and rejects second (rejection requires reason)
    const adminAgent = request.agent(app);
    await adminAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'admin@ewubd.edu', password: TEST_PASSWORD });

    const adminList = await adminAgent.get('/api/v1/admin/postings?status=pending_approval');
    expect(adminList.status).toBe(200);
    expect(adminList.body.items).toHaveLength(2);

    const missingReason = await adminAgent
      .post(`/api/v1/admin/postings/${secondId}/decision`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ decision: 'rejected', decisionReason: '' });
    expect(missingReason.status).toBe(400);
    expect(missingReason.body.code).toBe(ERROR_CODES.REJECTION_REASON_REQUIRED);

    const rejectOk = await adminAgent
      .post(`/api/v1/admin/postings/${secondId}/decision`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ decision: 'rejected', decisionReason: 'Incomplete role specification' });
    expect(rejectOk.status).toBe(200);
    expect(rejectOk.body.item.status).toBe('rejected');

    const approveOk = await adminAgent
      .post(`/api/v1/admin/postings/${postingId}/decision`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ decision: 'approved' });
    expect(approveOk.status).toBe(200);
    expect(approveOk.body.item.status).toBe('published');

    // Now visible to students, audit log & employer notifications recorded
    const afterSearch = await studentAgent.get('/api/v1/career/postings');
    expect(afterSearch.body.items).toHaveLength(1);
    expect(afterSearch.body.items[0].postingId).toBe(postingId);

    const audits = await auditLogger.list({ limit: 50, offset: 0 });
    expect(audits.items.some((a) => a.action === 'CAREER_POSTING_APPROVED')).toBe(true);
    expect(audits.items.some((a) => a.action === 'CAREER_POSTING_REJECTED')).toBe(true);

    const empNotifs = await notificationService.listForUser(5, 10);
    expect(empNotifs.some((n) => n.eventType === 'POSTING_DECISION')).toBe(true);
  });

  it('TC-FR-09-1 & TC-FR-11-1: filters search results, auto-closes expired postings, and gates recruitment emails by direct outreach opt-in', async () => {
    const { app, nowProvider, advanceTimeMs } = await createTestHarness();
    const baseMs = nowProvider().getTime();

    const demotechEmp = request.agent(app);
    await demotechEmp
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'hr@demotech.example.com', password: TEST_PASSWORD });

    const finbridgeEmp = request.agent(app);
    await finbridgeEmp
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'talent@finbridge.example.com', password: TEST_PASSWORD });

    const adminAgent = request.agent(app);
    await adminAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'admin@ewubd.edu', password: TEST_PASSWORD });

    const p1 = await demotechEmp
      .post('/api/v1/career/postings')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Remote React Intern',
        postingType: 'internship',
        field: 'Frontend',
        description: 'Remote React UI internship lasting 3 months.',
        location: 'Remote BD',
        workMode: 'remote',
        duration: '3 months',
        isPaid: true,
        deadlineAt: new Date(baseMs + 5 * 86_400_000).toISOString(),
        recruitmentEmail: 'direct-react@demotech.example.com',
        skillIds: [2],
      });
    const p2 = await finbridgeEmp
      .post('/api/v1/career/postings')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Onsite Python Risk Job',
        postingType: 'job',
        field: 'Data Science',
        description: 'Full-time risk analytics in Motijheel.',
        location: 'Motijheel, Dhaka',
        workMode: 'onsite',
        duration: '12 months',
        isPaid: false,
        deadlineAt: new Date(baseMs + 20 * 86_400_000).toISOString(),
        recruitmentEmail: 'secret-hr@finbridge.example.com',
        skillIds: [4],
      });

    for (const id of [p1.body.item.postingId, p2.body.item.postingId]) {
      await adminAgent
        .post(`/api/v1/admin/postings/${id}/decision`)
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ decision: 'approved' });
    }

    const studentAgent = request.agent(app);
    await studentAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    // FR-09 filters
    const byMode = await studentAgent.get('/api/v1/career/postings?workMode=remote&isPaid=true');
    expect(byMode.body.items).toHaveLength(1);
    expect(byMode.body.items[0].title).toBe('Remote React Intern');

    const bySkill = await studentAgent.get('/api/v1/career/postings?skillId=4&company=FinBridge');
    expect(bySkill.body.items).toHaveLength(1);
    expect(bySkill.body.items[0].title).toBe('Onsite Python Risk Job');

    const byDeadline = await studentAgent.get(
      `/api/v1/career/postings?deadlineBefore=${encodeURIComponent(
        new Date(baseMs + 7 * 86_400_000).toISOString()
      )}`
    );
    expect(byDeadline.body.items).toHaveLength(1);

    // FR-11 direct outreach check across both list and detail endpoints
    const allRes = await studentAgent.get('/api/v1/career/postings');
    const demoItem = allRes.body.items.find(
      (i: { postingId: number }) => i.postingId === p1.body.item.postingId
    );
    const finItem = allRes.body.items.find(
      (i: { postingId: number }) => i.postingId === p2.body.item.postingId
    );
    expect(demoItem.directContactEmail).toBe('direct-react@demotech.example.com');
    expect(finItem.directContactEmail).toBeNull();
    expect(finItem.recruitmentEmail).toBeUndefined();

    const finDetail = await studentAgent.get(`/api/v1/career/postings/${p2.body.item.postingId}`);
    expect(finDetail.status).toBe(200);
    expect(finDetail.body.item.directContactEmail).toBeNull();
    expect(JSON.stringify(finDetail.body)).not.toContain('secret-hr@finbridge.example.com');
    expect(JSON.stringify(finDetail.body)).not.toContain('talent@finbridge.example.com');

    // Advance server time past p1 deadline (+6 days) & re-authenticate -> p1 closes automatically
    advanceTimeMs(6 * 86_400_000);
    await studentAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });
    const afterExpiry = await studentAgent.get('/api/v1/career/postings');
    expect(afterExpiry.status).toBe(200);
    expect(afterExpiry.body.items).toHaveLength(1);
    expect(afterExpiry.body.items[0].postingId).toBe(p2.body.item.postingId);
  });
});
