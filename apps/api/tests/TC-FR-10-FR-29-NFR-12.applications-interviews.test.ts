import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@iuccarp/shared';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

describe('FR-10, FR-29, NFR-12 & DR-06: Applications, Interviews, Status Notifications & Employer Isolation', () => {
  it('TC-FR-10-1: applies once before server-time deadline, blocks duplicates, and rejects late applications', async () => {
    const { app, nowProvider, advanceTimeMs } = await createTestHarness();
    const baseMs = nowProvider().getTime();

    const empA = request.agent(app);
    await empA
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'hr@demotech.example.com', password: TEST_PASSWORD });

    const admin = request.agent(app);
    await admin
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'admin@ewubd.edu', password: TEST_PASSWORD });

    const pOpen = await empA
      .post('/api/v1/career/postings')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Cloud Infrastructure Intern',
        postingType: 'internship',
        field: 'DevOps',
        description: 'Manage CI/CD pipelines and Docker deployments.',
        workMode: 'hybrid',
        isPaid: true,
        deadlineAt: new Date(baseMs + 5 * 86_400_000).toISOString(),
        skillIds: [8],
      });
    const pShort = await empA
      .post('/api/v1/career/postings')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Expiring Test Role',
        postingType: 'job',
        field: 'Software Engineering',
        description: 'Closes in 2 days by server clock.',
        workMode: 'onsite',
        isPaid: true,
        deadlineAt: new Date(baseMs + 2 * 86_400_000).toISOString(),
      });

    await admin
      .post(`/api/v1/admin/postings/${pOpen.body.item.postingId}/decision`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ decision: 'approved' });
    await admin
      .post(`/api/v1/admin/postings/${pShort.body.item.postingId}/decision`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ decision: 'approved' });

    const student = request.agent(app);
    await student
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    // Apply succeeds & duplicate fails with 409
    const applyRes = await student
      .post(`/api/v1/career/postings/${pOpen.body.item.postingId}/apply`)
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(applyRes.status).toBe(201);
    expect(applyRes.body.application.status).toBe('applied');

    const dupRes = await student
      .post(`/api/v1/career/postings/${pOpen.body.item.postingId}/apply`)
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe(ERROR_CODES.CAREER_ALREADY_APPLIED);

    // Advance past pShort deadline & re-authenticate -> rejected by server clock
    advanceTimeMs(3 * 86_400_000);
    await student
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });
    const lateRes = await student
      .post(`/api/v1/career/postings/${pShort.body.item.postingId}/apply`)
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(lateRes.status).toBe(400);
    expect(lateRes.body.code).toBe(ERROR_CODES.CAREER_DEADLINE_PASSED);
  });

  it('TC-FR-29-1 & TC-NFR-12-1: employer updates status & schedules interview with notifications/audit, while other employers are blocked from applicants, private portfolio, and CV', async () => {
    const { app, auditLogger, notificationService, nowProvider } = await createTestHarness();
    const deadlineAt = new Date(nowProvider().getTime() + 14 * 86_400_000).toISOString();

    const student = request.agent(app);
    await student
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    // Student keeps portfolio STRICTLY PRIVATE and uploads CV
    await student
      .put('/api/v1/career/portfolio/me')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ headline: 'Private Applicant Portfolio', visibility: 'private', skillIds: [1, 2] });
    await student
      .post('/api/v1/career/portfolio/me/cv')
      .set('X-Requested-With', 'XMLHttpRequest')
      .attach('file', Buffer.from('%PDF-1.4\nPrivate Applicant CV\n%%EOF'), 'applicant-cv.pdf');

    const empA = request.agent(app);
    await empA
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'hr@demotech.example.com', password: TEST_PASSWORD });

    const empB = request.agent(app);
    await empB
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'talent@finbridge.example.com', password: TEST_PASSWORD });

    const admin = request.agent(app);
    await admin
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'admin@ewubd.edu', password: TEST_PASSWORD });

    const postingRes = await empA
      .post('/api/v1/career/postings')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Security & API Intern',
        postingType: 'internship',
        field: 'Software Engineering',
        description: 'Audit REST endpoints and write Vitest integration specs.',
        workMode: 'remote',
        isPaid: true,
        deadlineAt,
      });
    const postingId = postingRes.body.item.postingId as number;

    await admin
      .post(`/api/v1/admin/postings/${postingId}/decision`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ decision: 'approved' });

    const appRes = await student
      .post(`/api/v1/career/postings/${postingId}/apply`)
      .set('X-Requested-With', 'XMLHttpRequest');
    const applicationId = appRes.body.application.applicationId as number;

    // NFR-12: Employer A (applied to) CAN inspect applicants, private portfolio, and CV
    const empAApplicants = await empA.get(`/api/v1/career/postings/${postingId}/applicants`);
    expect(empAApplicants.status).toBe(200);
    expect(empAApplicants.body.items).toHaveLength(1);

    expect((await empA.get('/api/v1/career/portfolios/1')).status).toBe(200);
    expect((await empA.get('/api/v1/career/portfolios/1/cv')).status).toBe(200);
    const cvRes = await empA.get(`/api/v1/career/applications/${applicationId}/cv`);
    expect(cvRes.status).toBe(200);
    expect(cvRes.body.toString()).toContain('Private Applicant CV');

    // NFR-12: Employer B (NOT applied to) receives 403 on every single applicant/portfolio/CV endpoint
    expect((await empB.get(`/api/v1/career/postings/${postingId}/applicants`)).status).toBe(403);
    expect((await empB.get(`/api/v1/career/applications/${applicationId}/cv`)).status).toBe(403);
    expect((await empB.get('/api/v1/career/portfolios/1')).status).toBe(403);
    expect((await empB.get('/api/v1/career/portfolios/1/cv')).status).toBe(403);
    expect(
      (
        await empB
          .patch(`/api/v1/career/applications/${applicationId}/status`)
          .set('X-Requested-With', 'XMLHttpRequest')
          .send({ status: 'rejected' })
      ).status
    ).toBe(403);
    expect(
      (
        await empB
          .post(`/api/v1/career/applications/${applicationId}/interviews`)
          .set('X-Requested-With', 'XMLHttpRequest')
          .send({
            scheduledAt: new Date(nowProvider().getTime() + 2 * 86_400_000).toISOString(),
            mode: 'online',
            locationOrLink: 'https://evil.example.com',
          })
      ).status
    ).toBe(403);

    // Employer A updates status & schedules interview
    const shortlistRes = await empA
      .patch(`/api/v1/career/applications/${applicationId}/status`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ status: 'shortlisted' });
    expect(shortlistRes.status).toBe(200);
    expect(shortlistRes.body.applicant.status).toBe('shortlisted');

    const ivRes = await empA
      .post(`/api/v1/career/applications/${applicationId}/interviews`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        scheduledAt: new Date(nowProvider().getTime() + 3 * 86_400_000).toISOString(),
        mode: 'online',
        locationOrLink: 'https://meet.example.com/demotech-1',
        notes: 'Bring your portfolio slides',
      });
    expect(ivRes.status).toBe(201);

    const offeredRes = await empA
      .patch(`/api/v1/career/applications/${applicationId}/status`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ status: 'offered' });
    expect(offeredRes.status).toBe(200);

    // Student sees status 'offered' and scheduled interview + notifications + audit entries
    const myApps = await student.get('/api/v1/career/applications/me');
    expect(myApps.status).toBe(200);
    expect(myApps.body.items[0].status).toBe('offered');
    expect(myApps.body.items[0].interviews).toHaveLength(1);
    expect(myApps.body.items[0].interviews[0].locationOrLink).toBe(
      'https://meet.example.com/demotech-1'
    );

    const studentNotifs = await notificationService.listForUser(1, 15);
    expect(studentNotifs.some((n) => n.eventType === 'APPLICATION_STATUS')).toBe(true);
    expect(studentNotifs.some((n) => n.eventType === 'INTERVIEW_SCHEDULED')).toBe(true);

    const audits = await auditLogger.list({ limit: 50, offset: 0 });
    expect(audits.items.some((a) => a.action === 'CAREER_APPLICATION_SUBMITTED')).toBe(true);
    expect(audits.items.some((a) => a.action === 'CAREER_APPLICATION_STATUS_UPDATED')).toBe(true);
  });
});
