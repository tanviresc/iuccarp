import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { DrizzleAnalyticsDataSource } from '../src/modules/admin-analytics-manager/index.js';
import { createDbPool, schema } from '../src/modules/data-access-layer/index.js';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

const runLiveDb = process.env.RUN_DB_TESTS === 'true';

describe('FR-32: Admin Summary Analytics Dashboard', () => {
  it('TC-FR-32-1: enforces admin-only access and returns exact database counts across all modules', async () => {
    const { app, nowProvider } = await createTestHarness();
    const deadlineAt = new Date(nowProvider().getTime() + 10 * 86_400_000).toISOString();

    const student = request.agent(app);
    await student
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    // Non-admin receives 403
    expect((await student.get('/api/v1/admin/analytics')).status).toBe(403);

    // Create sample activity: 1 research project, 1 RA opening + 1 app, 1 job + 1 intern + 1 offered job
    const pi = request.agent(app);
    await pi
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'researcher.demo@ewubd.edu', password: TEST_PASSWORD });
    await pi
      .post('/api/v1/research/projects')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ title: 'Analytics Project', domainId: 1, status: 'active', startYear: 2026 });
    const raOp = await pi
      .post('/api/v1/research/openings')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'RA Test Analytics',
        description: 'Testing analytics RA count.',
        positions: 1,
        deadlineAt,
      });
    await student
      .post(`/api/v1/research/openings/${raOp.body.item.openingId}/apply`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ statement: 'Interested' });

    const emp = request.agent(app);
    await emp
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'hr@demotech.example.com', password: TEST_PASSWORD });
    const internPost = await emp
      .post('/api/v1/career/postings')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Analytics Intern',
        postingType: 'internship',
        field: 'IT',
        description: 'Testing internship placement count.',
        workMode: 'remote',
        deadlineAt,
      });
    const jobPost = await emp
      .post('/api/v1/career/postings')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Analytics Junior Job',
        postingType: 'job',
        field: 'IT',
        description: 'Testing job offer conversion rate.',
        workMode: 'hybrid',
        deadlineAt,
      });

    const admin = request.agent(app);
    await admin
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'admin@ewubd.edu', password: TEST_PASSWORD });

    await admin
      .post(`/api/v1/admin/postings/${internPost.body.item.postingId}/decision`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ decision: 'approved' });
    await admin
      .post(`/api/v1/admin/postings/${jobPost.body.item.postingId}/decision`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ decision: 'approved' });

    await student
      .post(`/api/v1/career/postings/${internPost.body.item.postingId}/apply`)
      .set('X-Requested-With', 'XMLHttpRequest');
    const jobApp = await student
      .post(`/api/v1/career/postings/${jobPost.body.item.postingId}/apply`)
      .set('X-Requested-With', 'XMLHttpRequest');
    await emp
      .patch(`/api/v1/career/applications/${jobApp.body.application.applicationId}/status`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ status: 'offered' });

    const res = await admin.get('/api/v1/admin/analytics');
    expect(res.status).toBe(200);

    const s = res.body.summary;
    expect(s.capstone.archivedProjects).toBe(15);
    expect(s.career.publishedPostings).toBe(2);
    expect(s.career.internshipApplications).toBe(1);
    expect(s.career.offeredJobCount).toBe(1);
    expect(s.career.internshipToJobConversionRate).toBe(100);
    expect(s.alumniAndMeetup.verifiedAlumniCount).toBe(2);
    expect(s.alumniAndMeetup.careerDistribution.length).toBeGreaterThanOrEqual(2);
    expect(s.research.totalProjects).toBe(1);
    expect(s.research.openRaPositions).toBe(1);
    expect(s.research.totalRaApplications).toBe(1);
    expect(s.research.byDepartment[0]).toEqual({
      departmentName: 'Computer Science and Engineering',
      projectCount: 1,
    });
  });

  it.skipIf(!runLiveDb)(
    'TC-FR-32-MYSQL: DrizzleAnalyticsDataSource counts match live MySQL 8.4 tables',
    async () => {
      const { pool, db } = createDbPool(process.env);
      try {
        const ds = new DrizzleAnalyticsDataSource(db);
        const summary = await ds.getSummary();

        const [users, archives, postings, rProjects, raOpenings] = await Promise.all([
          db.select({ userId: schema.user.userId }).from(schema.user),
          db.select({ archiveId: schema.archivedProject.archiveId }).from(schema.archivedProject),
          db.select({ postingId: schema.posting.postingId }).from(schema.posting),
          db.select({ rprojectId: schema.researchProject.rprojectId }).from(schema.researchProject),
          db.select({ openingId: schema.raOpening.openingId }).from(schema.raOpening),
        ]);

        expect(summary.accounts.totalUsers).toBe(users.length);
        expect(summary.capstone.archivedProjects).toBe(archives.length);
        expect(summary.capstone.archivedProjects).toBeGreaterThanOrEqual(15);
        expect(postings.length).toBeGreaterThanOrEqual(4);
        expect(summary.research.totalProjects).toBe(rProjects.length);
        expect(summary.research.totalProjects).toBeGreaterThanOrEqual(3);
        expect(raOpenings.length).toBeGreaterThanOrEqual(2);
      } finally {
        await pool.end();
      }
    }
  );
});
