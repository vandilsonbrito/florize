import { exitOnStopSignals } from './shared/process/stop-signals.js';

exitOnStopSignals();

// Imported only now: a static import would load everything before the line above.
const { runWorker } = await import('./run-worker.js');

await runWorker();
