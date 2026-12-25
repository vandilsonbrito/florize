import type { IncomingMessage } from 'node:http';
import { Inject, Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { ENV, type Env } from '../config/env.js';
import { ForbiddenError } from '../errors/app-errors.js';

/** These only read, so another site gains nothing by making the browser send them. */
const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS'];

/**
 * Refuses a change that does not come from the web of Florize. A page of another site can make the
 * browser send a request, but it cannot change the `Origin` that the browser writes in it.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject(ENV) private readonly env: Env) {}

  canActivate(context: ExecutionContext): boolean {
    const { method = '', headers } = context.switchToHttp().getRequest<IncomingMessage>();
    if (SAFE_METHODS.includes(method)) return true;
    if (this.env.WEB_ORIGIN.includes(headers.origin ?? '')) return true;
    throw new ForbiddenError('INVALID_ORIGIN');
  }
}
