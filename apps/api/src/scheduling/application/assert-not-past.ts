import type { TenantTransaction } from '../../shared/database/database.service.js';
import { ValidationError } from '../../shared/errors/app-errors.js';
import type { StoreScheduleService } from '../../tenants/index.js';
import { isPastDate } from '../domain/store-date.js';

/** A date that already ended where the store is cannot be changed. */
export async function assertNotPast(
  stores: StoreScheduleService,
  tx: TenantTransaction,
  date: string,
): Promise<void> {
  const { timezone } = await stores.read(tx);
  if (isPastDate(date, timezone, new Date())) {
    throw new ValidationError([{ path: 'date', code: 'PAST_DATE' }]);
  }
}
