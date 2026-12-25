import type { ServerResponse } from 'node:http';
import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { DatabaseService } from '../shared/database/database.service.js';
import { Access } from '../shared/http/access.js';

@Access('public')
@Controller('health')
export class HealthController {
  constructor(private readonly database: DatabaseService) {}

  /** Public, so it tells nothing beyond the two states. */
  @Get()
  async check(
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<{ status: string; database: string }> {
    if (await this.database.ping()) return { status: 'ok', database: 'up' };

    // Not an error: the check worked, and this is its answer.
    response.statusCode = HttpStatus.SERVICE_UNAVAILABLE;
    return { status: 'unavailable', database: 'down' };
  }
}
