import { Injectable, Logger } from '@nestjs/common';
import { getViolatedConstraint } from '../shared/database/database-errors.js';
import { DatabaseService, type Transaction } from '../shared/database/database.service.js';
import { ConflictError } from '../shared/errors/app-errors.js';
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
  private readonly log = new Logger(StoresService.name);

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

  /** The database decides, so that two requests at the same time do not create two stores. */
  async createForAccount(store: NewStore): Promise<void> {
    try {
      const { id } = await this.database.inTransaction((tx) => this.create(tx, store));
      this.log.log({ tenantId: id, userId: store.ownerId }, 'store created');
    } catch (error) {
      if (getViolatedConstraint(error)) await this.refuseIfTaken(store);
      throw error;
    }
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

  /** What the storefront shows about the store. */
  findPublicProfile(tenantId: string): Promise<{ name: string }> {
    return this.stores.findName(this.database, tenantId);
  }

  private async refuseIfTaken({ slug, ownerId }: NewStore): Promise<void> {
    if (await this.memberships.findActive(this.database, ownerId)) {
      throw new ConflictError('ALREADY_HAS_STORE');
    }
    if (await this.isSlugTaken(slug)) {
      throw new ConflictError('SLUG_TAKEN', { fields: [{ path: 'slug', code: 'SLUG_TAKEN' }] });
    }
  }
}
