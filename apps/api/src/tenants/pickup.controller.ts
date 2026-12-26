import { Body, Controller, Get, HttpCode, HttpStatus, Put, UseInterceptors } from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../shared/http/access.js';
import { ChangeLogInterceptor, LoggedChange } from '../shared/http/change-log.js';
import { pickupSwitchSchema, type PickupSwitchInput } from './pickup.schema.js';
import { PickupService, type Pickup } from './pickup.service.js';

/** The pickup of the store of who is signed in. */
@Access('owner')
@UseInterceptors(ChangeLogInterceptor)
@Controller('store/pickup')
export class PickupController {
  constructor(private readonly pickup: PickupService) {}

  @Get()
  read(@Current() { store }: CurrentAccess): Promise<Pickup> {
    return this.pickup.get(store!.tenantId);
  }

  @Put()
  @LoggedChange('pickup switch')
  @HttpCode(HttpStatus.NO_CONTENT)
  setEnabled(
    @Current() { store }: CurrentAccess,
    @Body({ schema: pickupSwitchSchema }) { isEnabled }: PickupSwitchInput,
  ): Promise<void> {
    return this.pickup.setEnabled(store!.tenantId, isEnabled);
  }
}
