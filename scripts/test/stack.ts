import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);

export const ROOT = fileURLToPath(new URL('../..', import.meta.url));
export const SERVICES = ['api', 'mailpit', 'postgres', 'seaweedfs', 'web', 'worker'];

/** Its own name keeps the containers, volumes and images apart from the ones in use. */
export const PROJECT = 'florize-test';
export const PORT_VARIABLES = [
  'WEB_PORT',
  'API_PORT',
  'POSTGRES_PORT',
  'MAILPIT_UI_PORT',
  'MAILPIT_SMTP_PORT',
  'S3_PORT',
] as const;

export type Ports = Record<(typeof PORT_VARIABLES)[number], number>;

export interface Container {
  Id: string;
  Image: string;
  Config: { Cmd: string[]; Env: string[]; User: string };
  HostConfig: { PortBindings: Record<string, { HostIp: string }[]> | null };
  State: { ExitCode: number; StartedAt: string; FinishedAt: string; Health?: { Status: string } };
}

export interface Stack {
  /** A copy with nothing but the versioned files, like a new clone. */
  directory: string;
  ports: Ports;
  /** Runs `docker compose` on this environment and returns what it wrote. */
  compose(...args: string[]): Promise<string>;
  /** Runs the single command. */
  up(env?: NodeJS.ProcessEnv): Promise<CommandResult>;
  /** Runs the single command, which has to work, and returns what it wrote. */
  start(): Promise<string>;
  inspect(service: string): Promise<Container>;
  /** Runs one statement as the owner of the tables. One line for each row, without a header. */
  sql(statement: string): Promise<string>;
  /** Calls the file server with a signed request. The path starts with the name of the bucket. */
  s3(path: string, ...curlArgs: string[]): Promise<string>;
  /** Removes the containers, the volumes, the images built for the test and the copy. */
  remove(): Promise<void>;
}

export async function createStack(): Promise<Stack> {
  const directory = await mkdtemp(join(tmpdir(), 'florize-clone-'));
  for (const file of await listVersionedFiles()) await cp(join(ROOT, file), join(directory, file));
  const ports = Object.fromEntries(
    await Promise.all(PORT_VARIABLES.map(async (name) => [name, await findFreePort()])),
  ) as Ports;
  // Nothing else from this machine gets in, so a variable that the environment needs is noticed.
  const env = {
    PATH: process.env.PATH,
    HOME: process.env.HOME,
    COMPOSE_PROJECT_NAME: PROJECT,
    ...Object.fromEntries(Object.entries(ports).map(([name, port]) => [name, String(port)])),
  };

  const compose = async (...args: string[]) => {
    const options = { cwd: directory, env, maxBuffer: 64 * 1024 * 1024 };
    return (await run('docker', ['compose', ...args], options)).stdout;
  };

  const removeContainers = () => compose('down', '--volumes', '--rmi', 'local', '--remove-orphans');

  const stack: Stack = {
    directory,
    ports,
    compose,
    up: (extra = {}) => up(directory, { ...env, ...extra }),
    async start() {
      const { code, output } = await stack.up();
      if (code !== 0) {
        // The containers are removed before anyone can look at them.
        const states = await compose('ps', '--all');
        const logs = await compose('logs', '--timestamps', '--tail', '40');
        throw new Error([output, states, logs].join('\n'));
      }
      return output;
    },
    async inspect(service) {
      const id = (await compose('ps', '--all', '--quiet', service)).trim();
      const { stdout } = await run('docker', ['inspect', id]);
      return (JSON.parse(stdout) as [Container])[0];
    },
    async sql(statement) {
      const url = 'postgresql://florize_migrator:local-only-migrator@127.0.0.1/florize';
      const psql = ['psql', url, '--tuples-only', '--no-align', '--command', statement];
      return (await compose('exec', '-T', 'postgres', ...psql)).trim();
    },
    async s3(path, ...curlArgs) {
      const curl = ['curl', '--silent', '--show-error', '--fail', ...curlArgs];
      const signature = ['--aws-sigv4', 'aws:amz:us-east-1:s3'];
      const user = ['--user', 'local-only-access-key:local-only-secret-key'];
      const url = `http://127.0.0.1:8333/${path}`;
      return compose('exec', '-T', 'seaweedfs', ...curl, ...signature, ...user, url);
    },
    async remove() {
      await removeContainers();
      await rm(directory, { recursive: true });
    },
  };

  // Left by a run that was interrupted.
  await removeContainers();
  return stack;
}

/** With the changes made in this machine, and without the files that Git ignores or does not know. */
export async function listVersionedFiles(): Promise<string[]> {
  const git = async (...args: string[]) =>
    (await run('git', args, { cwd: ROOT })).stdout.split('\0').filter(Boolean);
  const deleted = await git('ls-files', '--deleted', '-z');
  return (await git('ls-files', '-z')).filter((file) => !deleted.includes(file)).sort();
}

export interface CommandResult {
  code: number | null;
  output: string;
}

/** Runs the single command and returns its exit code and everything it wrote. */
export async function up(directory: string, env: NodeJS.ProcessEnv): Promise<CommandResult> {
  const child = spawn(process.execPath, [join(directory, 'scripts/up.ts')], {
    // From another directory, to show that the command does not depend on where it is called.
    cwd: tmpdir(),
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
  child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));
  const [code] = (await once(child, 'close')) as [number | null];
  return { code, output };
}

async function findFreePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}
