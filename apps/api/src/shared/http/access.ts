import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

export type Role = 'owner' | 'staff';

/**
 * Who may call a route:
 * - `public`: everyone;
 * - `session`: who signed in, with or without a store;
 * - `staff`: who takes part in a store, in any role;
 * - `owner`: only the owner of the store;
 * - `storefront`: everyone, for the published store of the `:slug` in the address.
 */
export type AccessLevel = 'public' | 'session' | 'staff' | 'owner' | 'storefront';

/** Goes on a controller or on a route. A route without it requires `staff`. */
export const Access = Reflector.createDecorator<AccessLevel>();

/** Who is calling and for which store. It never comes from what the request says. */
export interface CurrentAccess {
  user?: { id: string; name: string };
  store?: { tenantId: string; role?: Role };
}

/** The request after its access was checked. */
export interface AccessRequest {
  access?: CurrentAccess;
}

/** Gives a parameter of the route the current access. */
export const Current = createParamDecorator(
  (_data: unknown, context: ExecutionContext): CurrentAccess =>
    context.switchToHttp().getRequest<AccessRequest>().access ?? {},
);
