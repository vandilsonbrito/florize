import { NextResponse, type NextRequest } from 'next/server';
import { getApiUrl } from './lib/api-url';

export const config = { matcher: '/api/:path*' };

/**
 * Keeps the web and the api at one address, so the session cookie serves both. In production, the
 * reverse proxy does this before the request gets here.
 */
export function proxy(request: NextRequest): NextResponse {
  const { pathname, search } = request.nextUrl;
  return NextResponse.rewrite(new URL(`${pathname}${search}`, getApiUrl()));
}
