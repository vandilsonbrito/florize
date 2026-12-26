import { sendToApi } from '../../../lib/api-client';
import { getFailureMessage } from '../../../lib/error-messages';
import type { PreparedPhoto } from './prepare-photo';

// The time for which an authorization is valid.
const TIMEOUT_MS = 5 * 60_000;
// Not less: on a slow network the browser can go a long while without telling the progress.
const STALL_MS = 60_000;

const NO_ANSWER = 'A conexão caiu ou o armazenamento não respondeu.';

interface UploadAddress {
  url: string;
  headers: Record<string, string>;
}

interface Authorization extends UploadAddress {
  id: string;
  small: UploadAddress;
}

/** Asks the api for an authorization and sends the two files straight to the storage. */
export async function uploadPhoto(
  { file, contentType, sha256, small }: PreparedPhoto,
  onPercent: (percent: number) => void,
): Promise<{ photoId: string } | { reason: string }> {
  let authorization: Authorization | undefined;
  const failure = await sendToApi(
    'POST',
    '/api/v1/product-photos',
    {
      contentType,
      size: file.size,
      sha256,
      small: { size: small.file.size, sha256: small.sha256 },
    },
    (body) => (authorization = body as Authorization),
  );
  if (failure) return { reason: getFailureMessage(failure, 'enviar a foto') };

  // The small one first. The percentage on the screen is the one of the photo.
  const isSent =
    (await putFile(authorization!.small, small.file)) &&
    (await putFile(authorization!, file, onPercent));
  return isSent ? { photoId: authorization!.id } : { reason: NO_ANSWER };
}

/** With `XMLHttpRequest`, because `fetch` does not tell how much was sent. */
function putFile(
  { url, headers }: UploadAddress,
  file: Blob,
  onPercent: (percent: number) => void = () => {},
): Promise<boolean> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open('PUT', url);
    for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);
    request.timeout = TIMEOUT_MS;
    let stall: ReturnType<typeof setTimeout>;
    const waitForProgress = () => {
      clearTimeout(stall);
      stall = setTimeout(() => request.abort(), STALL_MS);
    };
    request.upload.onprogress = ({ loaded, total }) => {
      waitForProgress();
      onPercent(Math.round((loaded / total) * 100));
    };
    // Called after a success, an error, a timeout and an abort. Without an answer, the status is 0.
    request.onloadend = () => {
      clearTimeout(stall);
      resolve(request.status >= 200 && request.status < 300);
    };
    request.send(file);
    waitForProgress();
  });
}
