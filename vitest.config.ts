import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['apps/**/*.unit.test.{ts,tsx}', 'scripts/test/*.unit.test.ts'],
        },
      },
      {
        test: {
          name: 'integration',
          include: ['apps/**/*.int.test.ts'],
          globalSetup: ['apps/web/test/copy-static-files.ts'],
          testTimeout: 30_000,
          hookTimeout: 120_000,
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
