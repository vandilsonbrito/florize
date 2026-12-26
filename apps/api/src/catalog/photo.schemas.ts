import { z } from 'zod';

// 32 bytes written in base64, as the header of the storage takes them.
const SHA256 = /^[A-Za-z0-9+/]{43}=$/;

const size = z
  .number({ error: 'INVALID_PHOTO' })
  .int({ error: 'INVALID_PHOTO', abort: true })
  .min(1, 'INVALID_PHOTO');

const sha256 = z.string({ error: 'INVALID_PHOTO' }).regex(SHA256, 'INVALID_PHOTO');

/** The type and the size are only read here: the service refuses them, and records it. */
export const photoUploadSchema = z.object({
  contentType: z.string({ error: 'INVALID_PHOTO_TYPE' }),
  size,
  sha256,
  // The copy for the lists of the storefront, which is always a JPG.
  small: z.object({ size, sha256 }, { error: 'INVALID_PHOTO' }),
});

export type PhotoUploadInput = z.infer<typeof photoUploadSchema>;
