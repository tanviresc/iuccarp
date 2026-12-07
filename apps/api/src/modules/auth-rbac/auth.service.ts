import crypto from 'node:crypto';
import {
  ERROR_CODES,
  SYSTEM_CONFIG_KEYS,
  type AuthMeResponseDto,
  type SessionInfoDto,
} from '@iuccarp/shared';
import { AppError } from '../../http/errors.js';
import { AccountService, toSafeAuthUser, type AccountRecord } from '../account-manager/index.js';
import type { AuditLogger, SystemConfigService } from '../audit-logging/index.js';
import { generateOpaqueToken, sha256Hex } from '../data-access-layer/index.js';
import { verifyPassword } from './password.js';
import type { SessionRecord, SessionRepository } from './session.repository.js';

const ABSOLUTE_SESSION_HOURS = 24;
const ACTIVITY_SLIDE_THROTTLE_MS = 60_000;

export interface AuthenticatedContext {
  user: AccountRecord;
  session: SessionRecord;
  warningBeforeSeconds: number;
}

export class AuthService {
  constructor(
    private readonly accounts: AccountService,
    private readonly sessions: SessionRepository,
    private readonly auditLogger: AuditLogger,
    private readonly configService: SystemConfigService,
    private readonly nowProvider: () => Date = () => new Date()
  ) {}

  private async getSessionTimings(): Promise<{
    inactivityMs: number;
    warningBeforeSeconds: number;
  }> {
    const inactivityMins = await this.configService.getNumber(
      SYSTEM_CONFIG_KEYS.AUTH_SESSION_INACTIVITY_MINUTES
    );
    const warningMins = await this.configService.getNumber(
      SYSTEM_CONFIG_KEYS.AUTH_SESSION_WARNING_BEFORE_MINUTES
    );
    return {
      inactivityMs: Math.max(1, inactivityMins) * 60_000,
      warningBeforeSeconds: Math.max(10, warningMins * 60),
    };
  }

  toSessionInfoDto(session: SessionRecord, warningBeforeSeconds: number): SessionInfoDto {
    return {
      sessionId: session.sessionId,
      lastActivityAt: session.lastActivityAt.toISOString(),
      expiresAt: session.expiresAt.toISOString(),
      absoluteExpiresAt: session.absoluteExpiresAt.toISOString(),
      warningBeforeSeconds,
      serverTime: this.nowProvider().toISOString(),
    };
  }

  async login(input: {
    email: string;
    password: string;
    ipAddress?: string | null;
    userAgent?: string | null;
    requestId?: string | null;
  }): Promise<{ rawToken: string; me: AuthMeResponseDto }> {
    const now = this.nowProvider();
    const account = await this.accounts.findByEmail(input.email);

    if (!account) {
      await this.auditLogger.log({
        actorId: null,
        actorRole: null,
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'user',
        entityId: null,
        outcome: 'failure',
        details: { email: input.email.trim().toLowerCase(), reason: 'USER_NOT_FOUND' },
        ipAddress: input.ipAddress ?? null,
        requestId: input.requestId ?? null,
      });
      throw new AppError(401, ERROR_CODES.AUTH_INVALID_CREDENTIALS, 'Invalid email or password');
    }

    if (account.status === 'pending_email') {
      await this.auditLogger.log({
        actorId: account.userId,
        actorRole: account.role,
        action: 'AUTH_LOGIN_BLOCKED_PENDING_EMAIL',
        entityType: 'user',
        entityId: String(account.userId),
        outcome: 'denied',
        ipAddress: input.ipAddress ?? null,
        requestId: input.requestId ?? null,
      });
      throw new AppError(
        403,
        ERROR_CODES.AUTH_ACCOUNT_PENDING_EMAIL,
        'Please confirm your email address before logging in'
      );
    }

    if (account.status === 'rejected') {
      await this.auditLogger.log({
        actorId: account.userId,
        actorRole: account.role,
        action: 'AUTH_LOGIN_BLOCKED_REJECTED',
        entityType: 'user',
        entityId: String(account.userId),
        outcome: 'denied',
        ipAddress: input.ipAddress ?? null,
        requestId: input.requestId ?? null,
      });
      throw new AppError(403, ERROR_CODES.AUTH_ACCOUNT_REJECTED, 'This account registration was rejected');
    }

    if (account.lockedUntil && account.lockedUntil.getTime() > now.getTime()) {
      await this.auditLogger.log({
        actorId: account.userId,
        actorRole: account.role,
        action: 'AUTH_LOGIN_LOCKED',
        entityType: 'user',
        entityId: String(account.userId),
        outcome: 'denied',
        details: { lockedUntil: account.lockedUntil.toISOString() },
        ipAddress: input.ipAddress ?? null,
        requestId: input.requestId ?? null,
      });
      throw new AppError(403, ERROR_CODES.AUTH_ACCOUNT_LOCKED, 'Account is temporarily locked due to failed logins', {
        lockedUntil: account.lockedUntil.toISOString(),
      });
    }

    const passwordValid = await verifyPassword(account.passwordHash, input.password);
    if (!passwordValid) {
      const maxAttempts = await this.configService.getNumber(SYSTEM_CONFIG_KEYS.AUTH_MAX_FAILED_ATTEMPTS);
      const lockoutMins = await this.configService.getNumber(
        SYSTEM_CONFIG_KEYS.AUTH_LOCKOUT_DURATION_MINUTES
      );

      const nextFailed = account.failedLoginCount + 1;
      if (nextFailed >= maxAttempts) {
        const lockedUntil = new Date(now.getTime() + lockoutMins * 60_000);
        const nextStatus = account.status === 'pending_admin' ? 'pending_admin' : 'locked';
        await this.accounts.recordLoginFailure(account.userId, nextFailed, nextStatus, lockedUntil);
        await this.auditLogger.log({
          actorId: account.userId,
          actorRole: account.role,
          action: 'AUTH_ACCOUNT_LOCKED',
          entityType: 'user',
          entityId: String(account.userId),
          outcome: 'denied',
          details: { failedLoginCount: nextFailed, lockedUntil: lockedUntil.toISOString() },
          ipAddress: input.ipAddress ?? null,
          requestId: input.requestId ?? null,
        });
        throw new AppError(
          403,
          ERROR_CODES.AUTH_ACCOUNT_LOCKED,
          'Account locked after too many failed login attempts',
          { lockedUntil: lockedUntil.toISOString() }
        );
      }

      const preservedStatus = account.status === 'locked' ? 'active' : account.status;
      await this.accounts.recordLoginFailure(account.userId, nextFailed, preservedStatus, null);
      await this.auditLogger.log({
        actorId: account.userId,
        actorRole: account.role,
        action: 'AUTH_LOGIN_FAILED',
        entityType: 'user',
        entityId: String(account.userId),
        outcome: 'failure',
        details: { failedLoginCount: nextFailed },
        ipAddress: input.ipAddress ?? null,
        requestId: input.requestId ?? null,
      });
      throw new AppError(401, ERROR_CODES.AUTH_INVALID_CREDENTIALS, 'Invalid email or password');
    }

    const restoredStatus = account.status === 'locked' ? 'active' : undefined;
    if (account.failedLoginCount > 0 || account.lockedUntil || restoredStatus) {
      await this.accounts.resetLoginFailures(account.userId, restoredStatus);
    }

    const freshUser = (await this.accounts.findById(account.userId)) ?? account;
    const { inactivityMs, warningBeforeSeconds } = await this.getSessionTimings();

    const rawToken = generateOpaqueToken(32);
    const session: SessionRecord = {
      sessionId: crypto.randomUUID(),
      userId: freshUser.userId,
      tokenHash: sha256Hex(rawToken),
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ? input.userAgent.slice(0, 512) : null,
      lastActivityAt: now,
      expiresAt: new Date(now.getTime() + inactivityMs),
      absoluteExpiresAt: new Date(now.getTime() + ABSOLUTE_SESSION_HOURS * 60 * 60_000),
      revokedAt: null,
      createdAt: now,
    };

    await this.sessions.create(session);

    await this.auditLogger.log({
      actorId: freshUser.userId,
      actorRole: freshUser.role,
      action: 'AUTH_LOGIN_SUCCESS',
      entityType: 'user_sessions',
      entityId: session.sessionId,
      outcome: 'success',
      details: { accountStatus: freshUser.status },
      ipAddress: input.ipAddress ?? null,
      requestId: input.requestId ?? null,
    });

    return {
      rawToken,
      me: {
        user: toSafeAuthUser(freshUser),
        session: this.toSessionInfoDto(session, warningBeforeSeconds),
      },
    };
  }

