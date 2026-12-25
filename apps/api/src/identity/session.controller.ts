import type { IncomingMessage, ServerResponse } from 'node:http';
import { Body, Controller, Delete, HttpCode, HttpStatus, Ip, Post, Req, Res } from '@nestjs/common';
import { Access } from '../shared/http/access.js';
import { clearSessionCookie, readSessionCookie, writeSessionCookie } from './session-cookie.js';
import { signInSchema, type SignInInput } from './session.schemas.js';
import { SessionsService } from './sessions.service.js';
import { SignInService } from './sign-in.service.js';

@Access('public')
@Controller('session')
export class SessionController {
  constructor(
    private readonly signInService: SignInService,
    private readonly sessions: SessionsService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  async signIn(
    @Body({ schema: signInSchema }) { email, password }: SignInInput,
    @Ip() ip: string,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<void> {
    const { token } = await this.signInService.signIn({ email, password, ip });
    writeSessionCookie(response, token);
  }

  /** Public, so that "Sair" also works on a page left open after the session ended. */
  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  async signOut(
    @Req() request: IncomingMessage,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<void> {
    const token = readSessionCookie(request);
    if (token) await this.sessions.close(token);
    clearSessionCookie(response);
  }
}
