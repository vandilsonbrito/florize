import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { AbstractHttpAdapter } from '@nestjs/core';

const errors = new WeakMap<object, unknown>();

/**
 * Express chooses no route while there is an error, so the request log would not know which one was
 * called. Keeps the error of the body parsers, which run just before, and lets the request go on
 * to its route, where ReadableBodyGuard refuses it.
 */
export function keepBodyError(
  error: unknown,
  request: object,
  _response: unknown,
  // Express recognizes an error handler by its four parameters.
  next: () => void,
): void {
  errors.set(request, error);
  next();
}

/** Refuses, before any code of the route, a request whose body could not be read. */
export class ReadableBodyGuard implements CanActivate {
  constructor(private readonly adapter: AbstractHttpAdapter) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<object>();
    // The adapter gives the error the status and the message that the client may see.
    if (errors.has(request)) throw this.adapter.mapException(errors.get(request));
    return true;
  }
}
