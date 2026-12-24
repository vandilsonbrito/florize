import type { ServerResponse } from 'node:http';
import { Catch, HttpException, HttpStatus, Logger, type ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { CORRELATION_ID_HEADER } from './correlation-id.js';

/** Answers an error nobody planned for without telling the client what went wrong. */
@Catch()
export class UnexpectedErrorFilter extends BaseExceptionFilter {
  private readonly log = new Logger(UnexpectedErrorFilter.name);

  override catch(error: unknown, host: ArgumentsHost): void {
    if (this.isExpected(error)) {
      super.catch(error, host);
      return;
    }

    // Wrapped because a thrown text would otherwise be written as the message.
    this.log.error({ err: error });

    const response = host.switchToHttp().getResponse<ServerResponse>();
    if (response.headersSent) {
      // Too late for a 500. Closing the connection tells the client that the body is incomplete.
      response.destroy();
      return;
    }
    this.applicationRef?.reply(
      response,
      {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
        correlationId: response.getHeader(CORRELATION_ID_HEADER),
      },
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }

  /** Errors that carry their own answer, such as 404, or 413 from the body parser. */
  private isExpected(error: unknown): boolean {
    if (error instanceof HttpException) {
      return error.getStatus() !== Number(HttpStatus.INTERNAL_SERVER_ERROR);
    }
    return error instanceof Error && this.isHttpError(error) && error.statusCode < 500;
  }
}
