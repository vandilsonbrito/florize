// No imports: its test gives this file to the browser as it is.

/** A photo ready to be sent. */
export interface PreparedPhoto {
  file: Blob;
  contentType: string;
  /** In base64, of the bytes that are sent. */
  sha256: string;
  /** A JPG of the same picture, for the lists of the storefront. */
  small: { file: Blob; sha256: string };
}

const LARGEST_SIDE = 1600;
const SMALL_SIDE = 480;
const JPG_QUALITY = 0.85;
// The small one is what a list downloads many of, on a phone.
const SMALL_QUALITY = 0.8;

// The first bytes of each format, the same that the api checks.
const SIGNATURES = [
  ['image/jpeg', [0xff, 0xd8, 0xff]],
  ['image/png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
] as const;

/** Opens the chosen file, reduces a large photo and computes its hash. */
export async function preparePhoto(file: File): Promise<PreparedPhoto | { error: string }> {
  const contentType = await readContentType(file);
  // Turned as the camera says, and refused when the browser cannot open it all.
  const bitmap = contentType && (await createImageBitmap(file).catch(() => null));
  if (!bitmap) return { error: `${file.name} não é JPG nem PNG` };

  const side = Math.max(bitmap.width, bitmap.height);
  const sent = side > LARGEST_SIDE ? await draw(bitmap, LARGEST_SIDE / side, contentType) : file;
  const small = await draw(bitmap, Math.min(1, SMALL_SIDE / side), 'image/jpeg', SMALL_QUALITY);
  bitmap.close();
  return {
    file: sent,
    contentType,
    sha256: await hash(sent),
    small: { file: small, sha256: await hash(small) },
  };
}

async function readContentType(file: File): Promise<string | null> {
  const start = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const found = SIGNATURES.find(([, bytes]) => bytes.every((byte, index) => start[index] === byte));
  return found ? found[0] : null;
}

function draw(
  bitmap: ImageBitmap,
  scale: number,
  type: string,
  quality = JPG_QUALITY,
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  // A JPG has no transparency: without this, what was transparent would be black.
  if (type === 'image/jpeg') {
    context.fillStyle = 'white';
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The canvas gave no file'))),
      type,
      quality,
    );
  });
}

async function hash(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return btoa(String.fromCharCode(...new Uint8Array(digest)));
}
