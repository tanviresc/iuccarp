import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@iuccarp/shared';
import { EICAR_SIGNATURE } from '../src/modules/file-service/index.js';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

describe('FR-06, FR-20 & NFR-06: Milestone Uploads, Shared Project Record, and Feedback', () => {
  it('TC-FR-06-1: accepts valid PDF up to 25 MB, rejects invalid MIME/EICAR without penalizing milestone, and blocks outsiders', async () => {
    const { app } = await createTestHarness();

    const studentAgent = request.agent(app);
    await studentAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    const teamRes = await studentAgent
      .post('/api/v1/capstone/teams')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ name: 'Milestone Team', memberEmails: [] });
    const draftRes = await studentAgent
      .post('/api/v1/capstone/proposals')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        teamId: teamRes.body.item.teamId,
        supervisorId: 2,
        title: 'Milestone Project',
        abstract: 'Testing milestone upload security and shared record access.',
      });
    const proposalId = draftRes.body.item.proposalId as number;

    await studentAgent
      .post(`/api/v1/capstone/proposals/${proposalId}/submit`)
      .set('X-Requested-With', 'XMLHttpRequest');

    const facultyAgent = request.agent(app);
    await facultyAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'mahmudul.hasan@ewubd.edu', password: TEST_PASSWORD });
    await facultyAgent
      .post(`/api/v1/capstone/proposals/${proposalId}/decision`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ status: 'approved' });

    const recordRes = await studentAgent.get(`/api/v1/capstone/projects/${proposalId}`);
    expect(recordRes.status).toBe(200);
    const firstMilestoneId = recordRes.body.milestones[0].milestoneId as number;

    // 1. Spoofed PDF rejected
    const badMime = await studentAgent
      .post(`/api/v1/capstone/milestones/${firstMilestoneId}/upload`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .attach('file', Buffer.from('<html>spoofed</html>'), 'spoofed.pdf');
    expect(badMime.status).toBe(400);
    expect(badMime.body.code).toBe(ERROR_CODES.FILE_INVALID_TYPE);

    // 2. EICAR malware test signature rejected
    const eicarRes = await studentAgent
      .post(`/api/v1/capstone/milestones/${firstMilestoneId}/upload`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .attach('file', Buffer.from(`%PDF-1.4\n${EICAR_SIGNATURE}`), 'eicar.pdf');
    expect(eicarRes.status).toBe(422);
    expect(eicarRes.body.code).toBe(ERROR_CODES.FILE_MALWARE_DETECTED);

    // Milestone stays pending (failed uploads are never penalized)
    const afterFailed = await studentAgent.get(`/api/v1/capstone/projects/${proposalId}`);
    expect(afterFailed.body.milestones[0].status).toBe('pending');

    // 3. Valid PDF succeeds
    const okRes = await studentAgent
      .post(`/api/v1/capstone/milestones/${firstMilestoneId}/upload`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .attach('file', Buffer.from('%PDF-1.4\nValid content\n%%EOF'), 'proposal.pdf');
    expect(okRes.status).toBe(201);
    const fileId = okRes.body.file.fileId as number;
    expect(okRes.body.milestone.status).toBe('submitted');

    // 4. Outsider student gets 403 on shared project record and file download
    const outsiderAgent = request.agent(app);
    await outsiderAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-002@std.ewubd.edu', password: TEST_PASSWORD });
    expect((await outsiderAgent.get(`/api/v1/capstone/projects/${proposalId}`)).status).toBe(403);
    expect((await outsiderAgent.get(`/api/v1/capstone/files/${fileId}`)).status).toBe(403);

    // 5. Supervisor downloads file and posts feedback -> milestone becomes reviewed + student notified
    const dlRes = await facultyAgent.get(`/api/v1/capstone/files/${fileId}`);
    expect(dlRes.status).toBe(200);

    const fbRes = await facultyAgent
      .post(`/api/v1/capstone/milestones/${firstMilestoneId}/feedback`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ comment: 'Well structured architecture diagram.' });
    expect(fbRes.status).toBe(201);

    const updatedRecord = await studentAgent.get(`/api/v1/capstone/projects/${proposalId}`);
    expect(updatedRecord.body.milestones[0].status).toBe('reviewed');
    expect(updatedRecord.body.milestones[0].feedbacks).toHaveLength(1);

    const notifs = await studentAgent.get('/api/v1/notifications');
    expect(
      notifs.body.items.some((n: { eventType: string }) => n.eventType === 'SUPERVISOR_FEEDBACK')
    ).toBe(true);
  });
});
