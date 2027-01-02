import {
  Injectable,
  Logger,
  type CallHandler,
  type ExecutionContext,
  type NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { tap, type Observable } from 'rxjs';
import { AppError } from '../errors/app-errors.js';
import type { AccessRequest } from './access.js';

/** Names the change that a route makes, as the log writes it. */
export const LoggedChange = Reflector.createDecorator<string>();

/**
 * Records each change of the routes marked with `LoggedChange`, saved or refused. What was sent
 * is never written: it may have the words of a person. A refusal of the access guard happens
 * before this, and the guard records it.
 */
@Injectable()
export class ChangeLogInterceptor implements NestInterceptor {
  private readonly log = new Logger(ChangeLogInterceptor.name);

  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const change = this.reflector.get(LoggedChange, context.getHandler());
    if (!change) return next.handle();

    const { access, params } = context
      .switchToHttp()
      .getRequest<AccessRequest & { params: { orderId?: string } }>();
    // The logger drops an id that is not a UUID.
    const ids = {
      tenantId: access?.store?.tenantId,
      userId: access?.user?.id,
      orderId: params.orderId,
    };
    return next.handle().pipe(
      tap({
        next: () => this.log.log(ids, `${change} saved`),
        error: (error) => {
          if (error instanceof AppError) this.log.warn(ids, `${change} refused`);
        },
      }),
    );
  }
}
