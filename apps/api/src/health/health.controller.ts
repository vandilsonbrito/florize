import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { DatabaseService } from '../shared/database/database.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly database: DatabaseService) {}

  /** Public, so it tells nothing beyond the two states. */
  @Get()
  async check(): Promise<{ status: string; database: string }> {
    if (await this.database.ping()) return { status: 'ok', database: 'up' };
    throw new ServiceUnavailableException({ status: 'unavailable', database: 'down' });
  }
}
