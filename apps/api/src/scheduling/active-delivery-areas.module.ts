import { Global, Module } from '@nestjs/common';
import { ActiveDeliveryAreas } from '../tenants/index.js';
import { DeliveryAreaRepository } from './infrastructure/delivery-area.repository.js';

/**
 * Answers `tenants` about the delivery areas. Global, so that `tenants` gets the answer without
 * importing `scheduling`. The api and the worker, which load `tenants`, import it once.
 */
@Global()
@Module({
  providers: [{ provide: ActiveDeliveryAreas, useClass: DeliveryAreaRepository }],
  exports: [ActiveDeliveryAreas],
})
export class ActiveDeliveryAreasModule {}
