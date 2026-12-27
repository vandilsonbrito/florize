import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool, type PoolClient } from 'pg';
import { PrismaClient, type Prisma } from '../../generated/prisma/client.js';
import { ENV, type Env } from '../config/env.js';

// Together they keep ping() under 4 seconds, so the health check can answer within 5.
const CONNECTION_TIMEOUT_MS = 2_000;
const QUERY_TIMEOUT_MS = 2_000;

/** What a repository needs to query. The `DatabaseService` fits too, for a read of its own. */
export interface Transaction {
  client: Prisma.TransactionClient;
}

/** Required by the repositories of the tables of a store: no other transaction fits. */
export interface TenantTransaction extends Transaction {
  tenantId: string;
}

/**
 * A query that times out keeps running in the database, and the ROLLBACK after it can time out
 * too. The connection then comes back inside the transaction, and the next work to use it would
 * commit what was left. Ending it makes the database undo it, and the pool drops it.
 */
function endIfInTransaction(_error: Error, client: PoolClient): void {
  // 'I' is idle, out of any transaction.
  if (client.getTransactionStatus() !== 'I') void client.end();
}

/** Holds the client instead of extending it: a PrismaClient subclass breaks `instanceof`. */
@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  readonly client: PrismaClient;

  constructor(@Inject(ENV) env: Env) {
    const pool = new Pool({
      connectionString: env.DATABASE_URL,
      connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
      query_timeout: QUERY_TIMEOUT_MS,
      options: '-c timezone=UTC',
    });
    pool.on('release', endIfInTransaction);
    this.client = new PrismaClient({
      adapter: new PrismaPg(pool, { disposeExternalPool: true }),
    });
  }

  /**
   * Runs the work in a transaction of one store. The row-level security policies read
   * `app.tenant_id`, and `true` makes it end with the transaction: the connection serves another
   * store next.
   */
  withTenant<T>(tenantId: string, work: (tx: TenantTransaction) => Promise<T>): Promise<T> {
    return this.client.$transaction(async (client) => {
      await client.$queryRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
      return work({ client, tenantId });
    });
  }

  /** Only for tables without row-level security, such as `users`. The others show no rows here. */
  inTransaction<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
    return this.client.$transaction((client) => work({ client }));
  }

  /** Any failure means the same to the caller: the database is not answering. */
  async ping(): Promise<boolean> {
    try {
      await this.client.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }

  async onApplicationShutdown(): Promise<void> {
    await this.client.$disconnect();
  }
}
