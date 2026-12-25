import { Body, Controller, Get, Put } from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../shared/http/access.js';
import { storeSettingsSchema, type StoreSettingsInput } from './store-settings.schema.js';
import { StoreSettingsService } from './store-settings.service.js';
import type { StoreSettings } from './store.repository.js';

/** The store of who is signed in. No address carries a store, so nobody can ask for another. */
@Access('owner')
@Controller('store')
export class StoreSettingsController {
  constructor(private readonly settings: StoreSettingsService) {}

  @Get('settings')
  read(@Current() { store }: CurrentAccess): Promise<StoreSettings> {
    return this.settings.get(store!.tenantId);
  }

  @Put('settings')
  save(
    @Current() { store }: CurrentAccess,
    @Body({ schema: storeSettingsSchema }) input: StoreSettingsInput,
  ): Promise<StoreSettings> {
    return this.settings.save(store!.tenantId, input);
  }
}
