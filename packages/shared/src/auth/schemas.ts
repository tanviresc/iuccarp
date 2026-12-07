import { z } from 'zod';
import { UNIVERSITY_ID_REGEX } from './email-rules.js';
import {
  SUPPORTED_LANGUAGES,
  VERIFICATION_REQUEST_STATUSES,
  VERIFICATION_REQUEST_TYPES,
  type AuditOutcome,
  type ErrorSeverity,
  type NotificationChannel,
  type NotificationDeliveryStatus,
  type SupportedLanguage,
  type UserRole,
  type UserStatus,
  type VerificationRequestStatus,
  type VerificationRequestType,
} from './roles.js';

export const loginSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(128),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const updateLanguageSchema = z.object({
  preferredLanguage: z.enum(SUPPORTED_LANGUAGES),
});

export type UpdateLanguageInput = z.infer<typeof updateLanguageSchema>;

export const updateConfigSchema = z.object({
  configValue: z.string().trim().min(1).max(2000),
});

export type UpdateConfigInput = z.infer<typeof updateConfigSchema>;

const commonSignupFields = {
  fullName: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(128),
  mobile: z.string().trim().min(7).max(25).optional(),
  preferredLanguage: z.enum(SUPPORTED_LANGUAGES).default('en'),
};

export const studentSignupSchema = z.object({
  role: z.literal('student'),
  ...commonSignupFields,
  departmentId: z.coerce.number().int().positive(),
  admissionTerm: z.string().trim().min(2).max(20),
  expectedGraduationYear: z.coerce.number().int().min(2020).max(2040).optional(),
  personalEmail: z.string().trim().email().max(255).optional().or(z.literal('')),
});

export const facultySignupSchema = z.object({
  role: z.literal('faculty'),
  ...commonSignupFields,
  departmentId: z.coerce.number().int().positive(),
  designation: z.string().trim().min(2).max(100),
  isResearcher: z.boolean().default(false),
});

export const employerSignupSchema = z.object({
  role: z.literal('employer'),
  ...commonSignupFields,
  organizationName: z.string().trim().min(2).max(150),
  industry: z.string().trim().max(100).optional(),
  website: z.string().trim().url().max(255).optional().or(z.literal('')),
  officialEmail: z.string().trim().email().max(255).optional().or(z.literal('')),
  allowsDirectOutreach: z.boolean().default(false),
  recruitmentEmail: z.string().trim().email().max(255).optional().or(z.literal('')),
});

export const alumniSignupSchema = z.object({
  role: z.literal('alumni'),
  ...commonSignupFields,
  universityId: z.string().trim().regex(UNIVERSITY_ID_REGEX, 'Format: YYYY-S-DD-NNN'),
  batchYear: z.coerce.number().int().min(1990).max(2040),
  graduationYear: z.coerce.number().int().min(1995).max(2040),
});

export const signupSchema = z.discriminatedUnion('role', [
  studentSignupSchema,
  facultySignupSchema,
  employerSignupSchema,
  alumniSignupSchema,
]);

export type SignupInput = z.infer<typeof signupSchema>;

export const confirmEmailSchema = z.object({
  email: z.string().trim().email().max(255),
  code: z.string().trim().regex(/^\d{6}$/, 'Confirmation code must be 6 digits'),
});

export type ConfirmEmailInput = z.infer<typeof confirmEmailSchema>;

export const resendConfirmationSchema = z.object({
  email: z.string().trim().email().max(255),
});

export type ResendConfirmationInput = z.infer<typeof resendConfirmationSchema>;

export const passwordRecoveryRequestSchema = z.object({
  email: z.string().trim().email().max(255),
  channel: z.enum(['email', 'sms']),
});

export type PasswordRecoveryRequestInput = z.infer<typeof passwordRecoveryRequestSchema>;

export const passwordRecoveryConfirmSchema = z.object({
  email: z.string().trim().email().max(255),
  channel: z.enum(['email', 'sms']),
  code: z.string().trim().regex(/^\d{6}$/, 'Code must be 6 digits'),
  newPassword: z.string().min(8).max(128),
});

export type PasswordRecoveryConfirmInput = z.infer<typeof passwordRecoveryConfirmSchema>;

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(150).optional(),
  personalEmail: z.string().trim().email().max(255).nullable().optional(),
  mobile: z.string().trim().min(7).max(25).nullable().optional(),
  preferredLanguage: z.enum(SUPPORTED_LANGUAGES).optional(),
  // Role-specific editable fields
  expectedGraduationYear: z.coerce.number().int().min(2020).max(2040).nullable().optional(),
  designation: z.string().trim().min(2).max(100).optional(),
  organizationName: z.string().trim().min(2).max(150).optional(),
  industry: z.string().trim().max(100).nullable().optional(),
  website: z.string().trim().url().max(255).nullable().optional().or(z.literal('')),
  allowsDirectOutreach: z.boolean().optional(),
  recruitmentEmail: z.string().trim().email().max(255).nullable().optional().or(z.literal('')),
  currentPosition: z.string().trim().max(150).nullable().optional(),
  organization: z.string().trim().max(150).nullable().optional(),
  careerPath: z.string().trim().max(2000).nullable().optional(),
  higherStudies: z.string().trim().max(2000).nullable().optional(),
  linkedinUrl: z.string().trim().url().max(255).nullable().optional().or(z.literal('')),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
});

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const requestAlumniTransitionSchema = z.object({
  personalEmail: z.string().trim().email().max(255),
  batchYear: z.coerce.number().int().min(1990).max(2040),
  graduationYear: z.coerce.number().int().min(1995).max(2040),
});

