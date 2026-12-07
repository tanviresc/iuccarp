import type { NotificationChannel, NotificationDto, SupportedLanguage } from '@iuccarp/shared';
import type { NotificationRepository } from './notification.repository.js';
import { renderNotificationTemplate, type NotificationEventType } from './templates.js';
import type { EmailSender, SmsSender } from './transports.js';

export class NotificationService {
  constructor(
    private readonly repo: NotificationRepository,
    private readonly emailSender: EmailSender,
    private readonly smsSender: SmsSender,
    private readonly nowProvider: () => Date = () => new Date()
  ) {}

  async send(input: {
    userId: number;
    email?: string;
    mobileMasked?: string;
    eventType: NotificationEventType;
    channels: NotificationChannel[];
    language: SupportedLanguage;
    vars?: Record<string, string>;
  }): Promise<NotificationDto[]> {
    const rendered = renderNotificationTemplate(input.eventType, input.language, input.vars);
    const createdAt = this.nowProvider();
    const results: NotificationDto[] = [];

    for (const channel of input.channels) {
      let status: 'sent' | 'failed' = 'sent';
      try {
        if (channel === 'email') {
          await this.emailSender.send({
            to: input.email ?? `user-${input.userId}@example.invalid`,
            subject: rendered.title,
            body: rendered.body,
            language: input.language,
          });
        } else if (channel === 'sms') {
          await this.smsSender.send({
            toMasked: input.mobileMasked ?? '***',
            body: `${rendered.title}: ${rendered.body}`,
            language: input.language,
          });
        }
      } catch {
        status = 'failed';
      }

      const saved = await this.repo.insert({
        userId: input.userId,
        eventType: input.eventType,
        channel,
        language: input.language,
        title: rendered.title,
        body: rendered.body,
        deliveryStatus: status,
        createdAt,
      });
      results.push(saved);
    }

    return results;
  }

  listForUser(userId: number, limit = 25): Promise<NotificationDto[]> {
    return this.repo.listForUser(userId, limit);
  }

  markRead(notificationId: number, userId: number): Promise<NotificationDto | null> {
    return this.repo.markRead(notificationId, userId, this.nowProvider());
  }
}
