import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/index.js';
import { MeController } from './me.controller.js';
import { MembershipRepository } from './membership.repository.js';
import { MembershipsService } from './memberships.service.js';
import { SignupController } from './signup.controller.js';
import { SignupService } from './signup.service.js';
import { StoreRepository } from './store.repository.js';
import { StoresController } from './stores.controller.js';
import { StoresService } from './stores.service.js';

/** The stores and who takes part in each one. */
@Module({
  imports: [IdentityModule],
  controllers: [MeController, SignupController, StoresController],
  providers: [
    StoresService,
    MembershipsService,
    SignupService,
    StoreRepository,
    MembershipRepository,
  ],
  exports: [StoresService, MembershipsService],
})
export class TenantsModule {}
