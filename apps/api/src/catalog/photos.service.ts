import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { ValidationError, type FieldError } from '../shared/errors/app-errors.js';
import type { Actor } from './actor.js';
import { PHOTO_STORAGE, type PhotoStorage } from './photo-storage.js';
import type { PhotoUploadInput } from './photo.schemas.js';

const PHOTO_TYPES = ['image/jpeg', 'image/png'];
/** 10 MB, the same value as the screen. */
const MAX_PHOTO_BYTES = 10 * 1_024 * 1_024;

/** How the screen sends one file, and the id that the product keeps. */
export interface PhotoUpload {
  id: string;
  url: string;
  headers: Record<string, string>;
}

/** The store comes from the session, so no id can reach the file of another one. */
export const photoKey = (tenantId: string, photoId: string) => `${tenantId}/${photoId}`;

@Injectable()
export class PhotosService {
  private readonly log = new Logger(PhotosService.name);

  constructor(@Inject(PHOTO_STORAGE) private readonly storage: PhotoStorage) {}

  async authorize(actor: Actor, file: PhotoUploadInput): Promise<PhotoUpload> {
    this.assertAccepted(actor, file);
    const id = randomUUID();
    const url = await this.storage.authorizeUpload(photoKey(actor.tenantId, id), file);
    const headers = { 'Content-Type': file.contentType, 'x-amz-checksum-sha256': file.sha256 };
    return { id, url, headers };
  }

  private assertAccepted(actor: Actor, { contentType, size }: PhotoUploadInput): void {
    const fields: FieldError[] = [];
    if (!PHOTO_TYPES.includes(contentType)) {
      fields.push({ path: 'contentType', code: 'INVALID_PHOTO_TYPE' });
    }
    if (size > MAX_PHOTO_BYTES) fields.push({ path: 'size', code: 'PHOTO_TOO_LARGE' });
    if (fields.length === 0) return;

    this.log.warn({ tenantId: actor.tenantId, userId: actor.userId }, 'photo refused');
    throw new ValidationError(fields);
  }
}
