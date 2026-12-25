import { loadEnv } from '../src/shared/config/env.js';

/** Fake, only for the tests. */
export const TEST_LINK_TOKEN_SECRET = 'test-only-fake-link-token-secret';

/** The environment of the api with what every test needs, and what the test gives. */
export const loadTestEnv = (values: NodeJS.ProcessEnv) =>
  loadEnv({ LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET, ...values });
