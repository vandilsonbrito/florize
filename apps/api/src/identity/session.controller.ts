import type { ServerResponse } from 'node:http';
import { Body, Controller, HttpCode, HttpStatus, Ip, Post, Res } from '@nestjs/common';
import { Access } from '../shared/http/access.js';
import { writeSessionCookie } from './session-cookie.js';
import { signInSchema, type SignInInput } from './session.schemas.js';
import { SignInService } from './sign-in.service.js';

@Access('public')
@Controller('session')
export class SessionController {
  constructor(private readonly signInService: SignInService) {}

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
}
