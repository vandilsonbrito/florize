import { Module } from '@nestjs/common';
import { MembershipRepository } from './membership.repository.js';
import { MembershipsService } from './memberships.service.js';
import { StoreRepository } from './store.repository.js';
import { StoresService } from './stores.service.js';

/** The stores and who takes part in each one. */
@Module({
  providers: [StoresService, MembershipsService, StoreRepository, MembershipRepository],
  exports: [StoresService, MembershipsService],
})
export class TenantsModule {}
