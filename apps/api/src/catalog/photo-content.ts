const JPG = [0xff, 0xd8, 0xff];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** How much of a file tells what it is. */
export const SIGNATURE_BYTES = PNG.length;

/** Whether the file begins as a JPG or a PNG does, whatever its name and type say. */
export function hasPhotoSignature(bytes: Uint8Array): boolean {
  return [JPG, PNG].some((signature) => signature.every((byte, index) => bytes[index] === byte));
}
