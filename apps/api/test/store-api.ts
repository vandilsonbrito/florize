import { Module, type Type } from '@nestjs/common';
import { AppModule } from '../src/app.module.js';
import { SessionsService } from '../src/identity/index.js';
import { DatabaseService } from '../src/shared/database/database.service.js';
import type { Role } from '../src/shared/http/access.js';
import { startHttpApp, type TestApp } from './http-app.js';
import { migrate } from './migrate.js';
import { startPostgres, type TestDatabase } from './postgres.js';
import { loadTestEnv } from './test-env.js';

interface RequestOptions {
  cookie?: string;
  body?: unknown;
  headers?: Record<string, string>;
}

export interface Answer {
  status: number;
  /** As received, to compare two answers byte by byte. */
  text: string;
  body: unknown;
  setCookie: string | null;
}

export interface Person {
  userId: string;
  /** The header that the browser of this person sends. */
  cookie: string;
}

/** The whole api, with a database of its own and, if needed, routes that exist only in the test. */
export class StoreApi {
  private people = 0;

  private constructor(
    readonly database: TestDatabase,
    readonly app: TestApp,
  ) {}

  static async start(
    controllers: Type[] = [],
    variables: NodeJS.ProcessEnv = {},
  ): Promise<StoreApi> {
    const database = await startPostgres();
    await migrate(database.url('florize_migrator'));
    const env = loadTestEnv({ DATABASE_URL: database.url('florize_app'), ...variables });

    @Module({ imports: [AppModule.forRoot(env)], controllers })
    class TestModule {}

    return new StoreApi(database, await startHttpApp(TestModule));
  }

  get service(): DatabaseService {
    return this.app.app.get(DatabaseService);
  }

  async stop(): Promise<void> {
    await this.app.app.close();
    await this.database.stop();
  }

  async send(
    method: string,
    path: string,
    { cookie, body, headers }: RequestOptions = {},
  ): Promise<Answer> {
    const response = await fetch(`${this.app.url}/api/v1${path}`, {
      method,
      headers: {
        Origin: 'http://localhost:3000',
        ...(cookie && { Cookie: cookie }),
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...headers,
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    return {
      status: response.status,
      text,
      body: text ? (JSON.parse(text) as unknown) : undefined,
      setCookie: response.headers.get('set-cookie'),
    };
  }

  /** Creates an account, already signed in. With a store, it takes part in it. */
  async signUp(name: string, store?: { tenantId: string; role: Role }): Promise<Person> {
    this.people += 1;
    const data = { name, email: `person-${this.people}@example.com`, passwordHash: 'unused' };
    const { id: userId } = await this.service.client.user.create({ data, select: { id: true } });
    if (store) await this.service.client.membership.create({ data: { ...store, userId } });
    const { token } = await this.service.inTransaction((tx) =>
      this.app.app.get(SessionsService).open(tx, userId),
    );
    return { userId, cookie: `__Host-florize_session=${token}` };
  }

  /** The application has no permission to change a membership yet. */
  async changeMembership({ userId }: Person, assignment: string): Promise<void> {
    await this.database.query(
      'florize_migrator',
      `UPDATE memberships SET ${assignment} WHERE user_id = $1`,
      [userId],
    );
  }
}
