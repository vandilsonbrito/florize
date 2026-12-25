import { Controller, Get, Param } from '@nestjs/common';
import { Access } from '../shared/http/access.js';
import {
  InvitationAcceptanceService,
  type InvitationPage,
} from './invitation-acceptance.service.js';

@Access('public')
@Controller('invitation-links')
export class InvitationLinksController {
  constructor(private readonly acceptance: InvitationAcceptanceService) {}

  @Get(':token')
  open(@Param('token') token: string): Promise<InvitationPage> {
    return this.acceptance.open(token);
  }
}
