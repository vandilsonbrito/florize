import { Controller, Get } from '@nestjs/common';
import { AccountsService } from '../identity/index.js';
import { Access, Current, type CurrentAccess, type Role } from '../shared/http/access.js';
import { MembershipsService } from './memberships.service.js';

interface MyStore {
  name: string;
  slug: string;
  role: Role;
  ownerName: string;
  timezone: string;
}

@Controller('me')
export class MeController {
  constructor(
    private readonly memberships: MembershipsService,
    private readonly accounts: AccountsService,
  ) {}

  /** Only what the dashboard shows. It decides nothing: each route checks the access again. */
  @Access('session')
  @Get()
  async read(
    @Current() { user }: CurrentAccess,
  ): Promise<{ user: { name: string }; store: MyStore | null }> {
    const { id, name } = user!;
    return { user: { name }, store: await this.findStore(id) };
  }

  private async findStore(userId: string): Promise<MyStore | null> {
    const membership = await this.memberships.findActive(userId);
    if (!membership) return null;

    const { name, slug, timezone, ownerId } = await this.memberships.findStore(membership.tenantId);
    const ownerName = await this.accounts.findName(ownerId);
    return { name, slug, role: membership.role, ownerName, timezone };
  }
}
