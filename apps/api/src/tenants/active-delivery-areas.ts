import type { TenantTransaction } from '../shared/database/database.service.js';

/**
 * The question that the publication rule asks about the delivery areas. `scheduling`, which
 * imports this module, answers it: an import the other way would close a circle (AD-032).
 */
export abstract class ActiveDeliveryAreas {
  abstract hasActive(tx: TenantTransaction): Promise<boolean>;
}
