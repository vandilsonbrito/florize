// Starts the whole local environment: node scripts/up.ts
// Only what comes with Node.js is used, so a new clone needs no installation.
import { execFile } from 'node:child_process';
import { connect } from 'node:net';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DOCKER_ANSWER_LIMIT_MS = 30_000;

/** The variable that changes each published port, by service and port inside the container. */
const PORT_VARIABLES: Record<string, string> = {
  'web:3000': 'WEB_PORT',
  'api:3001': 'API_PORT',
  'postgres:5432': 'POSTGRES_PORT',
  'mailpit:8025': 'MAILPIT_UI_PORT',
  'mailpit:1025': 'MAILPIT_SMTP_PORT',
  'seaweedfs:8333': 'S3_PORT',
};

interface PublishedPort {
  number: number;
  variable: string;
}

/** A failure with a known cause: the message is enough, without a stack. */
class ExpectedError extends Error {}

try {
  await checkDocker();
  await checkPorts(await readPorts());
} catch (error) {
  if (!(error instanceof ExpectedError)) throw error;
  console.error(`\n${error.message}`);
  process.exitCode = 1;
}

async function checkDocker(): Promise<void> {
  try {
    const args = ['version', '--format', '{{.Server.Version}}'];
    await run('docker', args, { timeout: DOCKER_ANSWER_LIMIT_MS });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new ExpectedError(
        'O Docker precisa estar ligado, mas não foi encontrado nesta máquina. Instale o Docker, ligue-o e rode o comando de novo.',
      );
    }
    throw new ExpectedError(
      `O Docker precisa estar ligado. Ligue-o e rode o comando de novo.\nResposta do Docker: ${reasonOf(error)}`,
    );
  }
  await run('docker', ['compose', 'version']).catch((error: unknown) => {
    throw new ExpectedError(`O Docker Compose não foi encontrado: ${reasonOf(error)}`);
  });
}

/** Asks Docker Compose, which also reads a .env file, instead of repeating its rules here. */
async function readPorts(): Promise<PublishedPort[]> {
  const config = await compose('config', '--format', 'json').catch((error: unknown) => {
    throw new ExpectedError(`A configuração do ambiente é inválida: ${reasonOf(error)}`);
  });
  const { services } = JSON.parse(config) as {
    services: Record<string, { ports?: { target: number; published: string }[] }>;
  };
  return Object.entries(services).flatMap(([service, { ports = [] }]) =>
    ports.map(({ target, published }) => ({
      number: Number(published),
      variable: PORT_VARIABLES[`${service}:${target}`] ?? '',
    })),
  );
}

async function checkPorts(ports: PublishedPort[]): Promise<void> {
  const ours = await readPortsOfThisEnvironment();
  const problems: string[] = [];
  for (const { number, variable } of ports) {
    if (ours.has(number) || !(await isInUse(number))) continue;
    problems.push(
      `A porta ${number} já está em uso. Libere a porta ou escolha outra na variável ${variable}.`,
    );
  }
  if (problems.length > 0) throw new ExpectedError(problems.join('\n'));
}

/** When the environment is already on, its own containers are the ones using the ports. */
async function readPortsOfThisEnvironment(): Promise<Set<number>> {
  const containers = (await compose('ps', '--format', 'json')).split('\n').filter(Boolean);
  return new Set(
    containers.flatMap((line) => {
      const { Publishers } = JSON.parse(line) as { Publishers: { PublishedPort: number }[] | null };
      return (Publishers ?? []).map(({ PublishedPort }) => PublishedPort);
    }),
  );
}

/**
 * Connects instead of trying to listen: macOS lets two programs listen on the same port when only
 * one of them asks for a specific address.
 */
async function isInUse(port: number): Promise<boolean> {
  const answers = await Promise.all(['127.0.0.1', '::1'].map((host) => accepts(host, port)));
  return answers.includes(true);
}

function accepts(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = connect({ host, port });
    const answer = (inUse: boolean) => {
      socket.destroy();
      resolve(inUse);
    };
    socket.once('connect', () => answer(true));
    socket.once('error', () => answer(false));
  });
}

async function compose(...args: string[]): Promise<string> {
  const options = { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 };
  return (await run('docker', ['compose', ...args], options)).stdout;
}

/** The last line that the command wrote about its failure. */
function reasonOf(error: unknown): string {
  const { stderr = '', message } = error as Error & { stderr?: string };
  return stderr.trim().split('\n').at(-1) || message;
}
