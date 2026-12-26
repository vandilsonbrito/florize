import { Injectable } from '@nestjs/common';
import type { TenantTransaction } from '../shared/database/database.service.js';
import { ConflictError } from '../shared/errors/app-errors.js';
import { ActiveDeliveryAreas } from './active-delivery-areas.js';
import { findPublicationGaps } from './store-publication.js';
import { StoreRepository, type LockedStore } from './store.repository.js';

/** Keeps a published store complete, whatever changes it. */
@Injectable()
export class StorePublicationService {
  constructor(
    private readonly stores: StoreRepository,
    private readonly areas: ActiveDeliveryAreas,
  ) {}

  /** Another change of the store waits here. Call it before any change that the rule reads. */
  lock(tx: TenantTransaction): Promise<LockedStore> {
    return this.stores.lock(tx);
  }

  /**
   * Refuses a published store that does not meet the rule. `store` is how it is going to be; the
   * areas are read as they are now, so a change of them comes before this call.
   */
  async assertKeepsPublished(tx: TenantTransaction, store: LockedStore): Promise<void> {
    // A store that is not published may be left incomplete.
    if (!store.isPublished) return;

    const hasActiveDeliveryArea = await this.areas.hasActive(tx);
    const gaps = findPublicationGaps({ ...store, hasActiveDeliveryArea });
    if (gaps.length === 0) return;

    throw new ConflictError('STORE_INCOMPLETE', {
      message: 'The store does not meet the publication rule',
      fields: gaps.map((path) => ({ path, code: 'REQUIRED_TO_PUBLISH' })),
    });
  }
}
