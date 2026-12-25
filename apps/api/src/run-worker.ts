import { rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { loadWorkerEnv } from './shared/config/env.js';
import { DatabaseService } from './shared/database/database.service.js';
import { OutboxRunner, type TaskHandler } from './shared/outbox/outbox-runner.js';
import { runProcess } from './shared/process/run-process.js';
import { WorkerModule } from './worker.module.js';

/** Exists while the worker is ready. The health check of the container looks for it. */
const READY_FILE = join(tmpdir(), 'florize-worker-ready');
const RETRY_INTERVAL_MS = 2_000;

/** The tests give handlers of their own. */
export async function runWorker(handlers?: Record<string, TaskHandler>): Promise<void> {
  await runProcess('worker', {
    load: loadWorkerEnv,
    // Without an HTTP server: nothing outside can send requests to the worker.
    create: (env, logger) =>
      NestFactory.createApplicationContext(WorkerModule.forRoot(env, logger, handlers), {
        logger: new Logger(logger, {}),
      }),
    start: async (app, _env, logger) => {
      // Left by a previous run when the container restarts.
      await rm(READY_FILE, { force: true });

      const database = app.get(DatabaseService);
      while (!(await database.ping())) {
        logger.warn('database unavailable, trying again in 2 seconds');
        await sleep(RETRY_INTERVAL_MS);
      }

      app.get(OutboxRunner).start();
      await writeFile(READY_FILE, '');
      logger.info('worker ready');
    },
  });
}
