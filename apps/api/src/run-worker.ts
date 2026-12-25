import { rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { loadWorkerEnv } from './shared/config/env.js';
import { DatabaseModule } from './shared/database/database.module.js';
import { DatabaseService } from './shared/database/database.service.js';
import { runProcess } from './shared/process/run-process.js';

/** Exists while the worker is ready. The health check of the container looks for it. */
const READY_FILE = join(tmpdir(), 'florize-worker-ready');
const RETRY_INTERVAL_MS = 2_000;
const MAX_TIMER_MS = 2 ** 31 - 1;

export async function runWorker(): Promise<void> {
  await runProcess('worker', {
    load: loadWorkerEnv,
    // Without an HTTP server: nothing outside can send requests to the worker.
    create: (env, logger) =>
      NestFactory.createApplicationContext(DatabaseModule.forRoot(env), {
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

      // There are no tasks yet, and Node.js ends a process that has nothing left to wait for.
      setInterval(() => undefined, MAX_TIMER_MS);
      await writeFile(READY_FILE, '');
      logger.info('worker ready');
    },
  });
}
