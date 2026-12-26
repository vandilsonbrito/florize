import { Injectable } from '@nestjs/common';
import type { TenantTransaction } from '../../shared/database/database.service.js';
import type { ActiveDeliveryAreas } from '../../tenants/index.js';

const CEP_LENGTH = 8;

const AREA = {
  id: true,
  name: true,
  cepStart: true,
  cepEnd: true,
  feeCents: true,
  isActive: true,
} as const;

/** A CEP leaves the database, where it is a number, with its zeros on the left. */
export interface DeliveryArea {
  id: string;
  name: string;
  cepStart: string;
  cepEnd: string;
  feeCents: number;
  isActive: boolean;
}

export type AreaData = Omit<DeliveryArea, 'id' | 'isActive'>;

export type OtherArea = Pick<DeliveryArea, 'name' | 'cepStart' | 'cepEnd'>;

const toCep = (value: number) => String(value).padStart(CEP_LENGTH, '0');

const toRange = <Row extends { cepStart: number; cepEnd: number }>(row: Row) => ({
  ...row,
  cepStart: toCep(row.cepStart),
  cepEnd: toCep(row.cepEnd),
});

const toRow = ({ name, cepStart, cepEnd, feeCents }: AreaData) => ({
  name,
  cepStart: Number(cepStart),
  cepEnd: Number(cepEnd),
  feeCents,
});

@Injectable()
export class DeliveryAreaRepository implements ActiveDeliveryAreas {
  async hasActive({ client, tenantId }: TenantTransaction): Promise<boolean> {
    const area = await client.deliveryZone.findFirst({
      where: { tenantId, isActive: true },
      select: { id: true },
    });
    return area !== null;
  }

  async find({ client, tenantId }: TenantTransaction, id: string): Promise<DeliveryArea | null> {
    const where = { tenantId_id: { tenantId, id } };
    const row = await client.deliveryZone.findUnique({ where, select: AREA });
    return row && toRange(row);
  }

  /** In the order of registration, which no change of an area moves. */
  async list(
    { client, tenantId }: TenantTransaction,
    page: { skip: number; take: number },
  ): Promise<DeliveryArea[]> {
    const rows = await client.deliveryZone.findMany({
      where: { tenantId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: AREA,
      ...page,
    });
    return rows.map(toRange);
  }

  count({ client, tenantId }: TenantTransaction): Promise<number> {
    return client.deliveryZone.count({ where: { tenantId } });
  }

  /** The area that is on and has the CEP. The database keeps at most one. */
  findServing(
    { client, tenantId }: TenantTransaction,
    cep: string,
  ): Promise<Pick<DeliveryArea, 'name' | 'feeCents'> | null> {
    const value = Number(cep);
    return client.deliveryZone.findFirst({
      where: { tenantId, isActive: true, cepStart: { lte: value }, cepEnd: { gte: value } },
      select: { name: true, feeCents: true },
    });
  }

  /** An area that is on and has a CEP of this range, other than the one being saved. */
  async findOverlapping(
    { client, tenantId }: TenantTransaction,
    { cepStart, cepEnd }: Pick<AreaData, 'cepStart' | 'cepEnd'>,
    exceptId: string,
  ): Promise<OtherArea | null> {
    const row = await client.deliveryZone.findFirst({
      where: {
        tenantId,
        isActive: true,
        id: { not: exceptId },
        cepStart: { lte: Number(cepEnd) },
        cepEnd: { gte: Number(cepStart) },
      },
      orderBy: { cepStart: 'asc' },
      select: { name: true, cepStart: true, cepEnd: true },
    });
    return row && toRange(row);
  }

  async create(
    { client, tenantId }: TenantTransaction,
    id: string,
    data: AreaData,
  ): Promise<DeliveryArea> {
    const row = await client.deliveryZone.create({
      data: { tenantId, id, ...toRow(data) },
      select: AREA,
    });
    return toRange(row);
  }

  async setActive(
    { client, tenantId }: TenantTransaction,
    id: string,
    isActive: boolean,
  ): Promise<void> {
    const where = { tenantId_id: { tenantId, id } };
    await client.deliveryZone.update({ where, data: { isActive }, select: { id: true } });
  }

  /** Whether the area is on stays as it is. */
  async update(
    { client, tenantId }: TenantTransaction,
    id: string,
    data: AreaData,
  ): Promise<DeliveryArea> {
    const where = { tenantId_id: { tenantId, id } };
    const row = await client.deliveryZone.update({ where, data: toRow(data), select: AREA });
    return toRange(row);
  }
}
