import type { DynamicModule } from '@nestjs/common';
import { loadEnv, type Env } from './shared/config/env.js';
import { createHttpApp } from './shared/http/create-http-app.js';
import { runProcess } from './shared/process/run-process.js';

export async function runApi(createRootModule: (env: Env) => DynamicModule): Promise<void> {
  await runProcess('api', {
    load: loadEnv,
    create: (env, logger) => createHttpApp(createRootModule(env), logger),
    start: async (app, env, logger) => {
      await app.listen(env.PORT, env.LISTEN_ADDRESS);
      logger.info('api ready');
    },
  });
}
