import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client.js';
import { ENV, type Env } from '../config/env.js';

// Together they keep ping() under 4 seconds, so the health check can answer within 5.
const CONNECTION_TIMEOUT_MS = 2_000;
const QUERY_TIMEOUT_MS = 2_000;

/** Holds the client instead of extending it: a PrismaClient subclass breaks `instanceof`. */
@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  readonly client: PrismaClient;

  constructor(@Inject(ENV) env: Env) {
    this.client = new PrismaClient({
      adapter: new PrismaPg({
        connectionString: env.DATABASE_URL,
        connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
        query_timeout: QUERY_TIMEOUT_MS,
        options: '-c timezone=UTC',
      }),
    });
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
