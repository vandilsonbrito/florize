import { Injectable } from '@nestjs/common';
import { DatabaseService, type Transaction } from '../shared/database/database.service.js';
import { MembershipRepository } from './membership.repository.js';
import { StoreRepository } from './store.repository.js';

const SLUG_CHARACTERS = /^[a-z0-9-]+$/;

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

  isSlugTaken(slug: string): Promise<boolean> {
    return this.stores.existsBySlug(this.database, slug);
  }

  /** The same `null` for a store that does not exist and for one that is not published. */
  async findPublishedBySlug(slug: string): Promise<{ tenantId: string } | null> {
    // It comes from the address of the page, and the database refuses some characters with an error.
    if (!SLUG_CHARACTERS.test(slug)) return null;
    const store = await this.stores.findPublishedBySlug(this.database, slug);
    return store && { tenantId: store.id };
  }
}
