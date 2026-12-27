import { Module } from '@nestjs/common';
import { OrderProductsService } from './order-products.service.js';
import { PHOTO_STORAGE } from './photo-storage.js';
import { PhotosController } from './photos.controller.js';
import { PhotosService } from './photos.service.js';
import { ProductRepository } from './product.repository.js';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';
import { S3PhotoStorage } from './s3-photo-storage.js';
import { StorefrontProductsController } from './storefront-products.controller.js';
import { StorefrontProductsService } from './storefront-products.service.js';

/** What each store sells. */
@Module({
  controllers: [ProductsController, PhotosController, StorefrontProductsController],
  providers: [
    ProductsService,
    ProductRepository,
    PhotosService,
    StorefrontProductsService,
    OrderProductsService,
    { provide: PHOTO_STORAGE, useClass: S3PhotoStorage },
  ],
  exports: [OrderProductsService],
})
export class CatalogModule {}
