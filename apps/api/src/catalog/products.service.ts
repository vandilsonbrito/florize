import { Injectable, Logger } from '@nestjs/common';
import { getViolatedConstraint } from '../shared/database/database-errors.js';
import { DatabaseService, type TenantTransaction } from '../shared/database/database.service.js';
import { ConflictError, NotFoundError } from '../shared/errors/app-errors.js';
import { toSkipTake, type Page } from '../shared/http/pagination.js';
import type { Actor } from '../shared/photos/actor.js';
import { photoKey, PhotosService } from '../shared/photos/photos.service.js';
import { resolveAvailability } from './product-availability.js';
import { ProductRepository, type StoredProduct } from './product.repository.js';
import type { NewProductInput, ProductInput, ProductListQuery } from './product.schemas.js';
import { toSearchName } from './search-name.js';

export interface Product {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  isAvailable: boolean;
  photos: { id: string; url: string }[];
}

export interface ProductSummary {
  id: string;
  name: string;
  priceCents: number;
  isAvailable: boolean;
  photoCount: number;
  photoUrl: string | null;
}

/** `summary` counts the whole store, and `totalItems` what the search found. */
export interface ProductPage extends Page<ProductSummary> {
  summary: { total: number; onSale: number };
}

interface Save {
  actor: Actor;
  id: string;
  input: ProductInput;
  /** Whether a missing product is created, or answered as not found. */
  canCreate: boolean;
}

@Injectable()
export class ProductsService {
  private readonly log = new Logger(ProductsService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly photos: PhotosService,
    private readonly products: ProductRepository,
  ) {}

  /** The same id sent again changes the product that the first one created. */
  create(actor: Actor, { id, ...input }: NewProductInput): Promise<Product> {
    return this.save({ actor, id, input, canCreate: true });
  }

  update(actor: Actor, id: string, input: ProductInput): Promise<Product> {
    return this.save({ actor, id, input, canCreate: false });
  }

  async list(tenantId: string, { search, ...page }: ProductListQuery): Promise<ProductPage> {
    const found = await this.database.withTenant(tenantId, async (tx) => ({
      rows: await this.products.list(tx, search, toSkipTake(page)),
      totalItems: await this.products.count(tx, search),
      summary: {
        total: await this.products.count(tx, ''),
        onSale: await this.products.countOnSale(tx),
      },
    }));
    const items = await Promise.all(
      found.rows.map(async ({ firstPhotoKey, ...product }) => ({
        ...product,
        photoUrl: firstPhotoKey && (await this.photos.getUrl(firstPhotoKey)),
      })),
    );
    const { totalItems, summary } = found;
    return { items, ...page, totalItems, summary };
  }

  async setAvailability(actor: Actor, id: string, isAvailable: boolean): Promise<void> {
    const { tenantId, userId } = actor;
    await this.database.withTenant(tenantId, async (tx) => {
      // Locked before counting: a save that removes the photos waits, or is waited for.
      const current = await this.products.lock(tx, id);
      if (!current) throw new NotFoundError();
      if (current.isArchived) throw new ConflictError('PRODUCT_ARCHIVED');
      if (isAvailable && (await this.products.countPhotos(tx, id)) === 0) {
        throw new ConflictError('PRODUCT_WITHOUT_PHOTO');
      }
      await this.products.update(tx, id, { isAvailable });
    });
    this.log.log({ tenantId, userId, productId: id }, 'product availability changed');
  }

  async archive({ tenantId, userId }: Actor, id: string): Promise<void> {
    const isArchivedNow = await this.database.withTenant(tenantId, async (tx) => {
      if (!(await this.products.lock(tx, id))) throw new NotFoundError();
      return this.products.archive(tx, id);
    });
    if (!isArchivedNow) return;
    this.log.log({ tenantId, userId, productId: id }, 'product archived');
  }

  async get(tenantId: string, id: string): Promise<Product> {
    const product = await this.findStored(tenantId, id);
    if (!product || product.archivedAt) throw new NotFoundError();
    return this.toProduct(product);
  }

  /**
   * In three steps, so that the storage is never called inside a transaction: reads the product,
   * checks the new photos, and writes with the product locked and checked again.
   */
  private async save(save: Save): Promise<Product> {
    const { actor, id, input } = save;
    const known = await this.findStored(actor.tenantId, id);
    if (!known && !save.canCreate) throw new NotFoundError();
    if (known?.archivedAt) throw new ConflictError('PRODUCT_ARCHIVED');

    const saved = new Set(known?.images.map((photo) => photo.id));
    const added = input.photoIds.filter((photoId) => !saved.has(photoId));
    await this.photos.assertUploaded(actor, added);

    const isCreated = await this.write(save);
    const { tenantId, userId } = actor;
    const message = isCreated ? 'product created' : 'product updated';
    this.log.log({ tenantId, userId, productId: id }, message);
    return this.get(tenantId, id);
  }

  private async write(save: Save): Promise<boolean> {
    try {
      return await this.database.withTenant(save.actor.tenantId, (tx) => this.writeIn(tx, save));
    } catch (error) {
      // A photo belongs to one product: the database refuses the one of another.
      if (getViolatedConstraint(error) !== 'product_images_pkey') throw error;
      throw this.photos.refuse(save.actor);
    }
  }

  private async writeIn(tx: TenantTransaction, save: Save): Promise<boolean> {
    const { id, input, canCreate } = save;
    const { photoIds, isAvailable, ...fields } = input;
    const row = { ...fields, searchName: toSearchName(fields.name) };
    // A new product starts available, and loses it below when it has no photos.
    const isCreated =
      canCreate && (await this.products.insertIfMissing(tx, id, { ...row, isAvailable: true }));

    const current = await this.products.lock(tx, id);
    if (!current) throw new NotFoundError();
    if (current.isArchived) throw new ConflictError('PRODUCT_ARCHIVED');

    const available = resolveAvailability(photoIds.length, isAvailable, current.isAvailable);
    await this.products.update(tx, id, { ...row, isAvailable: available });
    const photos = photoIds.map((photoId) => ({
      id: photoId,
      s3Key: photoKey(tx.tenantId, photoId),
    }));
    await this.products.replacePhotos(tx, id, photos);
    return isCreated;
  }

  private findStored(tenantId: string, id: string): Promise<StoredProduct | null> {
    return this.database.withTenant(tenantId, (tx) => this.products.find(tx, id));
  }

  private async toProduct(stored: StoredProduct): Promise<Product> {
    const { id, name, description, priceCents, isAvailable } = stored;
    const photos = await Promise.all(
      stored.images.map(async (photo) => ({
        id: photo.id,
        url: await this.photos.getUrl(photo.s3Key),
      })),
    );
    return { id, name, description, priceCents, isAvailable, photos };
  }
}
