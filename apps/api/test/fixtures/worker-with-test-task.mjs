// The real worker plus one type of task that exists only for the tests.
import process from 'node:process';
import { setTimeout as sleep } from 'node:timers/promises';
import { runWorker } from '../../dist/run-worker.js';

await runWorker({
  'test.task': {
    async run() {
      await sleep(Number(process.env.TEST_TASK_MS ?? 0));
      if (process.env.TEST_TASK_FAILS) throw new Error('the test task failed');
    },
  },
});
