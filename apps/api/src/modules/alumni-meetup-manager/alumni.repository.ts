import { and, desc, eq, inArray } from 'drizzle-orm';
import {
  ALUMNI_PRIVACY_FIELDS,
  DEFAULT_ALUMNI_FIELD_PRIVACY,
  ERROR_CODES,
  type AlumniContactMethod,
  type AlumniFieldVisibility,
  type AlumniPrivacyField,
  type AlumniPrivacyMap,
  type CreateFeedPostInput,
  type CreateMeetupInput,
  type CreateShowcaseInput,
  type FeedPostType,
  type MeetupSlotStatus,
  type MentorshipRequestType,
  type MentorshipStatus,
  type UpdateAlumniProfileAndPrivacyInput,
  type UpdateMeetupInput,
} from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { AccountRepository } from '../account-manager/account.repository.js';
import { schema, withTransaction, type AppDatabase } from '../data-access-layer/index.js';

export interface AlumniFullRecord {
  userId: number;
  fullName: string;
  email: string;
  mobileEncrypted: Buffer | null;
  universityId: string | null;
  status: string;
  batchYear: number;
  graduationYear: number;
  currentPosition: string | null;
  organization: string | null;
  industry: string | null;
  careerPath: string | null;
  higherStudies: string | null;
  preferredContact: AlumniContactMethod;
  linkedinUrl: string | null;
  privacy: AlumniPrivacyMap;
}

export interface AlumniSearchFilters {
  q?: string;
  company?: string;
  industry?: string;
  role?: string;
  batch?: number;
  expertise?: string;
}

export interface MentorshipRequestRecord {
  requestId: number;
  studentId: number;
  studentName: string;
  universityId: string | null;
  alumnusId: number;
  alumnusName: string;
  alumnusOrganization: string | null;
  requestType: MentorshipRequestType;
  topic: string;
  message: string;
  status: MentorshipStatus;
  createdAt: Date;
  respondedAt: Date | null;
}

export interface FeedPostRecord {
  postId: number;
  alumnusId: number;
  alumnusName: string;
  alumnusOrganization: string | null;
  postType: FeedPostType;
  title: string;
  body: string;
  createdAt: Date;
}

export interface MeetupRecord {
  meetupId: number;
  title: string;
  eventDate: string;
  venue: string | null;
  registrationOpen: boolean;
  createdBy: number;
}

export interface MeetupSlotRecord {
  slotId: number;
  showcaseId: number;
  startAt: Date;
  endAt: Date;
  status: MeetupSlotStatus;
  bookedStudentId: number | null;
  bookingPurpose: string | null;
}

export interface BusinessShowcaseRecord {
  showcaseId: number;
  meetupId: number;
  alumnusId: number;
  alumnusName: string;
  alumnusOrganization: string | null;
  businessName: string;
  description: string | null;
  website: string | null;
  slots: MeetupSlotRecord[];
}

export interface MeetupDetailRecord extends MeetupRecord {
  hasRsvped: boolean;
  rsvpCount: number;
  showcases: BusinessShowcaseRecord[];
}

export interface MeetupSlotWithShowcase extends MeetupSlotRecord {
  alumnusId: number;
  meetupId: number;
}

export interface AtomicSlotBookingResult {
  bookingId: number;
  slotId: number;
  showcaseId: number;
  studentId: number;
  purpose: string | null;
  bookedAt: Date;
  startAt: Date;
  endAt: Date;
}

export interface AlumniRepository {
  getAlumniProfileWithPrivacy(userId: number): Promise<AlumniFullRecord | null>;
  listVerifiedAlumni(): Promise<AlumniFullRecord[]>;
  updateAlumniProfileAndPrivacy(
    userId: number,
    patch: UpdateAlumniProfileAndPrivacyInput
  ): Promise<AlumniFullRecord>;

  createMentorshipRequest(input: {
    studentId: number;
    alumnusId: number;
    requestType: MentorshipRequestType;
    topic: string;
    message: string;
    now: Date;
  }): Promise<MentorshipRequestRecord>;
  getMentorshipRequestById(requestId: number): Promise<MentorshipRequestRecord | null>;
  listMentorshipRequestsForStudent(studentId: number): Promise<MentorshipRequestRecord[]>;
  listMentorshipRequestsForAlumnus(alumnusId: number): Promise<MentorshipRequestRecord[]>;
  respondMentorshipRequest(
    requestId: number,
    status: 'accepted' | 'declined',
    now: Date
  ): Promise<MentorshipRequestRecord | null>;

  createFeedPost(alumnusId: number, input: CreateFeedPostInput, now: Date): Promise<FeedPostRecord>;
  listFeedPosts(postType?: FeedPostType): Promise<FeedPostRecord[]>;

  createMeetup(adminUserId: number, input: CreateMeetupInput): Promise<MeetupRecord>;
  updateMeetup(meetupId: number, input: UpdateMeetupInput): Promise<MeetupRecord | null>;
  listMeetups(viewerStudentId?: number): Promise<MeetupDetailRecord[]>;
  getMeetupById(meetupId: number, viewerStudentId?: number): Promise<MeetupDetailRecord | null>;
  rsvpMeetup(meetupId: number, studentId: number, now: Date): Promise<boolean>;

  createBusinessShowcase(
    meetupId: number,
    alumnusId: number,
    input: CreateShowcaseInput
  ): Promise<BusinessShowcaseRecord>;
  getShowcaseById(showcaseId: number): Promise<BusinessShowcaseRecord | null>;
  createMeetupSlot(showcaseId: number, startAt: Date, endAt: Date): Promise<MeetupSlotRecord>;
  getSlotById(slotId: number): Promise<MeetupSlotWithShowcase | null>;
  cancelMeetupSlot(slotId: number): Promise<MeetupSlotRecord | null>;
  bookSlotAtomically(
    slotId: number,
    studentId: number,
    purpose: string | null,
    now: Date
  ): Promise<AtomicSlotBookingResult>;
}

