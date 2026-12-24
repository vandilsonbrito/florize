// The real api process with a part that fails while NestJS creates it.
import { runApi } from '../../dist/run-api.js';

class FailingModule {}

await runApi(() => ({
  module: FailingModule,
  providers: [
    {
      provide: 'FAILING',
      useFactory: () => {
        throw new Error('maria@example.com\nRua das Flores, 123');
      },
    },
  ],
}));
