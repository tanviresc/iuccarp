import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@iuccarp/shared';
import { decryptMobile } from '../src/modules/data-access-layer/index.js';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

describe('FR-37: Profile update, encrypted mobile storage, and password change', () => {
  it('TC-FR-37-1: valid profile changes persist with AES-256-GCM mobile encryption and invalid edits save nothing', async () => {
    const { app, env, accountRepo } = await createTestHarness();
    const agent = request.agent(app);

    await agent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    const patchRes = await agent
      .patch('/api/v1/accounts/profile')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        fullName: 'Updated Student Name',
        personalEmail: 'student.personal@example.com',
        mobile: '+8801899887766',
        preferredLanguage: 'bn',
        expectedGraduationYear: 2029,
      });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.profile.fullName).toBe('Updated Student Name');
    expect(patchRes.body.profile.mobile).toBe('+8801899887766');
    expect(patchRes.body.profile.preferredLanguage).toBe('bn');

    // Verify stored mobile is AES-256-GCM encrypted at rest (not plaintext)
    const rawUser = await accountRepo.findById(1);
    expect(rawUser?.mobileEncrypted).toBeInstanceOf(Buffer);
    expect(rawUser!.mobileEncrypted!.toString('utf8')).not.toContain('01899887766');
    expect(decryptMobile(rawUser!.mobileEncrypted!, env.DATA_ENCRYPTION_KEY)).toBe('+8801899887766');

    // Invalid update leaves stored data untouched
    const badPatch = await agent
      .patch('/api/v1/accounts/profile')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        fullName: 'X',
        personalEmail: 'not-an-email',
      });
    expect(badPatch.status).toBe(400);
    expect(badPatch.body.code).toBe(ERROR_CODES.VALIDATION_ERROR);

    const getRes = await agent.get('/api/v1/accounts/profile');
    expect(getRes.body.profile.fullName).toBe('Updated Student Name');

    // Change password rejects wrong current password, accepts valid current password
    const badPw = await agent
      .post('/api/v1/accounts/change-password')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ currentPassword: 'WrongCurrentPassword', newPassword: 'NewValidPassword123!' });
    expect(badPw.status).toBe(400);
    expect(badPw.body.code).toBe(ERROR_CODES.CURRENT_PASSWORD_INVALID);

    const okPw = await agent
      .post('/api/v1/accounts/change-password')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ currentPassword: TEST_PASSWORD, newPassword: 'NewValidPassword123!' });
    expect(okPw.status).toBe(200);
  });
});
