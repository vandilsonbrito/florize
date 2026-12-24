import type { INestApplicationContext } from '@nestjs/common';
import type { PinoLogger } from 'nestjs-pino';
import { InvalidEnvError, loadEnv, type Env } from '../config/env.js';
import type { ProcessName } from '../logging/logger-options.js';
import { createLogger } from '../logging/logger.js';
import { keepRunningOnStopSignals, STOP_SIGNALS } from './stop-signals.js';

// The process has 10 seconds to end. What is left covers the end itself.
const SHUTDOWN_DEADLINE_MS = 9_700;

interface ProcessSteps<App> {
  create(env: Env, logger: PinoLogger): Promise<App>;
  start(app: App, env: Env, logger: PinoLogger): Promise<unknown>;
}

/**
 * Runs the api or the worker: validates the environment, ends with code 0 when asked to stop and
 * records every failure without its message, which Node.js would print.
 */
export async function runProcess<App extends INestApplicationContext>(
  name: ProcessName,
  { create, start }: ProcessSteps<App>,
): Promise<void> {
  const logger = createLogger(name);
  let app: App | undefined;

  // It also receives the promises that nobody handled.
  process.on('uncaughtException', (error) => endWithError(logger, error));
  for (const signal of STOP_SIGNALS) {
    process.once(signal, () => {
      logger.info('stopping');
      // Until the application exists there is nothing to close.
      if (!app) process.exit(0);
      setTimeout(() => {
        logger.warn('stopped before everything was closed');
        process.exit(0);
      }, SHUTDOWN_DEADLINE_MS);
    });
  }
  keepRunningOnStopSignals();

  try {
    const env = loadEnv(process.env);
    app = await create(env, logger);
    // By default NestJS ends with code 143, as if the process had been killed.
    app.enableShutdownHooks([], { useProcessExit: true });
    await start(app, env, logger);
  } catch (error) {
    endWithError(logger, error);
  }
}

function endWithError(logger: PinoLogger, error: unknown): never {
  if (error instanceof InvalidEnvError) {
    // This message has only the names of the variables.
    logger.fatal(error.message);
  } else {
    logger.fatal({ err: error });
  }
  process.exit(1);
}
