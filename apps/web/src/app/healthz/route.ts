/** Tells whether the web process is up. It must not depend on the api. */
export function GET(): Response {
  return Response.json({ status: 'ok' });
}
