export const SYSTEM_CONFIG_KEYS = {
  AUTH_MAX_FAILED_ATTEMPTS: 'auth.max_failed_attempts',
  AUTH_LOCKOUT_DURATION_MINUTES: 'auth.lockout_duration_minutes',
  AUTH_SESSION_INACTIVITY_MINUTES: 'auth.session_inactivity_minutes',
  AUTH_SESSION_WARNING_BEFORE_MINUTES: 'auth.session_warning_before_minutes',
  UPLOADS_MAX_MILESTONE_MB: 'uploads.max_milestone_mb',
  UPLOADS_FAILED_RETRY_GRACE_MINUTES: 'uploads.failed_retry_grace_minutes',
  AUDIT_RETENTION_YEARS: 'audit.retention_years',
  SECURITY_OTP_TTL_SECONDS: 'security.otp_ttl_seconds',
  CAPSTONE_PROPOSAL_DEADLINE_AT: 'capstone.proposal_deadline_at',
} as const;

export type SystemConfigKey = (typeof SYSTEM_CONFIG_KEYS)[keyof typeof SYSTEM_CONFIG_KEYS];

export const DEFAULT_SYSTEM_CONFIG: Record<SystemConfigKey, string> = {
  'auth.max_failed_attempts': '5',
  'auth.lockout_duration_minutes': '15',
  'auth.session_inactivity_minutes': '30',
  'auth.session_warning_before_minutes': '2',
  'uploads.max_milestone_mb': '25',
  'uploads.failed_retry_grace_minutes': '15',
  'audit.retention_years': '3',
  'security.otp_ttl_seconds': '60',
  'capstone.proposal_deadline_at': '2027-06-30T23:59:59.000Z',
};
