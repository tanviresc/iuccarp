import { and, desc, eq } from 'drizzle-orm';
import type {
  NotificationChannel,
  NotificationDeliveryStatus,
  NotificationDto,
  SupportedLanguage,
} from '@iuccarp/shared';
import { schema, type AppDatabase } from '../data-access-layer/index.js';

export interface CreateNotificationInput {
  userId: number;
  eventType: string;
  channel: NotificationChannel;
  language: SupportedLanguage;
  title: string;
  body: string;
  deliveryStatus: NotificationDeliveryStatus;
  createdAt: Date;
}

export interface NotificationRepository {
  insert(input: CreateNotificationInput): Promise<NotificationDto>;
  listForUser(userId: number, limit?: number): Promise<NotificationDto[]>;
  markRead(notificationId: number, userId: number, readAt: Date): Promise<NotificationDto | null>;
}

function toDto(row: typeof schema.notification.$inferSelect): NotificationDto {
  return {
    notificationId: row.notificationId,
    userId: row.userId,
    eventType: row.eventType,
    channel: row.channel,
    language: row.language,
    title: row.title,
    body: row.body,
    deliveryStatus: row.deliveryStatus,
    createdAt: row.createdAt.toISOString(),
    readAt: row.readAt ? row.readAt.toISOString() : null,
  };
}

export class DrizzleNotificationRepository implements NotificationRepository {
  constructor(private readonly db: AppDatabase) {}

  async insert(input: CreateNotificationInput): Promise<NotificationDto> {
    const [result] = await this.db.insert(schema.notification).values({
      userId: input.userId,
      eventType: input.eventType,
      channel: input.channel,
      language: input.language,
      title: input.title,
      body: input.body,
      deliveryStatus: input.deliveryStatus,
      createdAt: input.createdAt,
      readAt: null,
    });

    const [created] = await this.db
      .select()
      .from(schema.notification)
      .where(eq(schema.notification.notificationId, result.insertId))
      .limit(1);

    if (!created) throw new Error('Failed to load inserted notification');
    return toDto(created);
  }

  async listForUser(userId: number, limit = 25): Promise<NotificationDto[]> {
    const rows = await this.db
      .select()
      .from(schema.notification)
      .where(eq(schema.notification.userId, userId))
      .orderBy(desc(schema.notification.notificationId))
      .limit(limit);
    return rows.map(toDto);
  }

  async markRead(notificationId: number, userId: number, readAt: Date): Promise<NotificationDto | null> {
    await this.db
      .update(schema.notification)
      .set({ readAt })
      .where(
        and(eq(schema.notification.notificationId, notificationId), eq(schema.notification.userId, userId))
      );

    const [updated] = await this.db
      .select()
      .from(schema.notification)
      .where(
        and(eq(schema.notification.notificationId, notificationId), eq(schema.notification.userId, userId))
      )
      .limit(1);

    return updated ? toDto(updated) : null;
  }
}

export class InMemoryNotificationRepository implements NotificationRepository {
  private readonly items: NotificationDto[] = [];
  private nextId = 1;

  async insert(input: CreateNotificationInput): Promise<NotificationDto> {
    const item: NotificationDto = {
      notificationId: this.nextId++,
      userId: input.userId,
      eventType: input.eventType,
      channel: input.channel,
      language: input.language,
      title: input.title,
      body: input.body,
      deliveryStatus: input.deliveryStatus,
      createdAt: input.createdAt.toISOString(),
      readAt: null,
    };
    this.items.push(item);
    return { ...item };
  }

  async listForUser(userId: number, limit = 25): Promise<NotificationDto[]> {
    return this.items
      .filter((i) => i.userId === userId)
      .sort((a, b) => b.notificationId - a.notificationId)
      .slice(0, limit)
      .map((i) => ({ ...i }));
  }

  async markRead(notificationId: number, userId: number, readAt: Date): Promise<NotificationDto | null> {
    const found = this.items.find((i) => i.notificationId === notificationId && i.userId === userId);
    if (!found) return null;
    if (!found.readAt) {
      found.readAt = readAt.toISOString();
    }
    return { ...found };
  }
}
