import crypto from 'node:crypto';
import {
  ERROR_CODES,
  SYSTEM_CONFIG_KEYS,
  extractUniversityId,
  isPersonalEmail,
  isValidFacultyEmail,
  isValidStudentEmail,
  type AuthUserDto,
  type ChangePasswordInput,
  type ConfirmEmailInput,
  type DepartmentDto,
  type PasswordRecoveryConfirmInput,
  type PasswordRecoveryRequestInput,
  type RequestAlumniTransitionInput,
  type SignupInput,
  type SupportedLanguage,
  type UpdateProfileInput,
  type UserProfileDto,
  type UserStatus,
} from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import type { VerificationRequestRepository } from '../admin-analytics-manager/verification-request.repository.js';
import type { AuditLogger, SystemConfigService } from '../audit-logging/index.js';
import { hashPassword, verifyPassword } from '../auth-rbac/password.js';
import type { SessionRepository } from '../auth-rbac/session.repository.js';
import { decryptMobile, encryptMobile, sha256Hex } from '../data-access-layer/index.js';
import type { NotificationService } from '../notification-service/index.js';
import type { AccountRecord, AccountRepository, UpdateProfilePatch } from './account.repository.js';
import type { EmailConfirmationRepository } from './confirmation.repository.js';
import type { DepartmentRepository } from './department.repository.js';

const EMAIL_CONFIRMATION_TTL_MINUTES = 15;
const EMAIL_RECOVERY_TTL_MINUTES = 15;

export function toSafeAuthUser(record: AccountRecord): AuthUserDto {
  return {
    userId: record.userId,
    email: record.email,
    role: record.role,
    fullName: record.fullName,
    universityId: record.universityId,
    preferredLanguage: record.preferredLanguage,
    status: record.status,
    isResearcher: record.role === 'faculty' ? record.isResearcher : false,
  };
}

function generate6DigitCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

function maskMobile(mobile: string): string {
  if (mobile.length <= 4) return '***';
  return `${mobile.slice(0, 4)}****${mobile.slice(-2)}`;
}

export interface AccountServiceDeps {
  repo: AccountRepository;
  departments: DepartmentRepository;
  confirmations: EmailConfirmationRepository;
  verificationRequests: VerificationRequestRepository;
  sessions: SessionRepository;
  auditLogger: AuditLogger;
  notificationService: NotificationService;
  configService: SystemConfigService;
  encryptionKey: string;
  nowProvider?: () => Date;
}

export class AccountService {
  private readonly repo: AccountRepository;
  private readonly departments: DepartmentRepository;
  private readonly confirmations: EmailConfirmationRepository;
  private readonly verificationRequests: VerificationRequestRepository;
  private readonly sessions: SessionRepository;
  private readonly auditLogger: AuditLogger;
  private readonly notificationService: NotificationService;
  private readonly configService: SystemConfigService;
  private readonly encryptionKey: string;
  private readonly nowProvider: () => Date;

  constructor(deps: AccountServiceDeps) {
    this.repo = deps.repo;
    this.departments = deps.departments;
    this.confirmations = deps.confirmations;
    this.verificationRequests = deps.verificationRequests;
    this.sessions = deps.sessions;
    this.auditLogger = deps.auditLogger;
    this.notificationService = deps.notificationService;
    this.configService = deps.configService;
    this.encryptionKey = deps.encryptionKey;
    this.nowProvider = deps.nowProvider ?? (() => new Date());
  }

  findByEmail(email: string): Promise<AccountRecord | null> {
    return this.repo.findByEmail(email);
  }

  findById(userId: number): Promise<AccountRecord | null> {
    return this.repo.findById(userId);
  }

  recordLoginFailure(
    userId: number,
    failedCount: number,
    status: UserStatus,
    lockedUntil: Date | null
  ): Promise<void> {
    return this.repo.updateLoginFailure(userId, failedCount, status, lockedUntil);
  }

  resetLoginFailures(userId: number, nextStatus?: UserStatus): Promise<void> {
    return this.repo.resetLoginFailures(userId, nextStatus);
  }

  async updatePreferredLanguage(userId: number, language: SupportedLanguage): Promise<AuthUserDto | null> {
    await this.repo.updatePreferredLanguage(userId, language);
    const updated = await this.repo.findById(userId);
    return updated ? toSafeAuthUser(updated) : null;
  }

