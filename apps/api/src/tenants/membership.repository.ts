import { Injectable } from '@nestjs/common';
import type { Transaction } from '../shared/database/database.service.js';
import type { Role } from '../shared/http/access.js';

/** An account has one at most: `memberships_one_active_idx` refuses the second. */
export interface ActiveMembership {
  tenantId: string;
  role: Role;
}

export interface StoreWithOwner {
  name: string;
  slug: string;
  timezone: string;
  isPublished: boolean;
  ownerId: string;
}

/** `memberships` has no row-level security: it is what tells which store to use. */
@Injectable()
export class MembershipRepository {
  async create(
    { client }: Transaction,
    data: { tenantId: string; userId: string; role: Role },
  ): Promise<void> {
    await client.membership.create({ data, select: { tenantId: true } });
  }

  /** Takes part as staff. Who was removed from this store before comes back. */
  async join({ client }: Transaction, tenantId: string, userId: string): Promise<void> {
    await client.membership.upsert({
      where: { tenantId_userId: { tenantId, userId } },
      create: { tenantId, userId, role: 'staff' },
      update: { revokedAt: null },
      select: { tenantId: true },
    });
  }

  async findActive({ client }: Transaction, userId: string): Promise<ActiveMembership | null> {
    const membership = await client.membership.findFirst({
      where: { userId, revokedAt: null },
      select: { tenantId: true, role: true },
    });
    // `memberships_role_ck` accepts only the values of Role.
    return membership && { tenantId: membership.tenantId, role: membership.role as Role };
  }

  async listActive(
    { client }: Transaction,
    tenantId: string,
    page: { skip: number; take: number },
  ): Promise<{ userId: string; role: Role }[]> {
    const members = await client.membership.findMany({
      where: { tenantId, revokedAt: null },
      select: { userId: true, role: true },
      // Who created the store joined first.
      orderBy: [{ createdAt: 'asc' }, { userId: 'asc' }],
      ...page,
    });
    return members as { userId: string; role: Role }[];
  }

  countActive({ client }: Transaction, tenantId: string): Promise<number> {
    return client.membership.count({ where: { tenantId, revokedAt: null } });
  }

  /** The membership of the person in this store, active or not. */
  async findRole({ client }: Transaction, tenantId: string, userId: string): Promise<Role | null> {
    const membership = await client.membership.findUnique({
      where: { tenantId_userId: { tenantId, userId } },
      select: { role: true },
    });
    return membership && (membership.role as Role);
  }

  /** The condition keeps the date of the first removal. */
  async revoke({ client }: Transaction, tenantId: string, userId: string): Promise<void> {
    await client.membership.updateMany({
      where: { tenantId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async findStore({ client }: Transaction, tenantId: string): Promise<StoreWithOwner> {
    const { userId, tenant } = await client.membership.findFirstOrThrow({
      where: { tenantId, role: 'owner', revokedAt: null },
      select: {
        userId: true,
        tenant: { select: { name: true, slug: true, timezone: true, isPublished: true } },
      },
    });
    return { ...tenant, ownerId: userId };
  }
}
