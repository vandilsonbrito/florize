import { setTimeout as sleep } from 'node:timers/promises';
import type { BeforeApplicationShutdown } from '@nestjs/common';
import type { PinoLogger } from 'nestjs-pino';
import type { DatabaseService } from '../database/database.service.js';
import { runWithCorrelationId } from '../logging/correlation-context.js';
import type { ClaimedTask, OutboxRepository } from './outbox.repository.js';

// Longer than a task can take: an e-mail has 8 seconds, and each query has 2.
const LOCK_MS = 60_000;
const BATCH_SIZE = 10;
const POLL_INTERVAL_MS = 1_000;

export interface TaskHandler {
  run(task: { recordId: string; tenantId: string | null }): Promise<void>;
}

export interface OutboxRunnerOptions {
  handlers: Record<string, TaskHandler>;
  maxAttempts: number;
  retryBaseSeconds: number;
  clock?: () => Date;
}

/** Runs the tasks of the outbox, each one at least once. */
export class OutboxRunner implements BeforeApplicationShutdown {
  private readonly stopping = new AbortController();
  private polling: Promise<void> = Promise.resolve();

  constructor(
    private readonly database: DatabaseService,
    private readonly outbox: OutboxRepository,
    private readonly logger: PinoLogger,
    private readonly options: OutboxRunnerOptions,
  ) {}

  start(): void {
    this.polling = this.poll();
  }

  /** Before the database is closed: takes no other batch and waits for the one in hand. */
  async beforeApplicationShutdown(): Promise<void> {
    this.stopping.abort();
    await this.polling;
  }

  /** Together, so that a slow task does not hold the others past their lock. */
  async runBatch(): Promise<void> {
    const now = this.now();
    const lockedUntil = new Date(now.getTime() + LOCK_MS);
    const claim = { now, lockedUntil, limit: BATCH_SIZE };
    const tasks = await this.outbox.claim(this.database, claim);
    await Promise.all(tasks.map((task) => this.runInContext(task)));
  }

  private async poll(): Promise<void> {
    const { signal } = this.stopping;
    while (!signal.aborted) {
      try {
        await this.runBatch();
      } catch (err) {
        this.logger.error({ err }, 'could not claim tasks');
      }
      // It only fails when the runner is stopping, which ends the loop.
      await sleep(POLL_INTERVAL_MS, undefined, { signal }).catch(() => undefined);
    }
  }

  private runInContext(task: ClaimedTask): Promise<void> {
    return runWithCorrelationId(this.logger, task.correlationId, async () => {
      try {
        await this.runTask(task);
      } catch (err) {
        // The lock ends and the task runs again.
        this.logger.error({ err, taskId: task.id }, 'task result not saved');
      }
    });
  }

  private async runTask(task: ClaimedTask): Promise<void> {
    const { maxAttempts } = this.options;
    // It was claimed again without a result: it may be what brings the worker down.
    if (task.attempts > maxAttempts) return this.giveUp(task);
    try {
      await this.findHandler(task.type).run(task);
      await this.outbox.complete(this.database, task, this.now());
      this.logger.info({ taskId: task.id }, 'task completed');
    } catch (err) {
      this.logger.warn({ err, taskId: task.id }, 'task failed');
      if (task.attempts >= maxAttempts) return this.giveUp(task);
      await this.outbox.retryAt(this.database, task, this.nextAttempt(task.attempts));
    }
  }

  private async giveUp(task: ClaimedTask): Promise<void> {
    await this.outbox.giveUp(this.database, task, this.now());
    this.logger.error({ taskId: task.id }, 'task gave up');
  }

  private findHandler(type: string): TaskHandler {
    const handler = this.options.handlers[type];
    if (!handler) throw new Error('unknown type of task');
    return handler;
  }

  /** The wait doubles at each failure. */
  private nextAttempt(attempts: number): Date {
    const seconds = this.options.retryBaseSeconds * 2 ** (attempts - 1);
    return new Date(this.now().getTime() + seconds * 1_000);
  }

  private now(): Date {
    return this.options.clock?.() ?? new Date();
  }
}
