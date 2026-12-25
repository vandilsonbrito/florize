import type { ServerResponse } from 'node:http';
import { Body, Controller, Get, HttpCode, HttpStatus, Ip, Param, Post, Res } from '@nestjs/common';
import { writeSessionCookie } from '../identity/index.js';
import { Access } from '../shared/http/access.js';
import {
  InvitationAcceptanceService,
  type InvitationPage,
} from './invitation-acceptance.service.js';
import {
  acceptanceSchema,
  invitedAccountSchema,
  type AcceptanceInput,
  type InvitedAccountInput,
} from './invitation.schemas.js';

@Access('public')
@Controller('invitation-links')
export class InvitationLinksController {
  constructor(private readonly acceptance: InvitationAcceptanceService) {}

  @Get(':token')
  open(@Param('token') token: string): Promise<InvitationPage> {
    return this.acceptance.open(token);
  }

  @Post(':token/account')
  @HttpCode(HttpStatus.NO_CONTENT)
  async acceptWithNewAccount(
    @Param('token') token: string,
    @Body({ schema: invitedAccountSchema }) input: InvitedAccountInput,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<void> {
    const session = await this.acceptance.acceptWithNewAccount(token, input);
    writeSessionCookie(response, session.token);
  }

  @Post(':token/acceptance')
  @HttpCode(HttpStatus.NO_CONTENT)
  async acceptWithAccount(
    @Param('token') token: string,
    @Body({ schema: acceptanceSchema }) { password }: AcceptanceInput,
    @Ip() ip: string,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<void> {
    const session = await this.acceptance.acceptWithAccount(token, { password, ip });
    writeSessionCookie(response, session.token);
  }
}
