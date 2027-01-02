import { Module } from '@nestjs/common';
import { PhotosModule } from '../shared/photos/photos.module.js';
import { OrderProductsService } from './order-products.service.js';
import { PhotosController } from './photos.controller.js';
import { ProductRepository } from './product.repository.js';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';
import { StorefrontProductsController } from './storefront-products.controller.js';
import { StorefrontProductsService } from './storefront-products.service.js';

/** What each store sells. */
@Module({
  imports: [PhotosModule],
  controllers: [ProductsController, PhotosController, StorefrontProductsController],
  providers: [ProductsService, ProductRepository, StorefrontProductsService, OrderProductsService],
  exports: [OrderProductsService],
})
export class CatalogModule {}
