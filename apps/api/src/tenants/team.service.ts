import { Injectable } from '@nestjs/common';
import { AccountsService } from '../identity/index.js';
import { DatabaseService } from '../shared/database/database.service.js';
import type { Role } from '../shared/http/access.js';
import { toSkipTake, type Page, type PageQuery } from '../shared/http/pagination.js';
import { MembershipRepository } from './membership.repository.js';

export interface TeamMember {
  userId: string;
  name: string;
  email: string;
  role: Role;
  isCurrentUser: boolean;
}

@Injectable()
export class TeamService {
  constructor(
    private readonly database: DatabaseService,
    private readonly memberships: MembershipRepository,
    private readonly accounts: AccountsService,
  ) {}

  /** Name and e-mail come from `identity`, in one query for the whole page. */
  async list(tenantId: string, userId: string, query: PageQuery): Promise<Page<TeamMember>> {
    const [members, totalItems] = await Promise.all([
      this.memberships.listActive(this.database, tenantId, toSkipTake(query)),
      this.memberships.countActive(this.database, tenantId),
    ]);
    const contacts = await this.accounts.findContacts(members.map((member) => member.userId));
    const byId = new Map(contacts.map((contact) => [contact.id, contact]));
    const items = members.map((member) => {
      const { name, email } = byId.get(member.userId)!;
      const isCurrentUser = member.userId === userId;
      return { userId: member.userId, name, email, role: member.role, isCurrentUser };
    });
    return { items, ...query, totalItems };
  }
}
