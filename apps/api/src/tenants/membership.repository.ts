import { Injectable } from '@nestjs/common';
import type { Transaction } from '../shared/database/database.service.js';
import type { Role } from '../shared/http/access.js';

interface NewMembership {
  tenantId: string;
  userId: string;
  role: Role;
}

/** `memberships` has no row-level security: it is what tells which store to use. */
@Injectable()
export class MembershipRepository {
  async create({ client }: Transaction, data: NewMembership): Promise<void> {
    await client.membership.create({ data, select: { tenantId: true } });
  }
}
