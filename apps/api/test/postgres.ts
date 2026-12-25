import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Client, type QueryResultRow } from 'pg';
import { findFreePort } from './free-port.js';

export const POSTGRES_IMAGE = 'postgres:18.7-alpine';

const run = promisify(execFile);
const ROLES_SCRIPT = fileURLToPath(
  new URL('../../../infra/postgres/init/01-roles.sh', import.meta.url),
);
const DATABASE = 'florize';
const PASSWORDS = {
  florize_migrator: 'migrator-test-password',
  florize_app: 'app-test-password',
};

export type Role = keyof typeof PASSWORDS;

export interface TestDatabase {
  container: StartedPostgreSqlContainer;
  url(role: Role): string;
  /** Opens a connection as the role, runs one statement and closes the connection. */
  query<Row extends QueryResultRow>(role: Role, sql: string, values?: unknown[]): Promise<Row[]>;
  /** Runs one statement as the superuser, whom no policy hides anything from. */
  queryAsSuperuser<Row extends QueryResultRow>(sql: string, values?: unknown[]): Promise<Row[]>;
  /** The database keeps its connections open and stops answering. */
  freeze(): Promise<void>;
  unfreeze(): Promise<void>;
  /** The database closes its connections and refuses new ones. The data and the port are kept. */
  shutDown(): Promise<void>;
  startAgain(): Promise<void>;
  stop(): Promise<void>;
}

/** Starts a disposable PostgreSQL prepared by the same script as the local environment. */
export async function startPostgres(): Promise<TestDatabase> {
  const container = await new PostgreSqlContainer(POSTGRES_IMAGE)
    // Docker would pick another port when the container starts again.
    .withExposedPorts({ container: 5432, host: await findFreePort() })
    .withDatabase(DATABASE)
    .withEnvironment({
      FLORIZE_MIGRATOR_PASSWORD: PASSWORDS.florize_migrator,
      FLORIZE_APP_PASSWORD: PASSWORDS.florize_app,
    })
    .withCopyFilesToContainer([
      { source: ROLES_SCRIPT, target: '/docker-entrypoint-initdb.d/01-roles.sh', mode: 0o755 },
    ])
    .start();

  const url = (role: Role) =>
    `postgresql://${role}:${PASSWORDS[role]}@${container.getHost()}:${container.getPort()}/${DATABASE}`;

  async function runOn<Row extends QueryResultRow>(
    connectionString: string,
    sql: string,
    values?: unknown[],
  ) {
    const client = new Client({ connectionString });
    await client.connect();
    try {
      return (await client.query<Row>(sql, values)).rows;
    } finally {
      await client.end();
    }
  }

  const docker = async (command: string) => {
    await run('docker', [command, container.getId()]);
  };

  return {
    container,
    url,
    query: (role, sql, values) => runOn(url(role), sql, values),
    queryAsSuperuser: (sql, values) => runOn(container.getConnectionUri(), sql, values),
    freeze: () => docker('pause'),
    unfreeze: () => docker('unpause'),
    shutDown: () => docker('stop'),
    startAgain: () => docker('start'),
    async stop() {
      await container.stop();
    },
  };
}
