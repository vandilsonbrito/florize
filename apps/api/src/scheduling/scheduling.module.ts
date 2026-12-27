import { Module } from '@nestjs/common';
import { TenantsModule } from '../tenants/index.js';
import { AddressLookup } from './application/address-lookup.js';
import { AdjustCapacity } from './application/adjust-capacity.js';
import { BlockWindow } from './application/block-window.js';
import { Closures } from './application/closures.js';
import { DeliveryAreas } from './application/delivery-areas.service.js';
import { DeliveryLookup } from './application/delivery-lookup.js';
import { ListBlocks } from './application/list-blocks.js';
import { ReadAvailability } from './application/read-availability.js';
import { ReadDay } from './application/read-day.js';
import { Reservations } from './application/reservations.js';
import { ReadWeek } from './application/read-week.js';
import { SaveWeek } from './application/save-week.js';
import { AvailabilityRepository } from './infrastructure/availability.repository.js';
import { ClosureRepository } from './infrastructure/closure.repository.js';
import { DeliveryAreaRepository } from './infrastructure/delivery-area.repository.js';
import { SlotRepository } from './infrastructure/slot.repository.js';
import { ViaCep } from './infrastructure/viacep.js';
import { WeekRepository } from './infrastructure/week.repository.js';
import { ClosuresController } from './presentation/closures.controller.js';
import { DaysController } from './presentation/days.controller.js';
import { DeliveryAreasController } from './presentation/delivery-areas.controller.js';
import { ScheduleController } from './presentation/schedule.controller.js';
import { StorefrontAddressController } from './presentation/storefront-address.controller.js';
import { StorefrontAvailabilityController } from './presentation/storefront-availability.controller.js';
import { StorefrontDeliveryController } from './presentation/storefront-delivery.controller.js';

/** When each store prepares its arrangements, how many fit and where they are delivered. */
@Module({
  imports: [TenantsModule],
  controllers: [
    ScheduleController,
    DaysController,
    ClosuresController,
    DeliveryAreasController,
    StorefrontDeliveryController,
    StorefrontAvailabilityController,
    StorefrontAddressController,
  ],
  providers: [
    ReadAvailability,
    AvailabilityRepository,
    ReadWeek,
    SaveWeek,
    ReadDay,
    AdjustCapacity,
    BlockWindow,
    Closures,
    ListBlocks,
    Reservations,
    DeliveryAreas,
    DeliveryLookup,
    AddressLookup,
    ViaCep,
    DeliveryAreaRepository,
    WeekRepository,
    SlotRepository,
    ClosureRepository,
  ],
  exports: [Reservations, DeliveryLookup],
})
export class SchedulingModule {}
