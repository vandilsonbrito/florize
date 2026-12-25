import { Module, type DynamicModule } from '@nestjs/common';
import { ENV, type Env } from '../config/env.js';
import { DatabaseService } from './database.service.js';

@Module({})
export class DatabaseModule {
  static forRoot(env: Env): DynamicModule {
    return {
      module: DatabaseModule,
      global: true,
      providers: [{ provide: ENV, useValue: env }, DatabaseService],
      exports: [ENV, DatabaseService],
    };
  }
}
