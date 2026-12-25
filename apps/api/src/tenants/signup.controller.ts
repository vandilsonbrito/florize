import type { ServerResponse } from 'node:http';
import { Body, Controller, Post, Res } from '@nestjs/common';
import { writeSessionCookie } from '../identity/index.js';
import { Access } from '../shared/http/access.js';
import { SignupService } from './signup.service.js';
import { signupSchema, type SignupInput } from './store.schemas.js';

@Access('public')
@Controller('signup')
export class SignupController {
  constructor(private readonly signup: SignupService) {}

  @Post()
  async signUp(
    @Body({ schema: signupSchema }) input: SignupInput,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<void> {
    const { token } = await this.signup.signUp(input);
    writeSessionCookie(response, token);
  }
}
