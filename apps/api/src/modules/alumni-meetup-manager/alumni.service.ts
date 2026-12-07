import {
  DEFAULT_ALUMNI_FIELD_PRIVACY,
  ERROR_CODES,
  type AlumniDirectoryItemDto,
  type AlumniOwnProfileDto,
  type AlumniPrivacyField,
  type AlumniPrivacyMap,
  type AuthUserDto,
  type BusinessShowcaseDto,
  type CreateFeedPostInput,
  type CreateMeetupInput,
  type CreateMeetupSlotInput,
  type CreateMentorshipRequestInput,
  type CreateShowcaseInput,
  type FeedPostDto,
  type FeedPostType,
  type MeetupDto,
  type MeetupSlotDto,
  type MentorshipRequestDto,
  type SlotBookingDto,
  type UpdateAlumniProfileAndPrivacyInput,
  type UpdateMeetupInput,
} from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { AccountRepository } from '../account-manager/account.repository.js';
import type { AuditLogger } from '../audit-logging/index.js';
import { decryptMobile } from '../data-access-layer/index.js';
import type { NotificationService } from '../notification-service/index.js';
import type {
  AlumniFullRecord,
  AlumniRepository,
  AlumniSearchFilters,
  BusinessShowcaseRecord,
  MeetupDetailRecord,
  MeetupRecord,
} from './alumni.repository.js';

export interface AlumniServiceDeps {
  repo: AlumniRepository;
  accounts: AccountRepository;
  auditLogger: AuditLogger;
  notificationService: NotificationService;
  encryptionKey: string;
  nowProvider?: () => Date;
}

export interface RequestMeta {
  ipAddress?: string | null;
  requestId?: string | null;
}

export class AlumniService {
  private readonly repo: AlumniRepository;
  private readonly accounts: AccountRepository;
  private readonly auditLogger: AuditLogger;
  private readonly notificationService: NotificationService;
  private readonly encryptionKey: string;
  private readonly nowProvider: () => Date;

  constructor(deps: AlumniServiceDeps) {
    this.repo = deps.repo;
    this.accounts = deps.accounts;
    this.auditLogger = deps.auditLogger;
    this.notificationService = deps.notificationService;
    this.encryptionKey = deps.encryptionKey;
    this.nowProvider = deps.nowProvider ?? (() => new Date());
  }

  private toOwnProfileDto(rec: AlumniFullRecord): AlumniOwnProfileDto {
    return {
      userId: rec.userId,
      fullName: rec.fullName,
      email: rec.email,
      universityId: rec.universityId,
      batchYear: rec.batchYear,
      graduationYear: rec.graduationYear,
      currentPosition: rec.currentPosition,
      organization: rec.organization,
      industry: rec.industry,
      careerPath: rec.careerPath,
      higherStudies: rec.higherStudies,
      preferredContact: rec.preferredContact,
      linkedinUrl: rec.linkedinUrl,
      privacy: { ...DEFAULT_ALUMNI_FIELD_PRIVACY, ...rec.privacy },
    };
  }

  private toDirectoryDto(rec: AlumniFullRecord): AlumniDirectoryItemDto {
    const privacy: AlumniPrivacyMap = { ...DEFAULT_ALUMNI_FIELD_PRIVACY, ...rec.privacy };
    const isVisibleToVerified = (field: AlumniPrivacyField) =>
      privacy[field] === 'public' || privacy[field] === 'verified_users';

    let publicPhone: string | null = null;
    if (privacy.phone === 'public' && rec.mobileEncrypted) {
      try {
        publicPhone = decryptMobile(rec.mobileEncrypted, this.encryptionKey);
      } catch {
        publicPhone = null;
      }
    }

    return {
      userId: rec.userId,
      fullName: rec.fullName,
      organization: isVisibleToVerified('organization') ? rec.organization : null,
      batchYear: isVisibleToVerified('batch_year') ? rec.batchYear : null,
      graduationYear: isVisibleToVerified('graduation_year') ? rec.graduationYear : null,
      currentPosition: isVisibleToVerified('current_position') ? rec.currentPosition : null,
      industry: isVisibleToVerified('industry') ? rec.industry : null,
      careerPath: isVisibleToVerified('career_path') ? rec.careerPath : null,
      higherStudies: isVisibleToVerified('higher_studies') ? rec.higherStudies : null,
      linkedinUrl: isVisibleToVerified('linkedin_url') ? rec.linkedinUrl : null,
      preferredContact: rec.preferredContact,
      // Strict NFR-11: personal email & phone NEVER exposed unless channel is explicitly public
      publicEmail: privacy.email === 'public' ? rec.email : null,
      publicPhone,
    };
  }

