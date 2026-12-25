import { Module, type DynamicModule } from '@nestjs/common';
import { IdentityModule } from '../identity/index.js';
import type { WorkerEnv } from '../shared/config/env.js';
import { EmailSender } from './email-sender.js';
import { PasswordResetEmailTask } from './password-reset-email.task.js';
import { SmtpEmailSender } from './smtp-email-sender.js';

/** The e-mails and the tasks that send them. Only the worker has it. */
@Module({})
export class NotificationsModule {
  static forRoot(env: WorkerEnv): DynamicModule {
    return {
      module: NotificationsModule,
      imports: [IdentityModule],
      providers: [
        { provide: EmailSender, useFactory: () => new SmtpEmailSender(env) },
        PasswordResetEmailTask,
      ],
      exports: [PasswordResetEmailTask],
    };
  }
}
