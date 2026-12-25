import { createHash } from 'node:crypto';
import type { IncomingHttpHeaders } from 'node:http';
import type { Answer } from './fake-api';

/** Where the fake storage takes the files, in the same server of the fake api. */
export const STORAGE_PATH = '/storage/';

export const STORAGE_CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'PUT',
  'Access-Control-Allow-Headers': 'Content-Type, x-amz-checksum-sha256',
};

/** `POST /product-photos`, as in `produtos/design.md`. The id is the end of the address. */
export function authorizePhoto(body: string, url: string): Answer {
  const { contentType, sha256 } = JSON.parse(body) as { contentType: string; sha256: string };
  return {
    status: 201,
    body: {
      id: url.split('/').at(-1),
      url,
      headers: { 'Content-Type': contentType, 'x-amz-checksum-sha256': sha256 },
    },
  };
}

/** As S3, it refuses a file that is not the authorized one. */
export function answerStorage(method: string, headers: IncomingHttpHeaders, bytes: Buffer): Answer {
  if (method === 'OPTIONS') return { status: 204 };
  const sha256 = createHash('sha256').update(bytes).digest('base64');
  return { status: headers['x-amz-checksum-sha256'] === sha256 ? 200 : 400 };
}
