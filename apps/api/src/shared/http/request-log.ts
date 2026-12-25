import type { IncomingMessage, ServerResponse } from 'node:http';
import type { PinoLogger } from 'nestjs-pino';
import { runWithCorrelationId } from '../logging/correlation-context.js';
import { CORRELATION_ID_HEADER, resolveCorrelationId } from './correlation-id.js';

type ExpressRequest = IncomingMessage & { route?: { path?: unknown } };

/**
 * Gives the request a correlation id, returns it to the client and writes one record when the
 * request ends. It must run before everything else, or an unreadable body would leave no record.
 */
export function requestLog(rootLogger: PinoLogger) {
  return (request: ExpressRequest, response: ServerResponse, next: () => void): void => {
    const start = performance.now();
    const received = request.headers[CORRELATION_ID_HEADER.toLowerCase()];
    const correlationId = resolveCorrelationId(received?.toString());
    response.setHeader(CORRELATION_ID_HEADER, correlationId);

    runWithCorrelationId(rootLogger, correlationId, () => {
      // Taken here because the event below runs outside the context.
      const { logger } = rootLogger;
      response.once('close', () => {
        const isAnswered = response.writableFinished;
        logger.info(
          {
            method: request.method,
            route: routePattern(request),
            // An interrupted request still has the default status, which nobody received.
            statusCode: isAnswered ? response.statusCode : undefined,
            durationMs: Math.round(performance.now() - start),
          },
          isAnswered ? 'request completed' : 'request aborted',
        );
      });
      next();
    });
  };
}

/** Never falls back to the address: it could contain a token. */
function routePattern({ route }: ExpressRequest): string {
  const path = route?.path;
  // NestJS answers unknown addresses with a route of its own, `*path`, without the slash.
  return typeof path === 'string' && path.startsWith('/') ? path : 'unmatched';
}
