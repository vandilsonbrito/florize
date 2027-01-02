import { Injectable } from '@nestjs/common';
import type { TenantTransaction, Transaction } from '../shared/database/database.service.js';
import type { StoreSettingsInput } from './store-settings.schema.js';

/** What the owner sees and changes in the settings of the store. */
export interface StoreSettings {
  name: string;
  slug: string;
  phone: string | null;
  pickupAddress: string | null;
  timezone: string;
  maxAdvanceDays: number;
  isPublished: boolean;
  logoPhotoId: string | null;
  brandColor: string;
}

/** What the publication rule reads from the store itself. */
export interface LockedStore {
  phone: string | null;
  pickupAddress: string | null;
  isPickupEnabled: boolean;
  isPublished: boolean;
}

/** What the storefront shows about a store to anyone. */
export interface StoreProfile {
  id: string;
  name: string;
  phone: string | null;
  /** `null` unless the store offers the pickup and has saved where it is. */
  pickupAddress: string | null;
  logoPhotoId: string | null;
  brandColor: string;
}

/** What a page about something bought shows of the store. */
export interface StoreHeading {
  id: string;
  slug: string;
  name: string;
  timezone: string;
}

/** Who a customer talks to about something bought, and where it is fetched. */
export interface StoreContact {
  slug: string;
  name: string;
  timezone: string;
  phone: string | null;
  pickupAddress: string | null;
  logoPhotoId: string | null;
  brandColor: string;
}

/** What the schedule of the store depends on. */
export interface StoreSchedule {
  timezone: string;
  minLeadHours: number;
  maxAdvanceDays: number;
}

const SETTINGS = {
  name: true,
  slug: true,
  phone: true,
  pickupAddress: true,
  timezone: true,
  maxAdvanceDays: true,
  isPublished: true,
  logoPhotoId: true,
  brandColor: true,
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

  findBySlug(
    { client }: Transaction,
    slug: string,
  ): Promise<{ id: string; isPublished: boolean } | null> {
    return client.tenant.findUnique({ where: { slug }, select: { id: true, isPublished: true } });
  }

  findHeading({ client }: Transaction, id: string): Promise<StoreHeading> {
    const select = { id: true, slug: true, name: true, timezone: true };
    return client.tenant.findUniqueOrThrow({ where: { id }, select });
  }

  findContact({ client }: Transaction, id: string): Promise<StoreContact> {
    const select = {
      slug: true,
      name: true,
      timezone: true,
      phone: true,
      pickupAddress: true,
      logoPhotoId: true,
      brandColor: true,
    };
    return client.tenant.findUniqueOrThrow({ where: { id }, select });
  }

  findPublishedBySlug({ client }: Transaction, slug: string): Promise<{ id: string } | null> {
    return client.tenant.findUnique({ where: { slug, isPublished: true }, select: { id: true } });
  }

  /** `tenants` has no row-level security: this filter is all that keeps a store from another. */
  findSettings({ client, tenantId }: TenantTransaction): Promise<StoreSettings> {
    return client.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: SETTINGS });
  }

  /** Another change to the same store waits here until this transaction ends. */
  async lock({ client, tenantId }: TenantTransaction): Promise<LockedStore> {
    const [store] = await client.$queryRaw<LockedStore[]>`
      SELECT phone, pickup_address AS "pickupAddress", is_pickup_enabled AS "isPickupEnabled",
             is_published AS "isPublished"
      FROM tenants WHERE id = ${tenantId}::uuid FOR UPDATE`;
    return store!;
  }

  updateSettings(
    { client, tenantId }: TenantTransaction,
    data: StoreSettingsInput,
  ): Promise<StoreSettings> {
    return client.tenant.update({ where: { id: tenantId }, data, select: SETTINGS });
  }

  async updatePublication(
    { client, tenantId }: TenantTransaction,
    isPublished: boolean,
  ): Promise<void> {
    await client.tenant.update({
      where: { id: tenantId },
      data: { isPublished },
      select: { id: true },
    });
  }

  findPickup({
    client,
    tenantId,
  }: TenantTransaction): Promise<Pick<LockedStore, 'isPickupEnabled' | 'pickupAddress'>> {
    const select = { isPickupEnabled: true, pickupAddress: true };
    return client.tenant.findUniqueOrThrow({ where: { id: tenantId }, select });
  }

  async updatePickup(
    { client, tenantId }: TenantTransaction,
    isPickupEnabled: boolean,
  ): Promise<void> {
    await client.tenant.update({
      where: { id: tenantId },
      data: { isPickupEnabled },
      select: { id: true },
    });
  }

  findSchedule({ client, tenantId }: TenantTransaction): Promise<StoreSchedule> {
    const select = { timezone: true, minLeadHours: true, maxAdvanceDays: true };
    return client.tenant.findUniqueOrThrow({ where: { id: tenantId }, select });
  }

  async updateMinLeadHours(
    { client, tenantId }: TenantTransaction,
    minLeadHours: number,
  ): Promise<void> {
    await client.tenant.update({
      where: { id: tenantId },
      data: { minLeadHours },
      select: { id: true },
    });
  }

  findProfile(
    { client }: Transaction,
    id: string,
  ): Promise<StoreProfile & { isPickupEnabled: boolean }> {
    const select = {
      id: true,
      name: true,
      phone: true,
      pickupAddress: true,
      isPickupEnabled: true,
      logoPhotoId: true,
      brandColor: true,
    };
    return client.tenant.findUniqueOrThrow({ where: { id }, select });
  }
}
