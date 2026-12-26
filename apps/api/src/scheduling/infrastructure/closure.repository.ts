import { Injectable } from '@nestjs/common';
import type { TenantTransaction } from '../../shared/database/database.service.js';

export interface Closure {
  reason: string | null;
}

/** The dates on which the store does not sell. */
@Injectable()
export class ClosureRepository {
  find({ client, tenantId }: TenantTransaction, date: string): Promise<Closure | null> {
    return client.scheduleClosure.findUnique({
      where: { tenantId_closedDate: { tenantId, closedDate: new Date(date) } },
      select: { reason: true },
    });
  }
}
