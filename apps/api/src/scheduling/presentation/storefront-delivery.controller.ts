import { Controller, Get, Query } from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../../shared/http/access.js';
import { DeliveryLookup, type DeliveryAnswer } from '../application/delivery-lookup.js';
import { cepQuerySchema, type CepQuery } from './delivery-area.schemas.js';

/** The guard has already answered 404 unless the store of the address is published. */
@Access('storefront')
@Controller('stores/:slug/delivery')
export class StorefrontDeliveryController {
  constructor(private readonly delivery: DeliveryLookup) {}

  @Get()
  lookup(
    @Current() { store }: CurrentAccess,
    @Query({ schema: cepQuerySchema }) { cep }: CepQuery,
  ): Promise<DeliveryAnswer> {
    return this.delivery.byCep(store!.tenantId, cep);
  }
}
