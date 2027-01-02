import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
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

export interface ListedProduct {
  id: string;
  name: string;
  priceCents: number;
  isAvailable: boolean;
  photoCount: number;
  firstPhotoKey: string | null;
}

export interface OnSaleProduct {
  id: string;
  name: string;
  priceCents: number;
  photoKey: string;
}

export interface OnSaleProductDetails {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  images: StoredPhoto[];
}

const NEWEST_FIRST: Prisma.ProductOrderByWithRelationInput[] = [
  { createdAt: 'desc' },
  { id: 'desc' },
];

const LISTED = {
  id: true,
  name: true,
  priceCents: true,
  isAvailable: true,
  images: { select: { s3Key: true }, orderBy: { position: 'asc' }, take: 1 },
  _count: { select: { images: true } },
} as const;

// The database reads them as "any text" and as the escape of the other two.
const PATTERN_CHARACTERS = /[\\%_]/g;

/** The products of the store that were not archived and whose name has the text. */
const kept = (tenantId: string, search: string) => ({
  tenantId,
  archivedAt: null,
  searchName: { contains: search.replace(PATTERN_CHARACTERS, '\\$&') },
});

/**
 * What the store sells: the switch on and not archived, among the ids if they are given. A product
 * without a photo never has the switch on.
 */
const onSale = (tenantId: string, ids?: string[]) => ({
  tenantId,
  archivedAt: null,
  isAvailable: true,
  ...(ids && { id: { in: ids } }),
});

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
  /** From the newest to the oldest. */
  async list(
    { client, tenantId }: TenantTransaction,
    search: string,
    page: { skip: number; take: number },
  ): Promise<ListedProduct[]> {
    const rows = await client.product.findMany({
      where: kept(tenantId, search),
      orderBy: NEWEST_FIRST,
      select: LISTED,
      ...page,
    });
    return rows.map(({ images, _count, ...product }) => ({
      ...product,
      photoCount: _count.images,
      firstPhotoKey: images[0]?.s3Key ?? null,
    }));
  }

  count({ client, tenantId }: TenantTransaction, search: string): Promise<number> {
    return client.product.count({ where: kept(tenantId, search) });
  }

  countOnSale({ client, tenantId }: TenantTransaction, ids?: string[]): Promise<number> {
    return client.product.count({ where: onSale(tenantId, ids) });
  }

  /** From the newest to the oldest, each with its main photo. */
  async listOnSale(
    { client, tenantId }: TenantTransaction,
    page: { skip: number; take: number },
    ids?: string[],
  ): Promise<OnSaleProduct[]> {
    const rows = await client.product.findMany({
      where: onSale(tenantId, ids),
      orderBy: NEWEST_FIRST,
      select: {
        id: true,
        name: true,
        priceCents: true,
        images: { select: { s3Key: true }, orderBy: { position: 'asc' }, take: 1 },
      },
      ...page,
    });
    return rows.map(({ images, ...product }) => ({ ...product, photoKey: images[0]!.s3Key }));
  }

  /** `null` for a product that this store does not sell now. */
  findOnSale(
    { client, tenantId }: TenantTransaction,
    id: string,
  ): Promise<OnSaleProductDetails | null> {
    return client.product.findFirst({
      where: onSale(tenantId, [id]),
      select: {
        id: true,
        name: true,
        description: true,
        priceCents: true,
        images: PRODUCT.images,
      },
    });
  }

  find({ client, tenantId }: TenantTransaction, id: string): Promise<StoredProduct | null> {
    return client.product.findUnique({
      where: { tenantId_id: { tenantId, id } },
      select: PRODUCT,
    });
  }

  /** The ones of the store among the ids, on sale or not. */
  listForOrder({ client, tenantId }: TenantTransaction, ids: string[]) {
    return client.product.findMany({
      where: { tenantId, id: { in: ids } },
      select: { id: true, name: true, priceCents: true, isAvailable: true, archivedAt: true },
      take: ids.length,
    });
  }

  /** The first photo of each product that has one. */
  listFirstPhotos({ client, tenantId }: TenantTransaction, productIds: string[]) {
    return client.productImage.findMany({
      where: { tenantId, productId: { in: productIds } },
      select: { productId: true, s3Key: true },
      orderBy: [{ productId: 'asc' }, { position: 'asc' }],
      distinct: ['productId'],
      take: productIds.length,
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

  /** `false` when it was already archived: the date stays the one of the first time. */
  async archive({ client, tenantId }: TenantTransaction, id: string): Promise<boolean> {
    const { count } = await client.product.updateMany({
      where: { tenantId, id, archivedAt: null },
      data: { archivedAt: new Date(), isAvailable: false },
    });
    return count === 1;
  }

  countPhotos({ client, tenantId }: TenantTransaction, productId: string): Promise<number> {
    return client.productImage.count({ where: { tenantId, productId } });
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
