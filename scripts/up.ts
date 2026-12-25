// Starts the whole local environment: node scripts/up.ts
// Only what comes with Node.js is used, so a new clone needs no installation.
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { connect } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { readStartLimitSeconds } from './start-limit.ts';

const run = promisify(execFile);

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;
const DOCKER_ANSWER_LIMIT_MS = 30_000;
const START_LIMIT_SECONDS = readStartLimitSeconds(process.env);

/** The variable that changes each published port, by service and port inside the container. */
const PORT_VARIABLES: Record<string, string> = {
  'web:3000': 'WEB_PORT',
  'api:3001': 'API_PORT',
  'postgres:5432': 'POSTGRES_PORT',
  'mailpit:8025': 'MAILPIT_UI_PORT',
  'mailpit:1025': 'MAILPIT_SMTP_PORT',
  'seaweedfs:8333': 'S3_PORT',
};

interface Service {
  build?: object;
  pull_policy?: string;
  ports?: { target: number; published: string }[];
}

interface Port {
  number: number;
  variable: string;
}

interface Container {
  id: string;
  service: string;
  status: string;
  health?: string;
  exitCode: number;
  startedAt: string;
}

/** A failure with a known cause: the message is enough, without a stack. */
class ExpectedError extends Error {}

try {
  await checkDocker();
  const services = await readServices();
  const ports = listPorts(services);
  await checkPorts(ports);
  await prepareImages(services);
  await start();
  showAddresses(ports);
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
async function readServices(): Promise<Record<string, Service>> {
  const config = await compose('config', '--format', 'json').catch((error: unknown) => {
    throw new ExpectedError(`A configuração do ambiente é inválida: ${reasonOf(error)}`);
  });
  return (JSON.parse(config) as { services: Record<string, Service> }).services;
}

function listPorts(services: Record<string, Service>): Port[] {
  return Object.entries(services).flatMap(([service, { ports = [] }]) =>
    ports.map(({ target, published }) => ({
      number: Number(published),
      variable: PORT_VARIABLES[`${service}:${target}`] ?? '',
    })),
  );
}

async function checkPorts(ports: Port[]): Promise<void> {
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

/** Downloads and builds before the clock starts: both depend on the network and on the machine. */
async function prepareImages(services: Record<string, Service>): Promise<void> {
  const ready = Object.entries(services)
    .filter(([, { build, pull_policy }]) => build === undefined && pull_policy !== 'never')
    .map(([name]) => name);
  console.log('Baixando e construindo as imagens. A primeira vez leva alguns minutos.');
  if ((await composeOnScreen(['pull', '--policy', 'missing', ...ready])) !== 0) {
    throw new ExpectedError('Não foi possível baixar as imagens. O motivo está logo acima.');
  }
  if ((await composeOnScreen(['build'])) !== 0) {
    throw new ExpectedError('Não foi possível construir as imagens. O motivo está logo acima.');
  }
}

async function start(): Promise<void> {
  console.log('Iniciando os serviços.');
  const before = await readContainers();
  // A container that this run has not started yet tells nothing about what went wrong.
  const wasStarted = ({ id, status, startedAt }: Container) =>
    status !== 'created' && before.find((old) => old.id === id)?.startedAt !== startedAt;

  const deadline = Date.now() + START_LIMIT_SECONDS * 1_000;
  const up = ['up', '--detach', '--no-build', '--pull', 'never'];
  const code = await composeOnScreen(up, START_LIMIT_SECONDS * 1_000);

  for (;;) {
    const containers = await readContainers();
    const stopped = containers.find(
      (container) => hasFailed(container) && (code === 0 || wasStarted(container)),
    );
    if (stopped?.service === 'migrate') throw await describeMigrationFailure(stopped);
    if (stopped) {
      throw new ExpectedError(
        `O serviço ${stopped.service} parou com o código ${stopped.exitCode}. ${logHint(stopped.service)}`,
      );
    }

    const waiting = containers.filter((container) => !isReady(container));
    const isUpDone = code === 0 || code === null;
    if (isUpDone && containers.length > 0 && waiting.length === 0) return;
    if (Date.now() >= deadline && waiting.length > 0) {
      const started = waiting.filter((c) => c.status === 'running' || wasStarted(c));
      throw describeTimeout(started.length > 0 ? started : waiting);
    }
    if (code !== 0) {
      // Docker Compose does not wait for a service that Docker already gave up on.
      const unhealthy = waiting.find(({ health }) => health === 'unhealthy');
      if (unhealthy) {
        throw new ExpectedError(
          `O serviço ${unhealthy.service} não está saudável. ${logHint(unhealthy.service)}`,
        );
      }
      throw new ExpectedError('Não foi possível iniciar o ambiente. O motivo está logo acima.');
    }
    await sleep(1_000);
  }
}

function hasFailed({ service, status, exitCode }: Container): boolean {
  if (service === 'migrate') return status === 'exited' && exitCode !== 0;
  return status === 'exited' || status === 'dead';
}

function isReady({ service, status, health, exitCode }: Container): boolean {
  if (service === 'migrate') return status === 'exited' && exitCode === 0;
  return status === 'running' && health === 'healthy';
}

function describeTimeout(containers: Container[]): ExpectedError {
  const limit =
    START_LIMIT_SECONDS % 60 === 0
      ? `${START_LIMIT_SECONDS / 60} minutos`
      : `${START_LIMIT_SECONDS} segundos`;
  return new ExpectedError(
    containers
      .map(({ service }) =>
        service === 'migrate'
          ? `As migrations não terminaram em ${limit}. ${logHint(service)}`
          : `O serviço ${service} não ficou saudável em ${limit}. ${logHint(service)}`,
      )
      .join('\n'),
  );
}

async function describeMigrationFailure({ id, startedAt }: Container): Promise<ExpectedError> {
  // The container keeps the log of its previous runs.
  const { stdout, stderr } = await run('docker', ['logs', '--since', startedAt, id]);
  const log = stdout + stderr;
  // Prisma writes the first form when the migration fails and the second one from then on.
  const name = /Migration name: (\S+)/.exec(log)?.[1] ?? /The `([^`]+)` migration/.exec(log)?.[1];
  return new ExpectedError(
    `${name ? `A migration ${name} falhou.` : 'As migrations falharam.'} ${logHint('migrate')}`,
  );
}

function logHint(service: string): string {
  return `Para ver o motivo: docker compose logs ${service}`;
}

function showAddresses(ports: Port[]): void {
  const address = (variable: string) =>
    `http://localhost:${ports.find((port) => port.variable === variable)?.number}`;
  console.log(`
O ambiente está pronto:

  Web               ${address('WEB_PORT')}
  Componentes       ${address('WEB_PORT')}/componentes
  Api               ${address('API_PORT')}/api/v1/health
  Caixa de e-mails  ${address('MAILPIT_UI_PORT')}

Para parar, sem perder os dados: docker compose stop`);
}

