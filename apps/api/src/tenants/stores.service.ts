import { Injectable } from '@nestjs/common';
import { DatabaseService, type Transaction } from '../shared/database/database.service.js';
import { MembershipRepository } from './membership.repository.js';
import { StoreRepository } from './store.repository.js';

export interface NewStore {
  name: string;
  slug: string;
  ownerId: string;
}

@Injectable()
export class StoresService {
  constructor(
    private readonly database: DatabaseService,
    private readonly stores: StoreRepository,
    private readonly memberships: MembershipRepository,
  ) {}

  /** Takes the transaction of the caller, who may be creating the account of the owner too. */
  async create(tx: Transaction, { name, slug, ownerId }: NewStore): Promise<{ id: string }> {
    const store = await this.stores.create(tx, { name, slug });
    await this.memberships.create(tx, { tenantId: store.id, userId: ownerId, role: 'owner' });
    return store;
  }

  /** The same `null` for a store that does not exist and for one that is not published. */
  async findPublishedBySlug(slug: string): Promise<{ tenantId: string } | null> {
    const store = await this.stores.findPublishedBySlug(this.database, slug);
    return store && { tenantId: store.id };
  }
}
