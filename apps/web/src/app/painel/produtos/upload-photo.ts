import { sendToApi } from '../../../lib/api-client';
import { getFailureMessage } from '../../../lib/error-messages';
import type { PreparedPhoto } from './prepare-photo';

// The time for which an authorization is valid.
const TIMEOUT_MS = 5 * 60_000;

const NO_ANSWER = 'A conexão caiu ou o armazenamento não respondeu.';

interface Authorization {
  id: string;
  url: string;
  headers: Record<string, string>;
}

/** Asks the api for an authorization and sends the file straight to the storage. */
export async function uploadPhoto(
  { file, contentType, sha256 }: PreparedPhoto,
  onPercent: (percent: number) => void,
): Promise<{ photoId: string } | { reason: string }> {
  let authorization: Authorization | undefined;
  const failure = await sendToApi(
    'POST',
    '/api/v1/product-photos',
    { contentType, size: file.size, sha256 },
    (body) => (authorization = body as Authorization),
  );
  if (failure) return { reason: getFailureMessage(failure, 'enviar a foto') };

  const isSent = await putFile(authorization!, file, onPercent);
  return isSent ? { photoId: authorization!.id } : { reason: NO_ANSWER };
}

/** With `XMLHttpRequest`, because `fetch` does not tell how much was sent. */
function putFile(
  { url, headers }: Authorization,
  file: Blob,
  onPercent: (percent: number) => void,
): Promise<boolean> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open('PUT', url);
    for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);
    request.timeout = TIMEOUT_MS;
    request.upload.onprogress = ({ loaded, total }) =>
      onPercent(Math.round((loaded / total) * 100));
    // Called after a success, an error and a timeout. Without an answer, the status is 0.
    request.onloadend = () => resolve(request.status >= 200 && request.status < 300);
    request.send(file);
  });
}
