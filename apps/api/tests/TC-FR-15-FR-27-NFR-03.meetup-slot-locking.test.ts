import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { eq } from 'drizzle-orm';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@iuccarp/shared';
import { DrizzleAlumniRepository } from '../src/modules/alumni-meetup-manager/index.js';
import { createDbPool, schema } from '../src/modules/data-access-layer/index.js';
import { createTestHarness, TEST_PASSWORD } from './helpers/create-test-app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

const runLiveDb = process.env.RUN_DB_TESTS === 'true';

describe('FR-15, FR-27, FR-31 & NFR-03: Annual Meetup, Showcases & Parallel Slot Locking', () => {
  it('TC-FR-15-1: admin creates meetup, alumni publishes showcase/slots, student RSVPs and books slot with dual notifications', async () => {
    const { app, notificationService, nowProvider } = await createTestHarness();
    const baseMs = nowProvider().getTime();

    const admin = request.agent(app);
    await admin
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'admin@ewubd.edu', password: TEST_PASSWORD });

    const meetupRes = await admin
      .post('/api/v1/alumni/meetups')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        title: 'Annual Meetup Showcase Test',
        eventDate: '2027-01-15',
        venue: 'EWU Courtyard',
        registrationOpen: true,
      });
    expect(meetupRes.status).toBe(201);
    const meetupId = meetupRes.body.item.meetupId as number;

    const alumni = request.agent(app);
    await alumni
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'nadia.rahman@bengalcloud.com.bd', password: TEST_PASSWORD });

    const scRes = await alumni
      .post(`/api/v1/alumni/meetups/${meetupId}/showcases`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        businessName: 'Bengal Cloud Labs',
        description: 'Cloud engineering mentorship booth',
        website: 'https://bengalcloud.example.com',
      });
    expect(scRes.status).toBe(201);
    const showcaseId = scRes.body.item.showcaseId as number;

    const slotRes = await alumni
      .post(`/api/v1/alumni/showcases/${showcaseId}/slots`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        startAt: new Date(baseMs + 86_400_000).toISOString(),
        endAt: new Date(baseMs + 86_400_000 + 20 * 60_000).toISOString(),
      });
    expect(slotRes.status).toBe(201);
    const slotId = slotRes.body.item.slotId as number;

    const student = request.agent(app);
    await student
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    const rsvpRes = await student
      .post(`/api/v1/alumni/meetups/${meetupId}/rsvp`)
      .set('X-Requested-With', 'XMLHttpRequest');
    expect(rsvpRes.status).toBe(201);

    const bookRes = await student
      .post(`/api/v1/alumni/slots/${slotId}/book`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ purpose: 'Discuss scalable API architecture' });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.booking.slotId).toBe(slotId);

    // Second booking on the same slot fails with 409
    const secondBook = await student
      .post(`/api/v1/alumni/slots/${slotId}/book`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ purpose: 'Duplicate attempt' });
    expect(secondBook.status).toBe(409);
    expect(secondBook.body.code).toBe(ERROR_CODES.ALUMNI_SLOT_ALREADY_BOOKED);

    // Both student (userId 1) and alumnus (userId 12) receive confirmation notifications
    const studentNotifs = await notificationService.listForUser(1, 10);
    const alumNotifs = await notificationService.listForUser(12, 10);
    expect(studentNotifs.some((n) => n.eventType === 'MEETUP_CONFIRMATION')).toBe(true);
    expect(alumNotifs.some((n) => n.eventType === 'MEETUP_CONFIRMATION')).toBe(true);
  });

  it('TC-NFR-03-1: 50 parallel HTTP booking requests on one slot produce exactly 1 success and 49 conflicts within 2 seconds', async () => {
    const { app, nowProvider } = await createTestHarness();
    const baseMs = nowProvider().getTime();

    const admin = request.agent(app);
    await admin
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'admin@ewubd.edu', password: TEST_PASSWORD });
    const meetupRes = await admin
      .post('/api/v1/alumni/meetups')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ title: 'Parallel Booking Meetup', eventDate: '2027-02-01', registrationOpen: true });

    const alumni = request.agent(app);
    await alumni
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: 'tariq.mahmud@outlook.com', password: TEST_PASSWORD });
    const scRes = await alumni
      .post(`/api/v1/alumni/meetups/${meetupRes.body.item.meetupId}/showcases`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ businessName: 'Race Lock Showcase' });
    const slotRes = await alumni
      .post(`/api/v1/alumni/showcases/${scRes.body.item.showcaseId}/slots`)
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        startAt: new Date(baseMs + 86_400_000).toISOString(),
        endAt: new Date(baseMs + 86_400_000 + 20 * 60_000).toISOString(),
      });
    const slotId = slotRes.body.item.slotId as number;

    const student1 = request.agent(app);
    await student1
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-001@std.ewubd.edu', password: TEST_PASSWORD });

    const student2 = request.agent(app);
    await student2
      .post('/api/v1/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ email: '2024-3-60-002@std.ewubd.edu', password: TEST_PASSWORD });

    const startMs = Date.now();
    const responses = await Promise.all(
      Array.from({ length: 50 }, (_, idx) => {
        const actor = idx % 2 === 0 ? student1 : student2;
        return actor
          .post(`/api/v1/alumni/slots/${slotId}/book`)
          .set('X-Requested-With', 'XMLHttpRequest')
          .send({ purpose: `Attempt #${idx}` });
      })
    );
    const elapsedMs = Date.now() - startMs;

    const successes = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(successes).toHaveLength(1);
    expect(conflicts).toHaveLength(49);
    expect(elapsedMs).toBeLessThan(2000);
  });

  it.skipIf(!runLiveDb)(
    'TC-NFR-03-MYSQL: 50 parallel MySQL SELECT ... FOR UPDATE transactions on one slot produce exact 1 winner within 2 seconds',
    async () => {
      const { pool, db } = createDbPool(process.env);
      const repo = new DrizzleAlumniRepository(db);
      let testSlotId: number | null = null;

      try {
        const [student] = await db
          .select()
          .from(schema.user)
          .where(eq(schema.user.email, '2024-3-60-001@std.ewubd.edu'))
          .limit(1);
        const [showcase] = await db.select().from(schema.businessShowcase).limit(1);
        expect(student).toBeDefined();
        expect(showcase).toBeDefined();

        const startAt = new Date('2027-06-01T10:00:00.000Z');
        const endAt = new Date('2027-06-01T10:20:00.000Z');
        const slot = await repo.createMeetupSlot(showcase!.showcaseId, startAt, endAt);
        testSlotId = slot.slotId;

        const t0 = Date.now();
        const outcomes = await Promise.allSettled(
          Array.from({ length: 50 }, (_, i) =>
            repo.bookSlotAtomically(
              slot.slotId,
              student!.userId,
              `MySQL race test #${i}`,
              new Date()
            )
          )
        );
        const elapsedMs = Date.now() - t0;

        const fulfilled = outcomes.filter((o) => o.status === 'fulfilled');
        const rejected = outcomes.filter((o) => o.status === 'rejected');

        expect(fulfilled).toHaveLength(1);
        expect(rejected).toHaveLength(49);
        expect(elapsedMs).toBeLessThan(2000);
      } finally {
        if (testSlotId !== null) {
          await db.delete(schema.meetupSlot).where(eq(schema.meetupSlot.slotId, testSlotId));
        }
        await pool.end();
      }
    }
  );
});
