import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@iuccarp/shared';
import {
  createTestHarness,
  extractLatestCode,
  TEST_PASSWORD,
} from './helpers/create-test-app.js';

describe('FR-34, CON-02 & DR-01: Sign-up, EWU email-domain rules, confirmation, and alumni conversion', () => {
  it('TC-FR-34-1: student signup extracts university_id and activates immediately after email confirmation without Admin', async () => {
    const { app, emailLogs } = await createTestHarness();

    const signupRes = await request(app)
      .post('/api/v1/accounts/signup')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        role: 'student',
        fullName: 'New Student',
        email: '2025-1-60-099@std.ewubd.edu',
        password: 'StrongPassword123!',
        mobile: '+8801711112222',
        preferredLanguage: 'en',
        departmentId: 1,
        admissionTerm: 'Spring 2025',
        expectedGraduationYear: 2029,
      });

    expect(signupRes.status).toBe(201);
    expect(signupRes.body.user.universityId).toBe('2025-1-60-099');
    expect(signupRes.body.user.status).toBe('pending_email');
    // Option A: code is never returned in the API response
    expect(signupRes.body.code).toBeUndefined();

    // Cannot log in before mailbox confirmation
    const preConfirmLogin = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2025-1-60-099@std.ewubd.edu', password: 'StrongPassword123!' });
    expect(preConfirmLogin.status).toBe(403);
    expect(preConfirmLogin.body.code).toBe(ERROR_CODES.AUTH_ACCOUNT_PENDING_EMAIL);

    const code = extractLatestCode(emailLogs);
    const confirmRes = await request(app)
      .post('/api/v1/accounts/confirm-email')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2025-1-60-099@std.ewubd.edu', code });

    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.status).toBe('active');

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2025-1-60-099@std.ewubd.edu', password: 'StrongPassword123!' });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.status).toBe('active');
  });

  it('TC-FR-34-2: rejects @std.ewubd.edu and lookalike domains as faculty; valid @ewubd.edu becomes pending_admin after confirmation', async () => {
    const { app, emailLogs } = await createTestHarness();

    for (const badEmail of [
      '2024-3-60-044@std.ewubd.edu',
      'prof@fake-ewubd.edu',
      'prof@ewubd.edu.evil.com',
    ]) {
      const badRes = await request(app)
        .post('/api/v1/accounts/signup')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({
          role: 'faculty',
          fullName: 'Bad Faculty',
          email: badEmail,
          password: 'StrongPassword123!',
          departmentId: 1,
          designation: 'Lecturer',
          isResearcher: false,
        });
      expect(badRes.status).toBe(400);
      expect(badRes.body.code).toBe(ERROR_CODES.INVALID_ROLE_EMAIL_DOMAIN);
    }

    const okRes = await request(app)
      .post('/api/v1/accounts/signup')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        role: 'faculty',
        fullName: 'Dr. New Faculty',
        email: 'new.prof@ewubd.edu',
        password: 'StrongPassword123!',
        departmentId: 1,
        designation: 'Associate Professor',
        isResearcher: true,
      });
    expect(okRes.status).toBe(201);

    const code = extractLatestCode(emailLogs);
    const confirmRes = await request(app)
      .post('/api/v1/accounts/confirm-email')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'new.prof@ewubd.edu', code });
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.status).toBe('pending_admin');
  });

  it('TC-FR-34-3: employer and past-graduate alumni enter pending_admin queue after confirmation and stay blocked from active endpoints', async () => {
    const { app, emailLogs } = await createTestHarness();

    const empRes = await request(app)
      .post('/api/v1/accounts/signup')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        role: 'employer',
        fullName: 'Tech Recruiter',
        email: 'recruiter@acme.example.com',
        password: 'StrongPassword123!',
        organizationName: 'Acme Corp',
      });
    expect(empRes.status).toBe(201);
    const empCode = extractLatestCode(emailLogs);
    const empConfirm = await request(app)
      .post('/api/v1/accounts/confirm-email')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'recruiter@acme.example.com', code: empCode });
    expect(empConfirm.body.status).toBe('pending_admin');

    const aluRes = await request(app)
      .post('/api/v1/accounts/signup')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        role: 'alumni',
        fullName: 'Past Grad',
        email: 'past.grad@gmail.com',
        password: 'StrongPassword123!',
        universityId: '2018-1-60-077',
        batchYear: 2018,
        graduationYear: 2022,
      });
    expect(aluRes.status).toBe(201);
    const aluCode = extractLatestCode(emailLogs);
    const aluConfirm = await request(app)
      .post('/api/v1/accounts/confirm-email')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'past.grad@gmail.com', code: aluCode });
    expect(aluConfirm.body.status).toBe('pending_admin');

    const aluAgent = request.agent(app);
    await aluAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'past.grad@gmail.com', password: 'StrongPassword123!' });
    const blocked = await aluAgent.get('/api/v1/notifications');
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe(ERROR_CODES.AUTH_ACCOUNT_PENDING_ADMIN);
  });

  it('TC-FR-34-4: student-to-alumni transition promotes personal_email to user.email and switches role while preserving university_id', async () => {
    const { app } = await createTestHarness();

    const studentAgent = request.agent(app);
    await studentAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    const reqRes = await studentAgent
      .post('/api/v1/accounts/request-alumni-transition')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        personalEmail: 'graduated.student@personal.example.com',
        batchYear: 2024,
        graduationYear: 2028,
      });
    expect(reqRes.status).toBe(201);
    const requestId = reqRes.body.requestId as number;

    const adminAgent = request.agent(app);
    await adminAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'admin@ewubd.edu', password: TEST_PASSWORD });

    const approveRes = await adminAgent
      .post(`/api/v1/admin/verification-requests/${requestId}/decision`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ decision: 'approved' });
    expect(approveRes.status).toBe(200);

    // Now logs in using promoted personal email as alumni, keeping university_id
    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'graduated.student@personal.example.com', password: TEST_PASSWORD });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.user.role).toBe('alumni');
    expect(newLogin.body.user.universityId).toBe('2024-3-60-001');
  });
});
