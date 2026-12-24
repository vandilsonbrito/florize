import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Only the migration commands connect. `generate` runs without the variable.
  datasource: {
    url: process.env.MIGRATION_DATABASE_URL ?? '',
    // Only for `prisma migrate dev`, in the local environment.
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
