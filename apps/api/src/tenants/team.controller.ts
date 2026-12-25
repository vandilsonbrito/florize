import { Controller, Get, Query } from '@nestjs/common';
import { Access, Current, type CurrentAccess } from '../shared/http/access.js';
import { pageSchema, type Page, type PageQuery } from '../shared/http/pagination.js';
import { TeamService, type TeamMember } from './team.service.js';

@Access('owner')
@Controller('team/members')
export class TeamController {
  constructor(private readonly team: TeamService) {}

  @Get()
  list(
    @Current() { user, store }: CurrentAccess,
    @Query({ schema: pageSchema }) query: PageQuery,
  ): Promise<Page<TeamMember>> {
    return this.team.list(store!.tenantId, user!.id, query);
  }
}
