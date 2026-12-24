import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const API_DIR = fileURLToPath(new URL('..', import.meta.url));

export type LogRecord = Record<string, unknown>;

export interface TestProcess {
  /** Everything the process wrote, to both outputs. */
  output(): string;
  /** Fails when any line is not JSON, whichever output it came from. */
  logs(): LogRecord[];
  waitForLog(message: string, count?: number, timeoutMs?: number): Promise<LogRecord>;
  isRunning(): boolean;
  /** Sends the signal and waits for the process to end. */
  stop(signal: NodeJS.Signals): Promise<{ code: number | null; elapsedMs: number }>;
  waitForExit(): Promise<number | null>;
}

const running = new Set<() => void>();

/** Starts a compiled entry point with only the variables given, as a container would. */
export function startProcess(
  entry: string,
  env: Record<string, string>,
  args: string[] = [],
): TestProcess {
  const child = spawn(process.execPath, [entry, ...args], {
    cwd: API_DIR,
    env: { NODE_ENV: 'production', ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()));
  child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()));

  const kill = () => child.kill('SIGKILL');
  running.add(kill);
  // "close" comes after the last output was read, unlike "exit".
  const exit = new Promise<number | null>((resolve) => {
    child.once('close', (code) => {
      running.delete(kill);
      resolve(code);
    });
  });

  const lines = () => output.split('\n').slice(0, -1);
  const isRunning = () => child.exitCode === null && child.signalCode === null;
  return {
    output: () => output,
    logs: () => lines().map((line) => JSON.parse(line) as LogRecord),
    isRunning,
    async waitForLog(message, count = 1, timeoutMs = 15_000) {
      const deadline = Date.now() + timeoutMs;
      for (;;) {
        const records = lines()
          .filter((line) => line.startsWith('{'))
          .map((line) => JSON.parse(line) as LogRecord)
          .filter(({ msg }) => msg === message);
        const record = records[count - 1];
        if (record) return record;
        if (Date.now() > deadline || !isRunning()) {
          throw new Error(`"${message}" was not logged ${count} times in: ${output}`);
        }
        await sleep(20);
      }
    },
    async stop(signal) {
      const start = performance.now();
      child.kill(signal);
      const code = await exit;
      return { code, elapsedMs: performance.now() - start };
    },
    waitForExit: () => exit,
  };
}

/** Variables that make the process receive the signal while it still loads its modules. */
export function stopWhileLoading(signal: NodeJS.Signals): Record<string, string> {
  const preload = new URL('fixtures/stop-while-loading.mjs', import.meta.url).href;
  return { NODE_OPTIONS: `--import=${preload}`, STOP_SIGNAL: signal };
}

/** Ends what a failed test left behind. */
export function killProcesses(): void {
  for (const kill of running) kill();
}
