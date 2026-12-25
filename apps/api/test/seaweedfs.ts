import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ListObjectsV2Command, S3Client } from '@aws-sdk/client-s3';
import { GenericContainer } from 'testcontainers';
import { findFreePort } from './free-port.js';

// The same image as the local environment.
export const SEAWEEDFS_IMAGE = 'chrislusf/seaweedfs:4.59';

export const STORAGE_CREDENTIALS = {
  AWS_ACCESS_KEY_ID: 'test-only-access-key',
  AWS_SECRET_ACCESS_KEY: 'test-only-secret-key',
};

const BUCKET = 'test-photos';
const PORT = 8333;
const START_LIMIT_MS = 60_000;

const run = promisify(execFile);

export interface TestStorage {
  /** The variables that the api needs to reach this storage. */
  env: { S3_BUCKET: string; S3_REGION: string; S3_ENDPOINT: string };
  /** The server keeps its connections open and stops answering. */
  freeze(): Promise<void>;
  unfreeze(): Promise<void>;
  /** The server closes its connections and refuses new ones. The data and the port are kept. */
  shutDown(): Promise<void>;
  startAgain(): Promise<void>;
  stop(): Promise<void>;
}

/** Starts a disposable SeaweedFS, which speaks the protocol of S3. */
export async function startSeaweedfs(): Promise<TestStorage> {
  const port = await findFreePort();
  const container = await new GenericContainer(SEAWEEDFS_IMAGE)
    .withCommand(['mini', '-dir=/data'])
    .withEnvironment({ ...STORAGE_CREDENTIALS, S3_BUCKET: BUCKET })
    .withExposedPorts({ container: PORT, host: port })
    .start();
  const env = {
    S3_BUCKET: BUCKET,
    S3_REGION: 'us-east-1',
    S3_ENDPOINT: `http://127.0.0.1:${port}`,
  };
  await waitForBucket(env.S3_ENDPOINT);

  const docker = async (command: string) => {
    await run('docker', [command, container.getId()]);
  };

  return {
    env,
    freeze: () => docker('pause'),
    unfreeze: () => docker('unpause'),
    shutDown: () => docker('kill'),
    async startAgain() {
      await docker('start');
      await waitForBucket(env.S3_ENDPOINT);
    },
    async stop() {
      await container.stop();
    },
  };
}

/** The port opens before the server has finished starting: only the bucket shows that it has. */
async function waitForBucket(endpoint: string): Promise<void> {
  const client = new S3Client({
    endpoint,
    region: 'us-east-1',
    forcePathStyle: true,
    credentials: {
      accessKeyId: STORAGE_CREDENTIALS.AWS_ACCESS_KEY_ID,
      secretAccessKey: STORAGE_CREDENTIALS.AWS_SECRET_ACCESS_KEY,
    },
  });
  const deadline = Date.now() + START_LIMIT_MS;
  for (;;) {
    try {
      await client.send(new ListObjectsV2Command({ Bucket: BUCKET }));
      break;
    } catch (error) {
      if (Date.now() > deadline) throw error;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  client.destroy();
}
