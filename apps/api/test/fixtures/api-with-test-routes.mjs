// The real api process plus routes that exist only for the tests. It is plain JavaScript because
// Node.js runs it directly, next to the compiled api.
import { setTimeout } from 'node:timers';
import { setTimeout as sleep } from 'node:timers/promises';
import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { AppModule } from '../../dist/app.module.js';
import { runApi } from '../../dist/run-api.js';
import { DatabaseService } from '../../dist/shared/database/database.service.js';
import { Access } from '../../dist/shared/http/access.js';

class TestController {
  constructor(database) {
    this.database = database;
  }

  async slow(milliseconds) {
    await sleep(Number(milliseconds));
    return { database: await this.database.ping() };
  }

  fail(body) {
    throw new Error(Object.values(body).join('\n'));
  }

  crash(body) {
    setTimeout(() => this.fail(body), 10);
    return {};
  }
}

const decorate = (name, decorator) =>
  decorator(
    TestController.prototype,
    name,
    Object.getOwnPropertyDescriptor(TestController.prototype, name),
  );
Reflect.defineMetadata('design:paramtypes', [DatabaseService], TestController);
Param('milliseconds')(TestController.prototype, 'slow', 0);
Body()(TestController.prototype, 'fail', 0);
Body()(TestController.prototype, 'crash', 0);
decorate('slow', Get('slow/:milliseconds'));
decorate('fail', Post('fail'));
decorate('crash', Post('crash'));
Controller('test')(TestController);
Access('public')(TestController);

class TestModule {}

await runApi((env) => ({
  module: TestModule,
  imports: [AppModule.forRoot(env)],
  controllers: [TestController],
}));
