import { NextResponse, type NextRequest } from 'next/server';
import { getApiUrl } from './lib/api-url';

export const config = { matcher: '/api/:path*' };

const PATHS_WITH_TOKEN = /^\/api\/v1\/(invitation|password-reset|order)-links\//;

// They are about one connection, and not about what is sent on. `fetch` refuses the last two.
const HOP_HEADERS = [
  'host',
  'connection',
  'keep-alive',
  'transfer-encoding',
  'content-length',
  'expect',
  'upgrade',
];

// `fetch` refuses a body with these.
const WITHOUT_BODY = ['GET', 'HEAD'];

// More than the api takes to give up on a database that does not answer.
const TIMEOUT_MS = 10_000;

/**
 * Keeps the web and the api at one address, so the session cookie serves both. In production, the
 * reverse proxy does this before the request gets here.
 */
export function proxy(request: NextRequest): NextResponse | Promise<Response> {
  const { pathname, search, searchParams } = request.nextUrl;
  const url = new URL(`${pathname}${search}`, getApiUrl());
  // A rewrite that fails writes the whole address in the log, with the token or the CEP in it.
  // The CEP is looked for by its name, because a path can be written in more than one way.
  const isPrivate = PATHS_WITH_TOKEN.test(pathname) || searchParams.has('cep');
  return isPrivate ? forward(request, url) : NextResponse.rewrite(url);
}

async function forward(request: NextRequest, url: URL): Promise<Response> {
  const headers = new Headers(request.headers);
  for (const name of HOP_HEADERS) headers.delete(name);

  try {
    const answer = await fetch(url, {
      method: request.method,
      headers,
      body: WITHOUT_BODY.includes(request.method) ? null : await request.arrayBuffer(),
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return new Response(answer.body, { status: answer.status, headers: answer.headers });
  } catch (error) {
    // Only the name: the message and the request can carry the address.
    console.error(`proxy: the api did not answer (${(error as Error).name})`);
    return Response.json({ code: 'SERVICE_UNAVAILABLE' }, { status: 503 });
  }
}
