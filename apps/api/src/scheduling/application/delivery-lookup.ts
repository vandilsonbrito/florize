import { Injectable } from '@nestjs/common';
import { DatabaseService, type TenantTransaction } from '../../shared/database/database.service.js';
import { PickupService } from '../../tenants/index.js';
import { DeliveryAreaRepository } from '../infrastructure/delivery-area.repository.js';

export type DeliveryAnswer =
  | { isServed: true; areaName: string; feeCents: number; isPickupOffered: boolean }
  | { isServed: false; isPickupOffered: boolean };

/** Whether a store delivers to a CEP, for how much, and whether the order may be fetched. */
@Injectable()
export class DeliveryLookup {
  constructor(
    private readonly database: DatabaseService,
    private readonly pickup: PickupService,
    private readonly areas: DeliveryAreaRepository,
  ) {}

  byCep(tenantId: string, cep: string): Promise<DeliveryAnswer> {
    return this.database.withTenant(tenantId, (tx) => this.lookup(tx, cep));
  }

  /** The one rule for the panel, the storefront and, in its own transaction, the order. */
  async lookup(tx: TenantTransaction, cep: string): Promise<DeliveryAnswer> {
    const area = await this.areas.findServing(tx, cep);
    const isPickupOffered = await this.isPickupOffered(tx);
    if (!area) return { isServed: false, isPickupOffered };
    return { isServed: true, areaName: area.name, feeCents: area.feeCents, isPickupOffered };
  }

  async isPickupOffered(tx: TenantTransaction): Promise<boolean> {
    const { isEnabled, address } = await this.pickup.read(tx);
    return isEnabled && address !== null;
  }
}
