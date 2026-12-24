import type { DynamicModule, INestApplication, Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Logger, type PinoLogger } from 'nestjs-pino';
import { requestLog } from './request-log.js';
import { UnexpectedErrorFilter } from './unexpected-error.filter.js';

/** Creates the HTTP application with what every route needs. It does not start listening. */
export async function createHttpApp(
  rootModule: Type | DynamicModule,
  logger: PinoLogger,
): Promise<INestApplication> {
  const app = await NestFactory.create(rootModule, { logger: new Logger(logger, {}) });
  app.setGlobalPrefix('api/v1');
  app.use(requestLog(logger));
  app.useGlobalFilters(new UnexpectedErrorFilter(app.getHttpAdapter()));
  return app;
}
