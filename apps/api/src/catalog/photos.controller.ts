import { Body, Controller, Post } from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../shared/http/access.js';
import { photoUploadSchema, type PhotoUploadInput } from '../shared/photos/photo.schemas.js';
import { PhotosService, type PhotoUpload } from '../shared/photos/photos.service.js';

@Access('owner')
@Controller('product-photos')
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  @Post()
  authorize(
    @Current() { user, store }: CurrentAccess,
    @Body({ schema: photoUploadSchema }) file: PhotoUploadInput,
  ): Promise<PhotoUpload> {
    return this.photos.authorize({ tenantId: store!.tenantId, userId: user!.id }, file);
  }
}
