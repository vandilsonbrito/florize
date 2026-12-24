import { randomInt } from 'node:crypto';
import { createServer } from 'node:net';

// Below the ranges that macOS and Linux hand out by themselves. A port from those ranges could be
// given to another program between this check and its use.
const FIRST_PORT = 20_000;
const LAST_PORT = 29_999;

export async function findFreePort(): Promise<number> {
  for (;;) {
    const port = randomInt(FIRST_PORT, LAST_PORT + 1);
    if (await isFree(port)) return port;
  }
}

function isFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = createServer();
    server.once('error', () => resolve(false));
    server.listen(port, () => server.close(() => resolve(true)));
  });
}
