import { Injectable } from '@nestjs/common';
import type { TenantTransaction } from '../../shared/database/database.service.js';
import type { ActiveDeliveryAreas } from '../../tenants/index.js';

@Injectable()
export class DeliveryAreaRepository implements ActiveDeliveryAreas {
  async hasActive({ client, tenantId }: TenantTransaction): Promise<boolean> {
    const area = await client.deliveryZone.findFirst({
      where: { tenantId, isActive: true },
      select: { id: true },
    });
    return area !== null;
  }
}