  listDepartments(): Promise<DepartmentDto[]> {
    return this.departments.listAll();
  }

  async signup(
    input: SignupInput,
    meta: { ipAddress?: string | null; requestId?: string | null } = {}
  ): Promise<{ user: AuthUserDto; nextStep: 'confirm_email' }> {
    const email = input.email.trim().toLowerCase();

    // 1. Enforce strict role-specific email-domain rules before DB writes
    let universityId: string | null = null;
    if (input.role === 'student') {
      if (!isValidStudentEmail(email)) {
        throw new AppError(
          400,
          ERROR_CODES.INVALID_ROLE_EMAIL_DOMAIN,
          'Student email must match YYYY-S-DD-NNN@std.ewubd.edu'
        );
      }
      universityId = extractUniversityId(email);
    } else if (input.role === 'faculty') {
      if (!isValidFacultyEmail(email)) {
        throw new AppError(
          400,
          ERROR_CODES.INVALID_ROLE_EMAIL_DOMAIN,
          'Faculty email domain must equal ewubd.edu exactly (std.ewubd.edu is not allowed)'
        );
      }
    } else if (input.role === 'alumni') {
      if (!isPersonalEmail(email)) {
        throw new AppError(
          400,
          ERROR_CODES.INVALID_ROLE_EMAIL_DOMAIN,
          'Past-graduate alumni must register with a personal email address'
        );
      }
      universityId = input.universityId.trim();
    }

    // 2. Check uniqueness
    const existingEmail = await this.repo.findByEmail(email);
    if (existingEmail) {
      throw new AppError(409, ERROR_CODES.EMAIL_ALREADY_REGISTERED, 'Email is already registered');
    }

    if (universityId) {
      const existingUniId = await this.repo.findByUniversityId(universityId);
      if (existingUniId) {
        throw new AppError(
          409,
          ERROR_CODES.UNIVERSITY_ID_ALREADY_REGISTERED,
          'University ID is already registered'
        );
      }
    }

    // 3. Validate department reference when applicable
    if (input.role === 'student' || input.role === 'faculty') {
      const dept = await this.departments.findById(input.departmentId);
      if (!dept) {
        throw new AppError(400, ERROR_CODES.DEPARTMENT_NOT_FOUND, 'Selected department does not exist');
      }
    }

    const now = this.nowProvider();
    const passwordHash = await hashPassword(input.password);
    const mobileEncrypted = input.mobile ? encryptMobile(input.mobile, this.encryptionKey) : null;

    const created = await this.repo.createAccountWithProfile({
      user: {
        email,
        personalEmail:
          input.role === 'student' && input.personalEmail
            ? input.personalEmail.trim().toLowerCase()
            : null,
        passwordHash,
        role: input.role,
        fullName: input.fullName.trim(),
        mobileEncrypted,
        universityId,
        preferredLanguage: input.preferredLanguage,
        status: 'pending_email',
        failedLoginCount: 0,
        lockedUntil: null,
        emailVerifiedAt: null,
        createdAt: now,
      },
      studentProfile:
        input.role === 'student'
          ? {
              departmentId: input.departmentId,
              admissionTerm: input.admissionTerm.trim(),
              expectedGraduationYear: input.expectedGraduationYear ?? null,
            }
          : undefined,
      facultyProfile:
        input.role === 'faculty'
          ? {
              departmentId: input.departmentId,
              designation: input.designation.trim(),
              isResearcher: input.isResearcher,
            }
          : undefined,
      employerProfile:
        input.role === 'employer'
          ? {
              organizationName: input.organizationName.trim(),
              industry: input.industry?.trim() || null,
              website: input.website?.trim() || null,
              officialEmail: (input.officialEmail?.trim() || email).toLowerCase(),
              allowsDirectOutreach: input.allowsDirectOutreach,
              recruitmentEmail: input.recruitmentEmail?.trim().toLowerCase() || null,
            }
          : undefined,
      alumniProfile:
        input.role === 'alumni'
          ? {
              batchYear: input.batchYear,
              graduationYear: input.graduationYear,
              currentPosition: null,
              organization: null,
              industry: null,
              careerPath: null,
              higherStudies: null,
              preferredContact: 'in_platform',
              linkedinUrl: null,
            }
          : undefined,
    });

    // 4. Generate 6-digit mailbox confirmation code (Option A: logged only to console via NotificationService)
    const code = generate6DigitCode();
    await this.confirmations.create({
      userId: created.userId,
      channel: 'email',
      purpose: 'signup',
      codeHash: sha256Hex(code),
      expiresAt: new Date(now.getTime() + EMAIL_CONFIRMATION_TTL_MINUTES * 60_000),
    });

    await this.notificationService.send({
      userId: created.userId,
      email: created.email,
      eventType: 'EMAIL_CONFIRMATION_CODE',
      channels: ['email'],
      language: created.preferredLanguage,
      vars: { name: created.fullName, code },
    });

    await this.auditLogger.log({
      actorId: created.userId,
      actorRole: created.role,
      action: 'ACCOUNT_SIGNUP',
      entityType: 'user',
      entityId: String(created.userId),
      outcome: 'success',
      details: { role: created.role },
      ipAddress: meta.ipAddress ?? null,
      requestId: meta.requestId ?? null,
    });

    return { user: toSafeAuthUser(created), nextStep: 'confirm_email' };
  }

