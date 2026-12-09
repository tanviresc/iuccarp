import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@iuccarp/shared';
import {
  createTestHarness,
  extractLatestCode,
  TEST_PASSWORD,
} from './helpers/create-test-app.js';

describe('FR-36: Password recovery via email link/code or 1-minute mobile OTP', () => {
  it('TC-FR-36-1: email recovery resets password, clears lockout, revokes existing sessions, and allows login', async () => {
    const { app, emailLogs } = await createTestHarness();

    const activeAgent = request.agent(app);
    await activeAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    // Trigger 5 failures from another client to lock account
    for (let i = 0; i < 5; i++) {
      await request(app)
        .post('/api/v1/auth/login')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ email: '2024-3-60-001@std.ewubd.edu', password: 'WrongPassword!' });
    }

    const reqRes = await request(app)
      .post('/api/v1/accounts/password-recovery/request')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', channel: 'email' });
    expect(reqRes.status).toBe(200);

    const code = extractLatestCode(emailLogs);
    const confirmRes = await request(app)
      .post('/api/v1/accounts/password-recovery/confirm')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        email: '2024-3-60-001@std.ewubd.edu',
        channel: 'email',
        code,
        newPassword: 'BrandNewPassword123!',
      });
    expect(confirmRes.status).toBe(200);

    // Existing session revoked
    expect((await activeAgent.get('/api/v1/auth/me')).status).toBe(401);

    // Can log in immediately with new password
    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: 'BrandNewPassword123!' });
    expect(loginRes.status).toBe(200);
  });

  it('TC-FR-36-2: mobile OTP is valid for 60 seconds and rejected after 1 minute', async () => {
    const { app, smsLogs, advanceTimeMs } = await createTestHarness();

    await request(app)
      .post('/api/v1/accounts/password-recovery/request')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'mahmudul.hasan@ewubd.edu', channel: 'sms' });
    const expiredOtp = extractLatestCode(smsLogs);

    // Advance 61 seconds -> OTP must be rejected
    advanceTimeMs(61_000);
    const expiredRes = await request(app)
      .post('/api/v1/accounts/password-recovery/confirm')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        email: 'mahmudul.hasan@ewubd.edu',
        channel: 'sms',
        code: expiredOtp,
        newPassword: 'ResetPassword123!',
      });
    expect(expiredRes.status).toBe(400);
    expect(expiredRes.body.code).toBe(ERROR_CODES.RECOVERY_CODE_EXPIRED);

    // Request a fresh OTP and use within 45 seconds -> succeeds
    await request(app)
      .post('/api/v1/accounts/password-recovery/request')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'mahmudul.hasan@ewubd.edu', channel: 'sms' });
    const freshOtp = extractLatestCode(smsLogs);

    advanceTimeMs(45_000);
    const okRes = await request(app)
      .post('/api/v1/accounts/password-recovery/confirm')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        email: 'mahmudul.hasan@ewubd.edu',
        channel: 'sms',
        code: freshOtp,
        newPassword: 'ResetPassword123!',
      });
    expect(okRes.status).toBe(200);
  });
});
