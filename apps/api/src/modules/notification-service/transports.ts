import type { SupportedLanguage } from '@iuccarp/shared';

export interface EmailMessage {
  to: string;
  subject: string;
  body: string;
  language: SupportedLanguage;
}

export interface SmsMessage {
  toMasked: string;
  body: string;
  language: SupportedLanguage;
}

export interface EmailSender {
  send(message: EmailMessage): Promise<void>;
}

export interface SmsSender {
  send(message: SmsMessage): Promise<void>;
}

export class ConsoleEmailSender implements EmailSender {
  constructor(private readonly sink: (line: string) => void = (line) => console.log(line)) {}

  async send(message: EmailMessage): Promise<void> {
    this.sink(
      JSON.stringify({
        transport: 'email_console_stub',
        to: message.to,
        language: message.language,
        subject: message.subject,
        body: message.body,
      })
    );
  }
}

export class ConsoleSmsSender implements SmsSender {
  constructor(private readonly sink: (line: string) => void = (line) => console.log(line)) {}

  async send(message: SmsMessage): Promise<void> {
    this.sink(
      JSON.stringify({
        transport: 'sms_console_stub',
        to: message.toMasked,
        language: message.language,
        body: message.body,
      })
    );
  }
}
