import { fileURLToPath } from 'node:url';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Client, type QueryResultRow } from 'pg';

export const POSTGRES_IMAGE = 'postgres:18.7-alpine';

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
  stop(): Promise<void>;
}

/** Starts a disposable PostgreSQL prepared by the same script as the local environment. */
export async function startPostgres(): Promise<TestDatabase> {
  const container = await new PostgreSqlContainer(POSTGRES_IMAGE)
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

  return {
    container,
    url,
    async query<Row extends QueryResultRow>(role: Role, sql: string, values?: unknown[]) {
      const client = new Client({ connectionString: url(role) });
      await client.connect();
      try {
        return (await client.query<Row>(sql, values)).rows;
      } finally {
        await client.end();
      }
    },
    async stop() {
      await container.stop();
    },
  };
}