  async getMyProfile(alumnus: AuthUserDto): Promise<AlumniOwnProfileDto> {
    const rec = await this.repo.getAlumniProfileWithPrivacy(alumnus.userId);
    if (!rec) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Alumni profile not found');
    }
    return this.toOwnProfileDto(rec);
  }

  async updateMyProfileAndPrivacy(
    alumnus: AuthUserDto,
    input: UpdateAlumniProfileAndPrivacyInput,
    meta: RequestMeta = {}
  ): Promise<AlumniOwnProfileDto> {
    const updated = await this.repo.updateAlumniProfileAndPrivacy(alumnus.userId, input);

    await this.auditLogger.log({
      actorId: alumnus.userId,
      actorRole: alumnus.role,
      action: 'ALUMNI_PROFILE_PRIVACY_UPDATED',
      entityType: 'alumni_profile',
      entityId: String(alumnus.userId),
      outcome: 'success',
      details: {
        privacyUpdated: Boolean(input.privacy),
        preferredContact: updated.preferredContact,
      },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    return this.toOwnProfileDto(updated);
  }

  async searchDirectory(filters: AlumniSearchFilters): Promise<AlumniDirectoryItemDto[]> {
    const verified = await this.repo.listVerifiedAlumni();
    const masked = verified.map((r) => this.toDirectoryDto(r));

    return masked.filter((item) => {
      if (
        filters.company &&
        !(item.organization ?? '').toLowerCase().includes(filters.company.trim().toLowerCase())
      ) {
        return false;
      }
      if (
        filters.industry &&
        !(item.industry ?? '').toLowerCase().includes(filters.industry.trim().toLowerCase())
      ) {
        return false;
      }
      if (
        filters.role &&
        !(item.currentPosition ?? '').toLowerCase().includes(filters.role.trim().toLowerCase())
      ) {
        return false;
      }
      if (filters.batch !== undefined && item.batchYear !== filters.batch) {
        return false;
      }
      if (filters.expertise && filters.expertise.trim()) {
        const exp = filters.expertise.trim().toLowerCase();
        const hay = [
          item.currentPosition ?? '',
          item.industry ?? '',
          item.careerPath ?? '',
          item.higherStudies ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(exp)) return false;
      }
      if (filters.q && filters.q.trim()) {
        const needle = filters.q.trim().toLowerCase();
        const hay = [
          item.fullName,
          item.organization ?? '',
          item.currentPosition ?? '',
          item.industry ?? '',
          item.careerPath ?? '',
          item.higherStudies ?? '',
          item.batchYear ? String(item.batchYear) : '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }

  async getDirectoryProfile(alumnusId: number): Promise<AlumniDirectoryItemDto> {
    const rec = await this.repo.getAlumniProfileWithPrivacy(alumnusId);
    if (!rec || rec.status !== 'active') {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Verified alumnus profile not found');
    }
    return this.toDirectoryDto(rec);
  }

  async createMentorshipRequest(
    student: AuthUserDto,
    input: CreateMentorshipRequestInput,
    meta: RequestMeta = {}
  ): Promise<MentorshipRequestDto> {
    const target = await this.accounts.findById(input.alumnusId);
    if (!target || target.role !== 'alumni' || target.status !== 'active') {
      throw new AppError(
        400,
        ERROR_CODES.ALUMNI_NOT_VERIFIED,
        'Mentorship requests can only be sent to verified active alumni'
      );
    }

    const created = await this.repo.createMentorshipRequest({
      studentId: student.userId,
      alumnusId: input.alumnusId,
      requestType: input.requestType,
      topic: input.topic,
      message: input.message,
      now: this.nowProvider(),
    });

    await this.auditLogger.log({
      actorId: student.userId,
      actorRole: student.role,
      action: 'ALUMNI_MENTORSHIP_REQUESTED',
      entityType: 'mentorship_request',
      entityId: String(created.requestId),
      outcome: 'success',
      details: { alumnusId: input.alumnusId, requestType: input.requestType },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    await this.notificationService.send({
      userId: target.userId,
      email: target.email,
      eventType: 'MENTORSHIP_REQUEST',
      channels: ['in_app', 'email'],
      language: target.preferredLanguage,
      vars: {
        topic: input.topic,
        status: 'pending',
      },
    });

    return {
      ...created,
      createdAt: created.createdAt.toISOString(),
      respondedAt: created.respondedAt ? created.respondedAt.toISOString() : null,
    };
  }

  async listMentorshipRequests(viewer: AuthUserDto): Promise<MentorshipRequestDto[]> {
    const rows =
      viewer.role === 'alumni'
        ? await this.repo.listMentorshipRequestsForAlumnus(viewer.userId)
        : await this.repo.listMentorshipRequestsForStudent(viewer.userId);

    return rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
      respondedAt: r.respondedAt ? r.respondedAt.toISOString() : null,
    }));
  }

  async respondMentorshipRequest(
    requestId: number,
    decision: 'accepted' | 'declined',
    alumnus: AuthUserDto,
    meta: RequestMeta = {}
  ): Promise<MentorshipRequestDto> {
    const existing = await this.repo.getMentorshipRequestById(requestId);
    if (!existing) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Mentorship request not found');
    }
    if (existing.alumnusId !== alumnus.userId) {
      throw new AppError(
        403,
        ERROR_CODES.ALUMNI_NOT_REQUEST_RECIPIENT,
        'Only the targeted alumnus can respond to this mentorship request'
      );
    }
    if (existing.status !== 'pending') {
      throw new AppError(
        400,
        ERROR_CODES.ALUMNI_INVALID_STATUS,
        'This mentorship request has already been responded to'
      );
    }

    const updated = await this.repo.respondMentorshipRequest(
      requestId,
      decision,
      this.nowProvider()
    );
    if (!updated) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Mentorship request not found');
    }

    await this.auditLogger.log({
      actorId: alumnus.userId,
      actorRole: alumnus.role,
      action:
        decision === 'accepted'
          ? 'ALUMNI_MENTORSHIP_ACCEPTED'
          : 'ALUMNI_MENTORSHIP_DECLINED',
      entityType: 'mentorship_request',
      entityId: String(requestId),
      outcome: 'success',
      details: { studentId: existing.studentId, decision },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    const studentAcc = await this.accounts.findById(existing.studentId);
    if (studentAcc) {
      await this.notificationService.send({
        userId: studentAcc.userId,
        email: studentAcc.email,
        eventType: 'MENTORSHIP_REQUEST',
        channels: ['in_app', 'email'],
        language: studentAcc.preferredLanguage,
        vars: {
          topic: existing.topic,
          status: decision,
        },
      });
    }

    return {
      ...updated,
      createdAt: updated.createdAt.toISOString(),
      respondedAt: updated.respondedAt ? updated.respondedAt.toISOString() : null,
    };
  }

  async createFeedPost(
    alumnus: AuthUserDto,
    input: CreateFeedPostInput,
    meta: RequestMeta = {}
  ): Promise<FeedPostDto> {
    const created = await this.repo.createFeedPost(alumnus.userId, input, this.nowProvider());

    await this.auditLogger.log({
      actorId: alumnus.userId,
      actorRole: alumnus.role,
      action: 'ALUMNI_FEED_POST_CREATED',
      entityType: 'feed_post',
      entityId: String(created.postId),
      outcome: 'success',
      details: { postType: created.postType },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    return {
      ...created,
      createdAt: created.createdAt.toISOString(),
    };
  }

  async listFeedPosts(postType?: FeedPostType): Promise<FeedPostDto[]> {
    const rows = await this.repo.listFeedPosts(postType);
    return rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  private toShowcaseDto(sc: BusinessShowcaseRecord, viewer: AuthUserDto): BusinessShowcaseDto {
    const isOwnerOrAdmin = viewer.role === 'admin' || viewer.userId === sc.alumnusId;
    return {
      showcaseId: sc.showcaseId,
      meetupId: sc.meetupId,
      alumnusId: sc.alumnusId,
      alumnusName: sc.alumnusName,
      alumnusOrganization: sc.alumnusOrganization,
      businessName: sc.businessName,
      description: sc.description,
      website: sc.website,
      slots: sc.slots.map((sl) => {
        const dto: MeetupSlotDto = {
          slotId: sl.slotId,
          showcaseId: sl.showcaseId,
          startAt: sl.startAt.toISOString(),
          endAt: sl.endAt.toISOString(),
          status: sl.status,
        };
        if (viewer.role === 'student' && sl.bookedStudentId === viewer.userId) {
          dto.bookedByMe = true;
          dto.bookingPurpose = sl.bookingPurpose;
        } else if (isOwnerOrAdmin && sl.bookedStudentId) {
          dto.bookingPurpose = sl.bookingPurpose;
        }
        return dto;
      }),
    };
  }

  private toMeetupDto(m: MeetupDetailRecord, viewer: AuthUserDto): MeetupDto {
    return {
      meetupId: m.meetupId,
      title: m.title,
      eventDate: m.eventDate,
      venue: m.venue,
      registrationOpen: m.registrationOpen,
      createdBy: m.createdBy,
      hasRsvped: m.hasRsvped,
      rsvpCount: m.rsvpCount,
      showcases: m.showcases.map((sc) => this.toShowcaseDto(sc, viewer)),
    };
  }

  async listMeetups(viewer: AuthUserDto): Promise<MeetupDto[]> {
    const rows = await this.repo.listMeetups(
      viewer.role === 'student' ? viewer.userId : undefined
    );
    return rows.map((m) => this.toMeetupDto(m, viewer));
  }

  async createMeetup(
    admin: AuthUserDto,
    input: CreateMeetupInput,
    meta: RequestMeta = {}
  ): Promise<MeetupRecord> {
    const created = await this.repo.createMeetup(admin.userId, input);
    await this.auditLogger.log({
      actorId: admin.userId,
      actorRole: admin.role,
      action: 'MEETUP_CREATED',
      entityType: 'meetup',
      entityId: String(created.meetupId),
      outcome: 'success',
      details: { title: created.title, eventDate: created.eventDate },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });
    return created;
  }

  async updateMeetup(
    meetupId: number,
    input: UpdateMeetupInput,
    admin: AuthUserDto,
    meta: RequestMeta = {}
  ): Promise<MeetupRecord> {
    const updated = await this.repo.updateMeetup(meetupId, input);
    if (!updated) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Meetup not found');
    }
    await this.auditLogger.log({
      actorId: admin.userId,
      actorRole: admin.role,
      action: 'MEETUP_UPDATED',
      entityType: 'meetup',
      entityId: String(meetupId),
      outcome: 'success',
      details: { registrationOpen: updated.registrationOpen },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });
    return updated;
  }

  async rsvpMeetup(
    meetupId: number,
    student: AuthUserDto,
    meta: RequestMeta = {}
  ): Promise<{ rsvped: true }> {
    const meetup = await this.repo.getMeetupById(meetupId, student.userId);
    if (!meetup) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Meetup not found');
    }
    if (!meetup.registrationOpen) {
      throw new AppError(
        400,
        ERROR_CODES.ALUMNI_MEETUP_CLOSED,
        'Registration for this meetup is closed'
      );
    }

    const inserted = await this.repo.rsvpMeetup(meetupId, student.userId, this.nowProvider());
    if (!inserted) {
      throw new AppError(
        409,
        ERROR_CODES.ALUMNI_ALREADY_RSVPED,
        'You have already RSVPed for this meetup'
      );
    }

    await this.auditLogger.log({
      actorId: student.userId,
      actorRole: student.role,
      action: 'MEETUP_RSVP_CONFIRMED',
      entityType: 'meetup',
      entityId: String(meetupId),
      outcome: 'success',
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    return { rsvped: true };
  }

  async createShowcase(
    meetupId: number,
    alumnus: AuthUserDto,
    input: CreateShowcaseInput,
    meta: RequestMeta = {}
  ): Promise<BusinessShowcaseDto> {
    const meetup = await this.repo.getMeetupById(meetupId);
    if (!meetup) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Meetup not found');
    }
    if (!meetup.registrationOpen) {
      throw new AppError(
        400,
        ERROR_CODES.ALUMNI_MEETUP_CLOSED,
        'Registration for this meetup is closed'
      );
    }

    const created = await this.repo.createBusinessShowcase(meetupId, alumnus.userId, input);
    await this.auditLogger.log({
      actorId: alumnus.userId,
      actorRole: alumnus.role,
      action: 'MEETUP_SHOWCASE_REGISTERED',
      entityType: 'business_showcase',
      entityId: String(created.showcaseId),
      outcome: 'success',
      details: { meetupId, businessName: created.businessName },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    return this.toShowcaseDto(created, alumnus);
  }

  async createSlot(
    showcaseId: number,
    alumnus: AuthUserDto,
    input: CreateMeetupSlotInput,
    meta: RequestMeta = {}
  ): Promise<MeetupSlotDto> {
    const showcase = await this.repo.getShowcaseById(showcaseId);
    if (!showcase) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Business showcase not found');
    }
    if (showcase.alumnusId !== alumnus.userId) {
      throw new AppError(
        403,
        ERROR_CODES.ALUMNI_NOT_SHOWCASE_OWNER,
        'Only the showcase owner can manage 1-on-1 slots'
      );
    }

    const startAt = new Date(input.startAt);
    const endAt = new Date(input.endAt);
    const slot = await this.repo.createMeetupSlot(showcaseId, startAt, endAt);

    await this.auditLogger.log({
      actorId: alumnus.userId,
      actorRole: alumnus.role,
      action: 'MEETUP_SLOT_CREATED',
      entityType: 'meetup_slot',
      entityId: String(slot.slotId),
      outcome: 'success',
      details: { showcaseId },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    return {
      slotId: slot.slotId,
      showcaseId: slot.showcaseId,
      startAt: slot.startAt.toISOString(),
      endAt: slot.endAt.toISOString(),
      status: slot.status,
    };
  }

  async cancelSlot(
    slotId: number,
    alumnus: AuthUserDto,
    meta: RequestMeta = {}
  ): Promise<MeetupSlotDto> {
    const slot = await this.repo.getSlotById(slotId);
    if (!slot) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Meetup slot not found');
    }
    if (slot.alumnusId !== alumnus.userId) {
      throw new AppError(
        403,
        ERROR_CODES.ALUMNI_NOT_SHOWCASE_OWNER,
        'Only the showcase owner can cancel this slot'
      );
    }
    if (slot.status !== 'open') {
      throw new AppError(
        409,
        ERROR_CODES.ALUMNI_SLOT_NOT_OPEN,
        'Only open slots can be cancelled'
      );
    }

    const cancelled = await this.repo.cancelMeetupSlot(slotId);
    if (!cancelled) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Meetup slot not found');
    }

    await this.auditLogger.log({
      actorId: alumnus.userId,
      actorRole: alumnus.role,
      action: 'MEETUP_SLOT_CANCELLED',
      entityType: 'meetup_slot',
      entityId: String(slotId),
      outcome: 'success',
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    return {
      slotId: cancelled.slotId,
      showcaseId: cancelled.showcaseId,
      startAt: cancelled.startAt.toISOString(),
      endAt: cancelled.endAt.toISOString(),
      status: cancelled.status,
    };
  }

  async bookSlot(
    slotId: number,
    purpose: string | null,
    student: AuthUserDto,
    meta: RequestMeta = {}
  ): Promise<SlotBookingDto> {
    const now = this.nowProvider();
    const booking = await this.repo.bookSlotAtomically(slotId, student.userId, purpose, now);

    const showcase = await this.repo.getShowcaseById(booking.showcaseId);
    const slotLabel = `${booking.startAt.toISOString()} (${showcase?.businessName ?? '1-on-1 Showcase'})`;

    await this.auditLogger.log({
      actorId: student.userId,
      actorRole: student.role,
      action: 'ALUMNI_SLOT_BOOKED',
      entityType: 'slot_booking',
      entityId: String(booking.bookingId),
      outcome: 'success',
      details: { slotId, showcaseId: booking.showcaseId },
      ipAddress: meta.ipAddress,
      requestId: meta.requestId,
    });

    // FR-15 & FR-38: Notify BOTH the student and the host alumnus
    await this.notificationService.send({
      userId: student.userId,
      email: student.email,
      eventType: 'MEETUP_CONFIRMATION',
      channels: ['in_app', 'email'],
      language: student.preferredLanguage,
      vars: { slot: slotLabel },
    });

    if (showcase) {
      const alumAcc = await this.accounts.findById(showcase.alumnusId);
      if (alumAcc) {
        await this.notificationService.send({
          userId: alumAcc.userId,
          email: alumAcc.email,
          eventType: 'MEETUP_CONFIRMATION',
          channels: ['in_app', 'email'],
          language: alumAcc.preferredLanguage,
          vars: { slot: `${slotLabel} — Student: ${student.fullName}` },
        });
      }
    }

    return {
      bookingId: booking.bookingId,
      slotId: booking.slotId,
      showcaseId: booking.showcaseId,
      studentId: booking.studentId,
      purpose: booking.purpose,
      bookedAt: booking.bookedAt.toISOString(),
      startAt: booking.startAt.toISOString(),
      endAt: booking.endAt.toISOString(),
    };
  }
}