export type RequestAlumniTransitionInput = z.infer<typeof requestAlumniTransitionSchema>;

export const verificationDecisionSchema = z
  .object({
    decision: z.enum(['approved', 'rejected']),
    decisionReason: z.string().trim().max(1000).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.decision === 'rejected' && (!val.decisionReason || val.decisionReason.trim().length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['decisionReason'],
        message: 'A rejection reason (at least 3 characters) is required',
      });
    }
  });

export type VerificationDecisionInput = z.infer<typeof verificationDecisionSchema>;

export interface AuthUserDto {
  userId: number;
  email: string;
  role: UserRole;
  fullName: string;
  universityId: string | null;
  preferredLanguage: SupportedLanguage;
  status: UserStatus;
  isResearcher: boolean;
}

export interface SessionInfoDto {
  sessionId: string;
  lastActivityAt: string;
  expiresAt: string;
  absoluteExpiresAt: string;
  warningBeforeSeconds: number;
  serverTime: string;
}

export interface AuthMeResponseDto {
  user: AuthUserDto;
  session: SessionInfoDto;
}

export interface DepartmentDto {
  departmentId: number;
  name: string;
  code: string;
}

export interface UserProfileDto extends AuthUserDto {
  personalEmail: string | null;
  mobile: string | null;
  emailVerifiedAt: string | null;
  createdAt: string;
  studentProfile?: {
    departmentId: number;
    departmentName?: string;
    admissionTerm: string;
    expectedGraduationYear: number | null;
  };
  facultyProfile?: {
    departmentId: number;
    departmentName?: string;
    designation: string;
    isResearcher: boolean;
  };
  employerProfile?: {
    organizationName: string;
    industry: string | null;
    website: string | null;
    officialEmail: string;
    allowsDirectOutreach: boolean;
    recruitmentEmail: string | null;
  };
  alumniProfile?: {
    batchYear: number;
    graduationYear: number;
    currentPosition: string | null;
    organization: string | null;
    industry: string | null;
    careerPath: string | null;
    higherStudies: string | null;
    preferredContact: 'in_platform' | 'linkedin' | 'email';
    linkedinUrl: string | null;
  };
  pendingVerificationRequest?: {
    requestId: number;
    requestType: VerificationRequestType;
    status: VerificationRequestStatus;
    submittedAt: string;
  } | null;
}

export interface VerificationRequestItemDto {
  requestId: number;
  userId: number;
  requestType: VerificationRequestType;
  status: VerificationRequestStatus;
  submittedAt: string;
  reviewedBy: number | null;
  reviewedAt: string | null;
  decisionReason: string | null;
  applicant: {
    email: string;
    personalEmail: string | null;
    fullName: string;
    role: UserRole;
    universityId: string | null;
    accountStatus: UserStatus;
    departmentName?: string | null;
    designation?: string | null;
    isResearcher?: boolean | null;
    organizationName?: string | null;
    officialEmail?: string | null;
    batchYear?: number | null;
    graduationYear?: number | null;
  };
}

export const VERIFICATION_TYPE_ENUM = VERIFICATION_REQUEST_TYPES;
export const VERIFICATION_STATUS_ENUM = VERIFICATION_REQUEST_STATUSES;

export interface AuditLogDto {
  logId: number;
  actorId: number | null;
  actorRole: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  outcome: AuditOutcome;
  details: Record<string, unknown> | null;
  ipAddress: string | null;
  requestId: string | null;
  createdAt: string;
  retainUntil: string;
}

export interface ErrorLogDto {
  errorId: number;
  userId: number | null;
  occurredAt: string;
  severity: ErrorSeverity;
  module: string;
  message: string;
  stackTrace: string | null;
  route: string | null;
  requestId: string | null;
  context: Record<string, unknown> | null;
}

export interface SystemConfigDto {
  configKey: string;
  configValue: string;
  updatedBy: number | null;
  updatedAt: string;
}

export interface NotificationDto {
  notificationId: number;
  userId: number;
  eventType: string;
  channel: NotificationChannel;
  language: SupportedLanguage;
  title: string;
  body: string;
  deliveryStatus: NotificationDeliveryStatus;
  createdAt: string;
  readAt: string | null;
}