function buildPrivacyMap(
  rows: Array<{ fieldName: string; visibility: AlumniFieldVisibility }>
): AlumniPrivacyMap {
  const map: AlumniPrivacyMap = { ...DEFAULT_ALUMNI_FIELD_PRIVACY };
  for (const row of rows) {
    if ((ALUMNI_PRIVACY_FIELDS as readonly string[]).includes(row.fieldName)) {
      map[row.fieldName as AlumniPrivacyField] = row.visibility;
    }
  }
  return map;
}

function formatDateOnly(val: string | Date): string {
  return typeof val === 'string' ? val.slice(0, 10) : val.toISOString().slice(0, 10);
}

function isMysqlDuplicateError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const anyErr = err as { code?: string; cause?: { code?: string } };
  return anyErr.code === 'ER_DUP_ENTRY' || anyErr.cause?.code === 'ER_DUP_ENTRY';
}

export class DrizzleAlumniRepository implements AlumniRepository {
  constructor(private readonly db: AppDatabase) {}

  async getAlumniProfileWithPrivacy(userId: number): Promise<AlumniFullRecord | null> {
    const [row] = await this.db
      .select({
        user: schema.user,
        alumni: schema.alumniProfile,
      })
      .from(schema.user)
      .innerJoin(schema.alumniProfile, eq(schema.user.userId, schema.alumniProfile.userId))
      .where(and(eq(schema.user.userId, userId), eq(schema.user.role, 'alumni')))
      .limit(1);
    if (!row) return null;

    const privRows = await this.db
      .select()
      .from(schema.alumniFieldPrivacy)
      .where(eq(schema.alumniFieldPrivacy.userId, userId));

    return {
      userId: row.user.userId,
      fullName: row.user.fullName,
      email: row.user.email,
      mobileEncrypted: row.user.mobileEncrypted ?? null,
      universityId: row.user.universityId ?? null,
      status: row.user.status,
      batchYear: row.alumni.batchYear,
      graduationYear: row.alumni.graduationYear,
      currentPosition: row.alumni.currentPosition ?? null,
      organization: row.alumni.organization ?? null,
      industry: row.alumni.industry ?? null,
      careerPath: row.alumni.careerPath ?? null,
      higherStudies: row.alumni.higherStudies ?? null,
      preferredContact: row.alumni.preferredContact,
      linkedinUrl: row.alumni.linkedinUrl ?? null,
      privacy: buildPrivacyMap(privRows),
    };
  }

  async listVerifiedAlumni(): Promise<AlumniFullRecord[]> {
    const rows = await this.db
      .select({
        user: schema.user,
        alumni: schema.alumniProfile,
      })
      .from(schema.user)
      .innerJoin(schema.alumniProfile, eq(schema.user.userId, schema.alumniProfile.userId))
      .where(and(eq(schema.user.role, 'alumni'), eq(schema.user.status, 'active')));

    if (rows.length === 0) return [];
    const userIds = rows.map((r) => r.user.userId);
    const privRows = await this.db
      .select()
      .from(schema.alumniFieldPrivacy)
      .where(inArray(schema.alumniFieldPrivacy.userId, userIds));

    const privByUser = new Map<
      number,
      Array<{ fieldName: string; visibility: AlumniFieldVisibility }>
    >();
    for (const pr of privRows) {
      const list = privByUser.get(pr.userId) ?? [];
      list.push({ fieldName: pr.fieldName, visibility: pr.visibility });
      privByUser.set(pr.userId, list);
    }

    return rows.map((r) => ({
      userId: r.user.userId,
      fullName: r.user.fullName,
      email: r.user.email,
      mobileEncrypted: r.user.mobileEncrypted ?? null,
      universityId: r.user.universityId ?? null,
      status: r.user.status,
      batchYear: r.alumni.batchYear,
      graduationYear: r.alumni.graduationYear,
      currentPosition: r.alumni.currentPosition ?? null,
      organization: r.alumni.organization ?? null,
      industry: r.alumni.industry ?? null,
      careerPath: r.alumni.careerPath ?? null,
      higherStudies: r.alumni.higherStudies ?? null,
      preferredContact: r.alumni.preferredContact,
      linkedinUrl: r.alumni.linkedinUrl ?? null,
      privacy: buildPrivacyMap(privByUser.get(r.user.userId) ?? []),
    }));
  }

  async updateAlumniProfileAndPrivacy(
    userId: number,
    patch: UpdateAlumniProfileAndPrivacyInput
  ): Promise<AlumniFullRecord> {
    await withTransaction(this.db, async (tx) => {
      const [existing] = await tx
        .select()
        .from(schema.alumniProfile)
        .where(eq(schema.alumniProfile.userId, userId))
        .limit(1);
      if (!existing) {
        throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Alumni profile not found');
      }

      await tx
        .update(schema.alumniProfile)
        .set({
          batchYear: patch.batchYear ?? existing.batchYear,
          graduationYear: patch.graduationYear ?? existing.graduationYear,
          currentPosition:
            patch.currentPosition !== undefined ? patch.currentPosition : existing.currentPosition,
          organization:
            patch.organization !== undefined ? patch.organization : existing.organization,
          industry: patch.industry !== undefined ? patch.industry : existing.industry,
          careerPath: patch.careerPath !== undefined ? patch.careerPath : existing.careerPath,
          higherStudies:
            patch.higherStudies !== undefined ? patch.higherStudies : existing.higherStudies,
          preferredContact: patch.preferredContact ?? existing.preferredContact,
          linkedinUrl: patch.linkedinUrl !== undefined ? patch.linkedinUrl : existing.linkedinUrl,
        })
        .where(eq(schema.alumniProfile.userId, userId));

      if (patch.privacy) {
        for (const [fieldName, visibility] of Object.entries(patch.privacy)) {
          if (!visibility) continue;
          await tx
            .insert(schema.alumniFieldPrivacy)
            .values({ userId, fieldName, visibility })
            .onDuplicateKeyUpdate({ set: { visibility } });
        }
      }
    });

    const refreshed = await this.getAlumniProfileWithPrivacy(userId);
    if (!refreshed) throw new Error('Failed to reload alumni profile');
    return refreshed;
  }

