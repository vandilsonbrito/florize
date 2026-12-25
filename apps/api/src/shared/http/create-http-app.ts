import type { IncomingMessage } from 'node:http';
import type { DynamicModule, INestApplication, Type } from '@nestjs/common';
import { HttpAdapterHost, NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger, type PinoLogger } from 'nestjs-pino';
import { NotFoundError } from '../errors/app-errors.js';
import { requestLog } from './request-log.js';
import { UnexpectedErrorFilter } from './unexpected-error.filter.js';
import { keepBodyError, ReadableBodyGuard } from './unreadable-body.js';
import { createValidationPipe } from './validation.js';

const API_PREFIX = 'api/v1';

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
  // The reverse proxy writes the address of the browser at the end of X-Forwarded-For. Only it is
  // trusted: the rest of the header comes from the client.
  app.set('trust proxy', 1);
  app.setGlobalPrefix(API_PREFIX);
  app.use(requestLog(logger));
  app.useBodyParser('json');
  app.useBodyParser('urlencoded', { extended: true });
  app.use(keepBodyError);
  app.use(refuseOtherAddresses);
  app.useGlobalGuards(new ReadableBodyGuard(app.get(HttpAdapterHost).httpAdapter));
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new UnexpectedErrorFilter(app.getHttpAdapter()));
  return app;
}

/** NestJS answers only below the prefix. Express would answer the rest with a page of its own. */
function refuseOtherAddresses(
  { url = '' }: IncomingMessage,
  _response: unknown,
  next: (error?: Error) => void,
): void {
  next(url.startsWith(`/${API_PREFIX}/`) ? undefined : new NotFoundError());
}
