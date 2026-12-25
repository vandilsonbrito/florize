import { Body, Controller, HttpCode, HttpStatus, Ip, Post } from '@nestjs/common';
import { Access } from '../shared/http/access.js';
import { passwordResetSchema, type PasswordResetInput } from './password-reset.schemas.js';
import { PasswordResetsService } from './password-resets.service.js';

@Access('public')
@Controller('password-resets')
export class PasswordResetsController {
  constructor(private readonly passwordResets: PasswordResetsService) {}

  @Post()
  @HttpCode(HttpStatus.NO_CONTENT)
  request(
    @Body({ schema: passwordResetSchema }) { email }: PasswordResetInput,
    @Ip() ip: string,
  ): Promise<void> {
    return this.passwordResets.request({ email, ip });
  }
}
