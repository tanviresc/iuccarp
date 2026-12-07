import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES, PORTFOLIO_ITEM_TYPE_ENUM } from '@iuccarp/shared';
import { EICAR_SIGNATURE } from '../src/modules/file-service/index.js';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

describe('FR-07, FR-08, NFR-07 & NFR-16: Digital Portfolio, CV Upload & Visibility Rules', () => {
  it('TC-FR-07-1: student builds portfolio with all 5 item types, uploads PDF CV, and rejects spoofed/EICAR files', async () => {
    const { app } = await createTestHarness();

    const studentAgent = request.agent(app);
    await studentAgent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    // Lookups & update headline/summary/skills
    const lookups = await studentAgent.get('/api/v1/career/lookups');
    expect(lookups.status).toBe(200);
    expect(lookups.body.skills.length).toBeGreaterThanOrEqual(5);

    const updateRes = await studentAgent
      .put('/api/v1/career/portfolio/me')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        headline: 'Full-Stack & Security Researcher',
        summary: 'Experienced in TypeScript, MySQL, and automated Playwright testing.',
        visibility: 'private',
        skillIds: [1, 2, 5],
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.portfolio.headline).toBe('Full-Stack & Security Researcher');
    expect(updateRes.body.portfolio.skills.map((s: { name: string }) => s.name)).toEqual([
      'TypeScript',
      'React',
      'SQL',
    ]);

    // Add all 5 item types, edit one, delete one
    const createdIds: number[] = [];
    for (const itemType of PORTFOLIO_ITEM_TYPE_ENUM) {
      const addRes = await studentAgent
        .post('/api/v1/career/portfolio/me/items')
        .set('X-Requested-With', 'XMLHttpRequest')
        .send({
          itemType,
          title: `Sample ${itemType}`,
          organization: 'EWU',
          startDate: '2026-01-01',
          endDate: '2026-05-01',
          linkUrl: 'https://example.com/work',
          description: `Details for ${itemType}`,
        });
      expect(addRes.status).toBe(201);
      createdIds.push(addRes.body.item.itemId);
    }

    const patchRes = await studentAgent
      .patch(`/api/v1/career/portfolio/me/items/${createdIds[0]}`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ title: 'Updated Project Entry' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.item.title).toBe('Updated Project Entry');

    const delRes = await studentAgent
      .delete(`/api/v1/career/portfolio/me/items/${createdIds[4]}`)
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(delRes.status).toBe(204);

    // Reject spoofed PDF and EICAR malware payload (NFR-16)
    const badMime = await studentAgent
      .post('/api/v1/career/portfolio/me/cv')
      .set('X-Requested-With', 'XMLHttpRequest')
      .attach('file', Buffer.from('not-a-pdf'), 'fake.pdf');
    expect(badMime.status).toBe(400);
    expect(badMime.body.code).toBe(ERROR_CODES.FILE_INVALID_TYPE);

    const eicarRes = await studentAgent
      .post('/api/v1/career/portfolio/me/cv')
      .set('X-Requested-With', 'XMLHttpRequest')
      .attach('file', Buffer.from(`%PDF-1.4\n${EICAR_SIGNATURE}`), 'infected.pdf');
    expect(eicarRes.status).toBe(422);
    expect(eicarRes.body.code).toBe(ERROR_CODES.FILE_MALWARE_DETECTED);

    // Upload valid PDF CV & download it
    const validPdf = Buffer.from('%PDF-1.4\nStudent Resume Content\n%%EOF');
    const okCv = await studentAgent
      .post('/api/v1/career/portfolio/me/cv')
      .set('X-Requested-With', 'XMLHttpRequest')
      .attach('file', validPdf, 'resume.pdf');
    expect(okCv.status).toBe(200);
    expect(okCv.body.portfolio.hasCv).toBe(true);

    const dlOwn = await studentAgent.get('/api/v1/career/portfolios/1/cv');
    expect(dlOwn.status).toBe(200);
    expect(dlOwn.headers['content-type']).toContain('application/pdf');
    expect(dlOwn.body.toString()).toContain('Student Resume Content');
  });

  it('TC-FR-08-1: enforces private, verified_employers, and all_users visibility across portfolio and CV endpoints', async () => {
    const { app } = await createTestHarness();

    const owner = request.agent(app);
    await owner
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    await owner
      .put('/api/v1/career/portfolio/me')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ headline: 'Private Portfolio', visibility: 'private', skillIds: [1] });
    await owner
      .post('/api/v1/career/portfolio/me/cv')
      .set('X-Requested-With', 'XMLHttpRequest')
      .attach('file', Buffer.from('%PDF-1.4\nResume\n%%EOF'), 'cv.pdf');

    const otherStudent = request.agent(app);
    await otherStudent
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-002@std.ewubd.edu', password: TEST_PASSWORD });

    const faculty = request.agent(app);
    await faculty
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'faculty.demo@ewubd.edu', password: TEST_PASSWORD });

    const employer = request.agent(app);
    await employer
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'hr@demotech.example.com', password: TEST_PASSWORD });

    const alumni = request.agent(app);
    await alumni
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'alumni.demo@example.com', password: TEST_PASSWORD });

    const admin = request.agent(app);
    await admin
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'admin@ewubd.edu', password: TEST_PASSWORD });

    // 1. Visibility = private -> only owner & admin can access; everyone else gets 403 on JSON and CV
    expect((await otherStudent.get('/api/v1/career/portfolios/1')).status).toBe(403);
    expect((await otherStudent.get('/api/v1/career/portfolios/1/cv')).status).toBe(403);
    expect((await faculty.get('/api/v1/career/portfolios/1')).status).toBe(403);
    expect((await employer.get('/api/v1/career/portfolios/1')).status).toBe(403);
    expect((await employer.get('/api/v1/career/portfolios/1/cv')).status).toBe(403);
    expect((await alumni.get('/api/v1/career/portfolios/1')).status).toBe(403);
    expect((await admin.get('/api/v1/career/portfolios/1')).status).toBe(200);

    // 2. Switch to verified_employers -> active employer allowed immediately; other student & faculty still 403
    await owner
      .put('/api/v1/career/portfolio/me')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ visibility: 'verified_employers' });

    expect((await employer.get('/api/v1/career/portfolios/1')).status).toBe(200);
    expect((await employer.get('/api/v1/career/portfolios/1/cv')).status).toBe(200);
    expect((await otherStudent.get('/api/v1/career/portfolios/1')).status).toBe(403);
    expect((await faculty.get('/api/v1/career/portfolios/1')).status).toBe(403);

    // 3. Switch to all_users -> student, faculty, employer allowed; alumni still 403
    await owner
      .put('/api/v1/career/portfolio/me')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ visibility: 'all_users' });

    expect((await otherStudent.get('/api/v1/career/portfolios/1')).status).toBe(200);
    expect((await faculty.get('/api/v1/career/portfolios/1')).status).toBe(200);
    expect((await employer.get('/api/v1/career/portfolios/1')).status).toBe(200);
    expect((await alumni.get('/api/v1/career/portfolios/1')).status).toBe(403);
  });
});
