import { Injectable } from '@nestjs/common';
import type { TenantTransaction, Transaction } from '../shared/database/database.service.js';

/** What the owner sees and changes in the settings of the store. */
export interface StoreSettings {
  name: string;
  slug: string;
  phone: string | null;
  pickupAddress: string | null;
  timezone: string;
  maxAdvanceDays: number;
  isPublished: boolean;
}

const SETTINGS = {
  name: true,
  slug: true,
  phone: true,
  pickupAddress: true,
  timezone: true,
  maxAdvanceDays: true,
  isPublished: true,
} as const;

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

  /** `tenants` has no row-level security: this filter is all that keeps a store from another. */
  findSettings({ client, tenantId }: TenantTransaction): Promise<StoreSettings> {
    return client.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: SETTINGS });
  }
}
