import { Injectable } from '@nestjs/common';
import { getViolatedConstraint } from '../shared/database/database-errors.js';
import { DatabaseService } from '../shared/database/database.service.js';
import { ConflictError } from '../shared/errors/app-errors.js';
import { findPublicationGaps } from './store-publication.js';
import type { StoreSettingsInput } from './store-settings.schema.js';
import { StoreRepository, type LockedStore, type StoreSettings } from './store.repository.js';

@Injectable()
export class StoreSettingsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly stores: StoreRepository,
  ) {}

  get(tenantId: string): Promise<StoreSettings> {
    return this.database.withTenant(tenantId, (tx) => this.stores.findSettings(tx));
  }

  async save(tenantId: string, input: StoreSettingsInput): Promise<StoreSettings> {
    try {
      return await this.database.withTenant(tenantId, async (tx) => {
        const store = await this.stores.lock(tx);
        // A store that is not published may be left incomplete.
        if (store.isPublished) assertPublishable({ ...store, ...input });
        return this.stores.updateSettings(tx, input);
      });
    } catch (error) {
      // The database decides, so that two stores do not get the same address at the same time.
      if (getViolatedConstraint(error) !== 'tenants_slug_key') throw error;
      throw new ConflictError('SLUG_TAKEN', { fields: [{ path: 'slug', code: 'SLUG_TAKEN' }] });
    }
  }
}

function assertPublishable(store: LockedStore): void {
  // There are no delivery areas yet: `areas-de-entrega` will answer this.
  const gaps = findPublicationGaps({ ...store, hasActiveDeliveryArea: false });
  if (gaps.length === 0) return;

  throw new ConflictError('STORE_INCOMPLETE', {
    message: 'The store does not meet the publication rule',
    fields: gaps.map((path) => ({ path, code: 'REQUIRED_TO_PUBLISH' })),
  });
}
