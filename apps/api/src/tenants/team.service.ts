import { Injectable, Logger } from '@nestjs/common';
import { AccountsService } from '../identity/index.js';
import { DatabaseService } from '../shared/database/database.service.js';
import { ConflictError, NotFoundError } from '../shared/errors/app-errors.js';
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
  private readonly log = new Logger(TeamService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly memberships: MembershipRepository,
    private readonly accounts: AccountsService,
  ) {}

  /** The account stays: only its access to this store ends, from the next request on. */
  async remove(tenantId: string, userId: string): Promise<void> {
    const role = await this.memberships.findRole(this.database, tenantId, userId);
    if (!role) throw new NotFoundError();
    if (role === 'owner') throw new ConflictError('CANNOT_REMOVE_OWNER');
    await this.memberships.revoke(this.database, tenantId, userId);
    this.log.log({ tenantId, userId }, 'member removed');
  }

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
