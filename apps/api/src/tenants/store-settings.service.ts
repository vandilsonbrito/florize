import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../shared/database/database.service.js';
import { StoreRepository, type StoreSettings } from './store.repository.js';

@Injectable()
export class StoreSettingsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly stores: StoreRepository,
  ) {}

  get(tenantId: string): Promise<StoreSettings> {
    return this.database.withTenant(tenantId, (tx) => this.stores.findSettings(tx));
  }
}
