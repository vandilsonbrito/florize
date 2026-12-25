import { Injectable, Logger } from '@nestjs/common';
import { getViolatedConstraint } from '../shared/database/database-errors.js';
import { DatabaseService } from '../shared/database/database.service.js';
import { ConflictError } from '../shared/errors/app-errors.js';
import { findPublicationGaps } from './store-publication.js';
import type { StoreSettingsInput } from './store-settings.schema.js';
import { StoreRepository, type LockedStore, type StoreSettings } from './store.repository.js';

@Injectable()
export class StoreSettingsService {
  private readonly log = new Logger(StoreSettingsService.name);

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

  async setPublished(tenantId: string, userId: string, isPublished: boolean): Promise<void> {
    const hasChanged = await this.database.withTenant(tenantId, async (tx) => {
      const store = await this.stores.lock(tx);
      // Asking again for the same state is not an error: it may be a double click.
      if (store.isPublished === isPublished) return false;
      if (isPublished) assertPublishable(store);
      await this.stores.updatePublication(tx, isPublished);
      return true;
    });
    if (!hasChanged) return;

    const message = isPublished ? 'store published' : 'store unpublished';
    this.log.log({ tenantId, userId }, message);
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
