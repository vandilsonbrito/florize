import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { findFreePort } from '../../api/test/free-port';
import { startProcess } from '../../api/test/processes';

const SERVER = fileURLToPath(new URL('../.next/standalone/apps/web/server.js', import.meta.url));

/** Starts the server that goes into the container image and returns its address. */
export async function startWeb(env: Record<string, string>): Promise<string> {
  const port = await findFreePort();
  const web = startProcess(SERVER, { ...env, PORT: String(port) });
  const url = `http://localhost:${port}`;
  const deadline = Date.now() + 20_000;
  for (;;) {
    const isUp = await fetch(`${url}/healthz`).then(
      (response) => response.ok,
      () => false,
    );
    if (isUp) return url;
    if (Date.now() > deadline || !web.isRunning()) throw new Error(web.output());
    await sleep(100);
  }
}
