import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { UnavailableError, ValidationError, type FieldError } from '../errors/app-errors.js';
import type { Actor } from './actor.js';
import { hasPhotoSignature, SIGNATURE_BYTES } from './photo-content.js';
import { PHOTO_STORAGE, type PhotoFile, type PhotoStorage } from './photo-storage.js';
import type { PhotoUploadInput } from './photo.schemas.js';

const PHOTO_TYPES = ['image/jpeg', 'image/png'];
/** 10 MB, the same value as the screen. */
const MAX_PHOTO_BYTES = 10 * 1_024 * 1_024;
const MAX_SMALL_BYTES = 1_024 * 1_024;

/** How the screen sends one file. */
export interface UploadAddress {
  url: string;
  headers: Record<string, string>;
}

/** The two files of one photo, and the id that the product keeps. */
export interface PhotoUpload extends UploadAddress {
  id: string;
  small: UploadAddress;
}

/** The store comes from the session, so no id can reach the file of another one. */
export const photoKey = (tenantId: string, photoId: string) => `${tenantId}/${photoId}`;

const smallPhotoKey = (key: string) => `${key}-small`;

/** The field of the request that a refused photo came in. */
type PhotoField = 'photoIds' | 'logoPhotoId';

@Injectable()
export class PhotosService {
  private readonly log = new Logger(PhotosService.name);

  constructor(@Inject(PHOTO_STORAGE) private readonly storage: PhotoStorage) {}

  async authorize(actor: Actor, { small, ...file }: PhotoUploadInput): Promise<PhotoUpload> {
    this.assertAccepted(actor, file, small.size);
    const id = randomUUID();
    const key = photoKey(actor.tenantId, id);
    const copy = { ...small, contentType: 'image/jpeg' };
    return {
      id,
      ...(await this.authorizeFile(key, file)),
      small: await this.authorizeFile(smallPhotoKey(key), copy),
    };
  }

  /** The two files of each photo must have arrived and begin as one. Never in a transaction. */
  async assertUploaded(
    actor: Actor,
    photoIds: string[],
    field: PhotoField = 'photoIds',
  ): Promise<void> {
    await Promise.all(photoIds.map((photoId) => this.assertPhoto(actor, photoId, field)));
  }

  getUrl(key: string): Promise<string> {
    return this.storage.getUrl(key);
  }

  /** The address of the small copy of a photo, from the key of the photo. */
  getSmallUrl(key: string): Promise<string> {
    return this.storage.getUrl(smallPhotoKey(key));
  }

  /** The address of the small copy of the logo, or `null` for a store without one. */
  async findLogoUrl(tenantId: string, photoId: string | null): Promise<string | null> {
    return photoId && this.getSmallUrl(photoKey(tenantId, photoId));
  }

  /** Records the refusal of a photo, and returns the error to throw. */
  refuse(
    { tenantId, userId }: Actor,
    photoId?: string,
    field: PhotoField = 'photoIds',
  ): ValidationError {
    this.log.warn({ tenantId, userId, ...(photoId && { photoId }) }, 'photo refused');
    return new ValidationError([{ path: field, code: 'INVALID_PHOTO' }]);
  }

  private async authorizeFile(key: string, file: PhotoFile): Promise<UploadAddress> {
    const url = await this.storage.authorizeUpload(key, file);
    const headers = { 'Content-Type': file.contentType, 'x-amz-checksum-sha256': file.sha256 };
    return { url, headers };
  }

  private async assertPhoto(actor: Actor, photoId: string, field: PhotoField): Promise<void> {
    const key = photoKey(actor.tenantId, photoId);
    const starts = await Promise.all([key, smallPhotoKey(key)].map((file) => this.readStart(file)));
    if (!starts.every((start) => start && hasPhotoSignature(start))) {
      throw this.refuse(actor, photoId, field);
    }
  }

  private async readStart(key: string): Promise<Uint8Array | null> {
    try {
      return await this.storage.readStart(key, SIGNATURE_BYTES);
    } catch (error) {
      this.log.error({ err: error }, 'photo storage unavailable');
      throw new UnavailableError('PHOTO_STORAGE_UNAVAILABLE');
    }
  }

  private assertAccepted(actor: Actor, { contentType, size }: PhotoFile, smallSize: number): void {
    const fields: FieldError[] = [];
    if (!PHOTO_TYPES.includes(contentType)) {
      fields.push({ path: 'contentType', code: 'INVALID_PHOTO_TYPE' });
    }
    if (size > MAX_PHOTO_BYTES) fields.push({ path: 'size', code: 'PHOTO_TOO_LARGE' });
    if (smallSize > MAX_SMALL_BYTES) fields.push({ path: 'small.size', code: 'PHOTO_TOO_LARGE' });
    if (fields.length === 0) return;

    this.log.warn({ tenantId: actor.tenantId, userId: actor.userId }, 'photo refused');
    throw new ValidationError(fields);
  }
}
