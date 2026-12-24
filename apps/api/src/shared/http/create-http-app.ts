import type { DynamicModule, INestApplication, Type } from '@nestjs/common';
import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger, type PinoLogger } from 'nestjs-pino';
import { requestLog } from './request-log.js';
import { UnexpectedErrorFilter } from './unexpected-error.filter.js';
import { keepBodyError, ReadableBodyGuard } from './unreadable-body.js';

/** Creates the HTTP application with what every route needs. It does not start listening. */
export async function createHttpApp(
  rootModule: Type | DynamicModule,
  logger: PinoLogger,
): Promise<INestApplication> {
  const app = await NestFactory.create<NestExpressApplication>(rootModule, {
    logger: new Logger(logger, {}),
    // NestJS would add the parsers after everything below. They have to come before keepBodyError.
    bodyParser: false,
  });
  app.setGlobalPrefix('api/v1');
  app.use(requestLog(logger));
  app.useBodyParser('json');
  app.useBodyParser('urlencoded', { extended: true });
  app.use(keepBodyError);
  app.useGlobalGuards(new ReadableBodyGuard(app.get(HttpAdapterHost).httpAdapter));
  app.useGlobalFilters(new UnexpectedErrorFilter(app.getHttpAdapter()));
  return app;
}
