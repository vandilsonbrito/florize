import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../shared/http/access.js';
import { pageSchema, type Page, type PageQuery } from '../shared/http/pagination.js';
import type { InvitationSummary } from './invitation.repository.js';
import { inviteSchema, type InviteInput } from './invitation.schemas.js';
import { InvitationsService } from './invitations.service.js';

@Access('owner')
@Controller('team/invitations')
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Get()
  list(
    @Current() { store }: CurrentAccess,
    @Query({ schema: pageSchema }) query: PageQuery,
  ): Promise<Page<InvitationSummary>> {
    return this.invitations.list(store!.tenantId, query);
  }

  @Post()
  invite(
    @Current() { user, store }: CurrentAccess,
    @Body({ schema: inviteSchema }) { email }: InviteInput,
  ): Promise<InvitationSummary> {
    return this.invitations.invite({ tenantId: store!.tenantId, invitedBy: user!.id, email });
  }
}
