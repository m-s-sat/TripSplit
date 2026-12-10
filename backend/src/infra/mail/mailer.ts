import { EmailUnavailableError } from '../../core/errors';

export interface MailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

export class ConsoleMailer implements Mailer {
  async send(message: MailMessage): Promise<void> {
    console.log(`[mail] to ${message.to}\n[mail] subject ${message.subject}\n${message.text}\n`);
  }
}

export class MemoryMailer implements Mailer {
  readonly outbox: MailMessage[] = [];

  async send(message: MailMessage): Promise<void> {
    this.outbox.push(message);
  }

  latest(to: string): MailMessage | null {
    for (let index = this.outbox.length - 1; index >= 0; index--) {
      const message = this.outbox[index];
      if (message.to === to) return message;
    }
    return null;
  }
}

export class UnconfiguredMailer implements Mailer {
  async send(_message: MailMessage): Promise<void> {
    throw new EmailUnavailableError();
  }
}
