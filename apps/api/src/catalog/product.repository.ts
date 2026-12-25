import { Injectable } from '@nestjs/common';
import type { TenantTransaction } from '../shared/database/database.service.js';

export interface ProductRow {
  name: string;
  searchName: string;
  description: string | null;
  priceCents: number;
  isAvailable: boolean;
}

export interface StoredPhoto {
  id: string;
  s3Key: string;
}

export interface StoredProduct {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  isAvailable: boolean;
  archivedAt: Date | null;
  images: StoredPhoto[];
}

export interface LockedProduct {
  isAvailable: boolean;
  isArchived: boolean;
}

const PRODUCT = {
  id: true,
  name: true,
  description: true,
  priceCents: true,
  isAvailable: true,
  archivedAt: true,
  images: { select: { id: true, s3Key: true }, orderBy: { position: 'asc' } },
} as const;

@Injectable()
export class ProductRepository {
  find({ client, tenantId }: TenantTransaction, id: string): Promise<StoredProduct | null> {
    return client.product.findUnique({
      where: { tenantId_id: { tenantId, id } },
      select: PRODUCT,
    });
  }

  /** `false` when the store already has this id. One at the same time waits and gets `false`. */
  async insertIfMissing(
    { client, tenantId }: TenantTransaction,
    id: string,
    row: ProductRow,
  ): Promise<boolean> {
    const data = [{ ...row, tenantId, id }];
    const { count } = await client.product.createMany({ data, skipDuplicates: true });
    return count === 1;
  }

  /** Another change to the same product waits here until this transaction ends. */
  async lock({ client, tenantId }: TenantTransaction, id: string): Promise<LockedProduct | null> {
    const [product] = await client.$queryRaw<LockedProduct[]>`
      SELECT is_available AS "isAvailable", archived_at IS NOT NULL AS "isArchived"
      FROM products WHERE tenant_id = ${tenantId}::uuid AND id = ${id}::uuid FOR UPDATE`;
    return product ?? null;
  }

  async update(
    { client, tenantId }: TenantTransaction,
    id: string,
    data: Partial<ProductRow>,
  ): Promise<void> {
    await client.product.update({
      where: { tenantId_id: { tenantId, id } },
      data,
      select: { id: true },
    });
  }

  /** The photos of a product are few: all of them are written again, each in its position. */
  async replacePhotos(
    { client, tenantId }: TenantTransaction,
    productId: string,
    photos: StoredPhoto[],
  ): Promise<void> {
    await client.productImage.deleteMany({ where: { tenantId, productId } });
    const data = photos.map((photo, position) => ({ ...photo, tenantId, productId, position }));
    await client.productImage.createMany({ data });
  }
}
