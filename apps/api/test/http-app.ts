import type { AddressInfo } from 'node:net';
import type { DynamicModule, INestApplication, Type } from '@nestjs/common';
import { createHttpApp } from '../src/shared/http/create-http-app.js';
import { createLogger } from '../src/shared/logging/logger.js';

export type LogRecord = Record<string, unknown>;

export interface TestApp {
  app: INestApplication;
  url: string;
  /** Everything written to the log since the last call to `clearLogs`, as written. */
  rawLogs(): string;
  logs(): LogRecord[];
  clearLogs(): void;
  /** Resolves with the first record that matches. The log line comes after the response. */
  waitForLog(matches: (record: LogRecord) => boolean): Promise<LogRecord>;
}

/** Starts the real HTTP stack around a module of the test, on a free port. */
export async function startHttpApp(module: Type | DynamicModule): Promise<TestApp> {
  let lines: string[] = [];
  const app = await createHttpApp(
    module,
    createLogger('api', { write: (line) => lines.push(line) }),
  );
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;

  const logs = () => lines.map((line) => JSON.parse(line) as LogRecord);
  return {
    app,
    url: `http://127.0.0.1:${port}`,
    rawLogs: () => lines.join(''),
    logs,
    clearLogs: () => {
      lines = [];
    },
    async waitForLog(matches) {
      const deadline = Date.now() + 5_000;
      for (;;) {
        const record = logs().find(matches);
        if (record) return record;
        if (Date.now() > deadline) throw new Error(`No matching log record in: ${lines.join('')}`);
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
    },
  };
}
