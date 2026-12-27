import { loadEnv } from '../src/shared/config/env.js';

/** Fake, only for the tests. */
export const TEST_LINK_TOKEN_SECRET = 'test-only-fake-link-token-secret';

export const TEST_PAYMENT = { PAYMENT_PROVIDER: 'simulated' };

/** Fake: a test that reaches the storage gives its own address. */
export const TEST_STORAGE = { S3_BUCKET: 'test-only-bucket', S3_REGION: 'us-east-1' };

/** Closed: no test reaches the real ViaCEP. A test that needs one gives its own address. */
const TEST_VIACEP = { VIACEP_URL: 'http://127.0.0.1:9' };

/** The environment of the api with what every test needs, and what the test gives. */
export const loadTestEnv = (values: NodeJS.ProcessEnv) =>
  loadEnv({
    LINK_TOKEN_SECRET: TEST_LINK_TOKEN_SECRET,
    ...TEST_PAYMENT,
    ...TEST_STORAGE,
    ...TEST_VIACEP,
    ...values,
  });
