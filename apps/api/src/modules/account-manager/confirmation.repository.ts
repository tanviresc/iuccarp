import { and, desc, eq, isNull } from 'drizzle-orm';
import type { ConfirmationChannel, ConfirmationPurpose } from '@iuccarp/shared';
import { schema, type AppDatabase } from '../data-access-layer/index.js';

export interface EmailConfirmationRecord {
  confirmationId: number;
  userId: number;
  channel: ConfirmationChannel;
  purpose: ConfirmationPurpose;
  codeHash: string;
  expiresAt: Date;
  usedAt: Date | null;
}

export interface EmailConfirmationRepository {
  create(input: Omit<EmailConfirmationRecord, 'confirmationId' | 'usedAt'>): Promise<EmailConfirmationRecord>;
  findLatestMatch(
    userId: number,
    channel: ConfirmationChannel,
    purpose: ConfirmationPurpose,
    codeHash: string
  ): Promise<EmailConfirmationRecord | null>;
  markUsed(confirmationId: number, usedAt: Date): Promise<void>;
  invalidateUnused(
    userId: number,
    channel: ConfirmationChannel,
    purpose: ConfirmationPurpose,
    usedAt: Date
  ): Promise<void>;
}

export class DrizzleEmailConfirmationRepository implements EmailConfirmationRepository {
  constructor(private readonly db: AppDatabase) {}

  async create(
    input: Omit<EmailConfirmationRecord, 'confirmationId' | 'usedAt'>
  ): Promise<EmailConfirmationRecord> {
    const [result] = await this.db.insert(schema.emailConfirmation).values({
      userId: input.userId,
      channel: input.channel,
      purpose: input.purpose,
      codeHash: input.codeHash,
      expiresAt: input.expiresAt,
      usedAt: null,
    });
    const [created] = await this.db
      .select()
      .from(schema.emailConfirmation)
      .where(eq(schema.emailConfirmation.confirmationId, result.insertId))
      .limit(1);
    if (!created) throw new Error('Failed to load created email_confirmation');
    return created;
  }

  async findLatestMatch(
    userId: number,
    channel: ConfirmationChannel,
    purpose: ConfirmationPurpose,
    codeHash: string
  ): Promise<EmailConfirmationRecord | null> {
    const rows = await this.db
      .select()
      .from(schema.emailConfirmation)
      .where(
        and(
          eq(schema.emailConfirmation.userId, userId),
          eq(schema.emailConfirmation.channel, channel),
          eq(schema.emailConfirmation.purpose, purpose),
          eq(schema.emailConfirmation.codeHash, codeHash),
          isNull(schema.emailConfirmation.usedAt)
        )
      )
      .orderBy(desc(schema.emailConfirmation.confirmationId))
      .limit(1);
    return rows[0] ?? null;
  }

  async markUsed(confirmationId: number, usedAt: Date): Promise<void> {
    await this.db
      .update(schema.emailConfirmation)
      .set({ usedAt })
      .where(eq(schema.emailConfirmation.confirmationId, confirmationId));
  }

  async invalidateUnused(
    userId: number,
    channel: ConfirmationChannel,
    purpose: ConfirmationPurpose,
    usedAt: Date
  ): Promise<void> {
    await this.db
      .update(schema.emailConfirmation)
      .set({ usedAt })
      .where(
        and(
          eq(schema.emailConfirmation.userId, userId),
          eq(schema.emailConfirmation.channel, channel),
          eq(schema.emailConfirmation.purpose, purpose),
          isNull(schema.emailConfirmation.usedAt)
        )
      );
  }
}

export class InMemoryEmailConfirmationRepository implements EmailConfirmationRepository {
  private readonly items: EmailConfirmationRecord[] = [];
  private nextId = 1;

  async create(
    input: Omit<EmailConfirmationRecord, 'confirmationId' | 'usedAt'>
  ): Promise<EmailConfirmationRecord> {
    const row: EmailConfirmationRecord = {
      confirmationId: this.nextId++,
      ...input,
      usedAt: null,
    };
    this.items.push(row);
    return { ...row };
  }

  async findLatestMatch(
    userId: number,
    channel: ConfirmationChannel,
    purpose: ConfirmationPurpose,
    codeHash: string
  ): Promise<EmailConfirmationRecord | null> {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i]!;
      if (
        item.userId === userId &&
        item.channel === channel &&
        item.purpose === purpose &&
        item.codeHash === codeHash &&
        item.usedAt === null
      ) {
        return { ...item };
      }
    }
    return null;
  }

  async markUsed(confirmationId: number, usedAt: Date): Promise<void> {
    const found = this.items.find((i) => i.confirmationId === confirmationId);
    if (found) found.usedAt = usedAt;
  }

  async invalidateUnused(
    userId: number,
    channel: ConfirmationChannel,
    purpose: ConfirmationPurpose,
    usedAt: Date
  ): Promise<void> {
    for (const item of this.items) {
      if (
        item.userId === userId &&
        item.channel === channel &&
        item.purpose === purpose &&
        item.usedAt === null
      ) {
        item.usedAt = usedAt;
      }
    }
  }
}