  private async hydrateMentorshipRows(
    rows: Array<typeof schema.mentorshipRequest.$inferSelect>
  ): Promise<MentorshipRequestRecord[]> {
    if (rows.length === 0) return [];
    const userIds = [
      ...new Set(rows.flatMap((r) => [r.studentId, r.alumnusId])),
    ];
    const users = await this.db
      .select({
        userId: schema.user.userId,
        fullName: schema.user.fullName,
        universityId: schema.user.universityId,
      })
      .from(schema.user)
      .where(inArray(schema.user.userId, userIds));
    const userMap = new Map(users.map((u) => [u.userId, u]));

    const alumIds = [...new Set(rows.map((r) => r.alumnusId))];
    const alumProfiles = await this.db
      .select({
        userId: schema.alumniProfile.userId,
        organization: schema.alumniProfile.organization,
      })
      .from(schema.alumniProfile)
      .where(inArray(schema.alumniProfile.userId, alumIds));
    const alumOrgMap = new Map(alumProfiles.map((a) => [a.userId, a.organization]));

    const privRows = await this.db
      .select()
      .from(schema.alumniFieldPrivacy)
      .where(
        and(
          inArray(schema.alumniFieldPrivacy.userId, alumIds),
          eq(schema.alumniFieldPrivacy.fieldName, 'organization')
        )
      );
    const orgVisMap = new Map(privRows.map((p) => [p.userId, p.visibility]));

    return rows.map((r) => {
      const orgVis = orgVisMap.get(r.alumnusId) ?? 'public';
      const orgVisible = orgVis !== 'private';
      return {
        requestId: r.requestId,
        studentId: r.studentId,
        studentName: userMap.get(r.studentId)?.fullName ?? 'Student',
        universityId: userMap.get(r.studentId)?.universityId ?? null,
        alumnusId: r.alumnusId,
        alumnusName: userMap.get(r.alumnusId)?.fullName ?? 'Alumnus',
        alumnusOrganization: orgVisible ? (alumOrgMap.get(r.alumnusId) ?? null) : null,
        requestType: r.requestType,
        topic: r.topic,
        message: r.message,
        status: r.status,
        createdAt: r.createdAt,
        respondedAt: r.respondedAt ?? null,
      };
    });
  }

  async createMentorshipRequest(input: {
    studentId: number;
    alumnusId: number;
    requestType: MentorshipRequestType;
    topic: string;
    message: string;
    now: Date;
  }): Promise<MentorshipRequestRecord> {
    const [res] = await this.db.insert(schema.mentorshipRequest).values({
      studentId: input.studentId,
      alumnusId: input.alumnusId,
      requestType: input.requestType,
      topic: input.topic,
      message: input.message,
      status: 'pending',
      createdAt: input.now,
      respondedAt: null,
    });
    const created = await this.getMentorshipRequestById(res.insertId);
    if (!created) throw new Error('Failed to load mentorship request');
    return created;
  }

  async getMentorshipRequestById(requestId: number): Promise<MentorshipRequestRecord | null> {
    const [row] = await this.db
      .select()
      .from(schema.mentorshipRequest)
      .where(eq(schema.mentorshipRequest.requestId, requestId))
      .limit(1);
    if (!row) return null;
    const hydrated = await this.hydrateMentorshipRows([row]);
    return hydrated[0] ?? null;
  }

  async listMentorshipRequestsForStudent(studentId: number): Promise<MentorshipRequestRecord[]> {
    const rows = await this.db
      .select()
      .from(schema.mentorshipRequest)
      .where(eq(schema.mentorshipRequest.studentId, studentId))
      .orderBy(desc(schema.mentorshipRequest.createdAt));
    return this.hydrateMentorshipRows(rows);
  }

  async listMentorshipRequestsForAlumnus(alumnusId: number): Promise<MentorshipRequestRecord[]> {
    const rows = await this.db
      .select()
      .from(schema.mentorshipRequest)
      .where(eq(schema.mentorshipRequest.alumnusId, alumnusId))
      .orderBy(desc(schema.mentorshipRequest.createdAt));
    return this.hydrateMentorshipRows(rows);
  }

  async respondMentorshipRequest(
    requestId: number,
    status: 'accepted' | 'declined',
    now: Date
  ): Promise<MentorshipRequestRecord | null> {
    await this.db
      .update(schema.mentorshipRequest)
      .set({ status, respondedAt: now })
      .where(eq(schema.mentorshipRequest.requestId, requestId));
    return this.getMentorshipRequestById(requestId);
  }

  async createFeedPost(
    alumnusId: number,
    input: CreateFeedPostInput,
    now: Date
  ): Promise<FeedPostRecord> {
    const [res] = await this.db.insert(schema.feedPost).values({
      alumnusId,
      postType: input.postType,
      title: input.title,
      body: input.body,
      createdAt: now,
    });
    const posts = await this.listFeedPosts();
    const created = posts.find((p) => p.postId === res.insertId);
    if (!created) throw new Error('Failed to load feed post');
    return created;
  }

  async listFeedPosts(postType?: FeedPostType): Promise<FeedPostRecord[]> {
    const rows = postType
      ? await this.db
          .select()
          .from(schema.feedPost)
          .where(eq(schema.feedPost.postType, postType))
          .orderBy(desc(schema.feedPost.createdAt))
      : await this.db.select().from(schema.feedPost).orderBy(desc(schema.feedPost.createdAt));

    if (rows.length === 0) return [];
    const alumIds = [...new Set(rows.map((r) => r.alumnusId))];
    const users = await this.db
      .select({ userId: schema.user.userId, fullName: schema.user.fullName })
      .from(schema.user)
      .where(inArray(schema.user.userId, alumIds));
    const userMap = new Map(users.map((u) => [u.userId, u.fullName]));

    const alumProfiles = await this.db
      .select({
        userId: schema.alumniProfile.userId,
        organization: schema.alumniProfile.organization,
      })
      .from(schema.alumniProfile)
      .where(inArray(schema.alumniProfile.userId, alumIds));
    const orgMap = new Map(alumProfiles.map((a) => [a.userId, a.organization]));

    const privRows = await this.db
      .select()
      .from(schema.alumniFieldPrivacy)
      .where(
        and(
          inArray(schema.alumniFieldPrivacy.userId, alumIds),
          eq(schema.alumniFieldPrivacy.fieldName, 'organization')
        )
      );
    const orgVisMap = new Map(privRows.map((p) => [p.userId, p.visibility]));

    return rows.map((r) => {
      const orgVis = orgVisMap.get(r.alumnusId) ?? 'public';
      return {
        postId: r.postId,
        alumnusId: r.alumnusId,
        alumnusName: userMap.get(r.alumnusId) ?? 'Alumnus',
        alumnusOrganization: orgVis !== 'private' ? (orgMap.get(r.alumnusId) ?? null) : null,
        postType: r.postType,
        title: r.title,
        body: r.body,
        createdAt: r.createdAt,
      };
    });
  }

