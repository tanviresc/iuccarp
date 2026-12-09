import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

describe('FR-26 & FR-38: Alumni Mentorship/Referral Requests and Community Feed', () => {
  it('TC-FR-26-1: student sends mentorship request, alumnus accepts/declines, both get notifications & audit entries, non-recipient blocked', async () => {
    const { app, auditLogger, notificationService } = await createTestHarness();

    const student = request.agent(app);
    await student
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    // Unverified alumnus cannot be sent mentorship requests
    const badReq = await student
      .post('/api/v1/alumni/mentorship')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        alumnusId: 11,
        requestType: 'mentorship',
        topic: 'Test topic',
        message: 'Trying to message an unverified alumnus.',
      });
    expect(badReq.status).toBe(400);

    // Send structured mentorship request to active alumnus (userId 4, Bangla preferredLanguage)
    const createRes = await student
      .post('/api/v1/alumni/mentorship')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        alumnusId: 4,
        requestType: 'referral',
        topic: 'Backend Engineering Internship Referral',
        message: 'Could you please review my TypeScript/MySQL portfolio for a backend referral?',
      });
    expect(createRes.status).toBe(201);
    const requestId = createRes.body.item.requestId as number;

    // Alumnus 4 received localized Bangla notification
    const alumNotifs = await notificationService.listForUser(4, 10);
    expect(alumNotifs.some((n) => n.eventType === 'MENTORSHIP_REQUEST' && n.language === 'bn')).toBe(
      true
    );

    // Another alumnus (userId 12) gets 403 when trying to respond
    const otherAlum = request.agent(app);
    await otherAlum
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'nadia.rahman@bengalcloud.com.bd', password: TEST_PASSWORD });
    expect(
      (
        await otherAlum
          .post(`/api/v1/alumni/mentorship/${requestId}/respond`)
          .set('X-Requested-With', 'XMLHttpRequest')
          .send({ decision: 'accepted' })
      ).status
    ).toBe(403);

    // Targeted alumnus (userId 4) sees request in inbox and accepts it
    const alum4 = request.agent(app);
    await alum4
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'tariq.mahmud@outlook.com', password: TEST_PASSWORD });

    const inbox = await alum4.get('/api/v1/alumni/mentorship');
    expect(inbox.status).toBe(200);
    expect(inbox.body.items.some((r: { requestId: number }) => r.requestId === requestId)).toBe(
      true
    );

    const acceptRes = await alum4
      .post(`/api/v1/alumni/mentorship/${requestId}/respond`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ decision: 'accepted' });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.item.status).toBe('accepted');

    // Student receives notification & audit log captures decision
    const studentNotifs = await notificationService.listForUser(1, 10);
    expect(studentNotifs.some((n) => n.eventType === 'MENTORSHIP_REQUEST')).toBe(true);

    const audits = await auditLogger.list({ limit: 50, offset: 0 });
    expect(audits.items.some((a) => a.action === 'ALUMNI_MENTORSHIP_ACCEPTED')).toBe(true);
  });

  it('TC-FR-26-2: alumni publish feed posts and students filter them without leaking private email or phone', async () => {
    const { app } = await createTestHarness();

    const alum = request.agent(app);
    await alum
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'tariq.mahmud@outlook.com', password: TEST_PASSWORD });

    const post1 = await alum
      .post('/api/v1/alumni/feed')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        postType: 'advice',
        title: 'How to Prepare Capstone Architecture Docs',
        body: 'Keep your ER diagram and DFD synchronized before coding Phase 1.',
      });
    expect(post1.status).toBe(201);

    const post2 = await alum
      .post('/api/v1/alumni/feed')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        postType: 'job_referral',
        title: 'Graduate Trainee Software Role Open',
        body: 'Two openings for fresh CSE graduates in Dhaka.',
      });
    expect(post2.status).toBe(201);

    const student = request.agent(app);
    await student
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    const feedRes = await student.get('/api/v1/alumni/feed?postType=job_referral');
    expect(feedRes.status).toBe(200);
    expect(feedRes.body.items).toHaveLength(1);
    expect(feedRes.body.items[0].title).toBe('Graduate Trainee Software Role Open');
    expect(JSON.stringify(feedRes.body)).not.toContain('tariq.mahmud@outlook.com');
    expect(JSON.stringify(feedRes.body)).not.toContain('+8801700000000');
  });
});
