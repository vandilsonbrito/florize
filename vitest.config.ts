import { configDefaults, defineConfig, type Plugin } from 'vitest/config';

/** In Next.js, importing an image gives an object. In Vite, it would give only the address. */
const nextImages: Plugin = {
  name: 'next-images',
  enforce: 'pre',
  load: (path) =>
    /\.(svg|webp|jpg|png)$/.test(path)
      ? `export default ${JSON.stringify({ src: path, width: 100, height: 100 })}`
      : null,
};

const SPEED_TEST = 'apps/web/test/storefront-speed.int.test.ts';

export default defineConfig({
  test: {
    projects: [
      {
        plugins: [nextImages],
        test: {
          name: 'unit',
          include: ['apps/**/*.unit.test.{ts,tsx}', 'scripts/test/*.unit.test.ts'],
        },
      },
      {
        test: {
          name: 'integration',
          include: ['apps/api/**/*.int.test.ts'],
          testTimeout: 30_000,
          hookTimeout: 120_000,
        },
      },
      {
        test: {
          name: 'web',
          include: ['apps/web/**/*.int.test.ts'],
          exclude: [...configDefaults.exclude, SPEED_TEST],
          globalSetup: ['apps/web/test/copy-static-files.ts'],
          testTimeout: 30_000,
          hookTimeout: 120_000,
          // Each file starts a server and a browser. They run after the tests of the api, some of
          // which measure time and fail when the machine is busy.
          sequence: { groupOrder: 1 },
          maxWorkers: '50%',
        },
      },
      {
        test: {
          name: 'web-speed',
          include: [SPEED_TEST],
          globalSetup: ['apps/web/test/copy-static-files.ts'],
          hookTimeout: 120_000,
          // Alone, after every other test: a busy machine makes the page look slower than it is.
          sequence: { groupOrder: 2 },
        },
      },
      {
        test: {
          name: 'stack',
          include: ['scripts/test/*.stack.test.ts'],
          testTimeout: 180_000,
          // The first run downloads and builds every image.
          hookTimeout: 1_200_000,
        },
      },
    ],
  },
});
