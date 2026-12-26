import { Controller, Get, Query } from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../../shared/http/access.js';
import { ReadAvailability, type Availability } from '../application/read-availability.js';
import { availabilityQuerySchema, type AvailabilityQuery } from './availability.schema.js';

/** The guard has already answered 404 unless the store of the address is published. */
@Access('storefront')
@Controller('stores/:slug/availability')
export class StorefrontAvailabilityController {
  constructor(private readonly availability: ReadAvailability) {}

  @Get()
  read(
    @Current() { store }: CurrentAccess,
    @Query({ schema: availabilityQuerySchema }) query: AvailabilityQuery,
  ): Promise<Availability> {
    return this.availability.execute(store!.tenantId, query);
  }
}
