export const USER_ROLES = [
  'student',
  'faculty',
  'alumni',
  'employer',
  'admin',
  'maintenance',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = [
  'pending_email',
  'pending_admin',
  'active',
  'locked',
  'rejected',
] as const;

export type UserStatus = (typeof USER_STATUSES)[number];

export const VERIFICATION_REQUEST_TYPES = [
  'faculty',
  'employer',
  'alumni_past_graduate',
  'student_to_alumni',
] as const;

export type VerificationRequestType = (typeof VERIFICATION_REQUEST_TYPES)[number];

export const VERIFICATION_REQUEST_STATUSES = ['pending', 'approved', 'rejected'] as const;

export type VerificationRequestStatus = (typeof VERIFICATION_REQUEST_STATUSES)[number];

export const CONFIRMATION_CHANNELS = ['email', 'sms'] as const;
export type ConfirmationChannel = (typeof CONFIRMATION_CHANNELS)[number];

export const CONFIRMATION_PURPOSES = ['signup', 'password_reset'] as const;
export type ConfirmationPurpose = (typeof CONFIRMATION_PURPOSES)[number];

export const AUDIT_OUTCOMES = ['success', 'failure', 'denied'] as const;
export type AuditOutcome = (typeof AUDIT_OUTCOMES)[number];

export const ERROR_SEVERITIES = ['info', 'warning', 'error', 'critical'] as const;
export type ErrorSeverity = (typeof ERROR_SEVERITIES)[number];

export const NOTIFICATION_CHANNELS = ['in_app', 'email', 'sms'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const NOTIFICATION_DELIVERY_STATUSES = ['queued', 'sent', 'failed'] as const;
export type NotificationDeliveryStatus = (typeof NOTIFICATION_DELIVERY_STATUSES)[number];

export const SUPPORTED_LANGUAGES = ['en', 'bn'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];
