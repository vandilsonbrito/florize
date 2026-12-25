import { Module } from '@nestjs/common';
import { PHOTO_STORAGE } from './photo-storage.js';
import { PhotosController } from './photos.controller.js';
import { PhotosService } from './photos.service.js';
import { ProductRepository } from './product.repository.js';
import { ProductsController } from './products.controller.js';
import { ProductsService } from './products.service.js';
import { S3PhotoStorage } from './s3-photo-storage.js';

/** What each store sells. */
@Module({
  controllers: [ProductsController, PhotosController],
  providers: [
    ProductsService,
    ProductRepository,
    PhotosService,
    { provide: PHOTO_STORAGE, useClass: S3PhotoStorage },
  ],
})
export class CatalogModule {}
