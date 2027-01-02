import { Module, type DynamicModule } from '@nestjs/common';
import type { PinoLogger } from 'nestjs-pino';
import { InvitationEmailTask } from './notifications/invitation-email.task.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { OrderConfirmedEmailTask } from './notifications/order-confirmed-email.task.js';
import { OrderDispatchedEmailTask } from './notifications/order-dispatched-email.task.js';
import { PasswordResetEmailTask } from './notifications/password-reset-email.task.js';
import { ExpireOrderTask, OrderExpiryModule } from './orders/index.js';
import { ActiveDeliveryAreasModule } from './scheduling/index.js';
import type { WorkerEnv } from './shared/config/env.js';
import { DatabaseModule } from './shared/database/database.module.js';
import { DatabaseService } from './shared/database/database.service.js';
import { OutboxRunner, type TaskHandler } from './shared/outbox/outbox-runner.js';
import { OutboxModule } from './shared/outbox/outbox.module.js';
import { OutboxRepository } from './shared/outbox/outbox.repository.js';

@Module({})
export class WorkerModule {
  static forRoot(
    env: WorkerEnv,
    logger: PinoLogger,
    extraHandlers: Record<string, TaskHandler> = {},
  ): DynamicModule {
    const runner = {
      provide: OutboxRunner,
      inject: [
        DatabaseService,
        OutboxRepository,
        InvitationEmailTask,
        PasswordResetEmailTask,
        ExpireOrderTask,
        OrderConfirmedEmailTask,
        OrderDispatchedEmailTask,
      ],
      useFactory: (
        database: DatabaseService,
        outbox: OutboxRepository,
        invitationEmail: InvitationEmailTask,
        passwordResetEmail: PasswordResetEmailTask,
        expireOrder: ExpireOrderTask,
        orderConfirmedEmail: OrderConfirmedEmailTask,
        orderDispatchedEmail: OrderDispatchedEmailTask,
      ) =>
        new OutboxRunner(database, outbox, logger, {
          // One entry for each type of task that the api adds to the outbox.
          handlers: {
            'invitation.email': invitationEmail,
            'password_reset.email': passwordResetEmail,
            'order.expire': expireOrder,
            'order.confirmed_email': orderConfirmedEmail,
            'order.dispatched_email': orderDispatchedEmail,
            ...extraHandlers,
          },
          maxAttempts: env.OUTBOX_MAX_ATTEMPTS,
          retryBaseSeconds: env.OUTBOX_RETRY_BASE_SECONDS,
        }),
    };
    return {
      module: WorkerModule,
      imports: [
        DatabaseModule.forRoot(env),
        OutboxModule,
        ActiveDeliveryAreasModule,
        NotificationsModule.forRoot(env),
        OrderExpiryModule,
      ],
      providers: [runner],
    };
  }
}
