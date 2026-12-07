import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@iuccarp/shared';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

describe('FR-16, FR-17, FR-22, FR-23 & FR-38: Research Expertise, RA Openings & Continuation Requests', () => {
  it('TC-FR-16-1: PI sets domain expertise and creates active/completed projects; domain filter returns matches; non-PI faculty blocked', async () => {
    const { app } = await createTestHarness();

    const regularFaculty = request.agent(app);
    await regularFaculty
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'faculty.demo@ewubd.edu', password: TEST_PASSWORD });

    // Non-PI faculty receives 403 on PI tools
    expect(
      (
        await regularFaculty
          .put('/api/v1/research/expertise/me')
          .set('X-Requested-With', 'XMLHttpRequest')
          .send({ tags: [{ domainId: 1, proficiency: 'expert' }] })
      ).status
    ).toBe(403);

    // Researcher PI (userId 3) sets expertise tags and creates active + completed projects
    const pi = request.agent(app);
    await pi
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'researcher.demo@ewubd.edu', password: TEST_PASSWORD });

    const tagsRes = await pi
      .put('/api/v1/research/expertise/me')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        tags: [
          { domainId: 1, proficiency: 'expert' },
          { domainId: 4, proficiency: 'intermediate' },
        ],
      });
    expect(tagsRes.status).toBe(200);
    expect(tagsRes.body.tags).toHaveLength(2);

    const activeProj = await pi
      .post('/api/v1/research/projects')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Bangla Medical NER',
        description: 'Active clinical NLP study.',
        domainId: 1,
        status: 'active',
        startYear: 2026,
      });
    expect(activeProj.status).toBe(201);

    const completedProj = await pi
      .post('/api/v1/research/projects')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Campus Sensor Routing',
        description: 'Completed routing benchmark.',
        domainId: 3,
        status: 'completed',
        startYear: 2024,
        endYear: 2025,
      });
    expect(completedProj.status).toBe(201);

    // Student filters faculty expertise by domain
    const student = request.agent(app);
    await student
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    const aiMatch = await student.get('/api/v1/research/expertise?domainId=1');
    expect(aiMatch.status).toBe(200);
    expect(aiMatch.body.items).toHaveLength(1);
    expect(aiMatch.body.items[0].facultyId).toBe(3);
    expect(aiMatch.body.items[0].projects).toHaveLength(2);

    const swMatch = await student.get('/api/v1/research/expertise?domainId=2');
    expect(swMatch.status).toBe(200);
    expect(swMatch.body.items).toHaveLength(0);
  });

  it('TC-FR-17-1 & TC-FR-22-1: student applies to RA opening once before server deadline; PI assigns team role and sends notification', async () => {
    const { app, auditLogger, notificationService, nowProvider, advanceTimeMs } =
      await createTestHarness();
    const baseMs = nowProvider().getTime();

    const pi = request.agent(app);
    await pi
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'researcher.demo@ewubd.edu', password: TEST_PASSWORD });

    const opOpen = await pi
      .post('/api/v1/research/openings')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'RA — Bangla NLP Corpus',
        description: 'Annotate and train evaluation baselines.',
        requiredSkills: 'Python, NLP',
        positions: 2,
        deadlineAt: new Date(baseMs + 5 * 86_400_000).toISOString(),
      });
    expect(opOpen.status).toBe(201);

    const opExpiring = await pi
      .post('/api/v1/research/openings')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'RA — Short Deadline Slot',
        description: 'Expires in 2 days.',
        positions: 1,
        deadlineAt: new Date(baseMs + 2 * 86_400_000).toISOString(),
      });
    expect(opExpiring.status).toBe(201);

    const student = request.agent(app);
    await student
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    const applyRes = await student
      .post(`/api/v1/research/openings/${opOpen.body.item.openingId}/apply`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ statement: 'Completed NLP elective with Python experience.' });
    expect(applyRes.status).toBe(201);
    const appId = applyRes.body.application.raApplicationId as number;

    // Duplicate application blocked with 409
    const dupRes = await student
      .post(`/api/v1/research/openings/${opOpen.body.item.openingId}/apply`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ statement: 'Duplicate' });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe(ERROR_CODES.RESEARCH_ALREADY_APPLIED);

    // PI accepts application and assigns teamRole
    const acceptRes = await pi
      .post(`/api/v1/research/ra-applications/${appId}/decision`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ decision: 'accepted', teamRole: 'NLP Data Lead' });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.application.status).toBe('accepted');
    expect(acceptRes.body.application.teamRole).toBe('NLP Data Lead');

    // Student sees assigned role and notification + audit entry
    const myApps = await student.get('/api/v1/research/ra-applications/me');
    expect(myApps.body.items[0].teamRole).toBe('NLP Data Lead');

    const studentNotifs = await notificationService.listForUser(1, 10);
    expect(studentNotifs.some((n) => n.eventType === 'RESEARCH_UPDATE')).toBe(true);

    const audits = await auditLogger.list({ limit: 50, offset: 0 });
    expect(audits.items.some((a) => a.action === 'RESEARCH_RA_ACCEPTED')).toBe(true);

    // Server-time deadline check after advancing past opExpiring deadline
    advanceTimeMs(3 * 86_400_000);
    await student
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });
    const lateRes = await student
      .post(`/api/v1/research/openings/${opExpiring.body.item.openingId}/apply`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ statement: 'Too late' });
    expect(lateRes.status).toBe(400);
    expect(lateRes.body.code).toBe(ERROR_CODES.RESEARCH_DEADLINE_PASSED);
  });

  it('TC-FR-23-1: student requests continuation of completed research only; PI approves and notifies student', async () => {
    const { app, auditLogger, notificationService } = await createTestHarness();

    const pi = request.agent(app);
    await pi
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'researcher.demo@ewubd.edu', password: TEST_PASSWORD });

    const activeRes = await pi
      .post('/api/v1/research/projects')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Still Active Project',
        domainId: 1,
        status: 'active',
        startYear: 2026,
      });

    const completedRes = await pi
      .post('/api/v1/research/projects')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Completed Energy Model',
        domainId: 4,
        status: 'completed',
        startYear: 2024,
        endYear: 2025,
      });

    const student = request.agent(app);
    await student
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    // Refuses continuation on still-active project
    const badCont = await student
      .post('/api/v1/research/continuations')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        rprojectId: activeRes.body.item.rprojectId,
        justification: 'Extending an active study should be rejected.',
      });
    expect(badCont.status).toBe(400);
    expect(badCont.body.code).toBe(ERROR_CODES.RESEARCH_PROJECT_NOT_COMPLETED);

    // Continuation on completed project succeeds & PI approves
    const okCont = await student
      .post('/api/v1/research/continuations')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        rprojectId: completedRes.body.item.rprojectId,
        justification: 'Adding rooftop solar forecasting to the completed 2025 dataset.',
      });
    expect(okCont.status).toBe(201);
    const reqId = okCont.body.item.requestId as number;

    const approveRes = await pi
      .post(`/api/v1/research/continuations/${reqId}/decision`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ decision: 'approved' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.item.status).toBe('approved');

    const myCont = await student.get('/api/v1/research/continuations');
    expect(myCont.body.items[0].status).toBe('approved');

    const studentNotifs = await notificationService.listForUser(1, 10);
    expect(studentNotifs.some((n) => n.eventType === 'RESEARCH_UPDATE')).toBe(true);

    const audits = await auditLogger.list({ limit: 50, offset: 0 });
    expect(audits.items.some((a) => a.action === 'RESEARCH_CONTINUATION_APPROVED')).toBe(true);
  });
});
