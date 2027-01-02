import { Injectable } from '@nestjs/common';
import { DatabaseService, type TenantTransaction } from '../shared/database/database.service.js';
import { NotFoundError } from '../shared/errors/app-errors.js';
import { PhotosService } from '../shared/photos/photos.service.js';
import { ProductRepository } from './product.repository.js';

/** What an order needs to know about each of its products. */
export interface OrderProduct {
  id: string;
  name: string;
  priceCents: number;
  isOnSale: boolean;
}

@Injectable()
export class OrderProductsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly photos: PhotosService,
    private readonly products: ProductRepository,
  ) {}

  /**
   * It works in the transaction of who calls. A product that the store never had refuses all of
   * them; one that left the sale is given back, so that the order can name it.
   */
  async read(tx: TenantTransaction, ids: string[]): Promise<OrderProduct[]> {
    const asked = [...new Set(ids)];
    const products = await this.products.listForOrder(tx, asked);
    if (products.length !== asked.length) throw new NotFoundError();
    return products.map(({ isAvailable, archivedAt, ...product }) => ({
      ...product,
      isOnSale: isAvailable && archivedAt === null,
    }));
  }

  /** The address of the current photo of each product, by its id. Without one, it is left out. */
  async findPhotoUrls(tenantId: string, ids: string[]): Promise<Map<string, string>> {
    const photos = await this.database.withTenant(tenantId, (tx) =>
      this.products.listFirstPhotos(tx, [...new Set(ids)]),
    );
    const urls = await Promise.all(
      photos.map(
        async ({ productId, s3Key }) => [productId, await this.photos.getSmallUrl(s3Key)] as const,
      ),
    );
    return new Map(urls);
  }
}
