import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

describe('FR-03 & FR-04: Idea Board, Faculty Advice, and Originality Check', () => {
  it('TC-FR-03-1: student posts idea, originality check flags matching archive with Limitations & Future Work, and faculty posts advice', async () => {
    const { app } = await createTestHarness();

    const studentAgent = request.agent(app);
    await studentAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    const matchingRes = await studentAgent
      .post('/api/v1/capstone/ideas')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Dhaka Traffic Congestion Predictor with Intersection Sensors',
        keywords: 'dhaka, traffic, congestion, predictor',
        description:
          'Predict short-term traffic bottlenecks at Dhaka intersections using road sensor telemetry.',
      });
    expect(matchingRes.status).toBe(201);
    expect(matchingRes.body.originalityMatches.length).toBeGreaterThan(0);
    expect(matchingRes.body.originalityMatches[0].limitations).toBeTruthy();
    expect(matchingRes.body.originalityMatches[0].futureWork).toBeTruthy();

    const ideaId = matchingRes.body.idea.ideaId as number;

    const facultyAgent = request.agent(app);
    await facultyAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'mahmudul.hasan@ewubd.edu', password: TEST_PASSWORD });

    const adviceRes = await facultyAgent
      .post(`/api/v1/capstone/ideas/${ideaId}/advice`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ body: 'Focus on nighttime infrared telemetry to address prior limitations.' });
    expect(adviceRes.status).toBe(201);

    const listRes = await studentAgent.get('/api/v1/capstone/ideas');
    const found = listRes.body.items.find((i: { ideaId: number }) => i.ideaId === ideaId);
    expect(found.comments).toHaveLength(1);
    expect(found.comments[0].commentType).toBe('faculty_advice');
  });

  it('TC-FR-04-1: unrelated idea produces zero originality flags', async () => {
    const { app } = await createTestHarness();

    const studentAgent = request.agent(app);
    await studentAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    const unrelatedRes = await studentAgent
      .post('/api/v1/capstone/originality-check')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Autonomous Deep-Sea Coral Reef Acoustic Mapper',
        keywords: 'submarine, acoustic, coral, sonar',
        abstract:
          'Maps benthic coral bleaching patterns using hydrophone arrays mounted on underwater gliders.',
      });
    expect(unrelatedRes.status).toBe(200);
    expect(unrelatedRes.body.matches).toHaveLength(0);
  });
});