async function readContainers(): Promise<Container[]> {
  const ids = (await compose('ps', '--all', '--quiet')).split('\n').filter(Boolean);
  if (ids.length === 0) return [];
  const { stdout } = await run('docker', ['inspect', ...ids], { maxBuffer: MAX_OUTPUT_BYTES });
  const containers = JSON.parse(stdout) as {
    Id: string;
    Config: { Labels: Record<string, string> };
    State: { Status: string; ExitCode: number; StartedAt: string; Health?: { Status: string } };
  }[];
  return containers.map(({ Id, Config, State }) => ({
    id: Id,
    service: Config.Labels['com.docker.compose.service'] ?? '',
    status: State.Status,
    health: State.Health?.Status,
    exitCode: State.ExitCode,
    startedAt: State.StartedAt,
  }));
}

async function compose(...args: string[]): Promise<string> {
  const options = { cwd: ROOT, maxBuffer: MAX_OUTPUT_BYTES };
  return (await run('docker', ['compose', ...args], options)).stdout;
}

/** Shows the progress of the command. Returns its exit code, or null when the time ends first. */
async function composeOnScreen(args: string[], timeout?: number): Promise<number | null> {
  const child = spawn('docker', ['compose', ...args], {
    cwd: ROOT,
    // Docker would add the time of the build to the image, and the containers would be created again
    // each time the command is repeated.
    env: { ...process.env, BUILDX_NO_DEFAULT_ATTESTATIONS: '1' },
    stdio: 'inherit',
    timeout,
  });
  const [code] = (await once(child, 'exit')) as [number | null];
  return code;
}

/** The last line that the command wrote about its failure. */
function reasonOf(error: unknown): string {
  const { stderr = '', message } = error as Error & { stderr?: string };
  return stderr.trim().split('\n').at(-1) || message;
}
