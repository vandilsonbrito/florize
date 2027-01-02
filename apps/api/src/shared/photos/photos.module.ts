import { Module } from '@nestjs/common';
import { PHOTO_STORAGE } from './photo-storage.js';
import { PhotosService } from './photos.service.js';
import { S3PhotoStorage } from './s3-photo-storage.js';

/** The files of the photos. It needs variables that only the api has: the worker must not load it. */
@Module({
  providers: [PhotosService, { provide: PHOTO_STORAGE, useClass: S3PhotoStorage }],
  exports: [PhotosService],
})
export class PhotosModule {}
