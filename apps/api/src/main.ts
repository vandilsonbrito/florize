import { AppModule } from './app.module.js';
import { runApi } from './run-api.js';

await runApi((env) => AppModule.forRoot(env));
