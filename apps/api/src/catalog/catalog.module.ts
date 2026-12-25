import { Module } from '@nestjs/common';
import { PHOTO_STORAGE } from './photo-storage.js';
import { PhotosController } from './photos.controller.js';
import { PhotosService } from './photos.service.js';
import { S3PhotoStorage } from './s3-photo-storage.js';

/** What each store sells. */
@Module({
  controllers: [PhotosController],
  providers: [PhotosService, { provide: PHOTO_STORAGE, useClass: S3PhotoStorage }],
})
export class CatalogModule {}
