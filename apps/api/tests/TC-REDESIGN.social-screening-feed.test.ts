import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@iuccarp/shared';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

describe('UI Redesign APIs: Archive Stars/Comments, Career Screening & Role Feed', () => {
  it('supports starring and editable/deletable comments on Capstone Archive with RBAC checks', async () => {
    const { app } = await createTestHarness();

    const student = request.agent(app);
    await student
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    const faculty = request.agent(app);
    await faculty
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'faculty.demo@ewubd.edu', password: TEST_PASSWORD });

    const admin = request.agent(app);
    await admin
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'admin@ewubd.edu', password: TEST_PASSWORD });

    const alumni = request.agent(app);
    await alumni
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'alumni.demo@example.com', password: TEST_PASSWORD });

    // Alumni cannot view archive and therefore cannot comment/star
    expect((await alumni.post('/api/v1/capstone/archive/1/star').set('X-Requested-With', 'XMLHttpRequest')).status).toBe(403);
    expect(
      (
        await alumni
          .post('/api/v1/capstone/archive/1/comments')
          .set('X-Requested-With', 'XMLHttpRequest')
          .send({ body: 'Great work!' })
      ).status
    ).toBe(403);

    // Student stars and unstars archive #1
    const starRes = await student
      .post('/api/v1/capstone/archive/1/star')
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(starRes.status).toBe(200);
    expect(starRes.body.starCount).toBe(1);
    expect(starRes.body.starredByMe).toBe(true);

    // Faculty sees starCount=1 and starredByMe=false
    const listAsFac = await faculty.get('/api/v1/capstone/archive');
    expect(listAsFac.status).toBe(200);
    const archivedOne = listAsFac.body.items.find((x: { archiveId: number }) => x.archiveId === 1);
    expect(archivedOne.starCount).toBe(1);
    expect(archivedOne.starredByMe).toBe(false);

    // Student comments on archive #1
    const commentRes = await student
      .post('/api/v1/capstone/archive/1/comments')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ body: 'Very helpful architecture section for our upcoming proposal.' });
    expect(commentRes.status).toBe(201);
    const commentId = commentRes.body.item.commentId;

    // Non-author faculty cannot edit or delete student's comment
    const badEdit = await faculty
      .patch(`/api/v1/capstone/archive/comments/${commentId}`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ body: 'Hijacked comment' });
    expect(badEdit.status).toBe(403);

    const badDelete = await faculty
      .delete(`/api/v1/capstone/archive/comments/${commentId}`)
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(badDelete.status).toBe(403);

    // Author edits own comment
    const editRes = await student
      .patch(`/api/v1/capstone/archive/comments/${commentId}`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ body: 'Updated: very helpful limitations & future work section.' });
    expect(editRes.status).toBe(200);
    expect(editRes.body.item.isEdited).toBe(true);
    expect(editRes.body.item.body).toContain('Updated:');

    // Student unstars archive #1
    const unstarRes = await student
      .delete('/api/v1/capstone/archive/1/star')
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(unstarRes.status).toBe(200);
    expect(unstarRes.body.starCount).toBe(0);
    expect(unstarRes.body.starredByMe).toBe(false);

    // Admin can delete any comment
    const adminDel = await admin
      .delete(`/api/v1/capstone/archive/comments/${commentId}`)
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(adminDel.status).toBe(200);

    const afterDel = await student.get('/api/v1/capstone/archive/1/comments');
    expect(afterDel.status).toBe(200);
    expect(afterDel.body.items).toHaveLength(0);
  });

  it('enforces recruiter screening questions and saves applicant description + answers', async () => {
    const { app, nowProvider } = await createTestHarness();
    const deadlineAt = new Date(nowProvider().getTime() + 10 * 86_400_000).toISOString();

    const employer = request.agent(app);
    await employer
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'hr@demotech.example.com', password: TEST_PASSWORD });

    const admin = request.agent(app);
    await admin
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'admin@ewubd.edu', password: TEST_PASSWORD });

    const createRes = await employer
      .post('/api/v1/career/postings')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'AI Frontend Engineer Intern',
        postingType: 'internship',
        field: 'Frontend Engineering',
        description: 'Build clean TypeScript & React dashboards with screening workflow.',
        workMode: 'hybrid',
        isPaid: true,
        deadlineAt,
        screeningQuestions: [
          {
            questionId: 'q1',
            prompt: 'Share a React component or app you built.',
            required: true,
          },
          {
            questionId: 'q2',
            prompt: 'When can you start?',
            required: false,
          },
        ],
      });
    expect(createRes.status).toBe(201);
    const postingId = createRes.body.item.postingId;

    await admin
      .post(`/api/v1/admin/postings/${postingId}/decision`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ decision: 'approved' });

    const student = request.agent(app);
    await student
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    // Applying without required screening answer returns 400
    const missingAnswerRes = await student
      .post(`/api/v1/career/postings/${postingId}/apply`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        applicantDescription: 'Excited about React engineering.',
        screeningAnswers: [],
      });
    expect(missingAnswerRes.status).toBe(400);
    expect(missingAnswerRes.body.code).toBe(ERROR_CODES.VALIDATION_ERROR);

    // Applying with required answer and description succeeds
    const okApply = await student
      .post(`/api/v1/career/postings/${postingId}/apply`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        applicantDescription: 'Senior CSE student passionate about clean React UX.',
        screeningAnswers: [
          {
            questionId: 'q1',
            answer: 'Built the IUCCARP Capstone Archive & Career screening flow.',
          },
        ],
      });
    expect(okApply.status).toBe(201);
    expect(okApply.body.application.applicantDescription).toContain('Senior CSE student');
    expect(okApply.body.application.screeningAnswers).toHaveLength(1);
    expect(okApply.body.application.screeningAnswers[0].prompt).toBe(
      'Share a React component or app you built.'
    );

    // Employer sees applicant description and screening answer
    const applicantsRes = await employer.get(`/api/v1/career/postings/${postingId}/applicants`);
    expect(applicantsRes.status).toBe(200);
    expect(applicantsRes.body.items).toHaveLength(1);
    expect(applicantsRes.body.items[0].applicantDescription).toContain('Senior CSE student');
    expect(applicantsRes.body.items[0].screeningAnswers[0].answer).toContain('IUCCARP');
  });

  it('serves role-tailored live feeds from GET /api/v1/feed', async () => {
    const { app } = await createTestHarness();

    const student = request.agent(app);
    await student
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    const employer = request.agent(app);
    await employer
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'hr@demotech.example.com', password: TEST_PASSWORD });

    const admin = request.agent(app);
    await admin
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'admin@ewubd.edu', password: TEST_PASSWORD });

    const [sFeed, eFeed, aFeed] = await Promise.all([
      student.get('/api/v1/feed'),
      employer.get('/api/v1/feed'),
      admin.get('/api/v1/feed'),
    ]);

    expect(sFeed.status).toBe(200);
    expect(eFeed.status).toBe(200);
    expect(aFeed.status).toBe(200);

    // Student sees capstone items; employer never receives capstone archive items in feed
    expect(sFeed.body.items.some((i: { category: string }) => i.category === 'capstone')).toBe(true);
    expect(eFeed.body.items.some((i: { category: string }) => i.category === 'capstone')).toBe(false);
    expect(aFeed.body.quickStats.some((s: { label: string }) => s.label === 'Account Queue')).toBe(true);
  });
});
