import { Module, type DynamicModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { CatalogModule } from './catalog/index.js';
import { HealthController } from './health/health.controller.js';
import { IdentityModule } from './identity/index.js';
import { OrdersModule } from './orders/index.js';
import { ActiveDeliveryAreasModule, SchedulingModule } from './scheduling/index.js';
import type { Env } from './shared/config/env.js';
import { DatabaseModule } from './shared/database/database.module.js';
import { OriginGuard } from './shared/http/origin.guard.js';
import { AccessGuard, StorePagesModule, TenantsModule } from './tenants/index.js';

/** The api. It takes the environment validated by the entry point. */
@Module({})
export class AppModule {
  static forRoot(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [
        DatabaseModule.forRoot(env),
        ActiveDeliveryAreasModule,
        IdentityModule,
        TenantsModule,
        StorePagesModule,
        CatalogModule,
        SchedulingModule,
        OrdersModule,
      ],
      controllers: [HealthController],
      providers: [
        // For every route of the api, in this order, so that a new one is born protected.
        { provide: APP_GUARD, useClass: OriginGuard },
        { provide: APP_GUARD, useClass: AccessGuard },
      ],
    };
  }
}