  async createMeetup(adminUserId: number, input: CreateMeetupInput): Promise<MeetupRecord> {
    const [res] = await this.db.insert(schema.meetup).values({
      title: input.title,
      eventDate: input.eventDate,
      venue: input.venue ?? null,
      registrationOpen: input.registrationOpen,
      createdBy: adminUserId,
    });
    const [row] = await this.db
      .select()
      .from(schema.meetup)
      .where(eq(schema.meetup.meetupId, res.insertId))
      .limit(1);
    if (!row) throw new Error('Failed to load created meetup');
    return {
      meetupId: row.meetupId,
      title: row.title,
      eventDate: formatDateOnly(row.eventDate),
      venue: row.venue ?? null,
      registrationOpen: Boolean(row.registrationOpen),
      createdBy: row.createdBy,
    };
  }

  async updateMeetup(meetupId: number, input: UpdateMeetupInput): Promise<MeetupRecord | null> {
    const [existing] = await this.db
      .select()
      .from(schema.meetup)
      .where(eq(schema.meetup.meetupId, meetupId))
      .limit(1);
    if (!existing) return null;

    await this.db
      .update(schema.meetup)
      .set({
        title: input.title ?? existing.title,
        eventDate: input.eventDate ?? formatDateOnly(existing.eventDate),
        venue: input.venue !== undefined ? input.venue : existing.venue,
        registrationOpen:
          input.registrationOpen !== undefined
            ? input.registrationOpen
            : existing.registrationOpen,
      })
      .where(eq(schema.meetup.meetupId, meetupId));

    const [updated] = await this.db
      .select()
      .from(schema.meetup)
      .where(eq(schema.meetup.meetupId, meetupId))
      .limit(1);
    if (!updated) return null;
    return {
      meetupId: updated.meetupId,
      title: updated.title,
      eventDate: formatDateOnly(updated.eventDate),
      venue: updated.venue ?? null,
      registrationOpen: Boolean(updated.registrationOpen),
      createdBy: updated.createdBy,
    };
  }

  private async hydrateMeetups(
    rows: Array<typeof schema.meetup.$inferSelect>,
    viewerStudentId?: number
  ): Promise<MeetupDetailRecord[]> {
    if (rows.length === 0) return [];
    const meetupIds = rows.map((m) => m.meetupId);

    const rsvps = await this.db
      .select()
      .from(schema.meetupRsvp)
      .where(inArray(schema.meetupRsvp.meetupId, meetupIds));
    const rsvpCountMap = new Map<number, number>();
    const myRsvps = new Set<number>();
    for (const r of rsvps) {
      rsvpCountMap.set(r.meetupId, (rsvpCountMap.get(r.meetupId) ?? 0) + 1);
      if (viewerStudentId && r.studentId === viewerStudentId) {
        myRsvps.add(r.meetupId);
      }
    }

    const showcaseRows = await this.db
      .select()
      .from(schema.businessShowcase)
      .where(inArray(schema.businessShowcase.meetupId, meetupIds));

    const alumIds = [...new Set(showcaseRows.map((s) => s.alumnusId))];
    const userMap = new Map<number, string>();
    const orgMap = new Map<number, string | null>();
    const orgVisMap = new Map<number, AlumniFieldVisibility>();
    if (alumIds.length > 0) {
      const users = await this.db
        .select({ userId: schema.user.userId, fullName: schema.user.fullName })
        .from(schema.user)
        .where(inArray(schema.user.userId, alumIds));
      for (const u of users) userMap.set(u.userId, u.fullName);

      const alumProfiles = await this.db
        .select({
          userId: schema.alumniProfile.userId,
          organization: schema.alumniProfile.organization,
        })
        .from(schema.alumniProfile)
        .where(inArray(schema.alumniProfile.userId, alumIds));
      for (const a of alumProfiles) orgMap.set(a.userId, a.organization ?? null);

      const privRows = await this.db
        .select()
        .from(schema.alumniFieldPrivacy)
        .where(
          and(
            inArray(schema.alumniFieldPrivacy.userId, alumIds),
            eq(schema.alumniFieldPrivacy.fieldName, 'organization')
          )
        );
      for (const pr of privRows) orgVisMap.set(pr.userId, pr.visibility);
    }

    const showcaseIds = showcaseRows.map((s) => s.showcaseId);
    const slotRows =
      showcaseIds.length > 0
        ? await this.db
            .select()
            .from(schema.meetupSlot)
            .where(inArray(schema.meetupSlot.showcaseId, showcaseIds))
            .orderBy(schema.meetupSlot.startAt)
        : [];
    const slotIds = slotRows.map((sl) => sl.slotId);
    const bookingRows =
      slotIds.length > 0
        ? await this.db
            .select()
            .from(schema.slotBooking)
            .where(inArray(schema.slotBooking.slotId, slotIds))
        : [];
    const bookingBySlot = new Map(bookingRows.map((b) => [b.slotId, b]));

    const slotsByShowcase = new Map<number, MeetupSlotRecord[]>();
    for (const sl of slotRows) {
      const bk = bookingBySlot.get(sl.slotId);
      const list = slotsByShowcase.get(sl.showcaseId) ?? [];
      list.push({
        slotId: sl.slotId,
        showcaseId: sl.showcaseId,
        startAt: sl.startAt,
        endAt: sl.endAt,
        status: sl.status,
        bookedStudentId: bk?.studentId ?? null,
        bookingPurpose: bk?.purpose ?? null,
      });
      slotsByShowcase.set(sl.showcaseId, list);
    }

    const showcasesByMeetup = new Map<number, BusinessShowcaseRecord[]>();
    for (const sc of showcaseRows) {
      const orgVis = orgVisMap.get(sc.alumnusId) ?? 'public';
      const list = showcasesByMeetup.get(sc.meetupId) ?? [];
      list.push({
        showcaseId: sc.showcaseId,
        meetupId: sc.meetupId,
        alumnusId: sc.alumnusId,
        alumnusName: userMap.get(sc.alumnusId) ?? 'Alumnus',
        alumnusOrganization: orgVis !== 'private' ? (orgMap.get(sc.alumnusId) ?? null) : null,
        businessName: sc.businessName,
        description: sc.description ?? null,
        website: sc.website ?? null,
        slots: slotsByShowcase.get(sc.showcaseId) ?? [],
      });
      showcasesByMeetup.set(sc.meetupId, list);
    }

    return rows.map((m) => ({
      meetupId: m.meetupId,
      title: m.title,
      eventDate: formatDateOnly(m.eventDate),
      venue: m.venue ?? null,
      registrationOpen: Boolean(m.registrationOpen),
      createdBy: m.createdBy,
      hasRsvped: myRsvps.has(m.meetupId),
      rsvpCount: rsvpCountMap.get(m.meetupId) ?? 0,
      showcases: showcasesByMeetup.get(m.meetupId) ?? [],
    }));
  }

