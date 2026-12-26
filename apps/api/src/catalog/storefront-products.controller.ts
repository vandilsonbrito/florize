import { Controller, Get, Param, Query } from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../shared/http/access.js';
import { idPipe } from '../shared/http/id-param.js';
import type { Page } from '../shared/http/pagination.js';
import { storefrontListSchema, type StorefrontListQuery } from './product.schemas.js';
import {
  StorefrontProductsService,
  type StorefrontProduct,
  type StorefrontProductDetails,
} from './storefront-products.service.js';

/** What a published store sells, open to anyone. The store is the one of the address. */
@Access('storefront')
@Controller('stores/:slug/products')
export class StorefrontProductsController {
  constructor(private readonly products: StorefrontProductsService) {}

  @Get()
  list(
    @Current() { store }: CurrentAccess,
    @Query({ schema: storefrontListSchema }) query: StorefrontListQuery,
  ): Promise<Page<StorefrontProduct>> {
    return this.products.list(store!.tenantId, query);
  }

  @Get(':id')
  find(
    @Current() { store }: CurrentAccess,
    @Param('id', idPipe) id: string,
  ): Promise<StorefrontProductDetails> {
    return this.products.get(store!.tenantId, id);
  }
}
