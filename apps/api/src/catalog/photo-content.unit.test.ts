import { describe, expect, it } from 'vitest';
import { hasPhotoSignature } from './photo-content.js';

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const has = (bytes: number[]) => hasPhotoSignature(new Uint8Array(bytes));

describe('the content of a photo', () => {
  it('PROD-22 knows the beginning of a JPG and of a PNG', () => {
    expect(has([0xff, 0xd8, 0xff, 0x00])).toBe(true);
    expect(has(PNG)).toBe(true);
  });

  it.each([
    ['nothing', []],
    ['a JPG cut before the third byte', [0xff, 0xd8]],
    ['a PNG cut before the last byte', PNG.slice(0, 7)],
    ['a PNG with another last byte', [...PNG.slice(0, 7), 0x0b]],
    ['a GIF', [...Buffer.from('GIF89a..')]],
    ['a text', [...Buffer.from('<script>')]],
  ])('PROD-22 refuses %s', (_case, bytes) => {
    expect(has(bytes)).toBe(false);
  });
});
