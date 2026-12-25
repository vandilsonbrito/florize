import { createTransport, type Transporter } from 'nodemailer';
import type { WorkerEnv } from '../shared/config/env.js';
import { EmailSender, type Email } from './email-sender.js';

// Much less than the lock of a task, so that no other worker sends the same e-mail meanwhile.
const SEND_TIMEOUT_MS = 8_000;

export class SmtpEmailSender extends EmailSender {
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor({ SMTP_URL, EMAIL_FROM }: Pick<WorkerEnv, 'SMTP_URL' | 'EMAIL_FROM'>) {
    super();
    this.transporter = createTransport(SMTP_URL);
    this.from = EMAIL_FROM;
  }

  async send({ to, subject, text }: Email): Promise<void> {
    const signal = AbortSignal.timeout(SEND_TIMEOUT_MS);
    await this.transporter.sendMail({ from: this.from, to, subject, text, signal });
  }
}
