import { expect, it } from 'vitest';
import packageJson from '../package.json' with { type: 'json' };

it('starts the worker together with the api in development', () => {
  const { scripts } = packageJson;

  expect(scripts.dev).toContain('pnpm run "/^dev:/"');
  expect(scripts['dev:start']).toMatch(/ dist\/main\.js$/);
  expect(scripts['dev:worker']).toMatch(/ dist\/worker\.js$/);
});