  async confirmEmail(
    input: ConfirmEmailInput,
    meta: { ipAddress?: string | null; requestId?: string | null } = {}
  ): Promise<{ status: UserStatus }> {
    const now = this.nowProvider();
    const account = await this.repo.findByEmail(input.email);
    if (!account || account.status !== 'pending_email') {
      throw new AppError(
        400,
        ERROR_CODES.CONFIRMATION_CODE_INVALID,
        'Invalid confirmation email or code'
      );
    }

    const match = await this.confirmations.findLatestMatch(
      account.userId,
      'email',
      'signup',
      sha256Hex(input.code.trim())
    );
    if (!match) {
      throw new AppError(400, ERROR_CODES.CONFIRMATION_CODE_INVALID, 'Invalid confirmation code');
    }
    if (match.expiresAt.getTime() <= now.getTime()) {
      throw new AppError(
        400,
        ERROR_CODES.CONFIRMATION_CODE_EXPIRED,
        'Confirmation code has expired'
      );
    }

    await this.confirmations.markUsed(match.confirmationId, now);

    const nextStatus: UserStatus = account.role === 'student' ? 'active' : 'pending_admin';
    await this.repo.markEmailVerified(account.userId, now, nextStatus);

    if (nextStatus === 'pending_admin') {
      const requestType =
        account.role === 'faculty'
          ? 'faculty'
          : account.role === 'employer'
            ? 'employer'
            : 'alumni_past_graduate';
      await this.verificationRequests.create({
        userId: account.userId,
        requestType,
        submittedAt: now,
      });
    }

    await this.auditLogger.log({
      actorId: account.userId,
      actorRole: account.role,
      action: 'ACCOUNT_EMAIL_CONFIRMED',
      entityType: 'user',
      entityId: String(account.userId),
      outcome: 'success',
      details: { nextStatus },
      ipAddress: meta.ipAddress ?? null,
      requestId: meta.requestId ?? null,
    });

    return { status: nextStatus };
  }

  async resendConfirmation(email: string): Promise<void> {
    const account = await this.repo.findByEmail(email);
    if (!account || account.status !== 'pending_email') {
      return;
    }

    const now = this.nowProvider();
    await this.confirmations.invalidateUnused(account.userId, 'email', 'signup', now);

    const code = generate6DigitCode();
    await this.confirmations.create({
      userId: account.userId,
      channel: 'email',
      purpose: 'signup',
      codeHash: sha256Hex(code),
      expiresAt: new Date(now.getTime() + EMAIL_CONFIRMATION_TTL_MINUTES * 60_000),
    });

    await this.notificationService.send({
      userId: account.userId,
      email: account.email,
      eventType: 'EMAIL_CONFIRMATION_CODE',
      channels: ['email'],
      language: account.preferredLanguage,
      vars: { name: account.fullName, code },
    });
  }