  async resolveSession(rawToken: string): Promise<AuthenticatedContext | null> {
    const now = this.nowProvider();
    const tokenHash = sha256Hex(rawToken);
    const session = await this.sessions.findByTokenHash(tokenHash);
    if (!session) return null;
    if (session.revokedAt) return null;
    if (session.expiresAt.getTime() <= now.getTime()) return null;
    if (session.absoluteExpiresAt.getTime() <= now.getTime()) return null;

    const user = await this.accounts.findById(session.userId);
    if (!user) return null;
    if (user.status === 'rejected' || user.status === 'pending_email') return null;
    if (user.lockedUntil && user.lockedUntil.getTime() > now.getTime()) return null;

    const { inactivityMs, warningBeforeSeconds } = await this.getSessionTimings();
    if (now.getTime() - session.lastActivityAt.getTime() >= ACTIVITY_SLIDE_THROTTLE_MS) {
      const nextExpiresAt = new Date(
        Math.min(now.getTime() + inactivityMs, session.absoluteExpiresAt.getTime())
      );
      await this.sessions.updateActivity(session.sessionId, now, nextExpiresAt);
      session.lastActivityAt = now;
      session.expiresAt = nextExpiresAt;
    }

    return { user, session, warningBeforeSeconds };
  }

  async keepAlive(ctx: AuthenticatedContext): Promise<SessionInfoDto> {
    const now = this.nowProvider();
    const { inactivityMs, warningBeforeSeconds } = await this.getSessionTimings();
    const nextExpiresAt = new Date(
      Math.min(now.getTime() + inactivityMs, ctx.session.absoluteExpiresAt.getTime())
    );
    await this.sessions.updateActivity(ctx.session.sessionId, now, nextExpiresAt);
    ctx.session.lastActivityAt = now;
    ctx.session.expiresAt = nextExpiresAt;
    return this.toSessionInfoDto(ctx.session, warningBeforeSeconds);
  }

  async logout(
    ctx: AuthenticatedContext,
    meta: { ipAddress?: string | null; requestId?: string | null }
  ): Promise<void> {
    await this.sessions.revoke(ctx.session.sessionId, this.nowProvider());
    await this.auditLogger.log({
      actorId: ctx.user.userId,
      actorRole: ctx.user.role,
      action: 'AUTH_LOGOUT',
      entityType: 'user_sessions',
      entityId: ctx.session.sessionId,
      outcome: 'success',
      ipAddress: meta.ipAddress ?? null,
      requestId: meta.requestId ?? null,
    });
  }
}
