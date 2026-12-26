import { Injectable } from '@nestjs/common';
import { DatabaseService, type TenantTransaction } from '../shared/database/database.service.js';
import { StorePublicationService } from './store-publication.service.js';
import { StoreRepository } from './store.repository.js';

export interface Pickup {
  isEnabled: boolean;
  address: string | null;
}

/** Whether the customer may fetch the order at the store, and where. */
@Injectable()
export class PickupService {
  constructor(
    private readonly database: DatabaseService,
    private readonly stores: StoreRepository,
    private readonly publication: StorePublicationService,
  ) {}

  get(tenantId: string): Promise<Pickup> {
    return this.database.withTenant(tenantId, (tx) => this.read(tx));
  }

  /** In the transaction of the caller. */
  async read(tx: TenantTransaction): Promise<Pickup> {
    const { isPickupEnabled, pickupAddress } = await this.stores.findPickup(tx);
    return { isEnabled: isPickupEnabled, address: pickupAddress };
  }

  /** Refused when it would leave a published store incomplete. */
  async setEnabled(tenantId: string, isEnabled: boolean): Promise<void> {
    await this.database.withTenant(tenantId, async (tx) => {
      const store = await this.publication.lock(tx);
      await this.publication.assertKeepsPublished(tx, { ...store, isPickupEnabled: isEnabled });
      await this.stores.updatePickup(tx, isEnabled);
    });
  }
}
