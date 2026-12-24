import { describe, expect, it } from 'vitest';
import { validatePhotos } from './validate-photos';

const LIMIT = 10 * 1024 * 1024;

const createFile = (name: string, type: string, size = 1) =>
  new File([new Uint8Array(size)], name, { type });

describe('validatePhotos', () => {
  it('DSYS-107 accepts JPG and PNG, up to exactly 10 MB', () => {
    const files = [
      createFile('tulipas.jpg', 'image/jpeg'),
      createFile('zinias.png', 'image/png', LIMIT),
    ];

    expect(validatePhotos(files)).toEqual({ accepted: files, rejected: [] });
  });

  it.each([
    // The browser does not know this type, and leaves it empty.
    ['tulipas.heic', ''],
    ['tulipas.webp', 'image/webp'],
    ['tulipas.pdf', 'application/pdf'],
  ])('DSYS-108 refuses %s with its name and the reason', (fileName, type) => {
    expect(validatePhotos([createFile(fileName, type)])).toEqual({
      accepted: [],
      rejected: [{ fileName, message: `${fileName} não é JPG nem PNG` }],
    });
  });

  it('DSYS-109 refuses a file with 1 byte more than 10 MB, with its name and the limit', () => {
    expect(validatePhotos([createFile('cravos.jpg', 'image/jpeg', LIMIT + 1)])).toEqual({
      accepted: [],
      rejected: [{ fileName: 'cravos.jpg', message: 'cravos.jpg passa de 10 MB' }],
    });
  });

  it('DSYS-108 gives only the type as the reason when the file is also too large', () => {
    const { rejected } = validatePhotos([createFile('tulipas.heic', '', LIMIT + 1)]);

    expect(rejected.map(({ message }) => message)).toEqual(['tulipas.heic não é JPG nem PNG']);
  });

  it('separates the good files from the bad ones, in the order they came', () => {
    const tulips = createFile('tulipas.jpg', 'image/jpeg');
    const zinnias = createFile('zinias.png', 'image/png');
    const files = [
      createFile('a.gif', 'image/gif'),
      tulips,
      createFile('b.png', 'image/png', LIMIT + 1),
      zinnias,
    ];

    const { accepted, rejected } = validatePhotos(files);

    expect(accepted).toEqual([tulips, zinnias]);
    expect(rejected.map(({ fileName }) => fileName)).toEqual(['a.gif', 'b.png']);
  });

  it('has nothing to say about an empty list', () => {
    expect(validatePhotos([])).toEqual({ accepted: [], rejected: [] });
  });
});
