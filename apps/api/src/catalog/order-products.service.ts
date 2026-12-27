import { Injectable } from '@nestjs/common';
import type { TenantTransaction } from '../shared/database/database.service.js';
import { NotFoundError } from '../shared/errors/app-errors.js';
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
  constructor(private readonly products: ProductRepository) {}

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
}
