import {
  All,
  Controller,
  Get,
  Module,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { loadEnv } from '../src/shared/config/env.js';
import {
  Access,
  Current,
  type AccessRequest,
  type CurrentAccess,
} from '../src/shared/http/access.js';
import { startHttpApp, type TestApp } from './http-app.js';

const WEB = 'https://florize.example';
const OTHER_WEB = 'http://localhost:4000';
const CHANGES = ['POST', 'PUT', 'PATCH', 'DELETE'];

let runs = 0;

@Access('public')
@Controller('changes')
class ChangesController {
  @All()
  change() {
    runs += 1;
    return { done: true };
  }
}

describe('origin of the requests', () => {
  let api: TestApp;

  beforeAll(async () => {
    const env = loadEnv({
      // No route of this test uses the database.
      DATABASE_URL: 'postgresql://florize_app:unused@127.0.0.1:1/florize',
      WEB_ORIGIN: `${WEB},${OTHER_WEB}`,
    });

    @Module({ imports: [AppModule.forRoot(env)], controllers: [ChangesController] })
    class TestModule {}

    api = await startHttpApp(TestModule);
  });

  beforeEach(() => {
    runs = 0;
  });

  afterAll(async () => {
    await api?.app.close();
  });

  const send = (method: string, origin?: string) =>
    fetch(`${api.url}/api/v1/changes`, {
      method,
      headers: origin === undefined ? {} : { Origin: origin },
    });

  describe.each(CHANGES)('%s', (method) => {
    it.each([
      ['no origin', undefined],
      ['an empty origin', ''],
      ['a hidden origin', 'null'],
      ['another domain', 'https://other.example'],
      ['a domain that begins like ours', `${WEB}.other.example`],
      ['a subdomain of ours', 'https://shop.florize.example'],
      ['another port', 'http://localhost:4001'],
      ['another protocol', 'http://florize.example'],
      ['both addresses at once', `${WEB},${OTHER_WEB}`],
    ])('AUTH-32 refuses a change with %s, without running the route', async (_case, origin) => {
      const response = await send(method, origin);

      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({ code: 'INVALID_ORIGIN', message: 'Not allowed' });
      expect(runs).toBe(0);
    });

    it('AUTH-32 accepts a change from every address of the web', async () => {
      expect((await send(method, WEB)).status).toBeLessThan(300);
      expect((await send(method, OTHER_WEB)).status).toBeLessThan(300);
      expect(runs).toBe(2);
    });
  });

  it('AUTH-32 answers a request that only reads, whatever its origin', async () => {
    expect((await send('GET')).status).toBe(200);
    expect((await send('GET', 'https://other.example')).status).toBe(200);
    expect(runs).toBe(2);
  });
});

describe('current access', () => {
  const ACCESS: CurrentAccess = {
    user: { id: '0197a1b2-0000-7000-8000-000000000001', name: 'Marina Lopes' },
    store: { tenantId: '0197a1b2-0000-7000-8000-000000000002', role: 'owner' },
  };

  /** Does what the access guard of the api will do after it checks the session. */
  class SignedInGuard implements CanActivate {
    canActivate(context: ExecutionContext): boolean {
      const request = context.switchToHttp().getRequest<AccessRequest & { url: string }>();
      if (request.url.endsWith('signed-in')) request.access = ACCESS;
      return true;
    }
  }

  @Controller('access')
  class AccessController {
    @Get(['signed-in', 'anonymous'])
    read(@Current() access: CurrentAccess) {
      return access;
    }
  }

  @Module({
    controllers: [AccessController],
    providers: [{ provide: APP_GUARD, useClass: SignedInGuard }],
  })
  class AccessModule {}

  it('gives the route who is calling and for which store, or nothing', async () => {
    const api = await startHttpApp(AccessModule);
    try {
      const read = async (path: string) => (await fetch(`${api.url}/api/v1/access/${path}`)).json();

      expect(await read('signed-in')).toEqual(ACCESS);
      expect(await read('anonymous')).toEqual({});
    } finally {
      await api.app.close();
    }
  });
});
