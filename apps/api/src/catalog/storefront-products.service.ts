import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../shared/database/database.service.js';
import { NotFoundError } from '../shared/errors/app-errors.js';
import { toSkipTake, type Page } from '../shared/http/pagination.js';
import { PhotosService } from '../shared/photos/photos.service.js';
import { ProductRepository, type OnSaleProduct } from './product.repository.js';
import type { StorefrontListQuery } from './product.schemas.js';

/** What anyone reads of a product in a list: these fields and no other. */
export interface StorefrontProduct {
  id: string;
  name: string;
  priceCents: number;
  photoUrl: string;
}

/** What anyone reads on the page of a product. */
export interface StorefrontProductDetails {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  photos: { id: string; url: string }[];
}

@Injectable()
export class StorefrontProductsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly photos: PhotosService,
    private readonly products: ProductRepository,
  ) {}

  async list(
    tenantId: string,
    { ids, ...page }: StorefrontListQuery,
  ): Promise<Page<StorefrontProduct>> {
    const found = await this.database.withTenant(tenantId, async (tx) => ({
      rows: await this.products.listOnSale(tx, toSkipTake(page), ids),
      totalItems: await this.products.countOnSale(tx, ids),
    }));
    const items = await Promise.all(found.rows.map((row) => this.toListed(row)));
    return { items, ...page, totalItems: found.totalItems };
  }

  async get(tenantId: string, id: string): Promise<StorefrontProductDetails> {
    const found = await this.database.withTenant(tenantId, (tx) =>
      this.products.findOnSale(tx, id),
    );
    if (!found) throw new NotFoundError();
    const { images, ...product } = found;
    const photos = await Promise.all(
      images.map(async (photo) => ({
        id: photo.id,
        url: await this.photos.getUrl(photo.s3Key),
      })),
    );
    return { ...product, photos };
  }

  private async toListed({ photoKey, ...product }: OnSaleProduct): Promise<StorefrontProduct> {
    return { ...product, photoUrl: await this.photos.getSmallUrl(photoKey) };
  }
}