  async requestPasswordRecovery(
    input: PasswordRecoveryRequestInput,
    meta: { ipAddress?: string | null; requestId?: string | null } = {}
  ): Promise<void> {
    const account = await this.repo.findByEmail(input.email);
    if (!account || account.status === 'pending_email' || account.status === 'rejected') {
      return;
    }

    const now = this.nowProvider();
    await this.confirmations.invalidateUnused(account.userId, input.channel, 'password_reset', now);

    const code = generate6DigitCode();
    let ttlMs: number;
    let ttlText: string;

    if (input.channel === 'sms') {
      const otpSeconds = await this.configService.getNumber(SYSTEM_CONFIG_KEYS.SECURITY_OTP_TTL_SECONDS);
      ttlMs = Math.max(10, otpSeconds) * 1000;
      ttlText =
        account.preferredLanguage === 'bn'
          ? `${otpSeconds} সেকেন্ড`
          : `${otpSeconds} seconds`;
    } else {
      ttlMs = EMAIL_RECOVERY_TTL_MINUTES * 60_000;
      ttlText = account.preferredLanguage === 'bn' ? '১৫ মিনিট' : '15 minutes';
    }

    await this.confirmations.create({
      userId: account.userId,
      channel: input.channel,
      purpose: 'password_reset',
      codeHash: sha256Hex(code),
      expiresAt: new Date(now.getTime() + ttlMs),
    });

    let mobileMasked = '***';
    if (account.mobileEncrypted) {
      try {
        mobileMasked = maskMobile(decryptMobile(account.mobileEncrypted, this.encryptionKey));
      } catch {
        mobileMasked = '***';
      }
    }

    await this.notificationService.send({
      userId: account.userId,
      email: account.email,
      mobileMasked,
      eventType: 'PASSWORD_RESET_CODE',
      channels: [input.channel],
      language: account.preferredLanguage,
      vars: { code, ttlText },
    });

    await this.auditLogger.log({
      actorId: account.userId,
      actorRole: account.role,
      action: 'AUTH_PASSWORD_RECOVERY_REQUESTED',
      entityType: 'user',
      entityId: String(account.userId),
      outcome: 'success',
      details: { channel: input.channel },
      ipAddress: meta.ipAddress ?? null,
      requestId: meta.requestId ?? null,
    });
  }

  async confirmPasswordRecovery(
    input: PasswordRecoveryConfirmInput,
    meta: { ipAddress?: string | null; requestId?: string | null } = {}
  ): Promise<void> {
    const account = await this.repo.findByEmail(input.email);
    if (!account) {
      throw new AppError(400, ERROR_CODES.RECOVERY_CODE_INVALID, 'Invalid recovery code');
    }

    const now = this.nowProvider();
    const match = await this.confirmations.findLatestMatch(
      account.userId,
      input.channel,
      'password_reset',
      sha256Hex(input.code.trim())
    );
    if (!match) {
      throw new AppError(400, ERROR_CODES.RECOVERY_CODE_INVALID, 'Invalid recovery code');
    }
    if (match.expiresAt.getTime() <= now.getTime()) {
      throw new AppError(400, ERROR_CODES.RECOVERY_CODE_EXPIRED, 'Recovery code has expired');
    }

    await this.confirmations.markUsed(match.confirmationId, now);
    const nextHash = await hashPassword(input.newPassword);
    await this.repo.updatePasswordHash(account.userId, nextHash, true);
    if (account.status === 'locked') {
      await this.repo.updateStatus(account.userId, 'active');
    }
    await this.sessions.revokeAllForUser(account.userId, now);

    await this.auditLogger.log({
      actorId: account.userId,
      actorRole: account.role,
      action: 'AUTH_PASSWORD_RESET',
      entityType: 'user',
      entityId: String(account.userId),
      outcome: 'success',
      details: { channel: input.channel },
      ipAddress: meta.ipAddress ?? null,
      requestId: meta.requestId ?? null,
    });
  }

  async getOwnProfile(userId: number): Promise<UserProfileDto> {
    const full = await this.repo.getFullProfile(userId);
    if (!full) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Account not found');
    }

    let mobile: string | null = null;
    if (full.user.mobileEncrypted) {
      try {
        mobile = decryptMobile(full.user.mobileEncrypted, this.encryptionKey);
      } catch {
        mobile = null;
      }
    }

