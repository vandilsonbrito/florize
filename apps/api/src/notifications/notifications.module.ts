import { Module, type DynamicModule } from '@nestjs/common';
import { IdentityModule } from '../identity/index.js';
import { OrderEmailsModule } from '../orders/index.js';
import type { WorkerEnv } from '../shared/config/env.js';
import { TenantsModule } from '../tenants/index.js';
import { EmailSender } from './email-sender.js';
import { InvitationEmailTask } from './invitation-email.task.js';
import { OrderConfirmedEmailTask } from './order-confirmed-email.task.js';
import { OrderDispatchedEmailTask } from './order-dispatched-email.task.js';
import { PasswordResetEmailTask } from './password-reset-email.task.js';
import { SmtpEmailSender } from './smtp-email-sender.js';

/** The e-mails and the tasks that send them. Only the worker has it. */
@Module({})
export class NotificationsModule {
  static forRoot(env: WorkerEnv): DynamicModule {
    return {
      module: NotificationsModule,
      imports: [IdentityModule, TenantsModule, OrderEmailsModule],
      providers: [
        { provide: EmailSender, useFactory: () => new SmtpEmailSender(env) },
        InvitationEmailTask,
        PasswordResetEmailTask,
        OrderConfirmedEmailTask,
        OrderDispatchedEmailTask,
      ],
      exports: [
        InvitationEmailTask,
        PasswordResetEmailTask,
        OrderConfirmedEmailTask,
        OrderDispatchedEmailTask,
      ],
    };
  }
}
