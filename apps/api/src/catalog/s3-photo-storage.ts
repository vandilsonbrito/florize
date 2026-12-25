import { GetObjectCommand, NoSuchKey, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Inject, Injectable } from '@nestjs/common';
import { ENV, type ApiEnv } from '../shared/config/env.js';
import type { PhotoFile, PhotoStorage } from './photo-storage.js';

const UPLOAD_SECONDS = 300;
const HOUR_MS = 3_600_000;
const READ_SECONDS = 7_200;

// With one retry, a storage that does not answer is given up in about 6 seconds.
const ATTEMPT_MS = 3_000;
const MAX_ATTEMPTS = 2;

@Injectable()
export class S3PhotoStorage implements PhotoStorage {
  private readonly bucket: string;
  /** Reads the files. */
  private readonly reader: S3Client;
  /** Only signs: the signature includes the address, which must be the one the browser uses. */
  private readonly signer: S3Client;

  constructor(@Inject(ENV) env: ApiEnv) {
    this.bucket = env.S3_BUCKET;
    this.reader = createClient(env.S3_REGION, env.S3_ENDPOINT);
    this.signer = createClient(env.S3_REGION, env.S3_PUBLIC_ENDPOINT ?? env.S3_ENDPOINT);
  }

  authorizeUpload(key: string, { contentType, size, sha256 }: PhotoFile): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
      ContentLength: size,
      ChecksumSHA256: sha256,
    });
    // Without these two, the type, the size and the SHA-256 may stay out of the signature.
    return getSignedUrl(this.signer, command, {
      expiresIn: UPLOAD_SECONDS,
      signableHeaders: new Set(['content-type', 'content-length', 'host']),
      unhoistableHeaders: new Set(['x-amz-checksum-sha256']),
    });
  }

  async readStart(key: string, bytes: number): Promise<Uint8Array | null> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
      Range: `bytes=0-${bytes - 1}`,
    });
    try {
      const { Body } = await this.reader.send(command);
      return await Body!.transformToByteArray();
    } catch (error) {
      if (error instanceof NoSuchKey) return null;
      throw error;
    }
  }

  getUrl(key: string): Promise<string> {
    const command = new GetObjectCommand({ Bucket: this.bucket, Key: key });
    // Signed from the start of the hour, the address stays the same and the browser keeps the photo.
    const signingDate = new Date(Math.floor(Date.now() / HOUR_MS) * HOUR_MS);
    return getSignedUrl(this.signer, command, { signingDate, expiresIn: READ_SECONDS });
  }
}

/** The credentials come from the standard variables of AWS or, on EC2, from the machine. */
function createClient(region: string, endpoint?: string): S3Client {
  return new S3Client({
    region,
    // A storage of our own has no address per bucket.
    ...(endpoint && { endpoint, forcePathStyle: true }),
    maxAttempts: MAX_ATTEMPTS,
    requestHandler: {
      connectionTimeout: ATTEMPT_MS,
      requestTimeout: ATTEMPT_MS,
      throwOnRequestTimeout: true,
    },
  });
}
