import { exitOnStopSignals } from './shared/process/stop-signals.js';

exitOnStopSignals();

// Imported only now: a static import would load everything before the line above.
const { AppModule } = await import('./app.module.js');
const { runApi } = await import('./run-api.js');

await runApi((env) => AppModule.forRoot(env));
