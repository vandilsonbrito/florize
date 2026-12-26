import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const API_DIR = fileURLToPath(new URL('..', import.meta.url));

/** Runs the project's own migration command. Rejects when the command fails. */
export async function migrate(url: string, configPath = 'prisma.config.ts'): Promise<void> {
  await run('node_modules/.bin/prisma', ['migrate', 'deploy', '--config', configPath], {
    cwd: API_DIR,
    env: { ...process.env, MIGRATION_DATABASE_URL: url },
  });
}

/** Compares the migrated database with the Prisma schema. Rejects when they differ. */
export async function checkSchemaDrift(url: string): Promise<string> {
  const { stdout } = await run(
    'node_modules/.bin/prisma',
    'migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code'.split(' '),
    { cwd: API_DIR, env: { ...process.env, MIGRATION_DATABASE_URL: url } },
  );
  return stdout;
}

/**
 * Copies the project's migrations to a temporary directory and adds one more, as a future
 * change would. Returns the Prisma configuration that applies all of them.
 */
export async function withExtraMigration(
  name: string,
  sql: string,
): Promise<{ configPath: string; remove(): Promise<void> }> {
  const directory = await mkdtemp(join(tmpdir(), 'florize-migrations-'));
  const migrations = join(directory, 'migrations');
  await cp(join(API_DIR, 'prisma/migrations'), migrations, { recursive: true });
  await mkdir(join(migrations, name));
  await writeFile(join(migrations, name, 'migration.sql'), sql);
  return toProject(directory);
}

/** The project's migrations as they were before the one of this name and the later ones. */
export async function withMigrationsBefore(
  name: string,
): Promise<{ configPath: string; remove(): Promise<void> }> {
  const directory = await mkdtemp(join(tmpdir(), 'florize-migrations-'));
  await cp(join(API_DIR, 'prisma/migrations'), join(directory, 'migrations'), {
    recursive: true,
    filter: (source) => !/\/\d{14}_[^/]*$/.test(source) || basename(source) < name,
  });
  return toProject(directory);
}

/** Writes the configuration that applies the migrations of the directory. */
async function toProject(directory: string) {
  const migrations = join(directory, 'migrations');
  const configPath = join(directory, 'prisma.config.mjs');
  await writeFile(
    configPath,
    `export default {
      schema: ${JSON.stringify(join(API_DIR, 'prisma/schema.prisma'))},
      migrations: { path: ${JSON.stringify(migrations)} },
      datasource: { url: process.env.MIGRATION_DATABASE_URL },
    };`,
  );
  return { configPath, remove: () => rm(directory, { recursive: true }) };
}