  async listMeetups(viewerStudentId?: number): Promise<MeetupDetailRecord[]> {
    const rows = await this.db
      .select()
      .from(schema.meetup)
      .orderBy(desc(schema.meetup.eventDate));
    return this.hydrateMeetups(rows, viewerStudentId);
  }

  async getMeetupById(
    meetupId: number,
    viewerStudentId?: number
  ): Promise<MeetupDetailRecord | null> {
    const rows = await this.db
      .select()
      .from(schema.meetup)
      .where(eq(schema.meetup.meetupId, meetupId))
      .limit(1);
    if (rows.length === 0) return null;
    const hydrated = await this.hydrateMeetups(rows, viewerStudentId);
    return hydrated[0] ?? null;
  }

  async rsvpMeetup(meetupId: number, studentId: number, now: Date): Promise<boolean> {
    const [existing] = await this.db
      .select()
      .from(schema.meetupRsvp)
      .where(
        and(
          eq(schema.meetupRsvp.meetupId, meetupId),
          eq(schema.meetupRsvp.studentId, studentId)
        )
      )
      .limit(1);
    if (existing) return false;
    await this.db.insert(schema.meetupRsvp).values({
      meetupId,
      studentId,
      rsvpAt: now,
    });
    return true;
  }

  async createBusinessShowcase(
    meetupId: number,
    alumnusId: number,
    input: CreateShowcaseInput
  ): Promise<BusinessShowcaseRecord> {
    const [res] = await this.db.insert(schema.businessShowcase).values({
      meetupId,
      alumnusId,
      businessName: input.businessName,
      description: input.description ?? null,
      website: input.website ?? null,
    });
    const created = await this.getShowcaseById(res.insertId);
    if (!created) throw new Error('Failed to load created showcase');
    return created;
  }

  async getShowcaseById(showcaseId: number): Promise<BusinessShowcaseRecord | null> {
    const [sc] = await this.db
      .select()
      .from(schema.businessShowcase)
      .where(eq(schema.businessShowcase.showcaseId, showcaseId))
      .limit(1);
    if (!sc) return null;
    const meetupDetail = await this.getMeetupById(sc.meetupId);
    return meetupDetail?.showcases.find((s) => s.showcaseId === showcaseId) ?? null;
  }

  async createMeetupSlot(
    showcaseId: number,
    startAt: Date,
    endAt: Date
  ): Promise<MeetupSlotRecord> {
    const [res] = await this.db.insert(schema.meetupSlot).values({
      showcaseId,
      startAt,
      endAt,
      status: 'open',
    });
    const [row] = await this.db
      .select()
      .from(schema.meetupSlot)
      .where(eq(schema.meetupSlot.slotId, res.insertId))
      .limit(1);
    if (!row) throw new Error('Failed to load created slot');
    return {
      slotId: row.slotId,
      showcaseId: row.showcaseId,
      startAt: row.startAt,
      endAt: row.endAt,
      status: row.status,
      bookedStudentId: null,
      bookingPurpose: null,
    };
  }

  async getSlotById(slotId: number): Promise<MeetupSlotWithShowcase | null> {
    const [row] = await this.db
      .select({
        slot: schema.meetupSlot,
        showcase: schema.businessShowcase,
      })
      .from(schema.meetupSlot)
      .innerJoin(
        schema.businessShowcase,
        eq(schema.meetupSlot.showcaseId, schema.businessShowcase.showcaseId)
      )
      .where(eq(schema.meetupSlot.slotId, slotId))
      .limit(1);
    if (!row) return null;
    const [bk] = await this.db
      .select()
      .from(schema.slotBooking)
      .where(eq(schema.slotBooking.slotId, slotId))
      .limit(1);
    return {
      slotId: row.slot.slotId,
      showcaseId: row.slot.showcaseId,
      startAt: row.slot.startAt,
      endAt: row.slot.endAt,
      status: row.slot.status,
      bookedStudentId: bk?.studentId ?? null,
      bookingPurpose: bk?.purpose ?? null,
      alumnusId: row.showcase.alumnusId,
      meetupId: row.showcase.meetupId,
    };
  }

