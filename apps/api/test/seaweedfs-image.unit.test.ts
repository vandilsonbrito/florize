import { readFile } from 'node:fs/promises';
import { expect, it } from 'vitest';
import { SEAWEEDFS_IMAGE } from './seaweedfs.js';

it('tests with the same SeaweedFS image as the local environment', async () => {
  const compose = await readFile(new URL('../../../compose.yaml', import.meta.url), 'utf8');

  expect(compose.match(/image: chrislusf\/\S+/g)).toEqual([`image: ${SEAWEEDFS_IMAGE}`]);
});
