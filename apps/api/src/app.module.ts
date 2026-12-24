import { Module, type DynamicModule } from '@nestjs/common';
import { HealthController } from './health/health.controller.js';
import type { Env } from './shared/config/env.js';
import { DatabaseModule } from './shared/database/database.module.js';

/** The api. It takes the environment validated by the entry point. */
@Module({})
export class AppModule {
  static forRoot(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [DatabaseModule.forRoot(env)],
      controllers: [HealthController],
    };
  }
}