  async cancelMeetupSlot(slotId: number): Promise<MeetupSlotRecord | null> {
    await this.db
      .update(schema.meetupSlot)
      .set({ status: 'cancelled' })
      .where(eq(schema.meetupSlot.slotId, slotId));
    const [row] = await this.db
      .select()
      .from(schema.meetupSlot)
      .where(eq(schema.meetupSlot.slotId, slotId))
      .limit(1);
    if (!row) return null;
    return {
      slotId: row.slotId,
      showcaseId: row.showcaseId,
      startAt: row.startAt,
      endAt: row.endAt,
      status: row.status,
      bookedStudentId: null,
      bookingPurpose: null,
    };
  }

  async bookSlotAtomically(
    slotId: number,
    studentId: number,
    purpose: string | null,
    now: Date
  ): Promise<AtomicSlotBookingResult> {
    return withTransaction(this.db, async (tx) => {
      const [slot] = await tx
        .select()
        .from(schema.meetupSlot)
        .where(eq(schema.meetupSlot.slotId, slotId))
        .for('update');

      if (!slot) {
        throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Meetup slot not found');
      }
      if (slot.status === 'booked') {
        throw new AppError(
          409,
          ERROR_CODES.ALUMNI_SLOT_ALREADY_BOOKED,
          'This 1-on-1 slot has already been booked'
        );
      }
      if (slot.status !== 'open') {
        throw new AppError(
          409,
          ERROR_CODES.ALUMNI_SLOT_NOT_OPEN,
          'This 1-on-1 slot is no longer open'
        );
      }

      try {
        const [ins] = await tx.insert(schema.slotBooking).values({
          slotId,
          studentId,
          purpose,
          bookedAt: now,
        });

        await tx
          .update(schema.meetupSlot)
          .set({ status: 'booked' })
          .where(eq(schema.meetupSlot.slotId, slotId));

        return {
          bookingId: ins.insertId,
          slotId,
          showcaseId: slot.showcaseId,
          studentId,
          purpose,
          bookedAt: now,
          startAt: slot.startAt,
          endAt: slot.endAt,
        };
      } catch (err) {
        if (isMysqlDuplicateError(err)) {
          throw new AppError(
            409,
            ERROR_CODES.ALUMNI_SLOT_ALREADY_BOOKED,
            'This 1-on-1 slot has already been booked'
          );
        }
        throw err;
      }
    });
  }
}

export class InMemoryAlumniRepository implements AlumniRepository {
  private nextRequestId = 1;
  private nextPostId = 1;
  private nextMeetupId = 1;
  private nextShowcaseId = 1;
  private nextSlotId = 1;
  private nextBookingId = 1;

  private readonly knownAlumniIds = new Set<number>();
  private readonly privacyByUser = new Map<number, AlumniPrivacyMap>();
  private readonly mentorshipRequests = new Map<
    number,
    {
      requestId: number;
      studentId: number;
      alumnusId: number;
      requestType: MentorshipRequestType;
      topic: string;
      message: string;
      status: MentorshipStatus;
      createdAt: Date;
      respondedAt: Date | null;
    }
  >();
  private readonly feedPosts = new Map<
    number,
    {
      postId: number;
      alumnusId: number;
      postType: FeedPostType;
      title: string;
      body: string;
      createdAt: Date;
    }
  >();
  private readonly meetups = new Map<number, MeetupRecord>();
  private readonly rsvps = new Map<number, Set<number>>();
  private readonly showcases = new Map<
    number,
    {
      showcaseId: number;
      meetupId: number;
      alumnusId: number;
      businessName: string;
      description: string | null;
      website: string | null;
    }
  >();
  private readonly slots = new Map<
    number,
    {
      slotId: number;
      showcaseId: number;
      startAt: Date;
      endAt: Date;
      status: MeetupSlotStatus;
    }
  >();
  private readonly bookingsBySlotId = new Map<
    number,
    {
      bookingId: number;
      slotId: number;
      studentId: number;
      purpose: string | null;
      bookedAt: Date;
    }
  >();

  constructor(
    private readonly accounts: AccountRepository,
    initialAlumniIds: number[] = []
  ) {
    for (const id of initialAlumniIds) {
      this.knownAlumniIds.add(id);
    }
  }

  registerAlumnusId(userId: number): void {
    this.knownAlumniIds.add(userId);
  }

  private async buildFullRecord(userId: number): Promise<AlumniFullRecord | null> {
    const full = await this.accounts.getFullProfile(userId);
    if (!full || full.user.role !== 'alumni' || !full.alumniProfile) {
      return null;
    }
    this.knownAlumniIds.add(userId);
    const privacy = this.privacyByUser.get(userId) ?? { ...DEFAULT_ALUMNI_FIELD_PRIVACY };
    return {
      userId: full.user.userId,
      fullName: full.user.fullName,
      email: full.user.email,
      mobileEncrypted: full.user.mobileEncrypted,
      universityId: full.user.universityId,
      status: full.user.status,
      batchYear: full.alumniProfile.batchYear,
      graduationYear: full.alumniProfile.graduationYear,
      currentPosition: full.alumniProfile.currentPosition,
      organization: full.alumniProfile.organization,
      industry: full.alumniProfile.industry,
      careerPath: full.alumniProfile.careerPath,
      higherStudies: full.alumniProfile.higherStudies,
      preferredContact: full.alumniProfile.preferredContact,
      linkedinUrl: full.alumniProfile.linkedinUrl,
      privacy: { ...privacy },
    };
  }

  async getAlumniProfileWithPrivacy(userId: number): Promise<AlumniFullRecord | null> {
    return this.buildFullRecord(userId);
  }

  async listVerifiedAlumni(): Promise<AlumniFullRecord[]> {
    const results: AlumniFullRecord[] = [];
    for (const userId of this.knownAlumniIds) {
      const rec = await this.buildFullRecord(userId);
      if (rec && rec.status === 'active') {
        results.push(rec);
      }
    }
    return results;
  }

