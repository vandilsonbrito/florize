// Loaded before the process under test, through NODE_OPTIONS. Asks it to stop as soon as it starts
// to load the first dependency, which is when most of the start still has to happen.
import { registerHooks } from 'node:module';
import process from 'node:process';

let isSent = false;

registerHooks({
  load(url, context, nextLoad) {
    if (!isSent && url.includes('/node_modules/')) {
      isSent = true;
      process.kill(process.pid, process.env.STOP_SIGNAL);
    }
    return nextLoad(url, context);
  },
});
