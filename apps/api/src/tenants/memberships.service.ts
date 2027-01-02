import { Injectable } from '@nestjs/common';
import { AccountsService } from '../identity/index.js';
import { DatabaseService, type Transaction } from '../shared/database/database.service.js';
import {
  MembershipRepository,
  type ActiveMembership,
  type StoreWithOwner,
} from './membership.repository.js';

@Injectable()
export class MembershipsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly memberships: MembershipRepository,
    private readonly accounts: AccountsService,
  ) {}

  join(tx: Transaction, tenantId: string, userId: string): Promise<void> {
    return this.memberships.join(tx, tenantId, userId);
  }

  /** Read in every request, so that a new role or a revoked access counts right away. */
  findActive(userId: string): Promise<ActiveMembership | null> {
    return this.memberships.findActive(this.database, userId);
  }

  /** The name of each person, of who left the team too, in one query. */
  async findNames(userIds: string[]): Promise<Map<string, string>> {
    const people = await this.accounts.findContacts(userIds);
    return new Map(people.map(({ id, name }) => [id, name]));
  }

  /** What the dashboard shows about the store. The name of the owner comes from `identity`. */
  findStore(tenantId: string): Promise<StoreWithOwner> {
    return this.memberships.findStore(this.database, tenantId);
  }
}
