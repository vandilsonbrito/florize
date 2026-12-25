import { Module } from '@nestjs/common';
import { MembershipRepository } from './membership.repository.js';
import { StoreRepository } from './store.repository.js';
import { StoresService } from './stores.service.js';

/** The stores and who takes part in each one. */
@Module({
  providers: [StoresService, StoreRepository, MembershipRepository],
  exports: [StoresService],
})
export class TenantsModule {}
