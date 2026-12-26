import { Injectable } from '@nestjs/common';
import { getViolatedConstraint } from '../../shared/database/database-errors.js';
import { DatabaseService, type TenantTransaction } from '../../shared/database/database.service.js';
import { ConflictError, NotFoundError } from '../../shared/errors/app-errors.js';
import { toSkipTake, type Page, type PageQuery } from '../../shared/http/pagination.js';
import { StorePublicationService } from '../../tenants/index.js';
import {
  DeliveryAreaRepository,
  type AreaData,
  type DeliveryArea,
} from '../infrastructure/delivery-area.repository.js';

interface Save {
  id: string;
  data: AreaData;
  /** Whether a missing area is created, or answered as not found. */
  canCreate: boolean;
}

/** The ranges of CEP where each store delivers, and for how much. */
@Injectable()
export class DeliveryAreas {
  constructor(
    private readonly database: DatabaseService,
    private readonly publication: StorePublicationService,
    private readonly areas: DeliveryAreaRepository,
  ) {}

  list(tenantId: string, query: PageQuery): Promise<Page<DeliveryArea>> {
    return this.database.withTenant(tenantId, async (tx) => {
      const items = await this.areas.list(tx, toSkipTake(query));
      const totalItems = await this.areas.count(tx);
      return { items, ...query, totalItems };
    });
  }

  get(tenantId: string, id: string): Promise<DeliveryArea> {
    return this.database.withTenant(tenantId, (tx) => this.findOrFail(tx, id));
  }

  /** The same id sent again changes the area that the first one created. */
  create(tenantId: string, id: string, data: AreaData): Promise<DeliveryArea> {
    return this.save(tenantId, { id, data, canCreate: true });
  }

  update(tenantId: string, id: string, data: AreaData): Promise<DeliveryArea> {
    return this.save(tenantId, { id, data, canCreate: false });
  }

  private async save(tenantId: string, save: Save): Promise<DeliveryArea> {
    try {
      return await this.database.withTenant(tenantId, (tx) => this.write(tx, save));
    } catch (error) {
      throw await this.explain(error, tenantId, save);
    }
  }

  private async write(tx: TenantTransaction, { id, data, canCreate }: Save) {
    // One change of the areas of a store at a time: two crossing ones would otherwise wait for
    // each other in the database, and the same id could be created twice.
    await this.publication.lock(tx);
    if (await this.areas.find(tx, id)) return this.areas.update(tx, id, data);
    if (!canCreate) throw new NotFoundError();
    return this.areas.create(tx, id, data);
  }

  private async findOrFail(tx: TenantTransaction, id: string): Promise<DeliveryArea> {
    const area = await this.areas.find(tx, id);
    if (!area) throw new NotFoundError();
    return area;
  }

  /**
   * Says which area a refused range crosses. The database refuses it; the other area is read
   * after, in another transaction, and may have changed by then.
   */
  private async explain(error: unknown, tenantId: string, { id, data }: Save): Promise<unknown> {
    if (getViolatedConstraint(error) !== 'delivery_zones_no_overlap') return error;
    const other = await this.database.withTenant(tenantId, (tx) =>
      this.areas.findOverlapping(tx, data, id),
    );
    return new ConflictError('AREA_OVERLAP', { details: other ? { ...other } : undefined });
  }
}
