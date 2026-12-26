import { Client } from 'pg';

/**
 * These five hold tenant_id but are read before the tenant is known, so row-level security
 * cannot filter them. The list comes from docs/architecture/DATABASE_DESIGN.md.
 */
const EXCEPTIONS = [
  'memberships',
  'invitations',
  'provider_checkouts',
  'outbox_messages',
  'order_links',
];

/**
 * Lists tables, partitioned ones included, that hold tenant_id without RLS enabled and forced. Looks
 * in every schema but the ones of PostgreSQL, and names the schema when it is not `public`.
 */
export async function findUnprotectedTables(client: Client): Promise<string[]> {
  const { rows } = await client.query<{ name: string }>(
    `SELECT CASE n.nspname WHEN 'public' THEN '' ELSE n.nspname || '.' END || c.relname AS name
     FROM pg_class c
     JOIN pg_namespace n ON n.oid = c.relnamespace
     JOIN pg_attribute a
       ON a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped
     WHERE c.relkind IN ('r', 'p')
       AND n.nspname NOT LIKE 'pg\\_%' AND n.nspname <> 'information_schema'
       AND NOT (c.relrowsecurity AND c.relforcerowsecurity)
       AND NOT (n.nspname = 'public' AND c.relname = ANY ($1))
     ORDER BY name`,
    [EXCEPTIONS],
  );
  return rows.map((row) => row.name);
}

if (import.meta.main) {
  const connectionString = process.env.MIGRATION_DATABASE_URL;
  // Without this, pg would silently try a default local database.
  if (!connectionString) throw new Error('MIGRATION_DATABASE_URL is required');

  const client = new Client({ connectionString });
  await client.connect();
  try {
    const tables = await findUnprotectedTables(client);
    if (tables.length > 0) {
      console.error('Tenant tables without enabled and forced row-level security:');
      for (const table of tables) console.error(`- ${table}`);
      process.exitCode = 1;
    } else {
      console.log('Every tenant table has row-level security enabled and forced.');
    }
  } finally {
    await client.end();
  }
}
