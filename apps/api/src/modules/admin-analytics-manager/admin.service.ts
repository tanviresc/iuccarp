import {
  ERROR_CODES,
  type VerificationRequestItemDto,
  type VerificationRequestStatus,
  type VerificationRequestType,
} from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { AccountRepository } from '../account-manager/account.repository.js';
import type { AuditLogger } from '../audit-logging/index.js';
import type { SessionRepository } from '../auth-rbac/session.repository.js';
import type { NotificationService } from '../notification-service/index.js';
import type {
  ListVerificationRequestsFilter,
  VerificationRequestRecord,
  VerificationRequestRepository,
} from './verification-request.repository.js';

export class AdminVerificationService {
  constructor(
    private readonly requests: VerificationRequestRepository,
    private readonly accounts: AccountRepository,
    private readonly sessions: SessionRepository,
    private readonly auditLogger: AuditLogger,
    private readonly notificationService: NotificationService,
    private readonly nowProvider: () => Date = () => new Date()
  ) {}

  listVerificationRequests(
    filter: ListVerificationRequestsFilter
  ): Promise<VerificationRequestItemDto[]> {
    return this.requests.list(filter);
  }

  async decideVerificationRequest(input: {
    requestId: number;
    decision: 'approved' | 'rejected';
    decisionReason?: string;
    adminUserId: number;
    adminRole: string;
    ipAddress?: string | null;
    requestIdHeader?: string | null;
  }): Promise<VerificationRequestRecord> {
    const reason = input.decisionReason?.trim() || null;
    if (input.decision === 'rejected' && (!reason || reason.length < 3)) {
      throw new AppError(
        400,
        ERROR_CODES.REJECTION_REASON_REQUIRED,
        'A rejection reason is required when rejecting a verification request'
      );
    }

    const reqRecord = await this.requests.findById(input.requestId);
    if (!reqRecord) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Verification request not found');
    }
    if (reqRecord.status !== 'pending') {
      throw new AppError(
        400,
        ERROR_CODES.VERIFICATION_REQUEST_NOT_PENDING,
        'Verification request has already been decided'
      );
    }

    const applicant = await this.accounts.findById(reqRecord.userId);
    if (!applicant) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Applicant account not found');
    }

    const now = this.nowProvider();
    let targetEmailForNotif = applicant.email;

    if (input.decision === 'approved') {
      if (reqRecord.requestType === 'student_to_alumni') {
        if (!applicant.personalEmail) {
          throw new AppError(
            400,
            ERROR_CODES.PERSONAL_EMAIL_REQUIRED,
            'Applicant has no personal email set for alumni transition'
          );
        }
        const conflict = await this.accounts.findByEmail(applicant.personalEmail);
        if (conflict && conflict.userId !== applicant.userId) {
          throw new AppError(
            409,
            ERROR_CODES.EMAIL_ALREADY_REGISTERED,
            'Personal email is already used by another account'
          );
        }
        await this.accounts.promoteStudentToAlumni(applicant.userId, applicant.personalEmail);
        targetEmailForNotif = applicant.personalEmail;
      } else {
        await this.accounts.updateStatus(applicant.userId, 'active');
      }
    } else {
      if (reqRecord.requestType !== 'student_to_alumni') {
        await this.accounts.updateStatus(applicant.userId, 'rejected');
        await this.sessions.revokeAllForUser(applicant.userId, now);
      }
    }

    const updated = await this.requests.recordDecision({
      requestId: reqRecord.requestId,
      status: input.decision,
      reviewedBy: input.adminUserId,
      reviewedAt: now,
      decisionReason: reason,
    });

    await this.auditLogger.log({
      actorId: input.adminUserId,
      actorRole: input.adminRole,
      action:
        input.decision === 'approved'
          ? 'ADMIN_VERIFICATION_APPROVED'
          : 'ADMIN_VERIFICATION_REJECTED',
      entityType: 'verification_request',
      entityId: String(reqRecord.requestId),
      outcome: 'success',
      details: {
        targetUserId: applicant.userId,
        requestType: reqRecord.requestType,
        decision: input.decision,
        decisionReason: reason,
      },
      ipAddress: input.ipAddress ?? null,
      requestId: input.requestIdHeader ?? null,
    });

    await this.notificationService.send({
      userId: applicant.userId,
      email: targetEmailForNotif,
      eventType: 'ACCOUNT_VERIFICATION',
      channels: ['in_app', 'email'],
      language: applicant.preferredLanguage,
      vars: {
        name: applicant.fullName,
        status: input.decision,
        ...(reason ? { reason } : {}),
      },
    });

    return updated;
  }
}

export type { VerificationRequestStatus, VerificationRequestType };
