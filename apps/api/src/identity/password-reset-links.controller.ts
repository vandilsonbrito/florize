import type { ServerResponse } from 'node:http';
import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Res } from '@nestjs/common';
import { NotFoundError } from '../shared/errors/app-errors.js';
import { Access } from '../shared/http/access.js';
import { newPasswordSchema, type NewPasswordInput } from './password-reset.schemas.js';
import { PasswordResetsService } from './password-resets.service.js';
import { clearSessionCookie } from './session-cookie.js';

@Access('public')
@Controller('password-reset-links')
export class PasswordResetLinksController {
  constructor(private readonly passwordResets: PasswordResetsService) {}

  /** Only looks: e-mail scanners open links, and that must not use them. */
  @Get(':token')
  @HttpCode(HttpStatus.NO_CONTENT)
  async open(@Param('token') token: string): Promise<void> {
    if (!(await this.passwordResets.isValid(token))) throw new NotFoundError();
  }

  @Post(':token')
  @HttpCode(HttpStatus.NO_CONTENT)
  async changePassword(
    @Param('token') token: string,
    @Body({ schema: newPasswordSchema }) { password }: NewPasswordInput,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<void> {
    await this.passwordResets.changePassword(token, password);
    // This browser may have had a session of the account, which ended.
    clearSessionCookie(response);
  }
}
