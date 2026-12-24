import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const OTHER_MODULE = /may not import this one/;
const NOT_THE_INDEX = /Import only the index\.js/;
const OUTSIDE_THE_DOMAIN = /The domain imports only itself/;
const QUERY = /Only a \*\.repository\.ts file queries/;

/** The configuration of the project, without the rules that need the types of a file that exists. */
const eslint = new ESLint({
  cwd: ROOT,
  overrideConfig: {
    languageOptions: { parserOptions: { projectService: false } },
    rules: {
      '@typescript-eslint/no-floating-promises': 'off',
      '@typescript-eslint/no-misused-promises': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
    },
  },
});

/** Lints the text as if it were a file of the api, and returns what was refused. */
async function lint(file: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: join(ROOT, 'apps/api/src', file) });
  return (result?.messages ?? []).map(({ message }) => message);
}

const importFrom = (path: string) => `import { something } from '${path}';`;

describe('boundaries of the modules', () => {
  it.each([
    ['identity/accounts.service.ts', '../shared/errors/app-errors.js'],
    ['identity/accounts.service.ts', './account.repository.js'],
    ['tenants/access.guard.ts', '../identity/index.js'],
    ['catalog/products.service.ts', '../tenants/index.js'],
    ['scheduling/application/reserve-slot.ts', '../../tenants/index.js'],
    ['orders/application/create-order.ts', '../../catalog/index.js'],
    ['orders/application/create-order.ts', '../../scheduling/index.js'],
    ['orders/application/create-order.ts', '../../payments/index.js'],
    ['orders/application/create-order.ts', '../../tenants/index.js'],
    ['orders/application/create-order.ts', '../domain/order-status.js'],
    ['payments/infrastructure/asaas.ts', '../../shared/config/env.js'],
    ['notifications/order-emails.ts', '../orders/index.js'],
    ['notifications/order-emails.ts', '../tenants/index.js'],
    ['notifications/order-emails.ts', '../identity/index.js'],
    ['health/health.controller.ts', '../shared/database/database.service.js'],
  ])('lets %s import %s', async (file, path) => {
    expect(await lint(file, importFrom(path))).toEqual([]);
  });

  it.each([
    ['identity/accounts.service.ts', '../tenants/index.js'],
    ['payments/application/pay.ts', '../../orders/index.js'],
    ['tenants/stores.service.ts', '../scheduling/index.js'],
    ['catalog/products.service.ts', '../identity/index.js'],
    ['scheduling/application/reserve-slot.ts', '../../orders/index.js'],
    ['orders/application/create-order.ts', '../../identity/index.js'],
    ['notifications/order-emails.ts', '../payments/index.js'],
    ['shared/http/access.ts', '../../tenants/index.js'],
    ['tenants/stores.service.ts', '../health/index.js'],
  ])('refuses a module outside the table: %s imports %s', async (file, path) => {
    const messages = await lint(file, importFrom(path));

    expect(messages).toEqual([expect.stringMatching(OTHER_MODULE)]);
  });

  it('refuses a type and a re-export too', async () => {
    const file = 'identity/index.ts';

    for (const code of [
      `import type { Store } from '../tenants/index.js';`,
      `export * from '../tenants/index.js';`,
      `export { Store } from '../tenants/index.js';`,
    ]) {
      expect(await lint(file, code), code).toEqual([expect.stringMatching(OTHER_MODULE)]);
    }
  });

  it.each([
    ['tenants/access.guard.ts', '../identity/sessions.service.js'],
    ['orders/application/create-order.ts', '../../scheduling/application/reserve-slot.js'],
  ])('refuses the inside of an allowed module: %s imports %s', async (file, path) => {
    const messages = await lint(file, importFrom(path));

    expect(messages).toEqual([expect.stringMatching(NOT_THE_INDEX)]);
  });

  it.each(['./order-status.js', '../../shared/errors/app-errors.js'])(
    'lets the domain import %s',
    async (path) => {
      expect(await lint('orders/domain/order.ts', importFrom(path))).toEqual([]);
    },
  );

  it.each([
    '../application/create-order.js',
    '../infrastructure/order.repository.js',
    '../presentation/orders.controller.js',
    '../../catalog/index.js',
    '../../shared/database/database.service.js',
    '@nestjs/common',
  ])('refuses that the domain imports %s', async (path) => {
    const messages = await lint('orders/domain/order.ts', importFrom(path));

    expect(messages).toEqual([expect.stringMatching(OUTSIDE_THE_DOMAIN)]);
  });

  const QUERIES = [
    'export const find = (tx) => tx.client.user.findMany();',
    'export const find = ({ client }) => client.user.findMany();',
    'export const find = (tx) => tx.client.$queryRaw`SELECT 1`;',
  ];

  it.each([
    'identity/accounts.service.ts',
    'orders/application/create-order.ts',
    'orders/domain/order.ts',
    'shared/outbox/outbox.service.ts',
  ])('refuses a query in %s', async (file) => {
    for (const code of QUERIES) {
      expect(await lint(file, code), code).toEqual([expect.stringMatching(QUERY)]);
    }
  });

  it.each([
    'identity/account.repository.ts',
    'orders/infrastructure/order.repository.ts',
    'shared/database/database.service.ts',
  ])('lets %s query the database', async (file) => {
    for (const code of QUERIES) expect(await lint(file, code), code).toEqual([]);
  });
});
