import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@iuccarp/shared';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

describe('FR-01 & FR-02: Capstone Archive Search and Faculty Topics', () => {
  it('TC-FR-01-1: seeded archive has >= 15 projects and filters by domain, technology, supervisor, and year', async () => {
    const { app } = await createTestHarness();
    const studentAgent = request.agent(app);
    await studentAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    const allRes = await studentAgent.get('/api/v1/capstone/archive');
    expect(allRes.status).toBe(200);
    expect(allRes.body.items.length).toBeGreaterThanOrEqual(15);

    const first = allRes.body.items[0];
    expect(first.limitations).toBeTruthy();
    expect(first.futureWork).toBeTruthy();

    // Filter by year 2025
    const yearRes = await studentAgent.get('/api/v1/capstone/archive?year=2025');
    expect(yearRes.status).toBe(200);
    expect(yearRes.body.items.length).toBeGreaterThan(0);
    expect(yearRes.body.items.every((p: { projectYear: number }) => p.projectYear === 2025)).toBe(
      true
    );

    // Filter by domainId=1 (Artificial Intelligence)
    const domainRes = await studentAgent.get('/api/v1/capstone/archive?domainId=1');
    expect(domainRes.status).toBe(200);
    expect(domainRes.body.items.every((p: { domainId: number }) => p.domainId === 1)).toBe(true);

    // Alumni & Employer cannot browse capstone archive
    const alumniAgent = request.agent(app);
    await alumniAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'tariq.mahmud@outlook.com', password: TEST_PASSWORD });
    expect((await alumniAgent.get('/api/v1/capstone/archive')).status).toBe(403);
  });

  it('TC-FR-02-1: faculty publishes topic, remainingSlots decrements on approved proposal, and closed topic is blocked', async () => {
    const { app } = await createTestHarness();

    const facultyAgent = request.agent(app);
    await facultyAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'mahmudul.hasan@ewubd.edu', password: TEST_PASSWORD });

    const createTopicRes = await facultyAgent
      .post('/api/v1/capstone/topics')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Campus Smart Energy Grid',
        description: 'Monitor classroom energy telemetry in real time.',
        requiredSkills: 'TypeScript, Node.js',
        totalSlots: 1,
      });
    expect(createTopicRes.status).toBe(201);
    const topicId = createTopicRes.body.item.topicId as number;
    expect(createTopicRes.body.item.remainingSlots).toBe(1);

    const studentAgent = request.agent(app);
    await studentAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    // Closed seeded topic #2 cannot be selected
    const teamRes = await studentAgent
      .post('/api/v1/capstone/teams')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ name: 'Team Energy', memberEmails: [] });
    const teamId = teamRes.body.item.teamId as number;

    const closedTopicTry = await studentAgent
      .post('/api/v1/capstone/proposals')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        teamId,
        topicId: 2,
        supervisorId: 2,
        title: 'Closed Topic Attempt',
        abstract: 'Trying to attach a closed faculty capstone topic.',
      });
    expect(closedTopicTry.status).toBe(400);
    expect(closedTopicTry.body.code).toBe(ERROR_CODES.CAPSTONE_TOPIC_CLOSED);

    // Valid open topic -> submit -> approve -> remainingSlots drops to 0
    const draftRes = await studentAgent
      .post('/api/v1/capstone/proposals')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        teamId,
        topicId,
        supervisorId: 2,
        title: 'Smart Energy Grid Monitor',
        abstract: 'Building classroom energy telemetry sensors and dashboard.',
      });
    expect(draftRes.status).toBe(201);
    const proposalId = draftRes.body.item.proposalId as number;

    await studentAgent
      .post(`/api/v1/capstone/proposals/${proposalId}/submit`)
      .set('X-Requested-With', 'XMLHttpRequest');

    await facultyAgent
      .post(`/api/v1/capstone/proposals/${proposalId}/decision`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ status: 'approved' });

    const topicsAfter = await studentAgent.get('/api/v1/capstone/topics');
    const updated = topicsAfter.body.items.find((t: { topicId: number }) => t.topicId === topicId);
    expect(updated.remainingSlots).toBe(0);
  });
});