  async updateAlumniProfileAndPrivacy(
    userId: number,
    patch: UpdateAlumniProfileAndPrivacyInput
  ): Promise<AlumniFullRecord> {
    await this.accounts.updateProfile(userId, 'alumni', {
      currentPosition: patch.currentPosition,
      organization: patch.organization,
      industry: patch.industry,
      careerPath: patch.careerPath,
      higherStudies: patch.higherStudies,
      linkedinUrl: patch.linkedinUrl,
    });
    const full = await this.accounts.getFullProfile(userId);
    if (full?.alumniProfile) {
      await this.accounts.upsertAlumniProfile({
        ...full.alumniProfile,
        batchYear: patch.batchYear ?? full.alumniProfile.batchYear,
        graduationYear: patch.graduationYear ?? full.alumniProfile.graduationYear,
        preferredContact: patch.preferredContact ?? full.alumniProfile.preferredContact,
      });
    }
    if (patch.privacy) {
      const cur = this.privacyByUser.get(userId) ?? { ...DEFAULT_ALUMNI_FIELD_PRIVACY };
      for (const [k, v] of Object.entries(patch.privacy)) {
        if (v && (ALUMNI_PRIVACY_FIELDS as readonly string[]).includes(k)) {
          cur[k as AlumniPrivacyField] = v;
        }
      }
      this.privacyByUser.set(userId, cur);
    }
    const updated = await this.buildFullRecord(userId);
    if (!updated) throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Alumni profile not found');
    return updated;
  }

  private async hydrateMentorship(
    r: NonNullable<ReturnType<typeof this.mentorshipRequests.get>>
  ): Promise<MentorshipRequestRecord> {
    const student = await this.accounts.findById(r.studentId);
    const alum = await this.buildFullRecord(r.alumnusId);
    const orgVisible = alum ? alum.privacy.organization !== 'private' : false;
    return {
      requestId: r.requestId,
      studentId: r.studentId,
      studentName: student?.fullName ?? 'Student',
      universityId: student?.universityId ?? null,
      alumnusId: r.alumnusId,
      alumnusName: alum?.fullName ?? 'Alumnus',
      alumnusOrganization: orgVisible ? (alum?.organization ?? null) : null,
      requestType: r.requestType,
      topic: r.topic,
      message: r.message,
      status: r.status,
      createdAt: r.createdAt,
      respondedAt: r.respondedAt,
    };
  }

  async createMentorshipRequest(input: {
    studentId: number;
    alumnusId: number;
    requestType: MentorshipRequestType;
    topic: string;
    message: string;
    now: Date;
  }): Promise<MentorshipRequestRecord> {
    const requestId = this.nextRequestId++;
    const rec = {
      requestId,
      studentId: input.studentId,
      alumnusId: input.alumnusId,
      requestType: input.requestType,
      topic: input.topic,
      message: input.message,
      status: 'pending' as const,
      createdAt: input.now,
      respondedAt: null,
    };
    this.mentorshipRequests.set(requestId, rec);
    return this.hydrateMentorship(rec);
  }

  async getMentorshipRequestById(requestId: number): Promise<MentorshipRequestRecord | null> {
    const rec = this.mentorshipRequests.get(requestId);
    return rec ? this.hydrateMentorship(rec) : null;
  }

