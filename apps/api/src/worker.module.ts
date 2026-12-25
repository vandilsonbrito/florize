import { Module, type DynamicModule } from '@nestjs/common';
import type { PinoLogger } from 'nestjs-pino';
import type { WorkerEnv } from './shared/config/env.js';
import { DatabaseModule } from './shared/database/database.module.js';
import { DatabaseService } from './shared/database/database.service.js';
import { OutboxRunner, type TaskHandler } from './shared/outbox/outbox-runner.js';
import { OutboxRepository } from './shared/outbox/outbox.repository.js';

/** One entry for each type of task that the api adds to the outbox. */
const TASK_HANDLERS: Record<string, TaskHandler> = {};

@Module({})
export class WorkerModule {
  static forRoot(env: WorkerEnv, logger: PinoLogger, handlers = TASK_HANDLERS): DynamicModule {
    const runner = {
      provide: OutboxRunner,
      inject: [DatabaseService, OutboxRepository],
      useFactory: (database: DatabaseService, outbox: OutboxRepository) =>
        new OutboxRunner(database, outbox, logger, {
          handlers,
          maxAttempts: env.OUTBOX_MAX_ATTEMPTS,
          retryBaseSeconds: env.OUTBOX_RETRY_BASE_SECONDS,
        }),
    };
    return {
      module: WorkerModule,
      imports: [DatabaseModule.forRoot(env)],
      providers: [OutboxRepository, runner],
    };
  }
}
