import { Controller, Get, Query } from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../../shared/http/access.js';
import { AddressLookup } from '../application/address-lookup.js';
import type { Address } from '../infrastructure/viacep.js';
import { cepQuerySchema, type CepQuery } from './delivery-area.schemas.js';

/** The guard has already answered 404 unless the store of the address is published. */
@Access('storefront')
@Controller('stores/:slug/address')
export class StorefrontAddressController {
  constructor(private readonly address: AddressLookup) {}

  @Get()
  lookup(
    @Current() { store }: CurrentAccess,
    @Query({ schema: cepQuerySchema }) { cep }: CepQuery,
  ): Promise<{ address: Address | null }> {
    return this.address.execute(store!.tenantId, cep);
  }
}
