import { Module, type DynamicModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { HealthController } from './health/health.controller.js';
import { IdentityModule } from './identity/index.js';
import { ENV, type Env } from './shared/config/env.js';
import { DatabaseModule } from './shared/database/database.module.js';
import { OriginGuard } from './shared/http/origin.guard.js';
import { AccessGuard, TenantsModule } from './tenants/index.js';

/** The api. It takes the environment validated by the entry point. */
@Module({})
export class AppModule {
  static forRoot(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [DatabaseModule.forRoot(env), IdentityModule, TenantsModule],
      controllers: [HealthController],
      providers: [
        { provide: ENV, useValue: env },
        // For every route of the api, in this order, so that a new one is born protected.
        { provide: APP_GUARD, useClass: OriginGuard },
        { provide: APP_GUARD, useClass: AccessGuard },
      ],
    };
  }
}
