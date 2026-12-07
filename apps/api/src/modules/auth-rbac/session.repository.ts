import { and, eq, isNull } from 'drizzle-orm';
import { schema, type AppDatabase } from '../data-access-layer/index.js';

export interface SessionRecord {
  sessionId: string;
  userId: number;
  tokenHash: string;
  ipAddress: string | null;
  userAgent: string | null;
  lastActivityAt: Date;
  expiresAt: Date;
  absoluteExpiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface SessionRepository {
  create(session: SessionRecord): Promise<void>;
  findByTokenHash(tokenHash: string): Promise<SessionRecord | null>;
  updateActivity(sessionId: string, lastActivityAt: Date, expiresAt: Date): Promise<void>;
  revoke(sessionId: string, revokedAt: Date): Promise<void>;
  revokeAllForUser(userId: number, revokedAt: Date): Promise<void>;
}

export class DrizzleSessionRepository implements SessionRepository {
  constructor(private readonly db: AppDatabase) {}

  async create(session: SessionRecord): Promise<void> {
    await this.db.insert(schema.userSessions).values(session);
  }

  async findByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    const rows = await this.db
      .select()
      .from(schema.userSessions)
      .where(eq(schema.userSessions.tokenHash, tokenHash))
      .limit(1);
    return rows[0] ?? null;
  }

  async updateActivity(sessionId: string, lastActivityAt: Date, expiresAt: Date): Promise<void> {
    await this.db
      .update(schema.userSessions)
      .set({ lastActivityAt, expiresAt })
      .where(eq(schema.userSessions.sessionId, sessionId));
  }

  async revoke(sessionId: string, revokedAt: Date): Promise<void> {
    await this.db
      .update(schema.userSessions)
      .set({ revokedAt })
      .where(eq(schema.userSessions.sessionId, sessionId));
  }

  async revokeAllForUser(userId: number, revokedAt: Date): Promise<void> {
    await this.db
      .update(schema.userSessions)
      .set({ revokedAt })
      .where(and(eq(schema.userSessions.userId, userId), isNull(schema.userSessions.revokedAt)));
  }
}

export class InMemorySessionRepository implements SessionRepository {
  private readonly byId = new Map<string, SessionRecord>();

  async create(session: SessionRecord): Promise<void> {
    this.byId.set(session.sessionId, { ...session });
  }

  async findByTokenHash(tokenHash: string): Promise<SessionRecord | null> {
    for (const s of this.byId.values()) {
      if (s.tokenHash === tokenHash) {
        return { ...s };
      }
    }
    return null;
  }

  async updateActivity(sessionId: string, lastActivityAt: Date, expiresAt: Date): Promise<void> {
    const s = this.byId.get(sessionId);
    if (!s) return;
    s.lastActivityAt = lastActivityAt;
    s.expiresAt = expiresAt;
  }

  async revoke(sessionId: string, revokedAt: Date): Promise<void> {
    const s = this.byId.get(sessionId);
    if (!s) return;
    s.revokedAt = revokedAt;
  }

  async revokeAllForUser(userId: number, revokedAt: Date): Promise<void> {
    for (const s of this.byId.values()) {
      if (s.userId === userId && !s.revokedAt) {
        s.revokedAt = revokedAt;
      }
    }
  }
}
