import { Injectable } from '@nestjs/common';
import type { Transaction } from '../shared/database/database.service.js';

/** `tenants` has no row-level security: it is read before the store is known. */
@Injectable()
export class StoreRepository {
  /** The database fills in the initial configuration. */
  create({ client }: Transaction, data: { name: string; slug: string }): Promise<{ id: string }> {
    return client.tenant.create({ data, select: { id: true } });
  }

  async existsBySlug({ client }: Transaction, slug: string): Promise<boolean> {
    const store = await client.tenant.findUnique({ where: { slug }, select: { id: true } });
    return store !== null;
  }

  findPublishedBySlug({ client }: Transaction, slug: string): Promise<{ id: string } | null> {
    return client.tenant.findUnique({ where: { slug, isPublished: true }, select: { id: true } });
  }
}
