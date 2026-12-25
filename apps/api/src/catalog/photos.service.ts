import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { UnavailableError, ValidationError, type FieldError } from '../shared/errors/app-errors.js';
import type { Actor } from './actor.js';
import { hasPhotoSignature, SIGNATURE_BYTES } from './photo-content.js';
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

  /** Each file must have arrived and begin as a photo. Never inside a transaction. */
  async assertUploaded(actor: Actor, photoIds: string[]): Promise<void> {
    await Promise.all(photoIds.map((photoId) => this.assertPhoto(actor, photoId)));
  }

  getUrl(key: string): Promise<string> {
    return this.storage.getUrl(key);
  }

  /** Records the refusal of a photo of a product, and returns the error to throw. */
  refuse({ tenantId, userId }: Actor, photoId?: string): ValidationError {
    this.log.warn({ tenantId, userId, ...(photoId && { photoId }) }, 'photo refused');
    return new ValidationError([{ path: 'photoIds', code: 'INVALID_PHOTO' }]);
  }

  private async assertPhoto(actor: Actor, photoId: string): Promise<void> {
    const start = await this.readStart(photoKey(actor.tenantId, photoId));
    if (!start || !hasPhotoSignature(start)) throw this.refuse(actor, photoId);
  }

  private async readStart(key: string): Promise<Uint8Array | null> {
    try {
      return await this.storage.readStart(key, SIGNATURE_BYTES);
    } catch (error) {
      this.log.error({ err: error }, 'photo storage unavailable');
      throw new UnavailableError('PHOTO_STORAGE_UNAVAILABLE');
    }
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
