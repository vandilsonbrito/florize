import { cp } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const BUILD = fileURLToPath(new URL('../.next/', import.meta.url));

/**
 * The standalone server leaves out the CSS and the JavaScript of the pages, and the Dockerfile does
 * the same copy. Vitest runs this once, before the test files, which use the copy at the same time.
 */
export default async function copyStaticFiles(): Promise<void> {
  // What is already there stays untouched: another run may be using it. A build starts from zero.
  await cp(`${BUILD}static`, `${BUILD}standalone/apps/web/.next/static`, {
    recursive: true,
    force: false,
  });
}
