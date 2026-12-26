import { Injectable } from '@nestjs/common';
import type { TenantTransaction } from '../../shared/database/database.service.js';

export interface Closure {
  reason: string | null;
}

export interface ClosedDate extends Closure {
  /** As "2027-05-06", in the calendar of the store. */
  date: string;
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

  async add({ client, tenantId }: TenantTransaction, { date, reason }: ClosedDate): Promise<void> {
    await client.scheduleClosure.create({
      data: { tenantId, closedDate: new Date(date), reason },
    });
  }

  /** It does nothing when the date is not closed. */
  async remove({ client, tenantId }: TenantTransaction, date: string): Promise<void> {
    await client.scheduleClosure.deleteMany({ where: { tenantId, closedDate: new Date(date) } });
  }

  async list(
    { client, tenantId }: TenantTransaction,
    from: string,
    page: { skip: number; take: number },
  ): Promise<ClosedDate[]> {
    const closures = await client.scheduleClosure.findMany({
      where: { tenantId, closedDate: { gte: new Date(from) } },
      select: { closedDate: true, reason: true },
      orderBy: { closedDate: 'asc' },
      ...page,
    });
    return closures.map(({ closedDate, reason }) => ({
      date: closedDate.toISOString().slice(0, 10),
      reason,
    }));
  }

  count({ client, tenantId }: TenantTransaction, from: string): Promise<number> {
    return client.scheduleClosure.count({
      where: { tenantId, closedDate: { gte: new Date(from) } },
    });
  }
}
