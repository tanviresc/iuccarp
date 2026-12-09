import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@iuccarp/shared';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

describe('FR-05, FR-19 & DR-06: Proposal Drafts, Server-Time Deadline, and Supervisor Decision', () => {
  it('TC-FR-05-1: student creates draft, saves updates, submits with immediate receipt, and chosen supervisor decides', async () => {
    const { app, emailLogs } = await createTestHarness();

    const studentAgent = request.agent(app);
    await studentAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    const teamRes = await studentAgent
      .post('/api/v1/capstone/teams')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ name: 'Team Nova', memberEmails: ['2024-3-60-002@std.ewubd.edu'] });
    expect(teamRes.status).toBe(201);
    expect(teamRes.body.item.members).toHaveLength(2);
    const teamId = teamRes.body.item.teamId as number;

    const draftRes = await studentAgent
      .post('/api/v1/capstone/proposals')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        teamId,
        supervisorId: 2,
        title: 'Initial Draft Title',
        abstract: 'Initial draft abstract describing the capstone scope.',
      });
    expect(draftRes.status).toBe(201);
    const proposalId = draftRes.body.item.proposalId as number;

    const autoSaveRes = await studentAgent
      .patch(`/api/v1/capstone/proposals/${proposalId}`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ title: 'Refined Proposal Title' });
    expect(autoSaveRes.status).toBe(200);
    expect(autoSaveRes.body.item.title).toBe('Refined Proposal Title');

    const submitRes = await studentAgent
      .post(`/api/v1/capstone/proposals/${proposalId}/submit`)
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.proposal.status).toBe('submitted');
    expect(submitRes.body.receiptId).toMatch(/^RCPT-/);

    // Another faculty member who is NOT chosen supervisor is denied (FR-19)
    const otherFacultyAgent = request.agent(app);
    await otherFacultyAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'farhana.rahman@ewubd.edu', password: TEST_PASSWORD });
    const deniedDecision = await otherFacultyAgent
      .post(`/api/v1/capstone/proposals/${proposalId}/decision`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ status: 'approved' });
    expect(deniedDecision.status).toBe(403);
    expect(deniedDecision.body.code).toBe(ERROR_CODES.CAPSTONE_NOT_SUPERVISOR);

    // Chosen supervisor requests revision, then approves after resubmit
    const chosenFacultyAgent = request.agent(app);
    await chosenFacultyAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'mahmudul.hasan@ewubd.edu', password: TEST_PASSWORD });

    const beforeEmails = emailLogs.length;
    const revRes = await chosenFacultyAgent
      .post(`/api/v1/capstone/proposals/${proposalId}/decision`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ status: 'revision_requested', decisionNote: 'Clarify dataset scope.' });
    expect(revRes.status).toBe(200);
    expect(revRes.body.item.status).toBe('revision_requested');
    expect(emailLogs.length).toBeGreaterThanOrEqual(beforeEmails + 2); // 2 team members notified

    const approveRes = await chosenFacultyAgent
      .post(`/api/v1/capstone/proposals/${proposalId}/decision`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ status: 'approved', decisionNote: 'Ready to proceed.' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.item.status).toBe('approved');
  });

  it('TC-FR-05-2: refuses proposal submission after server-time deadline', async () => {
    const { app, configService } = await createTestHarness(new Date('2027-07-01T00:00:01.000Z'));

    // Ensure server config deadline is in the past relative to harness clock
    await configService.updateConfig({
      configKey: 'capstone.proposal_deadline_at',
      configValue: '2027-06-30T23:59:59.000Z',
      actorId: 8,
      actorRole: 'maintenance',
    });

    const studentAgent = request.agent(app);
    await studentAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    const teamRes = await studentAgent
      .post('/api/v1/capstone/teams')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ name: 'Late Team', memberEmails: [] });

    const draftRes = await studentAgent
      .post('/api/v1/capstone/proposals')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        teamId: teamRes.body.item.teamId,
        supervisorId: 2,
        title: 'Late Proposal',
        abstract: 'Attempting submission after server deadline.',
      });

    const lateSubmit = await studentAgent
      .post(`/api/v1/capstone/proposals/${draftRes.body.item.proposalId}/submit`)
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(lateSubmit.status).toBe(400);
    expect(lateSubmit.body.code).toBe(ERROR_CODES.CAPSTONE_DEADLINE_PASSED);
  });
});
