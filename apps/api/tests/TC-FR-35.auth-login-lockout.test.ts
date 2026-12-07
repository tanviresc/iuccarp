import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@iuccarp/shared';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

describe('FR-35: Login, 5-attempt 15-minute lockout, sliding timeout, and pending-verification gate', () => {
  it('TC-FR-35-1: active user logs in, receives HttpOnly session cookie + 2-min warning metadata, and can log out', async () => {
    const { app } = await createTestHarness();
    const agent = request.agent(app);

    const loginRes = await agent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.role).toBe('student');
    expect(loginRes.body.user.passwordHash).toBeUndefined();
    expect(loginRes.body.user.mobileEncrypted).toBeUndefined();
    expect(loginRes.body.session.warningBeforeSeconds).toBe(120);

    const setCookie = loginRes.headers['set-cookie'];
    expect(setCookie?.[0]).toContain('HttpOnly');

    const meRes = await agent.get('/api/v1/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('2024-3-60-001@std.ewubd.edu');

    const logoutRes = await agent
      .post('/api/v1/auth/logout')
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(logoutRes.status).toBe(200);

    const afterLogout = await agent.get('/api/v1/auth/me');
    expect(afterLogout.status).toBe(401);
  });

  it('TC-FR-35-2: locks account on 5th failed login for 15 minutes and allows login after lockout expires', async () => {
    const { app, advanceTimeMs } = await createTestHarness();

    for (let i = 1; i <= 4; i++) {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({ email: '2024-3-60-001@std.ewubd.edu', password: 'WrongPassword!' });
      expect(res.status).toBe(401);
      expect(res.body.code).toBe(ERROR_CODES.AUTH_INVALID_CREDENTIALS);
    }

    const fifthRes = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: 'WrongPassword!' });
    expect(fifthRes.status).toBe(403);
    expect(fifthRes.body.code).toBe(ERROR_CODES.AUTH_ACCOUNT_LOCKED);

    // Even the right password is rejected while locked
    const duringLockout = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });
    expect(duringLockout.status).toBe(403);
    expect(duringLockout.body.code).toBe(ERROR_CODES.AUTH_ACCOUNT_LOCKED);

    // Advance 15 minutes + 1 second
    advanceTimeMs(15 * 60_000 + 1_000);

    const afterLockout = await request(app)
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });
    expect(afterLockout.status).toBe(200);
    expect(afterLockout.body.user.status).toBe('active');
  });

  it('TC-FR-35-3: session expires after 30 minutes of inactivity unless extended by keep-alive', async () => {
    const { app, advanceTimeMs } = await createTestHarness();
    const agent = request.agent(app);

    const loginRes = await agent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'faculty.demo@ewubd.edu', password: TEST_PASSWORD });
    expect(loginRes.status).toBe(200);

    // Advance 28 minutes (2 minutes before expiry) and extend via keep-alive
    advanceTimeMs(28 * 60_000);
    const keepAliveRes = await agent
      .post('/api/v1/auth/keep-alive')
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(keepAliveRes.status).toBe(200);

    // Advance another 10 minutes (38 minutes total, 10 minutes after keep-alive -> still valid)
    advanceTimeMs(10 * 60_000);
    const stillValid = await agent.get('/api/v1/auth/me');
    expect(stillValid.status).toBe(200);

    // Advance 31 minutes without activity -> session expires
    advanceTimeMs(31 * 60_000);
    const expired = await agent.get('/api/v1/auth/me');
    expect(expired.status).toBe(401);
  });

  it('TC-FR-35-4: pending_admin user can sign in to view status but cannot reach active-only endpoints', async () => {
    const { app } = await createTestHarness();
    const agent = request.agent(app);

    const loginRes = await agent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'pending.hr@newcorp.example.com', password: TEST_PASSWORD });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.status).toBe('pending_admin');

    const notificationsRes = await agent.get('/api/v1/notifications');
    expect(notificationsRes.status).toBe(403);
    expect(notificationsRes.body.code).toBe(ERROR_CODES.AUTH_ACCOUNT_PENDING_ADMIN);
  });
});
