import { Body, Controller, Get, Inject, Post } from '@nestjs/common';
import { ENV, type Env } from '../shared/config/env.js';
import { Access, Current, type CurrentAccess } from '../shared/http/access.js';
import { newStoreSchema, type NewStoreInput } from './store.schemas.js';
import { StoresService, type PublicStore } from './stores.service.js';

@Controller('stores')
export class StoresController {
  constructor(
    private readonly stores: StoresService,
    @Inject(ENV) private readonly env: Env,
  ) {}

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
  async find(
    @Current() { store }: CurrentAccess,
  ): Promise<PublicStore & { isPaymentSimulated: boolean }> {
    const profile = await this.stores.findPublicProfile(store!.tenantId);
    // Of the configuration and not of the store: the same for all of them.
    return { ...profile, isPaymentSimulated: this.env.PAYMENT_PROVIDER === 'simulated' };
  }
}
