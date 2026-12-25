import { expect, it } from 'vitest';
import packageJson from '../package.json';

it('starts the development server only on the loopback address', () => {
  expect(packageJson.scripts.dev).toMatch(/ next dev --hostname 127\.0\.0\.1$/);
});