  async listMentorshipRequestsForStudent(studentId: number): Promise<MentorshipRequestRecord[]> {
    const rows = [...this.mentorshipRequests.values()]
      .filter((r) => r.studentId === studentId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return Promise.all(rows.map((r) => this.hydrateMentorship(r)));
  }

  async listMentorshipRequestsForAlumnus(alumnusId: number): Promise<MentorshipRequestRecord[]> {
    const rows = [...this.mentorshipRequests.values()]
      .filter((r) => r.alumnusId === alumnusId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return Promise.all(rows.map((r) => this.hydrateMentorship(r)));
  }

  async respondMentorshipRequest(
    requestId: number,
    status: 'accepted' | 'declined',
    now: Date
  ): Promise<MentorshipRequestRecord | null> {
    const rec = this.mentorshipRequests.get(requestId);
    if (!rec) return null;
    rec.status = status;
    rec.respondedAt = now;
    return this.hydrateMentorship(rec);
  }

  private async hydrateFeedPost(
    p: NonNullable<ReturnType<typeof this.feedPosts.get>>
  ): Promise<FeedPostRecord> {
    const alum = await this.buildFullRecord(p.alumnusId);
    const orgVisible = alum ? alum.privacy.organization !== 'private' : false;
    return {
      postId: p.postId,
      alumnusId: p.alumnusId,
      alumnusName: alum?.fullName ?? 'Alumnus',
      alumnusOrganization: orgVisible ? (alum?.organization ?? null) : null,
      postType: p.postType,
      title: p.title,
      body: p.body,
      createdAt: p.createdAt,
    };
  }

  async createFeedPost(
    alumnusId: number,
    input: CreateFeedPostInput,
    now: Date
  ): Promise<FeedPostRecord> {
    const postId = this.nextPostId++;
    const rec = {
      postId,
      alumnusId,
      postType: input.postType,
      title: input.title,
      body: input.body,
      createdAt: now,
    };
    this.feedPosts.set(postId, rec);
    return this.hydrateFeedPost(rec);
  }

  async listFeedPosts(postType?: FeedPostType): Promise<FeedPostRecord[]> {
    const rows = [...this.feedPosts.values()]
      .filter((p) => !postType || p.postType === postType)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return Promise.all(rows.map((p) => this.hydrateFeedPost(p)));
  }

  async createMeetup(adminUserId: number, input: CreateMeetupInput): Promise<MeetupRecord> {
    const meetupId = this.nextMeetupId++;
    const rec: MeetupRecord = {
      meetupId,
      title: input.title,
      eventDate: input.eventDate,
      venue: input.venue ?? null,
      registrationOpen: input.registrationOpen,
      createdBy: adminUserId,
    };
    this.meetups.set(meetupId, rec);
    return rec;
  }

  async updateMeetup(meetupId: number, input: UpdateMeetupInput): Promise<MeetupRecord | null> {
    const m = this.meetups.get(meetupId);
    if (!m) return null;
    if (input.title !== undefined) m.title = input.title;
    if (input.eventDate !== undefined) m.eventDate = input.eventDate;
    if (input.venue !== undefined) m.venue = input.venue;
    if (input.registrationOpen !== undefined) m.registrationOpen = input.registrationOpen;
    return { ...m };
  }

  private async hydrateShowcase(
    sc: NonNullable<ReturnType<typeof this.showcases.get>>
  ): Promise<BusinessShowcaseRecord> {
    const alum = await this.buildFullRecord(sc.alumnusId);
    const orgVisible = alum ? alum.privacy.organization !== 'private' : false;
    const scSlots: MeetupSlotRecord[] = [...this.slots.values()]
      .filter((sl) => sl.showcaseId === sc.showcaseId)
      .sort((a, b) => a.startAt.getTime() - b.startAt.getTime())
      .map((sl) => {
        const bk = this.bookingsBySlotId.get(sl.slotId);
        return {
          slotId: sl.slotId,
          showcaseId: sl.showcaseId,
          startAt: sl.startAt,
          endAt: sl.endAt,
          status: sl.status,
          bookedStudentId: bk?.studentId ?? null,
          bookingPurpose: bk?.purpose ?? null,
        };
      });
    return {
      showcaseId: sc.showcaseId,
      meetupId: sc.meetupId,
      alumnusId: sc.alumnusId,
      alumnusName: alum?.fullName ?? 'Alumnus',
      alumnusOrganization: orgVisible ? (alum?.organization ?? null) : null,
      businessName: sc.businessName,
      description: sc.description,
      website: sc.website,
      slots: scSlots,
    };
  }

  async listMeetups(viewerStudentId?: number): Promise<MeetupDetailRecord[]> {
    const list = [...this.meetups.values()].sort((a, b) =>
      b.eventDate.localeCompare(a.eventDate)
    );
    const out: MeetupDetailRecord[] = [];
    for (const m of list) {
      const rsvpSet = this.rsvps.get(m.meetupId);
      const scRows = [...this.showcases.values()].filter((s) => s.meetupId === m.meetupId);
      const showcases = await Promise.all(scRows.map((s) => this.hydrateShowcase(s)));
      out.push({
        ...m,
        hasRsvped: Boolean(viewerStudentId && rsvpSet?.has(viewerStudentId)),
        rsvpCount: rsvpSet?.size ?? 0,
        showcases,
      });
    }
    return out;
  }

  async getMeetupById(
    meetupId: number,
    viewerStudentId?: number
  ): Promise<MeetupDetailRecord | null> {
    const all = await this.listMeetups(viewerStudentId);
    return all.find((m) => m.meetupId === meetupId) ?? null;
  }

  async rsvpMeetup(meetupId: number, studentId: number, _now: Date): Promise<boolean> {
    let set = this.rsvps.get(meetupId);
    if (!set) {
      set = new Set();
      this.rsvps.set(meetupId, set);
    }
    if (set.has(studentId)) return false;
    set.add(studentId);
    return true;
  }

  async createBusinessShowcase(
    meetupId: number,
    alumnusId: number,
    input: CreateShowcaseInput
  ): Promise<BusinessShowcaseRecord> {
    const showcaseId = this.nextShowcaseId++;
    const rec = {
      showcaseId,
      meetupId,
      alumnusId,
      businessName: input.businessName,
      description: input.description ?? null,
      website: input.website ?? null,
    };
    this.showcases.set(showcaseId, rec);
    return this.hydrateShowcase(rec);
  }

  async getShowcaseById(showcaseId: number): Promise<BusinessShowcaseRecord | null> {
    const sc = this.showcases.get(showcaseId);
    return sc ? this.hydrateShowcase(sc) : null;
  }

  async createMeetupSlot(
    showcaseId: number,
    startAt: Date,
    endAt: Date
  ): Promise<MeetupSlotRecord> {
    const slotId = this.nextSlotId++;
    const rec = {
      slotId,
      showcaseId,
      startAt,
      endAt,
      status: 'open' as const,
    };
    this.slots.set(slotId, rec);
    return {
      ...rec,
      bookedStudentId: null,
      bookingPurpose: null,
    };
  }

  async getSlotById(slotId: number): Promise<MeetupSlotWithShowcase | null> {
    const sl = this.slots.get(slotId);
    if (!sl) return null;
    const sc = this.showcases.get(sl.showcaseId);
    if (!sc) return null;
    const bk = this.bookingsBySlotId.get(slotId);
    return {
      ...sl,
      bookedStudentId: bk?.studentId ?? null,
      bookingPurpose: bk?.purpose ?? null,
      alumnusId: sc.alumnusId,
      meetupId: sc.meetupId,
    };
  }

  async cancelMeetupSlot(slotId: number): Promise<MeetupSlotRecord | null> {
    const sl = this.slots.get(slotId);
    if (!sl) return null;
    sl.status = 'cancelled';
    return {
      ...sl,
      bookedStudentId: null,
      bookingPurpose: null,
    };
  }

  async bookSlotAtomically(
    slotId: number,
    studentId: number,
    purpose: string | null,
    now: Date
  ): Promise<AtomicSlotBookingResult> {
    // Synchronous atomic check-and-set before any await guarantees strict mutual exclusion
    const slot = this.slots.get(slotId);
    if (!slot) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Meetup slot not found');
    }
    if (slot.status === 'booked' || this.bookingsBySlotId.has(slotId)) {
      throw new AppError(
        409,
        ERROR_CODES.ALUMNI_SLOT_ALREADY_BOOKED,
        'This 1-on-1 slot has already been booked'
      );
    }
    if (slot.status !== 'open') {
      throw new AppError(
        409,
        ERROR_CODES.ALUMNI_SLOT_NOT_OPEN,
        'This 1-on-1 slot is no longer open'
      );
    }

    const bookingId = this.nextBookingId++;
    slot.status = 'booked';
    this.bookingsBySlotId.set(slotId, {
      bookingId,
      slotId,
      studentId,
      purpose,
      bookedAt: now,
    });

    return {
      bookingId,
      slotId,
      showcaseId: slot.showcaseId,
      studentId,
      purpose,
      bookedAt: now,
      startAt: slot.startAt,
      endAt: slot.endAt,
    };
  }

  countMentorshipRequests(): number {
    return this.mentorshipRequests.size;
  }

  countSlotBookings(): number {
    return this.bookingsBySlotId.size;
  }
}