    const pendingReq = await this.verificationRequests.findPendingByUserId(userId);

    return {
      ...toSafeAuthUser(full.user),
      personalEmail: full.user.personalEmail,
      mobile,
      emailVerifiedAt: full.user.emailVerifiedAt ? full.user.emailVerifiedAt.toISOString() : null,
      createdAt: full.user.createdAt.toISOString(),
      studentProfile: full.studentProfile
        ? {
            departmentId: full.studentProfile.departmentId,
            departmentName: full.studentProfile.departmentName,
            admissionTerm: full.studentProfile.admissionTerm,
            expectedGraduationYear: full.studentProfile.expectedGraduationYear,
          }
        : undefined,
      facultyProfile: full.facultyProfile
        ? {
            departmentId: full.facultyProfile.departmentId,
            departmentName: full.facultyProfile.departmentName,
            designation: full.facultyProfile.designation,
            isResearcher: full.facultyProfile.isResearcher,
          }
        : undefined,
      employerProfile: full.employerProfile
        ? {
            organizationName: full.employerProfile.organizationName,
            industry: full.employerProfile.industry,
            website: full.employerProfile.website,
            officialEmail: full.employerProfile.officialEmail,
            allowsDirectOutreach: full.employerProfile.allowsDirectOutreach,
            recruitmentEmail: full.employerProfile.recruitmentEmail,
          }
        : undefined,
      alumniProfile: full.alumniProfile
        ? {
            batchYear: full.alumniProfile.batchYear,
            graduationYear: full.alumniProfile.graduationYear,
            currentPosition: full.alumniProfile.currentPosition,
            organization: full.alumniProfile.organization,
            industry: full.alumniProfile.industry,
            careerPath: full.alumniProfile.careerPath,
            higherStudies: full.alumniProfile.higherStudies,
            preferredContact: full.alumniProfile.preferredContact,
            linkedinUrl: full.alumniProfile.linkedinUrl,
          }
        : undefined,
      pendingVerificationRequest: pendingReq
        ? {
            requestId: pendingReq.requestId,
            requestType: pendingReq.requestType,
            status: pendingReq.status,
            submittedAt: pendingReq.submittedAt.toISOString(),
          }
        : null,
    };
  }

  async updateOwnProfile(
    userId: number,
    input: UpdateProfileInput,
    meta: { ipAddress?: string | null; requestId?: string | null } = {}
  ): Promise<UserProfileDto> {
    const existing = await this.repo.findById(userId);
    if (!existing) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Account not found');
    }

    const patch: UpdateProfilePatch = {};
    if (input.fullName !== undefined) patch.fullName = input.fullName.trim();
    if (input.personalEmail !== undefined) {
      patch.personalEmail = input.personalEmail ? input.personalEmail.trim().toLowerCase() : null;
    }
    if (input.mobile !== undefined) {
      patch.mobileEncrypted = input.mobile ? encryptMobile(input.mobile.trim(), this.encryptionKey) : null;
    }
    if (input.preferredLanguage !== undefined) patch.preferredLanguage = input.preferredLanguage;
    if (input.expectedGraduationYear !== undefined) {
      patch.expectedGraduationYear = input.expectedGraduationYear;
    }
    if (input.designation !== undefined) patch.designation = input.designation.trim();
    if (input.organizationName !== undefined) patch.organizationName = input.organizationName.trim();
    if (input.industry !== undefined) patch.industry = input.industry ? input.industry.trim() : null;
    if (input.website !== undefined) patch.website = input.website ? input.website.trim() : null;
    if (input.allowsDirectOutreach !== undefined) {
      patch.allowsDirectOutreach = input.allowsDirectOutreach;
    }
    if (input.recruitmentEmail !== undefined) {
      patch.recruitmentEmail = input.recruitmentEmail
        ? input.recruitmentEmail.trim().toLowerCase()
        : null;
    }
    if (input.currentPosition !== undefined) {
      patch.currentPosition = input.currentPosition ? input.currentPosition.trim() : null;
    }
    if (input.organization !== undefined) {
      patch.organization = input.organization ? input.organization.trim() : null;
    }
    if (input.careerPath !== undefined) {
      patch.careerPath = input.careerPath ? input.careerPath.trim() : null;
    }
    if (input.higherStudies !== undefined) {
      patch.higherStudies = input.higherStudies ? input.higherStudies.trim() : null;
    }
    if (input.linkedinUrl !== undefined) {
      patch.linkedinUrl = input.linkedinUrl ? input.linkedinUrl.trim() : null;
    }

    await this.repo.updateProfile(userId, existing.role, patch);

    await this.auditLogger.log({
      actorId: userId,
      actorRole: existing.role,
      action: 'ACCOUNT_PROFILE_UPDATED',
      entityType: 'user',
      entityId: String(userId),
      outcome: 'success',
      details: { updatedFields: Object.keys(patch) },
      ipAddress: meta.ipAddress ?? null,
      requestId: meta.requestId ?? null,
    });

    return this.getOwnProfile(userId);
  }

  async changePassword(
    userId: number,
    input: ChangePasswordInput,
    meta: { ipAddress?: string | null; requestId?: string | null } = {}
  ): Promise<void> {
    const account = await this.repo.findById(userId);
    if (!account) {
      throw new AppError(404, ERROR_CODES.NOT_FOUND, 'Account not found');
    }

    const valid = await verifyPassword(account.passwordHash, input.currentPassword);
    if (!valid) {
      throw new AppError(400, ERROR_CODES.CURRENT_PASSWORD_INVALID, 'Current password is incorrect');
    }

    const nextHash = await hashPassword(input.newPassword);
    await this.repo.updatePasswordHash(userId, nextHash, false);

    await this.auditLogger.log({
      actorId: userId,
      actorRole: account.role,
      action: 'AUTH_PASSWORD_CHANGED',
      entityType: 'user',
      entityId: String(userId),
      outcome: 'success',
      ipAddress: meta.ipAddress ?? null,
      requestId: meta.requestId ?? null,
    });
  }

  async requestAlumniTransition(
    userId: number,
    input: RequestAlumniTransitionInput,
    meta: { ipAddress?: string | null; requestId?: string | null } = {}
  ): Promise<{ requestId: number }> {
    const account = await this.repo.findById(userId);
    if (!account || account.role !== 'student') {
      throw new AppError(403, ERROR_CODES.RBAC_FORBIDDEN, 'Only students can request alumni transition');
    }

    const personalEmail = input.personalEmail.trim().toLowerCase();
    if (!isPersonalEmail(personalEmail)) {
      throw new AppError(
        400,
        ERROR_CODES.INVALID_ROLE_EMAIL_DOMAIN,
        'Alumni transition requires a personal email address (not @std.ewubd.edu or @ewubd.edu)'
      );
    }

    const emailConflict = await this.repo.findByEmail(personalEmail);
    if (emailConflict && emailConflict.userId !== userId) {
      throw new AppError(
        409,
        ERROR_CODES.EMAIL_ALREADY_REGISTERED,
        'This personal email is already registered to another account'
      );
    }

    const existingPending = await this.verificationRequests.findPendingByUserId(userId);
    if (existingPending) {
      throw new AppError(
        409,
        ERROR_CODES.VERIFICATION_REQUEST_ALREADY_PENDING,
        'An alumni transition request is already pending Admin review'
      );
    }

    await this.repo.updateProfile(userId, 'student', { personalEmail });
    await this.repo.upsertAlumniProfile({
      userId,
      batchYear: input.batchYear,
      graduationYear: input.graduationYear,
      currentPosition: null,
      organization: null,
      industry: null,
      careerPath: null,
      higherStudies: null,
      preferredContact: 'in_platform',
      linkedinUrl: null,
    });

    const reqRecord = await this.verificationRequests.create({
      userId,
      requestType: 'student_to_alumni',
      submittedAt: this.nowProvider(),
    });

    await this.auditLogger.log({
      actorId: userId,
      actorRole: account.role,
      action: 'ALUMNI_TRANSITION_REQUESTED',
      entityType: 'verification_request',
      entityId: String(reqRecord.requestId),
      outcome: 'success',
      details: { batchYear: input.batchYear, graduationYear: input.graduationYear },
      ipAddress: meta.ipAddress ?? null,
      requestId: meta.requestId ?? null,
    });

    return { requestId: reqRecord.requestId };
  }
}
