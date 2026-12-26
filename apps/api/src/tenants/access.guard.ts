import type { IncomingMessage } from 'node:http';
import { Injectable, Logger, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { readSessionCookie, SessionsService } from '../identity/index.js';
import {
  ForbiddenError,
  NotFoundError,
  UnauthenticatedError,
} from '../shared/errors/app-errors.js';
import {
  Access,
  type AccessLevel,
  type AccessRequest,
  type CurrentAccess,
} from '../shared/http/access.js';
import { LoggedChange } from '../shared/http/change-log.js';
import { MembershipsService } from './memberships.service.js';
import { StoresService } from './stores.service.js';

type Request = IncomingMessage & AccessRequest & { params: Record<string, string> };

/**
 * Decides who may call each route, and for which store, before any code of the route runs. Session,
 * membership and role are read in every request, so a change counts from the next one.
 */
@Injectable()
export class AccessGuard implements CanActivate {
  private readonly log = new Logger(AccessGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionsService,
    private readonly memberships: MembershipsService,
    private readonly stores: StoresService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const places = [context.getHandler(), context.getClass()];
    // A route that someone forgot to mark is closed, and not open.
    const level = this.reflector.getAllAndOverride(Access, places) ?? 'staff';
    if (level === 'public') return true;

    request.access =
      level === 'storefront'
        ? await this.findStorefront(request)
        : await this.findPerson(request, level, this.reflector.get(LoggedChange, places[0]!));
    return true;
  }

  private async findStorefront({ params }: Request): Promise<CurrentAccess> {
    const store = await this.stores.findPublishedBySlug(params.slug ?? '');
    if (!store) throw new NotFoundError();
    return { store };
  }

  private async findPerson(
    request: Request,
    level: AccessLevel,
    change?: string,
  ): Promise<CurrentAccess> {
    const token = readSessionCookie(request);
    const session = token ? await this.sessions.resolve(token) : null;
    if (!session) throw new UnauthenticatedError();

    const { user } = session;
    if (level === 'session') return { user };

    const store = await this.memberships.findActive(user.id);
    if (!store) throw new ForbiddenError('NO_ACTIVE_STORE');
    if (level === 'owner' && store.role !== 'owner') {
      this.log.warn(
        { tenantId: store.tenantId, userId: user.id },
        change ? `${change} refused` : 'access refused: insufficient role',
      );
      throw new ForbiddenError();
    }
    return { user, store };
  }
}
