import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

describe('FR-14, FR-25, NFR-11, CON-01 & DR-05: Alumni Field-Level Privacy & Verified Directory Search', () => {
  it('TC-FR-25-1 & TC-NFR-11: exposes only organization by default, omits private email/phone from all endpoints, and applies toggles immediately', async () => {
    const { app } = await createTestHarness();

    const studentAgent = request.agent(app);
    await studentAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    const alumniAgent = request.agent(app);
    await alumniAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'tariq.mahmud@outlook.com', password: TEST_PASSWORD });

    // 1. Default privacy: only organization is visible; all other fields + email + phone are null
    const dirDefault = await studentAgent.get('/api/v1/alumni/directory');
    expect(dirDefault.status).toBe(200);
    const demoDefault = dirDefault.body.items.find(
      (a: { userId: number }) => a.userId === 4
    );
    expect(demoDefault).toBeDefined();
    expect(demoDefault.organization).toBe('Grameen Digital Solutions');
    expect(demoDefault.batchYear).toBeNull();
    expect(demoDefault.currentPosition).toBeNull();
    expect(demoDefault.industry).toBeNull();
    expect(demoDefault.careerPath).toBeNull();
    expect(demoDefault.higherStudies).toBeNull();
    expect(demoDefault.linkedinUrl).toBeNull();
    expect(demoDefault.publicEmail).toBeNull();
    expect(demoDefault.publicPhone).toBeNull();
    expect(JSON.stringify(dirDefault.body)).not.toContain('tariq.mahmud@outlook.com');
    expect(JSON.stringify(dirDefault.body)).not.toContain('+8801700000000');

    // Detail endpoint matches default privacy
    const detailDefault = await studentAgent.get('/api/v1/alumni/directory/4');
    expect(detailDefault.status).toBe(200);
    expect(detailDefault.body.profile.publicEmail).toBeNull();
    expect(detailDefault.body.profile.publicPhone).toBeNull();

    // 2. Setting email/phone to verified_users STILL hides them (NFR-11 requires 'public')
    await alumniAgent
      .put('/api/v1/alumni/profile/me')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        privacy: {
          current_position: 'verified_users',
          industry: 'verified_users',
          batch_year: 'verified_users',
          email: 'verified_users',
          phone: 'verified_users',
        },
      });

    const afterVerifiedToggle = await studentAgent.get('/api/v1/alumni/directory/4');
    expect(afterVerifiedToggle.body.profile.currentPosition).toBe('Software Engineer');
    expect(afterVerifiedToggle.body.profile.industry).toBe('IT');
    expect(afterVerifiedToggle.body.profile.batchYear).toBe(2019);
    expect(afterVerifiedToggle.body.profile.publicEmail).toBeNull();
    expect(afterVerifiedToggle.body.profile.publicPhone).toBeNull();

    // 3. Setting email & phone explicitly to 'public' exposes them immediately
    await alumniAgent
      .put('/api/v1/alumni/profile/me')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        privacy: {
          email: 'public',
          phone: 'public',
        },
      });

    const afterPublicToggle = await studentAgent.get('/api/v1/alumni/directory/4');
    expect(afterPublicToggle.body.profile.publicEmail).toBe('tariq.mahmud@outlook.com');
    expect(afterPublicToggle.body.profile.publicPhone).toBe('+8801700000000');
  });

  it('TC-FR-14-1: directory lists only verified active alumni and filters by company, industry, role, batch, and expertise', async () => {
    const { app } = await createTestHarness();

    // Expose Nadia's (userId 12) fields for directory filtering
    const founderAgent = request.agent(app);
    await founderAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'nadia.rahman@bengalcloud.com.bd', password: TEST_PASSWORD });
    await founderAgent
      .put('/api/v1/alumni/profile/me')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        privacy: {
          batch_year: 'verified_users',
          current_position: 'verified_users',
          industry: 'verified_users',
          career_path: 'verified_users',
          higher_studies: 'verified_users',
        },
      });

    const studentAgent = request.agent(app);
    await studentAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    // Pending/unverified alumnus (userId 11) must NEVER appear
    const allRes = await studentAgent.get('/api/v1/alumni/directory');
    expect(allRes.status).toBe(200);
    expect(allRes.body.items.some((a: { userId: number }) => a.userId === 11)).toBe(false);
    expect((await studentAgent.get('/api/v1/alumni/directory/11')).status).toBe(404);

    // Filter by company, industry, role, batch, expertise
    const byCompany = await studentAgent.get('/api/v1/alumni/directory?company=Bengal');
    expect(byCompany.body.items).toHaveLength(1);
    expect(byCompany.body.items[0].userId).toBe(12);

    const byIndustryRoleBatch = await studentAgent.get(
      '/api/v1/alumni/directory?industry=Cloud&role=CTO&batch=2018&expertise=Distributed'
    );
    expect(byIndustryRoleBatch.body.items).toHaveLength(1);
    expect(byIndustryRoleBatch.body.items[0].fullName).toBe('Nadia Rahman');
  });
});
