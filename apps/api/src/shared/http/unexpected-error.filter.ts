import type { ServerResponse } from 'node:http';
import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
  type HttpServer,
} from '@nestjs/common';
import { isDatabaseUnavailable } from '../database/database-errors.js';
import {
  AppError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  TooManyAttemptsError,
  UnauthenticatedError,
  UnavailableError,
  UnprocessableError,
  ValidationError,
} from '../errors/app-errors.js';
import { CORRELATION_ID_HEADER } from './correlation-id.js';

interface Answer {
  status: number;
  body: object;
}

const STATUS_BY_ERROR = [
  [BadRequestError, HttpStatus.BAD_REQUEST],
  [UnauthenticatedError, HttpStatus.UNAUTHORIZED],
  [ForbiddenError, HttpStatus.FORBIDDEN],
  [NotFoundError, HttpStatus.NOT_FOUND],
  [ConflictError, HttpStatus.CONFLICT],
  [ValidationError, HttpStatus.UNPROCESSABLE_ENTITY],
  [UnprocessableError, HttpStatus.UNPROCESSABLE_ENTITY],
  [TooManyAttemptsError, HttpStatus.TOO_MANY_REQUESTS],
  [UnavailableError, HttpStatus.SERVICE_UNAVAILABLE],
] as const;

/** What NestJS itself refuses: an unknown address or a body that cannot be read. */
const BODY_BY_STATUS = new Map<number, object>([
  [HttpStatus.BAD_REQUEST, { code: 'BAD_REQUEST', message: 'Bad request' }],
  [HttpStatus.NOT_FOUND, toBody(new NotFoundError())],
  [HttpStatus.PAYLOAD_TOO_LARGE, { code: 'PAYLOAD_TOO_LARGE', message: 'Body too large' }],
  [
    HttpStatus.UNSUPPORTED_MEDIA_TYPE,
    { code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Body format not supported' },
  ],
]);

/** Answers every error in one format, and an unplanned one without telling what went wrong. */
@Catch()
export class UnexpectedErrorFilter implements ExceptionFilter {
  private readonly log = new Logger(UnexpectedErrorFilter.name);

  constructor(private readonly adapter: HttpServer) {}

  catch(error: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<ServerResponse>();
    const { status, body } = findAnswer(error) ?? createUnexpectedAnswer(response);

    // Wrapped because a thrown text would otherwise be written as the message.
    if (status >= 500) this.log.error({ err: error });

    if (response.headersSent) {
      // Too late for another status. Closing the connection tells the client that the body is
      // incomplete.
      response.destroy();
      return;
    }
    if (error instanceof TooManyAttemptsError) {
      response.setHeader('Retry-After', error.retryAfterSeconds);
    }
    this.adapter.reply(response, body, status);
  }
}

function findAnswer(error: unknown): Answer | undefined {
  if (error instanceof AppError) {
    const status = STATUS_BY_ERROR.find(([type]) => error instanceof type)?.[1];
    return status && { status, body: toBody(error) };
  }
  if (error instanceof HttpException) {
    const status = error.getStatus();
    const body = BODY_BY_STATUS.get(status);
    return body && { status, body };
  }
  if (isDatabaseUnavailable(error)) return findAnswer(new UnavailableError());
  return undefined;
}

function toBody({ code, message, fields, details }: AppError): object {
  return { code, message, fields, details };
}

function createUnexpectedAnswer(response: ServerResponse): Answer {
  return {
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    body: {
      code: 'INTERNAL_ERROR',
      message: 'Internal server error',
      correlationId: response.getHeader(CORRELATION_ID_HEADER),
    },
  };
}
