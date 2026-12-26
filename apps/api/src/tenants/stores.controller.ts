import { Body, Controller, Get, Post } from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../shared/http/access.js';
import { newStoreSchema, type NewStoreInput } from './store.schemas.js';
import type { StoreProfile } from './store.repository.js';
import { StoresService } from './stores.service.js';

@Controller('stores')
export class StoresController {
  constructor(private readonly stores: StoresService) {}

  /** For who has an account and no store. Who has no account uses `POST /signup`. */
  @Access('session')
  @Post()
  async create(
    @Current() { user }: CurrentAccess,
    @Body({ schema: newStoreSchema }) { storeName, slug }: NewStoreInput,
  ): Promise<void> {
    await this.stores.createForAccount({ name: storeName, slug, ownerId: user!.id });
  }

  /** The guard has already answered 404 unless the store of the address is published. */
  @Access('storefront')
  @Get(':slug')
  find(@Current() { store }: CurrentAccess): Promise<StoreProfile> {
    return this.stores.findPublicProfile(store!.tenantId);
  }
}
